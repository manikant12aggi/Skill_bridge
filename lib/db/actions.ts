import { PortalDatabase } from "@/lib/db/seed-data";
import {
  canUpdateApplicationStatus,
  canVerifyEntities,
} from "@/lib/auth/access-control";
import {
  buildStudentSkillProfile,
  scoreOpportunityForStudent,
} from "@/lib/matching/engine";
import { getSkillById } from "@/lib/skills/taxonomy";
import {
  Application,
  ApplicationStatus,
  Feedback,
  LearningPlan,
  PlanItem,
  User,
} from "@/lib/types/domain";

export function createDeterministicLearningPlan(
  userId: string,
  targetRoleId: string,
  db: PortalDatabase
): LearningPlan {
  const summary = buildStudentSkillProfile(userId, db);
  const role = db.roles.find((r) => r.id === targetRoleId) ?? db.roles[0];

  // Prioritize gaps from the target role, or general low-level skills
  const gapSkillIds = summary.gaps.map((g) => g.skillId);
  if (gapSkillIds.length === 0 && role) {
    gapSkillIds.push(...Object.keys(role.skillWeights).slice(0, 3));
  }

  const items: PlanItem[] = [];
  const planId = `plan-${userId}-${Date.now()}`;
  let day = 2;

  for (const skillId of gapSkillIds.slice(0, 5)) {
    const learningItem = db.learningItems.find((li) =>
      li.skillIds.includes(skillId)
    );
    const skillName = getSkillById(skillId)?.canonicalName ?? skillId;
    const current = summary.verifiedLevels[skillId] ?? 0;

    items.push({
      id: `pi-${skillId}-${Date.now()}-${items.length}`,
      planId,
      learningItemId: learningItem?.id,
      skillId,
      title: learningItem
        ? learningItem.title
        : `Practice & Build Evidence: ${skillName}`,
      actionDescription: `Raise ${skillName} from ${current}/100 to >= 75/100 via structured exercises and mini-project evidence.`,
      dayNumber: Math.min(14, day),
      status: "todo",
    });
    day += 3;
  }

  const plan: LearningPlan = {
    id: planId,
    userId,
    targetRoleId: role?.id ?? targetRoleId,
    generatedBy: "rule_fallback",
    provenance: {
      promptVersion: "v1.0-deterministic",
      cached: false,
      generatedAt: new Date().toISOString(),
    },
    status: "active",
    items,
    createdAt: new Date().toISOString(),
  };

  // Archive old plans for user
  for (const existing of db.learningPlans) {
    if (existing.userId === userId && existing.status === "active") {
      existing.status = "archived";
    }
  }
  db.learningPlans.push(plan);
  return plan;
}

export function completePlanItemAndRecordEvidence(
  actor: User,
  planItemId: string,
  db: PortalDatabase
): {
  ok: boolean;
  error?: string;
  planItem?: PlanItem;
  newSkillLevel?: number;
} {
  let targetPlan: LearningPlan | undefined;
  let targetItem: PlanItem | undefined;

  for (const plan of db.learningPlans) {
    const found = plan.items.find((i) => i.id === planItemId);
    if (found) {
      targetPlan = plan;
      targetItem = found;
      break;
    }
  }

  if (!targetPlan || !targetItem) {
    return { ok: false, error: "Learning plan item not found." };
  }
  if (targetPlan.userId !== actor.id && actor.role !== "platform_admin") {
    return { ok: false, error: "Forbidden: cannot complete another user's learning item." };
  }

  const now = new Date().toISOString();
  targetItem.status = "completed";
  targetItem.completedAt = now;

  // Compute boosted skill level (>= 76 to close typical 70-75 gap thresholds)
  const summary = buildStudentSkillProfile(targetPlan.userId, db);
  const current = summary.verifiedLevels[targetItem.skillId] ?? 40;
  const newLevel = Math.min(92, Math.max(76, current + 30));
  const skillName = getSkillById(targetItem.skillId)?.canonicalName ?? targetItem.skillId;

  db.skillEvidence.push({
    id: `ev-plan-${targetItem.id}`,
    userId: targetPlan.userId,
    skillId: targetItem.skillId,
    source: "learning_plan",
    level: newLevel,
    title: `Completed Learning Plan: ${targetItem.title} (${skillName})`,
    status: "verified",
    verifiedBy: "usr-plat-admin",
    verifiedAt: now,
    createdAt: now,
  });

  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: actor.id,
    actorName: actor.name,
    action: "learning_plan.item_completed",
    entityType: "plan_item",
    entityId: targetItem.id,
    metadata: { skillId: targetItem.skillId, newLevel },
    createdAt: now,
  });

  if (targetPlan.items.every((i) => i.status === "completed")) {
    targetPlan.status = "completed";
  }

  return { ok: true, planItem: targetItem, newSkillLevel: newLevel };
}

