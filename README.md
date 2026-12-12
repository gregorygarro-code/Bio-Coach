# Grego Personal Coach

![Grego Personal Coach](brand/png/grego-og.png)

Plataforma de **coaching personal integral** de **Grego Personal Coach**: app de clientes y panel del coach.
Guía de marca y logos en [`brand/`](brand/guia.html). **Para arrancar con un cliente: [`LANZAMIENTO.md`](LANZAMIENTO.md).**

- **Valoración:** cuestionario adaptativo (salud, agenda, hábitos, gustos y mentalidad), PAR-Q, medidas, presión
  arterial (sentado y de pie), baterías de pruebas por perfil y laboratorio de saltos.
- **Programación:** motor en cascada de 6 capas (seguridad → propósito → logística → punto de partida → recuperación →
  adherencia), macrociclo por bloques, volumen semanal por músculo, 20 poblaciones especiales, 21 deportes en 7 familias
  y cuatro metodologías (series rectas, superseries, circuito y clase funcional).
- **Seguimiento:** adherencia real (sesiones y series frente a lo programado), check-in semanal con curva de motivación
  y alertas con mensaje sugerido para el coach.
- **Mentalidad y hábitos:** «Mi porqué», mapa del viaje por semanas, versión corta para días difíciles, planes
  «si… entonces», registro diario de hábitos con modo arcade, guía de nutrición y menú personalizado.
- **Entrenamiento guiado:** más de 220 ejercicios con vídeo 3D; con la cámara (opcional) detecta la postura con
  MediaPipe Pose, cuenta series y repeticiones y **corrige la técnica en tiempo real**, con el equipo que tenga cada
  cliente.

Todo el procesamiento ocurre **en tu navegador**: el vídeo nunca sale de tu equipo.

---

## ▶️ Cómo ejecutarlo

La app necesita abrirse desde un **servidor local** (no vale hacer doble clic en
`index.html`, porque los navegadores bloquean los módulos y la cámara en `file://`).

### Recomendado — Doble clic (Windows)
Haz doble clic en **`iniciar.bat`**. Levanta `server.py` (servidor estático **sin
caché**, así siempre ves la última versión) y abre la app.

### Alternativa — Python
```bash
python server.py
```
Luego abre: http://localhost:8000

> Sin `server.py` la app funciona igual en **modo invitado** (datos solo en este
> navegador). Con `python -m http.server` puede que el navegador cachee versiones
> viejas; usa **`server.py`** o recarga con **Ctrl+Shift+R**.

> La **primera vez** necesitas conexión a internet para descargar el modelo de
> IA (se cachea después). Usa **Chrome o Edge** para mejor rendimiento (usa la GPU).

---

## 🧭 Cómo se usa — Rutina guiada del día

La app **diseña la sesión por ti** combinando ejercicios variados. Solo eliges:

1. **Equipamiento** que tienes (peso corporal, mancuernas/KB, bandas, barra/banco).
2. **Grupo muscular:** Full body / Tren superior / Tren inferior / Core / Estiramiento.
3. **Objetivo de entrenamiento** — ajusta al instante series, repeticiones, descanso,
   carga recomendada, tempo **y qué ejercicios se eligen**:
   - **General / Salud** — 3 × 10-12, descanso 60s.
   - **Fuerza** — 4-5 × 4-6, descanso 150s, cargas altas, ejercicios compuestos.
   - **Hipertrofia** — 3-4 × 8-12, descanso 75s.
   - **Potencia** — 4-5 × 3-5, descanso 120s, movimientos explosivos.
   - **Resistencia muscular** — 2-3 × 15-20, descanso 40s.
   - **Pérdida de grasa** — 3 × 12-15, descanso corto (circuito) con cardio.
4. **Tiempo disponible:** 30, 45 o 60 min.

La app **genera la rutina** (calentamiento + principal + vuelta a la calma) con su
plan, esquema y duración estimada. Cada generación **combina distinto** para dar
variedad; con **🔄 Otra variante** obtienes una sesión nueva.

Pulsa **▶ Empezar rutina guiada**: verás la demo de cada ejercicio y la app
**avanza sola** — serie tras serie y ejercicio tras ejercicio — con descansos,
cuenta atrás, pitidos y voz, y **corrección de técnica por webcam** (esqueleto,
ángulos, conteo de reps). Una barra arriba muestra "Ejercicio X/N · Serie Y/Z".
Puedes **Saltar** o **Terminar** cuando quieras.

