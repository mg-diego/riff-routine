"use client";

// Shared building blocks for the tool panels (docs/ui-sala-practica.md): one horizontal bar of
// labelled controls, compact segmented pickers, a one-line hint, and reference info folded away.

import { useCallback, useId, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import styles from './PanelControls.module.css';

/** The tool's controls in one row (wraps on narrow screens). */
export function ControlBar({ children, className }: { children: ReactNode; className?: string }) {
    return <div className={cx(styles.bar, className)}>{children}</div>;
}

/** A small caps label with its control. Pass `labelId` to name a radiogroup inside. */
export function ControlGroup({ label, labelId, children, className }: {
    label: ReactNode; labelId?: string; children: ReactNode; className?: string;
}) {
    return (
        <div className={cx(styles.group, className)}>
            <span className={styles.label} id={labelId}>{label}</span>
            {children}
        </div>
    );
}

export interface SegmentedOption<T extends string | number> {
    value: T;
    /** Full name: on the selected option, and as the tooltip of the others. */
    label: string;
    /** Compact form for the options not selected (e.g. "4" for sixteenths). Without it, the label always shows. */
    short?: string;
    title?: string;
}

/**
 * One choice among a few, as a pill of options. With `short`, only the selected
 * option spells out its name, so seven subdivisions fit in one line.
 */
export function Segmented<T extends string | number>({ options, value, onChange, labelledBy, ariaLabel, className }: {
    options: SegmentedOption<T>[]; value: T; onChange: (v: T) => void;
    labelledBy?: string; ariaLabel?: string; className?: string;
}) {
    return (
        <div className={cx(styles.segmented, className)} role="radiogroup" aria-labelledby={labelledBy} aria-label={ariaLabel}>
            {options.map(o => {
                const on = o.value === value;
                return (
                    <button key={String(o.value)} type="button" role="radio" aria-checked={on}
                        className={cx(styles.segment, on && styles.segmentOn)}
                        title={o.title ?? (o.short && !on ? o.label : undefined)} aria-label={o.short ? o.label : undefined}
                        onClick={() => onChange(o.value)}>
                        {o.short ? (
                            <>
                                <span className={styles.segmentShort}>{o.short}</span>
                                {on && <span className={styles.segmentLabel}>{o.label}</span>}
                            </>
                        ) : o.label}
                    </button>
                );
            })}
        </div>
    );
}

/** One line of help under the controls; longer text is cut with the full text on hover. */
export function ControlHint({ children, title }: { children: ReactNode; title?: string }) {
    return <p className={styles.hint} title={title ?? (typeof children === 'string' ? children : undefined)}>{children}</p>;
}

const OPEN_KEY = 'riff-routine:panel-reference';

function readOpen(): Record<string, boolean> {
    try {
        const raw = JSON.parse(window.localStorage.getItem(OPEN_KEY) || '{}');
        return raw && typeof raw === 'object' ? raw : {};
    } catch {
        return {};
    }
}

/**
 * Reference info (equivalences, the bars of a pattern…): folded by default, and
 * remembered open or closed per `id` in this browser. The toggle and the content
 * are separate so the toggle can sit at the end of a row.
 */
export function useReference(id: string) {
    // Panels mount on the client only (after the player is ready), so storage can be read here.
    const [open, setOpen] = useState<boolean>(() => typeof window !== 'undefined' && readOpen()[id] === true);
    const panelId = useId();
    const toggle = useCallback(() => {
        setOpen(o => {
            try { window.localStorage.setItem(OPEN_KEY, JSON.stringify({ ...readOpen(), [id]: !o })); } catch { /* storage unavailable */ }
            return !o;
        });
    }, [id]);
    return { open, toggle, panelId };
}

export type ReferenceState = ReturnType<typeof useReference>;

export function ReferenceToggle({ state, children }: { state: ReferenceState; children: ReactNode }) {
    return (
        <button type="button" className={styles.refToggle} onClick={state.toggle} aria-expanded={state.open} aria-controls={state.panelId}>
            {children}
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"
                className={cx(styles.chev, state.open && styles.chevOpen)} aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
        </button>
    );
}

export function ReferencePanel({ state, children, className }: { state: ReferenceState; children: ReactNode; className?: string }) {
    if (!state.open) return null;
    return <div id={state.panelId} className={cx(styles.refPanel, className)}>{children}</div>;
}

/**
 * Focus mode (tools whose panel sits above the score): while something plays, the
 * controls fold to one line so the score has the room. "Change" opens them again
 * until the next play; stopping opens them too.
 */
export function useFocusMode(playing: boolean) {
    const [openedWhilePlaying, setOpenedWhilePlaying] = useState(false);
    const [wasPlaying, setWasPlaying] = useState(playing);
    // Every start or stop resets the manual "Change" (state adjusted while rendering, no effect).
    if (playing !== wasPlaying) {
        setWasPlaying(playing);
        setOpenedWhilePlaying(false);
    }
    const expand = useCallback(() => setOpenedWhilePlaying(true), []);
    return { collapsed: playing && !openedWhilePlaying, expand };
}

/** The folded panel: what is set, and a way back to the controls. */
export function FocusLine({ summary, onExpand }: { summary: ReactNode; onExpand: () => void }) {
    const t = useTranslations('PanelControls');
    return (
        <div className={styles.focusLine}>
            <span className={styles.focusSummary}>{summary}</span>
            <button type="button" className={styles.refToggle} onClick={onExpand} title={t('changeHint')}>{t('change')}</button>
        </div>
    );
}

/** A row under the controls: the hint on the left, reference toggles on the right. */
export function ControlFoot({ children }: { children: ReactNode }) {
    return <div className={styles.foot}>{children}</div>;
}
