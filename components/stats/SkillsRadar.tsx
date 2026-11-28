"use client";

import React, { useState } from 'react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { useTranslations } from 'next-intl';
import { AREAS, type Area } from '@/lib/taxonomy';
import { untouchedAreas } from '@/lib/practiceStats';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { usePracticeBreakdown } from '@/hooks/usePracticeBreakdown';
import styles from './SkillsRadar.module.css';

interface Props { dateFilter: string; }

interface RadarPoint { area: Area; subject: string; minutes: number; share: number; hint: string; }

// "45 min" / "3 h 20 min": short units read the same in Spanish and English.
const timeStr = (minutes: number) => {
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
};

/** Recharts clones this with active/payload; everything else comes in the data point. */
function AreaTooltip({ active, payload, shareLabel }: {
  active?: boolean; payload?: { payload: RadarPoint }[]; shareLabel: (pct: number) => string;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className={styles.tooltipLabelBox} style={{ border: '1px solid var(--gold)' }}>
      <p className={styles.text} style={{ color: 'var(--gold)' }}>{point.subject}</p>
      <p className={styles.tooltipLabelText}>{timeStr(point.minutes)} · {shareLabel(point.share)}</p>
      <p className={styles.tooltipLabelBoxText}>{point.hint}</p>
    </div>
  );
}

/** Practice time per area (taxonomy), as a radar, plus the areas left untouched. */
export function SkillsRadar({ dateFilter }: Props) {
  const t = useTranslations('SkillsRadar');
  const { t: tx, areaLabel } = useTaxonomy();
  const { loading, breakdown } = usePracticeBreakdown(dateFilter);
  const [showLegend, setShowLegend] = useState(false);

  if (loading) return (
    <div className={styles.row}>
      <span className="loader" />
    </div>
  );

  if (!breakdown || breakdown.totalMinutes <= 0) return (
    <div className={styles.noDataStack}>
      <h3 className={styles.titleSubheading}>{t('title')}</h3>
      <p className={styles.noDataText}>{t('noData')}</p>
    </div>
  );

  const total = breakdown.totalMinutes;
  const data: RadarPoint[] = AREAS.map(a => ({
    area: a,
    subject: areaLabel(a),
    minutes: Math.round(breakdown.byArea[a]),
    share: total > 0 ? Math.round((breakdown.byArea[a] / total) * 100) : 0,
    hint: tx(`areaHints.${a}`),
  }));
  const missing = untouchedAreas(breakdown);


  return (
    <div className={styles.titleStack}>
      <button
        onClick={() => setShowLegend(v => !v)}
        title={showLegend ? t('closeLegend') : t('openLegend')}
        aria-label={showLegend ? t('closeLegend') : t('openLegend')}
        aria-pressed={showLegend}
        className={styles.button} style={{ background: showLegend ? 'rgba(255,255,255,0.1)' : 'transparent' }}
      >
        {showLegend ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
        )}
      </button>

      <h3 className={styles.titleSubheading}>{showLegend ? t('legendTitle') : t('title')}</h3>

      {showLegend ? (
        <div className={`logs-scroll ${styles.stack}`}>
          {AREAS.map(a => (
            <div key={a} className={styles.box} style={{ borderLeft: '3px solid var(--gold)' }}>
              <h4 className={styles.subheading} style={{ color: 'var(--gold)' }}>
                {areaLabel(a)} <span className={styles.legendTime}>{timeStr(breakdown.byArea[a])}</span>
              </h4>
              <p className={styles.titleStackText}>{tx(`areaHints.${a}`)}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.tooltipLabel}>
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="78%" data={data}>
              <PolarGrid stroke="var(--line-strong)" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: 'var(--muted)', fontSize: 12, fontWeight: 500 }} />
              <PolarRadiusAxis axisLine={false} tick={false} />
              <Radar name={t('tooltipLabel')} dataKey="minutes" stroke="var(--gold)" fill="var(--gold)" fillOpacity={0.18} strokeWidth={2} />
              <Tooltip content={<AreaTooltip shareLabel={pct => t('share', { pct })} />} cursor={false} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      )}

      {!showLegend && (
        <p className={styles.footerNoteText}>
          {missing.length === 0
            ? t('allCovered')
            : t('untouched', { areas: missing.map(areaLabel).join(', ') })}
        </p>
      )}
    </div>
  );
}
