"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useTranslations } from 'next-intl';
import { formatKpiTime } from '@/lib/utils';
import { Exercise } from '@/lib/types';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { isMissingColumnError } from '@/lib/dbErrors';
import { readAnswers, saveWeeklyDays, type PracticeFocus } from '@/lib/firstSession';
import {
  DEFAULT_TODAY_MINUTES, focusToolLink, isFirstWeek, nextDiscovery, practiceDayCount, readSeenDiscoveries, weekDays,
  type Discovery,
} from '@/lib/firstWeek';
import { TodayPlanCard } from '@/components/home/TodayPlanCard';
import { WeekGoal } from '@/components/home/WeekGoal';
import { DiscoveryCard } from '@/components/home/DiscoveryCard';

const Icons = {
  Guitar: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2v-4M9 21H5a2 2 0 0 1-2-2v-4m0 0h18" /></svg>,
  Routine: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>,
  Library: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>,
  Explore: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>,
  Stats: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg>,
  Play: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3" /></svg>,
  Clock: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>,
  Target: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></svg>,
  Upload: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
};
import styles from './page.module.css';
import { TEACHER_MODE_ENABLED } from '@/lib/features';
import { cx } from '@/lib/cx';

interface PendingInvite {
  id: string;
  teacher_id: string;
  teacher_name: string | null;
  teacher_avatar: string | null;
}

