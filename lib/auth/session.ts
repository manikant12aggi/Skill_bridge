import crypto from "node:crypto";
import { cookies } from "next/headers";
import { User, UserRole } from "@/lib/types/domain";
import { getDb, hydrateDbFromSupabase } from "@/lib/db/store";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ensurePortalUserFromAuth } from "@/lib/auth/provisioning";

export const SESSION_USER_COOKIE = "sih26044_session_user";

export function sanitizeUser(user: User): Omit<User, "passwordHash"> {
  const { passwordHash: _omit, ...safe } = user;
  void _omit;
  return safe;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash?: string): boolean {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, originalHex] = storedHash.split(":");
  if (!salt || !originalHex) return false;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, "hex");
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

export async function getCurrentUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const userId = cookieStore.get(SESSION_USER_COOKIE)?.value;
  const db = await hydrateDbFromSupabase();

  if (userId) {
    const user = db.users.find((u) => u.id === userId && u.status === "active");
    if (user) return sanitizeUser(user);
  }

  if (process.env.NODE_ENV !== "test") {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      if (authUser?.email) {
        const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
        return ensurePortalUserFromAuth(db, {
          authId: authUser.id,
          email: authUser.email,
          name:
            (typeof meta.full_name === "string" && meta.full_name) ||
            (typeof meta.name === "string" && meta.name) ||
            undefined,
          role: typeof meta.role === "string" ? meta.role : undefined,
          organization:
            typeof meta.organization === "string" ? meta.organization : undefined,
        });
      }
    }
  }

  return null;
}

export function getUserById(userId: string): User | null {
  const db = getDb();
  const user = db.users.find((u) => u.id === userId && u.status === "active");
  return user ? sanitizeUser(user) : null;
}

export function hasRole(user: User | null, allowed: UserRole[]): boolean {
  if (!user) return false;
  if (user.role === "platform_admin") return true;
  return allowed.includes(user.role);
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "student":
      return "/student";
    case "industry":
      return "/industry";
    case "academic":
      return "/academic";
    case "institution_admin":
    case "platform_admin":
      return "/institution";
  }
}
