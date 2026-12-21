-- SPEC 17: real accounts (Supabase Auth).
-- `profiles` holds the unique player name of each account. The row is created by its owner the first
-- time the account signs in (never at sign-up, so an unconfirmed account cannot hold a name).
-- `submit_score` now signs with the account's name and stops guests from using a registered one.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  player_name text not null constraint profiles_player_name_key unique check (
    char_length(player_name) between 1 and 10
    and player_name = btrim(player_name)
    and player_name = upper(player_name)
    -- Default name of guests: registering it would stop every guest from saving with it.
    and player_name <> 'INVITADO'
  ),
  created_at  timestamptz not null default now()
);

comment on table public.profiles is 'One row per account: its unique player name. Created by the owner on first sign-in; never updated or deleted by the app.';

-- ---------------------------------------------------------------------------
-- Row level security and privileges
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;

grant select on public.profiles to authenticated;
create policy "players read their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

grant insert (id, player_name) on public.profiles to authenticated;
create policy "players create their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

-- ---------------------------------------------------------------------------
-- is_player_name_available: used by the sign-up form, before there is a session
-- ---------------------------------------------------------------------------

-- security definer: callers cannot read other players' profiles. It only answers true or false.
create function public.is_player_name_available(p_player_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    char_length(p_player_name) between 1 and 10
    and p_player_name = btrim(p_player_name)
    and p_player_name = upper(p_player_name)
    and p_player_name <> 'INVITADO'
    and not exists (select 1 from public.profiles p where p.player_name = p_player_name),
    false
  );
$$;

comment on function public.is_player_name_available(text) is
  'True when the name is valid for a profile and nobody has it.';

revoke execute on function public.is_player_name_available(text) from public;
grant execute on function public.is_player_name_available(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- submit_score: same signature; the account decides the name
-- ---------------------------------------------------------------------------

create or replace function public.submit_score(p_game_id text, p_player_name text, p_score integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max_score integer;
  v_user_id uuid := auth.uid();
  v_name text;
begin
  select g.max_score into v_max_score from public.games g where g.id = p_game_id;
  if v_max_score is null then
    raise exception 'unknown_game' using errcode = 'P0001';
  end if;

  if p_score is null or p_score < 0 or p_score > v_max_score then
    raise exception 'score_out_of_range' using errcode = 'P0001';
  end if;

  -- user_id always comes from the JWT, never from the caller.
  if v_user_id is not null then
    select p.player_name into v_name from public.profiles p where p.id = v_user_id;
  end if;

  if v_name is null then
    -- Guest, or an account that has not chosen its name yet: it plays as a guest.
    v_user_id := null;
    v_name := p_player_name;

    if v_name is null
       or char_length(v_name) not between 1 and 10
       or v_name <> btrim(v_name) then
      raise exception 'invalid_name' using errcode = 'P0001';
    end if;

    if exists (select 1 from public.profiles p where p.player_name = upper(v_name)) then
      raise exception 'name_taken' using errcode = 'P0001';
    end if;
  end if;

  if exists (
    select 1 from public.scores s
    where s.game_id = p_game_id
      and s.player_name = v_name
      and s.created_at > now() - interval '10 seconds'
  ) then
    raise exception 'too_soon' using errcode = 'P0001';
  end if;

  insert into public.scores (game_id, player_name, score, user_id)
  values (p_game_id, v_name, p_score, v_user_id);
end;
$$;

comment on function public.submit_score(text, text, integer) is
  'Validates and inserts a leaderboard score, signed with the account name when there is one. Errors: unknown_game, score_out_of_range, invalid_name, name_taken, too_soon.';

-- create or replace keeps the existing privileges; repeated so this file states them.
revoke execute on function public.submit_score(text, text, integer) from public;
grant execute on function public.submit_score(text, text, integer) to anon, authenticated;
