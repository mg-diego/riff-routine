"use client";

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Exercise, LibraryExercise } from '@/lib/types';
import { SUBSCRIPTION_TIERS, SubscriptionTier, DIFFICULTY_COLORS } from '@/lib/constants';
import { AREAS, FORMATS, TECHNIQUE_GROUPS, getClassification, type Area, type Format, type Technique, type TechniqueGroup } from '@/lib/taxonomy';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useCoverBackfill } from '@/hooks/useCoverBackfill';
import { FREE_TIER_LIMITS, fetchSubscriptionTier, isFreeTier } from '@/lib/subscription';
import { APP_EVENTS, emitAppEvent } from '@/lib/events';
import { fetchHiddenCatalog, ownsStorageFile, setHiddenInLibrary, storagePathOf } from '@/lib/library';
import { ExerciseCard } from '@/components/library/ExerciseCard';
import { ExerciseRow } from '@/components/library/ExerciseRow';
import { DeleteConfirmModal } from '@/components/ui/DeleteConfirmModal';
import { useTranslations } from 'next-intl';
import { useTranslatedExercise } from '@/hooks/useTranslatedExercise';
import { BecomeProModal } from '@/components/ui/BecomeProModal';
import { TempoGoalsTab } from '@/components/goals/TempoGoalsTab';
import { RotationTab } from '@/components/rotation/RotationTab';
import { CollectionsTab } from '@/components/collections/CollectionsTab';
import styles from './page.module.css';
import ui from '@/components/ui/ui.module.css';
import { cx } from '@/lib/cx';

interface ExerciseWithProgress extends LibraryExercise {
  max_bpm_achieved?: number;
  /** ISO date of the user's last practice log for it. */
  last_practiced_at?: string;
}

const LIBRARY_TABS = ['exercises', 'collections', 'goals', 'rotation'] as const;
type LibraryTab = typeof LIBRARY_TABS[number];

// Everything is already loaded client-side: show it in chunks instead of pages.
// Cards use 24 so full rows work for 2, 3 and 4 columns.
const CHUNK = { rows: 50, cards: 24 } as const;

// With no search or filters the tab opens as an overview: what's in progress, then a short
// preview per area. Cards preview one row of three.
const PREVIEW = { rows: 4, cards: 3 } as const;

const DEFAULT_SORT = 'practiced_desc';

/** Practised ones first (most recent first), then the rest from easy to hard. */
const byPracticeThenLevel = (a: ExerciseWithProgress, b: ExerciseWithProgress) => {
  if (a.last_practiced_at || b.last_practiced_at) {
    return (b.last_practiced_at ?? '').localeCompare(a.last_practiced_at ?? '');
  }
  return (a.difficulty || 0) - (b.difficulty || 0) || a.title.localeCompare(b.title);
};
const byLevel = (a: ExerciseWithProgress, b: ExerciseWithProgress) =>
  (a.difficulty || 0) - (b.difficulty || 0) || a.title.localeCompare(b.title);

// ── Tooltip ──────────────────────────────────────────────────────────────────
function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className={styles.row}>
      {children}
      <div className={styles.layer}>
        {text}
        <div className={styles.layer2} />
      </div>
    </div>
  );
}

// ── Active filter pills ───────────────────────────────────────────────────────
function FilterPill({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <div className={styles.row2}>
      {label}
      <button onClick={onRemove} className={styles.button}>
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
      </button>
    </div>
  );
}

/** How the exercise is practised: Guitar Pro (playback, speed, loop), PDF (read only) or no file at all. */
type ScoreKind = 'gp' | 'pdf' | 'none';
const SCORE_KINDS: ScoreKind[] = ['gp', 'pdf', 'none'];
const scoreKindOf = (ex: Exercise): ScoreKind =>
  !ex.file_url ? 'none'
    : ex.file_type === 'pdf' || ex.file_url.toLowerCase().includes('.pdf') ? 'pdf'
    : 'gp';

/** Where the exercise comes from: created by the user, or one of the base (catalog) exercises everyone has. */
type Source = 'own' | 'base';
const SOURCES: Source[] = ['own', 'base'];
const sourceOf = (ex: LibraryExercise): Source => (ex.is_catalog ? 'base' : 'own');

