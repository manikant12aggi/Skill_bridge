"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Building2,
  Crown,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";
import { User } from "@/lib/types/domain";
import { SiteFooter } from "@/components/layout/SiteFooter";
import {
  LogoutConfirmModal,
  performWebsiteLogout,
} from "@/components/auth/LogoutConfirmModal";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { CommandPalette } from "@/components/search/CommandPalette";

export function PortalShell({
  user,
  activeRoute,
  children,
}: {
  user: User;
  activeRoute: "student" | "industry" | "institution" | "academic";
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function confirmSignOut() {
    setLoggingOut(true);
    try {
      await performWebsiteLogout();
      setLogoutConfirmOpen(false);
      setMobileOpen(false);
      router.push("/?loggedOut=1");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const workspaceLink = {
    student: { label: "Student Workspace", href: "/student", icon: GraduationCap },
    industry: { label: "Industry Portal", href: "/industry", icon: Building2 },
    institution: { label: "Institution Analytics", href: "/institution", icon: LayoutDashboard },
    academic: { label: "Academician Portal", href: "/academic", icon: Award },
  }[activeRoute];

  const WorkspaceIcon = workspaceLink.icon;

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-950 text-xs font-extrabold text-white">
                SB
              </span>
              <div>
                <span className="block text-sm font-bold text-neutral-950 sm:text-base">
                  Ayush SkillBridge
                </span>
                <p className="hidden text-xs text-neutral-500 xl:block">
                  Academia–Industry Collaboration Portal
                </p>
              </div>
            </Link>
          </div>

          <nav aria-label="Workspace navigation" className="hidden items-center gap-1 md:flex">
            <Link
              href="/"
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
            >
              <Home className="h-4 w-4" />
              Home
            </Link>
            <Link
              href="/dashboard"
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
            >
              <LayoutDashboard className="h-4 w-4" />
              General Dashboard
            </Link>
            <Link
              href={workspaceLink.href}
              className="flex items-center gap-1.5 rounded-lg bg-neutral-950 px-3 py-1.5 text-sm font-semibold text-white"
            >
              <WorkspaceIcon className="h-4 w-4" />
              {workspaceLink.label}
            </Link>
            <Link
              href="/interview-coach"
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
            >
              <Sparkles className="h-4 w-4" />
              Interview Coach
            </Link>
            <Link
              href="/pricing"
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
            >
              <Crown className="h-4 w-4" />
              Pricing
            </Link>
            <Link
              href="/profile"
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
            >
              <UserIcon className="h-4 w-4" />
              Profile
            </Link>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <CommandPalette user={user} variant="light" />
            <NotificationBell variant="light" />
            <Link
              href="/profile"
              title="View and update profile"
              className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs transition hover:border-neutral-400 hover:bg-neutral-100"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-neutral-900" />
              <div className="max-w-[160px] truncate">
                <span className="font-semibold text-neutral-900">{user.name}</span>
                <span className="ml-1.5 text-neutral-500">({user.role.replace("_", " ")})</span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 hover:text-neutral-950"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log out
            </button>
          </div>

          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-xl border border-neutral-200 p-2 text-neutral-800 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div className="border-t border-neutral-200 bg-white px-4 py-3 md:hidden space-y-2">
            <div className="flex items-center justify-between text-xs text-neutral-600">
              <span>
                Signed in as <strong>{user.name}</strong> ({user.role.replace("_", " ")})
              </span>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setLogoutConfirmOpen(true);
                }}
                className="font-semibold text-neutral-950 underline"
              >
                Log out
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700"
              >
                Home
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700"
              >
                Dashboard
              </Link>
              <Link
                href="/interview-coach"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700"
              >
                Interview Coach
              </Link>
              <Link
                href="/pricing"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700"
              >
                Pricing
              </Link>
              <Link
                href="/profile"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700"
              >
                Profile
              </Link>
            </div>
          </div>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">{children}</main>

      <SiteFooter />

      <LogoutConfirmModal
        open={logoutConfirmOpen}
        loading={loggingOut}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={confirmSignOut}
      />
    </div>
  );
}
