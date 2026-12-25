import { useTranslations } from 'next-intl';
import styles from './RoutineTimeline.module.css';

interface Props {
  items: { id: string; title: string; minutes: number }[];
}

/** How the routine's time is shared out: one stretch per exercise, as long as its minutes. */
export function RoutineTimeline({ items }: Props) {
  const t = useTranslations('RoutineTimeline');
  const timed = items.filter(i => i.minutes > 0);
  if (timed.length < 2) return null;
  return (
    <ol className={styles.bar} aria-label={t('label')}>
      {timed.map((item, i) => (
        <li key={item.id} className={styles.part} style={{ flexGrow: item.minutes }} title={t('part', { minutes: item.minutes, title: item.title })}>
          <span className={styles.stretch} style={{ '--ink': `${Math.round(100 - (70 * i) / (timed.length - 1))}%` } as React.CSSProperties} />
          <span className={styles.name}>{t('part', { minutes: item.minutes, title: item.title })}</span>
        </li>
      ))}
    </ol>
  );
}
