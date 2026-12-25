import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { loadPlanCandidates, planMinutes, savePlanRoutine, type PlanCandidate, type PlanItem } from '@/lib/autoPlan';
import { buildTodayPlan } from '@/lib/firstWeek';
import { isPlanCurrent, leadItem, readTodayPlan, writeTodayPlan, type PlanRequest, type StoredPlan } from '@/lib/todayPlan';

/**
 * The plan of the day, the same one on the home and on the routines page: loads what it is made
 * from, keeps it still (lib/todayPlan) and starts it as the "Today's plan" routine. Null while the
 * answers behind it load.
 */
export function useTodayPlan(asking: PlanRequest | null) {
  const t = useTranslations('AutoPlan');
  const locale = useLocale();
  const router = useRouter();
  const { userId, minutes, focus, level } = asking ?? {};
  // Callers may pass a new object on every render
  const request: PlanRequest | null = useMemo(() => (userId ? { userId, minutes: minutes!, focus: focus!, level: level! } : null),
    [userId, minutes, focus, level]);
  const [candidates, setCandidates] = useState<PlanCandidate[] | null>(null);
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);

  const ready = !!request;
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    loadPlanCandidates()
      .then(rows => { if (alive) setCandidates(rows); })
      .catch(() => { if (alive) { setCandidates([]); setFailed(true); } });
    return () => { alive = false; };
  }, [ready]);

  // The same plan on every visit until it's finished or "Another plan" is pressed (lib/todayPlan)
  const [asked, setAsked] = useState<StoredPlan | null>(null);
  const stored: StoredPlan | null = useMemo(() => {
    if (!candidates || !request) return null;
    const kept = asked ?? readTodayPlan();
    if (isPlanCurrent(kept, request, candidates)) return kept;
    return { ...request, createdAt: new Date().toISOString(), plan: buildTodayPlan(candidates, request.minutes, request.focus, request.level) };
  }, [candidates, request, asked]);
  useEffect(() => { if (stored?.plan.length) writeTodayPlan(stored); }, [stored]);
  const plan: PlanItem[] = useMemo(() => stored?.plan ?? [], [stored]);
  const another = () => {
    if (!candidates || !request) return;
    setAsked({ ...request, createdAt: new Date().toISOString(), plan: buildTodayPlan(candidates, request.minutes, request.focus, request.level) });
  };
  const byId = useMemo(() => new Map((candidates ?? []).map(c => [c.exercise.id, c])), [candidates]);
  const total = planMinutes(plan);

  const lead = useMemo(() => leadItem(plan, candidates ?? []), [plan, candidates]);

  const start = async () => {
    if (!plan.length) return;
    setStarting(true);
    try {
      const date = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'short' });
      const id = await savePlanRoutine(plan, t('routineTitle'), t('routineDescription', { minutes: total, date }));
      router.push(`/practice?routine=${id}`);
    } catch {
      setFailed(true);
      setStarting(false);
    }
  };

  return { candidates, plan, byId, total, lead, starting, failed, start, another };
}
