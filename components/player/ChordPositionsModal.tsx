"use client";

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Modal } from '@/components/ui/Modal';
import { MiniFretboard, type MiniFretboardProps } from '@/components/player/MiniFretboard';
import type { ChordPositionData } from '@/lib/chordVoicing';
import { cx } from '@/lib/cx';
import styles from './ChordPositionsModal.module.css';

interface ChordPositionsModalProps {
    /** Chord name as the panel spells it ("Bdim", "F#m7"). */
    name: string;
    rootNote: string;
    /** Sorted from the nut up. */
    positions: ChordPositionData[];
    /** The shape the panel shows and plays (the first one unless the player picked another). */
    selected?: number;
    /** Makes that shape the one in use (the panel closes the modal). Without it, the modal only shows. */
    onSelect?: (index: number) => void;
    /** Where the picked shape is used, for the texts: a song (composition) or a chord progression. */
    pickFor?: 'song' | 'progression';
    playRealSound?: MiniFretboardProps['playRealSound'];
    onClose: () => void;
}

/**
 * Every position of one chord, right where you are: a tool can show them (and let you pick
 * the one you play) without sending you to the chord dictionary, a full navigation that
 * leaves the panel and the session.
 */
export function ChordPositionsModal({ name, rootNote, positions, selected = 0, onSelect, pickFor = 'song', playRealSound, onClose }: ChordPositionsModalProps) {
    const t = useTranslations('ChordPositionsModal');
    const pick = pickFor === 'song' ? '' : 'Progression';

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <Modal title={name} subtitle={t(onSelect ? `subtitlePick${pick}` : 'subtitle', { count: positions.length })} onClose={onClose} wide>
            <div className={styles.grid}>
                {positions.map((pos, i) => (
                    <div key={i} className={cx(styles.item, i === selected && styles.itemSelected)}>
                        <span className={styles.label}>
                            <span className={styles.labelText}>{t('position', { n: i + 1 })}</span>
                            {i === selected ? (
                                <span className={styles.inUse} title={t(`inUseHint${pick}`)}>{t(`inUse${pick}`)}</span>
                            ) : onSelect && (
                                <button type="button" className={styles.use} onClick={() => onSelect(i)} title={t(`useHint${pick}`)}>
                                    {t('use')}
                                </button>
                            )}
                        </span>
                        <MiniFretboard positionData={pos} rootNote={rootNote} playRealSound={playRealSound} />
                    </div>
                ))}
            </div>
        </Modal>
    );
}
