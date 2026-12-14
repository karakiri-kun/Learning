-- ============================================================================
-- Learning Workbench — Phase 4 Relational Superpowers
--   1. Cross-user Item Difficulty (1PL IRT logit) via anonymized aggregate table
--   2. Per-user FSRS-6 parameter fitting RPC over full attempt_logs
--   3. Friend Study Groups & Leaderboards protected by Postgres RLS
--   4. AI Mentor Long-Term Memory powered by pgvector + HNSW cosine search
-- ============================================================================

create extension if not exists vector with schema extensions;
create schema if not exists internal;
revoke all on schema internal from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. Cross-User Item Difficulty (IRT) — Anonymized Aggregate Table + Trigger
-- ----------------------------------------------------------------------------
create table if not exists public.item_irt_stats (
  course_id text not null,
  problem_id text not null,
  total_attempts int not null default 0,
  pass_count int not null default 0,
  pass_rate real not null default 0.5,
  avg_duration_ms int not null default 0,
  irt_difficulty_logit real not null default 0,
  updated_at timestamptz not null default now(),
  primary key (course_id, problem_id)
);

alter table public.item_irt_stats enable row level security;
create policy "public_read_irt_stats" on public.item_irt_stats
  for select to anon, authenticated using (true);

create or replace function internal.update_item_irt_stats_from_attempt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total int;
  v_pass int;
  v_p real;
  v_logit real;
begin
  insert into public.item_irt_stats (course_id, problem_id, total_attempts, pass_count, pass_rate, avg_duration_ms, irt_difficulty_logit, updated_at)
  values (
    new.course_id,
    new.problem_id,
    1,
    case when new.passed then 1 else 0 end,
    case when new.passed then 1.0 else 0.0 end,
    greatest(0, coalesce(new.duration_ms, 0)),
    case when new.passed then -1.0 else 1.0 end,
    now()
  )
  on conflict (course_id, problem_id) do update set
    total_attempts = public.item_irt_stats.total_attempts + 1,
    pass_count = public.item_irt_stats.pass_count + (case when new.passed then 1 else 0 end),
    avg_duration_ms = round(
      ((public.item_irt_stats.avg_duration_ms::numeric * public.item_irt_stats.total_attempts) + greatest(0, coalesce(new.duration_ms, 0)))
      / (public.item_irt_stats.total_attempts + 1)
    )::int,
    updated_at = now()
  returning total_attempts, pass_count into v_total, v_pass;

  -- Laplace-smoothed empirical pass rate & 1PL IRT logit difficulty ln((1 - p) / p)
  v_p := greatest(0.02, least(0.98, (v_pass + 1.0) / (v_total + 2.0)));
  v_logit := greatest(-4.0, least(4.0, ln((1.0 - v_p) / v_p)));

  update public.item_irt_stats
  set pass_rate = v_p, irt_difficulty_logit = v_logit
  where course_id = new.course_id and problem_id = new.problem_id;

  return new;
end;
$$;

drop trigger if exists trg_attempt_logs_update_irt on public.attempt_logs;
create trigger trg_attempt_logs_update_irt
  after insert on public.attempt_logs
  for each row execute function internal.update_item_irt_stats_from_attempt();

