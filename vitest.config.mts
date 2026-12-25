import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Practice days are local calendar days: a fixed zone gives the same result on every machine.
process.env.TZ = 'Europe/Madrid';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    include: ['tests/**/*.test.ts'],
    // lib/supabase.ts builds its client on import; these values point nowhere on purpose.
    env: {
      NEXT_PUBLIC_SUPABASE_URL: 'http://supabase.invalid',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: 'test-key',
    },
  },
});
