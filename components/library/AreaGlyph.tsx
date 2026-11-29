import React from 'react';
import type { Area } from '@/lib/taxonomy';
import { cx } from '@/lib/cx';
import styles from './AreaGlyph.module.css';

/** Line glyphs on a 24px grid, drawn with currentColor (no fills except small dots). */
const GLYPHS: Record<Area, React.ReactNode> = {
  // Guitar pick
  technique: (
    <path d="M12 21C8.2 16.8 4.5 11.6 4.5 7.6 4.5 4.6 8 3 12 3s7.5 1.6 7.5 4.6c0 4-3.7 9.2-7.5 13.4z" />
  ),
  // Metronome with its pendulum
  rhythm: (
    <>
      <path d="M8.5 3h7l3 18h-13z" />
      <path d="M12 17l4-10" />
      <path d="M7.2 17h9.6" />
    </>
  ),
  // Staff with a note head
  theory: (
    <>
      <path d="M3 9h18M3 13h18M3 17h18" opacity="0.5" />
      <ellipse cx="10" cy="15" rx="3" ry="2.2" transform="rotate(-20 10 15)" fill="currentColor" stroke="none" />
      <path d="M12.8 14.2V3.5" />
    </>
  ),
  // Ear
  ear: (
    <>
      <path d="M6 9a6 6 0 1 1 12 0c0 5.5-5.5 5.5-5.5 9.5a3 3 0 0 1-6 0" />
      <path d="M14.5 9a2.5 2.5 0 0 0-5 0v.5a2 2 0 1 1 0 4" />
    </>
  ),
  // Spark
  creativity: (
    <>
      <path d="M11 3l1.7 5.3L18 10l-5.3 1.7L11 17l-1.7-5.3L4 10l5.3-1.7z" />
      <path d="M18.5 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />
    </>
  ),
  // Record
  repertoire: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 5.5a6.5 6.5 0 0 1 6.5 6.5" opacity="0.55" />
    </>
  ),
};

interface AreaGlyphProps {
  area: Area;
  /** Accessible name (the translated area). */
  label: string;
  size?: 'md' | 'lg' | 'xl';
  className?: string;
}

/** Square tile that identifies an exercise's area at a glance in lists. */
export function AreaGlyph({ area, label, size = 'md', className }: AreaGlyphProps) {
  return (
    <span role="img" aria-label={label} title={label} className={cx(styles.tile, styles[size], className)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {GLYPHS[area]}
      </svg>
    </span>
  );
}
