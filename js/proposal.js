// Propuesta de programación (mesociclo) que el sistema sugiere y el coach revisa y aprueba.
// Módulo puro: genera las sesiones a partir del programa del cliente; no escribe en Firestore.
//
// Lógica (Programación del entrenamiento, IPT):
//  - Plantilla fija por día de la semana (los mismos ejercicios todo el bloque para poder
//    progresar cargas), con reparto según días: 2-3 días full body; 4 torso/pierna; 5-6 mixto.
//  - Progresión semanal: Base (aprender y ajustar cargas, más RIR) → Progreso (series efectivas,
//    +1 serie en los dos primeros ejercicios desde la 2.ª semana de progreso) → Descarga
//    (la mitad de series, más RIR y sin bloque final) cuando el bloque dura 4 semanas o más.
import { buildGuidedPlan, capsFromDetail, OBJECTIVES, GROUPS, ladderPick, tierFor, getExercise, stepDose } from './exercises.js?v=83';

export const WEEKDAY = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const SPLITS = {
  1: ['full'], 2: ['full', 'full'], 3: ['full', 'full', 'full'], 4: ['upper', 'lower', 'upper', 'lower'],
  5: ['upper', 'lower', 'full', 'upper', 'lower'], 6: ['upper', 'lower', 'full', 'upper', 'lower', 'full'],
};
const DEFAULT_DAYS = { 1: [3], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] };
export const PHASES = {
  base:     { label: 'Base',     note: 'Semana base: aprende la técnica y ajusta las cargas; deja una repetición más en reserva.' },
  progreso: { label: 'Progreso', note: 'Semana de progreso: si completas las repeticiones con el RIR indicado, sube la carga.' },
  descarga: { label: 'Descarga', note: 'Semana de descarga: la mitad de series y más reserva para recuperar y consolidar.' },
  mantener: { label: 'Mantenimiento', note: 'Mantén las cargas con técnica estricta.' },
};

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
export function pickWeekdays(n, available = []){
  const av = [...new Set(available.map(Number))].filter(d => d >= 0 && d <= 6).sort((a, b) => mondayOrder(a) - mondayOrder(b));
  if(av.length < n) return DEFAULT_DAYS[n] || DEFAULT_DAYS[3];
  return Array.from({ length: n }, (_, i) => av[Math.floor(i * av.length / n)]);
}

export function weekPhases(weeks, zone){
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
  const out = { id: s.id, phase: s.phase, mode: s.mode, sets: s.sets || 1, rest: s.rest, rir: s.rir, cat: s.cat, fn: s.fn, fmt: s.fmt, pat: s.pat };
  if(hold) out.secs = s.secs; else out.reps = String(s.repsLabel || s.reps);
  return JSON.parse(JSON.stringify(out));
}

// Aplica la fase de la semana a los pasos (serializados) de la plantilla
export function applyPhase(steps, phase, progIndex = 0){
  let mainIdx = -1;
  return steps
    .filter(s => !(phase === 'descarga' && s.phase === 'cond' && s.fmt))   // en descarga se quita el bloque funcional; el cardio final suave se mantiene
    .map(s => {
      const st = { ...s };
      if(st.phase !== 'main') return st;
      mainIdx++;
      if(phase === 'base'){ st.sets = Math.max(2, (st.sets || 3) - 1); st.rir = shiftRir(st.rir, 1); }
      else if(phase === 'progreso' && progIndex >= 1 && mainIdx < 2){ st.sets = Math.min(5, (st.sets || 3) + 1); }
      else if(phase === 'descarga'){ st.sets = Math.max(1, Math.ceil((st.sets || 3) / 2)); st.rir = shiftRir(st.rir, 2); }
      return st;
    });
}

// Plantilla de un día: estructura de la sesión (calentamiento, fuerza, bloque funcional, core, cardio final). Los movimientos
// principales llevan su patrón (`pat`) y la variante concreta se elige en cada semana (progresión y rotación).
export function makeTemplate(cp, group, exclude = new Set(), slot = 0){
  const equip = capsFromDetail(new Set(['bodyweight', ...(cp.equipment || [])]));
  const goal = cp.zone || (OBJECTIVES[cp.objective] || {}).zone || 'progreso';
  const plan = buildGuidedPlan(group, equip, +cp.minutes || 45, {
    goal, level: cp.level, age: cp.age, sex: cp.sex, exclude,
    finisher: cp.finisher ?? undefined, cardio: cp.cardio ?? undefined, objective: cp.objective, populations: cp.populations || [],
    week: 1, rot: slot,
  });
  return { group, steps: plan.steps.map(serializeStep), notes: plan.notes || [], estMin: plan.estMin || null,
    pick: { caps: [...equip], exclude: plan.exclude || [], level: cp.level || 'intermedio', age: +cp.age || 0, populations: cp.populations || [], slot } };
}

