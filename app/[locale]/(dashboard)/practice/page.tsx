"use client";

import React from 'react';
import { useSearchParams } from 'next/navigation';
import GuitarPlayer from '@/components/player/GuitarPlayer';
import { useTranslations } from 'next-intl';
import styles from './page.module.css';

export default function PracticePage() {
  const t = useTranslations('PracticePage');
  // The player reads what to open (?id, ?routine, ?mode…) once, when it mounts. Going to another
  // practice URL from here (the sidebar's Practicar, a link to another exercise) keeps this page
  // mounted, so the query is the player's key: a new one starts a fresh player.
  const searchKey = useSearchParams().toString();

  return (
    <div className={styles.titleStack} data-layout="wide">
      {/* A tool page: the player header names the exercise, so the page title is for screen readers only. */}
      <h1 className={styles.srOnly}>{t('title')}</h1>

      {/* Wrapper totalmente transparente, cediendo el control a GuitarPlayer */}
      <div className={styles.stack}>
        <GuitarPlayer key={searchKey} />
      </div>
    </div>
  );
}