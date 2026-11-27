"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useTranslations } from 'next-intl';
import styles from './page.module.css';

export default function LoginPage() {
  const router = useRouter();
  const t = useTranslations('LoginPage');

  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const handleAuth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    if (isLogin) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message); // Nota: Supabase devuelve errores en inglés por defecto
      else router.push('/home');
    } else {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) setError(error.message);
      else setMessage(t('auth.signupSuccess'));
    }
    setLoading(false);
  };

  const handleDemo = async () => {
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: 'demo@riffroutine.com',
      password: 'demo1234',
    });
    if (error) {
      setError(t('auth.demoError'));
      setLoading(false);
    } else {
      router.push('/home');
    }
  };

  const features = [
    {
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
        </svg>
      ),
      title: t('features.tabsTitle'), text: t('features.tabsText')
    },
    {
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
        </svg>
      ),
      title: t('features.routinesTitle'), text: t('features.routinesText')
    },
    {
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
        </svg>
      ),
      title: t('features.trackingTitle'), text: t('features.trackingText')
    },
    {
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      ),
      title: t('features.statsTitle'), text: t('features.statsText')
    },
  ];

  return (
    <div className={styles.root}>

      {/* ── Left: the brand field ── */}
      <section className={styles.left}>
        <Link href="/" className={styles.wordmark}>
          <img src="/favicon.ico" alt="" className={styles.logo} />
          <span>Riff<span className={styles.wordmarkTail}>Routine</span></span>
        </Link>

        <div className={styles.leftHero}>
          <h1 className={styles.title}>
            <span>{t('leftPanel.line1')}</span>
            <span>{t('leftPanel.line2')}</span>
          </h1>
          <p className={styles.lead}>{t('leftPanel.sub')}</p>

          <ul className={styles.features}>
            {features.map((f, i) => (
              <li key={i} className={styles.feature}>
                <span className={styles.featureIcon}>{f.icon}</span>
                <span>
                  <span className={styles.featureTitle}>{f.title}</span>
                  <span className={styles.featureText}>{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className={styles.copyright}>© {new Date().getFullYear()} RiffRoutine</p>
      </section>

      {/* ── Right: the form ── */}
      <section className={styles.right}>
        <div className={styles.formWrap}>

          <h2 className={styles.formTitle}>{isLogin ? t('form.titleLogin') : t('form.titleSignup')}</h2>
          <p className={styles.formSub}>{isLogin ? t('form.subLogin') : t('form.subSignup')}</p>

          {/* Toggle tabs */}
          <div className={styles.tabs} role="tablist">
            <button
              role="tab"
              aria-selected={isLogin}
              className={`${styles.tab} ${isLogin ? styles.tabActive : ''}`}
              onClick={() => { setIsLogin(true); setError(null); setMessage(null); }}
            >
              {t('form.tabLogin')}
            </button>
            <button
              role="tab"
              aria-selected={!isLogin}
              className={`${styles.tab} ${!isLogin ? styles.tabActive : ''}`}
              onClick={() => { setIsLogin(false); setError(null); setMessage(null); }}
            >
              {t('form.tabSignup')}
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleAuth} className={styles.form}>
            <label className={styles.field}>
              <span className={styles.label}>{t('form.emailLabel')}</span>
              <input
                className={styles.input}
                type="email"
                placeholder={t('form.emailPlaceholder')}
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </label>
            <label className={styles.field}>
              <span className={styles.label}>{t('form.passwordLabel')}</span>
              <input
                className={styles.input}
                type="password"
                placeholder={t('form.passwordPlaceholder')}
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete={isLogin ? 'current-password' : 'new-password'}
              />
            </label>

            {error && <div className={`${styles.alert} ${styles.alertError}`} role="alert">{error}</div>}
            {message && <div className={`${styles.alert} ${styles.alertSuccess}`} role="status">{message}</div>}

            <button type="submit" className={styles.btnPrimary} disabled={loading}>
              {loading && <span className={styles.spinner} />}
              {loading ? t('form.loading') : isLogin ? t('form.btnSubmitLogin') : t('form.btnSubmitSignup')}
            </button>
          </form>

          <div className={styles.divider}>
            <span>{t('form.divider')}</span>
          </div>

          <button className={styles['btn-demo']} onClick={handleDemo} disabled={loading}>
            {t('form.btnDemo')}
          </button>

          <Link href="/" className={styles.backLink}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
            {t('form.backLink')}
          </Link>
        </div>
      </section>
    </div>
  );
}
