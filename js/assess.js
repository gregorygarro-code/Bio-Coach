// Evaluación de capacidades sin material (suelo, silla, pared y cronómetro del teléfono).
// Definiciones de cada prueba (protocolo, puntuación, precauciones), baterías por tipo de cliente
// y calificación en 5 niveles con referencias por edad y sexo. Módulo puro: sin DOM.
//
// Referencias: levantarse del suelo (Sitting-Rising Test, Brito/Araújo 2012); flexiones (ACSM);
// Senior Fitness Test completo (Rikli y Jones): 30 s silla, flexiones de codo, 2 min de marcha o 6 min de caminata,
// alcance sentado en la silla, alcance detrás de la espalda y 8-Foot Up-and-Go;
// levantarse y caminar 3 m (Timed Up and Go: Bohannon 2006, Shumway-Cook 2000); equilibrio en una
// pierna (Springer 2007); índice de Ruffier-Dickson. Plancha, sentadilla en pared, sentadilla a una
// pierna y rodilla a la pared usan referencias prácticas de campo (orientativas). Bird dog y WOD de referencia
// (Cindy y Fran modificados): módulo Crossfitness IPT 2026 (research/ref_crossfitness_ipt.md). Los WOD no tienen
// baremo: se califican contra la marca anterior del propio cliente (level null → «Sin calificar»).

export const LEVELS = ['', 'Muy bajo', 'Bajo', 'Regular', 'Bueno', 'Excelente'];
const nf = v => String(Math.round(v * 10) / 10).replace('.', ',');

// ---------- Tablas de referencia ----------
const band = age => age < 30 ? 0 : age < 40 ? 1 : age < 50 ? 2 : age < 60 ? 3 : 4;   // 20-29 … 60-69
// Flexiones (ACSM): umbrales mínimos de Excelente, Muy bueno→Bueno, Bueno→Regular, Regular→Bajo
const PUSH = {
  M: [[36, 29, 22, 17], [30, 22, 17, 12], [25, 17, 13, 10], [21, 13, 10, 7], [18, 11, 8, 5]],
  F: [[30, 21, 15, 10], [27, 20, 13, 8], [24, 15, 11, 5], [21, 11, 7, 2], [17, 12, 5, 2]],
};
const ageRow = (age, rows) => { const i = age < 65 ? 0 : age < 70 ? 1 : age < 75 ? 2 : age < 80 ? 3 : age < 85 ? 4 : age < 90 ? 5 : 6; return rows[i]; };
// Senior Fitness Test: rango normal (percentil 25-75) por edad 60-64 … 90-94
const CHAIR = { F: [[12,17],[11,16],[10,15],[10,15],[9,14],[8,13],[4,11]], M: [[14,19],[12,18],[12,17],[11,17],[10,15],[8,14],[7,12]] };
const STEP2 = { F: [[75,107],[73,107],[68,101],[68,100],[60,90],[55,85],[44,72]], M: [[87,115],[86,116],[80,110],[73,109],[71,103],[59,91],[52,86]] };
// Senior Fitness Test (Rikli y Jones): resto de pruebas, mismo formato. Brazos y caminata 6 min (de yardas) y alcance
// en silla (de pulgadas) convertidos al sistema métrico. 8-Foot Up-and-Go: [percentil 25 (lento), percentil 75 (rápido)] en s.
const ARMCURL = { F: [[13,19],[12,18],[12,17],[11,17],[10,16],[10,15],[8,13]], M: [[16,22],[15,21],[14,21],[13,19],[13,19],[11,17],[10,14]] };
const CHAIRREACH = { F: [[-1.3,12.7],[-1.3,11.4],[-2.5,10.2],[-3.8,8.9],[-5.1,7.6],[-6.4,6.4],[-11.4,2.5]],
                     M: [[-6.4,10.2],[-7.6,7.6],[-7.6,7.6],[-10.2,5.1],[-14,3.8],[-14,1.3],[-16.5,-1.3]] };
const UPGO = { F: [[6.0,4.4],[6.4,4.8],[7.1,4.9],[7.4,5.2],[8.7,5.7],[9.6,6.2],[11.5,7.3]], M: [[5.6,3.8],[5.7,4.3],[6.0,4.2],[7.2,4.6],[7.6,5.2],[8.9,5.5],[10.0,6.2]] };
const WALK6 = { F: [[498,604],[457,581],[439,562],[393,535],[352,494],[311,466],[251,402]], M: [[558,672],[512,640],[498,622],[430,585],[407,553],[347,521],[279,457]] };
const sgn = v => (v > 0 ? '+' : '') + nf(v);
const sftRef = (c, txt) => `Rango normal ${c.age < 60 ? '(referencia de 60-64 años; no hay normas para menores)' : `para ${c.age} años`}: ${txt}`;
const SLS = age => age < 40 ? 43.5 : age < 50 ? 40.4 : age < 60 ? 36.9 : age < 70 ? 26.9 : age < 80 ? 15 : 6.2;   // equilibrio, media en s
const TUG = age => age < 70 ? 8.1 : age < 80 ? 9.2 : 11.3;                                                     // TUG, media en s
const WALL = { M: [100, 75, 50, 25], F: [60, 45, 35, 20] };                                                     // sentadilla en pared, s

// Nivel por umbrales descendentes [E, B, R, Bajo] (más es mejor)
const byMin = (v, t) => v >= t[0] ? 5 : v >= t[1] ? 4 : v >= t[2] ? 3 : v >= t[3] ? 2 : 1;
// Nivel dentro de un rango normal [lo, hi]
const byRange = (v, [lo, hi]) => v > hi ? 5 : v >= (lo + hi) / 2 ? 4 : v >= lo ? 3 : v >= lo - 3 ? 2 : 1;

// Precauciones comunes de los WOD de referencia: llevan la FC al 90 % de la máxima con lactato > 10 mmol/L
// (Kliszczewicz 2015, Fernández-Fernández 2015)
const WOD_CAUTIONS = [
  { parq: true, msg: 'PAR-Q+ con alguna respuesta afirmativa: no lo hagas sin autorización médica.', skip: true },
  { pops: ['cardiopatia', 'cirrosis', 'embarazo', 'epoc'], msg: 'Cardiopatía, cirrosis, EPOC o embarazo: no lo hagas (esfuerzo máximo, FC cerca del 90 % de la máxima).', skip: true },
  { pops: ['adulto_mayor', 'osteoporosis'], msg: 'Adulto mayor u osteoporosis: usa la marcha de 2 min o el Ruffier en su lugar.', skip: true },
  { pops: ['hipertension'], msg: 'Hipertensión: mide la presión antes; no lo hagas si supera 160/100. Que respire sin bloquear el aire.' },
  { pops: ['asma'], msg: 'Asma: inhalador a mano; detén ante silbidos o falta de aire.' },
  { zones: ['hombro', 'lumbar', 'rodilla'], msg: 'Molestia de hombro, zona lumbar o rodilla (las zonas que más se lesionan en CrossFit): adapta el movimiento o sáltalo.' },
];
const noNorm = () => ({ level: null, ref: 'Sin baremo: compáralo con su marca anterior (misma variante).' });

