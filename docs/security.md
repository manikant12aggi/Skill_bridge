# Security Baseline & Access Control — SIH 26044

## 1. Core Principles
1. **Database Policy is the Security Boundary**: Every sensitive Postgres table enables Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`). Hiding UI controls is never relied upon for authorization.
2. **Server-Side Secrets Only**: `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` never appear in `NEXT_PUBLIC_*` environment variables or client JavaScript bundles.
3. **Zero PII / Identity Over-Collection**: No Aadhaar numbers, government ID numbers, or sensitive personal identifiers are collected or stored.
4. **Deterministic Gate Authority**: AI never decides eligibility or candidate ranking; code evaluates all hard criteria and weights.

## 2. Role Access Matrix

| Resource | Student | Industry | Academic | Institution Admin | Platform Admin |
|---|---|---|---|---|---|
| Own profile (`student_profiles` / `faculty_profiles` / `companies`) | Read & Write | Read & Write own company | Read & Write own faculty profile | Read & Write own institution | Full |
| Other user profiles | Public / approved fields only | Candidate data for applicants to own postings | Public / collaborator fields | Cohort-scoped approved fields | Full |
| `assessments` & `assessment_answers` | Own only | No | No | Aggregate / cohort KPIs only | Full |
| `skill_evidence` | Own upload & read | Approved/verified evidence relevant to applications | Own upload & read | Cohort verification queue | Full |
| `opportunities` | Read open | Read all, Create/Update own company | Read open (esp. FDP/research/consultancy/mentorship), Create if collaboration | Read institution-scoped, Create if enabled | Full |
| `applications` | Read own, Insert own, Withdraw own | Read & Update status for own company's opportunities | Read & Insert own academic applications | Institution-scoped read | Full |
| `learning_plans` & `plan_items` | Own read/write | No | No | Aggregate readiness only | Full |
| `verifications` & `audit_logs` | No | Read own company status | No | Verify institution students/evidence, read institution audit logs | Full |

## 3. Storage & Upload Controls
- All uploaded certificates and resumes use private storage buckets/paths with randomized UUID filenames (`evidence/<user_id>/<uuid>.<ext>`).
- Strict server-side validation:
  - Allowed MIME types: `application/pdf`, `image/png`, `image/jpeg`, `image/webp`
  - Maximum file size: `5 MB` (5,242,880 bytes)
  - Reject mismatches between extension and MIME type.
- Signed/short-lived URLs only for authorized viewers (owner, verifying admin, or hiring company for an active application).

## 4. AI Guardrails & Prompt Injection Defense
- Input text (`description`, `notes`) is truncated to strict character limits (`<= 4,000` chars) and wrapped in explicit data delimiters (`<untrusted_job_description>...</untrusted_job_description>`).
- Gemini output is parsed against strict **Zod JSON schemas**.
- Any AI-proposed `skill_id` is validated against the canonical `skills` table; unknown IDs are discarded and logged, never persisted.
- Responses are cached in `ai_cache` by `(task_type, input_hash)` to stay within free-tier quotas and eliminate repeated calls on page load.
- Rate limiting is enforced per user/IP on `/api/ai/*`, `/api/applications`, and `/api/auth/*`.
