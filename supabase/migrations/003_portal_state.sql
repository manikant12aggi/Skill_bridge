-- SIH 26044: Academia-Industry Collaboration Portal
-- Migration 003: Server-Side Portal State Snapshot Table (for full runtime persistence)

create table if not exists public.portal_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.portal_state enable row level security;

-- Lock down direct browser/anon access; server-side routes use SUPABASE_SERVICE_ROLE_KEY
-- which bypasses RLS safely on the backend.
revoke all on table public.portal_state from anon, authenticated;
