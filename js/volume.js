// Volumen semanal por músculo: el objetivo lo calcula el sistema (no lo elige el coach) y la propuesta lo cumple.
// Módulo puro, sin DOM.
//
// Cómo se cuenta: cada serie de la parte principal suma 1 al músculo principal del ejercicio (el primero de su
// descripción) y ½ al secundario (el segundo), el «recuento fraccional» de Pelland 2024. Los ejercicios de potencia
// (explosivos) no cuentan como volumen de hipertrofia. El core va en su bloque y no se cuenta aquí.
//
// Objetivo por músculo grande y semana (series efectivas, cerca del fallo):
//  · Zona de volumen (la decide la cascada con objetivo, recuperación y población):
//      mantenimiento 4-6 (Spiering 2021: un tercio del volumen mantiene) · base 6-10 (mínimo eficaz)
//      progreso: principiante 8-12 · intermedio 10-16 · avanzado 12-20 (Schoenfeld 2017: ≥ 10; Baz-Valle 2022:
//      12-20 en entrenados; rendimientos decrecientes por encima de ~20, Pelland 2024)
//  · Modo: composición (hipertrofia) ×1 · fuerza ×0,8 (la fuerza depende más de la intensidad que del volumen) ·
//      salud: ACSM 2-4 series por grupo 2-3 días (6-12) · rendimiento ×0,7 (complementa el deporte) · clínico 4-8
//  · Bloque del macrociclo: adaptación ×0,75 · acumulación ×1 · fuerza ×0,8 · transferencia ×0,7 · puesta a punto
//      ×0,5 · mantenimiento 4-6
//  · Músculo: bíceps y tríceps ×0,8 y gemelos ×0,6 (reciben trabajo indirecto o son pequeños); isquiosurales ×0,9;
//      los músculos de los dos patrones prioritarios del deporte principal ×1,2
// Por sesión: más de ~10 series de un músculo rinden menos (Pelland 2024): mejor repartirlas en 2 días.
import { EXERCISES, getExercise, mainSeconds, workOf, blockSizeOf, stepDose, tierOf, LEVEL_TIER, variantKey, patternOf, usableWith } from './exercises.js?v=110';
import { sportProfile } from './sports.js?v=110';

export const MUSCLES = ['Pectoral', 'Espalda', 'Deltoides', 'Bíceps', 'Tríceps', 'Cuádriceps', 'Isquiosurales', 'Glúteo', 'Gemelos'];
export const MUSCLE_GROUP = { Pectoral:'upper', Espalda:'upper', Deltoides:'upper', 'Bíceps':'upper', 'Tríceps':'upper',
  'Cuádriceps':'lower', Isquiosurales:'lower', 'Glúteo':'lower', Gemelos:'lower' };
const KEYS = [['Pectoral', /pecho|pectoral/], ['Espalda', /dorsal|espalda(?! baja)|romboides|redondo/], ['Deltoides', /hombro|deltoides/],
  ['Bíceps', /b[ií]ceps|braquial/], ['Tríceps', /tr[ií]ceps/], ['Cuádriceps', /cu[aá]driceps/], ['Isquiosurales', /isquio/],
  ['Glúteo', /gl[uú]teo/], ['Gemelos', /gemelo|s[oó]leo|pantorrilla/]];
const SIZE = { 'Bíceps':0.8, 'Tríceps':0.8, Gemelos:0.6, Isquiosurales:0.9 };
const SMALL = new Set(['Bíceps', 'Tríceps', 'Gemelos']);   // músculos pequeños (los isquiosurales no lo son)
const PATTERN_MUSCLES = { squat:['Cuádriceps', 'Glúteo'], lunge:['Cuádriceps', 'Glúteo'], hinge:['Isquiosurales', 'Glúteo'],
  hpull:['Espalda'], vpull:['Espalda'], hpush:['Pectoral'], vpush:['Deltoides'] };
export const SESSION_CAP = 10;

// Músculos que cuenta un ejercicio: [{ m, w }] (w = 1 principal, 0,5 secundario)
// Secundario de los empujes y las tracciones: el tríceps (empujes) o el bíceps (tracciones) si la descripción los nombra
// en 2.º o 3.er lugar. Así dos variantes del mismo movimiento suman lo mismo («Pecho · hombro · tríceps» y
// «Pecho · tríceps · hombro» cuentan las dos el tríceps) y rotar la variante no mueve el volumen de un músculo a otro.
const SECONDARY = { Pectoral: 'Tríceps', Deltoides: 'Tríceps', Espalda: 'Bíceps' };
const cache = new Map();
export function musclesOf(id){
  if(cache.has(id)) return cache.get(id);
  const e = getExercise(id), out = [];
  if(e && !e.explosive && !['stretch', 'cardio'].includes(e.group)){
    const toks = String(e.muscles || '').toLowerCase().split('·').map(t => t.replace(/\(.*?\)/g, '').trim()).filter(Boolean).slice(0, 3);
    const keyOf = t => (KEYS.find(([, re]) => re.test(t || '')) || [])[0] || null;
    // «Cadena posterior» (peso muerto): isquiosurales como principal y glúteo como secundario
    if(/cadena posterior/.test(toks[0] || '')) out.push({ m: 'Isquiosurales', w: 1 }, { m: 'Glúteo', w: 0.5 });
    else{
      const p = keyOf(toks[0]), pref = p && SECONDARY[p];
      const sec = pref && toks.slice(1).map(keyOf).includes(pref) ? pref : keyOf(toks[1]);
      if(p) out.push({ m: p, w: 1 });
      if(sec && sec !== p) out.push({ m: sec, w: 0.5 });
    }
  }
  cache.set(id, out);
  return out;
}
export const primaryOf = id => (musclesOf(id).find(x => x.w === 1) || {}).m || null;

