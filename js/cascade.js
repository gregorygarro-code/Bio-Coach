// Motor en cascada: cruza TODAS las variables del cliente para decidir el plan (principio de individualización).
// Cada capa acota o ajusta lo que deja la anterior y deja escrito el porqué (lo ve el coach):
//   1 Seguridad      condiciones, poblaciones, lesiones, dolor, autorización médica → exclusiones y límites
//   2 Propósito      objetivo, deporte (principal o secundario), fecha objetivo → MODO y arquitectura en el tiempo
//   3 Logística      días, minutos, equipo, días del deporte → frecuencia de fuerza y días de la semana
//   4 Punto de partida  experiencia, nivel, valoración (pruebas, 1RM, saltos) → escalones, movilidad, cargas
//   5 Recuperación   sueño, estrés, energía, responsabilidades, carga del deporte → volumen y descargas
//   6 Adherencia     gustos, rechazos, confianza, reacción ante fallos → formatos y primer bloque fácil
// Determinista y sin IA: los mismos datos dan siempre el mismo plan (se prueba en tests/cascade.test.mjs).
// Módulo puro, sin DOM ni Firebase.
import { OBJECTIVES, POPULATIONS, populationRules, EXERCISES, loadTags } from './exercises.js?v=108';
import { sportProfile, guessSport, QUALITY_LABEL } from './sports.js?v=108';
import { TESTS, rateTest } from './assess.js?v=108';
import { adherence } from './adherence.js?v=108';

// ---------- Modos: cómo se organiza el plan en el tiempo ----------
export const MODES = {
  rendimiento: { label:'Rendimiento deportivo', arch:'Macrociclo por fases según el deporte y su calendario: adaptación → fuerza → transferencia (y puesta a punto si compite).' },
  fuerza:      { label:'Fuerza', arch:'Bloques alternos de acumulación y fuerza, con descarga y pruebas al final de cada bloque.' },
  composicion: { label:'Composición corporal', arch:'Bloques de 4-6 semanas encadenados en un ciclo continuo, con progresión y descarga; sin picos.' },
  salud:       { label:'Salud', arch:'Ciclo continuo sencillo: la prioridad es la constancia.' },
  clinico:     { label:'Clínico / población especial', arch:'Las restricciones mandan: ciclo continuo con progresión conservadora.' },
};

// ---------- Tipos de bloque (mesociclos) ----------
// phases: fase de cada semana (la última «descarga» incluye las pruebas para medir el bloque)
export const BLOCKS = {
  adaptacion:    { label:'Adaptación', weeks:3, note:'Técnica, tendones, trabajo unilateral, core y movilidad: prepara el cuerpo para cargar.' },
  acumulacion:   { label:'Acumulación', weeks:5, note:'Volumen progresivo de series efectivas: la base para ganar músculo y fuerza.' },
  fuerza:        { label:'Fuerza', weeks:5, note:'Fuerza máxima en los patrones básicos: cargas altas, pocas repeticiones y descansos de 2-3 min.' },
  transferencia: { label:'Transferencia', weeks:4, note:'Convierte la fuerza en potencia y fuerza específica del deporte: contrastes, gestos del deporte y su relación esfuerzo-pausa.' },
  puesta:        { label:'Puesta a punto', weeks:1, note:'Llegar fresco y fuerte: la mitad del volumen con la misma intensidad.' },
  mantenimiento: { label:'Mantenimiento', weeks:4, note:'En temporada: conservar lo ganado con poco volumen y cargas altas.' },
  general:       { label:'Bloque general', weeks:4, note:'Progresión sencilla y sostenible.' },
};
export function blockPhases(type, weeks){
  const n = Math.max(1, weeks | 0);
  if(type === 'puesta') return Array(n).fill('afinar');
  if(type === 'mantenimiento') return Array(n).fill('mantener');
  if(type === 'adaptacion') return n === 1 ? ['base'] : ['base', ...Array(n - 1).fill('progreso')];
  if(type === 'fuerza' || type === 'transferencia') return n <= 2 ? Array(n).fill('progreso') : [...Array(n - 1).fill('progreso'), 'descarga'];
  // acumulación y general: base → progreso → descarga (como siempre)
  if(n <= 1) return ['progreso'];
  if(n === 2) return ['base', 'progreso'];
  if(n === 3) return ['base', 'progreso', 'progreso'];
  return ['base', ...Array(n - 2).fill('progreso'), 'descarga'];
}

