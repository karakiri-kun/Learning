-- ============================================================================
-- Learning Workbench — Fix study_group_members RLS Self-Recursion + Grants
-- ============================================================================
-- PostgreSQL raises `42P17: infinite recursion detected in policy for relation
-- "study_group_members"` when a SELECT policy on `study_group_members` queries
-- `study_group_members` directly. Route membership checks through a narrow
-- SECURITY DEFINER helper with an empty search_path, and ensure `authenticated`
-- has explicit table-level privileges matching the RLS policies.

create or replace function public.is_study_group_member(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.study_group_members m
    where m.group_id = target_group_id
      and m.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_study_group_member(uuid) from public;
grant execute on function public.is_study_group_member(uuid) to authenticated;

grant select, insert, delete on table public.study_groups to authenticated;
grant select, insert, delete on table public.study_group_members to authenticated;
grant select, insert, update, delete on table public.study_group_scores to authenticated;

drop policy if exists "members_read_roster" on public.study_group_members;
create policy "members_read_roster" on public.study_group_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_study_group_member(group_id)
  );

drop policy if exists "members_read_groups" on public.study_groups;
create policy "members_read_groups" on public.study_groups
  for select to authenticated
  using (
    created_by = (select auth.uid())
    or public.is_study_group_member(id)
  );

drop policy if exists "members_read_scores" on public.study_group_scores;
create policy "members_read_scores" on public.study_group_scores
  for select to authenticated
  using (
    public.is_study_group_member(group_id)
  );
