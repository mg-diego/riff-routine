"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { nearGoals, type NearGoal } from '@/lib/nearGoal';
import { MIN_RESUME_SECONDS, localDayKey, practisedDays } from '@/lib/practiceDay';
import { supabase } from '@/lib/supabase';
import { fetchPracticeLevel, type PracticeLevel } from '@/lib/playerLevel';
import { useTranslations } from 'next-intl';
import { formatKpiTime } from '@/lib/utils';
import { Exercise } from '@/lib/types';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { isMissingColumnError } from '@/lib/dbErrors';
import { readAnswers, saveWeeklyDays, type PracticeFocus } from '@/lib/firstSession';
import {
  DEFAULT_TODAY_MINUTES, focusToolLink, nextDiscovery, practiceDayCount, readSeenDiscoveries, weekDays,
  weekDaySeconds, lastWeekSoFarSeconds,
  type Discovery,
} from '@/lib/firstWeek';
import { TodayPlanCard } from '@/components/home/TodayPlanCard';
import { NearGoals } from '@/components/home/NearGoals';
import { WeekGoal } from '@/components/home/WeekGoal';
import { DiscoveryCard } from '@/components/home/DiscoveryCard';

/** Sessions the home looks at: fewer than this means it has the whole history. */
const SESSIONS_LIMIT = 50;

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

  // docs/primera-experiencia.md, phase 2: plan of the day, weekly goal, one new thing a day.
  // The old shared demo can't save a plan: it keeps the plain card.
  const [isDemo, setIsDemo] = useState(false);
  const [planMinutesPref, setPlanMinutesPref] = useState(DEFAULT_TODAY_MINUTES);
  const [focus, setFocus] = useState<PracticeFocus[] | null>(null);
  const [level, setLevel] = useState<PracticeLevel | null>(null);
  const [weekFlags, setWeekFlags] = useState<boolean[]>(() => Array(7).fill(false));
  const [weeklyTarget, setWeeklyTarget] = useState<number | null>(null);
  const [todaySeconds, setTodaySeconds] = useState(0);
  const [discoveryInputs, setDiscoveryInputs] = useState<{ practiceDays: number; ownScore: boolean; ownRoutine: boolean } | null>(null);
  const [seenDiscoveries, setSeenDiscoveries] = useState<Set<Discovery>>(() => new Set());
  useEffect(() => { setSeenDiscoveries(readSeenDiscoveries()); }, []);
  // The answers behind the plan are known: building it earlier would make another one
  const [planReady, setPlanReady] = useState(false);
  const [todayPlan, setTodayPlan] = useState<{ slugs: string[]; leadId: string | null } | null>(null);
  const [weekSeconds, setWeekSeconds] = useState<number[]>(() => Array(7).fill(0));
  const [prevWeekSeconds, setPrevWeekSeconds] = useState(0);
  const [lastRoutine, setLastRoutine] = useState<{ id: string; name: string; startedAt: string; durationSeconds: number } | null>(null);
  const [near, setNear] = useState<NearGoal[]>([]);

  // ── Pending invites ────────────────────────────────────────────────────────
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  // ──────────────────────────────────────────────────────────────────────────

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
    setLevel(await fetchPracticeLevel(user.id));
    setIsDemo(!!profile?.is_demo);
    setPlanReady(true);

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
      .select('id, started_at, total_duration_seconds, routine_id, routines(title, kind)')
      .eq('user_id', user.id)
      .not('total_duration_seconds', 'is', null)
      .order('started_at', { ascending: false })
      .limit(SESSIONS_LIMIT);

    // A new account (never finished the first session, nothing practised yet) starts at the welcome
    if (profile && !profile.has_completed_onboarding && !profile.is_demo && sessions && sessions.length === 0) {
      router.replace('/welcome');
      return;
    }

    if (sessions && sessions.length > 0) {
      // Their last routine, to pick it up again: not the plan's own one (the card above has today's),
      // nor a session of a few seconds.
      for (const s of sessions) {
        const routine = [s.routines].flat()[0] as { title: string; kind: string | null } | null | undefined;
        if (!s.routine_id || !routine || routine.kind === 'plan' || (s.total_duration_seconds ?? 0) < MIN_RESUME_SECONDS) continue;
        setLastRoutine({ id: s.routine_id, name: routine.title, startedAt: s.started_at, durationSeconds: s.total_duration_seconds ?? 0 });
        break;
      }

      // Days of this week with enough practice (the weekly goal, not a streak to keep)
      const counted = practisedDays(sessions, [], { wholeHistory: sessions.length < SESSIONS_LIMIT });
      const starts = sessions.map(s => s.started_at).filter(s => counted.has(localDayKey(s)));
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

      // Time per day of this calendar week, and last week up to the same moment
      setWeekSeconds(weekDaySeconds(sessions));
      setPrevWeekSeconds(lastWeekSoFarSeconds(sessions));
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

    if (logs && exercises) setNear(nearGoals(exercises, logs));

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

  // The new thing of the day. It waits for today's plan: an activity the plan
  // already brings isn't new for today, so the next one shows instead.
  const focusSlug = focusToolLink(focus).slug;
  const discovery: Discovery | null = !discoveryInputs || (!isDemo && todayPlan === null) ? null
    : nextDiscovery(discoveryInputs.practiceDays, {
      ownScore: discoveryInputs.ownScore,
      ownRoutine: discoveryInputs.ownRoutine,
      focusTool: !!focusSlug && !!todayPlan?.slugs.includes(focusSlug),
    }, seenDiscoveries);
  const dismissDiscovery = () => setSeenDiscoveries(readSeenDiscoveries());
  const weekDone = weekFlags.filter(Boolean).length;
  const weekMet = weeklyTarget !== null && weekDone >= weeklyTarget;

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
        {/* What to practise now, already prepared */}
        {!isDemo && (planReady && userId
          ? <TodayPlanCard className={styles.planCard} userId={userId} minutes={planMinutesPref} focus={focus} level={level} todaySeconds={todaySeconds} onPlan={setTodayPlan} />
          : <div className={styles.planLoading} aria-hidden="true" />)}

        {/* The week: days against the goal, time, and minutes per day */}
        <WeekGoal
          className={styles.week}
          days={weekFlags}
          seconds={weekSeconds}
          prevSeconds={prevWeekSeconds}
          target={weeklyTarget}
          onTarget={chooseWeeklyTarget}
          loading={loading}
        />

        <NearGoals className={styles.near} items={near.filter(n => n.exerciseId !== todayPlan?.leadId)} loading={loading} />

        {/* The new thing of the day while there is one; then their last routine, or free practice */}
        {discovery ? (
          <DiscoveryCard className={styles.third} discovery={discovery} focus={focus} onDone={dismissDiscovery} />
        ) : (
          <section className={styles.freeCard}>
            <div>
              <p className={styles.cardLabel}>{lastRoutine ? t('mainCta.continue') : t('mainCta.startNow')}</p>
              <h2 className={styles.freeTitle}>{lastRoutine?.name ?? t('secondaryCta.title')}</h2>
              <p className={styles.freeDesc}>
                {lastRoutine
                  ? t('mainCta.lastSession', { time: timeAgo(lastRoutine.startedAt, t), duration: formatKpiTime(lastRoutine.durationSeconds, t('time.min')) })
                  : t('secondaryCta.desc')}
              </p>
            </div>
            <button onClick={() => router.push(lastRoutine ? `/practice?routine=${lastRoutine.id}` : '/practice')} className={styles.secondaryButton}>
              {lastRoutine ? t('mainCta.btnContinue') : t('secondaryCta.btn')}
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
