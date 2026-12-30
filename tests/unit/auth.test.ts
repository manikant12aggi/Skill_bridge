import { describe, it, expect } from "vitest";
import { createCleanDatabase } from "@/lib/db/seed-data";
import { hashPassword, sanitizeUser, verifyPassword } from "@/lib/auth/session";
import { ensurePortalUserFromAuth, normalizeSignupRole } from "@/lib/auth/provisioning";
import { User } from "@/lib/types/domain";

describe("Clean Runtime Store & Authentication Helpers", () => {
  it("initializes clean database with zero demo users, companies, opportunities, or applications", () => {
    const clean = createCleanDatabase();
    expect(clean.users).toEqual([]);
    expect(clean.studentProfiles).toEqual([]);
    expect(clean.facultyProfiles).toEqual([]);
    expect(clean.companies).toEqual([]);
    expect(clean.opportunities).toEqual([]);
    expect(clean.applications).toEqual([]);
    expect(clean.assessments).toEqual([]);
    expect(clean.skillEvidence).toEqual([]);
    // Reference catalogs remain available
    expect(clean.roles.length).toBeGreaterThan(0);
    expect(clean.questions.length).toBeGreaterThan(0);
  });

  it("hashes and verifies passwords via scrypt and strips passwordHash when sanitizing users", () => {
    const hash = hashPassword("SecretPass123!");
    expect(hash).toContain(":");
    expect(verifyPassword("SecretPass123!", hash)).toBe(true);
    expect(verifyPassword("WrongPass", hash)).toBe(false);

    const user: User = {
      id: "usr-1",
      authId: "auth-1",
      role: "student",
      name: "Test User",
      email: "test@example.edu",
      passwordHash: hash,
      status: "active",
      createdAt: new Date().toISOString(),
    };
    const safe = sanitizeUser(user);
    expect("passwordHash" in safe).toBe(false);
    expect(safe.email).toBe("test@example.edu");
  });

  it("provisions and reuses portal users from Supabase Email/Google auth metadata", () => {
    const db = createCleanDatabase();
    const created = ensurePortalUserFromAuth(db, {
      authId: "supa-uid-1",
      email: "Google.User@Example.com",
      name: "Google User",
      role: normalizeSignupRole("industry"),
      organization: "AyurLabs",
    });

    expect(created.email).toBe("google.user@example.com");
    expect(created.role).toBe("industry");
    expect(db.companies.some((c) => c.ownerUserId === created.id && c.name === "AyurLabs")).toBe(true);

    const returning = ensurePortalUserFromAuth(db, {
      authId: "supa-uid-1",
      email: "google.user@example.com",
      role: "student",
    });
    expect(returning.id).toBe(created.id);
    expect(returning.role).toBe("industry");
    expect(db.users.length).toBe(1);
  });
});
