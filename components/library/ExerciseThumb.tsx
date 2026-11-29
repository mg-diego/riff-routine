"use client";

import React, { useState } from 'react';
import type { Area } from '@/lib/taxonomy';
import { isCoverUrl } from '@/lib/covers';
import { cx } from '@/lib/cx';
import { AreaGlyph } from './AreaGlyph';
import styles from './AreaGlyph.module.css';

interface ExerciseThumbProps {
  area: Area;
  coverUrl?: string | null;
  /** Accessible name (the translated area, or the song for a cover). */
  label: string;
  size?: 'md' | 'lg' | 'xl';
  className?: string;
}

/** Album cover when the exercise has one; the area glyph otherwise. */
export function ExerciseThumb({ area, coverUrl, label, size = 'md', className }: ExerciseThumbProps) {
  const [broken, setBroken] = useState(false);

  if (!broken && isCoverUrl(coverUrl)) {
    return (
      <span className={cx(styles.tile, styles.cover, styles[size], className)} title={label}>
        <img src={coverUrl} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
      </span>
    );
  }
  return <AreaGlyph area={area} label={label} size={size} className={className} />;
}
