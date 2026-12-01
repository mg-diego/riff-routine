"use client";

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { useSearchParams, useRouter } from 'next/navigation';
import { PlayerHeader } from './PlayerHeader';
import { SidebarControls } from './SidebarControls';
import { ScalesPanel } from './panels/ScalesPanel';
import { ImprovPanel } from './panels/ImprovPanel';
import type { BackingTrack, PracticeLogDetail, SessionLogDraft } from '@/lib/types';
import { AlphaTabContainer } from './AlphaTabContainer';
import { usePlayerContext } from '@/hooks/usePlayerContext';
import { useAlphaTab } from '@/hooks/useAlphaTab';
import { usePracticeSession } from '@/hooks/usePracticeSession';
import { useTranslations } from 'next-intl';
import { CompositionPanel } from './panels/CompositionPanel';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { ChordsPanel } from './panels/ChordsPanel';
import { supabase } from '@/lib/supabase';
import { ALPHATAB_SCRIPT_URL, CHROMATIC_NOTES } from '@/lib/constants';
import { matchesSpecialMode, resolveSpecialMode, supportsHeaderMetronome, supportsRhythmEval } from '@/lib/practiceModes';
import { BackingTracksLibrary } from '@/components/backing-tracks/BackingTracksLibrary';
import { RhythmPanel } from './panels/RhythmPanel';
import { EarTrainingPanel } from './panels/EarTrainingPanel';
import { PdfViewer } from './PdfViewer';
import { Spinner } from '@/components/ui/Spinner';
import { HarmonizationPanel } from './panels/HarmonizationPanel';
import { DEFAULT_SPEED_PER_BEAT, SpeedPanel } from './panels/SpeedPanel';
import type { MetronomeTarget } from '@/hooks/useRhythmEval';
import type { ScoreRhythmView } from '@/lib/scoreRhythm';
import { ScoreRhythmOverlay } from './ScoreRhythmOverlay';
import { FreePracticeEmpty } from './FreePracticeEmpty';
import { AudioPlayerPanel } from './panels/AudioPlayerPanel';
import styles from './GuitarPlayer.module.css';

const NEW_TRACK: BackingTrack = { id: 'new', title: '', youtube_url: '', tonality_note: '', tonality_type: '', chords: [], user_id: '', bpm: null };

