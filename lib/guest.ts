import { supabase } from '@/lib/supabase';
import { DEMO_EMAIL, isDemoEmail } from '@/lib/demo';
import { findFirstExerciseId, markOnboardingDone } from '@/lib/firstSession';
import { SIGNUP_LOCALE_KEY } from '@/lib/signupLocale';
import { trackSignupOnce } from '@/lib/track';

/** The guest who asked for an account, until it's theirs (the email may take a while to confirm). */
const UPGRADE_KEY = 'rr_guest_upgrade';

/**
 * "Try it without an account": an anonymous user with its own empty account, so nothing a guest
 * does reaches another one, straight into the first score. Returns where to go (without the
 * locale), or null when guests can't get in right now.
 */
export async function signInAsGuest(locale: string): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  // Already in, as a guest or with an account: never swap it for a new empty one
  if (session && !isDemoEmail(session.user.email)) return '/home';

  const { error } = await supabase.auth.signInAnonymously({ options: { data: { [SIGNUP_LOCALE_KEY]: locale } } });
  if (error) {
    // Anonymous sign-ins still off in Supabase: the shared demo, as before
    if (error.code !== 'anonymous_provider_disabled') return null;
    const demo = await supabase.auth.signInWithPassword({ email: DEMO_EMAIL, password: 'demo1234' });
    return demo.error ? null : '/home';
  }

  // No questions first: the home would send a new account to /welcome
  await markOnboardingDone();
  const id = await findFirstExerciseId();
  return id ? `/practice?id=${id}&first=1` : '/home';
}

/**
 * The guest's own user gets an email and a password, so everything they practised stays.
 * (signUp() would create another user and leave it behind.) `confirmed` is false while the
 * address waits for its confirmation email; until then they carry on as a guest.
 */
export async function upgradeGuest(email: string, password: string, redirectTo: string) {
  await rememberUpgrade();
  const { data, error } = await supabase.auth.updateUser({ email, password }, { emailRedirectTo: redirectTo });
  if (error) return { error, confirmed: false };
  const confirmed = data.user.is_anonymous === false;
  // The token in hand still says "anonymous" until it's renewed
  if (confirmed) await supabase.auth.refreshSession();
  return { error: null, confirmed };
}

export async function rememberUpgrade(): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;
  try { localStorage.setItem(UPGRADE_KEY, session.user.id); } catch { /* storage may be blocked */ }
}

/** Signed in with an account: if it's the one that guest asked for, count the sign-up now (guests skip /welcome, where the others are). */
export function finishUpgrade(userId: string): void {
  try {
    const guestId = localStorage.getItem(UPGRADE_KEY);
    if (!guestId) return;
    localStorage.removeItem(UPGRADE_KEY);
    // They logged in to another account instead: nobody signed up
    if (guestId !== userId) return;
  } catch { return; }
  void trackSignupOnce();
}
