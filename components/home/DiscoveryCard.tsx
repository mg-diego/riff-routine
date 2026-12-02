"use client";

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { focusToolLink, markDiscoverySeen, type Discovery } from '@/lib/firstWeek';
import type { PracticeFocus } from '@/lib/firstSession';
import { cx } from '@/lib/cx';
import styles from './DiscoveryCard.module.css';

interface Props {
  discovery: Discovery;
  focus: PracticeFocus[] | null;
  onDone: () => void;
  className?: string;
}

/** One new thing per practice day, in the free-practice slot of the home (phase 2). */
export function DiscoveryCard({ discovery, focus, onDone, className }: Props) {
  const t = useTranslations('Discovery');
  const tool = focusToolLink(focus);

  const href = discovery === 'focusTool' ? tool.href
    : discovery === 'ownScore' ? '/library/new'
    : '/routines/new';
  const title = discovery === 'focusTool' ? t(`focusTool.${tool.key}.title`) : t(`${discovery}.title`);
  const text = discovery === 'focusTool' ? t(`focusTool.${tool.key}.text`) : t(`${discovery}.text`);
  const cta = discovery === 'focusTool' ? t(`focusTool.${tool.key}.cta`) : t(`${discovery}.cta`);

  const dismiss = () => { markDiscoverySeen(discovery); onDone(); };

  return (
    <section className={cx(styles.card, className)}>
      <div>
        <p className={styles.eyebrow}>{t('eyebrow')}</p>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.text}>{text}</p>
      </div>
      <div className={styles.actions}>
        {/* The tools read their mode on mount: a full navigation, not a client push */}
        {discovery === 'focusTool' && tool.href.startsWith('/practice')
          ? <a href={tool.href} className={styles.secondary} onClick={() => markDiscoverySeen(discovery)}>{cta}</a>
          : <Link href={href} className={styles.secondary} onClick={() => markDiscoverySeen(discovery)}>{cta}</Link>}
        <button type="button" className={styles.text2} onClick={dismiss}>{t('later')}</button>
      </div>
    </section>
  );
}