function timeAgo(isoString: string, t: any) {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return t('timeAgo.mins', { mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t('timeAgo.hours', { hours });
  const days = Math.floor(hours / 24);
  if (days === 1) return t('timeAgo.yesterday');
  return t('timeAgo.days', { days });
}

// ── Invite card ──────────────────────────────────────────────────────────────
function InviteCard({ invite, onAccept, onDecline }: {
  invite: PendingInvite;
  onAccept: (id: string, teacherId: string) => Promise<void>;
  onDecline: (id: string) => Promise<void>;
}) {
  const t = useTranslations('HomePage');
  const [loading, setLoading] = useState<'accept' | 'decline' | null>(null);
  const name = invite.teacher_name ?? t('invites.unknownTeacher');
  const initials = name.slice(0, 2).toUpperCase();

  const handle = async (action: 'accept' | 'decline') => {
    setLoading(action);
    if (action === 'accept') await onAccept(invite.id, invite.teacher_id);
    else await onDecline(invite.id);
    setLoading(null);
  };

  return (
    <div className={styles.badgeRow}>
      {/* Teacher avatar */}
      <div className={styles.row} style={{ background: invite.teacher_avatar ? 'transparent' : 'rgba(167,139,250,0.15)' }}>
        {invite.teacher_avatar
          ? <img src={invite.teacher_avatar} alt={name} className={styles.image} />
          : <span className={styles.label}>{initials}</span>
        }
      </div>

      {/* Text */}
      <div className={styles.badge}>
        <div className={styles.badgeRow2}>
          <span className={styles.badgeLabel}>
            {t('invites.badge')}
          </span>
        </div>
        <p className={styles.messageText}>
          {t('invites.message', { teacher: name })}
        </p>
      </div>

      {/* Actions */}
      <div className={styles.declineRow}>
        <button
          onClick={() => handle('decline')}
          disabled={!!loading}
          className={styles.declineButton} style={{ cursor: loading ? 'not-allowed' : 'pointer', opacity: loading === 'decline' ? 0.5 : 1 }}
        >
          {t('invites.decline')}
        </button>
        <button
          onClick={() => handle('accept')}
          disabled={!!loading}
          className={styles.acceptingButton} style={{ background: loading === 'accept' ? 'rgba(167,139,250,0.3)' : 'rgba(167,139,250,0.2)', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading === 'accept' ? 0.6 : 1 }}
        >
          {loading === 'accept' ? t('invites.accepting') : t('invites.accept')}
        </button>
      </div>
    </div>
  );
}
// ─────────────────────────────────────────────────────────────────────────────

export default function HomePage() {
  const router = useRouter();
  const t = useTranslations('HomePage');
  const { formatExerciseList } = useTranslatedExercise();

  const [userName, setUserName] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // First week (docs/primera-experiencia.md, phase 2): plan of the day, weekly goal, one new thing a day
  const [firstWeek, setFirstWeek] = useState(false);
  const [planMinutesPref, setPlanMinutesPref] = useState(DEFAULT_TODAY_MINUTES);
  const [focus, setFocus] = useState<PracticeFocus[] | null>(null);
  const [weekFlags, setWeekFlags] = useState<boolean[]>(() => Array(7).fill(false));
  const [weeklyTarget, setWeeklyTarget] = useState<number | null>(null);
  const [todaySeconds, setTodaySeconds] = useState(0);
  const [discoveryInputs, setDiscoveryInputs] = useState<{ practiceDays: number; ownScore: boolean; ownRoutine: boolean } | null>(null);
  const [seenDiscoveries, setSeenDiscoveries] = useState<Set<Discovery>>(() => new Set());
  useEffect(() => { setSeenDiscoveries(readSeenDiscoveries()); }, []);
  const [planSlugs, setPlanSlugs] = useState<string[] | null>(null);
  const [weekMinutes, setWeekMinutes] = useState(0);
  const [prevWeekMinutes, setPrevWeekMinutes] = useState(0);
  const [lastSession, setLastSession] = useState<{ routineName: string | null; startedAt: string; durationSeconds: number; routineId: string | null } | null>(null);
  const [closestExercise, setClosestExercise] = useState<{ title: string; pct: number; lastBpm: number; targetBpm: number; exerciseId: string } | null>(null);

  // ── Pending invites ────────────────────────────────────────────────────────
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  // ──────────────────────────────────────────────────────────────────────────

  const navSections = [
    { label: t('nav.practice.label'), href: '/practice', icon: Icons.Guitar, desc: t('nav.practice.desc') },
    { label: t('nav.library.label'), href: '/library', icon: Icons.Library, desc: t('nav.library.desc') },
    { label: t('nav.routines.label'), href: '/routines', icon: Icons.Routine, desc: t('nav.routines.desc') },
    { label: t('nav.plan.label'), href: '/routines/plan', icon: Icons.Target, desc: t('nav.plan.desc') },
    { label: t('nav.training.label'), href: '/training', icon: Icons.Explore, desc: t('nav.training.desc') },
    { label: t('nav.stats.label'), href: '/stats', icon: Icons.Stats, desc: t('nav.stats.desc') },
  ];

  useEffect(() => { fetchDashboardData(); }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    setUserId(user.id);

    const { data: profile } = await supabase
      .from('profiles')
      .select('username, has_completed_onboarding, is_demo, created_at')
      .eq('id', user.id)
      .single();
    setUserName(profile?.username || user.email?.split('@')[0] || t('defaultUser'));

    // The welcome answers and the weekly goal (migration 20261209; without it, the browser's copy)
    const { data: prefs, error: prefsError } = await supabase
      .from('profiles')
      .select('weekly_days, session_minutes, practice_focus')
      .eq('id', user.id)
      .single();
    const answers = readAnswers();
    if (prefsError && !isMissingColumnError(prefsError)) console.error('home prefs', prefsError);
    setWeeklyTarget(prefs?.weekly_days ?? null);
    setPlanMinutesPref(prefs?.session_minutes ?? answers?.minutes ?? DEFAULT_TODAY_MINUTES);
    const chosenFocus = (prefs?.practice_focus as PracticeFocus[] | null) ?? answers?.focus ?? null;
    setFocus(chosenFocus);
    setFirstWeek(!profile?.is_demo && isFirstWeek(profile?.created_at ?? user.created_at));

    // ── Fetch pending invites ──────────────────────────────────────────────
    if (TEACHER_MODE_ENABLED && user.email) {
      const { data: invites } = await supabase
        .from('teacher_students')
        .select('id, teacher_id, profiles:teacher_id(username, avatar_url)')
        .eq('invite_email', user.email.toLowerCase())
        .eq('status', 'pending');

      if (invites) {
        setPendingInvites(invites.map(i => ({
          id: i.id,
          teacher_id: i.teacher_id,
          teacher_name: (i.profiles as any)?.username ?? null,
          teacher_avatar: (i.profiles as any)?.avatar_url ?? null,
        })));
      }
    }
    // ──────────────────────────────────────────────────────────────────────

    const { data: sessions } = await supabase
      .from('practice_sessions')
      .select('id, started_at, total_duration_seconds, routine_id, routines(title)')
      .eq('user_id', user.id)
      .not('total_duration_seconds', 'is', null)
      .order('started_at', { ascending: false })
      .limit(50);

    // A new account (never finished the first session, nothing practised yet) starts at the welcome
    if (profile && !profile.has_completed_onboarding && !profile.is_demo && sessions && sessions.length === 0) {
      router.replace('/welcome');
      return;
    }

    if (sessions && sessions.length > 0) {
      const last = sessions[0];
      const routineData = last.routines as any;
      setLastSession({
        routineName: Array.isArray(routineData) ? routineData[0]?.title : routineData?.title || null,
        startedAt: last.started_at,
        durationSeconds: last.total_duration_seconds,
        routineId: last.routine_id,
      });

      // Days of this week with a saved session (the weekly goal, not a streak to keep)
      const starts = sessions.map(s => s.started_at);
      setWeekFlags(weekDays(starts));
      const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
      setTodaySeconds(sessions.filter(s => new Date(s.started_at) >= todayStart)
        .reduce((a, s) => a + (s.total_duration_seconds || 0), 0));

      // One new thing per practice day, skipping what they already did on their own
      const practiceDays = practiceDayCount(starts);
      if (!profile?.is_demo && nextDiscovery(practiceDays, {}, seenDiscoveries)) {
        const [{ data: ownScore }, { data: ownRoutine }] = await Promise.all([
          supabase.from('exercises').select('id').eq('user_id', user.id).not('file_url', 'is', null).limit(1),
          supabase.from('routines').select('id').eq('user_id', user.id).or('kind.is.null,kind.neq.plan').limit(1),
        ]);
        setDiscoveryInputs({ practiceDays, ownScore: !!ownScore?.length, ownRoutine: !!ownRoutine?.length });
      }

      const now = Date.now();
      const weekMs = 7 * 24 * 3600 * 1000;
      const weekSecs = sessions.filter(s => now - new Date(s.started_at).getTime() < weekMs).reduce((a, s) => a + (s.total_duration_seconds || 0), 0);
      const prevWeekSecs = sessions.filter(s => { const age = now - new Date(s.started_at).getTime(); return age >= weekMs && age < 2 * weekMs; }).reduce((a, s) => a + (s.total_duration_seconds || 0), 0);
      setWeekMinutes(Math.round(weekSecs / 60));
      setPrevWeekMinutes(Math.round(prevWeekSecs / 60));
    }

    const { data: logs } = await supabase
      .from('practice_logs')
      .select('exercise_id, bpm_used, created_at')
      .eq('user_id', user.id)
      .not('bpm_used', 'is', null)
      .order('created_at', { ascending: false });

    // Own exercises and saved catalog scores that have a goal (the view carries the user's goal).
    const { data: libraryRows } = await supabase
      .from('library_exercises')
      .select('id, user_id, title, bpm_goal, translations')
      .not('bpm_goal', 'is', null);
    const exercises = libraryRows ? formatExerciseList(libraryRows as Exercise[]) : null;

    if (logs && exercises) {
      const latestData: Record<string, { bpm: number; date: string }> = {};

      logs.forEach(l => {
        if (!(l.exercise_id in latestData)) {
          latestData[l.exercise_id] = { bpm: l.bpm_used, date: l.created_at };
        }
      });

      let best: typeof closestExercise & { score?: number } | null = null;
      const now = Date.now();

      exercises.forEach(ex => {
        const last = latestData[ex.id];
        if (!last || !ex.bpm_goal) return;

        const pct = Math.round((last.bpm / ex.bpm_goal) * 100);

        if (pct >= 60 && pct < 100) {
          const lastDate = new Date(last.date).getTime();
          const daysPassed = (now - lastDate) / (1000 * 60 * 60 * 24);

          const timePenalty = Math.min(daysPassed * 0.5, 30);
          const score = pct - timePenalty;

          if (!best || score > best.score!) {
            best = {
              title: ex.title,
              pct,
              lastBpm: last.bpm,
              targetBpm: ex.bpm_goal,
              exerciseId: ex.id,
              score
            };
          }
        }
      });

      setClosestExercise(best);
    }

    setLoading(false);
  };

  // ── Invite handlers ────────────────────────────────────────────────────────
  const handleAcceptInvite = async (inviteId: string, teacherId: string) => {
    if (!userId) return;
    await supabase
      .from('teacher_students')
      .update({ student_id: userId, status: 'active', invite_token: null, updated_at: new Date().toISOString() })
      .eq('id', inviteId);
    setPendingInvites(prev => prev.filter(i => i.id !== inviteId));
  };

  const handleDeclineInvite = async (inviteId: string) => {
    await supabase
      .from('teacher_students')
      .update({ status: 'removed', updated_at: new Date().toISOString() })
      .eq('id', inviteId);
    setPendingInvites(prev => prev.filter(i => i.id !== inviteId));
  };
  // ──────────────────────────────────────────────────────────────────────────

  const chooseWeeklyTarget = (days: number) => { setWeeklyTarget(days); saveWeeklyDays(days); };

  // The new thing of the day. In the first week it waits for today's plan: an activity the plan
  // already brings isn't new for today, so the next one shows instead.
  const focusSlug = focusToolLink(focus).slug;
  const discovery: Discovery | null = !discoveryInputs || (firstWeek && planSlugs === null) ? null
    : nextDiscovery(discoveryInputs.practiceDays, {
      ownScore: discoveryInputs.ownScore,
      ownRoutine: discoveryInputs.ownRoutine,
      focusTool: !!focusSlug && !!planSlugs?.includes(focusSlug),
    }, seenDiscoveries);
  const dismissDiscovery = () => setSeenDiscoveries(readSeenDiscoveries());
  const weekDone = weekFlags.filter(Boolean).length;
  const weekMet = weeklyTarget !== null && weekDone >= weeklyTarget;

  const weekDelta = weekMinutes - prevWeekMinutes;
  const greetingHour = new Date().getHours();
  const greeting = greetingHour < 13 ? t('greeting.morning') : greetingHour < 20 ? t('greeting.afternoon') : t('greeting.evening');

  return (
    <div className={styles.page}>

      {/* Title row: the greeting is the screen's h1 */}
      <header className={styles.titleRow}>
        <h1 className={styles.greeting}>
          {greeting}, <span className={styles.userName}>{loading ? '…' : userName}</span>
        </h1>
        <p className={styles.subline}>
          {weekMet ? t('hero.weekMet') : t('hero.noStreak')}
        </p>
      </header>

      {/* ── Pending invites ── */}
      {pendingInvites.length > 0 && (
        <div className={styles.stack}>
          {pendingInvites.map(invite => (
            <InviteCard
              key={invite.id}
              invite={invite}
              onAccept={handleAcceptInvite}
              onDecline={handleDeclineInvite}
            />
          ))}
        </div>
      )}

      <div className={styles.grid}>

        {/* Lead block: what to practise now. First week: today's prepared plan. */}
        {firstWeek ? (
          <TodayPlanCard className={styles.planCard} minutes={planMinutesPref} focus={focus} todaySeconds={todaySeconds} onPlanSlugs={setPlanSlugs} />
        ) : (
        <section
          className={styles.continueCard}
          onClick={() => lastSession?.routineId ? router.push(`/practice?routine=${lastSession.routineId}`) : router.push('/practice')}
        >
          <p className={styles.cardLabel}>
            {lastSession?.routineName ? t('mainCta.continue') : t('mainCta.startNow')}
          </p>
          <h2 className={styles.continueTitle}>
            {lastSession?.routineName || t('mainCta.freePractice')}
          </h2>
          {lastSession && (
            <p className={styles.continueMeta}>
              {t('mainCta.lastSession', { time: timeAgo(lastSession.startedAt, t), duration: formatKpiTime(lastSession.durationSeconds, t('time.min')) })}
            </p>
          )}
          <button className={styles.primaryButton}>
            <Icons.Play /> {lastSession?.routineName ? t('mainCta.btnContinue') : t('mainCta.btnOpenPlayer')}
          </button>
        </section>
        )}

        {/* Signature: the exercise closest to its BPM goal */}
        <section
          className={cx(styles.goalCard, closestExercise && styles.clickable)}
          onClick={() => closestExercise && router.push(`/library/${closestExercise.exerciseId}/history`)}
        >
          <p className={styles.cardLabel}>{t('kpis.almostThere')}</p>
          {loading ? (
            <p className={styles.dash}>—</p>
          ) : closestExercise ? (
            <>
              <h2 className={styles.goalTitle}>{closestExercise.title}</h2>
              <p className={styles.goalFigure}>
                {closestExercise.lastBpm}<span className={styles.goalOf}> / {closestExercise.targetBpm} BPM</span>
              </p>
              <div className={styles.goalTrack} aria-hidden="true">
                <div className={styles.goalFill} style={{ width: `${Math.min(closestExercise.pct, 100)}%` }} />
              </div>
              <p className={styles.goalMeta}>
                <span className={styles.goalPct}>{closestExercise.pct}%</span>
              </p>
            </>
          ) : (
            <p className={styles.goalEmpty}>{t('kpis.addBpmGoal')}</p>
          )}
        </section>

        {/* KPIs: one container split by a divider */}
        <section className={styles.kpis}>
          <WeekGoal days={weekFlags} target={weeklyTarget} onTarget={chooseWeeklyTarget} loading={loading} />
          <div className={styles.kpi}>
            <p className={styles.kpiLabel}><Icons.Clock /> {t('kpis.thisWeek')}</p>
            <p className={styles.kpiValue}>
              {loading ? '—' : formatKpiTime(weekMinutes * 60, t('time.min'))}
            </p>
            {!loading && prevWeekMinutes > 0 && (
              <p className={cx(styles.kpiDelta, weekDelta > 0 && styles.kpiDeltaUp)}>
                {weekDelta >= 0 ? '+' : '−'}{t('kpis.vsLastWeek', { delta: Math.abs(weekDelta) })}
              </p>
            )}
          </div>
        </section>

        {/* Free practice, or the new thing of the day while there is one */}
        {discovery ? (
          <DiscoveryCard className={styles.discoveryCard} discovery={discovery} focus={focus} onDone={dismissDiscovery} />
        ) : (
        <section className={styles.freeCard}>
          <div>
            <h2 className={styles.freeTitle}><Icons.Upload /> {t('secondaryCta.title')}</h2>
            <p className={styles.freeDesc}>{t('secondaryCta.desc')}</p>
          </div>
          <button onClick={() => router.push('/practice')} className={styles.secondaryButton}>
            {t('secondaryCta.btn')}
          </button>
        </section>
        )}
      </div>

      {/* Quick access */}
      <section>
        <h2 className={styles.sectionHeading}>{t('quickAccess')}</h2>
        <div className={styles.quickGrid}>
          {navSections.map(({ label, href, icon: Icon, desc }) => (
            <button key={href} onClick={() => router.push(href)} className={styles.quickItem}>
              <span className={styles.quickLabel}><Icon /> {label}</span>
              <span className={styles.quickDesc}>{desc}</span>
            </button>
          ))}
        </div>
      </section>

    </div>
  );
}