## 🔊 Sin mirar la pantalla
- **Cuenta atrás 3-2-1** y **número gigante** al iniciar cada serie.
- **Pitido + voz en cada repetición** y sonido al cumplir el objetivo.
- **Temporizador** para isométricos/estiramientos (pitidos finales + campana).

## 👤 Perfil (local)
- En la pestaña **Perfil** guardas tu información (edad, peso, altura, objetivo,
  días/semana, tiempo por sesión, **equipo disponible detallado con pesos**, nivel en
  entrenamiento biomecánico, lesiones/notas). **Ajusta automáticamente** el
  equipamiento, el objetivo, el tiempo y el nivel de la rutina guiada.
- **Equipo detallado:** mancuernas (pesos), kettlebell, bandas, balón medicinal,
  banca, rack de sentadillas, barra olímpica (peso), barra hexagonal, barra de
  dominadas, mat de yoga… con casillas y campo de pesos.
- El perfil y el progreso se guardan **en este navegador** (localStorage).
  El login/cuentas en la nube se retiró de momento (se reactivará más adelante).

## 📅 Otras pantallas
- **Calendario:** planifica tus cargas (objetivo + intensidad por día) y ve lo entrenado.
- **Historial / Progreso:** racha, volumen semanal y récords personales.
- **Ajustes:** cámara, espejo, modelo, descanso, sonido/voz, **accesibilidad**
  (tamaño de texto, alto contraste, reducir movimiento) y **nivel de dificultad**.

## 🏃 Ejercicios incluidos (211, todos con vídeo 3D)
Peso corporal, mancuernas, bandas, barra, landmine, máquinas, poleas, multipower y cardio (incluida la Guía IPT 2026).
Todo ejercicio por repeticiones tiene **contador automático** y **control de técnica**. Algunos ejemplos:
- **Tren inferior:** sentadilla, zancadas, peso muerto rumano, puente de glúteo, sentadilla búlgara, sentadilla con salto.
- **Tren superior:** flexiones, press de hombro, remo inclinado, face pull, elevaciones laterales,
  dominadas, fondos, press de banca, extensión de tríceps, remo al mentón, curl de bíceps, press con impulso.
- **Core:** plancha, crunch, elevación de piernas, escaladores, bicicleta, plancha lateral, bird dog, superman, saltos de tijera.
- **Full body / potencia:** swing (kettlebell), thruster.
- **Bajo impacto** (mayores/rehab): sentadilla a la silla, flexión en pared, marcha en el sitio, elevación de rodilla sentado.
- **Estiramientos / movilidad (14):** con temporizador y **cámara opcional**.

## 📅 Calendario (planificación de cargas y seguimiento)
- Vista mensual: **planifica** cada día (objetivo + intensidad ligero/medio/intenso + nota) y
  **revisa lo entrenado** (volumen de series realizado, tomado del historial).
- Toca un día para editar su plan o ver el detalle de lo hecho.

## 🔒 Privacidad
El **vídeo se procesa localmente** en tu navegador (nunca sale de tu equipo). Con cuenta, el perfil y
el progreso se guardan en Firestore, protegidos por reglas de acceso (ver `SECURITY.md`); en modo
invitado, solo en este navegador (`localStorage`).

## 🧩 Estructura
Mapa completo del código, datos y flujos: **[`ARCHITECTURE.md`](ARCHITECTURE.md)**. Seguridad: [`SECURITY.md`](SECURITY.md).
```
index.html · onboarding.html · trainer_dashboard.html   páginas (app del cliente, alta, panel del coach)
js/                      módulos ES sin compilación (catálogo, contador, técnica, saltos, panel…)
media/3d/                vídeos de demostración (los genera backend/video-engine)
backend/video-engine/    motor de vídeo: render, control de calidad, publicación, banco del contador
tests/                   pruebas: node --test tests/*.test.mjs
tools/check-previews.mjs control de demostraciones y estilo de los vídeos
firebase/                reglas y esquema de Firestore
server.py · iniciar.bat  servidor local de desarrollo
```

## ⚠️ Aviso
Es una herramienta de apoyo para el seguimiento y la técnica, no sustituye a un
profesional. Consulta a un especialista ante lesiones o dudas de salud.
