import { beforeEach, describe, expect, it, vi } from 'vitest';

const { insert } = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: { from: () => ({ insert }) } }));

import { insertPracticeLog } from '@/lib/practiceLogs';

describe('insertPracticeLog', () => {
    const row = { exercise_id: 'e', duration_seconds: 60 };
    beforeEach(() => insert.mockReset());

    it('writes the detail with the log', async () => {
        insert.mockResolvedValue({ error: null });
        await insertPracticeLog(row, { per_beat: 4 });
        expect(insert.mock.calls).toEqual([[{ ...row, per_beat: 4 }]]);
    });

    it('saves the practice without the detail when its columns do not exist yet', async () => {
        insert.mockResolvedValueOnce({ error: { code: 'PGRST204' } }).mockResolvedValueOnce({ error: null });
        await insertPracticeLog(row, { per_beat: 4 });
        expect(insert.mock.calls[1]).toEqual([row]);
    });

    it('does not hide any other error', async () => {
        const error = { code: '42501' };
        insert.mockResolvedValue({ error });
        await expect(insertPracticeLog(row, { per_beat: 4 })).rejects.toBe(error);
        expect(insert).toHaveBeenCalledTimes(1);
    });
});