const r1 = v => Math.round(v * 10) / 10;
// Volumen de una lista de sesiones (cada una con steps): { músculo: { sets, days, maxSession } }
export function volumeOf(sessions){
  const out = Object.fromEntries(MUSCLES.map(m => [m, { sets: 0, days: 0, maxSession: 0 }]));
  for(const s of sessions){
    const per = {};
    for(const st of (s.steps || [])) if(st.phase === 'main') for(const { m, w } of musclesOf(st.id)) per[m] = (per[m] || 0) + w * (st.sets || 1);
    for(const [m, v] of Object.entries(per)){ out[m].sets += v; if(v >= 2) out[m].days++; out[m].maxSession = Math.max(out[m].maxSession, v); }
  }
  for(const m of MUSCLES){ out[m].sets = r1(out[m].sets); out[m].maxSession = r1(out[m].maxSession); }
  return out;
}

// Objetivo semanal por músculo según la programación (modo, zona, nivel, bloque, deporte)
// Lesión → músculos que no se exigen (su ejercicio principal suele estar contraindicado)
const INJURY_MUSCLES = { hombro: ['Deltoides'], codo: ['Bíceps', 'Tríceps'] };
const normTxt = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function volumeTargets({ mode = 'composicion', zone = 'progreso', level = 'intermedio', block = null, inSeason = false, sport = null, sportRole = null, injuries = [] } = {}){
  const why = [];
  let base;
  if(zone === 'mantenimiento' || block === 'mantenimiento' || (mode === 'rendimiento' && inSeason)){ base = [4, 6]; why.push('Mantenimiento: 4-6 series por músculo grande (un tercio del volumen mantiene lo ganado).'); }
  else if(zone === 'base'){ base = [6, 10]; why.push('Volumen base (mínimo eficaz): 6-10 series por músculo grande.'); }
  else { base = { principiante:[8, 12], intermedio:[10, 16], avanzado:[12, 20] }[level] || [10, 16];
    why.push(`Progreso para nivel ${level}: ${base[0]}-${base[1]} series por músculo grande (≥ 10 favorece la hipertrofia; por encima de ~20 rinde cada vez menos).`); }
  let f = 1;
  const progreso = !(zone === 'mantenimiento' || zone === 'base' || block === 'mantenimiento' || (mode === 'rendimiento' && inSeason));
  if(base[0] > 4){
    if(mode === 'fuerza'){ f *= 0.8; why.push('Modo fuerza ×0,8: la fuerza depende más de la intensidad que del volumen.'); }
    else if(mode === 'rendimiento'){ f *= 0.7; why.push('Rendimiento ×0,7: la fuerza complementa al deporte sin restarle recuperación.'); }
    else if(mode === 'salud'){ base = [Math.min(base[0], 6), Math.min(base[1], 12)]; why.push('Salud: ACSM, 2-4 series por grupo muscular 2-3 días por semana (6-12).'); }
    else if(mode === 'clinico'){ base = [4, 8]; why.push('Clínico: 4-8 series, con la reserva y los descansos de su población.'); }
    const B = { adaptacion:[0.75, 'adaptación'], fuerza:[0.8, 'fuerza máxima'], transferencia:[0.7, 'transferencia'], puesta:[0.5, 'puesta a punto'] }[block];
    // Adaptación en hipertrofia (composición): sin recorte de volumen; el bloque sigue con más reserva (RIR) para la técnica
    if(B && (progreso || block === 'puesta') && !(block === 'adaptacion' && mode === 'composicion')){ f *= B[0]; why.push(`Bloque de ${B[1]} ×${String(B[0]).replace('.', ',')}.`); }
  }
  const prof = sportRole === 'principal' && sport ? sportProfile(sport) : null;
  const prio = new Set(prof ? prof.patterns.slice(0, 2).flatMap(p => PATTERN_MUSCLES[p] || []) : []);
  if(prio.size) why.push(`${prof.label}: ${[...prio].join(', ')} ×1,2 (sus patrones prioritarios).`);
  why.push('Bíceps y tríceps ×0,8 y gemelos ×0,6 (trabajo indirecto o músculo pequeño); isquiosurales ×0,9.');
  // En rendimiento, brazos (y gemelos, salvo en deportes de carrera y salto) son opcionales: no se exigen
  const optional = new Set(mode === 'rendimiento' ? ['Bíceps', 'Tríceps', ...(prof && ['resistencia', 'equipo', 'raqueta', 'mixto'].includes(prof.family) ? [] : ['Gemelos'])] : []);
  if(optional.size) why.push(`Rendimiento: ${[...optional].join(', ').toLowerCase()} sin mínimo (no son prioridad para el deporte).`);
  // Salud y clínico: los grupos grandes (ACSM); brazos y gemelos reciben trabajo indirecto y no se exigen
  if(mode === 'salud' || mode === 'clinico'){ ['Bíceps', 'Tríceps', 'Gemelos'].forEach(m => optional.add(m)); why.push('Salud: lo que cuenta son los grupos musculares grandes (ACSM); brazos y gemelos, sin mínimo.'); }
  const hurt = [...new Set((injuries || []).flatMap(z => Object.entries(INJURY_MUSCLES).filter(([k]) => normTxt(z).includes(k)).flatMap(([, ms]) => ms)))];
  if(hurt.length){ hurt.forEach(m => optional.add(m)); why.push(`Lesión: ${hurt.join(', ').toLowerCase()} sin mínimo (sus ejercicios principales quedan fuera).`); }
  const muscles = {};
  for(const m of MUSCLES){
    const k = f * (SIZE[m] || 1) * (prio.has(m) ? 1.2 : 1);
    const min = Math.max(2, Math.round(base[0] * k)), max = Math.max(min + 2, Math.round(base[1] * k));
    muscles[m] = optional.has(m) ? { min, max, optional: true } : { min, max };
  }
  return { muscles, base: [Math.round(base[0] * f), Math.round(base[1] * f)], why };
}

