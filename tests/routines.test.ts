import { describe, expect, it } from 'vitest';
import { changedRows, dropIndex, moveRow, type RoutineRow } from '@/lib/routineEdit';
import { summarizeRoutines } from '@/lib/routineList';
import { ROUTINE_TEMPLATES, findTemplate, savedTemplate, templateName } from '@/lib/routineTemplates';
import type { Exercise } from '@/lib/types';

const row = (id: string, order_index: number, patch: Partial<RoutineRow> = {}): RoutineRow =>
    ({ id, order_index, target_bpm: 100, target_duration_seconds: 300, ...patch });
const rows = [row('a', 0), row('b', 1), row('c', 2)];
const order = (list: RoutineRow[]) => list.map(r => `${r.id}${r.order_index}`).join(' ');

describe('routine templates', () => {
    const blues = findTemplate('blues-30')!;

    it('names them without their length, which the row says apart', () => {
        expect(ROUTINE_TEMPLATES.map(tpl => templateName(tpl, 'es'))).toEqual([
            'Calentamiento', 'Técnica de rock', 'Blues', 'Metal: mano derecha', 'Mástil y teoría', 'Oído e improvisación', 'Velocidad',
        ]);
        expect(ROUTINE_TEMPLATES.map(tpl => templateName(tpl, 'en')).filter(n => /minute/.test(n))).toEqual([]);
        expect(templateName(findTemplate('warmup-15')!, 'en')).toBe('Warm-up');
    });

    it('recognises the one already saved, in either language', () => {
        const saved = { id: 'r1', title: ' blues, 30 minutes ', kind: 'custom' as const };
        expect(savedTemplate(blues, [{ id: 'r0', title: 'Blues', kind: 'custom' as const }, saved])).toBe(saved);
        expect(savedTemplate(blues, [{ title: blues.title.es, kind: 'plan' }])).toBeNull();
        expect(savedTemplate(blues, [])).toBeNull();
    });

    it('ignores a template that does not exist', () => {
        expect(findTemplate('nope')).toBeNull();
        expect(findTemplate(null)).toBeNull();
    });
});

describe('routine list', () => {
    const exercise = (id: string) => ({ id }) as Exercise;
    const base = { user_id: 'u', description: null, created_at: '2026-01-01' };

    it('puts the exercises in order, with the time and the last session worth counting', () => {
        const [r, empty] = summarizeRoutines([
            { ...base, id: 'r', title: 'R', routine_exercises: [
                { id: '2', order_index: 1, target_duration_seconds: 600, exercises: exercise('b') },
                { id: '1', order_index: 0, target_duration_seconds: 300, exercises: [exercise('a')] },
                { id: '3', order_index: 2, target_duration_seconds: null, exercises: null },
            ] },
            { ...base, id: 'e', title: 'E', routine_exercises: null },
        ], [
            { routine_id: 'r', started_at: '2026-01-05T10:00:00Z', total_duration_seconds: 1 },
            { routine_id: 'r', started_at: '2026-01-03T10:00:00Z', total_duration_seconds: 600 },
            { routine_id: 'r', started_at: '2026-01-04T10:00:00Z', total_duration_seconds: 600 },
        ]);
        expect(r.items.map(i => [i.exercise.id, i.minutes])).toEqual([['a', 5], ['b', 10]]);
        expect(r).toMatchObject({ minutes: 15, lastPlayedAt: '2026-01-04T10:00:00Z' });
        expect(empty).toMatchObject({ items: [], minutes: 0, lastPlayedAt: null });
    });
});

describe('editing a routine', () => {
    it('moves a row and numbers them again', () => {
        expect(order(moveRow(rows, 0, 2))).toBe('b0 c1 a2');
        expect(order(moveRow(rows, 2, 0))).toBe('c0 a1 b2');
        expect(order(moveRow(rows, 1, 99))).toBe('a0 c1 b2');
        // Gaps left by a removed row close too
        expect(order(moveRow([row('a', 0), row('c', 2)], 0, 0))).toBe('a0 c1');
    });

    it('drops past the middle of its neighbours, whatever their height', () => {
        const rects = [{ top: 0, height: 100 }, { top: 100, height: 100 }, { top: 200, height: 60 }];
        expect(dropIndex(rects, 0, 40)).toBe(0);
        expect(dropIndex(rects, 0, 60)).toBe(1);
        expect(dropIndex(rects, 0, 500)).toBe(2);
        expect(dropIndex(rects, 2, -60)).toBe(1);
        expect(dropIndex(rects, 2, -500)).toBe(0);
    });

    it('saves only what changed', () => {
        const saved = new Map(rows.map(r => [r.id, r]));
        expect(changedRows(rows, saved)).toEqual([]);
        expect(changedRows([rows[0], { ...rows[1], target_bpm: null }, row('new', 2)], saved).map(r => r.id)).toEqual(['b', 'new']);
        expect(changedRows(moveRow(rows, 1, 2), saved).map(r => r.id)).toEqual(['c', 'b']);
    });
});
