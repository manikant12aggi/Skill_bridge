import { describe, it, expect, beforeEach } from "vitest";
import {
  CANONICAL_SKILLS,
  getSkillCategories,
  inferParentSkills,
  isValidSkillId,
  normalizeSkillInput,
  validateSkillIds,
} from "@/lib/skills/taxonomy";
import { createInitialSeedData, PortalDatabase } from "@/lib/db/seed-data";
import { getDb, resetDemoDb } from "@/lib/db/store";
import {
  canManageCompany,
  canReadApplication,
  canReadSkillEvidence,
  canReadStudentProfile,
  canUpdateApplicationStatus,
  canVerifyEntities,
  validateUploadMetadata,
} from "@/lib/auth/access-control";

describe("Phase A: Foundation, Skill Taxonomy, Seed Data & Access Rules", () => {
  let db: PortalDatabase;

  beforeEach(() => {
    db = resetDemoDb();
  });

  it("seeds between 80 and 150 canonical skills across all 9 PRD categories", () => {
    expect(CANONICAL_SKILLS.length).toBeGreaterThanOrEqual(80);
    expect(CANONICAL_SKILLS.length).toBeLessThanOrEqual(150);

    const categories = new Set(CANONICAL_SKILLS.map((s) => s.category));
    for (const expected of getSkillCategories()) {
      expect(categories.has(expected)).toBe(true);
    }
  });

  it("normalizes synonyms and infers parent skills per PRD 4.1", () => {
    expect(normalizeSkillInput("JS")?.id).toBe("WEB_JS");
    expect(normalizeSkillInput("JavaScript")?.id).toBe("WEB_JS");
    expect(normalizeSkillInput("ECMAScript")?.id).toBe("WEB_JS");
    expect(normalizeSkillInput("React.js")?.id).toBe("WEB_REACT");

    const inferred = inferParentSkills(["WEB_NEXTJS"]);
    expect(inferred).toContain("WEB_NEXTJS");
    expect(inferred).toContain("WEB_REACT");
    expect(inferred).toContain("WEB_JS");
  });

  it("rejects unknown or hallucinated skill IDs cleanly (TC-6 prep)", () => {
    expect(isValidSkillId("PROG_PYTHON")).toBe(true);
    expect(isValidSkillId("FAKE_MAGIC_SKILL")).toBe(false);

    const result = validateSkillIds(["PROG_PYTHON", "UNKNOWN_X", "PROG_SQL", "HALLUCINATED_AI"]);
    expect(result.valid).toEqual(["PROG_PYTHON", "PROG_SQL"]);
    expect(result.rejected).toEqual(["UNKNOWN_X", "HALLUCINATED_AI"]);
  });

  it("seeds >= 20 structured opportunities, all 5 roles, and no Aadhaar PII", () => {
    expect(db.opportunities.length).toBeGreaterThanOrEqual(20);
    const roles = new Set(db.users.map((u) => u.role));
    expect(roles.has("student")).toBe(true);
    expect(roles.has("industry")).toBe(true);
    expect(roles.has("academic")).toBe(true);
    expect(roles.has("institution_admin")).toBe(true);
    expect(roles.has("platform_admin")).toBe(true);

    // Ensure no Aadhaar-like field exists anywhere in seeded users/profiles
    const serialized = JSON.stringify(db.studentProfiles).toLowerCase();
    expect(serialized).not.toContain("aadhaar");
    expect(serialized).not.toContain("aadhar");
  });

  it("TC-11: demo reset restores the exact baseline dataset", () => {
    const mutated = getDb();
    mutated.opportunities.pop();
    mutated.applications.push({
      id: "app-temp",
      opportunityId: "opp-01",
      userId: "usr-stu-ananya",
      status: "applied",
      compatibilityScore: 80,
      scoreBreakdown: { skill: 80, eligibility: 100, role: 80, interest: 80, location: 80 },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    expect(getDb().opportunities.length).toBe(createInitialSeedData().opportunities.length - 1);

    const restored = resetDemoDb();
    expect(restored.opportunities.length).toBe(createInitialSeedData().opportunities.length);
    expect(restored.applications.find((a) => a.id === "app-temp")).toBeUndefined();
  });

  it("TC-4 & TC-5: enforces RLS-equivalent read/write isolation across roles", () => {
    const ananya = db.users.find((u) => u.id === "usr-stu-ananya")!;
    const rohan = db.users.find((u) => u.id === "usr-stu-rohan")!;
    const ayurtech = db.users.find((u) => u.id === "usr-ind-ayurtech")!;
    const prakriti = db.users.find((u) => u.id === "usr-ind-prakriti")!;
    const tpo = db.users.find((u) => u.id === "usr-inst-tpo")!;

    const ananyaApp = db.applications.find((a) => a.id === "app-ananya-opp02")!;
    const kavyaApp = db.applications.find((a) => a.id === "app-kavya-opp03")!;

    // Positive & Negative: student application isolation (TC-4)
    expect(canReadApplication(ananya, ananyaApp, db)).toBe(true);
    expect(canReadApplication(rohan, ananyaApp, db)).toBe(false);

    // Positive & Negative: industry cross-company applicant isolation (TC-5)
    expect(canReadApplication(ayurtech, ananyaApp, db)).toBe(true);
    expect(canReadApplication(prakriti, ananyaApp, db)).toBe(false);
    expect(canReadApplication(ayurtech, kavyaApp, db)).toBe(false);

    // Positive & Negative: student profile & evidence access
    expect(canReadStudentProfile(ananya, "usr-stu-ananya", db)).toBe(true);
    expect(canReadStudentProfile(rohan, "usr-stu-ananya", db)).toBe(false);
    expect(canReadStudentProfile(ayurtech, "usr-stu-ananya", db)).toBe(true);
    expect(canReadStudentProfile(prakriti, "usr-stu-ananya", db)).toBe(false);

    const ananyaVerifiedEv = db.skillEvidence.find((e) => e.id === "ev-ananya-py")!;
    const ananyaPendingEv = db.skillEvidence.find((e) => e.id === "ev-ananya-health")!;
    expect(canReadSkillEvidence(ayurtech, ananyaVerifiedEv, db)).toBe(true);
    expect(canReadSkillEvidence(ayurtech, ananyaPendingEv, db)).toBe(false); // unverified/pending hidden from industry

    // Status update & verification boundaries
    expect(canUpdateApplicationStatus(ayurtech, ananyaApp, "interview", db)).toBe(true);
    expect(canUpdateApplicationStatus(prakriti, ananyaApp, "shortlisted", db)).toBe(false);
    expect(canUpdateApplicationStatus(ananya, ananyaApp, "selected", db)).toBe(false);
    expect(canUpdateApplicationStatus(ananya, ananyaApp, "withdrawn", db)).toBe(true);

    expect(canVerifyEntities(tpo)).toBe(true);
    expect(canVerifyEntities(ananya)).toBe(false);
    expect(canVerifyEntities(ayurtech)).toBe(false);

    const compAyurtech = db.companies.find((c) => c.id === "comp-ayurtech")!;
    expect(canManageCompany(ayurtech, compAyurtech)).toBe(true);
    expect(canManageCompany(prakriti, compAyurtech)).toBe(false);
  });

  it("TC-9: rejects oversized or wrong-type uploads", () => {
    expect(
      validateUploadMetadata({
        fileName: "certificate.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024 * 500,
      }).ok
    ).toBe(true);

    const oversized = validateUploadMetadata({
      fileName: "huge.pdf",
      mimeType: "application/pdf",
      sizeBytes: 6 * 1024 * 1024,
    });
    expect(oversized.ok).toBe(false);

    const badType = validateUploadMetadata({
      fileName: "malware.exe",
      mimeType: "application/x-msdownload",
      sizeBytes: 1024,
    });
    expect(badType.ok).toBe(false);
  });
});
