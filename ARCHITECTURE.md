# Arquitectura de Grego Personal Coach

Guía para quien llega nuevo al código: qué hay, cómo encaja y dónde tocar. Todo el texto de la app está
en español; el código también comenta en español.

## 1. Vista general

```
 Navegador del cliente / del coach                      Google Firebase            Vercel
 ┌─────────────────────────────────────────────┐        ┌───────────────────┐      ┌─────────────────────┐
 │ index.html  → js/app.js       (app cliente) │──Auth─▶│ Authentication     │      │ Hosting estático    │
 │ onboarding.html → js/onboarding.js          │        │ (email + clave)    │      │ (git push a main →  │
 │ trainer_dashboard.html → trainer_dashboard  │──────▶ │ Firestore          │      │  despliegue)        │
 │ sw.js (PWA, caché sin conexión)             │        │ (reglas: firebase/ │      │ cabeceras de        │
 │ Cámara → MediaPipe Pose (en el navegador)   │        │  firestore.rules)  │      │ seguridad: vercel.json│
 └─────────────────────────────────────────────┘        └───────────────────┘      └─────────────────────┘
        ▲ vídeos de demostración media/3d/*.mp4|webm|jpg
        │
 backend/video-engine  (fuera de la web: genera y controla esos vídeos; ver su LEEME.md)
```

- **Sin paso de compilación.** HTML + CSS + módulos ES nativos (`import … from './x.js?v=86'`). Lo que hay en
  el repositorio es exactamente lo que se publica (menos lo listado en `.vercelignore`).
- **Sin servidor propio.** Los datos viven en Firestore; la seguridad la dan las reglas de Firestore, no el
  código del navegador. La IA de visión (MediaPipe) corre en el dispositivo: la imagen nunca sale de él.
- **Dependencias externas** (por CDN, versiones fijas): Firebase 10.12.2 (`www.gstatic.com`), MediaPipe Tasks
  Vision 0.10.12 (`cdn.jsdelivr.net`) y su modelo (`storage.googleapis.com`). Están permitidas en la CSP.

## 2. Páginas y módulos

| Página | Módulo de entrada | Para quién |
|---|---|---|
| `index.html` | `js/app.js` | Cliente: rutina guiada, cámara y contador, calendario, hábitos, comida, perfil |
| `onboarding.html` | `js/onboarding.js` | Cliente nuevo: cuestionario (anamnesis) por pasos |
| `trainer_dashboard.html` | `js/trainer_dashboard.js` | Coach: clientes, valoración, programa, propuestas, ficha técnica, saltos, nutrición |
| `privacidad.html` | — | Política de privacidad |
| `admin.html` | — | Redirige al panel del coach |

Módulos (`js/`), agrupados por responsabilidad. Los marcados *puro* no tocan el DOM y se pueden probar en Node.

