"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Download,
  MessageSquarePlus,
  PlusCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { PortalShell } from "@/components/ui/PortalShell";
import ContextMeter from "@/components/ui/ContextMeter";
import AnimatedContent from "@/components/ui/AnimatedContent";
import { MentorshipPanel } from "@/components/mentorships/MentorshipPanel";
import { ThreadPanel } from "@/components/messages/ThreadPanel";
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  SuccessBanner,
} from "@/components/ui/StatusStates";
import {
  ApplicationStatus,
  Company,
  MatchResult,
  Opportunity,
  Skill,
  TargetRole,
  User,
} from "@/lib/types/domain";

interface CandidateRow {
  userId: string;
  name: string;
  branch: string;
  semester: number;
  cgpa: number;
  match: MatchResult;
  verifiedEvidenceCount: number;
  selfDeclaredCount: number;
  applicationStatus?: ApplicationStatus;
  applicationId?: string;
}

interface PostedOppItem {
  opportunity: Opportunity;
  candidates: CandidateRow[];
}

export function IndustryPortal({ initialUser }: { initialUser: User }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [company, setCompany] = useState<Company | null>(null);
  const [posted, setPosted] = useState<PostedOppItem[]>([]);
  const [selectedOppId, setSelectedOppId] = useState<string>("");
  const [skillsCatalog, setSkillsCatalog] = useState<Skill[]>([]);
  const [rolesCatalog, setRolesCatalog] = useState<TargetRole[]>([]);

  // Opportunity builder state
  const [title, setTitle] = useState("");
  const [oppType, setOppType] = useState<"internship" | "job" | "project" | "mentorship">("internship");
  const [location, setLocation] = useState("New Delhi");
  const [workMode, setWorkMode] = useState<"remote" | "hybrid" | "onsite">("hybrid");
  const [duration, setDuration] = useState("6 months");
  const [stipend, setStipend] = useState("INR 22,000 / month");
  const [targetRoleId, setTargetRoleId] = useState("ROLE_HEALTH_DATA_ANALYST");
  const [minCgpa, setMinCgpa] = useState("7.0");
  const [minSem, setMinSem] = useState("5");
  const [description, setDescription] = useState("");
  const [selectedSkills, setSelectedSkills] = useState<
    Array<{ skillId: string; requiredLevel: number; weight: number }>
  >([
    { skillId: "PROG_PYTHON", requiredLevel: 70, weight: 0.4 },
    { skillId: "PROG_SQL", requiredLevel: 70, weight: 0.3 },
    { skillId: "DATA_STATS", requiredLevel: 65, weight: 0.3 },
  ]);
  const [extracting, setExtracting] = useState(false);
  const [extractProvenance, setExtractProvenance] = useState<string | null>(null);

  // Feedback state
  const [feedbackAppId, setFeedbackAppId] = useState<string | null>(null);
  const [openThreadAppId, setOpenThreadAppId] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [shortlistBrief, setShortlistBrief] = useState<{
    summary: string;
    topRecommendations: Array<{
      candidateName: string;
      highlight: string;
      interviewFocus: string;
    }>;
  } | null>(null);
  const [aiTelemetry, setAiTelemetry] = useState<{
    promptTokens: number;
    outputTokens: number;
  }>({ promptTokens: 0, outputTokens: 0 });
  const [feedbackSkillId, setFeedbackSkillId] = useState("PROG_SQL");
  const [feedbackScore, setFeedbackScore] = useState("88");
  const [feedbackComment, setFeedbackComment] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [compRes, oppRes, skillRes, dashRes, telRes] = await Promise.all([
        fetch("/api/industry/company"),
        fetch("/api/opportunities?mine=true"),
        fetch("/api/skills"),
        fetch("/api/dashboard/overview"),
        fetch("/api/ai/telemetry"),
      ]);
      if (!compRes.ok || !oppRes.ok) {
        throw new Error("Could not load industry workspace.");
      }
      const compData = await compRes.json();
      const oppData = await oppRes.json();
      const skillData = await skillRes.json();
      const dashData = dashRes.ok ? await dashRes.json() : { roles: [] };
      const telData = telRes.ok ? await telRes.json() : { telemetry: null };

      setCompany(compData.company ?? null);
      const list = (oppData.opportunities ?? []) as PostedOppItem[];
      setPosted(list);
      if (list.length > 0 && !list.some((item) => item.opportunity.id === selectedOppId)) {
        setSelectedOppId(list[0].opportunity.id);
      }
      setSkillsCatalog(skillData.skills ?? []);
      setRolesCatalog(dashData.roles ?? []);
      if (telData.telemetry) {
        setAiTelemetry({
          promptTokens: telData.telemetry.promptTokens ?? 0,
          outputTokens: telData.telemetry.outputTokens ?? 0,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load industry data.");
    } finally {
      setLoading(false);
    }
  }, [selectedOppId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleExtractSkills() {
    if (description.trim().length < 10) {
      setError("Enter at least 10 characters in the description to extract skills.");
      return;
    }
    setError(null);
    setExtracting(true);
    try {
      const res = await fetch("/api/ai/parse-job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Skill extraction failed.");
        return;
      }
      const extracted = data.extractedSkills as Array<{
        skillId: string;
        suggestedLevel: number;
      }>;
      if (extracted.length > 0) {
        const weight = Number((1 / extracted.length).toFixed(2));
        setSelectedSkills(
          extracted.map((s) => ({
            skillId: s.skillId,
            requiredLevel: s.suggestedLevel,
            weight,
          }))
        );
      }
      setExtractProvenance(
        `${data.provenance.provider}${data.provenance.cached ? " (cached)" : ""}`
      );
      setSuccess(
        `Extracted ${extracted.length} canonical skill(s) validated against taxonomy.`
      );
    } finally {
      setExtracting(false);
    }
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const res = await fetch("/api/opportunities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        type: oppType,
        audience: "student",
        description,
        location,
        workMode,
        duration,
        stipendOrPay: stipend,
        targetRoleId,
        eligibility: {
          minCgpa: Number(minCgpa),
          minSemester: Number(minSem),
        },
        requiredSkills: selectedSkills.map((s) => ({ ...s, isRequired: true })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not publish opportunity.");
      return;
    }
    setTitle("");
    setDescription("");
    setSelectedOppId(data.opportunity.id);
    setSuccess(`Published "${data.opportunity.title}" with deterministic candidate matching.`);
    await loadAll();
  }

  async function handleStatusChange(appId: string, status: ApplicationStatus) {
    setError(null);
    const res = await fetch(`/api/applications/${appId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Status update failed.");
      return;
    }
    setSuccess(`Updated applicant status to "${status}".`);
    await loadAll();
  }

  async function handleSubmitFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!feedbackAppId) return;
    setError(null);
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationId: feedbackAppId,
        ratings: { overall: 5, problemSolving: 5, execution: 5, communication: 4 },
        skillRatings: { [feedbackSkillId]: Number(feedbackScore) },
        comments: feedbackComment,
        createsVerifiedEvidence: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Feedback failed.");
      return;
    }
    setFeedbackAppId(null);
    setFeedbackComment("");
    setSuccess("Post-outcome feedback saved and converted into verified student skill evidence.");
    await loadAll();
  }

  const activeOpp = posted.find((p) => p.opportunity.id === selectedOppId) ?? posted[0];

  return (
    <PortalShell user={initialUser} activeRoute="industry">
      <div className="space-y-6">
        <AnimatedContent trigger="mount" distance={28} duration={0.6}>
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-100 text-neutral-900">
                <Building2 className="h-6 w-6" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-neutral-900">
                    {company?.name ?? initialUser.name}
                  </h1>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                      company?.verificationStatus === "verified"
                        ? "bg-neutral-950 text-white"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {company?.verificationStatus ?? "pending"}
                  </span>
                </div>
                <p className="text-sm text-neutral-600">
                  {company?.sector ?? "Industry Partner"} · Deterministic Candidate Ranking & Outcome Feedback
                </p>
              </div>
            </div>
          </div>
        </section>
        </AnimatedContent>

        {error ? <ErrorBanner message={error} onRetry={loadAll} /> : null}
        {success ? <SuccessBanner message={success} onDismiss={() => setSuccess(null)} /> : null}
        {loading ? <LoadingState label="Loading opportunities and ranked candidates..." /> : null}

        {!loading ? (
          <AnimatedContent
            trigger="mount"
            distance={32}
            duration={0.65}
            stagger={0.08}
            className="grid gap-6 lg:grid-cols-12"
          >
            {/* Opportunity Builder */}
            <form
              onSubmit={handlePublish}
              className="lg:col-span-5 rounded-2xl border border-neutral-200 bg-white p-5 space-y-3 h-fit"
            >
              <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                <PlusCircle className="h-5 w-5 text-neutral-900" />
                Opportunity Builder
              </div>
              <div>
                <label htmlFor="opp-title" className="block text-xs font-semibold text-neutral-700">
                  Role Title
                </label>
                <input
                  id="opp-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Clinical NLP & Python Intern"
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="opp-type" className="block text-xs font-semibold text-neutral-700">
                    Type
                  </label>
                  <select
                    id="opp-type"
                    value={oppType}
                    onChange={(e) => setOppType(e.target.value as typeof oppType)}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  >
                    <option value="internship">Internship</option>
                    <option value="job">Job</option>
                    <option value="project">Live Project</option>
                    <option value="mentorship">Mentorship</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="opp-mode" className="block text-xs font-semibold text-neutral-700">
                    Work Mode
                  </label>
                  <select
                    id="opp-mode"
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value as typeof workMode)}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  >
                    <option value="hybrid">Hybrid</option>
                    <option value="remote">Remote</option>
                    <option value="onsite">Onsite</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="opp-loc" className="block text-xs font-semibold text-neutral-700">
                    Location
                  </label>
                  <input
                    id="opp-loc"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="opp-stipend" className="block text-xs font-semibold text-neutral-700">
                    Stipend / Pay
                  </label>
                  <input
                    id="opp-stipend"
                    value={stipend}
                    onChange={(e) => setStipend(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="opp-dur" className="block text-xs font-semibold text-neutral-700">
                    Duration
                  </label>
                  <input
                    id="opp-dur"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="opp-cgpa" className="block text-xs font-semibold text-neutral-700">
                    Min CGPA
                  </label>
                  <input
                    id="opp-cgpa"
                    type="number"
                    step="0.1"
                    value={minCgpa}
                    onChange={(e) => setMinCgpa(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="opp-sem" className="block text-xs font-semibold text-neutral-700">
                    Min Sem
                  </label>
                  <input
                    id="opp-sem"
                    type="number"
                    value={minSem}
                    onChange={(e) => setMinSem(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-2 py-1.5 text-sm"
                  />
                </div>
              </div>
              {rolesCatalog.length > 0 ? (
                <div>
                  <label htmlFor="opp-role" className="block text-xs font-semibold text-neutral-700">
                    Target Role Benchmark
                  </label>
                  <select
                    id="opp-role"
                    value={targetRoleId}
                    onChange={(e) => setTargetRoleId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm"
                  >
                    {rolesCatalog.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="opp-desc" className="block text-xs font-semibold text-neutral-700">
                    Role Description
                  </label>
                  <button
                    type="button"
                    onClick={handleExtractSkills}
                    disabled={extracting}
                    className="flex items-center gap-1 text-xs font-semibold text-neutral-900 hover:text-neutral-950"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {extracting ? "Extracting..." : "Extract Skills with AI"}
                  </button>
                </div>
                <textarea
                  id="opp-desc"
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe skills e.g. Python, SQL, Biostatistics, HL7 FHIR..."
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
                <div className="mt-2.5 flex justify-end">
                  <ContextMeter
                    title="JD Parser Context"
                    limit={8192}
                    segments={40}
                    defaultOpen={false}
                    showRemaining={true}
                    surfaceColor="#f5f5f6"
                    color="#18181b"
                    duration={320}
                    width={320}
                    radius={18}
                    items={[
                      {
                        label: "Job Description",
                        tokens: Math.max(0, Math.ceil(description.trim().length / 4)),
                      },
                      {
                        label: "Taxonomy Index",
                        tokens: Math.max(1, skillsCatalog.length) * 38,
                      },
                      {
                        label: "Live AI Prompts",
                        tokens: aiTelemetry.promptTokens,
                      },
                      {
                        label: "Live AI Output",
                        tokens: aiTelemetry.outputTokens,
                      },
                    ]}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-neutral-700">
                  <span>Validated Canonical Skills ({selectedSkills.length})</span>
                  {extractProvenance ? (
                    <span className="text-[11px] font-medium text-neutral-900">{extractProvenance}</span>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  {selectedSkills.map((s) => (
                    <div
                      key={s.skillId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-800 ring-1 ring-neutral-200"
                    >
                      <span>{s.skillId}</span>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-neutral-500">
                          Lvl
                          <input
                            type="number"
                            min={10}
                            max={100}
                            value={s.requiredLevel}
                            onChange={(e) => {
                              const nextVal = Math.max(10, Math.min(100, Number(e.target.value) || 50));
                              setSelectedSkills((prev) =>
                                prev.map((item) =>
                                  item.skillId === s.skillId
                                    ? { ...item, requiredLevel: nextVal }
                                    : item
                                )
                              );
                            }}
                            className="ml-1 w-14 rounded border border-neutral-300 px-1.5 py-0.5 text-xs"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedSkills((prev) =>
                              prev.filter((item) => item.skillId !== s.skillId)
                            )
                          }
                          className="text-neutral-400 hover:text-rose-600"
                          aria-label={`Remove ${s.skillId}`}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <select
                  aria-label="Add canonical skill"
                  defaultValue=""
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id || selectedSkills.some((s) => s.skillId === id)) return;
                    setSelectedSkills((prev) => [
                      ...prev,
                      { skillId: id, requiredLevel: 70, weight: 0.2 },
                    ]);
                    e.target.value = "";
                  }}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="">+ Add canonical skill...</option>
                  {skillsCatalog.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.canonicalName} ({s.id})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-neutral-950 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
              >
                Publish Opportunity
              </button>
            </form>

            {/* Posted Opportunities & Ranked Candidates */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                    <Users className="h-5 w-5 text-neutral-900" />
                    Ranked Candidates (Deterministic Score + Verified Evidence)
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Select posted opportunity"
                      value={activeOpp?.opportunity.id ?? ""}
                      onChange={(e) => setSelectedOppId(e.target.value)}
                      className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium"
                    >
                      {posted.map((item) => (
                        <option key={item.opportunity.id} value={item.opportunity.id}>
                          {item.opportunity.title} ({item.opportunity.status})
                        </option>
                      ))}
                    </select>
                    {activeOpp ? (
                      <>
                        <button
                          type="button"
                          disabled={briefLoading}
                          onClick={async () => {
                            setBriefLoading(true);
                            setError(null);
                            try {
                              const res = await fetch("/api/ai/candidate-brief", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  opportunityId: activeOpp.opportunity.id,
                                }),
                              });
                              if (res.ok) {
                                const data = await res.json();
                                setShortlistBrief(data.brief ?? null);
                              }
                            } finally {
                              setBriefLoading(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-neutral-950 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {briefLoading ? "Summarizing..." : "AI Shortlist Brief"}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const nextStatus =
                              activeOpp.opportunity.status === "open" ? "closed" : "open";
                            const res = await fetch(
                              `/api/opportunities/${activeOpp.opportunity.id}`,
                              {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ status: nextStatus }),
                              }
                            );
                            if (res.ok) {
                              setSuccess(
                                `Opportunity "${activeOpp.opportunity.title}" marked as ${nextStatus}.`
                              );
                              await loadAll();
                            }
                          }}
                          className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
                        >
                          {activeOpp.opportunity.status === "open" ? "Close Listing" : "Reopen"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const rows = [
                              ["Name", "Branch", "Semester", "CGPA", "Eligible", "MatchScore", "VerifiedEvidence", "Status"],
                              ...activeOpp.candidates.map((c) => [
                                c.name,
                                c.branch,
                                String(c.semester),
                                String(c.cgpa),
                                c.match.eligible ? "Yes" : "No",
                                String(c.match.score),
                                String(c.verifiedEvidenceCount),
                                c.applicationStatus ?? "Not applied",
                              ]),
                            ];
                            const csv = rows
                              .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
                              .join("\n");
                            const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = `candidates-${activeOpp.opportunity.id}.csv`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
                        >
                          <Download className="h-3.5 w-3.5" />
                          CSV
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>

                {shortlistBrief ? (
                  <div className="rounded-xl border border-neutral-300 bg-neutral-50 p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-neutral-950">
                        <Sparkles className="h-3.5 w-3.5" />
                        AI Shortlist Brief &amp; Interview Guide
                      </span>
                      <button
                        type="button"
                        onClick={() => setShortlistBrief(null)}
                        className="text-neutral-500 hover:text-neutral-950"
                      >
                        Dismiss
                      </button>
                    </div>
                    <p className="text-neutral-700">{shortlistBrief.summary}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {shortlistBrief.topRecommendations.map((rec, i) => (
                        <div
                          key={i}
                          className="rounded-lg border border-neutral-200 bg-white p-2.5 space-y-1"
                        >
                          <div className="font-bold text-neutral-950">{rec.candidateName}</div>
                          <div className="text-neutral-700">{rec.highlight}</div>
                          <div className="text-[11px] text-neutral-500">
                            Interview focus: {rec.interviewFocus}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {!activeOpp ? (
                  <EmptyState
                    title="No opportunities posted yet"
                    description="Publish an opportunity on the left to inspect ranked candidates."
                  />
                ) : (
                  <div className="space-y-3">
                    {activeOpp.candidates.map((c) => (
                      <div
                        key={c.userId}
                        className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-bold text-neutral-900">{c.name}</h3>
                              {c.match.eligible ? (
                                <span className="rounded-full bg-neutral-950 px-2 py-0.5 text-[11px] font-bold text-white">
                                  {c.match.score}% Match
                                </span>
                              ) : (
                                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                                  Not eligible
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-neutral-600">
                              {c.branch} · Sem {c.semester} · CGPA {c.cgpa}
                            </p>
                            <p className="mt-1 text-xs text-neutral-700">
                              <span className="font-semibold text-neutral-950">
                                Verified evidence: {c.verifiedEvidenceCount}
                              </span>{" "}
                              ·{" "}
                              <span className="text-amber-800">
                                Self-declared claims: {c.selfDeclaredCount}
                              </span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {c.applicationId ? (
                              <>
                                <select
                                  aria-label={`Status for ${c.name}`}
                                  value={c.applicationStatus}
                                  onChange={(e) =>
                                    handleStatusChange(
                                      c.applicationId!,
                                      e.target.value as ApplicationStatus
                                    )
                                  }
                                  className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                                >
                                  <option value="applied">Applied</option>
                                  <option value="viewed">Viewed</option>
                                  <option value="shortlisted">Shortlisted</option>
                                  <option value="interview">Interview</option>
                                  <option value="selected">Selected</option>
                                  <option value="rejected">Rejected</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenThreadAppId(
                                      openThreadAppId === c.applicationId! ? null : c.applicationId!
                                    )
                                  }
                                  className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
                                >
                                  {openThreadAppId === c.applicationId!
                                    ? "Hide Thread"
                                    : "Message / Schedule"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setFeedbackAppId(c.applicationId!)}
                                  className="flex items-center gap-1 rounded-lg bg-neutral-950 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800"
                                >
                                  <MessageSquarePlus className="h-3.5 w-3.5" />
                                  Outcome Feedback
                                </button>
                              </>
                            ) : (
                              <span className="text-xs text-neutral-500">Not applied yet</span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-neutral-600">{c.match.summaryReason}</p>
                        {c.applicationId && openThreadAppId === c.applicationId ? (
                          <ThreadPanel
                            contextType="application"
                            contextId={c.applicationId}
                            title={`Candidate Thread · ${c.name}`}
                            canSchedule={true}
                            onSaveSchedule={async (interviewScheduledAt, interviewMeetingUrl) => {
                              const res = await fetch(`/api/applications/${c.applicationId}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  status: "interview",
                                  interviewScheduledAt,
                                  interviewMeetingUrl,
                                }),
                              });
                              if (res.ok) {
                                setSuccess(`Interview scheduled for ${c.name}.`);
                                await loadAll();
                              }
                            }}
                          />
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {feedbackAppId ? (
                <form
                  onSubmit={handleSubmitFeedback}
                  className="rounded-2xl border border-neutral-300 bg-neutral-50 p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-neutral-950">
                      <CheckCircle2 className="h-4 w-4 text-neutral-900" />
                      Post-Outcome Feedback (Creates Verified Skill Evidence)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setFeedbackAppId(null)}
                      className="text-xs font-semibold text-neutral-600"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700">
                        Skill Verified
                      </label>
                      <select
                        value={feedbackSkillId}
                        onChange={(e) => setFeedbackSkillId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {skillsCatalog.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.canonicalName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700">
                        Verified Rating (0–100)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={feedbackScore}
                        onChange={(e) => setFeedbackScore(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <textarea
                    required
                    rows={2}
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="Summarize completed deliverables and workplace skill demonstration..."
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
                  >
                    Submit & Verify Student Skill Evidence
                  </button>
                </form>
              ) : null}
            </div>
          </AnimatedContent>
        ) : null}

        {!loading ? (
          <AnimatedContent trigger="scroll" distance={28} duration={0.6}>
            <MentorshipPanel onStatusChanged={(msg) => setSuccess(msg)} />
          </AnimatedContent>
        ) : null}
      </div>
    </PortalShell>
  );
}
