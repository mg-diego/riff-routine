"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import dynamic from 'next/dynamic';
import { useSearchParams, useRouter } from 'next/navigation';
import { PlayerHeader, type ClickPlayer } from './PlayerHeader';
import { SidebarControls, type SoundSource } from './SidebarControls';
import { ScalesPanel } from './panels/ScalesPanel';
import { ImprovPanel } from './panels/ImprovPanel';
import type { BackingTrack, PracticeLogDetail, SessionLogDraft } from '@/lib/types';
import { AlphaTabContainer } from './AlphaTabContainer';
import { usePlayerContext } from '@/hooks/usePlayerContext';
import { useAlphaTab } from '@/hooks/useAlphaTab';
import { onSounding } from '@/lib/sounding';
import { usePracticeSession } from '@/hooks/usePracticeSession';
import { useTranslations } from 'next-intl';
import { readPracticeOrigin } from '@/lib/practiceOrigin';
import { SessionSummary, type SessionSummaryData } from './SessionSummary';
import { CompositionPanel } from './panels/CompositionPanel';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { ChordsPanel } from './panels/ChordsPanel';
import { cachedBackingTrack, fetchBackingTrack } from '@/lib/backingTracks';
import { ALPHATAB_SCRIPT_URL, CHROMATIC_NOTES } from '@/lib/constants';
import { isToolPreset, resolveSpecialMode, isTempoTool, supportsHeaderMetronome, supportsRhythmEval, supportsTuner } from '@/lib/practiceModes';
import { presetFor } from '@/lib/toolPresets';
import { BackingTracksLibrary } from '@/components/backing-tracks/BackingTracksLibrary';
import { RhythmPanel } from './panels/RhythmPanel';
import { EarTrainingPanel } from './panels/EarTrainingPanel';
import { Spinner } from '@/components/ui/Spinner';
import { HarmonizationPanel } from './panels/HarmonizationPanel';
import { DEFAULT_SPEED_PER_BEAT, SpeedPanel } from './panels/SpeedPanel';
import type { MetronomeTarget } from '@/hooks/useRhythmEval';
import type { ScoreRhythmView } from '@/lib/scoreRhythm';
import { ScoreRhythmOverlay } from './ScoreRhythmOverlay';
import { FreePracticeEmpty } from './FreePracticeEmpty';
import { AudioPlayerPanel } from './panels/AudioPlayerPanel';
import { SongAudio, type SongAudioKind } from './SongAudio';
import { AudioOnlySong } from './AudioOnlySong';
import type { AudioTransport } from '@/hooks/useSongSync';
import { ScoreFretboard } from './ScoreFretboard';
import { ScoreSections } from './ScoreSections';
import { setScoreFretboardPrefs, useScoreFretboardPrefs } from '@/lib/scoreFretboard';
import { readAnswers, type RoomGuide } from '@/lib/firstSession';
import styles from './GuitarPlayer.module.css';

// pdf.js only loads when a PDF exercise is opened.
const PdfViewer = dynamic(() => import('./PdfViewer').then(m => m.PdfViewer), { ssr: false });

const NEW_TRACK: BackingTrack = { id: 'new', title: '', youtube_url: '', tonality_note: '', tonality_type: '', chords: [], user_id: '', bpm: null };

/** The practice room and, once finished, the session's summary in its place (which stops everything that sounds). */
export default function GuitarPlayer() {
    const [summary, setSummary] = useState<SessionSummaryData | null>(null);
    if (summary) return <SessionSummary data={summary} onKeepPractising={() => setSummary(null)} />;
    return <PracticeRoom onSummary={setSummary} />;
}

