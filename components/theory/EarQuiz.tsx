"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/cx';
import type { Block } from '@/lib/theory/types';
import { CHORD_FORMULAS, CHORD_SUFFIX, chordPitches, INTERVAL_INFO, midiOf, parseChordLoose, parsePitch, SCALES, type IntervalCode } from '@/lib/theory/notes';
import { CHORD_NAMES, INTERVAL_LABELS, SCALE_NAMES } from '@/lib/theory/labels';
import { playMidiGroups, playScaleOverDrone } from '@/lib/theory/audio';
import styles from './theory.module.css';

export type EarQuizBlock = Extract<Block, { type: 'earQuiz' }>;

/** What a question plays: note groups, or a scale over a drone. */
type Sound = { kind: 'groups'; groups: number[][]; step: number } | { kind: 'scale'; root: number; semitones: number[] };
interface Question { answer: number; sound: Sound }

const rand = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const semis = (codes: readonly IntervalCode[]) => codes.map(c => INTERVAL_INFO[c].semitones);

function optionLabels(block: EarQuizBlock): string[] {
    switch (block.mode) {
        case 'interval': return block.options.map(o => INTERVAL_LABELS[o]);
        case 'chord': return block.options.map(o => `${CHORD_NAMES[o]}${CHORD_SUFFIX[o] ? ` (${CHORD_SUFFIX[o]})` : ''}`);
        case 'scale': return block.options.map(o => SCALE_NAMES[o]);
        case 'progression': return block.options.map(o => o.label);
    }
}

function soundFor(block: EarQuizBlock, option: number): Sound {
    switch (block.mode) {
        case 'interval': {
            const root = rand(52, 64);
            const top = root + INTERVAL_INFO[block.options[option]].semitones;
            return { kind: 'groups', groups: block.harmonic ? [[root, top]] : [[root], [top]], step: 0.7 };
        }
        case 'chord': {
            const root = rand(48, 55);
            const notes = [root, ...semis(CHORD_FORMULAS[block.options[option]]).map(s => root + s)];
            return { kind: 'groups', groups: [...notes.map(n => [n]), notes], step: 0.42 };
        }
        case 'scale':
            return { kind: 'scale', root: rand(55, 62), semitones: semis(SCALES[block.options[option]] as readonly IntervalCode[]) };
        case 'progression': {
            const shift = rand(-5, 6);
            const groups = block.options[option].chords
                .map(sym => parseChordLoose(sym))
                .map(c => (c ? chordPitches(c.root, c.type) : []))
                .map(ps => ps.map(p => midiOf(parsePitch(p)!) + shift));
            return { kind: 'groups', groups, step: 1 };
        }
    }
}

/** Every option the same number of times (± 1), shuffled, never the same twice in a row when avoidable. */
function makeQuestions(block: EarQuizBlock, rounds: number): Question[] {
    const n = block.options.length;
    const answers = Array.from({ length: rounds }, (_, i) => i % n);
    for (let i = answers.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [answers[i], answers[j]] = [answers[j], answers[i]];
    }
    for (let i = 1; i < answers.length; i++) {
        if (answers[i] === answers[i - 1]) {
            const k = answers.findIndex((a, j) => j > i && a !== answers[i]);
            if (k > 0) [answers[i], answers[k]] = [answers[k], answers[i]];
        }
    }
    return answers.map(answer => ({ answer, sound: soundFor(block, answer) }));
}

const play = (s: Sound) => (s.kind === 'groups' ? playMidiGroups(s.groups, s.step) : playScaleOverDrone(s.root, s.semitones));

/**
 * Ear-training quiz. Questions are generated when it starts (client only, so
 * the server render stays deterministic), each in a random key.
 */
export function EarQuiz({ block, onResult }: { block: EarQuizBlock; onResult: (passed: boolean) => void }) {
    const t = useTranslations('Theory.ear');
    const rounds = block.rounds ?? 8;
    const labels = optionLabels(block);
    const [questions, setQuestions] = useState<Question[] | null>(null);
    const [index, setIndex] = useState(0);
    const [picked, setPicked] = useState<number | null>(null);
    const [right, setRight] = useState(0);

    const start = () => {
        const qs = makeQuestions(block, rounds);
        setQuestions(qs);
        setIndex(0);
        setPicked(null);
        setRight(0);
        onResult(false);
        play(qs[0].sound);
    };

    const choose = (option: number) => {
        if (!questions || picked !== null) return;
        setPicked(option);
        const ok = option === questions[index].answer;
        const total = right + (ok ? 1 : 0);
        if (ok) setRight(total);
        if (index === questions.length - 1) onResult(total / questions.length >= 0.8);
    };

    const next = () => {
        if (!questions) return;
        setIndex(index + 1);
        setPicked(null);
        play(questions[index + 1].sound);
    };

    const finished = !!questions && index === questions.length - 1 && picked !== null;
    const q = questions?.[index];

    return (
        <section className={styles.ear}>
            <header className={styles.earHead}>
                <h3 className={styles.drillTitle}>{block.title}</h3>
                {questions && <span className={styles.earCounter}>{t('question', { n: index + 1, total: questions.length })}</span>}
            </header>

            {!questions ? (
                <div className={styles.earStart}>
                    <p className={styles.earHint}>{t('hint')}</p>
                    <button type="button" className={styles.primary} onClick={start}>{t('start')}</button>
                </div>
            ) : (
                <>
                    <div className={styles.earBar}>
                        <button type="button" className={styles.secondary} onClick={() => q && play(q.sound)}>{t('replay')}</button>
                        {picked !== null && (
                            <span className={cx(styles.earFeedback, picked === q!.answer ? styles.earOk : styles.earKo)}>
                                {picked === q!.answer ? t('right') : t('wrong', { answer: labels[q!.answer] })}
                            </span>
                        )}
                    </div>
                    <div className={styles.earOptions}>
                        {labels.map((label, i) => (
                            <button key={i} type="button" onClick={() => choose(i)} disabled={picked !== null}
                                className={cx(styles.earOption,
                                    picked !== null && i === q!.answer && styles.earOptionRight,
                                    picked === i && i !== q!.answer && styles.earOptionWrong)}>
                                {label}
                            </button>
                        ))}
                    </div>
                    <div className={styles.earBar}>
                        {finished ? (
                            <>
                                <span className={cx(styles.earFeedback, right / questions.length >= 0.8 ? styles.earOk : styles.earKo)}>
                                    {t('score', { score: right, total: questions.length })} · {right / questions.length >= 0.8 ? t('passed') : t('failed')}
                                </span>
                                <button type="button" className={styles.secondary} onClick={start}>{t('again')}</button>
                            </>
                        ) : picked !== null && (
                            <button type="button" className={styles.primary} onClick={next}>{t('next')}</button>
                        )}
                    </div>
                </>
            )}
        </section>
    );
}
