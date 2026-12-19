// Propuesta de programación (mesociclo) que el sistema sugiere y el coach revisa y aprueba.
// Módulo puro: genera las sesiones a partir del programa del cliente; no escribe en Firestore.
//
// Lógica (Programación del entrenamiento, IPT):
//  - Plantilla fija por día de la semana (los mismos ejercicios todo el bloque para poder
//    progresar cargas), con reparto según días: 2-3 días full body; 4 torso/pierna; 5-6 mixto.
//  - Progresión semanal: Base (aprender y ajustar cargas, más RIR) → Progreso (series efectivas; la 1.ª semana de
//    progreso es la referencia y cada una de las siguientes suma un 10 % de series por músculo, mín. 1, sin pasar del
//    máximo: sobrecarga planificada, js/volume.js weekGoal/balanceWeek) → Descarga (la mitad de series, más RIR y sin
//    bloque final) cuando el bloque dura 4 semanas o más.
//  - El escalón de los ejercicios es fijo en todo el bloque y sube uno por bloque aprobado (blockTier): la semana de
//    sobrecarga sube el volumen sin cambiar a la vez la dificultad.
//  - Con el motor en cascada (js/cascade.js) el programa trae `block` (tipo de bloque del macrociclo) y `engine`
//    (deporte, ajustes de la valoración, recuperación y adherencia): cada tipo de bloque tiene sus fases por
//    semana, su dosis (dosis por bloque en exercises.js) y su bloque funcional; los días alternan pesado (A) y
//    dinámico (B). La semana de descarga lleva las pruebas para medir el bloque.
import { buildGuidedPlan, capsFromDetail, OBJECTIVES, GROUPS, ladderPick, blockTier, getExercise, stepDose, loadFor, HEAVY_BLOCKS, METHODS, variantKey } from './exercises.js?v=110';
import { blockPhases, BLOCKS } from './cascade.js?v=110';
import { sportProfile } from './sports.js?v=110';
import { volumeTargets, balanceTemplates, templateSeconds, primaryOf, musclesOf, fitTargetsToTime, volumeOf, coverable, MUSCLES, MUSCLE_GROUP, sessionCap, sessionTargets, weekGoal, balanceWeek, OVERLOAD_TIME } from './volume.js?v=110';

export const WEEKDAY = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const SPLITS = {
  1: ['full'], 2: ['full', 'full'], 3: ['full', 'full', 'full'], 4: ['upper', 'lower', 'upper', 'lower'],
  5: ['upper', 'lower', 'full', 'upper', 'lower'], 6: ['upper', 'lower', 'full', 'upper', 'lower', 'full'],
};
const DEFAULT_DAYS = { 1: [3], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] };
export const PHASES = {
  base:     { label: 'Base',     note: 'Semana base: aprende la técnica y ajusta las cargas; deja una repetición más en reserva.' },
  progreso: { label: 'Progreso', note: 'Semana de progreso: si completas las repeticiones con el RIR indicado, sube la carga.' },
  sobrecarga: { label: 'Sobrecarga', note: 'Semana de sobrecarga: algunas series más que la semana pasada, con las mismas cargas; sube la carga solo si te sobran repeticiones.' },
  descarga: { label: 'Descarga', note: 'Semana de descarga: la mitad de series y más reserva para recuperar y consolidar.' },
  mantener: { label: 'Mantenimiento', note: 'Mantén las cargas con técnica estricta.' },
  afinar:   { label: 'Puesta a punto', note: 'Semana de puesta a punto: la mitad de series con el mismo peso, para llegar fresco y fuerte.' },
};
export const TEST_NOTE = 'Semana de pruebas: repite con tu coach las pruebas de la valoración para medir el bloque.';
export const SPORT_DAY_NOTE = sport => `Hoy también tienes ${sport || 'tu deporte'}: separa la fuerza al menos 3 horas (Schumann 2022) o déjala para después si la sesión del deporte es técnica.`;

const mondayOrder = d => (d + 6) % 7;                   // Lun=0 … Dom=6
const pad = n => String(n).padStart(2, '0');
const keyOf = dt => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };

export function nextMonday(from = new Date()){
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  return keyOf(d);
}

