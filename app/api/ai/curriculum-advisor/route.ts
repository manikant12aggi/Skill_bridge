import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { canVerifyEntities, checkRateLimit } from "@/lib/auth/access-control";
import { computeInstitutionAnalytics } from "@/lib/analytics/institution";
import { generateInstitutionCurriculumAdvice } from "@/lib/ai/gemini";
import { enforceAiQuota } from "@/lib/billing/plans";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canVerifyEntities(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit(`ai-advisor:${user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "AI rate limit exceeded." }, { status: 429 });
  }

  const db = await hydrateDbFromSupabase();
  const quotaBlocked = enforceAiQuota(db, user);
  if (quotaBlocked) return quotaBlocked;
  const analytics = computeInstitutionAnalytics(db);
  const result = await generateInstitutionCurriculumAdvice(
    {
      averageReadinessScore: analytics.averageReadinessScore,
      topSkillGaps: analytics.topSkillGaps,
      industryDemand: analytics.industryDemand,
    },
    db
  );
  saveDb(db);
  return NextResponse.json(result);
}
