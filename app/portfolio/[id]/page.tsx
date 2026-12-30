import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Award,
  CheckCircle2,
  GraduationCap,
  Lock,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { hydrateDbFromSupabase } from "@/lib/db/store";
import { buildStudentSkillProfile } from "@/lib/matching/engine";
import { getSkillById } from "@/lib/skills/taxonomy";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import AnimatedContent from "@/components/ui/AnimatedContent";

export const dynamic = "force-dynamic";

export default async function PublicPortfolioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, viewer, db] = await Promise.all([
    params,
    getCurrentUser(),
    hydrateDbFromSupabase(),
  ]);

  const studentUser = db.users.find(
    (u) => u.id === id && u.role === "student" && u.status === "active"
  );
  const profile = db.studentProfiles.find((p) => p.userId === id);

  if (!studentUser || !profile) {
    notFound();
  }

  const isOwnerOrAdmin =
    viewer?.id === studentUser.id ||
    viewer?.role === "platform_admin" ||
    viewer?.role === "institution_admin";

  if (!profile.portfolioPublic && !isOwnerOrAdmin) {
    return (
      <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
        <SiteHeader user={viewer} activePage="legal" />
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-16">
          <div className="w-full rounded-3xl border border-neutral-200 bg-white p-8 text-center shadow-xs">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-900">
              <Lock className="h-6 w-6" />
            </span>
            <h1 className="mt-4 text-xl font-bold text-neutral-950">
              This Verified Portfolio is Private
            </h1>
            <p className="mt-2 text-sm text-neutral-600">
              The student has not enabled public sharing for their verified skill portfolio yet.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex rounded-xl bg-neutral-950 px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800"
            >
              Return Home
            </Link>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const skillProfile = buildStudentSkillProfile(studentUser.id, db);
  // Strictly show ONLY verified evidence (never self-declared, pending, or rejected)
  const verifiedEvidence = db.skillEvidence.filter(
    (e) => e.userId === studentUser.id && e.status === "verified"
  );
  const completedPlans = db.learningPlans.filter(
    (p) => p.userId === studentUser.id && p.status === "completed"
  );
  const mentorFeedback = db.feedback.filter((fb) =>
    db.applications.some(
      (app) => app.id === fb.applicationId && app.userId === studentUser.id
    )
  );
  const targetRoleNames = profile.targetRoles.map(
    (rid) => db.roles.find((r) => r.id === rid)?.name ?? rid
  );

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
      <SiteHeader user={viewer} activePage="legal" />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-10 sm:px-6">
        {!profile.portfolioPublic && isOwnerOrAdmin ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            Preview mode: Your portfolio is currently <strong>Private</strong>. Enable{" "}
            <Link href="/profile" className="font-bold underline">
              Public Portfolio Sharing in Profile
            </Link>{" "}
            to let external recruiters open this link.
          </div>
        ) : null}

        <AnimatedContent trigger="mount" distance={30} duration={0.65}>
          <section className="rounded-3xl border border-neutral-900 bg-neutral-950 p-6 text-white shadow-sm sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-neutral-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified Skill Portfolio · Ayush SkillBridge
                </div>
                <h1 className="text-2xl font-extrabold sm:text-3xl">
                  {studentUser.name}
                </h1>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-300">
                  <span className="inline-flex items-center gap-1">
                    <GraduationCap className="h-3.5 w-3.5" />
                    {profile.education} · {profile.branch} (Class of {profile.graduationYear})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {profile.location} · {profile.workMode}
                  </span>
                </p>
                {targetRoleNames.length > 0 ? (
                  <p className="text-xs text-neutral-400">
                    Target Role: <strong className="text-white">{targetRoleNames.join(", ")}</strong>
                  </p>
                ) : null}
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-300">
                  Verified Readiness
                </div>
                <div className="mt-0.5 text-3xl font-extrabold text-white">
                  {skillProfile.readinessScore}%
                </div>
                <div className="text-[10px] text-neutral-300">
                  {verifiedEvidence.length} verified records
                </div>
              </div>
            </div>
          </section>
        </AnimatedContent>

        <AnimatedContent
          trigger="mount"
          distance={28}
          duration={0.65}
          stagger={0.07}
          className="grid gap-6 md:grid-cols-2"
        >
          <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-neutral-950">
              <CheckCircle2 className="h-4 w-4" />
              Verified Skills
            </h2>
            {Object.keys(skillProfile.verifiedLevels).length === 0 ? (
              <p className="text-xs text-neutral-500">
                No verified skill records yet.
              </p>
            ) : (
              <div className="space-y-3">
                {Object.entries(skillProfile.verifiedLevels)
                  .sort((a, b) => b[1] - a[1])
                  .map(([skillId, level]) => {
                    const skillName =
                      getSkillById(skillId)?.canonicalName ?? skillId;
                    return (
                      <div key={skillId} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span>{skillName}</span>
                          <span>{level}/100</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-neutral-100">
                          <div
                            className="h-2 rounded-full bg-neutral-950"
                            style={{ width: `${level}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-neutral-950">
              <Award className="h-4 w-4" />
              Verified Evidence &amp; Endorsements
            </h2>
            {verifiedEvidence.length === 0 ? (
              <p className="text-xs text-neutral-500">
                No verified certificates, assessments, or project feedback yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {verifiedEvidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs"
                  >
                    <div className="font-bold text-neutral-950">{ev.title}</div>
                    <div className="mt-0.5 text-neutral-500">
                      Source: {ev.source.replace("_", " ")} · Level {ev.level}/100
                    </div>
                  </div>
                ))}
              </div>
            )}

            {completedPlans.length > 0 ? (
              <div className="border-t border-neutral-100 pt-3 text-xs text-neutral-700">
                <strong>{completedPlans.length}</strong> 14-day skill-building plan(s) completed.
              </div>
            ) : null}

            {mentorFeedback.length > 0 ? (
              <div className="border-t border-neutral-100 pt-3 space-y-2">
                <div className="text-xs font-bold text-neutral-900">
                  Industry Mentor Endorsements
                </div>
                {mentorFeedback.map((fb) => (
                  <p
                    key={fb.id}
                    className="rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 text-xs text-neutral-700"
                  >
                    &ldquo;{fb.comments}&rdquo; ({fb.ratings.overall}/5)
                  </p>
                ))}
              </div>
            ) : null}
          </section>
        </AnimatedContent>
      </main>

      <SiteFooter />
    </div>
  );
}
