// What counts as practice. Opening an exercise is not practising: the timer starts with the first
// real action (hooks/usePracticeSession), a few seconds are not saved, and a day only counts for
// the streak, the active days and the weekly goal from MIN_DAY_SECONDS on (the first one, always).

/** Practice shorter than this (seconds) is not saved. */
export const MIN_SAVED_SECONDS = 5;
/** Practice a day needs to count as a practised day. */
export const MIN_DAY_SECONDS = 120;
/** A session shorter than this is not what "pick up where you left off" goes back to. */
export const MIN_RESUME_SECONDS = 120;

export interface TimedSession { id?: string; started_at: string; total_duration_seconds: number | null }
export interface TimedLog { created_at: string; duration_seconds: number | null; session_id: string | null }

/** Local calendar day, YYYY-MM-DD. */
export function localDayKey(iso: string | Date): string {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * The days that count as practised. Time comes from the finished sessions, plus the logs outside
 * them (manual entries, or a session left without "Finish"). A log without a time (typed or
 * imported by hand, only with its tempo) counts its day: someone wrote it down on purpose.
 *
 * The very first session counts its day however short it was: the app has just called it done.
 * Only with `wholeHistory` (these are all the user's sessions), or the first one isn't known.
 */
export function practisedDays(sessions: TimedSession[], logs: TimedLog[] = [], { wholeHistory = false } = {}): Set<string> {
    const seconds = new Map<string, number>();
    const add = (day: string, s: number) => seconds.set(day, (seconds.get(day) ?? 0) + s);

    const finished = new Set<string>();
    for (const s of sessions) {
        if (s.total_duration_seconds == null) continue;
        if (s.id) finished.add(s.id);
        add(localDayKey(s.started_at), s.total_duration_seconds);
    }
    for (const l of logs) {
        if (l.session_id && finished.has(l.session_id)) continue;
        add(localDayKey(l.created_at), l.duration_seconds || (l.session_id ? 0 : MIN_DAY_SECONDS));
    }
    const days = new Set([...seconds].filter(([, s]) => s >= MIN_DAY_SECONDS).map(([day]) => day));
    if (wholeHistory) {
        const first = sessions
            .filter(s => (s.total_duration_seconds ?? 0) >= MIN_SAVED_SECONDS)
            .reduce<string | null>((a, s) => (a === null || Date.parse(s.started_at) < Date.parse(a) ? s.started_at : a), null);
        if (first) days.add(localDayKey(first));
    }
    return days;
}