// ---------- Pruebas ----------
// kind: reps | secs | sides (izq./der.) | choice | sitrise | ruffier
// timer: { mode:'down'|'up', s } · area: capacidad que mide · tip: qué trabajar si sale bajo
// benchmark: sin baremo; se compara con la marca anterior (con la misma variante)
export const TESTS = {
  sit_rise: {
    name: 'Levantarse del suelo sin manos', area: 'Funcionalidad global', kind: 'sitrise',
    goal: 'Mide de forma global fuerza, movilidad, equilibrio y coordinación. Es una de las pruebas que mejor resume la autonomía física.',
    setup: 'Suelo despejado y blando (alfombra o esterilla). Ropa cómoda y descalzo o en medias antideslizantes.',
    steps: [
      'De pie, explica que debe sentarse en el suelo y luego levantarse usando el menor número de apoyos posible.',
      'Puede cruzar las piernas o no; no importa la velocidad.',
      'Al bajar, cuenta cada apoyo extra: mano, antebrazo, rodilla o lateral de la pierna, y apoyarse en la propia pierna con la mano.',
      'Al subir, cuenta igual cada apoyo extra.',
      'Anota también cada pérdida de equilibrio clara (tambaleo).',
      'Haz 2 intentos y quédate con el mejor.',
    ],
    scoring: 'Empieza con 10 puntos (5 para bajar y 5 para subir). Se resta 1 por cada apoyo y 0,5 por cada pérdida de equilibrio.',
    stop: 'Dolor articular, mareo o miedo a caerse.',
    errors: 'Contar el impulso con los brazos como apoyo (no lo es si no toca nada); olvidar los desequilibrios.',
    cautions: [
      { zones: ['rodilla', 'cadera', 'lumbar'], pops: ['artrosis'], msg: 'Artrosis o molestia en rodilla, cadera o zona lumbar: hazlo solo si no hay dolor y permite los apoyos que necesite.' },
      { pops: ['adulto_mayor', 'osteoporosis'], msg: 'Quédate al lado, sobre superficie blanda, listo para asistir.' },
      { pops: ['embarazo'], msg: 'Embarazo: usa apoyos libremente; no lo califiques como bajo.', skip: true },
      { ortho: true, msg: 'Hipotensión ortostática en la valoración: que se levante despacio, con apoyo cerca, y se quede de pie unos segundos antes de seguir.' },
    ],
    rate: v => ({ level: v >= 10 ? 5 : v >= 8 ? 4 : v >= 6 ? 3 : v >= 3.5 ? 2 : 1,
      ref: '10 excelente · 8-9,5 bueno · 6-7,5 regular · 3,5-5,5 bajo · 0-3 muy bajo' }),
    tip: 'Practicar bajar y subir del suelo con apoyos decrecientes, sentadilla profunda y movilidad de cadera y tobillo.',
  },
  pushups: {
    name: 'Flexiones máximas', area: 'Fuerza tren superior', kind: 'reps', variants: [['estandar', 'Estándar (pies)'], ['rodillas', 'Con rodillas apoyadas']],
    goal: 'Fuerza y resistencia de pecho, hombros, tríceps y estabilidad del tronco.',
    setup: 'Suelo. Hombres en posición estándar; mujeres normalmente con rodillas apoyadas (como en la tabla de referencia).',
    steps: [
      'Manos a la anchura de los hombros, cuerpo recto de cabeza a talones (o a rodillas).',
      'Baja hasta que el pecho quede a un puño del suelo y sube con los brazos estirados.',
      'Ritmo continuo, sin descansar arriba más de 2 s.',
      'Cuenta solo las repeticiones con buena técnica; termina cuando no pueda mantenerla en 2 repeticiones seguidas.',
    ],
    scoring: 'Número de repeticiones correctas.',
    stop: 'Dolor en hombro, codo o muñeca; la cadera se hunde de forma repetida.',
    errors: 'Bajar poco, hundir la cadera, abrir mucho los codos.',
    cautions: [
      { zones: ['hombro', 'muñeca', 'codo'], msg: 'Molestia en hombro, codo o muñeca: usa flexiones inclinadas en pared o sáltala.' },
      { pops: ['embarazo', 'posparto'], msg: 'Embarazo o posparto: inclinadas en pared o rodillas, sin calificar con la tabla.', skip: true },
      { pops: ['cardiopatia', 'cirrosis'], msg: 'Cardiopatía o cirrosis: sin apnea (Valsalva); detén ante cualquier síntoma.' },
    ],
    rate: (v, c, d) => {
      const t = PUSH[c.sex === 'M' && d.variant !== 'rodillas' ? 'M' : 'F'][band(c.age)];
      return { level: byMin(v, t), ref: `Para ${c.sex === 'M' ? 'hombre' : 'mujer'} de ${c.age} años: excelente ≥ ${t[0]} · bueno ≥ ${t[1]} · regular ≥ ${t[2]} · bajo ≥ ${t[3]}${c.sex === 'M' && d.variant === 'rodillas' ? ' (con rodillas: se usa la tabla femenina, orientativa)' : ''}` };
    },
    tip: 'Flexiones inclinadas progresando a suelo, press y remo; 2-3 series cerca del fallo técnico 2 veces por semana.',
  },
  plank: {
    name: 'Plancha frontal', area: 'Core', kind: 'secs', timer: { mode: 'up' },
    goal: 'Resistencia de la musculatura del tronco para estabilizar la columna.',
    setup: 'Suelo. Cronómetro.',
    steps: [
      'Antebrazos en el suelo, codos bajo los hombros, cuerpo recto de cabeza a talones.',
      'Inicia el cronómetro cuando esté alineado.',
      'Corrige una vez si la cadera sube o baja; detén el tiempo a la segunda pérdida de alineación.',
    ],
    scoring: 'Segundos con buena técnica.',
    stop: 'Dolor lumbar o de hombro.',
    errors: 'Cadera muy alta, zona lumbar hundida, contener la respiración.',
    cautions: [
      { zones: ['lumbar'], pops: ['lumbalgia'], msg: 'Molestia lumbar: detén ante el mínimo dolor; puedes hacerla con rodillas apoyadas.' },
      { pops: ['embarazo', 'posparto'], msg: 'Embarazo o posparto (posible diástasis): no la hagas; usa pruebas de pie.', skip: true },
      { pops: ['hipertension'], msg: 'Hipertensión: que respire de forma continua, sin bloquear el aire.' },
      { pops: ['cardiopatia', 'cirrosis'], msg: 'Cardiopatía o cirrosis: sin apnea (Valsalva); detén ante cualquier síntoma.' },
    ],
    rate: v => ({ level: byMin(v, [120, 90, 60, 30]), ref: 'Referencia práctica: ≥ 120 s excelente · 90 bueno · 60 regular · 30 bajo' }),
    tip: 'Plancha y plancha lateral en series de 20-40 s, bird-dog y dead bug.',
  },
  wall_sit: {
    name: 'Sentadilla isométrica en pared', area: 'Fuerza tren inferior', kind: 'secs', timer: { mode: 'up' },
    goal: 'Resistencia de cuádriceps y glúteos sin material.',
    setup: 'Pared lisa y cronómetro.',
    steps: [
      'Espalda apoyada en la pared, deslízate hasta que rodillas y caderas queden a 90°.',
      'Pies a la anchura de la cadera, rodillas encima de los tobillos, brazos sueltos (no sobre los muslos).',
      'Inicia el cronómetro; detén cuando no pueda mantener la posición o suba más de 10°.',
    ],
    scoring: 'Segundos en la posición.',
    stop: 'Dolor de rodilla.',
    errors: 'Apoyar las manos en los muslos, quedarse más alto de 90°.',
    cautions: [
      { zones: ['rodilla'], pops: ['artrosis'], msg: 'Artrosis o molestia de rodilla: hazla a 45° (más alta) y no la califiques con la tabla.' },
      { pops: ['hipertension'], msg: 'Hipertensión: que respire de forma continua; detén si se marea.' },
      { pops: ['cardiopatia', 'cirrosis'], msg: 'Cardiopatía o cirrosis: sin apnea (Valsalva); detén ante cualquier síntoma.' },
    ],
    rate: (v, c) => { const t = WALL[c.sex === 'M' ? 'M' : 'F']; return { level: byMin(v, t), ref: `Referencia práctica (${c.sex === 'M' ? 'hombre' : 'mujer'}): excelente ≥ ${t[0]} s · bueno ≥ ${t[1]} · regular ≥ ${t[2]} · bajo ≥ ${t[3]}` }; },
    tip: 'Sentadilla, zancada y sentadilla en pared 3 × 30-45 s.',
  },
  pistol_chair: {
    name: 'Sentadilla a una pierna hasta la silla', area: 'Fuerza tren inferior', kind: 'sides', unit: 'reps', max: 15,
    goal: 'Fuerza de pierna por lado y detección de diferencias entre piernas.',
    setup: 'Silla estable contra la pared (asiento a la altura de la rodilla).',
    steps: [
      'De pie delante de la silla, sobre una pierna, la otra estirada al frente.',
      'Baja controlado hasta rozar el asiento (sin sentarse ni descansar) y sube sin impulso.',
      'Brazos al frente. Máximo 15 repeticiones por pierna.',
      'Repite con la otra pierna tras 1 min de descanso.',
    ],
    scoring: 'Repeticiones correctas con cada pierna (máx. 15). Se califica la pierna más débil.',
    stop: 'Dolor de rodilla o cadera; la rodilla se va claramente hacia dentro.',
    errors: 'Dejarse caer en la silla, impulsarse con el tronco, rodilla hacia dentro.',
    cautions: [{ zones: ['rodilla', 'cadera', 'tobillo'], pops: ['artrosis'], msg: 'Artrosis o molestia en rodilla, cadera o tobillo: usa una silla más alta o sáltala.' }],
    rate: v => ({ level: byMin(v, [12, 8, 4, 1]), ref: 'Referencia práctica por pierna: ≥ 12 excelente · 8 bueno · 4 regular · 1 bajo' }),
    asym: (l, r) => Math.abs(l - r) >= Math.max(2, Math.max(l, r) * 0.2),
    comps: [['rodilla', 'Rodilla hacia dentro'], ['tronco_in', 'El tronco rota hacia dentro'], ['tronco_out', 'El tronco rota hacia fuera'], ['pelvis', 'La cadera del lado libre sube o cae']],
    tip: 'Sentadilla búlgara, step-up y sentadilla a una pierna asistida; empezar por la pierna débil.',
  },
  chair30: {
    name: 'Sentarse y levantarse de la silla en 30 s', area: 'Fuerza tren inferior', kind: 'reps', timer: { mode: 'down', s: 30 },
    goal: 'Fuerza de piernas para actividades diarias (levantarse, subir escaleras).',
    setup: 'Silla sin brazos de unos 43 cm de altura, apoyada contra la pared.',
    steps: [
      'Sentado en el centro de la silla, espalda recta, pies apoyados y brazos cruzados sobre el pecho.',
      'A la señal, levantarse por completo y volver a sentarse tantas veces como pueda en 30 s.',
      'Haz 1-2 repeticiones de práctica antes.',
      'Si al final está a más de la mitad de la subida, cuenta esa repetición.',
    ],
    scoring: 'Repeticiones completas en 30 s.',
    stop: 'Dolor, mareo o falta de aire.',
    errors: 'No extender del todo caderas y rodillas arriba; impulsarse con los brazos.',
    cautions: [{ zones: ['rodilla', 'cadera'], pops: ['artrosis'], msg: 'Artrosis o molestia en rodilla o cadera: ritmo cómodo; detén ante dolor.' }],
    rate: (v, c) => { const r = ageRow(Math.max(60, c.age), CHAIR[c.sex === 'M' ? 'M' : 'F']);
      return { level: byRange(v, r), ref: `Rango normal ${c.age < 60 ? '(referencia de 60-64 años; no hay normas para menores)' : `para ${c.age} años`}: ${r[0]}-${r[1]} reps · < 8 indica riesgo de perder autonomía` }; },
    tip: 'Sentadilla a la silla, step-up y subir escaleras; 3 días por semana.',
  },
  tug: {
    name: 'Levantarse, caminar 3 m y volver', area: 'Movilidad y riesgo de caídas', kind: 'secs', timer: { mode: 'up' }, lowerBetter: true,
    goal: 'Agilidad y equilibrio dinámico; detecta riesgo de caídas.',
    setup: 'Silla con brazos contra la pared y una marca a 3 m (unos 4 pasos largos de adulto, o medido con la cinta métrica).',
    steps: [
      'Sentado, espalda apoyada, manos en los muslos y su calzado habitual.',
      'A la señal: levantarse, caminar a paso rápido pero seguro hasta la marca, girar, volver y sentarse.',
      'Cronometra desde «ya» hasta que la espalda vuelve a apoyarse.',
      'Haz 1 intento de práctica y 2 cronometrados; quédate con el mejor.',
    ],
    scoring: 'Segundos (menos es mejor).',
    stop: 'Inestabilidad clara: camina a su lado.',
    errors: 'Dejar que corra; no contar hasta que se sienta del todo.',
    cautions: [
      { ortho: true, msg: 'Hipotensión ortostática: que se levante de la silla despacio y espere unos segundos antes de caminar.' },{ pops: ['adulto_mayor', 'osteoporosis'], msg: 'Camina a su lado durante toda la prueba.' }],
    rate: (v, c) => { const n = TUG(Math.max(60, c.age));
      return { level: v <= n - 1.5 ? 5 : v <= n ? 4 : v <= 12 ? 3 : v < 13.5 ? 2 : 1,
        ref: `Media para su edad: ${nf(n)} s · ≥ 13,5 s indica riesgo de caídas`, flag: v >= 13.5 ? 'Riesgo de caídas: prioriza equilibrio y fuerza de piernas.' : '' }; },
    tip: 'Trabajo de equilibrio diario, levantarse de la silla y caminar con cambios de dirección.',
  },
  single_leg: {
    name: 'Equilibrio sobre una pierna', area: 'Equilibrio', kind: 'sides', unit: 's', timer: { mode: 'up' }, max: 45,
    goal: 'Equilibrio estático y control del tobillo y la cadera.',
    setup: 'Suelo firme, descalzo, junto a una pared por seguridad. Cronómetro.',
    steps: [
      'Brazos cruzados sobre el pecho, mirada al frente, ojos abiertos.',
      'Levanta un pie sin apoyarlo en la otra pierna e inicia el cronómetro.',
      'Detén cuando apoye el pie, descruce los brazos, mueva el pie de apoyo o llegue a 45 s.',
      'Haz las dos piernas; hasta 3 intentos por pierna, quédate con el mejor.',
    ],
    scoring: 'Segundos con cada pierna (máx. 45). Se califica la pierna más débil.',
    stop: 'Si se va a caer, ayúdale; no es un fallo de la prueba.',
    errors: 'Apoyar el pie en la otra pierna; dejar que use los brazos.',
    cautions: [{ pops: ['adulto_mayor', 'osteoporosis', 'embarazo'], msg: 'Junto a una pared o silla y contigo al lado.' }],
    rate: (v, c) => { const n = SLS(c.age);
      return { level: v >= 45 ? 5 : v >= n ? 4 : v >= n * 0.7 ? 3 : v >= n * 0.4 ? 2 : 1,
        ref: `Media para su edad: ${nf(n)} s (máx. 45)`, flag: v < 5 ? 'Menos de 5 s sobre una pierna: mayor riesgo de caídas.' : '' }; },
    asym: (l, r) => Math.abs(l - r) >= Math.max(5, Math.max(l, r) * 0.25),
    tip: 'Equilibrio en una pierna al lavarse los dientes, peso muerto a una pierna y trabajo de tobillo.',
  },
  step2min: {
    name: 'Marcha en el sitio 2 minutos', area: 'Resistencia cardiovascular', kind: 'reps', unit: 'pasos', timer: { mode: 'down', s: 120 },
    goal: 'Resistencia aeróbica sin necesidad de espacio para caminar.',
    setup: 'Elige esta o la caminata de 6 min (no hacen falta las dos). Junto a una pared: marca la altura media entre la rótula y la cresta de la cadera (con cinta adhesiva o un post-it).',
    steps: [
      'A la señal, marchar en el sitio elevando cada rodilla hasta la marca durante 2 minutos.',
      'Cuenta solo las veces que la rodilla derecha llega a la marca.',
      'Puede apoyarse en la pared y parar a descansar sin detener el cronómetro.',
      'Avisa a los 60 y 90 s.',
    ],
    scoring: 'Número de pasos de la rodilla derecha en 2 min.',
    stop: 'Mareo, dolor en el pecho o falta de aire excesiva.',
    errors: 'Contar pasos que no llegan a la marca.',
    cautions: [
      { pops: ['hipertension'], msg: 'Hipertensión: mide la presión antes; no la hagas si supera 160/100.' },
      { pops: ['cardiopatia', 'asma', 'epoc'], msg: 'Cardiopatía, asma o EPOC: ritmo cómodo; detén ante dolor en el pecho, silbidos o falta de aire desproporcionada.' },
      { zones: ['rodilla', 'cadera'], pops: ['artrosis'], msg: 'Artrosis o molestia en rodilla o cadera: baja la altura de la marca y anótalo.' },
    ],
    rate: (v, c) => { const r = ageRow(Math.max(60, c.age), STEP2[c.sex === 'M' ? 'M' : 'F']);
      return { level: byRange(v, r), ref: `Rango normal ${c.age < 60 ? '(referencia de 60-64 años)' : `para ${c.age} años`}: ${r[0]}-${r[1]} pasos · < 65 indica riesgo de perder autonomía` }; },
    tip: 'Caminar a paso ligero 20-30 min la mayoría de días y subir escaleras.',
  },
  arm_curl: {
    name: 'Flexiones de codo en 30 s (Arm Curl)', area: 'Fuerza tren superior', kind: 'reps', timer: { mode: 'down', s: 30 },
    goal: 'Fuerza del tren superior para tareas diarias (cargar la compra, levantar a un nieto).',
    setup: 'Silla sin brazos y una mancuerna de 2,27 kg (5 lb) para mujeres o de 3,63 kg (8 lb) para hombres.',
    steps: [
      'Sentado hacia el lado del brazo dominante, espalda recta y pies apoyados.',
      'Mancuerna en la mano, brazo estirado junto a la silla y palma hacia el cuerpo.',
      'A la señal, flexionar el codo girando la palma hacia arriba y volver a estirar del todo, tantas veces como pueda en 30 s.',
      'El codo queda pegado al cuerpo. Haz 1-2 repeticiones de práctica antes.',
    ],
    scoring: 'Repeticiones completas en 30 s. Si al final está a más de la mitad de la subida, cuenta esa repetición.',
    stop: 'Dolor de codo, hombro o muñeca.',
    errors: 'Recorrido incompleto; balancear el tronco; despegar el codo.',
    cautions: [{ zones: ['codo', 'hombro', 'muñeca'], msg: 'Molestia de codo, hombro o muñeca: usa una carga menor y anótalo, o sáltala.' },
      { pops: ['hipertension'], msg: 'Hipertensión: que respire durante todo el movimiento, sin bloquear el aire.' }],
    rate: (v, c) => { const r = ageRow(Math.max(60, c.age), ARMCURL[c.sex === 'M' ? 'M' : 'F']);
      return { level: byRange(v, r), ref: sftRef(c, `${r[0]}-${r[1]} reps · < 11 indica riesgo de perder autonomía`),
        flag: c.age >= 60 && v < 11 ? 'Fuerza del tren superior en zona de riesgo: prioriza empuje y tracción con carga ligera.' : '' }; },
    tip: 'Remo con banda, curl y press con mancuernas ligeras 2-3 días por semana.',
  },
  chair_reach: {
    name: 'Alcance sentado en la silla (Chair Sit-and-Reach)', area: 'Flexibilidad', kind: 'reps', unit: 'cm', signed: true,
    goal: 'Flexibilidad de isquiotibiales y zona lumbar, en una postura segura para personas mayores.',
    setup: 'Silla sin brazos de unos 43 cm contra la pared y una regla o cinta métrica.',
    steps: [
      'Sentado en el borde de la silla: una pierna doblada con el pie apoyado y la otra estirada al frente, talón en el suelo y tobillo a 90°.',
      'Manos una sobre otra con los dedos medios igualados. Inclínate desde la cadera, despacio y con la espalda recta, hacia la punta del pie.',
      'Mantén 2 segundos. Haz 2 intentos con la pierna preferida y quédate con el mejor.',
      'Mide desde la punta de los dedos medios hasta la punta del zapato: negativo si no llega y positivo si la pasa.',
    ],
    scoring: 'Centímetros: negativo si no llega a la punta del pie, positivo si la pasa.',
    stop: 'Dolor lumbar o en la parte de atrás de la pierna.',
    errors: 'Doblar la rodilla de la pierna estirada; rebotar; redondear la espalda.',
    cautions: [{ pops: ['osteoporosis'], msg: 'Osteoporosis: no flexiones la columna; inclínate solo desde la cadera con la espalda recta, o sáltala.' },
      { zones: ['lumbar', 'cadera'], pops: ['lumbalgia'], msg: 'Dolor lumbar o de cadera: sin rebotes y solo hasta donde no duela.' }],
    rate: (v, c) => { const r = ageRow(Math.max(60, c.age), CHAIRREACH[c.sex === 'M' ? 'M' : 'F']);
      return { level: v > r[1] ? 5 : v >= (r[0] + r[1]) / 2 ? 4 : v >= r[0] ? 3 : v >= r[0] - 5 ? 2 : 1, ref: sftRef(c, `${sgn(r[0])} a ${sgn(r[1])} cm`) }; },
    tip: 'Estiramiento de isquios y movilidad de cadera a diario; bisagra de cadera con un palo.',
  },
  up_go_8ft: {
    name: 'Levantarse, caminar 2,44 m y volver (8-Foot Up-and-Go)', area: 'Agilidad y equilibrio dinámico', kind: 'secs', timer: { mode: 'up' }, lowerBetter: true,
    goal: 'Agilidad y equilibrio dinámico para moverse con seguridad (bajar del autobús, ir a abrir la puerta).',
    setup: 'Silla sin brazos de unos 43 cm contra la pared y un cono a 2,44 m (8 pies) del borde delantero de la silla.',
    steps: [
      'Sentado, manos en los muslos y pies apoyados, uno algo adelantado.',
      'A la señal, levantarse, caminar lo más rápido posible (sin correr), rodear el cono y volver a sentarse.',
      'Cronometra desde «ya» hasta que se sienta. Haz 1 intento de práctica y 2 cronometrados; quédate con el mejor.',
    ],
    scoring: 'Segundos con una décima (menos es mejor).',
    stop: 'Inestabilidad clara: camina a su lado.',
    errors: 'Dejar que corra; parar el cronómetro antes de que se siente del todo.',
    cautions: [{ ortho: true, msg: 'Hipotensión ortostática: que se levante de la silla despacio y espere unos segundos antes de caminar.' },
      { pops: ['adulto_mayor', 'osteoporosis'], msg: 'Camina a su lado durante toda la prueba.' }],
    rate: (v, c) => { const r = ageRow(Math.max(60, c.age), UPGO[c.sex === 'M' ? 'M' : 'F']);
      return { level: v < r[1] ? 5 : v <= (r[0] + r[1]) / 2 ? 4 : v <= r[0] ? 3 : v <= 9 ? 2 : 1,
        ref: sftRef(c, `${nf(r[1])}-${nf(r[0])} s · > 9 s indica riesgo de perder movilidad`),
        flag: v > 9 ? 'Agilidad en zona de riesgo de caídas: prioriza equilibrio, fuerza de piernas y caminar con cambios de dirección.' : '' }; },
    tip: 'Levantarse de la silla, caminar con giros y trabajo de equilibrio a diario.',
  },
  walk6: {
    name: 'Caminata de 6 minutos', area: 'Resistencia cardiovascular', kind: 'reps', unit: 'm', timer: { mode: 'down', s: 360 },
    goal: 'Resistencia aeróbica para caminar, hacer recados o viajar.',
    setup: 'Elige esta o la marcha de 2 min (no hacen falta las dos). Recorrido rectangular de 45,7 m (p. ej. 18,3 × 4,6 m) con marcas cada 4,6 m y sillas fuera por si necesita descansar.',
    steps: [
      'Hazla la última de la batería.',
      'A la señal, caminar lo más rápido posible (sin correr) alrededor del recorrido durante 6 minutos. Puede parar a descansar en una silla; el cronómetro sigue.',
      'Cuenta las vueltas y avisa cuando falten 3 y 2 minutos.',
      'Al terminar, que se quede en la marca más cercana y siga moviéndose despacio. Metros = vueltas × 45,7 + lo de la última vuelta.',
    ],
    scoring: 'Metros recorridos en 6 minutos.',
    stop: 'Mareo, dolor en el pecho, falta de aire desproporcionada o dolor en las piernas.',
    errors: 'Dejar que corra; no avisar del tiempo; contar mal las vueltas.',
    cautions: [
      { pops: ['hipertension'], msg: 'Hipertensión: mide la presión antes; no la hagas si supera 160/100.' },
      { pops: ['cardiopatia', 'asma', 'epoc'], msg: 'Cardiopatía, asma o EPOC: ritmo cómodo; detén ante dolor en el pecho, silbidos o falta de aire desproporcionada.' },
      { zones: ['rodilla', 'cadera', 'tobillo'], pops: ['artrosis'], msg: 'Artrosis o molestia de rodilla, cadera o tobillo: a su ritmo, con descansos si los necesita.' },
    ],
    rate: (v, c) => { const r = ageRow(Math.max(60, c.age), WALK6[c.sex === 'M' ? 'M' : 'F']);
      return { level: v > r[1] ? 5 : v >= (r[0] + r[1]) / 2 ? 4 : v >= r[0] ? 3 : v >= r[0] - 30 ? 2 : 1,
        ref: sftRef(c, `${r[0]}-${r[1]} m · < 320 m indica riesgo de perder autonomía`),
        flag: c.age >= 60 && v < 320 ? 'Resistencia en zona de riesgo: caminatas cortas y frecuentes que crezcan cada semana.' : '' }; },
    tip: 'Caminar a paso ligero 20-30 min la mayoría de días, sumando minutos poco a poco.',
  },
  ruffier: {
    name: 'Prueba de Ruffier (30 sentadillas)', area: 'Resistencia cardiovascular', kind: 'ruffier', timer: { mode: 'down', s: 45 },
    goal: 'Respuesta y recuperación del corazón ante un esfuerzo breve. Sin material: solo contar el pulso.',
    setup: 'Cronómetro. Enséñale a tomarse el pulso en la muñeca o el cuello (cuenta 15 s y multiplica por 4).',
    steps: [
      'Tras 5 min tumbado o sentado en reposo, toma el pulso: P0.',
      'De pie, 30 sentadillas completas en 45 s (brazos al frente, siguiendo el cronómetro).',
      'Nada más terminar, tumbado, toma el pulso: P1.',
      'Al minuto de haber terminado, toma el pulso de nuevo: P2.',
    ],
    scoring: 'Índice = (P0 + P1 + P2 − 200) / 10. Menos es mejor.',
    stop: 'Mareo, dolor en el pecho, palpitaciones o falta de aire desproporcionada.',
    errors: 'Hacer las sentadillas más lentas o incompletas; tardar en tomar P1.',
    cautions: [
      { parq: true, msg: 'PAR-Q+ con alguna respuesta afirmativa: no la hagas sin autorización médica.', skip: true },
      { pops: ['hipertension', 'embarazo', 'cardiopatia', 'cirrosis'], msg: 'Hipertensión, embarazo, cardiopatía o cirrosis: no la hagas sin autorización médica.', skip: true },
      { pops: ['asma', 'epoc'], msg: 'Asma o EPOC: inhalador a mano; detén ante silbidos o falta de aire desproporcionada.' },
      { zones: ['rodilla'], msg: 'Molestia de rodilla: no la hagas; usa la marcha de 2 min.', skip: true },
    ],
    rate: v => ({ level: v <= 0 ? 5 : v <= 5 ? 4 : v <= 10 ? 3 : v <= 15 ? 2 : 1, ref: 'Índice: ≤ 0 excelente · 0-5 bueno · 5-10 regular · 10-15 bajo · > 15 muy bajo' }),
    tip: 'Cardio progresivo: 150 min por semana de intensidad moderada, con intervalos suaves cuando esté listo.',
  },
  overhead_squat: {
    name: 'Sentadilla profunda con brazos arriba', area: 'Movilidad y control', kind: 'choice',
    goal: 'Observa en un solo movimiento la movilidad de tobillo, cadera, columna torácica y hombro, y cómo se compensan.',
    setup: 'Suelo. Míralo de frente y de perfil (o grábalo con el teléfono).',
    steps: [
      'Pies a la anchura de los hombros, puntas al frente, brazos estirados por encima de la cabeza.',
      'Baja lo más profundo posible manteniendo talones en el suelo y brazos arriba.',
      'Haz 3-5 repeticiones lentas y observa de frente y de perfil.',
    ],
    scoring: 'Elige el resultado y marca las compensaciones que veas.',
    stop: 'Dolor en cualquier articulación (anótalo: es un hallazgo importante).',
    errors: 'Dar indicaciones durante la prueba; mirarlo solo de frente.',
    options: [['completa', 'Muslos por debajo de la horizontal, sin compensaciones', 5], ['comp1', 'Completa con 1 compensación', 4],
      ['comp2', 'Completa con 2 o más compensaciones', 3], ['parcial', 'No llega a muslos horizontales', 2], ['dolor', 'Dolor al hacerla', 1]],
    comps: [['talones', 'Talones se levantan'], ['rodillas', 'Rodillas hacia dentro'], ['rodillas_fuera', 'Rodillas hacia fuera'], ['pies_fuera', 'Puntas de los pies se abren'],
      ['plano', 'Pies se aplanan (cae el arco)'], ['tronco', 'Tronco muy inclinado'], ['arqueo', 'Zona lumbar se arquea'], ['lumbar', 'Zona lumbar se redondea'],
      ['brazos', 'Brazos caen hacia delante'], ['asim', 'Se carga hacia un lado']],
    cautions: [{ zones: ['rodilla', 'cadera', 'hombro', 'lumbar'], pops: ['artrosis'], msg: 'Artrosis o molestia en rodilla, cadera, hombro o zona lumbar: hazla solo hasta donde no duela.' }],
    rate: v => ({ level: v, ref: 'Calificación por observación' }),
    tip: 'Movilidad de tobillo y torácica, sentadilla a cajón con brazos arriba y trabajo de glúteo medio.',
  },
  toe_touch: {
    name: 'Flexión al frente (tocar el suelo)', area: 'Flexibilidad', kind: 'choice',
    goal: 'Flexibilidad de la cadena posterior (isquiotibiales y espalda).',
    setup: 'Suelo, descalzo.',
    steps: [
      'De pie, pies juntos y rodillas estiradas.',
      'Inclínate despacio hacia delante intentando llegar al suelo, sin rebotes. Mantén 2 s.',
      'Anota hasta dónde llega con la punta de los dedos.',
    ],
    scoring: 'Elige hasta dónde llega.',
    stop: 'Dolor lumbar o irradiado a la pierna.',
    errors: 'Doblar las rodillas, hacer rebotes.',
    options: [['palmas', 'Palmas en el suelo', 5], ['dedos_suelo', 'Dedos en el suelo', 4], ['pies', 'Llega a los dedos de los pies', 3], ['tobillos', 'Llega a los tobillos', 2], ['espinilla', 'No pasa de la mitad de la espinilla', 1]],
    cautions: [
      { pops: ['osteoporosis'], msg: 'Osteoporosis: evita la flexión de columna; no la hagas.', skip: true },
      { zones: ['lumbar'], pops: ['lumbalgia'], msg: 'Molestia lumbar: hazla solo si no hay dolor y sin forzar.' },
      { pops: ['embarazo'], msg: 'Embarazo: con pies separados y sin forzar.' },
    ],
    rate: v => ({ level: v, ref: 'Calificación por alcance' }),
    tip: 'Estiramiento de isquiotibiales y bisagra de cadera (peso muerto rumano sin carga) a diario.',
  },
  back_scratch: {
    name: 'Alcance detrás de la espalda', area: 'Movilidad de hombro', kind: 'sides', choice: true,
    goal: 'Movilidad de hombros, necesaria para vestirse, peinarse o alcanzar objetos.',
    setup: 'De pie, sin material.',
    steps: [
      'Una mano por encima del hombro hacia la espalda (palma hacia la espalda) y la otra por detrás de la cintura hacia arriba (dorso hacia la espalda).',
      'Intenta que los dedos medios se toquen o se solapen, sin forzar.',
      'Haz 2 intentos por lado. El lado lo da la mano que va por arriba.',
    ],
    scoring: 'Elige el resultado de cada lado. Se califica el lado más limitado.',
    stop: 'Dolor de hombro.',
    errors: 'Mover las manos con los dedos encogidos; forzar con tirones.',
    options: [['solapan', 'Los dedos se solapan', 5], ['tocan', 'Los dedos se tocan', 4], ['palma', 'Separados menos de una palma', 3], ['mas', 'Separados más de una palma', 2], ['no', 'No llega a la espalda', 1]],
    cautions: [{ zones: ['hombro', 'codo'], msg: 'Molestia de hombro: no fuerces y anota el dolor.' }],
    rate: v => ({ level: v, ref: 'Calificación por alcance (lado más limitado)' }),
    asym: (l, r) => Math.abs(l - r) >= 2,
    tip: 'Movilidad de hombro diaria: pases con toalla, rotaciones y estiramiento de pectoral y dorsal.',
  },
  knee_wall: {
    name: 'Rodilla a la pared (movilidad de tobillo)', area: 'Movilidad de tobillo', kind: 'sides', unit: 'cm',
    goal: 'Movilidad del tobillo, clave para la sentadilla, correr y saltar.',
    setup: 'Pared. Cinta métrica, o mide en dedos (1 dedo de ancho ≈ 2 cm).',
    steps: [
      'Descalzo, en semi-zancada frente a la pared, con el pie a evaluar delante.',
      'Lleva la rodilla a tocar la pared sin levantar el talón.',
      'Aleja el pie poco a poco hasta la mayor distancia en la que la rodilla aún toca la pared con el talón apoyado.',
      'Mide la distancia del dedo gordo a la pared. Repite con el otro pie.',
    ],
    scoring: 'Centímetros de cada pie. Se califica el más limitado.',
    stop: 'Dolor en tobillo o rodilla.',
    errors: 'Levantar el talón; dejar que la rodilla se vaya hacia dentro.',
    cautions: [{ zones: ['tobillo', 'rodilla'], msg: 'Molestia de tobillo o rodilla: no fuerces y anota el dolor.' }],
    rate: v => ({ level: byMin(v, [12, 10, 7, 4]), ref: 'Referencia práctica: ≥ 12 cm excelente · 10 bueno · 7 regular · 4 bajo' }),
    asym: (l, r) => Math.abs(l - r) >= 2,
    tip: 'Movilidad de tobillo diaria (rodilla a la pared en series) y elevaciones de talón.',
  },
  bird_dog: {
    name: 'Bird dog (estabilidad lumbopélvica)', area: 'Estabilidad del core', kind: 'choice',
    goal: 'Control de la columna y la pelvis mientras se mueven el brazo y la pierna contrarios: base de la gimnasia, los levantamientos y la carrera.',
    setup: 'Suelo o esterilla. Míralo de lado y desde arriba (o grábalo con el teléfono).',
    steps: [
      'En cuadrupedia: manos bajo los hombros, rodillas bajo las caderas y espalda neutra.',
      'Extiende a la vez un brazo y la pierna contraria hasta la horizontal, sostén 2 s y vuelve despacio.',
      'Haz 3 repeticiones alternas por lado.',
      'Observa la escápula, si rota el tórax, se mueve la zona lumbar o la pelvis, y si el glúteo extiende la cadera.',
    ],
    scoring: 'Elige el resultado y marca las compensaciones que veas.',
    stop: 'Dolor lumbar, de hombro o de muñeca.',
    errors: 'Subir la pierna por encima de la horizontal (arquea la zona lumbar); hacerlo rápido; dar indicaciones durante la prueba.',
    options: [['estable', 'Estable, sin compensaciones', 5], ['comp1', 'Estable con 1 compensación', 4], ['comp2', '2 o más compensaciones', 3],
      ['pierde', 'Pierde el equilibrio o no logra sostenerlo', 2], ['dolor', 'Dolor al hacerlo', 1]],
    comps: [['escapula', 'La escápula se despega'], ['torax', 'El tórax rota'], ['lumbar', 'La zona lumbar se arquea o se hunde'],
      ['pelvis', 'La pelvis rota o cae hacia un lado'], ['gluteo', 'No extiende la cadera (glúteo)']],
    cautions: [
      { zones: ['muñeca'], msg: 'Molestia de muñeca: apóyate sobre los puños o los antebrazos.' },
      { zones: ['lumbar'], pops: ['lumbalgia'], msg: 'Molestia lumbar: amplitud pequeña y solo sin dolor.' },
    ],
    rate: v => ({ level: v, ref: 'Calificación por observación' }),
    tip: 'Bird dog y dead bug lentos (3 × 6-8 por lado), plancha y puente de glúteo.',
  },
  cindy_mod: {
    name: 'WOD «Cindy» modificado', area: 'Capacidad metabólica', kind: 'reps', unit: 'rondas', timer: { mode: 'down', s: 1200 }, benchmark: true,
    variants: [['pies', 'Flexiones estándar'], ['rodillas', 'Flexiones con rodillas apoyadas']],
    goal: 'WOD de referencia para seguir su capacidad metabólica con un test repetible. Sin baremo: se compara con su propia marca.',
    setup: 'Barra baja, anillas, TRX o mesa robusta para el remo invertido; suelo y cronómetro. Hazlo en otro día que «Fran», o al final y sin otras pruebas exigentes.',
    steps: [
      'Calentamiento de 8-10 min con los tres movimientos a ritmo suave.',
      'AMRAP de 20 min (tantas rondas como pueda): 5 remos invertidos, 10 flexiones y 15 sentadillas.',
      'Cuenta las rondas completas; anota la variante de flexión que usó.',
      'Para comparar, repítelo con la misma variante y la misma altura del remo.',
    ],
    scoring: 'Rondas completas en 20 min (más es mejor). En la versión original son dominadas en lugar de remos.',
    stop: 'Mareo, dolor en el pecho, falta de aire desproporcionada o pérdida clara de la técnica.',
    errors: 'Sentadillas sin llegar a la paralela, flexiones sin bajar el pecho o remos sin extender los codos.',
    cautions: WOD_CAUTIONS,
    rate: noNorm,
    tip: 'Bloque funcional AMRAP o EMOM 1-2 veces por semana, sin sumar más de 2 días seguidos de alta intensidad.',
  },
  fran_mod: {
    name: 'WOD «Fran» modificado', area: 'Capacidad metabólica', kind: 'secs', timer: { mode: 'up' }, lowerBetter: true, max: 600, benchmark: true,
    variants: [['11kg', 'Unos 11 kg en total'], ['pica', 'Pica o palo (técnica)'], ['mas', 'Más de 11 kg']],
    goal: 'WOD de referencia corto e intenso (21-15-9). Sin baremo: se compara con su propia marca.',
    setup: 'Barra ligera o mancuernas (unos 11 kg en total, como la versión del módulo), barra baja, anillas o TRX para el remo y cronómetro. Hazlo en otro día que «Cindy».',
    steps: [
      'Calentamiento de 8-10 min con thrusters ligeros y remos.',
      '21 thrusters + 21 remos invertidos, 15 + 15 y 9 + 9, por tiempo.',
      'Detén el cronómetro al terminar el último remo. Tope: 10 min.',
      'Anota la carga usada; para comparar, repítelo con la misma.',
    ],
    scoring: 'Segundos hasta terminar (menos es mejor). Si llega al tope de 10 min, anota 600. En la versión original son 43 kg y dominadas.',
    stop: 'Mareo, dolor en el pecho, falta de aire desproporcionada o pérdida clara de la técnica.',
    errors: 'Thruster sin llegar a la paralela o sin bloquear los brazos arriba; remos sin extender los codos.',
    cautions: WOD_CAUTIONS,
    rate: noNorm,
    tip: 'Thruster y remo en el bloque de fuerza; bloque funcional «Por tiempo» 1 vez por semana.',
  },
};

