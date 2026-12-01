// Writes to practice_logs that carry a tempo tool's detail (per_beat, rhythm_level).
// Those two columns come from supabase/migrations/20261206_practice_log_detail.sql: until it
// is applied the write is retried without them, so practice is never lost over a detail.

import { supabase } from '@/lib/supabase';
import { isMissingColumnError } from '@/lib/dbErrors';
import type { PracticeLogDetail } from '@/lib/types';

/** Only the detail fields that were given (an empty object writes nothing extra). */
function detailFields(detail?: PracticeLogDetail | null): PracticeLogDetail {
    const out: PracticeLogDetail = {};
    if (detail?.per_beat !== undefined) out.per_beat = detail.per_beat;
    if (detail?.rhythm_level !== undefined) out.rhythm_level = detail.rhythm_level;
    return out;
}

async function withDetailFallback(
    write: (extra: PracticeLogDetail) => PromiseLike<{ error: unknown }>,
    detail?: PracticeLogDetail | null,
): Promise<void> {
    const extra = detailFields(detail);
    let { error } = await write(extra);
    if (error && Object.keys(extra).length && isMissingColumnError(error)) ({ error } = await write({}));
    if (error) throw error;
}

export async function insertPracticeLog(row: Record<string, unknown>, detail?: PracticeLogDetail | null) {
    await withDetailFallback(extra => supabase.from('practice_logs').insert({ ...row, ...extra }), detail);
}

export async function updatePracticeLog(id: string, fields: Record<string, unknown>, detail?: PracticeLogDetail | null) {
    await withDetailFallback(extra => supabase.from('practice_logs').update({ ...fields, ...extra }).eq('id', id), detail);
}
