-- ============================================================================
-- Learning Workbench — Phase 2 Normalized PostgreSQL Schema + RLS Policies
-- Target: Supabase PostgreSQL (works identically on Neon / Cloud SQL)
-- ============================================================================

-- 1. Core user profile & lightweight preferences (1 row per user)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default '',
  photo_url text not null default '',
  active_course_id text not null default 'rust',
  active_lesson_id int not null default 1,
  ui_language text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Full workbench snapshot mirror (for seamless Rust mastery/planner parity)
create table if not exists public.workbench_snapshots (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version int not null default 3,
  active_course_id text not null default 'rust',
  active_lesson_id int not null default 1,
  completed_lessons int[] not null default '{}',
  completed_task_ids text[] not null default '{}',
  stale_task_ids text[] not null default '{}',
  deleted_custom_problem_ids text[] not null default '{}',
  mastery_stats jsonb not null default '{}'::jsonb,
  camp_frontier jsonb,
  planner_state jsonb,
  math_progress jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Normalized per-course progress (1 row per user x course; zero drift for Course #7+)
create table if not exists public.course_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  active_unit_id text,
  completed_item_ids text[] not null default '{}',
  passed_secondary_ids text[] not null default '{}',
  attempts_by_item jsonb not null default '{}'::jsonb,
  mastery_tiers jsonb not null default '{}'::jsonb,
  confidence_ratings jsonb not null default '{}'::jsonb,
  cram_milestones jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, course_id)
);

-- 4. Granular FSRS cards (delta-upsert 1 card per review — no 400-card cap!)
create table if not exists public.fsrs_cards (
  user_id uuid not null references auth.users(id) on delete cascade,
  card_key text not null,
  course_id text not null,
  stability real not null,
  difficulty real not null,
  due_ms bigint not null,
  last_review_ms bigint not null,
  reps int not null default 0,
  lapses int not null default 0,
  state smallint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, card_key)
);
create index if not exists idx_fsrs_cards_due on public.fsrs_cards (user_id, due_ms);

-- 5. Granular 1-Day Cram BKT & Drill Calibration (1 row per user x concept)
create table if not exists public.cram_bkt_concepts (
  user_id uuid not null references auth.users(id) on delete cascade,
  concept_id text not null,
  stage_id text not null,
  p_mastery real not null default 0.15,
  attempts int not null default 0,
  consecutive_correct int not null default 0,
  tier smallint not null default 1,
  taught boolean not null default false,
  last_practiced_ms bigint not null default 0,
  calibration_json jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, concept_id)
);

-- 6. Append-only Attempt & Review Log (unlocks IRT calibration & FSRS-6 optimizer)
create table if not exists public.attempt_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null default 'rust',
  unit_id text,
  problem_id text not null,
  micro_skill_id text not null,
  modality text not null,
  lesson_id int not null default 1,
  passed boolean not null,
  duration_ms int not null default 0,
  error_code text,
  created_at timestamptz not null default now()
);
create index if not exists idx_attempt_logs_user_created on public.attempt_logs (user_id, created_at desc);
create index if not exists idx_attempt_logs_course_item on public.attempt_logs (course_id, problem_id);

-- 7. Code Drafts (Rust task snapshots)
create table if not exists public.code_drafts (
  user_id uuid not null references auth.users(id) on delete cascade,
  draft_key text not null,
  course_id text not null default 'rust',
  lesson_id int not null default 1,
  task_id text,
  code text not null default '',
  passed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, draft_key)
);

-- 8. Verified Custom / AI Problems
create table if not exists public.custom_problems (
  user_id uuid not null references auth.users(id) on delete cascade,
  problem_id text not null,
  course_id text not null default 'rust',
  unit_id text,
  modality text not null,
  lesson_id int not null default 1,
  micro_skill_id text not null,
  title text not null,
  difficulty text not null default 'foundation',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, problem_id)
);

