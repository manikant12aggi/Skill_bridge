"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  BarChart3,
  Building2,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { User } from "@/lib/types/domain";
import { AuthModal, AuthModalMode } from "@/components/auth/AuthModal";
import {
  LogoutConfirmModal,
  performWebsiteLogout,
} from "@/components/auth/LogoutConfirmModal";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { CommandPalette } from "@/components/search/CommandPalette";
import SwarmCursor from "@/components/ui/SwarmCursor";
import AnimatedContent from "@/components/ui/AnimatedContent";

export interface LandingMetrics {
  canonicalSkills: number;
  skillCategories: number;
  openOpportunities: number;
  registeredUsers: number;
  verifiedEvidence: number;
}

function roleHomePath(role: User["role"]): string {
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

const WORKSPACES: {
  title: string;
  subtitle: string;
  href: string;
  roles: User["role"][];
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    title: "Students",
    subtitle: "Assess skills & 14-day plans",
    href: "/student",
    roles: ["student", "platform_admin"],
    icon: GraduationCap,
  },
  {
    title: "Industry Partners",
    subtitle: "Deterministic candidate ranking",
    href: "/industry",
    roles: ["industry", "platform_admin"],
    icon: Building2,
  },
  {
    title: "Institutions",
    subtitle: "Readiness KPIs & verifications",
    href: "/institution",
    roles: ["institution_admin", "platform_admin"],
    icon: BarChart3,
  },
  {
    title: "Academicians",
    subtitle: "FDPs, research & mentorship",
    href: "/academic",
    roles: ["academic", "platform_admin"],
    icon: Award,
  },
];

