// Chords of the official backing tracks against the video's time (backing_tracks.form, lib/trackForm.ts).
//
//   npm run tracks -- import <chords.json> --track <uuid> --meter 12/8   chord export → content/backing-tracks/<uuid>.json
//   npm run tracks -- check                                               validate every content/backing-tracks/*.json
//   npm run tracks -- upload [--dry-run]                                  write form, chords and bpm to the tracks' rows
//
// import options: --min-beats N (shortest chord kept, in beats; default half a bar, a whole bar in 3/4 and 6/8),
// --pulses N (pulses of the export per bar, when the guess is wrong), --no-loop (keep the whole sequence),
// --force (overwrite an existing file: it may hold hand fixes).
//
// The export is a list of pulses "beat;chord;start;end" (chord in Harte notation: C:min, G:7, C:maj/3, N =
// no chord). The import:
//   1. fits a straight line to the pulse times: the tempo, and whether it holds (a click track) or drifts
//      (a live recording: then every bar keeps its own start second);
//   2. drops chords shorter than --min-beats into a neighbour (detection noise: a G between two G7s) and
//      snaps the changes to the beat;
//   3. puts the bar lines where most changes fall, and cuts the silence before and after;
//   4. looks for the shortest bar loop that the sequence repeats (allowing an intro and an outro) and
//      writes each loop bar by majority vote across the passes, so one mis-detected bar doesn't survive;
//      without a loop the whole sequence is one section.
// It prints a report (tempo, bar 1, the form as a bar grid, the noise it removed, the bars where a pass
// differs from the loop) to check by ear. The JSON is the curated source: fix it by hand if needed.
//
// Upload needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (environment or .env.local). It only
// touches official tracks (user_id null) whose video matches the file, and only writes what changed.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TRACKS_DIR = path.join(ROOT_DIR, 'content', 'backing-tracks');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_CHORD = 'N';

// Harte qualities → the chord types of lib/improv.ts (SUFFIX_INTERVALS).
const QUALITIES = {
    maj: 'major', min: 'm', '5': '5', '1': '5', dim: 'dim', aug: 'aug', sus2: 'sus2', sus4: 'sus4',
    '7': '7', maj7: 'maj7', min7: 'm7', minmaj7: 'mmaj7', dim7: 'dim7', hdim7: 'm7b5', aug7: 'aug7',
    '6': '6', maj6: '6', min6: 'm6', '9': '9', maj9: 'maj9', min9: 'm9', add9: 'add9',
    '11': '11', min11: 'm11', '13': '13', maj13: 'maj13', min13: 'm13', '7sus4': '7sus4', '7b9': '7b9', '7#9': '7#9',
};
const KNOWN_TYPES = new Set(Object.values(QUALITIES));
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const pitchOf = note => { const i = SHARPS.indexOf(note); return i >= 0 ? i : FLATS.indexOf(note); };
const DEGREES = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 9: 2, 11: 5, 13: 9 };

// ── Helpers ──────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const flag = name => args.includes(name);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const round = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
const fmt = (x, d = 2) => x.toFixed(d).replace('.', ',');
const fail = msg => { console.error(`✗ ${msg}`); process.exit(1); };

/** Compound meters (6/8, 9/8, 12/8) count dotted quarters (same rule as lib/trackForm.ts). */
function beatsPerBar(meter) {
    const [num, den] = meter.split('/').map(Number);
    return den === 8 && num % 3 === 0 && num > 3 ? num / 3 : num;
}

const chordName = c => {
    if (c.note === NO_CHORD) return 'N.C.';
    const [quality, bass] = c.type.split('/');
    return `${c.note}${quality === 'major' || !quality ? '' : quality}${bass ? `/${bass}` : ''}`;
};

