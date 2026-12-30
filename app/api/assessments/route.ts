import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase, saveDb } from "@/lib/db/store";
import {
  gradeAssessmentSubmission,
  selectAdaptiveQuestions,
} from "@/lib/skills/assessment";
import { buildStudentSkillProfile } from "@/lib/matching/engine";
import { assessmentSubmitSchema } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await hydrateDbFromSupabase();
  const profile = db.studentProfiles.find((p) => p.userId === user.id);
  const focusSkillId = req.nextUrl.searchParams.get("skillId")?.trim() || undefined;
  const questions = selectAdaptiveQuestions(
    db,
    profile?.targetRoles ?? ["ROLE_HEALTH_DATA_ANALYST"],
    10,
    focusSkillId
  );

  // Never expose correctOptionIndex to the client before submission
  const sanitized = questions.map((q) => ({
    id: q.id,
    skillId: q.skillId,
    skillType: q.skillType,
    difficulty: q.difficulty,
    prompt: q.prompt,
    options: q.options,
  }));

  const pastAssessments = db.assessments.filter((a) => a.userId === user.id);
  return NextResponse.json({ questions: sanitized, pastAssessments });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "student") {
    return NextResponse.json({ error: "Only students take assessments." }, { status: 403 });
  }

  const json = await req.json().catch(() => null);
  const parsed = assessmentSubmitSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid assessment answers", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const { assessment, questionResults } = gradeAssessmentSubmission(
    user.id,
    parsed.data.answers,
    db
  );
  saveDb(db);

  return NextResponse.json(
    {
      assessment,
      questionResults,
      skillProfile: buildStudentSkillProfile(user.id, db),
    },
    { status: 201 }
  );
}
