"use client";

import { BackingTracksLibrary } from '@/components/backing-tracks/BackingTracksLibrary';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import styles from './page.module.css';

const NEW_TRACK_URL = '/practice?mode=improvisation&trackId=new';

export default function BackingTracksPage() {
    const t = useTranslations('ImprovPanel');
    const router = useRouter();

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <div>
                    <h1 className="page-title">{t('libraryTitle')}</h1>
                    <p className="page-subtitle">{t('librarySubtitle')}</p>
                </div>

                <button type="button" onClick={() => router.push(NEW_TRACK_URL)} className={styles.newTrackButton}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                    {t('newTrack')}
                </button>
            </header>

            <BackingTracksLibrary
                onNewTrack={() => router.push(NEW_TRACK_URL)}
                onPlayTrack={(track) => router.push(`/practice?mode=improvisation&trackId=${track.id}`)}
            />
        </div>
    );
}
