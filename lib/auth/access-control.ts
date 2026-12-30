import {
  Application,
  Company,
  Opportunity,
  SkillEvidence,
  User,
} from "@/lib/types/domain";
import { PortalDatabase } from "@/lib/db/seed-data";

export function canReadApplication(
  actor: User,
  application: Application,
  db: PortalDatabase
): boolean {
  if (actor.role === "platform_admin" || actor.role === "institution_admin") {
    return true;
  }
  if (actor.role === "student" || actor.role === "academic") {
    return application.userId === actor.id;
  }
  if (actor.role === "industry") {
    const opp = db.opportunities.find((o) => o.id === application.opportunityId);
    return Boolean(opp && opp.ownerUserId === actor.id);
  }
  return false;
}

export function canUpdateApplicationStatus(
  actor: User,
  application: Application,
  nextStatus: Application["status"],
  db: PortalDatabase
): boolean {
  if (actor.role === "platform_admin") return true;
  if (actor.role === "student" || actor.role === "academic") {
    return application.userId === actor.id && nextStatus === "withdrawn";
  }
  if (actor.role === "industry") {
    const opp = db.opportunities.find((o) => o.id === application.opportunityId);
    return Boolean(opp && opp.ownerUserId === actor.id && nextStatus !== "withdrawn");
  }
  return false;
}

export function canReadStudentProfile(
  actor: User,
  targetStudentId: string,
  db: PortalDatabase
): boolean {
  if (actor.role === "platform_admin" || actor.role === "institution_admin") {
    return true;
  }
  if (actor.role === "student") {
    return actor.id === targetStudentId;
  }
  if (actor.role === "industry") {
    // Industry can read candidate profile only if candidate applied to an opportunity owned by this industry user
    return db.applications.some((app) => {
      if (app.userId !== targetStudentId) return false;
      const opp = db.opportunities.find((o) => o.id === app.opportunityId);
      return Boolean(opp && opp.ownerUserId === actor.id);
    });
  }
  return false;
}

export function canReadSkillEvidence(
  actor: User,
  evidence: SkillEvidence,
  db: PortalDatabase
): boolean {
  if (actor.role === "platform_admin" || actor.role === "institution_admin") {
    return true;
  }
  if (evidence.userId === actor.id) {
    return true;
  }
  if (actor.role === "industry" && evidence.status === "verified") {
    return db.applications.some((app) => {
      if (app.userId !== evidence.userId) return false;
      const opp = db.opportunities.find((o) => o.id === app.opportunityId);
      return Boolean(opp && opp.ownerUserId === actor.id);
    });
  }
  return false;
}

export function canManageCompany(actor: User, company: Company): boolean {
  if (actor.role === "platform_admin") return true;
  return actor.role === "industry" && company.ownerUserId === actor.id;
}

export function canManageOpportunity(actor: User, opp: Opportunity): boolean {
  if (actor.role === "platform_admin") return true;
  return opp.ownerUserId === actor.id;
}

export function canVerifyEntities(actor: User): boolean {
  return actor.role === "institution_admin" || actor.role === "platform_admin";
}

const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const ALLOWED_EXTENSIONS = new Set(["pdf", "png", "jpg", "jpeg", "webp"]);
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateUploadMetadata(input: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): { ok: true; sanitizedExtension: string } | { ok: false; error: string } {
  const { fileName, mimeType, sizeBytes } = input;
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: "File size must be greater than zero." };
  }
  if (sizeBytes > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: `File exceeds the 5 MB limit (${Math.round(sizeBytes / 1024 / 1024 * 10) / 10} MB provided).`,
    };
  }
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(mimeType.toLowerCase())) {
    return {
      ok: false,
      error: "Unsupported file type. Only PDF, PNG, JPG, and WebP files are allowed.",
    };
  }
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error: "Unsupported file extension. Allowed: .pdf, .png, .jpg, .jpeg, .webp.",
    };
  }
  return { ok: true, sanitizedExtension: ext };
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  limit = 30,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }
  if (existing.count >= limit) {
    return { allowed: false, remaining: 0 };
  }
  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count };
}
