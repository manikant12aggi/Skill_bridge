import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { createOpportunitySchema } from "@/lib/validation/schemas";
import { validateSkillIds } from "@/lib/skills/taxonomy";
import {
  buildStudentSkillProfile,
  rankCandidatesForOpportunity,
  scoreOpportunityForStudent,
} from "@/lib/matching/engine";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  const db = await hydrateDbFromSupabase();

  const audience = req.nextUrl.searchParams.get("audience")?.trim() ?? "";
  const type = req.nextUrl.searchParams.get("type")?.trim() ?? "";
  const mineOnly = req.nextUrl.searchParams.get("mine") === "true";

  let opportunities = db.opportunities.filter((o) => o.status === "open");

  if (audience) {
    opportunities = opportunities.filter(
      (o) => o.audience === audience || o.audience === "both"
    );
  }
  if (type) {
    opportunities = opportunities.filter((o) => o.type === type);
  }
  if (mineOnly) {
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    opportunities = db.opportunities.filter((o) => o.ownerUserId === user.id);
    const withCandidates = opportunities.map((opp) => ({
      opportunity: opp,
      candidates: rankCandidatesForOpportunity(opp.id, db),
    }));
    return NextResponse.json({ opportunities: withCandidates });
  }

  return NextResponse.json({ opportunities });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (
    user.role !== "industry" &&
    user.role !== "academic" &&
    user.role !== "institution_admin" &&
    user.role !== "platform_admin"
  ) {
    return NextResponse.json(
      { error: "Only verified industry, academic, or admin roles can publish opportunities." },
      { status: 403 }
    );
  }

  const json = await req.json().catch(() => null);
  const parsed = createOpportunitySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid opportunity data", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const skillValidation = validateSkillIds(
    parsed.data.requiredSkills.map((s) => s.skillId)
  );
  if (skillValidation.rejected.length > 0) {
    return NextResponse.json(
      {
        error: `Unknown skill IDs rejected: ${skillValidation.rejected.join(", ")}`,
      },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const company = db.companies.find((c) => c.ownerUserId === user.id);
  const now = new Date().toISOString();

  const totalWeight = parsed.data.requiredSkills.reduce((acc, s) => acc + s.weight, 0);
  const normalizedSkills = parsed.data.requiredSkills.map((s) => ({
    ...s,
    weight: totalWeight > 0 ? Number((s.weight / totalWeight).toFixed(4)) : 1,
  }));

  const newOpp = {
    id: `opp-${Date.now()}`,
    ownerCompanyId: company?.id,
    ownerUserId: user.id,
    companyName: company?.name ?? user.name,
    companyVerified: company?.verificationStatus === "verified",
    audience: parsed.data.audience,
    type: parsed.data.type,
    title: parsed.data.title,
    description: parsed.data.description,
    location: parsed.data.location,
    workMode: parsed.data.workMode,
    duration: parsed.data.duration,
    stipendOrPay: parsed.data.stipendOrPay,
    targetRoleId: parsed.data.targetRoleId,
    learningOutcomes: parsed.data.learningOutcomes,
    eligibility: parsed.data.eligibility,
    requiredSkills: normalizedSkills,
    status: "open" as const,
    createdAt: now,
  };

  db.opportunities.unshift(newOpp);

  // Send High-Match alerts (>= 75%) to eligible students
  if (newOpp.audience === "student" || newOpp.audience === "both") {
    for (const sp of db.studentProfiles) {
      const summary = buildStudentSkillProfile(sp.userId, db);
      const match = scoreOpportunityForStudent(
        sp,
        summary.verifiedLevels,
        newOpp
      );
      if (match.eligible && match.score >= 75) {
        db.notifications.push({
          id: `notif-hm-${Date.now()}-${sp.userId}`,
          userId: sp.userId,
          type: "high_match",
          title: `High-Match Opportunity (${match.score}%)`,
          body: `"${newOpp.title}" at ${newOpp.companyName} matches your profile at ${match.score}%.`,
          link: "/student",
          isRead: false,
          createdAt: now,
        });
      }
    }
  }

  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: user.id,
    actorName: user.name,
    action: "opportunity.created",
    entityType: "opportunity",
    entityId: newOpp.id,
    metadata: { title: newOpp.title, type: newOpp.type },
    createdAt: now,
  });

  saveDb(db);
  return NextResponse.json({ opportunity: newOpp }, { status: 201 });
}
