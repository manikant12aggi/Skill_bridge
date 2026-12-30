import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import {
  canReadSkillEvidence,
  canVerifyEntities,
} from "@/lib/auth/access-control";
import {
  createSupabaseAdminClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/admin";

const CONTENT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { key } = await context.params;
  if (!/^[a-f0-9-]{8,64}$/i.test(key)) {
    return NextResponse.json({ error: "Invalid attachment key." }, { status: 400 });
  }

  const db = await hydrateDbFromSupabase();
  const record = db.skillEvidence.find((e) => e.evidenceUrl?.endsWith(`/${key}`));
  if (!record) {
    return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
  }

  const allowed =
    record.userId === user.id ||
    canVerifyEntities(user) ||
    canReadSkillEvidence(user, record, db);
  if (!allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const baseName = record.storagePath ? path.basename(record.storagePath) : "";
  const ext = baseName.split(".").pop()?.toLowerCase() ?? "pdf";

  if (baseName && /^[a-f0-9-]+\.(pdf|png|jpg|jpeg|webp)$/i.test(baseName)) {
    const localPath = path.join(process.cwd(), ".evidence-files", baseName);
    if (fs.existsSync(localPath)) {
      const bytes = fs.readFileSync(localPath);
      return new NextResponse(bytes, {
        status: 200,
        headers: {
          "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
          "Content-Disposition": `inline; filename="${baseName}"`,
          "Cache-Control": "private, max-age=60",
        },
      });
    }
  }

  if (isSupabaseServiceConfigured() && record.storagePath) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { data, error } = await admin.storage
        .from("evidence")
        .createSignedUrl(record.storagePath, 60);
      if (!error && data?.signedUrl) {
        return NextResponse.redirect(data.signedUrl);
      }
    }
  }

  return NextResponse.json(
    { error: "No stored attachment found for this record." },
    { status: 404 }
  );
}
