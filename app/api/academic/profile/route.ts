import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import { validateSkillIds } from "@/lib/skills/taxonomy";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "academic" && user.role !== "platform_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const db = await hydrateDbFromSupabase();
  const profile = db.facultyProfiles.find((p) => p.userId === user.id) ?? null;
  const opportunities = db.opportunities.filter(
    (o) => o.status === "open" && (o.audience === "academic" || o.audience === "both")
  );
  const applications = db.applications.filter((a) => a.userId === user.id);
  return NextResponse.json({ user, profile, opportunities, applications });
}

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "academic") {
    return NextResponse.json({ error: "Only academicians can update faculty profiles." }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    discipline?: string;
    researchInterests?: string[];
    teachingAreas?: string[];
    skills?: string[];
    experienceYears?: number;
  };

  const db = await hydrateDbFromSupabase();
  const validSkills = validateSkillIds(body.skills ?? []).valid;
  let profile = db.facultyProfiles.find((p) => p.userId === user.id);
  const now = new Date().toISOString();

  if (!profile) {
    profile = {
      userId: user.id,
      institutionId: "inst-aiia",
      discipline: body.discipline?.trim() || "Health Informatics",
      researchInterests: body.researchInterests ?? [],
      teachingAreas: body.teachingAreas ?? [],
      skills: validSkills,
      experienceYears: Number(body.experienceYears ?? 1),
      updatedAt: now,
    };
    db.facultyProfiles.push(profile);
  } else {
    profile.discipline = body.discipline?.trim() || profile.discipline;
    if (body.researchInterests) profile.researchInterests = body.researchInterests;
    if (body.teachingAreas) profile.teachingAreas = body.teachingAreas;
    if (body.skills) profile.skills = validSkills;
    if (typeof body.experienceYears === "number") {
      profile.experienceYears = body.experienceYears;
    }
    profile.updatedAt = now;
  }

  saveDb(db);
  return NextResponse.json({ profile });
}
