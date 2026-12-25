// Editing a routine: order, minutes and goal of its exercises. Pure; the page saves what changedRows says.

export interface RoutineRow {
    id: string;
    order_index: number;
    target_bpm: number | null;
    target_duration_seconds: number | null;
}

/** The list with one row moved to another place, numbered from 0 again. */
export function moveRow<R extends RoutineRow>(rows: R[], from: number, to: number): R[] {
    const target = Math.max(0, Math.min(rows.length - 1, to));
    const next = [...rows];
    const [row] = next.splice(from, 1);
    if (!row) return rows;
    next.splice(target, 0, row);
    return next.map((r, i) => (r.order_index === i ? r : { ...r, order_index: i }));
}

/** Where a dragged row lands: past the middle of a neighbour it takes its place. */
export function dropIndex(rects: { top: number; height: number }[], from: number, dy: number): number {
    const dragged = rects[from];
    if (!dragged) return from;
    let to = from;
    rects.forEach((r, i) => {
        const middle = r.top + r.height / 2;
        if (i > from && dragged.top + dragged.height + dy > middle) to = i;
        if (i < from && dragged.top + dy < middle) to = Math.min(to, i);
    });
    return to;
}

/** The rows that are not saved as they are now. */
export function changedRows<R extends RoutineRow>(rows: R[], saved: ReadonlyMap<string, RoutineRow>): R[] {
    return rows.filter(r => {
        const s = saved.get(r.id);
        return !s || s.order_index !== r.order_index || s.target_bpm !== r.target_bpm || s.target_duration_seconds !== r.target_duration_seconds;
    });
}
