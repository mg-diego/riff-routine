import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { synth } from '@coderline/alphatab';
import { scoreSections, sectionForRange } from '@/lib/scoreSections';
import { BACK_JUMP_MS, barStats, pickTrack, ScoreClock, scoreAttacks, scoreBeats, selectBars, type ScoreAttack, type ScoreRhythmView } from '@/lib/scoreRhythm';
import { getTakeState } from '@/lib/takeMode';
import { MIN_RUN_S, nextRunId, scorePass, type RhythmPass } from '@/hooks/useRhythmEval';
import { analysePitch, resampleChunks, type PitchFrames } from '@/lib/pitchModel';
import type { LineInputState } from '@/hooks/useLineInput';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';
import { makeTake, type Take } from '@/lib/take';
import { scoreScope } from '@/lib/passScope';

/** alphaTab's PlayerState.Playing (the runtime enum lives on the CDN global). */
const PLAYING = 1;
/** Audio kept per take for the note model (longer takes: the rest is checked by the live detector). */
const MAX_CAPTURE_S = 360;
/** A loop round's audio runs this long past the loop point: its last notes reach the input with the latency. */
const TAIL_S = 0.5;
/** ...and starts this long before its first note (one played early). */
const HEAD_S = 0.3;
/** A queued pass goes on screen this long after the one before is final (so that one is saved first). */
const QUEUE_STEP_MS = 400;

interface UseScoreRhythmOptions {
    apiRef?: AlphaTabApiRef;
    /** A Guitar Pro score is loaded and on screen. */
    active: boolean;
    input: LineInputState;
    /** The input's AudioContext (the metronome's). */
    getAudioContext: () => AudioContext;
}

type ScorePass = RhythmPass & { attacks: ScoreAttack[] };

interface Recording {
    /** The playback of the current loop round (the whole take without a loop). */
    clock: ScoreClock;
    /** Input-clock time the current round started at. */
    from: number;
    /** Last playback position (ms), to see a loop jump back. */
    lastMs: number | null;
    onsets: number[];
    pitch: Map<number, number | null>;
    audio: { time: number; samples: Float32Array }[];
    audioLen: number;
}

/**
 * One take (Record → pause/stop, lib/takeMode; every round of a loop is a take of its own) = one
 * evaluated pass against the notes of the score (plain playbacks aren't evaluated): the first non-percussion track on
 * screen, every pick attack required, legato/grace/ghost notes optional.
 * Repeats, loops, seeks and the playback speed are all taken from what
 * alphaTab actually played (see ScoreClock). Its scope says how much of the part
 * (or of the selected section) it covered: only complete passes are kept. The pass is re-scored when the
 * calibration, strictness or Guitar Pro sync change; on auto, the sync is the
 * best fit for each pass (see bestSync).
 */
