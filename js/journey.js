// ===== Motivación: «Mi porqué» y mapa del viaje (módulo puro, sin DOM) =====
// Psicoeducación anticipada: cada semana el cliente ve lo que puede sentir, por qué pasa y qué hacer, según el
// momento del proceso (semanas desde que empezó), la fase del bloque (descarga, pruebas, puesta a punto) y su
// situación (sesiones perdidas, día de ánimo bajo). Los textos por defecto son un punto de partida: el coach los
// reescribe con su voz (coachProfile.journey del cliente) y puede aplicarlos a todos sus clientes.
// Prioridad: situación > fase del bloque > momento del proceso.

import { adherence } from './adherence.js?v=107';

export const ENTRIES = [
  // ---- Momento del proceso (semanas desde el inicio) ----
  { id: 'inicio', kind: 'etapa', from: 1, to: 2, label: 'Arranque', when: 'Semanas 1-2',
    feel: 'Ganas y entusiasmo, pero también agujetas, torpeza con los ejercicios nuevos y dudas de si lo estás haciendo bien.',
    why: 'El cuerpo aprende primero el movimiento: las primeras mejoras son de coordinación, no de músculo. Las agujetas son normales cuando el estímulo es nuevo y bajan en pocas sesiones.',
    todo: 'Prioriza la técnica sobre el peso y cumple las sesiones aunque no salgan perfectas. Las agujetas no indican que la sesión fuera mejor.' },
  // Solo para quien vuelve tras un parón (isReturning): sustituye a las primeras semanas
  { id: 'regreso', kind: 'etapa', returning: true, from: 1, to: 4, label: 'Volver después de un parón', when: 'Semanas 1-4, si vuelve tras un tiempo sin entrenar',
    feel: 'Ganas de recuperar enseguida tu nivel de antes, o frustración al ver que hoy cuesta lo que antes era fácil. A veces, la tentación de dejarlo si no sale como antes.',
    why: 'Tu cuerpo recuerda: quien ya entrenó recupera fuerza y forma más rápido que quien empieza de cero. Pero tendones y articulaciones se readaptan más despacio que las ganas, y volver con todo trae agujetas, dolor y otro parón.',
    todo: 'No te compares con quien eras: compárate con la semana pasada. Haz menos de lo que crees que puedes, cumple las sesiones aunque sean cortas y deja que el plan suba poco a poco. Hoy cuenta presentarte.' },
  { id: 'novedad', kind: 'etapa', from: 3, to: 6, label: 'Se pasa la novedad', when: 'Semanas 3-6',
    feel: 'El entusiasmo baja, cuesta más arrancar y puede que la báscula no se mueva o incluso suba.',
    why: 'La novedad se acaba y los cambios aún no se ven en el espejo: es la etapa en la que más cuesta seguir. La fuerza mejora antes que la imagen, y el peso fluctúa por el agua y el glucógeno.',
    todo: 'Mira tus registros, no solo el peso: repeticiones, cargas, sueño y energía. Mantén tus horarios y apóyate en lo que sí controlas: las sesiones de la semana.' },
  { id: 'habito', kind: 'etapa', from: 7, to: 12, label: 'El hábito se asienta', when: 'Semanas 7-12',
    feel: 'Notas los primeros cambios (ropa, fuerza, energía) y entrenar empieza a salir solo. A veces dan ganas de hacer más.',
    why: 'Un hábito tarda de media unos dos meses en automatizarse, con mucha diferencia entre personas. Con los primeros resultados llega la tentación de acelerar.',
    todo: 'Sigue el plan: hacer de más aumenta el riesgo de lesión y de quemarte. Celebra lo conseguido y fija con tu coach la siguiente meta.' },
  { id: 'meseta', kind: 'etapa', from: 13, to: 26, label: 'La meseta', when: 'Meses 3-6',
    feel: 'El progreso va más lento que al principio y puede aparecer el aburrimiento o la sensación de estancamiento.',
    why: 'Es normal: cuanto más entrenado estás, más cuesta cada mejora. Ir más despacio no significa haber dejado de avanzar.',
    todo: 'Pon el foco en metas de rendimiento (una prueba de referencia, un récord) y habla con tu coach si necesitas variar el formato.' },
  { id: 'estilo', kind: 'etapa', from: 27, to: Infinity, label: 'Estilo de vida', when: 'Desde el sexto mes',
    feel: 'Entrenar ya forma parte de tu semana, pero un cambio de rutina (trabajo, viaje, lesión) puede desordenarlo todo.',
    why: 'A partir de unos seis meses se habla de mantenimiento, pero las recaídas siguen siendo parte normal del proceso, no un fracaso.',
    todo: 'Ten un plan para los imprevistos (la sesión corta) y renueva tus metas en cada bloque.' },
  // ---- Fase del bloque ----
  { id: 'descarga', kind: 'fase', label: 'Semana de descarga', when: 'Semana de descarga',
    feel: 'La sensación de que no estás haciendo nada, o culpa por entrenar más suave.',
    why: 'La adaptación ocurre mientras descansas: esta semana el cuerpo consolida lo trabajado y llegas con energía al siguiente bloque.',
    todo: 'Respeta las series y cargas indicadas, cuida el sueño y no añadas trabajo extra. Es parte del plan.' },
  { id: 'pruebas', kind: 'fase', label: 'Semana de pruebas', when: 'Semana de pruebas',
    feel: 'Nervios por medirte o miedo a no haber mejorado lo suficiente.',
    why: 'Las pruebas sirven para ajustar tu plan, no para juzgarte. Un mal día (sueño, estrés) cambia el resultado.',
    todo: 'Duerme bien la noche anterior y compárate solo contigo. Comenta con tu coach cualquier resultado que te sorprenda.' },
  { id: 'afinar', kind: 'fase', label: 'Puesta a punto', when: 'Antes de tu fecha objetivo',
    feel: 'Menos volumen antes de tu objetivo y la duda de si estás perdiendo forma.',
    why: 'Bajar el volumen manteniendo la intensidad te permite llegar fresco: la forma no se pierde en una o dos semanas.',
    todo: 'Mantén la técnica y los pesos, descansa y confía en el trabajo hecho.' },
  // ---- Situación ----
  { id: 'vuelta', kind: 'situacion', label: 'Volver al plan', when: 'Tras saltarse sesiones',
    feel: 'Culpa, o la sensación de que ya lo has perdido todo.',
    why: 'Saltarse unas sesiones no borra semanas de trabajo. Lo que marca la diferencia es no encadenar varias semanas sin entrenar.',
    todo: 'Haz hoy la sesión que toque, aunque sea más corta: nunca falles dos veces. Cuéntale a tu coach qué pasó para ajustar el plan.' },
  { id: 'animo', kind: 'situacion', label: 'Día bajo', when: 'Ánimo o energía bajos',
    feel: 'Pocas ganas, cansancio o el ánimo por los suelos.',
    why: 'El ejercicio suele mejorar el ánimo en la misma sesión, aunque cueste empezar. Con mucho cansancio o dolor, mejor bajar la intensidad.',
    todo: 'Empieza por el calentamiento y decide después; si sigues sin fuerzas, haz una versión suave. Recuerda tu porqué.' },
];
export const ENTRY = Object.fromEntries(ENTRIES.map(e => [e.id, e]));
export const FIELDS = [['feel', 'Lo que puedes sentir'], ['why', 'Por qué pasa'], ['todo', 'Qué hacer']];
export const KIND_LABEL = { etapa: 'Momento del proceso', fase: 'Fase del bloque', situacion: 'Situación' };

