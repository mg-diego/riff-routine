/**
 * Theory course content format. A level has lessons; a lesson is a list of
 * blocks rendered by components/theory/LessonBlocks. Text supports **bold**.
 *
 * Content lives in lib/theory/content/* (Spanish first). Pitches use
 * scientific notation ("C4", "F#4"); interval codes use the course notation
 * (see lib/theory/notes.ts).
 */
import type { ChordType, IntervalCode, ScaleName } from './notes';

export type Block =
    | { type: 'heading'; text: string }
    | { type: 'text'; text: string }
    /** tip = "un dato interesante", rule = a rule to remember, guitar = how it applies on the guitar. */
    | { type: 'callout'; tone: 'tip' | 'rule' | 'guitar'; title?: string; text: string }
    | { type: 'list'; ordered?: boolean; items: string[] }
    | { type: 'table'; headers: string[]; rows: string[][]; caption?: string }
    /** A row of note names; `steps` labels the gap after each note (e.g. "T", "S"). */
    | { type: 'noteRow'; notes: string[]; steps?: string[]; highlight?: number[]; caption?: string }
    /**
     * Notes on a staff. Each group is drawn at one horizontal position (several
     * pitches = played together). Groups can be separated with `bar: true`.
     */
    | {
        type: 'staff';
        clef?: 'treble' | 'bass';
        groups: { pitches: string[]; label?: string; bar?: boolean }[];
        caption?: string;
        /** Adds a play button; melodic plays groups one after another. */
        playable?: boolean;
    }
    /**
     * Play buttons for short examples. Items play melodically unless `harmonic`;
     * `both: true` on the block plays each item melodically and then together.
     */
    | { type: 'listen'; items: { label: string; pitches: string[]; harmonic?: boolean }[]; caption?: string; both?: boolean }
    /** Interval drills, corrected by the interval engine. */
    | { type: 'intervalDrill'; mode: 'findNote'; title: string; items: { root: string; interval: IntervalCode }[] }
    | { type: 'intervalDrill'; mode: 'nameInterval'; title: string; items: { root: string; note: string }[] }
    /** Write every note of a chord (order doesn't matter). */
    | { type: 'intervalDrill'; mode: 'buildChord'; title: string; items: { root: string; chord: ChordType }[] }
    /** Note `number` steps above `note` inside the major key of `key` (harmonized scales). */
    | { type: 'intervalDrill'; mode: 'diatonic'; title: string; items: { key: string; note: string; number: number }[] }
    /**
     * Guitar chord diagrams. `frets` go from the 6th (low E) to the 1st string;
     * null = muted, 0 = open. Dots are labelled with their chord tone (T, 3, 5, 7…).
     */
    | { type: 'chords'; items: { name: string; root: string; chord: ChordType; frets: (number | null)[] }[]; caption?: string }
    /** Write the notes of a scale (order doesn't matter). */
    | { type: 'intervalDrill'; mode: 'buildScale'; title: string; items: { root: string; scale: ScaleName }[] }
    /** Type the chord built on a degree of a key ("Dm7"); harmonic field of `scale` (major by default). */
    | { type: 'intervalDrill'; mode: 'degreeChord'; title: string; items: { key: string; degree: number; scale?: ScaleName; triad?: boolean }[] }
    /** Analyse each chord of a progression in a major key (degree, V/X or susV/X), corrected by the engine. */
    | { type: 'intervalDrill'; mode: 'analysis'; title: string; items: { key: string; chords: string[] }[] }
    /**
     * Neck windows with a scale or arpeggio marked by degree (computed by the
     * engine). `from` is the first fret shown; `span` the number of frets (5).
     */
    | { type: 'fretboard'; items: { title?: string; root: string; scale?: ScaleName; chord?: ChordType; from: number; span?: number }[]; caption?: string }
    /**
     * Chord progression in bars. `c` is the chord symbol (an array = several
     * chords in one bar), `d` the degree/function shown above it.
     */
    | { type: 'progression'; sections: { label?: string; bars: { c: string | string[]; d?: string | string[] }[] }[]; caption?: string; playable?: boolean }
    /** Link to practise the lesson with a tool of the app. */
    | { type: 'practice'; text: string; href: string; cta: string };


export interface Lesson {
    /** Stable id, used for progress: "1-intervals". */
    id: string;
    title: string;
    summary: string;
    /** Rough reading + exercise time. */
    minutes: number;
    blocks: Block[];
}

export interface Level {
    number: number;
    title: string;
    summary: string;
    /** Topics shown on the map before the level is written. */
    topics: string[];
    lessons: Lesson[];
}
