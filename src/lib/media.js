// Casos de uso con grabación. Los archivos están en /public/media (ver docs/media-manifest.md).
// Subtítulos WebVTT (español) generados con scripts/subtitles/generate-subs.mjs a partir de las transcripciones de las
// notas de voz sintéticas y de los rótulos de cada video. Las mismas pistas sirven a las versiones horizontal y vertical.
export const CASES = [
  { id: 'principal', slug: '01-demo-principal', duration: '1:02', group: 'featured' },
  { id: 'ventas', slug: '02-ventas', duration: '1:04', group: 'owner' },
  { id: 'voz', slug: '03-inventario-por-voz', duration: '0:49', group: 'owner' },
  { id: 'fiados', slug: '06-cuentas-por-cobrar', duration: '0:44', group: 'owner' },
  { id: 'consola', slug: '08-consola', duration: '1:40', group: 'owner' },
  { id: 'comprador', slug: '04-comprador', duration: '0:33', group: 'buyers' },
  { id: 'humano', slug: '07-atencion-humana', duration: '0:34', group: 'buyers' },
  { id: 'farmacia', slug: '05-farmacia', duration: '0:57', group: 'buyers' },
];

export const GROUPS = ['featured', 'owner', 'buyers'];

export const SUBS = Object.fromEntries(
  CASES.map((c) => [c.slug, [{ lang: 'es', label: 'Español', src: `/media/subs/${c.slug}.es.vtt` }]]),
);

export const mediaFor = (slug) => ({
  video: `/media/video/${slug}.mp4`,
  videoVertical: `/media/video/${slug}-vertical.mp4`,
  poster: `/media/posters/${slug}.webp`,
  posterVertical: `/media/posters/${slug}-vertical.webp`,
  subs: SUBS[slug] ?? [],
});
