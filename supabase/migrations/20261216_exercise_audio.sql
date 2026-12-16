-- A song with tab can have a recording to practise along with it (speed, pitch, loop...).
-- This table is only the LINK: which recording belongs to which exercise, per user. The audio
-- file itself stays where it already lives (the user's browser, or their account if Pro:
-- see 20261206_audio_cloud.sql); if it isn't on the device, the player asks for it again
-- (file_key = name:size:lastModified identifies it).
--
-- sync_points will hold the bar ↔ second pairs that make the tab follow the recording
-- ([{ "bar": 1, "time": 3.2 }, ...]); source 'youtube' is reserved for the next phase.
--
-- Run once, in the Supabase SQL editor. Without it the player works as before and the
-- audio section says the migration is missing.

create table if not exists public.exercise_audio (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id  uuid not null references public.exercises (id) on delete cascade,
  source       text not null default 'file' check (source in ('file', 'youtube')),
  file_key     text,
  name         text check (name is null or char_length(name) <= 300),
  duration_s   real,
  video_id     text check (video_id is null or char_length(video_id) <= 32),
  sync_points  jsonb not null default '[]'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, exercise_id)
);

create index if not exists exercise_audio_exercise_idx on public.exercise_audio (exercise_id);

alter table public.exercise_audio enable row level security;

drop policy if exists "exercise_audio: owner can read" on public.exercise_audio;
drop policy if exists "exercise_audio: owner can insert" on public.exercise_audio;
drop policy if exists "exercise_audio: owner can update" on public.exercise_audio;
drop policy if exists "exercise_audio: owner can delete" on public.exercise_audio;

create policy "exercise_audio: owner can read" on public.exercise_audio
  for select using (auth.uid() = user_id);
create policy "exercise_audio: owner can insert" on public.exercise_audio
  for insert with check (auth.uid() = user_id);
create policy "exercise_audio: owner can update" on public.exercise_audio
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "exercise_audio: owner can delete" on public.exercise_audio
  for delete using (auth.uid() = user_id);
