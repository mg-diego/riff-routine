"use client";

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { MAX_BPM, MIN_BPM, type MetronomeState } from '@/hooks/useMetronome';
import { cx } from '@/lib/cx';
import ui from '@/components/ui/ui.module.css';
import styles from './MetronomeStage.module.css';

const STEP = 5;

interface Props {
  metronome: MetronomeState;
  onSetTempo: (bpm: number) => void;
  /** Null where the exercise has no goal (no BPM tracking). */
  goal: { value: string; onChange: ((value: string) => void) | null; onEditTempoGoal: (() => void) | null } | null;
  /** Time signature, subdivision, trainer… (MetronomeControls). */
  settings: ReactNode;
}

/** Practising with no score: the metronome takes its place, large enough to follow with the guitar on. */
export function MetronomeStage({ metronome, onSetTempo, goal, settings }: Props) {
  const t = useTranslations('MetronomeStage');
  const { baseBpm, currentBeat, isMetronomePlaying, handleToggleMetronome, isCountingIn, settings: { beatsPerMeasure } } = metronome;
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const bpm = parseInt(draft ?? '', 10);
    if (bpm > 0) onSetTempo(bpm);
    setDraft(null);
  };

  return (
    <div className={styles.stage}>
      <div className={styles.beats} aria-hidden="true">
        {Array.from({ length: beatsPerMeasure }, (_, i) => (
          <span key={i} className={cx(styles.beat, isMetronomePlaying && currentBeat === i && styles.on, isCountingIn && styles.counting)} />
        ))}
      </div>
      <div className={styles.tempo}>
        <button type="button" className={styles.step} onClick={() => onSetTempo(baseBpm - STEP)} disabled={baseBpm <= MIN_BPM} aria-label={t('slower', { step: STEP })}>−</button>
        <input type="number" inputMode="numeric" className={styles.bpm} aria-label={t('tempo')} min={MIN_BPM} max={MAX_BPM}
          value={draft ?? baseBpm} onChange={e => setDraft(e.target.value)} onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setDraft(null); }} />
        <button type="button" className={styles.step} onClick={() => onSetTempo(baseBpm + STEP)} disabled={baseBpm >= MAX_BPM} aria-label={t('faster', { step: STEP })}>+</button>
      </div>
      <p className={styles.unit}>
        BPM
        {goal && (goal.onEditTempoGoal || goal.onChange || goal.value) && (<>
          {' · '}{t('goal')}{' '}
          {goal.onEditTempoGoal ? <button type="button" className={styles.goalButton} onClick={goal.onEditTempoGoal}>{goal.value}</button>
            : goal.onChange ? <input type="number" inputMode="numeric" className={styles.goal} value={goal.value} placeholder="–" aria-label={t('goalBpm')} onChange={e => goal.onChange!(e.target.value)} />
            : goal.value}
        </>)}
      </p>
      <button type="button" className={cx(ui.pillPrimary, styles.start)} onClick={handleToggleMetronome} aria-pressed={isMetronomePlaying}>
        {isMetronomePlaying ? t('stop') : t('start')}
      </button>
      <div className={styles.settings}>{settings}</div>
    </div>
  );
}
