# Simulación: sesión funcional / cross training (trabajo modular IPT)

_Caso que compartió el coach el 11-12-2026 (foto del enunciado; no se guarda en el repositorio). Esta carpeta no se
publica (`.vercelignore`)._

## Caso
Gabriela, 34 años, 72 kg. Objetivo: reducción de grasa corporal. 3 días por semana. Sesión de 50-60 min:
- calentamiento 10 min (movilidad articular + activación neuromuscular);
- bloque técnico 10 min (aprendizaje de un patrón);
- bloque metabólico (WOD) 20-25 min;
- core / estabilidad 5-8 min;
- vuelta a la calma 5 min.

Debe incluir al menos un patrón de empuje, uno de tracción, uno de sentadilla, uno de bisagra y un ejercicio
metabólico.

## Supuestos de la simulación
Nivel intermedio (el caso no lo da), gusto por el cross training y equipo de box: mancuernas, kettlebell, bandas,
banco, rack, barra con discos, barra de dominadas, cajón, remo, bici, TRX, rueda y landmine. Bloque funcional en
AMRAP.

## Lo que genera la app (v97, semana 2, día 1 · ~60 min)
| Bloque | Examen | App | Minutos (app) |
|---|---|---|---|
| Calentamiento | 10 min | 3 de movilidad + 2 de activación | ~5 |
| Bloque técnico | 10 min | — (no existe) | — |
| Fuerza | — | Sentadilla copa, peso muerto rumano, press de pecho con landmine, remo con apoyo en el pecho y elevación lateral, 3 × 8-15, RIR 1-2, superseries | ~24 |
| WOD | 20-25 min | AMRAP 10 min: sentadilla en TRX 15 · press con impulso 12 · rodillas arriba 10 | 10 |
| Core | 5-8 min | Bird dog + escaladores, 2 series | ~5 |
| Cardio final | — | Bici suave | ~8 |
| Vuelta a la calma | 5 min | 9 estiramientos de 20 s | ~7-8 |

Los otros dos días son también de cuerpo completo:
- Día 2: step-ups, peso muerto rumano con landmine, press landmine y remo inclinado, con AMRAP de sentadilla en TRX,
  press de hombro y thruster.
- Día 3: sentadilla landmine, hip thrust, press de pecho con landmine y remo invertido, con AMRAP de sentadilla copa,
  press de hombro y cargada y press con mancuernas.

Volumen semanal en rango para los grupos grandes. Sin incidencias de seguridad ni de equipo.

## Requisitos
Empuje, tracción, sentadilla, bisagra y ejercicio metabólico: los cumple (en la fuerza y en el WOD).

## Diferencias con la estructura del examen
La app programa la pérdida de grasa como **fuerza + bloque funcional corto + cardio suave**: conserva masa muscular
en déficit. El examen pide una **clase funcional**: técnica de un patrón (10 min) + WOD largo (20-25 min), sin
bloque de fuerza aparte.
- No hay bloque técnico.
- El WOD dura como máximo 10-12 min en sesiones de 60 min.
- El calentamiento dura ~5 min, no 10.
- La sesión añade 8 min de cardio final que el examen no pide.

Para cumplir la rúbrica hoy, el coach tiene que editar la sesión a mano. Lo que falta en la app es un formato de
sesión «clase funcional / cross training» que genere esa estructura.

## Fallo encontrado y corregido (v97)
El AMRAP repetía la fuerza del día: peso muerto rumano con landmine en la fuerza y peso muerto rumano en el WOD.
Ahora el bloque funcional no repite otra versión del mismo ejercicio. La variante semanal tampoco repite la del
bloque funcional. En un WOD de 3, el tercero es de cuerpo completo antes que otra sentadilla.

## Con el formato «clase funcional / cross training» (v98)
Metodología «Clase funcional / cross training». Intermedio, equipo de box, 60 min, semana 2, día 1:

| Bloque | Examen | App | Minutos |
|---|---|---|---|
| Calentamiento | 10 min | 90/90, pases de hombro con banda y balanceos de pierna (movilidad) · puente de glúteo, pull-apart y dead bug (activación) · boxeo de sombra, saltos de patinador y marcha (activación neuromuscular) | ~10 |
| Bloque técnico | 10 min | Swing con kettlebell, EMOM 10 × 10 repeticiones, carga ligera-moderada (bisagra) | 10 |
| WOD | 20-25 min | AMRAP 20: sentadilla landmine 15 · peso muerto rumano con landmine 12 · press de pecho con landmine 10 · remo inclinado 12 · bici 1 min | 20 |
| Core | 5-8 min | 2 ejercicios por funciones, 2 series | ~5,5 |
| Vuelta a la calma | 5 min | Estiramientos de lo trabajado | ~4,5 |

Total ~51 min. Empuje, tracción, sentadilla, bisagra y metabólico: sí.

- Día 2: técnica de front squat; día 3: técnica de press con impulso. La sentadilla, la bisagra, el empuje y la
  tracción también están en cada WOD.
- La semana base acorta el WOD a 16 min, las de progreso lo repiten (20 min) y la descarga lo deja en 12.
