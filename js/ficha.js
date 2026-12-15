// ===== Ficha técnica del programa (para el coach) =====
// Explica POR QUÉ la programación es como es: parámetros del cliente, reglas de selección que aplicó el
// motor (patrones, escalones, equipo, impacto, condiciones, lesiones), dosis, progresión y evidencia.
// Solo describe reglas que existen en exercises.js / proposal.js; si cambia una regla, cambia aquí su texto.
// buildFicha() devuelve datos; fichaHTML() los pinta (panel del coach y versión imprimible).
import { OBJECTIVES, TRAIN_GOALS, POPULATIONS, populationRules, EQUIPMENT_DETAIL, capsFromDetail, getExercise,
  LEVEL_TIER, LADDERS, PATTERN_LABEL, patternOf, tierOf, buildGuidedPlan, FINISHERS, EXERCISES, GROUPS, REGION_LABEL, usableWith, loadTags, CLASS_TIME } from './exercises.js?v=109';
import { injuriesToExclude } from './generator.js?v=109';
import { PHASES, WEEKDAY } from './proposal.js?v=109';
import { BLOCKS } from './cascade.js?v=109';
import { sportProfile, QUALITY_LABEL } from './sports.js?v=109';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const exName = id => getExercise(id)?.name || id;
const list = (arr, n = 6) => arr.length <= n ? arr.join(', ') : `${arr.slice(0, n).join(', ')} y ${arr.length - n} más`;

