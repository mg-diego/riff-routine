"use client";

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import type { PlanReason } from '@/lib/autoPlan';
import { useTaxonomy } from '@/hooks/useTaxonomy';

/** Why an item is in the automatic plan, in words (the plan page and the home's plan of the day). */
export function usePlanReasonText() {
    const t = useTranslations('AutoPlan');
    const { areaLabel } = useTaxonomy();

    return useCallback((r: PlanReason): string => {
        switch (r.kind) {
            case 'warmup': return t('reasons.warmup');
            case 'tempoGoal': return t('reasons.tempoGoal', { bpm: r.bpm, target: r.target });
            case 'accuracy': return t('reasons.accuracy', { pct: r.pct });
            case 'stubbornBars': return t('reasons.stubbornBars', { count: r.count });
            case 'rotation': return r.days === null ? t('reasons.rotationNever') : t('reasons.rotation', { days: r.days });
            case 'neglected': return t('reasons.neglected', { days: r.days });
            case 'area': return t('reasons.area', { area: areaLabel(r.area) });
            case 'new': return t('reasons.new');
        }
    }, [t, areaLabel]);
}
