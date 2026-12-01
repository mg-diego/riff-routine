-- Pro: keep a recording in your account, with its practice state (markers, loop, speed,
-- pitch, channel, position), to pick the session up later on any device.
-- Free users keep using the browser-only copy (IndexedDB); only uploading is Pro, so a
-- downgraded user can still open, sync and delete what they saved.
--
--   audio_tracks            one row per saved recording (state as JSON, synced as you practise)
--   storage: audio_tracks   private bucket, files under <user id>/, 50 MB per file
--
-- Run once, in the Supabase SQL editor. Without it the player works as before and the
-- "Save to my account" button says the migration is missing.

-- ── Who is Pro (also used by the policies below) ─────────────────────────────

create or replace function public.is_pro()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.subscription_tier in ('pro', 'lifetime') from public.profiles p where p.id = auth.uid()),
    false);
$$;

grant execute on function public.is_pro() to authenticated;

-- ── Saved recordings ─────────────────────────────────────────────────────────

create table if not exists public.audio_tracks (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name           text not null check (char_length(name) between 1 and 300),
  storage_path   text not null,
  -- name:size:lastModified of the original file, to reuse the copy cached in the browser.
  file_key       text,
  mime           text,
  size_bytes     bigint not null check (size_bytes > 0),
  duration_s     real,
  state          jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  last_opened_at timestamptz not null default now()
);

create unique index if not exists audio_tracks_file_key_unique
  on public.audio_tracks (user_id, file_key) where file_key is not null;
create index if not exists audio_tracks_user_idx on public.audio_tracks (user_id, last_opened_at desc);

alter table public.audio_tracks enable row level security;

drop policy if exists "audio_tracks: owner can read" on public.audio_tracks;
drop policy if exists "audio_tracks: pro can insert" on public.audio_tracks;
drop policy if exists "audio_tracks: owner can update" on public.audio_tracks;
drop policy if exists "audio_tracks: owner can delete" on public.audio_tracks;

create policy "audio_tracks: owner can read" on public.audio_tracks
  for select using (auth.uid() = user_id);
-- Up to 100 recordings per user.
create policy "audio_tracks: pro can insert" on public.audio_tracks
  for insert with check (
    auth.uid() = user_id
    and public.is_pro()
    and (select count(*) from public.audio_tracks t where t.user_id = auth.uid()) < 100
  );
create policy "audio_tracks: owner can update" on public.audio_tracks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "audio_tracks: owner can delete" on public.audio_tracks
  for delete using (auth.uid() = user_id);

-- ── Private bucket for the files ─────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit)
values ('audio_tracks', 'audio_tracks', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "audio_tracks files: owner can read" on storage.objects;
drop policy if exists "audio_tracks files: pro can upload" on storage.objects;
drop policy if exists "audio_tracks files: owner can delete" on storage.objects;

create policy "audio_tracks files: owner can read" on storage.objects
  for select to authenticated
  using (bucket_id = 'audio_tracks' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "audio_tracks files: pro can upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'audio_tracks' and (storage.foldername(name))[1] = auth.uid()::text and public.is_pro());
create policy "audio_tracks files: owner can delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'audio_tracks' and (storage.foldername(name))[1] = auth.uid()::text);
