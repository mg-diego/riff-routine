"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import styles from './History.module.css';

export interface ImportedLog { createdAt: string; bpm: number | null; durationSeconds: number }

interface Props {
    /** With a tempo: "date -- BPM -- minutes"; without: "date -- minutes". */
    hasBpm: boolean;
    onImport: (rows: ImportedLog[]) => Promise<void>;
    onClose: () => void;
}

/** Paste a history kept elsewhere (a notebook, a spreadsheet), one practice per line. */
export function ImportHistoryPanel({ hasBpm, onImport, onClose }: Props) {
    const t = useTranslations('ExerciseHistoryPage');
    const [text, setText] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const parse = (): ImportedLog[] => {
        const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
        if (!lines.length) throw new Error(t('errors.emptyImport'));
        return lines.map((line, i) => {
            const n = i + 1;
            const parts = line.split('--').map(p => p.trim());
            const maxParts = hasBpm ? 3 : 2;
            if (parts.length < (hasBpm ? 2 : 1) || parts.length > maxParts) {
                throw new Error(t(hasBpm ? 'errors.invalidLine' : 'errors.invalidLineNoBpm', { line: n }));
            }
            const [dateStr, second, third] = parts;
            // A bare date is a practice at midday, so time zones don't move it to another day.
            const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? `${dateStr}T12:00:00` : dateStr);
            if (isNaN(date.getTime())) throw new Error(t('errors.invalidLineDate', { line: n, date: dateStr }));

            let bpm: number | null = null;
            if (hasBpm) {
                bpm = parseInt(second, 10);
                if (isNaN(bpm) || bpm <= 0 || bpm > 400) throw new Error(t('errors.invalidLineBpm', { line: n, bpm: second }));
            }
            const minutesStr = hasBpm ? third : second;
            let durationSeconds = 0;
            if (minutesStr) {
                const minutes = parseInt(minutesStr, 10);
                if (isNaN(minutes) || minutes < 0) throw new Error(t('errors.invalidLineDuration', { line: n, duration: minutesStr }));
                durationSeconds = minutes * 60;
            }
            return { createdAt: date.toISOString(), bpm, durationSeconds };
        });
    };

    const submit = async () => {
        setError(null);
        let rows: ImportedLog[];
        try { rows = parse(); } catch (err) { setError((err as Error).message); return; }
        setSaving(true);
        try {
            await onImport(rows);
        } catch (err) {
            setError(`${t('errors.saveFailed')} ${(err as { message?: string })?.message ?? String(err)}`);
            setSaving(false);
        }
    };

    return (
        <div className={styles.importCard}>
            <h2 className={styles.cardTitle}>{t('import.title')}</h2>
            <div className={styles.formatBox}>
                {t('import.formatRequired')} <code>{hasBpm ? t('import.formatExample') : t('import.formatExampleNoBpm')}</code>
                <br />
                {t('import.example')} <code>{hasBpm ? '2024-03-02 -- 125 -- 15' : '2024-03-02 -- 15'}</code>
            </div>
            <textarea
                className={styles.textarea}
                rows={7}
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder={hasBpm ? t('import.placeholder') : t('import.placeholderNoBpm')}
                aria-label={t('import.title')}
            />
            {error && <p className={styles.formError} role="alert">{error}</p>}
            <div className={styles.actions}>
                <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={saving}>{t('import.cancel')}</button>
                <button type="button" className={styles.primaryButton} onClick={() => void submit()} disabled={saving || !text.trim()}>
                    {saving ? t('import.saving') : t('import.save')}
                </button>
            </div>
        </div>
    );
}
