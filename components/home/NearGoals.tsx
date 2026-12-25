import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { NearGoal } from '@/lib/nearGoal';
import { cx } from '@/lib/cx';
import styles from './NearGoals.module.css';

interface Props {
  /** Nearest first. */
  items: NearGoal[];
  loading: boolean;
  className?: string;
}

const SHOWN = 3;

/** The exercises closest to their BPM goal, besides the one that leads today's session. */
export function NearGoals({ items, loading, className }: Props) {
  const t = useTranslations('HomePage');
  return (
    <section className={cx(styles.card, className)}>
      <h2 className={styles.title}>{t('kpis.almostThere')}</h2>
      {loading ? <p className={styles.empty}>—</p> : items.length === 0 ? <p className={styles.empty}>{t('kpis.nearEmpty')}</p> : (
        <ul className={styles.list}>
          {items.slice(0, SHOWN).map(i => (
            <li key={i.exerciseId}>
              <Link href={`/practice?id=${i.exerciseId}`} className={styles.item}>
                <span className={styles.name}>{i.title}</span>
                <span className={styles.figures}>
                  <span><strong>{i.bpm}</strong> BPM</span>
                  <span>{t('kpis.goal', { goal: i.goal })}</span>
                </span>
                <span className={styles.track} aria-hidden="true"><span className={styles.fill} style={{ width: `${i.pct}%` }} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
