"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Crown,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";
import { User } from "@/lib/types/domain";
import { AuthModal, AuthModalMode } from "@/components/auth/AuthModal";
import {
  LogoutConfirmModal,
  performWebsiteLogout,
} from "@/components/auth/LogoutConfirmModal";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { CommandPalette } from "@/components/search/CommandPalette";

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

export function SiteHeader({
  user,
  activePage = "home",
}: {
  user: User | null;
  activePage?:
    | "home"
    | "dashboard"
    | "interview-coach"
    | "pricing"
    | "admin"
    | "student"
    | "industry"
    | "institution"
    | "academic"
    | "profile"
    | "legal";
}) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthModalMode>("login");
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [planTier, setPlanTier] = useState<"free" | "student_pro" | "partner_pro">("free");

  useEffect(() => {
    if (!user) return;
    fetch("/api/billing")
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.tier) setPlanTier(res.tier);
      })
      .catch(() => {});
  }, [user]);

  function openAuth(mode: AuthModalMode) {
    setAuthMode(mode);
    setAuthOpen(true);
    setMobileOpen(false);
  }

  async function confirmLogout() {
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

  const links = [
    { id: "home", label: "Home", href: "/" },
    { id: "dashboard", label: "Dashboard", href: "/dashboard" },
    { id: "interview-coach", label: "Interview Coach", href: "/interview-coach" },
    { id: "pricing", label: "Pricing", href: "/pricing" },
    ...(user
      ? [
          {
            id:
              user.role === "institution_admin" || user.role === "platform_admin"
                ? "institution"
                : user.role,
            label: "My Workspace",
            href: roleHomePath(user.role),
          },
          { id: "profile", label: "Profile", href: "/profile" },
          ...(user.role === "platform_admin"
            ? [{ id: "admin", label: "Admin", href: "/admin" }]
            : []),
        ]
      : []),
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-950 text-xs font-extrabold tracking-wide text-white shadow-xs">
              SB
            </span>
            <div>
              <span className="block text-sm font-bold tracking-tight text-neutral-950 sm:text-base">
                Ayush SkillBridge
              </span>
              <span className="hidden text-[11px] font-medium text-neutral-500 sm:block">
                Academia–Industry Collaboration Portal
              </span>
            </div>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            {links.map((item) => {
              const active = activePage === item.id;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                    active
                      ? "bg-neutral-950 text-white"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <CommandPalette user={user} variant="light" />
            {user ? (
              <>
                <NotificationBell variant="light" />
                <Link
                  href="/profile"
                  title="View and update profile"
                  className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs transition hover:border-neutral-400 hover:bg-neutral-100"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-neutral-900" />
                  <span className="max-w-[140px] truncate font-semibold text-neutral-900">
                    {user.name}
                  </span>
                  <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-neutral-700 ring-1 ring-neutral-200">
                    {user.role.replace("_", " ")}
                  </span>
                  {planTier !== "free" ? (
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-neutral-950 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                      <Crown className="h-2.5 w-2.5" />
                      PRO
                    </span>
                  ) : null}
                </Link>
                <Link
                  href={roleHomePath(user.role)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Workspace
                </Link>
                <button
                  type="button"
                  onClick={() => setLogoutConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 transition hover:bg-neutral-100"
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-900 transition hover:bg-neutral-100"
                >
                  <LogIn className="h-4 w-4 text-neutral-700" />
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => openAuth("signup")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-neutral-800"
                >
                  <UserPlus className="h-4 w-4" />
                  Sign up
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-xl border border-neutral-200 p-2 text-neutral-800 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div className="border-t border-neutral-200 bg-white px-4 py-4 md:hidden space-y-3">
            <div className="flex flex-col gap-1">
              {links.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                    activePage === item.id
                      ? "bg-neutral-950 text-white"
                      : "text-neutral-700 hover:bg-neutral-100"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="flex gap-2 border-t border-neutral-100 pt-3">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setLogoutConfirmOpen(true);
                  }}
                  className="flex-1 rounded-xl border border-neutral-300 py-2 text-sm font-semibold text-neutral-800"
                >
                  Log out ({user.name})
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => openAuth("login")}
                    className="flex-1 rounded-xl border border-neutral-300 py-2 text-sm font-semibold text-neutral-900"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuth("signup")}
                    className="flex-1 rounded-xl bg-neutral-950 py-2 text-sm font-semibold text-white"
                  >
                    Sign up
                  </button>
                </>
              )}
            </div>
          </div>
        ) : null}
      </header>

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
