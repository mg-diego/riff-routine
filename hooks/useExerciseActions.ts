import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { isGuestUser } from '@/lib/demo';
import { Exercise } from '@/lib/types';
import { canAddExercises } from '@/lib/subscription';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { setHiddenInLibrary } from '@/lib/library';
import { classificationColumns, getClassification, type Classification } from '@/lib/taxonomy';

interface BulkExerciseInput {
    title: string;
    classification: Classification;
    bpm_goal: string;
}

interface CreateExerciseParams {
    name: string;
    classification: Classification;
    difficulty: number;
    bpmSuggested: string | number;
    bpmGoal: string | number;
    notes: string;
    file: File | null;
    fileType: string | null;
    /** Album cover (lib/covers.ts); null leaves it for the library's lazy lookup. */
    cover?: string | null;
}

export function useExerciseActions() {
    const t = useTranslations('GuestBar');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Returns true when the user can add `countToAdd` exercises; otherwise opens the pro modal
    const ensureWithinLimit = async (userId: string, countToAdd: number = 1): Promise<boolean> => {
        let canProceed = false;
        try {
            canProceed = await canAddExercises(userId, countToAdd);
        } catch (err) {
            console.error(err);
        }
        if (!canProceed) emitAppEvent(APP_EVENTS.SHOW_PRO_MODAL);
        return canProceed;
    };

    const validateLimit = async (countToAdd: number = 1): Promise<boolean> => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return false;
        return ensureWithinLimit(user.id, countToAdd);
    };

    const importBulkExercises = async (parsedData: BulkExerciseInput[]): Promise<boolean> => {
        setSaving(true); setError(null);
        try {
            const { data: { user }, error: authError } = await supabase.auth.getUser();
            if (authError || !user) throw new Error('Auth required');

            if (!(await ensureWithinLimit(user.id, parsedData.length))) return false;

            const payload = parsedData.map(ex => ({
                user_id: user.id,
                title: ex.title.trim(),
                ...classificationColumns(ex.classification),
                bpm_goal: ex.bpm_goal ? parseInt(ex.bpm_goal, 10) : null,
                is_system: false
            }));

            const { error: insertError } = await supabase.from('exercises').insert(payload);
            if (insertError) throw insertError;

            emitAppEvent(APP_EVENTS.EXERCISE_CREATED);
            return true;
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
            return false;
        } finally {
            setSaving(false);
        }
    };

    const createCustomExercise = async (params: CreateExerciseParams): Promise<string | null> => {
        setSaving(true);
        setError(null);

        try {
            const { data: { user }, error: authError } = await supabase.auth.getUser();
            if (authError || !user) throw new Error('Auth required');

            if (!(await ensureWithinLimit(user.id))) return null;

            let currentFileUrl = null;

            if (params.file) {
                if (isGuestUser(user)) throw new Error(t('uploadNeedsAccount'));
                const fileExt = params.file.name.split('.').pop();
                const filePath = `${user.id}/${crypto.randomUUID()}.${fileExt}`;
                const { error: uploadError } = await supabase.storage.from('guitar_tabs').upload(filePath, params.file);

                if (uploadError) throw uploadError;

                const { data: { publicUrl } } = supabase.storage.from('guitar_tabs').getPublicUrl(filePath);
                currentFileUrl = publicUrl;
            }

            const { data: newExercise, error: dbError } = await supabase.from('exercises').insert({
                user_id: user.id,
                title: params.name.trim(),
                file_url: currentFileUrl,
                ...classificationColumns(params.classification),
                bpm_suggested: params.bpmSuggested ? parseInt(String(params.bpmSuggested)) : null,
                bpm_goal: params.bpmGoal ? parseInt(String(params.bpmGoal)) : null,
                difficulty: params.difficulty,
                notes: params.notes.trim() || null,
                file_type: params.fileType,
                is_system: false,
                ...(params.cover != null ? { cover_url: params.cover } : {}),
            }).select().single();

            if (dbError) throw dbError;

            emitAppEvent(APP_EVENTS.EXERCISE_CREATED);
            return newExercise.id;
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
            return null;
        } finally {
            setSaving(false);
        }
    };

    /** Hides a catalog score from the library, or shows it again. History is kept either way. */
    const setCatalogHidden = async (exerciseId: string, hidden: boolean): Promise<boolean> => {
        setSaving(true); setError(null);
        try {
            await setHiddenInLibrary(exerciseId, hidden);
            return true;
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
            return false;
        } finally {
            setSaving(false);
        }
    };

    /**
     * Own, editable copy of an exercise (usually a catalog score), linked back with source_id.
     * It shares the original file and starts with no history. Counts as a new exercise.
     */
    const duplicateExercise = async (source: Exercise): Promise<string | null> => {
        setSaving(true); setError(null);
        try {
            const { data: { user }, error: authError } = await supabase.auth.getUser();
            if (authError || !user) throw new Error('Auth required');
            if (!(await ensureWithinLimit(user.id))) return null;

            const { data: copy, error: dbError } = await supabase.from('exercises').insert({
                user_id: user.id,
                title: source.title,
                ...classificationColumns(getClassification(source)),
                file_url: source.file_url,
                file_type: source.file_type,
                bpm_suggested: source.bpm_suggested,
                bpm_goal: source.bpm_goal,
                difficulty: source.difficulty,
                notes: source.notes,
                has_bpm: source.has_bpm,
                cover_url: source.cover_url ?? null,
                is_system: false,
                source_id: source.id,
            }).select('id').single();
            if (dbError) throw dbError;

            emitAppEvent(APP_EVENTS.EXERCISE_CREATED);
            return copy.id;
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
            return null;
        } finally {
            setSaving(false);
        }
    };

    return {
        saving, error, setError,
        createCustomExercise, importBulkExercises, validateLimit,
        setCatalogHidden, duplicateExercise,
    };
}