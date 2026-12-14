import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';
import { createStaticHandler, parseRange, safeResolve } from './static-handler.js';

const root = mkdtempSync(join(tmpdir(), 'yupi-out-'));
const video = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251));
mkdirSync(join(root, 'media', 'video'), { recursive: true });
mkdirSync(join(root, '_next', 'static'), { recursive: true });
writeFileSync(join(root, 'index.html'), '<h1>inicio</h1>'.padEnd(2000, ' '));
writeFileSync(join(root, 'privacidad.html'), '<h1>privacidad</h1>');
writeFileSync(join(root, '404.html'), '<h1>no existe</h1>');
writeFileSync(join(root, 'robots.txt'), 'User-Agent: *');
mkdirSync(join(root, 'en', '__next.!KEY', 'en'), { recursive: true });
writeFileSync(join(root, 'en', '__next.!KEY', 'en', '__PAGE__.txt'), 'rsc');
writeFileSync(join(root, 'media', 'video', 'demo.mp4'), video);
writeFileSync(join(root, '_next', 'static', 'app.js'), 'console.log(1)');

const server = createServer(createStaticHandler({ root }));
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
test.after(() => server.close());

test('URLs limpias, 404 real con página propia y redirección sin barra final', async () => {
  assert.equal((await fetch(`${base}/`)).status, 200);
  const privacy = await fetch(`${base}/privacidad`);
  assert.equal(privacy.status, 200);
  assert.match(privacy.headers.get('content-type'), /text\/html/);
  assert.equal(privacy.headers.get('cache-control'), 'no-cache');
  const missing = await fetch(`${base}/no-existe`);
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /no existe/);
  const slash = await fetch(`${base}/privacidad/`, { redirect: 'manual' });
  assert.equal(slash.status, 308);
  assert.equal(slash.headers.get('location'), '/privacidad');
});

test('precargas RSC de Next con puntos como separadores', async () => {
  const response = await fetch(`${base}/en/__next.!KEY.en.__PAGE__.txt?_rsc=x`);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'rsc');
});

test('MIME, caché y cabeceras de seguridad', async () => {
  const mp4 = await fetch(`${base}/media/video/demo.mp4`);
  assert.equal(mp4.headers.get('content-type'), 'video/mp4');
  assert.equal(mp4.headers.get('accept-ranges'), 'bytes');
  assert.match(mp4.headers.get('cache-control'), /max-age=604800/);
  assert.equal(mp4.headers.get('x-content-type-options'), 'nosniff');
  const js = await fetch(`${base}/_next/static/app.js`);
  assert.match(js.headers.get('cache-control'), /immutable/);
});

test('solicitudes Range: 206, sufijo, 416 y 304 condicional', async () => {
  const part = await fetch(`${base}/media/video/demo.mp4`, { headers: { Range: 'bytes=10-19' } });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('content-range'), 'bytes 10-19/5000');
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), video.subarray(10, 20));
  const tail = await fetch(`${base}/media/video/demo.mp4`, { headers: { Range: 'bytes=-100' } });
  assert.equal(tail.status, 206);
  assert.equal(tail.headers.get('content-range'), 'bytes 4900-4999/5000');
  const open = await fetch(`${base}/media/video/demo.mp4`, { headers: { Range: 'bytes=4990-' } });
  assert.equal((await open.arrayBuffer()).byteLength, 10);
  assert.equal((await fetch(`${base}/media/video/demo.mp4`, { headers: { Range: 'bytes=9000-' } })).status, 416);
  const first = await fetch(`${base}/media/video/demo.mp4`);
  const cached = await fetch(`${base}/media/video/demo.mp4`, { headers: { 'If-None-Match': first.headers.get('etag') } });
  assert.equal(cached.status, 304);
});

test('compresión de texto bajo demanda y sin tocar videos', async () => {
  const response = await fetch(`${base}/`, { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(response.headers.get('content-encoding'), 'gzip');
  assert.match(await response.text(), /inicio/); // fetch descomprime por su cuenta
  const mp4 = await fetch(`${base}/media/video/demo.mp4`, { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(mp4.headers.get('content-encoding'), null);
});

test('no se puede salir del directorio publicado', async () => {
  // Los '..' se colapsan: el resultado siempre queda dentro de root (o se rechaza).
  for (const attempt of ['/../secret.txt', '/a/../../x', '/..\\..\\x']) {
    const resolved = safeResolve(root, attempt);
    const rel = resolved && relative(root, resolved);
    assert.ok(resolved === null || (!rel.startsWith('..') && !isAbsolute(rel)));
  }
  assert.equal(safeResolve(root, '/a\u0000b'), null);
  assert.ok(safeResolve(root, '/media/video/demo.mp4'));
  const response = await fetch(`${base}/..%2f..%2fpackage.json`);
  assert.ok([403, 404].includes(response.status));
  assert.equal(parseRange('bytes=abc', 10), null);
  assert.equal(parseRange('bytes=5-2', 10), 'invalid');
});
