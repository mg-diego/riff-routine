export interface Exercise {
  id: string;
  user_id: string | null;
  title: string;
  file_url: string | null;
  file_type: string | null;
  /** Legacy free-form tags ("Legato, Alternate Picking"); superseded by area/techniques/format (lib/taxonomy.ts). */
  technique: string | null;
  /** Taxonomy (supabase/migrations/20261128_exercise_taxonomy.sql); read via getClassification() for a fallback. */
  area?: string | null;
  techniques?: string[] | null;
  format?: string | null;
  bpm_suggested: number | null;
  bpm_goal: number | null;
  difficulty: number;
  notes: string | null;
  created_at: string;
  has_bpm?: boolean;
  /** Catalog row (user_id is null). Kept for older queries; prefer isCatalog() from lib/library.ts. */
  is_system: boolean;
  /** Catalog rows: stable id. Tools use the player mode name ("scales"), see lib/practiceModes.ts. */
  slug?: string | null;
  /** 'score' is practised with a score or metronome; 'tool' opens a player mode. */
  kind?: ExerciseKind;
  /** Catalog rows: text per locale. Read through useTranslatedExercise(). */
  translations?: ExerciseTranslations | null;
  /** Own exercise duplicated from another one (usually a catalog score). */
  source_id?: string | null;
  /** Album cover (lib/covers.ts): null = not looked up, '' = none. Undefined before the migration. */
  cover_url?: string | null;
}

export type ExerciseKind = 'score' | 'tool';
export type ExerciseTranslations = Record<string, { title?: string; notes?: string }>;

/** A row of the `library_exercises` view: own exercises and saved catalog scores. */
export interface LibraryExercise extends Exercise {
  is_catalog: boolean;
  added_at: string;
}

export interface Routine {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  created_at: string;
}

export interface RoutineExercise {
  id: string;
  routine_id: string;
  exercise_id: string;
  target_bpm: number | null;
  order_index: number;
  target_duration_seconds: number | null;
}

export interface ChordDefinition {
  note: string;
  type: string;
}

export interface BackingTrack {
  id: string;
  user_id: string | null;
  title: string;
  youtube_url: string;
  tonality_note: string | null;
  tonality_type: string | null;
  chords: ChordDefinition[];
  bpm: number | null;
}