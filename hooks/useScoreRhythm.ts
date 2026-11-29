import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { synth } from '@coderline/alphatab';
import { barStats, pickTrack, ScoreClock, scoreAttacks, selectBars, type ScoreAttack, type ScoreRhythmView } from '@/lib/scoreRhythm';
import { MIN_RUN_S, nextRunId, scorePass, type RhythmPass } from '@/hooks/useRhythmEval';
import type { LineInputState } from '@/hooks/useLineInput';
import type { AlphaTabApiRef } from '@/hooks/useAlphaTab';

/** alphaTab's PlayerState.Playing (the runtime enum lives on the CDN global). */
const PLAYING = 1;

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
 * alphaTab actually played (see ScoreClock). The pass is re-scored when the
 * calibration, strictness or Guitar Pro sync change; on auto, the sync is the
 * best fit for each pass (see bestSync).
 */
export function useScoreRhythm({ apiRef, active, input, getAudioContext }: UseScoreRhythmOptions) {
    const [pass, setPass] = useState<ScorePass | null>(null);
    const clockRef = useRef<ScoreClock | null>(null);
    const ctxRef = useRef<AudioContext | null>(null);
    const startedRef = useRef(0);
    const onsetsRef = useRef<number[]>([]);
    const pitchRef = useRef(new Map<number, number | null>());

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
            return { notes, extras, attacks: pass.attacks, bars: barStats(notes, extras, pass.attacks) };
        },
        [pass, run],
    );

    const latest = useRef({ input });
    useEffect(() => { latest.current = { input }; });

    useEffect(() => {
        if (!listening) return;
        return subscribe(m => {
            if (!clockRef.current) return;
            if (m.type === 'onset') onsetsRef.current.push(m.time);
            else if (m.type === 'pitch') pitchRef.current.set(m.time, m.midi);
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
            startedRef.current = ctx.currentTime;
            setPass(null);
        };

        const finish = () => {
            const clock = clockRef.current;
            const ctx = ctxRef.current;
            clockRef.current = null;
            const onsets = onsetsRef.current;
            const heard = pitchRef.current;
            onsetsRef.current = [];
            pitchRef.current = new Map();
            if (!clock || !ctx || ctx.currentTime - startedRef.current < MIN_RUN_S || !clock.hasData) return;

            const track = pickTrack(api.tracks);
            const lookup = api.tickCache;
            if (!track || !lookup) return;
            const attacks = scoreAttacks(lookup, track);
            const expected = clock.expected(attacks);
            setPass({
                id: nextRunId(),
                source: { kind: 'score', trackName: track.name || undefined },
                onsets, expected, attacks,
                // The last attack's pitch may still be on its way: unclear then.
                pitches: onsets.map(t => heard.get(t) ?? null),
                // Tempo actually played: the header BPM drives alphaTab's speed (with the sidebar %).
                bpm: Math.round(api.playbackSpeed * (api.score?.tempo ?? 0)),
                speedPct: 100, trainerOn: false,
            });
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
            // Another score (routine step) or none: the last result belonged to the old one.
            setPass(null);
        };
    }, [active, apiRef, getAudioContext]);

    const dismiss = useCallback(() => setPass(null), []);

    /** Select bars `from`–`to` on the score (to replay or loop a weak section). */
    const select = useCallback((from: number, to: number) => {
        const api = apiRef?.current;
        const track = api && pickTrack(api.tracks);
        if (api && track) selectBars(api, track, from, to);
    }, [apiRef]);

    return { run, view, dismiss, select };
}
