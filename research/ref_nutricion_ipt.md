# Referencia: módulo 4 «Nutrición y suplementación deportiva» (IPT 2026)

_Resumen de la presentación que compartió el coach el 10-12-2026, y de cómo se aplica en la app (v92). El PDF no se
guarda en el repositorio porque es material del curso. Esta carpeta no se publica (`.vercelignore`)._

## 1. Contenido del módulo

### Bases

- **Composición corporal:** a igual peso, el músculo ocupa menos volumen que la grasa.
- **Tasa metabólica basal (TMB):**
  - Es entre el 60 y el 85 % del gasto diario.
  - La masa muscular es su mejor predictor.
  - Sube rápido hasta el año, poco a poco hasta los 20, se mantiene de 20 a 60 y baja después de los 60.
- **Gasto energético total:** se calcula como TMB × factor de actividad.

  | Actividad | Factor |
  |---|---|
  | Sedentaria | 1,2 |
  | Ligera | 1,375 |
  | Moderada | 1,55 |
  | Muy activa | 1,725 |
  | Extrema | 1,9 |

- **Acción termogénica de los alimentos (ATA):** es alrededor del 10 % del gasto.

  | Macronutriente | Gasto al digerirlo |
  |---|---|
  | Grasas | 0-5 % |
  | Carbohidratos | 5-10 % |
  | Proteínas | 20-30 % |

  La fórmula del módulo es: ATA = (g CHO × 4 × 0,07) + (g PROT × 4 × 0,27) + (g LIP × 9 × 0,025).
- **Energía por gramo:** carbohidratos 4 kcal, proteína 4 kcal y grasa 9 kcal.
- **Balance energético:**
  - Positivo: hipertrofia adiposa y/o muscular (esta última, si hay estímulo).
  - Negativo: pérdida de grasa y/o de músculo (esta última, si falta estímulo).
- **Hidratación:**
  - 40 ml por kg de peso al día.
  - Los días de entreno, además, 500 ml 2 h antes y 200 ml cada 15 min durante la sesión.

### Hipertrofia

- Superávit moderado, con un ritmo de alrededor del **1 % del peso al mes**. Ir más rápido acumula grasa.
- Ganar músculo comiendo de las reservas de grasa es recomposición. Es posible, pero menos eficaz a largo plazo.
- **Proteína:**

  | g/kg | Efecto |
  |---|---|
  | Menos de 1,2 | No es lo más adecuado |
  | Más de 1,2 | Puede ayudar |
  | 1,6-2,2 | Rango ideal |

  En veganos, algo más.
- El músculo es más sensible a la proteína durante las 24-48 h que siguen al entrenamiento.

### Pérdida de grasa

- Ritmo de **0,5-1 % del peso por semana**.
- **Proteína de 2,4-3 g/kg**, según lo agresivo del déficit. La proteína también ayuda por su ATA y porque sacia.
- **Minicut:**
  - Déficit de 500-1000 kcal durante 2-3 semanas como máximo.
  - Proteína de hasta 3 g/kg.
  - Carbohidratos alrededor del entrenamiento.
  - El entrenamiento mantiene el mismo volumen e intensidad.

### Recomposición

- Es posible en estos casos:
  - Al empezar a entrenar.
  - Tras un salto de calidad en la nutrición o el entrenamiento.
  - Al volver de una lesión o de un parón.
  - Con fármacos.
- Kcal dentro de **±500** del mantenimiento.
- Proteína de 1,2-2,2 g/kg.

### Estrategias

| Estrategia | En qué consiste |
|---|---|
| IIFYM (dieta flexible) | Cuadrar los macros. El 80 % de la comida es de calidad y el 20 % es libre |
| Clean eating | Macros con alimentos naturales, por porciones |
| Refeed | Subida planificada de las kcal, sobre todo de carbohidratos, durante el déficit. Según el módulo sube la leptina y la T3. No es un *cheat meal* |
| Ayuno intermitente | Ventanas 4/20, 6/18 y 8/16 |
| Cetogénica | Menos de 50 g de carbohidratos al día, 70-75 % de grasas y 20-25 % de proteínas. Requiere adaptarse (gripe keto) y no sirve para todos los perfiles |

