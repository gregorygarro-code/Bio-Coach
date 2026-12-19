// Bloques publicados: qué bloque aprobado está vigente en la agenda del cliente y en qué estado queda cada propuesta.
// Puro (sin Firebase ni DOM). Lo deduce de las propuestas (clients_dossier/{id}/proposals) y de las sesiones publicadas
// (assigned_plans): cada sesión pertenece al bloque de su `proposalId`. No escribe nada; el panel del coach decide qué hacer.
//
// Estados de una propuesta aprobada:
//   en_curso    tiene sesiones publicadas pasadas o de hoy y aún le quedan pendientes
//   proximo     publicada, todas sus sesiones son futuras
//   terminado   ya no le quedan sesiones pendientes
//   reemplazado se cortó desde una fecha (`cutFrom`) para dar paso a otro bloque o se quitaron sus pendientes
//   sustituido  ninguna de sus sesiones sigue en la agenda: otro bloque ocupa sus fechas (p. ej., aprobada dos veces)
//   retirado    ninguna de sus sesiones sigue en la agenda y nadie ocupa sus fechas (se eliminaron)
const pad = n => String(n).padStart(2, '0');
const parse = k => new Date(k + 'T12:00:00');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return keyOf(d); };
export const mondayOf = k => { const d = parse(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return keyOf(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);

const datesOf = p => (p.sessions || []).map(s => s.date).filter(Boolean).sort();
const sameDays = (a, b) => [...(a || [])].sort().join() === [...(b || [])].sort().join();

export function blockStates(proposals = [], plans = [], today){
  const byDate = new Map(plans.filter(x => x && x.date).map(x => [x.date, x]));
  const byId = new Map(proposals.map(p => [p.id, p]));
  const ref = id => id ? { id, title: (byId.get(id) || {}).title || 'otro bloque', p: byId.get(id) || null } : null;
  return proposals.map(p => {
    const dates = datesOf(p), first = dates[0] || p.start, plannedLast = dates[dates.length - 1] || p.start;
    const base = { p, id: p.id, first, plannedLast, live: [], future: [], taken: [], gone: [], weeks: 0, week: null };
    if(p.status !== 'aprobada') return { ...base, state: p.status === 'pendiente' ? 'pendiente' : p.status === 'descartada' ? 'descartada' : 'borrador' };
    const live = [], taken = [], gone = [];
    for(const d of dates){
      const x = byDate.get(d);
      if(x && x.proposalId === p.id) live.push(d);
      else if(x && x.proposalId) taken.push({ date: d, by: x.proposalId });
      else gone.push(d);
    }
    const future = live.filter(d => d >= today), lastLive = live[live.length - 1] || '';
    const cutT = taken.find(t => t.date > lastLive);
    const cutFrom = p.cutFrom || (cutT && cutT.date) || null;
    const cutBy = ref(p.cutFrom ? p.cutBy : cutT && cutT.by);
    const by = [...new Set(taken.map(t => t.by))].map(ref);
    let state;
    if(!live.length) state = taken.length ? 'sustituido' : 'retirado';
    else if(!future.length) state = cutFrom ? 'reemplazado' : 'terminado';
    else state = live[0] > today ? 'proximo' : 'en_curso';
    const ss = p.sessions || [];
    const weeks = Math.max(1, ...ss.map(s => s.week || 1));
    const wkNow = ss.find(s => s.date && mondayOf(s.date) === mondayOf(today)) || ss.find(s => s.date >= today) || null;
    // Duplicado: otro bloque aprobado ocupa sus fechas con el mismo inicio y los mismos días
    const dupOf = by.find(b => b.p && b.p.start === p.start && sameDays(b.p.weekdays, p.weekdays)) || null;
    return { ...base, state, live, future, taken, gone, cutFrom, cutBy, by, dupOf, weeks, week: wkNow ? wkNow.week || 1 : null,
      end: future[future.length - 1] || lastLive || plannedLast };
  });
}

// Bloques publicados que siguen en la agenda (en curso y próximos), por fecha
export const activeBlocks = states => states.filter(s => s.state === 'en_curso' || s.state === 'proximo')
  .sort((a, b) => (a.future[0] || '').localeCompare(b.future[0] || ''));

// Lunes siguiente al final de los bloques publicados (null si no hay ninguno)
export function nextStart(states, blocks = activeBlocks(states)){
  if(!blocks.length) return null;
  const end = blocks.map(s => s.end).sort().pop();
  return addDays(mondayOf(end), 7);
}

// Bloques publicados que se pisan entre sí en la agenda (el cliente vería las sesiones de ambos)
export function clashes(blocks){
  const out = new Set();
  for(let i = 0; i < blocks.length; i++) for(let j = i + 1; j < blocks.length; j++){
    const a = blocks[i], b = blocks[j];
    if(a.future[0] <= b.end && b.future[0] <= a.end){ out.add(a.id); out.add(b.id); }
  }
  return out;
}

// Escalón de ejercicios del siguiente bloque: cuenta solo los bloques de fuerza que llegaron al cliente
// (los duplicados y los sustituidos antes de empezar no suben el escalón)
export const reachedCount = states => states.filter(s => s.p.status === 'aprobada' && s.p.method !== 'clase' && s.live.length).length;

// Propuestas aprobadas con solo sus sesiones vigentes (para la semana de pruebas y lo que dependa de la agenda real)
export const effective = states => states.filter(s => s.live.length).map(s => ({ ...s.p, sessions: (s.p.sessions || []).filter(x => s.live.includes(x.date)) }));

// ¿Qué pasa si se publica `p`? Bloques publicados cuyas sesiones pendientes caen en sus fechas, qué se quitaría al
// reemplazarlos, sesiones sueltas que se pisan y fechas pasadas que no se tocan. `from`: desde cuándo se publica.
export function conflicts(p, states, plans = [], today){
  const dates = datesOf(p); if(!dates.length) return { blocks: [], publish: [], manual: [], past: 0, from: today };
  const from = dates.find(d => d >= today) || dates[dates.length - 1], last = dates[dates.length - 1];
  const byDate = new Map(plans.filter(x => x && x.date).map(x => [x.date, x]));
  const publish = (p.sessions || []).filter(s => s.date >= today || !byDate.has(s.date));
  const pubDates = new Set(publish.map(s => s.date));
  const past = (p.sessions || []).length - publish.length;
  const blocks = activeBlocks(states).filter(s => s.id !== p.id && s.future.some(d => d >= from) && s.future[0] <= last && s.end >= from)
    .map(s => {
      const remove = s.future.filter(d => d >= from);
      return { id: s.id, title: s.p.title || 'Bloque', state: s, remove, removeOnly: remove.filter(d => !pubDates.has(d)),
        dup: s.p.start === p.start && sameDays(s.p.weekdays, p.weekdays) && (s.p.weeks || 0) === (p.weeks || 0) };
    });
  const manual = [...pubDates].filter(d => d >= today && byDate.has(d) && !byDate.get(d).proposalId);
  return { blocks, publish, manual, past, from, last, removeCount: blocks.reduce((n, b) => n + b.remove.length, 0) };
}

// La misma propuesta movida a otro lunes (semanas enteras: conserva días, fases y lo que editó el coach)
export function shiftTo(p, start){
  const delta = daysBetween(mondayOf(p.start || datesOf(p)[0]), mondayOf(start));
  const q = JSON.parse(JSON.stringify(p));
  if(!delta) return q;
  q.start = addDays(q.start || datesOf(p)[0], delta);
  for(const s of q.sessions || []) s.date = addDays(s.date, delta);
  return q;
}
