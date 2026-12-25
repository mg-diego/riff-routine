"use client";

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { isGuestUser } from '@/lib/demo';
import { rememberUpgrade, signInAsGuest, upgradeGuest } from '@/lib/guest';
import { supabase } from '@/lib/supabase';
import { useLocale, useTranslations } from 'next-intl';
import { rememberSignupLocale } from '@/hooks/useLanguageSync';
import { SIGNUP_LOCALE_KEY } from '@/lib/signupLocale';
import { rememberSignupMethod } from '@/lib/track';
import { authErrorKey } from '@/lib/authErrors';
import styles from './page.module.css';

const GOOGLE_AUTH_ENABLED = process.env.NEXT_PUBLIC_GOOGLE_AUTH === '1';

// useSearchParams needs a Suspense boundary for the page to stay statically rendered.
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const t = useTranslations('LoginPage');
  const locale = useLocale();
  const searchParams = useSearchParams();

  // "Start free" links open the page on sign-up (/login?mode=signup)
  // Back from Google with an account that already exists: it's a log-in after all
  const googleTaken = searchParams.get('error_code') === 'identity_already_exists';
  const [isLogin, setIsLogin] = useState(searchParams.get('mode') !== 'signup' || googleTaken);
  // "Forgot your password?" (also /login?mode=forgot, from an expired reset link)
  const [forgot, setForgot] = useState(searchParams.get('mode') === 'forgot');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(() => (googleTaken ? t('errors.user_already_exists') : null));
  const [isGuest, setIsGuest] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Already signed in: straight to the app (the landing's "Log in" or an old bookmark).
  // A guest stays: this is where they create their account, or log in to the one they had.
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!alive || !session) return;
      if (isGuestUser(session.user)) setIsGuest(session.user.is_anonymous === true);
      else if (searchParams.get('mode') !== 'forgot') router.replace('/home');
    });
    return () => { alive = false; };
  }, [router, searchParams]);

  const showForgot = (on: boolean) => {
    setForgot(on);
    setIsLogin(true);
    setError(null);
    setMessage(null);
  };

  const handleAuth = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    if (forgot) {
      // The link opens /reset-password with a recovery session (the URL must be in Supabase's Redirect URLs)
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/${locale}/reset-password`,
      });
      // Supabase answers the same whether the account exists or not
      if (error) setError(t(`errors.${authErrorKey(error)}`));
      else setMessage(t('forgot.sent'));
    } else if (isLogin) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(t(`errors.${authErrorKey(error)}`));
      else router.push('/home');
    } else {
      // The language of the page they signed up on becomes the profile's (see useLanguageSync)
      rememberSignupMethod('email');
      if (isGuest) {
        const { error, confirmed } = await upgradeGuest(email, password, `${window.location.origin}/${locale}/home`);
        if (error) setError(t(`errors.${authErrorKey(error)}`));
        else if (confirmed) { router.push('/home'); return; }
        else setMessage(t('auth.signupSuccess'));
        setLoading(false);
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { data: { [SIGNUP_LOCALE_KEY]: locale } },
      });
      if (error) setError(t(`errors.${authErrorKey(error)}`));
      // Email confirmation off in Supabase: there is a session, straight in (home sends new accounts to /welcome)
      else if (data.session) { router.push('/home'); return; }
      else setMessage(t('auth.signupSuccess'));
    }
    setLoading(false);
  };

  // Google sign-in, once the provider is set up in Supabase (NEXT_PUBLIC_GOOGLE_AUTH=1)
  const handleGoogle = async () => {
    setLoading(true);
    setError(null);
    rememberSignupMethod('google');
    rememberSignupLocale(locale);
    if (isGuest && !isLogin) {
      // Google joins the guest's own user, and what they practised stays. It comes back here:
      // home once it's linked, or an error if that Google account already has a user.
      await rememberUpgrade();
      const { error } = await supabase.auth.linkIdentity({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/${locale}/login?mode=signup` },
      });
      if (!error) return;
      // Manual linking off in Supabase: a new account, without the guest's practice
      if (error.code !== 'manual_linking_disabled') {
        setError(t(`errors.${authErrorKey(error)}`));
        setLoading(false);
        return;
      }
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/${locale}/home` },
    });
    if (error) { setError(t(`errors.${authErrorKey(error)}`)); setLoading(false); }
  };

  const handleDemo = async () => {
    setLoading(true);
    setError(null);
    const path = await signInAsGuest(locale);
    if (path) {
      router.push(path);
    } else {
      setError(t('auth.demoError'));
      setLoading(false);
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

          <h2 className={styles.formTitle}>{forgot ? t('forgot.title') : isLogin ? t('form.titleLogin') : t('form.titleSignup')}</h2>
          <p className={styles.formSub}>{forgot ? t('forgot.sub') : isLogin ? t('form.subLogin') : isGuest ? t('form.subGuest') : t('form.subSignup')}</p>

          {/* Toggle tabs */}
          {!forgot && <div className={styles.tabs} role="tablist">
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
          </div>}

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
            {!forgot && <label className={styles.field}>
              <span className={styles.label}>{t('form.passwordLabel')}</span>
              <input
                className={styles.input}
                type="password"
                placeholder={t('form.passwordPlaceholder')}
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={isLogin ? undefined : 6}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
              />
              {!isLogin && <span className={styles.hint}>{t('form.passwordHint')}</span>}
            </label>}
            {isLogin && !forgot && (
              <button type="button" className={styles.forgotLink} onClick={() => showForgot(true)}>
                {t('forgot.link')}
              </button>
            )}

            {error && <div className={`${styles.alert} ${styles.alertError}`} role="alert">{error}</div>}
            {message && <div className={`${styles.alert} ${styles.alertSuccess}`} role="status">{message}</div>}

            <button type="submit" className={styles.btnPrimary} disabled={loading || (forgot && !!message)}>
              {loading && <span className={styles.spinner} />}
              {loading ? t('form.loading') : forgot ? t('forgot.submit') : isLogin ? t('form.btnSubmitLogin') : t('form.btnSubmitSignup')}
            </button>
          </form>

          {forgot ? (
            <button type="button" className={styles.backLink} onClick={() => showForgot(false)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
              {t('forgot.back')}
            </button>
          ) : <>
          <div className={styles.divider}>
            <span>{t('form.divider')}</span>
          </div>

          {GOOGLE_AUTH_ENABLED && (
            <button className={`${styles['btn-demo']} ${styles.btnGoogle}`} onClick={handleGoogle} disabled={loading}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
              </svg>
              {t('form.btnGoogle')}
            </button>
          )}

          <button className={styles['btn-demo']} onClick={handleDemo} disabled={loading}>
            {t('form.btnDemo')}
          </button>

          <Link href="/" className={styles.backLink}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
            {t('form.backLink')}
          </Link>
          </>}
        </div>
      </section>
    </div>
  );
}
