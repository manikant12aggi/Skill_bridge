"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Compass,
  Layers,
  Search,
  X,
} from "lucide-react";
import type { Opportunity, Skill, User } from "@/lib/types/domain";

export function CommandPalette({
  user,
  variant = "light",
}: {
  user: User | null;
  variant?: "light" | "dark";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [skills, setSkills] = useState<Skill[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open || loaded) return;
    Promise.all([
      fetch("/api/skills").then((r) => (r.ok ? r.json() : { skills: [] })),
      fetch("/api/opportunities").then((r) =>
        r.ok ? r.json() : { opportunities: [] }
      ),
    ])
      .then(([skillData, oppData]) => {
        setSkills(skillData.skills ?? []);
        setOpportunities(oppData.opportunities ?? []);
        setLoaded(true);
      })
      .catch(() => {});
  }, [open, loaded]);

  const navTargets = useMemo(() => {
    const base = [
      { label: "Home", href: "/", sub: "Landing & overview" },
      { label: "General Dashboard", href: "/dashboard", sub: "Metrics, taxonomy & listings" },
      { label: "AI Mock Interview Coach", href: "/interview-coach", sub: "Role & skill-gap interview practice" },
      { label: "Premium Plans & Billing", href: "/pricing", sub: "Upgrade membership, promo codes & invoices" },
      { label: "Privacy Policy", href: "/privacy", sub: "Trust & data governance" },
      { label: "Terms & Conditions", href: "/terms", sub: "Platform usage terms" },
    ];
    if (user) {
      const workspaceHref =
        user.role === "student"
          ? "/student"
          : user.role === "industry"
          ? "/industry"
          : user.role === "academic"
          ? "/academic"
          : "/institution";
      base.unshift(
        { label: "My Workspace", href: workspaceHref, sub: `Open ${user.role} portal` },
        { label: "Profile Settings", href: "/profile", sub: "Edit account & role details" }
      );
      if (user.role === "student") {
        base.push({
          label: "My Verified Portfolio",
          href: `/portfolio/${user.id}`,
          sub: "Shareable verified credential card",
        });
      }
      if (user.role === "platform_admin") {
        base.push({
          label: "Platform Admin Console",
          href: "/admin",
          sub: "User access, listings & billing oversight",
        });
      }
    }
    return base;
  }, [user]);

  const q = query.trim().toLowerCase();
  const matchedNav = navTargets.filter(
    (n) =>
      !q ||
      n.label.toLowerCase().includes(q) ||
      n.sub.toLowerCase().includes(q)
  );
  const matchedOpps = opportunities
    .filter(
      (o) =>
        !q ||
        o.title.toLowerCase().includes(q) ||
        (o.companyName ?? "").toLowerCase().includes(q) ||
        o.type.toLowerCase().includes(q)
    )
    .slice(0, 5);
  const matchedSkills = skills
    .filter(
      (s) =>
        !q ||
        s.canonicalName.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    )
    .slice(0, 5);

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  const triggerClass =
    variant === "dark"
      ? "hidden sm:inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-neutral-300 transition hover:border-white/30 hover:text-white"
      : "hidden lg:inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs text-neutral-600 transition hover:border-neutral-400 hover:text-neutral-950";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={triggerClass}
        aria-label="Open quick command search (Ctrl+K)"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Search</span>
        <kbd className="rounded border border-current/20 px-1.5 py-0.5 text-[10px] font-semibold">
          Ctrl+K
        </kbd>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-20 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Quick command search"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-neutral-200 bg-white text-neutral-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-neutral-200 px-4 py-3">
              <Search className="h-4 w-4 text-neutral-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to pages, skills, or open opportunities..."
                className="flex-1 bg-transparent text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-hidden"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close search"
                className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-96 divide-y divide-neutral-100 overflow-y-auto p-2 text-xs">
              {matchedNav.length > 0 ? (
                <div className="py-1.5">
                  <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Navigation
                  </div>
                  {matchedNav.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => go(item.href)}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-neutral-100"
                    >
                      <span className="flex items-center gap-2">
                        <Compass className="h-3.5 w-3.5 text-neutral-500" />
                        <span className="font-semibold text-neutral-950">
                          {item.label}
                        </span>
                        <span className="text-neutral-500">· {item.sub}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-neutral-400" />
                    </button>
                  ))}
                </div>
              ) : null}

              {matchedOpps.length > 0 ? (
                <div className="py-1.5">
                  <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Opportunities
                  </div>
                  {matchedOpps.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() =>
                        go(user?.role === "student" ? "/student" : "/dashboard#opportunities")
                      }
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-neutral-100"
                    >
                      <span className="flex items-center gap-2">
                        <Briefcase className="h-3.5 w-3.5 text-neutral-500" />
                        <span className="font-semibold text-neutral-950">
                          {o.title}
                        </span>
                        <span className="text-neutral-500">
                          · {o.companyName ?? "Partner"} ({o.type})
                        </span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-neutral-400" />
                    </button>
                  ))}
                </div>
              ) : null}

              {matchedSkills.length > 0 ? (
                <div className="py-1.5">
                  <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Canonical Skills
                  </div>
                  {matchedSkills.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => go("/dashboard#taxonomy")}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-neutral-100"
                    >
                      <span className="flex items-center gap-2">
                        <Layers className="h-3.5 w-3.5 text-neutral-500" />
                        <span className="font-semibold text-neutral-950">
                          {s.canonicalName}
                        </span>
                        <span className="text-neutral-500">
                          ({s.id}) · {s.category}
                        </span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-neutral-400" />
                    </button>
                  ))}
                </div>
              ) : null}

              {matchedNav.length === 0 &&
              matchedOpps.length === 0 &&
              matchedSkills.length === 0 ? (
                <div className="py-8 text-center text-neutral-500">
                  No matching pages, opportunities, or skills.
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
