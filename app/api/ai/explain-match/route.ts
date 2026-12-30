import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { checkRateLimit } from "@/lib/auth/access-control";
import {
  buildStudentSkillProfile,
  scoreOpportunityForStudent,
} from "@/lib/matching/engine";
import { explainMatchScore } from "@/lib/ai/gemini";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "student" && user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit(`ai-explain:${user.id}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "AI rate limit exceeded." }, { status: 429 });
  }

  const body = (await req.json().catch(() => ({}))) as { opportunityId?: string };
  if (!body.opportunityId) {
    return NextResponse.json({ error: "opportunityId is required." }, { status: 400 });
  }

  const db = await hydrateDbFromSupabase();
  const profile = db.studentProfiles.find((p) => p.userId === user.id);
  const opportunity = db.opportunities.find((o) => o.id === body.opportunityId);
  if (!profile || !opportunity) {
    return NextResponse.json({ error: "Student profile or opportunity not found." }, { status: 404 });
  }

  const skillProfile = buildStudentSkillProfile(user.id, db);
  const match = scoreOpportunityForStudent(
    profile,
    skillProfile.verifiedLevels,
    opportunity
  );
  const explanation = await explainMatchScore(profile, opportunity, match, db);
  saveDb(db);

  return NextResponse.json({ match, ...explanation });
}