// Bibliografía (solo la citada en las notas que aparecen)
const REFS = {
  who:      { t:'OMS (2020). Directrices sobre actividad física y hábitos sedentarios: 150-300 min/semana de actividad moderada (o 75-150 vigorosa) y fuerza ≥ 2 días; incluye adultos con hipertensión, diabetes tipo 2, embarazo y posparto.', u:'https://www.who.int/publications/i/item/9789240015128' },
  whoOld:   { t:'OMS (2020). Adultos mayores: actividad multicomponente con equilibrio y fuerza ≥ 3 días/semana.', u:'https://www.who.int/publications/i/item/9789240015128' },
  easl:     { t:'EASL–EASD–EASO (2024). Guía de práctica clínica de MASLD: > 150 min/semana moderada o 75 vigorosa; pérdida de peso ≥ 5 % (grasa hepática), 7-10 % (inflamación), ≥ 10 % (fibrosis).', u:'https://link.springer.com/article/10.1007/s00125-024-06196-3' },
  hallsworth:{ t:'Hallsworth et al. (2011). El ejercicio de fuerza reduce la grasa hepática sin pérdida de peso. Gut 60:1278-83 (ensayo pequeño, n = 19).', u:'https://pubmed.ncbi.nlm.nih.gov/21708823/' },
  murlasits:{ t:'Murlasits et al. (2018). Orden del entrenamiento concurrente: fuerza antes que resistencia favorece la fuerza del tren inferior. J Sports Sci 36:1212-19.', u:'https://pubmed.ncbi.nlm.nih.gov/28783467/' },
  eddens:   { t:'Eddens et al. (2018). Orden de los ejercicios en el entrenamiento concurrente (metaanálisis). Sports Med 48:177-88.', u:'https://pubmed.ncbi.nlm.nih.gov/28917030/' },
  feito:    { t:'Feito et al. (2018). Entrenamiento funcional de alta intensidad (HIFT): definición y formatos (AMRAP, por tiempo, intervalos). Sports 6(3):76.', u:'https://pmc.ncbi.nlm.nih.gov/articles/PMC6162410/' },
  ipt:      { t:'Guía de Ejercicios IPT 2026: rangos de repeticiones sugeridos por ejercicio.', u:'' },
  // Estructura de la sesión y descansos
  ratamess: { t:'Ratamess et al. / ACSM (2009). Modelos de progresión en el entrenamiento de fuerza: 1-2 min de descanso en la zona de 6-12 repeticiones (3-5 min solo con cargas muy pesadas de 1-6). Med Sci Sports Exerc 41:687-708.', u:'https://pubmed.ncbi.nlm.nih.gov/19204579/' },
  singer:   { t:'Singer et al. (2024). Descanso entre series e hipertrofia (metaanálisis bayesiano): pequeña ventaja por encima de 60 s y sin diferencias apreciables más allá de 90 s. Front Sports Act Living (2024).', u:'https://pubmed.ncbi.nlm.nih.gov/39205815/' },
  ribeiro:  { t:'Ribeiro et al. (2021). Calentamiento y rendimiento en fuerza (revisión sistemática): el calentamiento específico (series ligeras del ejercicio) es el que más prepara; añadir uno general no aporta de forma consistente. Motricidade (2021).', u:'https://revistas.rcaap.pt/motricidade/article/view/21143' },
  // Flexibilidad al final de la sesión
  acsm:     { t:'Garber et al. / ACSM (2011). Posición sobre cantidad y calidad del ejercicio: flexibilidad para cada grupo músculo-tendinoso principal ≥ 2 días/semana, unos 60 s por ejercicio (estiramientos de 10-30 s; 30-60 s en mayores). Med Sci Sports Exerc 43:1334-59.', u:'https://pubmed.ncbi.nlm.nih.gov/21694556/' },
  konrad:   { t:'Konrad, …, Behm (2024). Efectos crónicos del estiramiento sobre el rango de movimiento (metaanálisis, 77 estudios): lo aumenta con práctica regular; los estáticos y FNP más que los dinámicos. J Sport Health Sci 13:186-94.', u:'https://pubmed.ncbi.nlm.nih.gov/37301370/' },
  herbert:  { t:'Herbert, de Noronha y Kamper (2011). Estirar antes o después del ejercicio no reduce de forma relevante las agujetas (revisión Cochrane, 12 estudios).', u:'https://pubmed.ncbi.nlm.nih.gov/21735398/' },
  lauersen: { t:'Lauersen, Bertelsen y Andersen (2014). Prevención de lesiones deportivas: la fuerza reduce las lesiones a menos de un tercio; el estiramiento no tuvo efecto protector (metaanálisis). Br J Sports Med 48:871-7.', u:'https://pubmed.ncbi.nlm.nih.gov/24100287/' },
  vanhooren:{ t:'Van Hooren y Peake (2018). ¿Hace falta vuelta a la calma? La vuelta a la calma activa apenas mejora la recuperación y no previene lesiones (revisión). Sports Med 48:1575-95.', u:'https://pmc.ncbi.nlm.nih.gov/articles/PMC5999142/' },
  afonso:   { t:'Afonso et al. (2021). El entrenamiento de fuerza con recorrido completo mejora el rango de movimiento igual que el estiramiento (metaanálisis, 11 estudios). Healthcare 9:427.', u:'https://pubmed.ncbi.nlm.nih.gov/33917036/' },
  // Periodización y deportistas (motor en cascada)
  moesgaard:{ t:'Moesgaard et al. (2022). Periodización con volumen igualado (metaanálisis): periodizar da algo más de fuerza máxima que no periodizar, y el modelo ondulante algo más que el lineal (efectos pequeños); sin diferencias en hipertrofia. Sports Med 52:1647-66.', u:'https://pubmed.ncbi.nlm.nih.gov/35044672/' },
  issurin:  { t:'Issurin (2010). Periodización por bloques: acumulación → transformación → realización, con cargas concentradas. Sports Med 40:189-206.', u:'' },
  ronnestad:{ t:'Rønnestad, Nymark y Raastad (2011). En temporada, 1 sesión de fuerza por semana mantuvo la fuerza, el sprint y el salto ganados en pretemporada durante 12 semanas (futbolistas). J Strength Cond Res 25:2653-60.', u:'https://pubmed.ncbi.nlm.nih.gov/21873897/' },
  spiering: { t:'Spiering et al. (2021). Dosis mínima para conservar la fuerza: 1 sesión por semana y 1 serie por ejercicio mientras se mantenga la intensidad (jóvenes); los mayores necesitan algo más. Sports Med 51:1427-37.', u:'https://pubmed.ncbi.nlm.nih.gov/33629972' },
  schumann: { t:'Schumann et al. (2022). Entrenamiento concurrente (metaanálisis, 43 estudios): no frena la fuerza máxima ni la hipertrofia, pero sí la potencia, sobre todo en la misma sesión (separar ≥ 3 h). Sports Med 52:601-12.', u:'https://pubmed.ncbi.nlm.nih.gov/34757594/' },
  bosquet:  { t:'Bosquet et al. (2007). Puesta a punto (metaanálisis): unas 2 semanas reduciendo el volumen un 41-60 % y manteniendo la intensidad y la frecuencia. Med Sci Sports Exerc 39:1358-65.', u:'' },
  andreato: { t:'Andreato et al. (2017). Perfil físico del jiu-jitsu brasileño (revisión sistemática, 58 estudios): la fuerza máxima, isométrica y de resistencia se asocian con el éxito; la capacidad aeróbica no distingue niveles. Sports Med Open 3:9.', u:'https://pmc.ncbi.nlm.nih.gov/articles/PMC5306420' },
  ovretveit:{ t:'Øvretveit y Tøien (2018). Añadir fuerza máxima al BJJ mejoró la sentadilla (+15 %), el press de banca (+11 %) y el salto (+9 %); el BJJ solo no. J Strength Cond Res 32:3326-32.', u:'https://ntnuopen.ntnu.no/ntnu-xmlui/handle/11250/2592737' },
  foster:   { t:'Foster et al. (2001). Carga de la sesión = minutos × esfuerzo percibido (sRPE): método sencillo y válido para seguir la carga de entrenamiento. J Strength Cond Res 15:109-15.', u:'' },
};
// Evidencia por condición: qué recomienda la fuente y cómo se traduce en el plan
const EVIDENCE = {
  higado_graso: { refs:['easl', 'hallsworth'], text:'Volumen aeróbico semanal como prioridad (> 150 min moderados) y fuerza 2-3 días: la fuerza reduce la grasa hepática aunque el peso no baje. Metas de peso escalonadas: 5 % → grasa hepática; 7-10 % → inflamación; ≥ 10 % → fibrosis. Sin alcohol.' },
  cirrosis:     { refs:['easl'], text:'Con fibrosis avanzada o cirrosis el plan pasa a modo conservador: sin intervalos, sin apnea y sin cargas máximas; fuerza moderada para frenar la sarcopenia. Requiere autorización del hepatólogo.' },
  metabolico:   { refs:['who'], text:'Mismo objetivo de 150-300 min/semana más fuerza ≥ 2 días; caminatas cortas después de las comidas ayudan a controlar la glucosa.' },
  diabetes:     { refs:['who'], text:'La OMS aplica a la diabetes tipo 2 la misma dosis (150-300 min/semana + fuerza ≥ 2 días). Controlar la glucosa antes y después.' },
  hipertension: { refs:['who'], text:'Dosis general de la OMS para hipertensión; en el plan, reserva mínima de 2 repeticiones y descansos largos para evitar picos de presión (sin apnea).' },
  embarazo:     { refs:['who'], text:'La OMS recomienda ≥ 150 min/semana de actividad moderada durante el embarazo; el plan evita impacto, decúbito supino prolongado y el fallo.' },
  posparto:     { refs:['who'], text:'Retorno progresivo con alta médica; el core se reintroduce desde la respiración y el suelo pélvico.' },
  adulto_mayor: { refs:['whoOld'], text:'Fuerza y equilibrio ≥ 3 días: el plan prioriza patrones funcionales, sin saltos y con una repetición más de reserva.' },
};
// Por qué se aplica cada regla automática de las condiciones (texto técnico para el coach)
const RULE_TEXT = {
  lowImpact:'bajo impacto: se excluyen saltos, pliometría y cardio de impacto',
  rirPlus:n => `+${n} repetición${n > 1 ? 'es' : ''} en reserva en la fuerza`,
  minRir:n => `nunca menos de ${n} repeticiones en reserva`,
  longRest:'descansos ≥ 2 min entre series',
  noIntervals:'sin intervalos intensos: el bloque funcional se sustituye por cardio continuo moderado',
  cardioPlus:'cardio suave obligatorio al final de cada sesión, con más minutos',
  maxZone:z => `volumen limitado a la zona ${TRAIN_GOALS[z]?.label || z}`,
};
const CAP_LABEL = { dumbbell:'mancuernas/kettlebell', bar:'barra/banco', band:'bandas', landmine:'landmine', machine:'máquinas', gym_machine:'máquinas de gimnasio',
  cable:'poleas', smith:'multipower', leg_press:'prensa', dip:'paralelas', hyper:'banco de hiperextensiones', ab_wheel:'rueda abdominal',
  treadmill:'caminadora', bike:'bicicleta', elliptical:'elíptica', rower:'remo' };
