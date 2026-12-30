"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Bookmark,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  FileCheck2,
  MessageCircle,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Upload,
} from "lucide-react";
import { PortalShell } from "@/components/ui/PortalShell";
import AnimatedContent from "@/components/ui/AnimatedContent";
import { ThreadPanel } from "@/components/messages/ThreadPanel";
import { MockInterviewPanel } from "@/components/student/MockInterviewPanel";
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
  Mentorship,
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

interface QuestionResultItem {
  questionId: string;
  skillId: string;
  skillName: string;
  prompt: string;
  selectedOptionText: string;
  correctOptionText: string;
  isCorrect: boolean;
  explanation: string;
}

interface AssessmentReviewPayload {
  overallScore: number;
  skillScores: Record<string, number>;
  questionResults: QuestionResultItem[];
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

interface EnrichedMentorship extends Mentorship {
  mentorName: string;
  mentorRole: string;
  menteeName: string;
}

interface MentorOption {
  id: string;
  name: string;
  role: string;
  organization: string;
}

export function StudentPortal({ initialUser }: { initialUser: User }) {
  const [tab, setTab] = useState<
    "opportunities" | "profile" | "assessment" | "learning" | "applications" | "mentorships"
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
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [dismissChecklist, setDismissChecklist] = useState(false);

  const [expandedOppId, setExpandedOppId] = useState<string | null>(null);
  const [explanations, setExplanations] = useState<Record<string, MatchExplanationPayload>>({});
  const [loadingExplainId, setLoadingExplainId] = useState<string | null>(null);

  const [questions, setQuestions] = useState<SanitizedQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [focusSkillId, setFocusSkillId] = useState<string | null>(null);
  const [assessmentReview, setAssessmentReview] =
    useState<AssessmentReviewPayload | null>(null);
  const [openAppThreadId, setOpenAppThreadId] = useState<string | null>(null);
  const [openMentorThreadId, setOpenMentorThreadId] = useState<string | null>(null);
  const [openMockOppId, setOpenMockOppId] = useState<string | null>(null);
  const [draftingOppId, setDraftingOppId] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [generatingAiQuiz, setGeneratingAiQuiz] = useState(false);

  const [activePlan, setActivePlan] = useState<LearningPlan | null>(null);
  const [applications, setApplications] = useState<EnrichedApplication[]>([]);
  const [mentorships, setMentorships] = useState<EnrichedMentorship[]>([]);
  const [mentors, setMentors] = useState<MentorOption[]>([]);
  const [selectedMentorId, setSelectedMentorId] = useState("");
  const [mentorTopic, setMentorTopic] = useState("");

  // Evidence upload state
  const [evSkillId, setEvSkillId] = useState("DATA_STATS");
  const [evTitle, setEvTitle] = useState("");
  const [evSource, setEvSource] = useState<"certificate" | "project">("certificate");
  const [evFile, setEvFile] = useState<File | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profRes, recRes, planRes, appRes, assmRes, skillRes, mentRes, bmRes] = await Promise.all([
        fetch("/api/student/profile"),
        fetch("/api/recommendations"),
        fetch("/api/learning-plans"),
        fetch("/api/applications"),
        fetch("/api/assessments"),
        fetch("/api/skills"),
        fetch("/api/mentorships"),
        fetch("/api/bookmarks"),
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
      const mentData = mentRes.ok ? await mentRes.json() : { mentorships: [], mentors: [] };
      const bmData = bmRes.ok ? await bmRes.json() : { savedOpportunityIds: [] };

      setProfile(profData.profile);
      setSkillProfile(profData.skillProfile);
      setEvidence(profData.evidence ?? []);
      setRoles(profData.roles ?? []);

      setRecommendations(recData.recommendations ?? []);
      setActivePlan(planData.activePlan ?? null);
      setApplications(appData.applications ?? []);
      setQuestions(assmData.questions ?? []);
      setSkillsCatalog(skillData.skills ?? []);
      setSavedIds(bmData.savedOpportunityIds ?? []);
      setMentorships(mentData.mentorships ?? []);
      const mentorList = (mentData.mentors ?? []) as MentorOption[];
      setMentors(mentorList);
      if (mentorList.length > 0 && !selectedMentorId) {
        setSelectedMentorId(mentorList[0].id);
      }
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
    const coverNote =
      draftNotes[oppId]?.trim() ||
      `Applying to ${title} with verified portfolio evidence.`;
    const res = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        opportunityId: oppId,
        coverNote,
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

  async function handleDraftCoverNote(oppId: string) {
    setDraftingOppId(oppId);
    setError(null);
    try {
      const res = await fetch("/api/ai/draft-proposal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId: oppId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { draft?: string };
        if (data.draft) {
          setDraftNotes((prev) => ({ ...prev, [oppId]: data.draft! }));
        }
      }
    } finally {
      setDraftingOppId(null);
    }
  }

  async function handleGenerateAiPractice(skillId: string) {
    setGeneratingAiQuiz(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/practice-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skillId }),
      });
      if (res.ok) {
        const data = await res.json();
        setQuestions(data.questions ?? []);
        setAnswers({});
        setFocusSkillId(skillId);
        setAssessmentReview(null);
        setTab("assessment");
        setSuccess(`Generated fresh AI practice questions for ${skillId}.`);
      }
    } finally {
      setGeneratingAiQuiz(false);
    }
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
      setAssessmentReview({
        overallScore: data.assessment.overallScore,
        skillScores: data.assessment.skillScores ?? {},
        questionResults: data.questionResults ?? [],
      });
      await loadAll();
      setSuccess(
        `Assessment scored (${data.assessment.overallScore}%). Review your answers and explanations below.`
      );
    } finally {
      setSubmittingQuiz(false);
    }
  }

  async function startTargetedRetake(skillId?: string) {
    setError(null);
    const url = skillId
      ? `/api/assessments?skillId=${encodeURIComponent(skillId)}`
      : "/api/assessments";
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      setQuestions(data.questions ?? []);
      setAnswers({});
      setFocusSkillId(skillId ?? null);
      setAssessmentReview(null);
      setTab("assessment");
    }
  }

  async function toggleBookmark(opportunityId: string) {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ opportunityId }),
    });
    if (res.ok) {
      const data = (await res.json()) as { savedOpportunityIds?: string[] };
      setSavedIds(data.savedOpportunityIds ?? []);
    }
  }

  async function handleUploadEvidence(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    let res: Response;
    if (evFile) {
      const formData = new FormData();
      formData.append("skillId", evSkillId);
      formData.append("source", evSource);
      formData.append("title", evTitle);
      formData.append("file", evFile);
      res = await fetch("/api/evidence", {
        method: "POST",
        body: formData,
      });
    } else {
      res = await fetch("/api/evidence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skillId: evSkillId,
          source: evSource,
          title: evTitle,
          fileName: "certificate.pdf",
          mimeType: "application/pdf",
          sizeBytes: 150000,
        }),
      });
    }

    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Upload validation failed.");
      return;
    }
    setEvTitle("");
    setEvFile(null);
    setSuccess(
      evFile
        ? "File uploaded to private storage and queued for institution verification."
        : "Evidence recorded and queued for institution verification."
    );
    await loadAll();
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
    if (savedOnly && !savedIds.includes(item.opportunity.id)) return false;
    if (typeFilter && item.opportunity.type !== typeFilter) return false;
    if (modeFilter && item.opportunity.workMode !== modeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const text = `${item.opportunity.title} ${item.opportunity.description} ${item.opportunity.companyName ?? ""}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });

  const savedSet = new Set(savedIds);
  const appliedIds = new Set(applications.map((a) => a.opportunityId));
  const hasProfileDone = Boolean(profile && profile.selfDeclaredSkills.length > 0);
  const hasAssessmentDone = evidence.some((e) => e.source === "assessment");
  const hasEngagementDone = applications.length > 0 || mentorships.length > 0;
  const showOnboardingChecklist =
    !loading &&
    !dismissChecklist &&
    (!hasProfileDone || !hasAssessmentDone || !hasEngagementDone);

  return (
    <PortalShell user={initialUser} activeRoute="student">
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
              <Link
                href="/interview-coach"
                className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-950 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-neutral-800"
              >
                <Sparkles className="h-4 w-4" />
                AI Interview Coach
              </Link>
              <Link
                href={`/portfolio/${initialUser.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-xs font-bold text-neutral-900 transition hover:bg-neutral-100"
              >
                <Award className="h-4 w-4" />
                Verified Portfolio
              </Link>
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
              { id: "mentorships", label: `Mentorships (${mentorships.length})`, icon: MessageCircle },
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

        {showOnboardingChecklist ? (
          <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-900">
                Quick-Start Onboarding Checklist
              </div>
              <button
                type="button"
                onClick={() => setDismissChecklist(true)}
                className="text-xs font-semibold text-neutral-500 hover:text-neutral-950"
              >
                Dismiss
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3 text-xs">
              <Link
                href="/profile"
                className={`flex items-center justify-between rounded-xl border p-3 transition ${
                  hasProfileDone
                    ? "border-neutral-900 bg-neutral-950 text-white"
                    : "border-neutral-200 bg-neutral-50 text-neutral-900 hover:border-neutral-400"
                }`}
              >
                <span>
                  <strong>1. Complete Profile</strong>
                  <span className="block opacity-80">Add skills &amp; target role</span>
                </span>
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              </Link>
              <button
                type="button"
                onClick={() => setTab("assessment")}
                className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                  hasAssessmentDone
                    ? "border-neutral-900 bg-neutral-950 text-white"
                    : "border-neutral-200 bg-neutral-50 text-neutral-900 hover:border-neutral-400"
                }`}
              >
                <span>
                  <strong>2. Take Assessment</strong>
                  <span className="block opacity-80">Unlock verified skill scores</span>
                </span>
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => setTab("opportunities")}
                className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                  hasEngagementDone
                    ? "border-neutral-900 bg-neutral-950 text-white"
                    : "border-neutral-200 bg-neutral-50 text-neutral-900 hover:border-neutral-400"
                }`}
              >
                <span>
                  <strong>3. Apply or Request Mentor</strong>
                  <span className="block opacity-80">Start your career loop</span>
                </span>
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </section>
        ) : null}

        {loading ? (
          <LoadingState label="Computing verified skill profile and deterministic matches..." />
        ) : null}

        {/* TAB 1: MATCHED OPPORTUNITIES */}
        {!loading && tab === "opportunities" ? (
          <AnimatedContent trigger="mount" distance={28} duration={0.55}>
          <section className="space-y-4">
            <div className="grid gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-5">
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
              <label className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm font-medium text-neutral-700">
                <input
                  type="checkbox"
                  checked={savedOnly}
                  onChange={(e) => setSavedOnly(e.target.checked)}
                  className="h-4 w-4 accent-neutral-950"
                />
                Saved ({savedIds.length})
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
                      setSavedOnly(false);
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
                              <div className="text-[11px] font-bold uppercase text-neutral-700">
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
                              onClick={() => toggleBookmark(opp.id)}
                              aria-label={savedSet.has(opp.id) ? "Remove bookmark" : "Save opportunity"}
                              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                savedSet.has(opp.id)
                                  ? "border-neutral-950 bg-neutral-950 text-white"
                                  : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
                              }`}
                            >
                              <Bookmark className="h-3.5 w-3.5" />
                              {savedSet.has(opp.id) ? "Saved" : "Save"}
                            </button>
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
                              onClick={() =>
                                setOpenMockOppId(openMockOppId === opp.id ? null : opp.id)
                              }
                              className="flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Mock Interview
                            </button>
                            {match.eligible && !alreadyApplied ? (
                              <button
                                type="button"
                                disabled={draftingOppId === opp.id}
                                onClick={() => handleDraftCoverNote(opp.id)}
                                className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                              >
                                {draftingOppId === opp.id ? "Drafting..." : "Draft Cover Note"}
                              </button>
                            ) : null}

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

                      {draftNotes[opp.id] !== undefined && !alreadyApplied ? (
                        <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-2 text-xs">
                          <div className="font-bold text-neutral-900">
                            AI-Drafted Cover Note (editable before applying)
                          </div>
                          <textarea
                            rows={2}
                            value={draftNotes[opp.id]}
                            onChange={(e) =>
                              setDraftNotes((prev) => ({
                                ...prev,
                                [opp.id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs"
                          />
                        </div>
                      ) : null}

                      {openMockOppId === opp.id ? (
                        <MockInterviewPanel
                          opportunityId={opp.id}
                          opportunityTitle={opp.title}
                        />
                      ) : null}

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
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-neutral-900 ring-1 ring-neutral-200">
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
                        <div className="flex items-center gap-2">
                          {ev.evidenceUrl ? (
                            <a
                              href={ev.evidenceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-md border border-neutral-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-neutral-800 hover:bg-neutral-100"
                            >
                              View file
                            </a>
                          ) : null}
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

              {/* Profile summary link */}
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-neutral-900">
                    Academic &amp; Preference Details
                  </h2>
                  <Link
                    href="/profile"
                    className="text-xs font-bold text-neutral-950 underline underline-offset-4 hover:text-neutral-700"
                  >
                    Edit Profile →
                  </Link>
                </div>
                {profile ? (
                  <p className="text-xs leading-relaxed text-neutral-600">
                    {profile.education} · {profile.branch} · Sem {profile.semester} · CGPA{" "}
                    <strong>{profile.cgpa}</strong> · {profile.location} ({profile.workMode})
                  </p>
                ) : (
                  <p className="text-xs text-neutral-500">
                    Update your academic info, target role, and self-declared skills in Profile.
                  </p>
                )}
              </div>
            </div>
          </section>
          </AnimatedContent>
        ) : null}

        {/* TAB 4: ADAPTIVE ASSESSMENT */}
        {!loading && tab === "assessment" ? (
          <AnimatedContent trigger="mount" distance={28} duration={0.55}>
          {assessmentReview ? (
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-neutral-950">
                    Assessment Review &amp; Explanations
                  </h2>
                  <p className="text-sm text-neutral-600">
                    Overall Score: <strong className="text-neutral-950">{assessmentReview.overallScore}%</strong> · Verified skill evidence has been updated.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => startTargetedRetake()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retake Full Quiz
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("profile")}
                    className="rounded-lg bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
                  >
                    View Skill Profile →
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {Object.entries(assessmentReview.skillScores).map(([sid, sc]) => (
                  <span
                    key={sid}
                    className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-semibold text-neutral-900"
                  >
                    {sid}: <strong>{sc}/100</strong>
                  </span>
                ))}
              </div>

              <div className="space-y-3">
                {assessmentReview.questionResults.map((qr, idx) => (
                  <div
                    key={qr.questionId}
                    className={`rounded-xl border p-4 text-xs space-y-1.5 ${
                      qr.isCorrect
                        ? "border-emerald-200 bg-emerald-50/40"
                        : "border-rose-200 bg-rose-50/40"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-neutral-950">
                        Q{idx + 1}. {qr.prompt}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold uppercase ${
                          qr.isCorrect
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {qr.isCorrect ? "Correct" : "Missed"} · {qr.skillName}
                      </span>
                    </div>
                    <p className="text-neutral-700">
                      Your answer: <strong>{qr.selectedOptionText}</strong>
                      {!qr.isCorrect ? (
                        <>
                          {" "}
                          · Correct: <strong>{qr.correctOptionText}</strong>
                        </>
                      ) : null}
                    </p>
                    <p className="text-neutral-600">{qr.explanation}</p>
                    {!qr.isCorrect ? (
                      <div className="mt-1 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => startTargetedRetake(qr.skillId)}
                          className="inline-flex items-center gap-1 rounded-md border border-neutral-950 bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-950 hover:bg-neutral-100"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Practice {qr.skillName}
                        </button>
                        <button
                          type="button"
                          disabled={generatingAiQuiz}
                          onClick={() => handleGenerateAiPractice(qr.skillId)}
                          className="inline-flex items-center gap-1 rounded-md bg-neutral-950 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                        >
                          <Sparkles className="h-3 w-3" />
                          {generatingAiQuiz ? "Generating..." : "Fresh AI Questions"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : (
          <form
            onSubmit={handleSubmitAssessment}
            className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">
                  {focusSkillId
                    ? `Targeted Skill Assessment (${focusSkillId})`
                    : "10–20 Minute Adaptive Technical & Soft-Skill Assessment"}
                </h2>
                <p className="text-sm text-neutral-600">
                  Questions are mapped directly to canonical skill IDs to generate verified initial evidence.
                </p>
              </div>
              {focusSkillId ? (
                <button
                  type="button"
                  onClick={() => startTargetedRetake()}
                  className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
                >
                  Switch to Full Assessment
                </button>
              ) : null}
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
          )}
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
                      {app.status === "shortlisted" || app.status === "interview" ? (
                        <button
                          type="button"
                          onClick={() =>
                            setOpenAppThreadId(openAppThreadId === app.id ? null : app.id)
                          }
                          className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
                        >
                          {openAppThreadId === app.id ? "Hide Messages" : "Messages & Interview"}
                        </button>
                      ) : null}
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
                  {openAppThreadId === app.id ? (
                    <ThreadPanel
                      contextType="application"
                      contextId={app.id}
                      title="Interview & Recruiter Messages"
                      scheduledAt={app.interviewScheduledAt}
                      meetingUrl={app.interviewMeetingUrl}
                    />
                  ) : null}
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

        {/* TAB 6: MENTORSHIPS */}
        {!loading && tab === "mentorships" ? (
          <AnimatedContent trigger="mount" distance={28} duration={0.55}>
          <section className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                setSuccess(null);
                const res = await fetch("/api/mentorships", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    mentorUserId: selectedMentorId,
                    topic: mentorTopic,
                  }),
                });
                const data = await res.json();
                if (!res.ok) {
                  setError(data.error ?? "Mentorship request failed.");
                  return;
                }
                setMentorTopic("");
                setSuccess("Mentorship request sent to mentor.");
                await loadAll();
              }}
              className="lg:col-span-5 h-fit rounded-2xl border border-neutral-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                <MessageCircle className="h-4 w-4" />
                Request 1-to-1 Mentorship
              </div>
              {mentors.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  No industry or academic mentors registered yet. Once partners register, they appear here.
                </p>
              ) : (
                <>
                  <div>
                    <label htmlFor="mentor-select" className="block text-xs font-semibold text-neutral-700">
                      Choose Mentor
                    </label>
                    <select
                      id="mentor-select"
                      value={selectedMentorId}
                      onChange={(e) => setSelectedMentorId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                    >
                      {mentors.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.role}) · {m.organization}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="mentor-topic" className="block text-xs font-semibold text-neutral-700">
                      Session Topic
                    </label>
                    <textarea
                      id="mentor-topic"
                      required
                      minLength={4}
                      rows={3}
                      value={mentorTopic}
                      onChange={(e) => setMentorTopic(e.target.value)}
                      placeholder="e.g., Portfolio review for Clinical NLP & Python internship..."
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-neutral-950 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
                  >
                    Send Mentorship Request
                  </button>
                </>
              )}
            </form>

            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-base font-bold text-neutral-900">
                Your Mentorship Sessions ({mentorships.length})
              </h2>
              {mentorships.length === 0 ? (
                <EmptyState
                  title="No mentorship requests yet"
                  description="Send a request to an industry partner or academician for skill and career guidance."
                />
              ) : (
                mentorships.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-neutral-200 bg-white p-4 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-neutral-950">{m.topic}</div>
                        <div className="mt-0.5 text-neutral-600">
                          Mentor: <strong>{m.mentorName}</strong> ({m.mentorRole}) ·{" "}
                          {new Date(m.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 font-bold uppercase text-neutral-900">
                          {m.status}
                        </span>
                        {m.status === "active" ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMentorThreadId(
                                  openMentorThreadId === m.id ? null : m.id
                                )
                              }
                              className="rounded-lg border border-neutral-300 px-2.5 py-1 font-semibold text-neutral-800 hover:bg-neutral-100"
                            >
                              {openMentorThreadId === m.id ? "Hide Thread" : "Messages & Slot"}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch(`/api/mentorships/${m.id}`, {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ status: "completed" }),
                                });
                                if (res.ok) {
                                  setSuccess("Mentorship session marked completed.");
                                  await loadAll();
                                }
                              }}
                              className="rounded-lg border border-neutral-950 px-2.5 py-1 font-semibold text-neutral-950 hover:bg-neutral-100"
                            >
                              Mark Completed
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                    {openMentorThreadId === m.id ? (
                      <ThreadPanel
                        contextType="mentorship"
                        contextId={m.id}
                        title="Mentorship Messages & Session Slot"
                        scheduledAt={m.scheduledAt}
                        meetingUrl={m.meetingUrl}
                      />
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </section>
          </AnimatedContent>
        ) : null}
      </div>
    </PortalShell>
  );
}
