"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  FileCheck2,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Upload,
} from "lucide-react";
import { PortalShell } from "@/components/ui/PortalShell";
import AnimatedContent from "@/components/ui/AnimatedContent";
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  SuccessBanner,
} from "@/components/ui/StatusStates";
import {
  Application,
  LearningPlan,
  MatchResult,
  Opportunity,
  Skill,
  SkillEvidence,
  StudentProfile,
  TargetRole,
  User,
} from "@/lib/types/domain";
import { SkillProfileSummary } from "@/lib/matching/engine";

interface RecommendationItem {
  opportunity: Opportunity;
  match: MatchResult;
}

interface SanitizedQuestion {
  id: string;
  skillId: string;
  skillType: "technical" | "soft";
  difficulty: string;
  prompt: string;
  options: string[];
}

interface EnrichedApplication extends Application {
  opportunityTitle: string;
  opportunityType: string;
  companyName: string;
  feedback?: {
    comments: string;
    ratings: { overall: number; problemSolving: number; execution: number; communication: number };
  };
}

interface MatchExplanationPayload {
  explanation: {
    headline: string;
    reasons: string[];
    gapSummary: string;
    recommendedNextStep: string;
  };
  provenance: {
    provider: string;
    cached: boolean;
  };
}

export function StudentPortal({ initialUser }: { initialUser: User }) {
  const [tab, setTab] = useState<
    "opportunities" | "profile" | "assessment" | "learning" | "applications"
  >("opportunities");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [skillProfile, setSkillProfile] = useState<SkillProfileSummary | null>(null);
  const [evidence, setEvidence] = useState<SkillEvidence[]>([]);
  const [roles, setRoles] = useState<TargetRole[]>([]);
  const [skillsCatalog, setSkillsCatalog] = useState<Skill[]>([]);

  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [typeFilter, setTypeFilter] = useState("");
  const [modeFilter, setModeFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [eligibleOnly, setEligibleOnly] = useState(false);

  const [expandedOppId, setExpandedOppId] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Record<string, MatchExplanationPayload>>({});
  const [loadingExplainId, setLoadingExplainId] = useState<string | null>(null);

  const [questions, setQuestions] = useState<SanitizedQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  const [activePlan, setActivePlan] = useState<LearningPlan | null>(null);
  const [applications, setApplications] = useState<EnrichedApplication[]>([]);

  // Evidence upload state
  const [evSkillId, setEvSkillId] = useState("DATA_STATS");
  const [evTitle, setEvTitle] = useState("");
  const [evSource, setEvSource] = useState<"certificate" | "project">("certificate");
  const [evFile, setEvFile] = useState<File | null>(null);

  // Onboarding edit state
  const [editCgpa, setEditCgpa] = useState("8.4");
  const [editSem, setEditSem] = useState("6");
  const [editLocation, setEditLocation] = useState("New Delhi");
  const [editWorkMode, setEditWorkMode] = useState<"remote" | "hybrid" | "onsite">("hybrid");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profRes, recRes, planRes, appRes, assmRes, skillRes] = await Promise.all([
        fetch("/api/student/profile"),
        fetch("/api/recommendations"),
        fetch("/api/learning-plans"),
        fetch("/api/applications"),
        fetch("/api/assessments"),
        fetch("/api/skills"),
      ]);

      if (!profRes.ok) {
        throw new Error("Could not load student profile.");
      }

      const profData = await profRes.json();
      const recData = await recRes.json();
      const planData = await planRes.json();
      const appData = await appRes.json();
      const assmData = await assmRes.json();
      const skillData = await skillRes.json();

      setProfile(profData.profile);
      setSkillProfile(profData.skillProfile);
      setEvidence(profData.evidence ?? []);
      setRoles(profData.roles ?? []);
      if (profData.profile) {
        setEditCgpa(String(profData.profile.cgpa));
        setEditSem(String(profData.profile.semester));
        setEditLocation(profData.profile.location);
        setEditWorkMode(profData.profile.workMode);
      }

      setRecommendations(recData.recommendations ?? []);
      setActivePlan(planData.activePlan ?? null);
      setApplications(appData.applications ?? []);
      setQuestions(assmData.questions ?? []);
      setSkillsCatalog(skillData.skills ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load student data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function toggleExplain(oppId: string) {
    if (expandedOppId === oppId) {
      setExpandedOppId(null);
      return;
    }
    setExpandedOppId(oppId);
    if (explanations[oppId]) return;

    setLoadingExplainId(oppId);
    try {
      const res = await fetch("/api/ai/explain-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId: oppId }),
      });
      if (res.ok) {
        const data = (await res.json()) as MatchExplanationPayload;
        setExplanations((prev) => ({ ...prev, [oppId]: data }));
      }
    } finally {
      setLoadingExplainId(null);
    }
  }

  async function handleApply(oppId: string, title: string) {
    setError(null);
    setSuccess(null);
    const res = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        opportunityId: oppId,
        coverNote: `Applying to ${title} with verified portfolio evidence.`,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Application failed.");
      return;
    }
    setSuccess(`Application submitted for "${title}". Track it under Applications.`);
    await loadAll();
  }

  async function handleCompletePlanItem(planItemId: string, itemTitle: string) {
    setError(null);
    setSuccess(null);
    const prevTop = recommendations[0]?.match.score ?? 0;

    const res = await fetch("/api/learning-plans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planItemId, action: "complete" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed to complete plan item.");
      return;
    }

    setExplanations({});
    await loadAll();
    const updatedTop = data.recommendations?.[0]?.match?.score ?? prevTop;
    setSuccess(
      `Completed "${itemTitle}". Verified learning evidence added (skill level -> ${data.newSkillLevel}/100) and opportunity matches re-scored (top match: ${updatedTop}%).`
    );
  }

  async function handleGeneratePlan() {
    setError(null);
    const res = await fetch("/api/ai/learning-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetRoleId: profile?.targetRoles[0] }),
    });
    if (res.ok) {
      setSuccess("Generated fresh 14-day gap-closing learning plan.");
      await loadAll();
    } else {
      setError("Could not generate learning plan.");
    }
  }

  async function handleSubmitAssessment(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payloadAnswers = questions.map((q) => ({
      questionId: q.id,
      selectedOptionIndex: answers[q.id] ?? 0,
      timeSpentSec: 30,
    }));
    setSubmittingQuiz(true);
    try {
      const res = await fetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: payloadAnswers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Assessment submission failed.");
        return;
      }
      setExplanations({});
      await loadAll();
      setSuccess(
        `Assessment scored (${data.assessment.overallScore}%). Skill profile and opportunity matches updated.`
      );
      setTab("profile");
    } finally {
      setSubmittingQuiz(false);
    }
  }

  async function handleUploadEvidence(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const res = await fetch("/api/evidence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        skillId: evSkillId,
        source: evSource,
        title: evTitle,
        fileName: evFile?.name ?? "certificate.pdf",
        mimeType: evFile?.type || "application/pdf",
        sizeBytes: evFile?.size ?? 150000,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Upload validation failed.");
      return;
    }
    setEvTitle("");
    setEvFile(null);
    setSuccess("Evidence uploaded to private storage and queued for institution verification.");
    await loadAll();
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setError(null);
    const res = await fetch("/api/student/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...profile,
        cgpa: Number(editCgpa),
        semester: Number(editSem),
        location: editLocation,
        workMode: editWorkMode,
      }),
    });
    if (!res.ok) {
      setError("Failed to save profile changes.");
      return;
    }
    setExplanations({});
    await loadAll();
    setSuccess("Profile saved and opportunity eligibility re-evaluated.");
  }

  async function handleWithdraw(appId: string) {
    const res = await fetch(`/api/applications/${appId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "withdrawn" }),
    });
    if (res.ok) {
      setSuccess("Application withdrawn.");
      await loadAll();
    }
  }

  const filteredRecs = recommendations.filter((item) => {
    if (eligibleOnly && !item.match.eligible) return false;
    if (typeFilter && item.opportunity.type !== typeFilter) return false;
    if (modeFilter && item.opportunity.workMode !== modeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const text = `${item.opportunity.title} ${item.opportunity.description} ${item.opportunity.companyName ?? ""}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });

  const appliedIds = new Set(applications.map((a) => a.opportunityId));

  return (
    <PortalShell user={initialUser} activeRoute="student" onDataReset={loadAll}>
      <div className="space-y-6">
        {/* Top Summary Bar */}
        <AnimatedContent trigger="mount" distance={28} duration={0.6}>
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-neutral-900 sm:text-2xl">
                Student Skill & Opportunity Workspace
              </h1>
              <p className="mt-1 text-sm text-neutral-600">
                {profile
                  ? `${profile.education} · ${profile.branch} · Semester ${profile.semester} · CGPA ${profile.cgpa} · ${profile.location}`
                  : "Complete onboarding and assessment to unlock personalized matches."}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="rounded-xl bg-neutral-100 px-4 py-2 text-center ring-1 ring-neutral-300">
                <div className="text-xs font-semibold uppercase tracking-wide text-neutral-950">
                  Role Readiness
                </div>
                <div className="text-2xl font-extrabold text-neutral-950">
                  {skillProfile?.readinessScore ?? 0}%
                </div>
              </div>
              <div className="rounded-xl bg-neutral-50 px-4 py-2 text-center ring-1 ring-neutral-200">
                <div className="text-xs font-semibold uppercase tracking-wide text-neutral-600">
                  Skill Gaps
                </div>
                <div className="text-2xl font-extrabold text-neutral-900">
                  {skillProfile?.gaps.length ?? 0}
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="mt-5 flex flex-wrap gap-2 border-t border-neutral-100 pt-4">
            {[
              { id: "opportunities", label: "Matched Opportunities", icon: Briefcase },
              { id: "learning", label: "14-Day Learning Plan", icon: BookOpen },
              { id: "profile", label: "Skill Profile & Evidence", icon: FileCheck2 },
              { id: "assessment", label: "Adaptive Assessment", icon: ClipboardCheck },
              { id: "applications", label: `Applications (${applications.length})`, icon: TrendingUp },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                    active
                      ? "bg-neutral-950 text-white shadow-xs"
                      : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>
        </AnimatedContent>

        {error ? <ErrorBanner message={error} onRetry={loadAll} /> : null}
        {success ? <SuccessBanner message={success} onDismiss={() => setSuccess(null)} /> : null}

        {loading ? (
          <LoadingState label="Computing verified skill profile and deterministic matches..." />
        ) : null}

        {/* TAB 1: MATCHED OPPORTUNITIES */}
        {!loading && tab === "opportunities" ? (
          <AnimatedContent trigger="mount" distance={28} duration={0.55}>
          <section className="space-y-4">
            <div className="grid gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-4">
              <input
                type="search"
                aria-label="Search opportunities"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, skill, company..."
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
              />
              <select
                aria-label="Filter by opportunity type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
              >
                <option value="">All types</option>
                <option value="internship">Internship</option>
                <option value="job">Job</option>
                <option value="project">Project</option>
                <option value="apprenticeship">Apprenticeship</option>
                <option value="course">Course</option>
                <option value="mentorship">Mentorship</option>
              </select>
              <select
                aria-label="Filter by work mode"
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value)}
                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
              >
                <option value="">All work modes</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">Onsite</option>
              </select>
              <label className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm font-medium text-neutral-700">
                <input
                  type="checkbox"
                  checked={eligibleOnly}
                  onChange={(e) => setEligibleOnly(e.target.checked)}
                  className="h-4 w-4 accent-neutral-950"
                />
                Eligible only
              </label>
            </div>

            {filteredRecs.length === 0 ? (
              <EmptyState
                title="No opportunities match your filters"
                description="Try clearing search or work mode filters to view all available opportunities."
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setTypeFilter("");
                      setModeFilter("");
                      setSearchQuery("");
                      setEligibleOnly(false);
                    }}
                    className="rounded-lg bg-neutral-950 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Reset Filters
                  </button>
                }
              />
            ) : (
              <div className="space-y-3">
                {filteredRecs.map(({ opportunity: opp, match }) => {
                  const isExpanded = expandedOppId === opp.id;
                  const expData = explanations[opp.id];
                  const alreadyApplied = appliedIds.has(opp.id);

                  return (
                    <article
                      key={opp.id}
                      className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs transition hover:border-neutral-400"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1.5 max-w-2xl">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-semibold uppercase text-neutral-700">
                              {opp.type}
                            </span>
                            <span className="text-xs font-semibold text-neutral-950">
                              {opp.companyName}
                              {opp.companyVerified ? " ✓ Verified" : " (Pending verification)"}
                            </span>
                            <span className="text-xs text-neutral-500">
                              · {opp.location} ({opp.workMode}) · {opp.duration} · {opp.stipendOrPay}
                            </span>
                          </div>
                          <h2 className="text-lg font-bold text-neutral-900">{opp.title}</h2>
                          <p className="text-sm text-neutral-600">{opp.description}</p>
                          <p className="text-sm font-medium text-neutral-800">
                            {match.summaryReason}
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          {match.eligible ? (
                            <div className="rounded-xl bg-neutral-100 px-4 py-2 text-right ring-1 ring-neutral-300">
                              <div className="text-[11px] font-bold uppercase text-white">
                                Match Score
                              </div>
                              <div className="text-2xl font-extrabold text-neutral-950">
                                {match.score}%
                              </div>
                            </div>
                          ) : (
                            <div className="rounded-xl bg-rose-50 px-4 py-2 text-right ring-1 ring-rose-200">
                              <div className="flex items-center gap-1 text-xs font-bold text-rose-800">
                                <ShieldAlert className="h-4 w-4" />
                                Not eligible
                              </div>
                              <div className="text-xs text-rose-700">
                                Skill fit: {match.components.skill}%
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => toggleExplain(opp.id)}
                              className="flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                            >
                              Why this score?
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={!match.eligible || alreadyApplied}
                              onClick={() => handleApply(opp.id, opp.title)}
                              className="rounded-lg bg-neutral-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
                            >
                              {alreadyApplied
                                ? "Applied"
                                : match.eligible
                                ? "Apply Now"
                                : "Ineligible"}
                            </button>
                          </div>
                        </div>
                      </div>

                      {isExpanded ? (
                        <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3">
                          <div className="grid gap-2 sm:grid-cols-5">
                            {[
                              { label: "Skill (70%)", val: match.components.skill },
                              { label: "Eligibility Gate", val: match.components.eligibility },
                              { label: "Role Fit (15%)", val: match.components.role },
                              { label: "Interest (10%)", val: match.components.interest },
                              { label: "Location (5%)", val: match.components.location },
                            ].map((c) => (
                              <div key={c.label} className="rounded-lg bg-white p-2.5 border border-neutral-200">
                                <div className="text-[11px] font-medium text-neutral-500">{c.label}</div>
                                <div className="text-base font-bold text-neutral-900">{c.val}%</div>
                              </div>
                            ))}
                          </div>

                          {match.skillGaps.length > 0 ? (
                            <div className="text-xs text-neutral-700">
                              <strong>Missing / Gap Skills:</strong>{" "}
                              {match.skillGaps
                                .map((g) => `${g.canonicalName} (${g.currentLevel}/${g.requiredLevel})`)
                                .join(" · ")}
                            </div>
                          ) : null}

                          {loadingExplainId === opp.id ? (
                            <p className="text-xs text-neutral-500">Loading explanation...</p>
                          ) : expData ? (
                            <div className="rounded-lg border border-neutral-300 bg-white p-3 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-xs font-bold text-neutral-950">
                                  <Sparkles className="h-3.5 w-3.5" />
                                  {expData.explanation.headline}
                                </span>
                                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
                                  {expData.provenance.provider}
                                  {expData.provenance.cached ? " (cached)" : ""}
                                </span>
                              </div>
                              <ul className="list-disc pl-5 text-xs text-neutral-700 space-y-0.5">
                                {expData.explanation.reasons.map((r, idx) => (
                                  <li key={idx}>{r}</li>
                                ))}
                              </ul>
                              <p className="text-xs font-medium text-neutral-950">
                                Next action: {expData.explanation.recommendedNextStep}
                              </p>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
          </AnimatedContent>
        ) : null}

        {/* TAB 2: 14-DAY LEARNING PLAN */}
        {!loading && tab === "learning" ? (
          <AnimatedContent trigger="mount" distance={28} duration={0.55}>
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4">
              <div>
                <h2 className="text-base font-bold text-neutral-900">
                  14-Day Gap-Closing Learning Plan
                </h2>
                <p className="text-xs text-neutral-600">
                  Completing any item creates verified learning evidence and immediately re-scores your opportunity rank.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGeneratePlan}
                className="rounded-lg bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
              >
                Regenerate Plan from Current Gaps
              </button>
            </div>

            {!activePlan || activePlan.items.length === 0 ? (
              <EmptyState
                title="No active learning plan"
                description="Generate a 14-day plan tailored to your missing skills."
                action={
                  <button
                    type="button"
                    onClick={handleGeneratePlan}
                    className="rounded-lg bg-neutral-950 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Create Learning Plan
                  </button>
                }
              />
            ) : (
              <div className="space-y-3">
                {activePlan.items.map((item) => {
                  const done = item.status === "completed";
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-4"
                    >
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-bold text-neutral-950">
                            Day {item.dayNumber}
                          </span>
                          <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
                            {item.skillId}
                          </span>
                          {done ? (
                            <span className="flex items-center gap-1 text-xs font-semibold text-neutral-900">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Completed & Evidence Recorded
                            </span>
                          ) : null}
                        </div>
                        <h3 className="text-sm font-bold text-neutral-900">{item.title}</h3>
                        <p className="text-xs text-neutral-600">{item.actionDescription}</p>
                      </div>
                      <button
                        type="button"
                        disabled={done}
                        onClick={() => handleCompletePlanItem(item.id, item.title)}
                        className="rounded-lg bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:bg-neutral-200 disabled:text-neutral-500"
                      >
                        {done ? "Verified ✓" : "Mark Completed & Update Evidence"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
          </AnimatedContent>
        ) : null}

        {/* TAB 3: SKILL PROFILE & EVIDENCE */}
        {!loading && tab === "profile" ? (
          <AnimatedContent trigger="mount" distance={28} duration={0.55}>
          <section className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-6">
              {/* Verified Strengths & Evidence */}
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-neutral-900">
                    Verified Skill Evidence & Assessment Scores
                  </h2>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-white">
                    Used for Ranking
                  </span>
                </div>

                {skillProfile && Object.keys(skillProfile.verifiedLevels).length > 0 ? (
                  <div className="space-y-2.5">
                    {Object.entries(skillProfile.verifiedLevels)
                      .sort((a, b) => b[1] - a[1])
                      .map(([skillId, level]) => {
                        const skillName =
                          skillsCatalog.find((s) => s.id === skillId)?.canonicalName ?? skillId;
                        return (
                          <div key={skillId} className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold">
                              <span className="text-neutral-800">
                                {skillName} <span className="text-neutral-400">({skillId})</span>
                              </span>
                              <span className="text-neutral-950">{level}/100</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-neutral-100">
                              <div
                                className={`h-2 rounded-full ${
                                  level >= 70 ? "bg-neutral-950" : "bg-amber-500"
                                }`}
                                style={{ width: `${level}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                ) : (
                  <EmptyState
                    title="No verified skill evidence yet"
                    description="Complete the adaptive assessment or upload a certificate."
                  />
                )}

                <div className="border-t border-neutral-100 pt-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Evidence Ledger ({evidence.length})
                  </h3>
                  <div className="mt-2 space-y-2">
                    {evidence.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-neutral-800">{ev.title}</span>
                          <span className="ml-2 text-neutral-500">
                            [{ev.source}] · Level {ev.level}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            ev.status === "verified"
                              ? "bg-neutral-950 text-white"
                              : ev.status === "rejected"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {ev.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Self-declared skills strictly separated */}
              <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-amber-950">
                    Self-Declared Skills (Context Only — Not Verified Proof)
                  </h2>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                    Separated per Policy
                  </span>
                </div>
                <p className="text-xs text-amber-900/80">
                  Self-declared claims guide learning plans and onboarding but do not override verified assessment or workplace feedback in candidate rankings.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {(skillProfile?.selfDeclared ?? []).map((sd) => (
                    <span
                      key={sd.skillId}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-950"
                    >
                      {sd.skillId}: {sd.claimedLevel}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              {/* Upload Certificate / Project Evidence */}
              <form
                onSubmit={handleUploadEvidence}
                className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3"
              >
                <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                  <Upload className="h-4 w-4 text-neutral-900" />
                  Upload Certificate or Project Evidence
                </div>
                <p className="text-xs text-neutral-500">
                  Private path storage · PDF/PNG/JPG/WebP up to 5 MB · Reviewed by Institution Admin.
                </p>
                <div>
                  <label htmlFor="ev-skill" className="block text-xs font-semibold text-neutral-700">
                    Canonical Skill
                  </label>
                  <select
                    id="ev-skill"
                    value={evSkillId}
                    onChange={(e) => setEvSkillId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  >
                    {skillsCatalog.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.canonicalName} ({s.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ev-source" className="block text-xs font-semibold text-neutral-700">
                    Evidence Type
                  </label>
                  <select
                    id="ev-source"
                    value={evSource}
                    onChange={(e) => setEvSource(e.target.value as "certificate" | "project")}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  >
                    <option value="certificate">Certificate</option>
                    <option value="project">Project</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ev-title" className="block text-xs font-semibold text-neutral-700">
                    Title
                  </label>
                  <input
                    id="ev-title"
                    required
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                    placeholder="e.g., NPTEL Biostatistics Distinction"
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="ev-file" className="block text-xs font-semibold text-neutral-700">
                    Attachment (optional, validated if chosen)
                  </label>
                  <input
                    id="ev-file"
                    type="file"
                    onChange={(e) => setEvFile(e.target.files?.[0] ?? null)}
                    className="mt-1 block w-full text-xs text-neutral-600"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-neutral-950 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
                >
                  Upload Evidence
                </button>
              </form>

              {/* Onboarding & Eligibility Profile Editor */}
              <form
                onSubmit={handleSaveProfile}
                className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3"
              >
                <h2 className="text-base font-bold text-neutral-900">
                  Academic & Preference Details
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="prof-cgpa" className="block text-xs font-semibold text-neutral-700">
                      CGPA
                    </label>
                    <input
                      id="prof-cgpa"
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      value={editCgpa}
                      onChange={(e) => setEditCgpa(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-sem" className="block text-xs font-semibold text-neutral-700">
                      Semester
                    </label>
                    <input
                      id="prof-sem"
                      type="number"
                      min="1"
                      max="12"
                      value={editSem}
                      onChange={(e) => setEditSem(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="prof-loc" className="block text-xs font-semibold text-neutral-700">
                      Location
                    </label>
                    <input
                      id="prof-loc"
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-mode" className="block text-xs font-semibold text-neutral-700">
                      Work Mode
                    </label>
                    <select
                      id="prof-mode"
                      value={editWorkMode}
                      onChange={(e) =>
                        setEditWorkMode(e.target.value as "remote" | "hybrid" | "onsite")
                      }
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                    >
                      <option value="hybrid">Hybrid</option>
                      <option value="remote">Remote</option>
                      <option value="onsite">Onsite</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg border border-neutral-950 py-2 text-sm font-semibold text-neutral-950 hover:bg-neutral-100"
                >
                  Save & Re-evaluate Eligibility
                </button>
              </form>
            </div>
          </section>
          </AnimatedContent>
        ) : null}

        {/* TAB 4: ADAPTIVE ASSESSMENT */}
        {!loading && tab === "assessment" ? (
          <AnimatedContent trigger="mount" distance={28} duration={0.55}>
          <form
            onSubmit={handleSubmitAssessment}
            className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-6"
          >
            <div>
              <h2 className="text-lg font-bold text-neutral-900">
                10–20 Minute Adaptive Technical & Soft-Skill Assessment
              </h2>
              <p className="text-sm text-neutral-600">
                Questions are mapped directly to canonical skill IDs to generate verified initial evidence.
              </p>
            </div>
            <div className="space-y-5">
              {questions.map((q, idx) => (
                <fieldset
                  key={q.id}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-2.5"
                >
                  <legend className="text-sm font-bold text-neutral-900">
                    Q{idx + 1}. {q.prompt}
                  </legend>
                  <div className="flex gap-2 text-[11px] font-semibold text-neutral-950">
                    <span>{q.skillId}</span>
                    <span>· {q.skillType}</span>
                    <span>· {q.difficulty}</span>
                  </div>
                  <div className="space-y-1.5">
                    {q.options.map((opt, optIdx) => (
                      <label
                        key={optIdx}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm hover:border-neutral-900"
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={(answers[q.id] ?? 0) === optIdx}
                          onChange={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                          }
                          className="accent-neutral-950"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
            <button
              type="submit"
              disabled={submittingQuiz}
              className="rounded-lg bg-neutral-950 px-6 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {submittingQuiz ? "Scoring Assessment..." : "Submit Assessment & Update Skill Profile"}
            </button>
          </form>
          </AnimatedContent>
        ) : null}

        {/* TAB 5: APPLICATIONS TRACKER */}
        {!loading && tab === "applications" ? (
          <AnimatedContent trigger="mount" distance={28} duration={0.55}>
          <section className="space-y-3">
            {applications.length === 0 ? (
              <EmptyState
                title="No applications submitted yet"
                description="Explore matched opportunities and apply to track status changes in real time."
              />
            ) : (
              applications.map((app) => (
                <div
                  key={app.id}
                  className="rounded-xl border border-neutral-200 bg-white p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-neutral-900">
                        {app.opportunityTitle}
                      </h3>
                      <p className="text-xs text-neutral-600">
                        {app.companyName} · {app.opportunityType} · Compatibility:{" "}
                        <strong>{app.compatibilityScore}%</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold uppercase text-neutral-950 ring-1 ring-neutral-300">
                        {app.status}
                      </span>
                      {app.status === "applied" ? (
                        <button
                          type="button"
                          onClick={() => handleWithdraw(app.id)}
                          className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
                        >
                          Withdraw
                        </button>
                      ) : null}
                    </div>
                  </div>
                  {app.feedback ? (
                    <div className="rounded-lg border border-neutral-300 bg-neutral-100 p-3 text-xs text-neutral-950">
                      <strong>Mentor Feedback (Overall {app.feedback.ratings.overall}/5):</strong>{" "}
                      {app.feedback.comments}
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </section>
          </AnimatedContent>
        ) : null}
      </div>
    </PortalShell>
  );
}