// Elige n días repartidos entre los disponibles del cliente (o un reparto por defecto)
// avoid: días del deporte (la fuerza va en otros días si los hay)
export function pickWeekdays(n, available = [], avoid = []){
  const av = [...new Set(available.map(Number))].filter(d => d >= 0 && d <= 6).sort((a, b) => mondayOrder(a) - mondayOrder(b));
  const free = av.filter(d => !avoid.includes(d));
  if(free.length >= n) return Array.from({ length: n }, (_, i) => free[Math.floor(i * free.length / n)]);
  // Pocos días libres: todos los libres y, para completar, días del deporte (la sesión lo avisa)
  if(free.length && av.length >= n){
    const busy = av.filter(d => avoid.includes(d)), k = n - free.length;
    return [...free, ...Array.from({ length: k }, (_, i) => busy[Math.floor(i * busy.length / k)])].sort((a, b) => mondayOrder(a) - mondayOrder(b));
  }
  if(av.length < n){
    const base = (DEFAULT_DAYS[n] || DEFAULT_DAYS[3]);
    if(!avoid.length) return base;
    const all = [1, 2, 3, 4, 5, 6, 0].filter(d => !avoid.includes(d));
    return all.length >= n ? Array.from({ length: n }, (_, i) => all[Math.floor(i * all.length / n)]).sort((a, b) => mondayOrder(a) - mondayOrder(b)) : base;
  }
  return Array.from({ length: n }, (_, i) => av[Math.floor(i * av.length / n)]);
}

export function weekPhases(weeks, zone, block){
  if(block && BLOCKS[block]) return blockPhases(block, weeks);
  if(zone === 'mantenimiento') return Array.from({ length: weeks }, () => 'mantener');
  if(weeks <= 1) return ['progreso'];
  if(weeks === 2) return ['base', 'progreso'];
  if(weeks === 3) return ['base', 'progreso', 'progreso'];
  return ['base', ...Array(weeks - 2).fill('progreso'), 'descarga'];
}

export function shiftRir(rir, by){
  if(!rir || !by) return rir;
  const [a, b] = String(rir).split('-').map(Number);
  if(!isFinite(a)) return rir;
  const lo = Math.max(0, a + by), hi = Math.max(lo, (isFinite(b) ? b : a) + by);
  return lo === hi ? String(lo) : `${lo}-${hi}`;
}

// Paso generado → JSON prescrito (lo que lee prescribed.js en la app del cliente)
export function serializeStep(s){
  const hold = s.mode === 'hold';
  const out = { id: s.id, phase: s.phase, mode: s.mode, sets: s.sets || 1, rest: s.rest, restMax: s.restMax, rir: s.rir, cat: s.cat, fn: s.fn, fmt: s.fmt, pat: s.pat, kg: s.kg };
  if(hold) out.secs = s.secs; else out.reps = String(s.repsLabel || s.reps);
  return JSON.parse(JSON.stringify(out));
}

// Aplica la fase de la semana a los pasos (serializados) de la plantilla
// Clase funcional: el WOD se mantiene siempre (es la clase); cambia su duración: base 80 % (aprender el WOD a ritmo
// cómodo), descarga y puesta a punto 60 % (y la técnica 70 %). Se repite igual en las semanas de progreso para medir
// la mejora (más vueltas o menos tiempo).
const CLASS_SCALE = { base: { cond: 0.8 }, descarga: { cond: 0.6, tech: 0.7 }, afinar: { cond: 0.6, tech: 0.7 } };
export function applyPhase(steps, phase){
  let mainIdx = -1;
  return steps
    .filter(s => !((phase === 'descarga' || phase === 'afinar') && s.phase === 'cond' && s.fmt && !s.fmt.cls))   // en descarga y puesta a punto se quita el bloque funcional; el cardio final suave se mantiene
    .map(s => {
      const st = { ...s };
      if(st.fmt && st.fmt.cls){
        const k = (CLASS_SCALE[phase] || {})[st.phase];
        if(k){ st.fmt = { ...st.fmt, minutes: Math.max(4, Math.round(st.fmt.minutes * k)) }; if(st.fmt.rounds) st.fmt.rounds = Math.max(2, Math.round(st.fmt.rounds * k)); }
        return st;
      }
      if(st.phase !== 'main') return st;
      mainIdx++;
      if(phase === 'base'){ st.sets = Math.max(2, (st.sets || 3) - 1); st.rir = shiftRir(st.rir, 1); }
      else if(phase === 'descarga'){ st.sets = Math.max(1, Math.ceil((st.sets || 3) / 2)); st.rir = shiftRir(st.rir, 2); }
      else if(phase === 'afinar'){ st.sets = Math.max(2, Math.ceil((st.sets || 3) / 2)); }        // misma intensidad, mitad de volumen (Bosquet 2007)
      return st;
    });
}

