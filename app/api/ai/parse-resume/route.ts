import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { checkRateLimit } from "@/lib/auth/access-control";
import { extractResumeSkills } from "@/lib/ai/gemini";
import { enforceAiQuota } from "@/lib/billing/plans";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "student" && user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit(`ai-resume:${user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "AI rate limit exceeded." }, { status: 429 });
  }

  const body = (await req.json().catch(() => ({}))) as { resumeText?: string };
  if (!body.resumeText || body.resumeText.trim().length < 15) {
    return NextResponse.json(
      { error: "Paste at least 15 characters of resume or project bio text." },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const quotaBlocked = enforceAiQuota(db, user);
  if (quotaBlocked) return quotaBlocked;
  const result = await extractResumeSkills(body.resumeText, db);
  saveDb(db);
  return NextResponse.json(result);
}
