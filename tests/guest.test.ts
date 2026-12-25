import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { DEMO_EMAIL, isGuestUser } from '@/lib/demo';

const auth = vi.hoisted(() => ({
  getSession: vi.fn(), signInAnonymously: vi.fn(), signInWithPassword: vi.fn(),
  updateUser: vi.fn(), refreshSession: vi.fn(),
}));
const first = vi.hoisted(() => ({ findFirstExerciseId: vi.fn(), markOnboardingDone: vi.fn() }));
const trackSignupOnce = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase', () => ({ supabase: { auth } }));
vi.mock('@/lib/firstSession', () => first);
vi.mock('@/lib/track', () => ({ trackSignupOnce }));

import { finishUpgrade, signInAsGuest, upgradeGuest } from '@/lib/guest';

const signedInAs = (user: Partial<Session['user']> | null) =>
  auth.getSession.mockResolvedValue({ data: { session: user && { user } } });

beforeEach(() => {
  vi.resetAllMocks();
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  signedInAs(null);
  auth.signInAnonymously.mockResolvedValue({ error: null });
  auth.signInWithPassword.mockResolvedValue({ error: null });
  first.findFirstExerciseId.mockResolvedValue('riff');
});

describe('isGuestUser', () => {
  it('is an anonymous user or the shared demo, not an account', () => {
    expect(isGuestUser({ is_anonymous: true })).toBe(true);
    expect(isGuestUser({ email: DEMO_EMAIL, is_anonymous: false })).toBe(true);
    expect(isGuestUser({ email: 'me@example.com', is_anonymous: false })).toBe(false);
    expect(isGuestUser(null)).toBe(false);
  });
});

describe('signInAsGuest', () => {
  it('creates an account of their own and opens the first score', async () => {
    expect(await signInAsGuest('en')).toBe('/practice?id=riff&first=1');
    expect(auth.signInAnonymously).toHaveBeenCalledWith({ options: { data: { signup_locale: 'en' } } });
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(first.markOnboardingDone).toHaveBeenCalled();
  });

  it('goes home without the first score in the catalog', async () => {
    first.findFirstExerciseId.mockResolvedValue(null);
    expect(await signInAsGuest('es')).toBe('/home');
  });

  it('keeps whoever is already signed in', async () => {
    for (const user of [{ is_anonymous: true }, { email: 'me@example.com' }]) {
      signedInAs(user);
      expect(await signInAsGuest('es')).toBe('/home');
    }
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('moves someone still in the shared demo to an account of their own', async () => {
    signedInAs({ email: DEMO_EMAIL });
    expect(await signInAsGuest('es')).toBe('/practice?id=riff&first=1');
  });

  it('opens the shared demo only while anonymous sign-ins are off', async () => {
    auth.signInAnonymously.mockResolvedValue({ error: { code: 'anonymous_provider_disabled' } });
    expect(await signInAsGuest('es')).toBe('/home');
    expect(auth.signInWithPassword).toHaveBeenCalledTimes(1);

    auth.signInAnonymously.mockResolvedValue({ error: { code: 'over_request_rate_limit' } });
    expect(await signInAsGuest('es')).toBeNull();
    expect(auth.signInWithPassword).toHaveBeenCalledTimes(1);
  });
});

describe('from guest to account', () => {
  beforeEach(() => signedInAs({ id: 'g1', is_anonymous: true }));

  it('gives the same user an email and a password, and renews the token', async () => {
    auth.updateUser.mockResolvedValue({ data: { user: { is_anonymous: false } }, error: null });
    expect(await upgradeGuest('me@example.com', 'secret1', 'https://x/es/home')).toEqual({ error: null, confirmed: true });
    expect(auth.updateUser).toHaveBeenCalledWith({ email: 'me@example.com', password: 'secret1' }, { emailRedirectTo: 'https://x/es/home' });
    expect(auth.refreshSession).toHaveBeenCalled();
    finishUpgrade('g1');
    finishUpgrade('g1');
    expect(trackSignupOnce).toHaveBeenCalledTimes(1);
  });

  it('is still a guest until the email is confirmed', async () => {
    auth.updateUser.mockResolvedValue({ data: { user: { is_anonymous: true } }, error: null });
    expect((await upgradeGuest('me@example.com', 'secret1', '')).confirmed).toBe(false);
    expect(auth.refreshSession).not.toHaveBeenCalled();
  });

  it("doesn't count a sign-up when they log in to another account instead", async () => {
    auth.updateUser.mockResolvedValue({ data: { user: null }, error: { code: 'email_exists' } });
    await upgradeGuest('me@example.com', 'secret1', '');
    finishUpgrade('someone-else');
    expect(trackSignupOnce).not.toHaveBeenCalled();
  });
});
