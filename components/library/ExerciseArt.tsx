"use client";

import { useMemo, useState } from 'react';
import type { Exercise } from '@/lib/types';
import { exerciseArt, parseBar } from '@/lib/tabPreview';
import { useSeen } from '@/hooks/useSeen';
import { useTabPreview } from '@/hooks/useTabPreview';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import { AreaGlyph } from './AreaGlyph';
import { TabLines } from './TabLines';
import styles from './ExerciseArt.module.css';

interface Props {
  /** Already translated. */
  exercise: Exercise;
  /** 'thumb': the first notes, in a list. 'hero': the first bar, large. */
  size?: 'thumb' | 'hero';
  /** On its own ground, all the same shape in a list. The class name can set `--art-height`. */
  framed?: boolean;
  className?: string;
}

const THUMB_BEATS = 8;
const HERO_BEATS = 16;

/** The picture of an exercise: its album cover if it has one, else the start of its tab, else its area's glyph. */
export function ExerciseArt({ exercise, size = 'thumb', framed, className }: Props) {
  const t = useTranslations('ExerciseArt');
  const { describe } = useTaxonomy();
  const [broken, setBroken] = useState(false);
  const cover = broken ? null : exercise.cover_url;
  const hasCover = exerciseArt(cover, false) === 'cover';
  const [ref, seen] = useSeen<HTMLSpanElement>(!hasCover);
  const loaded = useTabPreview(exercise, !hasCover && seen);
  const preview = seen ? loaded : undefined;
  const bar = useMemo(() => {
    if (!preview) return [];
    return size === 'hero' ? parseBar(preview.bars[0]).slice(0, HERO_BEATS) : preview.bars.flatMap(parseBar).slice(0, THUMB_BEATS);
  }, [preview, size]);

  const art = exerciseArt(cover, !!preview);
  const box = cx(styles.box, styles[size], framed && styles.framed, className);
  if (art === 'cover') {
    return (
      <span className={cx(box, framed && styles.withCover)}>
        {/* A square in a wide frame: the cover itself, blurred, fills the sides */}
        {framed && <img src={cover!} alt="" aria-hidden="true" loading="lazy" decoding="async" className={styles.backdrop} />}
        <img src={cover!} alt="" loading="lazy" decoding="async" className={styles.cover} onError={() => setBroken(true)} />
      </span>
    );
  }
  if (art === 'tab') {
    const label = t('tab', { title: exercise.title });
    return (
      <span ref={ref} className={box}>
        {size === 'hero'
          ? <TabLines bars={[bar]} strings={preview!.strings} width={620} gap={34} fontSize={bar.length > 12 ? 20 : 24} sheet label={label} />
          : <TabLines bars={[bar]} strings={preview!.strings} width={220} gap={11} fontSize={12} label={label} />}
      </span>
    );
  }
  // While the tab loads the box keeps its height and stays empty
  if (preview === undefined) return <span ref={ref} className={box} aria-hidden="true" />;
  const d = describe(exercise);
  return <span ref={ref} className={box}><AreaGlyph area={d.area} label={d.areaLabel} size={size === 'hero' ? 'xl' : 'lg'} className={size === 'hero' ? styles.bigGlyph : undefined} /></span>;
}
