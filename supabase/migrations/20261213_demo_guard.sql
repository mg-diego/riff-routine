-- The shared demo account (demo@riffroutine.com), its password in the login page's code.
-- reset_demo_data() (20261207_demo_data.sql, pg_cron every night) puts its practice data back,
-- but a visitor could still do things the reset can't undo, or that the next visitor would see:
--   · change its password or email (supabase.auth.updateUser) and lock everyone else out
--   · delete the whole account ("Delete account" → delete_user()), and the reset needs the user
--   · rename it, change its avatar or preferences (the profile isn't part of the reset)
--   · upload files to the public buckets: free file hosting under our domain
-- This makes all of that impossible. Everything else stays open to explore (and is reset nightly).
--
-- To change the demo's password on purpose, disable the trigger for a moment:
--   alter table auth.users disable trigger guard_demo_auth_user;
--   ... ;
--   alter table auth.users enable trigger guard_demo_auth_user;

-- ── Who is the demo ─────────────────────────────────────────────────────────
create or replace function public.is_demo_user(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select p.is_demo from public.profiles p where p.id = uid), false);
$$;
revoke all on function public.is_demo_user(uuid) from public;
grant execute on function public.is_demo_user(uuid) to authenticated;

-- ── 1. Password, email, deletion ────────────────────────────────────────────
-- Logging in also updates auth.users (last sign-in): those updates go through untouched.
create or replace function public.guard_demo_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_demo_user(old.id) then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'The demo account cannot be deleted' using errcode = '42501';
  end if;
  new.email := old.email;
  new.encrypted_password := old.encrypted_password;
  new.phone := old.phone;
  return new;
end;
$$;

drop trigger if exists guard_demo_auth_user on auth.users;
create trigger guard_demo_auth_user
  before update or delete on auth.users
  for each row execute function public.guard_demo_auth_user();

-- ── 2. The profile is read-only from the browser ────────────────────────────
-- (The SQL editor and the service role can still change it: they don't come as "authenticated".)
create or replace function public.guard_demo_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') in ('authenticated', 'anon') then
    return old; -- the update "succeeds" and changes nothing
  end if;
  return new;
end;
$$;

drop trigger if exists guard_demo_profile on public.profiles;
create trigger guard_demo_profile
  before update on public.profiles
  for each row when (old.is_demo)
  execute function public.guard_demo_profile();

-- ── 3. No uploads to the public buckets ─────────────────────────────────────
drop policy if exists "Users can upload own files" on storage.objects;
create policy "Users can upload own files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'guitar_tabs' and (storage.foldername(name))[1] = auth.uid()::text and not public.is_demo_user());

drop policy if exists "guitar_tabs: owner can update" on storage.objects;
create policy "guitar_tabs: owner can update" on storage.objects
  for update to authenticated
  using (bucket_id = 'guitar_tabs' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'guitar_tabs' and (storage.foldername(name))[1] = auth.uid()::text and not public.is_demo_user());

drop policy if exists "Avatar upload" on storage.objects;
create policy "Avatar upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and not public.is_demo_user());

drop policy if exists "Avatar update" on storage.objects;
create policy "Avatar update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and not public.is_demo_user());

-- ── Check the nightly reset is scheduled (should list 'reset-demo-data' at 30 22 * * *) ──
--   select jobname, schedule, active from cron.job;
