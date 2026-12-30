# Database & API Schema — SIH 26044

## 1. Relational Schema (Postgres / Supabase)

### Core Identity & Organization
- `institutions`: `id (uuid PK)`, `name`, `code (unique)`, `admin_user_id`, `created_at`
- `cohorts`: `id (uuid PK)`, `institution_id (FK -> institutions)`, `name`, `branch`, `graduation_year`, `semester`, `created_at`
- `users`: `id (uuid PK)`, `auth_id (uuid unique)`, `role (user_role enum: student, industry, academic, institution_admin, platform_admin)`, `name`, `email (unique)`, `status`, `created_at`
- `student_profiles`: `user_id (PK, FK -> users)`, `institution_id (FK -> institutions)`, `cohort_id (FK -> cohorts)`, `education`, `branch`, `semester`, `cgpa`, `graduation_year`, `target_roles (text[])`, `interests (text[])`, `location`, `work_mode`, `self_declared_skills (jsonb)`
- `faculty_profiles`: `user_id (PK, FK -> users)`, `institution_id (FK -> institutions)`, `discipline`, `research_interests (text[])`, `teaching_areas (text[])`, `skills (text[])`, `experience_years`
- `companies`: `id (uuid PK)`, `owner_user_id (FK -> users)`, `name`, `website`, `sector`, `verification_status (pending|verified|rejected)`, `verified_by`, `verified_at`

### Skill Taxonomy, Assessments & Evidence
- `skills`: `id (text PK, e.g. WEB_REACT)`, `canonical_name`, `category`, `synonyms (text[])`, `parent_id (FK -> skills)`
- `roles`: `id (text PK)`, `name`, `description`, `skill_weights (jsonb)`
- `assessment_questions`: `id (uuid PK)`, `skill_id (FK -> skills)`, `skill_type (technical|soft)`, `difficulty (beginner|intermediate|advanced)`, `prompt`, `options (jsonb)`, `correct_option_index (int)`, `explanation`
- `assessments`: `id (uuid PK)`, `user_id (FK -> users)`, `version`, `started_at`, `completed_at`, `overall_score`, `skill_scores (jsonb)`
- `assessment_answers`: `id (uuid PK)`, `assessment_id (FK -> assessments)`, `question_id (FK -> assessment_questions)`, `selected_option_index (int)`, `is_correct (bool)`, `time_spent_sec (int)`
- `skill_evidence`: `id (uuid PK)`, `user_id (FK -> users)`, `skill_id (FK -> skills)`, `source (assessment|self_declared|certificate|project|learning_plan|internship_feedback|application_outcome)`, `level (int 0..100)`, `title`, `status (unverified|pending|verified|rejected)`, `evidence_url`, `storage_path`, `verified_by`, `verified_at`, `created_at`

### Opportunities, Matching & Applications
- `opportunities`: `id (uuid PK)`, `owner_company_id (FK -> companies, nullable for academic/institution)`, `owner_user_id (FK -> users)`, `audience (student|academic|both)`, `type (internship|job|project|apprenticeship|course|mentorship|fdp|training|research|consultancy|guest_lecture)`, `title`, `description`, `location`, `work_mode (remote|hybrid|onsite)`, `duration`, `stipend_or_pay`, `target_role_id (FK -> roles)`, `learning_outcomes (text[])`, `eligibility (jsonb: min_cgpa, allowed_branches, min_semester, max_graduation_year, work_modes, required_verification)`, `status (open|closed|draft)`, `created_at`
- `opportunity_skills`: `opportunity_id (FK -> opportunities on delete cascade)`, `skill_id (FK -> skills)`, `required_level (int 0..100)`, `weight (numeric)`, `is_required (bool)`, `PRIMARY KEY (opportunity_id, skill_id)`
- `applications`: `id (uuid PK)`, `opportunity_id (FK -> opportunities)`, `user_id (FK -> users)`, `status (applied|viewed|shortlisted|interview|selected|rejected|withdrawn)`, `compatibility_score (numeric)`, `score_breakdown (jsonb)`, `cover_note`, `academic_details (jsonb)`, `created_at`, `updated_at`, `UNIQUE (opportunity_id, user_id)`

