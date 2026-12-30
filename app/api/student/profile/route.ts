import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { buildStudentSkillProfile } from "@/lib/matching/engine";
import { studentOnboardingSchema } from "@/lib/validation/schemas";
import { validateSkillIds } from "@/lib/skills/taxonomy";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "student" && user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await hydrateDbFromSupabase();
  const profile = db.studentProfiles.find((p) => p.userId === user.id);
  const skillProfile = buildStudentSkillProfile(user.id, db);
  const evidence = db.skillEvidence.filter((e) => e.userId === user.id);

  return NextResponse.json({
    user,
    profile,
    skillProfile,
    evidence,
    roles: db.roles,
  });
}

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "student") {
    return NextResponse.json({ error: "Only students can update student profiles." }, { status: 403 });
  }

  const json = await req.json().catch(() => null);
  const parsed = studentOnboardingSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid profile payload", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const validSkills = validateSkillIds(
    parsed.data.selfDeclaredSkills.map((s) => s.skillId)
  ).valid;
  const filteredDeclared = parsed.data.selfDeclaredSkills.filter((s) =>
    validSkills.includes(s.skillId)
  );

  let profile = db.studentProfiles.find((p) => p.userId === user.id);
  const now = new Date().toISOString();
  if (!profile) {
    profile = {
      userId: user.id,
      institutionId: "inst-aiia",
      cohortId: "coh-hi-2027",
      ...parsed.data,
      selfDeclaredSkills: filteredDeclared,
      updatedAt: now,
    };
    db.studentProfiles.push(profile);
  } else {
    Object.assign(profile, parsed.data, {
      selfDeclaredSkills: filteredDeclared,
      updatedAt: now,
    });
  }

  saveDb(db);
  return NextResponse.json({
    profile,
    skillProfile: buildStudentSkillProfile(user.id, db),
  });
}
