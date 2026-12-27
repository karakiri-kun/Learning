-- Phase 4: Friend & Study-Group PvP Sparring Rooms (`public.chess_matches`)
-- Security invariants:
--   * RLS enabled on `public.chess_matches` with non-recursive participant policies.
--   * Explicit table-level GRANTs paired with every RLS policy.
--   * Every SECURITY DEFINER RPC locks `set search_path = ''`, revokes PUBLIC execute,
--     and grants execute only to `authenticated`.
--   * Zero raw emails exposed; only caller-supplied display names and auth UUIDs.

create table if not exists public.chess_matches (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  white_uid uuid not null,
  black_uid uuid,
  white_name text not null default 'White',
  black_name text,
  time_control text not null default 'rapid-10'
    check (time_control in ('rapid-10', 'classical-30', 'correspondence')),
  fen text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  pgn text not null default '',
  move_count integer not null default 0,
  status text not null default 'waiting'
    check (status in ('waiting', 'active', 'completed', 'aborted')),
  result text
    check (result is null or result in ('1-0', '0-1', '1/2-1/2')),
  termination text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_chess_matches_participants
  on public.chess_matches (white_uid, black_uid, updated_at desc);

alter table public.chess_matches enable row level security;

drop policy if exists chess_matches_participant_select on public.chess_matches;
create policy chess_matches_participant_select
  on public.chess_matches
  for select
  to authenticated
  using (
    (select auth.uid()) = white_uid
    or (select auth.uid()) = black_uid
  );

drop policy if exists chess_matches_participant_update on public.chess_matches;
create policy chess_matches_participant_update
  on public.chess_matches
  for update
  to authenticated
  using (
    (select auth.uid()) = white_uid
    or (select auth.uid()) = black_uid
  )
  with check (
    (select auth.uid()) = white_uid
    or (select auth.uid()) = black_uid
  );

grant select, update on table public.chess_matches to authenticated;

create or replace function public.create_chess_match(
  p_display_name text default 'White',
  p_time_control text default 'rapid-10'
)
returns public.chess_matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text := coalesce(nullif(left(trim(coalesce(p_display_name, '')), 64), ''), 'White');
  v_tc text := case
    when p_time_control in ('rapid-10', 'classical-30', 'correspondence') then p_time_control
    else 'rapid-10'
  end;
  v_code text;
  v_row public.chess_matches;
  v_attempt integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    begin
      insert into public.chess_matches (
        room_code,
        white_uid,
        white_name,
        time_control,
        status
      ) values (
        v_code,
        v_uid,
        v_name,
        v_tc,
        'waiting'
      )
      returning * into v_row;
      exit;
    exception when unique_violation then
      if v_attempt >= 5 then
        raise exception 'Could not generate unique room code';
      end if;
    end;
  end loop;

  return v_row;
end;
$$;

revoke all on function public.create_chess_match(text, text) from public;
grant execute on function public.create_chess_match(text, text) to authenticated;

create or replace function public.join_chess_match(
  p_room_code text,
  p_display_name text default 'Black'
)
returns public.chess_matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text := upper(trim(coalesce(p_room_code, '')));
  v_name text := coalesce(nullif(left(trim(coalesce(p_display_name, '')), 64), ''), 'Black');
  v_row public.chess_matches;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if length(v_code) < 4 then
    raise exception 'Room not found or already full';
  end if;

  select * into v_row
  from public.chess_matches
  where room_code = v_code
  for update;

  if not found then
    raise exception 'Room not found or already full';
  end if;

  if v_row.white_uid = v_uid or v_row.black_uid = v_uid then
    return v_row;
  end if;

  if v_row.status = 'waiting' and v_row.black_uid is null then
    update public.chess_matches
    set
      black_uid = v_uid,
      black_name = v_name,
      status = 'active',
      updated_at = now()
    where id = v_row.id
    returning * into v_row;
    return v_row;
  end if;

  raise exception 'Room not found or already full';
end;
$$;

revoke all on function public.join_chess_match(text, text) from public;
grant execute on function public.join_chess_match(text, text) to authenticated;