// ---------- Fechas (claves YYYY-MM-DD, semanas de lunes a domingo) ----------
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = k => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1, 12); };
export const mondayOf = k => { const d = parse(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return keyOf(d); };
export const addWeeks = (k, n) => { const d = parse(k); d.setDate(d.getDate() + 7 * n); return keyOf(d); };
export const weeksBetween = (a, b) => Math.round((parse(mondayOf(b)) - parse(mondayOf(a))) / (7 * 864e5));
const validDate = k => /^\d{4}-\d{2}-\d{2}$/.test(String(k || '')) && !isNaN(parse(k));

// ---------- Macrociclo ----------
// Sin fecha: secuencia fija que se repite. Con fecha: se cuenta hacia atrás desde la competencia o el evento.
const CYCLE = {
  rendimiento: [['fuerza', 5], ['transferencia', 4]],
  fuerza:      [['acumulacion', 4], ['fuerza', 4]],
  composicion: [['acumulacion', 5]],
  salud:       [['general', 4]],
  clinico:     [['general', 4]],
};
function backFromEvent(mode, W, adapt){
  const out = [];   // del final hacia el principio
  let left = W;
  const take = (type, n) => { n = Math.max(0, Math.min(n, left)); if(n){ out.push([type, n]); left -= n; } return n; };
  if(mode === 'rendimiento'){
    take('puesta', W >= 8 ? 2 : W >= 3 ? 1 : 0);
    take('transferencia', left >= 9 ? 4 : left >= 6 ? 3 : Math.min(left, 3));
    if(left >= 2) take('fuerza', Math.min(left >= 10 ? 5 : left, 6));
    while(left >= 7 + (adapt ? 3 : 0)){ take('transferencia', 3); take('fuerza', 4); }
  }else if(mode === 'fuerza'){
    take('puesta', W >= 6 ? 1 : 0);
    take('fuerza', Math.min(left, 4));
    if(left >= 4 + (adapt ? 3 : 0)) take('acumulacion', 4);
    while(left >= 8 + (adapt ? 3 : 0)){ take('fuerza', 4); take('acumulacion', 4); }
  }else{
    const blk = mode === 'composicion' ? 'acumulacion' : 'general';
    const room = left - (adapt ? 3 : 0), n = Math.max(1, Math.round(room / 5));
    const base = Math.floor(room / n); let extra = room - base * n;
    for(let i = 0; i < n && left > (adapt ? 3 : 0); i++){ take(blk, base + (extra-- > 0 ? 1 : 0)); }
  }
  if(adapt && left >= 2) take('adaptacion', Math.min(left, 4));
  // Semanas sobrantes: se reparten de una en una, del primer bloque al último, sin pasar del tope de cada tipo
  const blocks = out.reverse();
  if(!blocks.length) return [[(CYCLE[mode] || CYCLE.salud)[0][0], left]];
  const CAP = { adaptacion:4, fuerza:6, acumulacion:6, transferencia:5, general:6, mantenimiento:6, puesta:2 };
  for(let guard = 0; left > 0 && guard < 100; guard++){
    const cand = blocks.filter(b => b[0] !== 'puesta' && b[1] < CAP[b[0]]);
    if(!cand.length){ blocks[0][1] += left; left = 0; break; }
    for(const b of cand){ if(left <= 0) break; b[1]++; left--; }
  }
  return blocks;
}
// { start, blocks:[{type,label,weeks,start,end,i}], event, repeat, horizon }
export function buildMacro({ mode = 'salud', start, event = null, inSeason = false, adapt = false } = {}){
  const s = mondayOf(start || keyOf(new Date()));
  let spec, repeat, ev = null;
  if(mode === 'rendimiento' && inSeason){
    spec = [['mantenimiento', 4]]; repeat = [['mantenimiento', 4]];
  }else if(validDate(event) && event >= s){
    const W = weeksBetween(s, event) + 1;                 // incluye la semana del evento
    spec = backFromEvent(mode, W, adapt); repeat = CYCLE[mode] || CYCLE.salud; ev = event;
  }else{
    repeat = CYCLE[mode] || CYCLE.salud;
    spec = [...(adapt ? [['adaptacion', 3]] : []), ...repeat, ...repeat, ...(repeat.length === 1 ? repeat : [])];
  }
  let at = s;
  const blocks = spec.map(([type, weeks], i) => { const b = { i, type, label: BLOCKS[type].label, weeks, start: at, end: addWeeks(at, weeks) }; at = b.end; return b; });
  return { start: s, blocks, event: ev, repeat, horizon: at };
}
// Bloque que cubre una fecha. Pasado el horizonte se repite el ciclo (sin fecha) o se reinicia tras el evento.
export function blockAt(macro, date){
  if(!macro || !macro.blocks.length) return null;
  const k = mondayOf(date);
  if(k < macro.start) return { ...macro.blocks[0], week: 1, weeksLeft: macro.blocks[0].weeks, n: macro.blocks.length };
  const hit = macro.blocks.find(b => k >= b.start && k < b.end);
  if(hit){ const week = weeksBetween(hit.start, k) + 1; return { ...hit, week, weeksLeft: hit.weeks - week + 1, n: macro.blocks.length }; }
  // Más allá del horizonte: ciclo que se repite desde el final
  let at = macro.horizon, i = macro.blocks.length;
  for(let guard = 0; guard < 200; guard++){
    for(const [type, weeks] of macro.repeat){
      const end = addWeeks(at, weeks);
      if(k >= at && k < end){ const week = weeksBetween(at, k) + 1; return { i, type, label: BLOCKS[type].label, weeks, start: at, end, week, weeksLeft: weeks - week + 1, n: i + 1, beyond: true }; }
      at = end; i++;
    }
  }
  return null;
}

// ---------- Utilidades ----------
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const num = v => (v === '' || v == null || !isFinite(+v)) ? null : +v;
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const r1 = v => Math.round(v * 10) / 10;
const ZONE_ORDER = ['mantenimiento', 'base', 'progreso'];
const LIKE_FINISHER = { crossfit:'amrap', hiit:'tabata', funcional:'emom' };
const LIKE_CARDIO = { ciclismo:'bici' };

// Pruebas de valoración → efecto en el plan (nivel 1-2 = bajo, 5 = excelente)
const TEST_EFFECTS = {
  pushups:        { low:{ tier:{ hpush:-1 } }, high:{ tier:{ hpush:+1 } } },
  wall_sit:       { low:{ tier:{ squat:-1 } } },
  pistol_chair:   { low:{ tier:{ squat:-1, lunge:-1 } } },
  chair30:        { low:{ tier:{ squat:-1 } } },
  plank:          { low:{ coreExtra:1 } },
  single_leg:     { low:{ balance:true, act:['glute_med_raise'] } },
  tug:            { low:{ balance:true } },
  overhead_squat: { low:{ mob:['ankle_mob', 'thoracic_rot'], tier:{ vpush:-1 } } },
  toe_touch:      { low:{ mob:['leg_swings', 'inchworm'] } },
  back_scratch:   { low:{ mob:['band_dislocates', 'thoracic_rot'], act:['wall_slide'], tier:{ vpush:-1 } } },
  knee_wall:      { low:{ mob:['ankle_mob'] } },
  ruffier:        { low:{ cardioPlus:true } },
  step2min:       { low:{ cardioPlus:true } },
  sit_rise:       { low:{ mob:['hip_9090', 'squat_to_stand'] } },
  bird_dog:       { low:{ coreExtra:1, act:['dead_bug', 'bird_dog'] } },
  arm_curl:       { low:{ tier:{ hpush:-1, hpull:-1 } } },
  chair_reach:    { low:{ mob:['leg_swings'], str:['hamstring'] } },
  up_go_8ft:      { low:{ balance:true } },
  walk6:          { low:{ cardioPlus:true } },
};
// Compensaciones marcadas en la sentadilla con brazos arriba y en la sentadilla a una pierna → activar lo hipoactivo
// (calentamiento) y estirar lo hiperactivo (vuelta a la calma). Tablas del módulo de valoración IPT (vistas anterior,
// lateral y posterior del Overhead Squat Test y Single Leg Squat Test). Valen aunque la prueba salga «regular».
export const COMP_EFFECTS = {
  overhead_squat: {
    rodillas:       { act:['monster_walk', 'clamshell', 'glute_med_raise'], str:['adductor_stretch'], why:'glúteo medio y mayor débiles; aductores y TFL tensos' },
    rodillas_fuera: { act:['glute_bridge'], str:['glute_fig4'], why:'glúteo mayor y aductores débiles; piramidal y TFL tensos' },
    pies_fuera:     { act:['glute_med_raise'], mob:['ankle_mob'], str:['calf'], why:'glúteo medio débil; sóleo y gemelo externo tensos' },
    plano:          { act:['glute_med_raise'], mob:['ankle_mob'], str:['calf'], why:'tibial anterior y glúteo medio débiles; peroneos y gemelo externo tensos' },
    talones:        { mob:['ankle_mob'], str:['calf'], why:'tibial anterior débil; sóleo tenso' },
    tronco:         { act:['glute_bridge', 'superman'], mob:['ankle_mob'], str:['hip_flexor', 'calf'], why:'glúteo mayor y erectores débiles; flexores de cadera y gemelos tensos' },
    arqueo:         { act:['glute_bridge', 'dead_bug'], str:['hip_flexor', 'lat_side'], why:'glúteo, isquios y core profundo débiles; psoas, recto femoral y dorsal tensos' },
    lumbar:         { act:['glute_bridge', 'bird_dog'], str:['hamstring', 'adductor_stretch'], why:'glúteo mayor, erectores y core débiles; isquios y aductor mayor tensos' },
    brazos:         { act:['wall_slide', 'ytw'], mob:['thoracic_rot'], str:['lat_side', 'chest_open'], why:'trapecio medio e inferior débiles; dorsal y pectoral tensos' },
    asim:           { act:['glute_med_raise'], balance:true, why:'carga asimétrica: más trabajo a una pierna' },
  },
  pistol_chair: {
    rodilla:    { act:['monster_walk', 'glute_med_raise'], str:['adductor_stretch'], why:'glúteo medio débil; aductores y TFL tensos' },
    tronco_in:  { act:['glute_med_raise', 'pallof_press'], str:['adductor_stretch'], why:'glúteo y oblicuo externo débiles; oblicuo interno, TFL y aductores tensos' },
    tronco_out: { act:['glute_med_raise', 'pallof_press'], str:['glute_fig4'], why:'glúteo medio y menor débiles; oblicuo externo y piramidal tensos' },
    pelvis:     { act:['glute_med_raise', 'side_plank'], why:'glúteo medio y cuadrado lumbar a reforzar' },
  },
};
// Poblaciones con condición clínica: se programa por su salud, no por estética (módulo de valoración IPT)
const CLINICAL = ['cardiopatia', 'hipertension', 'diabetes', 'metabolico', 'osteoporosis', 'artrosis', 'lumbalgia', 'asma', 'epoc', 'cirrosis',
  'higado_graso', 'embarazo', 'posparto', 'adulto_mayor', 'hipotiroidismo', 'sop'];

// Texto del 1RM («sentadilla») → ejercicio del catálogo (prefiere barra y compuestos)
export function matchExercise(text){
  const t = norm(text).trim(); if(t.length < 3) return null;
  const c = EXERCISES.filter(e => !e.dup && (norm(e.name).includes(t) || t.includes(norm(e.name))));
  c.sort((a, b) => (loadTags(b).includes('bar') - loadTags(a).includes('bar')) || (!!b.compound - !!a.compound) || a.name.length - b.name.length);
  return c[0] || null;
}

// Carga del deporte registrada en Hábitos: minutos × esfuerzo (1-10) = unidades de carga (sRPE, Foster 2001)
export function sportLoad(logs = {}, today = keyOf(new Date())){
  const t = parse(today), days = n => { const out = []; for(let i = 0; i < n; i++){ const d = new Date(t); d.setDate(d.getDate() - i); out.push(keyOf(d)); } return out; };
  const load = k => { const L = logs[k] || {}; return (num(L.sportMin) || 0) * (num(L.sportRpe) || 0); };
  const mins = k => num((logs[k] || {}).sportMin) || 0;
  const d7 = days(7), d28 = days(28);
  const acute = d7.reduce((a, k) => a + load(k), 0), chronic = d28.reduce((a, k) => a + load(k), 0) / 4;
  const sessions7 = d7.filter(k => mins(k) > 0).length, logged28 = d28.filter(k => mins(k) > 0).length;
  return { acute, chronic: Math.round(chronic), ratio: chronic > 0 && logged28 >= 6 ? r1(acute / chronic) : null,
    minutes7: d7.reduce((a, k) => a + mins(k), 0), sessions7, sessionsWeek: logged28 ? r1(logged28 / 4) : null };
}

// Firma de lo que define el macrociclo: si cambia (otro objetivo, deporte, fecha o temporada) empieza uno nuevo
export const macroKeyOf = cp => [cp.objective || '', cp.sport || '', cp.sportRole || '', cp.eventDate || '', cp.inSeason ? 1 : 0].join('|');

// ---------- La cascada ----------
// cp: programa efectivo (lo guardado por el coach + lo derivado del cuestionario)
// intake: respuestas del cuestionario · evals: valoraciones (más reciente primero) · jumps: sesiones de saltos
// habits: registros diarios { 'YYYY-MM-DD': {...} } · approvedBefore: ¿ya hubo un bloque aprobado?
export function cascade({ cp = {}, intake = {}, evals = [], jumps = [], habits = {}, plans = null, now = null, date, approvedBefore = false, exclude = null } = {}){
  const today = date || keyOf(new Date());
  const ex = intake.experiencia || {}, ha = intake.habitos || {}, es = intake.estilo || {}, me = intake.mentalidad || {},
        gu = intake.gustos || {}, sa = intake.salud || {}, ob = intake.objetivos || {};
  const layers = [], flags = [];
  const L = (id, label) => { const l = { id, label, items: [] }; layers.push(l); return (k, v, why = '') => { if(v != null && v !== '') l.items.push({ k, v: String(v), why }); }; };

  // ===== 1 · Seguridad =====
  const pops = cp.populations || [], pr = populationRules(pops);
  const lastEval = evals.find(e => e && (e.tests || e.parq || e.computed)) || null;
  const seg = L('seguridad', 'Seguridad');
  seg('Poblaciones', pr.labels.join(' · ') || 'Ninguna', pr.labels.length ? 'Ajustan reserva (RIR), descansos, impacto y ejercicios excluidos.' : '');
  if(pr.maxZone) seg('Volumen máximo', pr.maxZone === 'base' ? 'Base (MEV)' : pr.maxZone, 'Lo limita la población especial.');
  if(pr.noIntervals) seg('Sin intervalos intensos', 'Sí', 'Cardio continuo moderado en su lugar.');
  const injuries = cp.injuries || [];
  if(injuries.length) seg('Lesiones o molestias', injuries.join(', '), exclude ? `${exclude.size} ejercicios contraindicados fuera del plan.` : 'Sus ejercicios contraindicados quedan fuera del plan.');
  const pain = num(sa.painNow);
  if(pain != null && pain >= 6){ flags.push({ level: 'alto', text: `Dolor actual ${pain}/10: valora y adapta antes de cargar.` }); seg('Dolor actual', `${pain}/10`, 'Valora antes de cargar.'); }
  if(sa.medicalClearance === 'pendiente') flags.push({ level: 'bloqueo', text: 'Pendiente de autorización médica: no publiques el plan hasta tenerla.' });
  if(lastEval && lastEval.computed && lastEval.computed.parqClear === false) flags.push({ level: 'alto', text: `PAR-Q con respuestas positivas (${lastEval.date}): confirma la autorización médica.` });
  // «Un profesional no ofrece asesoría sin evaluar al cliente»
  if(!lastEval && !approvedBefore) flags.push({ id: 'sin_valoracion', level: 'alto', text: 'Sin valoración inicial: antes de publicar el primer bloque haz al menos el PAR-Q, las medidas y la batería de pruebas. Un profesional no programa sin evaluar.' });
  else if(lastEval && !evals.some(e => e && Array.isArray(e.parq) && e.parq.length)) flags.push({ level: 'info', text: 'La valoración no tiene PAR-Q: complétalo en «Pruebas».' });
  const ortho = lastEval && lastEval.computed && lastEval.computed.ortho;
  if(ortho && ortho.ortho){
    flags.push({ level: 'alto', text: `Hipotensión ortostática (la presión baja ${ortho.ds}/${ortho.dd} mmHg al ponerse de pie): cambios de posición lentos (del suelo a de pie, al terminar un ejercicio tumbado), buena hidratación y coméntalo con su médico.` });
    seg('Presión al ponerse de pie', `Baja ${ortho.ds}/${ortho.dd} mmHg`, 'Cambios de posición lentos.');
  }

  // ===== 2 · Propósito =====
  const objective = OBJECTIVES[cp.objective] ? cp.objective : 'salud';
  const sportId = cp.sport || (objective === 'rendimiento' ? guessSport(ex.sports) : null);
  const sport = sportProfile(sportId);
  const role = sport ? (cp.sportRole || (objective === 'rendimiento' ? 'principal' : 'recreativo')) : null;
  let mode = pr.maxZone || pr.noIntervals ? 'clinico'
    : (objective === 'rendimiento' || role === 'principal') ? 'rendimiento'
    : objective === 'fuerza' ? 'fuerza'
    : ['estetica', 'hipertrofia', 'perdida_grasa'].includes(objective) ? 'composicion' : 'salud';
  if(mode === 'rendimiento' && !sport) flags.push({ level: 'info', text: 'Objetivo de rendimiento sin deporte elegido: elige su deporte en «Programa» para perfilar el plan.' });
  const clin = pops.filter(p => CLINICAL.includes(p));
  if(pops.includes('embarazo') && ['perdida_grasa', 'estetica'].includes(objective))
    flags.push({ level: 'alto', text: 'Embarazo: no se programa para perder grasa ni por estética. El objetivo es la salud de la madre y del bebé (cambia el objetivo a «Salud y bienestar»).' });
  else if(clin.length && ['estetica', 'hipertrofia'].includes(objective))
    flags.push({ level: 'info', text: `Población especial (${clin.map(p => (POPULATIONS[p] || {}).label || p).join(', ')}): se programa por la mejora de su salud, no por la estética. Revisa que el objetivo y la progresión respeten sus ajustes.` });
  const event = validDate(cp.eventDate) && cp.eventDate >= today ? cp.eventDate : null;
  const inSeason = mode === 'rendimiento' && !!cp.inSeason;
  const pro = L('proposito', 'Propósito');
  pro('Objetivo', OBJECTIVES[objective].label);
  pro('Modo', MODES[mode].label, MODES[mode].arch);
  if(sport) pro(role === 'principal' ? 'Deporte (principal)' : 'Deporte (secundario)', `${sport.label} · familia ${sport.familyLabel}`,
    role === 'principal' ? `Prioriza ${sport.qualities.map(q => QUALITY_LABEL[q]).join(', ')}. Zonas de riesgo: ${sport.risk}.`
      : `Modifica el plan sin cambiar el modo: prevención de ${sport.risk} y la fuerza pesada fuera de los días del deporte.`);
  if(event) pro('Fecha objetivo', event, 'El macrociclo se cuenta hacia atrás para llegar en forma a esa fecha.');
  else if(cp.eventDate && validDate(cp.eventDate)) pro('Fecha objetivo', `${cp.eventDate} (ya pasó)`, 'Sin fecha vigente: ciclo continuo.');
  if(inSeason) pro('Temporada', 'En competencias', 'Bloques de mantenimiento: 1-2 sesiones de fuerza por semana, poco volumen y cargas altas.');

  // ===== 3 · Logística =====
  const log = L('logistica', 'Logística');
  const wantDays = Math.min(6, Math.max(1, +cp.daysPerWeek || 3));
  const sportSessions = num(cp.sportSessions);
  let days = wantDays, daysWhy = '';
  if(mode === 'rendimiento' && sport){
    const rec = inSeason || (sportSessions != null && sportSessions >= 5) ? 2 : sportSessions != null && sportSessions <= 2 ? 3 : 2;
    if(wantDays > rec){ days = rec; daysWhy = `Con ${sportSessions ?? 'sus'} sesiones de ${sport.label} por semana, ${rec} de fuerza bastan y no restan recuperación al deporte.`; }
    if(inSeason && days > 2) days = 2;
  }
  log('Sesiones de fuerza por semana', days, daysWhy || (days !== wantDays ? '' : 'Las que pidió el cliente.'));
  log('Minutos por sesión', +cp.minutes || 45);
  const sportDays = (cp.sportDays || []).map(Number).filter(d => d >= 0 && d <= 6);
  if(sportDays.length) log('Días del deporte', sportDays.map(d => ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d]).join(', '), 'La fuerza va en otros días; si coinciden, separadas al menos 3 h (Schumann 2022).');
  log('Equipo', (cp.equipment || []).length ? `${cp.equipment.length} elementos` : 'Peso corporal', 'Decide qué variantes de cada patrón son posibles.');

  // ===== 4 · Punto de partida =====
  const pp = L('partida', 'Punto de partida');
  const level = cp.level || 'intermedio';
  pp('Nivel', { principiante:'Principiante', intermedio:'Intermedio', avanzado:'Avanzado' }[level] || level, 'Fija el escalón de partida de cada patrón.');
  const tierAdj = {}, mob = [], act = [], str = [], why = [];
  let coreExtra = 0, cardioPlus = false, balance = false;
  const T = lastEval && lastEval.tests && lastEval.tests.data;
  if(T){
    const ctx = { age: +cp.age || 0, sex: cp.sex };
    for(const [id, eff] of Object.entries(TEST_EFFECTS)){
      if(!TESTS[id] || !T[id]) continue;
      const r = rateTest(id, T[id], ctx); if(!r || !r.level) continue;
      const e = r.level <= 2 ? eff.low : r.level >= 5 ? eff.high : null; if(!e) continue;
      Object.entries(e.tier || {}).forEach(([p, d]) => { tierAdj[p] = Math.max(-2, Math.min(1, (tierAdj[p] || 0) + d)); });
      (e.mob || []).forEach(x => mob.push(x)); (e.act || []).forEach(x => act.push(x)); (e.str || []).forEach(x => str.push(x));
      if(e.coreExtra) coreExtra = 1; if(e.cardioPlus) cardioPlus = true; if(e.balance) balance = true;
      why.push(`${TESTS[id].name}: ${r.label.toLowerCase()}`);
    }
    if(why.length) pp(`Valoración del ${lastEval.date}`, why.join(' · '), 'Ajusta el escalón de los patrones, la movilidad del calentamiento y el core.');
    // Compensaciones: lo específico va delante de lo genérico en el calentamiento
    const cMob = [], cAct = [];
    for(const [id, map] of Object.entries(COMP_EFFECTS)){
      const comps = (T[id] && T[id].comps) || []; if(!comps.length || !TESTS[id]) continue;
      const lbl = Object.fromEntries(TESTS[id].comps || []), hit = comps.filter(c => map[c]);
      if(!hit.length) continue;
      hit.forEach(c => { const e = map[c]; (e.act || []).forEach(x => cAct.push(x)); (e.mob || []).forEach(x => cMob.push(x)); (e.str || []).forEach(x => str.push(x)); if(e.balance) balance = true; });
      pp(`Compensaciones · ${TESTS[id].name}`, hit.map(c => lbl[c] || c).join(' · '), hit.map(c => `${lbl[c] || c}: ${map[c].why}`).join('. ') + '. Activación en el calentamiento y estiramiento de lo tenso al final.');
    }
    mob.unshift(...cMob); act.unshift(...cAct);
  }else pp('Valoración', 'Sin pruebas todavía', 'Con la batería de pruebas el plan ajusta escalones, movilidad y core por patrón.');
  if(Object.keys(tierAdj).length) pp('Escalones ajustados', Object.entries(tierAdj).filter(([, d]) => d).map(([p, d]) => `${p} ${d > 0 ? '+' : ''}${d}`).join(' · '));
  if(balance) pp('Equilibrio', 'Bajo', 'Más trabajo unilateral al principio de la sesión.');
  // 1RM → carga sugerida del ejercicio evaluado
  const loads = {};
  const rmEval = evals.find(e => e && e.rmExercise && e.computed && e.computed.oneRm);
  if(rmEval){
    const m = matchExercise(rmEval.rmExercise);
    if(m){ loads[m.id] = rmEval.computed.oneRm; pp('1RM estimado', `${m.name}: ${rmEval.computed.oneRm} kg (${rmEval.date})`, 'La sesión propone la carga de partida de ese ejercicio según sus repeticiones y reserva.'); }
  }
  // Saltos: asimetría entre piernas
  const lastJump = (jumps || []).find(j => j && j.summary);
  if(lastJump && lastJump.summary.asym != null && Math.abs(lastJump.summary.asym) >= 15){
    balance = true; pp('Asimetría en salto', `${r1(Math.abs(lastJump.summary.asym))} % (${lastJump.date})`, 'Más trabajo unilateral, empezando por el lado débil.');
  }
  if(lastJump && lastJump.summary.cmj) pp('Salto vertical (CMJ)', `${r1(lastJump.summary.cmj)} cm (${lastJump.date})`, 'Referencia para seguir la potencia entre bloques.');
  const sinceLong = ['6-12m', '1a+'].includes(ex.sinceLast);
  const lowAdh = (num(me.confidence) != null && me.confidence <= 4) || ['abandono', 'dias'].includes(me.setbackReaction) || (num(me.commitment) != null && me.commitment <= 4);
  // Adaptación al empezar un macrociclo: siempre en principiantes; en el resto, si es su primer bloque y vuelve de un
  // parón, hay riesgo de abandono o es un deportista no avanzado
  const adapt = level === 'principiante' || (!approvedBefore && (sinceLong || lowAdh || (mode === 'rendimiento' && level !== 'avanzado')));

  // ===== 5 · Recuperación =====
  const rec = L('recuperacion', 'Recuperación');
  const recent = Object.entries(habits).filter(([k]) => k <= today && k >= keyOf(new Date(parse(today) - 14 * 864e5))).map(([, v]) => v || {});
  const hSleep = avg(recent.map(l => num(l.sleepH)).filter(v => v != null)), hStress = avg(recent.map(l => num(l.stress)).filter(v => v != null)),
        hEnergy = avg(recent.map(l => num(l.energy)).filter(v => v != null));
  const useH = recent.filter(l => l.sleepH != null || l.stress != null).length >= 5;
  const risk = [];
  const sleep = useH && hSleep != null ? hSleep : num(ha.sleepHours);
  if(sleep != null && sleep < 6) risk.push(`sueño ${r1(sleep)} h${useH ? ' (últimas 2 semanas)' : ''}`);
  if(num(ha.sleepQuality) != null && ha.sleepQuality <= 2) risk.push('sueño de mala calidad');
  if(useH && hStress != null ? hStress >= 4 : ha.stress === 'alto') risk.push(`estrés alto${useH ? ' (registro)' : ''}`);
  if(useH && hEnergy != null ? hEnergy <= 2 : (num(ha.energy) != null && ha.energy <= 2)) risk.push('energía baja');
  const resp = es.responsibilities || [];
  if(resp.includes('turnos') || resp.length >= 2) risk.push('agenda cargada (turnos o varias responsabilidades)');
  const SL = sportLoad(habits, today);
  const sportWeek = SL.sessionsWeek ?? sportSessions;
  if(sport && sportWeek != null && sportWeek >= 5) risk.push(`${sport.label} ${sportWeek} veces por semana`);
  // Fitness mixto (CrossFit, HYROX): más horas y exposiciones por semana se asocian a más lesiones
  // (lesionados 7,3 h y 6,4 sesiones frente a 4,9 h y 4,7; datos sin ajustar, módulo Crossfitness IPT)
  if(sport && sport.family === 'mixto'){
    const h7 = SL.minutes7 / 60;
    if(h7 >= 7 || (sportWeek != null && sportWeek >= 6))
      flags.push({ level: 'alto', text: `${sport.label}: ${h7 >= 7 ? `${r1(h7)} h esta semana` : `${sportWeek} sesiones por semana`}. Los lesionados entrenaban de media 7,3 h y 6,4 sesiones frente a 4,9 h y 4,7: no sumes volumen de fuerza y vigila hombro, zona lumbar y rodilla.` });
    if(level === 'principiante') flags.push({ level: 'info', text: `Principiante en ${sport.label}: los principiantes se lesionan más (Larsen 2020). Los olímpicos con barra quedan fuera hasta nivel avanzado; el plan usa sus alternativas con mancuerna o salto.` });
  }
  if(SL.ratio != null && SL.ratio >= 1.5) flags.push({ level: 'alto', text: `Pico de carga del deporte: esta semana ${SL.acute} UA, ${SL.ratio} veces su media (${SL.chronic}). Baja el volumen de fuerza esta semana.` });
  const objZone = (OBJECTIVES[objective] || {}).zone || 'progreso';
  let zone = cp.zone || objZone, zoneWhy = cp.zone ? 'Fijada a mano por el coach.' : `La del objetivo (${OBJECTIVES[objective].label}).`;
  if(!cp.zone && risk.length >= 2 && ZONE_ORDER.indexOf(zone) > 0){ zone = ZONE_ORDER[ZONE_ORDER.indexOf(zone) - 1]; zoneWhy = `Un escalón menos por la recuperación: ${risk.join(', ')}.`; }
  if(!cp.zone && lowAdh && zone === 'progreso' && adapt){ zone = 'base'; zoneWhy += ' Primer bloque fácil de cumplir (constancia antes que volumen).'; }
  rec('Factores que restan recuperación', risk.length ? risk.join(' · ') : 'Ninguno destacable', risk.length >= 2 ? 'Se reduce el volumen semanal.' : risk.length ? 'Vigílalo; no cambia el volumen.' : '');
  rec('Volumen semanal', { mantenimiento:'Mantenimiento (MV)', base:'Base (MEV)', progreso:'Progreso (MAV)' }[zone], zoneWhy);
  if(SL.sessions7 || SL.chronic) rec('Carga del deporte (Hábitos)', `7 días: ${SL.minutes7} min · ${SL.acute} UA${SL.ratio != null ? ` · ${SL.ratio}× su media` : ''}`, 'Minutos × esfuerzo (1-10) que registra el cliente.');

  // ===== 6 · Adherencia =====
  const adh = L('adherencia', 'Adherencia');
  const likes = cp.likes || gu.likes || [];
  const autoFin = cp.finisher === undefined || cp.finisher === null || cp.finisher === 'auto';
  let finisher = autoFin ? ((OBJECTIVES[objective] || {}).finisher || '') : cp.finisher, finWhy = autoFin ? '' : 'Elegido por el coach.';
  if(autoFin && !finisher){ const l = likes.find(x => LIKE_FINISHER[x]); if(l){ finisher = LIKE_FINISHER[l]; finWhy = 'Por lo que disfruta.'; } }
  else if(autoFin && finisher) finWhy = 'El del objetivo.';
  const autoCardio = cp.cardio === undefined || cp.cardio === null || cp.cardio === 'auto';
  let cardio = autoCardio ? 'auto' : cp.cardio;
  if(autoCardio){ const l = likes.find(x => LIKE_CARDIO[x]); if(l) cardio = LIKE_CARDIO[l]; if(sport && role === 'principal' && sport.cardio === '') cardio = ''; }
  // Rechazos: fuera del bloque funcional y del cardio (los patrones de fuerza no se quitan: se avisa al coach)
  const avoid = new Set(), avoidMain = [];
  const dis = norm(gu.dislikes || cp.dislikes || '');
  if(dis){
    const words = dis.split(/[,;/]| y | e |\n/).map(w => w.trim()).filter(w => w.length >= 4);
    const stem = w => w.replace(/(es|s)$/, '');
    for(const e of EXERCISES){
      const n = norm(e.name);
      if(!words.some(w => n.includes(stem(w)) || (w.includes('correr') && /caminadora|carrera|correr/.test(n)) || (/salt/.test(w) && e.explosive))) continue;
      if(e.group === 'full' || e.group === 'cardio' || e.cardio || e.explosive) avoid.add(e.id); else avoidMain.push(e.name);
    }
    adh('No le gusta', gu.dislikes || cp.dislikes, avoid.size ? `${avoid.size} ${avoid.size === 1 ? 'ejercicio' : 'ejercicios'} fuera del bloque funcional y del cardio.${avoidMain.length ? ' En fuerza se mantienen (patrones necesarios); explícale el porqué.' : ''}` : '');
  }
  if(lowAdh) adh('Constancia', 'Riesgo de abandono', 'Empieza con un bloque de adaptación y volumen base: metas cortas y fáciles de cumplir.');
  // Adherencia medida (js/adherence.js): lo que de verdad hizo en las últimas 4 semanas, no solo lo que respondió
  const AD = plans ? adherence({ habits, plans, days: 28, now: now || today }) : null;
  if(AD && AD.scheduled >= 4){
    adh('Adherencia real (4 semanas)', `${AD.index} % · ${AD.done} de ${AD.scheduled} sesiones${AD.completeness != null ? ` · series ${Math.round(AD.completeness * 100)} %` : ''}`,
      AD.status === 'rojo' ? 'Antes de subir volumen, revisa con el cliente qué le impide entrenar: valora menos días o sesiones más cortas.'
      : AD.status === 'ambar' ? 'Irregular: mantén el volumen y mira qué sesión se salta más.' : 'Buena base para progresar.');
    if(AD.status === 'rojo') flags.push({ level: 'alto', text: `Adherencia del ${AD.index} % en las últimas 4 semanas (${AD.done} de ${AD.scheduled} sesiones): antes de progresar, revisa con el cliente qué le impide entrenar y ajusta días o duración.` });
  }
  const STYLE = { directo:'directo y exigente', cercano:'cercano y paciente', datos:'con datos y métricas', retos:'con retos y metas cortas', positivo:'con refuerzo positivo', explicaciones:'explicándole el porqué' };
  if(me.coachStyle && me.coachStyle.length) adh('Cómo acompañarle', me.coachStyle.map(x => STYLE[x] || x).join(', '), 'Para tus mensajes y feedback, no cambia el plan.');

  // ===== Arquitectura en el tiempo =====
  // El macrociclo es estable: se fija al aprobar el primer bloque (macroStart + macroAdapt) y solo se rehace si
  // cambia el modo, la fecha objetivo o la temporada (lo decide el panel al guardar el programa)
  const started = validDate(cp.macroStart) && (!cp.macroKey || cp.macroKey === macroKeyOf(cp));
  const macroStart = started ? cp.macroStart : today;
  const macro = buildMacro({ mode, start: macroStart, event, inSeason, adapt: started && cp.macroAdapt != null ? !!cp.macroAdapt : adapt });
  const block = blockAt(macro, today);
  const condFin = finisher;
  return {
    mode, modeLabel: MODES[mode].label, arch: MODES[mode].arch, sport, sportRole: role, event, inSeason, macroKey: macroKeyOf(cp), macroStarted: started,
    layers, flags, macro, block, adapt,
    program: {
      ...cp, objective, zone, finisher: condFin, cardio, daysPerWeek: days,
      engine: { tierAdj, mob: [...new Set(mob)], act: [...new Set(act)], str: [...new Set(str)], coreExtra, cardioPlus, balance, loads, avoid: [...avoid], sport: sport ? sport.id : null, sportRole: role, sportDays, mode },
    },
  };
}

// Semana de pruebas: ¿la fecha cae en la semana de descarga de un bloque aprobado?
export function testWeek(proposals = [], date = keyOf(new Date())){
  const wk = mondayOf(date);
  for(const p of proposals){
    if(!p || p.status !== 'aprobada') continue;
    const s = (p.sessions || []).find(x => x.phase === 'descarga' && mondayOf(x.date) === wk);
    if(s) return { proposal: p, session: s, block: p.block || null };
  }
  return null;
}
