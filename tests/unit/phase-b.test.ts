import { describe, it, expect, beforeEach } from "vitest";
import { resetDemoDb } from "@/lib/db/store";
import { PortalDatabase } from "@/lib/db/seed-data";
import {
  buildStudentSkillProfile,
  rankCandidatesForOpportunity,
  rankOpportunitiesForStudent,
  scoreOpportunityForStudent,
} from "@/lib/matching/engine";
import {
  gradeAssessmentSubmission,
  selectAdaptiveQuestions,
} from "@/lib/skills/assessment";
import {
  applyToOpportunity,
  completePlanItemAndRecordEvidence,
  createDeterministicLearningPlan,
  submitPostOutcomeFeedbackAction,
  updateApplicationStatusAction,
} from "@/lib/db/actions";

describe("Phase B: Matching Engine, Assessment, Learning Loop & Applications", () => {
  let db: PortalDatabase;

  beforeEach(() => {
    db = resetDemoDb();
  });

  it("TC-1: adaptive assessment scores answers and builds a non-empty skill profile", () => {
    const questions = selectAdaptiveQuestions(db, ["ROLE_HEALTH_DATA_ANALYST"], 10);
    expect(questions.length).toBe(10);

    const answers = questions.map((q) => ({
      questionId: q.id,
      selectedOptionIndex: q.correctOptionIndex,
      timeSpentSec: 25,
    }));

    const result = gradeAssessmentSubmission("usr-stu-ananya", answers, db);
    expect(result.assessment.overallScore).toBe(100);
    expect(Object.keys(result.assessment.skillScores).length).toBeGreaterThan(0);

    const profile = buildStudentSkillProfile("usr-stu-ananya", db);
    expect(profile.strengths.length).toBeGreaterThan(0);
    expect(profile.readinessScore).toBeGreaterThan(0);
  });

  it("TC-2: failed hard condition marks candidate Not eligible regardless of high skill score", () => {
    const rohanProfile = db.studentProfiles.find((p) => p.userId === "usr-stu-rohan")!;
    const rohanSkills = buildStudentSkillProfile("usr-stu-rohan", db);
    const opp01 = db.opportunities.find((o) => o.id === "opp-01")!; // requires CGPA 7.0, Sem 5

    const match = scoreOpportunityForStudent(rohanProfile, rohanSkills.verifiedLevels, opp01);
    expect(match.rawScore).toBeGreaterThan(70); // high skill fit
    expect(match.eligible).toBe(false);
    expect(match.score).toBe(0);
    expect(match.components.eligibility).toBe(0);
    expect(match.failedConditions.length).toBeGreaterThanOrEqual(2);
    expect(match.summaryReason).toContain("Not eligible");
  });

  it("separates self-declared skills from verified evidence in ranking", () => {
    const ananyaProfile = db.studentProfiles.find((p) => p.userId === "usr-stu-ananya")!;
    const before = buildStudentSkillProfile("usr-stu-ananya", db);
    const beforeMl = before.verifiedLevels["AI_ML"] ?? 0;

    // Claim Advanced AI_ML self-declared without verified evidence
    ananyaProfile.selfDeclaredSkills.push({ skillId: "AI_ML", claimedLevel: "Advanced" });
    const after = buildStudentSkillProfile("usr-stu-ananya", db);

    expect(after.verifiedLevels["AI_ML"]).toBe(beforeMl);
    expect(after.selfDeclared.some((s) => s.skillId === "AI_ML" && s.claimedLevel === "Advanced")).toBe(
      true
    );
  });

  it("90s Key Demo Loop: completing learning plan item adds evidence and raises compatibility score", () => {
    const ananya = db.users.find((u) => u.id === "usr-stu-ananya")!;
    const beforeRanked = rankOpportunitiesForStudent("usr-stu-ananya", db);
    const beforeOpp01 = beforeRanked.find((r) => r.opportunity.id === "opp-01")!;

    expect(beforeOpp01.match.eligible).toBe(true);
    expect(beforeOpp01.match.missingSkills).toContain("DATA_STATS");
    expect(beforeOpp01.match.missingSkills).toContain("AI_ML");

    // Complete both gap-closing plan items for Ananya
    const res1 = completePlanItemAndRecordEvidence(ananya, "pi-ananya-1", db); // DATA_STATS
    const res2 = completePlanItemAndRecordEvidence(ananya, "pi-ananya-2", db); // AI_ML
    expect(res1.ok).toBe(true);
    expect(res2.ok).toBe(true);

    const afterRanked = rankOpportunitiesForStudent("usr-stu-ananya", db);
    const afterOpp01 = afterRanked.find((r) => r.opportunity.id === "opp-01")!;

    expect(afterOpp01.match.score).toBeGreaterThan(beforeOpp01.match.score);
    expect(afterOpp01.match.missingSkills).not.toContain("DATA_STATS");
    expect(afterOpp01.match.missingSkills).not.toContain("AI_ML");
  });

  it("generates a deterministic learning plan from target role skill gaps", () => {
    const plan = createDeterministicLearningPlan(
      "usr-stu-ananya",
      "ROLE_HEALTH_DATA_ANALYST",
      db
    );
    expect(plan.items.length).toBeGreaterThan(0);
    expect(plan.generatedBy).toBe("rule_fallback");
    expect(plan.items.some((i) => i.skillId === "DATA_STATS" || i.skillId === "AI_ML")).toBe(true);
  });

  it("TC-3 & TC-10: blocks duplicate applications and converts feedback into verified evidence", () => {
    const ananya = db.users.find((u) => u.id === "usr-stu-ananya")!;
    const ayurtech = db.users.find((u) => u.id === "usr-ind-ayurtech")!;

    const first = applyToOpportunity(ananya, "opp-01", "Interested in clinical analytics.", undefined, db);
    expect(first.ok).toBe(true);
    expect(first.statusCode).toBe(201);

    // TC-3: duplicate rejected
    const second = applyToOpportunity(ananya, "opp-01", "Second try", undefined, db);
    expect(second.ok).toBe(false);
    expect(second.statusCode).toBe(409);

    // TC-10: industry shortlists
    const shortlisted = updateApplicationStatusAction(
      ayurtech,
      first.application!.id,
      "shortlisted",
      db
    );
    expect(shortlisted.ok).toBe(true);
    expect(shortlisted.application?.status).toBe("shortlisted");

    // Candidate ranking reflects application status
    const rankedCandidates = rankCandidatesForOpportunity("opp-01", db);
    const ananyaRow = rankedCandidates.find((c) => c.userId === "usr-stu-ananya")!;
    expect(ananyaRow.applicationStatus).toBe("shortlisted");

    // Post-outcome feedback creates verified workplace evidence
    const fb = submitPostOutcomeFeedbackAction(
      ayurtech,
      {
        applicationId: first.application!.id,
        ratings: { overall: 5, problemSolving: 5, execution: 5, communication: 5 },
        skillRatings: { DATA_STATS: 88 },
        comments: "Strong statistical analysis during clinical pilot.",
        createsVerifiedEvidence: true,
      },
      db
    );
    expect(fb.ok).toBe(true);

    const updatedProfile = buildStudentSkillProfile("usr-stu-ananya", db);
    expect(updatedProfile.verifiedLevels["DATA_STATS"]).toBe(88);
  });
});
