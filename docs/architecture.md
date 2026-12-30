# System Architecture — Academia-Industry Collaboration Portal (SIH 26044)

## 1. Architectural Style
A **modular monolith** built with **Next.js (App Router, TypeScript, Tailwind CSS)** backed by **Supabase (Auth, Postgres with Row Level Security, Private Storage, Edge Functions)** and **Gemini API** behind server-side endpoints.

When running in local/demo mode without live Supabase credentials, a server-side repository layer mirrors the exact relational model, authorization checks, and deterministic matching logic using the seeded dataset so every flow and test runs deterministically.

## 2. Core Modules

| Module | Directory | Responsibility |
|---|---|---|
| **Identity & Auth** | `lib/auth/` | Role-based sessions (`student`, `industry`, `academic`, `institution_admin`, `platform_admin`), demo account switching, route/API authorization guards |
| **Skill Taxonomy & Assessment** | `lib/skills/`, `lib/db/` | 90+ canonical skills with synonyms/hierarchy, skill normalization, adaptive assessment scoring, self-declared vs verified evidence separation |
| **Matching & Recommendations** | `lib/matching/` | Hard eligibility gate (`Not eligible` on any failed rule), deterministic weighted score (`0.70 skill + 0.15 role + 0.10 interest + 0.05 location`), gap extraction |
| **Applications & Outcomes** | `lib/db/` | Application lifecycle (`applied -> viewed -> shortlisted -> interview -> selected/rejected/withdrawn`), duplicate prevention, post-outcome mentor feedback -> verified skill evidence |
| **Learning Plans** | `lib/ai/`, `lib/db/` | Gap-driven 14-day action plan (`plan_items` + `learning_items`), completion tracking that feeds profile evidence and re-scores matches |
| **Collaboration (Industry & Academic)** | `app/industry/`, `app/academic/` | Opportunity builder, candidate ranking with evidence badges, mentorships, FDP/training/research/consultancy discovery & applications |
| **Admin, Verification & Analytics** | `app/institution/`, `lib/analytics/` | 5+ institutional KPIs, skill gap analytics, verification queue for companies/certificates/mentors/completions, audit logs |
| **AI Intelligence Layer** | `lib/ai/`, `supabase/functions/` | Server-only Gemini proxy (`parse-job`, `explain-match`, `learning-plan`) with JSON schema validation, taxonomy validation, input caps, provenance, caching, and rule-based fallback |

## 3. Key Flows

### 3.1 Closed-Loop Student Journey
`Assess (10–20 min adaptive quiz) -> Build Skill Profile (initial evidence) -> Match Opportunities (hard eligibility gate + deterministic score + AI/cached explanation) -> Generate 14-day Learning Plan -> Complete Item & Upload/Record Evidence -> Re-score (rank rises) -> Apply & Track Status -> Post-Outcome Feedback creates Verified Evidence`

### 3.2 Trust Boundaries
1. **Browser -> Database**: Supabase Postgres RLS or server-side authorization checks enforce ownership and role scoping on every read/write.
2. **Browser -> AI**: Client never holds `GEMINI_API_KEY`. Requests go through `/api/ai/*` or Supabase Edge Functions with authentication, rate limiting, input length truncation, and JSON schema validation.
3. **Uploads**: Private storage paths with randomized filenames, strict MIME (`pdf`, `png`, `jpg`, `webp`) and size (`<= 5 MB`) checks, and short-lived signed access.
4. **Admin Actions**: Strict role check (`institution_admin` / `platform_admin`) + immutable `audit_logs` record on every verification or status change.

## 4. Build Phases
- **Phase A (Foundation)**: Docs, schema & RLS migrations, seed dataset (90+ canonical skills, 22+ opportunities, 5 role accounts, cohorts, questions), auth & demo reset, Phase A tests.
- **Phase B (Matching & Student Loop)**: Deterministic matching engine, skill normalization, adaptive assessment, skill profile, opportunity feed, learning plan + completion re-scoring, application tracker, Phase B tests.
- **Phase C (Industry, Institution & Academic Portals)**: Industry opportunity builder & candidate ranking/shortlisting/feedback, Institution KPI dashboards & verification queue, Academic FDP/research/consultancy/mentorship portal, Phase C tests.
- **Phase D (AI Layer, Security Hardening & E2E)**: Gemini Edge Functions + Next.js proxies, 25+ AI contract tests (TC-6..TC-8), upload & secret scan tests (TC-9, TC-12), 60-pair model evaluation harness, full E2E & browser verification.