// Informe para el coach: cada músculo con su volumen, su objetivo y su estado
// templates (opcional): si con su equipo no hay ningún ejercicio para un músculo, su estado es 'sin' (no se exige)
export function volumeReport(sessions, targets, templates = null){
  const v = volumeOf(sessions);
  return MUSCLES.map(m => { const t = targets.muscles[m], x = v[m];
    const status = x.sets < t.min ? (t.optional ? 'opcional' : templates && !x.sets && !coverable(m, templates) ? 'sin' : 'bajo') : x.sets > t.max ? 'alto' : 'ok';
    return { m, sets: x.sets, days: x.days, maxSession: x.maxSession, min: t.min, max: t.max, status, heavySession: x.maxSession > SESSION_CAP }; });
}

// ---------- Ajuste automático de la propuesta al objetivo ----------
const repsHi = st => parseInt(String(st.reps ?? '').split('-').pop(), 10) || 10;
const asTimed = st => { const e = getExercise(st.id); return { ...st, reps: repsHi(st), sides: e && e.bilateral ? 2 : 1 }; };
// Segundos de una plantilla: lo que no es fuerza (calentamiento, core, cardio, estiramientos) + la fuerza según su metodología
export const templateSeconds = t => (t.nonMainSec || 0) + mainSeconds(t.steps.filter(s => s.phase === 'main').map(asTimed), workOf, blockSizeOf(t.method));

// Ejercicios con los que se puede trabajar un músculo en una plantilla (equipo, lesiones, nivel y grupo del día);
// los primeros, los preferidos (aislamiento para los músculos pequeños, multiarticular para los grandes)
function candidates(m, t){
  const pk = t.pick || {}, caps = new Set(pk.caps || []), ex = new Set(pk.exclude || []), used = new Set(t.steps.map(s => s.id));
  const keys = new Set(t.steps.filter(s => s.phase === 'main').map(s => variantKey(s.id)));
  const patN = p => t.steps.filter(s => s.phase === 'main' && patternOf(s.id) === p).length;
  const maxTier = ((LEVEL_TIER[pk.level] || LEVEL_TIER.intermedio).max || 4) + 1;
  const small = ['Bíceps', 'Tríceps', 'Gemelos', 'Deltoides'].includes(m);
  const gear = e => e.equipment.some(a => a.split('+')[0] !== 'bodyweight' && a.split('+').every(k => caps.has(k))) ? 1 : 0;
  return EXERCISES.filter(e => !e.dup && !e.technical && !e.explosive && !ex.has(e.id) && !used.has(e.id) && !keys.has(variantKey(e)) && e.type !== 'hold'
      && !(patternOf(e.id) && patN(patternOf(e.id)) >= 2)
      && (e.group === t.group || e.group === 'full' || e.group === 'prevencion' || t.group === 'full') && usableWith(e, caps)
      && primaryOf(e.id) === m && (tierOf(e.id) || 0) <= maxTier)
    // con material (si lo hay) antes que peso corporal, salvo que no haya otro
    .sort((a, b) => (a.group === 'prevencion') - (b.group === 'prevencion') || gear(b) - gear(a) || (small ? (!!b.isolation - !!a.isolation) : (!!b.compound - !!a.compound))
      || (!!a.bilateral - !!b.bilateral)
      || musclesOf(a.id).length - musclesOf(b.id).length || a.name.localeCompare(b.name, 'es'));
}
// ¿Hay algún ejercicio para ese músculo con el equipo de alguna plantilla? (si no, no se puede exigir)
export function coverable(m, templates){
  return templates.some(t => (t.group === MUSCLE_GROUP[m] || t.group === 'full') && (candidates(m, { ...t, steps: [] }).length > 0));
}
function newStep(ex, t, sets){
  const pk = t.pick || {}, d = stepDose(ex, pk.populations || [], pk.level, pk.block, pk.role, new Set(pk.caps || []));
  const st = { id: ex.id, phase: 'main', mode: 'reps', sets, reps: `${d.reps[0]}-${d.reps[1]}`, rest: d.rest, rir: d.rir, cat: d.cat, added: true };
  if(d.restMax) st.restMax = d.restMax;
  return st;
}
// Un ejercicio de aislamiento no lleva más series que los básicos (multiarticulares) de su sesión
const single = e => !!e && (e.isolation || !e.compound);   // monoarticular (aislamiento, gemelos, curl femoral…)
const isoOk = (t, st, extra = 1) => { const e = getExercise(st.id); if(!single(e)) return true;
  const comp = Math.max(0, ...t.steps.filter(x => x.phase === 'main' && x !== st && !single(getExercise(x.id))).map(x => x.sets || 1));
  return (st.sets || 1) + extra <= Math.max(2, comp); };
