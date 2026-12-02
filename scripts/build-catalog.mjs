// Builds the catalog scores in content/catalog/<collection>/ into Guitar Pro files.
//
//   node scripts/build-catalog.mjs            build and check every exercise → content/catalog/.build/<slug>.gp
//   node scripts/build-catalog.mjs --upload   also upload them to Supabase and create/update their catalog rows
//   node scripts/build-catalog.mjs --only ap-03-pentatonic-2nps   just one exercise (any mode)
//
// Each collection has a collection.json (texts, difficulty, tempos, taxonomy) and one alphaTex file
// per exercise with only the music: the script adds the tempo (the exercise's starting BPM), the
// track, the instrument and the pick strokes, so the .tex files stay short and easy to review.
//
// Pick strokes follow the hand's motion, not the note count: on a "16" grid every sixteenth-note
// slot alternates down/up from the bar's first beat, so a note on a beat is always a downstroke and
// a rest keeps the hand moving. "8t" does the same on eighth-note triplets (strokes flip each beat).
// "down" makes every picked note a downstroke (metal riffs); "free" writes none (licks with mixed
// figures). Notes the pick doesn't play (hammer-on/pull-off, legato slide, tie) never get one.
//
// Checks: every bar adds up to its time signature, frets 0–24, strings 1–6, notes on the grid,
// and the exported file reads back with the same bars, notes and strokes.
//
// Upload (needs SUPABASE_SERVICE_ROLE_KEY in .env.local): the file goes to the public
// `system-library` bucket as catalog/<slug>.gp (overwritten) and the row in `exercises` is matched
// by slug: updated if it exists, inserted as a catalog score (user_id null) if not.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as at from '@coderline/alphatab';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG_DIR = path.join(ROOT_DIR, 'content', 'catalog');
const BUILD_DIR = path.join(CATALOG_DIR, '.build');
const BUCKET = 'system-library';

const QUARTER = 960; // alphaTab ticks per quarter note
/** Stroke grid in ticks. "down" = every picked note a downstroke (checked on sixteenths); "free" = no strokes. */
const GRIDS = { '16': QUARTER / 4, '8': QUARTER / 2, '8t': QUARTER / 3, 'down': QUARTER / 4, 'free': null };
const AREAS = ['technique', 'rhythm', 'theory', 'ear', 'creativity', 'repertoire'];
const FORMATS = ['exercise', 'study', 'warmup', 'lick', 'riff', 'solo', 'song'];
// lib/taxonomy.ts TECHNIQUE_GROUPS, flattened.
const TECHNIQUES = [
    'alternate_picking', 'downpicking', 'economy_picking', 'sweep_picking', 'hybrid_picking', 'tremolo_picking',
    'string_skipping', 'palm_muting', 'legato', 'tapping', 'bending', 'vibrato', 'slides', 'stretches',
    'synchronization', 'position_shifts',
];

const args = process.argv.slice(2);
const upload = args.includes('--upload');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;

const settings = new at.Settings();

const diagnostics = e => {
    for (let x = e; x; x = x.cause) {
        const items = ['lexerDiagnostics', 'parserDiagnostics', 'semanticDiagnostics'].flatMap(k => x[k]?.items ?? []);
        if (items.length) return items.map(i => `${i.message.slice(0, 160)} (línea ${i.start?.line}, col ${i.start?.col})`).join('\n    ');
    }
    return e.message;
};

/** The .tex body without // comments (alphaTex comment support varies between versions). */
const stripComments = tex => tex.split('\n').map(l => l.replace(/\/\/.*$/, '')).join('\n').trim();

function loadCollections() {
    return readdirSync(CATALOG_DIR, { withFileTypes: true })
        .filter(d => d.isDirectory() && !d.name.startsWith('.'))
        .map(d => {
            const dir = path.join(CATALOG_DIR, d.name);
            const file = path.join(dir, 'collection.json');
            if (!existsSync(file)) return null;
            return { dir, ...JSON.parse(readFileSync(file, 'utf8')) };
        })
        .filter(Boolean);
}

function checkMeta(c, ex) {
    const errors = [];
    if (!AREAS.includes(c.area)) errors.push(`área desconocida "${c.area}"`);
    if (!FORMATS.includes(ex.format)) errors.push(`formato desconocido "${ex.format}"`);
    for (const tq of ex.techniques ?? []) if (!TECHNIQUES.includes(tq)) errors.push(`técnica desconocida "${tq}"`);
    if (!(ex.grid in GRIDS)) errors.push(`rejilla desconocida "${ex.grid}" (usa ${Object.keys(GRIDS).join(', ')})`);
    if (!(ex.difficulty >= 1 && ex.difficulty <= 5)) errors.push('dificultad fuera de 1–5');
    if (!(ex.bpm?.start >= 30 && ex.bpm.goal <= 300 && ex.bpm.start < ex.bpm.goal)) errors.push('BPM inicial/objetivo no válidos');
    for (const lang of ['es', 'en']) {
        if (!ex.title?.[lang]) errors.push(`falta el título en ${lang}`);
        if (!ex.notes?.[lang]) errors.push(`faltan las notas en ${lang}`);
    }
    return errors;
}

