import type { Lesson, Level } from './types';
import { level1 } from './content/level1';
import { level2 } from './content/level2';
import { level3 } from './content/level3';
import { level4 } from './content/level4';
import { level5 } from './content/level5';

/** Upcoming levels: topics follow the course material (lessons not written yet). */
const upcoming = (number: number, title: string, topics: string[]): Level =>
    ({ number, title, summary: '', topics, lessons: [] });

export const LEVELS: Level[] = [
    level1,
    level2,
    level3,
    level4,
    level5,
    upcoming(6, 'Modos', ['Modos de la escala mayor', 'Notas características', 'Intercambio modal']),
    upcoming(7, 'Modos en profundidad', ['Modos griegos: sonoridad y uso']),
    upcoming(8, 'Por definir', []),
    upcoming(9, 'Ritmo y escalas exóticas', ['Lectura rítmica', 'Escala Hirajoshi']),
];

export const getLevel = (n: number) => LEVELS.find(l => l.number === n) ?? null;

export function getLesson(levelNumber: number, lessonId: string): { level: Level; lesson: Lesson; index: number } | null {
    const level = getLevel(levelNumber);
    const index = level?.lessons.findIndex(l => l.id === lessonId) ?? -1;
    return level && index >= 0 ? { level, lesson: level.lessons[index], index } : null;
}
