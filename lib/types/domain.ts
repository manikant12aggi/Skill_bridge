export type UserRole =
  | "student"
  | "industry"
  | "academic"
  | "institution_admin"
  | "platform_admin";

export type WorkMode = "remote" | "hybrid" | "onsite";

export type VerificationStatus = "pending" | "verified" | "rejected";

export type ApplicationStatus =
  | "applied"
  | "viewed"
  | "shortlisted"
  | "interview"
  | "selected"
  | "rejected"
  | "withdrawn";

export type OpportunityType =
  | "internship"
  | "job"
  | "project"
  | "apprenticeship"
  | "course"
  | "mentorship"
  | "fdp"
  | "training"
  | "research"
  | "consultancy"
  | "guest_lecture";

export type EvidenceSource =
  | "assessment"
  | "self_declared"
  | "certificate"
  | "project"
  | "learning_plan"
  | "internship_feedback"
  | "application_outcome";

export type EvidenceStatus = "unverified" | "pending" | "verified" | "rejected";

export interface User {
  id: string;
  authId: string;
  role: UserRole;
  name: string;
  email: string;
  passwordHash?: string;
  status: "active" | "inactive" | "suspended";
  createdAt: string;
}

export interface Institution {
  id: string;
  name: string;
  code: string;
  adminUserId: string;
}

export interface Cohort {
  id: string;
  institutionId: string;
  name: string;
  branch: string;
  graduationYear: number;
  semester: number;
}

export interface SelfDeclaredSkill {
  skillId: string;
  claimedLevel: "Beginner" | "Intermediate" | "Advanced";
}

export interface StudentProfile {
  userId: string;
  institutionId: string;
  cohortId: string;
  education: string;
  branch: string;
  semester: number;
  cgpa: number;
  graduationYear: number;
  targetRoles: string[];
  interests: string[];
  location: string;
  workMode: WorkMode;
  selfDeclaredSkills: SelfDeclaredSkill[];
  portfolioPublic?: boolean;
  updatedAt: string;
}

export interface FacultyProfile {
  userId: string;
  institutionId: string;
  discipline: string;
  researchInterests: string[];
  teachingAreas: string[];
  skills: string[];
  experienceYears: number;
  updatedAt: string;
}

export interface Company {
  id: string;
  ownerUserId: string;
  name: string;
  website?: string;
  sector: string;
  verificationStatus: VerificationStatus;
  verifiedBy?: string;
  verifiedAt?: string;
}

export type SkillCategory =
  | "Programming"
  | "Data/AI"
  | "Cloud/DevOps"
  | "Cybersecurity"
  | "Design"
  | "Domain Knowledge"
  | "Communication"
  | "Leadership"
  | "Professional Skills";

export interface Skill {
  id: string;
  canonicalName: string;
  category: SkillCategory;
  synonyms: string[];
  parentId?: string;
}

export interface TargetRole {
  id: string;
  name: string;
  description: string;
  skillWeights: Record<string, number>;
}

export interface AssessmentQuestion {
  id: string;
  skillId: string;
  skillType: "technical" | "soft";
  difficulty: "beginner" | "intermediate" | "advanced";
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
}

export interface Assessment {
  id: string;
  userId: string;
  version: string;
  startedAt: string;
  completedAt: string;
  overallScore: number;
  skillScores: Record<string, number>;
}

