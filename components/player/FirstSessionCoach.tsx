"use client";

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { LineInputState } from '@/hooks/useLineInput';
import type { RhythmRun } from '@/hooks/useRhythmEval';
import type { Strictness } from '@/lib/rhythm';
import {
  FIRST_PASS_MIN_PCT, FIRST_TEMPO_SHARE, guideSteps, readAnswers, readFirstSession, updateFirstSession,
} from '@/lib/firstSession';
import { track } from '@/lib/track';
import styles from './FirstSessionCoach.module.css';

/**
 * The guided first session (docs/primera-experiencia.md): one step at a time, inside the
 * player header, moving on by itself with what the user does. No overlay: the screen stays usable.
 *
 *   listen → sound → play → again → finish      (with audio)
 *   listen → along                              (no audio, or evaluation skipped)
 */
type Step = 'listen' | 'sound' | 'play' | 'again' | 'finish' | 'along';

interface Props {
  exerciseId: string | null;
  isScoreLoaded: boolean;
  isScorePlaying: boolean;
  /** The score's own tempo. */
  scoreBpm: number | null;
  onSetTempo: (bpm: number) => void;
  input: LineInputState;
  run: RhythmRun | null;
  /** What the header's finish button does: saves the session and goes to the closing screen. */
  onFinish: () => void;
  /** The "play along" step started. */
  onPlayAlong?: () => void;
  /** The guide was closed: the whole practice room shows. */
  onDismiss?: () => void;
}

