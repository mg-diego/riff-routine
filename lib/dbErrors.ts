/** Postgres unique_violation. */
export const UNIQUE_VIOLATION = '23505';

/** A table doesn't exist yet (its migration in supabase/migrations hasn't been applied). */
export const isMissingTableError = (err: unknown) =>
    ['42P01', 'PGRST205'].includes((err as { code?: string })?.code ?? '');

/** A column doesn't exist yet (its migration hasn't been applied): Postgres or PostgREST's schema cache. */
export const isMissingColumnError = (err: unknown) =>
    ['42703', 'PGRST204'].includes((err as { code?: string })?.code ?? '');
