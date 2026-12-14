#!/usr/bin/env bash
# Prepara los recursos audiovisuales comerciales de la landing a partir de las
# grabaciones ya existentes. No graba nada nuevo ni ejecuta el MVP.
#   SRC: carpeta con los videos comerciales (02-comerciales)
#   FF : ruta de ffmpeg
# Uso: SRC=/e/YUPPI-demos-comerciales/entregables-actualizados/02-comerciales bash scripts/prepare-media.sh
set -euo pipefail
SRC="${SRC:-/e/YUPPI-demos-comerciales/entregables-landing-v2.1}"
FF="${FF:-/e/YUPPI-demos-comerciales/_herramientas/ffmpeg.exe}"
OUT="public/media"
slugs=(01-demo-principal 02-ventas 03-inventario-por-voz 04-comprador 05-farmacia 06-cuentas-por-cobrar 07-atencion-humana 08-consola)

for s in "${slugs[@]}"; do
  # Horizontal: mismo H.264/AAC original, solo se mueve el índice al inicio (inicio rápido + Range).
  "$FF" -v error -y -i "$SRC/$s.mp4" -c copy -movflags +faststart "$OUT/video/$s.mp4"
  # Vertical: 720x1280, suficiente para móviles y mucho más liviano.
  "$FF" -v error -y -i "$SRC/${s}_vertical.mp4" -vf scale=720:1280 -c:v libx264 -preset slow -crf 27 \
    -c:a aac -b:a 64k -movflags +faststart "$OUT/video/$s-vertical.mp4"
  # Miniaturas (frame real de la grabación) en WebP.
  "$FF" -v error -y -i "$SRC/$s.jpg" -vf scale=1280:-2 -c:v libwebp -quality 78 "$OUT/posters/$s.webp"
  "$FF" -v error -y -i "$SRC/${s}_vertical.jpg" -vf scale=540:-2 -c:v libwebp -quality 78 "$OUT/posters/$s-vertical.webp"
done

crop() { # origen x y w h ancho-final destino
  "$FF" -v error -y -i "$SRC/$1" -vf "crop=$4:$5:$2:$3,scale=$6:-2" -c:v libwebp -quality 82 "$OUT/ui/$7.webp"
}
# Recortes de la interfaz real (sin rótulos ni pie técnico del video).
crop 01-demo-principal.jpg 342 62 586 988 586 chat-dueno
crop 08-consola.jpg 48 62 1164 986 1164 consola
crop 02-ventas.jpg 342 62 586 988 586 chat-ventas
crop 03-inventario-por-voz.jpg 342 62 586 988 586 chat-voz
crop 06-cuentas-por-cobrar.jpg 342 62 586 988 586 chat-fiados
crop 05-farmacia.jpg 342 62 586 988 586 chat-farmacia
# El póster del comprador está atenuado: se usa un fotograma real de la grabación (24 s).
"$FF" -v error -y -ss 24 -i "$OUT/video/04-comprador.mp4" -frames:v 1 -vf "crop=586:988:342:62" -c:v libwebp -quality 82 "$OUT/ui/chat-comprador.webp"
# El fotograma de miniatura del comprador queda atenuado en la grabación original: se usa uno posterior.
"$FF" -v error -y -ss 15 -i "$OUT/video/04-comprador.mp4" -frames:v 1 -vf scale=1280:-2 -c:v libwebp -quality 78 "$OUT/posters/04-comprador.webp"
"$FF" -v error -y -ss 15 -i "$OUT/video/04-comprador-vertical.mp4" -frames:v 1 -vf scale=540:-2 -c:v libwebp -quality 78 "$OUT/posters/04-comprador-vertical.webp"
