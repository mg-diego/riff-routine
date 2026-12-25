import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';

const GAP = 12;
const EDGE = 16;

/**
 * Where a panel opened from the practice room's sidebar goes: beside the sidebar, over the score,
 * level with its button (the sidebar scrolls and clips, and is narrower than these panels).
 * Undefined when it isn't in the sidebar or it is closed.
 */
export function useSidePanel(open: boolean, inSidebar: boolean, anchor: RefObject<HTMLElement | null>): CSSProperties | undefined {
  const [style, setStyle] = useState<CSSProperties>();
  useLayoutEffect(() => {
    if (!open || !inSidebar) return;
    const place = () => {
      const button = anchor.current?.querySelector('button')?.getBoundingClientRect();
      const side = anchor.current?.closest('aside')?.getBoundingClientRect();
      if (!button || !side) return;
      // The top half of the screen at most, so a tall panel keeps room to scroll below.
      const top = Math.max(EDGE, Math.min(button.top, window.innerHeight * 0.35));
      setStyle({ position: 'fixed', top, right: window.innerWidth - side.left + GAP, left: 'auto', maxHeight: window.innerHeight - top - EDGE, overflowY: 'auto' });
    };
    place();
    window.addEventListener('resize', place);
    // The sidebar may still be unfolding.
    const aside = anchor.current?.closest('aside');
    const observer = new ResizeObserver(place);
    if (aside) observer.observe(aside);
    return () => { window.removeEventListener('resize', place); observer.disconnect(); };
  }, [open, inSidebar, anchor]);
  return open && inSidebar ? style : undefined;
}