**Ejemplo de reparto del módulo (aumento):**

- Gasto de 3500 kcal y meta de 3600 kcal, para 102 kg.
- Proteína: 204 g (2 g/kg).
- Grasas: 102 g (1 g/kg).
- Carbohidratos: el resto, 467 g.

### Suplementos

- **Creatina:**
  - Es el suplemento más estudiado, barato y eficaz.
  - **Carga:** 0,25-0,35 g/kg durante 5-7 días y después 0,07-0,1 g/kg.
  - **Solo mantenimiento:** 0,07-0,1 g/kg; la saturación llega en unos 60 días.
- **Whey:** proteína completa y rica en leucina; sirve para completar la proteína del día.
- Se mencionan también la cafeína, los aminoácidos, los precursores de óxido nítrico y los preentrenos, sin pautas concretas.

## 2. Qué cambió en la app (v92)

| Tema | Antes | Ahora (módulo) |
|---|---|---|
| Volumen | +10 % kcal | **+1 % del peso al mes** (kcal según peso y gasto) |
| Definición | −10 % y −20 % | **−0,5 % y −1 % del peso por semana** |
| Minicut | No había | **−750 kcal/día**, proteína 3 g/kg, aviso de 2-3 semanas como máximo |
| Proteína | 1,6-2,2 g/kg | Volumen 2,0 · recomposición 2,0 · definición **2,4** · intensa **2,7** · minicut **3,0** · vegana **+0,2** |
| Grasas por defecto | 0,8 g/kg | **1 g/kg** con mantenimiento o superávit (como el ejemplo del módulo) · 0,8 en déficit · 0,7 en minicut. Aviso si bajan del 20 % de las kcal |
| Agua | 35 ml/kg + 600 ml/h | **40 ml/kg + 500 ml 2 h antes + 200 ml cada 15 min** (días de entreno y de descanso por separado) |
| ATA | No se mostraba | Se muestra con la fórmula del módulo. No se suma al gasto porque el factor de actividad ya la incluye |
| Ritmo | Solo en la proyección | %/semana y kg/semana. Avisos si se pierde más del 1 %/semana, se gana más del ~1,5 %/mes o la recomposición se sale de ±500 kcal |
| Estrategia | No había | Flexible (80/20), comida real, ayuno 16/8 (menú de 3 comidas) y cetogénica (menos de 50 g de carbohidratos; el cliente ve una guía cetogénica en lugar del menú tico) |
| Refeed | No había | En déficit: 1 día por semana a mantenimiento, sumando los carbohidratos |
| Creatina | No había | Carga + mantenimiento o solo mantenimiento, con los g/día calculados por su peso y avisos por población |

## 3. Lo que no se adoptó, y por qué

- **«Monohidratada: poco soluble y más molestias»:** el monohidrato es la forma con más evidencia y la que recomienda
  la ISSN (Kreider 2017). Ninguna otra forma ha demostrado ser mejor, así que la app propone monohidrato. Con molestias
  digestivas, la opción es el protocolo de solo mantenimiento (sin carga).
- **«Subir la creatina un 15 % cada 45 días por saturación»:** no hay estudios que muestren que la absorción baje con
  el tiempo. No se aplica.
- **«Sin insulina no se engorda» y «el picoteo causa resistencia a la insulina»:**
  - Con las mismas kcal y proteína, ni la frecuencia de comidas (Schoenfeld 2015) ni el reparto de carbohidratos y grasas
    (Hall 2015 y 2017) cambian de forma relevante la pérdida de grasa.
  - La app trata el ayuno como una forma de organizar las comidas (adherencia), no como un efecto metabólico propio.
- **Comparativas evolutivas (el ser humano frente al león y la vaca):** son contexto, no cambian el cálculo.
- **Cafeína, preentrenos y aminoácidos:** el módulo no da pautas concretas. Si el coach quiere, se puede añadir la
  cafeína con la pauta de la ISSN (3-6 mg/kg) y sus precauciones (hipertensión, cardiopatía, embarazo, sueño).
