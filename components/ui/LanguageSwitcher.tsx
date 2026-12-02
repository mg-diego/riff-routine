"use client";

import { usePathname } from 'next/navigation';
import { useLocale } from 'next-intl';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import styles from './LanguageSwitcher.module.css';

export function LanguageSwitcher() {
    const pathname = usePathname();
    const locale = useLocale();
    const [isPending, setPending] = useState(false);

    const switchLanguage = async () => {
        const newLocale = locale === 'es' ? 'en' : 'es';
        setPending(true);

        // Signed in, the profile's language wins on every page (useLanguageSync): change it too,
        // or the switch bounces straight back. The shared demo account keeps its own.
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
                await supabase.from('profiles').update({ language: newLocale })
                    .eq('id', session.user.id).eq('is_demo', false);
            }
        } catch { /* switch the page anyway */ }

        const newPath = pathname.startsWith(`/${locale}`)
            ? pathname.replace(`/${locale}`, `/${newLocale}`)
            : `/${newLocale}${pathname}`;
        window.location.href = newPath + window.location.search;
    };

    return (
        <button
            onClick={switchLanguage}
            disabled={isPending}
            className={styles.button} style={{ cursor: isPending ? "not-allowed" : "pointer", opacity: isPending ? 0.5 : 1 }}
        >
            {isPending ? '...' : locale === 'es' ? 'EN' : 'ES'}
        </button>
    );
}