/** "C:min" → { note: 'C', type: 'm' }; "C:maj/3" → { note: 'C', type: 'major/E' }; null if unknown. */
function parseHarte(label) {
    if (label === 'N' || label === 'X') return { note: NO_CHORD, type: '' };
    const m = label.match(/^([A-G][#b]?)(?::([^/]+))?(?:\/(.+))?$/);
    if (!m) return null;
    const [, note, quality = 'maj', bassRaw] = m;
    const type = QUALITIES[quality];
    if (!type) return null;
    if (!bassRaw) return { note, type };
    let bass = bassRaw;
    const deg = bassRaw.match(/^([b#]*)(\d+)$/);
    if (deg) {
        if (DEGREES[deg[2]] === undefined) return null;
        const shift = [...deg[1]].reduce((s, ch) => s + (ch === '#' ? 1 : -1), 0);
        const names = note.includes('b') || note === 'F' ? FLATS : SHARPS;
        bass = names[(pitchOf(note) + DEGREES[deg[2]] + shift + 12) % 12];
    } else if (pitchOf(bass) < 0) return null;
    return { note, type: `${type}/${bass}` };
}

/** Least-squares line through (i, y[i]), refitted once without the outliers (a stretched first pulse). */
function fitLine(ys) {
    const fit = idx => {
        const n = idx.length;
        const mx = idx.reduce((s, i) => s + i, 0) / n;
        const my = idx.reduce((s, i) => s + ys[i], 0) / n;
        let sxy = 0, sxx = 0;
        for (const i of idx) { sxy += (i - mx) * (ys[i] - my); sxx += (i - mx) ** 2; }
        const slope = sxy / sxx;
        return { slope, intercept: my - slope * mx };
    };
    const all = ys.map((_, i) => i);
    let line = fit(all);
    const kept = all.filter(i => Math.abs(ys[i] - (line.intercept + line.slope * i)) < line.slope / 2);
    if (kept.length > ys.length / 2) line = fit(kept);
    const residuals = ys.map((y, i) => y - (line.intercept + line.slope * i));
    const inliers = kept.map(i => Math.abs(residuals[i]));
    return { ...line, maxResidual: Math.max(...inliers), outliers: ys.length - kept.length };
}

// ── Import ───────────────────────────────────────────────────────────────────

function importExport(file, trackId, meter) {
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    if (typeof raw.chords !== 'string') fail('el fichero no tiene "chords" (texto "pulso;acorde;inicio;fin" por línea)');
    const rows = raw.chords.trim().split('\n').map(line => {
        const [beat, label, start, end] = line.split(';');
        return { beat: Number(beat), label, start: Number(start), end: Number(end) };
    });

    // Chord names.
    const unknown = new Map();
    const chordOf = new Map();
    for (const r of rows) {
        if (chordOf.has(r.label)) continue;
        const c = parseHarte(r.label);
        if (c) chordOf.set(r.label, c); else unknown.set(r.label, (unknown.get(r.label) ?? 0) + 1);
    }
    if (unknown.size) fail(`acordes que no sé traducir: ${[...unknown.keys()].join(', ')} (añádelos a QUALITIES)`);
    const key = c => `${c.note}:${c.type}`;
    const labels = rows.map(r => key(chordOf.get(r.label)));
    const chordByKey = new Map([...chordOf.values()].map(c => [key(c), c]));

    // Pulses per bar.
    const exportBar = raw.barLength ?? raw.chordInfo?.barLength ?? 4;
    const [num, den] = meter.split('/').map(Number);
    if (!num || !den) fail(`compás no válido: ${meter}`);
    const beats = beatsPerBar(meter);
    const compound = beats !== num;
    const ppb = Number(option('--pulses')) || (compound ? (exportBar === 3 ? num : beats) : num);
    if (ppb % beats) fail(`${ppb} pulsos por compás no se reparten en ${beats} tiempos: usa --pulses`);
    const ppBeat = ppb / beats;

    // 1. Tempo.
    const line = fitLine(rows.map(r => r.start));
    const bpm = 60 / (line.slope * ppBeat);
    const steady = line.maxResidual < 0.12;
    const pulseTime = i => {
        if (steady || i < 0 || i >= rows.length) return line.intercept + line.slope * i;
        return rows[i].start;
    };

    // 2–3. Noise and bar lines, in two passes: a first clean-up finds where the bar lines fall (the beat
    // position where most changes land; ties: the export's own downbeats); the second one, knowing them,
    // drops each short chord into the neighbour that leaves the change on a bar line.
    const minBeats = Number(option('--min-beats')) || (beats >= 4 ? beats / 2 : beats);
    const minPulses = Math.max(1, Math.round(minBeats * ppBeat));
    const rawRuns = [];
    labels.forEach((l, i) => {
        const lastRun = rawRuns.at(-1);
        if (lastRun && lastRun.label === l) lastRun.len++; else rawRuns.push({ label: l, start: i, len: 1 });
    });
    const rootOf = l => l.split(':')[0];
    const mod = (a, m) => ((a % m) + m) % m;
    const denoise = barPhase => {
        let runs = rawRuns.map(r => ({ ...r }));
        const absorbed = [];
        // How well a change at pulse `at` sits: bar line, half bar, beat, nowhere.
        const fit = at => barPhase === null ? 0
            : mod(at - barPhase, ppb) === 0 ? 3
            : beats % 2 === 0 && mod(at - barPhase, ppb / 2) === 0 ? 2
            : mod(at - barPhase, ppBeat) === 0 ? 1 : 0;
        for (;;) {
            // The silence before the first chord and after the last one is never noise.
            const inner = runs.map((r, i) => ({ r, i })).filter(({ r, i }) =>
                r.len < minPulses && runs.length > 1 && !(r.label.startsWith(`${NO_CHORD}:`) && (i === 0 || i === runs.length - 1)));
            if (!inner.length) break;
            const { r, i } = inner.reduce((a, b) => (b.r.len < a.r.len ? b : a));
            const prev = runs[i - 1], next = runs[i + 1];
            const score = n => !n ? -1
                : (fit(n === prev ? r.start + r.len : r.start) * 100) + (rootOf(n.label) === rootOf(r.label) ? 10 : 0) + (n.len >= (n === prev ? next?.len ?? 0 : prev?.len ?? 0) ? 1 : 0);
            const into = score(prev) >= score(next) ? prev : next;
            absorbed.push({ time: pulseTime(r.start), from: r.label, to: into.label, beats: r.len / ppBeat });
            if (into === prev) prev.len += r.len; else { next.start = r.start; next.len += r.len; }
            runs.splice(i, 1);
            runs = runs.reduce((out, x) => {
                const lastRun = out.at(-1);
                if (lastRun && lastRun.label === x.label) lastRun.len += x.len; else out.push({ ...x });
                return out;
            }, []);
        }
        return { runs, absorbed };
    };
    const findPhase = runs => {
        const changes = runs.slice(1).map(r => r.start);
        let best = 0, bestScore = -1;
        for (let p = 0; p < ppb; p += ppBeat) {
            const onLine = changes.filter(c => mod(c - p, ppb) === 0).length;
            const downbeats = rows.filter((r, i) => r.beat === 1 && mod(i - p, ppb) === 0).length;
            const score = onLine * 1000 + downbeats;
            if (score > bestScore) { bestScore = score; best = p; }
        }
        return best;
    };
    const phase = findPhase(denoise(null).runs);
    const { runs, absorbed } = denoise(phase);

    // Snap every change to the nearest beat, then rebuild the pulse labels (padding the last bar).
    const snapped = runs.map(r => ({ ...r, start: phase + Math.round((r.start - phase) / ppBeat) * ppBeat }));
    const firstBarStart = phase - Math.ceil(phase / ppb) * ppb; // ≤ 0
    const lastPulse = rows.length - 1;
    const barCount = Math.ceil((lastPulse + 1 - firstBarStart) / ppb);
    const labelAt = i => {
        let l = snapped[0].label;
        for (const r of snapped) if (r.start <= i) l = r.label; else break;
        return l;
    };
    const bars = Array.from({ length: barCount }, (_, b) => {
        const start = firstBarStart + b * ppb;
        const spans = [];
        for (let i = start; i < start + ppb; i++) {
            const l = i < 0 ? `${NO_CHORD}:` : labelAt(Math.min(i, lastPulse));
            const last = spans.at(-1);
            if (last && last[0] === l) last[1]++; else spans.push([l, 1]);
        }
        return { start, spans, token: spans.map(([l, n]) => `${l}*${n}`).join('|') };
    });
    const isSilent = b => b.spans.length === 1 && b.spans[0][0] === `${NO_CHORD}:`;
    const first = bars.findIndex(b => !isSilent(b));
    const last = bars.length - 1 - [...bars].reverse().findIndex(b => !isSilent(b));
    if (first < 0) fail('no hay ningún acorde');
    // Silence at the end of the last bar is the video ending, not a break: the last chord holds.
    const lastBar = bars[last];
    if (lastBar.spans.length > 1 && lastBar.spans.at(-1)[0] === `${NO_CHORD}:`) {
        const tailSilence = lastBar.spans.pop();
        lastBar.spans.at(-1)[1] += tailSilence[1];
        lastBar.token = lastBar.spans.map(([l, n]) => `${l}*${n}`).join('|');
    }
    const music = bars.slice(first, last + 1);
    const tokens = music.map(b => b.token);

    // 4. Loop.
    const n = tokens.length;
    let loop = null;
    if (!flag('--no-loop')) {
        for (let P = 1; P <= Math.floor(n / 2) && !loop; P++) {
            for (let s = 0; s <= Math.min(16, n - 2 * P); s++) {
                const reps = Math.floor((n - s) / P);
                const majority = Array.from({ length: P }, (_, j) => {
                    const counts = new Map();
                    for (let r = 0; r < reps; r++) { const t = tokens[s + r * P + j]; counts.set(t, (counts.get(t) ?? 0) + 1); }
                    return [...counts].sort((a, b) => b[1] - a[1])[0][0];
                });
                let agree = 0;
                for (let r = 0; r < reps; r++) for (let j = 0; j < P; j++) if (tokens[s + r * P + j] === majority[j]) agree++;
                const ratio = agree / (reps * P);
                // Ties (a loop can start at any of its rotations): the start on a 4-bar phrase, then the earliest.
                const better = !loop || ratio > loop.ratio + 0.01 || (ratio > loop.ratio - 0.01 && s % 4 === 0 && loop.s % 4 !== 0);
                if (ratio >= 0.85 && better) loop = { P, s, reps, majority, ratio };
            }
        }
    }

    const toChords = barTokens => {
        const out = [];
        for (const t of barTokens) for (const part of t.split('|')) {
            const [label, count] = part.split('*');
            const lastChord = out.at(-1);
            if (lastChord && lastChord.label === label) lastChord.pulses += Number(count);
            else out.push({ label, pulses: Number(count) });
        }
        return out.map(({ label, pulses }) => ({ ...chordByKey.get(label) ?? { note: NO_CHORD, type: '' }, bars: round(pulses / ppb) }));
    };

    const sections = {};
    const order = [];
    const deviations = [];
    if (loop) {
        if (loop.s > 0) { sections.intro = toChords(tokens.slice(0, loop.s)); order.push('intro'); }
        sections.A = toChords(loop.majority);
        for (let r = 0; r < loop.reps; r++) {
            order.push('A');
            for (let j = 0; j < loop.P; j++) {
                const t = tokens[loop.s + r * loop.P + j];
                if (t !== loop.majority[j]) deviations.push({ pass: r + 1, bar: j + 1, time: pulseTime(music[loop.s + r * loop.P + j].start), got: t, want: loop.majority[j] });
            }
        }
        const tail = tokens.slice(loop.s + loop.reps * loop.P);
        // A short tail is an ending; a long one is more music (a bridge, a last chorus): split it by hand if needed.
        const tailName = tail.length <= 4 ? 'outro' : 'B';
        if (tail.length) { sections[tailName] = toChords(tail); order.push(tailName); }
    } else {
        sections.A = toChords(tokens);
        order.push('A');
    }

    const offset = round(pulseTime(music[0].start), 2);
    const form = {
        version: 1,
        meter,
        bpm: round(bpm),
        offset,
        ...(steady ? {} : { barStarts: music.map(b => round(pulseTime(b.start), 2)) }),
        sections,
        order,
    };

    // Report.
    const tokenName = t => t.split('|').map(p => {
        const [label, count] = p.split('*');
        const c = chordByKey.get(label) ?? { note: NO_CHORD, type: '' };
        return t.includes('|') ? `${chordName(c)}(${fmt(Number(count) / ppBeat, 1).replace(',0', '')})` : chordName(c);
    }).join(' ');
    const grid = barTokens => {
        const lines = [];
        const perLine = beats >= 3 ? 4 : 8;
        for (let i = 0; i < barTokens.length; i += perLine) {
            lines.push(`   | ${barTokens.slice(i, i + perLine).map(t => tokenName(t).padEnd(8)).join('| ')}|`);
        }
        return lines.join('\n');
    };
    const unit = compound ? '♩.' : '♩';
    console.log(`\nTempo: ${fmt(form.bpm, 3)} ${unit} = ${fmt(60 / line.slope, 1)} pulsos/min (el fichero dice ${raw.derivedBpm ?? '?'}) · desviación máx. ${fmt(line.maxResidual)} s → ${steady ? 'tempo fijo (rejilla)' : 'tempo variable: se guarda el inicio de cada compás'}`);
    console.log(`Compás ${meter} · ${ppb} pulsos del fichero por compás · compás 1 en ${fmt(offset)} s · ${n} compases de música`);
    if (raw.derivedKey) console.log(`Tonalidad según Chordify: ${raw.derivedKey}`);
    console.log(loop
        ? `Forma: ${order.reduce((acc, id) => { const lastPart = acc.at(-1); if (lastPart && lastPart.id === id) lastPart.n++; else acc.push({ id, n: 1 }); return acc; }, []).map(p => (p.n > 1 ? `${p.id} ×${p.n}` : p.id)).join(' + ')} (bucle de ${loop.P} compases, coincidencia ${Math.round(loop.ratio * 100)} %)`
        : 'Forma: sin bucle claro, secuencia completa en A');
    for (const [id, chords] of Object.entries(sections)) {
        const ids = id === 'A' && loop ? loop.majority : id === 'intro' ? tokens.slice(0, loop.s) : id === 'outro' || id === 'B' ? tokens.slice(loop.s + loop.reps * loop.P) : tokens;
        console.log(`\n${id} (${chords.reduce((s, c) => s + c.bars, 0)} compases):\n${grid(ids)}`);
    }
    console.log(absorbed.length
        ? `\nRuido absorbido (< ${minBeats} tiempos):\n${absorbed.map(a => `   ${fmt(a.time)} s  ${chordName(chordByKey.get(a.from))} (${fmt(a.beats, 1)} t) → ${chordName(chordByKey.get(a.to))}`).join('\n')}`
        : '\nRuido absorbido: nada');
    if (loop) {
        console.log(deviations.length
            ? `\nPasadas que difieren del bucle (se guardó la mayoría):\n${deviations.map(d => `   vuelta ${d.pass}, compás ${d.bar} (${fmt(d.time)} s): ${tokenName(d.got)} en vez de ${tokenName(d.want)}`).join('\n')}`
            : '\nTodas las vueltas coinciden con el bucle.');
    }

    // Write.
    const out = path.join(TRACKS_DIR, `${trackId}.json`);
    if (existsSync(out) && !flag('--force')) {
        console.log(`\n${path.relative(ROOT_DIR, out)} ya existe (puede tener correcciones a mano): no lo toco. Usa --force para sobrescribir.`);
        return;
    }
    mkdirSync(TRACKS_DIR, { recursive: true });
    const video = typeof raw.pseudoId === 'string' && raw.pseudoId.startsWith('youtube:') ? raw.pseudoId.slice(8) : null;
    // One chord per line and the order on one line: easy to read and to fix by hand.
    const text = JSON.stringify({ video, form }, null, 2)
        .replace(/\{\s+"note": ("[^"]*"),\s+"type": ("[^"]*"),\s+"bars": ([\d.]+)\s+\}/g, '{ "note": $1, "type": $2, "bars": $3 }')
        .replace(/"(order|barStarts)": \[([^\]]*)\]/g, (_, k, list) => `"${k}": [${list.trim().split(/,\s*/).join(', ')}]`);
    writeFileSync(out, `${text}\n`);
    console.log(`\n→ ${path.relative(ROOT_DIR, out)}`);
}

// ── Check ────────────────────────────────────────────────────────────────────

function validate(file) {
    const errors = [];
    let doc;
    try { doc = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return { errors: [`JSON no válido: ${e.message}`] }; }
    const id = path.basename(file, '.json');
    if (!UUID.test(id)) errors.push('el nombre del fichero debe ser el id (uuid) del backing track');
    const f = doc.form;
    if (!f || f.version !== 1) return { errors: [...errors, 'falta "form" con version 1'] };
    if (!/^\d+\/(2|4|8|16)$/.test(f.meter ?? '')) errors.push(`compás no válido: ${f.meter}`);
    if (!(f.bpm > 20 && f.bpm < 400)) errors.push(`bpm fuera de rango: ${f.bpm}`);
    if (!(f.offset >= 0)) errors.push('offset debe ser ≥ 0');
    if (!Array.isArray(f.order) || !f.order.length) errors.push('order vacío');
    for (const s of f.order ?? []) if (!f.sections?.[s]) errors.push(`order usa la sección "${s}", que no existe`);
    let total = 0;
    for (const [name, chords] of Object.entries(f.sections ?? {})) {
        if (!Array.isArray(chords) || !chords.length) { errors.push(`sección "${name}" vacía`); continue; }
        for (const c of chords) {
            if (!(c.bars > 0)) errors.push(`${name}: duración no válida en ${chordName(c)}`);
            if (c.note === NO_CHORD) continue;
            if (pitchOf(c.note) < 0) errors.push(`${name}: nota no válida "${c.note}"`);
            const [quality, bass] = (c.type ?? '').split('/');
            if (!KNOWN_TYPES.has(quality)) errors.push(`${name}: tipo de acorde desconocido "${c.type}"`);
            if (bass !== undefined && pitchOf(bass) < 0) errors.push(`${name}: bajo no válido "${bass}"`);
        }
    }
    for (const s of f.order ?? []) total += (f.sections?.[s] ?? []).reduce((n, c) => n + c.bars, 0);
    if (f.barStarts) {
        if (Math.ceil(total) !== f.barStarts.length) errors.push(`barStarts tiene ${f.barStarts.length} compases y la forma ${total}`);
        if (f.barStarts.some((t, i) => i > 0 && t <= f.barStarts[i - 1])) errors.push('barStarts debe ir en aumento');
    }
    return { errors, doc, id, total };
}

function trackFiles() {
    if (!existsSync(TRACKS_DIR)) return [];
    return readdirSync(TRACKS_DIR).filter(f => f.endsWith('.json')).map(f => path.join(TRACKS_DIR, f));
}

// ── Upload ───────────────────────────────────────────────────────────────────

function readEnv() {
    const file = path.join(ROOT_DIR, '.env.local');
    const env = {};
    if (existsSync(file)) {
        for (const l of readFileSync(file, 'utf8').split('\n')) {
            const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
            if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
        }
    }
    for (const k of ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) if (process.env[k]) env[k] = process.env[k];
    return env;
}

const youtubeId = url => url?.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/)?.[1] ?? null;

/** Distinct chords in order of appearance, without breaks (lib/trackForm.ts formChords). */
function formChords(form) {
    const seen = new Set();
    const out = [];
    for (const id of form.order) for (const { note, type } of form.sections[id]) {
        const k = `${note}:${type}`;
        if (note === NO_CHORD || seen.has(k)) continue;
        seen.add(k);
        out.push({ note, type });
    }
    return out;
}

function sortKeys(v) {
    if (Array.isArray(v)) return v.map(sortKeys);
    if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])]));
    return v;
}

