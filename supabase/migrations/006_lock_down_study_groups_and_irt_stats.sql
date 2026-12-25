-- ============================================================================
-- Learning Workbench — Study Group Invite RPCs, Score Bounds & IRT Anti-Flood
-- ============================================================================
-- 1. Lock down direct INSERT on public.study_group_members so learners can only
--    join a study group via an exact invite_code through public.join_study_group
--    (always with role = 'member') or create a group atomically via
--    public.create_study_group.
-- 2. Enforce membership + sane bounds on public.study_group_scores.
-- 3. Deduplicate community IRT votes per (course_id, problem_id, user_id) and
--    clamp duration_ms to [0, 3600000] to prevent attempt-flood poisoning.

-- ----------------------------------------------------------------------------
-- 1. Study Group Membership Lockdown & Invite-Verified RPCs
-- ----------------------------------------------------------------------------
drop policy if exists "owner_self_join_member" on public.study_group_members;
revoke insert on table public.study_group_members from authenticated;

create or replace function public.create_study_group(
  p_name text,
  p_course_id text default 'microprocessor',
  p_display_name text default 'Learner'
)
returns public.study_groups
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text;
  v_group public.study_groups;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if length(trim(coalesce(p_name, ''))) < 2 or length(trim(p_name)) > 80 then
    raise exception 'Group name must be between 2 and 80 characters';
  end if;

  v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);

  insert into public.study_groups (name, invite_code, course_id, created_by)
  values (trim(p_name), v_code, coalesce(nullif(trim(p_course_id), ''), 'microprocessor'), v_uid)
  returning * into v_group;

  insert into public.study_group_members (group_id, user_id, display_name, role)
  values (v_group.id, v_uid, left(coalesce(nullif(trim(p_display_name), ''), 'Learner'), 60), 'owner');

  return v_group;
end;
$$;

revoke all on function public.create_study_group(text, text, text) from public;
grant execute on function public.create_study_group(text, text, text) to authenticated;

create or replace function public.join_study_group(
  p_invite_code text,
  p_display_name text default 'Learner'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_group_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select g.id
  into v_group_id
  from public.study_groups g
  where g.invite_code = trim(coalesce(p_invite_code, ''));

  if v_group_id is null then
    raise exception 'Invalid study group invite code';
  end if;

  insert into public.study_group_members (group_id, user_id, display_name, role)
  values (v_group_id, v_uid, left(coalesce(nullif(trim(p_display_name), ''), 'Learner'), 60), 'member')
  on conflict (group_id, user_id) do nothing;

  return v_group_id;
end;
$$;

revoke all on function public.join_study_group(text, text) from public;
grant execute on function public.join_study_group(text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. Study Group Scores Bounds & Membership-Gated Upsert Policy
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'study_group_scores_avg_mastery_pct_bounds'
      and conrelid = 'public.study_group_scores'::regclass
  ) then
    alter table public.study_group_scores
      add constraint study_group_scores_avg_mastery_pct_bounds
      check (avg_mastery_pct between 0 and 100);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'study_group_scores_passed_7d_bounds'
      and conrelid = 'public.study_group_scores'::regclass
  ) then
    alter table public.study_group_scores
      add constraint study_group_scores_passed_7d_bounds
      check (passed_7d between 0 and 500);
  end if;
end
$$;

drop policy if exists "self_upsert_score" on public.study_group_scores;
create policy "self_upsert_score" on public.study_group_scores
  for all to authenticated
  using (
    user_id = (select auth.uid())
    and public.is_study_group_member(group_id)
  )
  with check (
    user_id = (select auth.uid())
    and public.is_study_group_member(group_id)
  );

-- ----------------------------------------------------------------------------
-- 3. Community IRT Per-User Deduplication & Duration Clamping
-- ----------------------------------------------------------------------------
create table if not exists internal.item_irt_user_votes (
  course_id text not null,
  problem_id text not null,
  user_id uuid not null,
  passed boolean not null,
  duration_ms int not null default 0,
  recorded_at timestamptz not null default now(),
  primary key (course_id, problem_id, user_id)
);

create or replace function internal.update_item_irt_stats_from_attempt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clamped_ms int := greatest(0, least(3600000, coalesce(new.duration_ms, 0)));
  v_inserted_uid uuid;
  v_total int;
  v_pass int;
  v_p real;
  v_logit real;
begin
  -- Count each learner at most once per (course_id, problem_id) to prevent flood-skewing IRT stats
  insert into internal.item_irt_user_votes (course_id, problem_id, user_id, passed, duration_ms)
  values (new.course_id, new.problem_id, new.user_id, new.passed, v_clamped_ms)
  on conflict (course_id, problem_id, user_id) do nothing
  returning user_id into v_inserted_uid;

  if v_inserted_uid is null then
    return new;
  end if;

  insert into public.item_irt_stats (course_id, problem_id, total_attempts, pass_count, pass_rate, avg_duration_ms, irt_difficulty_logit, updated_at)
  values (
    new.course_id,
    new.problem_id,
    1,
    case when new.passed then 1 else 0 end,
    case when new.passed then 1.0 else 0.0 end,
    v_clamped_ms,
    case when new.passed then -1.0 else 1.0 end,
    now()
  )
  on conflict (course_id, problem_id) do update set
    total_attempts = public.item_irt_stats.total_attempts + 1,
    pass_count = public.item_irt_stats.pass_count + (case when new.passed then 1 else 0 end),
    avg_duration_ms = round(
      ((public.item_irt_stats.avg_duration_ms::numeric * public.item_irt_stats.total_attempts) + v_clamped_ms)
      / (public.item_irt_stats.total_attempts + 1)
    )::int,
    updated_at = now()
  returning total_attempts, pass_count into v_total, v_pass;

  v_p := greatest(0.02, least(0.98, (v_pass + 1.0) / (v_total + 2.0)));
  v_logit := greatest(-4.0, least(4.0, ln((1.0 - v_p) / v_p)));

  update public.item_irt_stats
  set pass_rate = v_p, irt_difficulty_logit = v_logit
  where course_id = new.course_id and problem_id = new.problem_id;

  return new;
end;
$$;
