-- Rotation: exercises the user wants to keep in their hands. The app lists
-- them by how long ago they were last practised (from practice_logs), so the
-- most neglected comes up first. Run this in the Supabase SQL editor.

create table if not exists public.rotation_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  added_at    timestamptz not null default now(),
  constraint rotation_items_unique_exercise unique (user_id, exercise_id)
);

alter table public.rotation_items enable row level security;

create policy "rotation_items: owner can read"   on public.rotation_items for select using (auth.uid() = user_id);
create policy "rotation_items: owner can insert" on public.rotation_items for insert with check (auth.uid() = user_id);
create policy "rotation_items: owner can delete" on public.rotation_items for delete using (auth.uid() = user_id);
