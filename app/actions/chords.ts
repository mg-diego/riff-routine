"use server";

import { promises as fs } from 'fs';
import path from 'path';
import { parseChord } from '@/lib/chordSymbols';
import { generateVoicings } from '@/lib/chordGenerator';
import type { RawChordPosition } from '@/lib/chordVoicing';

type ChordDb = Record<string, RawChordPosition[]>;

let cachedChords: ChordDb | null = null;
let cachedOptions: Record<string, string[]> | null = null;

const ROOTS = ["C#", "Db", "D#", "Eb", "F#", "Gb", "G#", "Ab", "A#", "Bb", "C", "D", "E", "F", "G", "A", "B"];

async function loadDb(): Promise<ChordDb> {
  if (!cachedChords) {
    const filePath = path.join(process.cwd(), 'data', 'chords.json');
    const fileContent = await fs.readFile(filePath, 'utf8');
    cachedChords = JSON.parse(fileContent) as ChordDb;
  }
  return cachedChords;
}

export async function getChordOptions() {
  if (cachedOptions) return cachedOptions;

  const db = await loadDb();
  const rawKeys = Object.keys(db);
  
  const optionsMap: Record<string, string[]> = {};

  rawKeys.forEach(key => {
    const root = ROOTS.find(r => key.startsWith(r));
    if (root) {
      if (!optionsMap[root]) optionsMap[root] = [];
      const suffix = key.slice(root.length) || "major";
      optionsMap[root].push(suffix);
    }
  });

  const sortedMap: Record<string, string[]> = {};
  ROOTS.forEach(r => {
    if (optionsMap[r]) {
      sortedMap[r] = optionsMap[r].sort();
    }
  });

  cachedOptions = sortedMap;
  return cachedOptions;
}

export async function getChordData(rootNote: string, suffix: string) {
  const db = await loadDb();
  const queryKey = suffix === "major" ? rootNote : `${rootNote}${suffix}`;
  const chordPositions = db[queryKey];

  if (chordPositions) return { positions: chordPositions, generated: false };

  // Not in the database (Bb7#11, Cm7b9…): work the positions out from the chord's notes.
  const parsed = parseChord(queryKey);
  if (!parsed) return null;
  const positions = generateVoicings(parsed.rootPc, parsed.bassPc, parsed.tones);
  return positions.length ? { positions, generated: true } : null;
}