const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const mondayOf = k => { const d = parse(k); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return keyOf(d); };
const clean = s => typeof s === 'string' ? s.trim() : '';
const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return keyOf(d); };

// Textos de una entrada: los del coach (si los reescribió) y, campo a campo, los de por defecto
export function textsFor(id, overrides = {}){
  const e = ENTRY[id]; if(!e) return null;
  const o = (overrides && overrides[id]) || {};
  return Object.fromEntries(FIELDS.map(([k]) => [k, clean(o[k]) || e[k]]));
}
// Solo lo que difiere del texto por defecto (lo que se guarda)
export function diffOverrides(edited = {}){
  const out = {};
  for(const [id, t] of Object.entries(edited)){
    const e = ENTRY[id]; if(!e || !t) continue;
    const d = {};
    for(const [k] of FIELDS){ const v = clean(t[k]); if(v && v !== e[k]) d[k] = v; }
    if(Object.keys(d).length) out[id] = d;
  }
  return out;
}

// Inicio del proceso: el macrociclo que fija el primer bloque aprobado o, si no, la primera sesión publicada
export function programStart({ cp = {}, plans = [] } = {}){
  if(cp.macroStart) return cp.macroStart;
  const dates = (plans || []).map(p => typeof p === 'string' ? p : p && p.date).filter(Boolean).sort();
  return dates[0] || null;
}
export function weekOf(start, today){
  if(!start || !today || today < start) return null;
  return Math.floor((parse(mondayOf(today)) - parse(mondayOf(start))) / (7 * 864e5)) + 1;
}