const filterChipStyle = (active: boolean): React.CSSProperties => ({
  border: `1px solid ${active ? 'rgba(220,185,138,0.4)' : 'rgba(255,255,255,0.08)'}`,
  background: active ? 'rgba(220,185,138,0.12)' : 'transparent',
  color: active ? 'var(--gold)' : 'var(--muted)',
});

export default function LibraryPage() {
  const router = useRouter();
  const t = useTranslations('LibraryPage');
  const p = useTranslations('BecomeProModal');
  const { formatExerciseList } = useTranslatedExercise();

  const [files, setFiles] = useState<ExerciseWithProgress[]>([]);
  const [userTier, setUserTier] = useState<SubscriptionTier>(SUBSCRIPTION_TIERS.FREE);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'rows' | 'cards'>('rows');
  const [tab, setTab] = useState<LibraryTab>('exercises');
  // ?tab=collections (the way back from a collection's page) opens that tab.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('tab');
    if (LIBRARY_TABS.includes(fromUrl as LibraryTab)) setTab(fromUrl as LibraryTab);
  }, []);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAreas, setSelectedAreas] = useState<Area[]>([]);
  const [selectedFormats, setSelectedFormats] = useState<Format[]>([]);
  const [selectedTechniques, setSelectedTechniques] = useState<Technique[]>([]);
  const [selectedScores, setSelectedScores] = useState<ScoreKind[]>([]);
  const [selectedSources, setSelectedSources] = useState<Source[]>([]);
  // Base exercises the user hid: offered at the bottom to show them again.
  const [hiddenCatalog, setHiddenCatalog] = useState<Exercise[]>([]);
  const [showHidden, setShowHidden] = useState(false);
  const { t: tx, areaLabel, formatLabel, techniqueLabel, searchText } = useTaxonomy();
  const [difficultyFilter, setDifficultyFilter] = useState<number | ''>('');
  const [sortBy, setSortBy] = useState<string>(DEFAULT_SORT);
  const [inProgressOpen, setInProgressOpen] = useState(false);

  // Filter panel
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterPanelRef = useRef<HTMLDivElement>(null);
  const filterBtnRef = useRef<HTMLButtonElement>(null);

  const [chunks, setChunks] = useState(1);

  const [exerciseToDelete, setExerciseToDelete] = useState<Exercise | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showProModal, setShowProModal] = useState(false);

  useCoverBackfill(files, setFiles);

  // Close filter panel on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        filterPanelRef.current && !filterPanelRef.current.contains(e.target as Node) &&
        filterBtnRef.current && !filterBtnRef.current.contains(e.target as Node)
      ) {
        setFiltersOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => { fetchExercises(); }, []);
  useEffect(() => { setChunks(1); }, [searchTerm, selectedAreas, selectedFormats, selectedTechniques, selectedScores, selectedSources, difficultyFilter, sortBy, viewMode]);

  const fetchExercises = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    setUserTier(await fetchSubscriptionTier(user.id));

    // Own exercises + saved catalog scores, newest in the library first.
    const { data: exercisesData, error: exercisesError } = await supabase
      .from('library_exercises').select('*').order('added_at', { ascending: false });

    if (exercisesError || !exercisesData) {
      setError(exercisesError?.message || t('errors.load'));
      setLoading(false);
      return;
    }

    const translatedExercises = formatExerciseList(exercisesData as LibraryExercise[]);
    fetchHiddenCatalog().then(list => setHiddenCatalog(formatExerciseList(list))).catch(console.error);

    const exerciseIds = translatedExercises.map(ex => ex.id);
    if (exerciseIds.length > 0) {
      const { data: logsData, error: logsError } = await supabase
        .from('practice_logs').select('exercise_id, bpm_used, created_at')
        .in('exercise_id', exerciseIds).eq('user_id', user.id);

      if (!logsError && logsData) {
        const maxBpms: Record<string, number> = {};
        const lastAt: Record<string, string> = {};
        logsData.forEach(log => {
          if (!maxBpms[log.exercise_id] || log.bpm_used > maxBpms[log.exercise_id])
            maxBpms[log.exercise_id] = log.bpm_used;
          if (log.created_at && (!lastAt[log.exercise_id] || log.created_at > lastAt[log.exercise_id]))
            lastAt[log.exercise_id] = log.created_at;
        });

        setFiles(translatedExercises.map(ex => ({
          ...ex,
          max_bpm_achieved: maxBpms[ex.id] || undefined,
          last_practiced_at: lastAt[ex.id],
        })));
      } else {
        setFiles(translatedExercises);
      }
    } else {
      setFiles([]);
    }
    setLoading(false);
  };

  // A base exercise is only hidden (history kept, can be shown again below): no confirmation.
  const handleDeleteRequest = async (exercise: ExerciseWithProgress) => {
    if (!exercise.is_catalog) { setExerciseToDelete(exercise); return; }
    setError(null);
    try {
      await setHiddenInLibrary(exercise.id, true);
      setFiles(prev => prev.filter(f => f.id !== exercise.id));
      setHiddenCatalog(prev => [...prev, exercise]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const handleRestore = async (exercise: Exercise) => {
    setError(null);
    try {
      await setHiddenInLibrary(exercise.id, false);
      setHiddenCatalog(prev => prev.filter(e => e.id !== exercise.id));
      await fetchExercises();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const confirmDelete = async () => {
    if (!exerciseToDelete) return;
    setIsDeleting(true); setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(t('errors.auth'));

      // Duplicates of catalog scores share the catalog file: only remove files this user uploaded.
      const path = storagePathOf(exerciseToDelete.file_url);
      if (ownsStorageFile(path, user.id)) {
        try { await supabase.storage.from('guitar_tabs').remove([path!]); } catch (e) { console.warn(e); }
      }

      await supabase.from('practice_logs').delete().eq('exercise_id', exerciseToDelete.id).eq('user_id', user.id);
      const { error: re } = await supabase.from('routine_exercises').delete().eq('exercise_id', exerciseToDelete.id);
      if (re && re.code !== '42P01') throw new Error(`Error en routine_exercises: ${re.message}`);

      const { data, error: dbError } = await supabase.from('exercises')
        .delete().eq('id', exerciseToDelete.id).eq('user_id', user.id).select('id');
      if (dbError) throw new Error(dbError.message);
      if (!data || data.length === 0) throw new Error(t('errors.rls'));

      await fetchExercises();
      setExerciseToDelete(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleIn = <T,>(set: React.Dispatch<React.SetStateAction<T[]>>) => (value: T) =>
    set(prev => prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]);
  // Area works like tabs: one at a time; clicking the active one goes back to "All".
  const selectArea = (a: Area) => setSelectedAreas(prev => (prev.length === 1 && prev[0] === a ? [] : [a]));
  const toggleFormat = toggleIn(setSelectedFormats);
  const toggleTechnique = toggleIn(setSelectedTechniques);
  const toggleScore = toggleIn(setSelectedScores);
  const toggleSource = toggleIn(setSelectedSources);

  const clearAllFilters = () => {
    setSearchTerm(''); setSelectedAreas([]); setSelectedFormats([]); setSelectedTechniques([]); setSelectedScores([]); setSelectedSources([]);
    setDifficultyFilter(''); setSortBy(DEFAULT_SORT);
  };

  const handleEditNavigation = (exercise: Exercise) => router.push(`/library/${exercise.id}`);
  const handleHistoryNavigation = (exercise: Exercise) => router.push(`/library/${exercise.id}/history`);

  // Everything except the area, so the area bar can show how many each area would leave.
  const filteredExceptArea = files.filter(file => {
    const q = searchTerm.toLowerCase();
    const c = getClassification(file);
    const matchesSearch = !q || file.title.toLowerCase().includes(q) || searchText(file).includes(q);
    const matchesFormat = selectedFormats.length === 0 || selectedFormats.includes(c.format);
    const matchesTech = selectedTechniques.length === 0 || selectedTechniques.some(tech => c.techniques.includes(tech));
    const matchesDiff = difficultyFilter !== '' ? file.difficulty === difficultyFilter : true;
    const matchesScore = selectedScores.length === 0 || selectedScores.includes(scoreKindOf(file));
    const matchesSource = selectedSources.length === 0 || selectedSources.includes(sourceOf(file));
    return matchesSearch && matchesFormat && matchesTech && matchesDiff && matchesScore && matchesSource;
  });
  const filteredFiles = selectedAreas.length === 0
    ? filteredExceptArea
    : filteredExceptArea.filter(file => selectedAreas.includes(getClassification(file).area));

  const areaCounts = AREAS.map(a => [a, filteredExceptArea.filter(f => getClassification(f).area === a).length] as const);

  // Only offer what the library actually uses, with how many exercises have it.
  const libraryFacets = useMemo(() => {
    const formats = new Map<Format, number>();
    const techniques = new Map<Technique, number>();
    const levels = new Map<number, number>();
    const scores = new Map<ScoreKind, number>();
    const sources = new Map<Source, number>();
    files.forEach(f => {
      sources.set(sourceOf(f), (sources.get(sourceOf(f)) ?? 0) + 1);
      const c = getClassification(f);
      const kind = scoreKindOf(f);
      scores.set(kind, (scores.get(kind) ?? 0) + 1);
      formats.set(c.format, (formats.get(c.format) ?? 0) + 1);
      c.techniques.forEach(tech => techniques.set(tech, (techniques.get(tech) ?? 0) + 1));
      if (f.difficulty) levels.set(f.difficulty, (levels.get(f.difficulty) ?? 0) + 1);
    });
    return { formats, techniques, levels, scores, sources };
  }, [files]);

  const sortedFiles = [...filteredFiles].sort((a, b) => {
    switch (sortBy) {
      case 'name_asc': return a.title.localeCompare(b.title);
      case 'name_desc': return b.title.localeCompare(a.title);
      case 'difficulty_desc': return (b.difficulty || 0) - (a.difficulty || 0);
      case 'difficulty_asc': return (a.difficulty || 0) - (b.difficulty || 0);
      case 'current_bpm_desc': return (b.max_bpm_achieved || 0) - (a.max_bpm_achieved || 0);
      case 'goal_bpm_desc': return (b.bpm_goal || 0) - (a.bpm_goal || 0);
      case 'created_desc': return new Date(b.added_at).getTime() - new Date(a.added_at).getTime();
      default: return byPracticeThenLevel(a, b);
    }
  });

  const chunkSize = CHUNK[viewMode];
  const currentFiles = sortedFiles.slice(0, chunks * chunkSize);
  const remaining = sortedFiles.length - currentFiles.length;

  // The free-tier limit counts the user's own exercises; saved catalog scores are free.
  const ownFiles = files.filter(f => !f.is_catalog);
  const canCreateExercise = !isFreeTier(userTier) || ownFiles.length < FREE_TIER_LIMITS.exercises;

  const handleCreateClick = () => {
    if (canCreateExercise) {
      emitAppEvent(APP_EVENTS.OPEN_NEW_EXERCISE_MODAL);
      router.push('/library/new');
    } else {
      setShowProModal(true);
    }
  }

  const handleImportClick = () => canCreateExercise ? router.push('/library/import') : setShowProModal(true);

  // Active filter count for badge
  const activeFilterCount =
    (selectedAreas.length > 0 ? 1 : 0) +
    (selectedFormats.length > 0 ? 1 : 0) +
    (selectedTechniques.length > 0 ? 1 : 0) +
    (selectedScores.length > 0 ? 1 : 0) +
    (selectedSources.length > 0 ? 1 : 0) +
    (difficultyFilter !== '' ? 1 : 0);
  // The panel's own badge leaves the area out: that lives in the bar above the list.
  const panelFilterCount = activeFilterCount - (selectedAreas.length > 0 ? 1 : 0);

  // Nothing narrowed and the default order: show the overview instead of one long list.
  const isOverview = !searchTerm.trim() && activeFilterCount === 0 && sortBy === DEFAULT_SORT;
  const previewSize = PREVIEW[viewMode];
  const inProgress = files.filter(f => f.last_practiced_at).sort(byPracticeThenLevel);
  const areaSections = AREAS
    .map(a => ({ area: a, items: files.filter(f => getClassification(f).area === a).sort(byLevel) }))
    .filter(sec => sec.items.length > 0);

  const listClass = cx(styles.block2, viewMode === 'rows' && styles.rowsList);
  const listStyle: React.CSSProperties = {
    display: viewMode === 'cards' ? 'grid' : 'flex',
    gridTemplateColumns: viewMode === 'cards' ? 'repeat(auto-fill, minmax(320px, 1fr))' : 'none',
    flexDirection: viewMode === 'rows' ? 'column' : 'row',
  };
  const renderExercise = (file: ExerciseWithProgress) => {
    const isReadonly = isFreeTier(userTier) && !file.is_catalog && ownFiles.findIndex(f => f.id === file.id) >= FREE_TIER_LIMITS.exercises;
    return viewMode === 'cards' ? (
      <ExerciseCard key={file.id} file={file} currentBpm={file.max_bpm_achieved} onEdit={handleEditNavigation} onHistory={handleHistoryNavigation} onDelete={() => handleDeleteRequest(file)} readonly={isReadonly} />
    ) : (
      <ExerciseRow key={file.id} file={file} currentBpm={file.max_bpm_achieved} onEdit={handleEditNavigation} onHistory={handleHistoryNavigation} onDelete={() => handleDeleteRequest(file)} readonly={isReadonly} />
    );
  };
  const openArea = (a: Area) => {
    selectArea(a);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const sortLabel: Record<string, string> = {
    practiced_desc: t('sortBy.practicedDesc'),
    created_desc: t('sortBy.createdDesc'),
    name_asc: t('sortBy.nameAsc'),
    name_desc: t('sortBy.nameDesc'),
    difficulty_desc: t('sortBy.difficultyDesc'),
    difficulty_asc: t('sortBy.difficultyAsc'),
    current_bpm_desc: t('sortBy.currentBpmDesc'),
    goal_bpm_desc: t('sortBy.goalBpmDesc'),
  };

  return (
    <div>
      {/* ── Header ── */}
      <div className={styles.titleRow}>
        <div>
          <h1 className="page-title">{t('title')}</h1>
          <p className="page-subtitle">
            {loading ? t('loading') : (sortedFiles.length === 1 ? t('foundSingular', { count: 1 }) : t('foundPlural', { count: sortedFiles.length }))}
          </p>
        </div>

        {tab === 'exercises' && <div className={styles.newExerciseRow}>
          <Tooltip text={t('tooltips.newExercise')}>
            <button
             
              onClick={handleCreateClick}
              className={styles.newExerciseButton} style={{ background: canCreateExercise ? 'var(--primary)' : 'transparent', color: canCreateExercise ? 'var(--on-primary)' : 'var(--gold)', border: canCreateExercise ? 'none' : '1px solid var(--gold)'}}
            >
              {canCreateExercise ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
              )}
              {t('newExercise')}
            </button>
          </Tooltip>

          <Tooltip text={t('tooltips.importList')}>
            <button
              onClick={handleImportClick}
              className={styles.importListButton} style={{ background: canCreateExercise ? 'var(--surface2)' : 'transparent', color: canCreateExercise ? 'var(--text)' : 'var(--muted)', border: canCreateExercise ? 'none' : '1px solid var(--line-strong)' }}
            >
              {canCreateExercise ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="12" y1="18" x2="12" y2="12" /><line x1="9" y1="15" x2="15" y2="15" /></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
              )}
              {t('importList')}
            </button>
          </Tooltip>
        </div>}
      </div>

      {/* ── Tabs ── */}
      <div className={styles.tabs} role="tablist">
        {LIBRARY_TABS.map(key => (
          <button key={key} type="button" role="tab" aria-selected={tab === key}
            className={cx(styles.tab, tab === key && styles.tabActive)} onClick={() => setTab(key)}>
            {t(`tabs.${key}`)}
          </button>
        ))}
      </div>

      {tab === 'goals' ? <TempoGoalsTab /> : tab === 'rotation' ? <RotationTab /> : tab === 'collections' ? <CollectionsTab /> : (<>

      {/* ── Search + filter bar ── */}
      <div className={styles.searchPlaceholderRow}>

        {/* Search */}
        <div className={styles.searchPlaceholder}>
          <svg className={styles.icon} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
          <input
            type="text"
            placeholder={t('searchPlaceholder')}
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className={styles.searchPlaceholderInput}
          />
        </div>

        {/* Filter button */}
        <div className={styles.filtersBtn}>
          <button
            ref={filterBtnRef}
            onClick={() => setFiltersOpen(prev => !prev)}
            aria-expanded={filtersOpen}
            className={styles.filtersBtnButton} style={{ background: filtersOpen || panelFilterCount > 0 ? 'var(--surface2)' : 'var(--surface)', border: `1px solid ${filtersOpen || panelFilterCount > 0 ? 'var(--line-strong)' : 'var(--line)'}`, color: 'var(--text)' }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="6" x2="20" y2="6" /><line x1="8" y1="12" x2="16" y2="12" /><line x1="11" y1="18" x2="13" y2="18" /></svg>
            {t('filtersBtn')}
            {panelFilterCount > 0 && (
              <span className={styles.label}>
                {panelFilterCount}
              </span>
            )}
          </button>

          {/* Filter dropdown panel */}
          {filtersOpen && (
            <div
              ref={filterPanelRef}
              className={styles.techniquesPlaceholderStack}
            >
              <div className={styles.panelColumns}>
                <div className={styles.panelColumn}>
                  {/* Format: only the ones in use */}
                  <div>
                    <p className={styles.techniquesPlaceholderText}>{t('filters.format')}</p>
                    <div className={styles.techRow}>
                      {FORMATS.filter(f => libraryFacets.formats.has(f)).map(f => (
                        <button key={f} onClick={() => toggleFormat(f)} className={styles.techButton} style={filterChipStyle(selectedFormats.includes(f))}>
                          {formatLabel(f)} <span className={styles.facetCount}>{libraryFacets.formats.get(f)}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Source: own exercises or the base ones (only when both are present) */}
                  {libraryFacets.sources.size > 1 && (
                    <div>
                      <p className={styles.techniquesPlaceholderText}>{t('filters.source')}</p>
                      <div className={styles.techRow}>
                        {SOURCES.map(k => (
                          <button key={k} onClick={() => toggleSource(k)} className={styles.techButton} style={filterChipStyle(selectedSources.includes(k))}>
                            {t(`filters.sources.${k}`)} <span className={styles.facetCount}>{libraryFacets.sources.get(k)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Score file: what you practise with */}
                  <div>
                    <p className={styles.techniquesPlaceholderText}>{t('filters.score')}</p>
                    <div className={styles.techRow}>
                      {SCORE_KINDS.filter(k => libraryFacets.scores.has(k)).map(k => (
                        <button key={k} onClick={() => toggleScore(k)} className={styles.techButton} style={filterChipStyle(selectedScores.includes(k))}>
                          {t(`filters.scores.${k}`)} <span className={styles.facetCount}>{libraryFacets.scores.get(k)}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Difficulty */}
                  <div>
                    <p className={styles.techniquesPlaceholderText}>{t('difficultyPlaceholder')}</p>
                    <div className={styles.techniquesPlaceholderStackRow}>
                      {[1, 2, 3, 4, 5].map(n => {
                        const active = difficultyFilter === n;
                        const colors = DIFFICULTY_COLORS;
                        const count = libraryFacets.levels.get(n) ?? 0;
                        return (
                          <button key={n} onClick={() => setDifficultyFilter(active ? '' : n)} disabled={!count && !active}
                            title={t('filters.levelCount', { level: n, count })}
                            className={styles.levelButton} style={{ border: `1px solid ${active ? colors[n] + '60' : 'rgba(255,255,255,0.08)'}`, background: active ? colors[n] + '18' : 'transparent', color: active ? colors[n] : 'var(--muted)' }}>
                            {n}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Techniques in use, grouped by hand */}
                <div className={styles.panelColumn}>
                  <p className={styles.techniquesPlaceholderText}>{t('techniquesPlaceholder')}</p>
                  {libraryFacets.techniques.size === 0 ? (
                    <p className={styles.panelEmpty}>{t('filters.noTechniques')}</p>
                  ) : (Object.keys(TECHNIQUE_GROUPS) as TechniqueGroup[]).map(group => {
                    const inUse = TECHNIQUE_GROUPS[group].filter(tech => libraryFacets.techniques.has(tech));
                    if (!inUse.length) return null;
                    return (
                      <div key={group} className={styles.filterGroup}>
                        <span className={styles.filterGroupLabel}>{tx(`groups.${group}`)}</span>
                        <div className={styles.techRow}>
                          {inUse.map(tech => (
                            <button key={tech} onClick={() => toggleTechnique(tech)} className={styles.techButton} style={filterChipStyle(selectedTechniques.includes(tech))}>
                              {techniqueLabel(tech)} <span className={styles.facetCount}>{libraryFacets.techniques.get(tech)}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className={styles.panelFooter}>
                <button onClick={() => { setSelectedFormats([]); setSelectedTechniques([]); setSelectedScores([]); setSelectedSources([]); setDifficultyFilter(''); }}
                  disabled={panelFilterCount === 0} className={styles.panelClear}>
                  {t('clearFilters')}
                </button>
                <button onClick={() => setFiltersOpen(false)} className={styles.panelApply}>
                  {t('filters.show', { count: filteredFiles.length })}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sort: an ordering, not a filter */}
        <label className={styles.sortSelect}>
          <span className={styles.sortSelectLabel}>{t('sortLabel')}</span>
          <select value={sortBy} onChange={e => setSortBy(e.target.value)}>
            {Object.entries(sortLabel).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </label>

        {/* View toggle */}
        <div className={styles.viewListRow}>
          {(['rows', 'cards'] as const).map(mode => (
            <button key={mode} onClick={() => setViewMode(mode)} className={styles.viewListButton} style={{ background: viewMode === mode ? 'var(--surface3)' : 'transparent', color: viewMode === mode ? 'var(--text)' : 'var(--faint)' }} title={mode === 'rows' ? t('viewList') : t('viewGrid')}>
              {mode === 'rows' ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ── Area: the main facet, always one click away ── */}
      {files.length > 0 && (
        <div className={styles.areaBar} role="group" aria-label={t('filters.area')}>
          <button type="button" aria-pressed={selectedAreas.length === 0}
            className={cx(styles.areaChip, selectedAreas.length === 0 && styles.areaChipOn)}
            onClick={() => setSelectedAreas([])}>
            {t('filters.allAreas')} <span className={styles.facetCount}>{filteredExceptArea.length}</span>
          </button>
          {areaCounts.filter(([a, n]) => n > 0 || selectedAreas.includes(a)).map(([a, n]) => (
            <button key={a} type="button" aria-pressed={selectedAreas.includes(a)}
              className={cx(styles.areaChip, selectedAreas.includes(a) && styles.areaChipOn)}
              onClick={() => selectArea(a)}>
              {areaLabel(a)} <span className={styles.facetCount}>{n}</span>
            </button>
          ))}
        </div>
      )}

      {/* ── Active panel filters ── */}
      {panelFilterCount > 0 && (
        <div className={styles.clearFiltersRow}>
          {selectedFormats.map(f => (
            <FilterPill key={f} label={formatLabel(f)} onRemove={() => toggleFormat(f)} />
          ))}
          {selectedTechniques.map(tech => (
            <FilterPill key={tech} label={techniqueLabel(tech)} onRemove={() => toggleTechnique(tech)} />
          ))}
          {selectedScores.map(k => (
            <FilterPill key={k} label={t(`filters.scores.${k}`)} onRemove={() => toggleScore(k)} />
          ))}
          {selectedSources.map(k => (
            <FilterPill key={k} label={t(`filters.sources.${k}`)} onRemove={() => toggleSource(k)} />
          ))}
          {difficultyFilter !== '' && (
            <FilterPill label={`${'★'.repeat(difficultyFilter as number)}`} onRemove={() => setDifficultyFilter('')} />
          )}
          <button onClick={clearAllFilters} className={styles.clearFiltersButton2}>
            {t('clearFilters')}
          </button>
        </div>
      )}

      {/* ── Error ── */}
      {error && (
        <div className={`alert-error ${styles.errorRow}`}>
          <span>⚠ {error}</span>
          <button onClick={() => setError(null)} className={ui.dangerTextButton}>✕</button>
        </div>
      )}

      {/* ── Content ── */}
      {loading ? (
        <div className="loader-container">
          <span className="loader" />
        </div>
      ) : files.length === 0 ? (
        <div className="empty-state">
          <div className={styles.block}>🎸</div>
          <p className={styles.titleText}>{t('emptyState.title')}</p>
          <p className={styles.subtitleText}>{t('emptyState.subtitle')}</p>
        </div>
      ) : sortedFiles.length === 0 ? (
        <div className="empty-state">
          <p className={styles.titleText}>{t('noMatchState.title')}</p>
          <p className={styles.subtitleText}>{t('noMatchState.subtitle')}</p>
          <button onClick={clearAllFilters} className={styles.clearFiltersButton3}>
            {t('noMatchState.clearFilters')}
          </button>
        </div>
      ) : isOverview ? (
        <>
          {inProgress.length > 0 ? (
            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>
                  {t('overview.inProgress')} <span className={styles.facetCount}>{inProgress.length}</span>
                </h2>
                {inProgress.length > previewSize && (
                  <button type="button" className={styles.sectionMore} onClick={() => setInProgressOpen(v => !v)}>
                    {inProgressOpen ? t('overview.seeLess') : t('overview.seeAll', { count: inProgress.length })}
                  </button>
                )}
              </div>
              <div className={listClass} style={listStyle}>
                {(inProgressOpen ? inProgress : inProgress.slice(0, previewSize)).map(renderExercise)}
              </div>
            </section>
          ) : (
            <div className={styles.startHint}>
              <span>{t('overview.startHint')}</span>
              <button type="button" className={styles.startHintButton} onClick={() => setTab('collections')}>
                {t('overview.startCta')}
              </button>
            </div>
          )}

          {areaSections.map(({ area, items }) => (
            <section key={area} className={styles.section}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>
                  {areaLabel(area)} <span className={styles.facetCount}>{items.length}</span>
                </h2>
                {items.length > previewSize && (
                  <button type="button" className={styles.sectionMore} onClick={() => openArea(area)}>
                    {t('overview.seeAll', { count: items.length })}
                  </button>
                )}
              </div>
              <div className={listClass} style={listStyle}>
                {items.slice(0, previewSize).map(renderExercise)}
              </div>
            </section>
          ))}
        </>
      ) : (
        <>
          <div className={listClass} style={listStyle}>
            {currentFiles.map(renderExercise)}
          </div>

          {remaining > 0 && (
            <div className={styles.showMoreRow}>
              <button onClick={() => setChunks(c => c + 1)} className={styles.showMoreButton}>
                {t('showMore', { count: Math.min(remaining, chunkSize), remaining })}
              </button>
            </div>
          )}
        </>
      )}

      {!loading && hiddenCatalog.length > 0 && (
        <div className={styles.hiddenBlock}>
          <button onClick={() => setShowHidden(v => !v)} className={styles.hiddenToggle} aria-expanded={showHidden}>
            {t('hidden.toggle', { count: hiddenCatalog.length })}
            <span className={styles.hiddenAction}>{showHidden ? t('hidden.hide') : t('hidden.show')}</span>
          </button>
          {showHidden && (
            <ul className={styles.hiddenList}>
              {hiddenCatalog.map(ex => (
                <li key={ex.id} className={styles.hiddenItem}>
                  <span className={styles.hiddenTitle}>{ex.title}</span>
                  <button onClick={() => handleRestore(ex)} className={styles.restoreButton}>{t('hidden.restore')}</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      </>)}

      {exerciseToDelete && (
        <DeleteConfirmModal
          title={t('deleteModal.title')} itemName={exerciseToDelete.title}
          warningMessage={t('deleteModal.warning')} isDeleting={isDeleting}
          onConfirm={confirmDelete} onCancel={() => setExerciseToDelete(null)}
        />
      )}

      {showProModal && <BecomeProModal onClose={() => setShowProModal(false)} description={p('libraryLimit')} />}
    </div>
  );
}