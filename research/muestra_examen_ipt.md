# Muestra: hipertrofia 4 días (práctica de examen IPT)

_Ejemplo de práctica que compartió el coach el 10-12-2026 («Práctica para examen final»). Este archivo recoge cómo
programarlo en la app; el PDF no se guarda en el repositorio. Esta carpeta no se publica (`.vercelignore`)._

## Caso

Javier Jara, 24 años, 5 años de gimnasio. Objetivo: hipertrofia. 4 días por semana, 1:15 h por sesión.

| Músculos | Series por semana (objetivo) | En la muestra |
|---|---|---|
| Pectoral · Deltoides · Dorsal · Glúteo | 15–20 | 15 · 15 · 16 · 19 |
| Cuádriceps · Isquiosurales | 12–17 | 14 · 13 |
| Bíceps · Tríceps | 10–15 | 11 · 11 |
| Gastrocnemios | 5–10 | 7 |

Regla de conteo: cada serie cuenta para los músculos principales del ejercicio (máximo 2).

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

Metodología en la app: bloques de 3 ejercicios (A1-A2-A3) con 20 s entre estaciones y 2 min entre vueltas. Así la
fuerza ocupa unos 34-38 min (más calentamiento y vuelta a la calma); en series rectas serían unos 70 min.

## Cómo cargarla en la app

1. Panel del coach › cliente › **Propuesta** › «Importar una sesión exacta (JSON)».
2. Pega el JSON del día, ponle título (p. ej. «Día 1 · Torso A»), la fecha del primer día y «Repetir cada semana × 4».
3. Repite con los otros 3 días (cada uno en su día de la semana).

## JSON por día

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

## Huecos detectados (mejoras propuestas, sin aplicar)

- Sesiones de 75-90 min: hoy el máximo es 60.
- Objetivo de series por músculo y contador semanal en la propuesta.
- Añadir o cambiar ejercicios en el editor de la propuesta.
- Campo de metodología (series rectas, superseries, biseries…) por bloque.
