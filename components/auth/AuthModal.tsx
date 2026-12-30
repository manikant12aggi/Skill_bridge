"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, User as UserIcon, X } from "lucide-react";
import { UserRole } from "@/lib/types/domain";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type AuthModalMode = "login" | "signup" | "forgot";

export function AuthModal({
  open,
  initialMode = "login",
  defaultRole = "student",
  onClose,
  onSuccess,
}: {
  open: boolean;
  initialMode?: AuthModalMode;
  defaultRole?: Exclude<UserRole, "platform_admin">;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] =
    useState<Exclude<UserRole, "platform_admin">>(defaultRole);
  const [organization, setOrganization] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [duplicateEmail, setDuplicateEmail] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  React.useEffect(() => {
    setMode(initialMode);
    setRole(defaultRole);
    setError(null);
    setDuplicateEmail(false);
    setShowResend(false);
    setNotice(null);
    setOauthLoading(false);

    if (!open) return;
    let active = true;
    fetch("/api/auth/providers")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { google?: boolean } | null) => {
        if (active && data && typeof data.google === "boolean") {
          setGoogleEnabled(data.google);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialMode, defaultRole, open]);

  if (!open) return null;

  async function handleGoogleSignIn() {
    setError(null);
    setNotice(null);
    setShowResend(false);

    if (googleEnabled === false) {
      setError(
        "Google sign-in is not enabled in Supabase yet. Enable Google under Supabase Dashboard → Authentication → Providers → Google, or sign in with Email below."
      );
      return;
    }

    setOauthLoading(true);
    try {
      const checkRes = await fetch("/api/auth/providers");
      if (checkRes.ok) {
        const providerState = (await checkRes.json()) as { google?: boolean };
        setGoogleEnabled(Boolean(providerState.google));
        if (!providerState.google) {
          setError(
            "Google sign-in is not enabled in Supabase yet. Enable Google under Supabase Dashboard → Authentication → Providers → Google, or sign in with Email below."
          );
          setOauthLoading(false);
          return;
        }
      }

      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?role=${encodeURIComponent(
        role
      )}`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });
      if (oauthError) {
        setError(
          oauthError.message ||
            "Google sign-in is not enabled yet in Supabase Auth providers."
        );
        setOauthLoading(false);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not initialize Google sign-in."
      );
      setOauthLoading(false);
    }
  }

  async function handleResendVerification() {
    if (!email.trim()) {
      setError("Enter your email address first to resend verification.");
      return;
    }
    setError(null);
    setResending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?role=${encodeURIComponent(
            role
          )}`,
        },
      });
      if (resendErr) {
        setError(resendErr.message || "Could not resend confirmation email.");
        return;
      }
      setNotice("Confirmation email resent! Please check your inbox and spam folder.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend confirmation email.");
    } finally {
      setResending(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDuplicateEmail(false);
    setShowResend(false);
    setNotice(null);
    setSubmitting(true);

    try {
      if (mode === "forgot") {
        const supabase = createSupabaseBrowserClient();
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          email.trim().toLowerCase(),
          {
            redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
          }
        );
        if (resetErr) {
          setError(resetErr.message || "Failed to send password reset email.");
          return;
        }
        setNotice(
          "Password reset link sent! Check your email to choose a new password."
        );
        return;
      }

      const endpoint =
        mode === "login" ? "/api/auth/session" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : {
              name,
              email,
              password,
              role,
              organization: organization || undefined,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        needsEmailVerification?: boolean;
        redirectTo?: string;
      };
      if (!res.ok) {
        if (res.status === 409 && mode === "signup") {
          setDuplicateEmail(true);
        }
        if (data.error?.toLowerCase().includes("confirm your email")) {
          setShowResend(true);
        }
        setError(data.error ?? "Authentication failed.");
        return;
      }

      if (data.needsEmailVerification) {
        setNotice(
          data.message ??
            "Confirmation email sent. Please verify your email address, then log in."
        );
        setShowResend(true);
        setMode("login");
        return;
      }

      onClose();
      if (onSuccess) {
        onSuccess();
      }
      router.push(data.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-neutral-950 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-900"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5">
          <h2 id="auth-modal-title" className="text-xl font-bold text-neutral-950">
            {mode === "login"
              ? "Log in to your account"
              : mode === "forgot"
              ? "Reset your password"
              : "Create your account"}
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            {mode === "login"
              ? "Sign in with Google or your registered email address."
              : mode === "forgot"
              ? "Enter your account email and we will send you a recovery link."
              : "Join with Google or email as a student, industry partner, academician, or institution."}
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 rounded-xl bg-neutral-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
              setDuplicateEmail(false);
              setNotice(null);
            }}
            className={`rounded-lg py-2 transition ${
              mode === "login" || mode === "forgot"
                ? "bg-white text-neutral-950 shadow-xs"
                : "text-neutral-600 hover:text-neutral-950"
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
              setDuplicateEmail(false);
              setShowResend(false);
              setNotice(null);
            }}
            className={`rounded-lg py-2 transition ${
              mode === "signup"
                ? "bg-white text-neutral-950 shadow-xs"
                : "text-neutral-600 hover:text-neutral-950"
            }`}
          >
            Create account
          </button>
        </div>

        {mode !== "forgot" ? (
          <>
            {/* Google OAuth Button */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={oauthLoading || submitting}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-900 shadow-2xs transition hover:bg-neutral-50 disabled:opacity-50"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.05 21.2 7.21 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.03 14.04A7.2 7.2 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.18l4-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.83c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.03 6.82l4 3.14c.98-2.94 3.73-5.13 6.97-5.13Z"
                />
              </svg>
              {oauthLoading ? "Redirecting to Google..." : "Continue with Google"}
              {googleEnabled === false ? (
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium text-neutral-500">
                  Needs provider setup
                </span>
              ) : null}
            </button>

            <div className="my-4 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wider text-neutral-400">
              <span className="h-px flex-1 bg-neutral-200" />
              <span>or continue with email</span>
              <span className="h-px flex-1 bg-neutral-200" />
            </div>
          </>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "signup" ? (
            <>
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  Full Name
                </label>
                <div className="relative mt-1">
                  <UserIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
                  <input
                    id="auth-name"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm text-neutral-950 focus:border-neutral-950 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="auth-role"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    Account Role
                  </label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) =>
                      setRole(
                        e.target.value as Exclude<UserRole, "platform_admin">
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 focus:border-neutral-950 focus:outline-hidden"
                  >
                    <option value="student">Student</option>
                    <option value="industry">Industry</option>
                    <option value="academic">Academician</option>
                    <option value="institution_admin">Institution Admin</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="auth-org"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    {role === "industry"
                      ? "Company Name"
                      : role === "academic"
                      ? "Department"
                      : "Institution (Opt.)"}
                  </label>
                  <input
                    id="auth-org"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder={
                      role === "industry" ? "Organization" : "Department"
                    }
                    className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 focus:border-neutral-950 focus:outline-hidden"
                  />
                </div>
              </div>
            </>
          ) : null}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-neutral-700"
            >
              Email Address
            </label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@organization.edu"
                className="w-full rounded-xl border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm text-neutral-950 focus:border-neutral-950 focus:outline-hidden"
              />
            </div>
          </div>

          {mode !== "forgot" ? (
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-neutral-700"
                >
                  Password
                </label>
                {mode === "login" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setError(null);
                      setNotice(null);
                    }}
                    className="text-[11px] font-semibold text-neutral-600 hover:text-neutral-950 hover:underline"
                  >
                    Forgot password?
                  </button>
                ) : null}
              </div>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm text-neutral-950 focus:border-neutral-950 focus:outline-hidden"
                />
              </div>
            </div>
          ) : null}

          {notice ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
            >
              <span>{notice}</span>
              {showResend ? (
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resending}
                  className="font-bold text-emerald-950 underline underline-offset-2"
                >
                  {resending ? "Sending..." : "Resend confirmation"}
                </button>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              <span>{error}</span>
              {duplicateEmail ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                    setDuplicateEmail(false);
                    setNotice("Switched to Login. Enter your password to sign in.");
                  }}
                  className="font-bold text-neutral-950 underline underline-offset-2 hover:text-neutral-700"
                >
                  Switch to Login →
                </button>
              ) : showResend ? (
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resending}
                  className="font-bold text-neutral-950 underline underline-offset-2 hover:text-neutral-700"
                >
                  {resending ? "Sending..." : "Resend confirmation"}
                </button>
              ) : null}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting || oauthLoading}
            className="w-full rounded-xl bg-neutral-950 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-neutral-800 disabled:opacity-50"
          >
            {submitting
              ? "Please wait..."
              : mode === "login"
              ? "Login with Email"
              : mode === "forgot"
              ? "Send Password Reset Link"
              : "Create Account with Email"}
          </button>

          {mode === "forgot" ? (
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
                setNotice(null);
              }}
              className="w-full text-center text-xs font-semibold text-neutral-600 hover:text-neutral-950"
            >
              ← Back to Login
            </button>
          ) : null}

          {mode === "signup" ? (
            <p className="text-center text-[11px] text-neutral-500">
              By creating an account, you agree to our{" "}
              <Link
                href="/terms"
                onClick={onClose}
                className="font-semibold text-neutral-800 underline underline-offset-2 hover:text-neutral-950"
              >
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy"
                onClick={onClose}
                className="font-semibold text-neutral-800 underline underline-offset-2 hover:text-neutral-950"
              >
                Privacy Policy
              </Link>
              .
            </p>
          ) : null}
        </form>
      </div>
    </div>
  );
}
