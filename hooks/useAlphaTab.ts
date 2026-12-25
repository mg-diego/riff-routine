import { useEffect, useRef, useState, RefObject, useCallback } from 'react';
import { useSounding } from '@/hooks/useSounding';
import type { AlphaTabApi, model, synth } from '@coderline/alphatab';
import { ALPHATAB_CDN_URL, ALPHATAB_SCRIPT_URL } from '@/lib/constants';
import { getScoreSheet, sheetColors, useScoreSheet } from '@/lib/scoreSheet';
import { applyGuitarTone, getGuitarTone, useGuitarTone, type GuitarTone } from '@/lib/guitarTone';

export type AlphaTabApiRef = RefObject<AlphaTabApi | null>;

const GUITAR_SOUNDFONT_URL = '/soundfont/riff-guitars.sf3';

/**
 * alphaTab 1.8's audio-worklet output calls `audioWorklet.addModule()` on every
 * play and wires the new worklet node up in its `.then`, without checking
 * whether a pause/play happened in between. A quick play → pause → play (or a
 * held Space key) then leaves the previous node connected and starves the new
 * one: state "playing", no sound, frozen cursor. The orphaned node keeps running
 * and flooding the main thread with messages, so each race makes the page a bit
 * heavier. Caching the module promise makes that `.then` run as a microtask of the
 * same task as play(), so nothing can slip in between; preloading it covers the
 * first play.
 */
function hardenAudioOutput(api: AlphaTabApi) {
    const output = api.player?.output as { context?: AudioContext | null } | undefined;
    const worklet = output?.context?.audioWorklet as (AudioWorklet & { __moduleCache?: true }) | undefined;
    if (!worklet || worklet.__moduleCache) return;
    const addModule = worklet.addModule.bind(worklet);
    const loaded = new Map<string, Promise<void>>();
    worklet.addModule = (url, options) => {
        const key = String(url);
        let promise = loaded.get(key);
        if (!promise) {
            promise = addModule(url, options);
            loaded.set(key, promise);
            promise.catch(() => loaded.delete(key));
        }
        return promise;
    };
    worklet.__moduleCache = true;
    const scriptFile = api.settings.core.scriptFile;
    if (scriptFile) worklet.addModule(scriptFile).catch(() => { /* alphaTab retries and logs on play */ });
}

/**
 * Shift+click extends the selection, as in Guitar Pro: a click (or the start of a drag) sets the
 * anchor, and a Shift+click on another beat selects from the anchor to it, in either direction.
 * Further Shift+clicks move the end and keep the anchor. alphaTab itself ignores Shift: it treats
 * the Shift+click as a plain click (range cleared), and the range is set right after it, on mouse up.
 * Shift is read on pointerdown, in capture, which comes before alphaTab's own mousedown.
 * Returns the cleanup.
 */
function enableShiftClickRange(api: AlphaTabApi, container: HTMLElement) {
    let shift = false;
    let anchor: model.Beat | null = null;
    const onPointerDown = (e: PointerEvent) => { shift = e.shiftKey; };
    const onDown = (beat: model.Beat) => { if (!shift || !anchor) anchor = beat; };
    const onUp = (beat: model.Beat | null) => {
        if (!shift || !anchor || !beat || beat === anchor) return;
        api.highlightPlaybackRange(anchor, beat);
        api.applyPlaybackRangeFromHighlight();
    };
    // A new score: the old anchor belongs to beats that no longer exist.
    const onScore = () => { anchor = null; };
    container.addEventListener('pointerdown', onPointerDown, true);
    api.beatMouseDown.on(onDown);
    api.beatMouseUp.on(onUp);
    api.scoreLoaded.on(onScore);
    return () => {
        container.removeEventListener('pointerdown', onPointerDown, true);
        api.beatMouseDown.off(onDown);
        api.beatMouseUp.off(onUp);
        api.scoreLoaded.off(onScore);
    };
}

/**
 * alphaTab's own sonivox bank (~1 MB, General MIDI) has every instrument but its guitars
 * sound like a synth, so the guitar, bass and drum presets of GeneralUser GS are loaded on
 * top of it (public/soundfont, built by scripts/build-soundfont.py). alphaTab looks presets
 * up from the last bank loaded, so those win and sonivox still covers any other track.
 * Both are fetched here, not through settings.player.soundFont, so they always reach the
 * synth in that order. Fetched once per page; the bytes are copied on each postMessage.
 */