function PracticeRoom({ onSummary }: { onSummary: (data: SessionSummaryData) => void }) {
    const t = useTranslations('GuitarPlayer');
    const im = useTranslations('ImprovPanel');
    const searchParams = useSearchParams();
    const router = useRouter();
    const trackIdFromUrl = searchParams.get('trackId');
    // Short sessions (e.g. from the rotation): ?duration=<seconds> gives a library exercise a target time.
    const durationParam = parseInt(searchParams.get('duration') || '', 10);
    const durationFromUrl = durationParam >= 60 && durationParam <= 3600 ? durationParam : null;
    // The guided first session (/welcome → ?first=1): a step card in the header, and finishing
    // goes to its closing screen instead of the routines.
    const isFirstSession = searchParams.get('first') === '1';

    const wrapperRef = useRef<HTMLDivElement>(null);
    const mainScrollRef = useRef<HTMLDivElement>(null);
    const [scriptReady, setScriptReady] = useState(false);
    const [originalPlaybackBpm, setOriginalPlaybackBpm] = useState<number | null>(null);

    /**
     * The exercise's one tempo, set only in the header (logged BPM or the metronome's field): the
     * metronome plays it, the score plays at it (sidebar) and the speed tab calculates from it.
     */
    const [metronomeBpm, setMetronomeBpm] = useState<number | null>(null);
    /** Notes per beat chosen on the speed tab: what its metronome runs are evaluated against. */
    const [speedPerBeat, setSpeedPerBeat] = useState(DEFAULT_SPEED_PER_BEAT);
    /** Level of the rhythm tab's generated pattern (null = bars built by hand). */
    const [rhythmLevel, setRhythmLevel] = useState<number | null>(null);
    /** The header metronome is playing: with the score playing, the tool panels fold (focus mode). */
    const [isMetronomePlaying, setIsMetronomePlaying] = useState(false);
    /** Result of the last evaluated score playback, drawn on the tab. */
    const [scoreRhythm, setScoreRhythm] = useState<ScoreRhythmView | null>(null);

    // Opened from the library: the track is already in its cache, so it shows with no request.
    const [improvTrack, setImprovTrack] = useState<BackingTrack | null>(() => cachedBackingTrack(trackIdFromUrl));
    // A direct link: loader (not the library) until the track arrives.
    const [isLoadingTrack, setIsLoadingTrack] = useState(
        () => !!trackIdFromUrl && trackIdFromUrl !== 'new' && !cachedBackingTrack(trackIdFromUrl));
    const searchKey = searchParams.toString();

    const {
        isReady,
        mode, routineList, currentIndex, activeExercise,
        fileName, setFileName, initialUrlToLoad,
        handleNextExercise, handlePrevExercise,
    } = usePlayerContext();

    const {
        apiRef, tracks, setTracks, isPlaying, setIsPlaying,
        isApiReady, isLoaded, loadUrl, loadFile,
    } = useAlphaTab(wrapperRef, mainScrollRef, scriptReady, setOriginalPlaybackBpm);

    // file_type may be missing (e.g. routine exercises), so fall back to the URL extension
    const isPdf = activeExercise?.file_type === 'pdf' || !!(activeExercise?.file_url?.toLowerCase().includes('.pdf'));

    const {
        elapsedSeconds, isTimerRunning, routineName, sessionId, timerStatus,
        toggleTimer, pressTimer, keepCounting, noteActivity, startPractice, ensureSession, saveExerciseLog, finishSession,
    } = usePracticeSession(mode, routineList[currentIndex]?.routine_id || null, activeExercise?.id || null, { idleExempt: isPdf });

    // Another exercise starts in silence: nothing keeps playing under it (its own score may not even be a new file).
    const activeId = activeExercise?.id;
    useEffect(() => {
        const api = apiRef.current;
        if (api?.playerState === 1) api.stop(); // 1 = PlayerState.Playing
    }, [activeId, apiRef]);

    // ?trackId= only comes with the improvisation tool, so this runs on mount, alongside the
    // player context instead of after it.
    useEffect(() => {
        const fetchTrack = async () => {
            if (trackIdFromUrl && trackIdFromUrl !== 'new') {
                const cached = cachedBackingTrack(trackIdFromUrl);
                if (cached) { setImprovTrack(cached); setIsLoadingTrack(false); return; }
                setIsLoadingTrack(true);
                const track = await fetchBackingTrack(trackIdFromUrl);
                if (track) setImprovTrack(track);
                setIsLoadingTrack(false);
            } else if (trackIdFromUrl === 'new') {
                // Links from the theory lessons can preset the key: ?key=A&tonality=minor
                const key = searchParams.get('key');
                const tonality = searchParams.get('tonality');
                // Composition and the chord dictionary also send their progression: ?chords=G:major,E:m,C:/E&bpm=90
                const chords = (searchParams.get('chords') || '').split(',')
                    .map(item => { const [note, type] = item.split(':'); return { note, type: type || 'major' }; })
                    .filter(c => /^[A-G][#b]?$/.test(c.note) && /^[\w#/]{1,12}$/.test(c.type))
                    .slice(0, 16);
                const bpm = parseInt(searchParams.get('bpm') || '', 10);
                setImprovTrack({
                    ...NEW_TRACK,
                    tonality_note: key && CHROMATIC_NOTES.includes(key) ? key : '',
                    tonality_type: tonality === 'major' || tonality === 'minor' ? tonality : '',
                    chords,
                    bpm: bpm >= 30 && bpm <= 300 ? bpm : null,
                });
            }
        };
        fetchTrack();
        // searchKey stands for searchParams (a new object on every navigation).
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [trackIdFromUrl, searchKey]);

    // Never send PDFs to alphaTab
    useEffect(() => {
        if (scriptReady && initialUrlToLoad) {
            const isPdfUrl = initialUrlToLoad.toLowerCase().includes('.pdf');
            if (!isPdf && !isPdfUrl) {
                loadUrl(initialUrlToLoad);
            } else if (apiRef.current) {
                // Switching from a GP file to a PDF inside a routine: pause the previous score
                apiRef.current.pause();
            }
        }
    }, [initialUrlToLoad, scriptReady, isPdf, loadUrl, apiRef]);

    const { formatExercise } = useTranslatedExercise();
    const translatedExercise = activeExercise ? formatExercise(activeExercise) : null;

    const specialMode = resolveSpecialMode(mode, activeExercise?.slug);
    const isSpecialMode = specialMode !== null;
    // A catalog preset of the tool (an ear-training level, a backing track): the panel starts set up.
    const toolPreset = presetFor(activeExercise?.slug);
    const presetTrackId = toolPreset?.tool === 'improvisation' ? toolPreset.preset.trackId : null;

    // Improvisation preset: its backing track opens straight away (and goes when the routine moves on).
    const openedPresetTrack = useRef<string | null>(null);
    useEffect(() => {
        if (!presetTrackId) {
            if (openedPresetTrack.current) { openedPresetTrack.current = null; setImprovTrack(null); }
            return;
        }
        openedPresetTrack.current = presetTrackId;
        const cached = cachedBackingTrack(presetTrackId);
        if (cached) { setImprovTrack(cached); return; }
        let alive = true;
        setIsLoadingTrack(true);
        fetchBackingTrack(presetTrackId).then(track => {
            if (!alive) return;
            if (track) setImprovTrack(track);
            setIsLoadingTrack(false);
        });
        return () => { alive = false; };
    }, [presetTrackId]);
    // Rhythm and speed generate their own score (alphaTex) and show it under the panel.
    const hasGeneratedScore = specialMode === 'rhythm' || specialMode === 'speed';

    // alphaTab (script, fonts, ~2.5 MB of soundfonts) only once a score is shown: tools such as
    // improvisation or ear training never use it. Sticky, so a routine moving on keeps it.
    const needsScoreEngine = !isSpecialMode || hasGeneratedScore;
    const [scoreEngineWanted, setScoreEngineWanted] = useState(false);
    useEffect(() => {
        if (isReady && needsScoreEngine) setScoreEngineWanted(true);
    }, [isReady, needsScoreEngine]);

    /** The backing track's tempo, for the header metronome. */
    const [improvTempo, setImprovTempo] = useState<number | null>(null);

    const renderImprovPanel = () => {
        if (isLoadingTrack) {
            return <div className={styles.row}><span className="loader" /></div>;
        }

        if (improvTrack) {
            return (
                <div className={styles.stack}>
                    <ImprovPanel
                        key={improvTrack.id}
                        initialTrack={improvTrack}
                        onBack={() => {
                            if (mode === 'routine') {
                                setImprovTrack(null);
                            } else {
                                router.push('/backing-tracks');
                            }
                        }}
                        onSaved={() => { }}
                        onTempo={setImprovTempo}
                    />
                </div>
            );
        }

        return (
            <div className={styles.routineBox}>
                <div className={styles.routineRow}>
                    <h3 className={styles.routineSubheading}>
                        {mode === 'routine' ? t('selectTrack.routine') : t('selectTrack.improvise')}
                    </h3>

                    <button
                        onClick={() => setImprovTrack(NEW_TRACK)}
                        className={styles.newTrackButton}
                    >
                        {im('newTrack')}
                    </button>
                </div>

                <BackingTracksLibrary
                    isMiniMode={true}
                    onNewTrack={() => setImprovTrack(NEW_TRACK)}
                    onPlayTrack={(track) => {
                        setImprovTrack(track);
                    }}
                />
            </div>
        );
    };

    const specialPanel = (() => {
        switch (specialMode) {
            case 'scales': return <ScalesPanel />;
            case 'rhythm': return (
                <RhythmPanel
                    apiRef={apiRef} isApiReady={isApiReady} onLevelChange={setRhythmLevel}
                    metronomeBpm={metronomeBpm} isScorePlaying={isPlaying} focus={isPlaying || isMetronomePlaying}
                />
            );
            case 'earTraining': return (
                // Keyed by exercise: a routine moving from one preset to another starts the panel afresh.
                <EarTrainingPanel key={activeExercise?.id ?? 'ear'}
                    preset={toolPreset?.tool === 'earTraining' ? toolPreset.preset : null} />
            );
            case 'improvisation': return renderImprovPanel();
            case 'composition': return <CompositionPanel allowLeave={mode !== 'routine'} />;
            case 'chords': return <ChordsPanel allowLeave={mode !== 'routine'} />;
            case 'harmonization': return <HarmonizationPanel allowLeave={mode !== 'routine'} />;
            case 'speed': return (
                <SpeedPanel
                    apiRef={apiRef} isApiReady={isApiReady}
                    metronomeBpm={metronomeBpm} perBeat={speedPerBeat} onPerBeatChange={setSpeedPerBeat}
                    isScorePlaying={isPlaying} focus={isPlaying || isMetronomePlaying}
                />
            );
            case 'audio': return <AudioPlayerPanel />;
            default: return null;
        }
    })();

    // Speed tab: a known pattern, so skipped notes count; elsewhere the metronome grid (rests allowed).
    const metronomeTarget: MetronomeTarget = specialMode === 'speed'
        ? { kind: 'pattern', perBeat: speedPerBeat }
        : { kind: 'grid' };

    const hasNoScore = mode !== 'free' && !hasGeneratedScore && activeExercise && !activeExercise.file_url;
    // Free practice with no file picked yet: show the empty state instead of a blank score
    const showFreeEmpty = mode === 'free' && !fileName;
    const openLocalFile = (file: File) => { setFileName(file.name); loadFile(file); };

    // The sidebar (playback controls) only makes sense for alphaTab scores
    const isSidebarDisabled = (isSpecialMode && !hasGeneratedScore) || !!hasNoScore || isPdf;
    const isBpmDisabled = mode === 'free' && !isLoaded;

    /** Places in the sidebar that PlayerHeader draws in: the metronome and the input are its own (see SidebarSlots). */
    const [clickSettingsSlot, setClickSettingsSlot] = useState<HTMLElement | null>(null);
    const [clickOnlySlot, setClickOnlySlot] = useState<HTMLElement | null>(null);
    const [inputSlot, setInputSlot] = useState<HTMLElement | null>(null);
    const sidebarSlots = isSidebarDisabled || showFreeEmpty ? null
        : { clickSettings: clickSettingsSlot, clickOnly: clickOnlySlot, input: inputSlot };
    const clickRef = useRef<ClickPlayer | null>(null);
    const sidebarRevealRef = useRef<(() => void) | null>(null);
    const revealSidebar = useCallback(() => sidebarRevealRef.current?.(), []);

    /** The guided first session got to "play along": from there on the score loops. */
    const [playingAlong, setPlayingAlong] = useState(false);
    const startPlayingAlong = useCallback(() => setPlayingAlong(true), []);
    /** The guide leads with only its own controls on screen, until it is closed. */
    const [guideClosed, setGuideClosed] = useState(false);
    const closeGuide = useCallback(() => setGuideClosed(true), []);
    const [withAudio] = useState(() => readAnswers()?.audio !== 'none');
    const guide: RoomGuide | null = !isFirstSession || mode !== 'library' || guideClosed ? null
        : withAudio && !playingAlong ? 'evaluate' : 'along';

    const [localSessionLogs, setLocalSessionLogs] = useState<Record<string, SessionLogDraft>>({});
    // The neck under the score (opened from the sidebar): only where an alphaTab score shows.
    const { open: isFretboardOpen } = useScoreFretboardPrefs();
    const showFretboard = !guide && isFretboardOpen && !isSidebarDisabled && !showFreeEmpty;
    const showSongAudio = !!activeExercise && !isSpecialMode && !isPdf && !hasNoScore && !showFreeEmpty;
    /** The song's recording, once loaded, takes over the sidebar's Play / Stop / Loop. */
    const [audioTransport, setAudioTransport] = useState<AudioTransport | null>(null);
    /** The sidebar's Play (set by SidebarControls): the video's own play button is redirected to it. */
    const sidebarPlayRef = useRef<(() => void) | null>(null);
    const requestSidebarPlay = useCallback(() => sidebarPlayRef.current?.(), []);
    /**
     * What Play plays for this exercise (the sidebar's switch): the recording if the song has one,
     * until the player picks otherwise. Kept per exercise: a routine moving on starts afresh.
     */
    const [soundPick, setSoundPick] = useState<{ id: string; source: SoundSource } | null>(null);
    const songId = showSongAudio && activeExercise ? activeExercise.id : null;
    /** What the choice belongs to: a tool's generated score or an opened file have one too (tab or click). */
    const soundKey = songId ?? activeExercise?.id ?? `file:${fileName ?? ''}`;
    const soundSource: SoundSource = soundPick?.id === soundKey ? soundPick.source : 'tab';
    const pickSound = useCallback((source: SoundSource) => setSoundPick({ id: soundKey, source }), [soundKey]);
    /** The recording plays at the header's BPM against the tab's tempo: the same ratio as the synth (SidebarControls). */
    const recordingSpeedPct = metronomeBpm && metronomeBpm > 0 && originalPlaybackBpm ? metronomeBpm / originalPlaybackBpm * 100 : 100;
    /** The song's audio source (the switch is named after it: MP3 / YouTube). */
    const [audioKind, setAudioKind] = useState<{ id: string; kind: SongAudioKind } | null>(null);
    const songAudioKind: SongAudioKind = songId && audioKind?.id === songId ? audioKind.kind : null;
    const onLinkKind = useCallback((kind: SongAudioKind) => {
        if (!songId) return;
        setAudioKind({ id: songId, kind });
        // The first time it's known: the switch starts on the audio if the song has one.
        setSoundPick(p => p?.id === songId ? p : { id: songId, source: kind ? 'recording' : 'tab' });
    }, [songId]);

    // Whatever starts to sound (the score, the metronome, a recording, a chord loop) starts or resumes the time.
    useEffect(() => onSounding(on => { if (on) startPractice(); }), [startPractice]);
    // A note from the guitar keeps the time running, and brings it back if silence had paused it.
    const isIdle = timerStatus === 'idle';
    const onGuitarNote = useCallback(() => { if (isIdle) startPractice(); else noteActivity(); }, [isIdle, startPractice, noteActivity]);
    // Tools without a score or a pass to play: using them (a click, a key) is what starts the time.
    // Choosing the backing track is not improvising yet.
    const toolStarts = isSpecialMode && !hasGeneratedScore && (specialMode !== 'improvisation' || !!improvTrack);
    const startOnUse = toolStarts ? { onPointerDownCapture: startPractice, onKeyDownCapture: startPractice } : {};
    // Its keys (Space listens, a number answers) also work with nothing focused, outside the panel.
    useEffect(() => {
        if (!toolStarts) return;
        const onKey = (e: KeyboardEvent) => { if (e.target === document.body && /^[ 1-9]$/.test(e.key)) startPractice(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [toolStarts, startPractice]);

    // A PDF has nothing to press play on, so having it on screen starts the time. Opened in a
    // background tab, it waits until the tab is seen.
    const startWithPdf = useCallback(() => {
        if (document.hidden) document.addEventListener('visibilitychange', startPractice, { once: true });
        else startPractice();
    }, [startPractice]);

    /** Finish: save the time, show how it went and offer the way back to where the player was opened from. */
    const endSession = async (overrideTotal?: number) => {
        const saved = await finishSession(overrideTotal);
        if (isFirstSession) { router.push('/welcome/done'); return; }
        const origin = readPracticeOrigin(mode);
        if (!saved) { router.push(origin.path); return; }
        const seen = new Set<string>();
        onSummary({
            ...saved, origin, routineName: mode === 'routine' ? routineName : null,
            exercises: mode === 'routine'
                ? routineList.filter(r => !seen.has(r.exercise_id) && !!seen.add(r.exercise_id)).map(r => ({
                    id: r.exercise_id, title: formatExercise(r.exercises).title, isTool: r.exercises.kind === 'tool', routineBpm: r.target_bpm,
                }))
                : activeExercise ? [{
                    id: activeExercise.id, title: translatedExercise?.title ?? '', isTool: activeExercise.kind === 'tool', routineBpm: null,
                }] : [],
        });
    };

    if (!isReady) {
        return (
            <div className={styles.row2}>
                <div className={styles.stack2}>
                    <Spinner size={40} />
                </div>
            </div>
        );
    }

    return (
        <>
            {scoreEngineWanted && (
                <Script
                    src={ALPHATAB_SCRIPT_URL}
                    strategy="afterInteractive"
                    onReady={() => setScriptReady(true)}
                />
            )}

            {/* CAJA PRINCIPAL UNIFICADA Y EXPANDIDA */}
            <div className={styles.titleRow}>
                <main className={`main-panel ${styles.titleMain}`}>
                    {/* Nothing open in free practice: the empty screen is the whole panel, no blank header. */}
                    {!showFreeEmpty && <PlayerHeader
                        mode={mode}
                        routineList={routineList}
                        routineLength={routineList.length}
                        currentIndex={currentIndex}
                        onPrev={handlePrevExercise}
                        onNext={handleNextExercise}
                        onEndSession={endSession}
                        firstSession={isFirstSession && mode === 'library'}
                        onPlayAlong={startPlayingAlong}
                        guide={guide}
                        onGuideDismiss={closeGuide}
                        exercise={translatedExercise}
                        routineTargetBpm={routineList[currentIndex]?.target_bpm ?? null}
                        routineTargetDuration={mode === 'routine'
                            ? routineList[currentIndex]?.target_duration_seconds ?? null
                            : mode === 'library' ? durationFromUrl : null}
                        elapsedSeconds={elapsedSeconds}
                        isTimerRunning={isTimerRunning}
                        onToggleTimer={toggleTimer}
                        onTimerButton={pressTimer}
                        timerStatus={timerStatus}
                        onKeepCounting={keepCounting}
                        onGuitarNote={onGuitarNote}
                        onPlaying={startPractice}
                        onEnsureSession={ensureSession}
                        toolTempo={specialMode === 'improvisation' && improvTrack ? improvTempo : null}
                        originalBpm={originalPlaybackBpm}
                        routineName={routineName}
                        fileName={fileName}
                        onFileLoaded={openLocalFile}
                        sessionId={sessionId}
                        disableBpmInputs={isBpmDisabled}
                        localSessionLogs={localSessionLogs}
                        isScoreLoaded={isLoaded && !isSidebarDisabled}
                        isScorePlaying={isPlaying && !isSidebarDisabled}
                        metronomeTarget={metronomeTarget}
                        rhythmEvalEnabled={supportsRhythmEval(specialMode)}
                        metronomeEnabled={supportsHeaderMetronome(specialMode)}
                        tunerEnabled={supportsTuner(specialMode)}
                        metronomePrimary={specialMode === null || isTempoTool(specialMode)}
                        sidebarSlots={sidebarSlots}
                        clickRef={clickRef}
                        onInputPanelOpen={revealSidebar}
                        onMetronomeTempo={setMetronomeBpm}
                        apiRef={apiRef}
                        onScoreRhythm={setScoreRhythm}
                        onMetronomePlaying={setIsMetronomePlaying}
                        onSaveExerciseLog={async (bpmCurrent, bpmGoal, secs = 0) => {
                            // What the tool's tempo means: notes per beat (speed) or the pattern level (rhythm).
                            const detail: PracticeLogDetail | null = bpmCurrent == null ? null
                                : specialMode === 'speed' ? { per_beat: speedPerBeat }
                                : specialMode === 'rhythm' ? { rhythm_level: rhythmLevel }
                                : null;
                            if (mode === 'routine' && activeExercise) {
                                setLocalSessionLogs(prev => {
                                    const existing = prev[activeExercise.id] || { bpm: null, seconds: 0 };
                                    return {
                                        ...prev,
                                        [activeExercise.id]: {
                                            // A visit without a tempo (tool not played to) keeps the earlier one.
                                            bpm: bpmCurrent ?? existing.bpm,
                                            // The timer already adds up every visit to the exercise.
                                            seconds: secs,
                                            detail: bpmCurrent != null ? detail : existing.detail,
                                        }
                                    };
                                });
                            } else if (activeExercise) {
                                await saveExerciseLog(
                                    activeExercise.id,
                                    bpmCurrent,
                                    bpmGoal,
                                    routineList[currentIndex]?.id || null,
                                    secs,
                                    detail
                                );
                            }
                        }}
                    />}

                    {/* The file's sections (Guitar Pro markers), above the score's scroll so they stay in view. */}
                    {!guide && !isSidebarDisabled && !showFreeEmpty && !isSpecialMode && (
                        <ScoreSections apiRef={apiRef} isLoaded={isLoaded} />
                    )}

                    <div ref={mainScrollRef} className={styles.titleStack}>
                        {/* A preset's brief (its notes): what this session asks of you, above the tool. */}
                        {isSpecialMode && isToolPreset(activeExercise?.slug) && translatedExercise?.notes && (
                            <div className={styles.presetBrief}>
                                <span className={styles.presetBriefLabel}>{t('presetBrief')}</span>
                                <p className={styles.presetBriefText}>{translatedExercise.notes}</p>
                            </div>
                        )}

                        {isSpecialMode && (
                            <div {...startOnUse} className={hasGeneratedScore ? `${styles.specialPanelStack} ${styles.specialPanelStackCompact}` : styles.specialPanelStack}>
                                {specialPanel}
                            </div>
                        )}

                        <div className={styles.title} style={{ display: (isSpecialMode && !hasGeneratedScore) ? 'none' : 'flex' }}>

                            {isPdf && activeExercise?.file_url && (
                                <div className={styles.titleStackInner}>
                                    <PdfViewer url={activeExercise.file_url} onLoaded={startWithPdf} />
                                </div>
                            )}

                            {showFreeEmpty && <FreePracticeEmpty onFileLoaded={openLocalFile} />}

                            {/* Keep the alphaTab container mounted (its ref is required) but hidden for PDFs and the empty state */}
                            <div className={styles.block} style={{ display: isPdf || showFreeEmpty ? 'none' : 'block' }}>
                                <AlphaTabContainer wrapperRef={wrapperRef} hasNoScore={!!hasNoScore} isLoaded={isLoaded}>
                                    <ScoreRhythmOverlay apiRef={apiRef} view={isLoaded ? scoreRhythm : null} />
                                </AlphaTabContainer>
                            </div>

                            {/* No tab: a song with only its recording opens in the audio tool; anything else, the usual screen. */}
                            {hasNoScore && !isSpecialMode && !isPdf && activeExercise && (
                                <div className={styles.audioOnly} onPointerDownCapture={startPractice}>
                                <AudioOnlySong key={activeExercise.id} exerciseId={activeExercise.id} fallback={
                                <div className={styles.titleStack2}>
                                    <div className={styles.titleStackRow}>
                                        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                                            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                            <line x1="12" y1="19" x2="12" y2="22" />
                                        </svg>
                                    </div>
                                    <div>
                                        <h2 className={styles.titleHeading}>
                                            {t('noScore.title')}
                                        </h2>
                                        <p className={styles.descriptionText}>
                                            {t('noScore.description')}
                                        </p>
                                    </div>
                                </div>
                                } />
                                </div>
                            )}
                        </div>
                    </div>

                    {showFretboard && (
                        <ScoreFretboard apiRef={apiRef} isLoaded={isLoaded} onClose={() => setScoreFretboardPrefs({ open: false })} />
                    )}
                </main>

                <SidebarControls
                    apiRef={apiRef}
                    isLoaded={isLoaded}
                    isPlaying={isPlaying}
                    tracks={tracks}
                    setTracks={setTracks}
                    tempoBpm={metronomeBpm}
                    originalBpm={originalPlaybackBpm}
                    forceDisabled={isSidebarDisabled}
                    hidden={showFreeEmpty}
                    guide={guide}
                    clickOnByDefault={isFirstSession && mode === 'library'}
                    autoLoop={mode === 'routine' || playingAlong}
                    transport={showSongAudio ? audioTransport : null}
                    playRef={sidebarPlayRef}
                    revealRef={sidebarRevealRef}
                    clickRef={clickRef}
                    isClickPlaying={isMetronomePlaying}
                    onClickSettingsSlot={setClickSettingsSlot}
                    onClickOnlySlot={setClickOnlySlot}
                    onInputSlot={setInputSlot}
                    scoreId={activeExercise?.id ?? (fileName ? `file:${fileName}` : null)}
                    soundSource={soundSource}
                    audioKind={songAudioKind}
                    onSoundSource={pickSound}
                    audioSection={showSongAudio && activeExercise ? (
                        // The song's own recording (speed, pitch, loop, sync with the tab), keyed so a routine moving on starts afresh.
                        <SongAudio key={activeExercise.id} exerciseId={activeExercise.id}
                            apiRef={apiRef} isApiReady={isApiReady} isScoreLoaded={isLoaded} isScorePlaying={isPlaying}
                            speedPct={recordingSpeedPct}
                            selected={soundSource === 'recording'} onLinkKind={onLinkKind}
                            onTransport={setAudioTransport} onExternalPlay={requestSidebarPlay} />
                    ) : undefined}
                />
            </div>
        </>
    );
}