const perSession = (t, m) => (t.steps || []).filter(s => s.phase === 'main').reduce((a, s) => a + (musclesOf(s.id).find(x => x.m === m) || { w: 0 }).w * (s.sets || 1), 0);
const SEATED_CALF = new Set(['talones_sentado_maquina']);
const KNEE_FLEX = new Set(['curl_femoral', 'curl_femoral_sentado', 'nordic_curl']);
// No se tocan: el ejercicio firma, el primero de la sesión y la única flexión de rodilla del día (isquios en su función de rodilla)
const fixed = (t, st) => /^Específico/.test(st.fn || '') || t.steps.find(x => x.phase === 'main') === st
  || (KNEE_FLEX.has(st.id) && t.steps.filter(x => x.phase === 'main' && KNEE_FLEX.has(x.id)).length === 1);

// Objetivo realista: si el tiempo de las sesiones no da para el mínimo de todos los músculos, se reduce a lo que cabe
// (en proporción) y se explica cuánto faltaría para el rango completo. Devuelve un objetivo nuevo.
export function fitTargetsToTime(targets, templates, minutes){
  const mainsOf = t => t.steps.filter(s => s.phase === 'main');
  let cap = 0, sets = 0, counted = 0;
  for(const t of templates){
    const ms = mainsOf(t), n = ms.reduce((a, s) => a + (s.sets || 1), 0); if(!n) continue;
    const per = mainSeconds(ms.map(asTimed), workOf, blockSizeOf(t.method)) / n;
    cap += Math.max(0, minutes * 60 * 1.03 - (t.nonMainSec || 0)) / per;
    sets += n; counted += ms.reduce((a, s) => a + musclesOf(s.id).reduce((x, y) => x + y.w, 0) * (s.sets || 1), 0);
  }
  if(!sets) return targets;
  const ratio = counted / sets || 1;                                       // lo que cuenta cada serie (principal + ½ secundario)
  const live = MUSCLES.filter(m => !targets.muscles[m].optional && coverable(m, templates));
  const need = live.reduce((a, m) => a + targets.muscles[m].min, 0), can = cap * ratio;
  if(!need || can >= need * 0.95) return targets;
  const k = Math.max(0.35, can / need), out = { ...targets, muscles: {}, why: [...targets.why] };
  for(const m of MUSCLES){ const t = targets.muscles[m], min = Math.max(2, Math.round(t.min * k)); out.muscles[m] = { ...t, min, max: Math.max(min + 2, Math.round(t.max * k)) }; }
  out.limited = { k: Math.round(k * 100) / 100, perWeek: Math.round(cap), ideal: Math.round(need / ratio) };
  // Con poco tiempo, los grupos grandes primero: brazos y gemelos (trabajo indirecto) pasan a no tener mínimo
  for(const m of SMALL) out.muscles[m] = { ...out.muscles[m], optional: true };
  out.why.push('Con poco tiempo, prioridad a los grupos grandes: bíceps, tríceps y gemelos sin mínimo (reciben trabajo de los multiarticulares).');
  out.why.push(`Con este tiempo caben unas ${out.limited.perWeek} series de fuerza por semana y el rango ideal pide unas ${out.limited.ideal}: el objetivo se ajusta a lo que cabe (×${String(out.limited.k).replace('.', ',')}). Para el rango completo, más días o más minutos por sesión.`);
  return out;
}

// Reparto semanal → sesión: cuántas sesiones de la semana trabajan cada músculo (split = grupos de los días)
const freqOf = (m, split) => Math.max(1, (split || []).filter(g => g === 'full' || g === MUSCLE_GROUP[m]).length);
const trains = (m, group) => group === 'full' || group === MUSCLE_GROUP[m];
// Objetivo de una sola sesión: el semanal entre las sesiones que trabajan ese músculo (los que no trabaja, 0)
export function sessionTargets(targets, group, split = [group]){
  const muscles = {};
  for(const m of MUSCLES){
    const t = targets.muscles[m], f = freqOf(m, split);
    if(!trains(m, group)){ muscles[m] = { min: 0, max: 0, optional: true }; continue; }
    const min = Math.max(1, Math.round(t.min / f));
    muscles[m] = { ...t, min, max: Math.max(min + 1, Math.round(t.max / f)) };
  }
  return { ...targets, muscles, why: [...targets.why, `Por sesión: el objetivo semanal repartido entre las ${split.length} sesiones de la semana según los músculos de cada una.`] };
}
// Tope de series de una sesión que permite el objetivo (cada serie cuenta ~1,4 entre principal y secundario)
export function sessionCap(targets, group, split = [group]){
  const sum = MUSCLES.filter(m => trains(m, group)).reduce((a, m) => a + targets.muscles[m].max / freqOf(m, split), 0);
  return Math.max(8, Math.round(sum / 1.4));
}

