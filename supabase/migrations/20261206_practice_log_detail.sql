-- Practice logs of the tempo tools (speed, rhythm, scales) keep what the tempo means.
--
-- Until now those tools logged only minutes: their tempo is the header metronome's, not a
-- logged BPM, so their history had nothing to show. Now the log keeps the tempo
-- (bpm_used) and, where it changes what that tempo means:
--   · per_beat      speed tool: notes per beat (4 = 16ths, 3 = triplets…). The history
--                   turns BPM × per_beat into notes per second, so subdivisions compare.
--   · rhythm_level  rhythm tool: the generator level (1–5) of the pattern played.
--
-- Run once, in the Supabase SQL editor. Without it the player still saves the logs
-- (without these two columns) and the history shows the BPM alone.

alter table public.practice_logs
  add column if not exists per_beat smallint check (per_beat between 1 and 16),
  add column if not exists rhythm_level smallint check (rhythm_level between 1 and 5);
