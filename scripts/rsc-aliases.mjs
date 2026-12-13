// Next.js (App Router, exportación estática) guarda las cargas de precarga como out/<ruta>/__next.<clave>/<segmento>/__PAGE__.txt
// pero el navegador las pide como /<ruta>/__next.<clave>.<segmento>.__PAGE__.txt. Los servidores estáticos genéricos (p. ej. Vercel)
// no hacen esa equivalencia, así que se crean copias con el nombre plano. El servidor Node propio ya la resuelve por su cuenta.
import { copyFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const OUT = 'out';
if (!existsSync(OUT)) { console.error('Ejecuta `next build` antes.'); process.exit(1); }
let count = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (!statSync(path).isDirectory()) continue;
    if (name.startsWith('__next.')) {
      const collect = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? collect(p) : [p]; });
      for (const file of collect(path)) {
        const alias = `${name}.${relative(path, file).split(sep).join('.')}`;
        copyFileSync(file, join(dirname(path), alias));
        count += 1;
      }
    } else walk(path);
  }
};
walk(OUT);
console.log(`Alias de precarga RSC creados: ${count}`);
