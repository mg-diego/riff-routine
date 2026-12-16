"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ToolInfoButton, ToolInfoPanel, useToolInfo } from './ToolHeader';
import { cx } from '@/lib/cx';
import { useAudioPlayer, MAX_DURATION_S } from '@/hooks/useAudioPlayer';
import { clock, useAudioPractice, type SavedState } from '@/hooks/useAudioPractice';
import {
    audioFileId, forgetAudio, listRecentAudio, openRecentAudio, rememberAudio, saveAudioState,
    type StoredAudioMeta,
} from '@/lib/audioLibrary';
import {
    CLOUD_MAX_BYTES, CLOUD_MAX_TRACKS, CloudSaveError, deleteCloudTrack, listCloudTracks, openCloudTrack,
    saveCloudTrack, updateCloudState, type CloudError, type CloudTrack,
} from '@/lib/audioCloud';
import { supabase } from '@/lib/supabase';
import { fetchSubscriptionTier, isFreeTier } from '@/lib/subscription';
import { BecomeProModal } from '@/components/ui/BecomeProModal';
import { PracticeControls } from './audio/PracticeControls';
import Link from 'next/link';
import { useExerciseActions } from '@/hooks/useExerciseActions';
import {
    attachExerciseAudio, findSongForFile, getExerciseAudio, saveExerciseAudio,
} from '@/lib/exerciseAudio';
import styles from './AudioPlayerPanel.module.css';

const ACCEPT = 'audio/*,video/mp4,video/webm,.mp3,.m4a,.aac,.wav,.ogg,.oga,.flac,.opus,.webm';

type CloudStatus = 'idle' | 'uploading' | 'syncing' | 'saved' | 'error';

/**
 * Practise over the original recording: load an MP3 (it stays in this browser), slow it down
 * without changing the pitch, change the pitch without changing the speed, loop a passage
 * (optionally speeding up a little on each repeat), mark the sections of the song.
 *
 * It is also the quick way into a song: "Save as song" makes the recording an exercise of the
 * library (a song with audio only), to which a tab can be added later (docs/cancion-con-audio.md).
 * With `exerciseId` it is that audio-only song opened in the player: its recording loads on its own.
 */