export interface SkillEvidence {
  id: string;
  userId: string;
  skillId: string;
  source: EvidenceSource;
  level: number; // 0..100
  title: string;
  status: EvidenceStatus;
  evidenceUrl?: string;
  storagePath?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface EligibilityCriteria {
  minCgpa?: number;
  minSemester?: number;
  allowedBranches?: string[];
  maxGraduationYear?: number;
  workModes?: WorkMode[];
  requiredVerification?: boolean;
}

export interface OpportunitySkillRequirement {
  skillId: string;
  requiredLevel: number; // 0..100
  weight: number;
  isRequired: boolean;
}

export interface Opportunity {
  id: string;
  ownerCompanyId?: string;
  ownerUserId: string;
  companyName?: string;
  companyVerified?: boolean;
  audience: "student" | "academic" | "both";
  type: OpportunityType;
  title: string;
  description: string;
  location: string;
  workMode: WorkMode;
  duration: string;
  stipendOrPay: string;
  targetRoleId?: string;
  learningOutcomes: string[];
  eligibility: EligibilityCriteria;
  requiredSkills: OpportunitySkillRequirement[];
  status: "open" | "closed" | "draft";
  createdAt: string;
}

export interface ScoreComponents {
  skill: number;
  eligibility: number; // 100 on pass, 0 on fail
  role: number;
  interest: number;
  location: number;
}

export interface MatchResult {
  opportunityId: string;
  eligible: boolean;
  failedConditions: string[];
  score: number; // 0..100 (0 when not eligible or computed with capped display)
  rawScore: number;
  components: ScoreComponents;
  matchedSkills: string[];
  missingSkills: string[];
  skillGaps: Array<{
    skillId: string;
    canonicalName: string;
    currentLevel: number;
    requiredLevel: number;
    gap: number;
    weight: number;
  }>;
  summaryReason: string;
  nextAction: string;
}

export interface Application {
  id: string;
  opportunityId: string;
  userId: string;
  status: ApplicationStatus;
  compatibilityScore: number;
  scoreBreakdown: ScoreComponents;
  coverNote?: string;
  interviewScheduledAt?: string;
  interviewMeetingUrl?: string;
  academicDetails?: {
    proposalSummary?: string;
    expectedDeliverable?: string;
    availabilityHoursPerWeek?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface LearningItem {
  id: string;
  title: string;
  provider: string;
  skillIds: string[];
  url: string;
  costType: "free" | "freemium";
  estimatedHours: number;
  itemType: "course" | "project" | "practice";
}

export interface PlanItem {
  id: string;
  planId: string;
  learningItemId?: string;
  skillId: string;
  title: string;
  actionDescription: string;
  dayNumber: number;
  status: "todo" | "in_progress" | "completed";
  completedAt?: string;
}

export interface LearningPlan {
  id: string;
  userId: string;
  targetRoleId: string;
  generatedBy: "gemini" | "rule_fallback";
  provenance: {
    model?: string;
    promptVersion: string;
    cached: boolean;
    generatedAt: string;
  };
  status: "active" | "completed" | "archived";
  items: PlanItem[];
  createdAt: string;
}

export interface Mentorship {
  id: string;
  mentorUserId: string;
  menteeUserId: string;
  opportunityId?: string;
  topic: string;
  status: "requested" | "active" | "completed" | "declined";
  scheduledAt?: string;
  meetingUrl?: string;
  createdAt: string;
}

export interface PortalMessage {
  id: string;
  contextType: "application" | "mentorship";
  contextId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  createdAt: string;
}

export interface SavedOpportunity {
  id: string;
  userId: string;
  opportunityId: string;
  createdAt: string;
}

export interface Feedback {
  id: string;
  applicationId: string;
  mentorId: string;
  ratings: {
    overall: number;
    problemSolving: number;
    execution: number;
    communication: number;
  };
  skillRatings: Record<string, number>;
  comments: string;
  createsVerifiedEvidence: boolean;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName?: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export type SubscriptionTier = "free" | "student_pro" | "partner_pro";
export type BillingCycle = "monthly" | "annual";
export type PaymentMethodType = "upi" | "card" | "netbanking" | "stripe";

export interface SubscriptionRecord {
  id: string;
  userId: string;
  tier: SubscriptionTier;
  billingCycle: BillingCycle;
  status: "active" | "canceled" | "past_due";
  provider: "sandbox" | "stripe";
  providerReference?: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  updatedAt: string;
}

export interface PaymentTransaction {
  id: string;
  userId: string;
  tier: Exclude<SubscriptionTier, "free">;
  billingCycle: BillingCycle;
  amountInr: number;
  discountInr: number;
  promoCode?: string;
  currency: "INR";
  paymentMethod: PaymentMethodType;
  paymentReference: string;
  invoiceNumber: string;
  status: "paid" | "failed" | "refunded";
  createdAt: string;
}
