import { supabase } from '@/lib/supabase';
import { isMissingTableError } from '@/lib/dbErrors';

/** Set when app_events doesn't exist yet (migration not run): stop asking until a reload. */
let tableMissing = false;

/**
 * Product events (app_events, migration 20261209_first_session.sql): the funnel from
 * sign-up to the first evaluated pass and the first week. Fire and forget: a missing
 * table or a network error never gets in the user's way.
 */
export type TrackEvent =
  | 'signup' | 'welcome_answered' | 'welcome_skipped'
  | 'first_play' | 'sound_ready' | 'first_pass' | 'first_session_done'
  | 'session_saved';

export function track(name: TrackEvent, props: Record<string, unknown> = {}): void {
  if (tableMissing) return;
  void (async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const { error } = await supabase.from('app_events').insert({ name, props });
      if (error && isMissingTableError(error)) tableMissing = true;
    } catch { /* measuring must never break the app */ }
  })();
}

// ── Where a visitor came from (first landing visit), sent with the sign-up event ──

const ORIGIN_KEY = 'rr_origin';
const SIGNUP_METHOD_KEY = 'rr_signup_method';

export interface VisitOrigin {
  utm_source?: string; utm_medium?: string; utm_campaign?: string; utm_content?: string; utm_term?: string;
  referrer?: string;
  landing_at: string;
}

/** On the landing: keep the first visit's UTM parameters and referrer (first touch wins). */
export function captureOrigin(): void {
  try {
    if (localStorage.getItem(ORIGIN_KEY)) return;
    const params = new URLSearchParams(window.location.search);
    const origin: VisitOrigin = { landing_at: new Date().toISOString() };
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const) {
      const value = params.get(key);
      if (value) origin[key] = value.slice(0, 120);
    }
    // Only other sites: moving around our own pages says nothing about the channel.
    if (document.referrer && new URL(document.referrer).host !== window.location.host) {
      origin.referrer = new URL(document.referrer).host;
    }
    localStorage.setItem(ORIGIN_KEY, JSON.stringify(origin));
  } catch { /* storage may be blocked */ }
}

export function readOrigin(): VisitOrigin | null {
  try { return JSON.parse(localStorage.getItem(ORIGIN_KEY) || 'null'); } catch { return null; }
}

export function rememberSignupMethod(method: 'email' | 'google'): void {
  try { localStorage.setItem(SIGNUP_METHOD_KEY, method); } catch { /* storage may be blocked */ }
}

export function readSignupMethod(): string | null {
  try { return localStorage.getItem(SIGNUP_METHOD_KEY); } catch { return null; }
}

/** Once per user: the sign-up event, with the origin of their first visit. */
export async function trackSignupOnce(): Promise<void> {
  if (tableMissing) return;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const { data, error } = await supabase.from('app_events').select('id').eq('name', 'signup').limit(1);
    if (error && isMissingTableError(error)) tableMissing = true;
    if (error || (data && data.length > 0)) return;
    track('signup', { ...readOrigin(), method: readSignupMethod() ?? 'email' });
  } catch { /* measuring must never break the app */ }
}