/** Every beat with its absolute start tick, in playing order. */
function* beats(score) {
    const staff = score.tracks[0].staves[0];
    for (const bar of staff.bars) {
        const start = score.masterBars[bar.index].start;
        for (const beat of bar.voices[0].beats) yield { bar, beat, tick: start + beat.playbackStart };
    }
}

function build(c, ex) {
    const body = stripComments(readFileSync(path.join(c.dir, ex.file), 'utf8'));
    const tex = `\\tempo ${ex.bpm.start}\n.\n\\track "Guitar"\n\\staff {score tabs}\n${body}`;

    const importer = new at.importer.AlphaTexImporter();
    importer.initFromString(tex, settings);
    let score;
    try { score = importer.readScore(); } catch (e) { throw new Error(`alphaTex no válido:\n    ${diagnostics(e)}`); }

    const errors = [];
    const track = score.tracks[0];
    track.playbackInfo.program = ex.program ?? 27;

    // Bars must be full: alphaTab accepts a short or long bar and just plays it that way.
    for (const bar of track.staves[0].bars) {
        const mb = score.masterBars[bar.index];
        const beatsOfBar = bar.voices[0].beats;
        const last = beatsOfBar[beatsOfBar.length - 1];
        const length = last.playbackStart + last.playbackDuration;
        const expected = mb.calculateDuration();
        if (length !== expected) {
            errors.push(`compás ${bar.index + 1}: dura ${length / QUARTER} negras y el compás pide ${expected / QUARTER}`);
        }
    }

    // Pick strokes from the grid position, plus range checks.
    const grid = GRIDS[ex.grid];
    let notes = 0;
    const strokes = [];
    for (const { bar, beat, tick } of beats(score)) {
        if (beat.isRest || beat.notes.length === 0) continue;
        for (const n of beat.notes) {
            notes++;
            if (n.fret < 0 || n.fret > 24) errors.push(`compás ${bar.index + 1}: traste ${n.fret} fuera de rango`);
            if (n.string < 1 || n.string > 6) errors.push(`compás ${bar.index + 1}: cuerda ${n.string} fuera de rango`);
        }
        // Every beat with notes is compared after the export, stroked or not.
        strokes.push(beat);
        if (grid === null) continue; // "free": licks with mixed figures, no strokes written
        // Notes the pick doesn't play (hammer-on/pull-off, legato slide, tie) get no stroke.
        if (beat.notes.every(n => n.isHammerPullDestination || n.isTieDestination || n.slideOrigin?.slideOutType === at.model.SlideOutType.Legato)) continue;
        if (ex.grid !== 'down' && tick % grid !== 0) errors.push(`compás ${bar.index + 1}: una nota cae fuera de la rejilla "${ex.grid}"`);
        beat.pickStroke = ex.grid === 'down' || Math.round(tick / grid) % 2 === 0 ? at.model.PickStroke.Down : at.model.PickStroke.Up;
    }

    const bytes = new at.exporter.Gp7Exporter().export(score, settings);

    // Read it back: what the app will load.
    const back = at.importer.ScoreLoader.loadScoreFromBytes(bytes, settings);
    const backStrokes = [];
    let backNotes = 0;
    for (const { beat } of beats(back)) {
        if (beat.isRest || beat.notes.length === 0) continue;
        backNotes += beat.notes.length;
        backStrokes.push(beat.pickStroke);
    }
    if (back.masterBars.length !== score.masterBars.length) errors.push('el .gp exportado no tiene los mismos compases');
    if (backNotes !== notes) errors.push('el .gp exportado no tiene las mismas notas');
    if (backStrokes.join() !== strokes.map(b => b.pickStroke).join()) errors.push('el .gp exportado perdió el plumeado');
    if (back.tempo !== ex.bpm.start) errors.push(`el .gp exportado tiene tempo ${back.tempo}`);

    const beatsTotal = score.masterBars.reduce((s, mb) => s + mb.calculateDuration(), 0) / QUARTER;
    const notesPerBeat = notes / beatsTotal;
    return {
        bytes, errors,
        bars: score.masterBars.length,
        notes,
        seconds: beatsTotal * 60 / ex.bpm.start,
        nps: [ex.bpm.start, ex.bpm.goal].map(bpm => notesPerBeat * bpm / 60),
    };
}

function readEnv() {
    const file = path.join(ROOT_DIR, '.env.local');
    const env = {};
    for (const line of readFileSync(file, 'utf8').split('\n')) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
    return env;
}