export function applyToOpportunity(
  actor: User,
  opportunityId: string,
  coverNote: string | undefined,
  academicDetails: Application["academicDetails"] | undefined,
  db: PortalDatabase
): { ok: boolean; statusCode: number; error?: string; application?: Application } {
  const opp = db.opportunities.find((o) => o.id === opportunityId);
  if (!opp || opp.status !== "open") {
    return { ok: false, statusCode: 404, error: "Opportunity not found or closed." };
  }

  // TC-3: Duplicate application check
  const existing = db.applications.find(
    (a) => a.opportunityId === opportunityId && a.userId === actor.id
  );
  if (existing) {
    return {
      ok: false,
      statusCode: 409,
      error: "Duplicate application rejected: you have already applied to this opportunity.",
    };
  }

  let compatibilityScore = 75;
  let scoreBreakdown = { skill: 75, eligibility: 100, role: 80, interest: 75, location: 80 };

  if (actor.role === "student") {
    const profile = db.studentProfiles.find((p) => p.userId === actor.id);
    if (!profile) {
      return { ok: false, statusCode: 400, error: "Complete student onboarding first." };
    }
    const summary = buildStudentSkillProfile(actor.id, db);
    const match = scoreOpportunityForStudent(profile, summary.verifiedLevels, opp);
    if (!match.eligible) {
      return {
        ok: false,
        statusCode: 400,
        error: `Not eligible: ${match.failedConditions.join("; ")}`,
      };
    }
    compatibilityScore = match.score;
    scoreBreakdown = match.components;
  }

  const now = new Date().toISOString();
  const application: Application = {
    id: `app-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    opportunityId,
    userId: actor.id,
    status: "applied",
    compatibilityScore,
    scoreBreakdown,
    coverNote,
    academicDetails,
    createdAt: now,
    updatedAt: now,
  };

  db.applications.push(application);
  db.notifications.push({
    id: `notif-${Date.now()}`,
    userId: opp.ownerUserId,
    type: "new_application",
    title: `New application for ${opp.title}`,
    body: `${actor.name} applied (Compatibility: ${compatibilityScore}%).`,
    link: "/industry",
    isRead: false,
    createdAt: now,
  });

  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: actor.id,
    actorName: actor.name,
    action: "application.created",
    entityType: "application",
    entityId: application.id,
    metadata: { opportunityId, compatibilityScore },
    createdAt: now,
  });

  return { ok: true, statusCode: 201, application };
}

export function updateApplicationStatusAction(
  actor: User,
  applicationId: string,
  nextStatus: ApplicationStatus,
  db: PortalDatabase
): { ok: boolean; statusCode: number; error?: string; application?: Application } {
  const application = db.applications.find((a) => a.id === applicationId);
  if (!application) {
    return { ok: false, statusCode: 404, error: "Application not found." };
  }

  if (!canUpdateApplicationStatus(actor, application, nextStatus, db)) {
    return {
      ok: false,
      statusCode: 403,
      error: "Forbidden: you are not authorized to change this application status.",
    };
  }

  const prevStatus = application.status;
  const now = new Date().toISOString();
  application.status = nextStatus;
  application.updatedAt = now;

  if (nextStatus === "selected") {
    const opp = db.opportunities.find((o) => o.id === application.opportunityId);
    const primarySkill = opp?.requiredSkills[0]?.skillId;
    if (primarySkill) {
      db.skillEvidence.push({
        id: `ev-outcome-${application.id}`,
        userId: application.userId,
        skillId: primarySkill,
        source: "application_outcome",
        level: 85,
        title: `Selected for ${opp?.title ?? "Opportunity"}`,
        status: "verified",
        verifiedBy: actor.id,
        verifiedAt: now,
        createdAt: now,
      });
    }
  }

  db.notifications.push({
    id: `notif-${Date.now()}`,
    userId: application.userId,
    type: "application_status",
    title: `Application status updated: ${nextStatus}`,
    body: `Your application status changed from ${prevStatus} to ${nextStatus}.`,
    link: actor.role === "academic" ? "/academic" : "/student",
    isRead: false,
    createdAt: now,
  });

  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: actor.id,
    actorName: actor.name,
    action: "application.status_updated",
    entityType: "application",
    entityId: application.id,
    metadata: { from: prevStatus, to: nextStatus },
    createdAt: now,
  });

  return { ok: true, statusCode: 200, application };
}

export function submitPostOutcomeFeedbackAction(
  actor: User,
  input: {
    applicationId: string;
    ratings: Feedback["ratings"];
    skillRatings: Record<string, number>;
    comments: string;
    createsVerifiedEvidence: boolean;
  },
  db: PortalDatabase
): { ok: boolean; statusCode: number; error?: string; feedback?: Feedback } {
  const app = db.applications.find((a) => a.id === input.applicationId);
  if (!app) {
    return { ok: false, statusCode: 404, error: "Application not found." };
  }
  const opp = db.opportunities.find((o) => o.id === app.opportunityId);
  if (!opp || (opp.ownerUserId !== actor.id && actor.role !== "platform_admin")) {
    return { ok: false, statusCode: 403, error: "Forbidden: not owner of this opportunity." };
  }

  const now = new Date().toISOString();
  const feedback: Feedback = {
    id: `fb-${Date.now()}`,
    applicationId: input.applicationId,
    mentorId: actor.id,
    ratings: input.ratings,
    skillRatings: input.skillRatings,
    comments: input.comments,
    createsVerifiedEvidence: input.createsVerifiedEvidence,
    createdAt: now,
  };
  db.feedback.push(feedback);

  if (input.createsVerifiedEvidence) {
    for (const [skillId, level] of Object.entries(input.skillRatings)) {
      const skillName = getSkillById(skillId)?.canonicalName ?? skillId;
      db.skillEvidence.push({
        id: `ev-fb-${feedback.id}-${skillId}`,
        userId: app.userId,
        skillId,
        source: "internship_feedback",
        level,
        title: `Verified Mentor Feedback (${opp.companyName ?? "Industry"}): ${skillName}`,
        status: "verified",
        verifiedBy: actor.id,
        verifiedAt: now,
        createdAt: now,
      });
    }
  }

  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: actor.id,
    actorName: actor.name,
    action: "feedback.submitted",
    entityType: "feedback",
    entityId: feedback.id,
    metadata: { applicationId: app.id, skillsVerified: Object.keys(input.skillRatings) },
    createdAt: now,
  });

  return { ok: true, statusCode: 201, feedback };
}

export function verifyQueueEntityAction(
  actor: User,
  entityType: "company" | "skill_evidence",
  entityId: string,
  decision: "verified" | "rejected",
  db: PortalDatabase
): { ok: boolean; statusCode: number; error?: string } {
  if (!canVerifyEntities(actor)) {
    return { ok: false, statusCode: 403, error: "Forbidden: admin role required." };
  }

  const now = new Date().toISOString();
  if (entityType === "company") {
    const company = db.companies.find((c) => c.id === entityId);
    if (!company) return { ok: false, statusCode: 404, error: "Company not found." };
    company.verificationStatus = decision;
    company.verifiedBy = actor.id;
    company.verifiedAt = now;
    for (const opp of db.opportunities) {
      if (opp.ownerCompanyId === company.id) {
        opp.companyVerified = decision === "verified";
      }
    }
  } else {
    const ev = db.skillEvidence.find((e) => e.id === entityId);
    if (!ev) return { ok: false, statusCode: 404, error: "Evidence record not found." };
    ev.status = decision;
    ev.verifiedBy = actor.id;
    ev.verifiedAt = now;
  }

  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: actor.id,
    actorName: actor.name,
    action: `${entityType}.${decision}`,
    entityType,
    entityId,
    metadata: { decision },
    createdAt: now,
  });

  return { ok: true, statusCode: 200 };
}
