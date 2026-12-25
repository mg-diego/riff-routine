// "Try without an account": the one way in as a guest, shared by the landing and the login page.
import { DEMO_EMAIL } from './demo';
import { supabase } from './supabase';

/**
 * Starts a guest session. Returns the path to open next (without the locale), or null if it
 * couldn't get in: the caller shows the error. `locale` is the language the visitor is reading.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the demo account is the same in every language
export async function signInAsGuest(locale: string): Promise<string | null> {
  try {
    const { error } = await supabase.auth.signInWithPassword({ email: DEMO_EMAIL, password: 'demo1234' });
    return error ? null : '/home';
  } catch {
    return null;
  }
}
