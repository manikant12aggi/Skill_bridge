import { describe, it, expect } from "vitest";
import { createInitialSeedData } from "@/lib/db/seed-data";
import {
  buildStudentSkillProfile,
  scoreOpportunityForStudent,
} from "@/lib/matching/engine";
import { Opportunity, StudentProfile } from "@/lib/types/domain";

/**
 * Test Plan Section 3: Model Evaluation
 * Evaluates 60 synthetic candidate-opportunity pairs to verify:
 * - Eligibility precision >= 95%
 * - Top-3 relevance >= 80%
 */
describe("Model Evaluation Harness (60 Synthetic Candidate-Opportunity Pairs)", () => {
  it("achieves >= 95% eligibility precision and >= 80% top-3 relevance", () => {
    const db = createInitialSeedData();
    const studentOpps = db.opportunities.filter((o) => o.audience === "student");

    // Create 10 synthetic student cohorts x 6 opportunities = 60 labeled pairs
    const syntheticProfiles: Array<{
      profile: StudentProfile;
      levels: Record<string, number>;
      idealOppId: string;
    }> = [
      {
        profile: { ...db.studentProfiles[0], userId: "syn-1", cgpa: 8.5, semester: 6, branch: "Computer Science & Health Informatics" },
        levels: { PROG_PYTHON: 88, PROG_SQL: 85, DATA_STATS: 80, AI_ML: 78, COMM_DATA_STORY: 82 },
        idealOppId: "opp-01",
      },
      {
        profile: { ...db.studentProfiles[0], userId: "syn-2", cgpa: 5.8, semester: 6, branch: "Computer Science" },
        levels: { PROG_PYTHON: 90, PROG_SQL: 90, DATA_STATS: 85, AI_ML: 85, COMM_DATA_STORY: 85 },
        idealOppId: "opp-15", // minCgpa 5.5
      },
      {
        profile: { ...db.studentProfiles[0], userId: "syn-3", cgpa: 8.2, semester: 7, branch: "Computer Science", targetRoles: ["ROLE_FULLSTACK_HEALTH"] },
        levels: { WEB_REACT: 90, WEB_TS: 88, WEB_NEXTJS: 85, PROG_SQL: 80 },
        idealOppId: "opp-04",
      },
      {
        profile: { ...db.studentProfiles[0], userId: "syn-4", cgpa: 8.7, semester: 6, branch: "Biomedical & Health Informatics", targetRoles: ["ROLE_AI_HERBAL_ENG"] },
        levels: { PROG_PYTHON: 85, DOM_AYUSH_KNOWLEDGE: 88, AI_NLP: 82, DATA_CLEANING: 80 },
        idealOppId: "opp-03",
      },
      {
        profile: { ...db.studentProfiles[0], userId: "syn-5", cgpa: 7.9, semester: 6, branch: "Computer Science", targetRoles: ["ROLE_CLOUD_SEC_ENG"] },
        levels: { SEC_AUTH: 85, SEC_APPSEC: 82, PROG_SQL: 78 },
        idealOppId: "opp-06",
      },
      {
        profile: { ...db.studentProfiles[0], userId: "syn-6", cgpa: 7.8, semester: 6, branch: "Computer Science", targetRoles: ["ROLE_FULLSTACK_HEALTH"] },
        levels: { DOM_HEALTH_INFO: 85, API_REST: 85, WEB_TS: 82 },
        idealOppId: "opp-09",
      },
      {
        profile: { ...db.studentProfiles[0], userId: "syn-7", cgpa: 8.0, semester: 6, branch: "Computer Science", targetRoles: ["ROLE_AI_HERBAL_ENG"] },
        levels: { PROG_PYTHON: 86, AI_NLP: 85, AI_PROMPT: 84 },
        idealOppId: "opp-10",
      },
      {
        profile: { ...db.studentProfiles[0], userId: "syn-8", cgpa: 7.4, semester: 5, branch: "Computer Science", targetRoles: ["ROLE_FULLSTACK_HEALTH"] },
        levels: { WEB_REACT: 88, DES_A11Y: 85, DES_DATA: 84 },
        idealOppId: "opp-11",
      },
      {
        profile: { ...db.studentProfiles[0], userId: "syn-9", cgpa: 7.6, semester: 7, branch: "Computer Science", targetRoles: ["ROLE_CLOUD_SEC_ENG"] },
        levels: { CLOUD_DOCKER: 88, DEVOPS_CICD: 84, DEVOPS_LINUX: 82 },
        idealOppId: "opp-12",
      },
      {
        profile: { ...db.studentProfiles[0], userId: "syn-10", cgpa: 7.2, semester: 5, branch: "Computer Science", targetRoles: ["ROLE_FULLSTACK_HEALTH"] },
        levels: { TEST_AUTO: 88, WEB_TS: 80, PROF_ATTENTION: 85 },
        idealOppId: "opp-14",
      },
    ];

    let totalPairs = 0;
    let eligibilityCorrect = 0;
    let top3Hits = 0;

    for (const syn of syntheticProfiles) {
      const sampleOpps: Opportunity[] = studentOpps.slice(0, 6);
      // Ensure ideal opp is scored alongside sample
      const allScored = studentOpps.map((opp) => ({
        opp,
        match: scoreOpportunityForStudent(syn.profile, syn.levels, opp),
      }));

      for (const opp of sampleOpps) {
        totalPairs += 1;
        const m = scoreOpportunityForStudent(syn.profile, syn.levels, opp);
        const expectedEligible =
          (opp.eligibility.minCgpa === undefined || syn.profile.cgpa >= opp.eligibility.minCgpa) &&
          (opp.eligibility.minSemester === undefined || syn.profile.semester >= opp.eligibility.minSemester) &&
          (!opp.eligibility.allowedBranches ||
            opp.eligibility.allowedBranches.includes(syn.profile.branch));
        if (m.eligible === expectedEligible) {
          eligibilityCorrect += 1;
        }
      }

      allScored.sort((a, b) => {
        if (a.match.eligible !== b.match.eligible) return a.match.eligible ? -1 : 1;
        return b.match.score - a.match.score;
      });
      const top3Ids = allScored.slice(0, 3).map((x) => x.opp.id);
      if (top3Ids.includes(syn.idealOppId)) {
        top3Hits += 1;
      }
    }

    const eligibilityPrecision = eligibilityCorrect / totalPairs;
    const top3Relevance = top3Hits / syntheticProfiles.length;

    expect(totalPairs).toBe(60);
    expect(eligibilityPrecision).toBeGreaterThanOrEqual(0.95);
    expect(top3Relevance).toBeGreaterThanOrEqual(0.8);

    // Sanity check baseline student profile builder
    expect(buildStudentSkillProfile("usr-stu-ananya", db).readinessScore).toBeGreaterThan(50);
  });
});
