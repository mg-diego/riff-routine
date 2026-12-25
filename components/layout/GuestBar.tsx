"use client";

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import styles from './GuestBar.module.css';

/** Always there for a guest: what they do lasts only if they create an account. */
export function GuestBar() {
  const t = useTranslations('GuestBar');
  return (
    <aside className={styles.bar} aria-label={t('label')}>
      <p className={styles.text}>{t('text')}</p>
      <Link href="/login?mode=signup" className={styles.link}>{t('cta')}</Link>
    </aside>
  );
}
