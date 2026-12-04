// Replays exported score passes (the dev-only "Export pass" button → .analyzer/takes/*.json)
// through the app's own analysis, outside the browser, to see why each note got its verdict and
// to try detector changes against real recordings.
//
//   node scripts/analyzer-lab.mjs                       every take in .analyzer/takes/
//   node scripts/analyzer-lab.mjs <file|dir> [...]      just those
//   node scripts/analyzer-lab.mjs --notes               plus the note-by-note diagnosis
//   node scripts/analyzer-lab.mjs --wav                 also write each take's audio as .wav next to it
//
// Per take:
//  1. Replay: scorePass() with what the app had (live onsets, pitches, note model frames): must give
//     the percentage the app showed, or the lab isn't measuring the same thing.
//  2. Live detector: the audio through the real AudioWorklet code (lib/onsetWorklet.ts) in a shim:
//     its onsets against the ones the browser got.
//  3. --notes: for each expected note, its search window, the strongest starts of its own pitch in
//     the note model (time from the expected moment and probability), the live onsets in the window
//     and the verdict. That's where a wrong match shows.
//
// Imports the app's TypeScript through jiti (a dependency of eslint) with the "@/" alias.
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { alias: { '@': ROOT }, interopDefault: true });
const { scorePass } = await jiti.import(path.join(ROOT, 'hooks/useRhythmEval.ts'));
const { normalize, MATCH_MAX_S } = await jiti.import(path.join(ROOT, 'lib/rhythm.ts'));
const { SOURCE, SENSITIVITY } = await jiti.import(path.join(ROOT, 'lib/onsetWorklet.ts'));
const { MODEL_FPS, MODEL_MIDI0, MODEL_NOTES, MODEL_ONSET_LAG_S } = await jiti.import(path.join(ROOT, 'lib/pitchModel.ts'));

const args = process.argv.slice(2);
const showNotes = args.includes('--notes');
const writeWav = args.includes('--wav');
const inputs = args.filter(a => !a.startsWith('--'));

// ── Loading ──

function takeFiles() {
    const roots = inputs.length ? inputs : [path.join(ROOT, '.analyzer', 'takes')];
    return roots.flatMap(r => {
        if (!existsSync(r)) return [];
        return statSync(r).isDirectory()
            ? readdirSync(r).filter(f => f.endsWith('.json')).sort().map(f => path.join(r, f))
            : [r];
    });
}

const f32 = b64 => { const buf = Buffer.from(b64, 'base64'); return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4); };

function load(file) {
    const x = JSON.parse(readFileSync(file, 'utf8'));
    const audio = f32(x.audio.f32);
    const pass = { ...x.pass };
    if (pass.model) {
        pass.model = { start: pass.model.start, frames: { n: pass.model.n, frames: f32(pass.model.frames), onsets: f32(pass.model.onsets), backend: pass.model.backend } };
    }
    return { x, audio, pass };
}

// ── The live detector, outside the browser ──

/** Runs the worklet source over the audio in 128-sample blocks; returns its onsets and pitches (context clock). */
function runWorklet(audio, sampleRate, start, sensitivity, overrides = {}) {
    let Processor = null;
    const messages = [];
    const g = {
        sampleRate, currentTime: start,
        AudioWorkletProcessor: class { constructor() { this.port = { postMessage: m => messages.push(m), onmessage: null }; } },
        registerProcessor: (_name, cls) => { Processor = cls; },
    };
    const src = SOURCE.replace(/^const (\w+) = (.+);$/gm, (line, name) => (name in overrides ? `const ${name} = ${overrides[name]};` : line));
    new Function('sampleRate', 'AudioWorkletProcessor', 'registerProcessor', 'globalThis', `with (globalThis) { ${src} }`)(
        sampleRate, g.AudioWorkletProcessor, g.registerProcessor, g);
    const node = new Processor();
    const { riseDb, gateDb } = SENSITIVITY[sensitivity] ?? SENSITIVITY.medium;
    node.port.onmessage?.({ data: { riseDb, gateDb } });
    const N = 128;
    for (let i = 0; i + N <= audio.length; i += N) {
        g.currentTime = start + i / sampleRate;
        node.process([[audio.subarray(i, i + N)]]);
    }
    const onsets = messages.filter(m => m.type === 'onset').map(m => m.time);
    const pitch = new Map(messages.filter(m => m.type === 'pitch').map(m => [m.time, m.midi]));
    return { onsets, pitches: onsets.map(t => pitch.get(t) ?? null) };
}

