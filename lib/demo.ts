// The shared demo account ("Try as a guest"). What it can't do is enforced in the database
// (supabase/migrations/20261213_demo_guard.sql); the checks in the UI only keep a guest from
// reaching screens that would do nothing for them.
export const DEMO_EMAIL = 'demo@riffroutine.com';

export const isDemoEmail = (email: string | null | undefined) => email === DEMO_EMAIL;
