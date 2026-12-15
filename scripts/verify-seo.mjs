// Verificación del HTML exportado (out/) contra el dominio de compilación. Uso: NEXT_PUBLIC_SITE_URL=https://… node scripts/verify-seo.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { publishedBusinesses } from '../src/content/businesses.js';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.yuppi.tecnologia.bo').replace(/\/+$/, '');
const OUT = 'out';
const fail = [];
const ok = (cond, msg) => { if (!cond) fail.push(msg); };
if (!SITE) { console.error('Falta NEXT_PUBLIC_SITE_URL.'); process.exit(1); }

const pages = {
  '/': 'index.html', '/en': 'en.html', '/privacidad': 'privacidad.html', '/en/privacy': 'en/privacy.html',
  '/ferreterias': 'ferreterias.html', '/tiendas': 'tiendas.html', '/distribuidores': 'distribuidores.html', '/farmacias': 'farmacias.html',
};
for (const business of publishedBusinesses) pages[`/negocios/${business.slug}`] = `negocios/${business.slug}.html`;
const url = (path) => (path === '/' ? SITE : `${SITE}${path}`);
const pairs = { '/': ['/', '/en'], '/en': ['/', '/en'], '/privacidad': ['/privacidad', '/en/privacy'], '/en/privacy': ['/privacidad', '/en/privacy'] };
const attr = (html, re) => re.exec(html)?.[1];
const titles = new Set(); const descs = new Set();

for (const [path, file] of Object.entries(pages)) {
  ok(existsSync(join(OUT, file)), `falta ${file}`);
  if (!existsSync(join(OUT, file))) continue;
  const html = readFileSync(join(OUT, file), 'utf8');
  const tag = `${path}:`;
  const canonical = attr(html, /<link rel="canonical" href="([^"]+)"/);
  ok(canonical === url(path), `${tag} canonical=${canonical} esperado ${url(path)}`);
  ok(attr(html, /<meta property="og:url" content="([^"]+)"/) === url(path), `${tag} og:url`);
  ok(attr(html, /<meta property="og:image" content="([^"]+)"/) === `${SITE}/og/yupi-og.png`, `${tag} og:image absoluto`);
  ok(attr(html, /<meta name="twitter:image" content="([^"]+)"/) === `${SITE}/og/yupi-og.png`, `${tag} twitter:image`);
  ok(attr(html, /<meta name="twitter:card" content="([^"]+)"/) === 'summary_large_image', `${tag} twitter:card`);
  const title = attr(html, /<title>([^<]+)<\/title>/); const desc = attr(html, /<meta name="description" content="([^"]+)"/);
  ok(title && !titles.has(title), `${tag} título ausente o repetido`); titles.add(title);
  ok(desc && !descs.has(desc), `${tag} descripción ausente o repetida`); descs.add(desc);
  ok(/^<!DOCTYPE html><html lang="(es|en)"/.test(html), `${tag} lang`);
  ok((html.match(/<h1[ >]/g) ?? []).length === 1, `${tag} debe tener exactamente un h1`);
  ok(!/localhost|127\.0\.0\.1/.test(html), `${tag} contiene localhost`);
  ok(!/\b(re_[A-Za-z0-9]{16,}|sk-[A-Za-z0-9]{16,})\b/.test(html), `${tag} posible secreto en el HTML`);
  // hreflang solo entre equivalentes existentes
  const hl = [...html.matchAll(/<link rel="alternate" hrefLang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]);
  if (pairs[path]) {
    const [es, en] = pairs[path];
    const expected = [['es', url(es)], ['en', url(en)], ['x-default', url(es)]];
    ok(JSON.stringify(hl) === JSON.stringify(expected), `${tag} hreflang=${JSON.stringify(hl)}`);
  } else ok(hl.length === 0, `${tag} no debe tener hreflang (sin versión equivalente)`);
  // JSON-LD válido y coherente
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => { try { return [JSON.parse(m[1])].flat(); } catch { fail.push(`${tag} JSON-LD inválido`); return []; } });
  if (path === '/' || path === '/en') {
    const org = ld.find((d) => d['@type'] === 'Organization'); const web = ld.find((d) => d['@type'] === 'WebSite'); const faq = ld.find((d) => d['@type'] === 'FAQPage');
    ok(org?.url === SITE && org?.logo === `${SITE}/og/yupi-logo-512.png`, `${tag} Organization`);
    ok(web?.url === SITE, `${tag} WebSite`);
    ok(faq?.mainEntity?.length === 5 && faq.mainEntity.every((q) => q.name && q.acceptedAnswer?.text), `${tag} FAQPage`);
    const faqBlock = /class="faq-list">([\s\S]*?)<\/section>/.exec(html)?.[1] ?? '';
    const visible = (faqBlock.match(/<summary[^>]*>/g) ?? []).length; ok(visible === faq?.mainEntity?.length, `${tag} FAQ visible (${visible}) ≠ JSON-LD`);
  }
}

// sitemap y robots
const sitemap = existsSync(join(OUT, 'sitemap.xml')) ? readFileSync(join(OUT, 'sitemap.xml'), 'utf8') : '';
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
ok(JSON.stringify(locs) === JSON.stringify(Object.keys(pages).map(url).sort()), `sitemap: ${locs.join(', ')}`);
ok(locs.every((l) => l.startsWith(`${SITE}`)), 'sitemap con URLs ajenas');
const robots = existsSync(join(OUT, 'robots.txt')) ? readFileSync(join(OUT, 'robots.txt'), 'utf8') : '';
ok(/User-Agent: \*\s+Allow: \//i.test(robots) && robots.includes(`Sitemap: ${SITE}/sitemap.xml`), 'robots.txt');
ok(/noindex/.test(readFileSync(join(OUT, '404.html'), 'utf8')), '404 debe ser noindex');
for (const f of ['og/yupi-og.png', 'og/yupi-logo-512.png']) ok(existsSync(join(OUT, f)), `falta ${f}`);

// recursos audiovisuales y subtítulos
const slugs = ['01-demo-principal', '02-ventas', '03-inventario-por-voz', '04-comprador', '05-farmacia', '06-cuentas-por-cobrar', '07-atencion-humana', '08-consola'];
for (const s of slugs) {
  for (const f of [`media/video/${s}.mp4`, `media/video/${s}-vertical.mp4`, `media/posters/${s}.webp`, `media/posters/${s}-vertical.webp`, `media/subs/${s}.es.vtt`]) ok(existsSync(join(OUT, f)), `falta ${f}`);
  const vtt = join(OUT, `media/subs/${s}.es.vtt`);
  if (existsSync(vtt)) ok(readFileSync(vtt, 'utf8').startsWith('WEBVTT'), `${s}: VTT sin cabecera`);
}
// ninguna base de datos ni archivo sensible dentro de out/
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const bad = walk(OUT).filter((p) => /\.(sqlite|sqlite3|db|env|pem|key)(-wal|-shm)?$/i.test(p));
ok(bad.length === 0, `archivos sensibles en out/: ${bad.join(', ')}`);

if (fail.length) { console.error(`SEO/seguridad de la exportación: ${fail.length} problema(s)\n- ${fail.join('\n- ')}`); process.exit(1); }
console.log(`SEO verificado para ${SITE}: ${Object.keys(pages).length} páginas, sitemap de ${locs.length} URLs, 8 videos con subtítulos.`);
