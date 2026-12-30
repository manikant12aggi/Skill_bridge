import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import { CANONICAL_SKILLS } from "@/lib/skills/taxonomy";
import { InterviewCoachWorkspace } from "@/components/interview/InterviewCoachWorkspace";

export const dynamic = "force-dynamic";

export default async function InterviewCoachPage({
  searchParams,
}: {
  searchParams: Promise<{ opportunityId?: string }>;
}) {
  const db = await hydrateDbFromSupabase();
  const user = await getCurrentUser();
  const resolvedParams = await searchParams;
  const openOpportunities = db.opportunities.filter((o) => o.status === "open");

  return (
    <InterviewCoachWorkspace
      user={user}
      roles={db.roles}
      opportunities={openOpportunities}
      skills={CANONICAL_SKILLS}
      initialOpportunityId={resolvedParams?.opportunityId}
    />
  );
}
