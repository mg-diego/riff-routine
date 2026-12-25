// The score file of an exercise of the user's own: what is accepted, what it is called and where it is stored.

import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

const SCORE_EXTENSIONS = ['gp', 'gp3', 'gp4', 'gp5', 'gpx'];
export const MAX_PDF_SIZE = 5 * 1024 * 1024;

const extensionOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');

/** What a picked file is, or why it can't be used. */
export function checkScoreFile(file: Pick<File, 'name' | 'size'>): 'score' | 'pdf' | 'invalidFormat' | 'invalidSize' {
    const ext = extensionOf(file.name);
    if (SCORE_EXTENSIONS.includes(ext)) return 'score';
    if (ext !== 'pdf') return 'invalidFormat';
    return file.size > MAX_PDF_SIZE ? 'invalidSize' : 'pdf';
}

/** `file_type` as stored: every Guitar Pro version is 'gp5'. */
export const fileTypeOf = (file: Pick<File, 'name'>) => (extensionOf(file.name) === 'pdf' ? 'pdf' : 'gp5');

/** A readable name from the file's: "luces-de-la_autopista.gp5" → "Luces de la autopista". */
export function nameFromFile(fileName: string): string {
    const name = fileName.replace(/\.[^/.]+$/, '').replace(/_+/g, ' ').replace(/(\S)-(?=\S)/g, '$1 ').replace(/\s+/g, ' ').trim();
    return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Where to start working towards a goal tempo: around 70 % of it, in steps of 5. */
export const startBpmFor = (goal: number) => Math.min(goal, Math.max(30, Math.round((goal * 0.7) / 5) * 5));

/** Uploads a score to the user's folder and returns its columns. */
export async function uploadScoreFile(user: User, file: File): Promise<{ file_url: string; file_type: string }> {
    const path = `${user.id}/${crypto.randomUUID()}.${extensionOf(file.name)}`;
    const { error } = await supabase.storage.from('guitar_tabs').upload(path, file);
    if (error) throw error;
    const { data: { publicUrl } } = supabase.storage.from('guitar_tabs').getPublicUrl(path);
    return { file_url: publicUrl, file_type: fileTypeOf(file) };
}
