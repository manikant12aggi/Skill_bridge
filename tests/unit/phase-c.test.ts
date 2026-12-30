import { describe, it, expect, beforeEach } from "vitest";
import { resetDemoDb } from "@/lib/db/store";
import { PortalDatabase } from "@/lib/db/seed-data";
import { computeInstitutionAnalytics } from "@/lib/analytics/institution";
import {
  applyToOpportunity,
  verifyQueueEntityAction,
} from "@/lib/db/actions";

describe("Phase C: Industry, Institution & Academic Modules", () => {
  let db: PortalDatabase;

  beforeEach(() => {
    db = resetDemoDb();
  });

  it("computes >= 5 meaningful Institution KPIs from live application & assessment records", () => {
    const analytics = computeInstitutionAnalytics(db);

    expect(analytics.totalStudents).toBeGreaterThanOrEqual(3);
    expect(analytics.averageReadinessScore).toBeGreaterThan(0);
    expect(analytics.placementReadinessRate).toBeGreaterThanOrEqual(0);
    expect(analytics.internshipParticipationRate).toBeGreaterThanOrEqual(0);
    expect(analytics.shortlistRatio).toBeGreaterThan(0);
    expect(analytics.topSkillGaps.length).toBeGreaterThan(0);
    expect(analytics.industryDemand.length).toBeGreaterThan(0);
    expect(analytics.pendingVerificationsCount).toBeGreaterThanOrEqual(2);
  });

  it("allows institution admin to verify pending company and certificate and records audit logs", () => {
    const tpo = db.users.find((u) => u.id === "usr-inst-tpo")!;
    const ananya = db.users.find((u) => u.id === "usr-stu-ananya")!;

    // Non-admin rejected
    const denied = verifyQueueEntityAction(ananya, "company", "comp-vedacloud", "verified", db);
    expect(denied.ok).toBe(false);
    expect(denied.statusCode).toBe(403);

    // Admin approves pending company
    const beforeAuditCount = db.auditLogs.length;
    const approvedCompany = verifyQueueEntityAction(
      tpo,
      "company",
      "comp-vedacloud",
      "verified",
      db
    );
    expect(approvedCompany.ok).toBe(true);
    expect(db.companies.find((c) => c.id === "comp-vedacloud")?.verificationStatus).toBe("verified");
    expect(db.auditLogs.length).toBe(beforeAuditCount + 1);

    // Admin verifies pending certificate evidence
    const approvedCert = verifyQueueEntityAction(
      tpo,
      "skill_evidence",
      "ev-kavya-ayush",
      "verified",
      db
    );
    expect(approvedCert.ok).toBe(true);
    expect(db.skillEvidence.find((e) => e.id === "ev-kavya-ayush")?.status).toBe("verified");
  });

  it("supports academic collaboration discovery across all 5 categories and academic applications", () => {
    const academicOpps = db.opportunities.filter(
      (o) => o.audience === "academic" || o.audience === "both"
    );
    const types = new Set(academicOpps.map((o) => o.type));

    expect(types.has("fdp")).toBe(true);
    expect(types.has("training")).toBe(true);
    expect(types.has("research")).toBe(true);
    expect(types.has("consultancy")).toBe(true);
    expect(types.has("mentorship")).toBe(true);

    const meera = db.users.find((u) => u.id === "usr-aca-meera")!;
    const res = applyToOpportunity(
      meera,
      "opp-18",
      "Co-PI proposal for Ayush Pharmacopoeia Graph",
      {
        proposalSummary: "Aligning AIIA Sanskrit-SNOMED corpus with Prakriti MedAI.",
        expectedDeliverable: "2 peer-reviewed datasets",
        availabilityHoursPerWeek: 10,
      },
      db
    );
    expect(res.ok).toBe(true);
    expect(res.application?.academicDetails?.availabilityHoursPerWeek).toBe(10);
  });
});