// Plantilla de un día: estructura de la sesión (calentamiento, fuerza, bloque funcional, core, cardio final). Los movimientos
// principales llevan su patrón (`pat`) y la variante concreta se elige en cada semana (progresión y rotación).
// Bloque funcional según el bloque: sin él en fuerza, mantenimiento y puesta a punto (deportistas y modo fuerza);
// con la relación esfuerzo-pausa del deporte en transferencia.
export function blockFinisher(cp){
  const E = cp.engine || {}, block = cp.block, prof = E.sportRole === 'principal' ? sportProfile(E.sport) : null;
  const fin = cp.finisher === 'auto' ? undefined : (cp.finisher ?? undefined);
  if(!block) return { finisher: fin, condFmt: null };
  if(prof && ['fuerza', 'puesta', 'mantenimiento'].includes(block)) return { finisher: '', condFmt: null };
  if(prof && block === 'transferencia') return prof.cond ? { finisher: 'hiit', condFmt: prof.cond } : { finisher: '', condFmt: null };
  if(prof && block === 'adaptacion') return { finisher: fin ?? '', condFmt: null };
  if(block === 'fuerza' || block === 'puesta') return { finisher: '', condFmt: null };
  return { finisher: fin, condFmt: null };
}
export function makeTemplate(cp, group, exclude = new Set(), slot = 0, method, maxSets, tierStep = 0){
  const equip = capsFromDetail(new Set(['bodyweight', ...(cp.equipment || [])]));
  const goal = cp.zone || (OBJECTIVES[cp.objective] || {}).zone || 'progreso';
  // Días alternos pesado (A) / dinámico (B): solo en los bloques con dosis de fuerza máxima (ondulación semanal)
  const E = cp.engine || {}, block = cp.block || null, role = HEAVY_BLOCKS.has(block) ? (slot % 2 ? 'B' : 'A') : null;
  const { finisher, condFmt } = blockFinisher(cp);
  const plan = buildGuidedPlan(group, equip, +cp.minutes || 45, {
    goal, level: cp.level, age: cp.age, sex: cp.sex, exclude,
    finisher, cardio: cp.cardio === 'auto' ? undefined : (cp.cardio ?? undefined), objective: cp.objective, populations: cp.populations || [],
    week: 1, tier: blockTier(cp.level, tierStep), rot: slot, block, role, sport: E.sport || null, sportRole: E.sportRole || null, tierAdj: E.tierAdj, mob: E.mob, act: E.act, str: E.str,
    coreExtra: E.coreExtra, cardioPlus: E.cardioPlus, balance: E.balance, loads: E.loads, avoid: E.avoid, condFmt,
    method: method || 'auto', maxSets,
  });
  // Segundos de lo que no es fuerza (para recalcular la duración si el ajuste de volumen cambia series)
  const nonMainSec = Math.round(plan.steps.filter(s => s.phase !== 'main').reduce((a, s) => a + (s.est || 0), 0));
  return { group, role, steps: plan.steps.map(serializeStep), notes: plan.notes || [], estMin: plan.estMin || null,
    method: plan.method || 'circuito', methodAuto: !!plan.methodAuto, nonMainSec,
    pick: { caps: [...equip], exclude: plan.exclude || [], level: cp.level || 'intermedio', age: +cp.age || 0, populations: cp.populations || [], slot,
      tierAdj: E.tierAdj || {}, block, role, loads: E.loads || {}, tierStep } };
}

