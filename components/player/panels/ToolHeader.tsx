"use client";

import { useCallback, useId, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import styles from './ToolHeader.module.css';

const SEEN_KEY = 'riff-routine:tool-info-seen';

function readSeen(): Record<string, true> | null {
    try {
        const raw = JSON.parse(window.localStorage.getItem(SEEN_KEY) || '{}');
        return raw && typeof raw === 'object' ? raw : {};
    } catch {
        return null; // storage blocked: never open on its own (it would every visit)
    }
}

function markSeen(tool: string) {
    try {
        window.localStorage.setItem(SEEN_KEY, JSON.stringify({ ...(readSeen() ?? {}), [tool]: true }));
    } catch {
        /* storage unavailable */
    }
}

/**
 * The explanations of a tool (how it works, how to play it, shortcuts): open on
 * the first visit, then folded behind an ⓘ once closed (per tool, per browser).
 */
export function useToolInfo(tool: string, enabled = true) {
    // Open the first time. The panels mount on the client only (after the player is ready), so storage can be read here.
    const [open, setOpen] = useState<boolean>(() => {
        if (!enabled || typeof window === 'undefined') return false;
        const seen = readSeen();
        return !!seen && !seen[tool];
    });
    const panelId = useId();

    const toggle = useCallback(() => {
        setOpen(o => {
            if (o) markSeen(tool);
            return !o;
        });
    }, [tool]);

    return { open, toggle, panelId };
}

export type ToolInfoState = ReturnType<typeof useToolInfo>;

/** The ⓘ: an icon next to a title, or with its label ("How it works") where it stands alone. */
export function ToolInfoButton({ state, withLabel = false }: { state: ToolInfoState; withLabel?: boolean }) {
    const t = useTranslations('ToolHeader');
    return (
        <button type="button" className={cx(styles.infoBtn, withLabel && styles.infoBtnLabelled, state.open && styles.infoBtnOn)} onClick={state.toggle}
            aria-expanded={state.open} aria-controls={state.panelId} aria-label={withLabel ? undefined : t('info')} title={t('info')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" />
                <line x1="12" y1="11" x2="12" y2="16.5" />
                <circle cx="12" cy="7.6" r="0.6" fill="currentColor" />
            </svg>
            {withLabel && <span>{t('info')}</span>}
        </button>
    );
}

/** `compact`: stacked, for narrow places (the player's sidebar). */
export function ToolInfoPanel({ state, children, compact = false }: { state: ToolInfoState; children: ReactNode; compact?: boolean }) {
    const t = useTranslations('ToolHeader');
    if (!state.open) return null;
    return (
        <div id={state.panelId} className={cx(styles.info, compact && styles.infoCompact)}>
            <div className={styles.infoBody}>{children}</div>
            <button type="button" className={styles.gotIt} onClick={state.toggle}>{t('gotIt')}</button>
        </div>
    );
}

interface ToolHeaderProps {
    /** Key the "already seen" flag is stored under (the tool's mode name). */
    tool: string;
    title: ReactNode;
    /** How the tool works: description, how to play it, shortcuts. */
    info?: ReactNode;
    /** Controls on the right of the title (a mode switch, an action). */
    children?: ReactNode;
    as?: 'h2' | 'h3';
    className?: string;
}

/**
 * One line per tool: "How it works" and its controls on the right. The player header
 * already shows the tool's name, so here the title is only for screen readers.
 */
export function ToolHeader({ tool, title, info, children, as: Heading = 'h3', className }: ToolHeaderProps) {
    const state = useToolInfo(tool, !!info);
    return (
        <div className={cx(styles.header, className)}>
            <div className={styles.row}>
                <Heading className={styles.srOnly}>{title}</Heading>
                {info && <ToolInfoButton state={state} withLabel />}
                {children && <div className={styles.actions}>{children}</div>}
            </div>
            {info && <ToolInfoPanel state={state}>{info}</ToolInfoPanel>}
        </div>
    );
}
