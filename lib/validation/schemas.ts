import { z } from "zod";

export const studentOnboardingSchema = z.object({
  education: z.string().min(2).max(120),
  branch: z.string().min(2).max(120),
  semester: z.number().int().min(1).max(12),
  cgpa: z.number().min(0).max(10),
  graduationYear: z.number().int().min(2024).max(2035),
  targetRoles: z.array(z.string().min(1)).min(1).max(5),
  interests: z.array(z.string().min(1)).max(15),
  location: z.string().min(2).max(120),
  workMode: z.enum(["remote", "hybrid", "onsite"]),
  selfDeclaredSkills: z
    .array(
      z.object({
        skillId: z.string().min(2),
        claimedLevel: z.enum(["Beginner", "Intermediate", "Advanced"]),
      })
    )
    .max(30),
});

export const assessmentSubmitSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedOptionIndex: z.number().int().min(0).max(10),
        timeSpentSec: z.number().int().min(0).max(3600).optional(),
      })
    )
    .min(1)
    .max(60),
});

export const createOpportunitySchema = z.object({
  title: z.string().min(4).max(140),
  type: z.enum([
    "internship",
    "job",
    "project",
    "apprenticeship",
    "course",
    "mentorship",
    "fdp",
    "training",
    "research",
    "consultancy",
    "guest_lecture",
  ]),
  audience: z.enum(["student", "academic", "both"]).default("student"),
  description: z.string().min(15).max(4000),
  location: z.string().min(2).max(120),
  workMode: z.enum(["remote", "hybrid", "onsite"]),
  duration: z.string().min(2).max(80),
  stipendOrPay: z.string().min(2).max(100),
  targetRoleId: z.string().optional(),
  learningOutcomes: z.array(z.string().min(2).max(200)).max(10).default([]),
  eligibility: z
    .object({
      minCgpa: z.number().min(0).max(10).optional(),
      minSemester: z.number().int().min(1).max(12).optional(),
      allowedBranches: z.array(z.string()).optional(),
      workModes: z.array(z.enum(["remote", "hybrid", "onsite"])).optional(),
    })
    .default({}),
  requiredSkills: z
    .array(
      z.object({
        skillId: z.string().min(2),
        requiredLevel: z.number().int().min(10).max(100),
        weight: z.number().min(0.01).max(1),
        isRequired: z.boolean().default(true),
      })
    )
    .min(1)
    .max(15),
});

export const createApplicationSchema = z.object({
  opportunityId: z.string().min(2),
  coverNote: z.string().max(1500).optional(),
  academicDetails: z
    .object({
      proposalSummary: z.string().max(1500).optional(),
      expectedDeliverable: z.string().max(500).optional(),
      availabilityHoursPerWeek: z.number().int().min(1).max(60).optional(),
    })
    .optional(),
});

export const updateApplicationStatusSchema = z.object({
  status: z.enum([
    "applied",
    "viewed",
    "shortlisted",
    "interview",
    "selected",
    "rejected",
    "withdrawn",
  ]).optional(),
  interviewScheduledAt: z.string().max(120).optional(),
  interviewMeetingUrl: z.string().max(300).optional(),
});

export const createFeedbackSchema = z.object({
  applicationId: z.string().min(2),
  ratings: z.object({
    overall: z.number().int().min(1).max(5),
    problemSolving: z.number().int().min(1).max(5),
    execution: z.number().int().min(1).max(5),
    communication: z.number().int().min(1).max(5),
  }),
  skillRatings: z.record(z.string(), z.number().int().min(0).max(100)),
  comments: z.string().min(5).max(1500),
  createsVerifiedEvidence: z.boolean().default(true),
});

export const verificationDecisionSchema = z.object({
  entityType: z.enum(["company", "skill_evidence"]),
  decision: z.enum(["verified", "rejected"]),
  note: z.string().max(500).optional(),
});

// Strict AI Output Schemas (PRD 4.5)
export const aiParseJobOutputSchema = z.object({
  extractedSkills: z
    .array(
      z.object({
        skillId: z.string().min(2),
        confidence: z.number().min(0).max(1),
        suggestedLevel: z.number().int().min(30).max(100),
        reason: z.string().min(3).max(200),
      })
    )
    .max(12),
});

export const aiExplainMatchOutputSchema = z.object({
  headline: z.string().min(5).max(240),
  reasons: z.array(z.string().min(5).max(300)).min(1).max(5),
  gapSummary: z.string().min(3).max(300),
  recommendedNextStep: z.string().min(5).max(240),
});

export const aiLearningPlanOutputSchema = z.object({
  planTitle: z.string().min(4).max(160),
  items: z
    .array(
      z.object({
        skillId: z.string().min(2),
        title: z.string().min(4).max(160),
        actionDescription: z.string().min(8).max(400),
        dayNumber: z.number().int().min(1).max(14),
      })
    )
    .min(1)
    .max(10),
});

export const aiMockInterviewOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string().min(1),
        skillId: z.string().min(2),
        question: z.string().min(10).max(400),
        focusArea: z.string().min(3).max(120),
      })
    )
    .min(1)
    .max(6),
});

export const aiMockEvalOutputSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  strengths: z.array(z.string().min(3).max(240)).min(1).max(4),
  improvements: z.array(z.string().min(3).max(240)).min(1).max(4),
  sampleBetterAnswer: z.string().min(10).max(600),
});

export const aiResumeSkillsOutputSchema = z.object({
  skills: z
    .array(
      z.object({
        skillId: z.string().min(2),
        claimedLevel: z.enum(["Beginner", "Intermediate", "Advanced"]),
        evidenceNote: z.string().min(3).max(160),
      })
    )
    .max(15),
});

export const aiCandidateBriefOutputSchema = z.object({
  summary: z.string().min(10).max(400),
  topRecommendations: z
    .array(
      z.object({
        candidateName: z.string().min(2).max(120),
        highlight: z.string().min(5).max(240),
        interviewFocus: z.string().min(5).max(200),
      })
    )
    .max(5),
});

export const aiProposalDraftOutputSchema = z.object({
  draft: z.string().min(20).max(1400),
  expectedDeliverable: z.string().max(400).optional(),
});

export const aiPracticeQuestionsOutputSchema = z.object({
  questions: z
    .array(
      z.object({
        prompt: z.string().min(10).max(400),
        options: z.array(z.string().min(1).max(200)).min(4).max(4),
        correctOptionIndex: z.number().int().min(0).max(3),
        explanation: z.string().min(8).max(350),
      })
    )
    .min(1)
    .max(5),
});

export const aiCohortAdvisorOutputSchema = z.object({
  headline: z.string().min(8).max(240),
  recommendations: z
    .array(
      z.object({
        title: z.string().min(4).max(140),
        actionType: z.string().min(2).max(60),
        rationale: z.string().min(8).max(320),
      })
    )
    .min(1)
    .max(5),
});
