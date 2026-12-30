import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import {
  completePlanItemAndRecordEvidence,
  createDeterministicLearningPlan,
} from "@/lib/db/actions";
import {
  buildStudentSkillProfile,
  rankOpportunitiesForStudent,
} from "@/lib/matching/engine";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await hydrateDbFromSupabase();
  const plans = db.learningPlans.filter((p) => p.userId === user.id);
  const activePlan = plans.find((p) => p.status === "active") ?? plans[0] ?? null;

  return NextResponse.json({ activePlan, plans, learningItems: db.learningItems });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "student") {
    return NextResponse.json({ error: "Only students have learning plans." }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as { targetRoleId?: string };
  const db = await hydrateDbFromSupabase();
  const profile = db.studentProfiles.find((p) => p.userId === user.id);
  const targetRoleId =
    body.targetRoleId ?? profile?.targetRoles[0] ?? "ROLE_HEALTH_DATA_ANALYST";

  const plan = createDeterministicLearningPlan(user.id, targetRoleId, db);
  saveDb(db);

  return NextResponse.json({ plan }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    planItemId?: string;
    action?: "complete";
  };
  if (!body.planItemId) {
    return NextResponse.json({ error: "planItemId is required" }, { status: 400 });
  }

  const db = await hydrateDbFromSupabase();
  const result = completePlanItemAndRecordEvidence(user, body.planItemId, db);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 403 });
  }
  saveDb(db);

  const skillProfile = buildStudentSkillProfile(user.id, db);
  const recommendations = rankOpportunitiesForStudent(user.id, db);

  return NextResponse.json({
    ok: true,
    planItem: result.planItem,
    newSkillLevel: result.newSkillLevel,
    skillProfile,
    recommendations,
  });
}
