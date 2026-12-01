import { useCallback, useEffect, useRef, useState } from 'react';
import { loadOnsetWorklet, ONSET_PROCESSOR, SENSITIVITY, SENSITIVITY_LEVELS, type OnsetMessage, type Sensitivity } from '@/lib/onsetWorklet';
import { AUTO_SYNC_MAX_MS, CALIBRATION, computeCalibration, STRICTNESS_LEVELS, type CalibrationOutcome, type Strictness } from '@/lib/rhythm';
import { scheduleClick } from '@/hooks/useMetronome';
import { analysePitch, missedOnsets, resampleChunks } from '@/lib/pitchModel';

const STORAGE_KEY = 'riff-routine:line-input';
/** Most inputs offered in the channel picker (multi-input interfaces). */
export const MAX_CHANNELS = 8;
/** Level reports (~43 ms each) in a row with identical channels before calling them one signal... */
const IDENTICAL_LEVELS = 8;
/** ...counting only reports with something on the line (a silent input is trivially identical). */
const IDENTICAL_MIN_PEAK = 1e-5;

export type InputStatus = 'off' | 'connecting' | 'on' | 'error';
export type InputError = 'denied' | 'notFound' | 'unsupported' | 'disconnected' | 'failed';

export interface Calibration {
    latencyMs: number;
    spreadMs: number;
    /** ISO date. */
    at: string;
}

interface Stored {
    /** Input was on last time: reconnect silently if permission is still granted. */
    enabled: boolean;
    deviceId: string | null;
    channel: number;
    sensitivity: Sensitivity;
    strictness: Strictness;
    /** Per device: the round trip differs between a USB interface and a built-in mic. */
    calibrations: Record<string, Calibration>;
    /**
     * Fine sync for Guitar Pro playback (ms, + = you were measured late). The
     * score plays through alphaTab's own audio output; if that path differs
     * from the metronome's, results lean the same way every time.
     * This is the manual value; see scoreSyncAuto.
     */
    scoreOffsetMs: number;
    /** Fit the sync to each pass (the one that puts the most notes on time) instead of the manual value. */
    scoreSyncAuto: boolean;
}

/** Range of the Guitar Pro fine sync (the same either way, manual or automatic). */
export const SCORE_OFFSET_MAX_MS = AUTO_SYNC_MAX_MS;
/** Step of the sync controls (panel and result bar). */
export const SCORE_OFFSET_STEP = 5;

const DEFAULTS: Stored = {
    enabled: false, deviceId: null, channel: -1, sensitivity: 'medium', strictness: 'standard', calibrations: {}, scoreOffsetMs: 0,
    scoreSyncAuto: true,
};

const clampScoreOffset = (ms: number) => Math.max(-SCORE_OFFSET_MAX_MS, Math.min(SCORE_OFFSET_MAX_MS, Math.round(ms)));

function load(): Stored {
    if (typeof window === 'undefined') return DEFAULTS;
    try {
        const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
        return {
            enabled: raw.enabled === true,
            deviceId: typeof raw.deviceId === 'string' ? raw.deviceId : null,
            channel: Number.isInteger(raw.channel) && raw.channel >= -1 && raw.channel < MAX_CHANNELS ? raw.channel : -1,
            sensitivity: SENSITIVITY_LEVELS.includes(raw.sensitivity) ? raw.sensitivity : DEFAULTS.sensitivity,
            strictness: STRICTNESS_LEVELS.includes(raw.strictness) ? raw.strictness : DEFAULTS.strictness,
            calibrations: raw.calibrations && typeof raw.calibrations === 'object' ? raw.calibrations : {},
            scoreOffsetMs: Number.isFinite(raw.scoreOffsetMs) ? clampScoreOffset(raw.scoreOffsetMs) : 0,
            scoreSyncAuto: raw.scoreSyncAuto !== false,
        };
    } catch {
        return DEFAULTS;
    }
}

export const isAudioInputSupported = () =>
    typeof window !== 'undefined'
    && !!navigator.mediaDevices?.getUserMedia
    && typeof AudioWorkletNode !== 'undefined';

export type CalibrationState =
    | { phase: 'idle' }
    /** step: clicks played so far (count-in included). */
    | { phase: 'running'; step: number }
    /** Clicks done: the note model is checking the recording for attacks the live detector missed. */
    | { phase: 'analysing' }
    | { phase: 'done'; outcome: CalibrationOutcome };

interface Graph {
    stream: MediaStream;
    source: MediaStreamAudioSourceNode;
    node: AudioWorkletNode;
    sink: GainNode;
}

/**
 * Audio input for rhythm evaluation: a guitar through an audio interface (DI)
 * or a microphone; to the browser both are just getUserMedia devices. Runs on
 * the metronome's AudioContext so onsets and clicks share one clock. Browser
 * processing (echo cancellation, noise suppression, AGC) is turned off: it
 * mangles a guitar signal and adds latency.
 */
