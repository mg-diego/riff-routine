"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { fetchOwnRoutines, type RoutineSummary } from '@/lib/routineList';
import { fetchPlanPrefs } from '@/lib/planPrefs';
import type { PlanRequest } from '@/lib/todayPlan';
import { SUBSCRIPTION_TIERS, SubscriptionTier } from '@/lib/constants';
import { FREE_TIER_LIMITS, fetchSubscriptionTier, isFreeTier } from '@/lib/subscription';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { RoutinesPageHeader } from '@/components/routines/RoutinesPageHeader';
import { RoutineCard } from '@/components/routines/RoutineCard';
import { DeleteConfirmModal } from '@/components/ui/DeleteConfirmModal';
import { useTranslations } from 'next-intl';
import { BecomeProModal } from '@/components/ui/BecomeProModal';
import { PlanCard } from '@/components/routines/PlanCard';
import { RoutineTemplates } from '@/components/routines/RoutineTemplates';
import styles from './page.module.css';
import ui from '@/components/ui/ui.module.css';

export default function RoutinesPage() {
  const router = useRouter();
  const t = useTranslations('RoutinesPage');
  const p = useTranslations('BecomeProModal');

  const [routines, setRoutines] = useState<RoutineSummary[]>([]);
  const [planRequest, setPlanRequest] = useState<PlanRequest | null>(null);
  const [userTier, setUserTier] = useState<SubscriptionTier>(SUBSCRIPTION_TIERS.FREE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [routineToDelete, setRoutineToDelete] = useState<RoutineSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showProModal, setShowProModal] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const [tier, own, prefs] = await Promise.all([
          fetchSubscriptionTier(user.id),
          fetchOwnRoutines(user.id).catch(e => { console.error(e); if (alive) setError(t('errors.loadFailed')); return []; }),
          fetchPlanPrefs(user.id),
        ]);
        if (!alive) return;
        setUserTier(tier);
        setRoutines(own);
        setPlanRequest(prefs);
      }
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirmDelete = async () => {
    if (!routineToDelete) return;
    setIsDeleting(true);
    setError(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(t('errors.unauthenticated'));

      const result = await supabase
        .from('routines')
        .delete()
        .eq('id', routineToDelete.id)
        .eq('user_id', user.id);

      if (result.error) throw result.error;

      setRoutines(prev => prev.filter(r => r.id !== routineToDelete.id));
      setRoutineToDelete(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIsDeleting(false);
    }
  };

  // The automatic plan's routine is not listed and never counts against the free limit.
  const canCreateRoutine = !isFreeTier(userTier) || routines.length < FREE_TIER_LIMITS.routines;
  const isLocked = (routine: RoutineSummary) => isFreeTier(userTier) && routines.indexOf(routine) >= FREE_TIER_LIMITS.routines;

  const handleCreateClick = () => {
    if (canCreateRoutine) {
      emitAppEvent(APP_EVENTS.OPEN_NEW_ROUTINE_MODAL);
      router.push('/routines/new');
    } else {
      setShowProModal(true);
    }
  };

  return (
    <div>
      <RoutinesPageHeader
        count={routines.length}
        loading={loading}
        canCreateRoutine={canCreateRoutine}
        onCreateClick={handleCreateClick}
      />

      {error && (
        <div className={`alert-error ${styles.row}`}>
          <span>⚠ {error}</span>
          <button onClick={() => setError(null)} className={ui.dangerTextButton}>✕</button>
        </div>
      )}

      <PlanCard request={planRequest} />

      {loading ? (
        <div className="loader-container">
          <span className="loader" />
        </div>
      ) : (
        <>
          {routines.length === 0 ? (
            <div className="empty-state">
              <p className={styles.titleText}>{t('emptyState.title')}</p>
              <p className={styles.subtitleText}>{t('emptyState.subtitle')}</p>
            </div>
          ) : (
            <div className={styles.grid}>
              {routines.map(routine => (
                <RoutineCard key={routine.id} routine={routine} readonly={isLocked(routine)} onDelete={() => setRoutineToDelete(routine)} />
              ))}
            </div>
          )}
          <RoutineTemplates routines={routines} isLocked={isLocked} canCreate={canCreateRoutine} onLimit={() => setShowProModal(true)} />
        </>
      )}

      {routineToDelete && (
        <DeleteConfirmModal
          title={t('deleteModal.title')}
          itemName={routineToDelete.title}
          warningMessage={t('deleteModal.warning')}
          isDeleting={isDeleting}
          onConfirm={confirmDelete}
          onCancel={() => setRoutineToDelete(null)}
        />
      )}

      {showProModal && (
        <BecomeProModal onClose={() => setShowProModal(false)} description={p('routineLimit')} />
      )}
    </div>
  );
}
