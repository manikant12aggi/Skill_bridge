"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Award, BookMarked, CheckCircle2, PlusCircle, Sparkles } from "lucide-react";
import { PortalShell } from "@/components/ui/PortalShell";
import AnimatedContent from "@/components/ui/AnimatedContent";
import { MentorshipPanel } from "@/components/mentorships/MentorshipPanel";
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
  Skill,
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
  const [proposalOppId, setProposalOppId] = useState<string | null>(null);
  const [proposalSummary, setProposalSummary] = useState("");
  const [deliverable, setDeliverable] = useState("");
  const [hours, setHours] = useState("8");
  const [draftingProposal, setDraftingProposal] = useState(false);

  // Publish faculty opportunity/project state
  const [skillsCatalog, setSkillsCatalog] = useState<Skill[]>([]);
  const [myOpportunities, setMyOpportunities] = useState<Opportunity[]>([]);
  const [pubTitle, setPubTitle] = useState("");
  const [pubType, setPubType] = useState<
    "research" | "fdp" | "training" | "consultancy" | "mentorship" | "project" | "guest_lecture"
  >("research");
  const [pubAudience, setPubAudience] = useState<"both" | "student" | "academic">("both");
  const [pubLocation, setPubLocation] = useState("New Delhi");
  const [pubWorkMode, setPubWorkMode] = useState<"remote" | "hybrid" | "onsite">("hybrid");
  const [pubDesc, setPubDesc] = useState("");
  const [pubSkillId, setPubSkillId] = useState("RES_CLINICAL_TRIALS");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, skillRes, mineRes] = await Promise.all([
        fetch("/api/academic/profile"),
        fetch("/api/skills"),
        fetch("/api/opportunities?mine=true"),
      ]);
      if (!res.ok) throw new Error("Could not load academic portal.");
      const data = await res.json();
      const skillData = skillRes.ok ? await skillRes.json() : { skills: [] };
      const mineData = mineRes.ok ? await mineRes.json() : { opportunities: [] };

      setProfile(data.profile);
      setOpportunities(data.opportunities ?? []);
      setApplications(data.applications ?? []);
      setSkillsCatalog(skillData.skills ?? []);
      setMyOpportunities(
        (mineData.opportunities ?? []).map(
          (item: { opportunity: Opportunity }) => item.opportunity
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load academic data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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
    <PortalShell user={initialUser} activeRoute="academic">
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
            {/* Faculty Summary + Publish Collaboration */}
            <div className="lg:col-span-4 space-y-6 h-fit">
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                    <BookMarked className="h-5 w-5 text-neutral-900" />
                    Faculty Profile
                  </div>
                  <Link
                    href="/profile"
                    className="text-xs font-bold text-neutral-950 underline underline-offset-4 hover:text-neutral-700"
                  >
                    Edit Profile →
                  </Link>
                </div>
                <p className="text-xs text-neutral-700">
                  <strong>{profile?.discipline ?? "Interdisciplinary Research"}</strong> ·{" "}
                  {profile?.experienceYears ?? 0} yrs experience
                </p>
                {(profile?.researchInterests ?? []).length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {profile!.researchInterests.map((ri) => (
                      <span
                        key={ri}
                        className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-900"
                      >
                        {ri}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setError(null);
                  setSuccess(null);
                  const res = await fetch("/api/opportunities", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      title: pubTitle,
                      type: pubType,
                      audience: pubAudience,
                      description: pubDesc,
                      location: pubLocation,
                      workMode: pubWorkMode,
                      duration: "3 months",
                      stipendOrPay: "Academic Credit / Grant",
                      requiredSkills: [
                        { skillId: pubSkillId, requiredLevel: 65, weight: 1, isRequired: true },
                      ],
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    setError(data.error ?? "Failed to publish academic opportunity.");
                    return;
                  }
                  setPubTitle("");
                  setPubDesc("");
                  setSuccess(`Published "${data.opportunity.title}" for ${pubAudience}.`);
                  await loadAll();
                }}
                className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3"
              >
                <div className="flex items-center gap-2 text-base font-bold text-neutral-900">
                  <PlusCircle className="h-4 w-4" />
                  Publish Collaboration / Project
                </div>
                <input
                  required
                  minLength={4}
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  placeholder="Title (e.g., Ayurveda NLP Research Cohort)"
                  className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Opportunity category"
                    value={pubType}
                    onChange={(e) => setPubType(e.target.value as typeof pubType)}
                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="research">Research</option>
                    <option value="project">Student Project</option>
                    <option value="fdp">FDP</option>
                    <option value="training">Training</option>
                    <option value="consultancy">Consultancy</option>
                    <option value="guest_lecture">Guest Lecture</option>
                    <option value="mentorship">Mentorship</option>
                  </select>
                  <select
                    aria-label="Target audience"
                    value={pubAudience}
                    onChange={(e) => setPubAudience(e.target.value as typeof pubAudience)}
                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="both">Students &amp; Faculty</option>
                    <option value="student">Students Only</option>
                    <option value="academic">Faculty Only</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={pubLocation}
                    onChange={(e) => setPubLocation(e.target.value)}
                    placeholder="Location"
                    className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
                  />
                  <select
                    aria-label="Work mode"
                    value={pubWorkMode}
                    onChange={(e) => setPubWorkMode(e.target.value as typeof pubWorkMode)}
                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="hybrid">Hybrid</option>
                    <option value="remote">Remote</option>
                    <option value="onsite">Onsite</option>
                  </select>
                </div>
                <select
                  aria-label="Primary skill"
                  value={pubSkillId}
                  onChange={(e) => setPubSkillId(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {skillsCatalog.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.canonicalName} ({s.id})
                    </option>
                  ))}
                </select>
                <textarea
                  required
                  minLength={15}
                  rows={3}
                  value={pubDesc}
                  onChange={(e) => setPubDesc(e.target.value)}
                  placeholder="Describe objectives, deliverables, and expected participant background..."
                  className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-neutral-950 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
                >
                  Publish Academic Opportunity
                </button>

                {myOpportunities.length > 0 ? (
                  <div className="border-t border-neutral-100 pt-3 space-y-2">
                    <div className="text-[11px] font-bold uppercase text-neutral-500">
                      Your Published Listings ({myOpportunities.length})
                    </div>
                    {myOpportunities.map((mo) => (
                      <div
                        key={mo.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="truncate font-semibold text-neutral-900">
                          {mo.title}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            const nextStatus = mo.status === "open" ? "closed" : "open";
                            const res = await fetch(`/api/opportunities/${mo.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ status: nextStatus }),
                            });
                            if (res.ok) {
                              setSuccess(`Listing "${mo.title}" is now ${nextStatus}.`);
                              await loadAll();
                            }
                          }}
                          className="shrink-0 rounded border border-neutral-300 bg-white px-2 py-0.5 font-semibold text-neutral-800 hover:bg-neutral-100"
                        >
                          {mo.status === "open" ? "Close" : "Reopen"}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </form>
            </div>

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
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-bold text-neutral-950">
                                Academic Collaboration Proposal
                              </div>
                              <button
                                type="button"
                                disabled={draftingProposal}
                                onClick={async () => {
                                  setDraftingProposal(true);
                                  try {
                                    const res = await fetch("/api/ai/draft-proposal", {
                                      method: "POST",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({ opportunityId: opp.id }),
                                    });
                                    if (res.ok) {
                                      const data = (await res.json()) as {
                                        draft?: string;
                                        expectedDeliverable?: string;
                                      };
                                      if (data.draft) setProposalSummary(data.draft);
                                      if (data.expectedDeliverable) {
                                        setDeliverable(data.expectedDeliverable);
                                      }
                                    }
                                  } finally {
                                    setDraftingProposal(false);
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-neutral-950 bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-950 hover:bg-neutral-100 disabled:opacity-50"
                              >
                                <Sparkles className="h-3 w-3" />
                                {draftingProposal ? "Drafting..." : "Draft with AI"}
                              </button>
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

        {!loading ? (
          <AnimatedContent trigger="scroll" distance={28} duration={0.6}>
            <MentorshipPanel onStatusChanged={(msg) => setSuccess(msg)} />
          </AnimatedContent>
        ) : null}
      </div>
    </PortalShell>
  );
}
