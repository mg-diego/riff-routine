"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import styles from './page.module.css';

/**
 * The sign-up funnel (migration 20261212_admin_funnel.sql): where sign-ups come from, how many
 * play in the guided first session, get an evaluated pass, and practise 3 days in their first week.
 */

interface ChannelRow {
    channel: string; signups: number; google: number; answered: number; played: number;
    evaluated: number; activated: number; week_over: number; week1: number;
}
interface AudioRow { audio: string; users: number; evaluated: number; unheard: number; avg_best_pct: number | null }
interface FunnelData { channels: ChannelRow[]; audio: AudioRow[] }

const RANGES = [
    { key: '7d', label: '7 days', days: 7 },
    { key: '30d', label: '30 days', days: 30 },
    { key: '90d', label: '90 days', days: 90 },
    { key: 'all', label: 'All', days: null },
] as const;

const AUDIO_LABEL: Record<string, string> = {
    line: 'Plugged in', mic: 'Computer mic', none: 'No audio', unanswered: 'Not answered', skipped: 'Skipped the welcome',
};

const pct = (n: number, of: number) => (of > 0 ? `${Math.round((n / of) * 100)}%` : '—');

function Cell({ n, of }: { n: number; of: number }) {
    return (
        <span className={styles.funnelCell}>
            <strong>{n}</strong> <small>{pct(n, of)}</small>
        </span>
    );
}

export function Funnel() {
    const [range, setRange] = useState<(typeof RANGES)[number]['key']>('30d');
    const [data, setData] = useState<FunnelData | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;
        const days = RANGES.find(r => r.key === range)?.days ?? null;
        const since = days ? new Date(Date.now() - days * 86400000).toISOString() : null;
        setData(null);
        setError(null);
        supabase.rpc('admin_funnel', { since }).then(({ data, error }) => {
            if (!alive) return;
            if (error) {
                setError(error.code === 'PGRST202' || /could not find the function/i.test(error.message)
                    ? 'Run supabase/migrations/20261212_admin_funnel.sql to see the funnel.'
                    : error.message);
                return;
            }
            setData(data as FunnelData);
        });
        return () => { alive = false; };
    }, [range]);

    const total = data?.channels.reduce<ChannelRow>((t, c) => ({
        channel: 'Total',
        signups: t.signups + c.signups, google: t.google + c.google, answered: t.answered + c.answered,
        played: t.played + c.played, evaluated: t.evaluated + c.evaluated, activated: t.activated + c.activated,
        week_over: t.week_over + c.week_over, week1: t.week1 + c.week1,
    }), { channel: 'Total', signups: 0, google: 0, answered: 0, played: 0, evaluated: 0, activated: 0, week_over: 0, week1: 0 });

    const rows = data && total && data.channels.length > 1 ? [total, ...data.channels] : data?.channels ?? [];

    return (
        <div className={styles.box2}>
            <div className={styles.row}>
                <h2 className={styles.heading}>Sign-up funnel</h2>
                <div className={styles.row2}>
                    {RANGES.map(r => (
                        <button key={r.key} onClick={() => setRange(r.key)} className={styles.button}
                            style={{ background: range === r.key ? 'rgba(168,85,247,0.2)' : 'rgba(255,255,255,0.04)', color: range === r.key ? '#a855f7' : 'var(--muted)' }}>
                            {r.label}
                        </button>
                    ))}
                </div>
            </div>

            {error && <p className={styles.funnelNote}>{error}</p>}
            {!error && !data && <p className={styles.funnelNote}>Loading…</p>}
            {data && data.channels.length === 0 && <p className={styles.funnelNote}>No sign-ups in this period (demo accounts are left out).</p>}

            {data && data.channels.length > 0 && (
                <>
                    <div className={styles.funnelScroll}>
                        <table className={styles.funnelTable}>
                            <thead>
                                <tr>
                                    <th>Channel</th>
                                    <th title="Sign-ups (of them, with Google)">Sign-ups</th>
                                    <th title="Answered or skipped the three welcome questions">Welcome</th>
                                    <th title="The score played in the guided first session">Played</th>
                                    <th title="At least one evaluated pass with a result">Evaluated pass</th>
                                    <th title="A pass or the closing screen within 24 h of signing up">Activated 24 h</th>
                                    <th title="3 different days with a saved session in the first 7 days. Only sign-ups older than 7 days count.">3 days in week 1</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map(c => (
                                    <tr key={c.channel} className={c.channel === 'Total' && rows.length > 1 ? styles.funnelTotal : undefined}>
                                        <td>{c.channel}</td>
                                        <td><span className={styles.funnelCell}><strong>{c.signups}</strong> <small>{c.google ? `${c.google} Google` : ''}</small></span></td>
                                        <td><Cell n={c.answered} of={c.signups} /></td>
                                        <td><Cell n={c.played} of={c.signups} /></td>
                                        <td><Cell n={c.evaluated} of={c.signups} /></td>
                                        <td><Cell n={c.activated} of={c.signups} /></td>
                                        <td>{c.week_over > 0 ? <Cell n={c.week1} of={c.week_over} /> : <span className={styles.funnelCell}><small>too soon</small></span>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <p className={styles.funnelSub}>Guided session by audio setup</p>
                    <div className={styles.funnelScroll}>
                        <table className={styles.funnelTable}>
                            <thead>
                                <tr>
                                    <th>Chose</th>
                                    <th>Users</th>
                                    <th title="Got at least one evaluated pass with a result">Evaluated pass</th>
                                    <th title="Only got “I couldn't hear you” (too few notes or under 40 %)">Not heard</th>
                                    <th title="Average of each user's best evaluated pass">Avg best pass</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.audio.map(a => (
                                    <tr key={a.audio}>
                                        <td>{AUDIO_LABEL[a.audio] ?? a.audio}</td>
                                        <td><strong>{a.users}</strong></td>
                                        <td><Cell n={a.evaluated} of={a.users} /></td>
                                        <td><Cell n={a.unheard} of={a.users} /></td>
                                        <td>{a.avg_best_pct != null ? `${a.avg_best_pct}%` : '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
}
