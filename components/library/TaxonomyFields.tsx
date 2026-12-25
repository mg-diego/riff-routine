import { AREAS, TECHNIQUE_GROUPS, type Area, type Technique, type TechniqueGroup } from '@/lib/taxonomy';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import styles from './ExerciseForm.module.css';

export const chipStyle = (active: boolean): React.CSSProperties => ({
    borderColor: 'transparent',
    background: active ? 'color-mix(in srgb, var(--gold) 24%, var(--surface2))' : 'var(--surface2)',
    color: active ? 'var(--text)' : 'var(--muted)',
});

/** What skill it trains (one). */
export function AreaPicker({ value, onChange }: { value: Area; onChange: (area: Area) => void }) {
    const { t: tx, areaLabel } = useTaxonomy();
    return (
        <div className={styles.areaGrid}>
            {AREAS.map(a => {
                const active = value === a;
                return (
                    <button key={a} type="button" aria-pressed={active}
                        onClick={() => onChange(a)}
                        className={styles.areaCard} style={chipStyle(active)}>
                        <span className={styles.areaName}>{areaLabel(a)}</span>
                        <span className={styles.areaHint}>{tx(`areaHints.${a}`)}</span>
                    </button>
                );
            })}
        </div>
    );
}

/** Which mechanics it drills (any number). */
export function TechniquePicker({ value, onChange }: { value: Technique[]; onChange: (techniques: Technique[]) => void }) {
    const { t: tx, techniqueLabel } = useTaxonomy();
    const toggleTechnique = (tech: Technique) => onChange(value.includes(tech) ? value.filter(x => x !== tech) : [...value, tech]);
    return (
        <>
            {(Object.keys(TECHNIQUE_GROUPS) as TechniqueGroup[]).map(group => (
                <div key={group} className={styles.techGroup}>
                    <span className={styles.techGroupLabel}>{tx(`groups.${group}`)}</span>
                    <div className={styles.chipRow}>
                        {TECHNIQUE_GROUPS[group].map(tech => (
                            <button key={tech} type="button" aria-pressed={value.includes(tech)}
                                onClick={() => toggleTechnique(tech)}
                                className={styles.button} style={chipStyle(value.includes(tech))}>
                                {techniqueLabel(tech)}
                            </button>
                        ))}
                    </div>
                </div>
            ))}
        </>
    );
}