export function useScoreRhythm({ apiRef, active, input, getAudioContext }: UseScoreRhythmOptions) {
    const [pass, setPass] = useState<ScorePass | null>(null);
    /** The pass's audio, with the score's beats as the click, to hear it back. */
    const [take, setTake] = useState<Take | null>(null);
    /** How far the note model got on the last pass (0–1), null when not analysing. */
    const [analysisProgress, setAnalysisProgress] = useState<number | null>(null);
    /** The take being recorded: everything the input sent since Record (each loop round is cut out of it). */
    const recRef = useRef<Recording | null>(null);
    const ctxRef = useRef<AudioContext | null>(null);
    /** Passes waiting for the one on screen to be final (loop rounds come faster than the note model). */
    const queueRef = useRef<{ pass: ScorePass; take: Take | null }[]>([]);
    /** The pass on screen, read outside renders (show/analysed decide from it). */
    const passRef = useRef<ScorePass | null>(null);
    const display = useCallback((p: ScorePass | null, tk?: Take | null) => {
        passRef.current = p;
        setPass(p);
        if (tk !== undefined) setTake(tk);
    }, []);

    const { status, subscribe, strictness, scoreOffsetMs, scoreSyncAuto } = input;
    const listening = status === 'on';
    const latencyMs = input.calibration?.latencyMs ?? null;
    const sync = scoreSyncAuto ? 'auto' : scoreOffsetMs;

    const run = useMemo(
        () => (pass ? scorePass(pass, latencyMs, strictness, sync) : null),
        [pass, latencyMs, strictness, sync],
    );
    const view = useMemo<ScoreRhythmView | null>(
        () => {
            if (!pass || run?.kind !== 'result') return null;
            const { notes, extras } = run.result;
            return { notes, extras, attacks: pass.attacks, bars: barStats(notes, extras, pass.attacks), bpm: pass.bpm };
        },
        [pass, run],
    );

    // Development only: the last scored pass, for debugging in the browser console.
    useEffect(() => {
        if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
            (window as unknown as { __scoreRhythm?: unknown }).__scoreRhythm = { pass, run, latencyMs, strictness, sync };
        }
    }, [pass, run, latencyMs, strictness, sync]);

    // The next queued pass goes on screen once the one there is final (and had a moment to be saved).
    useEffect(() => {
        if (!pass || pass.analysing || !queueRef.current.length) return;
        const timer = window.setTimeout(() => {
            const next = queueRef.current.shift();
            if (next) display(next.pass, next.take);
        }, QUEUE_STEP_MS);
        return () => window.clearTimeout(timer);
    }, [pass, display]);

    const latest = useRef({ input });
    useEffect(() => { latest.current = { input }; });

    useEffect(() => {
        if (!listening) return;
        return subscribe(m => {
            const rec = recRef.current;
            if (!rec) return;
            if (m.type === 'onset') rec.onsets.push(m.time);
            else if (m.type === 'pitch') rec.pitch.set(m.time, m.midi);
            else if (m.type === 'audio' && ctxRef.current && rec.audioLen < MAX_CAPTURE_S * ctxRef.current.sampleRate) {
                rec.audio.push({ time: m.time, samples: m.samples });
                rec.audioLen += m.samples.length;
            }
        });
    }, [listening, subscribe]);

    useEffect(() => {
        const api = apiRef?.current;
        if (!active || !api) return;
        const timers = new Set<number>();

        /** A pass on screen, or queued behind one whose note model is still working. */
        const show = (p: ScorePass, tk: Take | null) => {
            if (passRef.current?.analysing || queueRef.current.length) queueRef.current.push({ pass: p, take: tk });
            else display(p, tk);
        };
        /** The note model finished a pass: on screen or in the queue. */
        const analysed = (id: number, model: ScorePass['model']) => {
            const q = queueRef.current.find(x => x.pass.id === id);
            if (q) q.pass = { ...q.pass, model, analysing: false };
            const cur = passRef.current;
            if (cur && cur.id === id) display({ ...cur, model, analysing: false });
        };

        /** One pass from a stretch of the take: `clock` saw its playback, [from, to] is its audio (input clock). */
        const finalize = (rec: Recording, clock: ScoreClock, from: number, to: number) => {
            const ctx = ctxRef.current;
            if (!ctx || to - from < MIN_RUN_S || !clock.hasData) return;
            const track = pickTrack(api.tracks);
            const lookup = api.tickCache;
            if (!track || !lookup) return;
            const lo = from - HEAD_S;
            const onsets = rec.onsets.filter(t => t >= lo && t <= to);
            const audio = rec.audio.filter(c => c.time + c.samples.length / ctx.sampleRate > lo && c.time < to);
            const attacks = scoreAttacks(lookup, track);
            const expected = clock.expected(attacks);
            // How much of the part (or of the section selected on the score) this playback covered.
            const range = api.playbackRange;
            const scope = scoreScope(attacks, expected.map(e => e.key), range ? { startTick: range.startTick, endTick: range.endTick } : null);
            // A selection that is one of the file's sections goes by its name ("Solo", not "bars 33–48").
            if (scope.bars?.section && range) {
                const sections = scoreSections(api.score);
                const named = sections[sectionForRange(api, sections, range)]?.name;
                if (named) scope.bars.name = named;
            }
            const id = nextRunId();
            const analysing = audio.length > 0 && expected.some(e => e.pitches?.length);
            const beats = scoreBeats(lookup);
            show({
                id,
                analysing,
                source: { kind: 'score', trackName: track.name || undefined },
                onsets, expected, attacks, scope,
                // The last attack's pitch may still be on its way: unclear then.
                pitches: onsets.map(t => rec.pitch.get(t) ?? null),
                // Tempo actually played: alphaTab plays the score at the exercise's tempo (sidebar / header).
                bpm: Math.round(api.playbackSpeed * (api.score?.tempo ?? 0)),
                speedPct: 100, trainerOn: false,
            }, makeTake(id, audio, ctx.sampleRate,
                clock.expected(beats).map(n => ({ time: n.time, kind: beats[n.key!].accent ? 'accent' : 'beat' })), to));
            if (!analysing) return;
            // The note model analyses the pass; then every expected note is looked for in it (see lib/modelRhythm).
            void (async () => {
                let model: { frames: PitchFrames; start: number } | undefined;
                try {
                    const resampled = await resampleChunks(audio, ctx.sampleRate);
                    setAnalysisProgress(0);
                    const frames = resampled ? await analysePitch(resampled.samples, share => setAnalysisProgress(share)) : null;
                    if (frames && resampled) model = { frames, start: resampled.start };
                } catch (e) {
                    console.warn('[useScoreRhythm] note model', e);
                }
                setAnalysisProgress(null);
                analysed(id, model);
            })();
        };

        // Record pressed: playback starts and the take is captured until it pauses or stops.
        const start = () => {
            const inp = latest.current.input;
            if (inp.status !== 'on' || recRef.current || !getTakeState().recording) return;
            const ctx = getAudioContext();
            ctxRef.current = ctx;
            recRef.current = { clock: new ScoreClock(), from: ctx.currentTime, lastMs: null, onsets: [], pitch: new Map(), audio: [], audioLen: 0 };
            inp.setCapture(true);
            // The last result goes while the new take plays (unless results are still on their way).
            if (!passRef.current?.analysing && !queueRef.current.length) display(null, null);
        };

        const stop = () => {
            const rec = recRef.current;
            const ctx = ctxRef.current;
            recRef.current = null;
            latest.current.input.setCapture(false);
            if (!rec || !ctx) return;
            rec.clock.pause();
            finalize(rec, rec.clock, rec.from, ctx.currentTime);
        };

        const onState = (e: synth.PlayerStateChangedEventArgs) => {
            if (e.state === PLAYING) start();
            else stop();
        };
        const onPosition = (e: synth.PositionChangedEventArgs) => {
            const rec = recRef.current;
            const ctx = ctxRef.current;
            if (!rec || !ctx) return;
            // A loop starting over: the round that just ended is a take of its own. Its last notes reach the input
            // a little later (latency), so it's cut TAIL_S from now.
            if (!e.isSeek && rec.lastMs !== null && e.currentTime < rec.lastMs - BACK_JUMP_MS) {
                const ended = rec.clock;
                const from = rec.from;
                const to = ctx.currentTime + TAIL_S;
                ended.pause();
                const timer = window.setTimeout(() => { timers.delete(timer); finalize(rec, ended, from, to); }, TAIL_S * 1000);
                timers.add(timer);
                rec.clock = new ScoreClock();
                rec.from = ctx.currentTime;
            }
            if (!e.isSeek) rec.lastMs = e.currentTime;
            const perf = performance.now();
            rec.clock.position(perf, e.currentTime, e.currentTick, e.isSeek);
            rec.clock.context(ctx.currentTime, perf);
        };

        api.playerStateChanged.on(onState);
        api.playerPositionChanged.on(onPosition);
        return () => {
            try {
                api.playerStateChanged.off(onState);
                api.playerPositionChanged.off(onPosition);
            } catch { /* api destroyed */ }
            timers.forEach(t => window.clearTimeout(t));
            recRef.current = null;
            queueRef.current = [];
            latest.current.input.setCapture(false);
            // Another score (routine step) or none: the last result belonged to the old one.
            display(null, null);
        };
    }, [active, apiRef, getAudioContext, display]);

    const dismiss = useCallback(() => { queueRef.current = []; display(null, null); }, [display]);

    /** Select bars `from`–`to` on the score (to replay or loop a weak section). */
    const select = useCallback((from: number, to: number) => {
        const api = apiRef?.current;
        const track = api && pickTrack(api.tracks);
        if (api && track) selectBars(api, track, from, to);
    }, [apiRef]);

    return { run, view, dismiss, select, analysisProgress, take, pass };
}