-- 9. Previously local-only stores — now first-class delta-synced tables
create table if not exists public.scratch_sheets (
  user_id uuid not null references auth.users(id) on delete cascade,
  sheet_key text not null,
  calc_text text not null default '',
  notes_text text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, sheet_key)
);

create table if not exists public.mock_exam_runs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  exam_size smallint not null,
  passed int not null,
  total int not null,
  score_pct real not null,
  weak_module_ids text[] not null default '{}',
  missed_item_ids text[] not null default '{}',
  skipped_item_ids text[] not null default '{}',
  finished_at timestamptz not null default now()
);
create index if not exists idx_mock_exam_runs_user on public.mock_exam_runs (user_id, finished_at desc);

create table if not exists public.cram_schedules (
  user_id uuid not null references auth.users(id) on delete cascade,
  schedule_key text not null,
  schedule_json jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, schedule_key)
);

create table if not exists public.mentor_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_mentor_messages_user on public.mentor_messages (user_id, created_at desc);

-- 10. Governance Runtime & Admin Roles
create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('maintainer', 'admin')),
  granted_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.governance_runtime (
  id text primary key default 'runtime' check (id = 'runtime'),
  schema_version int not null default 1,
  min_recommended_app_version text not null default '2.10.0',
  maintenance_banner jsonb not null default '{}'::jsonb,
  feature_flags jsonb not null default '{}'::jsonb,
  course_overrides jsonb not null default '{}'::jsonb,
  updated_by_uid uuid,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- Row-Level Security (RLS) Policies
-- ============================================================================

alter table public.user_profiles enable row level security;
alter table public.workbench_snapshots enable row level security;
alter table public.course_progress enable row level security;
alter table public.fsrs_cards enable row level security;
alter table public.cram_bkt_concepts enable row level security;
alter table public.attempt_logs enable row level security;
alter table public.code_drafts enable row level security;
alter table public.custom_problems enable row level security;
alter table public.scratch_sheets enable row level security;
alter table public.mock_exam_runs enable row level security;
alter table public.cram_schedules enable row level security;
alter table public.mentor_messages enable row level security;
alter table public.admin_roles enable row level security;
alter table public.governance_runtime enable row level security;

-- Owner read/write policies (scoped `to authenticated` with `(select auth.uid())` for per-statement caching)
create policy "owner_rw_profiles" on public.user_profiles for all to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "owner_rw_snapshots" on public.workbench_snapshots for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner_rw_course_progress" on public.course_progress for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner_rw_fsrs_cards" on public.fsrs_cards for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner_rw_cram_bkt" on public.cram_bkt_concepts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner_rw_code_drafts" on public.code_drafts for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner_rw_custom_problems" on public.custom_problems for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner_rw_scratch_sheets" on public.scratch_sheets for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner_rw_mock_exam_runs" on public.mock_exam_runs for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner_rw_cram_schedules" on public.cram_schedules for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "owner_rw_mentor_messages" on public.mentor_messages for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Append-only attempt logs (SELECT + INSERT only; immutable history)
create policy "owner_read_attempts" on public.attempt_logs for select to authenticated using ((select auth.uid()) = user_id);
create policy "owner_insert_attempts" on public.attempt_logs for insert to authenticated with check ((select auth.uid()) = user_id);

-- Admin roles & public governance runtime
create policy "owner_read_admin_role" on public.admin_roles for select to authenticated using ((select auth.uid()) = user_id);
create policy "public_read_governance" on public.governance_runtime for select to anon, authenticated using (true);
create policy "admin_write_governance" on public.governance_runtime
  for all to authenticated
  using (exists (select 1 from public.admin_roles r where r.user_id = (select auth.uid()) and r.role in ('maintainer', 'admin')))
  with check (exists (select 1 from public.admin_roles r where r.user_id = (select auth.uid()) and r.role in ('maintainer', 'admin')));