// ---------- Baterías ----------
// Orden para que la fatiga no dé falsos positivos (módulo de valoración IPT): primero movimiento, equilibrio y
// movilidad (sin fatiga), después fuerza y resistencia muscular y al final lo cardiorrespiratorio.
export const TEST_STAGE = {
  overhead_squat: 1, bird_dog: 1, single_leg: 1, tug: 1, up_go_8ft: 1, toe_touch: 1, chair_reach: 1, back_scratch: 1, knee_wall: 1,
  sit_rise: 2, pistol_chair: 2, chair30: 2, arm_curl: 2, pushups: 2, plank: 2, wall_sit: 2,
  step2min: 3, walk6: 3, ruffier: 3, cindy_mod: 3, fran_mod: 3,
};
export const STAGE_LABEL = { 1: 'Movimiento y movilidad', 2: 'Fuerza y resistencia', 3: 'Cardiorrespiratorio' };
export const orderTests = ids => ids.map((id, i) => [id, i]).sort((a, b) => (TEST_STAGE[a[0]] || 2) - (TEST_STAGE[b[0]] || 2) || a[1] - b[1]).map(([id]) => id);
const RAW_BATTERIES = {
  salud:       { label: 'Salud general', sub: 'Adultos', tests: ['sit_rise', 'pushups', 'plank', 'bird_dog', 'wall_sit', 'single_leg', 'overhead_squat', 'toe_touch', 'back_scratch', 'knee_wall', 'ruffier'] },
  // Senior Fitness Test completo (Rikli y Jones) + equilibrio a una pierna y levantarse del suelo. Marcha de 2 min o
  // caminata de 6 min: una de las dos (la otra se marca como «No se hizo»).
  mayor:       { label: 'Adulto mayor', sub: 'Senior Fitness Test y caídas', tests: ['chair30', 'arm_curl', 'step2min', 'chair_reach', 'back_scratch', 'up_go_8ft', 'single_leg', 'sit_rise', 'walk6'] },
  rendimiento: { label: 'Fuerza y rendimiento', sub: 'Clientes entrenados', tests: ['sit_rise', 'pushups', 'pistol_chair', 'wall_sit', 'plank', 'bird_dog', 'overhead_squat', 'knee_wall', 'single_leg', 'ruffier'] },
  mixto:       { label: 'Funcional / CrossFit', sub: 'Estabilidad y WOD de referencia', tests: ['bird_dog', 'overhead_squat', 'back_scratch', 'knee_wall', 'pushups', 'plank', 'single_leg', 'cindy_mod', 'fran_mod'] },
};
export const BATTERIES = Object.fromEntries(Object.entries(RAW_BATTERIES).map(([k, b]) => [k, { ...b, tests: orderTests(b.tests) }]));
// family: familia del deporte (js/sports.js); los de fitness mixto (CrossFit, HYROX) van a su batería
export function suggestBattery({ age, pops = [], objective, family } = {}){
  if(pops.includes('adulto_mayor') || age >= 65) return 'mayor';
  if(family === 'mixto') return 'mixto';
  if(['fuerza', 'rendimiento', 'hipertrofia'].includes(objective)) return 'rendimiento';
  return 'salud';
}

