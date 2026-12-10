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
| Catálogo y programación | `exercises.js` *puro* | Biblioteca de ejercicios (211), equipamiento, dosis, progresiones por patrón, rutina guiada del día, **contador de repeticiones** (`RepCounter`) |
| | `generator.js` | Sistema experto de rutinas (bloques, lesiones → contraindicaciones) |
| | `proposal.js` *puro* | Propuesta de mesociclo que el coach revisa y aprueba |
| | `planner.js`, `prescribed.js` | Esqueleto mensual; plan publicado por el coach → sesión del cliente |
| | `ficha.js` *puro* | Ficha técnica del programa (lógica de selección para explicar al cliente) |
| Visión y técnica | `pose.js` | Carga MediaPipe Pose (GPU con respaldo a CPU) |
| | `biomech.js` *puro* | `TechniqueMonitor`: alertas de técnica por patrón; `MovementMatcher`: ¿coincide el movimiento? |
| | `utils.js` *puro* | Geometría (ángulos con corrección de proporción de imagen), suavizado, voz |
| | `jumplive.js` *puro + cámara* | Salto en vivo: tiempo de vuelo con parábola de gravedad conocida |
| | `jumplab.js` *puro*, `jumplab_ui.js` | Cálculos de saltos (CMJ, RSI, perfil F-V) y su pestaña en el panel |
| Cliente | `app.js` | La app del cliente (grande: ver índice de secciones con `grep -n "^// ===" js/app.js`) |
| | `habits.js`, `arcade.js`, `meals.js`, `menu.js` | Hábitos (registro con 1-2 toques, gráficos plegados) y avatar compacto arriba (día, semana, mes e índice compuesto plegado en «Ver progreso»; se calcula de los registros diarios), menú personalizado |
| | `demos.js` | Animaciones 2D de respaldo cuando no hay vídeo 3D |
| | `audio.js`, `storage.js` | Sonidos; historial local (`localStorage`) |
| Coach | `trainer_dashboard.js` | Panel del coach (pestañas) |
| | `intake.js` *puro* | Cuestionario del cliente: definición, validación y resumen para programar |
| | `assess.js`, `coach_calc.js`, `nutri_view.js` | Valoración, antropometría y nutrición |
| Infraestructura | `firebase.js`, `firebase-config.js` | Firebase perezoso (Auth + Firestore). La config web es pública por diseño |
| | `demo.js` | Modo demostración (`?demo=1`): Firestore simulado en memoria |
| | `api.js`, `config.js` | Capa Supabase antigua (desactivada) e intérprete de peticiones en texto libre |

## 3. Datos (Firestore)

```
users/{uid}                         rol ('client' | 'coach' | 'admin'), nombre, email
clients_dossier/{uid}               expediente: intake (cuestionario), coachProfile (programa del coach)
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
2. **Programación:** en el panel, `proposal.js` sugiere un mesociclo a partir del cuestionario
   (`intake.js → derive`), el coach lo ajusta, mira la **ficha técnica** (`ficha.js`) y al aprobar se publica
   cada sesión en `assigned_plans`. La app del cliente la lee (`prescribed.js`) y la convierte en rutina guiada.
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
   `clampRest()` a `REST_MIN`–`REST_MAX` (90-120 s). `mainSeconds()` estima el tiempo con esa misma estructura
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
grep -rl "?v=88" --include=*.html --include=*.js . | xargs sed -i 's/?v=88/?v=89/g'; sed -i "s/const V = 'v88'/const V = 'v89'/" sw.js
```
`data/exercises.json` es una exportación del catálogo para usos externos; regenérala si cambias ejercicios.

## 6. Desarrollo, pruebas y publicación

```bash
python3 server.py                     # http://localhost:8000 (o iniciar.bat en Windows); ?demo=1 sin Firebase
node --test tests/*.test.mjs          # pruebas: contador, técnica, saltos, catálogo, rutinas y modo arcade (Node ≥ 20, sin instalar nada)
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
