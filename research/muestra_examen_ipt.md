# Muestra: hipertrofia 4 días (práctica de examen IPT)

_Ejemplo de práctica que compartió el coach el 10-12-2026 («Práctica para examen final»). Este archivo recoge cómo
programarlo en la app; el PDF no se guarda en el repositorio. Esta carpeta no se publica (`.vercelignore`)._

## Caso

Javier Jara, 24 años, 5 años de gimnasio. Objetivo: hipertrofia. 4 días por semana, 1:15 h por sesión.

| Músculos | Series por semana (objetivo) | En la muestra (conteo del curso) |
|---|---|---|
| Pectoral · Deltoides · Dorsal · Glúteo | 15–20 | 15 · 15 · 16 · 19 |
| Cuádriceps · Isquiosurales | 12–17 | 14 · 13 |
| Bíceps · Tríceps | 10–15 | 11 · 11 |
| Gastrocnemios | 5–10 | 7 |

**Dos formas de contar.** El curso cuenta la serie completa para los dos músculos principales del ejercicio: así la
muestra cumple toda la tabla, y es la versión para el examen. La app (v92) cuenta de forma fraccional (Pelland 2024):
1 serie al músculo principal y ½ al secundario. Con ese criterio, los resultados de la muestra son estos:

| Músculo | Series | Estado |
|---|---|---|
| Pectoral | 15 | En rango |
| Espalda | 16 | En rango |
| Deltoides | 13 | En rango |
| Bíceps | 9 | Bajo |
| Tríceps | 5,5 | Bajo |
| Cuádriceps | 14 | En rango |
| Isquiosurales | 14,5 | En rango |
| Glúteo | 15,5 | En rango |
| Gemelos | 7 | En rango |

El tríceps y el bíceps solo reciben trabajo indirecto (presses y remos), así que el contador de la app los marca.

**Variante opcional (recomendación de la app):** consiste en tres cambios.

- Curl con barra Z a 4 series.
- Extensión de tríceps en polea 3 × 10-12 el día 1.
- Press francés con mancuernas 3 × 10-12 el día 3.

Con ella, en conteo fraccional quedan todos en rango (bíceps 10 y tríceps 11,5). En el conteo del curso el tríceps
sube a 17, un poco por encima de 15. Es una decisión del coach: para el examen, la versión original.

## Rutina (torso / pierna × 2)

| Día | Ejercicio | Series × reps | RIR | Cadencia | Descanso |
|---|---|---|---|---|---|
| 1 · Torso A | Press de banca | 4 × 6-8 | 2-3 | 3-0-1-0 | 120 s |
| | Jalón al pecho | 4 × 8-10 | 1-2 | 2-0-1-1 | 120 s |
| | Elevaciones laterales | 4 × 12-15 | 0-1 | 2-0-1-1 | 120 s |
| | Press de hombros sentado | 4 × 8-10 | 1-2 | 3-0-1-0 | 120 s |
| | Remo con barra prono | 4 × 8-10 | 1-2 | 2-0-1-1 | 120 s |
| | Curl con barra Z | 3 × 10-12 | 0-1 | 2-0-1-1 | 90 s |
| 2 · Pierna A | Sentadilla trasera | 4 × 6-8 | 2-3 | 3-0-1-0 | 120 s |
| | Curl femoral en máquina | 3 × 10-12 | 0-1 | 2-0-1-1 | 120 s |
| | Talones en multipower | 4 × 10-15 | 0-1 | 2-1-1-1 | 120 s |
| | Buenos días | 4 × 8-10 | 2-3 | 3-0-1-0 | 120 s |
| | Prensa de piernas | 3 × 10-12 | 1-2 | 2-0-1-0 | 120 s |
| | Hip thrust | 3 × 8-12 | 1-2 | 2-0-1-1 | 90 s |
| 3 · Torso B | Press inclinado con mancuernas | 4 × 8-10 | 1-2 | 3-0-1-0 | 120 s |
| | Dominadas | 4 × 6-10 | 1-2 | 2-0-1-1 | 120 s |
| | Face pull en polea | 3 × 12-15 | 0-1 | 2-0-1-1 | 120 s |
| | Fondos en paralelas | 3 × 8-12 | 1-2 | 2-0-1-0 | 120 s |
| | Remo en polea baja | 4 × 10-12 | 1-2 | 2-0-1-1 | 120 s |
| | Cruce de poleas | 4 × 12-15 | 0-1 | 2-0-1-1 | 90 s |
| 4 · Pierna B | Sentadilla hack | 4 × 8-10 | 1-2 | 3-0-1-0 | 120 s |
| | Curl femoral sentado | 3 × 10-12 | 0-1 | 2-0-1-1 | 120 s |
| | Talones en prensa | 3 × 12-15 | 0-1 | 2-1-1-1 | 120 s |
| | Sentadilla búlgara | 3 × 8-10 | 1-2 | 2-0-1-0 | 120 s |
| | Peso muerto rumano | 3 × 8-10 | 1-2 | 3-0-1-0 | 120 s |
| | Hip thrust en multipower | 2 × 10-12 | 0-1 | 2-0-1-1 | 90 s |