### Learning, Mentorship, Feedback & Governance
- `learning_items`: `id (uuid PK)`, `title`, `provider`, `skill_ids (text[])`, `url`, `cost_type (free|freemium)`, `estimated_hours (int)`, `item_type (course|project|practice)`
- `learning_plans`: `id (uuid PK)`, `user_id (FK -> users)`, `target_role_id (FK -> roles)`, `generated_by (gemini|rule_fallback)`, `provenance (jsonb)`, `status (active|completed|archived)`, `created_at`
- `plan_items`: `id (uuid PK)`, `plan_id (FK -> learning_plans on delete cascade)`, `learning_item_id (FK -> learning_items)`, `skill_id (FK -> skills)`, `title`, `action_description`, `day_number (int 1..14)`, `status (todo|in_progress|completed)`, `completed_at`
- `mentorships`: `id (uuid PK)`, `mentor_user_id (FK -> users)`, `mentee_user_id (FK -> users)`, `opportunity_id (FK -> opportunities)`, `topic`, `status (requested|active|completed|declined)`, `created_at`
- `feedback`: `id (uuid PK)`, `application_id (FK -> applications)`, `mentor_id (FK -> users)`, `ratings (jsonb)`, `skill_ratings (jsonb)`, `comments`, `creates_verified_evidence (bool)`, `created_at`
- `notifications`: `id (uuid PK)`, `user_id (FK -> users)`, `type`, `title`, `body`, `link`, `is_read (bool)`, `created_at`
- `audit_logs`: `id (uuid PK)`, `actor_id (FK -> users)`, `action`, `entity_type`, `entity_id`, `metadata (jsonb)`, `created_at`
- `ai_cache`: `cache_key (text PK)`, `task_type`, `input_hash`, `output (jsonb)`, `provenance (jsonb)`, `created_at`

## 2. Analytics SQL Views
- `v_institution_readiness`: aggregates average student assessment score, role readiness ratio, and top missing skills per institution/cohort.
- `v_institution_pipeline`: aggregates application counts by status (`applied`, `viewed`, `shortlisted`, `interview`, `selected`, `rejected`, `withdrawn`) and conversion ratios.
- `v_skill_demand`: counts `opportunity_skills` demand across open opportunities.

## 3. API Endpoints

| Method & Path | Role | Purpose |
|---|---|---|
| `GET /api/health` | Public | Health & mode (`supabase` vs `demo`) |
| `POST /api/auth/session` | Public | Switch/login demo role or sign out |
| `POST /api/demo/reset` | Authenticated / Demo | Restore deterministic seeded dataset |
| `GET /api/skills` | Authenticated | Canonical skill taxonomy + search |
| `GET /api/assessments` / `POST /api/assessments` | Student | Fetch adaptive questions / submit answers & compute skill profile |
| `GET /api/recommendations` | Student | Deterministic ranked opportunities with hard eligibility gate + component breakdown |
| `GET /api/opportunities` / `POST /api/opportunities` | All / Industry / Academic | List filtered opportunities / publish validated opportunity |
| `GET /api/applications` / `POST /api/applications` | Student / Academic | View own applications / submit application (duplicate blocked) |
| `PATCH /api/applications/[id]` | Industry / Student (withdraw) | Update application status + record audit log |
| `POST /api/feedback` | Industry / Mentor | Submit post-outcome feedback -> creates verified skill evidence |
| `GET /api/learning-plans` / `POST /api/learning-plans` / `PATCH /api/learning-plans` | Student | View / generate / complete plan item (updates evidence & re-scores) |
| `GET /api/evidence` / `POST /api/evidence` | Student | Upload/register certificate or project evidence (MIME + size validated) |
| `GET /api/verifications` / `PATCH /api/verifications/[id]` | Institution Admin / Platform Admin | Review & approve/reject companies, certificates, mentors, completions |
| `GET /api/analytics/institution` | Institution Admin / Platform Admin | Cohort readiness, pipeline, placement ratios, top skill gaps, demand |
| `POST /api/ai/parse-job` | Industry | Extract canonical skill IDs from free-text job description |
| `POST /api/ai/explain-match` | Student | Explain compatibility score breakdown (cached/fallback safe) |
| `POST /api/ai/learning-plan` | Student | Generate 14-day gap-closing plan (cached/fallback safe) |
