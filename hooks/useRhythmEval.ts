import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    bestSyncBy, evaluateRhythm, gridNotes, MIN_NOTES, patternNotes, rhythmVerdict, STRICTNESS,
    type ExpectedNote, type RhythmResult, type Strictness,
} from '@/lib/rhythm';
import { evaluateWithModel } from '@/lib/modelRhythm';
import type { PitchFrames } from '@/lib/pitchModel';
import type { MetronomeState } from '@/hooks/useMetronome';
import type { LineInputState } from '@/hooks/useLineInput';
import { TakeRecorder, type Take } from '@/lib/take';
import { metronomeScope, type PassScope } from '@/lib/passScope';

/** Runs shorter than this (a quick start/stop) produce no result. */
export const MIN_RUN_S = 3;

/**
 * What a run is compared against:
 *  - grid: every metronome subdivision, rests allowed (PDF, free practice);
 *  - pattern: `perBeat` notes on every beat, none may be skipped (speed tab);
 *  - score: the notes of the Guitar Pro part (see useScoreRhythm).
 */
export type RhythmSource =
    | { kind: 'grid' }
    | { kind: 'pattern'; perBeat: number }
    | { kind: 'score'; trackName?: string };

/** What the metronome runs are evaluated against (the score has its own hook). */
export type MetronomeTarget = Exclude<RhythmSource, { kind: 'score' }>;

export type RhythmRun =
    | {
        id: number;
        kind: 'result';
        source: RhythmSource;
        result: RhythmResult;
        strictness: Strictness;
        /** Clean-run verdict, null when too few notes to judge. */
        clean: boolean | null;
        /** Conditions of the run, to check it against a tempo goal. */
        bpm: number;
        speedPct: number;
        trainerOn: boolean;
        /** Guitar Pro sync applied (ms): the manual value, or the best fit for this pass. */
        syncMs: number;
        /** Notes are still being checked (the result will update). */
        analysing?: boolean;
        /** How much of the exercise the pass covered: only complete passes are kept (lib/passScope). */
        scope: PassScope;
    }
    /** analysing: the note model is still working on this pass (score passes); the result comes next. */
    | { id: number; kind: 'tooFew' | 'uncalibrated' | 'analysing'; source: RhythmSource };

// Shared by every evaluator so a tempo goal never mistakes one run for another.
let runSeq = 0;
export const nextRunId = () => ++runSeq;

/**
 * What a finished pass captured: the attacks heard and the notes expected.
 * It is scored with the current input settings, so recalibrating, changing
 * the strictness or nudging the Guitar Pro sync re-scores the last pass.
 */
export interface RhythmPass {
    id: number;
    source: RhythmSource;
    onsets: number[];
    /** Pitch heard at each onset by the live detector (score passes), null when unclear. */
    pitches?: (number | null)[];
    /** The note model's analysis of the pass (score passes): when present, notes are found in it (lib/modelRhythm). */
    model?: { frames: PitchFrames; start: number };
    /** The note model is still analysing this pass: pitch isn't judged yet. */
    analysing?: boolean;
    expected: ExpectedNote[];
    bpm: number;
    speedPct: number;
    trainerOn: boolean;
    /** Score passes: how much of the part (or the selected section) the playback covered. */
    scope?: PassScope;
    /** Metronome runs: when each beat sounded (count-in left out), to measure how long the run was. */
    beatTimes?: number[];
}

/**
 * `latencyMs`: the calibrated round trip (null = not calibrated); `sync`: added
 * on top (Guitar Pro sync, ms), or 'auto' for the best fit of this pass.
 */
