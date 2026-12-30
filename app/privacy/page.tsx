import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import AnimatedContent from "@/components/ui/AnimatedContent";

export const metadata: Metadata = {
  title: "Privacy Policy | Ayush SkillBridge",
  description:
    "How Ayush SkillBridge collects, minimizes, protects, and uses account, skill, and collaboration data.",
};

export const dynamic = "force-dynamic";

const SECTIONS = [
  {
    title: "1. Data Minimization & Information We Collect",
    body: [
      "Ayush SkillBridge follows strict data minimization principles. We collect only the information necessary to operate academic–industry skill matching, faculty development pathways, and institutional readiness analytics.",
      "Depending on your workspace role, this includes account registration details (name, email address, role, and optional institution or company affiliation), academic and preference metadata (branch, semester, CGPA, work mode), self-declared skills, assessment responses, submitted evidence records, and application status updates.",
      "We do not collect or store Aadhaar numbers, biometric identifiers, or unrelated government ID numbers.",
    ],
  },
  {
    title: "2. How We Use Information",
    body: [
      "Information is used to authenticate sessions, run deterministic hard eligibility gates (such as CGPA, branch, semester, and work-mode checks), compute explainable skill-to-opportunity match scores, generate personalized 14-day learning action plans, and produce aggregated institutional readiness KPIs.",
      "Self-declared claims are kept strictly separate from verified skill evidence and institutional approvals so partner evaluations remain transparent and auditable.",
    ],
  },
  {
    title: "3. Role Isolation & Data Security",
    body: [
      "Workspaces for Students, Industry Partners, Academicians, and Institution Administrators are isolated by role-based access controls and row-level security policies.",
      "Industry partners only view candidate data relevant to active opportunities and applications, while institutional administrators access cohort-level analytics and verification queues for governance.",
      "Session state is maintained through signed HTTP-only cookies, and passwords are stored using salted cryptographic hashing.",
    ],
  },
  {
    title: "4. Data Sharing & Third-Party Disclosure",
    body: [
      "We do not sell personal information or use student or faculty records for third-party advertising.",
      "Profile, skill, and evidence data are shared within the portal solely when you apply to an opportunity, submit verification requests to your institution, or collaborate with approved industry and academic partners.",
    ],
  },
  {
    title: "5. Retention, Updates & Your Rights",
    body: [
      "You may update your profile details, preferred roles, and learning progress directly from your workspace at any time.",
      "For account deletion, correction of verified records, or data export requests, contact your designated Institution Administrator or the Ayush SkillBridge platform team.",
    ],
  },
];

export default async function PrivacyPolicyPage() {
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
      <SiteHeader user={user} activePage="legal" />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 transition hover:text-neutral-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
          <Link
            href="/terms"
            className="text-xs font-semibold text-neutral-700 underline underline-offset-4 hover:text-neutral-950"
          >
            Read Terms &amp; Conditions →
          </Link>
        </div>

        <AnimatedContent trigger="mount" distance={36} duration={0.7} blur={3}>
        <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs sm:p-10">
          <div className="border-b border-neutral-200 pb-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-semibold text-neutral-700">
              <Lock className="h-3.5 w-3.5 text-neutral-950" />
              Trust &amp; Data Governance
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
              Privacy Policy
            </h1>
            <p className="mt-2 text-sm text-neutral-600">
              Effective Date: December 2026 · Ayush SkillBridge (Ministry of Ayush &amp; AIIA · SIH 26044)
            </p>
          </div>

          <AnimatedContent
            trigger="scroll"
            distance={24}
            duration={0.55}
            stagger={0.07}
            className="mt-8 space-y-8"
          >
            {SECTIONS.map((section) => (
              <section key={section.title} className="space-y-3">
                <h2 className="text-lg font-bold text-neutral-950">{section.title}</h2>
                <div className="space-y-2.5 text-sm leading-relaxed text-neutral-700">
                  {section.body.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </div>
              </section>
            ))}
          </AnimatedContent>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600">
            <span className="flex items-center gap-2 font-medium text-neutral-800">
              <ShieldCheck className="h-4 w-4 text-neutral-950" />
              Privacy-first architecture with role-isolated workspaces and no Aadhaar storage.
            </span>
            <Link href="/terms" className="font-bold text-neutral-950 hover:underline">
              View Terms &amp; Conditions
            </Link>
          </div>
        </div>
        </AnimatedContent>
      </main>

      <SiteFooter />
    </div>
  );
}
