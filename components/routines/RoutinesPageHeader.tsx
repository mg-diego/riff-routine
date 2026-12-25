"use client";

import { useTranslations } from 'next-intl';
import ui from '@/components/ui/ui.module.css';
import styles from './RoutinesPageHeader.module.css';

interface RoutinesPageHeaderProps {
  count: number;
  loading: boolean;
  canCreateRoutine: boolean;
  onCreateClick: () => void;
}

export function RoutinesPageHeader({ count, loading, canCreateRoutine, onCreateClick }: RoutinesPageHeaderProps) {
  const t = useTranslations('RoutinesPageHeader');

  return (
    <div className={styles.titleRow}>
      <div>
        <h1 className="page-title">{t('title')}</h1>
        <p className="page-subtitle">{loading ? t('loading') : t('routineCount', { count })}</p>
      </div>
      {/* Secondary: the page's main action is the day's plan */}
      <button type="button" onClick={onCreateClick} className={ui.pillSecondary}>
        {!canCreateRoutine && (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        )}
        {t('newRoutine')}
      </button>
    </div>
  );
}
