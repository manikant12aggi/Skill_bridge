import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, sanitizeUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { CANONICAL_SKILLS, validateSkillIds } from "@/lib/skills/taxonomy";
import { studentOnboardingSchema } from "@/lib/validation/schemas";

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  student: studentOnboardingSchema
    .extend({ portfolioPublic: z.boolean().optional() })
    .optional(),
  industry: z
    .object({
      companyName: z.string().trim().min(2).max(140),
      sector: z.string().trim().min(2).max(120),
      website: z.string().trim().max(240).optional(),
    })
    .optional(),
  academic: z
    .object({
      discipline: z.string().trim().min(2).max(140),
      experienceYears: z.number().int().min(0).max(70),
      researchInterests: z.array(z.string().trim().min(1)).max(20),
      teachingAreas: z.array(z.string().trim().min(1)).max(20),
      skills: z.array(z.string().trim().min(1)).max(30),
    })
    .optional(),
  institution: z
    .object({
      institutionName: z.string().trim().min(2).max(160),
    })
    .optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

  return NextResponse.json({
    user,
    studentProfile,
    facultyProfile,
    company,
    institution,
    roles: db.roles,
    skills: CANONICAL_SKILLS,
  });
}

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await req.json().catch(() => null);
  const parsed = profileUpdateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check your profile fields.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const dbUser = db.users.find((u) => u.id === user.id);
  if (!dbUser) {
    return NextResponse.json({ error: "User record not found." }, { status: 404 });
  }

  const now = new Date().toISOString();
  dbUser.name = parsed.data.name;

  let studentProfile =
    db.studentProfiles.find((p) => p.userId === user.id) ?? null;
  let facultyProfile =
    db.facultyProfiles.find((p) => p.userId === user.id) ?? null;
  let company = db.companies.find((c) => c.ownerUserId === user.id) ?? null;
  let institution =
    db.institutions.find((i) => i.adminUserId === user.id) ??
    db.institutions[0] ??
    null;

  if (dbUser.role === "student" && parsed.data.student) {
    const validSkills = validateSkillIds(
      parsed.data.student.selfDeclaredSkills.map((s) => s.skillId)
    ).valid;
    const filteredDeclared = parsed.data.student.selfDeclaredSkills.filter((s) =>
      validSkills.includes(s.skillId)
    );

    if (!studentProfile) {
      studentProfile = {
        userId: user.id,
        institutionId: db.institutions[0]?.id ?? "inst-aiia",
        cohortId: db.cohorts[0]?.id ?? "coh-hi-2027",
        ...parsed.data.student,
        selfDeclaredSkills: filteredDeclared,
        updatedAt: now,
      };
      db.studentProfiles.push(studentProfile);
    } else {
      Object.assign(studentProfile, parsed.data.student, {
        selfDeclaredSkills: filteredDeclared,
        updatedAt: now,
      });
    }
  } else if (dbUser.role === "industry" && parsed.data.industry) {
    const rawWebsite = parsed.data.industry.website?.trim();
    const website = rawWebsite || undefined;
    if (!company) {
      company = {
        id: `comp-${Date.now()}`,
        ownerUserId: user.id,
        name: parsed.data.industry.companyName,
        sector: parsed.data.industry.sector,
        website,
        verificationStatus: "pending",
      };
      db.companies.push(company);
    } else {
      company.name = parsed.data.industry.companyName;
      company.sector = parsed.data.industry.sector;
      company.website = website;
    }
  } else if (dbUser.role === "academic" && parsed.data.academic) {
    const validSkills = validateSkillIds(parsed.data.academic.skills).valid;
    if (!facultyProfile) {
      facultyProfile = {
        userId: user.id,
        institutionId: db.institutions[0]?.id ?? "inst-aiia",
        discipline: parsed.data.academic.discipline,
        experienceYears: parsed.data.academic.experienceYears,
        researchInterests: parsed.data.academic.researchInterests,
        teachingAreas: parsed.data.academic.teachingAreas,
        skills: validSkills,
        updatedAt: now,
      };
      db.facultyProfiles.push(facultyProfile);
    } else {
      facultyProfile.discipline = parsed.data.academic.discipline;
      facultyProfile.experienceYears = parsed.data.academic.experienceYears;
      facultyProfile.researchInterests = parsed.data.academic.researchInterests;
      facultyProfile.teachingAreas = parsed.data.academic.teachingAreas;
      facultyProfile.skills = validSkills;
      facultyProfile.updatedAt = now;
    }
  } else if (
    (dbUser.role === "institution_admin" || dbUser.role === "platform_admin") &&
    parsed.data.institution &&
    institution
  ) {
    institution.name = parsed.data.institution.institutionName;
  }

  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: user.id,
    actorName: dbUser.name,
    action: "profile.updated",
    entityType: "user",
    entityId: user.id,
    metadata: { role: dbUser.role },
    createdAt: now,
  });

  saveDb(db);

  return NextResponse.json({
    user: sanitizeUser(dbUser),
    studentProfile,
    facultyProfile,
    company,
    institution,
  });
}
