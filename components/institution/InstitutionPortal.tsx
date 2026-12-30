"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { PortalShell } from "@/components/ui/PortalShell";
import AnimatedContent from "@/components/ui/AnimatedContent";
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  SuccessBanner,
} from "@/components/ui/StatusStates";
import { AuditLog, Company, SkillEvidence, User } from "@/lib/types/domain";
import { InstitutionAnalytics } from "@/lib/analytics/institution";

interface EnrichedCompany extends Company {
  ownerName: string;
}

interface EnrichedEvidence extends SkillEvidence {
  studentName: string;
}

interface StudentBreakdownRow {
  userId: string;
  name: string;
  email: string;
  branch: string;
  semester: number;
  cgpa: number;
  workMode: string;
  readinessScore: number;
  gapCount: number;
  verifiedCount: number;
  applicationsCount: number;
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function InstitutionPortal({ initialUser }: { initialUser: User }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [institutionName, setInstitutionName] = useState("AIIA Consortium");
  const [analytics, setAnalytics] = useState<InstitutionAnalytics | null>(null);
  const [studentBreakdown, setStudentBreakdown] = useState<StudentBreakdownRow[]>([]);
  const [studentQuery, setStudentQuery] = useState("");
  const [auditFilter, setAuditFilter] = useState("");
  const [companies, setCompanies] = useState<EnrichedCompany[]>([]);
  const [evidence, setEvidence] = useState<EnrichedEvidence[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorResult, setAdvisorResult] = useState<{
    headline: string;
    recommendations: Array<{
      title: string;
      actionType: string;
      rationale: string;
    }>;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [anaRes, verRes] = await Promise.all([
        fetch("/api/analytics/institution"),
        fetch("/api/verifications"),
      ]);
      if (!anaRes.ok || !verRes.ok) {
        throw new Error("Could not load institution analytics.");
      }
      const anaData = await anaRes.json();
      const verData = await verRes.json();

      setInstitutionName(anaData.institution?.name ?? "AIIA Consortium");
      setAnalytics(anaData.analytics);
      setStudentBreakdown(anaData.studentBreakdown ?? []);
      setCompanies(verData.companies ?? []);
      setEvidence(verData.evidence ?? []);
      setAuditLogs(verData.auditLogs ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleVerify(
    entityType: "company" | "skill_evidence",
    id: string,
    decision: "verified" | "rejected"
  ) {
    setError(null);
    const res = await fetch(`/api/verifications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entityType, decision }),
    });
    if (!res.ok) {
      setError("Verification update failed.");
      return;
    }
    setSuccess(`Marked ${entityType.replace("_", " ")} as "${decision}" and wrote audit log.`);
    await loadAll();
  }

  return (
    <PortalShell user={initialUser} activeRoute="institution">
      <div className="space-y-6">
        <AnimatedContent trigger="mount" distance={28} duration={0.6}>
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-neutral-900 sm:text-2xl">
                Institution Readiness & Verification Dashboard
              </h1>
              <p className="mt-1 text-sm text-neutral-600">
                {institutionName} · Cohort Skill Gaps, Internship Pipeline, Placement Ratios & Audit Logs
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadCsv("cohort-readiness.csv", [
                    ["Name", "Email", "Branch", "Semester", "CGPA", "WorkMode", "Readiness%", "SkillGaps", "VerifiedEvidence", "Applications"],
                    ...studentBreakdown.map((s) => [
                      s.name,
                      s.email,
                      s.branch,
                      String(s.semester),
                      String(s.cgpa),
                      s.workMode,
                      String(s.readinessScore),
                      String(s.gapCount),
                      String(s.verifiedCount),
                      String(s.applicationsCount),
                    ]),
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
              >
                <Download className="h-3.5 w-3.5" />
                Export Cohort CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv("audit-logs.csv", [
                    ["Timestamp", "Action", "Actor", "EntityType", "EntityId"],
                    ...auditLogs.map((l) => [
                      l.createdAt,
                      l.action,
                      l.actorName ?? l.actorId,
                      l.entityType,
                      l.entityId,
                    ]),
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
              >
                <Download className="h-3.5 w-3.5" />
                Export Audit CSV
              </button>
            </div>
          </div>
        </section>
        </AnimatedContent>

        {error ? <ErrorBanner message={error} onRetry={loadAll} /> : null}
        {success ? <SuccessBanner message={success} onDismiss={() => setSuccess(null)} /> : null}
        {loading ? <LoadingState label="Aggregating cohort KPIs and verification queue..." /> : null}

        {!loading && analytics ? (
          <>
            {/* 6 KPI Cards (>= 5 required by IN-1) */}
            <AnimatedContent
              trigger="mount"
              distance={32}
              duration={0.65}
              stagger={0.06}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {[
                {
                  label: "Avg Cohort Readiness",
                  value: `${analytics.averageReadinessScore}%`,
                  sub: `${analytics.placementReadyCount}/${analytics.totalStudents} students >= 75% ready`,
                },
                {
                  label: "Placement Readiness Rate",
                  value: `${analytics.placementReadinessRate}%`,
                  sub: "Students meeting target role threshold",
                },
                {
                  label: "Internship Participation",
                  value: `${analytics.internshipParticipationRate}%`,
                  sub: "Active shortlisted/interview/selected",
                },
                {
                  label: "Shortlist & Selection Ratios",
                  value: `${analytics.shortlistRatio}% / ${analytics.selectionRatio}%`,
                  sub: `Across ${analytics.totalApplications} student applications`,
                },
                {
                  label: "Evidence Verification Rate",
                  value: `${analytics.verificationRate}%`,
                  sub: `${analytics.pendingVerificationsCount} items awaiting admin action`,
                },
                {
                  label: "Academic Collaborations",
                  value: `${analytics.academicParticipationCount}`,
                  sub: "Faculty FDP, research & consultancy entries",
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs"
                >
                  <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    {kpi.label}
                  </div>
                  <div className="mt-2 text-3xl font-extrabold text-neutral-950">{kpi.value}</div>
                  <div className="mt-1 text-xs text-neutral-600">{kpi.sub}</div>
                </div>
              ))}
            </AnimatedContent>

            {/* Skill Gaps & Demand */}
            <AnimatedContent
              trigger="scroll"
              distance={36}
              duration={0.65}
              stagger={0.08}
              className="grid gap-6 lg:grid-cols-2"
            >
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                  <BarChart3 className="h-5 w-5 text-neutral-900" />
                  Top Cohort Skill Gaps
                </div>
                {analytics.topSkillGaps.length === 0 ? (
                  <EmptyState title="No skill gaps" description="All cohort skills meet target levels." />
                ) : (
                  <div className="space-y-3">
                    {analytics.topSkillGaps.map((g) => (
                      <div key={g.skillId} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span>{g.canonicalName}</span>
                          <span className="text-amber-800">
                            {g.affectedStudents} student(s) · avg gap -{g.avgGap} pts
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-neutral-100">
                          <div
                            className="h-2 rounded-full bg-amber-500"
                            style={{ width: `${Math.min(100, g.avgGap * 2)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                  <ClipboardList className="h-5 w-5 text-neutral-900" />
                  Industry Demand & Application Pipeline
                </div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(analytics.pipelineByStatus).map(([status, count]) => (
                    <span
                      key={status}
                      className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-700"
                    >
                      {status}: <strong>{count}</strong>
                    </span>
                  ))}
                </div>
                <div className="space-y-2 pt-2">
                  {analytics.industryDemand.map((d) => (
                    <div key={d.skillId} className="flex items-center justify-between text-xs">
                      <span className="font-medium text-neutral-800">
                        {d.canonicalName}{" "}
                        <span className="text-neutral-400">({d.category})</span>
                      </span>
                      <span className="rounded-md bg-neutral-100 px-2 py-0.5 font-bold text-neutral-950">
                        {d.demandCount} postings
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </AnimatedContent>

            {/* AI Cohort Curriculum & FDP Advisor */}
            <AnimatedContent trigger="scroll" distance={32} duration={0.65}>
              <section className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                      <Sparkles className="h-4 w-4 text-neutral-950" />
                      AI Cohort Curriculum &amp; FDP Advisor
                    </div>
                    <p className="text-xs text-neutral-500">
                      Synthesizes cohort skill gaps against live industry demand into actionable academic interventions.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={advisorLoading}
                    onClick={async () => {
                      setAdvisorLoading(true);
                      setError(null);
                      try {
                        const res = await fetch("/api/ai/curriculum-advisor", {
                          method: "POST",
                        });
                        if (res.ok) {
                          const data = await res.json();
                          setAdvisorResult(data.advice ?? null);
                        }
                      } finally {
                        setAdvisorLoading(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {advisorLoading ? "Analyzing Cohort..." : "Generate AI Action Plan"}
                  </button>
                </div>

                {advisorResult ? (
                  <div className="space-y-3 border-t border-neutral-100 pt-3">
                    <p className="text-xs font-semibold text-neutral-900">
                      {advisorResult.headline}
                    </p>
                    <div className="grid gap-3 md:grid-cols-3">
                      {advisorResult.recommendations.map((rec, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs space-y-1"
                        >
                          <span className="inline-block rounded bg-neutral-950 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            {rec.actionType}
                          </span>
                          <div className="font-bold text-neutral-950">{rec.title}</div>
                          <p className="text-neutral-600">{rec.rationale}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>
            </AnimatedContent>

            {/* Verification Queue & Audit Logs */}
            <AnimatedContent
              trigger="scroll"
              distance={36}
              duration={0.65}
              stagger={0.08}
              className="grid gap-6 lg:grid-cols-12"
            >
              <div className="lg:col-span-7 rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                  <ShieldCheck className="h-5 w-5 text-neutral-900" />
                  Verification Queue (Companies & Evidence)
                </div>

                <div className="space-y-2.5">
                  {companies.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs"
                    >
                      <div>
                        <span className="font-bold text-neutral-900">{c.name}</span>
                        <span className="ml-2 text-neutral-500">Company · {c.sector}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold uppercase ${
                            c.verificationStatus === "verified"
                              ? "bg-neutral-950 text-white"
                              : c.verificationStatus === "rejected"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {c.verificationStatus}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleVerify("company", c.id, "verified")}
                          className="rounded-md bg-neutral-950 p-1 text-white hover:bg-neutral-800"
                          title="Verify company"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerify("company", c.id, "rejected")}
                          className="rounded-md bg-rose-600 p-1 text-white hover:bg-rose-700"
                          title="Reject company"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {evidence.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs"
                    >
                      <div>
                        <span className="font-bold text-neutral-900">{ev.title}</span>
                        <span className="ml-2 text-neutral-500">
                          {ev.studentName} · {ev.skillId} ({ev.source})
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
                            Preview
                          </a>
                        ) : null}
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold uppercase ${
                            ev.status === "verified"
                              ? "bg-neutral-950 text-white"
                              : ev.status === "rejected"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {ev.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleVerify("skill_evidence", ev.id, "verified")}
                          className="rounded-md bg-neutral-950 p-1 text-white hover:bg-neutral-800"
                          title="Verify evidence"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerify("skill_evidence", ev.id, "rejected")}
                          className="rounded-md bg-rose-600 p-1 text-white hover:bg-rose-700"
                          title="Reject evidence"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-neutral-200 bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-neutral-900">Recent Audit Logs</h2>
                  <input
                    type="search"
                    aria-label="Filter audit logs"
                    value={auditFilter}
                    onChange={(e) => setAuditFilter(e.target.value)}
                    placeholder="Filter action or actor..."
                    className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs"
                  />
                </div>
                <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                  {auditLogs
                    .filter((log) => {
                      const q = auditFilter.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        log.action.toLowerCase().includes(q) ||
                        (log.actorName ?? log.actorId).toLowerCase().includes(q) ||
                        log.entityType.toLowerCase().includes(q)
                      );
                    })
                    .map((log) => (
                    <div
                      key={log.id}
                      className="rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 text-xs"
                    >
                      <div className="flex justify-between font-semibold text-neutral-800">
                        <span>{log.action}</span>
                        <span className="text-neutral-400">
                          {new Date(log.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-neutral-600">
                        Actor: {log.actorName ?? log.actorId} · {log.entityType}:{log.entityId}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </AnimatedContent>

            {/* Student Readiness Drilldown */}
            <AnimatedContent trigger="scroll" distance={32} duration={0.65}>
              <section className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                    <Users className="h-5 w-5 text-neutral-900" />
                    Cohort Student Readiness Drilldown ({studentBreakdown.length})
                  </div>
                  <input
                    type="search"
                    aria-label="Search cohort students"
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    placeholder="Filter by student or branch..."
                    className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-xs sm:w-64"
                  />
                </div>

                {studentBreakdown.length === 0 ? (
                  <EmptyState
                    title="No student profiles yet"
                    description="Students who register and complete onboarding appear here."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-neutral-200 text-neutral-500">
                          <th className="py-2 pr-3 font-semibold">Student</th>
                          <th className="py-2 pr-3 font-semibold">Branch / Sem</th>
                          <th className="py-2 pr-3 font-semibold">CGPA</th>
                          <th className="py-2 pr-3 font-semibold">Readiness</th>
                          <th className="py-2 pr-3 font-semibold">Gaps</th>
                          <th className="py-2 pr-3 font-semibold">Verified</th>
                          <th className="py-2 font-semibold">Applications</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {studentBreakdown
                          .filter((s) => {
                            const q = studentQuery.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              s.name.toLowerCase().includes(q) ||
                              s.branch.toLowerCase().includes(q) ||
                              s.email.toLowerCase().includes(q)
                            );
                          })
                          .map((s) => (
                            <tr key={s.userId}>
                              <td className="py-2.5 pr-3">
                                <div className="font-bold text-neutral-950">{s.name}</div>
                                <div className="text-[11px] text-neutral-500">{s.email}</div>
                              </td>
                              <td className="py-2.5 pr-3 text-neutral-700">
                                {s.branch} · Sem {s.semester}
                              </td>
                              <td className="py-2.5 pr-3 font-semibold">{s.cgpa}</td>
                              <td className="py-2.5 pr-3">
                                <span className="rounded-full bg-neutral-950 px-2 py-0.5 text-[11px] font-bold text-white">
                                  {s.readinessScore}%
                                </span>
                              </td>
                              <td className="py-2.5 pr-3">{s.gapCount}</td>
                              <td className="py-2.5 pr-3">{s.verifiedCount}</td>
                              <td className="py-2.5">{s.applicationsCount}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </AnimatedContent>
          </>
        ) : null}
      </div>
    </PortalShell>
  );
}
