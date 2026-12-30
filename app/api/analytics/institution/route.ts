import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import { canVerifyEntities } from "@/lib/auth/access-control";
import { computeInstitutionAnalytics } from "@/lib/analytics/institution";
import { buildStudentSkillProfile } from "@/lib/matching/engine";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canVerifyEntities(user)) {
    return NextResponse.json(
      { error: "Forbidden: institution or platform admin required." },
      { status: 403 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const analytics = computeInstitutionAnalytics(db);
  const cohorts = db.cohorts;

  const studentBreakdown = db.studentProfiles.map((sp) => {
    const stuUser = db.users.find((u) => u.id === sp.userId);
    const skillProfile = buildStudentSkillProfile(sp.userId, db);
    const applicationsCount = db.applications.filter(
      (a) => a.userId === sp.userId
    ).length;
    const verifiedCount = db.skillEvidence.filter(
      (e) => e.userId === sp.userId && e.status === "verified"
    ).length;

    return {
      userId: sp.userId,
      name: stuUser?.name ?? "Student",
      email: stuUser?.email ?? "",
      branch: sp.branch,
      semester: sp.semester,
      cgpa: sp.cgpa,
      workMode: sp.workMode,
      readinessScore: skillProfile.readinessScore,
      gapCount: skillProfile.gaps.length,
      verifiedCount,
      applicationsCount,
    };
  });

  return NextResponse.json({
    institution: db.institutions[0],
    cohorts,
    analytics,
    studentBreakdown,
  });
}
