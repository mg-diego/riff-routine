import { useLocale } from 'next-intl';
import { Exercise } from '@/lib/types';

/**
 * Catalog exercises carry their text per locale in `translations`; the `title`
 * and `notes` columns hold the default-locale text. Own exercises pass through.
 * Queries that select explicit columns must include `translations` for this to apply.
 */
export function useTranslatedExercise() {
  const locale = useLocale();

  const formatExercise = <T extends Exercise>(exercise: T): T => {
    const text = exercise?.translations?.[locale];
    if (!text) return exercise;
    return {
      ...exercise,
      title: text.title || exercise.title,
      notes: text.notes ?? exercise.notes,
    };
  };

  const formatExerciseList = <T extends Exercise>(exercises: T[]): T[] => exercises.map(formatExercise);

  return { formatExercise, formatExerciseList };
}
