"use client";

import React from 'react';
import GuitarPlayer from '@/components/player/GuitarPlayer';
import { useTranslations } from 'next-intl';
import styles from './page.module.css';

export default function PracticePage() {
  const t = useTranslations('PracticePage');

  return (
    <div className={styles.titleStack} data-layout="wide">
      {/* A tool page: the player header names the exercise, so the page title is for screen readers only. */}
      <h1 className={styles.srOnly}>{t('title')}</h1>

      {/* Wrapper totalmente transparente, cediendo el control a GuitarPlayer */}
      <div className={styles.stack}>
        <GuitarPlayer />
      </div>
    </div>
  );
}