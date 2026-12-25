"use client";

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { cx } from '@/lib/cx';
import { captureOrigin } from '@/lib/track';
import { CLOUD_MAX_TRACKS } from '@/lib/audioCloud';
import { signInAsGuest } from '@/lib/guest';
import { formatPrice, PLAN_PRICES } from '@/lib/plans';
import { FREE_TIER_LIMITS } from '@/lib/subscription';
import { supabase } from '@/lib/supabase';
import credits from '@/public/landing/credits.json';
import {
  SAMPLE_EXERCISES, SAMPLE_ROUTINE, ROUTINE_MINUTES, SAMPLE_TAB,
  HEATMAP, HEATMAP_ACTIVE_DAYS, HEATMAP_MINUTES, HEATMAP_STREAK,
  SUBDIVISIONS, Subdivision, metronomeFor,
  SAMPLE_PASSES, PASS_BPM, PASS_LATE_MS,
} from './landingData';
import styles from './page.module.css';

// Every chapter is one flat field; the fixed header takes the tone of the chapter under it
type Tone = 'dark' | 'light' | 'gold';

const CONTACT_EMAIL = 'hello@riffroutine.com';
// "Start free" opens the login page on its sign-up tab
const SIGNUP_HREF = '/login?mode=signup';
const SHOWCASE = ['library', 'routine', 'player', 'year'] as const;
type ShowcaseKey = (typeof SHOWCASE)[number];
// The free plan's limits, for the texts that name them
const FREE_LIMITS = {
  routines: FREE_TIER_LIMITS.routines, exercises: FREE_TIER_LIMITS.exercises, days: FREE_TIER_LIMITS.statsDays,
};

