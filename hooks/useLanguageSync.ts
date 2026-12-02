"use client";

import { useEffect } from 'react';
import { useLocale } from 'next-intl';
import { useRouter, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { locales } from '@/i18n/config';

/** user_metadata key: the locale of the page the user signed up on (set by the login page). */
export const SIGNUP_LOCALE_KEY = 'signup_locale';

/** OAuth sign-ups carry no metadata: the page's locale waits in the browser instead. */
const PENDING_LOCALE_KEY = 'rr_signup_locale';
/** Only an account this recent takes it (a Google log-in of an older account keeps its language). */
const NEW_ACCOUNT_MS = 15 * 60 * 1000;

export function rememberSignupLocale(locale: string): void {
  try { localStorage.setItem(PENDING_LOCALE_KEY, locale); } catch { /* storage may be blocked */ }
}

function takePendingLocale(createdAt: string | undefined): string | null {
  try {
    const value = localStorage.getItem(PENDING_LOCALE_KEY);
    if (!value) return null;
    localStorage.removeItem(PENDING_LOCALE_KEY);
    const isNew = !!createdAt && Date.now() - new Date(createdAt).getTime() < NEW_ACCOUNT_MS;
    return isNew ? value : null;
  } catch { return null; }
}

export function useLanguageSync() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let isMounted = true;

    const syncLanguage = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !isMounted) return;

      // A new profile starts with the database's default language. The first time, use the
      // language they signed up in instead, then drop the key so later choices stick.
      const fromMetadata = user.user_metadata?.[SIGNUP_LOCALE_KEY];
      const signupLocale = typeof fromMetadata === 'string' ? fromMetadata : takePendingLocale(user.created_at);
      if (signupLocale && (locales as readonly string[]).includes(signupLocale)) {
        await supabase.from('profiles').update({ language: signupLocale }).eq('id', user.id);
        if (typeof fromMetadata === 'string') await supabase.auth.updateUser({ data: { [SIGNUP_LOCALE_KEY]: null } });
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('language, is_demo')
        .eq('id', user.id)
        .single();

      // The demo account is shared: each visitor stays in the language of the page they came from
      if (profile?.is_demo) return;

      if (profile?.language && profile.language !== locale && isMounted) {
        // keep the query string (e.g. /practice?mode=scales) when switching locale
        const newPath = pathname.replace(`/${locale}`, `/${profile.language}`) + window.location.search;
        router.replace(newPath);
      }
    };

    syncLanguage();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' && isMounted) {
        syncLanguage();
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [locale, pathname, router]);
}