| Área | Archivo | Qué hace |
|---|---|---|
| Catálogo y programación | `exercises.js` *puro* | Biblioteca de ejercicios (230), equipamiento (combinado: `'dumbbell+bench'` = ambos a la vez, ver `usableWith`), clase funcional (`method: 'clase'` → `buildClassInner`: fases warmup → tech → cond → core → cooldown), dosis, progresiones por patrón, rutina guiada del día, **contador de repeticiones** (`RepCounter`) |
| | `generator.js` | Sistema experto de rutinas (bloques, lesiones → contraindicaciones) |
| | `cascade.js` *puro* | **Motor en cascada**: cruza todas las variables del cliente en 6 capas (seguridad → propósito → logística → punto de partida → recuperación → adherencia), decide el modo, el macrociclo y el bloque que toca, y deja escrito el porqué |
| | `sports.js` *puro* | Perfiles de deporte por familias (agarre, golpeo, raqueta, equipo, resistencia, rotación, mixto): datos que lee el motor |
| | `proposal.js` *puro* | Propuesta del bloque (mesociclo) que el coach revisa y aprueba |
| | `volume.js` *puro* | **Volumen semanal por músculo**: qué músculos cuenta cada ejercicio (1 el principal, ½ el secundario), el objetivo por músculo que decide la programación (zona, nivel, modo, bloque, deporte; ajustado al tiempo disponible) y el ajuste de las plantillas de la propuesta para cumplirlo |
| | `planner.js`, `prescribed.js` | Esqueleto mensual; plan publicado por el coach → sesión del cliente |
| | `ficha.js` *puro* | Ficha técnica del programa (lógica de selección para explicar al cliente) |
| Visión y técnica | `pose.js` | Carga MediaPipe Pose (GPU con respaldo a CPU) |
| | `biomech.js` *puro* | `TechniqueMonitor`: alertas de técnica por patrón; `MovementMatcher`: ¿coincide el movimiento? |
| | `utils.js` *puro* | Geometría (ángulos con corrección de proporción de imagen), suavizado, voz |
| | `jumplive.js` *puro + cámara* | Salto en vivo: tiempo de vuelo con parábola de gravedad conocida |
| | `jumplab.js` *puro*, `jumplab_ui.js` | Cálculos de saltos (CMJ, RSI, perfil F-V) y su pestaña en el panel |
| Cliente | `app.js` | La app del cliente (grande: ver índice de secciones con `grep -n "^// ===" js/app.js`) |
| | `adherence.js` *puro* | **Adherencia al entrenamiento**, aparte de los hábitos: asistencia (los días programados sin registro cuentan como no hechos; una sesión movida en la misma semana cuenta), completitud de series, intensidad frente a la fase y persistencia. Lee `habits/{día}.sessions` (resumen que guarda la app al terminar cada sesión guiada) y `assigned_plans`. Lo usan la vista general, la ficha del cliente, la cascada y la app del cliente |
| | `journey.js` *puro* | **Motivación**: mapa del viaje (qué puede sentir el cliente esta semana, por qué pasa y qué hacer, según el momento del proceso, la fase del bloque y su situación) y «Mi porqué». Textos por defecto editables por el coach (`coachProfile.journey`, biblioteca en `users/{coach}.journeyLib`) y porqué pulido (`coachProfile.why`) |
| | `checkin.js` *puro* | **Check-in semanal** (motivación, confianza, satisfacción 1-10 y dos preguntas abiertas; `clients_dossier/{id}.checkins` por lunes): cuándo preguntar, filas por semana con fase y adherencia, alertas, lectura para el cliente, mensaje sugerido según el estilo de acompañamiento y la curva como SVG en texto |
| | `hardday.js` *puro* | **Día difícil**: versión corta de la sesión del coach (~15-25 min, cuenta como hecha; `sessions[].short`) y planes «si… entonces» (`clients_dossier/{id}.ifThen`, con sugerencias a partir del cuestionario). El coach la permite o no con `coachProfile.allowShort` |
| | `blocks.js` *puro* | **Bloques publicados** (v110): deduce de `proposals` y `assigned_plans` (cada sesión es del bloque de su `proposalId`) el estado real de cada propuesta aprobada (en curso, próximo, terminado, reemplazado, sustituido/duplicado), el inicio del siguiente bloque, los choques entre bloques, el escalón (`reachedCount`) y, antes de publicar, qué bloques pisaría una propuesta (`conflicts`). El panel lo usa para el candado: nada se publica encima de un bloque sin «Reemplazar desde…» explícito |
| | `repdata.js` *puro* | **Datos por repetición para después del entrenamiento** (v109): `RepRecorder` recibe la señal filtrada del contador (`counter.val`), su fase y sus repeticiones y los avisos de `TechniqueMonitor`; al terminar la serie da fases (concéntrica/excéntrica según `concentricFirst`, pausas), recorrido, velocidad relativa, pérdida de velocidad (2 últimas frente a 2.ª-3.ª, con control de señal irregular), fallos y nota 0-100. Se guarda sin el detalle por repetición en el historial (`entry.q`) y por ejercicio en `habits/{día}.sessions[].tech` (`sessionTech`). `techAnalysis` alimenta la pestaña «Técnica» del coach y `clientTakeaways` las dos líneas del informe del cliente. Durante la serie no se muestra nada nuevo |
| | `privacy.js` *puro* | **Versión vigente del aviso de privacidad** y a quién pedirle aceptarla (`clients_dossier/{id}.privacyVersion` + `privacyAcceptedAt`). Al cambiar algo importante de `privacidad.html`, sube `PRIVACY_VERSION` |
| | `habits.js`, `arcade.js`, `meals.js`, `menu.js` | Hábitos (registro con 1-2 toques, gráficos plegados) y avatar compacto arriba (día, semana, mes e índice compuesto plegado en «Ver progreso»; se calcula de los registros diarios), menú personalizado |
| | `demos.js` | Animaciones 2D de respaldo cuando no hay vídeo 3D |
| | `audio.js`, `storage.js` | Sonidos; historial local (`localStorage`) |
| Coach | `trainer_dashboard.js` | Panel del coach en 3 pasos: Valorar (cuestionario, pruebas, saltos) → Programar (programa, propuesta, nutrición) → Seguir (hábitos y feedback) |
| | `intake.js` *puro* | Cuestionario del cliente: definición, validación y resumen para programar. Adaptativo: las preguntas del deporte y de la fecha solo aparecen cuando aplican (`when` con `eq`, `ne`, `has`, `filled`, `any`, `all`) |
| | `assess.js`, `coach_calc.js`, `nutri_view.js` | Valoración, antropometría y nutrición |
| Infraestructura | `firebase.js`, `firebase-config.js` | Firebase perezoso (Auth + Firestore). La config web es pública por diseño |
| | `demo.js` | Modo demostración (`?demo=1`): Firestore simulado en memoria |
| | `api.js`, `config.js` | Capa Supabase antigua (desactivada) e intérprete de peticiones en texto libre |

