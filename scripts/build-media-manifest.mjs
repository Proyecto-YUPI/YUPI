// Genera docs/media-manifest.json a partir de los archivos publicados en public/media.
import { statSync, writeFileSync } from 'node:fs';

const SRC = 'E:/YUPPI-demos-comerciales/entregables-landing-v2.2'; // copias comerciales corregidas (v2.2, marca YUPPI)
const ORIGINALS = 'E:/YUPPI-demos-comerciales/entregables-actualizados/02-comerciales'; // originales, intactos
const cases = [
  ['principal', '01-demo-principal', 'YUPPI en un minuto', 'Portada / demostración principal', 62.43, 'Venta dictada, fiado, corrección de cantidad, nota de voz de mercadería, cifra del día y pedido de un comprador'],
  ['ventas', '02-ventas', 'Ventas sin llenar formularios', 'Ventas', 64.27, 'Venta al contado, mixta, corrección, pago por QR pendiente y stock insuficiente'],
  ['voz', '03-inventario-por-voz', 'Inventario por voz', 'Voz e inventario', 49.33, 'Consulta, llegada de mercadería y venta por nota de voz; carga de 20 productos con una confirmación'],
  ['comprador', '04-comprador', 'Atención al comprador', 'Atención al comprador', 33.01, 'Precios, pedido, consulta coloquial, privacidad de costos y deudas, saludo'],
  ['farmacia', '05-farmacia', 'YUPPI en una farmacia', 'Farmacias (página /farmacias y demostración)', 56.6, 'Venta por presentación, ambigüedad de concentración, lotes con vencimiento y límite clínico'],
  ['fiados', '06-cuentas-por-cobrar', 'Fiados y cobros al día', 'Fiados y abonos', 44.47, 'Fiado, abono con varias deudas, detalle y confirmación; abono por voz'],
  ['humano', '07-atencion-humana', 'Cuando el comprador pide a una persona', 'Atención humana', 33.8, 'El comprador pide una persona; el encargado toma la conversación, responde y devuelve la atención'],
  ['consola', '08-consola', 'La consola del dueño', 'Consola administrativa', 99.77, 'Cifras, existencias, fiados, productos y descarga de reportes PDF/CSV'],
];
const size = (p) => statSync(p).size;
const items = cases.map(([id, slug, title, section, duration, content]) => ({
  id, title, section, content, durationSeconds: duration,
  source: {
    horizontal: `${SRC}/${slug}.mp4`,
    vertical: `${SRC}/${slug}_vertical.mp4`,
    originals: [`${ORIGINALS}/${slug}.mp4`, `${ORIGINALS}/${slug}_vertical.mp4`],
    thumbnail: `${SRC}/${slug}.jpg`,
    originalFormat: 'MP4 H.264 + AAC, 1920x1080 (horizontal) y 1080x1920 (vertical); recompuestos con la marca YUPPI y sin pie técnico (v2.2, marca YUPPI)',
    originalBytes: { horizontal: size(`${SRC}/${slug}.mp4`), vertical: size(`${SRC}/${slug}_vertical.mp4`) },
  },
  published: {
    horizontal: { path: `public/media/video/${slug}.mp4`, format: 'MP4 H.264 + AAC', resolution: '1920x1080', bytes: size(`public/media/video/${slug}.mp4`), note: 'Sin recodificar; solo se movió el índice al inicio (faststart)' },
    vertical: { path: `public/media/video/${slug}-vertical.mp4`, format: 'MP4 H.264 + AAC', resolution: '720x1280', bytes: size(`public/media/video/${slug}-vertical.mp4`), note: 'Reducido desde 1080x1920 (CRF 27)' },
    poster: { path: `public/media/posters/${slug}.webp`, resolution: '1280x720', bytes: size(`public/media/posters/${slug}.webp`) },
    posterVertical: { path: `public/media/posters/${slug}-vertical.webp`, resolution: '540x960', bytes: size(`public/media/posters/${slug}-vertical.webp`) },
  },
  audio: 'Sí (AAC). Notas de voz SINTÉTICAS, no voces humanas.',
  subtitles: 'No hay archivo de subtítulos. Los rótulos están integrados en la imagen del video.',
  nature: 'Grabación real de pantalla de un entorno de pruebas: IA real, chat de WhatsApp SIMULADO (no es Meta ni YCloud), datos ficticios. Se recortaron esperas muertas entre turnos; ninguna respuesta se generó ni se editó.',
  sensitiveData: 'Ninguno detectado: clientes, productos y teléfonos (+591 700 0000X) son ficticios. En la v2.1 se retiró el pie técnico (SHA del candidato y migraciones).',
  commercialFitness: 'Apto para la landing en revisión (v2.2, marca YUPPI): marca YUPPI corregida y pie técnico retirado. Pendiente la autorización de publicación.',
}));
writeFileSync('docs/media-manifest.json', JSON.stringify({ generatedFor: 'feat/commercial-landing-redesign', sourceDirectory: SRC, items }, null, 2) + '\n');
console.log(items.reduce((n, i) => n + i.published.horizontal.bytes + i.published.vertical.bytes, 0), 'bytes de video publicados');
