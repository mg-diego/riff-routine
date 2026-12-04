/**
 * Theory course content format. A level has lessons; a lesson is a list of
 * blocks rendered by components/theory/LessonBlocks. Text supports **bold**.
 *
 * Content lives in lib/theory/content/* (Spanish first). Pitches use
 * scientific notation ("C4", "F#4"); interval codes use the course notation
 * (see lib/theory/notes.ts).
 */
import type { ChordType, ScaleName } from './notes';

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
    /** The same root with several scales/modes, each played up and down over a drone. */
    | { type: 'scaleListen'; root: string; items: { scale: ScaleName; label?: string }[]; caption?: string }
    /**
     * Rhythm on a one-line staff. `notes`: space-separated tokens — w h q e s
     * (whole…16th), te (triplet 8th), "." dotted, "r" prefix = rest, "_" suffix
     * = tied to the next note, "|" = bar line. Played with a click count-in.
     */
    | { type: 'rhythm'; notes: string; time?: '4/4' | '3/4' | '2/4' | '6/8'; bpm?: number; count?: boolean; swing?: boolean; caption?: string }
    /**
     * Chord diagrams. With `rootString` (+ optional `near` fret) the fingering
     * comes from the chords panel database; `frets` (6th → 1st string) is then
     * only the fallback. Without `rootString`, `frets` is drawn as written
     * (specific shapes the database doesn't have: 3-string triads, shells, drop 2).
     */
    | { type: 'chords'; items: { name: string; root: string; chord: ChordType; frets?: (number | null)[]; rootString?: 4 | 5 | 6; near?: number }[]; caption?: string }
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
    /** Rough reading time. */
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
