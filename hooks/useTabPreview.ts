import { useEffect, useState } from 'react';
import { loadTabPreview, type PreviewSource, type TabPreview } from '@/lib/tabPreview';

/** The first bars of an exercise's tab: undefined while they load, null when there is none. */
export function useTabPreview(exercise: PreviewSource | null, enabled = true): TabPreview | null | undefined {
    const key = exercise && enabled ? `${exercise.id} ${exercise.file_url ?? ''}` : null;
    const [loaded, setLoaded] = useState<{ key: string; preview: TabPreview | null } | null>(null);

    useEffect(() => {
        if (!key || !exercise) return;
        let alive = true;
        loadTabPreview(exercise)
            .catch(() => null)
            .then(preview => { if (alive) setLoaded({ key, preview }); });
        return () => { alive = false; };
        // The key says which exercise and file: a new object for the same one doesn't load again.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    if (!key) return null;
    return loaded?.key === key ? loaded.preview : undefined;
}
