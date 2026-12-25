"use client";

import { useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { getExerciseAudio, type ExerciseAudio } from '@/lib/exerciseAudio';
import type { Exercise } from '@/lib/types';
import { AttachMaterial } from '@/components/library/AttachMaterial';
import { AudioPlayerPanel } from './panels/AudioPlayerPanel';
import { VideoOnlySong } from './VideoOnlySong';
import styles from './AudioOnlySong.module.css';

/**
 * A song of the library with no tab yet (made from Training > Repertoire with "Save as song"):
 * its recording opens in the full audio tool, or its YouTube video to play along to. With no
 * recording linked, `fallback` (the metronome and the notes).
 */
export function AudioOnlySong({ exerciseId, fallback, onScore }: { exerciseId: string; fallback: ReactNode; onScore: (exercise: Exercise) => void }) {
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

    return (
        <div className={styles.stack}>
            <div className={styles.banner}>
                <p className={styles.text}>{t(link.source === 'youtube' ? 'youtube' : 'hint')}</p>
                <AttachMaterial exerciseId={exerciseId} onScore={onScore} />
            </div>
            {link.source === 'youtube'
                ? link.video_id && <VideoOnlySong videoId={link.video_id} />
                : <AudioPlayerPanel exerciseId={exerciseId} />}
        </div>
    );
}