// Ajusta las plantillas (una por día de la semana) para que cada músculo quede en su rango sin pasarse del tiempo.
// Por orden: 1) quita series (mín. 2) o un ejercicio de relleno donde sobra; 2) suma series (hasta 4 por ejercicio) donde
// falta, en el día con menos volumen de ese músculo; 3) añade un ejercicio de ese músculo donde quepa; 4) si no cabe,
// cambia un ejercicio de un músculo que va sobrado por uno del que falta. Devuelve los cambios hechos (para el coach).
export function balanceTemplates(templates, targets, minutes, { only = null } = {}){
  const budget = minutes * 60 * 1.03, log = [];
  const T = m => targets.muscles[m];
  const can = Object.fromEntries(MUSCLES.map(m => [m, coverable(m, templates)]));
  const editable = i => only == null || only === i;
  const fits = (t, steps) => templateSeconds({ ...t, steps }) <= budget;
  const name = id => (getExercise(id) || {}).name || id;
  const rows = () => templates.flatMap((t, i) => editable(i) ? t.steps.filter(st => st.phase === 'main').map(st => ({ t, st })) : []);
  const okSecondary = (v, id, sets) => musclesOf(id).every(x => x.w === 1 || v[x.m].sets + x.w * sets <= T(x.m).max);
  for(let guard = 0; guard < 80; guard++){
    const v = volumeOf(templates); let changed = false;
    // 00) Sesión más larga que el tiempo elegido: quita series (primero monoarticulares, mín. 2) o el último ejercicio de relleno
    const long = templates.find((t, i) => editable(i) && templateSeconds(t) > budget);
    if(long){
      const mains = long.steps.filter(x => x.phase === 'main');
      const cut = mains.filter(x => (x.sets || 1) > 2 && !fixed(long, x)).sort((a, b) => single(getExercise(b.id)) - single(getExercise(a.id)) || b.sets - a.sets)[0];
      if(cut){ cut.sets--; log.push(`−1 serie en ${name(cut.id)} (la sesión pasaba del tiempo)`); continue; }
      const drop = [...mains].reverse().find(x => !fixed(long, x) && !x.pat) || [...mains].reverse().find(x => !fixed(long, x));
      if(drop && mains.length > 3){ long.steps = long.steps.filter(x => x !== drop); log.push(`Quitado ${name(drop.id)} (la sesión pasaba del tiempo)`); continue; }
      // Ni así cabe: fuera el bloque funcional (la fuerza va primero)
      const cond = long.steps.filter(x => x.phase === 'cond' && x.fmt);
      if(cond.length){ const f = cond[0].fmt; long.nonMainSec = Math.max(0, (long.nonMainSec || 0) - (f.intervals ? f.intervals * (f.work + f.rest) : (f.minutes || 8) * 60));
        long.steps = long.steps.filter(x => !cond.includes(x)); log.push(`Quitado el bloque funcional (${cond[0].fmt.label}): no cabía en ${minutes} min`); continue; }
    }
    // 0) Aislamiento con más series que los básicos de su sesión: baja una (la sesión gana orden; el volumen se recompone después)
    const iso = rows().find(({ t, st }) => (st.sets || 1) > 2 && !isoOk(t, st, 0));
    if(iso){ iso.st.sets--; log.push(`−1 serie en ${name(iso.st.id)} (el aislamiento no supera a los básicos)`); continue; }
    // 1) Sobra
    for(const m of MUSCLES){
      if(v[m].sets <= T(m).max) continue;
      const c = rows().filter(({ st }) => st.mode === 'reps' && (st.sets || 1) > 2 && primaryOf(st.id) === m).sort((a, b) => b.st.sets - a.st.sets || perSession(b.t, m) - perSession(a.t, m))[0];
      if(c){ c.st.sets--; changed = true; log.push(`−1 serie en ${name(c.st.id)} (${m} por encima del objetivo)`); break; }
      const d = rows().filter(({ t, st }) => !fixed(t, st) && primaryOf(st.id) === m && t.steps.filter(x => x.phase === 'main').length > 4)
        .sort((a, b) => !!a.st.pat - !!b.st.pat || (a.st.sets || 1) - (b.st.sets || 1))[0];
      if(d && v[m].sets - (d.st.sets || 1) >= T(m).min){ d.t.steps = d.t.steps.filter(x => x !== d.st); changed = true; log.push(`Quitado ${name(d.st.id)} (${m} por encima del objetivo)`); break; }
    }
    if(changed) continue;
    // Músculos por debajo, del más lejos de su mínimo al más cerca
    const short = MUSCLES.filter(m => can[m] && !T(m).optional && v[m].sets < T(m).min).sort((a, b) => v[a].sets / T(a).min - v[b].sets / T(b).min);
    // 2) Suma una serie
    for(const m of short){
      const c = rows().filter(({ t, st }) => st.mode === 'reps' && (st.sets || 1) < 4 && primaryOf(st.id) === m && okSecondary(v, st.id, 1) && isoOk(t, st)
          && fits(t, t.steps.map(s => s === st ? { ...s, sets: (s.sets || 1) + 1 } : s)))
        .sort((a, b) => single(getExercise(a.st.id)) - single(getExercise(b.st.id))
          || perSession(a.t, m) - perSession(b.t, m) || templateSeconds(a.t) - templateSeconds(b.t) || a.st.sets - b.st.sets)[0];
      if(c){ c.st.sets = (c.st.sets || 1) + 1; changed = true; log.push(`+1 serie en ${name(c.st.id)} (${m} por debajo del objetivo)`); break; }
    }
    if(changed) continue;
    // 2b) El aislamiento no puede subir porque iguala a los básicos: si cabe, sube a la vez un básico de esa sesión
    // (que no pase del máximo de su músculo) y el aislamiento
    for(const m of short){
      for(const { t, st } of rows().filter(({ t, st }) => st.mode === 'reps' && (st.sets || 1) < 4 && primaryOf(st.id) === m && okSecondary(v, st.id, 1) && !isoOk(t, st))){
        const top = Math.max(0, ...t.steps.filter(x => x.phase === 'main' && x !== st && !single(getExercise(x.id))).map(x => x.sets || 1));
        const b = t.steps.find(x => x.phase === 'main' && x.mode === 'reps' && x !== st && !single(getExercise(x.id)) && (x.sets || 1) === top && top < 4
          && primaryOf(x.id) && v[primaryOf(x.id)].sets + 1 <= T(primaryOf(x.id)).max && okSecondary(v, x.id, 1)
          && fits(t, t.steps.map(s => s === st || s === x ? { ...s, sets: (s.sets || 1) + 1 } : s)));
        if(!b) continue;
        b.sets = (b.sets || 1) + 1; st.sets = (st.sets || 1) + 1; changed = true;
        log.push(`+1 serie en ${name(b.id)} y en ${name(st.id)} (${m} por debajo del objetivo; el aislamiento no supera al básico)`); break;
      }
      if(changed) break;
    }
    if(changed) continue;
    // 3) Añade un ejercicio donde quepa (en el día con menos volumen de ese músculo)
    for(const m of short){
      const need = T(m).min - v[m].sets;
      const days = templates.map((t, i) => ({ t, i })).filter(({ t, i }) => editable(i) && (t.group === MUSCLE_GROUP[m] || t.group === 'full'))
        .sort((a, b) => perSession(a.t, m) - perSession(b.t, m) || templateSeconds(a.t) - templateSeconds(b.t));
      for(const { t } of days){
        // Músculo pequeño: un solo ejercicio suyo por sesión (mejor en otro día que dos curls el mismo día); salvo
        // gemelos, donde de pie (gastrocnemio) + sentado (sóleo) es la combinación habitual
        const mine = t.steps.filter(x => x.phase === 'main' && primaryOf(x.id) === m);
        const soleus = m === 'Gemelos' && mine.length === 1 && !SEATED_CALF.has(mine[0].id);
        if(SMALL.has(m) && mine.length && !soleus) continue;
        const sets = Math.max(2, Math.min(3, Math.ceil(need)));
        const at = t.steps.map(s => s.phase).lastIndexOf('main') + 1;
        const ins = ex => { const steps = [...t.steps]; steps.splice(at, 0, newStep(ex, t, sets)); return steps; };
        const ex = candidates(m, t).filter(e => okSecondary(v, e.id, sets) && (!soleus || SEATED_CALF.has(e.id))).slice(0, 8).find(e => fits(t, ins(e))); if(!ex) continue;
        t.steps = ins(ex); changed = true; log.push(`Añadido ${ex.name} (${m} por debajo del objetivo${soleus ? '; sentado para el sóleo' : ''})`); break;
      }
      if(changed) break;
    }
    if(changed) continue;
    // 4) Sin tiempo: cambia un ejercicio de un músculo sobrado (o que no cuenta) por uno del que falta
    for(const m of short){
      const donors = rows().filter(({ t, st }) => !fixed(t, st) && primaryOf(st.id) !== m && (t.group === MUSCLE_GROUP[m] || t.group === 'full')
          && !(SMALL.has(m) && (st.pat || t.steps.some(x => x.phase === 'main' && primaryOf(x.id) === m)))   // un patrón no se cambia por un aislamiento
          && (() => { const d = primaryOf(st.id); return !d || v[d].sets - (st.sets || 1) >= T(d).min; })())
        .sort((a, b) => { const sur = x => { const d = primaryOf(x.st.id); return d ? (v[d].sets - (x.st.sets || 1)) / T(d).min : 9; }; return sur(b) - sur(a) || !!a.st.pat - !!b.st.pat; });
      for(const { t, st } of donors){
        const sets = Math.max(2, Math.min(st.sets || 3, Math.ceil(T(m).min - v[m].sets) + 1));
        const swap = ex => t.steps.map(s => s === st ? newStep(ex, t, sets) : s);
        const ex = candidates(m, t).filter(e => okSecondary(v, e.id, sets)).slice(0, 8).find(e => fits(t, swap(e))); if(!ex) continue;
        t.steps = swap(ex); changed = true; log.push(`Cambiado ${name(st.id)} por ${ex.name} (${m} por debajo del objetivo)`); break;
      }
      if(changed) break;
    }
    if(changed) continue;
    // 5) Todo en rango y sobra tiempo: sube hacia el centro del rango los músculos que van más bajos (sin pasar del
    // tiempo elegido), para aprovechar la sesión
    // Primero los músculos grandes; el aislamiento no pasa de 3 series ni los multiarticulares de 4
    const low = MUSCLES.filter(m => !T(m).optional && T(m).max > 0 && v[m].sets < (T(m).min + T(m).max) / 2)
      .sort((a, b) => (SIZE[a] || 1) < (SIZE[b] || 1) ? 1 : (SIZE[a] || 1) > (SIZE[b] || 1) ? -1 : v[a].sets / T(a).max - v[b].sets / T(b).max);
    const capOf = id => { const e = getExercise(id); return e && e.isolation ? 3 : 4; };
    for(const m of low){
      const c = rows().filter(({ t, st }) => st.mode === 'reps' && (st.sets || 1) < capOf(st.id) && primaryOf(st.id) === m && okSecondary(v, st.id, 1) && isoOk(t, st)
          && templateSeconds({ ...t, steps: t.steps.map(s => s === st ? { ...s, sets: (s.sets || 1) + 1 } : s) }) <= minutes * 60)
        .sort((a, b) => perSession(a.t, m) - perSession(b.t, m) || a.st.sets - b.st.sets)[0];
      if(c){ c.st.sets = (c.st.sets || 1) + 1; changed = true; log.push(`+1 serie en ${name(c.st.id)} (sobra tiempo: ${m} hacia el centro de su rango)`); break; }
    }
    if(changed) continue;
    // 6) Sin tiempo libre: un músculo grande por debajo del centro de su rango toma una serie de un ejercicio de un músculo
    // pequeño (bíceps, tríceps, gemelos) que va por encima de su mínimo, en la misma sesión
    for(const m of low.filter(m => !SMALL.has(m))){
      for(const t of templates.filter((t, i) => editable(i) && trains(m, t.group))){
        const give = t.steps.filter(st => st.phase === 'main' && st.mode === 'reps' && (st.sets || 1) > 2 && SMALL.has(primaryOf(st.id)) && v[primaryOf(st.id)].sets - 1 >= T(primaryOf(st.id)).min)
          .sort((a, b) => b.sets - a.sets)[0];
        const take = t.steps.filter(st => st.phase === 'main' && st.mode === 'reps' && (st.sets || 1) < capOf(st.id) && primaryOf(st.id) === m && okSecondary(v, st.id, 1) && isoOk(t, st))
          .sort((a, b) => a.sets - b.sets)[0];
        if(!give || !take) continue;
        const steps = t.steps.map(s => s === give ? { ...s, sets: s.sets - 1 } : s === take ? { ...s, sets: (s.sets || 1) + 1 } : s);
        if(templateSeconds({ ...t, steps }) > budget) continue;
        give.sets--; take.sets = (take.sets || 1) + 1; changed = true;
        log.push(`Serie de ${name(give.id)} a ${name(take.id)} (${m} es prioritario)`); break;
      }
      if(changed) break;
    }
    if(!changed) break;
  }
  return log;
}