export default function LandingPage() {
  const t = useTranslations('LandingPage');
  const tHelp = useTranslations('Help.links');
  const pageRef = useRef<HTMLDivElement>(null);
  const [headerTone, setHeaderTone] = useState<Tone>('dark');
  // Signed in: every "start" goes to the app instead of the sign-up form
  const [signedIn, setSignedIn] = useState(false);
  const startHref = signedIn ? '/home' : SIGNUP_HREF;

  useEffect(() => {
    // Where this visitor came from (UTM, referrer), sent with the sign-up event
    captureOrigin();
    supabase.auth.getSession().then(({ data: { session } }) => setSignedIn(!!session)).catch(() => {});

    const page = pageRef.current;
    if (!page) return;

    // Entrances: content is visible without script; with it, parts rise in as their section arrives
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) page.dataset.motion = 'on';
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add(styles.in); io.unobserve(e.target); }
      });
    }, { threshold: 0.15 });
    page.querySelectorAll(`.${styles.reveal}`).forEach(el => io.observe(el));

    // Header tone: the chapter whose field sits under the header's bottom edge
    const chapters = Array.from(page.querySelectorAll<HTMLElement>('main [data-tone], footer[data-tone]'));
    const onScroll = () => {
      const y = 64; // the header's bottom edge
      const under = chapters.find(c => { const r = c.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
      if (under) setHeaderTone(under.dataset.tone as Tone);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { io.disconnect(); window.removeEventListener('scroll', onScroll); };
  }, []);

  return (
    <div className={styles.page} ref={pageRef} id="top">

      {/* ── Header: wordmark, a few links, one action ── */}
      <header className={styles.header} data-tone={headerTone}>
        <Link href="/" className={styles.wordmark} aria-label="RiffRoutine">
          <img src="/favicon.ico" alt="" className={styles.logo} />
          <span className={styles.wordmarkText}>Riff<span>Routine</span></span>
        </Link>
        <nav className={styles.nav} aria-label="Main">
          <a href="#listen">{t('nav.listen')}</a>
          <a href="#app">{t('nav.app')}</a>
          <a href="#tempo">{t('nav.tempo')}</a>
          <a href="#pricing">{t('nav.pricing')}</a>
          <a href="#faq">{t('nav.faq')}</a>
        </nav>
        <div className={styles.headerActions}>
          <LanguageSwitcher />
          {signedIn ? (
            <Link href="/home" className={cx(styles.button, styles.buttonSmall)}>{t('nav.openApp')}</Link>
          ) : (
            <>
              <Link href="/login" className={styles.loginLink}>{t('nav.login')}</Link>
              <Link href={SIGNUP_HREF} className={cx(styles.button, styles.buttonSmall)}>{t('nav.start')}</Link>
            </>
          )}
        </div>
      </header>

      <main>
        {/* ── 1. Hero: one dark field, a two-ink statement ── */}
        <section className={cx(styles.chapter, styles.hero)} data-tone="dark">
          <h1 className={styles.heroTitle}>
            <span className={styles.heroLine1}>{t('hero.line1')}</span>
            <span className={styles.heroLine2}>{t('hero.line2')}</span>
          </h1>
          <div className={styles.heroFoot}>
            <div className={styles.heroCopy}>
              <p className={styles.heroSub}>{t('hero.sub')}</p>
              <div className={styles.actions}>
                <Link href={startHref} className={styles.button}>{signedIn ? t('nav.openApp') : t('hero.cta')}</Link>
                {!signedIn && <GuestButton />}
                <a href="#listen" className={styles.textLink}>{t('hero.secondary')}</a>
              </div>
              {!signedIn && <p className={styles.heroNote}>{t('hero.ctaNote')}</p>}
            </div>
            <div className={styles.heroPhoto}>
              <Image src="/landing/gibson-les-paul-classic-red.jpg" alt={t('hero.photoAlt')} fill priority sizes="(max-width: 760px) 100vw, 30vw" className={styles.drift} />
            </div>
          </div>
        </section>

        <Listen startHref={startHref} />
        <Showcase />
        <Tempo startHref={startHref} />
        <HowItWorks />

        {/* ── 5. Plain numbers: three stepped tiles ── */}
        <section className={cx(styles.chapter, styles.stats)} data-tone="light">
          <div className={cx(styles.statTile, styles.statTall, styles.reveal)}>
            <p className={styles.statFigure}>{t('stats.f1')}</p>
            <p className={styles.statCaption}>{t('stats.c1', FREE_LIMITS)}</p>
          </div>
          <h2 className={cx(styles.statsHeading, styles.reveal)}>{t('stats.heading')}</h2>
          <div className={cx(styles.statTile, styles.statInk, styles.reveal)}>
            <p className={styles.statFigure}>{t('stats.f2')}</p>
            <p className={styles.statCaption}>{t('stats.c2')}</p>
          </div>
          <div className={cx(styles.statTile, styles.statMid, styles.reveal)}>
            <p className={styles.statFigure}>{t('stats.f3')}</p>
            <p className={styles.statCaption}>{t('stats.c3')}</p>
          </div>
        </section>

        <Pricing startHref={startHref} signedIn={signedIn} />

        {/* ── 7. Questions ── */}
        <section className={cx(styles.chapter, styles.faq)} data-tone="light" id="faq">
          <div className={styles.faqAside}>
            <h2 className={styles.chapterHeading}>{t('faq.heading')}</h2>
            <div className={styles.faqPhoto}>
              <Image src="/landing/close-up-of-an-acoustic-guitar-being.jpg" alt={t('photos.acoustic')} fill sizes="(max-width: 760px) 100vw, 30vw" />
            </div>
          </div>
          <div className={styles.faqList}>
            {[0, 1, 2, 3, 4, 5, 6].map(n => (
              <details key={n} name="faq" className={cx(styles.faqItem, styles.reveal)} open={n === 0}>
                <summary>
                  {t(`faq.q${n}`)}
                  <span className={styles.plus} aria-hidden="true" />
                </summary>
                <p>{t(`faq.a${n}`, FREE_LIMITS)}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ── 8. The action tile ── */}
        <section className={cx(styles.chapter, styles.cta)} data-tone="dark">
          <div className={styles.ctaFlank}>
            <Image src="/landing/a-close-view-of-a-vintage-guitar.jpg" alt={t('cta.photoAlt')} fill sizes="20vw" />
          </div>
          <div className={cx(styles.ctaTile, styles.reveal)}>
            <h2 className={styles.ctaHeading}>{t('cta.heading')}</h2>
            <p className={styles.ctaText}>{t('cta.text')}</p>
            <div className={styles.actions}>
              <Link href={startHref} className={cx(styles.button, styles.buttonInk)}>{signedIn ? t('nav.openApp') : t('cta.btn')}</Link>
              {!signedIn && <GuestButton ink />}
            </div>
          </div>
          <div className={cx(styles.ctaFlank, styles.ctaFlankColour)} aria-hidden="true" />
        </section>
      </main>

      {/* ── 9. Footer: the contact is the headline ── */}
      <footer className={cx(styles.chapter, styles.footer)} data-tone="gold">
        <div className={styles.footerTop}>
          <p>{t('footer.note1')}<br />{t('footer.note2')}</p>
          <div className={styles.footerPhoto}>
            <Image src="/landing/charvel-san-dimas-koa-floyd-rose-closeup.jpg" alt={t('photos.bridge')} fill sizes="(max-width: 760px) 100vw, 34vw" />
          </div>
          <a href="#top" className={styles.footerTopLink}>{t('footer.top')}</a>
        </div>
        <div className={styles.footerContact}>
          <p className={styles.footerContactLabel}>{t('footer.contactLabel')}</p>
          <a href={`mailto:${CONTACT_EMAIL}`} className={styles.footerEmail}>
            hello<wbr />@riffroutine.com
          </a>
        </div>
        <div className={styles.footerMeta}>
          <nav className={styles.footerLinks} aria-label="Legal">
            <Link href="/help">{tHelp('help')}</Link>
            <Link href="/privacy">{t('footer.privacy')}</Link>
            <Link href="/terms">{t('footer.terms')}</Link>
            <Link href="/contact">{t('footer.contact')}</Link>
          </nav>
          <p className={styles.credits}>
            {t('footer.photos')}{' '}
            {credits.map((c, i) => (
              <span key={c.page}>
                <a href={c.page} target="_blank" rel="noopener noreferrer">“{c.title}”</a> by {c.creator}, <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer">{c.license}</a>
                {i < credits.length - 1 ? '; ' : ', via Wikimedia Commons.'}
              </span>
            ))}
          </p>
          <p>{t('footer.copyright', { year: new Date().getFullYear() })}</p>
        </div>
      </footer>
    </div>
  );
}

// ── In without an account: straight to the app, no form ────────────────────────
function GuestButton({ ink = false }: { ink?: boolean }) {
  const t = useTranslations('LandingPage.guest');
  const locale = useLocale();
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');

  const enter = async () => {
    setState('loading');
    const path = await signInAsGuest(locale).catch(() => null);
    if (path) router.push(path);
    else setState('error');
  };

  return (
    <>
      <button type="button" onClick={enter} disabled={state === 'loading'} className={cx(styles.button, styles.buttonLine, ink && styles.buttonLineInk)}>
        {state === 'loading' ? t('loading') : t('btn')}
      </button>
      {state === 'error' && <p className={styles.guestError} role="alert">{t('error')}</p>}
    </>
  );
}

// ── 6. Pricing: the ticket, with what each plan includes ───────────────────────
// Only what the code really limits (lib/subscription, lib/audioCloud): the player and the tools are the same in both.
const PLAN_ROWS = ['routines', 'exercises', 'included', 'player', 'stats', 'recordings'] as const;

function Pricing({ startHref, signedIn }: { startHref: string; signedIn: boolean }) {
  const t = useTranslations('LandingPage.pricing');
  const tNav = useTranslations('LandingPage.nav');
  const locale = useLocale();
  const price = (amount: number) => formatPrice(amount, locale);

  return (
    <section className={cx(styles.chapter, styles.pricing)} data-tone="dark" id="pricing">
      <h2 className={cx(styles.chapterHeading, styles.reveal)}>{t('heading')}</h2>
      <div className={cx(styles.ticket, styles.reveal)}>
        <div className={styles.ticketMain}>
          <table className={styles.plans}>
            <thead>
              <tr><td /><th scope="col">{t('free')}</th><th scope="col">{t('pro')}</th></tr>
            </thead>
            <tbody>
              {PLAN_ROWS.map(row => (
                <tr key={row}>
                  <th scope="row">{t(`rows.${row}`)}</th>
                  <td>{t(`rows.${row}Free`, FREE_LIMITS)}</td>
                  <td>{t(`rows.${row}Pro`, { recordings: CLOUD_MAX_TRACKS })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={styles.ticketStub}>
          <p className={styles.ticketPriceSub}>{t('pro')}</p>
          <p className={styles.ticketPrice}>{price(PLAN_PRICES.monthly)}</p>
          <p className={styles.ticketPriceSub}>
            {t('priceSub', { annual: price(PLAN_PRICES.annual) })}<br />{t('lifetime', { price: price(PLAN_PRICES.lifetime) })}
          </p>
          <Link href={startHref} className={styles.ticketButton}>{signedIn ? tNav('openApp') : t('cta')}</Link>
        </div>
        <span className={cx(styles.notch, styles.notchTop)} aria-hidden="true" />
        <span className={cx(styles.notch, styles.notchBottom)} aria-hidden="true" />
      </div>
      <p className={cx(styles.pricingNote, styles.reveal)}>{t('note')}</p>
    </section>
  );
}

// ── 1b. It listens: the result of a pass, as the app shows it ──────────────────
function Listen({ startHref }: { startHref: string }) {
  const t = useTranslations('LandingPage.listen');
  const [n, setN] = useState(1); // the second pass: the one that shows progress
  const pass = SAMPLE_PASSES[n];
  const prev = n > 0 ? SAMPLE_PASSES[n - 1] : null;

  return (
    <section className={cx(styles.chapter, styles.listen)} data-tone="gold" id="listen">
      <div className={styles.listenCopy}>
        <h2 className={styles.chapterHeading}>{t('heading')}</h2>
        <ol className={styles.listenPoints}>
          {[1, 2, 3].map(i => (
            <li key={i} className={styles.reveal}>
              <p className={styles.listenPointTitle}>{t(`b${i}Title`)}</p>
              <p className={styles.listenPointText}>{t(`b${i}Text`)}</p>
            </li>
          ))}
        </ol>
        <div className={styles.listenAction}>
          <Link href={startHref} className={cx(styles.button, styles.buttonInk)}>{t('cta')}</Link>
          <p className={styles.listenNote}>{t('ctaNote')}</p>
        </div>
      </div>

      <div className={styles.listenStage}>
        <div className={cx(styles.ui, styles.passCard)} data-ui>
          <div className={styles.uiHead}>
            <p className={styles.uiTitle}>{t('ui.title')}</p>
            <p className={styles.uiMeta}>{t('ui.meta', { bpm: PASS_BPM })}</p>
          </div>

          <div className={styles.passTabs} role="tablist" aria-label={t('ui.passes')}>
            {SAMPLE_PASSES.map((_, i) => (
              <button key={i} role="tab" aria-selected={n === i} onClick={() => setN(i)}
                className={cx(styles.passTab, n === i && styles.passTabActive)}>
                {t('ui.pass', { n: i + 1 })}
              </button>
            ))}
          </div>

          <div className={styles.passScore} key={n} aria-live="polite">
            <div>
              <p className={styles.uiLabel}>{t('ui.label')}</p>
              <p className={styles.passPct}>{pass.pct} <small>%</small></p>
            </div>
            <p className={styles.uiMeta}>
              {prev ? <>{t('ui.prev', { pct: prev.pct })} <span className={styles.passDelta}>+{pass.pct - prev.pct}</span></> : t('ui.first', { bpm: PASS_BPM })}
            </p>
          </div>

          {/* The score's bars, each tinted by how it went, its notes underneath */}
          <div className={styles.passBars} aria-hidden="true">
            {pass.bars.map((bar, i) => (
              <div key={i} className={styles.passBar} data-level={bar.level}>
                <span className={styles.passBarHead}>{t('ui.bar', { n: i + 1 })} · {bar.pct}%</span>
                <span className={styles.passNotes}>
                  {bar.marks.map((m, j) => <span key={j} data-mark={m} />)}
                </span>
              </div>
            ))}
          </div>

          <p className={styles.passCounts}>
            <span data-mark="hit">{t('ui.hit', { count: pass.hit })}</span>
            <span data-mark="off">{t('ui.off', { count: pass.off })}</span>
            <span data-mark="missed">{t('ui.missed', { count: pass.missed })}</span>
          </p>

          <div className={styles.passTip}>
            <p className={styles.uiLabel}>{t('ui.tipLabel')}</p>
            <p>{n === 0 ? t('ui.tip1', { ms: PASS_LATE_MS }) : t('ui.tip2', pass.weak)}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── 2. Inside the app: pick a screen, see it at true size ──────────────────────
function Showcase() {
  const t = useTranslations('LandingPage');
  const [active, setActive] = useState<ShowcaseKey>('library');

  return (
    <section className={cx(styles.chapter, styles.showcase)} data-tone="light" id="app">
      <div className={styles.showcaseIndex}>
        <h2 className={styles.showcaseHeading}>{t('showcase.heading')}</h2>
        <div className={styles.indexList} role="tablist" aria-label={t('showcase.heading')}>
          {SHOWCASE.map(key => (
            <button
              key={key}
              role="tab"
              aria-selected={active === key}
              aria-controls="showcase-stage"
              onClick={() => setActive(key)}
              className={cx(styles.indexItem, active === key && styles.indexItemActive)}
            >
              {t(`showcase.${key}`)}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.stage} id="showcase-stage" role="tabpanel">
        <div className={styles.sheet} key={active} data-ui>
          {active === 'library' && <LibraryFragment />}
          {active === 'routine' && <RoutineFragment />}
          {active === 'player' && <PlayerFragment />}
          {active === 'year' && <YearFragment />}
        </div>
      </div>
    </section>
  );
}

function LibraryFragment() {
  const t = useTranslations('LandingPage.ui');
  return (
    <div className={styles.ui}>
      <div className={styles.uiHead}>
        <p className={styles.uiTitle}>{t('library')}</p>
        <p className={styles.uiMeta}>{t('exercises', { count: SAMPLE_EXERCISES.length })}</p>
      </div>
      <div className={styles.uiList}>
        {SAMPLE_EXERCISES.map(ex => (
          <div key={ex.title} className={styles.uiRow}>
            <div className={styles.uiRowMain}>
              <p className={styles.uiRowTitle}>{ex.title}</p>
              <p className={styles.uiRowMeta}>{t('level', { level: ex.level })} · {ex.techniques.join(' · ')}</p>
            </div>
            <div className={styles.uiBpm}>
              <p className={styles.uiBpmFigures}>
                <span><strong>{ex.current}</strong> {t('current')}</span>
                <span>{t('goal')} <strong>{ex.goal}</strong></span>
              </p>
              <div className={styles.uiTrack}><div className={styles.uiFill} style={{ width: `${Math.min(100, (ex.current / ex.goal) * 100)}%` }} /></div>
            </div>
            <span className={styles.uiPlay}>{t('play')}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RoutineFragment() {
  const t = useTranslations('LandingPage.ui');
  return (
    <div className={styles.ui}>
      <div className={styles.uiHead}>
        <p className={styles.uiTitle}>{t('routineName')}</p>
        <p className={styles.uiMeta}>{t('routineMeta', { count: SAMPLE_ROUTINE.length, minutes: ROUTINE_MINUTES })}</p>
      </div>
      <ol className={styles.uiList}>
        {SAMPLE_ROUTINE.map((row, i) => (
          <li key={row.title} className={styles.uiRow}>
            <span className={styles.uiIndex}>{i + 1}</span>
            <div className={styles.uiRowMain}>
              <p className={styles.uiRowTitle}>{row.title}</p>
              <p className={styles.uiRowMeta}>{t('atBpm', { bpm: row.bpm })}</p>
            </div>
            <span className={styles.uiFigure}>{row.minutes} <small>{t('min')}</small></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PlayerFragment() {
  const t = useTranslations('LandingPage.ui');
  const strings = ['e', 'B', 'G', 'D', 'A', 'E'];
  return (
    <div className={styles.ui}>
      <div className={styles.uiHead}>
        <p className={styles.uiTitle}>{SAMPLE_EXERCISES[3].title}</p>
        <span className={styles.uiPlay}>{t('savedProgress')}</span>
      </div>
      <div className={styles.uiPlayerBar}>
        <div>
          <p className={styles.uiLabel}>{t('metronome')}</p>
          <p className={styles.uiBig}>122 <small>BPM</small></p>
        </div>
        <div>
          <p className={styles.uiLabel}>{t('practising')}</p>
          <p className={cx(styles.uiBig, styles.uiGold)}>4:12 <small>/ 10:00</small></p>
        </div>
      </div>
      <div className={styles.uiTab} aria-hidden="true">
        {SAMPLE_TAB.map((frets, s) => (
          <div key={s} className={styles.uiTabString}>
            <span className={styles.uiTabName}>{strings[s]}</span>
            {frets.map((f, i) => <span key={i} className={cx(styles.uiTabCell, i === 4 && styles.uiTabNow)}>{f}</span>)}
          </div>
        ))}
      </div>
    </div>
  );
}

function YearFragment() {
  const t = useTranslations('LandingPage.ui');
  const tone = (m: number) => (m === 0 ? 0 : m < 20 ? 1 : m < 35 ? 2 : m < 50 ? 3 : 4);
  return (
    <div className={styles.ui}>
      <div className={styles.uiKpis}>
        <div><p className={styles.uiLabel}>{t('totalTime')}</p><p className={styles.uiBig}>{Math.floor(HEATMAP_MINUTES / 60)} <small>{t('hours')}</small></p></div>
        <div><p className={styles.uiLabel}>{t('activeDays')}</p><p className={styles.uiBig}>{HEATMAP_ACTIVE_DAYS} <small>{t('days')}</small></p></div>
        <div><p className={styles.uiLabel}>{t('streak')}</p><p className={cx(styles.uiBig, styles.uiGold)}>{HEATMAP_STREAK} <small>{t('days')}</small></p></div>
      </div>
      <p className={styles.uiLabel}>{t('lastMonths')}</p>
      <div className={styles.uiHeatmap}>
        {HEATMAP.map((m, i) => <span key={i} data-level={tone(m)} />)}
      </div>
      <p className={styles.uiLegend}>{t('less')} <span data-level="1" /><span data-level="2" /><span data-level="3" /><span data-level="4" /> {t('more')}</p>
    </div>
  );
}

// ── 3. Find your tempo: the reader sets it, the card on the left answers ───────
function Tempo({ startHref }: { startHref: string }) {
  const t = useTranslations('LandingPage.tempo');
  const tNav = useTranslations('LandingPage.nav');
  const [bpm, setBpm] = useState(120);
  const [sub, setSub] = useState<Subdivision>(4);
  const [goal, setGoal] = useState(140);

  const notesPerSecond = ((bpm * sub) / 60).toFixed(1);
  const pct = goal > 0 ? Math.round((bpm / goal) * 100) : 0;

  return (
    <section className={cx(styles.chapter, styles.tempo)} data-tone="dark" id="tempo">
      <div className={styles.tempoField}>
        <div className={styles.tempoCard} data-ui aria-live="polite">
          <p className={styles.uiLabel}>{t('outTitle')}</p>
          <p className={styles.tempoFigure}>{bpm} <small>BPM</small></p>
          <p className={styles.uiMeta}>{t(`sub${sub}`)} · {t('outNotes', { nps: notesPerSecond })}</p>
          <div className={styles.uiTrack}><div className={styles.uiFill} style={{ width: `${Math.min(100, pct)}%` }} /></div>
          <p className={styles.uiMeta}>{t('outGoal', { pct, goal })}</p>
          <table className={styles.tempoTable}>
            <thead><tr><th>{t('outTo')}</th><th>{t('outSet')}</th></tr></thead>
            <tbody>
              {SUBDIVISIONS.map(s => (
                <tr key={s} className={s === sub ? styles.tempoRowActive : undefined}>
                  <td>{t(`sub${s}`)}</td>
                  <td>{metronomeFor(bpm, sub, s)} <small>BPM</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={styles.tempoBlocks}>
        <h2 className={styles.chapterHeading}>{t('heading')}</h2>

        <div className={cx(styles.tempoBlock, styles.reveal)}>
          <p className={styles.blockTitle}>{t('b1Title')}</p>
          <p className={styles.blockText}>{t('b1Text')}</p>
          <label className={styles.control}>
            <span>{t('b1Control')} <strong>{bpm} BPM</strong></span>
            <input type="range" min={40} max={240} value={bpm} onChange={e => setBpm(Number(e.target.value))} />
          </label>
        </div>

        <div className={cx(styles.tempoBlock, styles.reveal)}>
          <p className={styles.blockTitle}>{t('b2Title')}</p>
          <p className={styles.blockText}>{t('b2Text')}</p>
          <div className={styles.control}>
            <span>{t('b2Control')}</span>
            <div className={styles.segmented} role="radiogroup" aria-label={t('b2Control')}>
              {SUBDIVISIONS.map(s => (
                <button key={s} role="radio" aria-checked={sub === s} aria-label={t(`sub${s}`)} onClick={() => setSub(s)} className={cx(styles.segment, sub === s && styles.segmentActive)}>{s}</button>
              ))}
            </div>
          </div>
        </div>

        <div className={cx(styles.tempoBlock, styles.reveal)}>
          <p className={styles.blockTitle}>{t('b3Title')}</p>
          <p className={styles.blockText}>{t('b3Text')}</p>
          <label className={styles.control}>
            <span>{t('b3Control')}</span>
            <span className={styles.numberField}>
              <input type="number" min={40} max={400} value={goal} onChange={e => setGoal(Math.max(0, Number(e.target.value)))} />
              BPM
            </span>
          </label>
        </div>

        <div className={cx(styles.tempoBlock, styles.reveal)}>
          <p className={styles.blockTitle}>{t('b4Title')}</p>
          <p className={styles.blockText}>{t('b4Text')}</p>
          <Link href={startHref} className={styles.button}>{tNav('start')}</Link>
        </div>
      </div>
    </section>
  );
}

// ── 4. How it works: one slider drives the clause and the screen ───────────────
function HowItWorks() {
  const t = useTranslations('LandingPage.how');
  const ui = useTranslations('LandingPage.ui');
  const [stage, setStage] = useState(1);
  const ex = SAMPLE_EXERCISES[1];

  return (
    <section className={cx(styles.chapter, styles.how)} data-tone="dark">
      <div className={styles.howClause}>
        <h2 className={styles.howHeading} key={stage} aria-live="polite">{t(`s${stage}`)}</h2>
      </div>
      <div className={styles.howStage}>
        <div className={styles.howFragment} key={stage} data-ui>
          {stage === 1 && (
            <div className={styles.ui}>
              {(['included1', 'included2'] as const).map(key => (
                <div key={key} className={styles.uiRow}>
                  <div className={styles.uiRowMain}>
                    <p className={styles.uiRowTitle}>{t(key)}</p>
                    <p className={styles.uiRowMeta}>{t('included')}</p>
                  </div>
                  <span className={styles.uiPlay}>{ui('play')}</span>
                </div>
              ))}
              <div className={styles.uiDrop}>
                <p className={styles.uiTitle}>{t('dropTitle')}</p>
                <p className={styles.uiMeta}>{t('dropFormats')}</p>
              </div>
              <div className={styles.uiRow}>
                <div className={styles.uiRowMain}>
                  <p className={styles.uiRowTitle}>{t('fileName')}</p>
                  <p className={styles.uiRowMeta}>48 KB</p>
                </div>
                <svg className={styles.uiCheck} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
              </div>
            </div>
          )}
          {stage === 2 && (
            <div className={styles.ui}>
              <p className={styles.uiTitle}>{ex.title}</p>
              <div className={styles.uiKpis}>
                <div><p className={styles.uiLabel}>{t('suggested')}</p><p className={styles.uiBig}>80 <small>BPM</small></p></div>
                <div><p className={styles.uiLabel}>{ui('goal')}</p><p className={cx(styles.uiBig, styles.uiGold)}>{ex.goal} <small>BPM</small></p></div>
              </div>
              <div className={styles.uiTrack}><div className={styles.uiFill} style={{ width: `${(80 / ex.goal) * 100}%` }} /></div>
            </div>
          )}
          {stage === 3 && (
            <div className={styles.ui}>
              <p className={styles.uiLabel}>{t('timer')}</p>
              <p className={styles.uiBig}>03:12 <small>/ 10:00</small></p>
              <div className={styles.uiTrack}><div className={styles.uiFill} style={{ width: '32%' }} /></div>
              <p className={styles.uiMeta}>{t('next', { name: SAMPLE_ROUTINE[3].title })}</p>
            </div>
          )}
          {stage === 4 && (
            <div className={styles.ui}>
              <p className={styles.uiLabel}>{t('logged')}</p>
              <p className={cx(styles.uiBig, styles.uiGold)}>{ex.current} <small>BPM</small></p>
              <div className={styles.uiTrack}><div className={styles.uiFill} style={{ width: `${(ex.current / ex.goal) * 100}%` }} /></div>
              <p className={styles.uiMeta}>{t('vsLast', { delta: 8 })} · {Math.round((ex.current / ex.goal) * 100)}% / {ex.goal} BPM</p>
            </div>
          )}
        </div>
      </div>
      <div className={styles.howSlider}>
        <input
          type="range"
          min={1}
          max={4}
          step={1}
          value={stage}
          onChange={e => setStage(Number(e.target.value))}
          aria-label={t('label')}
          aria-valuetext={t(`n${stage}`)}
          style={{ '--progress': `${((stage - 1) / 3) * 100}%` } as React.CSSProperties}
        />
        <ol className={styles.howStops}>
          {[1, 2, 3, 4].map(n => (
            <li key={n}>
              <button onClick={() => setStage(n)} className={cx(styles.howStop, stage === n && styles.howStopActive)}>{t(`n${n}`)}</button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
