import { useMemo } from 'react';
import { CHROMATIC_NOTES, SCALES } from '@/lib/constants';
import { computeScalePositions } from '@/lib/scalePositions';

export function useScaleLogic(rootNote: string, scaleKey: string, viewMode: string, t: any) {
  const scaleData = SCALES[scaleKey];

  const scaleNotes = useMemo(() => {
    const rootIndex = CHROMATIC_NOTES.indexOf(rootNote);
    return scaleData.intervals.map((interval: number) => CHROMATIC_NOTES[(rootIndex + interval) % 12]);
  }, [rootNote, scaleKey, scaleData]);

  const positionsData = useMemo(
    () => (viewMode === 'full' ? null : computeScalePositions(rootNote, scaleData, (key, values) => t(key, values))),
    [viewMode, t, rootNote, scaleData],
  );

  return { scaleData, scaleNotes, positionsData };
}