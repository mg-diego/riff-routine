"use client";

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ScoreDrop } from '@/components/library/ScoreDrop';
import { ExerciseAudioField } from '@/components/library/ExerciseAudioField';
import { CoverPicker } from '@/components/library/CoverPicker';
import { TabLines } from '@/components/library/TabLines';
import { AreaPicker, TechniquePicker } from '@/components/library/TaxonomyFields';
import { PlayIcon } from '@/components/ui/PlayIcon';
import { useExerciseActions } from '@/hooks/useExerciseActions';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { getYoutubeId } from '@/lib/utils';
import { attachExerciseAudio, attachExerciseYouTube } from '@/lib/exerciseAudio';
import { VALID_FILE_TYPES } from '@/lib/constants';
import { checkScoreFile, nameFromFile, startBpmFor } from '@/lib/scoreFile';
import { parseBar, readScoreFile, type ScoreFileInfo } from '@/lib/tabPreview';
import { areaOfFormat, type Classification, type Format } from '@/lib/taxonomy';
import { cx } from '@/lib/cx';
import ui from '@/components/ui/ui.module.css';
import styles from './page.module.css';

/** What the exercise is made from. */
type Source = 'file' | 'recording' | 'notes';
type Reading = 'reading' | 'failed' | 'pdf' | ScoreFileInfo;

/** In the order they are most likely: what people bring a tab of. */
const FORMAT_ORDER: Format[] = ['song', 'riff', 'lick', 'solo', 'exercise', 'study', 'warmup'];
const PREVIEW_BARS = 2;
const BAR_BEATS = 16;

const Back = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" onClick={onClick} className={ui.backLink}>
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
    </svg>
    {label}
  </button>
);

