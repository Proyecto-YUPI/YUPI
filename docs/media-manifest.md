# Manifiesto de recursos audiovisuales

Fuente verificada físicamente: `E:\YUPPI-demos-comerciales\entregables-actualizados\` (informe `INDICE.md`, candidato `6057fc5`).
Datos completos y rutas absolutas: [`media-manifest.json`](media-manifest.json) (generado con `scripts/build-media-manifest.mjs`).
Los archivos se prepararon con `scripts/prepare-media.sh`. No se grabó nada nuevo ni se ejecutó el MVP.

## Encontrados

| Carpeta | Contenido | ¿Usado? |
| --- | --- | --- |
| `02-comerciales/` | 8 videos comerciales × (horizontal 1920×1080 + vertical 1080×1920) × (MP4 + WebM) + 16 miniaturas JPG + manifiestos JSON | **Sí**: 8 horizontales y 8 verticales (MP4) y sus miniaturas |
| `01-validacion-completa/` | 8 videos de validación + consola (9 MP4, 1:19 a 8:30), conversaciones JSON, miniaturas, PDF/CSV de reportes | **No** (uso interno; incluyen 2 conversaciones no aceptadas, COM-CMP01 y BUY-HUM01) |
| ZIPs de evidencia y QA | Costos/calidad de IA, documentación QA | No |

## Publicados en el repositorio (`public/media/`)

| Caso | Duración | Horizontal | Vertical | Dónde se usa |
| --- | --- | --- | --- | --- |
| YUPI en un minuto | 1:02 | 1920×1080 · 2.8 MB | 720×1280 · 1.4 MB | Demostración principal |
| Ventas sin llenar formularios | 1:04 | 1920×1080 · 2.9 MB | 720×1280 · 1.5 MB | Ventas, demostración |
| Inventario por voz | 0:49 | 1920×1080 · 2.1 MB | 720×1280 · 1.1 MB | Ventas/voz, `/ferreterias`, demostración |
| Fiados y cobros al día | 0:44 | 1920×1080 · 2.0 MB | 720×1280 · 1.0 MB | Fiados, `/tiendas`, demostración |
| Atención al comprador | 0:33 | 1920×1080 · 0.8 MB | 720×1280 · 0.4 MB | Clientes, demostración |
| Cuando piden a una persona | 0:34 | 1920×1080 · 1.0 MB | 720×1280 · 0.5 MB | Clientes (miniatura), demostración |
| En una farmacia | 0:57 | 1920×1080 · 2.6 MB | 720×1280 · 1.3 MB | `/farmacias`, demostración |
| La consola del dueño | 1:40 | 1920×1080 · 4.8 MB | 720×1280 · 1.7 MB | Consola, demostración |

Total de video publicado: ≈ 27 MB (MP4 H.264 + AAC). Se descartaron los WebM (duplicados de peso similar) y las versiones 1080×1920.
Las miniaturas pasaron a WebP (1280×720 y 540×960). Los recortes de interfaz de `public/media/ui/` son fotogramas reales de las grabaciones, sin los rótulos ni el pie técnico.

## Naturaleza y datos

- **Real:** pantalla grabada del producto con IA real y tiempos medidos. Ninguna respuesta se generó ni se editó; se recortaron esperas muertas.
- **Simulado:** el canal de WhatsApp es un chat de laboratorio (no Meta ni YCloud). Las notas de voz son sintéticas. Cada video lo declara en pantalla y la página lo repite junto a cada reproductor.
- **Datos:** clientes, negocios, productos y teléfonos ficticios. No se detectaron datos personales reales.
- **Audio:** sí (AAC, voz sintética). **Subtítulos:** no existen como archivo; los rótulos están grabados en la imagen. No se inventaron subtítulos.

## Reservas para publicación comercial

1. **Marca incrustada:** los títulos de los videos dicen «YUPPI» (texto dentro de la imagen). La landing usa «YUPI». No se puede corregir sin volver a renderizar las grabaciones.
2. **Pie técnico interno:** cada video muestra «candidato 6057fc5 · código c4a31dc · 221 migraciones». No es sensible, pero es información interna.
3. **Farmacia:** el video menciona lotes con vencimiento y un límite clínico. La landing solo comunica catálogo, precios, existencias y atención comercial y aclara que YUPI no da consejos médicos.
4. **Conversaciones no aceptadas** (COM-CMP01, BUY-HUM01) están únicamente en las versiones de validación, que no se publican.
5. **Autorización:** confirmar con el equipo que estas grabaciones pueden publicarse antes del despliegue.
