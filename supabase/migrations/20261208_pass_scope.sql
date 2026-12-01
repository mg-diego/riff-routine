-- How much of the exercise each evaluated pass covered (lib/passScope.ts).
-- The player now keeps only complete passes: almost the whole score, all of the section
-- selected on it, or at least 32 metronome beats. These columns say what a saved pass was:
--   · coverage: share of the target that was played (0–1);
--   · bar_from / bar_to: the bars of a selected section of a score (0-based, inclusive),
--     null for a pass of the whole exercise. Section passes are compared only with passes of
--     the same bars and are left out of the exercise's accuracy chart.
-- Earlier rows keep nulls and count as whole passes.
--
-- Run once, in the Supabase SQL editor (after 20261203_rhythm_passes.sql). Until then the
-- player keeps saving passes without these columns.

alter table public.rhythm_passes
  add column if not exists coverage real check (coverage between 0 and 1),
  add column if not exists bar_from smallint check (bar_from >= 0),
  add column if not exists bar_to   smallint check (bar_to >= bar_from);

-- PostgREST picks up the new columns straight away.
notify pgrst, 'reload schema';
