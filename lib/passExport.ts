import type { RhythmPass, RhythmRun } from '@/hooks/useRhythmEval';
import type { ScoreAttack } from '@/lib/scoreRhythm';
import type { Strictness } from '@/lib/rhythm';
import type { Take } from '@/lib/take';

/**
 * Development only: one evaluated score pass as a file (saved to .analyzer/takes/), to replay the analysis outside the browser
 * (scripts/analyzer-lab.mjs). Everything the evaluation used is in it: the input audio as it arrived
 * (float32, the AudioContext's rate), the live detector's onsets and pitches, the note model's frames,
 * the expected notes, latency, strictness and sync, and what the app showed for it.
 */
export const PASS_EXPORT_VERSION = 1;

export interface PassExportInput {
    pass: RhythmPass & { attacks: ScoreAttack[] };
    run: RhythmRun;
    take: Take;
    latencyMs: number | null;
    strictness: Strictness;
    /** The sync setting: 'auto' or the manual offset (ms). */
    sync: number | 'auto';
    device: { label: string; channel: number; sensitivity: string };
    /** How the score was sounding (with speakers, the mic hears it): track mute/volume, click and count-in. */
    playback: { trackMuted: boolean | null; trackVolume: number | null; masterVolume: number | null; clickVolume: number | null; countInVolume: number | null };
    exercise: { id: string | null; title: string | null; fileName: string | null };
}

function base64(bytes: Uint8Array): string {
    let s = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
    return btoa(s);
}

const f32 = (a: Float32Array) => base64(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));

export function buildPassExport({ pass, run, take, latencyMs, strictness, sync, device, playback, exercise }: PassExportInput) {
    const audio = new Float32Array(take.length);
    let at = 0;
    for (const c of take.chunks) { audio.set(c, at); at += c.length; }
    const { model, ...rest } = pass;
    return {
        version: PASS_EXPORT_VERSION,
        exportedAt: new Date().toISOString(),
        userAgent: navigator.userAgent,
        exercise,
        device,
        playback,
        settings: { latencyMs, strictness, sync },
        audio: { sampleRate: take.sampleRate, start: take.start, end: take.end, length: take.length, f32: f32(audio) },
        clicks: take.clicks,
        pass: {
            ...rest,
            model: model ? { start: model.start, n: model.frames.n, backend: model.frames.backend ?? null, frames: f32(model.frames.frames), onsets: f32(model.frames.onsets) } : null,
        },
        // What the app showed: the reference the lab's replay must reproduce.
        shown: run.kind === 'result'
            ? { kind: run.kind, syncMs: run.syncMs, pct: run.result.pct, counts: { hit: run.result.hit, early: run.result.early, late: run.result.late, missed: run.result.missed, wrong: run.result.wrong, extra: run.result.extra }, notes: run.result.notes, extras: run.result.extras }
            : { kind: run.kind },
    };
}

/** Saves the pass into .analyzer/takes/ through the dev-only API route; returns the path it was saved to. */
export async function savePassExport(input: PassExportInput): Promise<string> {
    const data = buildPassExport(input);
    const name = (input.exercise.title || input.exercise.fileName || 'pass').toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\.gp\w*$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    const stamp = data.exportedAt.replace(/[^0-9]/g, '').slice(0, 14);
    const res = await fetch(`/api/dev/analyzer-take?name=${encodeURIComponent(`${name}-${stamp}.json`)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`save failed: ${res.status}`);
    return (await res.json()).saved;
}
