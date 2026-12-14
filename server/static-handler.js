import { createReadStream } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { extname, join, normalize, relative, resolve, sep, isAbsolute } from 'node:path';
import { brotliCompress, gzip, brotliCompressSync, gzipSync, constants as zlib } from 'node:zlib';
import { promisify } from 'node:util';

const brotliAsync = promisify(brotliCompress);
const gzipAsync = promisify(gzip);

export const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
};

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.mjs', '.json', '.txt', '.xml', '.vtt', '.svg']);
const MIN_COMPRESS_BYTES = 1024;
const compressed = new Map(); // ruta+mtime+tipo -> Buffer

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  // La exportación estática de Next usa scripts y estilos en línea; todo lo demás queda limitado al propio sitio.
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
};

function cacheControl(pathname, ext) {
  if (pathname.startsWith('/_next/static/')) return 'public, max-age=31536000, immutable';
  if (ext === '.html' || (ext === '.txt' && !pathname.startsWith('/robots'))) return 'no-cache';
  if (pathname.startsWith('/media/')) return 'public, max-age=604800';
  return 'public, max-age=3600';
}

/** Devuelve la ruta absoluta del archivo dentro de root, o null si intenta salir de root. */
export function safeResolve(root, pathname) {
  if (pathname.includes('\0')) return null;
  const target = resolve(join(root, normalize(pathname)));
  const rel = relative(root, target);
  if (rel.startsWith('..') || isAbsolute(rel)) return null;
  return target;
}

async function fileInfo(path) {
  try {
    const info = await stat(path);
    return info.isFile() ? info : null;
  } catch {
    return null;
  }
}

/** URLs limpias: /ruta -> /ruta.html, /ruta/ -> /ruta/index.html. */
export async function locate(root, pathname) {
  const clean = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  const candidates = [clean, `${clean}.html`, join(clean, 'index.html')];
  for (const candidate of candidates) {
    const path = safeResolve(root, candidate);
    if (!path) return { forbidden: true };
    const info = await fileInfo(path);
    if (info) return { path, info };
  }
  // Precarga RSC de Next: /ruta/__next.<clave>.<segmento>.__PAGE__.txt -> /ruta/__next.<clave>/<segmento>/__PAGE__.txt
  const rsc = /^(.*\/)?(__next\.[^./]+)\.(.+)\.txt$/.exec(clean);
  if (rsc) {
    const alt = `${rsc[1] ?? '/'}${rsc[2]}/${rsc[3].split('.').join('/')}.txt`;
    const path = safeResolve(root, alt);
    const info = path && (await fileInfo(path));
    if (info) return { path, info };
  }
  return null;
}

export function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!match || (match[1] === '' && match[2] === '')) return null;
  let start;
  let end;
  if (match[1] === '') {
    const suffix = Number(match[2]);
    if (suffix === 0) return 'invalid';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  if (start >= size || start > end) return 'invalid';
  return { start, end };
}

function pickEncoding(header) {
  const accepted = String(header || '');
  if (/\bbr\b/.test(accepted)) return 'br';
  if (/\bgzip\b/.test(accepted)) return 'gzip';
  return null;
}

/** Precomprime en segundo plano los archivos de texto para que la primera visita no pague la compresión. */
export async function warmCompressionCache(root) {
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) { await walk(path); continue; }
      if (!COMPRESSIBLE.has(extname(path).toLowerCase())) continue;
      const info = await stat(path);
      if (info.size < MIN_COMPRESS_BYTES) continue;
      const raw = await readFile(path);
      compressed.set(`${path}|${info.mtimeMs}|br`, await brotliAsync(raw, { params: { [zlib.BROTLI_PARAM_QUALITY]: 5 } }));
      compressed.set(`${path}|${info.mtimeMs}|gzip`, await gzipAsync(raw, { level: 6 }));
    }
  };
  await walk(resolve(root));
}

export function createStaticHandler({ root }) {
  const base = resolve(root);

  async function send(request, response, found, status = 200) {
    const { path, info } = found;
    const ext = extname(path).toLowerCase();
    const pathname = '/' + relative(base, path).split(sep).join('/');
    const type = CONTENT_TYPES[ext] || 'application/octet-stream';
    const etag = `W/"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`;
    const headers = {
      ...SECURITY_HEADERS,
      'Content-Type': type,
      'Accept-Ranges': 'bytes',
      'Cache-Control': status === 404 ? 'no-cache' : cacheControl(pathname, ext),
      ETag: etag,
      'Last-Modified': info.mtime.toUTCString(),
    };

    if (status === 200 && request.headers['if-none-match'] === etag) {
      response.writeHead(304, headers).end();
      return;
    }

    // Texto: compresión Brotli/gzip con caché en memoria.
    const encoding = COMPRESSIBLE.has(ext) && info.size >= MIN_COMPRESS_BYTES ? pickEncoding(request.headers['accept-encoding']) : null;
    if (COMPRESSIBLE.has(ext)) headers.Vary = 'Accept-Encoding';
    if (encoding && !request.headers.range) {
      const key = `${path}|${info.mtimeMs}|${encoding}`;
      let body = compressed.get(key);
      if (!body) {
        const raw = await readFile(path);
        body = encoding === 'br'
          ? brotliCompressSync(raw, { params: { [zlib.BROTLI_PARAM_QUALITY]: 5 } })
          : gzipSync(raw, { level: 6 });
        compressed.set(key, body);
      }
      headers['Content-Encoding'] = encoding;
      headers['Content-Length'] = body.length;
      response.writeHead(status, headers);
      response.end(request.method === 'HEAD' ? undefined : body);
      return;
    }

    // Rangos (videos): 206, 416 o completo.
    const range = status === 200 ? parseRange(request.headers.range, info.size) : null;
    if (range === 'invalid') {
      response.writeHead(416, { ...headers, 'Content-Range': `bytes */${info.size}` }).end();
      return;
    }
    if (range) {
      headers['Content-Range'] = `bytes ${range.start}-${range.end}/${info.size}`;
      headers['Content-Length'] = range.end - range.start + 1;
      response.writeHead(206, headers);
      if (request.method === 'HEAD') { response.end(); return; }
      createReadStream(path, { start: range.start, end: range.end }).pipe(response);
      return;
    }
    headers['Content-Length'] = info.size;
    response.writeHead(status, headers);
    if (request.method === 'HEAD') { response.end(); return; }
    createReadStream(path).pipe(response);
  }

  return async function handle(request, response) {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname);
    } catch {
      response.writeHead(400, SECURITY_HEADERS).end('Bad request');
      return;
    }
    if (pathname.length > 1 && pathname.endsWith('/')) {
      // Una sola URL por página: /ruta/ redirige a /ruta.
      const search = new URL(request.url, 'http://localhost').search;
      response.writeHead(308, { ...SECURITY_HEADERS, Location: pathname.replace(/\/+$/, '') + search }).end();
      return;
    }
    const found = await locate(base, pathname);
    if (found?.forbidden) {
      response.writeHead(403, SECURITY_HEADERS).end('Forbidden');
      return;
    }
    if (found) return send(request, response, found);
    const notFound = await locate(base, '/404.html');
    if (notFound && !notFound.forbidden) return send(request, response, notFound, 404);
    response.writeHead(404, SECURITY_HEADERS).end('Not found');
  };
}
