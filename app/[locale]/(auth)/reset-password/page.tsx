"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { authErrorKey } from '@/lib/authErrors';
import styles from '../login/page.module.css';

/**
 * Where the "reset your password" email lands. Supabase signs them in with a recovery session
 * from the link (the tokens in the URL); here they choose the new password and go in.
 * Without a session the link has expired or was already used: they can ask for another one.
 */
export default function ResetPasswordPage() {
  const t = useTranslations('LoginPage');
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'ready' | 'invalid'>('checking');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // getSession waits until the client has read the tokens from the link
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (alive) setState(session ? 'ready' : 'invalid');
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (alive && session && (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN')) setState('ready');
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (password !== repeat) { setError(t('reset.mismatch')); return; }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(t(`errors.${authErrorKey(error)}`));
      setLoading(false);
      return;
    }
    router.push('/home');
  };

  return (
    <div className={styles.root}>
      <section className={styles.left}>
        <Link href="/" className={styles.wordmark}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/favicon.ico" alt="" className={styles.logo} />
          <span>Riff<span className={styles.wordmarkTail}>Routine</span></span>
        </Link>
        <div className={styles.leftHero}>
          <h1 className={styles.title}>
            <span>{t('reset.line1')}</span>
            <span>{t('reset.line2')}</span>
          </h1>
          <p className={styles.lead}>{t('reset.sub')}</p>
        </div>
        <p className={styles.copyright}>© {new Date().getFullYear()} RiffRoutine</p>
      </section>

      <section className={styles.right}>
        <div className={styles.formWrap}>
          {state === 'checking' && <p className={styles.formSub}>{t('reset.checking')}</p>}

          {state === 'invalid' && (
            <>
              <h2 className={styles.formTitle}>{t('reset.invalidTitle')}</h2>
              <p className={styles.formSub}>{t('reset.invalidText')}</p>
              <Link href="/login?mode=forgot" className={styles.btnPrimary}>{t('reset.askAgain')}</Link>
              <Link href="/login" className={styles.backLink}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                {t('forgot.back')}
              </Link>
            </>
          )}

          {state === 'ready' && (
            <>
              <h2 className={styles.formTitle}>{t('reset.title')}</h2>
              <p className={styles.formSub}>{t('form.passwordHint')}</p>
              <form onSubmit={save} className={styles.form}>
                <label className={styles.field}>
                  <span className={styles.label}>{t('reset.newLabel')}</span>
                  <input className={styles.input} type="password" value={password} minLength={6} required
                    autoComplete="new-password" onChange={e => setPassword(e.target.value)} />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>{t('reset.repeatLabel')}</span>
                  <input className={styles.input} type="password" value={repeat} minLength={6} required
                    autoComplete="new-password" onChange={e => setRepeat(e.target.value)} />
                </label>

                {error && <div className={`${styles.alert} ${styles.alertError}`} role="alert">{error}</div>}

                <button type="submit" className={styles.btnPrimary} disabled={loading}>
                  {loading && <span className={styles.spinner} />}
                  {loading ? t('form.loading') : t('reset.submit')}
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
