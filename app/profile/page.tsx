import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import { CANONICAL_SKILLS } from "@/lib/skills/taxonomy";
import { ProfileWorkspace } from "@/components/profile/ProfileWorkspace";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/");
  }

  const db = await hydrateDbFromSupabase();
  const studentProfile =
    db.studentProfiles.find((p) => p.userId === user.id) ?? null;
  const facultyProfile =
    db.facultyProfiles.find((p) => p.userId === user.id) ?? null;
  const company =
    db.companies.find((c) => c.ownerUserId === user.id) ?? null;
  const institution =
    db.institutions.find((i) => i.adminUserId === user.id) ??
    db.institutions[0] ??
    null;

  return (
    <ProfileWorkspace
      initialUser={user}
      initialStudentProfile={studentProfile}
      initialFacultyProfile={facultyProfile}
      initialCompany={company}
      initialInstitution={institution}
      roles={db.roles}
      skills={CANONICAL_SKILLS}
    />
  );
}