async function uploadAll(dryRun) {
    const env = readEnv();
    if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) fail('falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY (en el entorno o en .env.local)');
    const key = env.SUPABASE_SERVICE_ROLE_KEY;
    const auth = { apikey: key, Authorization: `Bearer ${key}` };
    const rest = `${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/backing_tracks`;
    let failed = 0;
    for (const file of trackFiles()) {
        const { errors, doc, id } = validate(file);
        const label = path.basename(file);
        if (errors.length) { failed++; console.log(`✗ ${label}: ${errors.join('; ')}`); continue; }
        try {
            const res = await fetch(`${rest}?id=eq.${id}&select=id,user_id,title,youtube_url,form,chords,bpm`, { headers: auth });
            if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
            const [row] = await res.json();
            if (!row) throw new Error('no existe ese backing track');
            if (row.user_id !== null) throw new Error('no es un backing track oficial');
            if (doc.video && youtubeId(row.youtube_url) !== doc.video) throw new Error(`el vídeo no coincide (fichero ${doc.video}, fila ${row.youtube_url})`);
            const update = { form: doc.form, chords: formChords(doc.form), bpm: Math.round(doc.form.bpm) };
            const changed = Object.keys(update).filter(k => JSON.stringify(sortKeys(row[k] ?? null)) !== JSON.stringify(sortKeys(update[k])));
            if (!changed.length) { console.log(`· ${row.title}: sin cambios`); continue; }
            if (dryRun) { console.log(`· ${row.title}: cambiaría ${changed.join(', ')}`); continue; }
            const patch = await fetch(`${rest}?id=eq.${id}`, {
                method: 'PATCH',
                headers: { ...auth, 'Content-Type': 'application/json' },
                body: JSON.stringify(update),
            });
            if (!patch.ok) throw new Error(`${patch.status} ${await patch.text()}`);
            console.log(`✓ ${row.title}: actualizado (${changed.join(', ')})`);
        } catch (e) {
            failed++;
            console.log(`✗ ${label}: ${e.message}`);
        }
    }
    if (failed) process.exit(1);
}

// ── Main ─────────────────────────────────────────────────────────────────────

const [command, input] = args;
if (command === 'import') {
    const trackId = option('--track');
    const meter = option('--meter');
    if (!input || !existsSync(input)) fail('uso: npm run tracks -- import <chords.json> --track <uuid> --meter 12/8');
    if (!UUID.test(trackId ?? '')) fail('--track debe ser el id (uuid) del backing track oficial');
    if (!meter) fail('--meter es obligatorio (4/4, 3/4, 6/8, 12/8…): compruébalo de oído');
    importExport(input, trackId, meter);
} else if (command === 'check') {
    let failed = 0;
    for (const file of trackFiles()) {
        const { errors, total } = validate(file);
        if (errors.length) failed++;
        console.log(errors.length ? `✗ ${path.basename(file)}: ${errors.join('; ')}` : `✓ ${path.basename(file)} (${total} compases)`);
    }
    if (failed) process.exit(1);
} else if (command === 'upload') {
    await uploadAll(flag('--dry-run'));
} else {
    fail('uso: npm run tracks -- import <chords.json> --track <uuid> --meter <compás> | check | upload [--dry-run]');
}
