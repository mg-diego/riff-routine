-- Tempo goals: climb from a start BPM to a target BPM milestone by milestone.
-- Each milestone needs `runs_required` clean runs (in a row or in total) before
-- the goal moves up `step_bpm`. Run this in the Supabase SQL editor.

create table if not exists public.tempo_goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id   uuid not null references public.exercises (id) on delete cascade,
  start_bpm     integer not null check (start_bpm between 30 and 300),
  target_bpm    integer not null check (target_bpm between 30 and 300),
  step_bpm      integer not null default 10 check (step_bpm between 1 and 50),
  runs_required integer not null default 3 check (runs_required between 1 and 10),
  mode          text not null default 'streak' check (mode in ('streak', 'total')),
  current_bpm   integer not null,
  clean_runs    integer not null default 0 check (clean_runs >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  completed_at  timestamptz,
  constraint tempo_goals_target_above_start check (target_bpm > start_bpm),
  constraint tempo_goals_current_in_range check (current_bpm between start_bpm and target_bpm)
);

-- One active goal per exercise and user; finished goals are kept as history.
create unique index if not exists tempo_goals_one_active_per_exercise
  on public.tempo_goals (user_id, exercise_id)
  where completed_at is null;

create index if not exists tempo_goals_user_idx on public.tempo_goals (user_id, created_at desc);

-- Every run the player marks, for history and future stats/daily challenges.
create table if not exists public.tempo_goal_runs (
  id         uuid primary key default gen_random_uuid(),
  goal_id    uuid not null references public.tempo_goals (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  bpm        integer not null,
  clean      boolean not null,
  created_at timestamptz not null default now()
);

create index if not exists tempo_goal_runs_goal_idx on public.tempo_goal_runs (goal_id, created_at desc);

alter table public.tempo_goals enable row level security;
alter table public.tempo_goal_runs enable row level security;

create policy "tempo_goals: owner can read"   on public.tempo_goals for select using (auth.uid() = user_id);
create policy "tempo_goals: owner can insert" on public.tempo_goals for insert with check (auth.uid() = user_id);
create policy "tempo_goals: owner can update" on public.tempo_goals for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tempo_goals: owner can delete" on public.tempo_goals for delete using (auth.uid() = user_id);

create policy "tempo_goal_runs: owner can read"   on public.tempo_goal_runs for select using (auth.uid() = user_id);
create policy "tempo_goal_runs: owner can insert" on public.tempo_goal_runs for insert with check (
  auth.uid() = user_id
  and exists (select 1 from public.tempo_goals g where g.id = goal_id and g.user_id = auth.uid())
);
create policy "tempo_goal_runs: owner can delete" on public.tempo_goal_runs for delete using (auth.uid() = user_id);
