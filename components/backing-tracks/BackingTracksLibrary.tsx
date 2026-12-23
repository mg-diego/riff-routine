"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { DeleteConfirmModal } from '@/components/ui/DeleteConfirmModal';
import { DeleteButton } from '@/components/ui/DeleteButton';
import { BackingTrack } from '@/lib/types';
import { getYoutubeId } from '@/lib/utils';
import { chordLabel } from '@/lib/improv';
import { keyRootName } from '@/lib/harmony';
import { CHROMATIC_NOTES, ENHARMONICS } from '@/lib/constants';
import { cachedBackingTracks, deleteBackingTrack, fetchBackingTracks } from '@/lib/backingTracks';
import styles from './BackingTracksLibrary.module.css';
import { cx } from '@/lib/cx';

type KeyType = 'major' | 'minor';
const KEY_TYPES: KeyType[] = ['major', 'minor'];

/** Position on the chromatic scale, flats and sharps alike (for sorting the key chips). */
const pitchIndex = (note: string) => CHROMATIC_NOTES.indexOf(ENHARMONICS[note] ?? note);

const trackChords = (track: BackingTrack) =>
    (track.chords || []).filter(c => c.note && c.type).map(chordLabel);

// ── TrackCard ─────────────────────────────────────────────────────────────────
function TrackCard({ track, keyLabel, onPlay, onDeleteRequest }: {
    track: BackingTrack;
    keyLabel: string;
    onPlay: (t: BackingTrack) => void;
    onDeleteRequest: (t: BackingTrack) => void;
}) {
    const t = useTranslations('ImprovPanel');
    const ytId = getYoutubeId(track.youtube_url);
    const isSystem = track.user_id === null;
    const wheel = trackChords(track);
    const chords = [...new Set(wheel)];
    const title = track.title || t('untitledTrack');

    return (
        // The whole card opens the track; the title is the keyboard/screen-reader control.
        <article className={styles.card} onClick={() => onPlay(track)}>
            <div className={styles.thumb}>
                {ytId
                    ? <img src={`https://i.ytimg.com/vi/${ytId}/mqdefault.jpg`} alt="" loading="lazy" decoding="async" className={styles.thumbImage} />
                    : wheel.length > 0
                        // A track of typed chords: its wheel, in order, is its picture.
                        ? <div className={cx(styles.thumbEmpty, styles.thumbChords)}>{wheel.slice(0, 8).join('  ')}{wheel.length > 8 && ' …'}</div>
                        : <div className={styles.thumbEmpty}>{t('noThumbnail')}</div>
                }
                <span className={styles.playIcon} aria-hidden>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8V4z" /></svg>
                </span>
                {/* Official tracks sit under their own heading, so only own tracks carry an action here. */}
                {!isSystem && (
                    <div className={styles.thumbTop}>
                        <DeleteButton onClick={(e: React.MouseEvent<HTMLButtonElement>) => { e.stopPropagation(); onDeleteRequest(track); }} />
                    </div>
                )}
                {track.bpm ? <span className={styles.bpm}>{track.bpm} BPM</span> : null}
            </div>

            <div className={styles.body}>
                <button type="button" className={styles.title} title={title}
                    onClick={e => { e.stopPropagation(); onPlay(track); }}>
                    {title}
                </button>
                {(keyLabel || chords.length > 0) && (
                    <p className={styles.meta}>
                        {keyLabel && <span className={styles.key}>{keyLabel}</span>}
                        {chords.length > 0 && <span className={styles.chords}>{chords.join(' · ')}</span>}
                    </p>
                )}
            </div>
        </article>
    );
}

function SkeletonGrid({ count, mini }: { count: number; mini: boolean }) {
    return (
        <div className={cx(styles.grid, mini && styles.gridMini)} aria-hidden>
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className={cx(styles.card, styles.skeleton)}>
                    <div className={styles.thumb} />
                    <div className={styles.body}>
                        <span className={styles.skeletonLine} />
                        <span className={cx(styles.skeletonLine, styles.skeletonShort)} />
                    </div>
                </div>
            ))}
        </div>
    );
}

// ── Main component ────────────────────────────────────────────────────────────
interface BackingTracksLibraryProps {
    onPlayTrack: (track: BackingTrack) => void;
    /** Opens the editor for a new track; the empty "my tracks" slot uses it. */
    onNewTrack?: () => void;
    isMiniMode?: boolean;
    refreshTrigger?: number;
}