const GUIDED = ['machine', 'gym_machine', 'cable', 'smith', 'leg_press'];
// Criterio técnico de un ejercicio elegido (sin describir la ejecución)
function criteria(e, lowImpact){
  const eq = loadTags(e).filter(k => k !== 'bodyweight');
  const guided = eq.length && eq.every(k => GUIDED.includes(k));
  return [
    e.compound ? 'multiarticular' : null,
    eq.length === 0 ? 'peso corporal' : guided ? 'carga guiada (trayectoria fija, más estable y fácil de aprender)'
      : loadTags(e).includes('bodyweight') ? 'peso corporal o con carga libre (escalable)' : 'peso libre (exige control y estabilización)',
    e.explosive ? 'explosivo' : lowImpact ? 'sin impacto' : null,
    e.bilateral ? 'unilateral (corrige asimetrías)' : null,
  ].filter(Boolean).join(' · ');
}
const SEX_LABEL = { M:'hombre', F:'mujer', masculino:'hombre', femenino:'mujer', hombre:'hombre', mujer:'mujer' };
const PAT_ORDER = ['squat', 'lunge', 'hinge', 'hpush', 'vpush', 'hpull', 'vpull'];
const LIKE_LABEL = { crossfit:'CrossFit', hiit:'HIIT / Tabata', funcional:'Funcional', cardio:'Cardio en máquinas', ciclismo:'Indoor cycling',
  pesas:'Pesas', yoga:'Yoga', pilates:'Pilates', correr:'Correr', baile:'Baile', natacion:'Natación', calistenia:'Calistenia' };

// minutos de una sesión por fase (mismo motor y parámetros que la propuesta)
function sessionShape(cp, group, method){
  const equip = capsFromDetail(new Set(['bodyweight', ...(cp.equipment || [])]));
  const goal = cp.zone || (OBJECTIVES[cp.objective] || {}).zone || 'progreso';
  const plan = buildGuidedPlan(group, equip, +cp.minutes || 45, { goal, level:cp.level, age:cp.age, sex:cp.sex,
    exclude:injuriesToExclude(cp.injuries || []), finisher:cp.finisher ?? undefined, cardio:cp.cardio ?? undefined,
    objective:cp.objective, populations:cp.populations || [], week:1, rot:0, ...(method ? { method } : {}) });
  const by = {}; for(const s of plan.steps) by[s.phase] = (by[s.phase] || 0) + (s.est || 0) / 60;
  return { plan, by, total:plan.estMin };
}