// Lo que toca mostrar ahora
// phase: fase de la sesión de esta semana (base, progreso, descarga, afinar…) · test: ¿semana de pruebas?
// missedStreak / daysSince: de js/adherence.js · moodLow: ánimo o energía ≤ 2 hoy o ayer
// ¿Vuelve tras un parón? Experiencia previa de fuerza (más de 6 meses) y 6 meses o más sin entrenar. El coach puede
// forzarlo o quitarlo (coachProfile.returning: true/false), p. ej. para quien viene del deporte y no de la fuerza.
export function isReturning(intake = {}, cp = {}){
  if(cp && typeof cp.returning === 'boolean') return cp.returning;
  const ex = (intake && intake.experiencia) || {};
  return ['6-24m', '2a+'].includes(ex.experience) && ['6-12m', '1a+'].includes(ex.sinceLast);
}

export function journeyNow({ start, today, phase = null, test = false, missedStreak = 0, daysSince = null, hasPlan = true, moodLow = false, returning = false, overrides = {} } = {}){
  const week = weekOf(start, today);
  let id = null;
  if(hasPlan && week && week > 1 && (missedStreak >= 2 || (daysSince != null && daysSince >= 8))) id = 'vuelta';
  else if(moodLow) id = 'animo';
  else if(test) id = 'pruebas';
  else if(phase === 'descarga' || phase === 'afinar') id = phase;
  else if(week) id = returning && week <= 4 ? 'regreso' : ENTRIES.find(e => e.kind === 'etapa' && !e.returning && week >= e.from && week <= e.to).id;
  if(!id) return null;
  const e = ENTRY[id];
  return { id, kind: e.kind, label: e.label, week, ...textsFor(id, overrides) };
}

// «Mi porqué»: lo que el coach pulió con el cliente o, si no, las palabras del cuestionario
const MOTIVE = { salud: 'Salud', estetica: 'Estética', rendimiento: 'Rendimiento', bienestar: 'Bienestar mental' };
export function whyOf(intake = {}, cp = {}){
  const me = intake.mentalidad || {}, ob = intake.objetivos || {}, w = cp.why || {};
  const coachText = clean(w.text), own = clean(me.motivationText);
  return {
    text: coachText || own || (MOTIVE[me.motivation] || ''),
    by: coachText ? 'coach' : own ? 'cliente' : me.motivation ? 'cliente' : null,
    inspiration: clean(me.athleteInspiration), inspirationWhy: clean(me.athleteWhy),
    goal: clean(w.goal) || clean(ob.goalText),
    success: clean(ob.successSign),
    process: clean(w.process),
  };
}

// Todo junto, para la app del cliente y el panel: plans = sesiones publicadas ({ date, phase, test }),
// habits = registros diarios. known = false si los registros aún no se han cargado (no se deduce que falló sesiones).
export function journeyFor({ cp = {}, intake = {}, plans = [], habits = {}, today, known = true } = {}){
  const mon = mondayOf(today), sun = addDays(mon, 6);
  const week = (plans || []).filter(p => p && p.date >= mon && p.date <= sun);
  const A = known && plans.length ? adherence({ habits, plans, days: 14, now: today }) : null;
  const moodLow = known && [today, addDays(today, -1)].some(k => { const L = habits[k]; return !!L && ((L.mood != null && L.mood <= 2) || (L.energy != null && L.energy <= 2)); });
  return journeyNow({ start: programStart({ cp, plans }), today, phase: (week.find(p => p.phase) || {}).phase || null, test: week.some(p => p.test),
    missedStreak: A ? A.missedStreak : 0, daysSince: A ? A.daysSince : null, hasPlan: plans.length > 0, moodLow, returning: isReturning(intake, cp), overrides: cp.journey || {} });
}