/** New exercise: first the tab (or what there is instead), then its details, most of them already filled in. */
export default function NewExercisePage() {
  const router = useRouter();
  const t = useTranslations('NewExercisePage');
  const tAudio = useTranslations('ExerciseAudioField');
  const { formatLabel } = useTaxonomy();
  const { saving, error, createCustomExercise, setError } = useExerciseActions();
  const inputRef = useRef<HTMLInputElement>(null);

  const [source, setSource] = useState<Source | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const latestFile = useRef<File | null>(null);

  const [name, setName] = useState('');
  const [bpmStart, setBpmStart] = useState('');
  const [bpmGoal, setBpmGoal] = useState('');
  /** What the file wrote in the fields: another file only replaces that, never what was typed. */
  const filled = useRef({ name: '', start: '', goal: '' });
  const [classification, setClassification] = useState<Classification>({ area: areaOfFormat('song'), techniques: [], format: 'song' });
  const [areaChosen, setAreaChosen] = useState(false);
  const [difficulty, setDifficulty] = useState(3);
  const [notes, setNotes] = useState('');
  const [cover, setCover] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioStart, setAudioStart] = useState('');
  const [audioYoutube, setAudioYoutube] = useState('');

  const info = typeof reading === 'object' ? reading : null;

  const fill = (values: Partial<typeof filled.current>) => {
    const before = filled.current;
    filled.current = { ...before, ...values };
    if (values.name !== undefined) setName(prev => (!prev.trim() || prev === before.name ? values.name! : prev));
    if (values.start !== undefined) setBpmStart(prev => (!prev || prev === before.start ? values.start! : prev));
    if (values.goal !== undefined) setBpmGoal(prev => (!prev || prev === before.goal ? values.goal! : prev));
  };

  const pickFile = async (f: File) => {
    const kind = checkScoreFile(f);
    if (kind === 'invalidFormat' || kind === 'invalidSize') { setError(t(`errors.${kind}`)); return; }
    setError(null);
    setFile(f);
    setSource('file');
    latestFile.current = f;
    if (kind === 'pdf') {
      setReading('pdf');
      fill({ name: nameFromFile(f.name), start: '', goal: '' });
      return;
    }
    setReading('reading');
    const read = await readScoreFile(f).catch(err => { console.warn('[NewExercisePage] score', err); return null; });
    if (latestFile.current !== f) return; // another file since
    setReading(read ?? 'failed');
    fill({
      name: read?.title || nameFromFile(f.name),
      start: read?.tempo ? String(startBpmFor(read.tempo)) : '',
      goal: read?.tempo ? String(read.tempo) : '',
    });
  };

  const startOver = () => {
    setSource(null); setFile(null); setReading(null); setError(null);
    latestFile.current = null;
    setAudioFile(null); setAudioYoutube('');
    fill({ name: '', start: '', goal: '' });
  };

  const save = async (then: 'play' | 'library') => {
    if (!name.trim()) return setError(t('errors.nameRequired'));
    const videoId = audioYoutube.trim() ? getYoutubeId(audioYoutube.trim()) : null;
    if (audioYoutube.trim() && !videoId) return setError(tAudio('youtubeInvalid'));

    const id = await createCustomExercise({ name, classification, difficulty, bpmSuggested: bpmStart, bpmGoal, notes, file, cover });
    if (!id) return;
    // A recording that can't be linked doesn't undo the exercise: it can be added from its page.
    const start = parseFloat(audioStart.replace(',', '.'));
    const startS = Number.isFinite(start) && start > 0 ? start : null;
    if (audioFile) await attachExerciseAudio(id, audioFile, startS).catch(err => console.warn('[NewExercisePage] audio', err));
    else if (videoId) await attachExerciseYouTube(id, videoId, startS).catch(err => console.warn('[NewExercisePage] video', err));
    router.push(then === 'play' ? `/practice?id=${id}` : '/library');
  };

  const errorBox = error && <div className={cx('alert-error', styles.error)} role="alert">{error}</div>;

  if (!source) {
    return (
      <div>
        <Back label={t('back')} onClick={() => router.push('/library')} />
        <h1 className={cx('page-title', styles.title)}>{t('title')}</h1>
        {errorBox}
        <ScoreDrop onFile={pickFile} />

        <h2 className={styles.otherTitle}>{t('other.title')}</h2>
        <div className={styles.others}>
          <div className={styles.other}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
            <div>
              <h3>{t('other.recording.title')}</h3>
              <p>{t('other.recording.text')}</p>
              <button type="button" className={ui.pillSecondary} onClick={() => { setError(null); setSource('recording'); }}>{t('other.recording.action')}</button>
            </div>
          </div>
          <div className={styles.other}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.85 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z" /></svg>
            <div>
              <h3>{t('other.notes.title')}</h3>
              <p>{t('other.notes.text')}</p>
              <button type="button" className={ui.pillSecondary} onClick={() => { setError(null); setSource('notes'); }}>{t('other.notes.action')}</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const audioField = <ExerciseAudioField required={source === 'recording'} file={audioFile} onFile={setAudioFile} youtube={audioYoutube} onYoutube={setAudioYoutube} start={audioStart} onStart={setAudioStart} />;
  const notesField = (rows: number) => (
    <label className={styles.field}>
      <span>{t('form.notes')}</span>
      <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={rows} placeholder={t('form.notesPlaceholder')} className={styles.input} />
    </label>
  );

  return (
    <div>
      <Back label={source === 'file' ? t('form.backFile') : t('form.backStart')} onClick={startOver} />
      <h1 className="page-title">{t('title')}</h1>
      <p className={cx('page-subtitle', styles.subtitle)}>{info?.tempo ? t('form.filled') : t('form.review')}</p>

      <div className={styles.columns}>
        <section className={styles.card} aria-label={t(`form.source.${source}`)}>
          {file && (
            <div className={styles.file}>
              <svg className={styles.check} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
              <span className={styles.fileName} title={file.name}>{file.name}</span>
              <button type="button" className={ui.pillQuiet} onClick={() => inputRef.current?.click()}>{t('form.changeFile')}</button>
              <input ref={inputRef} type="file" accept={VALID_FILE_TYPES} hidden
                onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void pickFile(f); }} />
            </div>
          )}
          {source === 'recording' && audioField}
          {source === 'notes' && notesField(8)}

          {/* The artist in the file finds the right cover; once renamed, only the new name counts */}
          <CoverPicker heading={name.trim() || t('form.unnamed')} area={classification.area} value={cover} onChange={setCover}
            title={info?.artist && name === info.title ? `${name} ${info.artist}` : name} />

          {source === 'file' && (
            info?.preview ? (
              <div className={styles.preview}>
                {info.preview.bars.slice(0, PREVIEW_BARS).map((bar, i) => (
                  <TabLines key={i} bars={[parseBar(bar).slice(0, BAR_BEATS)]} strings={info.preview!.strings} width={620} gap={24} fontSize={19} sheet
                    label={t('form.previewBar', { n: i + 1 })} />
                ))}
              </div>
            ) : (
              <p className={styles.note} role="status">
                {reading === 'reading' ? t('form.reading') : reading === 'pdf' ? t('form.pdf') : reading === 'failed' ? t('form.unreadable') : t('form.noTab')}
              </p>
            )
          )}
        </section>

        <form className={styles.card} onSubmit={e => { e.preventDefault(); void save('play'); }}>
          <label className={styles.field}>
            <span>{t('form.name')}</span>
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder={t('form.namePlaceholder')} className={styles.input} required />
          </label>

          <div>
            <div className={styles.tempos}>
              <label className={styles.field}>
                <span>{t('form.start')}</span>
                <input type="number" min="30" max="300" value={bpmStart} onChange={e => setBpmStart(e.target.value)} placeholder="BPM" className={styles.input} />
              </label>
              <label className={styles.field}>
                <span>{t('form.goal')}</span>
                <input type="number" min="30" max="300" value={bpmGoal} onChange={e => setBpmGoal(e.target.value)} placeholder="BPM" className={styles.input} />
              </label>
            </div>
            {info?.tempo && bpmGoal === String(info.tempo) && <p className={styles.hint}>{t('form.goalFromFile', { bpm: info.tempo })}</p>}
          </div>

          <fieldset className={styles.fieldset}>
            <legend>{t('form.format')}</legend>
            <div className={styles.chips}>
              {FORMAT_ORDER.map(format => (
                <button key={format} type="button" aria-pressed={classification.format === format} className={styles.chip}
                  onClick={() => setClassification(prev => ({ ...prev, format, area: areaChosen ? prev.area : areaOfFormat(format) }))}>
                  {formatLabel(format)}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className={styles.fieldset}>
            <legend>{t('form.level')}</legend>
            <div className={styles.chips}>
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" aria-pressed={difficulty === n} aria-label={t('form.levelN', { n })} className={styles.chip} onClick={() => setDifficulty(n)}>{n}</button>
              ))}
            </div>
          </fieldset>

          <details className={styles.more}>
            <summary>
              <span><strong>{t('form.more')}</strong> {t(`form.moreHint.${source}`)}</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
            </summary>
            <div className={styles.moreBody}>
              {source !== 'recording' && audioField}
              <fieldset className={styles.fieldset}>
                <legend>{t('form.area')}</legend>
                <AreaPicker value={classification.area} onChange={area => { setAreaChosen(true); setClassification(prev => ({ ...prev, area })); }} />
              </fieldset>
              <fieldset className={styles.fieldset}>
                <legend>{t('form.techniques')}</legend>
                <TechniquePicker value={classification.techniques} onChange={techniques => setClassification(prev => ({ ...prev, techniques }))} />
              </fieldset>
              {source !== 'notes' && notesField(3)}
            </div>
          </details>

          {errorBox}
          <div className={styles.actions}>
            <button type="submit" className={ui.pillPrimary} disabled={saving || reading === 'reading'}><PlayIcon />{saving ? t('form.saving') : t('form.savePlay')}</button>
            <button type="button" className={ui.pillQuiet} disabled={saving || reading === 'reading'} onClick={() => save('library')}>{t('form.saveOnly')}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