async function uploadExercise(env, c, ex, bytes) {
    const base = env.NEXT_PUBLIC_SUPABASE_URL;
    const key = env.SUPABASE_SERVICE_ROLE_KEY;
    const auth = { apikey: key, Authorization: `Bearer ${key}` };
    const objectPath = `catalog/${ex.slug}.gp`;

    const put = await fetch(`${base}/storage/v1/object/${BUCKET}/${objectPath}`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' },
        body: bytes,
    });
    if (!put.ok) throw new Error(`subida del archivo: ${put.status} ${await put.text()}`);

    const row = {
        user_id: null,
        is_system: true,
        kind: 'score',
        slug: ex.slug,
        title: ex.title.es,
        notes: ex.notes.es,
        translations: { es: { title: ex.title.es, notes: ex.notes.es }, en: { title: ex.title.en, notes: ex.notes.en } },
        // The version busts the browser/CDN cache of the public URL when a file is rebuilt.
        file_url: `${base}/storage/v1/object/public/${BUCKET}/${objectPath}?v=${Date.now()}`,
        // The app stores every Guitar Pro score as 'gp5' (exercises_file_type_check); the real format is in the URL.
        file_type: 'gp5',
        area: c.area,
        techniques: ex.techniques,
        format: ex.format,
        difficulty: ex.difficulty,
        bpm_suggested: ex.bpm.start,
        bpm_goal: ex.bpm.goal,
        has_bpm: true,
    };

    const rest = `${base}/rest/v1/exercises`;
    const json = { ...auth, 'Content-Type': 'application/json', Prefer: 'return=representation' };
    const found = await fetch(`${rest}?slug=eq.${encodeURIComponent(ex.slug)}&select=id,user_id`, { headers: auth });
    if (!found.ok) throw new Error(`búsqueda por slug: ${found.status} ${await found.text()}`);
    const [existing] = await found.json();
    if (existing && existing.user_id !== null) throw new Error(`el slug "${ex.slug}" ya lo usa un ejercicio de un usuario`);

    const res = existing
        ? await fetch(`${rest}?id=eq.${existing.id}`, { method: 'PATCH', headers: json, body: JSON.stringify(row) })
        : await fetch(rest, { method: 'POST', headers: json, body: JSON.stringify(row) });
    if (!res.ok) throw new Error(`guardar la fila: ${res.status} ${await res.text()}`);
    return existing ? 'actualizado' : 'creado';
}

const collections = loadCollections();

// What the app needs to show the collections (lib/collections.ts): texts and the exercises in
// order. Everything else (file, tempos, translations) comes from the catalog rows, by slug.
const COLLECTIONS_INDEX = path.join(ROOT_DIR, 'lib', 'catalog', 'collections.json');
mkdirSync(path.dirname(COLLECTIONS_INDEX), { recursive: true });
const byOrder = [...collections].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
writeFileSync(COLLECTIONS_INDEX, JSON.stringify(byOrder.map(c => ({
    slug: c.slug,
    area: c.area,
    title: c.title,
    description: c.description,
    exercises: c.exercises.map(ex => ex.slug),
})), null, 2) + '\n');

const env = upload ? readEnv() : null;
if (upload && (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY)) {
    console.error('Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local');
    process.exit(1);
}
mkdirSync(BUILD_DIR, { recursive: true });

let failed = 0;
const slugs = new Set();
for (const c of collections) {
    console.log(`\n${c.title.es} (${c.slug}, ${c.area})`);
    for (const ex of c.exercises) {
        if (only && ex.slug !== only) continue;
        const problems = checkMeta(c, ex);
        if (slugs.has(ex.slug)) problems.push('slug repetido');
        slugs.add(ex.slug);
        let result = null;
        if (problems.length === 0) {
            try { result = build(c, ex); problems.push(...result.errors); } catch (e) { problems.push(e.message); }
        }
        if (problems.length) {
            failed++;
            console.log(`  ✗ ${ex.slug}\n    ${problems.join('\n    ')}`);
            continue;
        }
        writeFileSync(path.join(BUILD_DIR, `${ex.slug}.gp`), result.bytes);
        const line = `  ✓ ${ex.slug.padEnd(28)} dif ${ex.difficulty} · ${ex.bpm.start}→${ex.bpm.goal} BPM · ${result.bars} compases · ${result.notes} notas · ${Math.round(result.seconds)} s · ${result.nps.map(n => n.toFixed(1)).join('→')} notas/s`;
        if (!upload) { console.log(line); continue; }
        try { console.log(`${line} · ${await uploadExercise(env, c, ex, result.bytes)}`); } catch (e) { failed++; console.log(`${line}\n    ✗ ${e.message}`); }
    }
}
console.log(failed ? `\n${failed} con problemas.` : `\nTodo bien. Archivos en ${path.relative(ROOT_DIR, BUILD_DIR)}${upload ? ' y subidos.' : ' (sin subir: usa --upload).'}`);
process.exit(failed ? 1 : 0);
