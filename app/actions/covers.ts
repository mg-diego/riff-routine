"use server";

import { isCoverUrl, type CoverMatch } from '@/lib/covers';

/**
 * Looks up an album cover for an exercise title with the iTunes Search API
 * (free, no key). A result is only accepted when its track name appears in the
 * title, so exercise titles like "Pentatonic box 1" don't get a random cover.
 */

const SEARCH_URL = 'https://itunes.apple.com/search';
const ARTWORK_SIZE = 200; // px; tiles are 40–56px, so this covers 3x screens

interface ItunesTrack {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
}

const cache = new Map<string, CoverMatch | null>();

/** Lowercase words without accents, punctuation or bracketed suffixes ("(Remastered)"). */
const words = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim().split(' ').filter(Boolean);

/** Words that describe the part being practised, not the song. */
const PART_WORDS = new Set([
  'solo', 'riff', 'riffs', 'intro', 'outro', 'lick', 'licks', 'verse', 'chorus', 'bridge',
  'estrofa', 'estribillo', 'puente', 'parte', 'part', 'pt', 'cover', 'tab', 'tabs',
  'guitar', 'guitarra', 'lead', 'rhythm', 'ritmo', 'full', 'completo', 'completa',
  'de', 'del', 'la', 'el', 'from', 'of',
]);

/** Musical words that also name generic exercises ("Blues en La", "Rock riff in E"). */
const GENERIC_WORDS = new Set([
  'blues', 'rock', 'jazz', 'funk', 'funky', 'metal', 'pop', 'country', 'flamenco', 'shuffle', 'groove',
  'en', 'in', 'a', 'the', 'y', 'and', 'con', 'with', 'demo', 'exercise', 'ejercicio', 'study', 'estudio',
  'scale', 'escala', 'arpeggio', 'arpegio', 'chord', 'chords', 'acorde', 'acordes', 'minor', 'major', 'menor', 'mayor',
  'do', 're', 'mi', 'fa', 'sol', 'si', 'c', 'd', 'e', 'f', 'g', 'b', 'am', 'em', 'dm',
  // Exercise vocabulary: every format is looked up, so "Spider walk" must not hit a song.
  'spider', 'walk', 'chromatic', 'cromatico', 'cromatica', 'warm', 'up', 'warmup', 'calentamiento',
  'picking', 'alternate', 'alternada', 'economy', 'sweep', 'hybrid', 'legato', 'tapping', 'bending', 'bends',
  'vibrato', 'slide', 'slides', 'string', 'skipping', 'pentatonic', 'pentatonica', 'box', 'caja', 'caged',
  'position', 'posicion', 'pos', 'finger', 'fingers', 'dedos', 'independence', 'independencia', 'speed',
  'velocidad', 'accuracy', 'precision', 'drill', 'pattern', 'patron', 'notes', 'notas', 'triplets', 'tresillos',
  'eighths', 'sixteenths', 'corcheas', 'semicorcheas', 'negras', 'quarter', 'subdivision', 'bpm',
]);

/** Numbers and ordinals: "1", "16ths", "3rd", "8va". */
const isNumberish = (w: string) => /^\d+[a-z]{0,3}$/.test(w);

/** True when a track name says something beyond generic words ("Riff 1", "Blues'en" don't). */
const isDistinctive = (track: string[]) =>
  track.some(w => !PART_WORDS.has(w) && !GENERIC_WORDS.has(w) && !isNumberish(w));

const BAD_ARTIST = /karaoke|tribute|backing track|made famous|in the style of|lullaby|rockabye|string quartet|8-bit|piano version|cover band/i;
const BAD_COLLECTION = /karaoke|tribute|soundtrack|\blive\b|en vivo|en directo|greatest hits|best of|collection/i;

function pick(title: string, results: ItunesTrack[]): ItunesTrack | null {
  const titleWords = new Set(words(title));
  let best: { r: ItunesTrack; score: number } | null = null;

  for (const r of results) {
    if (!r.trackName || !r.artistName || !r.artworkUrl100) continue;
    if (BAD_ARTIST.test(r.artistName) || BAD_ARTIST.test(r.trackName)) continue;

    const track = words(r.trackName);
    if (!track.length || !track.every(w => titleWords.has(w))) continue;

    const artist = words(r.artistName);
    const artistInTitle = artist.length > 0 && artist.every(w => titleWords.has(w));
    // Generic track names ("Riff 1", "Walk") only count when the title names the artist too.
    if (!isDistinctive(track) && !artistInTitle) continue;
    // A one short word track ("One", "Run") is too easy to hit by chance: need the artist too.
    if (track.join('').length < 4 && !artistInTitle) continue;

    // Prefer the artist named in the title, then studio albums, then plain versions over "(Edit)" / "(Remix)".
    const score = (artistInTitle ? 4 : 0)
      + (BAD_COLLECTION.test(r.collectionName ?? '') ? 0 : 2)
      + (/[([]/.test(r.trackName) ? 0 : 1);
    if (!best || score > best.score) best = { r, score };
  }
  return best?.r ?? null;
}

async function search(term: string): Promise<ItunesTrack[]> {
  const url = `${SEARCH_URL}?${new URLSearchParams({ term, media: 'music', entity: 'song', limit: '10' })}`;
  const res = await fetch(url, { next: { revalidate: 60 * 60 * 24 * 7 } });
  // 403/429 = rate limited (~20 requests/min). Throw so nobody saves "no cover" for a failed search.
  if (!res.ok) throw new Error(`iTunes search ${res.status}`);
  const json = await res.json() as { results?: ItunesTrack[] };
  return json.results ?? [];
}

/** null = nothing matched. Throws when the search itself failed (network, rate limit): try later. */
export async function findCover(title: string): Promise<CoverMatch | null> {
  const clean = title.trim().slice(0, 120);
  if (words(clean).length === 0) return null;

  const key = clean.toLowerCase();
  if (cache.has(key)) return cache.get(key)!;

  let result: CoverMatch | null = null;
  // 1) The title as written ("Metallica - Master of Puppets").
  // 2) Without part words, technique words and numbers ("Solo de Hotel California (parte 2)" → "hotel california").
  const core = words(clean).filter(w => !PART_WORDS.has(w) && !GENERIC_WORDS.has(w) && !isNumberish(w)).join(' ');
  const terms = [...new Set([clean, core].filter(Boolean))];

  for (const term of terms) {
    const hit = pick(clean, await search(term));
    if (hit) {
      const url = hit.artworkUrl100!.replace(/\/\d+x\d+bb\./, `/${ARTWORK_SIZE}x${ARTWORK_SIZE}bb.`);
      if (isCoverUrl(url)) result = { url, track: hit.trackName!, artist: hit.artistName! };
      break;
    }
  }

  // Only reached when every search answered: errors propagate and are never cached.
  cache.set(key, result);
  return result;
}
