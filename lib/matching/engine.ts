import { PortalDatabase } from "@/lib/db/seed-data";
import { getSkillById, inferParentSkills } from "@/lib/skills/taxonomy";
import {
  EligibilityCriteria,
  MatchResult,
  Opportunity,
  ScoreComponents,
  SkillEvidence,
  StudentProfile,
} from "@/lib/types/domain";

export interface SkillProfileSummary {
  userId: string;
  verifiedLevels: Record<string, number>;
  evidenceBySkill: Record<string, SkillEvidence[]>;
  selfDeclared: StudentProfile["selfDeclaredSkills"];
  strengths: Array<{ skillId: string; canonicalName: string; level: number; evidenceCount: number }>;
  gaps: Array<{ skillId: string; canonicalName: string; level: number; targetLevel: number; gap: number }>;
  readinessScore: number;
  lastUpdated: string;
}

/**
 * Aggregates ONLY verified/assessed/practical evidence (never inflating scores from self-declared claims).
 * Self-declared skills are returned separately per PRD Business Rule & Section 6.1.
 */
export function buildStudentSkillProfile(
  userId: string,
  db: PortalDatabase
): SkillProfileSummary {
  const profile = db.studentProfiles.find((p) => p.userId === userId);
  const userEvidence = db.skillEvidence.filter(
    (e) => e.userId === userId && e.source !== "self_declared" && e.status !== "rejected"
  );
  const latestAssessment = db.assessments
    .filter((a) => a.userId === userId)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))[0];

  const verifiedLevels: Record<string, number> = {};
  const evidenceBySkill: Record<string, SkillEvidence[]> = {};

  if (latestAssessment) {
    for (const [skillId, score] of Object.entries(latestAssessment.skillScores)) {
      verifiedLevels[skillId] = score;
    }
  }

  for (const ev of userEvidence) {
    if (!evidenceBySkill[ev.skillId]) {
      evidenceBySkill[ev.skillId] = [];
    }
    evidenceBySkill[ev.skillId].push(ev);

    // Verified or practical learning/feedback evidence overrides or boosts baseline score
    const countsTowardScore =
      ev.status === "verified" ||
      ev.source === "assessment" ||
      ev.source === "learning_plan" ||
      ev.source === "internship_feedback" ||
      ev.source === "application_outcome";

    if (countsTowardScore) {
      verifiedLevels[ev.skillId] = Math.max(verifiedLevels[ev.skillId] ?? 0, ev.level);
    }
  }

  // Infer baseline familiarity on parent skills (e.g., Next.js implies React/JS awareness) at 70% of child if absent
  const presentIds = Object.keys(verifiedLevels);
  for (const skillId of presentIds) {
    const parents = inferParentSkills([skillId]).filter((p) => p !== skillId);
    for (const parentId of parents) {
      if ((verifiedLevels[parentId] ?? 0) === 0) {
        verifiedLevels[parentId] = Math.round(verifiedLevels[skillId] * 0.7);
      }
    }
  }

  // Compute readiness against primary target role
  const primaryRoleId = profile?.targetRoles[0] ?? "ROLE_HEALTH_DATA_ANALYST";
  const targetRole = db.roles.find((r) => r.id === primaryRoleId);
  let readinessScore = 0;
  const gaps: SkillProfileSummary["gaps"] = [];

  if (targetRole) {
    let weightedSum = 0;
    let totalWeight = 0;
    for (const [skillId, weight] of Object.entries(targetRole.skillWeights)) {
      const current = verifiedLevels[skillId] ?? 0;
      const targetLevel = 75;
      weightedSum += Math.min(100, (current / targetLevel) * 100) * weight;
      totalWeight += weight;

      if (current < targetLevel) {
        gaps.push({
          skillId,
          canonicalName: getSkillById(skillId)?.canonicalName ?? skillId,
          level: current,
          targetLevel,
          gap: targetLevel - current,
        });
      }
    }
    readinessScore = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
  }

  const strengths = Object.entries(verifiedLevels)
    .filter(([, level]) => level >= 70)
    .sort((a, b) => b[1] - a[1])
    .map(([skillId, level]) => ({
      skillId,
      canonicalName: getSkillById(skillId)?.canonicalName ?? skillId,
      level,
      evidenceCount: evidenceBySkill[skillId]?.length ?? 1,
    }));

  gaps.sort((a, b) => b.gap - a.gap);

  return {
    userId,
    verifiedLevels,
    evidenceBySkill,
    selfDeclared: profile?.selfDeclaredSkills ?? [],
    strengths,
    gaps,
    readinessScore,
    lastUpdated: latestAssessment?.completedAt ?? profile?.updatedAt ?? new Date().toISOString(),
  };
}

