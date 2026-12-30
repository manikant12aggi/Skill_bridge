import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { validateUploadMetadata } from "@/lib/auth/access-control";
import { isValidSkillId } from "@/lib/skills/taxonomy";
import { buildStudentSkillProfile } from "@/lib/matching/engine";
import {
  createSupabaseAdminClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/admin";

function persistEvidenceLocally(fileKeyWithExt: string, bytes: Buffer): void {
  try {
    const dir = path.join(process.cwd(), ".evidence-files");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, fileKeyWithExt), bytes);
  } catch {
    // Ignore read-only filesystem errors
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await hydrateDbFromSupabase();
  const evidence = db.skillEvidence.filter((e) => e.userId === user.id);
  return NextResponse.json({ evidence });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let skillId = "";
  let source: "certificate" | "project" = "certificate";
  let title = "";
  let fileName = "evidence.pdf";
  let mimeType = "application/pdf";
  let sizeBytes = 102400;
  let uploadedBytes: Buffer | null = null;

  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    if (!form) {
      return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
    }
    skillId = String(form.get("skillId") ?? "");
    source = form.get("source") === "project" ? "project" : "certificate";
    title = String(form.get("title") ?? "");
    const file = form.get("file");
    if (file instanceof File && file.size > 0) {
      fileName = file.name || "evidence.pdf";
      mimeType = file.type || "application/octet-stream";
      sizeBytes = file.size;
      uploadedBytes = Buffer.from(await file.arrayBuffer());
    }
  } else {
    const body = (await req.json().catch(() => ({}))) as {
      skillId?: string;
      source?: "certificate" | "project";
      title?: string;
      fileName?: string;
      mimeType?: string;
      sizeBytes?: number;
    };
    skillId = body.skillId ?? "";
    source = body.source === "project" ? "project" : "certificate";
    title = body.title ?? "";
    fileName = body.fileName ?? "evidence.pdf";
    mimeType = body.mimeType ?? "application/pdf";
    sizeBytes = body.sizeBytes ?? 102400;
  }

  if (!skillId || !isValidSkillId(skillId)) {
    return NextResponse.json({ error: "Valid canonical skillId is required." }, { status: 400 });
  }
  if (!title || title.trim().length < 3) {
    return NextResponse.json({ error: "Evidence title is required." }, { status: 400 });
  }

  const validation = validateUploadMetadata({
    fileName,
    mimeType,
    sizeBytes,
  });
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  // Private randomized storage path per Security Baseline (PRD 5.5)
  const randomKey = crypto.randomUUID();
  const safeFileName = `${randomKey}.${validation.sanitizedExtension}`;
  const storagePath = `evidence/${user.id}/${safeFileName}`;

  if (uploadedBytes) {
    persistEvidenceLocally(safeFileName, uploadedBytes);

    if (isSupabaseServiceConfigured()) {
      const admin = createSupabaseAdminClient();
      if (admin) {
        await admin.storage
          .from("evidence")
          .upload(storagePath, uploadedBytes, {
            contentType: mimeType,
            upsert: false,
          })
          .catch(() => {});
      }
    }
  }

  const db = await hydrateDbFromSupabase();
  const now = new Date().toISOString();
  const record = {
    id: `ev-${Date.now()}`,
    userId: user.id,
    skillId,
    source,
    level: 80,
    title: title.trim(),
    status: "pending" as const,
    storagePath,
    evidenceUrl: uploadedBytes ? `/api/evidence/signed/${randomKey}` : undefined,
    createdAt: now,
  };

  db.skillEvidence.unshift(record);

  // Notify institution admins of pending verification
  for (const adminUser of db.users) {
    if (
      adminUser.role === "institution_admin" ||
      adminUser.role === "platform_admin"
    ) {
      db.notifications.push({
        id: `notif-${Date.now()}-${adminUser.id}`,
        userId: adminUser.id,
        type: "evidence_pending",
        title: `New ${source} pending verification`,
        body: `${user.name} uploaded "${record.title}" (${skillId}).`,
        link: "/institution",
        isRead: false,
        createdAt: now,
      });
    }
  }

  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: user.id,
    actorName: user.name,
    action: "evidence.uploaded",
    entityType: "skill_evidence",
    entityId: record.id,
    metadata: { skillId: record.skillId, storagePath, hasFile: Boolean(uploadedBytes) },
    createdAt: now,
  });

  saveDb(db);
  return NextResponse.json(
    {
      evidence: record,
      skillProfile: buildStudentSkillProfile(user.id, db),
    },
    { status: 201 }
  );
}
