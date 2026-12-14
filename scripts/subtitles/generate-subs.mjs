// COPIA DE REFERENCIA. Se ejecuta desde E:/YUPPI-demos-comerciales/_trabajo/v2.1/ (junto a prod.mjs y build-*.mjs):
//   node subs.mjs E:/propioJOSE/YUPI/public/media/subs
// Depende de las tomas originales (_trabajo/v2/raw), de las notas de voz de QA y de ffmpeg; no ejecuta el MVP.
// Genera subtítulos WebVTT (español) para los videos comerciales a partir de los MISMOS datos que usó el compositor:
//  - transcripciones de las notas de voz sintéticas (result.json → turns[].transcripts, medidas por el sistema),
//  - los rótulos (caps) de cada turno y la latencia real medida.
// No ejecuta ffmpeg ni el MVP: solo reproduce el cálculo de ventanas de prod.mjs / build-commercial.mjs / build-console.mjs.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import * as P from './prod.mjs';

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const INTRO = 4; const OUTRO = 5;
/** Tramo audible de una nota de voz (descarta silencios inicial y final) medido con silencedetect. */
function activeRange(file) {
  const r = P.run(P.FF, ['-hide_banner', '-i', file, '-af', 'silencedetect=noise=-45dB:d=0.08', '-vn', '-f', 'null', '-']);
  const text = (r.stderr ?? '') + (r.stdout ?? '');
  const starts = [...text.matchAll(/silence_start: ([0-9.]+)/g)].map((m) => Number(m[1]));
  const ends = [...text.matchAll(/silence_end: ([0-9.]+)/g)].map((m) => Number(m[1]));
  const dur = P.probe(file);
  const lead = starts.length && starts[0] < 0.05 && ends.length ? ends[0] : 0;
  const tailStart = starts.length && (ends.length < starts.length || Math.abs(ends.at(-1) - dur) < 0.15) ? starts.at(-1) : dur;
  return { lead, end: Math.max(lead + 0.5, tailStart), dur };
}

const src = readFileSync(new URL('./build-commercial.mjs', import.meta.url), 'utf8');
const VIDEOS = new Function(`return ${src.slice(src.indexOf('const VIDEOS = [') + 'const VIDEOS = '.length, src.indexOf('];', src.indexOf('const VIDEOS = [')) + 1)};`)();

const ts = (s) => {
  const ms = Math.max(0, Math.round(s * 1000));
  const h = String(Math.floor(ms / 3600000)).padStart(2, '0'); const m = String(Math.floor(ms / 60000) % 60).padStart(2, '0');
  const sec = String(Math.floor(ms / 1000) % 60).padStart(2, '0'); const mm = String(ms % 1000).padStart(3, '0');
  return `${h}:${m}:${sec}.${mm}`;
};
const fmtLat = (x) => x.toFixed(1).replace('.', ',');

/** Replica de segment(): ventanas por turno, latencia y notas de voz (instante de salida), sin renderizar. */
function timeline(part) {
  const conv = P.loadConversation(part.g, part.d); const { result } = conv; const times = P.turnTimes(result);
  const intervals = [];
  for (const n of part.turns) {
    const t = times.get(n); if (!t || t.send == null) continue;
    const first = t.replies[0]; const last = t.replies.at(-1) ?? t.send + 1.5;
    const a = Math.max(0, t.send - 0.8); const b = last + 1.6;
    if (first != null && first - t.send > 5.5) intervals.push({ a, b: t.send + 2.2, turn: n, send: t.send }, { a: first - 1.2, b, turn: n, send: t.send, latency: first - t.send });
    else intervals.push({ a, b, turn: n, send: t.send, latency: first != null ? first - t.send : undefined });
  }
  const iv = intervals.filter((i) => i.b > i.a);
  const total = iv.reduce((s, i) => s + (i.b - i.a), 0);
  const windows = new Map(); let cursor = 0;
  for (const i of iv) { const w = windows.get(i.turn) ?? { s: cursor, e: cursor }; w.e = cursor + (i.b - i.a); windows.set(i.turn, w); cursor += i.b - i.a; }
  const voices = [];
  for (const n of part.turns) {
    const turn = result.turns[n - 1]; if (!turn || turn.modality !== 'AUDIO') continue;
    const m = /\[nota de voz (.+)\]/u.exec(turn.sent); if (!m) continue;
    const file = `${P.AUDIO}/${m[1]}.ogg`; if (!existsSync(file)) continue;
    const send = times.get(n)?.send; let outAt; let acc = 0;
    for (const i of iv) { if (i.turn === n && send >= i.a) { outAt = acc + (send - i.a); break; } acc += i.b - i.a; }
    if (outAt != null) { const ar = activeRange(file); voices.push({ turn: n, at: outAt, dur: ar.dur, lead: ar.lead, end: ar.end, text: (turn.transcripts ?? [])[0], max: part.voiceMax }); }
  }
  return { total, windows, voices, latency: (n) => iv.find((i) => i.turn === n && i.latency != null)?.latency, id: result.id };
}