// ---------- Volumen planificado por semana (sobrecarga objetiva) ----------
// La plantilla del bloque es la semana de referencia (ya ajustada al objetivo y al tiempo). Cada semana de progreso
// después de la primera suma OVERLOAD_PCT de series por músculo (mínimo 1) sin pasar del máximo de su rango; la de
// mantenimiento repite la referencia. Base, descarga y puesta a punto se reducen con su regla y no se tocan aquí.
export const OVERLOAD_PCT = 0.1;
export const OVERLOAD_TIME = 1.1;   // la semana de sobrecarga puede alargar la sesión hasta un 10 %
export function weekGoal(ref, targets, phase, k = 0){
  if(!['progreso', 'mantener'].includes(phase) || !ref || !targets) return null;
  const out = {};
  for(const m of MUSCLES){
    const r = ref[m] ? (typeof ref[m] === 'number' ? ref[m] : ref[m].sets) : 0, t = targets.muscles[m] || {}, max = t.max || Infinity;
    const inc = phase === 'progreso' && k > 0 && r >= 2 ? Math.max(1, Math.round(r * OVERLOAD_PCT)) * k : 0;
    out[m] = r > max ? r : Math.min(max, r + inc);
  }
  return out;
}
// Ajusta las series de una semana a su objetivo por músculo (±½ serie): primero quita donde sobra (mín. 2 series por
// ejercicio), después suma donde falta (multiarticulares antes que aislamiento; hasta 5 series un básico y 4 un
// aislamiento, sin superar a los básicos de su sesión) sin que el secundario pase de su objetivo ni la sesión de su
// tiempo. No cambia ejercicios. `locked(s)`: sesiones que no se tocan (ya hechas). Devuelve los cambios.
export function balanceWeek(ss, goal, { targets = null, budgetOf = () => Infinity, secondsOf = null, locked = () => false } = {}){
  const log = [], up = new Set(), down = new Set();
  const capOf = st => single(getExercise(st.id)) ? 4 : 5;
  const rows = () => ss.filter(s => !locked(s)).flatMap(s => (s.steps || []).filter(st => st.phase === 'main' && st.mode !== 'hold' && primaryOf(st.id)).map(st => ({ s, st })));
  const fits = (s, st) => !secondsOf || secondsOf({ ...s, steps: s.steps.map(x => x === st ? { ...x, sets: (x.sets || 1) + 1 } : x) }) <= budgetOf(s);
  // Techo de cada músculo: su objetivo + ½ serie, sin pasar del máximo de su rango (salvo que ya viniera por encima)
  const maxOf = m => (targets && targets.muscles[m] && targets.muscles[m].max) || Infinity;
  const hi = m => goal[m] == null ? maxOf(m) : Math.min(goal[m] + 0.5, Math.max(maxOf(m), goal[m]));
  for(let guard = 0; guard < 150; guard++){
    const v = volumeOf(ss); let changed = false;
    const over = MUSCLES.filter(m => goal[m] != null && v[m].sets > hi(m)).sort((a, b) => (v[b].sets - goal[b]) - (v[a].sets - goal[a]));
    for(const m of over){
      const c = rows().filter(({ st }) => primaryOf(st.id) === m && (st.sets || 1) > 2 && !up.has(st))
        .sort((a, b) => b.st.sets - a.st.sets || single(getExercise(b.st.id)) - single(getExercise(a.st.id)))[0];
      if(!c) continue;
      c.st.sets--; down.add(c.st); changed = true;
      log.push({ date: c.s.date || null, id: c.st.id, d: -1, m, from: v[m].sets, goal: goal[m] });
      break;
    }
    if(changed) continue;
    const under = MUSCLES.filter(m => goal[m] != null && goal[m] > 0 && v[m].sets < goal[m] - 0.5).sort((a, b) => (goal[b] - v[b].sets) / goal[b] - (goal[a] - v[a].sets) / goal[a]);
    for(const m of under){
      const c = rows().filter(({ s, st }) => primaryOf(st.id) === m && (st.sets || 1) < capOf(st) && !down.has(st) && isoOk(s, st)
          && musclesOf(st.id).every(x => v[x.m].sets + x.w <= hi(x.m)) && fits(s, st))
        .sort((a, b) => single(getExercise(a.st.id)) - single(getExercise(b.st.id)) || perSession(a.s, m) - perSession(b.s, m)
          || (secondsOf ? secondsOf(a.s) - secondsOf(b.s) : 0) || (a.st.sets || 1) - (b.st.sets || 1))[0];
      if(!c) continue;
      c.st.sets = (c.st.sets || 1) + 1; up.add(c.st); changed = true;
      log.push({ date: c.s.date || null, id: c.st.id, d: 1, m, from: v[m].sets, goal: goal[m] });
      break;
    }
    if(changed) continue;
    // Un músculo grande no puede subir porque su secundario (bíceps o tríceps) ya está en su techo: ese brazo cede una
    // serie de su trabajo directo (en la misma sesión si puede) y el básico la gana
    for(const m of under.filter(m => !SMALL.has(m))){
      for(const { s, st } of rows().filter(({ st }) => primaryOf(st.id) === m && (st.sets || 1) < capOf(st) && !down.has(st))){
        const block = musclesOf(st.id).filter(x => x.w < 1 && v[x.m].sets + x.w > hi(x.m));
        if(block.length !== 1 || !SMALL.has(block[0].m) || musclesOf(st.id).some(x => x.w < 1 && x.m !== block[0].m && v[x.m].sets + x.w > hi(x.m))) continue;
        const x = block[0].m;
        const give = rows().filter(r => primaryOf(r.st.id) === x && (r.st.sets || 1) > 2 && !up.has(r.st)).sort((a, b) => (b.s === s) - (a.s === s) || b.st.sets - a.st.sets)[0];
        if(!give || !isoOk(s, st)) continue;
        give.st.sets--;
        if(!fits(s, st)){ give.st.sets++; continue; }
        st.sets = (st.sets || 1) + 1; up.add(st); down.add(give.st); changed = true;
        log.push({ date: give.s.date || null, id: give.st.id, d: -1, m: x, from: v[x].sets, goal: goal[x] }, { date: s.date || null, id: st.id, d: 1, m, from: v[m].sets, goal: goal[m] });
        break;
      }
      if(changed) break;
    }
    if(!changed) break;
  }
  return log;
}
// Cuánto se aparta una semana de su objetivo: músculos fuera de ±1 serie
export function weekOff(ss, goal){
  if(!goal) return [];
  const v = volumeOf(ss);
  return MUSCLES.filter(m => goal[m] != null && Math.abs(v[m].sets - goal[m]) > 1).map(m => ({ m, sets: v[m].sets, goal: goal[m] }));
}