// ---------- Precauciones para este cliente ----------
// ctx: { sex, age, pops:[], zones:[], parqClear }
export function cautionsFor(id, ctx){
  return (TESTS[id].cautions || []).filter(c =>
    (c.pops || []).some(p => (ctx.pops || []).includes(p)) || (c.zones || []).some(z => (ctx.zones || []).includes(z)) || (c.parq && ctx.parqClear === false)
    || (c.ortho && ctx.ortho));
}

// ---------- Valor y calificación ----------
// d: datos guardados de la prueba ({ v } | { l, r } | { down, up, wobble } | { p0, p1, p2 } | { opt, comps })
export function valueOf(id, d){
  const t = TESTS[id]; if(!d) return null;
  const n = x => (x === '' || x == null || !isFinite(+x)) ? null : +x;
  if(t.kind === 'sitrise'){
    const a = n(d.down), b = n(d.up), w = n(d.wobble) || 0;
    if(a == null || b == null) return n(d.v);
    return Math.max(0, 10 - a - b - 0.5 * w);
  }
  if(t.kind === 'ruffier'){ const a = n(d.p0), b = n(d.p1), c = n(d.p2); return a && b && c ? Math.round((a + b + c - 200)) / 10 : null; }
  if(t.kind === 'choice'){ const o = (t.options || []).find(o => o[0] === d.opt); return o ? o[2] : null; }
  if(t.kind === 'sides'){
    const val = s => t.choice ? ((t.options.find(o => o[0] === d[s]) || [])[2] ?? null) : n(d[s]);
    const l = val('l'), r = val('r');
    return l == null && r == null ? null : Math.min(l ?? Infinity, r ?? Infinity);
  }
  return n(d.v);
}
export function rateTest(id, d, ctx){
  const t = TESTS[id], v = valueOf(id, d);
  if(v == null || !ctx.age || !ctx.sex) return v == null ? null : { value: v, level: null, ref: 'Indica edad y sexo en «Programa» para calificar.' };
  const r = t.rate(v, ctx, d || {});
  let asym = false;
  if(t.kind === 'sides' && t.asym){
    const val = s => t.choice ? ((t.options.find(o => o[0] === d[s]) || [])[2] ?? null) : (d[s] === '' || d[s] == null ? null : +d[s]);
    const l = val('l'), r2 = val('r');
    asym = l != null && r2 != null && t.asym(l, r2);
  }
  return { value: v, level: r.level, label: LEVELS[r.level], ref: r.ref, flag: r.flag || '', asym };
}
export function display(id, d){
  const t = TESTS[id], v = valueOf(id, d); if(v == null) return '';
  if(t.kind === 'choice') return (t.options.find(o => o[0] === d.opt) || [, ''])[1];
  if(t.kind === 'sides'){
    if(t.choice){ const lab = s => (t.options.find(o => o[0] === d[s]) || [, '—'])[1]; return `Der. ${lab('r')} · Izq. ${lab('l')}`; }
    return `Der. ${d.r ?? '—'} · Izq. ${d.l ?? '—'} ${t.unit}`;
  }
  if(t.kind === 'sitrise') return `${nf(v)} / 10`;
  if(t.kind === 'ruffier') return `Índice ${nf(v)}`;
  const base = t.benchmark && t.kind === 'secs' && v >= 60 ? `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, '0')} min` : `${t.signed ? sgn(v) : nf(v)} ${t.unit || (t.kind === 'secs' ? 's' : 'reps')}`;
  const va = t.benchmark && t.variants && d.variant ? (t.variants.find(o => o[0] === d.variant) || [])[1] : '';
  return va ? `${base} · ${va.toLowerCase()}` : base;
}

