// Fase 4 · Consulta del plan prescrito por el entrenador e inyección en el motor.
import { getExercise, clampRest, mainSeconds, workOf, blockSizeOf, METHODS } from './exercises.js?v=104';

const todayKey = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD local

// Busca en clients_dossier/{clientId}/assigned_plans un plan con date == hoy.
export async function getTodaysPrescribedPlan(mods, clientId){
  const { db, collection, query, where, getDocs } = mods;
  const ref = collection(db, 'clients_dossier', clientId, 'assigned_plans');
  const snap = await getDocs(query(ref, where('date', '==', todayKey())));
  if(snap.empty) return null;
  return snap.docs[0].data();
}

// Minutos estimados de una sesión importada sin estimación (principales por bloques de su metodología, como se ejecutan)
export function estimateMin(steps, method){
  const main = steps.filter(s => s.phase === 'main');
  // Bloques con formato (técnica en EMOM, WOD, AMRAP…): duran lo que marca su reloj, una vez por bloque
  const fmtSec = [...new Set(steps.filter(s => s.fmt && s.phase !== 'main').map(s => s.phase))].reduce((a, ph) => { const f = steps.find(s => s.phase === ph && s.fmt).fmt;
    return a + (f.intervals ? f.intervals * ((f.work || 0) + (f.rest || 0)) : (f.minutes || 8) * 60); }, 0);
  const other = steps.filter(s => s.phase !== 'main' && !s.fmt).reduce((a, s) => a + (s.sets || 1) * (workOf(s.mode, s.reps, s.secs, s.sides) + (s.rest || 15)), 0) + fmtSec;
  return steps.length ? Math.round((mainSeconds(main, workOf, blockSizeOf(method)) + other) / 60) : null;
}
// Convierte el JSON prescrito en el plan {steps:[...]} que consume startGuided().
export function buildPlanFromPrescription(planDoc){
  const steps = (planDoc.steps || []).map(s => {
    const ex = getExercise(s.id);
    if(!ex) return null;
    const mode = s.mode || (ex.type === 'hold' ? 'hold' : 'reps');
    return {
      id: ex.id, ex, name: ex.name, emoji: ex.emoji, type: ex.type, mode,
      sets: s.sets || 3,
      reps: mode === 'hold' ? 0 : (parseInt(s.reps, 10) || 10),
      repsLabel: mode === 'hold' ? null : String(s.reps ?? ''),
      secs: mode === 'hold' ? (s.secs || ex.holdDefault || 40) : 0,
      phase: s.phase || 'main',
      bilateral: !!ex.bilateral, sides: ex.bilateral ? 2 : 1,
      // Fuerza: 90-120 s entre vueltas (también en planes antiguos); hasta 180 s en bloques de fuerza máxima (restMax)
      rest: (s.phase || 'main') === 'main' ? clampRest(s.rest, s.restMax) : s.rest, restMax: s.restMax || null,
      est: 0, rir: s.rir || null, cat: s.cat || null, fn: s.fn || null, fmt: s.fmt || null, kg: s.kg || null, tempo: s.tempo || null,
    };
  }).filter(Boolean);
  // Planes publicados con la estructura antigua: el cardio en máquina del calentamiento y el cardio continuo
  // marcado como 'cond' (sin formato) pasan a ser el cardio final suave, justo antes de los estiramientos.
  // 'cond' con formato (Tabata, HIIT, AMRAP…) es el bloque funcional y se queda donde está.
  const toCardio = steps.filter(s => (s.phase === 'warmup' && s.ex.group === 'cardio') || (s.phase === 'cond' && !s.fmt));
  if(toCardio.length){
    toCardio.forEach(s => { steps.splice(steps.indexOf(s), 1); s.phase = 'cardio'; s.fn = 'Cardio final'; s.rest = 0; s.sets = 1; });
    const hasCardio = steps.some(s => s.phase === 'cardio');
    if(!hasCardio){ const cool = steps.findIndex(s => s.phase === 'cooldown'); steps.splice(cool < 0 ? steps.length : cool, 0, ...toCardio); }
  }
  // Orden canónico (planes antiguos ponían el abdomen antes del bloque funcional)
  const ORDER = { warmup:0, main:1, cond:2, core:3, cardio:4, cooldown:5 };
  steps.sort((a, b) => (ORDER[a.phase] ?? 1) - (ORDER[b.phase] ?? 1));

  const rest = clampRest((planDoc.steps && planDoc.steps[0] && planDoc.steps[0].rest) || 90);
  return {
    steps,
    minutes: planDoc.minutes || 45,
    method: METHODS[planDoc.method] ? planDoc.method : 'circuito',
    estMin: planDoc.estMin || estimateMin(steps, planDoc.method),
    goal: { key: planDoc.goal || 'prescrito', label: planDoc.title || 'Plan de tu coach', rest, tempo: '1-0-1' },
    notes: planDoc.notes || [],
    prescribed: true,
  };
}
