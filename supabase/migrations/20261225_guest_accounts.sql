-- Each guest ("Explore as guest") gets an anonymous user of their own instead of the shared demo
-- account (lib/guest.ts). Row level security already keeps every user to their own rows, and an
-- anonymous user is one more; this adds what's particular to them:
--   1. no uploads: the buckets would be free file hosting for anyone, one click away
--   2. their profile gets the email when the guest turns into an account
--   3. guests who stopped coming are deleted every night (Supabase never does it)
--
-- Then switch it on in the dashboard: Authentication → Sign In / Providers → "Allow anonymous
-- sign-ins". Until then the button keeps opening the shared demo. (With Google sign-in, also
-- "Allow manual linking", so a guest who signs up with Google keeps their practice.)
--
-- Run once, in the Supabase SQL editor, BEFORE switching it on.

-- A guest has no email: the trigger that creates the profile must be able to leave it empty.
alter table public.profiles alter column email drop not null;

-- ── 1. No uploads ───────────────────────────────────────────────────────────
create or replace function public.is_guest()
returns boolean
language sql
stable
set search_path = public
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
$$;
revoke all on function public.is_guest() from public;
grant execute on function public.is_guest() to anon, authenticated;

-- Restrictive: on top of whatever each bucket's own policies allow.
drop policy if exists "Guests cannot upload" on storage.objects;
create policy "Guests cannot upload" on storage.objects
  as restrictive for insert to authenticated
  with check (not public.is_guest());
drop policy if exists "Guests cannot replace files" on storage.objects;
create policy "Guests cannot replace files" on storage.objects
  as restrictive for update to authenticated
  using (not public.is_guest())
  with check (not public.is_guest());

-- ── 2. From guest to account ────────────────────────────────────────────────
-- The profile is created with the user, when there was no email yet.
create or replace function public.sync_guest_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;
revoke all on function public.sync_guest_email() from public, anon, authenticated;

drop trigger if exists sync_guest_email on auth.users;
create trigger sync_guest_email
  after update on auth.users
  for each row when (old.email is null and new.email is not null)
  execute function public.sync_guest_email();

-- ── 3. Nightly clean-up ─────────────────────────────────────────────────────
-- Only users still anonymous, created over 30 days ago and with no practice in the last 30.
create or replace function public.purge_guests()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  old_guests uuid[];
begin
  select coalesce(array_agg(u.id), '{}') into old_guests
    from auth.users u
   where u.is_anonymous
     and u.created_at < now() - interval '30 days'
     and not exists (
       select 1 from practice_sessions s
        where s.user_id = u.id and s.started_at > now() - interval '30 days');

  -- By hand and in order, like reset_demo_data(): the oldest tables may not cascade from auth.users.
  delete from rhythm_passes     where user_id = any (old_guests);
  delete from tempo_goal_runs   where user_id = any (old_guests);
  delete from tempo_goals       where user_id = any (old_guests);
  delete from practice_logs     where user_id = any (old_guests);
  delete from practice_sessions where user_id = any (old_guests);
  delete from rotation_items    where user_id = any (old_guests);
  delete from routine_exercises where routine_id in (select id from routines where user_id = any (old_guests));
  delete from routines          where user_id = any (old_guests);
  delete from library_items     where user_id = any (old_guests);
  delete from exercises         where user_id = any (old_guests);
  delete from backing_tracks    where user_id = any (old_guests);
  delete from profiles          where id      = any (old_guests);
  delete from auth.users        where id      = any (old_guests) and is_anonymous;
  return cardinality(old_guests);
end;
$$;
-- Not callable from the app (PostgREST exposes public functions as RPCs).
revoke all on function public.purge_guests() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.unschedule('purge-guests') where exists (select 1 from cron.job where jobname = 'purge-guests');
select cron.schedule('purge-guests', '45 22 * * *', $$select public.purge_guests()$$);

notify pgrst, 'reload schema';

-- ── Check, once anonymous sign-ins are on and someone has come in as a guest ──
--   select u.id, u.created_at, p.id is not null as has_profile
--     from auth.users u left join public.profiles p on p.id = u.id where u.is_anonymous;