let soundFontsPromise: Promise<[Uint8Array, Uint8Array | null]> | null = null;
function loadSoundFonts() {
    const get = (url: string) => fetch(url).then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
        return res.arrayBuffer().then(buffer => new Uint8Array(buffer));
    });
    soundFontsPromise ??= Promise.all([
        get(`${ALPHATAB_CDN_URL}/soundfont/sonivox.sf3`),
        // Without it the player still works, with sonivox's guitars
        get(GUITAR_SOUNDFONT_URL).catch(err => {
            console.error('[useAlphaTab] guitar soundfont:', err);
            return null;
        }),
    ]);
    soundFontsPromise.catch(() => { soundFontsPromise = null; });
    return soundFontsPromise;
}

/**
 * alphaTab 1.8's html5 canvas draws each part of the page (title, tuning, every system…)
 * on a fresh <canvas>, whose context starts with black ink, but keeps the colour it last
 * set and skips setting it again when it is the same. A part whose first colour matches
 * the previous part's last one is then drawn black: invisible with the default black ink,
 * but on the dark sheet the tuning line ("Guitar Standard Tuning", same colour as the
 * title before it) came out black. Setting black (what the new context really has) through
 * the public `color` setter on each new canvas puts the cache back in step. Only public
 * members are used: the CDN build is minified and renames the private ones.
 */
function resetCanvasColorPerPartial(alphaTab: NonNullable<Window['alphaTab']>) {
    const factory = alphaTab.Environment.renderEngines.get('html5');
    if (!factory) return;
    type Canvas = ReturnType<typeof factory.createCanvas>;
    type PatchedCanvas = Canvas & { __originalBeginRender?: Canvas['beginRender'] };
    const proto = Object.getPrototypeOf(factory.createCanvas()) as PatchedCanvas;
    // Always wrap alphaTab's own method (kept aside the first time), so a re-run (hot
    // reload in dev) replaces an older wrapper instead of stacking on it or being skipped.
    const beginRender = proto.__originalBeginRender ?? proto.beginRender;
    if (typeof beginRender !== 'function') return;
    proto.__originalBeginRender = beginRender;
    const black = new alphaTab.model.Color(0, 0, 0, 255);
    proto.beginRender = function (this: PatchedCanvas, width: number, height: number) {
        beginRender.call(this, width, height);
        this.color = black;
    };
}

type CursorHandler = NonNullable<AlphaTabApi['customCursorHandler']>;

/**
 * alphaTab's animated beat cursor slides each beat towards twice the distance to the next one,
 * over twice its duration, counting on the next position update to catch it up. During the
 * count-in the synth reports no position (only the score's own), so a cursor refresh landing in
 * that time (a render, a position update queued just before play) sent the cursor sliding two
 * beats ahead, and it sat there until the score started. From a play with count-in until the seek
 * that ends it (the synth jumps to the score's position), the cursor is placed instead of
 * animated. Otherwise it behaves as alphaTab's own animated handler (internal, so redone here).
 * Returns the cleanup.
 */
function holdCursorDuringCountIn(api: AlphaTabApi, alphaTab: NonNullable<Window['alphaTab']>) {
    const PLAYING = alphaTab.synth.PlayerState.Playing;
    const TO_NEXT_BEAT = alphaTab.midi.MidiTickLookupFindBeatResultCursorMode.ToNextBext;
    let holding = false;
    let wasPlaying = false;

    const handler: CursorHandler = {
        onAttach() { /* nothing to set up */ },
        onDetach() { /* nothing to tear down */ },
        placeBarCursor(barCursor, beatBounds) {
            const bar = beatBounds.barBounds.masterBarBounds.visualBounds;
            barCursor.setBounds(bar.x, bar.y, bar.w, bar.h);
        },
        placeBeatCursor(beatCursor, beatBounds, startBeatX) {
            const bar = beatBounds.barBounds.masterBarBounds.visualBounds;
            beatCursor.transitionToX(0, startBeatX);
            beatCursor.setBounds(startBeatX, bar.y, 1, bar.h);
        },
        transitionBeatCursor(beatCursor, beatBounds, startBeatX, nextBeatX, duration, cursorMode) {
            if (holding) {
                handler.placeBeatCursor(beatCursor, beatBounds, startBeatX);
                return;
            }
            const factor = cursorMode === TO_NEXT_BEAT ? 2 : 1;
            beatCursor.transitionToX(duration * factor, startBeatX + (nextBeatX - startBeatX) * factor);
        },
    };

    // Only a pause → play starts a count-in: the synth announces "playing" again when it ends.
    const onState = (e: synth.PlayerStateChangedEventArgs) => {
        const playing = e.state === PLAYING;
        if (playing && !wasPlaying) holding = api.countInVolume > 0;
        if (!playing) holding = false;
        wasPlaying = playing;
    };
    const onPosition = (e: synth.PositionChangedEventArgs) => {
        if (e.isSeek) holding = false;
    };

    api.customCursorHandler = handler;
    api.playerStateChanged.on(onState);
    api.playerPositionChanged.on(onPosition);
    return () => {
        api.playerStateChanged.off(onState);
        api.playerPositionChanged.off(onPosition);
    };
}

