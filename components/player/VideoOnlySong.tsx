"use client";

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { DEFAULT_PARAMS } from '@/hooks/useAudioPlayer';
import { useYouTubeSource } from '@/hooks/useYouTubeSource';
import styles from './AudioOnlySong.module.css';

/** The speeds YouTube's player keeps the pitch at. */
const SPEEDS = [50, 75, 100];

/** A song with only its YouTube video: play along to it, slower if needed. */
export function VideoOnlySong({ videoId }: { videoId: string }) {
    const t = useTranslations('AudioOnlySong');
    const host = useRef<HTMLDivElement>(null);
    const [speed, setSpeed] = useState(100);
    const playRef = useRef<() => void>(() => { });
    const player = useYouTubeSource(host, videoId, true, () => playRef.current());
    // The video's own play button works too: it starts the same playback.
    useEffect(() => { playRef.current = player.play; }, [player.play]);

    return (
        <div className={styles.video}>
            <div ref={host} className={styles.frame} />
            {player.unavailable ? <p className={styles.text}>{t('unavailable')}</p> : (
                <div className={styles.controls}>
                    <button type="button" className={styles.play} disabled={player.status !== 'ready'} onClick={player.playing ? player.pause : player.play}>
                        {player.playing ? t('pause') : t('play')}
                    </button>
                    <span className={styles.speeds} role="group" aria-label={t('speed')}>
                        {SPEEDS.map(pct => (
                            <button key={pct} type="button" aria-pressed={speed === pct} className={styles.speed}
                                onClick={() => { setSpeed(pct); player.setParams({ ...DEFAULT_PARAMS, tempo: pct / 100 }); }}>{pct} %</button>
                        ))}
                    </span>
                </div>
            )}
        </div>
    );
}
