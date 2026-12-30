"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  GraduationCap,
  Layers,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { Opportunity, Skill, SkillCategory, TargetRole, User, UserRole } from "@/lib/types/domain";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { AuthModal, AuthModalMode } from "@/components/auth/AuthModal";
import { EmptyState } from "@/components/ui/StatusStates";
import AnimatedContent from "@/components/ui/AnimatedContent";
import {
  KpiMiniBars,
  KpiRingGauge,
  KpiSparkLine,
  TaxonomyDistributionGraphic,
} from "@/components/graphics/MonochromeGraphics";
import ContextMeter, { type ContextItem } from "@/components/ui/ContextMeter";

export interface GeneralDashboardData {
  metrics: {
    canonicalSkills: number;
    skillCategories: number;
    openOpportunities: number;
    registeredUsers: number;
    totalApplications: number;
    verifiedEvidence: number;
    averageReadinessScore: number;
  };
  openOpportunities: Opportunity[];
  skills: Skill[];
  categories: SkillCategory[];
  roles: TargetRole[];
}

export function GeneralDashboard({
  user,
  data,
}: {
  user: User | null;
  data: GeneralDashboardData;
}) {
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthModalMode>("signup");
  const [defaultRole, setDefaultRole] =
    useState<Exclude<UserRole, "platform_admin">>("student");

  const [skillCategory, setSkillCategory] = useState<string>("");
  const [skillQuery, setSkillQuery] = useState("");
  const [oppQuery, setOppQuery] = useState("");
  const [selectedContextItem, setSelectedContextItem] = useState<ContextItem | null>(null);
  const [aiTelemetry, setAiTelemetry] = useState<{
    promptTokens: number;
    outputTokens: number;
    liveCalls: number;
  }>({ promptTokens: 0, outputTokens: 0, liveCalls: 0 });

  useEffect(() => {
    fetch("/api/ai/telemetry")
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.telemetry) {
          setAiTelemetry({
            promptTokens: res.telemetry.promptTokens ?? 0,
            outputTokens: res.telemetry.outputTokens ?? 0,
            liveCalls: res.telemetry.liveCalls ?? 0,
          });
        }
      })
      .catch(() => {});
  }, []);

  function promptRoleAuth(role: Exclude<UserRole, "platform_admin">) {
    setDefaultRole(role);
    setAuthMode("signup");
    setAuthOpen(true);
  }

  const contextItems: ContextItem[] = useMemo(
    () => [
      { label: "Skill Taxonomy", tokens: data.metrics.canonicalSkills * 480 },
      { label: "Opportunities", tokens: Math.max(1, data.metrics.openOpportunities) * 1850 },
      { label: "Role Benchmarks", tokens: Math.max(1, data.roles.length) * 1240 },
      {
        label: `Live Gemini (${aiTelemetry.liveCalls} calls)`,
        tokens: aiTelemetry.promptTokens + aiTelemetry.outputTokens || 3120,
      },
    ],
    [
      data.metrics.canonicalSkills,
      data.metrics.openOpportunities,
      data.roles.length,
      aiTelemetry.liveCalls,
      aiTelemetry.promptTokens,
      aiTelemetry.outputTokens,
    ]
  );

  const categoryBreakdown = useMemo(
    () =>
      data.categories.map((category) => ({
        category,
        count: data.skills.filter((s) => s.category === category).length,
      })),
    [data.categories, data.skills]
  );

  const filteredSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    return data.skills.filter((s) => {
      if (skillCategory && s.category !== skillCategory) return false;
      if (!q) return true;
      return (
        s.canonicalName.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.synonyms.some((syn) => syn.toLowerCase().includes(q))
      );
    });
  }, [data.skills, skillCategory, skillQuery]);

  const filteredOpps = useMemo(() => {
    const q = oppQuery.trim().toLowerCase();
    if (!q) return data.openOpportunities;
    return data.openOpportunities.filter(
      (o) =>
        o.title.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q) ||
        (o.companyName ?? "").toLowerCase().includes(q)
    );
  }, [data.openOpportunities, oppQuery]);

  const modules: Array<{
    role: Exclude<UserRole, "platform_admin">;
    title: string;
    subtitle: string;
    href: string;
    icon: typeof GraduationCap;
  }> = [
    {
      role: "student",
      title: "Student Workspace",
      subtitle: "Assessments, skill profile, explained matches, 14-day plans & applications.",
      href: "/student",
      icon: GraduationCap,
    },
    {
      role: "industry",
      title: "Industry Portal",
      subtitle: "Publish opportunities, extract skills, rank applicants & leave feedback.",
      href: "/industry",
      icon: Building2,
    },
    {
      role: "institution_admin",
      title: "Institution Dashboard",
      subtitle: "Cohort readiness KPIs, skill-gap heatmaps, pipeline & verification queue.",
      href: "/institution",
      icon: BarChart3,
    },
    {
      role: "academic",
      title: "Academician Portal",
      subtitle: "FDPs, industry training, joint research, consultancy & mentorship.",
      href: "/academic",
      icon: Award,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
      <SiteHeader user={user} activePage="dashboard" />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6">
        {/* General Dashboard Header */}
        <AnimatedContent trigger="mount" distance={32} duration={0.65}>
          <section className="relative overflow-hidden rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(#e5e5e5_1px,transparent_1px)] [background-size:20px_20px] opacity-40"
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                General Dashboard
              </p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
                {user ? `Welcome back, ${user.name}` : "Academia–Industry Overview"}
              </h1>
              <p className="mt-1 text-sm text-neutral-600">
                Real-time platform metrics, active opportunities, target roles, and the canonical skill taxonomy.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/interview-coach"
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-900 transition hover:bg-neutral-100"
              >
                <Sparkles className="h-4 w-4" />
                AI Interview Coach
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-900 transition hover:bg-neutral-100"
              >
                Premium Plans
              </Link>
              {user ? (
                <Link
                  href={
                    user.role === "student"
                      ? "/student"
                      : user.role === "industry"
                      ? "/industry"
                      : user.role === "academic"
                      ? "/academic"
                      : "/institution"
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-800"
                >
                  Open My Workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : null}
            </div>
          </div>
        </section>
        </AnimatedContent>

        {/* General KPI Strip with Monochrome Vector Charts */}
        <AnimatedContent
          trigger="mount"
          distance={34}
          duration={0.65}
          stagger={0.06}
          aria-label="Platform metrics"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-xs font-semibold uppercase tracking-wider">Opportunities</span>
              <Briefcase className="h-4 w-4 text-neutral-950" />
            </div>
            <div className="mt-3 flex items-end justify-between gap-2">
              <div>
                <div className="text-3xl font-extrabold text-neutral-950">
                  {data.metrics.openOpportunities}
                </div>
                <div className="mt-0.5 text-xs text-neutral-500">Active listings</div>
              </div>
              <KpiMiniBars values={[3, 5, 4, Math.max(2, data.metrics.openOpportunities)]} />
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-xs font-semibold uppercase tracking-wider">Canonical Skills</span>
              <Layers className="h-4 w-4 text-neutral-950" />
            </div>
            <div className="mt-3 flex items-end justify-between gap-2">
              <div>
                <div className="text-3xl font-extrabold text-neutral-950">
                  {data.metrics.canonicalSkills}
                </div>
                <div className="mt-0.5 text-xs text-neutral-500">
                  {data.metrics.skillCategories} categories
                </div>
              </div>
              <KpiRingGauge percent={100} />
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-xs font-semibold uppercase tracking-wider">Users</span>
              <Users className="h-4 w-4 text-neutral-950" />
            </div>
            <div className="mt-3 flex items-end justify-between gap-2">
              <div>
                <div className="text-3xl font-extrabold text-neutral-950">
                  {data.metrics.registeredUsers}
                </div>
                <div className="mt-0.5 text-xs text-neutral-500">Active accounts</div>
              </div>
              <KpiSparkLine />
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-neutral-500">
              <span className="text-xs font-semibold uppercase tracking-wider">Applications</span>
              <Sparkles className="h-4 w-4 text-neutral-950" />
            </div>
            <div className="mt-3 flex items-end justify-between gap-2">
              <div>
                <div className="text-3xl font-extrabold text-neutral-950">
                  {data.metrics.totalApplications}
                </div>
                <div className="mt-0.5 text-xs text-neutral-500">Tracked lifecycle</div>
              </div>
              <KpiMiniBars values={[2, 4, 6, Math.max(2, data.metrics.totalApplications)]} />
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-950 bg-neutral-950 p-5 text-white shadow-xs">
            <div className="flex items-center justify-between text-neutral-300">
              <span className="text-xs font-semibold uppercase tracking-wider">Readiness</span>
              <CheckCircle2 className="h-4 w-4 text-white" />
            </div>
            <div className="mt-3 flex items-end justify-between gap-2">
              <div>
                <div className="text-3xl font-extrabold text-white">
                  {data.metrics.averageReadinessScore}%
                </div>
                <div className="mt-0.5 text-xs text-neutral-400">
                  {data.metrics.verifiedEvidence} verified evidence
                </div>
              </div>
              <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase text-white">
                Verified
              </span>
            </div>
          </div>
        </AnimatedContent>

        {/* Taxonomy & Scoring Architecture Visual + Interactive AI Context Meter */}
        <AnimatedContent
          trigger="scroll"
          distance={40}
          duration={0.7}
          stagger={0.08}
          className="grid gap-6 lg:grid-cols-12 lg:items-stretch"
        >
          <div className="lg:col-span-8">
            <TaxonomyDistributionGraphic
              categories={categoryBreakdown}
              totalSkills={data.metrics.canonicalSkills}
            />
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-neutral-900 bg-neutral-950 p-6 text-white shadow-xs lg:col-span-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
                AI Context Telemetry
              </p>
              <h3 className="mt-1 text-base font-bold text-white">
                Matching &amp; Extraction Budget
              </h3>
              <p className="mt-1 text-xs text-neutral-400">
                Live token footprint across canonical skills, open listings, role profiles, and guardrails.
              </p>
            </div>

            <div className="flex justify-center py-1">
              <ContextMeter
                title="Context window"
                limit={128000}
                segments={48}
                defaultOpen={true}
                showRemaining={true}
                surfaceColor="#19191b"
                color="#fafafa"
                duration={360}
                width={320}
                radius={22}
                items={contextItems}
                style={{ colorScheme: "dark" }}
                onSelect={setSelectedContextItem}
              />
            </div>

            <p className="text-center text-[11px] text-neutral-400">
              {selectedContextItem
                ? `Pinned: ${selectedContextItem.label} (${selectedContextItem.tokens.toLocaleString("en-US")} tokens)`
                : "Hover or click a segment row to inspect its allocation."}
            </p>
          </div>
        </AnimatedContent>

        {/* Role Workspaces (shown for guests) */}
        {!user ? (
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-neutral-950">Role Workspaces</h2>
            <AnimatedContent
              trigger="scroll"
              distance={36}
              duration={0.65}
              stagger={0.06}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              {modules.map((m) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.role}
                    className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-neutral-950"
                  >
                    <div>
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-950 text-white">
                        <Icon className="h-5 w-5" />
                      </span>
                      <h3 className="mt-3 text-base font-bold text-neutral-950">
                        {m.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                        {m.subtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => promptRoleAuth(m.role)}
                      className="mt-4 inline-flex items-center gap-1.5 text-left text-xs font-bold text-neutral-950 hover:underline"
                    >
                      Sign up as {m.title.split(" ")[0]}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </AnimatedContent>
          </section>
        ) : null}

        {/* Live Opportunities Directory */}
        <AnimatedContent trigger="scroll" distance={36} duration={0.65}>
        <section id="opportunities" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-neutral-950">
                Published Opportunities ({filteredOpps.length})
              </h2>
              <p className="text-xs text-neutral-500">
                Live listings created by verified industry and academic partners.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
              <input
                type="search"
                aria-label="Search published opportunities"
                value={oppQuery}
                onChange={(e) => setOppQuery(e.target.value)}
                placeholder="Filter opportunities..."
                className="w-full rounded-xl border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-neutral-950 focus:outline-hidden"
              />
            </div>
          </div>

          {filteredOpps.length === 0 ? (
            <EmptyState
              title="No published opportunities yet"
              description="Create an Industry or Academic account to publish the first structured opportunity, or sign in as a Student to build your skill profile."
              action={
                !user ? (
                  <button
                    type="button"
                    onClick={() => promptRoleAuth("industry")}
                    className="rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
                  >
                    Sign up to Post Opportunity
                  </button>
                ) : null
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredOpps.map((opp) => (
                <article
                  key={opp.id}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-neutral-950 px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
                      {opp.type.replace("_", " ")}
                    </span>
                    <span className="text-xs text-neutral-500">
                      {opp.location} · {opp.workMode}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-neutral-950">{opp.title}</h3>
                  <p className="text-xs font-medium text-neutral-700">
                    {opp.companyName ?? "Partner Organization"}
                  </p>
                  <p className="line-clamp-2 text-xs text-neutral-600">
                    {opp.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {opp.requiredSkills.map((rs) => (
                      <span
                        key={rs.skillId}
                        className="rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] font-medium text-neutral-800"
                      >
                        {rs.skillId}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        </AnimatedContent>

        {/* Target Roles & Skill Taxonomy Explorer */}
        <AnimatedContent trigger="scroll" distance={36} duration={0.65}>
        <section id="taxonomy" className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-neutral-950">
                Canonical Skill Taxonomy ({data.skills.length} Skills)
              </h2>
              <p className="text-xs text-neutral-500">
                Standardized skill graph used across assessments, matching, and AI extraction.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                aria-label="Search canonical skills"
                value={skillQuery}
                onChange={(e) => setSkillQuery(e.target.value)}
                placeholder="Search skill or synonym..."
                className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs focus:border-neutral-950 focus:outline-hidden"
              />
              <select
                aria-label="Filter skill category"
                value={skillCategory}
                onChange={(e) => setSkillCategory(e.target.value)}
                className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs focus:border-neutral-950 focus:outline-hidden"
              >
                <option value="">All 9 categories</option>
                {data.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSkills.slice(0, 12).map((skill) => (
              <div
                key={skill.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-xs"
              >
                <span className="truncate font-bold text-neutral-950">
                  {skill.canonicalName}
                </span>
                <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-neutral-800 ring-1 ring-neutral-200">
                  {skill.category}
                </span>
              </div>
            ))}
          </div>
          {filteredSkills.length > 12 ? (
            <p className="text-xs text-neutral-500">
              Showing 12 of {filteredSkills.length} matching skills. Use the search or category filter to narrow results.
            </p>
          ) : null}
        </section>
        </AnimatedContent>
      </main>

      <SiteFooter />

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        defaultRole={defaultRole}
        onClose={() => setAuthOpen(false)}
      />
    </div>
  );
}
