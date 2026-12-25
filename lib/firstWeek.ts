import type { Area } from '@/lib/taxonomy';
import { AREAS } from '@/lib/taxonomy';
import { buildPlan, planMinutes, scoreAll, type PlanCandidate, type PlanItem, type PlanSettings } from '@/lib/autoPlan';
import { withinLevel, type PracticeLevel } from '@/lib/playerLevel';
import type { PracticeFocus } from '@/lib/firstSession';

/**
 * The first week after the first session (docs/primera-experiencia.md, phase 2): the plan of
 * the day on the home, the weekly goal instead of the streak and one new thing per practice day.
 */

/** Days after sign-up during which the home leads with the plan of the day. */
export const FIRST_WEEK_DAYS = 7;
/** Plan length when the welcome question was skipped. */
export const DEFAULT_TODAY_MINUTES = 20;

export function isFirstWeek(createdAt: string | null | undefined, now = new Date()): boolean {
  if (!createdAt) return false;
  return now.getTime() - new Date(createdAt).getTime() < FIRST_WEEK_DAYS * 24 * 3600 * 1000;
}

// ── Plan of the day ─────────────────────────────────────────────────────────

/** What each welcome answer means in the library's areas. */
export const FOCUS_AREAS: Record<PracticeFocus, Area[]> = {
  technique: ['technique'],
  rhythm: ['rhythm'],
  theory: ['theory', 'creativity', 'ear'],
  songs: ['repertoire'],
};

export function focusAreas(focus: PracticeFocus[] | null | undefined): Area[] {
  const areas = new Set((focus ?? []).flatMap(f => FOCUS_AREAS[f] ?? []));
  return AREAS.filter(a => areas.has(a));
}

/**
 * The automatic plan, built from the areas they chose. A new library rarely has enough in one
 * area to fill the time: below 60 % of it, the plan uses every area instead. Catalog exercises
 * stay within their level (not answered: the easiest, levels 1 and 2).
 */
export function buildTodayPlan(library: PlanCandidate[], minutes: number, focus: PracticeFocus[] | null | undefined, level: PracticeLevel | null = null): PlanItem[] {
  const candidates = withinLevel(library, level ?? 'beginner');
  const base: Omit<PlanSettings, 'areas'> = { minutes, includeTools: true, warmup: minutes >= 20 };
  const chosen = focusAreas(focus);
  if (chosen.length) {
    const settings = { ...base, areas: chosen };
    const plan = buildPlan(scoreAll(candidates, settings), settings);
    if (planMinutes(plan) >= minutes * 0.6) return plan;
  }
  const all = { ...base, areas: [...AREAS] };
  return buildPlan(scoreAll(candidates, all), all);
}

// ── Weekly goal ─────────────────────────────────────────────────────────────

/** Monday 00:00, local time: the week starts from zero then. */
export function weekStart(now = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow);
  return d;
}

const localDay = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** For each day of this week (Monday first): whether a session was saved. */
export function weekDays(sessionStarts: string[], now = new Date()): boolean[] {
  const start = weekStart(now);
  const practised = new Set(sessionStarts.map(s => localDay(new Date(s))));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return practised.has(localDay(d));
  });
}

/** Seconds practised on each day of this week (Monday first). */
export function weekDaySeconds(sessions: { started_at: string; total_duration_seconds: number | null }[], now = new Date()): number[] {
  const start = weekStart(now);
  const out = Array(7).fill(0);
  for (const s of sessions) {
    const d = new Date(s.started_at);
    const i = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - start.getTime()) / 86_400_000 + 0.5);
    if (i >= 0 && i < 7) out[i] += s.total_duration_seconds || 0;
  }
  return out;
}

/**
 * Seconds practised last week up to this same moment (Monday to now minus seven days), so this
 * week is compared with an equal stretch rather than a whole week.
 */
export function lastWeekSoFarSeconds(sessions: { started_at: string; total_duration_seconds: number | null }[], now = new Date()): number {
  const from = weekStart(now); from.setDate(from.getDate() - 7);
  const to = new Date(now); to.setDate(to.getDate() - 7);
  return sessions
    .filter(s => { const t = new Date(s.started_at); return t >= from && t < to; })
    .reduce((a, s) => a + (s.total_duration_seconds || 0), 0);
}

/** Distinct days with a saved session, ever (from the sessions given). */
export function practiceDayCount(sessionStarts: string[]): number {
  return new Set(sessionStarts.map(s => localDay(new Date(s)))).size;
}

// ── One new thing per practice day ──────────────────────────────────────────

export type Discovery = 'focusTool' | 'ownScore' | 'ownRoutine';

/** After how many practice days each one shows (one at a time, in this order). */
const DISCOVERIES: { key: Discovery; afterDays: number }[] = [
  { key: 'focusTool', afterDays: 1 },
  { key: 'ownScore', afterDays: 2 },
  { key: 'ownRoutine', afterDays: 3 },
];

const SEEN_KEY = 'rr_discoveries_seen';

export function readSeenDiscoveries(): Set<Discovery> {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); }
}

export function markDiscoverySeen(key: Discovery): void {
  try {
    const seen = readSeenDiscoveries();
    seen.add(key);
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
  } catch { /* storage may be blocked */ }
}

/** The one to show: the first unlocked that hasn't been seen or done already. */
export function nextDiscovery(practiceDays: number, done: Partial<Record<Discovery, boolean>>, seen: Set<Discovery>): Discovery | null {
  return DISCOVERIES.find(d => practiceDays >= d.afterDays && !seen.has(d.key) && !done[d.key])?.key ?? null;
}

/**
 * The training activity that matches what they want to improve. `slug` is its catalog row
 * (null for the theory course, a page of its own).
 */
export function focusToolLink(focus: PracticeFocus[] | null | undefined): { href: string; key: 'speed' | 'rhythm' | 'theory' | 'audio'; slug: string | null } {
  const first = focus?.[0];
  if (first === 'rhythm') return { href: '/practice?mode=rhythm', key: 'rhythm', slug: 'rhythm' };
  if (first === 'theory') return { href: '/theory', key: 'theory', slug: null };
  if (first === 'songs') return { href: '/practice?mode=audio', key: 'audio', slug: 'audio' };
  return { href: '/practice?mode=speed', key: 'speed', slug: 'speed' };
}
