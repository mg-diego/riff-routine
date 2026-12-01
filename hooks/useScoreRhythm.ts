import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { synth } from '@coderline/alphatab';
import { barStats, pickTrack, ScoreClock, scoreAttacks, scoreBeats, selectBars, type ScoreAttack, type ScoreRhythmView } from '@/lib/scoreRhythm';
import { MIN_RUN_S, nextRunId, scorePass, type RhythmPass } from '@/hooks/useRhythmEval';
import { analysePitch, resampleChunks, type PitchFrames } from '@/lib/pitchModel';
import type { LineInputState } from '@/hooks/useLineInput';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';
import { makeTake, type Take } from '@/lib/take';
import { scoreScope } from '@/lib/passScope';

/** alphaTab's PlayerState.Playing (the runtime enum lives on the CDN global). */
const PLAYING = 1;
/** Audio kept per pass for the note model (longer passes: the rest is checked by the live detector). */
const MAX_CAPTURE_S = 360;

interface UseScoreRhythmOptions {
    apiRef?: AlphaTabApiRef;
    /** A Guitar Pro score is loaded and on screen. */
    active: boolean;
    input: LineInputState;
    /** The input's AudioContext (the metronome's). */
    getAudioContext: () => AudioContext;
}

type ScorePass = RhythmPass & { attacks: ScoreAttack[] };

/**
 * One alphaTab playback (play → pause/stop) with the input on = one evaluated
 * pass against the notes of the score: the first non-percussion track on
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
    const clockRef = useRef<ScoreClock | null>(null);
    const ctxRef = useRef<AudioContext | null>(null);
    const startedRef = useRef(0);
    const onsetsRef = useRef<number[]>([]);
    const pitchRef = useRef(new Map<number, number | null>());
    const audioRef = useRef<{ time: number; samples: Float32Array }[]>([]);
    const audioLenRef = useRef(0);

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

    const latest = useRef({ input });
    useEffect(() => { latest.current = { input }; });

    useEffect(() => {
        if (!listening) return;
        return subscribe(m => {
            if (!clockRef.current) return;
            if (m.type === 'onset') onsetsRef.current.push(m.time);
            else if (m.type === 'pitch') pitchRef.current.set(m.time, m.midi);
            else if (m.type === 'audio' && ctxRef.current && audioLenRef.current < MAX_CAPTURE_S * ctxRef.current.sampleRate) {
                audioRef.current.push({ time: m.time, samples: m.samples });
                audioLenRef.current += m.samples.length;
            }
        });
    }, [listening, subscribe]);

    useEffect(() => {
        const api = apiRef?.current;
        if (!active || !api) return;

        const start = () => {
            const inp = latest.current.input;
            if (inp.status !== 'on' || clockRef.current) return;
            const ctx = getAudioContext();
            ctxRef.current = ctx;
            clockRef.current = new ScoreClock();
            onsetsRef.current = [];
            pitchRef.current = new Map();
            audioRef.current = [];
            audioLenRef.current = 0;
            inp.setCapture(true);
            startedRef.current = ctx.currentTime;
            setPass(null);
            setTake(null);
        };

        const finish = () => {
            const clock = clockRef.current;
            const ctx = ctxRef.current;
            clockRef.current = null;
            const onsets = onsetsRef.current;
            const heard = pitchRef.current;
            const audio = audioRef.current;
            onsetsRef.current = [];
            pitchRef.current = new Map();
            audioRef.current = [];
            audioLenRef.current = 0;
            latest.current.input.setCapture(false);
            if (!clock || !ctx || ctx.currentTime - startedRef.current < MIN_RUN_S || !clock.hasData) return;

            const track = pickTrack(api.tracks);
            const lookup = api.tickCache;
            if (!track || !lookup) return;
            const attacks = scoreAttacks(lookup, track);
            const expected = clock.expected(attacks);
            // How much of the part (or of the section selected on the score) this playback covered.
            const range = api.playbackRange;
            const scope = scoreScope(attacks, expected.map(e => e.key), range ? { startTick: range.startTick, endTick: range.endTick } : null);
            const id = nextRunId();
            const analysing = audio.length > 0 && expected.some(e => e.pitches?.length);
            setPass({
                id,
                analysing,
                source: { kind: 'score', trackName: track.name || undefined },
                onsets, expected, attacks, scope,
                // The last attack's pitch may still be on its way: unclear then.
                pitches: onsets.map(t => heard.get(t) ?? null),
                // Tempo actually played: alphaTab plays the score at the exercise's tempo (sidebar / header).
                bpm: Math.round(api.playbackSpeed * (api.score?.tempo ?? 0)),
                speedPct: 100, trainerOn: false,
            });
            const beats = scoreBeats(lookup);
            setTake(makeTake(id, audio, ctx.sampleRate,
                clock.expected(beats).map(n => ({ time: n.time, kind: beats[n.key!].accent ? 'accent' : 'beat' })), ctx.currentTime));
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
                setPass(prev => (prev && prev.id === id ? { ...prev, model, analysing: false } : prev));
            })();
        };

        const onState = (e: synth.PlayerStateChangedEventArgs) => {
            if (e.state === PLAYING) start();
            else { clockRef.current?.pause(); finish(); }
        };
        const onPosition = (e: synth.PositionChangedEventArgs) => {
            const clock = clockRef.current;
            const ctx = ctxRef.current;
            if (!clock || !ctx) return;
            const perf = performance.now();
            clock.position(perf, e.currentTime, e.currentTick, e.isSeek);
            clock.context(ctx.currentTime, perf);
        };

        api.playerStateChanged.on(onState);
        api.playerPositionChanged.on(onPosition);
        return () => {
            try {
                api.playerStateChanged.off(onState);
                api.playerPositionChanged.off(onPosition);
            } catch { /* api destroyed */ }
            clockRef.current = null;
            onsetsRef.current = [];
            audioRef.current = [];
            latest.current.input.setCapture(false);
            // Another score (routine step) or none: the last result belonged to the old one.
            setPass(null);
            setTake(null);
        };
    }, [active, apiRef, getAudioContext]);

    const dismiss = useCallback(() => { setPass(null); setTake(null); }, []);

    /** Select bars `from`–`to` on the score (to replay or loop a weak section). */
    const select = useCallback((from: number, to: number) => {
        const api = apiRef?.current;
        const track = api && pickTrack(api.tracks);
        if (api && track) selectBars(api, track, from, to);
    }, [apiRef]);

    return { run, view, dismiss, select, analysisProgress, take };
}
