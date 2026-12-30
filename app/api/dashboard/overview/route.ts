import { NextResponse } from "next/server";
import { hydrateDbFromSupabase, isSupabaseConfigured } from "@/lib/db/store";
import { CANONICAL_SKILLS, getSkillCategories } from "@/lib/skills/taxonomy";
import { computeInstitutionAnalytics } from "@/lib/analytics/institution";

export async function GET() {
  const db = await hydrateDbFromSupabase();
  const openOpps = db.opportunities.filter((o) => o.status === "open");
  const analytics = computeInstitutionAnalytics(db);

  return NextResponse.json({
    mode: isSupabaseConfigured() ? "supabase" : "local",
    metrics: {
      canonicalSkills: CANONICAL_SKILLS.length,
      skillCategories: getSkillCategories().length,
      openOpportunities: openOpps.length,
      registeredUsers: db.users.length,
      totalApplications: db.applications.length,
      verifiedEvidence: db.skillEvidence.filter((e) => e.status === "verified").length,
      averageReadinessScore: analytics.averageReadinessScore,
    },
    recentOpportunities: openOpps.slice(0, 6),
    categories: getSkillCategories().map((category) => ({
      category,
      count: CANONICAL_SKILLS.filter((s) => s.category === category).length,
    })),
    roles: db.roles,
  });
}
