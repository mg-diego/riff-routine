import type { SpelledTone } from '@/lib/chordSymbols';
import { cx } from '@/lib/cx';
import styles from './ChordTones.module.css';

interface ChordTonesProps {
    tones: SpelledTone[];
    /** Pitch classes the position on screen sounds; notes of the chord it leaves out show faded. */
    played?: Set<number> | null;
    label: string;
    /** Tooltip for a note the position leaves out. */
    missingHint: string;
}

/** The notes of a chord with their degrees (B♭ 1 · D 3 · F 5 · A♭ ♭7 · E ♯11). */
export function ChordTones({ tones, played, label, missingHint }: ChordTonesProps) {
    if (!tones.length) return null;
    return (
        <ul className={styles.tones} aria-label={label}>
            {tones.map(tone => {
                const missing = !!played && !played.has(tone.pc);
                return (
                    <li key={tone.degree} className={cx(styles.tone, missing && styles.missing)} title={missing ? missingHint : undefined}>
                        <span className={styles.note}>{tone.name}</span>
                        <span className={styles.degree}>{tone.degree}</span>
                    </li>
                );
            })}
        </ul>
    );
}
