"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  LogIn,
  MessageSquareText,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { AuthModal } from "@/components/auth/AuthModal";
import AnimatedContent from "@/components/ui/AnimatedContent";
import { ErrorBanner, SuccessBanner } from "@/components/ui/StatusStates";
import type { Opportunity, Skill, TargetRole, User } from "@/lib/types/domain";

interface MockQuestion {
  id: string;
  skillId: string;
  question: string;
  focusArea: string;
}

interface MockEvaluation {
  overallScore: number;
  strengths: string[];
  improvements: string[];
  sampleBetterAnswer: string;
}

interface SessionAttempt {
  questionId: string;
  skillId: string;
  question: string;
  answer: string;
  evaluation: MockEvaluation;
  roleTitle: string;
  evaluatedAt: string;
}

export function InterviewCoachWorkspace({
  user,
  roles,
  opportunities,
  skills,
  initialOpportunityId,
}: {
  user: User | null;
  roles: TargetRole[];
  opportunities: Opportunity[];
  skills: Skill[];
  initialOpportunityId?: string;
}) {
  const validInitialOpp = initialOpportunityId
    ? opportunities.find((o) => o.id === initialOpportunityId)
    : undefined;

  const [mode, setMode] = useState<"opportunity" | "role">(
    validInitialOpp || opportunities.length > 0 ? "opportunity" : "role"
  );
  const [selectedOppId, setSelectedOppId] = useState<string>(
    validInitialOpp?.id ?? opportunities[0]?.id ?? ""
  );
  const [selectedRoleId, setSelectedRoleId] = useState<string>(roles[0]?.id ?? "");
  const [customRoleTitle, setCustomRoleTitle] = useState<string>("");
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);

  const [questions, setQuestions] = useState<MockQuestion[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [answer, setAnswer] = useState("");
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [providerLabel, setProviderLabel] = useState<string | null>(null);
  const [listeningVoice, setListeningVoice] = useState(false);
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const [attemptsByQuestion, setAttemptsByQuestion] = useState<Record<string, SessionAttempt>>({});
  const [history, setHistory] = useState<SessionAttempt[]>([]);

  const selectedOpp = useMemo(
    () => opportunities.find((o) => o.id === selectedOppId),
    [opportunities, selectedOppId]
  );
  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId),
    [roles, selectedRoleId]
  );

  const activeSessionTitle =
    mode === "opportunity"
      ? selectedOpp?.title ?? "Selected Opportunity"
      : customRoleTitle.trim() || selectedRole?.name || "Target Role Practice";

  const avgScore = useMemo(() => {
    if (history.length === 0) return null;
    const sum = history.reduce((acc, item) => acc + item.evaluation.overallScore, 0);
    return Math.round(sum / history.length);
  }, [history]);

  function toggleVoiceCapture() {
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Rec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Rec) {
      setError("Voice dictation is not supported in this browser. Type or paste your answer below.");
      return;
    }
    const recognition = new Rec();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setListeningVoice(true);
    setError(null);
    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript ?? "";
      if (spoken) {
        setAnswer((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
      }
    };
    recognition.onerror = () => {
      setListeningVoice(false);
      setError("Could not capture microphone audio. Check browser permissions or type your answer.");
    };
    recognition.onend = () => {
      setListeningVoice(false);
    };
    recognition.start();
  }

  function toggleSkillFocus(skillId: string) {
    setSelectedSkillIds((prev) => {
      if (prev.includes(skillId)) return prev.filter((id) => id !== skillId);
      if (prev.length >= 5) return prev;
      return [...prev, skillId];
    });
  }

  function buildPayloadBase() {
    if (mode === "opportunity" && selectedOppId) {
      return { opportunityId: selectedOppId };
    }
    return {
      targetRoleId: customRoleTitle.trim() ? undefined : selectedRoleId || undefined,
      customRoleTitle: customRoleTitle.trim() || selectedRole?.name || "Health Data Analyst",
      skillIds: selectedSkillIds.length > 0 ? selectedSkillIds : undefined,
    };
  }

  async function handleGenerateSession() {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setLoadingQuestions(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/ai/mock-interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          ...buildPayloadBase(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQuotaBlocked(Boolean(data.quotaExceeded));
        setError(data.error ?? "Failed to generate mock interview questions.");
        return;
      }
      setQuotaBlocked(false);
      setQuestions(data.questions ?? []);
      setActiveIdx(0);
      setAnswer("");
      setAttemptsByQuestion({});
      setProviderLabel(data.provenance?.provider ?? null);
      setSuccess(`Prepared ${(data.questions ?? []).length} mock interview questions for ${activeSessionTitle}.`);
    } catch {
      setError("Network error while generating mock interview.");
    } finally {
      setLoadingQuestions(false);
    }
  }

  async function handleEvaluateAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      setAuthOpen(true);
      return;
    }
    const current = questions[activeIdx];
    if (!current || answer.trim().length < 8) return;

    setEvaluating(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/mock-interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "evaluate",
          ...buildPayloadBase(),
          question: current.question,
          answerText: answer,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQuotaBlocked(Boolean(data.quotaExceeded));
        setError(data.error ?? "Could not evaluate your answer.");
        return;
      }
      setQuotaBlocked(false);
      if (data.evaluation) {
        const record: SessionAttempt = {
          questionId: current.id,
          skillId: current.skillId,
          question: current.question,
          answer: answer.trim(),
          evaluation: data.evaluation,
          roleTitle: activeSessionTitle,
          evaluatedAt: new Date().toLocaleTimeString(),
        };
        setAttemptsByQuestion((prev) => ({ ...prev, [current.id]: record }));
        setHistory((prev) => [record, ...prev]);
        setProviderLabel(data.provenance?.provider ?? providerLabel);
      }
    } catch {
      setError("Network error while evaluating your answer.");
    } finally {
      setEvaluating(false);
    }
  }

  const currentQuestion = questions[activeIdx];
  const currentAttempt = currentQuestion
    ? attemptsByQuestion[currentQuestion.id]
    : undefined;
  const wordCount = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
      <SiteHeader user={user} activePage="interview-coach" />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <AnimatedContent trigger="mount" distance={28} duration={0.6}>
          <section className="relative overflow-hidden rounded-2xl border border-neutral-900 bg-neutral-950 p-6 text-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-neutral-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  Dedicated AI Feature
                </span>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  AI Mock Interview Coach
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-neutral-300">
                  Practice structured technical and behavioral answers tailored to open opportunities,
                  target career roles, and your canonical skill gaps with instant AI rubric scoring.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-center">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Practiced
                  </div>
                  <div className="text-xl font-extrabold text-white">{history.length}</div>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-center">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Avg Rubric
                  </div>
                  <div className="text-xl font-extrabold text-white">
                    {avgScore !== null ? `${avgScore}/100` : "—"}
                  </div>
                </div>
                {user ? (
                  <Link
                    href={user.role === "student" ? "/student" : "/dashboard"}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-neutral-950 transition hover:bg-neutral-200"
                  >
                    Back to Workspace
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-neutral-950 transition hover:bg-neutral-200"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Sign in to Practice
                  </button>
                )}
              </div>
            </div>
          </section>
        </AnimatedContent>

        {error ? (
          <div className="space-y-2">
            <ErrorBanner message={error} />
            {quotaBlocked ? (
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-bold text-white"
              >
                Upgrade to Scholar Pro for Unlimited Runs
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        ) : null}
        {success ? <SuccessBanner message={success} onDismiss={() => setSuccess(null)} /> : null}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Panel: Interview Configuration */}
          <aside className="space-y-4 lg:col-span-4">
            <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-950">
                  <Target className="h-4 w-4" />
                  Configure Practice Session
                </h2>
                {providerLabel ? (
                  <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-neutral-700">
                    {providerLabel}
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-neutral-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setMode("opportunity")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 transition ${
                    mode === "opportunity"
                      ? "bg-neutral-950 text-white shadow-xs"
                      : "text-neutral-700 hover:text-neutral-950"
                  }`}
                >
                  <Briefcase className="h-3.5 w-3.5" />
                  Opportunity
                </button>
                <button
                  type="button"
                  onClick={() => setMode("role")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 transition ${
                    mode === "role"
                      ? "bg-neutral-950 text-white shadow-xs"
                      : "text-neutral-700 hover:text-neutral-950"
                  }`}
                >
                  <Award className="h-3.5 w-3.5" />
                  Target Role
                </button>
              </div>

              {mode === "opportunity" ? (
                <div className="space-y-2.5 text-xs">
                  <label className="block font-semibold text-neutral-800">
                    Select Open Opportunity
                  </label>
                  {opportunities.length === 0 ? (
                    <p className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-neutral-600">
                      No open listings yet. Switch to <strong>Target Role</strong> mode to practice for any role or skill set.
                    </p>
                  ) : (
                    <>
                      <select
                        aria-label="Select opportunity for mock interview"
                        value={selectedOppId}
                        onChange={(e) => setSelectedOppId(e.target.value)}
                        className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-medium focus:border-neutral-950 focus:outline-hidden"
                      >
                        {opportunities.map((opp) => (
                          <option key={opp.id} value={opp.id}>
                            {opp.title} · {opp.companyName ?? opp.type}
                          </option>
                        ))}
                      </select>
                      {selectedOpp ? (
                        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-1.5">
                          <div className="font-bold text-neutral-900">{selectedOpp.title}</div>
                          <p className="line-clamp-2 text-neutral-600">{selectedOpp.description}</p>
                          <div className="flex flex-wrap gap-1 pt-1">
                            {selectedOpp.requiredSkills.map((rs) => (
                              <span
                                key={rs.skillId}
                                className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-neutral-800 ring-1 ring-neutral-200"
                              >
                                {rs.skillId}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-neutral-800 mb-1">
                      Target Career Role
                    </label>
                    <select
                      aria-label="Select target role"
                      value={selectedRoleId}
                      onChange={(e) => setSelectedRoleId(e.target.value)}
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-medium focus:border-neutral-950 focus:outline-hidden"
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-800 mb-1">
                      Or Custom Role / Interview Topic (Optional)
                    </label>
                    <input
                      type="text"
                      value={customRoleTitle}
                      onChange={(e) => setCustomRoleTitle(e.target.value)}
                      placeholder="e.g., Clinical NLP Intern or Ayush Data Engineer"
                      className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-semibold text-neutral-800">
                        Focus Skills ({selectedSkillIds.length}/5)
                      </span>
                      {selectedSkillIds.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setSelectedSkillIds([])}
                          className="text-[11px] font-semibold text-neutral-600 hover:text-neutral-950"
                        >
                          Clear
                        </button>
                      ) : null}
                    </div>
                    <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50 p-2.5">
                      {skills.slice(0, 18).map((skill) => {
                        const active = selectedSkillIds.includes(skill.id);
                        return (
                          <button
                            key={skill.id}
                            type="button"
                            onClick={() => toggleSkillFocus(skill.id)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                              active
                                ? "bg-neutral-950 text-white"
                                : "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
                            }`}
                          >
                            {skill.canonicalName}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleGenerateSession}
                disabled={loadingQuestions || (mode === "opportunity" && !selectedOppId)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-neutral-800 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {loadingQuestions
                  ? "Generating Interview Set..."
                  : questions.length > 0
                  ? "Regenerate Interview Set"
                  : "Generate 4 Interview Questions"}
              </button>
            </section>

            <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-2 text-xs">
              <h3 className="font-bold text-neutral-950">STAR Framework Guide</h3>
              <ul className="space-y-1.5 text-neutral-600">
                <li><strong>S — Situation:</strong> Context of the academic or clinical project.</li>
                <li><strong>T — Task:</strong> Technical bottleneck or research goal owned.</li>
                <li><strong>A — Action:</strong> Tools, architecture, SQL/Python/validation steps.</li>
                <li><strong>R — Result:</strong> Quantified outcome (latency, accuracy, completeness).</li>
              </ul>
            </section>
          </aside>

          {/* Right Panel: Interactive Interview Studio */}
          <div className="space-y-6 lg:col-span-8">
            <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-5">
              {questions.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-6 py-12 text-center">
                  <MessageSquareText className="h-9 w-9 text-neutral-700" />
                  <h2 className="mt-3 text-base font-bold text-neutral-950">
                    Ready when you are
                  </h2>
                  <p className="mt-1 max-w-md text-xs text-neutral-600">
                    Choose an open opportunity or target career role on the left and click{" "}
                    <strong>Generate 4 Interview Questions</strong> to begin an interactive coaching session.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-4">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                        Active Session
                      </span>
                      <h2 className="text-base font-bold text-neutral-950">
                        {activeSessionTitle}
                      </h2>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {questions.map((q, i) => {
                        const done = Boolean(attemptsByQuestion[q.id]);
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => {
                              setActiveIdx(i);
                              setAnswer(attemptsByQuestion[q.id]?.answer ?? "");
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                              i === activeIdx
                                ? "bg-neutral-950 text-white"
                                : done
                                ? "border border-neutral-900 bg-neutral-100 text-neutral-950"
                                : "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
                            }`}
                          >
                            {done ? <CheckCircle2 className="h-3 w-3" /> : null}
                            Q{i + 1} · {q.skillId}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {currentQuestion ? (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                            {currentQuestion.focusArea}
                          </span>
                          <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-neutral-700 ring-1 ring-neutral-200">
                            Question {activeIdx + 1} of {questions.length}
                          </span>
                        </div>
                        <p className="mt-2 text-base font-bold text-neutral-950">
                          {currentQuestion.question}
                        </p>
                      </div>

                      <form onSubmit={handleEvaluateAnswer} className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor="coach-answer-box"
                            className="text-xs font-bold text-neutral-900"
                          >
                            Your Structured Response
                          </label>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={toggleVoiceCapture}
                              disabled={listeningVoice}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold ${
                                listeningVoice
                                  ? "border-neutral-950 bg-neutral-950 text-white"
                                  : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
                              }`}
                            >
                              {listeningVoice ? (
                                <>
                                  <MicOff className="h-3 w-3" />
                                  Listening...
                                </>
                              ) : (
                                <>
                                  <Mic className="h-3 w-3" />
                                  Voice Answer
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setAnswer((prev) =>
                                  prev.trim()
                                    ? prev
                                    : "Situation: \nTask: \nAction: \nResult: "
                                )
                              }
                              className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1 font-semibold text-neutral-700 hover:bg-neutral-50"
                            >
                              Insert STAR Outline
                            </button>
                            <span className="text-neutral-500">{wordCount} words</span>
                          </div>
                        </div>

                        <textarea
                          id="coach-answer-box"
                          required
                          minLength={8}
                          rows={5}
                          value={answer}
                          onChange={(e) => setAnswer(e.target.value)}
                          placeholder="Write your response using concrete tools, tradeoffs, and measurable outcomes (min 8 characters)..."
                          className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-950 focus:border-neutral-950 focus:outline-hidden"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="submit"
                            disabled={evaluating || answer.trim().length < 8}
                            className="inline-flex items-center gap-2 rounded-xl bg-neutral-950 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-neutral-800 disabled:opacity-50"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            {evaluating ? "Scoring Response..." : "Evaluate Answer with AI"}
                          </button>

                          {activeIdx < questions.length - 1 ? (
                            <button
                              type="button"
                              onClick={() => {
                                const next = activeIdx + 1;
                                setActiveIdx(next);
                                setAnswer(attemptsByQuestion[questions[next].id]?.answer ?? "");
                              }}
                              className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
                            >
                              Next Question
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </form>

                      {currentAttempt ? (
                        <div className="rounded-xl border border-neutral-300 bg-neutral-50 p-4 space-y-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-neutral-950">
                              <CheckCircle2 className="h-4 w-4" />
                              Rubric Score: {currentAttempt.evaluation.overallScore}/100
                            </span>
                            <button
                              type="button"
                              onClick={() => setAnswer("")}
                              className="inline-flex items-center gap-1 font-semibold text-neutral-600 hover:text-neutral-950"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Try Again
                            </button>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-lg border border-neutral-200 bg-white p-3">
                              <div className="font-bold text-neutral-950 mb-1">Strengths</div>
                              <ul className="list-disc pl-4 space-y-1 text-neutral-700">
                                {currentAttempt.evaluation.strengths.map((s, idx) => (
                                  <li key={idx}>{s}</li>
                                ))}
                              </ul>
                            </div>
                            <div className="rounded-lg border border-neutral-200 bg-white p-3">
                              <div className="font-bold text-neutral-950 mb-1">Improvements</div>
                              <ul className="list-disc pl-4 space-y-1 text-neutral-700">
                                {currentAttempt.evaluation.improvements.map((s, idx) => (
                                  <li key={idx}>{s}</li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          <div className="rounded-lg border border-neutral-200 bg-white p-3 text-neutral-800">
                            <strong className="text-neutral-950">Sample stronger answer:</strong>{" "}
                            {currentAttempt.evaluation.sampleBetterAnswer}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </>
              )}
            </section>

            {history.length > 0 ? (
              <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-950">
                  <ClipboardList className="h-4 w-4" />
                  Session Evaluation Log ({history.length})
                </h2>
                <div className="space-y-2">
                  {history.map((item, idx) => (
                    <div
                      key={`${item.questionId}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold text-neutral-950">
                          {item.question}
                        </div>
                        <div className="text-neutral-500">
                          {item.roleTitle} · {item.skillId} · {item.evaluatedAt}
                        </div>
                      </div>
                      <span className="rounded-full bg-neutral-950 px-2.5 py-1 text-[11px] font-bold text-white">
                        {item.evaluation.overallScore}/100
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </main>

      <SiteFooter />
      <AuthModal open={authOpen} initialMode="login" onClose={() => setAuthOpen(false)} />
    </div>
  );
}