Metodología: desde la v92 se elige al importar. Con 75 minutos caben **series rectas**: la fuerza ocupa 48-57 min y
quedan unos 8 min de calentamiento y 5 min de estiramientos. Con superseries ocupa 34-47 min y con circuito de 3, unos
30 min.

## Cómo cargarla en la app

1. Panel del coach › cliente › **Propuesta** › «Importar una sesión exacta (JSON)».
2. Pega el JSON del día y ponle título (p. ej. «Día 1 · Torso A»).
3. Elige la fecha del primer día, «Repetir cada semana × 4» y la metodología **«Series rectas»**.
4. Repite con los otros 3 días, cada uno en su día de la semana.

## JSON por día (versión del examen)

**Día 1 · Torso A**

```json
[{"id": "bench", "phase": "main", "mode": "reps", "sets": 4, "reps": "6-8", "rir": "2-3", "rest": 120, "tempo": "3-0-1-0", "cat": "Básico"},
 {"id": "jalon_pecho", "phase": "main", "mode": "reps", "sets": 4, "reps": "8-10", "rir": "1-2", "rest": 120, "tempo": "2-0-1-1", "cat": "Accesorio"},
 {"id": "lateral", "phase": "main", "mode": "reps", "sets": 4, "reps": "12-15", "rir": "0-1", "rest": 120, "tempo": "2-0-1-1", "cat": "Aislamiento"},
 {"id": "press_hombros_sentado", "phase": "main", "mode": "reps", "sets": 4, "reps": "8-10", "rir": "1-2", "rest": 120, "tempo": "3-0-1-0", "cat": "Accesorio"},
 {"id": "remo_barra_prono", "phase": "main", "mode": "reps", "sets": 4, "reps": "8-10", "rir": "1-2", "rest": 120, "tempo": "2-0-1-1", "cat": "Accesorio"},
 {"id": "curl_barra_z", "phase": "main", "mode": "reps", "sets": 3, "reps": "10-12", "rir": "0-1", "rest": 90, "tempo": "2-0-1-1", "cat": "Aislamiento"}]
```

**Día 2 · Pierna A**

```json
[{"id": "sentadilla_trasera", "phase": "main", "mode": "reps", "sets": 4, "reps": "6-8", "rir": "2-3", "rest": 120, "tempo": "3-0-1-0", "cat": "Básico"},
 {"id": "curl_femoral", "phase": "main", "mode": "reps", "sets": 3, "reps": "10-12", "rir": "0-1", "rest": 120, "tempo": "2-0-1-1", "cat": "Aislamiento"},
 {"id": "talones_smith", "phase": "main", "mode": "reps", "sets": 4, "reps": "10-15", "rir": "0-1", "rest": 120, "tempo": "2-1-1-1", "cat": "Aislamiento"},
 {"id": "buenos_dias", "phase": "main", "mode": "reps", "sets": 4, "reps": "8-10", "rir": "2-3", "rest": 120, "tempo": "3-0-1-0", "cat": "Básico"},
 {"id": "prensa_piernas", "phase": "main", "mode": "reps", "sets": 3, "reps": "10-12", "rir": "1-2", "rest": 120, "tempo": "2-0-1-0", "cat": "Accesorio"},
 {"id": "hip_thrust", "phase": "main", "mode": "reps", "sets": 3, "reps": "8-12", "rir": "1-2", "rest": 90, "tempo": "2-0-1-1", "cat": "Accesorio"}]
```

