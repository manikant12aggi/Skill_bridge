import React from "react";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-neutral-200 bg-white text-neutral-900">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-950 text-xs font-bold text-white">
                SB
              </span>
              <span className="text-sm font-bold text-neutral-950">
                Ayush SkillBridge
              </span>
            </div>
            <p className="text-xs leading-relaxed text-neutral-600">
              Unified Academia–Industry Collaboration Portal for skill mapping, verified internships, faculty pathways, and institutional readiness (SIH 26044).
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-950">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-neutral-600">
              <li>
                <Link href="/" className="hover:text-neutral-950">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-neutral-950">
                  General Dashboard
                </Link>
              </li>
              <li>
                <Link href="/dashboard#opportunities" className="hover:text-neutral-950">
                  Opportunities Directory
                </Link>
              </li>
              <li>
                <Link href="/dashboard#taxonomy" className="hover:text-neutral-950">
                  Skill Taxonomy
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-950">
              Workspaces
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-neutral-600">
              <li>
                <Link href="/student" className="hover:text-neutral-950">
                  Student Portal
                </Link>
              </li>
              <li>
                <Link href="/industry" className="hover:text-neutral-950">
                  Industry Partner Portal
                </Link>
              </li>
              <li>
                <Link href="/academic" className="hover:text-neutral-950">
                  Academician Portal
                </Link>
              </li>
              <li>
                <Link href="/institution" className="hover:text-neutral-950">
                  Institution Analytics
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-950">
              Trust &amp; Legal
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-neutral-600">
              <li>
                <Link href="/privacy" className="hover:text-neutral-950">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-neutral-950">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>Deterministic eligibility gates</li>
              <li>Data minimization (no Aadhaar stored)</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-neutral-200 pt-6 text-xs text-neutral-500">
          <p>
            © {new Date().getFullYear()} Ayush SkillBridge · Ministry of Ayush & All India Institute of Ayurveda (SIH 26044).
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/privacy" className="hover:text-neutral-950">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-neutral-950">
              Terms &amp; Conditions
            </Link>
            <span>Built on Next.js, TypeScript, Tailwind CSS &amp; PostgreSQL RLS.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