// Variante de cada movimiento principal para una semana: escalón del bloque (fijo), equipo rotando por día y semana
// (sin azar: la misma propuesta da siempre el mismo resultado).
export function stepsForWeek(t, week){
  const pk = t.pick;
  if(!pk) return t.steps;
  const equip = new Set(pk.caps), exclude = new Set(pk.exclude), tier0 = blockTier(pk.level, pk.tierStep), adj = pk.tierAdj || {};
  const used = new Set(t.steps.filter(s => !s.pat).map(s => s.id));
  const keys = new Set(t.steps.filter(s => !s.pat && (s.phase === 'main' || s.phase === 'cond')).map(s => variantKey(s.id)));   // sin repetir variante (ni la del bloque funcional)
  let k = 0;
  return t.steps.map(s => {
    if(!s.pat || s.phase !== 'main') return s;
    const tier = Math.max(1, Math.min(5, tier0 + (adj[s.pat] || 0)));
    // La variante de la semana trabaja los mismos músculos (así el volumen por músculo se mantiene): primero la que
    // coincide en principal y secundario; si no hay, la que coincide en el principal
    const sig = id => musclesOf(id).map(x => x.m + x.w).join('|'), want = primaryOf(s.id), wantAll = sig(s.id), r0 = pk.slot + (week - 1) + k++;
    const tries = [];
    for(let d = 0; d < 6; d++){ const c = ladderPick(s.pat, { equip, exclude, used, group: t.group, level: pk.level, tier, rot: r0 + d, age: pk.age }); if(c && !tries.includes(c)) tries.push(c); }
    const okT = tries.filter(c => !keys.has(variantKey(c.id)));
    let ex = okT.find(c => sig(c.id) === wantAll) || okT.find(c => primaryOf(c.id) === want) || null;
    ex = ex || getExercise(s.id);
    if(!ex) return s;
    used.add(ex.id); keys.add(variantKey(ex.id));
    if(ex.id === s.id) return s;
    const d = stepDose(ex, pk.populations, pk.level, pk.block, pk.role, equip);
    const hold = ex.type === 'hold';
    const out = { ...s, id: ex.id, mode: hold ? 'hold' : 'reps', rest: d.rest, rir: d.rir, cat: d.cat };
    delete out.reps; delete out.secs; delete out.kg; delete out.restMax;
    if(d.restMax) out.restMax = d.restMax;
    if(hold) out.secs = ex.holdDefault || 40; else out.reps = `${d.reps[0]}-${d.reps[1]}`;
    const rm = (pk.loads || {})[ex.id];
    if(rm && !hold){ const rir = parseInt(String(d.rir || '2').split('-')[0], 10); out.kg = loadFor(rm, d.reps[1], isFinite(rir) ? rir : 2); }
    return out;
  });
}

