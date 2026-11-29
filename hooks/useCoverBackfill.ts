import { useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import type { Exercise } from '@/lib/types';
import { findCover } from '@/app/actions/covers';

/** Lookups per library visit, so a big first import doesn't fire dozens of requests at once. */
const MAX_PER_VISIT = 12;

/**
 * The user's own exercises that were never looked up (`cover_url === null`) get
 * their cover found and saved once, in the background ('' when nothing matches).
 * Catalog rows (not the user's to write) and player tools are skipped. `undefined` means the
 * column doesn't exist yet (migration not run), so nothing is written.
 */
export function useCoverBackfill<T extends Exercise>(
  exercises: T[],
  setExercises: React.Dispatch<React.SetStateAction<T[]>>,
) {
  const tried = useRef(new Set<string>());
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  useEffect(() => {
    const pending = exercises
      .filter(ex => ex.cover_url === null && !tried.current.has(ex.id)
        && ex.user_id != null && ex.kind !== 'tool')
      .slice(0, MAX_PER_VISIT);
    if (!pending.length) return;
    pending.forEach(ex => tried.current.add(ex.id));

    // Not cancelled when `exercises` changes (each save below changes it); only on unmount.
    (async () => {
      for (const ex of pending) {
        if (!mounted.current) return;
        const found = await findCover(ex.title).catch(() => undefined);
        if (found === undefined) continue; // network error: try again next visit
        const cover_url = found?.url ?? '';
        const { error } = await supabase.from('exercises').update({ cover_url }).eq('id', ex.id);
        if (error || !mounted.current) continue;
        setExercises(prev => prev.map(e => (e.id === ex.id ? { ...e, cover_url } : e)));
      }
    })();
  }, [exercises, setExercises]);
}
