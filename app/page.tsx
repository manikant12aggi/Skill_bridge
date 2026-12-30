import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import { CANONICAL_SKILLS, getSkillCategories } from "@/lib/skills/taxonomy";
import { LandingHome } from "@/components/landing/LandingHome";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ authError?: string; loggedOut?: string }>;
}) {
  const [{ authError, loggedOut }, db, user] = await Promise.all([
    searchParams,
    hydrateDbFromSupabase(),
    getCurrentUser(),
  ]);

  const metrics = {
    canonicalSkills: CANONICAL_SKILLS.length,
    skillCategories: getSkillCategories().length,
    openOpportunities: db.opportunities.filter((o) => o.status === "open").length,
    registeredUsers: db.users.length,
    verifiedEvidence: db.skillEvidence.filter((e) => e.status === "verified").length,
  };

  return (
    <LandingHome
      user={user}
      metrics={metrics}
      initialAuthError={authError}
      initialLoggedOut={loggedOut === "1"}
    />
  );
}
