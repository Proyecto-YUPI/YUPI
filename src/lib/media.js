// Casos de uso con grabación. Los archivos están en /public/media (ver docs/media-manifest.md).
export const CASES = [
  { id: 'principal', slug: '01-demo-principal', duration: '1:02' },
  { id: 'ventas', slug: '02-ventas', duration: '1:04' },
  { id: 'voz', slug: '03-inventario-por-voz', duration: '0:49' },
  { id: 'fiados', slug: '06-cuentas-por-cobrar', duration: '0:44' },
  { id: 'comprador', slug: '04-comprador', duration: '0:33' },
  { id: 'humano', slug: '07-atencion-humana', duration: '0:34' },
  { id: 'farmacia', slug: '05-farmacia', duration: '0:57' },
  { id: 'consola', slug: '08-consola', duration: '1:40' },
];

export const mediaFor = (slug) => ({
  video: `/media/video/${slug}.mp4`,
  videoVertical: `/media/video/${slug}-vertical.mp4`,
  poster: `/media/posters/${slug}.webp`,
  posterVertical: `/media/posters/${slug}-vertical.webp`,
});
