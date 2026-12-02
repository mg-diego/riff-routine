-- First session (docs/primera-experiencia.md): the welcome answers on the profile and a
-- table of product events to measure the funnel (sign-up → first pass → week one).
--
--   profiles.practice_focus   what they want to improve: 'technique' | 'rhythm' | 'theory' | 'songs'
--   profiles.audio_setup      how they play: 'line' (interface / USB pedalboard) | 'mic' | 'none'
--   profiles.session_minutes  usual practice time (10, 20, 30…)
--   profiles.weekly_days      days a week they mean to practise (1–7): the weekly goal
--
--   app_events                one row per event (lib/track.ts). Each user writes and reads only
--                             their own; the funnel is read with the service role or the SQL editor.
--
-- Run once, in the Supabase SQL editor. Until then the welcome screen still works: the answers
-- stay in the browser and events are dropped.

alter table public.profiles
  add column if not exists practice_focus  text[],
  add column if not exists audio_setup     text check (audio_setup in ('line', 'mic', 'none')),
  add column if not exists session_minutes smallint check (session_minutes between 5 and 240),
  add column if not exists weekly_days     smallint check (weekly_days between 1 and 7);

create table if not exists public.app_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 64),
  props      jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists app_events_user_name_idx on public.app_events (user_id, name, created_at);
create index if not exists app_events_name_idx on public.app_events (name, created_at);

alter table public.app_events enable row level security;

drop policy if exists "app_events: insert own" on public.app_events;
create policy "app_events: insert own" on public.app_events
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "app_events: read own" on public.app_events;
create policy "app_events: read own" on public.app_events
  for select to authenticated using (user_id = auth.uid());

-- Funnel, for the SQL editor:
--   select name, count(distinct user_id) from app_events group by name order by 2 desc;
--   select props->>'utm_source' as source, count(*) from app_events where name = 'signup' group by 1;

notify pgrst, 'reload schema';
