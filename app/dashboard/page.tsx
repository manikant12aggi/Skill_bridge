import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import { CANONICAL_SKILLS, getSkillCategories } from "@/lib/skills/taxonomy";
import { computeInstitutionAnalytics } from "@/lib/analytics/institution";
import { GeneralDashboard } from "@/components/dashboard/GeneralDashboard";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const db = await hydrateDbFromSupabase();
  const user = await getCurrentUser();
  const openOpportunities = db.opportunities.filter((o) => o.status === "open");
  const analytics = computeInstitutionAnalytics(db);

  return (
    <GeneralDashboard
      user={user}
      data={{
        metrics: {
          canonicalSkills: CANONICAL_SKILLS.length,
          skillCategories: getSkillCategories().length,
          openOpportunities: openOpportunities.length,
          registeredUsers: db.users.length,
          totalApplications: db.applications.length,
          verifiedEvidence: db.skillEvidence.filter((e) => e.status === "verified").length,
          averageReadinessScore: analytics.averageReadinessScore,
        },
        openOpportunities,
        skills: CANONICAL_SKILLS,
        categories: getSkillCategories(),
        roles: db.roles,
      }}
    />
  );
}