// Variante de cada movimiento principal para una semana: escalón según nivel y semana, equipo rotando
// por día y semana (sin azar: la misma propuesta da siempre el mismo resultado).
export function stepsForWeek(t, week, phase){
  const pk = t.pick;
  if(!pk) return t.steps;
  const equip = new Set(pk.caps), exclude = new Set(pk.exclude), tier = tierFor(pk.level, week, phase);
  const used = new Set(t.steps.filter(s => !s.pat).map(s => s.id));
  let k = 0;
  return t.steps.map(s => {
    if(!s.pat || s.phase !== 'main') return s;
    const ex = ladderPick(s.pat, { equip, exclude, used, group: t.group, level: pk.level, tier, rot: pk.slot + (week - 1) + k++, age: pk.age }) || getExercise(s.id);
    if(!ex) return s;
    used.add(ex.id);
    if(ex.id === s.id) return s;
    const d = stepDose(ex, pk.populations, pk.level);
    const hold = ex.type === 'hold';
    const out = { ...s, id: ex.id, mode: hold ? 'hold' : 'reps', rest: d.rest, rir: d.rir, cat: d.cat };
    delete out.reps; delete out.secs;
    if(hold) out.secs = ex.holdDefault || 40; else out.reps = `${d.reps[0]}-${d.reps[1]}`;
    return out;
  });
}

// Sesiones del bloque a partir de las plantillas
export function sessionsFrom(p){
  const phases = weekPhases(p.weeks, p.zone);
  const start = parse(p.start);
  const monday = new Date(start); monday.setDate(monday.getDate() - mondayOrder(monday.getDay()));
  const out = [];
  let prog = -1;
  phases.forEach((ph, w) => {
    if(ph === 'progreso') prog++;
    p.weekdays.forEach((wd, i) => {
      const dt = new Date(monday); dt.setDate(dt.getDate() + w * 7 + mondayOrder(wd));
      if(dt < start) return;                                       // antes del inicio elegido
      const t = p.templates[i];
      out.push({
        key: `s${w + 1}d${i + 1}`, date: keyOf(dt), week: w + 1, weekday: wd, slot: i,
        phase: ph, phaseLabel: PHASES[ph].label, group: t.group, tier: t.pick ? tierFor(t.pick.level, w + 1, ph) : null,
        title: `Semana ${w + 1} · ${PHASES[ph].label} · ${GROUPS[t.group]?.label || t.group}`,
        minutes: p.minutes, estMin: t.estMin ? Math.round(t.estMin * (ph === 'descarga' ? 0.7 : 1)) : null,
        notes: [...(t.notes || []), PHASES[ph].note],
        steps: applyPhase(stepsForWeek(t, w + 1, ph), ph, ph === 'progreso' ? prog : 0),
      });
    });
  });
  return out;
}

// Propuesta completa (sin guardar) a partir del programa del cliente
export function buildProposal(cp, { start = nextMonday(), weeks = 4, weekdays, exclude = new Set(), title } = {}){
  const n = Math.min(6, Math.max(1, (weekdays && weekdays.length) || +cp.daysPerWeek || 3));
  const days = (weekdays && weekdays.length ? weekdays : pickWeekdays(n, cp.weekdays || [])).slice().sort((a, b) => mondayOrder(a) - mondayOrder(b));
  const split = SPLITS[days.length] || SPLITS[3];
  const templates = days.map((wd, i) => makeTemplate(cp, split[i], exclude, i));
  const obj = OBJECTIVES[cp.objective];
  const p = {
    status: 'sugerida', start, weeks, weekdays: days, minutes: +cp.minutes || 45, zone: cp.zone || '',
    objective: cp.objective || null, title: title || `Bloque de ${weeks} semanas${obj ? ' · ' + obj.label : ''}`,
    templates, createdAt: Date.now(),
  };
  p.sessions = sessionsFrom(p);
  return p;
}

// Regenera la plantilla de un día y actualiza ese día en todas las semanas (conserva el resto)
export function regenerateSlot(p, slot, cp, exclude = new Set()){
  const t = makeTemplate(cp, p.templates[slot].group, exclude, slot);
  p.templates[slot] = t;
  const fresh = sessionsFrom(p);
  p.sessions = p.sessions.map(s => s.slot === slot ? (fresh.find(f => f.key === s.key) || s) : s);
  return p;
}
