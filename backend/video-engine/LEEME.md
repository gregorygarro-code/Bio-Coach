# Motor de vídeo de ejercicios

Aplicación backend que produce los vídeos de demostración de `media/3d/` (480×480, 3 s en bucle, 30 fps) con
un maniquí 3D procedural, los controla y los publica. Es un proceso aparte de la app: no se publica en Vercel
(ver `.vercelignore`) y la app solo consume los archivos resultantes.

```
studio/        maniquí (rig.js) y coreografías (ex.js, ex_gym.js); index.html las carga en el navegador
src/
  config.mjs   rutas, resolución, paralelismo, puerto (todo configurable por variables de entorno)
  catalog.mjs  lista de coreografías y su hash (coreografía + maniquí + ayudas + versión del motor)
  static.mjs   servidor de archivos del estudio (three.js desde node_modules, sin CDN)
  renderer.mjs Chromium sin ventana (Playwright) con N páginas en paralelo; control de posturas
  encoder.mjs  ffmpeg: MP4 (H.264) + WebM (VP9) + póster JPG
  quality.mjs  formato (480×480, 90 fotogramas) y estilo igual a los 103 vídeos originales
  bench.mjs    banco de pruebas del contador de repeticiones de la app (opcional)
  pipeline.mjs postura → render → codificación → calidad → publicación → banco
  api.mjs      API HTTP y cola de trabajos (para el panel)
ui/            panel web del motor
cli.mjs        línea de órdenes
test/          páginas de prueba (landmarks.html: MediaPipe; jumptest.html: salto con vuelo exacto)
```

## Instalación
Requisitos: Node ≥ 20, ffmpeg y Playwright con Chromium.
```bash
cd backend/video-engine
npm install                      # three.js y MediaPipe (el banco de pruebas)
npm install --no-save playwright # si no está instalado en el sistema; luego: npx playwright install chromium
```
En el entorno de desarrollo de la nube ya hay Chromium en /opt/pw-browsers y Playwright global:
`NODE_PATH=$(npm root -g) node cli.mjs …`.

## Uso diario
```bash
node cli.mjs status                      # qué coreografías cambiaron o faltan por publicar
node cli.mjs build                       # genera solo lo que cambió, en out/video/, y lo controla
node cli.mjs build changed --publish     # …y lo copia a media/3d (+ index.json y manifest.json)
node cli.mjs build burpee,sit_up --bench # ids concretos, con banco de pruebas del contador
node cli.mjs check                       # solo posturas (1 s): suelo, valores no válidos, bucle sin salto
node cli.mjs bench                       # banco del contador para todas
node cli.mjs serve                       # panel y API en http://127.0.0.1:8790
```
Después de publicar, sube la versión de caché de la app (`?v=` y `sw.js`) para que los clientes vean los vídeos.

**Incremental:** `media/3d/manifest.json` guarda el hash publicado de cada coreografía. Un cambio en una
coreografía regenera solo ese vídeo; un cambio en `rig.js` o en las ayudas de un archivo, los afectados.
Si cambias algo global (iluminación, códec), sube `engineVersion` en `src/config.mjs`.

**Paralelismo:** `CONFIG.pages` páginas de Chromium a la vez (mitad de los núcleos, máx. 4). 108 vídeos ≈ 10 min.

## Añadir un ejercicio
1. En la app: el ejercicio en `js/exercises.js` (con su `rep` para el contador y `view`, la vista de cámara).
2. Aquí: la coreografía en `studio/ex.js` o `studio/ex_gym.js` con el mismo id. Revisa la postura abriendo
   `node cli.mjs serve` → panel, o con `node cli.mjs build <id>` y mirando `out/video/<id>.mp4`.
3. `node cli.mjs build <id> --publish --bench`: debe salir ✓ en postura, estilo y contador.
4. `node tools/check-previews.mjs --videos` (desde la raíz) y subir la versión de caché.

## Controles de calidad (un vídeo no se publica si falla alguno)
- **Postura:** nada atraviesa el suelo, sin valores no válidos y la duración del ciclo (`dur`) divide los 3 s
  (si no, el bucle da un salto visible).
- **Formato:** 480×480 y 90 fotogramas en MP4 y WebM.
- **Estilo:** encuadre, centro, brillo del maniquí y tono del equipo dentro de los rangos de los originales.
- **Contador (con `--bench`, informativo):** se renderiza con la cámara que la app pide al cliente («De lado» o
  «De frente»), se pasa MediaPipe Pose (el mismo modelo que la app) y se reproducen 4 bucles con el código real
  de `js/exercises.js` (RepCounter) y `js/biomech.js` (TechniqueMonitor). Se comprueba que cuente las
  repeticiones del vídeo (±1) y que no salten alertas de técnica (el maniquí hace la técnica correcta).
  Si MediaPipe no detecta al maniquí (máquinas que tapan el cuerpo) se marca «no verificable».

## API (panel web)
| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/status` | coreografías y estado (`ok`, `stale` = cambió, `missing` = sin publicar) |
| POST | `/api/jobs` | `{"ids":"changed"\|"all"\|"a,b","publish":false,"bench":false}` → `{id}` |
| GET | `/api/jobs` · `/api/jobs/:id` | trabajos; el detalle incluye registro y resultados |

Seguridad: escucha solo en 127.0.0.1. Para exponerlo (`HOST=0.0.0.0`, Docker) exige `ENGINE_TOKEN` y la
cabecera `Authorization: Bearer <token>` en `/api/*`; si falta, no arranca. Los ids se validan contra el
catálogo (la entrada nunca es una ruta) y los archivos servidos no pueden salir de sus carpetas.

## Docker
```bash
docker build -f backend/video-engine/Dockerfile -t grego-video-engine .        # desde la raíz del repo
docker run --rm -p 8790:8790 -e ENGINE_TOKEN=$(openssl rand -hex 16) -v "$PWD/media/3d:/app/media/3d" grego-video-engine
```

## Estilo (igual que los vídeos originales)
Calibrado midiendo los 103 vídeos originales de `media/3d`; no cambiar sin volver a comparar:
- Fondo #f9f8f4, maniquí gris neutro claro (brillo medio ~190) y equipo gris pizarra mate (`0x1b1e25`).
- Bancos, asientos y cajas macizos (bloques hasta el suelo, sin patas), como en los originales.
- Objetivo angular (40°) y cámara ~6° más alta que el `el` de cada ejercicio.
- Encuadre automático: cuerpo, barra/mancuernas y piezas con `f:1` ocupan ~72 % del cuadro (con la sombra,
  ~77 % como los originales), centrados; columnas y rieles altos pueden salirse del cuadro. No hace falta `zoom`.
- Luces ligadas a la cámara: principal desde delante-izquierda y sombra corta hacia la izquierda del cuadro.
- Control: el motor mide cada vídeo nuevo (`src/quality.mjs`) y lo rechaza si se sale de esos rangos.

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
