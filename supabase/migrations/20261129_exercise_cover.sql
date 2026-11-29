-- Album cover for exercises taken from real songs (formats song, solo, riff).
--   null → not looked up yet (the library looks it up once, lazily)
--   ''   → no cover (nothing matched or the user removed it)
--   url  → artwork URL from Apple's CDN (*.mzstatic.com), see lib/covers.ts
-- Run once in the Supabase SQL editor.

alter table public.exercises add column if not exists cover_url text;