// Sesiones del bloque a partir de las plantillas
export function sessionsFrom(p){
  const phases = weekPhases(p.weeks, p.zone, p.block);
  const B = p.block && BLOCKS[p.block];
  const start = parse(p.start);
  const monday = new Date(start); monday.setDate(monday.getDate() - mondayOrder(monday.getDay()));
  const out = [];
  let prog = -1;
  phases.forEach((ph, w) => {
    if(ph === 'progreso') prog++;
    const over = ph === 'progreso' && prog > 0;                    // semana de sobrecarga planificada
    const lbl = over ? PHASES.sobrecarga.label : PHASES[ph].label;
    p.weekdays.forEach((wd, i) => {
      const dt = new Date(monday); dt.setDate(dt.getDate() + w * 7 + mondayOrder(wd));
      if(dt < start) return;                                       // antes del inicio elegido
      const t = p.templates[i];
      const firstOfWeek = !out.some(x => x.week === w + 1);
      const test = ph === 'descarga' && firstOfWeek;
      const roleTxt = B && t.role ? (t.role === 'A' ? ' · día pesado' : ' · día dinámico') : '';
      out.push({
        key: `s${w + 1}d${i + 1}`, date: keyOf(dt), week: w + 1, weekday: wd, slot: i,
        phase: ph, phaseLabel: lbl, overload: over ? prog : undefined, group: t.group, tier: t.pick ? blockTier(t.pick.level, t.pick.tierStep) : null,
        block: p.block || null, role: t.role || null, test: test || undefined,
        title: B ? `${B.label} · Semana ${w + 1}${ph === 'descarga' ? ' · Descarga y pruebas' : over ? ' · Sobrecarga' : ''} · ${GROUPS[t.group]?.label || t.group}${roleTxt}`
                 : `Semana ${w + 1} · ${lbl} · ${GROUPS[t.group]?.label || t.group}`,
        minutes: p.minutes, estMin: t.estMin ? (t.method === 'clase' ? classEst(t, ph) : Math.round(t.estMin * (ph === 'descarga' || ph === 'afinar' ? 0.7 : 1))) : null, method: t.method || 'circuito',
        notes: [...(t.notes || []), ...(B && w === 0 && firstOfWeek ? [`Bloque de ${B.label.toLowerCase()}: ${B.note}`] : []), (t.method === 'clase' && CLASS_NOTE[ph]) || (over ? PHASES.sobrecarga : PHASES[ph]).note, ...(test ? [TEST_NOTE] : []),
          ...(p.sportDays && p.sportDays.includes(wd) ? [SPORT_DAY_NOTE(p.sportLabel)] : [])],
        steps: applyPhase(stepsForWeek(t, w + 1), ph),
      });
    });
  });
  // Volumen planificado: cada semana de progreso o mantenimiento se ajusta a su objetivo por músculo (la plantilla es la
  // referencia; la sobrecarga suma un 10 %), así rotar variantes no desequilibra la semana
  if(p.method !== 'clase' && p.volume && p.volume.targets){
    for(const w of [...new Set(out.map(s => s.week))]){
      const ss = out.filter(s => s.week === w);
      if(ss.length !== p.weekdays.length) continue;               // semana incompleta (empieza a mitad de semana)
      const r = planWeekSessions(p, ss);
      if(!r) continue;
      ss.forEach(s => { s.estMin = r.minutesOf(s); });
      // Sin margen para más series (músculos en su máximo, sesión sin tiempo o todo a 2 series en adaptación):
      // la semana progresa por carga y se llama «Progreso», no «Sobrecarga»
      if(r.k > 0 && !r.log.some(x => x.d > 0)) ss.forEach(s => {
        s.phaseLabel = PHASES.progreso.label; s.title = s.title.replace(' · Sobrecarga', '').replace(`· ${PHASES.sobrecarga.label} ·`, `· ${PHASES.progreso.label} ·`);
        s.notes = s.notes.map(n => n === PHASES.sobrecarga.note ? PHASES.progreso.note : n);
      });
    }
  }
  return out;
}
// Objetivo de la semana de unas sesiones de la propuesta (null si su fase no se ajusta por volumen)
export function weekPlan(p, ss){
  const s0 = ss[0]; if(!s0 || !p.templates || !p.volume || !p.volume.targets || p.method === 'clase') return null;
  // Propuestas anteriores a la sobrecarga planificada no guardan `overload`: se cuenta su orden entre las de progreso
  const progW = [...new Set((p.sessions || []).filter(s => s.phase === 'progreso').map(s => s.week))].sort((a, b) => a - b);
  const k = s0.phase !== 'progreso' ? 0 : s0.overload != null ? s0.overload : Math.max(0, progW.indexOf(s0.week));
  const goal = weekGoal(volumeOf(p.templates), p.volume.targets, s0.phase, k);
  return goal ? { goal, k, budget: k > 0 ? OVERLOAD_TIME : 1.03 } : null;
}
// Ajusta las series de una semana de la propuesta a su objetivo. `locked`: sesiones que no se tocan.
export function planWeekSessions(p, ss, { locked = () => false } = {}){
  const plan = weekPlan(p, ss); if(!plan) return null;
  const tpl = s => p.templates[s.slot] || {};
  // Lo que no es fuerza: el de la plantilla o, en sesiones ya publicadas, lo que queda de su duración estimada
  const idOf = s => `${s.date}:${s.slot}`;
  const nonMain = new Map(ss.map(s => [idOf(s), tpl(s).nonMainSec != null ? tpl(s).nonMainSec
    : Math.max(0, (s.estMin || 0) * 60 - templateSeconds({ nonMainSec: 0, steps: s.steps, method: s.method }))]));
  const secondsOf = s => templateSeconds({ nonMainSec: nonMain.get(idOf(s)) || 0, steps: s.steps, method: s.method });
  const log = balanceWeek(ss, plan.goal, { targets: p.volume.targets, locked, secondsOf,
    budgetOf: s => (s.minutes || p.minutes || 45) * 60 * plan.budget });
  return { ...plan, log, minutesOf: s => Math.max(1, Math.round(secondsOf(s) / 60)) };
}
const CLASS_NOTE = {
  base: 'Semana base: aprende la técnica y el WOD a ritmo cómodo (el WOD es más corto).',
  progreso: 'Semana de progreso: el mismo WOD; intenta una vuelta más que la vez anterior (o terminarlo antes) sin perder técnica.',
  descarga: 'Descarga: técnica y WOD más cortos, a ritmo suave.',
  afinar: 'Puesta a punto: técnica y WOD más cortos, con buena intensidad.',
  mantener: 'Mantenimiento: el mismo WOD a un ritmo que puedas sostener.',
};
// Duración de una clase funcional en la semana: la de la plantilla menos lo que se acortan técnica y WOD
function classEst(t, ph){
  const sc = CLASS_SCALE[ph] || {}, blk = ph2 => (t.steps.find(x => x.phase === ph2 && x.fmt) || {}).fmt;
  let est = t.estMin;
  for(const ph2 of ['tech', 'cond']){ const f = blk(ph2); if(f && sc[ph2]) est -= f.minutes - Math.max(4, Math.round(f.minutes * sc[ph2])); }
  return Math.round(est);
}
// Propuesta completa (sin guardar) a partir del programa del cliente
// Objetivo de volumen semanal por músculo para este programa (lo calcula el sistema; ver js/volume.js)
export function targetsFor(cp){
  const E = cp.engine || {};
  return volumeTargets({ mode: E.mode || null, zone: cp.zone || (OBJECTIVES[cp.objective] || {}).zone || 'progreso', level: cp.level || 'intermedio',
    block: cp.block || null, inSeason: !!cp.inSeason, sport: E.sport || null, sportRole: E.sportRole || null, injuries: cp.injuries || [] });
}
const FASTER = { rectas: 'superserie', superserie: 'circuito' };
const GROUP_LABEL = { upper: 'tren superior', lower: 'tren inferior', full: 'cuerpo completo' };
const CLASS_LOG = 'Clase funcional: el WOD se mide por vueltas o tiempo, no por series por músculo; el volumen semanal se muestra solo como referencia.';
const fitVolume = (p, opts = {}) => {
  if(p.method === 'clase') return [CLASS_LOG];
  const T = p.volume.targets, log = balanceTemplates(p.templates, T, p.minutes, opts);
  // Metodología automática: si aún falta volumen por tiempo, ese día pasa a una metodología más rápida y se reajusta
  for(let k = 0; k < 2; k++){
    const v = volumeOf(p.templates);
    const short = MUSCLES.filter(m => !T.muscles[m].optional && v[m].sets < T.muscles[m].min && coverable(m, p.templates));
    const slow = p.templates.map((t, i) => ({ t, i })).filter(({ t, i }) => (opts.only == null || opts.only === i) && t.methodAuto && FASTER[t.method]
      && short.some(m => t.group === 'full' || t.group === MUSCLE_GROUP[m]));
    if(!short.length || !slow.length) break;
    slow.forEach(({ t }) => { t.method = FASTER[t.method]; log.push(`Metodología de ${GROUP_LABEL[t.group] || t.group}: ${METHODS[t.method].label.toLowerCase()} para que quepa el volumen`); });
    log.push(...balanceTemplates(p.templates, T, p.minutes, opts));
  }
  p.templates.forEach(t => { if(t.nonMainSec != null) t.estMin = Math.round(templateSeconds(t) / 60); });
  return log;
};
export function buildProposal(cp, { start = nextMonday(), weeks = 4, weekdays, exclude = new Set(), title, method = '', tierStep = 0 } = {}){
  const E = cp.engine || {};
  const n = Math.min(6, Math.max(1, (weekdays && weekdays.length) || +cp.daysPerWeek || 3));
  const days = (weekdays && weekdays.length ? weekdays : pickWeekdays(n, cp.weekdays || [], E.sportDays || [])).slice().sort((a, b) => mondayOrder(a) - mondayOrder(b));
  // Deportistas: cuerpo completo en cada sesión (2-3 días); con más días, el reparto habitual
  let split = method === 'clase' || (E.sportRole === 'principal' && days.length <= 3) ? days.map(() => 'full') : (SPLITS[days.length] || SPLITS[3]);   // la clase funcional es siempre de cuerpo completo
  // El tope de series de cada día sale del objetivo por músculo (así una sesión larga llega al volumen que necesita)
  const T0 = targetsFor(cp);
  const build = sp => days.map((wd, i) => makeTemplate(cp, sp[i], exclude, i, method || 'auto', sessionCap(T0, sp[i], sp), tierStep));
  let templates = build(split);
  // Si las lesiones o el equipo dejan un día de torso o de pierna con menos de 3 ejercicios, todo a cuerpo completo
  if(split.some(g => g !== 'full') && templates.some(t => t.steps.filter(x => x.phase === 'main').length < 3)){
    split = days.map(() => 'full'); templates = build(split); }
  const obj = OBJECTIVES[cp.objective], B = cp.block && BLOCKS[cp.block], prof = E.sport ? sportProfile(E.sport) : null;
  const p = {
    status: 'sugerida', start, weeks, weekdays: days, minutes: +cp.minutes || 45, zone: cp.zone || '',
    objective: cp.objective || null, block: cp.block || null, mode: E.mode || null, sport: E.sport || null, sportRole: E.sportRole || null,
    sportDays: E.sportDays && E.sportDays.length ? E.sportDays : null, sportLabel: prof ? prof.label : null,
    title: title || (B ? `Bloque de ${B.label.toLowerCase()} · ${weeks} ${weeks === 1 ? 'semana' : 'semanas'}${prof && E.sportRole === 'principal' ? ' · ' + prof.label : obj ? ' · ' + obj.label : ''}`
                        : `Bloque de ${weeks} semanas${obj ? ' · ' + obj.label : ''}`),
    templates, method: method || '', tierStep: Math.max(0, tierStep | 0), createdAt: Date.now(),
  };
  // Volumen semanal por músculo: objetivo calculado y ajuste de las plantillas para cumplirlo
  p.volume = { targets: fitTargetsToTime(targetsFor(cp), templates, p.minutes) };
  p.volume.log = fitVolume(p);
  p.sessions = sessionsFrom(p);
  return p;
}

