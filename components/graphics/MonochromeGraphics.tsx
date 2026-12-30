"use client";

import React from "react";
import { motion } from "motion/react";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function KpiMiniBars({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  return (
    <svg viewBox="0 0 64 32" className="h-8 w-16 shrink-0" aria-hidden="true">
      {values.map((v, i) => {
        const h = Math.max(4, Math.round((v / max) * 26));
        const x = 4 + i * 14;
        const y = 30 - h;
        return (
          <motion.rect
            key={i}
            x={x}
            y={y}
            width={10}
            height={h}
            rx={3}
            fill={i === values.length - 1 ? "#0a0a0a" : "#d4d4d4"}
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            style={{ transformOrigin: `${x + 5}px 30px` }}
            transition={{ duration: 0.65, ease: EXPO, delay: i * 0.06 }}
          />
        );
      })}
    </svg>
  );
}

export function KpiRingGauge({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 14;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0 -rotate-90" aria-hidden="true">
      <circle
        cx="18"
        cy="18"
        r={r}
        fill="none"
        stroke="#e5e5e5"
        strokeWidth="4"
      />
      <motion.circle
        cx="18"
        cy="18"
        r={r}
        fill="none"
        stroke="#0a0a0a"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 0.9, ease: EXPO }}
      />
    </svg>
  );
}

export function KpiSparkLine() {
  return (
    <svg viewBox="0 0 72 32" className="h-8 w-16 shrink-0 overflow-visible" aria-hidden="true">
      <motion.path
        d="M2 26 L16 20 L28 22 L42 12 L56 14 L70 4"
        fill="none"
        stroke="#0a0a0a"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: EXPO }}
      />
      <motion.circle
        cx="70"
        cy="4"
        r="3"
        fill="#ffffff"
        stroke="#0a0a0a"
        strokeWidth="2"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.4, delay: 0.7 }}
      />
    </svg>
  );
}

export function ClosedLoopDiagram() {
  const nodes = [
    { step: "01", title: "Assess", sub: "Technical & soft skills" },
    { step: "02", title: "Identify Gaps", sub: "Against target role" },
    { step: "03", title: "Learn", sub: "14-day action plan" },
    { step: "04", title: "Match", sub: "Hard gate + score" },
    { step: "05", title: "Apply", sub: "Tracked lifecycle" },
    { step: "06", title: "Verify Outcome", sub: "New evidence added" },
  ];

  return (
    <div className="relative rounded-3xl border border-neutral-200 bg-white p-6 sm:p-8 shadow-xs overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#e5e5e5_1px,transparent_1px)] [background-size:20px_20px] opacity-60"
      />
      <div className="relative z-10">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
              System Architecture Flow
            </p>
            <h3 className="text-lg font-bold text-neutral-950">
              Every verified outcome feeds the next match
            </h3>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-neutral-900 bg-neutral-950 px-3 py-1 text-[11px] font-semibold text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            Closed-Loop Engine
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {nodes.map((node, idx) => (
            <motion.div
              key={node.step}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, ease: EXPO, delay: idx * 0.05 }}
              className={`relative flex flex-col justify-between rounded-2xl border p-4 transition ${
                idx === nodes.length - 1
                  ? "border-neutral-950 bg-neutral-950 text-white shadow-md"
                  : "border-neutral-200 bg-white text-neutral-950 hover:border-neutral-950"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-[11px] font-extrabold tracking-wider ${
                    idx === nodes.length - 1 ? "text-neutral-300" : "text-neutral-400"
                  }`}
                >
                  {node.step}
                </span>
                {idx < nodes.length - 1 ? (
                  <svg
                    viewBox="0 0 20 12"
                    className="hidden h-3 w-5 text-neutral-400 lg:block"
                    aria-hidden="true"
                  >
                    <path
                      d="M1 6h16M13 2l4 4-4 4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 16 16"
                    className="h-3.5 w-3.5 text-white"
                    aria-hidden="true"
                  >
                    <path
                      d="M13 8a5 5 0 1 1-1.5-3.5M13 2v3h-3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
              <div className="mt-4">
                <div className="text-sm font-bold">{node.title}</div>
                <div
                  className={`mt-0.5 text-xs ${
                    idx === nodes.length - 1 ? "text-neutral-300" : "text-neutral-500"
                  }`}
                >
                  {node.sub}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TaxonomyDistributionGraphic({
  categories,
  totalSkills,
}: {
  categories: Array<{ category: string; count: number }>;
  totalSkills: number;
}) {
  const maxCount = Math.max(...categories.map((c) => c.count), 1);

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            Visual Breakdown
          </p>
          <h3 className="text-base font-bold text-neutral-950">
            Skill Taxonomy Coverage ({totalSkills} Canonical IDs)
          </h3>
        </div>
        <span className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-[11px] font-semibold text-neutral-800">
          9 Domains
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((item, i) => {
          const widthPct = Math.round((item.count / maxCount) * 100);
          return (
            <div key={item.category} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-neutral-800">{item.category}</span>
                <span className="font-bold text-neutral-950">{item.count}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                <motion.div
                  className="h-2 rounded-full bg-neutral-950"
                  initial={{ width: 0 }}
                  animate={{ width: `${widthPct}%` }}
                  transition={{ duration: 0.65, ease: EXPO, delay: i * 0.04 }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Deterministic Scoring Formula Graphic */}
      <div className="border-t border-neutral-200 pt-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-neutral-950">
            Deterministic Ranking Weights (Post Eligibility Gate)
          </span>
          <span className="text-neutral-500">100% Explainable Formula</span>
        </div>
        <div className="flex h-4 w-full overflow-hidden rounded-full border border-neutral-200">
          <div
            className="bg-neutral-950"
            style={{ width: "70%" }}
            title="Verified Skill Match: 70%"
          />
          <div
            className="bg-neutral-600"
            style={{ width: "15%" }}
            title="Role Fit: 15%"
          />
          <div
            className="bg-neutral-400"
            style={{ width: "10%" }}
            title="Interest Alignment: 10%"
          />
          <div
            className="bg-neutral-200"
            style={{ width: "5%" }}
            title="Location & Work Mode: 5%"
          />
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-medium text-neutral-600">
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-xs bg-neutral-950" />
            70% Skill Match
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-xs bg-neutral-600" />
            15% Role Fit
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-xs bg-neutral-400" />
            10% Interests
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-xs bg-neutral-200 ring-1 ring-neutral-300" />
            5% Location / Mode
          </span>
        </div>
      </div>
    </div>
  );
}
