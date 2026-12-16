-- The name of the score section a pass was played on (lib/scoreSections.ts): when the bars
-- selected for a take are exactly one of the file's named sections (Guitar Pro markers such as
-- "Intro" or "Solo"), the history says that name instead of "bars 33–48". It is the name the
-- file had then: the history page doesn't open the file. Null for whole passes, for selections
-- that aren't one section, and for sections without a name.
--
-- Run once, in the Supabase SQL editor (after 20261208_pass_scope.sql). Until then the player
-- keeps saving passes without it.

alter table public.rhythm_passes
  add column if not exists section_name text check (char_length(section_name) <= 120);

-- PostgREST picks up the new column straight away.
notify pgrst, 'reload schema';