export function buildFicha({ cp = {}, derived = {}, proposal = null, clientName = '', cascade = null } = {}){
  const obj = OBJECTIVES[cp.objective] || null;
  const zoneId = cp.zone || obj?.zone || 'progreso', zone = TRAIN_GOALS[zoneId];
  const lvl = cp.level || 'intermedio', tiers = LEVEL_TIER[lvl] || LEVEL_TIER.intermedio;
  const pr = populationRules(cp.populations || []);
  const injEx = injuriesToExclude(cp.injuries || []);
  const equipLabels = (cp.equipment || []).map(id => EQUIPMENT_DETAIL.find(e => e.id === id)?.label).filter(Boolean);
  const caps = capsFromDetail(new Set(['bodyweight', ...(cp.equipment || [])]));
  const sessions = proposal?.sessions || [];
  const weekdays = proposal?.weekdays || cp.weekdays || [];
  const groups = proposal?.templates?.map(t => t.group) || [];
  const isClass = proposal?.method === 'clase';
  const shape = sessionShape(cp, groups[0] || 'full', isClass ? 'clase' : undefined);
  const fin = cp.finisher ? FINISHERS[cp.finisher] : null;
  const cardioKind = cp.cardio === undefined ? 'auto' : cp.cardio;
  const cardioStep = shape.plan.steps.find(s => s.phase === 'cardio');
  const condStep = shape.plan.steps.find(s => s.phase === 'cond' && s.fmt);
  const likes = [...(cp.likes || []).map(l => LIKE_LABEL[l] || l), ...(cp.likesText ? [cp.likesText] : [])];

  // ---- 1. Parámetros del cliente ----
  const perfil = [
    ['Objetivo', obj ? `${obj.label}. ${obj.info}` : 'Sin definir', 'Programa'],
    ['Volumen', zone ? `${zone.label}: ${zone.info}` : '—', cp.zone ? 'Programa' : 'Según el objetivo'],
    ['Nivel', `${lvl[0].toUpperCase() + lvl.slice(1)}: escalón ${tiers.base} de 5 al inicio, tope ${tiers.max}`, 'Programa / cuestionario'],
    ['Frecuencia', `${weekdays.length || cp.daysPerWeek || '—'} días${weekdays.length ? ` (${weekdays.map(d => WEEKDAY[d]).join(', ')})` : ''} · ${cp.minutes || 45} min · ${[...new Set(groups)].map(g => GROUPS[g]?.label || g).join(' / ') || 'full body'}`, 'Cuestionario'],
    ['Edad y sexo', [cp.age ? `${cp.age} años` : null, SEX_LABEL[cp.sex] || cp.sex || null].filter(Boolean).join(' · ') || '—', 'Cuestionario'],
    ['Equipo', equipLabels.length ? equipLabels.join(', ') : 'Solo peso corporal', 'Cuestionario'],
    ['Condiciones de salud', pr.labels.length ? pr.labels.join(', ') : 'Ninguna registrada', 'Programa'],
    ['Lesiones', (cp.injuries || []).length ? cp.injuries.join(', ') : 'Ninguna registrada', 'Programa'],
    ['Preferencias', likes.length ? likes.join(', ') : 'Sin preferencias registradas', 'Cuestionario'],
  ];

  // ---- 2. Lógica de selección de ejercicios ----
  const main = shape.plan.steps.filter(s => s.phase === 'main');
  const pats = [...new Set(main.map(s => patternOf(s.id)).filter(Boolean))].map(p => PATTERN_LABEL[p]);
  const lowSrc = (cp.populations || []).filter(id => POPULATIONS[id]?.lowImpact).map(id => POPULATIONS[id].label);
  const lowImpactIds = pr.lowImpact ? EXERCISES.filter(e => e.explosive || (e.cardio && !e.lowImpact && e.group !== 'cardio')).map(e => e.id) : [];
  const popEx = [...pr.exclude].filter(id => !lowImpactIds.includes(id));
  const ruleList = [pr.rirPlus && RULE_TEXT.rirPlus(pr.rirPlus), pr.minRir && RULE_TEXT.minRir(pr.minRir),
    pr.longRest && RULE_TEXT.longRest, pr.noIntervals && RULE_TEXT.noIntervals, pr.cardioPlus && RULE_TEXT.cardioPlus, pr.maxZone && RULE_TEXT.maxZone(pr.maxZone)].filter(Boolean);
  const seleccion = [
    ['Patrones de movimiento', 'Cada sesión de cuerpo completo cubre rodilla, bisagra de cadera, empuje y tracción (más core); en tren superior/inferior se rota por grupo muscular. Primero los multiarticulares.',
      pats.length ? `Día 1: ${pats.join(', ')}` : '—'],
    ['Progresión por escalones', 'Cada patrón tiene 5 escalones de exigencia técnica y de carga (p. ej. sentadilla: sin peso → goblet → sumo → Smith/prensa → barra libre). El nivel fija el escalón de partida y el tope; el escalón es el mismo en todo el bloque y sube uno en el siguiente bloque. Dentro del bloque se progresa por carga y, en la semana de sobrecarga, por series (+10 % por músculo, sin pasar del máximo).',
      `Escalón ${tiers.base} → ${tiers.max}`],
    ['Equipo disponible', 'Solo entran ejercicios que se pueden hacer con el equipo registrado. Si hay equipo, una variante con carga se prefiere a una de peso corporal del mismo escalón, y el equipo rota entre días y semanas para variar el estímulo.',
      equipLabels.length ? `Permite: ${[...caps].filter(c => c !== 'bodyweight').map(c => CAP_LABEL[c] || c).join(', ') || 'peso corporal'}` : 'Peso corporal'],
    ['Accesibilidad e impacto', pr.lowImpact ? `Modo bajo impacto por ${lowSrc.join(', ')}: ${RULE_TEXT.lowImpact}.` : 'Sin restricción de impacto.',
      pr.lowImpact ? `${lowImpactIds.length} ejercicios descartados (${list(lowImpactIds.map(exName), 4)})` : '—'],
    ['Condiciones de salud', ruleList.length ? `Reglas activadas: ${ruleList.join('; ')}.` : 'Sin reglas especiales.',
      popEx.length ? `${popEx.length} ejercicios contraindicados (${list(popEx.map(exName), 4)})` : '—'],
    ['Lesiones', (cp.injuries || []).length ? `Se excluyen los ejercicios que cargan la zona lesionada (${cp.injuries.join(', ')}).` : 'Sin lesiones registradas.',
      injEx.size ? `${injEx.size} ejercicios excluidos (${list([...injEx].map(exName), 4)})` : '—'],
    ['Repeticiones', `Rango por ejercicio según la Guía IPT 2026 (básicos con barra 3-8, mancuernas 6-10, máquinas 8-15, aislamiento 12-20).${lvl === 'principiante' ? ' Principiante: nunca menos de 8 repeticiones.' : ''}`,
      main.length ? `Día 1: ${[...new Set(main.map(s => s.repsLabel).filter(Boolean))].join(' / ')} reps` : '—'],
    ['Bloque funcional', fin ? `${fin.label}: ${fin.info} Solo ejercicios funcionales (sin máquinas guiadas)${pr.lowImpact ? ', de bajo impacto' : ''}.` : (pr.noIntervals ? RULE_TEXT.noIntervals : 'Sin bloque funcional (solo fuerza).'),
      condStep ? `${shape.plan.steps.filter(s => s.phase === 'cond').map(s => exName(s.id)).join(' + ')}` : '—'],
    ['Cardio final', `Aeróbico continuo suave (zona 2, se puede hablar en frases) después de la fuerza. Modalidad ${cardioKind === 'auto' ? 'automática: máquina si hay, si no caminata' : 'elegida en el programa'}${pr.cardioPlus ? '; más minutos por la condición de salud' : ''}.`,
      cardioStep ? `${exName(cardioStep.id)}, ${Math.round(cardioStep.secs / 60)} min` : 'Sin cardio final'],
    ['Orden de la sesión', 'Calentamiento (movilidad + activación, sin cardio) → fuerza → bloque funcional → core → cardio final → estiramientos. La fuerza va primero, con más energía.', 'Fuentes: Murlasits 2018; Eddens 2018'],
  ];

  // Clase funcional / cross training: estructura propia (sustituye la explicación de fuerza + bloque funcional + cardio)
  if(isClass){
    const T = CLASS_TIME[[30, 45, 60, 75, 90].reduce((a, b) => Math.abs(b - (+cp.minutes || 60)) < Math.abs(a - (+cp.minutes || 60)) ? b : a, 60)];
    const tech = shape.plan.steps.find(s => s.phase === 'tech'), wod = shape.plan.steps.filter(s => s.phase === 'cond');
    const drop = new Set(['Bloque funcional', 'Cardio final', 'Orden de la sesión', 'Repeticiones', 'Progresión por escalones']);
    for(let i = seleccion.length - 1; i >= 0; i--) if(drop.has(seleccion[i][0])) seleccion.splice(i, 1);
    seleccion.unshift(['Formato: clase funcional / cross training',
      `Calentamiento ${T.warm} min (movilidad articular, activación y activación neuromuscular) → bloque técnico ${T.tech} min (aprendizaje de un patrón en EMOM, carga ligera-moderada; rota por día: bisagra, sentadilla, empuje, tracción) → WOD ${T.wod} min (empuje, tracción, sentadilla, bisagra y un ejercicio metabólico) → core ${T.core} min → vuelta a la calma ${T.cool} min.`,
      `Día 1: técnica de ${tech ? exName(tech.id) : '—'}; WOD ${wod[0]?.fmt?.label || ''}: ${wod.map(s => exName(s.id)).join(' + ') || '—'}`]);
    seleccion.push(['Progresión semanal', 'El WOD se repite en las semanas de progreso para medir la mejora (más vueltas o menos tiempo); la semana base lo acorta al 80 % y la descarga al 60 %. La técnica se mantiene para consolidar el patrón.', 'Registro: vueltas o tiempo de cada WOD']);
  }

  // ---- 3. Dosis semanal ----
  const w1 = sessions.filter(s => s.week === 1);
  const weekSets = w1.reduce((a, s) => a + s.steps.filter(x => x.phase === 'main').reduce((b, x) => b + (x.sets || 1), 0), 0);
  const nSess = w1.length || weekdays.length || +cp.daysPerWeek || 3;
  const cardioMin = (cardioStep ? cardioStep.secs / 60 : 0) * nSess;
  const vigMin = condStep && condStep.fmt.work ? (condStep.fmt.work * condStep.fmt.intervals) / 60 * nSess : 0;   // trabajo efectivo de intervalos
  const modEq = Math.round(cardioMin + 2 * vigMin);    // 1 min vigoroso ≈ 2 moderados (OMS)
  const target = pr.cardioPlus || ['perdida_grasa', 'salud'].includes(cp.objective) ? 150 : 0;
  const dosis = [
    ['Sesiones', `${nSess} por semana · ~${shape.total} min cada una`],
    ['Fuerza', `${weekSets || '—'} series de trabajo en la semana 1 (${zone?.label || ''}; las semanas de progreso suman series en los dos primeros ejercicios)`],
    ['Minutos por fase (día 1)', Object.entries({ warmup:'calentamiento', main:'fuerza', cond:'funcional', core:'core', cardio:'cardio', cooldown:'flexibilidad' })
      .filter(([k]) => shape.by[k]).map(([k, l]) => `${l} ${shape.by[k].toFixed(1).replace('.', ',')}`).join(' · ')],
    ['Cardio semanal en sesión', `${Math.round(cardioMin)} min moderados${vigMin ? ` + ${Math.round(vigMin)} min vigorosos` : ''} ≈ ${modEq} min equivalentes`],
  ];
  if(target) dosis.push(['Frente a la recomendación', modEq >= target ? `Cumple el mínimo de ${target} min/semana dentro de las sesiones.`
    : `Faltan ~${target - modEq} min para el mínimo de ${target} min/semana: pedir ${Math.ceil((target - modEq) / 30)} caminata(s) de 30 min en días libres o subir los pasos diarios.`]);

  // ---- 4. Progresión del bloque ----
  const weeks = [...new Set(sessions.map(s => s.week))].sort((a, b) => a - b);
  const progresion = weeks.map(w => {
    const ss = sessions.filter(s => s.week === w), s0 = ss[0];
    const sets = ss.flatMap(s => s.steps.filter(x => x.phase === 'main').map(x => x.sets || 1));
    const rirs = [...new Set(ss.flatMap(s => s.steps.filter(x => x.phase === 'main' && x.rir).map(x => x.rir)))];
    const hasCond = ss.some(s => s.steps.some(x => x.phase === 'cond')) || !sessions.some(s => s.steps.some(x => x.phase === 'cond'));
    const lo = Math.min(...sets), hi = Math.max(...sets);
    return [`Semana ${w}`, s0.phaseLabel, `${lo === hi ? lo : lo + '-' + hi} serie${hi > 1 ? 's' : ''} · RIR ${rirs.join(' / ') || '—'}${hasCond ? '' : ' · sin bloque funcional'}`,
      s0.tier ? `Escalón ${s0.tier}` : '—', (s0.overload ? PHASES.sobrecarga : PHASES[s0.phase])?.note || ''];
  });

  // ---- Ejercicios del bloque y su criterio de selección ----
  const seen = new Map();
  for(const s of sessions) for(const st of s.steps) if(st.phase === 'main' && !seen.has(st.id)) seen.set(st.id, { weeks:new Set(), pat:st.pat || patternOf(st.id) });
  for(const s of sessions) for(const st of s.steps) if(st.phase === 'main') seen.get(st.id).weeks.add(s.week);
  const ejercicios = [...seen].map(([id, m]) => { const e = getExercise(id); if(!e) return null;
    const ok = x => { const n = getExercise(x); return n && !pr.exclude.has(x) && !injEx.has(x) && usableWith(n, caps); };
    const t = tierOf(id), next = m.pat && t ? (LADDERS[m.pat][t] || []).filter(ok).map(exName).slice(0, 2).join(' / ') : '';
    const row = [e.name, m.pat ? `${PATTERN_LABEL[m.pat]} · escalón ${t}` : (e.isolation ? 'Aislamiento' : 'Complementario'), criteria(e, pr.lowImpact),
      `Semana${m.weeks.size > 1 ? 's' : ''} ${[...m.weeks].sort().join(', ')}${next ? ` · siguiente: ${next}` : ''}`];
    row.order = (m.pat ? PAT_ORDER.indexOf(m.pat) : 9) * 10 + (t || 0); return row; }).filter(Boolean)
    .sort((a, b) => a.order - b.order);

  // ---- 5. Notas y evidencia ----
  const notas = [], used = new Set(['murlasits', 'eddens', 'ipt']);
  if(obj) notas.push({ t:`Objetivo: ${obj.label}`, p:`${obj.info}${cp.objective === 'perdida_grasa' ? ' En déficit calórico la fuerza protege la masa muscular; el cardio suma gasto sin comprometer la sesión de fuerza.' : ''}` });
  for(const id of cp.populations || []){
    const P = POPULATIONS[id]; if(!P) continue;
    const ev = EVIDENCE[id]; ev?.refs.forEach(r => used.add(r));
    notas.push({ t:P.label, p:P.note, e:ev?.text, refs:ev?.refs || [] });
  }
  if(fin) { used.add('feito'); notas.push({ t:`Bloque funcional: ${fin.label}`, p:`Formato de entrenamiento funcional, no la parte de cardio: organiza ejercicios funcionales en tiempo o rondas. ${fin.info}`, refs:['feito'] }); }
  if(target) used.add(pr.cardioPlus && (cp.populations || []).includes('higado_graso') ? 'easl' : 'who');
  // Estructura: la fuerza es la prioridad (minutos por fase del día 1)
  { const by = shape.by, tot = Object.values(by).reduce((a, b) => a + b, 0) || 1, pct = k => Math.round((by[k] || 0) / tot * 100);
    ['ratamess', 'singer', 'ribeiro'].forEach(r => used.add(r));
    notas.push({ t:'Estructura de la sesión: prioridad a la fuerza',
      p:`Fuerza y abdomen ocupan el ${pct('main') + pct('core')} % de la sesión; calentamiento ${pct('warmup')} %, flexibilidad ${pct('cooldown')} % y cardio final ${pct('cardio')} %. Los ejercicios de fuerza van en bloques de 3 en circuito: 20 s entre ejercicios y 90-120 s de descanso entre vueltas. El primer ejercicio lleva una serie ligera de aproximación.`,
      e:'Descanso de 1-2 min en la zona de 6-12 repeticiones (ACSM 2009); por encima de 90 s no se gana más hipertrofia (Singer 2024). Para fuerza, el calentamiento que más rinde es el específico, con series ligeras del propio ejercicio (Ribeiro 2021): por eso el calentamiento general es corto y el tiempo va a la fuerza. Si sobra tiempo se añade una serie, sin pasar del volumen semanal del objetivo.',
      refs:['ratamess', 'singer', 'ribeiro'] }); }
  // Flexibilidad: qué grupos se estiran (los trabajados en la sesión) y para qué sirve realmente
  const flexSteps = shape.plan.steps.filter(s => s.phase === 'cooldown');
  if(flexSteps.length){
    ['acsm', 'konrad', 'herbert', 'lauersen', 'vanhooren', 'afonso'].forEach(r => used.add(r));
    const groups = [...new Set(flexSteps.flatMap(s => s.covers || []))].map(r => REGION_LABEL[r] || r);
    notas.push({ t:'Flexibilidad al final de la sesión',
      p:`Se estiran todos los grupos trabajados ese día (${groups.join(', ')}) con ${flexSteps.length} estiramientos de ${flexSteps[0].secs} s${flexSteps[0].sets > 1 ? ` × ${flexSteps[0].sets}` : ''} (por lado en los de un solo lado), con el músculo caliente. Se eligen los mínimos que cubren todos esos grupos.`,
      e:'Estirar al terminar no reduce las agujetas, no previene lesiones ni acelera la recuperación (Herbert 2011; Lauersen 2014; Van Hooren y Peake 2018). Sí mejora el rango de movimiento con la práctica regular (Konrad 2024), y el ACSM lo recomienda ≥ 2 días/semana para cada grupo principal. La fuerza con recorrido completo también lo mejora (Afonso 2021): por eso los ejercicios se hacen con todo el recorrido. En la sesión se usan 20 s por estiramiento (30 s en mayores de 65) para que el bloque sea corto; para acercarse a la dosis completa del ACSM (60 s por grupo), repetir el bloque en casa los días sin entrenamiento.',
      refs:['acsm', 'konrad', 'herbert', 'lauersen', 'vanhooren', 'afonso'] });
  }
  // Programación por bloques y deporte (motor en cascada)
  const B = proposal?.block && BLOCKS[proposal.block];
  const prof = proposal?.sport ? sportProfile(proposal.sport) : null, athlete = prof && proposal?.sportRole === 'principal';
  if(B){
    const refs = ['moesgaard', 'issurin', ...(proposal.block === 'mantenimiento' ? ['ronnestad', 'spiering'] : []), ...(proposal.block === 'puesta' ? ['bosquet'] : [])];
    refs.forEach(r => used.add(r));
    notas.push({ t:`Bloque de ${B.label.toLowerCase()}`, p:`${B.note} Los días alternan pesado (A) y dinámico (B): ondulación dentro de la semana. La última semana es de descarga y pruebas para medir el bloque.${['fuerza', 'transferencia', 'mantenimiento', 'puesta'].includes(proposal.block) ? ' Los básicos con carga descansan 2-3 min (fuerza máxima, ACSM 2009).' : ''}`,
      e:'Periodizar da algo más de fuerza máxima que no hacerlo, y alternar intensidades dentro de la semana algo más que el modelo lineal (Moesgaard 2022). Los bloques concentran el objetivo de cada etapa (Issurin 2010).', refs });
  }
  if(athlete){
    ['schumann', ...(prof.family === 'agarre' ? ['andreato', 'ovretveit'] : [])].forEach(r => used.add(r));
    notas.push({ t:`Deporte: ${prof.label} (familia ${prof.familyLabel})`, p:`Prioridades: ${prof.qualities.map(q => QUALITY_LABEL[q]).join(', ')}. Calentamiento con prevención de ${prof.risk}. ${prof.cond ? `En transferencia, bloque funcional con su relación esfuerzo-pausa (${prof.cond.label}).` : 'Sin bloque funcional: su volumen aeróbico ya lo hace en su deporte.'} La fuerza va en días distintos del deporte; si coinciden, separadas al menos 3 h.`,
      e:`El entrenamiento concurrente no frena la fuerza máxima, pero sí la potencia si se hace en la misma sesión (Schumann 2022).${prof.family === 'agarre' ? ' En BJJ la fuerza máxima, isométrica y de resistencia se asocian con el éxito (Andreato 2017), y añadir fuerza máxima la mejora en pocas semanas (Øvretveit 2018).' : ''}`,
      refs:['schumann'] });
  }
  const flags = [...(derived.flags || []), ...((cascade && cascade.flags) || []).map(f => f.text)];
  // ---- 0. Decisiones del sistema (cascada) ----
  const decisiones = cascade ? cascade.layers.flatMap(l => l.items.map((it, i) => [i ? '' : l.label, it.k, it.v, it.why || ''])) : [];
  const macro = cascade ? cascade.macro.blocks.map(b => [b.label, `${b.weeks} sem.`, `${fmtD(b.start)} → ${fmtD(addD(b.end, -1))}`, BLOCKS[b.type].note]) : [];

  // ---- 6. Mensajes clave para explicar el plan en la sesión ----
  const mensajes = [
    `Entrenas ${nSess} días de ${cp.minutes || 45} minutos: primero fuerza y al final cardio suave, porque así la fuerza se trabaja con más energía.`,
    `Este bloque va en el nivel de dificultad ${(sessions[0] && sessions[0].tier) || tiers.base} de 5: primero aprendes y ajustas el peso, después subes la carga y, en la semana de sobrecarga, algunas series más; la semana ${weeks[weeks.length - 1] || 4} es de descarga para recuperar. El siguiente bloque sube un nivel.`,
    pr.lowImpact ? 'Todos los ejercicios son de bajo impacto: sin saltos, para cuidar las articulaciones mientras ganas condición.' : null,
    target && modEq < target ? `Además de las sesiones, necesitamos ~${target - modEq} minutos de caminata por semana para llegar a la recomendación.` : null,
    likes.length ? `El plan incluye lo que te gusta (${likes.slice(0, 2).join(', ')}) para que sea más fácil mantenerlo.` : null,
  ].filter(Boolean);

  return { clientName, title:proposal?.title || 'Programa', start:sessions[0]?.date, end:sessions[sessions.length - 1]?.date,
    mode: cascade ? `${cascade.modeLabel}: ${cascade.arch}` : '', decisiones, macro,
    perfil, seleccion, ejercicios, dosis, progresion, notas, flags, mensajes, refs:[...used].map(k => REFS[k]).filter(Boolean) };
}

