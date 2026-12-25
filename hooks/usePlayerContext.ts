import { useState, useEffect } from 'react';
import { useLocale } from 'next-intl';
import { supabase } from '@/lib/supabase';
import { Exercise } from '@/lib/types';
import { PracticeMode, isSpecialMode } from '@/lib/practiceModes';
import { fetchBpmGoals, fetchExerciseForUser } from '@/lib/library';
import { findTemplate, templateName, templateSession } from '@/lib/routineTemplates';

export interface RoutineListItem {
    id: string;
    routine_id: string;
    exercise_id: string;
    target_bpm: number | null;
    target_duration_seconds: number | null;
    exercises: Exercise;
}

const ROUTINE_EXERCISE_COLUMNS =
    'id, user_id, title, technique, file_url, file_type, created_at, bpm_goal, difficulty, notes, bpm_suggested, has_bpm, is_system, slug, kind, translations';

export function usePlayerContext() {
    const locale = useLocale();
    const [isReady, setIsReady] = useState(false);
    const [mode, setMode] = useState<PracticeMode>('free');
    const [routineList, setRoutineList] = useState<RoutineListItem[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [activeExercise, setActiveExercise] = useState<Exercise | null>(null);
    const [fileName, setFileName] = useState<string | null>(null);
    /** A template played without saving it: its name (a saved routine's is read by usePracticeSession). */
    const [templateTitle, setTemplateTitle] = useState<string | null>(null);
    const [initialUrlToLoad, setInitialUrlToLoad] = useState<string | null>(null);

    useEffect(() => {
        const openRoutine = async (rows: RoutineListItem[]) => {
            if (!rows.length) return;
            // The table only has the catalog's goal: the user's own comes from their library.
            const goals = await fetchBpmGoals(rows.map(r => r.exercise_id));
            const list = rows.map(r => ({
                ...r, exercises: { ...r.exercises, bpm_goal: goals.get(r.exercise_id) ?? r.exercises.bpm_goal },
            }));
            setRoutineList(list);
            setActiveExercise(list[0].exercises);
            setFileName(list[0].exercises.title);
            setInitialUrlToLoad(list[0].exercises.file_url || null);
        };

        const loadData = async () => {
            const params = new URLSearchParams(window.location.search);
            const routineId = params.get('routine');
            const template = findTemplate(params.get('template'));
            const idParam = params.get('id');
            const modeParam = params.get('mode');

            if (routineId) {
                setMode('routine');
                const { data } = await supabase
                    .from('routine_exercises')
                    .select(`*, exercises(${ROUTINE_EXERCISE_COLUMNS})`)
                    .eq('routine_id', routineId)
                    .order('order_index', { ascending: true });

                await openRoutine((data ?? []) as RoutineListItem[]);
            } else if (template) {
                setMode('routine');
                setTemplateTitle(templateName(template, locale));
                await openRoutine(await templateSession(template).catch(err => { console.error(err); return []; }));
            } else if (idParam) {
                // Own exercises and catalog scores alike: practice is always logged.
                const exercise = await fetchExerciseForUser(idParam);
                if (exercise) {
                    setMode('library');
                    setActiveExercise(exercise);
                    setFileName(exercise.title);
                    setInitialUrlToLoad(exercise.file_url || null);
                }
            } else if (modeParam) {
                setMode(modeParam as PracticeMode);
                if (isSpecialMode(modeParam)) {
                    // The tool's catalog row: gives the title and the id practice is logged against.
                    const { data: tool } = await supabase.from('exercises').select('*')
                        .eq('slug', modeParam).eq('kind', 'tool').maybeSingle();
                    setActiveExercise({
                        ...(tool ?? { title: modeParam, slug: modeParam, kind: 'tool', user_id: null }),
                        // Tools have their own tempo controls; the logged-BPM inputs stay hidden.
                        has_bpm: false,
                    } as Exercise);
                }
            }

            setIsReady(true);
        };

        loadData();
        // The address is read once, on opening.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const changeExercise = (index: number) => {
        if (index >= 0 && index < routineList.length) {
            setCurrentIndex(index);
            const ex = routineList[index].exercises;
            setActiveExercise(ex);
            setFileName(ex.title);
            setInitialUrlToLoad(ex.file_url || null);
        }
    };

    /** The exercise on screen changed (it got the tab it was missing): shown at once, without losing the session. */
    const updateActiveExercise = (exercise: Exercise) => {
        setActiveExercise(exercise);
        setRoutineList(list => list.map(r => (r.exercise_id === exercise.id ? { ...r, exercises: exercise } : r)));
        setInitialUrlToLoad(exercise.file_url || null);
    };

    const handleNextExercise = () => changeExercise(currentIndex + 1);
    const handlePrevExercise = () => changeExercise(currentIndex - 1);

    return {
        isReady,
        mode, routineList, currentIndex, activeExercise, fileName, setFileName, templateTitle,
        initialUrlToLoad, handleNextExercise, handlePrevExercise, updateActiveExercise,
    };
}
