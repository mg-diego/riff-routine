"use client";

import { useEffect, useRef, useState } from 'react';
import type { AudioPeaks } from '@/hooks/useAudioPlayer';
import type { AudioMarker } from '@/lib/audioLibrary';
import styles from './Waveform.module.css';

interface WaveformProps {
    peaks: AudioPeaks;
    duration: number;
    /** Visible span (seconds). */
    view: { start: number; end: number };
    loop: { on: boolean; a: number; b: number } | null;
    markers: AudioMarker[];
    livePosition: () => number;
    onSeek: (t: number) => void;
    /** A loop drawn or moved; `done` once the pointer is released. */
    onLoopChange: (a: number, b: number, done: boolean) => void;
    ariaLabel: string;
}

/** Pixels within which a press grabs a loop edge; movement before a press becomes a drag. */
const HANDLE_PX = 8;
const DRAG_PX = 4;
const MIN_LOOP_S = 0.1;

type Drag =
    | { kind: 'pending'; x0: number; t0: number }
    | { kind: 'create'; t0: number }
    | { kind: 'edge'; edge: 'a' | 'b'; other: number };

const cssVar = (el: Element, name: string, fallback: string) =>
    getComputedStyle(el).getPropertyValue(name).trim() || fallback;

/**
 * The song as a waveform: click to jump, drag to draw a loop, drag its edges to adjust it.
 * The waveform is drawn on a canvas when something changes; the playhead is a line moved
 * on every animation frame.
 */
export function Waveform({ peaks, duration, view, loop, markers, livePosition, onSeek, onLoopChange, ariaLabel }: WaveformProps) {
    const wrapRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const headRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<Drag | null>(null);
    const [width, setWidth] = useState(0);
    const [height, setHeight] = useState(0);
    const span = Math.max(0.001, view.end - view.start);

    useEffect(() => {
        const el = wrapRef.current;
        if (!el) return;
        const ro = new ResizeObserver(entries => {
            const r = entries[0].contentRect;
            setWidth(Math.floor(r.width));
            setHeight(Math.floor(r.height));
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // Waveform, loop and markers.
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !width || !height) return;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        const g = canvas.getContext('2d');
        if (!g) return;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, width, height);

        const gold = cssVar(canvas, '--gold', '#dcb98a');
        const muted = cssVar(canvas, '--muted', '#b3aa9d');
        const faint = cssVar(canvas, '--faint', '#948b80');
        const xOf = (t: number) => ((t - view.start) / span) * width;

        if (loop) {
            const x0 = Math.max(0, xOf(loop.a)), x1 = Math.min(width, xOf(loop.b));
            if (x1 > x0) {
                g.fillStyle = loop.on ? 'rgba(220,185,138,0.14)' : 'rgba(220,185,138,0.06)';
                g.fillRect(x0, 0, x1 - x0, height);
            }
        }

        const mid = height / 2;
        const { min, max, binS } = peaks;
        for (let x = 0; x < width; x++) {
            const b0 = Math.floor((view.start + (x / width) * span) / binS);
            const b1 = Math.max(b0 + 1, Math.floor((view.start + ((x + 1) / width) * span) / binS));
            let lo = 0, hi = 0;
            for (let b = Math.max(0, b0); b < Math.min(min.length, b1); b++) {
                if (min[b] < lo) lo = min[b];
                if (max[b] > hi) hi = max[b];
            }
            const t = view.start + (x / width) * span;
            const inLoop = !!loop && loop.on && t >= loop.a && t <= loop.b;
            g.fillStyle = inLoop ? gold : muted;
            g.globalAlpha = inLoop ? 0.9 : 0.55;
            const top = mid - hi * mid * 0.95;
            const bottom = mid - lo * mid * 0.95;
            g.fillRect(x, top, 1, Math.max(1, bottom - top));
        }
        g.globalAlpha = 1;

        if (loop) {
            g.fillStyle = gold;
            for (const t of [loop.a, loop.b]) {
                const x = xOf(t);
                if (x < -2 || x > width + 2) continue;
                g.fillRect(Math.round(x) - 1, 0, 2, height);
            }
        }

        g.font = '600 10px sans-serif';
        g.textBaseline = 'top';
        markers.forEach(m => {
            const x = xOf(m.t);
            if (x < 0 || x > width) return;
            g.fillStyle = faint;
            g.fillRect(Math.round(x), 0, 1, height);
            g.fillText(m.name, Math.round(x) + 3, 3, 120);
        });
    }, [peaks, view.start, span, width, height, loop, markers]);

    // Playhead on every frame.
    useEffect(() => {
        let raf = 0;
        const tick = () => {
            const head = headRef.current;
            if (head && width) {
                const x = ((livePosition() - view.start) / span) * width;
                head.style.transform = `translateX(${Math.round(x)}px)`;
                head.style.opacity = x < 0 || x > width ? '0' : '1';
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [livePosition, view.start, span, width]);

    const timeAt = (clientX: number) => {
        const rect = wrapRef.current!.getBoundingClientRect();
        const t = view.start + ((clientX - rect.left) / rect.width) * span;
        return Math.min(duration, Math.max(0, t));
    };

    const onPointerDown = (e: React.PointerEvent) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const t = timeAt(e.clientX);
        if (loop) {
            const pxPerS = width / span;
            const nearA = Math.abs(t - loop.a) * pxPerS <= HANDLE_PX;
            const nearB = Math.abs(t - loop.b) * pxPerS <= HANDLE_PX;
            if (nearA || nearB) {
                const edge = nearA && (!nearB || Math.abs(t - loop.a) < Math.abs(t - loop.b)) ? 'a' : 'b';
                dragRef.current = { kind: 'edge', edge, other: edge === 'a' ? loop.b : loop.a };
                return;
            }
        }
        dragRef.current = { kind: 'pending', x0: e.clientX, t0: t };
    };

    const span2 = (t0: number, t: number) => {
        let a = Math.min(t0, t), b = Math.max(t0, t);
        if (b - a < MIN_LOOP_S) b = Math.min(duration, a + MIN_LOOP_S);
        if (b - a < MIN_LOOP_S) a = Math.max(0, b - MIN_LOOP_S);
        return [a, b] as const;
    };

    const onPointerMove = (e: React.PointerEvent) => {
        const d = dragRef.current;
        if (!d) return;
        const t = timeAt(e.clientX);
        if (d.kind === 'pending') {
            if (Math.abs(e.clientX - d.x0) < DRAG_PX) return;
            dragRef.current = { kind: 'create', t0: d.t0 };
            onLoopChange(...span2(d.t0, t), false);
        } else if (d.kind === 'create') {
            onLoopChange(...span2(d.t0, t), false);
        } else {
            onLoopChange(...span2(d.other, t), false);
        }
    };

    const onPointerUp = (e: React.PointerEvent) => {
        const d = dragRef.current;
        dragRef.current = null;
        if (!d) return;
        const t = timeAt(e.clientX);
        if (d.kind === 'pending') onSeek(t);
        else if (d.kind === 'create') onLoopChange(...span2(d.t0, t), true);
        else onLoopChange(...span2(d.other, t), true);
    };

    return (
        <div ref={wrapRef} className={styles.wrap} role="slider" aria-label={ariaLabel}
            aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(livePosition())}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
            onPointerCancel={() => { dragRef.current = null; }}>
            <canvas ref={canvasRef} className={styles.canvas} />
            <div ref={headRef} className={styles.head} aria-hidden="true" />
        </div>
    );
}
