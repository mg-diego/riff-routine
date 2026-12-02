"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import {
  AUDIO_OPTIONS, FOCUS_OPTIONS, MINUTES_OPTIONS,
  findFirstExerciseId, markOnboardingDone, saveAnswers,
  type AudioSetup, type PracticeFocus,
} from '@/lib/firstSession';
import { track, trackSignupOnce } from '@/lib/track';
import styles from './welcome.module.css';

/**
 * Where a new account lands (docs/primera-experiencia.md): three optional questions, then
 * the guided first session in the player.
 */
export default function WelcomePage() {
  const t = useTranslations('Welcome');
  const router = useRouter();
  const [focus, setFocus] = useState<PracticeFocus[]>([]);
  const [audio, setAudio] = useState<AudioSetup | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => { trackSignupOnce(); }, []);

  const toggleFocus = (f: PracticeFocus) =>
    setFocus(prev => (prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]));

  const start = async () => {
    setStarting(true);
    const answers = { focus, audio, minutes };
    await saveAnswers(answers);
    track('welcome_answered', answers);
    const id = await findFirstExerciseId();
    // Without the catalog score, the automatic plan is the next best first session
    router.push(id ? `/practice?id=${id}&first=1` : '/routines/plan');
  };

  const skip = async () => {
    setStarting(true);
    track('welcome_skipped');
    await markOnboardingDone();
    router.push('/home');
  };

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>{t('title')}</h1>
        <p className={styles.lead}>{t('lead')}</p>
      </header>

      <section className={styles.question}>
        <h2 className={styles.qTitle}>{t('focus.title')} <span className={styles.qHint}>{t('focus.hint')}</span></h2>
        <div className={styles.chips}>
          {FOCUS_OPTIONS.map(f => (
            <button key={f} type="button" aria-pressed={focus.includes(f)}
              className={cx(styles.chip, focus.includes(f) && styles.chipOn)} onClick={() => toggleFocus(f)}>
              {t(`focus.${f}`)}
            </button>
          ))}
        </div>
      </section>

      <section className={styles.question}>
        <h2 className={styles.qTitle}>{t('audio.title')}</h2>
        <div className={styles.options} role="radiogroup" aria-label={t('audio.title')}>
          {AUDIO_OPTIONS.map(a => (
            <button key={a} type="button" role="radio" aria-checked={audio === a}
              className={cx(styles.option, audio === a && styles.optionOn)} onClick={() => setAudio(a)}>
              <span className={styles.optionLabel}>{t(`audio.${a}`)}</span>
              <span className={styles.optionDesc}>{t(`audio.${a}Desc`)}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={styles.question}>
        <h2 className={styles.qTitle}>{t('minutes.title')}</h2>
        <div className={styles.chips} role="radiogroup" aria-label={t('minutes.title')}>
          {MINUTES_OPTIONS.map(m => (
            <button key={m} type="button" role="radio" aria-checked={minutes === m}
              className={cx(styles.chip, minutes === m && styles.chipOn)} onClick={() => setMinutes(m)}>
              {m === 30 ? t('minutes.more', { m }) : t('minutes.value', { m })}
            </button>
          ))}
        </div>
      </section>

      <footer className={styles.foot}>
        <button className={styles.primaryButton} onClick={start} disabled={starting}>{t('start')}</button>
        <button className={styles.textButton} onClick={skip} disabled={starting}>{t('skip')}</button>
        <p className={styles.note}>{t('note')}</p>
      </footer>
    </div>
  );
}
