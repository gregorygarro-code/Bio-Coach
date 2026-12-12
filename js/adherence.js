// ===== Adherencia al entrenamiento (módulo puro, sin DOM) =====
// Grado en que lo que hace el cliente coincide con lo que acordó con su coach (definición de la OMS, 2003, aplicada
// al ejercicio). Se mide APARTE de los hábitos (sueño, pasos, agua…) y con cuatro caras:
//   · Asistencia    sesiones hechas ÷ programadas. Un día programado sin ningún registro cuenta como NO hecho
//                   (antes quedaba fuera de la media). Una sesión movida a otro día de la misma semana cuenta como hecha.
//   · Completitud   series hechas ÷ prescritas, en las sesiones guiadas de las que la app guardó el detalle.
//   · Intensidad    esfuerzo de la sesión (1-5) frente a lo esperado en esa fase del bloque.
//   · Persistencia  semanas seguidas con al menos una sesión y días desde la última.
// Índice = asistencia × completitud: la parte del trabajo prescrito que de verdad se hizo.
// Semáforo: ≥ 80 % verde (el umbral habitual en los estudios), 50-79 % ámbar, < 50 % rojo.
//
// Datos: habits/{día} (los escribe la app del cliente; el coach ya los lee):
//   trained (marcado a mano) · trainedAuto (la app registró series) ·
//   sessions: [{ planned, done, feel 1-5, phase, coach, min, ts, short }] (resumen de cada sesión guiada; short = versión
//   corta de un «día difícil», que cuenta como hecha y se completa sobre su propio plan)
// plans: sesiones publicadas (assigned_plans): array de { date, phase } o de fechas, Set de fechas u objeto fecha → plan.

const pad = n => String(n).padStart(2, '0');
export const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return keyOf(d); };
export const mondayOf = k => { const d = parse(k); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return keyOf(d); };
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;

export const ADH = { good: 80, low: 50 };
export const FEEL_LABEL = { 1: 'Muy fácil', 2: 'Fácil', 3: 'Perfecto', 4: 'Dura', 5: 'Extenuante' };
export const STATUS_LABEL = { verde: 'Adherente', ambar: 'Irregular', rojo: 'Baja' };

export const sessionsOf = log => Array.isArray(log && log.sessions) ? log.sessions.filter(s => s && +s.planned > 0) : [];
export const trainedOn = log => !!(log && (log.trained || log.trainedAuto || sessionsOf(log).length));

function planMap(plans){
  const m = new Map();
  if(!plans) return m;
  if(plans instanceof Set || Array.isArray(plans)){
    for(const p of plans){ if(typeof p === 'string') m.set(p, {}); else if(p && p.date) m.set(p.date, p); }
  }else for(const [k, v] of Object.entries(plans)) m.set(k, v || {});
  return m;
}

// Esfuerzo de la sesión frente a lo esperado en su fase: 'under' (se le quedó corta), 'over' (demasiado dura) u 'ok'.
// En descarga y puesta a punto se busca que sea llevadera; en la semana base, un punto menos de exigencia.
export function feelVerdict(feel, phase){
  const f = +feel;
  if(!(f >= 1 && f <= 5)) return null;
  if(phase === 'descarga' || phase === 'afinar') return f >= 4 ? 'over' : 'ok';
  if(phase === 'base' || phase === 'mantener') return f >= 5 ? 'over' : f <= 1 ? 'under' : 'ok';
  return f >= 5 ? 'over' : f <= 2 ? 'under' : 'ok';
}

// Empareja cada día entrenado con una sesión programada de la misma semana: primero el mismo día; después, la
// programada pendiente más reciente anterior (sesión retrasada) o, si no hay, la siguiente (adelantada).
function matchWeek(sched, trained){
  const free = new Set(sched), match = new Map(), rest = [];
  for(const k of trained){ if(free.has(k)){ match.set(k, k); free.delete(k); } else rest.push(k); }
  for(const k of rest.sort()){
    const pend = [...free].sort();
    const pick = pend.filter(x => x < k).pop() || pend.find(x => x > k);
    if(pick){ match.set(pick, k); free.delete(pick); }
  }
  return match;
}

