// Tool presets: catalog tool rows that open a tool already set up (an ear-training level, a backing
// track to improvise over). Written in content/catalog/<collection>/collection.json and indexed into
// lib/catalog/toolPresets.json by scripts/build-catalog.mjs; the row's slug is "<tool>--<name>".

import index from './catalog/toolPresets.json';
import type { EarMode, IntervalDirection } from './earTraining';

export interface EarTrainingPreset {
    mode: EarMode;
    /** 1–4, as EAR_LEVELS numbers them. */
    level: number;
    direction?: IntervalDirection;
}

export interface ImprovisationPreset {
    /** An official backing track (user_id null). */
    trackId: string;
}

export type ToolPreset =
    | { tool: 'earTraining'; preset: EarTrainingPreset }
    | { tool: 'improvisation'; preset: ImprovisationPreset };

const PRESETS = index as Record<string, ToolPreset>;

/** The preset a catalog tool row opens with, if it is one. */
export const presetFor = (slug: string | null | undefined): ToolPreset | null => (slug ? PRESETS[slug] ?? null : null);
