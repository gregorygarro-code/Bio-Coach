// ===== Día difícil: versión corta de la sesión y planes «si… entonces» (módulo puro) =====
// «Nunca falles dos veces»: en un día de poco tiempo, cansancio o pocas ganas, el cliente convierte la sesión de su
// coach en una versión mínima (~15-25 min) que cuenta como sesión hecha. Los planes «si… entonces» (intenciones de
// implementación) se escriben de antemano a partir de sus barreras: «si tengo cierre en el trabajo, entonces hago la
// versión corta en casa». Se guardan en clients_dossier/{id}.ifThen = [{ if, then, by: 'cliente'|'coach', at }]
// (lo pueden escribir el cliente y el coach: sin cambios en las reglas).
import { estimateMin } from './prescribed.js?v=105';

export const SHORT_NOTE = 'Versión corta para un día difícil: calentamiento, lo esencial con 2 series y estiramientos. Cuenta como sesión hecha: nunca falles dos veces.';
export const MAX_PLANS = 3;
export const MIN_SHORT = 15;   // minutos: por debajo, la versión corta suma ejercicios principales

// Mitad de un bloque con formato (WOD, AMRAP, EMOM…), con un mínimo útil
function halfFmt(f){
  const g = { ...f };
  if(g.minutes){ g.minutes = Math.max(6, Math.round(g.minutes / 2)); if(typeof g.label === 'string') g.label = g.label.replace(/\d+\s*min/, `${g.minutes} min`); }
  if(g.rounds) g.rounds = Math.max(2, Math.ceil(g.rounds / 2));
  if(g.intervals) g.intervals = Math.max(4, Math.ceil(g.intervals / 2));
  return g;
}

// plan: el que consume la sesión guiada ({ steps, method, estMin… }, ver prescribed.js)
export function shortPlan(plan){
  if(!plan || !Array.isArray(plan.steps) || !plan.steps.length) return null;
  const S = plan.steps, by = ph => S.filter(s => s.phase === ph);
  const warm = by('warmup').slice(0, 2).map(s => ({ ...s, sets: 1 }));
  const cool = by('cooldown').slice(0, 2).map(s => ({ ...s, sets: 1 }));
  const isClass = plan.method === 'clase' || S.some(s => s.fmt && s.fmt.cls);
  let work;
  if(isClass){
    // Clase funcional: sin bloque técnico, el WOD a la mitad
    const wod = by('cond').filter(s => s.fmt);
    const f = wod.length ? halfFmt(wod[0].fmt) : null;
    work = wod.map(s => ({ ...s, fmt: f }));
  }else{
    // Fuerza: los primeros ejercicios principales (el coach pone primero lo esencial) con 2 series: 3 y, si la
    // sesión queda por debajo de ~15 min, se añaden más (hasta 5) para que siga siendo un estímulo útil
    const main = by('main').map(s => ({ ...s, sets: Math.min(2, s.sets || 2) }));
    let n = Math.min(3, main.length);
    while(n < Math.min(5, main.length) && estimateMin([...warm, ...main.slice(0, n), ...cool], plan.method) < MIN_SHORT) n++;
    work = main.slice(0, n);
  }
  if(!work.length){
    const any = S.filter(s => !['warmup', 'cooldown'].includes(s.phase)).slice(0, 3);
    work = any.map(s => s.fmt ? { ...s, fmt: halfFmt(s.fmt) } : { ...s, sets: Math.min(2, s.sets || 2) });
  }
  const steps = [...warm, ...work, ...cool];
  return { ...plan, steps, estMin: estimateMin(steps, plan.method), short: true, fullEstMin: plan.estMin || estimateMin(S, plan.method),
    fullCount: S.length, notes: [], shortNote: SHORT_NOTE };   // la app lo explica en su recuadro: sin notas duplicadas
}

// ---- Planes «si… entonces» ----
const clean = s => typeof s === 'string' ? s.trim() : '';
export function cleanPlans(list = [], by = 'cliente'){
  return (Array.isArray(list) ? list : []).map(p => ({ if: clean(p && p.if).slice(0, 160), then: clean(p && p.then).slice(0, 200), by: (p && p.by) || by, at: (p && p.at) || Date.now() }))
    .filter(p => p.if && p.then).slice(0, MAX_PLANS);
}

// Sugerencias a partir del cuestionario (barreras, agenda, mentalidad, hábitos). El coach o el cliente las ajustan.
export function suggestIfThen(intake = {}){
  const me = intake.mentalidad || {}, es = intake.estilo || {}, ha = intake.habitos || {}, ag = intake.agenda || {};
  const barriers = clean(me.barriers).toLowerCase(), resp = es.responsibilities || [], weak = me.weaknesses || [], place = ag.place || [];
  const out = [], add = (cond, p) => { if(cond && !out.some(x => x.if === p.if)) out.push(p); };
  const home = place.includes('casa') ? 'en casa' : 'donde esté';
  add(/trabaj|cierre|oficina|tiempo|horario|turno/.test(barriers) || (es.hoursAvailable != null && +es.hoursAvailable <= 3),
    { if: 'tengo un día de mucho trabajo o poco tiempo', then: `hago la versión corta de la sesión (unos 20 minutos) ${home}` });
  add(['dias', 'abandono'].includes(me.setbackReaction) || weak.includes('abandono'),
    { if: 'me salto una sesión', then: 'hago la siguiente aunque sea en versión corta: nunca dos seguidas' });
  add(resp.includes('hijos') || resp.includes('cuidado'),
    { if: 'la familia no me deja entrenar a mi hora', then: `entreno cuando se duerman o hago la versión corta ${home}` });
  add(resp.includes('viajes') || /viaj/.test(barriers),
    { if: 'estoy de viaje', then: 'hago la versión corta con peso corporal en el hotel' });
  add(resp.includes('turnos'), { if: 'me cambian el turno', then: 'muevo la sesión al día siguiente y aviso a mi coach' });
  add(weak.includes('desmotivacion') || weak.includes('procrastinacion') || /gana|motiva|pereza|aburr/.test(barriers),
    { if: 'no tengo ganas de entrenar', then: 'hago solo el calentamiento y decido después' });
  add(ha.stress === 'alto' || weak.includes('ansiedad'), { if: 'llego muy estresado', then: 'empiezo con 5 minutos de respiración y movilidad, y luego la sesión' });
  add((ha.sleepHours != null && +ha.sleepHours < 6) || (ha.sleepQuality != null && +ha.sleepQuality <= 2),
    { if: 'dormí menos de 6 horas', then: 'bajo la intensidad (dejo una o dos repeticiones más en reserva)' });
  add(weak.includes('comer_emocional'), { if: 'tengo ganas de comer por estrés', then: 'primero tomo un vaso de agua y salgo a caminar 10 minutos' });
  add(place.includes('aire_libre'), { if: 'llueve o hace mucho calor', then: 'hago la sesión en casa con peso corporal' });
  add(/lesi|dolor|molest/.test(barriers), { if: 'siento una molestia nueva', then: 'paro ese ejercicio, hago el resto y se lo cuento a mi coach' });
  if(!out.length) out.push({ if: 'tengo un día difícil', then: 'hago la versión corta de la sesión' });
  return out.slice(0, 4);
}
export const planText = p => `Si ${p.if}, entonces ${p.then}.`;
