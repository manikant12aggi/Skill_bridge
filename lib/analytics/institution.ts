import { PortalDatabase } from "@/lib/db/seed-data";
import { buildStudentSkillProfile } from "@/lib/matching/engine";
import { getSkillById } from "@/lib/skills/taxonomy";

export interface InstitutionAnalytics {
  totalStudents: number;
  averageReadinessScore: number;
  placementReadyCount: number;
  placementReadinessRate: number;
  internshipParticipationRate: number;
  totalApplications: number;
  shortlistRatio: number;
  selectionRatio: number;
  verificationRate: number;
  pendingVerificationsCount: number;
  pipelineByStatus: Record<string, number>;
  topSkillGaps: Array<{ skillId: string; canonicalName: string; affectedStudents: number; avgGap: number }>;
  industryDemand: Array<{ skillId: string; canonicalName: string; category: string; demandCount: number }>;
  academicParticipationCount: number;
}

export function computeInstitutionAnalytics(db: PortalDatabase): InstitutionAnalytics {
  const students = db.studentProfiles;
  const totalStudents = students.length;

  let readinessSum = 0;
  let placementReadyCount = 0;
  const gapAccumulator = new Map<string, { count: number; totalGap: number }>();

  for (const stu of students) {
    const profile = buildStudentSkillProfile(stu.userId, db);
    readinessSum += profile.readinessScore;
    if (profile.readinessScore >= 75) {
      placementReadyCount += 1;
    }
    for (const g of profile.gaps) {
      const curr = gapAccumulator.get(g.skillId) ?? { count: 0, totalGap: 0 };
      curr.count += 1;
      curr.totalGap += g.gap;
      gapAccumulator.set(g.skillId, curr);
    }
  }

  const averageReadinessScore =
    totalStudents > 0 ? Math.round(readinessSum / totalStudents) : 0;
  const placementReadinessRate =
    totalStudents > 0 ? Math.round((placementReadyCount / totalStudents) * 100) : 0;

  const studentIds = new Set(students.map((s) => s.userId));
  const studentApps = db.applications.filter((a) => studentIds.has(a.userId));

  const pipelineByStatus: Record<string, number> = {
    applied: 0,
    viewed: 0,
    shortlisted: 0,
    interview: 0,
    selected: 0,
    rejected: 0,
    withdrawn: 0,
  };
  for (const app of studentApps) {
    pipelineByStatus[app.status] = (pipelineByStatus[app.status] ?? 0) + 1;
  }

  const activeOrCompletedInterns = new Set(
    studentApps
      .filter((a) => ["shortlisted", "interview", "selected"].includes(a.status))
      .map((a) => a.userId)
  );
  const internshipParticipationRate =
    totalStudents > 0
      ? Math.round((activeOrCompletedInterns.size / totalStudents) * 100)
      : 0;

  const totalApplications = studentApps.length;
  const shortlistedPlus =
    (pipelineByStatus.shortlisted ?? 0) +
    (pipelineByStatus.interview ?? 0) +
    (pipelineByStatus.selected ?? 0);
  const shortlistRatio =
    totalApplications > 0 ? Math.round((shortlistedPlus / totalApplications) * 100) : 0;
  const selectionRatio =
    totalApplications > 0
      ? Math.round(((pipelineByStatus.selected ?? 0) / totalApplications) * 100)
      : 0;

  const verifiableEvidence = db.skillEvidence.filter((e) => e.source !== "self_declared");
  const verifiedCount = verifiableEvidence.filter((e) => e.status === "verified").length;
  const verificationRate =
    verifiableEvidence.length > 0
      ? Math.round((verifiedCount / verifiableEvidence.length) * 100)
      : 0;

  const pendingCompanies = db.companies.filter((c) => c.verificationStatus === "pending").length;
  const pendingEvidence = db.skillEvidence.filter((e) => e.status === "pending").length;

  const topSkillGaps = Array.from(gapAccumulator.entries())
    .map(([skillId, data]) => ({
      skillId,
      canonicalName: getSkillById(skillId)?.canonicalName ?? skillId,
      affectedStudents: data.count,
      avgGap: Math.round(data.totalGap / data.count),
    }))
    .sort((a, b) => b.affectedStudents - a.affectedStudents || b.avgGap - a.avgGap)
    .slice(0, 6);

  const demandMap = new Map<string, number>();
  for (const opp of db.opportunities.filter((o) => o.status === "open")) {
    for (const req of opp.requiredSkills) {
      demandMap.set(req.skillId, (demandMap.get(req.skillId) ?? 0) + 1);
    }
  }
  const industryDemand = Array.from(demandMap.entries())
    .map(([skillId, demandCount]) => {
      const skill = getSkillById(skillId);
      return {
        skillId,
        canonicalName: skill?.canonicalName ?? skillId,
        category: skill?.category ?? "General",
        demandCount,
      };
    })
    .sort((a, b) => b.demandCount - a.demandCount)
    .slice(0, 8);

  const academicIds = new Set(
    db.users.filter((u) => u.role === "academic").map((u) => u.id)
  );
  const academicParticipationCount = db.applications.filter((a) =>
    academicIds.has(a.userId)
  ).length;

  return {
    totalStudents,
    averageReadinessScore,
    placementReadyCount,
    placementReadinessRate,
    internshipParticipationRate,
    totalApplications,
    shortlistRatio,
    selectionRatio,
    verificationRate,
    pendingVerificationsCount: pendingCompanies + pendingEvidence,
    pipelineByStatus,
    topSkillGaps,
    industryDemand,
    academicParticipationCount,
  };
}
