import { afterEach, describe, expect, it, vi } from 'vitest';
import { signInAsGuest } from '@/lib/guest';
import { supabase } from '@/lib/supabase';

describe('signInAsGuest', () => {
    afterEach(() => { vi.restoreAllMocks(); });
    const answer = (error: unknown) =>
        vi.spyOn(supabase.auth, 'signInWithPassword').mockResolvedValue({ data: {}, error } as never);

    it('says where to go, or null without a session', async () => {
        answer(null);
        expect(await signInAsGuest('es')).toBe('/home');
        answer(new Error('invalid'));
        expect(await signInAsGuest('es')).toBeNull();
    });
    it('does not throw without a connection', async () => {
        vi.spyOn(supabase.auth, 'signInWithPassword').mockRejectedValue(new TypeError('Failed to fetch'));
        expect(await signInAsGuest('es')).toBeNull();
    });
});
