import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_USER_COOKIE,
  getCurrentUser,
  getDashboardPathForRole,
  sanitizeUser,
  verifyPassword,
} from "@/lib/auth/session";
import { ensurePortalUserFromAuth } from "@/lib/auth/provisioning";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import { checkRateLimit } from "@/lib/auth/access-control";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const rl = checkRateLimit(`auth:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
  };
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 }
    );
  }

  const db = await hydrateDbFromSupabase();

  if (process.env.NODE_ENV !== "test") {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (data.user?.email) {
        const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
        const safeUser = ensurePortalUserFromAuth(db, {
          authId: data.user.id,
          email: data.user.email,
          name:
            (typeof meta.name === "string" && meta.name) ||
            (typeof meta.full_name === "string" && meta.full_name) ||
            undefined,
          role: typeof meta.role === "string" ? meta.role : undefined,
          organization:
            typeof meta.organization === "string" ? meta.organization : undefined,
        });

        const res = NextResponse.json({
          user: safeUser,
          redirectTo: getDashboardPathForRole(safeUser.role),
        });
        res.cookies.set(SESSION_USER_COOKIE, safeUser.id, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 7,
        });
        return res;
      }

      if (
        process.env.DEMO_MODE !== "true" &&
        error?.message.toLowerCase().includes("email not confirmed")
      ) {
        return NextResponse.json(
          {
            error:
              "Please confirm your email address via the verification link sent to your inbox.",
          },
          { status: 401 }
        );
      }
    }
  }

  // Fallback for locally stored accounts (or test mode)
  const localUser = db.users.find(
    (u) => u.email.toLowerCase() === email && u.status === "active"
  );

  if (!localUser || !verifyPassword(password, localUser.passwordHash)) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  const safeUser = sanitizeUser(localUser);
  const res = NextResponse.json({
    user: safeUser,
    redirectTo: getDashboardPathForRole(safeUser.role),
  });
  res.cookies.set(SESSION_USER_COOKIE, safeUser.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  if (process.env.NODE_ENV !== "test") {
    const supabase = await createSupabaseServerClient();
    await supabase?.auth.signOut().catch(() => {});
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_USER_COOKIE);
  return res;
}
