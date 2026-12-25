"use client";

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { goalBpm } from '@/lib/bpmGoal';
import { fetchBpmGoals } from '@/lib/library';
import { setExerciseGoal } from '@/lib/tempoGoals';
import { changedRows, dropIndex, moveRow, type RoutineRow } from '@/lib/routineEdit';
import { Routine, Exercise } from '@/lib/types';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { RoutineHeader } from '@/components/routines/detail/RoutineHeader';
import { RoutineTimeline } from '@/components/routines/detail/RoutineTimeline';
import { AddExerciseModal } from '@/components/routines/detail/AddExerciseModal';
import { RoutineExerciseItem, type RoutineExerciseDetail } from '@/components/routines/detail/RoutineExerciseItem';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { cx } from '@/lib/cx';
import styles from './page.module.css';
import ui from '@/components/ui/ui.module.css';

const COLUMNS = 'id, routine_id, exercise_id, order_index, target_bpm, target_duration_seconds, exercises (*)';

const toRow = ({ id, routine_id, exercise_id, order_index, target_bpm, target_duration_seconds }: RoutineExerciseDetail) =>
  ({ id, routine_id, exercise_id, order_index, target_bpm, target_duration_seconds });

/** A routine: its time, its exercises in order and the button to start it. Every change saves itself. */
export default function RoutineDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const t = useTranslations('RoutineDetailsPage');
  const { formatExercise, formatExerciseList } = useTranslatedExercise();

  const [routine, setRoutine] = useState<Routine | null>(null);
  const [rows, setRows] = useState<RoutineExerciseDetail[]>([]);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(0);
  const [showAddModal, setShowAddModal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Changes that could not be saved, by what they change: "Try again" repeats them. */
  const failedRef = useRef(new Map<string, () => Promise<void>>());
  const [saveFailed, setSaveFailed] = useState(false);
  const [removed, setRemoved] = useState<RoutineExerciseDetail | null>(null);

  // What is on screen now, for the saves that wait their turn
  const rowsRef = useRef<RoutineExerciseDetail[]>([]);
  const savedRef = useRef(new Map<string, RoutineRow>());
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const show = (next: RoutineExerciseDetail[]) => { rowsRef.current = next; setRows(next); };

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); return; }

      const [{ data: routineData }, { data: all }, { data: items, error: itemsError }] = await Promise.all([
        supabase.from('routines').select('*').eq('id', params.id).eq('user_id', user.id).single(),
        supabase.from('exercises').select('*').or(`user_id.eq.${user.id},user_id.is.null`).order('created_at', { ascending: false }),
        supabase.from('routine_exercises').select(COLUMNS).eq('routine_id', params.id).order('order_index', { ascending: true }),
      ]);
      if (!alive) return;
      if (!routineData) { setLoading(false); return; }

      const ids = (items ?? []).map(i => i.exercise_id as string);
      const [goals, { data: logs }] = await Promise.all([
        fetchBpmGoals(ids),
        supabase.from('practice_logs').select('exercise_id, created_at').in('exercise_id', ids)
          .eq('user_id', user.id).order('created_at', { ascending: false }),
      ]);
      if (!alive) return;
      const lastPlayed = new Map<string, string>();
      for (const l of logs ?? []) if (!lastPlayed.has(l.exercise_id)) lastPlayed.set(l.exercise_id, l.created_at);

      const list = ((items ?? []) as unknown as RoutineExerciseDetail[]).map(item => detail(item, goals, lastPlayed.get(item.exercise_id) ?? null));
      savedRef.current = new Map(list.map(r => [r.id, r]));
      show(list);
      setRoutine(routineData as Routine);
      setAllExercises(formatExerciseList((all ?? []) as Exercise[]));
      if (itemsError) setError(t('errors.loadFailed'));
      setLoading(false);
    })().catch(e => {
      console.error(e);
      if (alive) { setError(t('errors.loadFailed')); setLoading(false); }
    });
    return () => { alive = false; };
    // Only another routine loads again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const detail = (item: RoutineExerciseDetail, goals: Map<string, number | null>, lastPlayedAt: string | null): RoutineExerciseDetail => {
    const exercise = [item.exercises].flat()[0] as Exercise;
    return {
      ...item, lastPlayedAt,
      // The exercise's one goal (lib/bpmGoal): editing it here changes it everywhere
      target_bpm: goalBpm({ exercise: goals.get(item.exercise_id) ?? exercise?.bpm_goal, routine: item.target_bpm }),
      exercises: formatExercise(exercise),
    };
  };

  /** One change at a time, in the order they were made. */
  const enqueue = (what: string, job: () => Promise<void>) => {
    setSaving(n => n + 1);
    queueRef.current = queueRef.current.then(job)
      .then(() => { failedRef.current.delete(what); }, e => { console.error(e); failedRef.current.set(what, job); })
      .finally(() => { setSaveFailed(failedRef.current.size > 0); setSaving(n => n - 1); });
  };
  const retry = () => { for (const [what, job] of [...failedRef.current]) enqueue(what, job); };

  /** Brings the saved routine up to what is on screen. */
  const saveRows = () => enqueue('rows', async () => {
    for (const id of [...savedRef.current.keys()].filter(k => !rowsRef.current.some(r => r.id === k))) {
      const { error: deleteError } = await supabase.from('routine_exercises').delete().eq('id', id);
      if (deleteError) throw deleteError;
      savedRef.current.delete(id);
    }
    for (const row of changedRows(rowsRef.current, savedRef.current)) {
      const before = savedRef.current.get(row.id);
      if (!before || before.target_bpm === row.target_bpm) continue;
      // An active tempo goal may keep its own target: the row then shows that one
      const bpm = await setExerciseGoal(row.exercise_id, row.target_bpm);
      if (bpm !== row.target_bpm) show(rowsRef.current.map(r => (r.id === row.id && r.target_bpm === row.target_bpm ? { ...r, target_bpm: bpm } : r)));
    }
    const changed = changedRows(rowsRef.current, savedRef.current);
    if (!changed.length) return;
    const { error: saveError } = await supabase.from('routine_exercises').upsert(changed.map(toRow));
    if (saveError) throw saveError;
    for (const r of changed) savedRef.current.set(r.id, r);
  });

  const handleUpdateRoutine = (field: 'title' | 'description', value: string) => {
    setRoutine(prev => (prev ? { ...prev, [field]: value } : prev));
    enqueue(field, async () => {
      const { error: saveError } = await supabase.from('routines').update({ [field]: value || null }).eq('id', params.id);
      if (saveError) throw saveError;
    });
  };

  const handleUpdate = (id: string, patch: Partial<RoutineRow>) => {
    show(rowsRef.current.map(r => (r.id === id ? { ...r, ...patch } : r)));
    saveRows();
  };

  const handleMove = (from: number, to: number) => {
    if (to < 0 || to >= rowsRef.current.length || from === to) return;
    show(moveRow(rowsRef.current, from, to));
    saveRows();
  };

  const handleAdd = (exerciseId: string) => {
    setShowAddModal(false);
    setRemoved(null);
    enqueue(`add ${exerciseId}`, async () => {
      const order_index = Math.max(-1, ...rowsRef.current.map(r => r.order_index)) + 1;
      const { data, error: insertError } = await supabase.from('routine_exercises')
        .insert([{ routine_id: params.id, exercise_id: exerciseId, order_index, target_duration_seconds: 300 }])
        .select(COLUMNS).single();
      if (insertError) throw insertError;
      const added = detail(data as unknown as RoutineExerciseDetail, await fetchBpmGoals([exerciseId]), null);
      savedRef.current.set(added.id, added);
      show([...rowsRef.current, added]);
    });
  };

  const handleRemove = (id: string) => {
    const row = rowsRef.current.find(r => r.id === id);
    if (!row) return;
    show(rowsRef.current.filter(r => r.id !== id));
    setRemoved(row);
    saveRows();
  };

  const undoRemove = () => {
    if (!removed) return;
    const at = rowsRef.current.filter(r => r.order_index < removed.order_index).length;
    show(moveRow([...rowsRef.current, removed], rowsRef.current.length, at));
    setRemoved(null);
    saveRows();
  };

  const start = async () => {
    await queueRef.current;
    emitAppEvent(APP_EVENTS.PLAY_ROUTINE);
    router.push(`/practice?routine=${params.id}`);
  };

  // ── Dragging a row by its handle (mouse or finger) ─────────────────────────
  const listRef = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number; height: number } | null>(null);
  const handleDragStart = (from: number, e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const handle = e.currentTarget;
    const startY = e.clientY;
    const rects = [...listRef.current!.children].map(el => { const { top, height } = el.getBoundingClientRect(); return { top, height }; });
    let to = from;
    handle.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const dy = ev.clientY - startY;
      to = dropIndex(rects, from, dy);
      setDrag({ from, to, dy, height: rects[from].height });
    };
    const end = (ev: PointerEvent) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      setDrag(null);
      if (ev.type === 'pointerup') handleMove(from, to);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };
  const offsetOf = (i: number) => {
    if (!drag) return 0;
    if (i === drag.from) return drag.dy;
    if (i > drag.from && i <= drag.to) return -drag.height;
    if (i < drag.from && i >= drag.to) return drag.height;
    return 0;
  };

  if (loading) return <div className="loader-container"><span className="loader" /></div>;
  if (!routine) return <div className={styles.notFound}>{error ?? t('errors.notFound')}</div>;

  const minutesOf = (r: RoutineExerciseDetail) => Math.round((r.target_duration_seconds ?? 0) / 60);

  return (
    <div>
      {showAddModal && (
        <AddExerciseModal
          exercises={allExercises}
          selectedIds={new Set(rows.map(r => r.exercise_id))}
          onAdd={handleAdd}
          onClose={() => setShowAddModal(false)}
        />
      )}

      <RoutineHeader
        routine={routine}
        minutes={Math.round(rows.reduce((n, r) => n + (r.target_duration_seconds ?? 0), 0) / 60)}
        exerciseCount={rows.length}
        onStart={start}
        onUpdateRoutine={handleUpdateRoutine}
      />

      {error && <div className={`alert-error ${styles.row}`} role="alert">{error}</div>}
      {saveFailed && (
        <div className={`alert-error ${styles.row}`} role="alert">
          <span>{t('errors.saveFailed')}</span>
          <button type="button" onClick={retry} className={styles.undo}>{t('retry')}</button>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="empty-state">
          <p className={styles.titleText}>{t('emptyState.title')}</p>
          <p className={styles.subtitleText}>{t('emptyState.subtitle')}</p>
        </div>
      ) : (
        <>
          <RoutineTimeline items={rows.map(r => ({ id: r.id, title: r.exercises.title, minutes: minutesOf(r) }))} />
          <ol ref={listRef} className={cx(styles.list, drag && styles.listDragging)}>
            {rows.map((r, i) => (
              <RoutineExerciseItem
                key={r.id}
                item={r}
                index={i}
                count={rows.length}
                offset={offsetOf(i)}
                dragging={drag?.from === i}
                onDragStart={handleDragStart}
                onMove={handleMove}
                onUpdate={handleUpdate}
                onRemove={handleRemove}
              />
            ))}
          </ol>
        </>
      )}

      <div className={styles.foot}>
        <button type="button" className={ui.pillSecondary} onClick={() => setShowAddModal(true)}>{t('addExercise')}</button>
        <p className={styles.status} role="status">
          {removed ? <>{t('removed', { title: removed.exercises.title })}<button type="button" className={styles.undo} onClick={undoRemove}>{t('undo')}</button></>
            : saving > 0 ? t('saving') : saveFailed ? null : t('autosave')}
        </p>
      </div>
    </div>
  );
}
