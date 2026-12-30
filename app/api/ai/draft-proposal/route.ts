import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { checkRateLimit } from "@/lib/auth/access-control";
import { buildStudentSkillProfile } from "@/lib/matching/engine";
import { getSkillById } from "@/lib/skills/taxonomy";
import { draftApplicationOrProposal } from "@/lib/ai/gemini";
import { enforceAiQuota } from "@/lib/billing/plans";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (
    user.role !== "student" &&
    user.role !== "academic" &&
    user.role !== "platform_admin"
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit(`ai-draft:${user.id}`, 20, 60_000);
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
  const quotaBlocked = enforceAiQuota(db, user);
  if (quotaBlocked) return quotaBlocked;

  const facultyProfile =
    user.role === "academic"
      ? db.facultyProfiles.find((f) => f.userId === user.id) ?? null
      : null;

  const verifiedSkills =
    user.role === "student"
      ? Object.keys(buildStudentSkillProfile(user.id, db).verifiedLevels).map(
          (id) => getSkillById(id)?.canonicalName ?? id
        )
      : (facultyProfile?.skills ?? []).map(
          (id) => getSkillById(id)?.canonicalName ?? id
        );

  const result = await draftApplicationOrProposal(
    {
      role: user.role === "academic" ? "academic" : "student",
      userName: user.name,
      opportunity: opp,
      verifiedSkills,
      facultyProfile,
    },
    db
  );
  saveDb(db);
  return NextResponse.json(result);
}