## 3. Datos (Firestore)

```
users/{uid}                         rol ('client' | 'coach' | 'admin'), nombre, email
clients_dossier/{uid}               expediente: intake (cuestionario), coachProfile (programa del coach),
                                    intakeReviewed / intakeClientSeen (última versión que vio cada parte: avisos de cambios)
  ├─ assigned_plans/{id}            sesiones publicadas por el coach (el cliente solo lee)
  ├─ proposals/{id}                 borradores de mesociclo (solo el coach)
  ├─ habits/{yyyy-mm-dd}            hábitos diarios (cliente y coach)
  ├─ feedback/{id}                  mensajes del coach (el cliente solo marca «leído»)
  ├─ jumps/{fecha}                  sesiones del laboratorio de saltos (coach)
  └─ evaluations/{id}               valoraciones físicas (coach)
```
Las reglas (`firebase/firestore.rules`) son la frontera de seguridad: el rol de coach solo se asigna a mano en
la consola. Se publican con `firebase deploy --only firestore:rules` (cuenta del propietario).

## 4. Flujos principales

1. **Alta del cliente:** `onboarding.html` crea la cuenta (rol `client`) y guarda el cuestionario en
   `clients_dossier/{uid}.intake`. El coach también puede darlo de alta desde el panel.
2. **Programación (motor en cascada):** `trainer_dashboard.js → cascadeFor()` junta el programa del coach, el
   cuestionario (`intake.js → derive`), las valoraciones, los saltos y los hábitos, y llama a `cascade.js`:
   - **Modo** (primer filtro: el propósito): rendimiento (deporte principal), fuerza, composición, salud o clínico
     (la seguridad manda). El modo decide la arquitectura en el tiempo; un deporte secundario solo modifica.
   - **Macrociclo** (`buildMacro`): sin fecha, ciclo que se repite (deportistas: adaptación → fuerza 5 sem →
     transferencia 4 sem); con fecha objetivo, cuenta atrás hasta la puesta a punto; en temporada, mantenimiento.
     Se fija al aprobar el primer bloque (`coachProfile.macroStart/macroAdapt/macroKey`) y se rehace si cambia
     objetivo, deporte, fecha o temporada (`macroKeyOf`). `blockAt(macro, fecha)` da el bloque que toca.
   - **Bloque** (`proposal.js`): fases por semana según el tipo (`blockPhases`), días alternos pesado (A) y dinámico
     (B), dosis por bloque (`blockDose` en exercises.js: básicos con carga a 3-6 reps y 2-3 min en fuerza máxima,
     `restMax`), ejercicios firma, potencia y prevención del deporte (`sports.js`), intervalos con su relación
     esfuerzo-pausa en transferencia, y la última semana de **descarga y pruebas**.
   - **Valoración → plan**: pruebas bajas bajan el escalón de su patrón (`tierAdj`), suman movilidad al
     calentamiento o core; el 1RM da la carga de partida (`kg`); la asimetría en saltos pone lo unilateral primero.
   - Determinista: con `rot` definido la selección usa una semilla, así que los mismos datos dan el mismo plan.
   - **Volumen por músculo** (`volume.js`):
     - `volumeTargets` decide el objetivo semanal por músculo según zona, nivel, modo, bloque y deporte.
     - `fitTargetsToTime` lo ajusta al tiempo de las sesiones.
     - `balanceTemplates` modifica las plantillas para cumplirlo: series, añadir, cambiar o quitar.
     - `stepsForWeek` mantiene los mismos músculos al rotar la variante de cada patrón. El escalón es fijo en todo el
       bloque (`blockTier(level, tierStep)`, también en la descarga) y sube uno por bloque aprobado (`tierStep`).
     - `musclesOf` usa un secundario canónico en empujes (tríceps) y tracciones (bíceps), para que rotar la variante
       no mueva volumen de un músculo a otro.
     - **Sobrecarga planificada** (v108): la plantilla es la semana de referencia; `weekGoal` da el objetivo de cada
       semana (la 1.ª de progreso = referencia; cada siguiente +10 % por músculo, mín. 1, sin pasar del máximo) y
       `balanceWeek` ajusta solo series (no ejercicios) hasta ±½ serie, con hasta un 10 % más de tiempo. En
       `proposal.js`, `weekPlan`/`planWeekSessions` lo aplican a una semana de la propuesta o ya publicada (con
       `locked` para no tocar las sesiones pasadas). Sin margen para más series, la semana se llama «Progreso».
     - La propuesta guarda `volume.targets` y `volume.log`; el panel lo muestra con `volumeReport`.
     - `sessionCap` fija el tope de series de cada día y `sessionTargets` reparte el objetivo semanal por sesión.
     - La sesión suelta (`fitSession`) usa ese mismo ajuste.
   - **Metodología** (`METHODS`, `blockSizeOf` y `mainSeconds` en exercises.js): series rectas (1), superseries (2) o
     circuito de 3. El generador, la estimación de tiempo, la propuesta, el plan publicado (`method`) y la app del
     cliente (vista y cola de ejecución) usan el mismo tamaño de bloque. «auto» prueba las tres y se queda con la que
     deja más descanso sin perder volumen; desde 75 min es la opción por defecto.
   El coach ve las decisiones en «Lo que decide el sistema» (pestaña Programa) y en la **ficha técnica**
   (`ficha.js`); al aprobar se publica cada sesión en `assigned_plans` y el bloque queda bloqueado (`blocks.js`): una
   propuesta que pisa sus fechas no se publica salvo con «Reemplazar desde…», que nunca toca las sesiones pasadas. La app del cliente la lee
   (`prescribed.js`) y la convierte en rutina guiada.