export default function GuitarPlayer() {
    const t = useTranslations('GuitarPlayer');
    const im = useTranslations('ImprovPanel');
    const searchParams = useSearchParams();
    const router = useRouter();
    const trackIdFromUrl = searchParams.get('trackId');
    // Short sessions (e.g. from the rotation): ?duration=<seconds> gives a library exercise a target time.
    const durationParam = parseInt(searchParams.get('duration') || '', 10);
    const durationFromUrl = durationParam >= 60 && durationParam <= 3600 ? durationParam : null;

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

    const [improvTrack, setImprovTrack] = useState<BackingTrack | null>(null);
    const [isLoadingTrack, setIsLoadingTrack] = useState(false);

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

    const {
        elapsedSeconds, isTimerRunning, routineName, sessionId,
        toggleTimer, saveExerciseLog, handleEndSession,
    } = usePracticeSession(mode, routineList[currentIndex]?.routine_id || null, activeExercise?.id || null);

    // file_type may be missing (e.g. routine exercises), so fall back to the URL extension
    const isPdf = activeExercise?.file_type === 'pdf' || !!(activeExercise?.file_url?.toLowerCase().includes('.pdf'));

    useEffect(() => {
        const fetchTrack = async () => {
            if (!matchesSpecialMode('improvisation', mode, activeExercise?.slug)) return;

            if (trackIdFromUrl && trackIdFromUrl !== 'new') {
                setIsLoadingTrack(true);
                const { data } = await supabase.from('backing_tracks').select('*').eq('id', trackIdFromUrl).single();
                if (data) setImprovTrack(data);
                setIsLoadingTrack(false);
            } else if (trackIdFromUrl === 'new') {
                // Links from the theory lessons can preset the key: ?key=A&tonality=minor
                const key = searchParams.get('key');
                const tonality = searchParams.get('tonality');
                // The composition panel also sends its progression: ?chords=G:major,E:m&bpm=90
                const chords = (searchParams.get('chords') || '').split(',')
                    .map(item => { const [note, type] = item.split(':'); return { note, type: type || 'major' }; })
                    .filter(c => /^[A-G][#b]?$/.test(c.note) && /^[\w#]{1,8}$/.test(c.type))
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
    }, [mode, trackIdFromUrl, activeExercise, searchParams]);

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
    // Rhythm and speed generate their own score (alphaTex) and show it under the panel.
    const hasGeneratedScore = specialMode === 'rhythm' || specialMode === 'speed';

    const renderImprovPanel = () => {
        if (isLoadingTrack) {
            return <div className={styles.row}><span className="loader" /></div>;
        }

        if (improvTrack) {
            return (
                <div className={styles.stack}>
                    <ImprovPanel
                        initialTrack={improvTrack}
                        onBack={() => {
                            if (mode === 'routine') {
                                setImprovTrack(null);
                            } else {
                                router.push('/backing-tracks');
                            }
                        }}
                        onSaved={() => { }}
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
            case 'earTraining': return <EarTrainingPanel />;
            case 'improvisation': return renderImprovPanel();
            case 'composition': return <CompositionPanel allowLeave={mode !== 'routine'} />;
            case 'chords': return <ChordsPanel />;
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

    const [localSessionLogs, setLocalSessionLogs] = useState<Record<string, SessionLogDraft>>({});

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
            <Script
                src={ALPHATAB_SCRIPT_URL}
                strategy="afterInteractive"
                onReady={() => setScriptReady(true)}
            />

            {/* CAJA PRINCIPAL UNIFICADA Y EXPANDIDA */}
            <div className={styles.titleRow}>
                <main className={`main-panel ${styles.titleMain}`}>
                    <PlayerHeader
                        mode={mode}
                        routineList={routineList}
                        routineLength={routineList.length}
                        currentIndex={currentIndex}
                        onPrev={handlePrevExercise}
                        onNext={handleNextExercise}
                        onEndSession={(overrideTotal?: number) => handleEndSession('/routines', overrideTotal)}
                        exercise={translatedExercise}
                        routineTargetBpm={routineList[currentIndex]?.target_bpm ?? null}
                        routineTargetDuration={mode === 'routine'
                            ? routineList[currentIndex]?.target_duration_seconds ?? null
                            : mode === 'library' ? durationFromUrl : null}
                        elapsedSeconds={elapsedSeconds}
                        isTimerRunning={isTimerRunning}
                        onToggleTimer={toggleTimer}
                        originalBpm={originalPlaybackBpm}
                        routineName={routineName}
                        fileName={fileName}
                        onFileLoaded={openLocalFile}
                        sessionId={sessionId}
                        disableBpmInputs={isBpmDisabled}
                        localSessionLogs={localSessionLogs}
                        isScoreLoaded={isLoaded}
                        isScorePlaying={isPlaying}
                        metronomeTarget={metronomeTarget}
                        rhythmEvalEnabled={supportsRhythmEval(specialMode)}
                        metronomeEnabled={supportsHeaderMetronome(specialMode)}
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
                                            seconds: existing.seconds + secs,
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
                    />

                    <div ref={mainScrollRef} className={styles.titleStack}>
                        {isSpecialMode && (
                            <div className={hasGeneratedScore ? `${styles.specialPanelStack} ${styles.specialPanelStackCompact}` : styles.specialPanelStack}>
                                {specialPanel}
                            </div>
                        )}

                        <div className={styles.title} style={{ display: (isSpecialMode && !hasGeneratedScore) ? 'none' : 'flex' }}>

                            {isPdf && activeExercise?.file_url && (
                                <div className={styles.titleStackInner}>
                                    <PdfViewer url={activeExercise.file_url} />
                                </div>
                            )}

                            {showFreeEmpty && <FreePracticeEmpty onFileLoaded={openLocalFile} />}

                            {/* Keep the alphaTab container mounted (its ref is required) but hidden for PDFs and the empty state */}
                            <div className={styles.block} style={{ display: isPdf || showFreeEmpty ? 'none' : 'block' }}>
                                <AlphaTabContainer wrapperRef={wrapperRef} hasNoScore={!!hasNoScore} isLoaded={isLoaded}>
                                    <ScoreRhythmOverlay apiRef={apiRef} view={isLoaded ? scoreRhythm : null} />
                                </AlphaTabContainer>
                            </div>

                            {hasNoScore && !isSpecialMode && !isPdf && (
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
                            )}
                        </div>
                    </div>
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
                />
            </div>
        </>
    );
}