export function scorePass(pass: RhythmPass, latencyMs: number | null, strictness: Strictness, sync: number | 'auto' = 0): RhythmRun {
    const { id, source } = pass;
    if (latencyMs === null) return { id, kind: 'uncalibrated', source };
    // The live detector alone can be badly wrong (a high-gain signal hides its attacks): wait for the model.
    if (pass.analysing) return { id, kind: 'analysing', source };
    const tolerance = STRICTNESS[strictness];
    // While the model works, timing only (no verdict that flips a moment later).
    const options = pass.analysing ? {} : { pitches: pass.pitches };
    const evaluateAt = (latencyS: number) => (pass.model
        ? evaluateWithModel(pass.expected, { ...pass.model, onsets: pass.onsets }, latencyS, tolerance)
        : evaluateRhythm(pass.onsets, pass.expected, latencyS, tolerance, options));
    const { syncMs, result } = sync === 'auto'
        ? bestSyncBy(pass.expected, latencyMs, evaluateAt)
        : { syncMs: sync, result: evaluateAt((latencyMs + sync) / 1000) };
    if (result.matched < MIN_NOTES) return { id, kind: 'tooFew', source };
    const scope = pass.scope
        ?? metronomeScope(pass.beatTimes ?? [], result.notes, source.kind === 'grid');
    return {
        id, kind: 'result', source, result, strictness, syncMs, analysing: pass.analysing, scope,
        clean: rhythmVerdict(result, strictness),
        bpm: pass.bpm, speedPct: pass.speedPct, trainerOn: pass.trainerOn,
    };
}

/**
 * One metronome run (start → stop) with the input on = one evaluated pass.
 * Onsets are collected from the moment the pulse starts and compared with the
 * clicks the metronome actually scheduled (count-in excluded), so tempo
 * trainer changes are part of the grid.
 * `enabled` false: the metronome is just a click (runs are neither collected nor scored).
 * The input's audio is kept too (the last MAX_TAKE_S), to hear the pass back: `take`.
 */
export function useRhythmEval(metronome: MetronomeState, input: LineInputState, target: MetronomeTarget, enabled = true) {
    const [pass, setPass] = useState<RhythmPass | null>(null);
    const [take, setTake] = useState<Take | null>(null);
    const onsetsRef = useRef<number[]>([]);
    const recorderRef = useRef(new TakeRecorder());
    const startedRef = useRef<number | null>(null);

    const { subscribeRuns, getClickLog } = metronome;
    const { status, subscribe, strictness } = input;
    const listening = enabled && status === 'on';
    const latencyMs = input.calibration?.latencyMs ?? null;

    // Turned off: no result (a pass from before stays hidden).
    const run = useMemo(() => (enabled && pass ? scorePass(pass, latencyMs, strictness) : null), [enabled, pass, latencyMs, strictness]);

    // Latest values read when a run ends, without re-subscribing.
    const latest = useRef({ input, metronome, target, enabled });
    useEffect(() => { latest.current = { input, metronome, target, enabled }; });

    useEffect(() => {
        if (!listening) return;
        return subscribe(m => {
            if (startedRef.current == null) return;
            if (m.type === 'onset') onsetsRef.current.push(m.time);
            else if (m.type === 'audio') recorderRef.current.push(m, latest.current.metronome.getAudioContext().sampleRate);
        });
    }, [listening, subscribe]);

    useEffect(() => subscribeRuns(e => {
        const { input: inp, metronome: met, target: source, enabled: on } = latest.current;
        if (e.type === 'start') {
            startedRef.current = on && inp.status === 'on' ? e.time : null;
            onsetsRef.current = [];
            recorderRef.current.reset();
            if (startedRef.current != null) {
                inp.setCapture(true);
                setPass(null);
                setTake(null);
            }
            return;
        }

        const startedAt = startedRef.current;
        startedRef.current = null;
        const onsets = onsetsRef.current;
        onsetsRef.current = [];
        if (startedAt != null) inp.setCapture(false);
        // Turned off mid-run: nothing to score.
        if (!on || startedAt == null || e.time - startedAt < MIN_RUN_S) {
            recorderRef.current.reset();
            return;
        }

        // Clicks queued ahead of the stop never sounded.
        const clicks = getClickLog();
        const expected = source.kind === 'pattern'
            ? patternNotes(clicks, e.time, source.perBeat)
            : gridNotes(clicks, e.time);
        const beatTimes = clicks.filter(c => !c.countIn && c.onBeat && c.time <= e.time).map(c => c.time);
        const id = nextRunId();
        setPass({
            id, source, onsets, expected, beatTimes,
            bpm: met.baseBpm, speedPct: met.settings.speedPct, trainerOn: met.trainerOn,
        });
        setTake(recorderRef.current.finish(id, met.getAudioContext().sampleRate, clicks, e.time));
    }), [subscribeRuns, getClickLog]);

    const dismiss = useCallback(() => { setPass(null); setTake(null); }, []);

    return { run, dismiss, listening, take: enabled ? take : null };
}

export type RhythmEvalState = ReturnType<typeof useRhythmEval>;
