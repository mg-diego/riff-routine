import type { Lesson, Level } from './types';
import { level1 } from './content/level1';
import { level2 } from './content/level2';
import { level3 } from './content/level3';
import { level4 } from './content/level4';
import { level5 } from './content/level5';
import { level6 } from './content/level6';
import { level7 } from './content/level7';
import { level8 } from './content/level8';
import { level9 } from './content/level9';

export const LEVELS: Level[] = [
    level1,
    level2,
    level3,
    level4,
    level5,
    level6,
    level7,
    level8,
    level9,
];

export const getLevel = (n: number) => LEVELS.find(l => l.number === n) ?? null;

export function getLesson(levelNumber: number, lessonId: string): { level: Level; lesson: Lesson; index: number } | null {
    const level = getLevel(levelNumber);
    const index = level?.lessons.findIndex(l => l.id === lessonId) ?? -1;
    return level && index >= 0 ? { level, lesson: level.lessons[index], index } : null;
}
