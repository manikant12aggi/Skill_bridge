-- SIH 26044: Academia-Industry Collaboration Portal
-- Migration 001: Core Schema & Analytics Views

create extension if not exists pgcrypto;

create type user_role as enum (
  'student',
  'industry',
  'academic',
  'institution_admin',
  'platform_admin'
);

create table institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique not null,
  admin_user_id uuid,
  created_at timestamptz not null default now()
);

create table cohorts (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  name text not null,
  branch text not null,
  graduation_year int not null,
  semester int not null check (semester between 1 and 12),
  created_at timestamptz not null default now()
);

create table users (
  id uuid primary key default gen_random_uuid(),
  auth_id uuid unique not null,
  role user_role not null,
  name text not null,
  email text unique not null,
  status text not null default 'active' check (status in ('active', 'inactive', 'suspended')),
  created_at timestamptz not null default now()
);

create table skills (
  id text primary key,
  canonical_name text not null,
  category text not null,
  synonyms text[] not null default '{}',
  parent_id text references skills(id)
);

create table roles (
  id text primary key,
  name text not null,
  description text not null,
  skill_weights jsonb not null default '{}'
);

create table student_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  institution_id uuid references institutions(id),
  cohort_id uuid references cohorts(id),
  education text not null,
  branch text not null,
  semester int not null check (semester between 1 and 12),
  cgpa numeric(4, 2) not null check (cgpa between 0 and 10),
  graduation_year int not null,
  target_roles text[] not null default '{}',
  interests text[] not null default '{}',
  location text not null default 'New Delhi',
  work_mode text not null default 'hybrid' check (work_mode in ('remote', 'hybrid', 'onsite')),
  self_declared_skills jsonb not null default '[]',
  updated_at timestamptz not null default now()
);

create table faculty_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  institution_id uuid references institutions(id),
  discipline text not null,
  research_interests text[] not null default '{}',
  teaching_areas text[] not null default '{}',
  skills text[] not null default '{}',
  experience_years int not null default 0,
  updated_at timestamptz not null default now()
);

create table companies (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid references users(id),
  name text not null,
  website text,
  sector text,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  verified_by uuid references users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table assessment_questions (
  id uuid primary key default gen_random_uuid(),
  skill_id text not null references skills(id),
  skill_type text not null check (skill_type in ('technical', 'soft')),
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  prompt text not null,
  options jsonb not null,
  correct_option_index int not null check (correct_option_index >= 0),
  explanation text not null
);

create table assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  version text not null default 'v1',
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  overall_score numeric(5, 2) not null default 0,
  skill_scores jsonb not null default '{}'
);

create table assessment_answers (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references assessments(id) on delete cascade,
  question_id uuid not null references assessment_questions(id),
  selected_option_index int not null,
  is_correct boolean not null,
  time_spent_sec int not null default 0
);

create table skill_evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  skill_id text not null references skills(id),
  source text not null check (source in (
    'assessment', 'self_declared', 'certificate', 'project',
    'learning_plan', 'internship_feedback', 'application_outcome'
  )),
  level int not null default 50 check (level between 0 and 100),
  title text not null,
  status text not null default 'unverified' check (status in ('unverified', 'pending', 'verified', 'rejected')),
  evidence_url text,
  storage_path text,
  verified_by uuid references users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table opportunities (
  id uuid primary key default gen_random_uuid(),
  owner_company_id uuid references companies(id),
  owner_user_id uuid not null references users(id),
  audience text not null default 'student' check (audience in ('student', 'academic', 'both')),
  type text not null check (type in (
    'internship', 'job', 'project', 'apprenticeship', 'course',
    'mentorship', 'fdp', 'training', 'research', 'consultancy', 'guest_lecture'
  )),
  title text not null,
  description text not null,
  location text not null default 'Remote',
  work_mode text not null default 'hybrid' check (work_mode in ('remote', 'hybrid', 'onsite')),
  duration text not null default '3 months',
  stipend_or_pay text not null default 'Unpaid / Academic Credit',
  target_role_id text references roles(id),
  learning_outcomes text[] not null default '{}',
  eligibility jsonb not null default '{}',
  status text not null default 'open' check (status in ('open', 'closed', 'draft')),
  created_at timestamptz not null default now()
);

create table opportunity_skills (
  opportunity_id uuid not null references opportunities(id) on delete cascade,
  skill_id text not null references skills(id),
  required_level int not null check (required_level between 0 and 100),
  weight numeric(5, 4) not null check (weight > 0),
  is_required boolean not null default true,
  primary key (opportunity_id, skill_id)
);

create table applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references opportunities(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  status text not null default 'applied' check (status in (
    'applied', 'viewed', 'shortlisted', 'interview', 'selected', 'rejected', 'withdrawn'
  )),
  compatibility_score numeric(5, 2),
  score_breakdown jsonb not null default '{}',
  cover_note text,
  academic_details jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (opportunity_id, user_id)
);

create table learning_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  provider text not null,
  skill_ids text[] not null default '{}',
  url text not null,
  cost_type text not null default 'free' check (cost_type in ('free', 'freemium')),
  estimated_hours int not null default 4,
  item_type text not null default 'course' check (item_type in ('course', 'project', 'practice'))
);

create table learning_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  target_role_id text references roles(id),
  generated_by text not null default 'rule_fallback' check (generated_by in ('gemini', 'rule_fallback')),
  provenance jsonb not null default '{}',
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_at timestamptz not null default now()
);

create table plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references learning_plans(id) on delete cascade,
  learning_item_id uuid references learning_items(id),
  skill_id text not null references skills(id),
  title text not null,
  action_description text not null,
  day_number int not null check (day_number between 1 and 14),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'completed')),
  completed_at timestamptz
);

create table mentorships (
  id uuid primary key default gen_random_uuid(),
  mentor_user_id uuid not null references users(id),
  mentee_user_id uuid not null references users(id),
  opportunity_id uuid references opportunities(id),
  topic text not null,
  status text not null default 'requested' check (status in ('requested', 'active', 'completed', 'declined')),
  created_at timestamptz not null default now()
);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references applications(id) on delete cascade,
  mentor_id uuid not null references users(id),
  ratings jsonb not null default '{}',
  skill_ratings jsonb not null default '{}',
  comments text not null,
  creates_verified_evidence boolean not null default true,
  created_at timestamptz not null default now()
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references users(id),
  action text not null,
  entity_type text not null,
  entity_id text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table ai_cache (
  cache_key text primary key,
  task_type text not null,
  input_hash text not null,
  output jsonb not null,
  provenance jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- Summary Views for Institution Dashboards (PRD 6.2)
create or replace view v_institution_pipeline as
select
  sp.institution_id,
  a.status,
  count(*) as application_count
from applications a
join student_profiles sp on sp.user_id = a.user_id
group by sp.institution_id, a.status;

create or replace view v_skill_demand as
select
  os.skill_id,
  s.canonical_name,
  s.category,
  count(*) as demand_count
from opportunity_skills os
join opportunities o on o.id = os.opportunity_id
join skills s on s.id = os.skill_id
where o.status = 'open'
group by os.skill_id, s.canonical_name, s.category
order by demand_count desc;