const fmt = k => k ? new Date(k + 'T12:00:00').toLocaleDateString('es', { day:'numeric', month:'short', year:'numeric' }) : '';
function fmtD(k){ return k ? new Date(k + 'T12:00:00').toLocaleDateString('es', { day:'numeric', month:'short' }) : ''; }
function addD(k, n){ const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); }
export function fichaHTML(F){
  const table = (head, rows, cls = '') => `<div class="fi-scroll"><table class="fi-table ${cls}"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${esc(head[i])}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `<article class="ficha">
    <header class="fi-head"><h2>Ficha técnica del programa</h2>
      <p>${esc([F.clientName, F.title, F.start && `del ${fmt(F.start)} al ${fmt(F.end)}`].filter(Boolean).join(' · '))}</p></header>
    ${F.flags.length ? `<div class="fi-flags">${F.flags.map(f => `<p>⚠️ ${esc(f)}</p>`).join('')}</div>` : ''}
    ${F.decisiones && F.decisiones.length ? `<section><h3>Decisiones del sistema (motor en cascada)</h3>${F.mode ? `<p class="fi-mode"><b>Modo:</b> ${esc(F.mode)}</p>` : ''}
      ${F.macro.length ? table(['Bloque', 'Duración', 'Fechas', 'Para qué'], F.macro) : ''}
      ${table(['Capa', 'Variable', 'Valor', 'Qué decide'], F.decisiones, 'fi-casc')}</section>` : ''}
    <section><h3>1. Parámetros del cliente</h3>${table(['Campo', 'Valor', 'Origen'], F.perfil, 'fi-perfil')}</section>
    <section><h3>2. Lógica de selección de los ejercicios</h3>${table(['Criterio', 'Regla que aplica el motor', 'En este plan'], F.seleccion)}</section>
    ${F.ejercicios.length ? `<section><h3>3. Ejercicios del bloque y criterio de selección</h3>${table(['Ejercicio', 'Patrón y escalón', 'Criterio técnico', 'Uso en el bloque'], F.ejercicios)}</section>` : ''}
    <section><h3>4. Dosis semanal</h3>${table(['Elemento', 'Valor'], F.dosis)}</section>
    ${F.progresion.length ? `<section><h3>5. Progresión del bloque</h3>${table(['Semana', 'Fase', 'Fuerza', 'Escalón', 'Indicación'], F.progresion)}</section>` : ''}
    <section><h3>6. Justificación y evidencia</h3><div class="fi-notes">${F.notas.map(n => `<div class="fi-note"><h4>${esc(n.t)}</h4><p>${esc(n.p)}</p>${n.e ? `<p><b>Evidencia:</b> ${esc(n.e)}</p>` : ''}</div>`).join('')}</div></section>
    <section><h3>7. Mensajes clave para explicarlo al cliente</h3><ul class="fi-msgs">${F.mensajes.map(m => `<li>${esc(m)}</li>`).join('')}</ul></section>
    <section><h3>Fuentes</h3><ol class="fi-refs">${F.refs.map(r => `<li>${esc(r.t)}${r.u ? ` <a href="${esc(r.u)}" target="_blank" rel="noopener noreferrer">enlace</a>` : ''}</li>`).join('')}</ol></section>
  </article>`;
}