3. **Sesión con cámara (contador):**
   `cámara → MediaPipe (pose.js) → puntos 2D + proporción de imagen → LandmarkSmoother (utils.js)`
   `→ RepCounter.update(ex.rep.measure(lm))` (exercises.js) y `→ TechniqueMonitor.observe(lm, counter)` (biomech.js).
   - Cada ejercicio define `rep: { measure, effort, effortThresh, resetThresh }` (umbrales de diseño, vista de
     lado) o `rep: { measure, adaptive:true, minRange }` (poleas, máquinas, muñeca…: umbrales relativos).
   - El contador filtra picos (mediana de 5), exige fases ≥120-200 ms, y si el recorrido visible es amplio
     pero no llega al umbral (cámara en ángulo) usa umbrales relativos; con señal errática no cuenta.
   - `view` de cada ejercicio dice al cliente dónde poner la cámara; el banco de pruebas usa esa vista.
4. **Estructura de la sesión (`buildGuidedPlan`, exercises.js):** calentamiento → **fuerza** (prioridad) →
   funcional/abdomen → caminata opcional → flexibilidad. Los principales se hacen en circuitos de
   `BLOCK_SIZE = 3` ejercicios, `INTRA_REST = 20` s entre estaciones y descanso entre vueltas acotado por
   `clampRest()` a `REST_MIN`–`REST_MAX` (90-120 s; hasta `REST_HEAVY` = 180 s si el paso trae `restMax`, solo
   en los bloques de fuerza máxima). `mainSeconds()` estima el tiempo con esa misma estructura
   (la usan el generador, `generator.js` y `prescribed.js`). Una prueba exige que la fuerza (principal + abdomen)
   sea ≥ 50 % del tiempo y que cada fase secundaria ocupe menos que ella.
