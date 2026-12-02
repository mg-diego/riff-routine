import type { AuthError } from '@supabase/supabase-js';

// Supabase answers in English; these codes have their own text in LoginPage.errors.
const AUTH_ERROR_KEYS = [
  'invalid_credentials', 'email_not_confirmed', 'user_already_exists', 'weak_password',
  'email_address_invalid', 'over_email_send_rate_limit', 'over_request_rate_limit', 'signup_disabled',
  'same_password',
] as const;
const AUTH_ERROR_ALIASES: Record<string, (typeof AUTH_ERROR_KEYS)[number]> = { email_exists: 'user_already_exists' };

export type AuthErrorKey = (typeof AUTH_ERROR_KEYS)[number] | 'unknown';

/** The LoginPage.errors key for a Supabase auth error. */
export function authErrorKey(error: AuthError): AuthErrorKey {
  const code = AUTH_ERROR_ALIASES[error.code ?? ''] ?? error.code;
  const known = AUTH_ERROR_KEYS.find(k => k === code);
  if (known) return known;
  if (/password/i.test(error.message)) return 'weak_password';
  return 'unknown';
}