**Día 3 · Torso B**

```json
[{"id": "press_inclinado_mancuernas", "phase": "main", "mode": "reps", "sets": 4, "reps": "8-10", "rir": "1-2", "rest": 120, "tempo": "3-0-1-0", "cat": "Accesorio"},
 {"id": "pullup", "phase": "main", "mode": "reps", "sets": 4, "reps": "6-10", "rir": "1-2", "rest": 120, "tempo": "2-0-1-1", "cat": "Accesorio"},
 {"id": "face_pull_polea", "phase": "main", "mode": "reps", "sets": 3, "reps": "12-15", "rir": "0-1", "rest": 120, "tempo": "2-0-1-1", "cat": "Aislamiento"},
 {"id": "fondos_paralelas", "phase": "main", "mode": "reps", "sets": 3, "reps": "8-12", "rir": "1-2", "rest": 120, "tempo": "2-0-1-0", "cat": "Accesorio"},
 {"id": "remo_polea_baja", "phase": "main", "mode": "reps", "sets": 4, "reps": "10-12", "rir": "1-2", "rest": 120, "tempo": "2-0-1-1", "cat": "Accesorio"},
 {"id": "cruce_poleas", "phase": "main", "mode": "reps", "sets": 4, "reps": "12-15", "rir": "0-1", "rest": 90, "tempo": "2-0-1-1", "cat": "Aislamiento"}]
```

**Día 4 · Pierna B**

```json
[{"id": "sentadilla_hack", "phase": "main", "mode": "reps", "sets": 4, "reps": "8-10", "rir": "1-2", "rest": 120, "tempo": "3-0-1-0", "cat": "Accesorio"},
 {"id": "curl_femoral_sentado", "phase": "main", "mode": "reps", "sets": 3, "reps": "10-12", "rir": "0-1", "rest": 120, "tempo": "2-0-1-1", "cat": "Aislamiento"},
 {"id": "talones_prensa", "phase": "main", "mode": "reps", "sets": 3, "reps": "12-15", "rir": "0-1", "rest": 120, "tempo": "2-1-1-1", "cat": "Aislamiento"},
 {"id": "bulgarian", "phase": "main", "mode": "reps", "sets": 3, "reps": "8-10", "rir": "1-2", "rest": 120, "tempo": "2-0-1-0", "cat": "Accesorio"},
 {"id": "rdl", "phase": "main", "mode": "reps", "sets": 3, "reps": "8-10", "rir": "1-2", "rest": 120, "tempo": "3-0-1-0", "cat": "Accesorio"},
 {"id": "hip_thrust_smith", "phase": "main", "mode": "reps", "sets": 2, "reps": "10-12", "rir": "0-1", "rest": 90, "tempo": "2-0-1-1", "cat": "Aislamiento"}]
```

**Variante opcional.** Cambia `"sets": 3` por `4` en el curl con barra Z y añade estos pasos al final del array:

- Día 1: `{"id": "triceps_polea", "phase": "main", "mode": "reps", "sets": 3, "reps": "10-12", "rir": "0-1", "rest": 90, "tempo": "2-0-1-1", "cat": "Aislamiento"}`
- Día 3: `{"id": "press_frances_mancuernas", "phase": "main", "mode": "reps", "sets": 3, "reps": "10-12", "rir": "0-1", "rest": 90, "tempo": "2-0-1-1", "cat": "Aislamiento"}`

## Huecos detectados (resueltos en la v92)

- Sesiones de 75 y 90 minutos.
- Objetivo de series por músculo calculado por el sistema, con contador semanal en la propuesta.
- Añadir, cambiar y quitar ejercicios en el editor de la propuesta.
- Metodología: series rectas, superseries o circuito de 3; también automática.

**Lo que haría la app sola con este caso** (hipertrofia, nivel avanzado, 4 días de 75 min):

- Objetivo de 12-20 series para los músculos grandes, 10-16 para bíceps y tríceps y 7-12 para gemelos.
- Superseries los días de torso y series rectas los de pierna.
- Los 9 músculos en rango con su propio conteo.