export function BackingTracksLibrary({ onPlayTrack, onNewTrack, isMiniMode = false, refreshTrigger = 0 }: BackingTracksLibraryProps) {
    const t = useTranslations('ImprovPanel');

    // The list from the last visit shows at once and is refreshed underneath.
    const [tracks, setTracks] = useState<BackingTrack[]>(() => cachedBackingTracks() ?? []);
    const [isLoading, setIsLoading] = useState(() => cachedBackingTracks() === null);
    const [trackToDelete, setTrackToDelete] = useState<BackingTrack | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const [search, setSearch] = useState('');
    const [keyType, setKeyType] = useState<KeyType | ''>('');
    /** One key, "note|type" ("A|minor"), or '' for any. */
    const [keyFilter, setKeyFilter] = useState('');

    useEffect(() => {
        let alive = true;
        fetchBackingTracks().then(list => {
            if (!alive) return;
            setTracks(list);
            setIsLoading(false);
        });
        return () => { alive = false; };
    }, [refreshTrigger]);

    const confirmDeleteTrack = async () => {
        if (!trackToDelete) return;
        setIsDeleting(true);
        if (await deleteBackingTrack(trackToDelete.id)) {
            setTracks(prev => prev.filter(tr => tr.id !== trackToDelete.id));
        }
        setIsDeleting(false);
        setTrackToDelete(null);
    };

    const keyLabel = (track: BackingTrack) => {
        if (!track.tonality_note) return '';
        const type = track.tonality_type;
        const typeLabel = type && t.has(`tonalityTypes.${type}`) ? t(`tonalityTypes.${type}`).toLowerCase() : '';
        return `${keyRootName(track.tonality_note, type)} ${typeLabel}`.trim();
    };

    // Key chips: the keys there are tracks in (of the chosen type, if any), with how many.
    const keys = useMemo(() => {
        const byKey = new Map<string, { id: string; note: string; type: string; count: number }>();
        tracks.forEach(tr => {
            if (!tr.tonality_note || (keyType && tr.tonality_type !== keyType)) return;
            const type = tr.tonality_type || '';
            const id = `${tr.tonality_note}|${type}`;
            const entry = byKey.get(id) ?? { id, note: tr.tonality_note, type, count: 0 };
            entry.count++;
            byKey.set(id, entry);
        });
        // In pitch order, the major key before the minor one on the same note.
        return [...byKey.values()].sort((a, b) =>
            pitchIndex(a.note) - pitchIndex(b.note) || (a.type === 'minor' ? 1 : 0) - (b.type === 'minor' ? 1 : 0));
    }, [tracks, keyType]);

    const hasKeyTypes = tracks.some(tr => tr.tonality_type === 'major' || tr.tonality_type === 'minor');
    const isFiltering = !!(search.trim() || keyType || keyFilter);
    const clearFilters = () => { setSearch(''); setKeyType(''); setKeyFilter(''); };

    // Every word has to appear in the title, the key or a chord: "am blues", "E7".
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (track: BackingTrack) => {
        if (keyType && track.tonality_type !== keyType) return false;
        if (keyFilter && `${track.tonality_note}|${track.tonality_type || ''}` !== keyFilter) return false;
        if (words.length === 0) return true;
        const haystack = [track.title || '', keyLabel(track), ...trackChords(track)].join(' ').toLowerCase();
        return words.every(w => haystack.includes(w));
    };

    const visible = tracks.filter(matches);
    const userTracks = visible.filter(tr => tr.user_id !== null);
    const systemTracks = visible.filter(tr => tr.user_id === null);
    const hasOwnTracks = tracks.some(tr => tr.user_id !== null);

    const renderGrid = (list: BackingTrack[]) => (
        <div className={cx(styles.grid, isMiniMode && styles.gridMini)}>
            {list.map(track => (
                <TrackCard key={track.id} track={track} keyLabel={keyLabel(track)}
                    onPlay={onPlayTrack} onDeleteRequest={setTrackToDelete} />
            ))}
        </div>
    );

    return (
        <div className={cx(styles.root, isMiniMode && styles.rootMini)}>

            {/* ── Search + key filters ── */}
            <div className={styles.toolbar}>
                <div className={styles.search}>
                    <svg className={styles.searchIcon} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                    <input type="search" value={search} onChange={e => setSearch(e.target.value)}
                        placeholder={t('searchPlaceholder')} aria-label={t('searchPlaceholder')}
                        className={styles.searchInput}
                    />
                </div>

                {!isLoading && keys.length > 0 && (
                    <div className={styles.filters}>
                        <span className={styles.filtersLabel}>{t('filterTonality')}</span>
                        {hasKeyTypes && (
                            <div className={styles.segmented} role="group" aria-label={t('typeLabel')}>
                                {(['', ...KEY_TYPES] as const).map(type => (
                                    <button key={type || 'all'} type="button"
                                        onClick={() => { setKeyType(type); setKeyFilter(''); }}
                                        className={cx(styles.segment, keyType === type && styles.segmentActive)}
                                        aria-pressed={keyType === type}>
                                        {type ? t(`tonalityTypes.${type}`) : t('filterAll')}
                                    </button>
                                ))}
                            </div>
                        )}
                        <div className={styles.chips} role="group" aria-label={t('filterTonality')}>
                            {keys.map(key => {
                                const active = keyFilter === key.id;
                                const name = keyLabel({ tonality_note: key.note, tonality_type: key.type } as BackingTrack);
                                return (
                                    <button key={key.id} type="button"
                                        onClick={() => setKeyFilter(active ? '' : key.id)}
                                        className={cx(styles.chip, active && styles.chipActive)}
                                        aria-pressed={active}
                                        title={t('keyChipTitle', { key: name, count: key.count })}>
                                        {key.note}{key.type === 'minor' ? 'm' : ''}
                                        <span className={styles.chipCount}>{key.count}</span>
                                    </button>
                                );
                            })}
                        </div>
                        {isFiltering && (
                            <span className={styles.resultInfo}>
                                {visible.length === 1 ? t('foundSingular', { count: 1 }) : t('foundPlural', { count: visible.length })}
                                <button type="button" onClick={clearFilters} className={styles.clearButton}>{t('clearFilters')}</button>
                            </span>
                        )}
                    </div>
                )}
            </div>

            {/* ── Content ── */}
            {isLoading ? (
                <SkeletonGrid count={isMiniMode ? 4 : 8} mini={isMiniMode} />
            ) : (
                <>
                    {(userTracks.length > 0 || !isFiltering) && (
                        <section>
                            <h3 className={styles.sectionTitle}>
                                {t('myTracksTitle')}
                                {userTracks.length > 0 && <span className={styles.count}>{userTracks.length}</span>}
                            </h3>
                            {userTracks.length > 0
                                ? renderGrid(userTracks)
                                : !hasOwnTracks && (onNewTrack ? (
                                    <button type="button" onClick={onNewTrack} className={styles.emptyOwn}>
                                        <span className={styles.emptyIcon} aria-hidden>
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                                        </span>
                                        <span className={styles.emptyText}>
                                            <strong>{t('noUserTracks')}</strong>
                                            <span>{t('addFirstTrackHint')}</span>
                                        </span>
                                        <span className={styles.emptyAction}>{t('newTrack')}</span>
                                    </button>
                                ) : (
                                    <p className={styles.emptyOwn}>
                                        <span className={styles.emptyText}>
                                            <strong>{t('noUserTracks')}</strong>
                                            <span>{t('addFirstTrackHint')}</span>
                                        </span>
                                    </p>
                                ))}
                        </section>
                    )}

                    {systemTracks.length > 0 && (
                        <section>
                            <h3 className={styles.sectionTitle}>
                                {t('officialTracksTitle')}
                                <span className={styles.count}>{systemTracks.length}</span>
                            </h3>
                            {renderGrid(systemTracks)}
                        </section>
                    )}

                    {visible.length === 0 && isFiltering && (
                        <div className={styles.noMatch}>
                            <p>{t('noMatchState')}</p>
                            <button type="button" onClick={clearFilters} className={styles.clearButton}>{t('clearFilters')}</button>
                        </div>
                    )}
                </>
            )}

            {trackToDelete && (
                <DeleteConfirmModal
                    title={t('deleteModalTitle')} itemName={trackToDelete.title}
                    warningMessage={t('deleteModalWarning')} isDeleting={isDeleting}
                    onConfirm={confirmDeleteTrack} onCancel={() => setTrackToDelete(null)}
                />
            )}
        </div>
    );
}
