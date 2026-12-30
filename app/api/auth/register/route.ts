import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_USER_COOKIE,
  getDashboardPathForRole,
  hashPassword,
} from "@/lib/auth/session";
import { ensurePortalUserFromAuth } from "@/lib/auth/provisioning";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import { checkRateLimit } from "@/lib/auth/access-control";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(150),
  password: z.string().min(6).max(120),
  role: z.enum(["student", "industry", "academic", "institution_admin"]),
  organization: z.string().trim().max(140).optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`register:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const json = await req.json().catch(() => null);
  const parsed = registerSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check your name, valid email, password (6+ chars), and role.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();
  const normalizedEmail = parsed.data.email.toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return NextResponse.json(
      { error: "An account with this email already exists. Please log in." },
      { status: 409 }
    );
  }

  let authId = `auth-${crypto.randomUUID()}`;
  let needsEmailVerification = false;

  if (process.env.NODE_ENV !== "test") {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password: parsed.data.password,
        options: {
          data: {
            name: parsed.data.name,
            role: parsed.data.role,
            organization: parsed.data.organization,
          },
          emailRedirectTo: `${req.nextUrl.origin}/auth/callback?role=${encodeURIComponent(
            parsed.data.role
          )}`,
        },
      });

      if (signUpError) {
        const lower = signUpError.message.toLowerCase();
        if (lower.includes("already registered") || lower.includes("already exists")) {
          return NextResponse.json(
            { error: "An account with this email already exists. Please log in." },
            { status: 409 }
          );
        }
        if (process.env.DEMO_MODE !== "true") {
          return NextResponse.json(
            { error: signUpError.message || "Registration failed." },
            { status: 400 }
          );
        }
      }

      if (signUpData.user?.id) {
        authId = signUpData.user.id;
      }
      if (!signUpData.session && process.env.DEMO_MODE !== "true") {
        needsEmailVerification = true;
      }
    }
  }

  const safeUser = ensurePortalUserFromAuth(db, {
    authId,
    email: normalizedEmail,
    name: parsed.data.name,
    role: parsed.data.role,
    organization: parsed.data.organization,
    passwordHash: hashPassword(parsed.data.password),
  });

  if (needsEmailVerification) {
    return NextResponse.json(
      {
        user: safeUser,
        needsEmailVerification: true,
        message:
          "Confirmation email sent. Please verify your email inbox, then log in.",
      },
      { status: 201 }
    );
  }

  const res = NextResponse.json(
    {
      user: safeUser,
      redirectTo: getDashboardPathForRole(safeUser.role),
    },
    { status: 201 }
  );
  res.cookies.set(SESSION_USER_COOKIE, safeUser.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
