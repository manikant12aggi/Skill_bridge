-- SIH 26044: Academia-Industry Collaboration Portal
-- Migration 002: Row Level Security (RLS) Policies

create or replace function current_app_user_id()
returns uuid
language sql
stable
security definer
as $$
  select id from users where auth_id = auth.uid() limit 1;
$$;

create or replace function current_app_user_role()
returns user_role
language sql
stable
security definer
as $$
  select role from users where auth_id = auth.uid() limit 1;
$$;

alter table users enable row level security;
alter table student_profiles enable row level security;
alter table faculty_profiles enable row level security;
alter table companies enable row level security;
alter table assessments enable row level security;
alter table assessment_answers enable row level security;
alter table skill_evidence enable row level security;
alter table opportunities enable row level security;
alter table opportunity_skills enable row level security;
alter table applications enable row level security;
alter table learning_plans enable row level security;
alter table plan_items enable row level security;
alter table mentorships enable row level security;
alter table feedback enable row level security;
alter table notifications enable row level security;
alter table audit_logs enable row level security;

-- Users
create policy users_read_self_or_admin on users
for select using (
  auth_id = auth.uid()
  or current_app_user_role() in ('institution_admin', 'platform_admin')
);

-- Student profiles
create policy student_reads_writes_own_profile on student_profiles
for all using (
  user_id = current_app_user_id()
  or current_app_user_role() in ('institution_admin', 'platform_admin')
) with check (
  user_id = current_app_user_id()
  or current_app_user_role() = 'platform_admin'
);

create policy industry_reads_applicant_profiles on student_profiles
for select using (
  current_app_user_role() = 'industry'
  and exists (
    select 1 from applications a
    join opportunities o on o.id = a.opportunity_id
    join companies c on c.id = o.owner_company_id
    where a.user_id = student_profiles.user_id
      and c.owner_user_id = current_app_user_id()
  )
);

-- Faculty profiles (Academician coverage - Open Decision #6)
create policy academic_reads_writes_own_profile on faculty_profiles
for all using (
  user_id = current_app_user_id()
  or current_app_user_role() in ('institution_admin', 'platform_admin')
) with check (
  user_id = current_app_user_id()
  or current_app_user_role() = 'platform_admin'
);

-- Companies
create policy companies_public_read on companies
for select using (true);

create policy companies_owner_write on companies
for all using (
  owner_user_id = current_app_user_id()
  or current_app_user_role() in ('institution_admin', 'platform_admin')
) with check (
  owner_user_id = current_app_user_id()
  or current_app_user_role() in ('institution_admin', 'platform_admin')
);

-- Assessments & answers
create policy student_own_assessments on assessments
for all using (
  user_id = current_app_user_id()
  or current_app_user_role() = 'platform_admin'
) with check (
  user_id = current_app_user_id()
);

create policy student_own_assessment_answers on assessment_answers
for all using (
  exists (
    select 1 from assessments a
    where a.id = assessment_answers.assessment_id
      and (a.user_id = current_app_user_id() or current_app_user_role() = 'platform_admin')
  )
);

-- Skill evidence
create policy evidence_owner_or_admin on skill_evidence
for all using (
  user_id = current_app_user_id()
  or current_app_user_role() in ('institution_admin', 'platform_admin')
) with check (
  user_id = current_app_user_id()
  or current_app_user_role() in ('institution_admin', 'platform_admin')
);

create policy industry_reads_verified_applicant_evidence on skill_evidence
for select using (
  current_app_user_role() = 'industry'
  and status = 'verified'
  and exists (
    select 1 from applications a
    join opportunities o on o.id = a.opportunity_id
    join companies c on c.id = o.owner_company_id
    where a.user_id = skill_evidence.user_id
      and c.owner_user_id = current_app_user_id()
  )
);

-- Opportunities
create policy opportunities_read_open_or_owner on opportunities
for select using (
  status = 'open'
  or owner_user_id = current_app_user_id()
  or current_app_user_role() in ('institution_admin', 'platform_admin')
);

create policy opportunities_industry_or_academic_insert on opportunities
for insert with check (
  current_app_user_role() in ('industry', 'academic', 'institution_admin', 'platform_admin')
  and owner_user_id = current_app_user_id()
);

create policy opportunities_owner_update on opportunities
for update using (
  owner_user_id = current_app_user_id()
  or current_app_user_role() = 'platform_admin'
);

-- Applications
create policy applications_student_or_academic_read_own on applications
for select using (
  user_id = current_app_user_id()
  or current_app_user_role() in ('institution_admin', 'platform_admin')
);

create policy applications_industry_read_own_opportunities on applications
for select using (
  current_app_user_role() = 'industry'
  and exists (
    select 1 from opportunities o
    where o.id = applications.opportunity_id
      and o.owner_user_id = current_app_user_id()
  )
);

create policy applications_insert_own on applications
for insert with check (
  user_id = current_app_user_id()
  and current_app_user_role() in ('student', 'academic')
);

create policy applications_update_industry_or_withdraw on applications
for update using (
  (user_id = current_app_user_id() and status = 'applied')
  or exists (
    select 1 from opportunities o
    where o.id = applications.opportunity_id
      and o.owner_user_id = current_app_user_id()
  )
  or current_app_user_role() = 'platform_admin'
);

-- Learning plans & items
create policy learning_plans_own on learning_plans
for all using (
  user_id = current_app_user_id()
  or current_app_user_role() = 'platform_admin'
) with check (
  user_id = current_app_user_id()
);

create policy plan_items_own on plan_items
for all using (
  exists (
    select 1 from learning_plans lp
    where lp.id = plan_items.plan_id
      and (lp.user_id = current_app_user_id() or current_app_user_role() = 'platform_admin')
  )
);

-- Mentorships & Feedback
create policy mentorships_participants on mentorships
for all using (
  mentor_user_id = current_app_user_id()
  or mentee_user_id = current_app_user_id()
  or current_app_user_role() in ('institution_admin', 'platform_admin')
);

create policy feedback_participants on feedback
for all using (
  mentor_id = current_app_user_id()
  or exists (
    select 1 from applications a
    where a.id = feedback.application_id
      and a.user_id = current_app_user_id()
  )
  or current_app_user_role() in ('institution_admin', 'platform_admin')
);

-- Notifications & Audit logs
create policy notifications_own on notifications
for all using (user_id = current_app_user_id());

create policy audit_logs_admin_read on audit_logs
for select using (
  current_app_user_role() in ('institution_admin', 'platform_admin')
);