// Sesión suelta con objetivo por músculo: el semanal del programa repartido según sus días (split) y el mismo ajuste
// que la propuesta. Devuelve la plantilla ajustada, el objetivo de la sesión y los cambios hechos.
export function fitSession(cp, group, { exclude = new Set(), method = 'auto', minutes } = {}){
  const days = Math.min(6, Math.max(1, +cp.daysPerWeek || 3)), E = cp.engine || {};
  const split = E.sportRole === 'principal' && days <= 3 ? Array(days).fill('full') : (SPLITS[days] || SPLITS[3]);
  const T = sessionTargets(targetsFor(cp), group, split.includes(group) ? split : [group]);
  const mins = +minutes || +cp.minutes || 45;
  if(method === 'clase'){   // clase funcional: estructura propia, sin ajuste por series
    const t = makeTemplate({ ...cp, minutes: mins }, 'full', exclude, 0, 'clase');
    return { template: t, targets: T, log: [CLASS_LOG] };
  }
  const t = makeTemplate({ ...cp, minutes: mins }, group, exclude, 0, method, sessionCap(targetsFor(cp), group, split.includes(group) ? split : [group]));
  const log = balanceTemplates([t], T, mins);
  t.estMin = Math.round(templateSeconds(t) / 60);
  return { template: t, targets: T, log };
}

// Regenera la plantilla de un día y actualiza ese día en todas las semanas (conserva el resto)
export function regenerateSlot(p, slot, cp, exclude = new Set()){
  const split = p.templates.map(x => x.group);
  const t = makeTemplate(cp, p.templates[slot].group, exclude, slot, p.method || 'auto', sessionCap(targetsFor(cp), split[slot], split), p.tierStep || 0);
  p.templates[slot] = t;
  if(p.volume && p.volume.targets) fitVolume(p, { only: slot });
  const fresh = sessionsFrom(p);
  p.sessions = p.sessions.map(s => s.slot === slot ? (fresh.find(f => f.key === s.key) || s) : s);
  return p;
}
