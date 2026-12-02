-- Security review of the live policies (2026-12-02).
--
-- 1. practice_sessions had RLS off: with the public (anon) key anyone could read, change or delete
--    every user's sessions, even without an account.
-- 2. profiles had "Public profiles are viewable by everyone." (using true): anyone could list
--    every user's email, Stripe ids and plan.
-- 3. profiles could be updated on any column by its owner: subscription_tier = 'lifetime' from the
--    browser console was free Pro (is_pro() and the recordings bucket trust that column).
-- 4. routine_exercises had no DELETE policy: deletes did nothing, silently. "Today's plan" piled up
--    exercises every time it was rebuilt, and removing an exercise from a routine didn't stick.
--
-- The admin panel read everything through policy 2 and the open sessions table. It now reads through
-- public.is_admin(), backed by public.admin_users. After running this, add yourself (step 0 below).

-- ── 0. Admins ───────────────────────────────────────────────────────────────
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admin_users enable row level security;
-- No policies on purpose: only the SQL editor (or the service role) reads or writes it.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users a where a.user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Then, once, with your own email:
--   insert into public.admin_users (user_id) select id from auth.users where email = '<your email>';

-- ── 1. practice_sessions ────────────────────────────────────────────────────
alter table public.practice_sessions enable row level security;

drop policy if exists "Users can update own practice sessions" on public.practice_sessions;
drop policy if exists "practice_sessions: owner can read" on public.practice_sessions;
drop policy if exists "practice_sessions: owner can insert" on public.practice_sessions;
drop policy if exists "practice_sessions: owner can update" on public.practice_sessions;
drop policy if exists "practice_sessions: owner can delete" on public.practice_sessions;

create policy "practice_sessions: owner can read" on public.practice_sessions
  for select to authenticated using (auth.uid() = user_id or public.is_admin());
create policy "practice_sessions: owner can insert" on public.practice_sessions
  for insert to authenticated with check (auth.uid() = user_id);
create policy "practice_sessions: owner can update" on public.practice_sessions
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Like the other tables: the shared demo account can't delete (the next visitor would find it empty)
create policy "practice_sessions: owner can delete" on public.practice_sessions
  for delete to authenticated using (
    auth.uid() = user_id
    and not coalesce((select p.is_demo from public.profiles p where p.id = auth.uid()), false)
  );

-- ── 2 and 3. profiles ───────────────────────────────────────────────────────
drop policy if exists "Public profiles are viewable by everyone." on public.profiles;
drop policy if exists "Users can update own profile." on public.profiles; -- duplicate of the one below
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "profiles: owner can update" on public.profiles;
drop policy if exists "profiles: admins can read" on public.profiles;

create policy "profiles: owner can update" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles: admins can read" on public.profiles
  for select to authenticated using (public.is_admin());
-- "Users can view own profile" and "Users can insert their own profile." stay.

-- Only the columns the app writes. The plan (subscription_tier, premium_until, stripe_*), is_demo
-- and email are written by the Stripe webhook and the database (service role), never the browser.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, username, avatar_url, language) on public.profiles to authenticated;
grant update (
  username, avatar_url, lefty_mode, default_view, language, has_completed_onboarding,
  practice_focus, audio_setup, session_minutes, weekly_days
) on public.profiles to authenticated;

-- ── 4. routine_exercises ────────────────────────────────────────────────────
drop policy if exists "routine_exercises: owner can delete" on public.routine_exercises;
create policy "routine_exercises: owner can delete" on public.routine_exercises
  for delete to authenticated using (
    exists (select 1 from public.routines r where r.id = routine_exercises.routine_id and r.user_id = auth.uid())
  );

-- ── Admin panel counts (it counted only its own rows) ───────────────────────
drop policy if exists "exercises: admins can read" on public.exercises;
create policy "exercises: admins can read" on public.exercises
  for select to authenticated using (public.is_admin());
drop policy if exists "routines: admins can read" on public.routines;
create policy "routines: admins can read" on public.routines
  for select to authenticated using (public.is_admin());

-- Tidy-up: covered by "Permitir leer ejercicios del sistema" (system rows or your own)
drop policy if exists "Users can select own exercises." on public.exercises;

notify pgrst, 'reload schema';
