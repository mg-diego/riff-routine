"use client";

import React, { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { findCover } from '@/app/actions/covers';
import type { CoverMatch } from '@/lib/covers';
import type { Area } from '@/lib/taxonomy';
import { ExerciseThumb } from './ExerciseThumb';
import styles from './CoverPicker.module.css';

interface CoverPickerProps {
  title: string;
  area: Area;
  /** null = not looked up yet, '' = none (removed / not found), url = cover. */
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  /** The cover in large, next to the exercise's name. */
  heading?: string;
}

const DEBOUNCE_MS = 700;

/**
 * Album cover: looked up from the title as the user
 * types; they can remove it or search again. Never asks them to pick an image.
 */
export function CoverPicker({ title, area, value, onChange, disabled, heading }: CoverPickerProps) {
  const t = useTranslations('ExerciseForm.cover');
  const [dismissed, setDismissed] = useState(false);
  const [searching, setSearching] = useState(false);
  const [match, setMatch] = useState<CoverMatch | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [failed, setFailed] = useState(false);
  // An exercise that already has a decision keeps it until its title changes.
  const lastSearched = useRef(value !== null ? title.trim() : '');
  const requestId = useRef(0);

  const run = async (term: string) => {
    const id = ++requestId.current;
    lastSearched.current = term;
    setSearching(true);
    const found = await findCover(term).catch(() => undefined);
    if (id !== requestId.current) return; // a newer search started
    setSearching(false);
    if (found === undefined) {
      // The search failed (network / rate limit): keep the current value and let them retry.
      lastSearched.current = '';
      setFailed(true);
      return;
    }
    setFailed(false);
    setMatch(found);
    setNotFound(!found);
    onChange(found?.url ?? '');
  };

  useEffect(() => {
    const term = title.trim();
    if (disabled || dismissed || !term || term === lastSearched.current) return;
    const timer = setTimeout(() => run(term), DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, dismissed, disabled]);

  const remove = () => {
    requestId.current++;
    setSearching(false);
    setDismissed(true);
    setMatch(null);
    setNotFound(false);
    onChange('');
  };

  const searchAgain = () => {
    setDismissed(false);
    const term = title.trim();
    if (term) run(term);
  };

  const hasCover = !!value;
  const status = searching ? t('searching')
    : failed && !hasCover ? t('error')
    : match ? t('found', { track: match.track, artist: match.artist })
    : hasCover ? t('current')
    : value === '' ? (notFound ? t('notFound') : t('none'))
    : t('hint');

  if (heading !== undefined) {
    return (
      <div className={styles.large}>
        <ExerciseThumb key={value ?? ''} area={area} coverUrl={value} label={t('label')} size="xl" className={styles.largeCover} />
        <div className={styles.body}>
          <span className={styles.heading}>{heading}</span>
          <span className={styles.status} aria-live="polite">{hasCover && !searching ? t('foundByName') : status}</span>
          <button type="button" onClick={hasCover ? remove : searchAgain} disabled={!hasCover && (searching || !title.trim())} className={styles.quiet}>
            {hasCover ? t('removeCover') : t('search')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.picker}>
      <ExerciseThumb key={value ?? ""} area={area} coverUrl={value} label={t('label')} size="xl" />
      <div className={styles.body}>
        <span className={styles.label}>{t('label')}</span>
        <span className={styles.status} aria-live="polite">{status}</span>
      </div>
      {!disabled && (hasCover ? (
        <button type="button" onClick={remove} className={styles.action}>{t('remove')}</button>
      ) : (
        <button type="button" onClick={searchAgain} disabled={searching || !title.trim()} className={styles.action}>{t('search')}</button>
      ))}
    </div>
  );
}
