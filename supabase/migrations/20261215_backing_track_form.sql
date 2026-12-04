-- Official backing tracks: the chords against the video's time (lib/trackForm.ts), written by
-- `npm run tracks -- upload` from content/backing-tracks/<id>.json. Null for user tracks.
alter table public.backing_tracks add column if not exists form jsonb;
