import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getDb, saveDb } from "@/lib/db/store";
import { validateUploadMetadata } from "@/lib/auth/access-control";
import { isValidSkillId } from "@/lib/skills/taxonomy";
import { buildStudentSkillProfile } from "@/lib/matching/engine";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const evidence = db.skillEvidence.filter((e) => e.userId === user.id);
  return NextResponse.json({ evidence });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    skillId?: string;
    source?: "certificate" | "project";
    title?: string;
    fileName?: string;
    mimeType?: string;
    sizeBytes?: number;
  };

  if (!body.skillId || !isValidSkillId(body.skillId)) {
    return NextResponse.json({ error: "Valid canonical skillId is required." }, { status: 400 });
  }
  if (!body.title || body.title.trim().length < 3) {
    return NextResponse.json({ error: "Evidence title is required." }, { status: 400 });
  }

  const validation = validateUploadMetadata({
    fileName: body.fileName ?? "evidence.pdf",
    mimeType: body.mimeType ?? "application/pdf",
    sizeBytes: body.sizeBytes ?? 102400,
  });
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  // Private randomized storage path per Security Baseline (PRD 5.5)
  const randomKey = crypto.randomUUID();
  const storagePath = `evidence/${user.id}/${randomKey}.${validation.sanitizedExtension}`;

  const db = getDb();
  const now = new Date().toISOString();
  const record = {
    id: `ev-${Date.now()}`,
    userId: user.id,
    skillId: body.skillId,
    source: body.source === "project" ? ("project" as const) : ("certificate" as const),
    level: 80,
    title: body.title.trim(),
    status: "pending" as const,
    storagePath,
    evidenceUrl: `/api/evidence/signed/${randomKey}`,
    createdAt: now,
  };

  db.skillEvidence.unshift(record);
  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: user.id,
    actorName: user.name,
    action: "evidence.uploaded",
    entityType: "skill_evidence",
    entityId: record.id,
    metadata: { skillId: record.skillId, storagePath },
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