5. **Flexibilidad (final de la sesión):** `flexBlock()` (exercises.js) calcula los grupos musculares de los
   ejercicios de la sesión (`regionsOf`: músculos principales + patrón) y elige el mínimo de estiramientos que
   los cubren (`STRETCH_TARGETS`), con estiramientos de 20 s (30 s en mayores). Propósito: rango de movimiento (no recuperación ni
   prevención de lesiones; ver la ficha técnica y CHANGELOG v84). Una prueba verifica la cobertura completa.
6. **Saltos (panel del coach):** pestaña Saltos → «Empezar en vivo» (`jumplive.js`): calibra 1 s de pie, detecta
   cada salto y añade el intento. El vídeo a cámara lenta queda como alternativa (y para el drop jump).

## 5. Versiones y caché

Cada `import`/`<script>` lleva `?v=NN` y `sw.js` tiene `const V = 'vNN'`. **Al publicar cambios, sube el número
en todos los archivos a la vez** (si no, los clientes con la PWA instalada seguirán con la versión anterior):
```bash
grep -rl "?v=109" --include=*.html --include=*.js . | xargs sed -i 's/?v=109/?v=110/g'; sed -i "s/const V = 'v109'/const V = 'v110'/" sw.js
```
`data/exercises.json` es una exportación del catálogo (la lee `generator.js`); regenérala si cambias ejercicios o su equipo.

## 6. Desarrollo, pruebas y publicación

```bash
python3 server.py                     # http://localhost:8000 (o iniciar.bat en Windows); ?demo=1 sin Firebase
node --test tests/*.test.mjs          # pruebas: contador, técnica, saltos, catálogo, rutinas, modo arcade y motor en cascada (Node ≥ 20, sin instalar nada)
node tools/check-previews.mjs --videos --style   # cada ejercicio tiene vídeo/animación y los vídeos cumplen el estilo
git push origin main                  # Vercel despliega solo (bio-coach.vercel.app)
```

**Añadir un ejercicio:** (1) entrada en `js/exercises.js` con `rep` (o `type:'hold'` si es por tiempo), `view`,
`cues` y equipamiento; (2) coreografía y vídeo con `backend/video-engine` (`node cli.mjs build <id> --publish
--bench`); (3) `node --test tests/*.test.mjs` y `tools/check-previews.mjs`; (4) subir `?v=`.

## 7. Convenciones

- HTML desde plantillas: todo dato que venga de un usuario o de Firestore pasa por `esc()`/`escHTML()` antes de
  `innerHTML`. Nada de `onclick="…"` en línea ni `<script>` en línea (la CSP los bloquea).
- Módulos *puros* sin DOM siempre que se pueda (se prueban en Node).
- Los textos visibles van en español neutro; los comentarios explican el porqué.
- Seguridad: ver [`SECURITY.md`](SECURITY.md).
- Material de referencia del coach (no se publica): `research/`, p. ej. `research/ref_crossfitness_ipt.md`.
- **Reglas de claridad** (acordadas con el coach): (1) el conocimiento entra como datos, no como pantallas (un deporte
  nuevo = una entrada en `sports.js`); (2) el coach tiene un solo flujo, Valorar → Programar → Seguir: lo nuevo se
  integra en uno de esos pasos, nunca como pestaña nueva; (3) el cliente solo ve qué toca hoy y su progreso, sin
  pestañas nuevas, y lo avanzado plegado; (4) una mejora solo entra si cambia lo que hace el cliente o lo que decide el
  coach.
