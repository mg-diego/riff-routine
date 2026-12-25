-- The player's level, asked at the welcome and changed in the automatic plan (lib/playerLevel.ts):
-- how hard the exercises the app proposes can be.
--
--   profiles.practice_level   'beginner' (levels 1–2) | 'intermediate' (up to 3) | 'advanced' (no limit)
--
-- Run once, in the Supabase SQL editor. Until then everything works, but the answer stays in the browser.

alter table public.profiles
  add column if not exists practice_level text check (practice_level in ('beginner', 'intermediate', 'advanced'));

-- The browser only updates the columns it is granted (20261210_rls_hardening.sql).
grant update (practice_level) on public.profiles to authenticated;

notify pgrst, 'reload schema';
