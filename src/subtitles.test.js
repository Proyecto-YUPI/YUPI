import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CASES, SUBS } from './lib/media.js';

const manifest = JSON.parse(readFileSync(new URL('../docs/media-manifest.json', import.meta.url), 'utf8'));
const secs = (t) => { const [h, m, s] = t.split(':'); return Number(h) * 3600 + Number(m) * 60 + Number(s); };

function parse(vtt) {
  const blocks = vtt.replace(/\r/g, '').split(/\n\n+/).slice(1).filter(Boolean);
  return blocks.map((b) => {
    const [id, timing, ...text] = b.split('\n');
    const m = /^(\d\d:\d\d:\d\d\.\d{3}) --> (\d\d:\d\d:\d\d\.\d{3})(.*)$/.exec(timing);
    return { id, m, start: m && secs(m[1]), end: m && secs(m[2]), settings: m?.[3].trim(), text: text.join('\n') };
  });
}

test('los 8 casos declaran su pista de subtítulos en español y el archivo existe', () => {
  assert.equal(CASES.length, 8);
  for (const c of CASES) {
    assert.deepEqual(SUBS[c.slug]?.map((s) => s.lang), ['es']);
    const vtt = readFileSync(new URL(`../public${SUBS[c.slug][0].src}`, import.meta.url), 'utf8');
    assert.ok(vtt.startsWith('WEBVTT\nKind: captions\nLanguage: es\n'), `${c.slug}: cabecera`);
  }
});

test('cada VTT tiene cues válidos, ordenados, dentro de la duración real del video y sin datos internos', () => {
  for (const c of CASES) {
    const duration = manifest.items.find((i) => i.published.horizontal.path.includes(c.slug)).durationSeconds;
    const raw = readFileSync(new URL(`../public/media/subs/${c.slug}.es.vtt`, import.meta.url), 'utf8');
    const cues = parse(raw);
    assert.ok(cues.length >= 8, `${c.slug}: pocos cues`);
    let previousStart = -1;
    cues.forEach((cue, i) => {
      assert.ok(cue.m, `${c.slug} cue ${i + 1}: formato de tiempo`);
      assert.equal(cue.id, String(i + 1), `${c.slug}: numeración`);
      assert.ok(cue.end - cue.start >= 0.4, `${c.slug} cue ${i + 1}: duración mínima`);
      assert.ok(cue.start >= previousStart, `${c.slug} cue ${i + 1}: orden`);
      assert.ok(cue.end <= duration + 0.2, `${c.slug} cue ${i + 1}: termina después del video (${cue.end} > ${duration})`);
      assert.ok(cue.text.trim().length > 0 && cue.text.length <= 220, `${c.slug} cue ${i + 1}: texto`);
      previousStart = cue.start;
    });
    assert.ok(!/candidato|migraci|6057fc5|c4a31dc|\bYUPI\b|api[_-]?key|re_[A-Za-z0-9]{12,}/i.test(raw), `${c.slug}: texto interno o marca antigua`);
    assert.ok(/entorno de pruebas/i.test(raw) && /ficticios/i.test(raw), `${c.slug}: debe conservar el aviso de entorno de pruebas y datos ficticios`);
    if (c.id !== 'consola') assert.ok(/WhatsApp simulado/i.test(raw), `${c.slug}: debe conservar el aviso de WhatsApp simulado`);
    // las notas de voz nunca se solapan entre sí
    const voices = cues.filter((q) => q.text.startsWith('[Nota de voz'));
    voices.forEach((v, i) => { if (i) assert.ok(v.start >= voices[i - 1].end - 0.01, `${c.slug}: notas de voz solapadas`); });
  }
});

test('las notas de voz se transcriben con el texto medido y la nota larga no inventa contenido', () => {
  const principal = readFileSync(new URL('../public/media/subs/01-demo-principal.es.vtt', import.meta.url), 'utf8');
  assert.match(principal, /\[Nota de voz sintética\] «Me llegaron 120 bolsas de clavos de dos pulgadas a siete bolivianos cada una\.»/);
  const voz = readFileSync(new URL('../public/media/subs/03-inventario-por-voz.es.vtt', import.meta.url), 'utf8');
  assert.match(voz, /\[Nota de voz sintética larga: en este video se escuchan solo los primeros 8 segundos\]/);
  assert.equal((voz.match(/\[Nota de voz sintética\]/g) ?? []).length, 3);
});
