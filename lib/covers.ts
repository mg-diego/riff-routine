/**
 * Album covers for exercises (supabase/migrations/20261129_exercise_cover.sql). Any format can be
 * part of a real song, so every exercise is looked up; when nothing matches it stays empty.
 *
 * `exercises.cover_url` has three states:
 *   null → not looked up yet (the library looks it up once, lazily)
 *   ''   → no cover: nothing matched, or the user removed it
 *   url  → artwork found (Apple's image CDN)
 */

/** Only artwork from Apple's CDN is stored or rendered. */
export const isCoverUrl = (url: string | null | undefined): url is string => {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname.endsWith('.mzstatic.com');
  } catch {
    return false;
  }
};

export interface CoverMatch {
  url: string;
  track: string;
  artist: string;
}
