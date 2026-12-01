-- Evaluated passes: every pass the line input scores ("Evaluate my playing") is kept,
-- so the history shows accuracy over time and the automatic plan knows what is weak.
-- One row per pass; re-scoring it in the player (strictness, sync) updates the same row.
--
-- Run once, in the Supabase SQL editor. Without it the player still scores passes
-- (results stay on screen only) and the history tab says the migration is missing.

create table if not exists public.rhythm_passes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id    uuid not null references public.exercises (id) on delete cascade,
  created_at     timestamptz not null default now(),
  -- What the pass was scored against: the metronome grid, N notes per beat (speed tab) or the score.
  source         text not null check (source in ('grid', 'pattern', 'score')),
  per_beat       smallint check (per_beat between 1 and 16),
  bpm            integer not null check (bpm between 20 and 400),
  speed_pct      integer not null default 100 check (speed_pct between 10 and 200),
  trainer_on     boolean not null default false,
  strictness     text not null check (strictness in ('relaxed', 'standard', 'strict')),
  -- On time / (scored notes + extra attacks), 0–100; clean = reached the strictness's clean %.
  pct            smallint not null check (pct between 0 and 100),
  clean          boolean,
  total          integer not null check (total >= 0),
  hit            integer not null default 0,
  early          integer not null default 0,
  late           integer not null default 0,
  missed         integer not null default 0,
  wrong          integer not null default 0,
  extra          integer not null default 0,
  mean_offset_ms real,
  spread_ms      real,
  -- Score passes: [{ "b": bar index (0-based), "p": pct, "n": notes }] for bars with notes.
  bars           jsonb
);

create index if not exists rhythm_passes_exercise_idx on public.rhythm_passes (user_id, exercise_id, created_at desc);
create index if not exists rhythm_passes_user_idx on public.rhythm_passes (user_id, created_at desc);

alter table public.rhythm_passes enable row level security;

create policy "rhythm_passes: owner can read"   on public.rhythm_passes for select using (auth.uid() = user_id);
create policy "rhythm_passes: owner can insert" on public.rhythm_passes for insert with check (auth.uid() = user_id);
create policy "rhythm_passes: owner can update" on public.rhythm_passes for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "rhythm_passes: owner can delete" on public.rhythm_passes for delete using (auth.uid() = user_id);