export function FirstSessionCoach({ exerciseId, isScoreLoaded, isScorePlaying, scoreBpm, onSetTempo, input, run, onFinish, onPlayAlong, onDismiss }: Props) {
  const t = useTranslations('FirstSession');
  const [audio] = useState(() => readAnswers()?.audio ?? null);
  const withAudio = audio !== 'none';
  const [step, setStep] = useState<Step>('listen');
  const [trouble, setTrouble] = useState(false);
  const [passes, setPasses] = useState<number[]>([]);
  const [closed, setClosed] = useState(false);

  // A fresh record for the closing screen
  useEffect(() => {
    updateFirstSession({ exerciseId, scoreBpm: null, playedBpm: null, passes: [], startedAt: new Date().toISOString() });
  }, [exerciseId]);

  // Start slower than the score: set after the header's own tempo effects (a parent's run after a child's)
  // (onSetTempo is a new function on every render: read through a ref so the timer isn't cancelled)
  const setTempoRef = useRef(onSetTempo);
  useEffect(() => { setTempoRef.current = onSetTempo; });
  const tempoSetRef = useRef(false);
  useEffect(() => {
    if (tempoSetRef.current || !isScoreLoaded || !scoreBpm) return;
    tempoSetRef.current = true;
    const bpm = Math.round(scoreBpm * FIRST_TEMPO_SHARE);
    setTimeout(() => setTempoRef.current(bpm), 300);
    updateFirstSession({ scoreBpm, playedBpm: bpm });
  }, [isScoreLoaded, scoreBpm]);

  // Relaxed strictness for the first passes; the user's own setting comes back afterwards
  const { strictness, setStrictness } = input;
  const prevStrictnessRef = useRef<Strictness | null>(null);
  useEffect(() => {
    if (prevStrictnessRef.current === null) {
      prevStrictnessRef.current = strictness;
      if (strictness !== 'relaxed') setStrictness('relaxed');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => {
    const prev = prevStrictnessRef.current;
    if (prev && prev !== 'relaxed') setStrictness(prev);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // listen: moves on once a playback has finished (or with "Next")
  const heardRef = useRef(false);
  const playedRef = useRef(false);
  useEffect(() => {
    if (isScorePlaying && !playedRef.current) { playedRef.current = true; track('first_play'); }
    if (step !== 'listen') return;
    if (isScorePlaying) heardRef.current = true;
    else if (heardRef.current) setStep(withAudio ? 'sound' : 'along');
  }, [isScorePlaying, step, withAudio]);

  useEffect(() => { if (step === 'along') onPlayAlong?.(); }, [step, onPlayAlong]);

  // sound: moves on when the input is on and calibrated
  const soundReady = input.status === 'on' && !!input.calibration;
  useEffect(() => {
    if (step !== 'sound' || !soundReady) return;
    track('sound_ready', { audio, device: input.activeLabel ?? null });
    setStep('play');
  }, [step, soundReady, audio, input.activeLabel]);

  // play / again: each finished pass. A poor one is a sound problem, not a score to show.
  const seenRunRef = useRef<number | null>(null);
  useEffect(() => {
    if (!run || (step !== 'play' && step !== 'again')) return;
    if (run.kind === 'analysing' || (run.kind === 'result' && run.analysing)) return;
    if (seenRunRef.current === run.id) return;
    seenRunRef.current = run.id;

    if (run.kind === 'uncalibrated') { setStep('sound'); return; }
    const n = passes.length + 1;
    if (run.kind !== 'result') {
      track('first_pass', { n, kind: 'tooFew', pct: null, audio });
      setTrouble(true);
      return;
    }
    if (run.result.pct < FIRST_PASS_MIN_PCT) {
      track('first_pass', { n, kind: 'low', pct: run.result.pct, audio });
      setTrouble(true);
      return;
    }
    track('first_pass', { n, kind: 'result', pct: run.result.pct, bpm: run.bpm, audio });
    setTrouble(false);
    const next = [...passes, run.result.pct];
    setPasses(next);
    updateFirstSession({ passes: [...(readFirstSession()?.passes ?? []), { pct: run.result.pct, bpm: run.bpm }], playedBpm: run.bpm });
    setStep(step === 'play' ? 'again' : 'finish');
  }, [run, step, passes, audio]);

  if (closed) return null;

  // Numbered as the welcome announced them: every pass is part of "play it"
  const order = guideSteps(withAudio && step !== 'along');
  const index = step === 'listen' || step === 'sound' ? order.indexOf(step) : order.length - 1;
  const lastRun = run?.kind === 'result' ? run : null;
  const skipEval = () => { setTrouble(false); setStep('along'); };

  let title: string;
  let body: string;
  let actions: React.ReactNode = null;

  if (trouble) {
    title = t('trouble.title');
    body = t('trouble.body');
    actions = <button className={styles.secondary} onClick={skipEval}>{t('skipEval')}</button>;
  } else if (step === 'listen') {
    title = t('listen.title');
    body = t('listen.body', { pct: Math.round(FIRST_TEMPO_SHARE * 100) });
    actions = <button className={styles.secondary} onClick={() => setStep(withAudio ? 'sound' : 'along')}>{t('next')}</button>;
  } else if (step === 'sound') {
    title = t('sound.title');
    body = audio === 'mic' ? t('sound.bodyMic') : t('sound.bodyLine');
    actions = (<>
      <button className={styles.secondary} onClick={() => input.setPanelOpen(true)}>{t('sound.open')}</button>
      <button className={styles.text} onClick={skipEval}>{t('skipEval')}</button>
    </>);
  } else if (step === 'play') {
    title = t('play.title');
    body = t('play.body');
  } else if (step === 'again') {
    title = t('again.title', { pct: passes[0] });
    body = lastRun ? t('again.body', { hit: lastRun.result.hit, total: lastRun.result.total }) : t('again.bodyShort');
  } else if (step === 'finish') {
    const delta = passes.length > 1 ? passes[passes.length - 1] - passes[0] : 0;
    title = delta > 0 ? t('finish.titleUp', { pct: passes[passes.length - 1], delta }) : t('finish.title', { pct: passes[passes.length - 1] });
    body = t('finish.body');
    actions = <button className={styles.secondary} onClick={onFinish}>{t('seeSummary')}</button>;
  } else {
    title = t('along.title');
    body = t('along.body');
    actions = <button className={styles.secondary} onClick={onFinish}>{t('seeSummary')}</button>;
  }

  return (
    <section className={styles.card} aria-live="polite">
      <div className={styles.main}>
        <p className={styles.eyebrow}>{t('eyebrow', { n: index + 1, total: order.length })}</p>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.body}>{body}</p>
      </div>
      <div className={styles.actions}>
        {actions}
        <button className={styles.text} onClick={() => { setClosed(true); onDismiss?.(); }}>{t('dismiss')}</button>
      </div>
    </section>
  );
}