export function adherence({ habits = {}, plans, days = 14, end, now } = {}){
  const today = now || keyOf(new Date());
  const last = end && end < today ? end : today;            // nunca mira el futuro
  const first = addDays(last, -(days - 1));
  const keys = [];
  for(let k = first; k <= last; k = addDays(k, 1)) keys.push(k);
  const P = planMap(plans);
  const trained = keys.filter(k => trainedOn(habits[k]));
  const tSet = new Set(trained);
  // Hoy solo cuenta si ya entrenó: el día no ha terminado
  const sched = keys.filter(k => P.has(k) && (k < today || tSet.has(k)));

  const weeks = new Map();
  const wk = k => { const w = mondayOf(k); if(!weeks.has(w)) weeks.set(w, { s: [], t: [] }); return weeks.get(w); };
  sched.forEach(k => wk(k).s.push(k));
  trained.forEach(k => wk(k).t.push(k));
  const match = new Map();
  for(const { s, t } of weeks.values()) for(const [a, b] of matchWeek(s, t)) match.set(a, b);

  const scheduled = sched.length, done = match.size;
  const attendance = scheduled ? done / scheduled : null;

  // Completitud: sesiones guiadas del coach con detalle (las que el cliente se genera por su cuenta no cuentan)
  const comp = [];
  const feels = [];
  for(const k of keys){
    const ss = sessionsOf(habits[k]);
    const coach = ss.filter(s => s.coach !== false);
    if(coach.length){
      const pl = coach.reduce((a, s) => a + +s.planned, 0), dn = coach.reduce((a, s) => a + Math.min(+s.done || 0, +s.planned), 0);
      comp.push(Math.min(1, dn / pl));
    }
    for(const s of ss) if(s.feel) feels.push({ date: k, feel: +s.feel, v: feelVerdict(s.feel, s.phase || (P.get(k) || {}).phase || null) });
  }
  const completeness = avg(comp);

  const under = feels.filter(f => f.v === 'under').length, over = feels.filter(f => f.v === 'over').length;
  const verdict = feels.length < 2 ? null : (over >= 2 || over / feels.length >= 0.4) ? 'duro' : under / feels.length >= 0.5 ? 'corto' : 'ok';

  let missedStreak = 0;
  for(let i = sched.length - 1; i >= 0 && !match.has(sched[i]); i--) missedStreak++;

  // Persistencia (con todo el registro disponible, no solo el periodo)
  const allTrained = Object.keys(habits).filter(k => k <= today && trainedOn(habits[k])).sort();
  const lastDone = allTrained.length ? allTrained[allTrained.length - 1] : null;
  const daysSince = lastDone ? Math.round((parse(today) - parse(lastDone)) / 864e5) : null;
  const activeWeeks = new Set(allTrained.map(mondayOf));
  let weeksActive = 0;
  let w = mondayOf(today);
  if(!activeWeeks.has(w)) w = addDays(w, -7);               // la semana en curso aún puede completarse
  while(activeWeeks.has(w)){ weeksActive++; w = addDays(w, -7); }

  const index = attendance == null ? null : Math.round(attendance * (completeness == null ? 1 : completeness) * 100);
  const status = index == null ? null : index >= ADH.good ? 'verde' : index >= ADH.low ? 'ambar' : 'rojo';

  const alerts = [];
  if(status === 'rojo') alerts.push(`Adherencia ${index} % en ${days} días (${done} de ${scheduled} sesiones).`);
  if(missedStreak >= 2) alerts.push(`${missedStreak} sesiones programadas seguidas sin hacer.`);
  if(verdict === 'duro') alerts.push(`${over} ${over === 1 ? 'sesión' : 'sesiones'} con esfuerzo por encima de lo previsto: revisa cargas, descanso o sueño.`);

  // Detalle por día (más reciente primero): programadas y entrenadas
  const coverOf = new Map([...match].filter(([s, d]) => s !== d).map(([s, d]) => [d, s]));
  const rows = [...new Set([...sched, ...trained, ...keys.filter(k => k === today && P.has(k))])].sort().reverse().map(k => {
    const ss = sessionsOf(habits[k]);
    const pl = ss.reduce((a, s) => a + +s.planned, 0), dn = ss.reduce((a, s) => a + Math.min(+s.done || 0, +s.planned), 0);
    const fl = ss.filter(s => s.feel).pop();
    return {
      date: k, scheduled: P.has(k), pending: k === today && P.has(k) && !tSet.has(k), trained: tSet.has(k),
      doneOn: match.get(k) || null, coversFor: coverOf.get(k) || null, manual: tSet.has(k) && !ss.length,
      planned: pl || null, done: pl ? dn : null, short: ss.some(x => x.short), feel: fl ? +fl.feel : null, feelV: fl ? feelVerdict(fl.feel, fl.phase || (P.get(k) || {}).phase) : null,
    };
  });

  const shortN = keys.filter(k => sessionsOf(habits[k]).some(x => x.short)).length;
  return { days, first, last, scheduled, done, attendance, completeness, compN: comp.length, shortN, index, status,
    intensity: { n: feels.length, under, over, verdict }, missedStreak, lastDone, daysSince, weeksActive, alerts, rows };
}

// Para el cliente: sesiones de la semana en curso (todas las programadas, también las que aún no tocan)
export function weekSummary({ habits = {}, plans, now } = {}){
  const today = now || keyOf(new Date());
  const mon = mondayOf(today), sun = addDays(mon, 6);
  const P = planMap(plans);
  const sched = [...P.keys()].filter(k => k >= mon && k <= sun).sort();
  const trained = [];
  for(let k = mon; k <= today; k = addDays(k, 1)) if(trainedOn(habits[k])) trained.push(k);
  return { scheduled: sched.length, done: Math.min(sched.length, trained.length), trained: trained.length, left: sched.filter(k => k > today).length };
}
