"use client";

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { Modal, ModalActions } from '@/components/ui/Modal';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { isMissingTableError } from '@/lib/dbErrors';
import { addToRotation } from '@/lib/rotation';
import { cx } from '@/lib/cx';
import { Exercise } from '@/lib/types';
import styles from './RotationPickerModal.module.css';

interface RotationPickerModalProps {
    /** Already in the rotation: hidden from the list. */
    excludeExerciseIds: string[];
    onClose: () => void;
    onAdded: () => void;
}

export function RotationPickerModal({ excludeExerciseIds, onClose, onAdded }: RotationPickerModalProps) {
    const t = useTranslations('Rotation');
    const { formatExerciseList } = useTranslatedExercise();

    const [exercises, setExercises] = useState<Exercise[] | null>(null);
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;
        (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            // The library: own exercises and saved catalog scores.
            const { data } = await supabase.from('library_exercises')
                .select('id, user_id, title, technique, has_bpm, created_at, translations')
                .order('added_at', { ascending: false });
            if (alive) setExercises(formatExerciseList((data ?? []) as Exercise[]));
        })();
        return () => { alive = false; };
        // formatExerciseList is recreated every render; the list only needs loading once.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const visible = useMemo(() => {
        const q = search.trim().toLowerCase();
        return (exercises ?? [])
            .filter(e => !excludeExerciseIds.includes(e.id))
            .filter(e => !q || e.title.toLowerCase().includes(q) || e.technique?.toLowerCase().includes(q));
    }, [exercises, search, excludeExerciseIds]);

    const toggle = (id: string) => setSelected(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });

    const handleSubmit = async () => {
        if (!selected.size) { setError(t('errors.pickOne')); return; }
        setSaving(true); setError(null);
        try {
            await addToRotation([...selected]);
            onAdded();
        } catch (e) {
            setError(isMissingTableError(e) ? t('errors.missingTable') : t('errors.save'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal title={t('picker.title')} subtitle={t('picker.subtitle')} onClose={onClose}>
            <input className={styles.search} placeholder={t('picker.search')} value={search}
                onChange={e => setSearch(e.target.value)} autoFocus />

            <div className={styles.list} role="listbox" aria-multiselectable="true">
                {exercises === null ? (
                    <div className={styles.empty}>{t('picker.loading')}</div>
                ) : visible.length === 0 ? (
                    <div className={styles.empty}>{t('picker.noExercises')}</div>
                ) : visible.map(ex => {
                    const on = selected.has(ex.id);
                    return (
                        <button key={ex.id} type="button" role="option" aria-selected={on}
                            className={cx(styles.option, on && styles.optionOn)} onClick={() => toggle(ex.id)}>
                            <span className={cx(styles.check, on && styles.checkOn)} aria-hidden="true">
                                {on && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>}
                            </span>
                            <span className={styles.optionTitle}>{ex.title}</span>
                            {ex.technique && <span className={styles.meta}>{ex.technique}</span>}
                        </button>
                    );
                })}
            </div>

            {error && <div className={styles.error}>{error}</div>}

            <ModalActions onClose={onClose} onSubmit={handleSubmit} uploading={saving}
                label={selected.size ? t('picker.addCount', { count: selected.size }) : t('picker.add')} />
        </Modal>
    );
}
