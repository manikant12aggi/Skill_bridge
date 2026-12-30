"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Sparkles } from "lucide-react";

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

export function MockInterviewPanel({
  opportunityId,
  opportunityTitle,
}: {
  opportunityId: string;
  opportunityTitle: string;
}) {
  const [questions, setQuestions] = useState<MockQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [answer, setAnswer] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<MockEvaluation | null>(null);
  const [providerLabel, setProviderLabel] = useState<string | null>(null);

  async function generateQuestions() {
    setLoading(true);
    setEvaluation(null);
    try {
      const res = await fetch("/api/ai/mock-interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate", opportunityId }),
      });
      if (res.ok) {
        const data = await res.json();
        setQuestions(data.questions ?? []);
        setActiveIdx(0);
        setAnswer("");
        setProviderLabel(data.provenance?.provider ?? null);
      }
    } finally {
      setLoading(false);
    }
  }

  async function evaluateAnswer(e: React.FormEvent) {
    e.preventDefault();
    const current = questions[activeIdx];
    if (!current || answer.trim().length < 8) return;
    setEvaluating(true);
    try {
      const res = await fetch("/api/ai/mock-interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "evaluate",
          opportunityId,
          question: current.question,
          answerText: answer,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setEvaluation(data.evaluation ?? null);
      }
    } finally {
      setEvaluating(false);
    }
  }

  const current = questions[activeIdx];

  return (
    <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-neutral-950">
          <Sparkles className="h-3.5 w-3.5" />
          AI Mock Interview Coach · {opportunityTitle}
        </span>
        <div className="flex items-center gap-2">
          {providerLabel ? (
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-neutral-600 ring-1 ring-neutral-200">
              {providerLabel}
            </span>
          ) : null}
          <Link
            href={`/interview-coach?opportunityId=${encodeURIComponent(opportunityId)}`}
            className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-neutral-800 hover:bg-neutral-100"
          >
            Full Studio
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-neutral-600">
            Practice targeted interview questions based on this role&apos;s required skills and your skill gaps.
          </p>
          <button
            type="button"
            onClick={generateQuestions}
            disabled={loading}
            className="rounded-lg bg-neutral-950 px-3 py-1.5 font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {loading ? "Generating questions..." : "Start Mock Interview"}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {questions.map((q, i) => (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setActiveIdx(i);
                  setEvaluation(null);
                  setAnswer("");
                }}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  i === activeIdx
                    ? "bg-neutral-950 text-white"
                    : "border border-neutral-300 bg-white text-neutral-700"
                }`}
              >
                Q{i + 1} · {q.skillId}
              </button>
            ))}
          </div>

          {current ? (
            <form onSubmit={evaluateAnswer} className="space-y-2.5">
              <div className="rounded-lg border border-neutral-200 bg-white p-3">
                <div className="text-[10px] font-bold uppercase text-neutral-500">
                  {current.focusArea}
                </div>
                <p className="mt-1 text-sm font-semibold text-neutral-950">
                  {current.question}
                </p>
              </div>
              <textarea
                required
                minLength={8}
                rows={3}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Type your structured answer (STAR method, metrics, tools used)..."
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={evaluating}
                className="rounded-lg bg-neutral-950 px-4 py-1.5 font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {evaluating ? "Evaluating..." : "Evaluate Answer with AI"}
              </button>
            </form>
          ) : null}

          {evaluation ? (
            <div className="rounded-lg border border-neutral-300 bg-white p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 font-bold text-neutral-950">
                  <CheckCircle2 className="h-4 w-4" />
                  Rubric Score: {evaluation.overallScore}/100
                </span>
              </div>
              <div>
                <strong className="text-neutral-900">Strengths:</strong>
                <ul className="list-disc pl-5 text-neutral-700">
                  {evaluation.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <strong className="text-neutral-900">Improvements:</strong>
                <ul className="list-disc pl-5 text-neutral-700">
                  {evaluation.improvements.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <p className="rounded bg-neutral-50 p-2 text-neutral-700">
                <strong>Sample stronger answer:</strong> {evaluation.sampleBetterAnswer}
              </p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
