import { PortalDatabase } from "@/lib/db/seed-data";
import { Assessment, AssessmentQuestion } from "@/lib/types/domain";
import { getSkillById } from "@/lib/skills/taxonomy";

export function selectAdaptiveQuestions(
  db: PortalDatabase,
  targetRoleIds: string[],
  limit = 12,
  focusSkillId?: string
): AssessmentQuestion[] {
  if (focusSkillId) {
    const focused = db.questions.filter((q) => q.skillId === focusSkillId);
    if (focused.length > 0) {
      return focused.slice(0, limit);
    }
  }

  const prioritizedSkills = new Set<string>();
  for (const roleId of targetRoleIds) {
    const role = db.roles.find((r) => r.id === roleId);
    if (role) {
      for (const skillId of Object.keys(role.skillWeights)) {
        prioritizedSkills.add(skillId);
      }
    }
  }

  const technicalRelevant = db.questions.filter(
    (q) => q.skillType === "technical" && prioritizedSkills.has(q.skillId)
  );
  const technicalOther = db.questions.filter(
    (q) => q.skillType === "technical" && !prioritizedSkills.has(q.skillId)
  );
  const softQuestions = db.questions.filter((q) => q.skillType === "soft");

  const selected: AssessmentQuestion[] = [];
  for (const q of [...technicalRelevant, ...softQuestions, ...technicalOther]) {
    if (selected.length >= limit) break;
    if (!selected.some((existing) => existing.id === q.id)) {
      selected.push(q);
    }
  }
  return selected;
}

export function gradeAssessmentSubmission(
  userId: string,
  answers: Array<{ questionId: string; selectedOptionIndex: number; timeSpentSec?: number }>,
  db: PortalDatabase
): {
  assessment: Assessment;
  questionResults: Array<{
    questionId: string;
    skillId: string;
    skillName: string;
    prompt: string;
    selectedOptionText: string;
    correctOptionText: string;
    isCorrect: boolean;
    explanation: string;
  }>;
} {
  const skillBuckets = new Map<string, { earned: number; possible: number }>();
  const questionResults: Array<{
    questionId: string;
    skillId: string;
    skillName: string;
    prompt: string;
    selectedOptionText: string;
    correctOptionText: string;
    isCorrect: boolean;
    explanation: string;
  }> = [];

  let totalCorrect = 0;
  let totalGraded = 0;

  for (const ans of answers) {
    const q = db.questions.find((item) => item.id === ans.questionId);
    if (!q) continue;

    const isCorrect = ans.selectedOptionIndex === q.correctOptionIndex;
    totalGraded += 1;
    if (isCorrect) totalCorrect += 1;

    const difficultyWeight =
      q.difficulty === "advanced" ? 1.2 : q.difficulty === "intermediate" ? 1.0 : 0.85;

    const bucket = skillBuckets.get(q.skillId) ?? { earned: 0, possible: 0 };
    bucket.possible += difficultyWeight;
    if (isCorrect) {
      bucket.earned += difficultyWeight;
    } else {
      // Partial baseline familiarity if attempted
      bucket.earned += difficultyWeight * 0.25;
    }
    skillBuckets.set(q.skillId, bucket);

    questionResults.push({
      questionId: q.id,
      skillId: q.skillId,
      skillName: getSkillById(q.skillId)?.canonicalName ?? q.skillId,
      prompt: q.prompt,
      selectedOptionText: q.options[ans.selectedOptionIndex] ?? "Not answered",
      correctOptionText: q.options[q.correctOptionIndex] ?? "",
      isCorrect,
      explanation: q.explanation,
    });
  }

  const skillScores: Record<string, number> = {};
  for (const [skillId, bucket] of skillBuckets.entries()) {
    // Score scaled 35..96 to reflect initial assessment signal
    const ratio = bucket.possible > 0 ? bucket.earned / bucket.possible : 0.4;
    skillScores[skillId] = Math.round(Math.min(96, Math.max(30, ratio * 94)));
  }

  const overallScore =
    totalGraded > 0 ? Math.round((totalCorrect / totalGraded) * 100) : 0;

  const now = new Date().toISOString();
  const assessment: Assessment = {
    id: `assm-${Date.now()}`,
    userId,
    version: "v1",
    startedAt: now,
    completedAt: now,
    overallScore,
    skillScores,
  };

  db.assessments.push(assessment);

  // Sync assessment SkillEvidence records
  for (const [skillId, score] of Object.entries(skillScores)) {
    const existing = db.skillEvidence.find(
      (e) =>
        e.userId === userId &&
        e.skillId === skillId &&
        e.source === "assessment"
    );
    const skillName = getSkillById(skillId)?.canonicalName ?? skillId;
    if (existing) {
      existing.level = score;
      existing.title = `Adaptive Assessment: ${skillName}`;
      existing.status = "verified";
      existing.verifiedAt = now;
    } else {
      db.skillEvidence.push({
        id: `ev-assm-${userId}-${skillId}-${Date.now()}`,
        userId,
        skillId,
        source: "assessment",
        level: score,
        title: `Adaptive Assessment: ${skillName}`,
        status: "verified",
        verifiedBy: "usr-plat-admin",
        verifiedAt: now,
        createdAt: now,
      });
    }
  }

  return { assessment, questionResults };
}
