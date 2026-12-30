import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import AnimatedContent from "@/components/ui/AnimatedContent";

export const metadata: Metadata = {
  title: "Terms & Conditions | Ayush SkillBridge",
  description:
    "Terms of use governing Students, Industry Partners, Academicians, and Institutions on Ayush SkillBridge.",
};

export const dynamic = "force-dynamic";

const SECTIONS = [
  {
    title: "1. Acceptance of Terms",
    body: [
      "By accessing or creating an account on Ayush SkillBridge, you agree to comply with these Terms & Conditions and our Privacy Policy.",
      "The portal serves Students, Industry Partners, Academicians, and Institution Administrators participating in verified academia–industry collaboration under the Ministry of Ayush and All India Institute of Ayurveda (SIH 26044) ecosystem.",
    ],
  },
  {
    title: "2. Account Responsibilities & Role Integrity",
    body: [
      "You are responsible for maintaining the confidentiality of your login credentials and for all activity conducted under your account.",
      "Users must provide accurate academic, organizational, and skill information. Falsifying credentials, certificates, assessment attempts, or company affiliations is strictly prohibited and may result in account suspension or revocation of verified status.",
    ],
  },
  {
    title: "3. Deterministic Matching & Opportunity Decisions",
    body: [
      "Ayush SkillBridge provides transparent eligibility gates and weighted skill-match scoring to assist discovery and shortlisting.",
      "Match scores and recommendations are decision-support indicators; final selection, internship offers, research collaborations, and faculty engagement agreements remain solely between the respective candidates, industry partners, and institutions.",
    ],
  },
  {
    title: "4. Acceptable Use",
    body: [
      "You agree not to bypass role-based access controls, scrape portal data automatically, submit deceptive opportunity listings, or upload malicious files or links in skill evidence records.",
      "Industry partners and institutions must handle candidate application and feedback records solely for legitimate evaluation, mentorship, and academic readiness tracking.",
    ],
  },
  {
    title: "5. Intellectual Property & Platform Availability",
    body: [
      "Users retain ownership of the portfolios, project descriptions, and original evidence they submit, while granting Ayush SkillBridge a limited license to display and evaluate that content within authorized workflows.",
      "Platform features, skill taxonomies, and eligibility rules may be updated periodically to maintain quality, security, and regulatory alignment.",
    ],
  },
];

export default async function TermsPage() {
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
            href="/privacy"
            className="text-xs font-semibold text-neutral-700 underline underline-offset-4 hover:text-neutral-950"
          >
            Read Privacy Policy →
          </Link>
        </div>

        <AnimatedContent trigger="mount" distance={36} duration={0.7} blur={3}>
        <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs sm:p-10">
          <div className="border-b border-neutral-200 pb-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-semibold text-neutral-700">
              <FileText className="h-3.5 w-3.5 text-neutral-950" />
              Platform Governance
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
              Terms &amp; Conditions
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
              Questions about compliance or institutional onboarding? Reach out to your institution admin.
            </span>
            <Link href="/privacy" className="font-bold text-neutral-950 hover:underline">
              View Privacy Policy
            </Link>
          </div>
        </div>
        </AnimatedContent>
      </main>

      <SiteFooter />
    </div>
  );
}
