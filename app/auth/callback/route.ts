import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import { SESSION_USER_COOKIE, getDashboardPathForRole } from "@/lib/auth/session";
import {
  ensurePortalUserFromAuth,
  normalizeSignupRole,
} from "@/lib/auth/provisioning";

export async function GET(req: NextRequest) {
  const { searchParams, origin } = req.nextUrl;
  const code = searchParams.get("code");
  const requestedRole = normalizeSignupRole(searchParams.get("role"));
  const rawNext = searchParams.get("next");
  const safeNext =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : null;
  const errorDescription =
    searchParams.get("error_description") ?? searchParams.get("error");

  if (errorDescription) {
    return NextResponse.redirect(
      `${origin}/?authError=${encodeURIComponent(errorDescription)}`
    );
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}/?authError=${encodeURIComponent("Missing authentication code.")}`
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(
      `${origin}/?authError=${encodeURIComponent("Supabase Auth is not configured.")}`
    );
  }

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user?.email) {
    return NextResponse.redirect(
      `${origin}/?authError=${encodeURIComponent(error?.message ?? "Authentication failed.")}`
    );
  }

  const db = await hydrateDbFromSupabase();
  const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
  const portalUser = ensurePortalUserFromAuth(db, {
    authId: data.user.id,
    email: data.user.email,
    name:
      (typeof meta.full_name === "string" && meta.full_name) ||
      (typeof meta.name === "string" && meta.name) ||
      data.user.email.split("@")[0],
    role:
      (typeof meta.role === "string" && meta.role) || requestedRole,
    organization:
      typeof meta.organization === "string" ? meta.organization : undefined,
  });

  const redirectPath = safeNext ?? getDashboardPathForRole(portalUser.role);
  const res = NextResponse.redirect(`${origin}${redirectPath}`);
  res.cookies.set(SESSION_USER_COOKIE, portalUser.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
