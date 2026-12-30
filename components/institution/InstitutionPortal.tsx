"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  ShieldCheck,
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

export function InstitutionPortal({ initialUser }: { initialUser: User }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [institutionName, setInstitutionName] = useState("AIIA Consortium");
  const [analytics, setAnalytics] = useState<InstitutionAnalytics | null>(null);
  const [companies, setCompanies] = useState<EnrichedCompany[]>([]);
  const [evidence, setEvidence] = useState<EnrichedEvidence[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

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
    <PortalShell user={initialUser} activeRoute="institution" onDataReset={loadAll}>
      <div className="space-y-6">
        <AnimatedContent trigger="mount" distance={28} duration={0.6}>
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
          <h1 className="text-xl font-bold text-neutral-900 sm:text-2xl">
            Institution Readiness & Verification Dashboard
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            {institutionName} · Cohort Skill Gaps, Internship Pipeline, Placement Ratios & Audit Logs
          </p>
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
                <h2 className="text-base font-bold text-neutral-900">Recent Audit Logs</h2>
                <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                  {auditLogs.map((log) => (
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
          </>
        ) : null}
      </div>
    </PortalShell>
  );
}
