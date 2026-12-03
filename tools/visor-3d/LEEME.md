# Visor 3D · vídeos de demostración de ejercicios

Genera `media/3d/<id>.mp4|webm|jpg` (480×480, 3 s en bucle, 30 fps) con un maniquí 3D procedural.
No se publica en Vercel (ver `.vercelignore`).

- `rig.js`: maniquí, luces, cámara, material (mancuernas, banda, cuerda) y render por fotogramas.
- `ex.js`: coreografía de cada ejercicio (posturas clave). Convenciones: `flex` > 0 hacia delante,
  `abd` > 0 hacia fuera, `hz` giro horizontal (hacia atrás), `root.pitch` inclina todo el cuerpo
  (−90 boca arriba, 90 boca abajo), `root.air` despega del suelo. El cuerpo se apoya solo en el suelo.

## Uso
```bash
cd tools/visor-3d
python3 -m http.server 8796 &          # sirve index.html (three.js se carga del CDN)
node render.js burpee,sit_up           # fotogramas en out/<id>/
node render.js burpee --sheet          # 8 fotogramas para revisar la postura
# codificar (igual que los existentes):
ffmpeg -framerate 30 -i out/ID/f%03d.png -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 30 -preset slow -movflags +faststart ID.mp4
ffmpeg -framerate 30 -i out/ID/f%03d.png -c:v libvpx-vp9 -pix_fmt yuv420p -crf 42 -b:v 0 ID.webm
ffmpeg -i out/ID/f045.png -q:v 5 ID.jpg
```
Después copia los tres archivos a `media/3d/`, añade el id a `media/3d/index.json` y sube la versión de caché.