export function useLineInput(getAudioContext: () => AudioContext) {
    const [stored, setStored] = useState<Stored>(load);
    const [status, setStatus] = useState<InputStatus>('off');
    const [error, setError] = useState<InputError | null>(null);
    const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
    /** Device actually opened (the saved one may be gone). */
    const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
    const [activeLabel, setActiveLabel] = useState('');
    const [channelCount, setChannelCount] = useState(1);
    /** Every channel carries exactly the first one (a mono device duplicated): no channel to pick. */
    const [channelsIdentical, setChannelsIdentical] = useState(false);
    const [calibration, setCalibrationState] = useState<CalibrationState>({ phase: 'idle' });
    const [panelOpen, setPanelOpen] = useState(false);

    const graphRef = useRef<Graph | null>(null);
    const listenersRef = useRef(new Set<(m: OnsetMessage) => void>());
    const storedRef = useRef(stored);
    const cancelCalibrationRef = useRef<(() => void) | null>(null);

    useEffect(() => {
        storedRef.current = stored;
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
        } catch {
            /* storage unavailable: settings just won't persist */
        }
    }, [stored]);

    const patchStored = useCallback((patch: Partial<Stored>) => setStored(prev => ({ ...prev, ...patch })), []);

    const subscribe = useCallback((fn: (m: OnsetMessage) => void) => {
        listenersRef.current.add(fn);
        return () => { listenersRef.current.delete(fn); };
    }, []);

    // Audio capture for the note model: on only during a score pass.
    const captureRef = useRef(false);
    // Tuner analysis: on while a tuner is open (counted, several views may open one).
    const tuneUsersRef = useRef(0);
    const sendParams = useCallback(() => {
        const g = graphRef.current;
        if (!g) return;
        const s = storedRef.current;
        g.node.port.postMessage({ channel: s.channel, ...SENSITIVITY[s.sensitivity], capture: captureRef.current, tune: tuneUsersRef.current > 0 });
    }, []);
    /** The tuner wants 'tune' messages; returns the release. */
    const requestTuning = useCallback(() => {
        tuneUsersRef.current++;
        graphRef.current?.node.port.postMessage({ tune: true });
        return () => {
            tuneUsersRef.current = Math.max(0, tuneUsersRef.current - 1);
            if (tuneUsersRef.current === 0) graphRef.current?.node.port.postMessage({ tune: false });
        };
    }, []);
    /** Start/stop sending the input audio itself ('audio' messages). */
    const setCapture = useCallback((on: boolean) => {
        captureRef.current = on;
        graphRef.current?.node.port.postMessage({ capture: on });
    }, []);

    const refreshDevices = useCallback(async () => {
        try {
            const all = await navigator.mediaDevices.enumerateDevices();
            setDevices(all.filter(d => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications'));
        } catch {
            setDevices([]);
        }
    }, []);

    const teardown = useCallback(() => {
        const g = graphRef.current;
        graphRef.current = null;
        if (!g) return;
        g.node.port.onmessage = null;
        try { g.source.disconnect(); g.node.disconnect(); g.sink.disconnect(); } catch { /* context already closed */ }
        g.stream.getTracks().forEach(t => { t.onended = null; t.stop(); });
    }, []);

    /** Opens the input; with no argument, the device used last time. */
    const connect = useCallback(async (deviceId?: string | null) => {
        if (!isAudioInputSupported()) {
            setStatus('error');
            setError('unsupported');
            return;
        }
        teardown();
        setStatus('connecting');
        setError(null);
        if (deviceId === undefined) deviceId = storedRef.current.deviceId;

        const constraints = (id?: string | null): MediaStreamConstraints => ({
            audio: {
                ...(id ? { deviceId: { exact: id } } : {}),
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
                // Ask for every input: Chrome otherwise often opens a multi-input interface in mono.
                channelCount: { ideal: MAX_CHANNELS },
                // Chrome honours it (smaller capture buffer); others ignore it.
                ...({ latency: { ideal: 0 } } as MediaTrackConstraints),
            },
        });

        try {
            const ctx = getAudioContext();
            const workletReady = loadOnsetWorklet(ctx);
            let stream: MediaStream;
            try {
                stream = await navigator.mediaDevices.getUserMedia(constraints(deviceId));
            } catch (e) {
                // Saved device unplugged: fall back to the system default.
                if (deviceId && (e as DOMException).name === 'OverconstrainedError') stream = await navigator.mediaDevices.getUserMedia(constraints(null));
                else throw e;
            }
            await workletReady;

            const track = stream.getAudioTracks()[0];
            const settings = track.getSettings();
            const source = ctx.createMediaStreamSource(stream);
            const node = new AudioWorkletNode(ctx, ONSET_PROCESSOR, {
                numberOfInputs: 1,
                numberOfOutputs: 1,
                outputChannelCount: [1],
                channelCountMode: 'max',
                channelInterpretation: 'discrete',
            });
            // Silent sink: keeps the node pulled by the graph without monitoring the guitar.
            const sink = ctx.createGain();
            sink.gain.value = 0;
            source.connect(node);
            node.connect(sink);
            sink.connect(ctx.destination);
            let reportedChannels = settings.channelCount ?? 1;
            // Identical channels: decided after IDENTICAL_LEVELS reports in a row with signal; one difference undoes it.
            let identicalRun = 0;
            let identical = false;
            setChannelsIdentical(false);
            node.port.onmessage = (e: MessageEvent<OnsetMessage>) => {
                const m = e.data;
                if (m.type === 'level' && m.peaks.length > 1) {
                    const allSame = m.same.every(Boolean);
                    if (!allSame) identicalRun = 0;
                    else if (m.peaks[0] > IDENTICAL_MIN_PEAK) identicalRun++;
                    const next = allSame ? identical || identicalRun >= IDENTICAL_LEVELS : false;
                    if (next !== identical) { identical = next; setChannelsIdentical(next); }
                }
                // What actually arrives beats what getSettings() claims (often missing or 1).
                if (m.type === 'level' && m.peaks.length && m.peaks.length !== reportedChannels) {
                    reportedChannels = m.peaks.length;
                    setChannelCount(Math.min(MAX_CHANNELS, reportedChannels));
                }
                listenersRef.current.forEach(fn => fn(m));
            };
            track.onended = () => {
                teardown();
                setStatus('error');
                setError('disconnected');
            };

            graphRef.current = { stream, source, node, sink };
            sendParams();
            if (ctx.state === 'suspended') {
                // Silent reconnect on load: audio can only start after a user gesture.
                const resume = () => { void ctx.resume(); };
                document.addEventListener('pointerdown', resume, { once: true });
                document.addEventListener('keydown', resume, { once: true });
            }
            setActiveDeviceId(settings.deviceId ?? null);
            setActiveLabel(track.label);
            setChannelCount(Math.min(MAX_CHANNELS, settings.channelCount ?? 1));
            setStatus('on');
            patchStored({ enabled: true, deviceId: settings.deviceId ?? deviceId ?? null });
            void refreshDevices(); // labels are only exposed once permission is granted
        } catch (e) {
            teardown();
            const name = (e as DOMException)?.name;
            setStatus('error');
            setError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied'
                : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'notFound' : 'failed');
        }
    }, [getAudioContext, teardown, sendParams, patchStored, refreshDevices]);

    const disconnect = useCallback(() => {
        cancelCalibrationRef.current?.();
        teardown();
        setStatus('off');
        setError(null);
        patchStored({ enabled: false });
    }, [teardown, patchStored]);

    const selectDevice = useCallback((deviceId: string) => {
        patchStored({ deviceId, channel: -1 });
        void connect(deviceId);
    }, [connect, patchStored]);

    const setChannel = useCallback((channel: number) => patchStored({ channel }), [patchStored]);
    const setSensitivity = useCallback((sensitivity: Sensitivity) => patchStored({ sensitivity }), [patchStored]);
    const setStrictness = useCallback((strictness: Strictness) => patchStored({ strictness }), [patchStored]);
    /** Manual sync (leaves auto). */
    const setScoreOffset = useCallback((ms: number) => patchStored({ scoreOffsetMs: clampScoreOffset(ms), scoreSyncAuto: false }), [patchStored]);

    useEffect(() => { sendParams(); }, [stored.channel, stored.sensitivity, sendParams]);

    // Reconnect on load when it was on last time and the browser won't prompt.
    useEffect(() => {
        if (!storedRef.current.enabled || !isAudioInputSupported()) return;
        let cancelled = false;
        (async () => {
            try {
                const perm = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
                if (!cancelled && perm?.state === 'granted') void connect(storedRef.current.deviceId);
            } catch {
                /* permissions API without 'microphone' (Firefox): wait for a click */
            }
        })();
        return () => { cancelled = true; };
    }, [connect]);

    useEffect(() => {
        if (!isAudioInputSupported()) return;
        const md = navigator.mediaDevices;
        const onChange = () => { void refreshDevices(); };
        md.addEventListener('devicechange', onChange);
        return () => md.removeEventListener('devicechange', onChange);
    }, [refreshDevices]);

    useEffect(() => () => {
        cancelCalibrationRef.current?.();
        teardown();
    }, [teardown]);

    const calibrationFor = activeDeviceId ? stored.calibrations[activeDeviceId] ?? null : null;

    /** Auto (fit to each pass) on; or off, starting the manual value from `fromMs` (the value a pass used, so nothing jumps). */
    const setScoreSyncAuto = useCallback((on: boolean, fromMs?: number) => {
        patchStored(on ? { scoreSyncAuto: true }
            : { scoreSyncAuto: false, ...(fromMs !== undefined && { scoreOffsetMs: clampScoreOffset(fromMs) }) });
    }, [patchStored]);

    /**
     * Plays a count-in and CALIBRATION.clicks clicks; the player plays one muted
     * note on each. The median click → onset distance is the round-trip latency,
     * saved for the device. Clicks go through their own output bus, so the
     * metronome must be stopped (the caller does that).
     */
    const startCalibration = useCallback(() => {
        if (!graphRef.current || !activeDeviceId) return;
        cancelCalibrationRef.current?.();

        const ctx = getAudioContext();
        const out = ctx.createGain();
        out.gain.value = 0.8;
        out.connect(ctx.destination);

        const spacing = 60 / CALIBRATION.bpm;
        const start = ctx.currentTime + 0.25;
        const total = CALIBRATION.countIn + CALIBRATION.clicks;
        const clicks: number[] = [];
        for (let i = 0; i < total; i++) {
            const time = start + i * spacing;
            const counting = i < CALIBRATION.countIn;
            scheduleClick(ctx, out, counting ? 'count' : (i - CALIBRATION.countIn) % 4 === 0 ? 'accent' : 'beat', time);
            if (!counting) clicks.push(time);
        }
        const end = start + total * spacing;

        const onsets: number[] = [];
        const audio: { time: number; samples: Float32Array }[] = [];
        const unsubscribe = subscribe(m => {
            if (m.type === 'onset') onsets.push(m.time);
            else if (m.type === 'audio') audio.push({ time: m.time, samples: m.samples });
        });
        // The recording goes through the note model too (a high-gain preset hides attacks from the live detector).
        setCapture(true);
        const deviceId = activeDeviceId;
        let cancelled = false;

        let step = -1;
        const timer = window.setInterval(() => {
            const now = ctx.currentTime;
            const s = Math.max(0, Math.min(total, Math.floor((now - start) / spacing) + 1));
            if (s !== step) {
                step = s;
                setCalibrationState({ phase: 'running', step: s });
            }
            if (now < end + 0.1) return;
            cleanup();
            setCalibrationState({ phase: 'analysing' });
            void (async () => {
                let all = onsets;
                try {
                    const resampled = await resampleChunks(audio, ctx.sampleRate);
                    const frames = resampled ? await analysePitch(resampled.samples) : null;
                    if (frames && resampled) all = [...onsets, ...missedOnsets(frames, resampled.start, onsets)].sort((a, b) => a - b);
                } catch (e) {
                    console.warn('[useLineInput] calibration note model', e);
                }
                if (cancelled) return;
                const outcome = computeCalibration(all, clicks, spacing);
                setCalibrationState({ phase: 'done', outcome });
                if (outcome.ok) {
                    setStored(prev => ({
                        ...prev,
                        calibrations: {
                            ...prev.calibrations,
                            [deviceId]: { latencyMs: outcome.latencyMs, spreadMs: outcome.spreadMs, at: new Date().toISOString() },
                        },
                    }));
                }
                cancelCalibrationRef.current = null;
            })();
        }, 40);

        const cleanup = () => {
            window.clearInterval(timer);
            unsubscribe();
            setCapture(false);
            try { out.disconnect(); } catch { /* closed */ }
        };
        cancelCalibrationRef.current = () => {
            cancelled = true;
            cleanup();
            cancelCalibrationRef.current = null;
            setCalibrationState({ phase: 'idle' });
        };
        setCalibrationState({ phase: 'running', step: 0 });
    }, [activeDeviceId, getAudioContext, subscribe, setCapture]);

    const cancelCalibration = useCallback(() => cancelCalibrationRef.current?.(), []);

    return {
        status, error, devices, activeDeviceId, activeLabel, channelCount, channelsIdentical,
        channel: stored.channel, sensitivity: stored.sensitivity, strictness: stored.strictness,
        /** Guitar Pro sync: fit to each pass (auto) or this manual value. */
        scoreSyncAuto: stored.scoreSyncAuto,
        scoreOffsetMs: stored.scoreOffsetMs,
        /** Saved round-trip latency for the open device, null until calibrated. */
        calibration: calibrationFor,
        calibrationState: calibration,
        panelOpen, setPanelOpen,
        connect, disconnect, selectDevice, setChannel, setSensitivity, setStrictness, setScoreOffset, setScoreSyncAuto, setCapture, requestTuning,
        startCalibration, cancelCalibration, subscribe,
    };
}

export type LineInputState = ReturnType<typeof useLineInput>;