function cuesForVideo(v) {
  const cues = []; let offset = INTRO;
  cues.push({ s: 0.3, e: INTRO - 0.3, text: `${v.title}. ${v.sub}.`, scene: true });
  for (const part of v.parts) {
    const tl = timeline(part);
    for (const [n, w] of tl.windows) {
      const cap = part.caps?.[n]; const lat = tl.latency(n);
      const text = [cap, lat != null ? `Respuesta real de YUPPI: ${fmtLat(lat)} s` : null].filter(Boolean).join(' · ');
      if (text) cues.push({ s: offset + w.s + 0.15, e: offset + w.e - 0.15, text: `[Rótulo] ${text}`, scene: true });
    }
    for (const vo of tl.voices) {
      const heard = Math.min(vo.end, vo.max ?? 600, tl.total - vo.at);
      const truncated = vo.max != null && vo.dur > vo.max;
      const text = truncated
        ? `[Nota de voz sintética larga: en este video se escuchan solo los primeros ${vo.max} segundos]`
        : vo.text ? `[Nota de voz sintética] «${vo.text}»` : '[Nota de voz sintética]';
      cues.push({ s: offset + vo.at + vo.lead, e: offset + vo.at + heard, text });
    }
    offset += tl.total;
  }
  cues.push({ s: offset + 0.3, e: offset + OUTRO - 0.3, text: 'Tu negocio, por el chat que ya usas. Demostración en un entorno de pruebas: WhatsApp simulado, voz sintética y datos ficticios.', scene: true });
  return { cues, total: offset + OUTRO };
}

function cuesForConsole() {
  const ck = readFileSync(new URL('./build-console.mjs', import.meta.url), 'utf8');
  const NAMES = new Function(`return ${/const NAMES = (\{[\s\S]*?\});/.exec(ck)[1]};`)();
  const RAWC = `${P.RAW}/console`; const ev = JSON.parse(readFileSync(`${RAWC}/events.json`, 'utf8'));
  const dur = P.probe(`${RAWC}/console.webm`); const start = 6.5; const end = dur - 1.5; const OFFSET = 0.9; const total = end - start;
  const marks = ev.events.filter((e) => NAMES[e.kind]).map((e) => ({ t: e.at / 1000, text: e.kind === 'pide-reporte' ? `${NAMES[e.kind]}: «${e.text}»` : NAMES[e.kind] }));
  const win = marks.filter((m) => m.t + OFFSET < end && m.t + OFFSET >= start - 1);
  const cues = [{ s: 0.3, e: INTRO - 0.3, text: 'La consola del dueño. Cifras, fiados, productos y reportes descargables. Datos ficticios · entorno de pruebas.', scene: true }];
  win.forEach((m, i) => {
    const a = Math.max(0, m.t + OFFSET - start); const b = i + 1 < win.length ? Math.min(total, win[i + 1].t + OFFSET - start) : total;
    cues.push({ s: INTRO + a + 0.1, e: INTRO + b - 0.1, text: `[Rótulo] ${m.text}`, scene: true });
  });
  cues.push({ s: INTRO + total + 0.3, e: INTRO + total + OUTRO - 0.3, text: 'Tu negocio, a la vista. Grabación de la consola en un entorno de pruebas, con datos ficticios y sin aceleración.', scene: true });
  return { cues, total: INTRO + total + OUTRO };
}

function vtt(cues) {
  const sorted = cues.filter((c) => c.e - c.s >= 0.4).sort((a, b) => a.s - b.s || (a.scene ? 1 : -1));
  // Los rótulos de escena van arriba (line:6%) para no tapar el chat ni las notas de voz.
  return `WEBVTT\nKind: captions\nLanguage: es\n\n${sorted.map((c, i) => `${i + 1}\n${ts(c.s)} --> ${ts(c.e)}${c.scene ? ' line:6% align:center' : ''}\n${c.text}\n`).join('\n')}`;
}

const real = { '01-demo-principal': 62.43, '02-ventas': 64.27, '03-inventario-por-voz': 49.33, '04-comprador': 33.01, '05-farmacia': 56.6, '06-cuentas-por-cobrar': 44.47, '07-atencion-humana': 33.8, '08-consola': 99.77 };
const report = [];
for (const v of VIDEOS) {
  const { cues, total } = cuesForVideo(v);
  writeFileSync(`${OUT}/${v.slug}.es.vtt`, vtt(cues), 'utf8');
  report.push({ slug: v.slug, cues: cues.length, computed: +total.toFixed(2), actual: real[v.slug], diff: +(total - real[v.slug]).toFixed(2), voices: cues.filter((c) => !c.scene).length });
}
{
  const { cues, total } = cuesForConsole();
  writeFileSync(`${OUT}/08-consola.es.vtt`, vtt(cues), 'utf8');
  report.push({ slug: '08-consola', cues: cues.length, computed: +total.toFixed(2), actual: real['08-consola'], diff: +(total - real['08-consola']).toFixed(2), voices: 0 });
}
console.log(JSON.stringify(report, null, 1));