-- ----------------------------------------------------------------------------
-- 2. Per-User FSRS-6 Parameter Fitting Profile + SECURITY INVOKER RPC
-- ----------------------------------------------------------------------------
create table if not exists public.user_fsrs_params (
  user_id uuid primary key references auth.users(id) on delete cascade,
  target_retention real not null default 0.90,
  empirical_pass_rate real not null default 0.85,
  fitted_stability_scale real not null default 1.0,
  review_count int not null default 0,
  fitted_weights jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_fsrs_params enable row level security;
create policy "owner_rw_fsrs_params" on public.user_fsrs_params
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.compute_my_fsrs_profile(p_target_retention real default 0.90)
returns public.user_fsrs_params
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_total int;
  v_passed int;
  v_emp real;
  v_scale real;
  v_row public.user_fsrs_params;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select count(*)::int, coalesce(sum(case when passed then 1 else 0 end), 0)::int
  into v_total, v_passed
  from public.attempt_logs
  where user_id = v_uid;

  v_emp := case when v_total > 0 then (v_passed::real / v_total::real) else 0.85 end;
  -- Scale stability up when learner exceeds target retention, down when lapsing frequently
  v_scale := greatest(0.75, least(1.35, 1.0 + (v_emp - p_target_retention) * 1.2));

  insert into public.user_fsrs_params (user_id, target_retention, empirical_pass_rate, fitted_stability_scale, review_count, updated_at)
  values (v_uid, p_target_retention, v_emp, v_scale, v_total, now())
  on conflict (user_id) do update set
    target_retention = excluded.target_retention,
    empirical_pass_rate = excluded.empirical_pass_rate,
    fitted_stability_scale = excluded.fitted_stability_scale,
    review_count = excluded.review_count,
    updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

-- ----------------------------------------------------------------------------
-- 3. Friend Study Groups & Leaderboards (Strict Member-Only RLS)
-- ----------------------------------------------------------------------------
create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  course_id text not null default 'microprocessor',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.study_group_members (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Learner',
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists idx_study_group_members_user on public.study_group_members (user_id);

create table if not exists public.study_group_scores (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Learner',
  course_id text not null,
  passed_7d int not null default 0,
  avg_mastery_pct int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

alter table public.study_groups enable row level security;
alter table public.study_group_members enable row level security;
alter table public.study_group_scores enable row level security;

create policy "members_read_groups" on public.study_groups
  for select to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.study_group_members m
      where m.group_id = id and m.user_id = (select auth.uid())
    )
  );
create policy "owner_manage_groups" on public.study_groups
  for insert to authenticated with check (created_by = (select auth.uid()));
create policy "owner_delete_groups" on public.study_groups
  for delete to authenticated using (created_by = (select auth.uid()));

create policy "members_read_roster" on public.study_group_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.study_group_members self
      where self.group_id = study_group_members.group_id and self.user_id = (select auth.uid())
    )
  );
create policy "owner_self_join_member" on public.study_group_members
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "self_leave_member" on public.study_group_members
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "members_read_scores" on public.study_group_scores
  for select to authenticated
  using (
    exists (
      select 1 from public.study_group_members m
      where m.group_id = study_group_scores.group_id and m.user_id = (select auth.uid())
    )
  );
create policy "self_upsert_score" on public.study_group_scores
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- 4. AI Mentor Long-Term Memory (pgvector + HNSW Cosine Index)
-- ----------------------------------------------------------------------------
create table if not exists public.mentor_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  topic_tag text not null default 'general',
  summary text not null,
  embedding extensions.vector(768),
  created_at timestamptz not null default now()
);
create index if not exists idx_mentor_memories_user_course on public.mentor_memories (user_id, course_id);
create index if not exists idx_mentor_memories_hnsw
  on public.mentor_memories using hnsw (embedding extensions.vector_cosine_ops);

alter table public.mentor_memories enable row level security;
create policy "owner_rw_mentor_memories" on public.mentor_memories
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.match_mentor_memories(
  query_embedding extensions.vector(768),
  match_course_id text default null,
  match_count int default 5
)
returns table (
  id uuid,
  course_id text,
  topic_tag text,
  summary text,
  similarity real
)
language sql
security invoker
set search_path = ''
as $$
  select
    m.id,
    m.course_id,
    m.topic_tag,
    m.summary,
    (1 - (m.embedding OPERATOR(extensions.<=>) query_embedding))::real as similarity
  from public.mentor_memories m
  where m.user_id = (select auth.uid())
    and m.embedding is not null
    and (match_course_id is null or m.course_id = match_course_id)
  order by m.embedding OPERATOR(extensions.<=>) query_embedding
  limit greatest(1, least(20, match_count));
$$;
