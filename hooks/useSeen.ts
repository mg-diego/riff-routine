import { useEffect, useRef, useState } from 'react';

/** True once the element has been near the viewport (work that a long list shouldn't do for every row). */
export function useSeen<T extends Element>(enabled = true) {
    const ref = useRef<T>(null);
    const [seen, setSeen] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el || !enabled || seen) return;
        const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) setSeen(true); }, { rootMargin: '200px' });
        io.observe(el);
        return () => io.disconnect();
    }, [enabled, seen]);
    return [ref, seen] as const;
}
