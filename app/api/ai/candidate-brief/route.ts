import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { canManageOpportunity, checkRateLimit } from "@/lib/auth/access-control";
import { rankCandidatesForOpportunity } from "@/lib/matching/engine";
import { generateCandidateShortlistBrief } from "@/lib/ai/gemini";
import { enforceAiQuota } from "@/lib/billing/plans";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "industry" && user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit(`ai-brief:${user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "AI rate limit exceeded." }, { status: 429 });
  }

  const body = (await req.json().catch(() => ({}))) as { opportunityId?: string };
  if (!body.opportunityId) {
    return NextResponse.json({ error: "opportunityId is required." }, { status: 400 });
  }

  const db = await hydrateDbFromSupabase();
  const opp = db.opportunities.find((o) => o.id === body.opportunityId);
  if (!opp) {
    return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
  }
  if (!canManageOpportunity(user, opp)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const quotaBlocked = enforceAiQuota(db, user);
  if (quotaBlocked) return quotaBlocked;

  const ranked = rankCandidatesForOpportunity(opp.id, db).map((c) => ({
    name: c.name,
    score: c.match.score,
    eligible: c.match.eligible,
    verifiedEvidenceCount: c.verifiedEvidenceCount,
    missingSkills: c.match.missingSkills,
    matchedSkills: c.match.matchedSkills,
  }));

  const result = await generateCandidateShortlistBrief(opp, ranked, db);
  saveDb(db);
  return NextResponse.json(result);
}