// ── Reporting helpers ──

const NAMES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
const noteName = m => `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
const ms = s => `${s >= 0 ? '+' : ''}${Math.round(s * 1000)}`;
const pad = (s, n) => String(s).padEnd(n);

function toneOnsetCurve(pf, tones) {
    const out = new Float32Array(pf.n);
    for (let f = 0; f < pf.n; f++) {
        let m = 0;
        for (const t of tones) for (const o of [t - 12, t, t + 12]) {
            const p = o - MODEL_MIDI0;
            if (p >= 0 && p < MODEL_NOTES) m = Math.max(m, pf.onsets[f * MODEL_NOTES + p]);
        }
        out[f] = m;
    }
    return out;
}

/** Local maxima of a curve in [f0, f1], strongest first. */
function peaks(curve, f0, f1, min = 0.1) {
    const out = [];
    for (let f = Math.max(0, f0); f <= Math.min(curve.length - 1, f1); f++) {
        const v = curve[f];
        if (v >= min && (f === 0 || v >= curve[f - 1]) && (f === curve.length - 1 || v > curve[f + 1])) out.push({ f, v });
    }
    return out.sort((a, b) => b.v - a.v);
}

function writeWavFile(file, audio, sampleRate) {
    const data = Buffer.alloc(audio.length * 2);
    let peak = 0;
    for (const v of audio) peak = Math.max(peak, Math.abs(v));
    const gain = peak > 0 ? 0.9 / peak : 1;
    for (let i = 0; i < audio.length; i++) data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(audio[i] * gain * 32767))), i * 2);
    const h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
    h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sampleRate, 24);
    h.writeUInt32LE(sampleRate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
    writeFileSync(file, Buffer.concat([h, data]));
}

// ── Main ──

// --selftest: synthetic plucks at known times through the shimmed detector (checks the shim, not the detector).
if (args.includes('--selftest')) {
    const sr = 48000;
    const times = [0.5, 0.833, 1.167, 1.5, 1.833, 2.167];
    const audio = new Float32Array(Math.round(3 * sr));
    for (const [k, t0] of times.entries()) {
        const hz = k % 2 ? 110 : 440;
        for (let i = Math.round(t0 * sr); i < audio.length; i++) {
            const t = i / sr - t0;
            let v = 0;
            for (let h = 1; h <= 8; h++) v += Math.sin(2 * Math.PI * hz * h * t) / h;
            audio[i] = audio[i] * Math.exp(-t * 30) + 0.2 * v * Math.exp(-t * 6);
        }
    }
    const got = runWorklet(audio, sr, 10, 'medium');
    console.log('esperados', times.map(t => (10 + t).toFixed(3)).join(' '));
    console.log('detectados', got.onsets.map(t => t.toFixed(3)).join(' '));
    console.log('tonos', got.pitches.map(m => (m == null ? '—' : noteName(Math.round(m)))).join(' '));
    process.exit(0);
}

const files = takeFiles();
if (!files.length) {
    console.log('No hay tomas. Usa «Export pass» en el resultado de una pasada (solo en desarrollo): se guardan en .analyzer/takes/.');
    process.exit(0);
}

for (const file of files) {
    const { x, audio, pass } = load(file);
    const { latencyMs, strictness, sync } = x.settings;
    const title = x.exercise.title || x.exercise.fileName || '?';
    console.log(`\n━━ ${path.basename(file)} · ${title} · ${pass.bpm} BPM · ${strictness} · ${x.device.label || 'entrada'} (sens. ${x.device.sensitivity})`);
    const pb = x.playback;
    if (pb) console.log(`   reproducción: guitarra ${pb.trackMuted ? 'muda' : `vol ${pb.trackVolume}`} · click ${pb.clickVolume ? 'sí' : 'no'} · cuenta atrás ${pb.countInVolume ? 'sí' : 'no'}`);
    console.log(`   audio ${(audio.length / x.audio.sampleRate).toFixed(1)} s @ ${x.audio.sampleRate} Hz · latencia ${latencyMs} ms · sync ${sync === 'auto' ? `auto (${x.shown.syncMs} ms)` : `${sync} ms`} · modelo ${pass.model ? pass.model.frames.backend : 'no'}`);
    if (writeWav) writeWavFile(file.replace(/\.json$/, '.wav'), audio, x.audio.sampleRate);

    // 1. Replay
    const run = scorePass(pass, latencyMs, strictness, sync);
    const shownPct = x.shown.pct;
    const replayPct = run.kind === 'result' ? run.result.pct : null;
    console.log(`   1. replay: ${replayPct ?? run.kind} % (la app mostró ${shownPct ?? x.shown.kind} %)${replayPct === shownPct ? ' ✓' : ' ✗ NO COINCIDE'}`);
    if (run.kind === 'result') {
        const r = run.result;
        console.log(`      ${r.hit} bien · ${r.early} pronto · ${r.late} tarde · ${r.missed} falladas · ${r.wrong} otra nota · ${r.extra} de más · sync ${run.syncMs} ms`);
    }

    // 2. Live detector
    const live = runWorklet(audio, x.audio.sampleRate, x.audio.start, x.device.sensitivity);
    const near = (a, b) => a.filter(t => b.some(u => Math.abs(u - t) < 0.005)).length;
    console.log(`   2. detector en vivo: navegador ${pass.onsets.length} ataques · aquí ${live.onsets.length} · coinciden ±5 ms ${near(pass.onsets, live.onsets)}`);

    // 3. Note by note
    if (showNotes && run.kind === 'result' && pass.model) {
        const pf = pass.model.frames;
        const latencyS = (latencyMs + run.syncMs) / 1000;
        const exp = normalize(pass.expected);
        const times = exp.map(e => e.time);
        const byKey = new Map(run.result.notes.map(n => [n.key, n]));
        const frameOf = t => Math.round((t - pass.model.start + MODEL_ONSET_LAG_S) * MODEL_FPS);
        const timeOf = f => pass.model.start + f / MODEL_FPS - MODEL_ONSET_LAG_S;
        const attackOf = new Map(pass.attacks.map((a, i) => [i, a]));
        console.log('   3. nota a nota (tiempos en ms desde el momento esperado; modelo: picos de inicio de su tono, prob.)');
        console.log(`      ${pad('#', 3)}${pad('c.', 4)}${pad('notas', 18)}${pad('ventana', 14)}${pad('modelo (su tono)', 34)}${pad('vivo', 18)}veredicto`);
        exp.forEach((e, i) => {
            const prev = i > 0 ? e.time - times[i - 1] : Infinity;
            const next = i < exp.length - 1 ? times[i + 1] - e.time : Infinity;
            const own = Math.min(prev, next);
            const left = Math.min(MATCH_MAX_S, (Number.isFinite(prev) ? prev : own) / 2);
            const right = Math.min(MATCH_MAX_S, (Number.isFinite(next) ? next : own) / 2);
            const a = e.time + latencyS;
            const tones = e.pitches ?? [];
            const curve = tones.length ? toneOnsetCurve(pf, tones) : null;
            // A bit wider than the window, to see what's just outside it.
            const pk = curve ? peaks(curve, frameOf(a - left - 0.06), frameOf(a + right + 0.06)).slice(0, 3) : [];
            const pkTxt = pk.map(p => { const dt = timeOf(p.f) - a; const inside = dt >= -left && dt <= right; return `${ms(dt)}${inside ? '' : '*'}:${p.v.toFixed(2)}`; }).join(' ');
            const liveIn = pass.onsets.filter(t => t >= a - left - 0.06 && t <= a + right + 0.06).map(t => ms(t - a)).join(' ');
            const n = byKey.get(e.key);
            const verdict = n ? `${n.status}${n.offsetMs != null ? ` ${n.offsetMs >= 0 ? '+' : ''}${Math.round(n.offsetMs)}` : ''}${n.pitch && !n.pitch.ok ? ` (falta ${n.pitch.missing?.map(noteName).join(',') || '?'})` : ''}` : '—';
            const at = attackOf.get(e.key);
            console.log(`      ${pad(i + 1, 3)}${pad(at ? at.bar + 1 : '', 4)}${pad(tones.map(noteName).join(' ') || '(sin tono)', 18)}${pad(`${ms(-left)}…${ms(right)}`, 14)}${pad(pkTxt || '—', 34)}${pad(liveIn || '—', 18)}${verdict}`);
        });
        console.log('      * = fuera de la ventana de la nota');
    }
}
