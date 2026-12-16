"use client";

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { getExerciseAudio, type ExerciseAudio } from '@/lib/exerciseAudio';
import { AudioPlayerPanel } from './panels/AudioPlayerPanel';
import styles from './AudioOnlySong.module.css';

/**
 * A song of the library with no tab yet (made from Training > Repertoire with "Save as song"):
 * its recording opens in the full audio tool. With no recording linked, `fallback` (the usual
 * "no score" screen). A YouTube-only song asks for the tab, since the video plays with it.
 */
export function AudioOnlySong({ exerciseId, fallback }: { exerciseId: string; fallback: ReactNode }) {
    const t = useTranslations('AudioOnlySong');
    const [link, setLink] = useState<ExerciseAudio | null | undefined>(undefined);

    useEffect(() => {
        let alive = true;
        getExerciseAudio(exerciseId)
            .then(found => { if (alive) setLink(found); })
            .catch(() => { if (alive) setLink(null); });
        return () => { alive = false; };
    }, [exerciseId]);

    if (link === undefined) return null;
    if (!link) return <>{fallback}</>;

    const addTab = (
        <Link href={`/library/${exerciseId}`} className={styles.addTab}>{t('addTab')}</Link>
    );

    if (link.source === 'youtube') {
        return (
            <div className={styles.box}>
                <p className={styles.text}>{t('youtube')}</p>
                {addTab}
            </div>
        );
    }

    return (
        <div className={styles.stack}>
            <div className={styles.banner}>
                <p className={styles.text}>{t('hint')}</p>
                {addTab}
            </div>
            <AudioPlayerPanel exerciseId={exerciseId} />
        </div>
    );
}
