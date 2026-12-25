import type { User } from '@supabase/supabase-js';

// Guests ("Explore as guest", lib/guest.ts) get an anonymous account of their own. The shared demo
// account is only what's left while anonymous sign-ins are off in Supabase. What each can't do is
// enforced in the database (20261213_demo_guard.sql, 20261225_guest_accounts.sql); the checks in the
// UI only keep a guest from reaching screens that would do nothing for them.
export const DEMO_EMAIL = 'demo@riffroutine.com';

export const isDemoEmail = (email: string | null | undefined) => email === DEMO_EMAIL;

type SignedInUser = Pick<User, 'email' | 'is_anonymous'>;

/** Trying the app without an account: an anonymous user or the shared demo. */
export const isGuestUser = (user: SignedInUser | null | undefined) =>
  !!user && (user.is_anonymous === true || isDemoEmail(user.email));