// Tendencia frente a la marca anterior: por nivel si hay baremo; si no, por valor (respeta lowerBetter).
// Si cambió la variante (otra carga u otra flexión) no se compara.
export function trend(id, d, prev, ctx){
  const t = TESTS[id], a = rateTest(id, d, ctx), b = prev ? rateTest(id, prev, ctx) : null;
  if(!a || !b) return '';
  if(a.level && b.level) return a.level > b.level ? 'mejora' : a.level < b.level ? 'baja' : 'igual';
  if(t.variants && (d || {}).variant !== (prev || {}).variant) return 'otra';
  if(a.value === b.value) return 'igual';
  return (t.lowerBetter ? a.value < b.value : a.value > b.value) ? 'mejora' : 'baja';
}

// Resumen: fortalezas, prioridades y alertas
export function summarize(ids, data, ctx){
  const rows = ids.map(id => ({ id, t: TESTS[id], r: rateTest(id, data[id], ctx) })).filter(x => x.r && x.r.level);
  const avg = rows.length ? Math.round(rows.reduce((a, x) => a + x.r.level, 0) / rows.length * 10) / 10 : null;
  return {
    done: rows.length, avg,
    strengths: rows.filter(x => x.r.level >= 4).map(x => x.t.area),
    priorities: rows.filter(x => x.r.level <= 2).sort((a, b) => a.r.level - b.r.level).map(x => ({ area: x.t.area, name: x.t.name, tip: x.t.tip })),
    flags: rows.flatMap(x => [x.r.flag, x.r.asym ? `${x.t.name}: diferencia clara entre lados; trabaja primero el lado débil.` : ''].filter(Boolean)),
  };
}
