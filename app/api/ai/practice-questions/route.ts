import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { checkRateLimit } from "@/lib/auth/access-control";
import { isValidSkillId } from "@/lib/skills/taxonomy";
import { generatePracticeQuestionsForSkill } from "@/lib/ai/gemini";
import { enforceAiQuota } from "@/lib/billing/plans";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "student" && user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit(`ai-practice:${user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "AI rate limit exceeded." }, { status: 429 });
  }

  const body = (await req.json().catch(() => ({}))) as { skillId?: string };
  if (!body.skillId || !isValidSkillId(body.skillId)) {
    return NextResponse.json({ error: "Valid canonical skillId is required." }, { status: 400 });
  }

  const db = await hydrateDbFromSupabase();
  const quotaBlocked = enforceAiQuota(db, user);
  if (quotaBlocked) return quotaBlocked;
  const result = await generatePracticeQuestionsForSkill(body.skillId, db);
  saveDb(db);

  // Never expose correctOptionIndex before submission
  const sanitized = result.questions.map((q) => ({
    id: q.id,
    skillId: q.skillId,
    skillType: q.skillType,
    difficulty: q.difficulty,
    prompt: q.prompt,
    options: q.options,
  }));

  return NextResponse.json({ questions: sanitized, provenance: result.provenance });
}