export function useAlphaTab(
    wrapperRef: RefObject<HTMLDivElement | null>,
    mainScrollRef: RefObject<HTMLDivElement | null>,
    scriptReady: boolean,
    setOriginalPlaybackBpm: (bpm: number) => void
) {
    const apiRef = useRef<AlphaTabApi | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);
    /** True once the AlphaTabApi instance exists (before any score is loaded). */
    const [isApiReady, setIsApiReady] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    useSounding(isPlaying);
    const [tracks, setTracks] = useState<model.Track[]>([]);

    const loadTokenRef = useRef(0);
    const destroyedRef = useRef(false);
    const sheet = useScoreSheet();
    /** The sheet the current instance was last coloured for. */
    const appliedSheetRef = useRef<string | null>(null);
    const tone = useGuitarTone();
    /** The guitar tone the loaded score's tracks were last set to. */
    const appliedToneRef = useRef<GuitarTone | null>(null);

    useEffect(() => {
        const alphaTab = window.alphaTab;
        if (!scriptReady || !wrapperRef.current || !alphaTab) return;

        destroyedRef.current = false;

        try { resetCanvasColorPerPartial(alphaTab); } catch { /* keeps rendering, maybe with a black line */ }
        // The sheet (dark/light) chosen in the sidebar; switching it later recolours in place.
        const resources = sheetColors(getScoreSheet());
        appliedSheetRef.current = getScoreSheet();
        const api = new alphaTab.AlphaTabApi(wrapperRef.current, {
            core: {
                engine: 'html5',
                useWorkers: true,
                // Explicit CDN paths: workers/worklets and the Bravura font are resolved from here
                scriptFile: ALPHATAB_SCRIPT_URL,
                fontDirectory: `${ALPHATAB_CDN_URL}/font/`,
            },
            display: {
                layoutMode: alphaTab.LayoutMode.Page,
                staveProfile: alphaTab.StaveProfile.ScoreTab,
                resources,
            },
            player: {
                // Synthesizer only: GP8 audio backing tracks would ignore track mute/solo/volume
                playerMode: alphaTab.PlayerMode.EnabledSynthesizer,
                enableCursor: true,
                enableElementHighlighting: true,
                scrollElement: mainScrollRef.current ?? undefined,
                // No soundFont here: loadSoundFonts() stacks two banks in a fixed order.
            },
        });

        apiRef.current = api;
        // The instance is an external object created here; consumers that drive it
        // directly (e.g. RhythmPanel's api.tex) need a render once it exists.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setIsApiReady(true);
        try { hardenAudioOutput(api); } catch { /* player without audio worklets */ }
        let releaseCursor: (() => void) | null = null;
        try { releaseCursor = holdCursorDuringCountIn(api, alphaTab); } catch { /* alphaTab's own cursor handler stays */ }
        const releaseShiftClick = enableShiftClickRange(api, wrapperRef.current);
        loadSoundFonts()
            .then(([base, guitars]) => {
                if (destroyedRef.current || apiRef.current !== api) return;
                api.loadSoundFont(base, false);
                if (guitars) api.loadSoundFont(guitars, true);
            })
            .catch(err => console.error('[useAlphaTab] soundfont error:', err));

        // scoreLoaded dispara en cada carga — es la única fuente de verdad para isLoaded.
        // soundFontLoad no es fiable: en Strict Mode / remounts el evento puede no disparar
        // porque el soundfont ya está cacheado por el navegador.
        const onScoreLoaded = (score: model.Score) => {
            // Runs before alphaTab builds the MIDI for this score, so it plays with the tone.
            applyGuitarTone(score.tracks, getGuitarTone());
            appliedToneRef.current = getGuitarTone();
            setTracks(score.tracks);
            setOriginalPlaybackBpm(score.tempo);
            setIsLoaded(true);
        };

        const onPlayerStateChanged = (args: synth.PlayerStateChangedEventArgs) => {
            setIsPlaying(args.state === alphaTab.synth.PlayerState.Playing);
        };

        // alphaTab also says "finished" at the end of every lap of a loop, and goes on playing.
        const onPlayerFinished = () => {
            if (api.isLooping) return;
            setIsPlaying(false);
        };

        api.scoreLoaded.on(onScoreLoaded);
        api.playerStateChanged.on(onPlayerStateChanged);
        api.playerFinished.on(onPlayerFinished);

        // Resume the AudioContext when coming back from background (public synth output API)
        const handleVisibilityChange = () => {
            if (document.visibilityState !== 'visible') return;
            try {
                apiRef.current?.player?.output.activate();
            } catch { /* ignorar */ }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            if (destroyedRef.current) return;
            destroyedRef.current = true;

            try {
                api.scoreLoaded.off(onScoreLoaded);
                api.playerStateChanged.off(onPlayerStateChanged);
                api.playerFinished.off(onPlayerFinished);
                releaseCursor?.();
                releaseShiftClick();
            } catch { /* ignorar */ }

            document.removeEventListener('visibilitychange', handleVisibilityChange);

            try { api.stop(); } catch { /* ignorar */ }
            try { api.destroy(); } catch { /* ignorar */ }

            apiRef.current = null;
            setIsApiReady(false);
            setIsLoaded(false);
            setIsPlaying(false);
            setTracks([]);
        };
    }, [scriptReady]);


    // Sheet switched in the sidebar: recolour the running instance and redraw (no reload).
    useEffect(() => {
        const api = apiRef.current;
        const alphaTab = window.alphaTab;
        if (!api || !alphaTab || appliedSheetRef.current === sheet) return;
        appliedSheetRef.current = sheet;
        const res = api.settings.display.resources;
        for (const [key, value] of Object.entries(sheetColors(sheet)) as [keyof typeof res & string, string][]) {
            const color = alphaTab.model.Color.fromJson(value);
            if (color) (res as unknown as Record<string, unknown>)[key] = color;
        }
        try {
            api.updateSettings();
            if (api.score) api.render();
        } catch { /* api destroyed */ }
    }, [sheet, isApiReady]);

    // Guitar tone switched in the sidebar: new programs, new MIDI (stops playback).
    useEffect(() => {
        const api = apiRef.current;
        if (!api?.score || appliedToneRef.current === tone) return;
        appliedToneRef.current = tone;
        try {
            if (applyGuitarTone(api.score.tracks, tone)) api.loadMidiForScore();
        } catch { /* api destroyed */ }
    }, [tone, isLoaded]);


    const loadUrl = useCallback((url: string) => {
        if (!apiRef.current) return;

        setIsLoaded(false);
        setIsPlaying(false);

        const token = ++loadTokenRef.current;

        fetch(url)
            .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.arrayBuffer();
            })
            .then(buffer => {
                if (token !== loadTokenRef.current) return;
                if (!apiRef.current) return;

                apiRef.current.load(new Uint8Array(buffer));

                setTimeout(() => {
                    if (token !== loadTokenRef.current) return;
                    apiRef.current?.render();
                }, 100);

                setTimeout(() => {
                    if (token !== loadTokenRef.current) return;
                    apiRef.current?.render();
                }, 400);
            })
            .catch(err => console.error('[useAlphaTab] loadUrl error:', err));
    }, []);

    const loadFile = useCallback((file: File) => {
        if (!apiRef.current) return;

        setIsLoaded(false);
        setIsPlaying(false);

        const token = ++loadTokenRef.current;

        const reader = new FileReader();
        reader.onload = (evt) => {
            if (token !== loadTokenRef.current) return;
            if (!apiRef.current) return;

            apiRef.current.load(new Uint8Array(evt.target?.result as ArrayBuffer));

            setTimeout(() => {
                if (token !== loadTokenRef.current) return;
                apiRef.current?.render();
            }, 100);

            setTimeout(() => {
                if (token !== loadTokenRef.current) return;
                apiRef.current?.render();
            }, 400);
        };
        reader.readAsArrayBuffer(file);
    }, []);

    return {
        apiRef,
        isApiReady,
        isLoaded,
        isPlaying,
        setIsPlaying,
        tracks,
        setTracks,
        loadUrl,
        loadFile,
    };
}