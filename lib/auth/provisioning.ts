import crypto from "node:crypto";
import { PortalDatabase } from "@/lib/db/seed-data";
import { saveDb } from "@/lib/db/store";
import { sanitizeUser } from "@/lib/auth/session";
import { User, UserRole } from "@/lib/types/domain";

const VALID_ROLES: Exclude<UserRole, "platform_admin">[] = [
  "student",
  "industry",
  "academic",
  "institution_admin",
];

export function normalizeSignupRole(
  value?: string | null
): Exclude<UserRole, "platform_admin"> {
  if (value && VALID_ROLES.includes(value as Exclude<UserRole, "platform_admin">)) {
    return value as Exclude<UserRole, "platform_admin">;
  }
  return "student";
}

function ensureRoleProfile(
  db: PortalDatabase,
  user: User,
  organization?: string,
  now = new Date().toISOString()
) {
  if (
    user.role === "student" &&
    !db.studentProfiles.some((p) => p.userId === user.id)
  ) {
    db.studentProfiles.push({
      userId: user.id,
      institutionId: db.institutions[0]?.id ?? "inst-aiia",
      cohortId: db.cohorts[0]?.id ?? "coh-hi-2027",
      education: "B.Tech",
      branch: "Computer Science & Health Informatics",
      semester: 5,
      cgpa: 7.5,
      graduationYear: 2027,
      targetRoles: ["ROLE_HEALTH_DATA_ANALYST"],
      interests: [],
      location: "New Delhi",
      workMode: "hybrid",
      selfDeclaredSkills: [],
      updatedAt: now,
    });
  } else if (
    user.role === "industry" &&
    !db.companies.some((c) => c.ownerUserId === user.id)
  ) {
    db.companies.push({
      id: `comp-${crypto.randomUUID()}`,
      ownerUserId: user.id,
      name: organization?.trim() || `${user.name} Organization`,
      sector: "Technology & Healthcare",
      verificationStatus: "pending",
    });
  } else if (
    user.role === "academic" &&
    !db.facultyProfiles.some((f) => f.userId === user.id)
  ) {
    db.facultyProfiles.push({
      userId: user.id,
      institutionId: db.institutions[0]?.id ?? "inst-aiia",
      discipline: organization?.trim() || "Interdisciplinary Research",
      researchInterests: [],
      teachingAreas: [],
      skills: [],
      experienceYears: 1,
      updatedAt: now,
    });
  }
}

export function ensurePortalUserFromAuth(
  db: PortalDatabase,
  input: {
    authId: string;
    email: string;
    name?: string | null;
    role?: string | null;
    organization?: string | null;
    passwordHash?: string;
  }
): User {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = db.users.find(
    (u) =>
      u.authId === input.authId ||
      u.email.toLowerCase() === normalizedEmail
  );

  const now = new Date().toISOString();

  if (existing) {
    let changed = false;
    if (existing.authId !== input.authId) {
      existing.authId = input.authId;
      changed = true;
    }
    if (input.name && !existing.name) {
      existing.name = input.name.trim();
      changed = true;
    }
    if (input.passwordHash && !existing.passwordHash) {
      existing.passwordHash = input.passwordHash;
      changed = true;
    }
    const prevProfiles =
      db.studentProfiles.length + db.companies.length + db.facultyProfiles.length;
    ensureRoleProfile(db, existing, input.organization ?? undefined, now);
    const nextProfiles =
      db.studentProfiles.length + db.companies.length + db.facultyProfiles.length;
    if (changed || nextProfiles !== prevProfiles) {
      saveDb(db);
    }
    return sanitizeUser(existing);
  }

  const role = normalizeSignupRole(input.role);
  const fallbackName = normalizedEmail.split("@")[0] || "Portal User";
  const newUser: User = {
    id: `usr-${crypto.randomUUID()}`,
    authId: input.authId,
    role,
    name: input.name?.trim() || fallbackName,
    email: normalizedEmail,
    ...(input.passwordHash ? { passwordHash: input.passwordHash } : {}),
    status: "active",
    createdAt: now,
  };

  db.users.push(newUser);
  ensureRoleProfile(db, newUser, input.organization ?? undefined, now);

  db.auditLogs.push({
    id: `aud-${Date.now()}`,
    actorId: newUser.id,
    actorName: newUser.name,
    action: "user.registered",
    entityType: "user",
    entityId: newUser.id,
    metadata: { role: newUser.role, authProvider: "supabase" },
    createdAt: now,
  });

  saveDb(db);
  return sanitizeUser(newUser);
}
