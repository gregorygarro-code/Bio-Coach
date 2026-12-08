# Visor 3D · vídeos de demostración de ejercicios

Genera `media/3d/<id>.mp4|webm|jpg` (480×480, 3 s en bucle, 30 fps) con un maniquí 3D procedural.
No se publica en Vercel (ver `.vercelignore`).

- `rig.js`: maniquí, luces, cámara, material y render por fotogramas.
- `ex.js`: coreografías de peso corporal, mancuernas, bandas y landmine.
- `ex_gym.js`: coreografías con equipo de gimnasio (máquinas, poleas, multipower, bancos, cardio).

## Convenciones de postura
`flex` > 0 hacia delante, `abd` > 0 hacia fuera, `hz` giro horizontal (hacia atrás), `rot` giro sobre el hueso.
`root.pitch` inclina todo el cuerpo (−90 boca arriba, 90 boca abajo), `root.x/z` desplaza la pelvis, `root.air`
despega del suelo. `sh*.up` encoge los hombros (m); `ha*.flex` flexiona la muñeca.

Apoyo del cuerpo (por ejercicio):
- por defecto, el punto más bajo toca el suelo; `lift` sube ese suelo (cinta, escalón);
- `lockY`: la pelvis queda a la altura de la postura inicial (sentado en máquina);
- `fixY`: altura fija de la pelvis (m); `absY`: la da `root.y` en cada fotograma;
- `hang:[x,y,z]`: las manos quedan fijas en ese punto (paralelas, barra, remo invertido).

`legIK()` (ex_gym.js) calcula cadera/rodilla/tobillo para llevar el pie a un punto: bicicleta, elíptica, remo,
prensa, hack, búlgara.

## Equipo (`gear`)
`gear: R => [...]`, donde `R('punto', dx, dy, dz)` es la posición de una parte del cuerpo en la postura inicial
(`pelvis`, `seatBack`, `back`, `chestF`, `hands`, `haL/haR`, `feet`, `toes`, `shins`, `calves`, `thighs`,
`kneeOutL/R`, `traps`, `hips`…). Piezas: `box`, `cyl`, `disc` (fijas); `bar` (barra libre, Z o multipower con
`smith:true`), `cable` (polea → mano/tobillo), `lever` (brazo de máquina con almohadilla), `follow` (pieza que
acompaña a un punto: plataforma, asiento), `wheel` (rueda abdominal). Ayudas: `seat()`, `tower()`, `column()`,
`benchUnder()`, `benchIncline()`. Todo el equipo es negro mate, como en los vídeos originales.

## Uso
```bash
cd tools/visor-3d
python3 -m http.server 8796 &          # sirve index.html
# sin acceso al CDN de three.js: THREE_LOCAL=/ruta/three@0.169.0/build/three.module.js
node render.js burpee,sit_up           # fotogramas en out/<id>/
node render.js burpee --sheet          # 8 fotogramas para revisar la postura
node render.js all --check             # control: posturas que atraviesan el suelo o con valores no válidos
# codificar (igual que los existentes):
ffmpeg -framerate 30 -i out/ID/f%03d.png -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 30 -preset slow -movflags +faststart ID.mp4
ffmpeg -framerate 30 -i out/ID/f%03d.png -c:v libvpx-vp9 -pix_fmt yuv420p -crf 42 -b:v 0 ID.webm
ffmpeg -i out/ID/f045.png -q:v 5 ID.jpg
```
Después copia los tres archivos a `media/3d/`, añade el id a `media/3d/index.json`, sube la versión de caché y
ejecuta desde la raíz `node tools/check-previews.mjs --videos`: comprueba que todo ejercicio del catálogo tenga
vídeo 3D o animación 2D (con alias válido en `js/demos.js`) y que los vídeos estén completos (90 fotogramas, 480×480).