export function evaluateEligibility(
  profile: StudentProfile,
  criteria: EligibilityCriteria
): { eligible: boolean; failedConditions: string[] } {
  const failedConditions: string[] = [];

  if (criteria.minCgpa !== undefined && profile.cgpa < criteria.minCgpa) {
    failedConditions.push(
      `Minimum CGPA ${criteria.minCgpa.toFixed(1)} required (yours: ${profile.cgpa.toFixed(1)})`
    );
  }
  if (criteria.minSemester !== undefined && profile.semester < criteria.minSemester) {
    failedConditions.push(
      `Minimum semester ${criteria.minSemester} required (yours: ${profile.semester})`
    );
  }
  if (
    criteria.allowedBranches &&
    criteria.allowedBranches.length > 0 &&
    !criteria.allowedBranches.some(
      (b) => b.toLowerCase() === profile.branch.toLowerCase()
    )
  ) {
    failedConditions.push(
      `Restricted to branches: ${criteria.allowedBranches.join(", ")}`
    );
  }
  if (
    criteria.maxGraduationYear !== undefined &&
    profile.graduationYear > criteria.maxGraduationYear
  ) {
    failedConditions.push(
      `Graduation year must be <= ${criteria.maxGraduationYear} (yours: ${profile.graduationYear})`
    );
  }
  if (
    criteria.workModes &&
    criteria.workModes.length > 0 &&
    !criteria.workModes.includes(profile.workMode)
  ) {
    failedConditions.push(
      `Requires work mode: ${criteria.workModes.join(" or ")}`
    );
  }

  return {
    eligible: failedConditions.length === 0,
    failedConditions,
  };
}

export function scoreOpportunityForStudent(
  profile: StudentProfile,
  verifiedLevels: Record<string, number>,
  opportunity: Opportunity
): MatchResult {
  const { eligible, failedConditions } = evaluateEligibility(
    profile,
    opportunity.eligibility
  );

  let weightedSkillScore = 0;
  let totalWeight = 0;
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  const skillGaps: MatchResult["skillGaps"] = [];

  for (const req of opportunity.requiredSkills) {
    const current = verifiedLevels[req.skillId] ?? 0;
    const ratio = Math.min(1, current / Math.max(1, req.requiredLevel));
    weightedSkillScore += ratio * 100 * req.weight;
    totalWeight += req.weight;

    const canonicalName = getSkillById(req.skillId)?.canonicalName ?? req.skillId;
    if (current >= req.requiredLevel) {
      matchedSkills.push(req.skillId);
    } else {
      missingSkills.push(req.skillId);
      skillGaps.push({
        skillId: req.skillId,
        canonicalName,
        currentLevel: current,
        requiredLevel: req.requiredLevel,
        gap: req.requiredLevel - current,
        weight: req.weight,
      });
    }
  }

  skillGaps.sort((a, b) => b.gap * b.weight - a.gap * a.weight);

  const skillComponent =
    totalWeight > 0 ? Math.round(weightedSkillScore / totalWeight) : 70;

  const roleComponent = !opportunity.targetRoleId
    ? 80
    : profile.targetRoles.includes(opportunity.targetRoleId)
    ? 100
    : 45;

  const oppText = `${opportunity.title} ${opportunity.description} ${opportunity.learningOutcomes.join(" ")}`.toLowerCase();
  const matchedInterests = profile.interests.filter((interest) =>
    oppText.includes(interest.toLowerCase())
  );
  const interestComponent =
    profile.interests.length === 0
      ? 70
      : Math.min(100, 50 + Math.round((matchedInterests.length / Math.min(3, profile.interests.length)) * 50));

  const locationComponent =
    opportunity.workMode === "remote" ||
    opportunity.location.toLowerCase().includes(profile.location.toLowerCase())
      ? 100
      : opportunity.workMode === profile.workMode
      ? 85
      : 60;

  const components: ScoreComponents = {
    skill: skillComponent,
    eligibility: eligible ? 100 : 0,
    role: roleComponent,
    interest: interestComponent,
    location: locationComponent,
  };

  // DEC-01: Hard eligibility gate first; weights = 0.70 skill + 0.15 role + 0.10 interest + 0.05 location
  const rawScore = Math.round(
    0.7 * components.skill +
      0.15 * components.role +
      0.1 * components.interest +
      0.05 * components.location
  );

  const score = eligible ? rawScore : 0;

  const matchedCount = matchedSkills.length;
  const totalCount = opportunity.requiredSkills.length;
  const missingNames = skillGaps.map((g) => g.canonicalName);

  let summaryReason = "";
  let nextAction = "";

  if (!eligible) {
    summaryReason = `Not eligible: ${failedConditions.join("; ")}. (Skill fit would be ${skillComponent}%).`;
    nextAction = "Review eligibility criteria or choose opportunities matching your semester/CGPA.";
  } else if (missingNames.length === 0) {
    summaryReason = `Matched all ${totalCount} required skills for ${opportunity.title}.`;
    nextAction = "Ready to apply now with strong verified evidence.";
  } else {
    summaryReason = `Matched ${matchedCount} of ${totalCount} required skills; gap: ${missingNames.join(", ")}.`;
    nextAction = `Close top gap (${missingNames[0]}) in your Learning Plan to raise rank.`;
  }

  return {
    opportunityId: opportunity.id,
    eligible,
    failedConditions,
    score,
    rawScore,
    components,
    matchedSkills,
    missingSkills,
    skillGaps,
    summaryReason,
    nextAction,
  };
}