export function AudioPlayerPanel({ exerciseId = null }: { exerciseId?: string | null } = {}) {
    const t = useTranslations('AudioPractice');
    // How to use the player (seeking, loops, keys, where the file lives): first visit, then behind ⓘ.
    const info = useToolInfo('audio');
    const player = useAudioPlayer();
    const { track, playing, status } = player;


    const [fileId, setFileId] = useState<string | null>(null);
    const [recent, setRecent] = useState<StoredAudioMeta[]>([]);
    const [dragOver, setDragOver] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const practice = useAudioPractice(player);

    /** The song of the library this recording belongs to (made here, or opened as one). */
    const [song, setSong] = useState<{ exerciseId: string; title: string; hasTab: boolean } | null>(null);
    const [songSaving, setSongSaving] = useState(false);
    const [songError, setSongError] = useState(false);
    /** Audio-only song whose file isn't on this device: its name, to ask for it. */
    const [missingName, setMissingName] = useState<string | null>(null);
    const { createCustomExercise } = useExerciseActions();

    // Pro: the recording and its state saved in the account (lib/audioCloud.ts).
    const [isPro, setIsPro] = useState(false);
    /** null = the migration isn't applied yet. */
    const [cloudTracks, setCloudTracks] = useState<CloudTrack[] | null>([]);
    const [cloudId, setCloudId] = useState<string | null>(null);
    const [cloudStatus, setCloudStatus] = useState<CloudStatus>('idle');
    const [cloudError, setCloudError] = useState<CloudError | null>(null);
    const [showPro, setShowPro] = useState(false);
    /** The file on screen, to upload it. */
    const fileRef = useRef<File | null>(null);

    const refreshCloud = useCallback(() => {
        listCloudTracks().then(setCloudTracks).catch(err => console.warn('[AudioPlayerPanel] cloud list', err));
    }, []);
    useEffect(() => {
        let alive = true;
        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user || !alive) return;
            const tier = await fetchSubscriptionTier(user.id);
            if (alive) setIsPro(!isFreeTier(tier));
        })();
        refreshCloud();
        return () => { alive = false; };
    }, [refreshCloud]);

    const refreshRecent = useCallback(() => { void listRecentAudio().then(setRecent); }, []);
    useEffect(() => { refreshRecent(); }, [refreshRecent]);

    /**
     * Loads a file and its state: the state passed in, else the account copy of the same file
     * (it wins: other devices see that one), else the one remembered in this browser.
     */
    const openFile = async (file: File, saved?: SavedState, cloudRow?: CloudTrack) => {
        // Unlink the previous song first, so a pending save never writes this one's position into it.
        setFileId(null);
        setCloudId(null);
        setCloudStatus('idle');
        const duration = await player.load(file, file.name);
        if (duration === null) return;
        const key = audioFileId(file);
        const linked = cloudRow ?? cloudTracks?.find(c => c.file_key === key) ?? null;
        // Recent and saved tracks are already cached in this browser; a new file gets cached now.
        const local = saved === undefined ? await rememberAudio(file, duration) : null;
        const state = saved !== undefined ? saved : linked?.state ?? local;
        fileRef.current = file;
        setFileId(key);
        setCloudId(linked?.id ?? null);
        setCloudStatus(linked ? 'saved' : 'idle');
        setCloudError(null);
        practice.applyState(state, duration);
        refreshRecent();
        setMissingName(null);
        setSongError(false);
        if (exerciseId) {
            // The song opened in the player: a file picked again (or another copy) becomes its recording.
            void getExerciseAudio(exerciseId).then(link => {
                if (link?.source === 'file' && link.file_key === key) return;
                return saveExerciseAudio(exerciseId, {
                    source: 'file', file_key: key, name: file.name, duration_s: duration, video_id: null,
                }).then(() => undefined);
            }).catch(err => console.warn('[AudioPlayerPanel] relink song', err));
        } else {
            setSong(null);
            void findSongForFile(key).then(setSong);
        }
    };

    /** Makes the recording a song of the library (audio only for now; a tab can be added later). */
    const saveAsSong = async () => {
        const file = fileRef.current;
        if (!file || !track) return;
        setSongSaving(true);
        setSongError(false);
        try {
            const title = file.name.replace(/\.[^/.]+$/, '').trim() || file.name;
            const id = await createCustomExercise({
                name: title, classification: { area: 'repertoire', techniques: [], format: 'song' },
                difficulty: 3, bpmSuggested: '', bpmGoal: '', notes: '', file: null, fileType: null,
            });
            // null: the free limit (its modal is already open) or an error.
            if (!id) return;
            await attachExerciseAudio(id, file, null);
            setSong({ exerciseId: id, title, hasTab: false });
        } catch (err) {
            console.warn('[AudioPlayerPanel] save as song', err);
            setSongError(true);
        } finally {
            setSongSaving(false);
        }
    };

    // An audio-only song opened in the player: its recording, from this browser or the account.
    const opener = useRef({ openFile, refreshCloud });
    useEffect(() => { opener.current = { openFile, refreshCloud }; });
    useEffect(() => {
        if (!exerciseId) return;
        let alive = true;
        (async () => {
            const link = await getExerciseAudio(exerciseId).catch(() => null);
            if (!alive || !link?.file_key) return;
            const local = await openRecentAudio(link.file_key);
            const cloud = (await listCloudTracks().catch(() => null))?.find(c => c.file_key === link.file_key) ?? null;
            if (!alive) return;
            if (local) { await opener.current.openFile(local.file, cloud?.state ?? local.state, cloud ?? undefined); return; }
            if (cloud) {
                try { await opener.current.openFile(await openCloudTrack(cloud), cloud.state, cloud); return; }
                catch (err) { console.warn('[AudioPlayerPanel] open song recording', err); }
            }
            if (alive) setMissingName(link.name ?? '');
        })();
        return () => { alive = false; };
    }, [exerciseId]);

    const openRecent = async (id: string) => {
        const found = await openRecentAudio(id);
        if (!found) { refreshRecent(); return; }
        // A file that is also in the account opens with the account state.
        const inCloud = cloudTracks?.some(c => c.file_key === id);
        await openFile(found.file, inCloud ? undefined : found.state);
    };

    const saveToCloud = async () => {
        if (!isPro) { setShowPro(true); return; }
        const file = fileRef.current;
        if (cloudTracks === null) { setCloudError('migration'); return; }
        if (!file || !track) return;
        setCloudStatus('uploading');
        setCloudError(null);
        try {
            const row = await saveCloudTrack(file, track.duration, practice.currentState(), cloudTracks);
            setCloudId(row.id);
            setCloudStatus('saved');
            refreshCloud();
        } catch (err) {
            setCloudStatus('error');
            setCloudError(err instanceof CloudSaveError ? err.reason : 'failed');
            if (err instanceof CloudSaveError && err.reason === 'notPro') setShowPro(true);
        }
    };

    const openCloud = async (row: CloudTrack) => {
        setCloudError(null);
        try {
            const file = await openCloudTrack(row);
            await openFile(file, row.state, row);
            refreshCloud();
        } catch (err) {
            console.warn('[AudioPlayerPanel] open saved track', err);
            setCloudError('failed');
        }
    };

    const removeCloud = async (row: CloudTrack) => {
        if (!window.confirm(t('cloud.deleteConfirm', { name: row.name }))) return;
        try {
            await deleteCloudTrack(row);
            if (row.id === cloudId) { setCloudId(null); setCloudStatus('idle'); }
            refreshCloud();
        } catch (err) {
            console.warn('[AudioPlayerPanel] delete saved track', err);
            setCloudError('failed');
        }
    };


    // Remember the practice state of the file (debounced).
    const { currentState } = practice;
    useEffect(() => {
        if (!fileId || !track) return;
        const timer = window.setTimeout(() => { void saveAudioState(fileId, currentState()); }, 600);
        return () => window.clearTimeout(timer);
    }, [fileId, track, currentState, playing]);

    // Saved in the account: keep its state in sync as you practise (debounced).
    useEffect(() => {
        if (!cloudId || !track) return;
        const timer = window.setTimeout(() => {
            setCloudStatus('syncing');
            updateCloudState(cloudId, currentState())
                .then(() => setCloudStatus('saved'))
                .catch(err => { console.warn('[AudioPlayerPanel] cloud sync', err); setCloudStatus('error'); setCloudError('failed'); });
        }, 1500);
        return () => window.clearTimeout(timer);
    }, [cloudId, track, currentState, playing]);

    const onDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void openFile(file);
    };

    const fileInput = (
        <input ref={inputRef} type="file" accept={ACCEPT} hidden
            onChange={e => { const f = e.target.files?.[0]; if (f) void openFile(f); e.target.value = ''; }} />
    );

    const recentList = recent.length > 0 && (
        <ul className={styles.recentList}>
            {recent.map(r => (
                <li key={r.id} className={cx(styles.recentItem, r.id === fileId && styles.recentCurrent)}>
                    <button type="button" className={styles.recentOpen} onClick={() => void openRecent(r.id)} disabled={r.id === fileId}>
                        <span className={styles.recentName}>{r.name}</span>
                        {r.duration ? <span className={styles.recentMeta}>{clock(r.duration).replace(/\.\d$/, '')}</span> : null}
                    </button>
                    <button type="button" className={styles.iconBtn} aria-label={t('forget')} title={t('forget')}
                        onClick={() => { void forgetAudio(r.id).then(refreshRecent); }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                </li>
            ))}
        </ul>
    );

    const cloudList = cloudTracks && cloudTracks.length > 0 && (
        <ul className={styles.recentList}>
            {cloudTracks.map(c => (
                <li key={c.id} className={cx(styles.recentItem, c.id === cloudId && styles.recentCurrent)}>
                    <button type="button" className={styles.recentOpen} onClick={() => void openCloud(c)} disabled={c.id === cloudId}>
                        <span className={styles.recentName}>{c.name}</span>
                        <span className={styles.recentMeta}>
                            {c.state?.markers?.length ? `${t('cloud.markers', { count: c.state.markers.length })} · ` : ''}
                            {c.duration_s ? clock(c.duration_s).replace(/\.\d$/, '') : ''}
                        </span>
                    </button>
                    <button type="button" className={styles.iconBtn} aria-label={t('cloud.delete')} title={t('cloud.delete')}
                        onClick={() => void removeCloud(c)}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
                    </button>
                </li>
            ))}
        </ul>
    );

    const cloudErrorText = cloudError === 'migration' ? t('cloud.errors.migration')
        : cloudError === 'tooBig' ? t('cloud.errors.tooBig', { mb: CLOUD_MAX_BYTES / 1024 / 1024 })
        : cloudError === 'limit' ? t('cloud.errors.limit', { count: CLOUD_MAX_TRACKS })
        : cloudError === 'notPro' ? t('cloud.errors.notPro')
        : cloudError ? t('cloud.errors.failed') : null;

    const proModal = showPro && <BecomeProModal onClose={() => setShowPro(false)} description={t('cloud.proDescription')} />;

    const errorText = player.error === 'tooLong' ? t('errors.tooLong', { minutes: MAX_DURATION_S / 60 })
        : player.error === 'unsupported' ? t('errors.unsupported') : player.error ? t('errors.decode') : null;

    if (!track) {
        return (
            <div className={styles.panel}>
                {fileInput}
                <div className={cx(styles.drop, dragOver && styles.dropOver)}
                    onDragOver={e => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={onDrop}>
                    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
                    </svg>
                    <h2 className={styles.dropTitle}>{status === 'loading' ? t('loading') : t('dropTitle')}</h2>
                    <p className={styles.dropText}>{missingName !== null ? t('song.missing', { name: missingName }) : t('dropText')}</p>
                    <button type="button" className={styles.primary} onClick={() => inputRef.current?.click()} disabled={status === 'loading'}>
                        {t('choose')}
                    </button>
                    <p className={styles.dropNote}>{t('privacy')}{!isPro && <> {t('cloud.proHint')}</>}</p>
                    {errorText && <p className={styles.error} role="alert">{errorText}</p>}
                    {cloudErrorText && <p className={styles.error} role="alert">{cloudErrorText}</p>}
                </div>
                {(cloudList || recentList) && (
                    <div className={styles.bottom}>
                        {cloudList && (
                            <section className={styles.card}>
                                <h3 className={styles.cardTitle}>{t('cloud.title')}</h3>
                                {cloudList}
                            </section>
                        )}
                        {recentList && (
                            <section className={styles.card}>
                                <h3 className={styles.cardTitle}>{t('recent')}</h3>
                                {recentList}
                            </section>
                        )}
                    </div>
                )}
                {proModal}
            </div>
        );
    }

    return (
        <div className={styles.panel} onDragOver={e => e.preventDefault()} onDrop={onDrop}>
            {fileInput}
            <div className={styles.head}>
                <div className={styles.headText}>
                    <h2 className={styles.title} title={track.name}>{track.name}</h2>
                    <ToolInfoButton state={info} />
                    <span className={styles.meta}>{clock(player.position)} / {clock(track.duration)}</span>
                </div>
                <div className={styles.headActions}>
                    {song?.hasTab && !exerciseId ? (
                        <Link href={`/practice?id=${song.exerciseId}`} className={cx(styles.secondary, styles.songLink)}>
                            {t('song.open')}
                        </Link>
                    ) : song || exerciseId ? (
                        <Link href={`/library/${song?.exerciseId ?? exerciseId}`} className={cx(styles.secondary, styles.songLink)}
                            title={t('song.addTabTitle')}>
                            {t('song.addTab')}
                        </Link>
                    ) : (
                        <button type="button" className={styles.secondary} onClick={() => void saveAsSong()} disabled={songSaving}
                            title={t('song.saveTitle')}>
                            {songSaving ? t('song.saving') : t('song.save')}
                        </button>
                    )}
                    {cloudId ? (
                        <span className={cx(styles.cloudStatus, cloudStatus === 'error' && styles.cloudStatusError)} aria-live="polite"
                            title={t('cloud.savedTitle')}>
                            <CloudIcon />
                            {cloudStatus === 'syncing' ? t('cloud.syncing') : cloudStatus === 'error' ? t('cloud.syncError') : t('cloud.saved')}
                        </span>
                    ) : (
                        <button type="button" className={styles.secondary} onClick={() => void saveToCloud()}
                            disabled={cloudStatus === 'uploading'} title={isPro ? t('cloud.saveTitle') : t('cloud.saveTitlePro')}>
                            <CloudIcon />
                            {cloudStatus === 'uploading' ? t('cloud.uploading') : t('cloud.save')}
                            {!isPro && <span className={styles.proBadge}>Pro</span>}
                        </button>
                    )}
                    <button type="button" className={styles.secondary} onClick={() => inputRef.current?.click()}>{t('openOther')}</button>
                </div>
            </div>
            <ToolInfoPanel state={info}>
                <p>{t('waveformHint')}</p>
                <p>{t('pitchHint')}</p>
                <p>{t('shortcuts')}</p>
                <p>{cloudId ? t('cloud.privacy') : t('privacy')}</p>
            </ToolInfoPanel>
            {errorText && <p className={styles.error} role="alert">{errorText}</p>}
            {cloudErrorText && <p className={styles.error} role="alert">{cloudErrorText}</p>}
            {songError && <p className={styles.error} role="alert">{t('song.error')}</p>}
            {song && !exerciseId && (
                <p className={styles.songNote}>
                    {t('song.inLibrary', { title: song.title })}{' '}
                    <Link href={`/practice?id=${song.exerciseId}`} className={styles.songOpen}>{t('song.open')}</Link>
                </p>
            )}

            <PracticeControls player={player} practice={practice} bottomExtra={<>
            {cloudList && (
                <details className={styles.card}>
                    <summary className={styles.cardTitle}>{t('cloud.title')}</summary>
                    {cloudList}
                </details>
            )}
            {recentList && (
                <details className={styles.card}>
                    <summary className={styles.cardTitle}>{t('recent')}</summary>
                    {recentList}
                </details>
            )}
            </>} />

            {proModal}
        </div>
    );
}

function CloudIcon() {
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.78A6 6 0 0 0 4.5 12.5 3.5 3.5 0 0 0 6 19z" />
        </svg>
    );
}