export function LandingHome({
  user,
  metrics,
  initialAuthError,
  initialLoggedOut = false,
}: {
  user: User | null;
  metrics: LandingMetrics;
  initialAuthError?: string;
  initialLoggedOut?: boolean;
}) {
  const router = useRouter();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthModalMode>("signup");
  const [authError, setAuthError] = useState<string | null>(initialAuthError ?? null);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutNotice, setLogoutNotice] = useState<string | null>(
    initialLoggedOut && !user ? "You are logout from the website." : null
  );

  function openAuth(mode: AuthModalMode) {
    setAuthMode(mode);
    setLogoutNotice(null);
    setAuthOpen(true);
  }

  async function confirmLogout() {
    setLoggingOut(true);
    try {
      await performWebsiteLogout();
      setLogoutConfirmOpen(false);
      setLogoutNotice("You are logout from the website.");
      router.push("/?loggedOut=1");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <SwarmCursor
        count={800}
        size={2.6}
        spread={90}
        swirl={0.6}
        tail={0.5}
        trail={0.6}
        color="#ffffff"
        accentColor="#d4d4d4"
        clickEffect="burst"
        idle="roam"
        targets="a, button, [data-swarm-target]"
        className="min-h-screen bg-neutral-950 text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.05)_1px,transparent_1px)] [background-size:24px_24px]"
        />

        <div className="relative flex min-h-screen flex-col justify-between">
          {/* Minimal Translucent Header */}
          <header className="border-b border-white/10 bg-neutral-950/60 backdrop-blur-md">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
              <Link href="/" className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-xs font-extrabold tracking-wide text-neutral-950">
                  SB
                </span>
                <div>
                  <span className="block text-sm font-bold tracking-tight text-white sm:text-base">
                    Ayush SkillBridge
                  </span>
                  <span className="hidden text-[11px] font-medium text-neutral-400 sm:block">
                    Academia–Industry Collaboration Portal
                  </span>
                </div>
              </Link>

              <div className="flex items-center gap-2.5">
                <CommandPalette user={user} variant="dark" />
                <Link
                  href="/dashboard"
                  className="hidden rounded-xl px-3.5 py-2 text-xs font-semibold text-neutral-300 transition hover:bg-white/10 hover:text-white sm:inline-flex"
                >
                  Dashboard
                </Link>

                {user ? (
                  <>
                    <NotificationBell variant="dark" />
                    <Link
                      href="/profile"
                      title="View and update profile"
                      className="hidden items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs transition hover:border-white/30 hover:bg-white/10 md:flex"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-white" />
                      <span className="max-w-[130px] truncate font-semibold text-white">
                        {user.name}
                      </span>
                      <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-neutral-200">
                        {user.role.replace("_", " ")}
                      </span>
                    </Link>
                    <Link
                      href="/profile"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10 md:hidden"
                    >
                      Profile
                    </Link>
                    <Link
                      href={roleHomePath(user.role)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-neutral-950 transition hover:bg-neutral-200"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      Workspace
                    </Link>
                    <button
                      type="button"
                      onClick={() => setLogoutConfirmOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Log out
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openAuth("login")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10 sm:text-sm"
                    >
                      <LogIn className="h-4 w-4" />
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuth("signup")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-neutral-950 transition hover:bg-neutral-200 sm:text-sm"
                    >
                      <UserPlus className="h-4 w-4" />
                      Sign up
                    </button>
                  </>
                )}
              </div>
            </div>
          </header>

          {/* Clean Full-Viewport Hero */}
          <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
            <AnimatedContent
              trigger="mount"
              distance={40}
              duration={0.75}
              ease="power3.out"
              blur={4}
              stagger={0.08}
              className="flex flex-col items-center space-y-6"
            >
              <div
                data-swarm-target
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs font-semibold text-neutral-200 backdrop-blur-xs"
              >
                <Sparkles className="h-3.5 w-3.5 text-white" />
                Explainable Skills-to-Opportunity Platform · SIH 26044
              </div>

              {logoutNotice ? (
                <div
                  role="status"
                  className="flex items-center gap-3 rounded-xl border border-emerald-400/30 bg-emerald-950/70 px-4 py-2 text-xs font-medium text-emerald-100 backdrop-blur-xs"
                >
                  <span>{logoutNotice}</span>
                  <button
                    type="button"
                    onClick={() => setLogoutNotice(null)}
                    className="font-bold text-white underline"
                  >
                    Dismiss
                  </button>
                </div>
              ) : null}

              {authError ? (
                <div
                  role="alert"
                  className="flex items-center gap-3 rounded-xl border border-red-400/30 bg-red-950/70 px-4 py-2 text-xs text-red-100 backdrop-blur-xs"
                >
                  <span>{authError}</span>
                  <button
                    type="button"
                    onClick={() => setAuthError(null)}
                    className="font-bold text-white underline"
                  >
                    Dismiss
                  </button>
                </div>
              ) : null}

              <h1 className="max-w-4xl text-4xl font-extrabold tracking-tight text-white sm:text-6xl lg:text-7xl">
                Connect student capability to verified industry outcomes.
              </h1>

              <p className="max-w-2xl text-sm leading-relaxed text-neutral-400 sm:text-lg">
                Assess skills, close gaps with structured 14-day action plans, and rank candidates transparently across one unified portal.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {user ? (
                  <>
                    <Link
                      href={roleHomePath(user.role)}
                      className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-neutral-950 shadow-lg transition hover:bg-neutral-200"
                    >
                      Open My Workspace
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-6 py-3 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/10"
                    >
                      General Dashboard
                    </Link>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openAuth("signup")}
                      className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-neutral-950 shadow-lg transition hover:bg-neutral-200"
                    >
                      <UserPlus className="h-4 w-4" />
                      Create Account
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuth("login")}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-6 py-3 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/10"
                    >
                      <LogIn className="h-4 w-4" />
                      Login
                    </button>
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-3 text-sm font-semibold text-neutral-300 transition hover:bg-white/10 hover:text-white"
                    >
                      Explore Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </>
                )}
              </div>

              {/* Minimal Live Metrics Strip */}
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-4 text-xs text-neutral-400">
                <span>
                  <strong className="font-bold text-white">{metrics.canonicalSkills}</strong>{" "}
                  canonical skills ({metrics.skillCategories} domains)
                </span>
                <span aria-hidden="true" className="text-neutral-700">
                  ·
                </span>
                <span>
                  <strong className="font-bold text-white">{metrics.openOpportunities}</strong>{" "}
                  open opportunities
                </span>
                <span aria-hidden="true" className="text-neutral-700">
                  ·
                </span>
                <span>
                  <strong className="font-bold text-white">{metrics.registeredUsers}</strong>{" "}
                  registered accounts
                </span>
                <span aria-hidden="true" className="text-neutral-700">
                  ·
                </span>
                <span>
                  <strong className="font-bold text-white">{metrics.verifiedEvidence}</strong>{" "}
                  verified records
                </span>
              </div>
            </AnimatedContent>

            {/* Clean Workspace Quick Links */}
            <AnimatedContent
              trigger="mount"
              distance={32}
              duration={0.7}
              delay={0.18}
              stagger={0.07}
              className="mt-12 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-2 lg:grid-cols-4"
            >
              {WORKSPACES.map((item) => {
                const Icon = item.icon;
                const targetHref =
                  user && item.roles.includes(user.role) ? item.href : "/dashboard";
                return (
                  <Link
                    key={item.title}
                    href={targetHref}
                    data-swarm-target
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3.5 backdrop-blur-xs transition hover:border-white/30 hover:bg-white/[0.07]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="text-sm font-bold text-white">{item.title}</div>
                        <div className="text-xs text-neutral-400">{item.subtitle}</div>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-neutral-500 transition group-hover:translate-x-0.5 group-hover:text-white" />
                  </Link>
                );
              })}
            </AnimatedContent>
          </main>

          {/* Minimal Footer */}
          <footer className="border-t border-white/10 bg-neutral-950/60 backdrop-blur-xs">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-neutral-500 sm:px-6">
              <p>
                © {new Date().getFullYear()} Ayush SkillBridge · Ministry of Ayush &amp; AIIA (SIH 26044)
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <Link href="/privacy" className="text-neutral-400 transition hover:text-white">
                  Privacy Policy
                </Link>
                <Link href="/terms" className="text-neutral-400 transition hover:text-white">
                  Terms &amp; Conditions
                </Link>
              </div>
            </div>
          </footer>
        </div>
      </SwarmCursor>

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
      />

      <LogoutConfirmModal
        open={logoutConfirmOpen}
        loading={loggingOut}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={confirmLogout}
      />
    </>
  );
}