export function rankOpportunitiesForStudent(
  userId: string,
  db: PortalDatabase,
  options?: { includeAcademicOnly?: boolean; includeIneligible?: boolean }
): Array<{ opportunity: Opportunity; match: MatchResult }> {
  const profile = db.studentProfiles.find((p) => p.userId === userId);
  if (!profile) return [];

  const summary = buildStudentSkillProfile(userId, db);
  const includeIneligible = options?.includeIneligible ?? true;

  const list = db.opportunities
    .filter((o) => o.status === "open")
    .filter((o) => options?.includeAcademicOnly || o.audience !== "academic")
    .map((opportunity) => ({
      opportunity,
      match: scoreOpportunityForStudent(profile, summary.verifiedLevels, opportunity),
    }))
    .filter((item) => includeIneligible || item.match.eligible);

  // Eligible items first, sorted by deterministic score descending, then raw skill fit
  list.sort((a, b) => {
    if (a.match.eligible !== b.match.eligible) {
      return a.match.eligible ? -1 : 1;
    }
    if (b.match.score !== a.match.score) {
      return b.match.score - a.match.score;
    }
    return b.match.rawScore - a.match.rawScore;
  });

  return list;
}

export function rankCandidatesForOpportunity(
  opportunityId: string,
  db: PortalDatabase
): Array<{
  userId: string;
  name: string;
  branch: string;
  semester: number;
  cgpa: number;
  match: MatchResult;
  verifiedEvidenceCount: number;
  selfDeclaredCount: number;
  applicationStatus?: string;
  applicationId?: string;
}> {
  const opportunity = db.opportunities.find((o) => o.id === opportunityId);
  if (!opportunity) return [];

  const results = db.studentProfiles.map((profile) => {
    const user = db.users.find((u) => u.id === profile.userId);
    const summary = buildStudentSkillProfile(profile.userId, db);
    const match = scoreOpportunityForStudent(
      profile,
      summary.verifiedLevels,
      opportunity
    );
    const application = db.applications.find(
      (a) => a.opportunityId === opportunityId && a.userId === profile.userId
    );
    const verifiedEvidenceCount = db.skillEvidence.filter(
      (e) => e.userId === profile.userId && e.status === "verified"
    ).length;

    return {
      userId: profile.userId,
      name: user?.name ?? "Student",
      branch: profile.branch,
      semester: profile.semester,
      cgpa: profile.cgpa,
      match,
      verifiedEvidenceCount,
      selfDeclaredCount: profile.selfDeclaredSkills.length,
      applicationStatus: application?.status,
      applicationId: application?.id,
    };
  });

  results.sort((a, b) => {
    if (a.match.eligible !== b.match.eligible) {
      return a.match.eligible ? -1 : 1;
    }
    return b.match.score - a.match.score;
  });

  return results;
}
