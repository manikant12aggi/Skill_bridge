"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Award, BookMarked, CheckCircle2 } from "lucide-react";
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
  FacultyProfile,
  Opportunity,
  User,
} from "@/lib/types/domain";

export function AcademicPortal({ initialUser }: { initialUser: User }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [profile, setProfile] = useState<FacultyProfile | null>(null);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [typeFilter, setTypeFilter] = useState("");

  const [discipline, setDiscipline] = useState("");
  const [proposalOppId, setProposalOppId] = useState<string | null>(null);
  const [proposalSummary, setProposalSummary] = useState("");
  const [deliverable, setDeliverable] = useState("");
  const [hours, setHours] = useState("8");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/academic/profile");
      if (!res.ok) throw new Error("Could not load academic portal.");
      const data = await res.json();
      setProfile(data.profile);
      setDiscipline(data.profile?.discipline ?? "");
      setOpportunities(data.opportunities ?? []);
      setApplications(data.applications ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load academic data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/academic/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ discipline }),
    });
    if (res.ok) {
      setSuccess("Faculty profile saved.");
      await loadAll();
    } else {
      setError("Could not save profile.");
    }
  }

  async function handleApplyAcademic(e: React.FormEvent) {
    e.preventDefault();
    if (!proposalOppId) return;
    setError(null);
    const res = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        opportunityId: proposalOppId,
        coverNote: proposalSummary,
        academicDetails: {
          proposalSummary,
          expectedDeliverable: deliverable,
          availabilityHoursPerWeek: Number(hours),
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Academic application failed.");
      return;
    }
    setProposalOppId(null);
    setProposalSummary("");
    setDeliverable("");
    setSuccess("Academic collaboration application submitted.");
    await loadAll();
  }

  const filtered = typeFilter
    ? opportunities.filter((o) => o.type === typeFilter)
    : opportunities;
  const appliedMap = new Map(applications.map((a) => [a.opportunityId, a]));

  return (
    <PortalShell user={initialUser} activeRoute="academic" onDataReset={loadAll}>
      <div className="space-y-6">
        <AnimatedContent trigger="mount" distance={28} duration={0.6}>
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-100 text-neutral-900">
                <Award className="h-6 w-6" />
              </span>
              <div>
                <h1 className="text-xl font-bold text-neutral-900">
                  Academician & Faculty Collaboration Portal
                </h1>
                <p className="text-sm text-neutral-600">
                  {profile?.discipline ?? "Ayurveda Informatics"} · {profile?.experienceYears ?? 0} yrs experience · FDPs, Training, Research, Consultancy & Mentorship
                </p>
              </div>
            </div>
          </div>
        </section>
        </AnimatedContent>

        {error ? <ErrorBanner message={error} onRetry={loadAll} /> : null}
        {success ? <SuccessBanner message={success} onDismiss={() => setSuccess(null)} /> : null}
        {loading ? <LoadingState label="Loading academic collaboration pathways..." /> : null}

        {!loading ? (
          <AnimatedContent
            trigger="mount"
            distance={32}
            duration={0.65}
            stagger={0.08}
            className="grid gap-6 lg:grid-cols-12"
          >
            {/* Faculty Profile */}
            <form
              onSubmit={handleSaveProfile}
              className="lg:col-span-4 rounded-2xl border border-neutral-200 bg-white p-5 space-y-4 h-fit"
            >
              <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                <BookMarked className="h-5 w-5 text-neutral-900" />
                Faculty Profile
              </div>
              <div>
                <label htmlFor="fac-disc" className="block text-xs font-semibold text-neutral-700">
                  Discipline
                </label>
                <input
                  id="fac-disc"
                  value={discipline}
                  onChange={(e) => setDiscipline(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <div className="text-xs font-semibold text-neutral-700">Research Interests</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(profile?.researchInterests ?? []).map((ri) => (
                    <span
                      key={ri}
                      className="rounded-md bg-neutral-100 px-2 py-1 text-xs font-medium text-neutral-950"
                    >
                      {ri}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-neutral-700">Teaching Areas</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(profile?.teachingAreas ?? []).map((ta) => (
                    <span
                      key={ta}
                      className="rounded-md bg-neutral-100 px-2 py-1 text-xs font-medium text-neutral-700"
                    >
                      {ta}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                className="w-full rounded-lg border border-neutral-950 py-2 text-sm font-semibold text-neutral-950 hover:bg-neutral-100"
              >
                Save Faculty Profile
              </button>
            </form>

            {/* Collaborations Feed */}
            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-wrap gap-2 rounded-xl border border-neutral-200 bg-white p-3">
                {[
                  { id: "", label: "All Categories" },
                  { id: "fdp", label: "FDP" },
                  { id: "training", label: "Industry Training" },
                  { id: "research", label: "Research" },
                  { id: "consultancy", label: "Consultancy" },
                  { id: "guest_lecture", label: "Guest Lectures" },
                  { id: "mentorship", label: "Mentorship" },
                ].map((cat) => (
                  <button
                    key={cat.id || "all"}
                    type="button"
                    onClick={() => setTypeFilter(cat.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      typeFilter === cat.id
                        ? "bg-neutral-950 text-white"
                        : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {filtered.length === 0 ? (
                <EmptyState
                  title="No academic collaborations in this category"
                  description="Choose another collaboration track to view open listings."
                />
              ) : (
                <div className="space-y-3">
                  {filtered.map((opp) => {
                    const existingApp = appliedMap.get(opp.id);
                    return (
                      <article
                        key={opp.id}
                        className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="max-w-xl space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-bold uppercase text-neutral-950">
                                {opp.type.replace("_", " ")}
                              </span>
                              <span className="text-xs font-semibold text-neutral-700">
                                {opp.companyName}
                              </span>
                              <span className="text-xs text-neutral-500">
                                · {opp.duration} · {opp.stipendOrPay}
                              </span>
                            </div>
                            <h2 className="text-base font-bold text-neutral-900">{opp.title}</h2>
                            <p className="text-sm text-neutral-600">{opp.description}</p>
                          </div>

                          {existingApp ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-3 py-1 text-xs font-bold uppercase text-white">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {existingApp.status}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setProposalOppId(opp.id)}
                              className="rounded-lg bg-neutral-950 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
                            >
                              Apply / Propose
                            </button>
                          )}
                        </div>

                        {proposalOppId === opp.id ? (
                          <form
                            onSubmit={handleApplyAcademic}
                            className="mt-3 rounded-xl border border-neutral-300 bg-neutral-50 p-4 space-y-2.5"
                          >
                            <div className="text-xs font-bold text-neutral-950">
                              Academic Collaboration Proposal
                            </div>
                            <textarea
                              required
                              rows={2}
                              value={proposalSummary}
                              onChange={(e) => setProposalSummary(e.target.value)}
                              placeholder="Proposal summary & institutional alignment..."
                              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                required
                                value={deliverable}
                                onChange={(e) => setDeliverable(e.target.value)}
                                placeholder="Expected deliverable (e.g., OBE lab + dataset)"
                                className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs"
                              />
                              <input
                                type="number"
                                min="1"
                                max="40"
                                value={hours}
                                onChange={(e) => setHours(e.target.value)}
                                placeholder="Weekly hours"
                                className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="submit"
                                className="rounded-lg bg-neutral-950 px-3.5 py-1.5 text-xs font-semibold text-white"
                              >
                                Submit Academic Application
                              </button>
                              <button
                                type="button"
                                onClick={() => setProposalOppId(null)}
                                className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </AnimatedContent>
        ) : null}
      </div>
    </PortalShell>
  );
}
