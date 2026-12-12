// Volumen semanal por músculo (objetivo calculado y ajuste de la propuesta), metodología y sesiones de 75-90 min.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGuidedPlan, capsFromDetail, mainSeconds, workOf, blockSizeOf, SESSION_MINUTES } from '../js/exercises.js';
import { musclesOf, volumeTargets, volumeReport, fitTargetsToTime, MUSCLES, primaryOf } from '../js/volume.js';
import { cascade } from '../js/cascade.js';
import { buildProposal } from '../js/proposal.js';
import { buildPlanFromPrescription } from '../js/prescribed.js';

const GYM = ['dumbbells', 'barbell', 'plates', 'squat_rack', 'bench', 'pullup_bar', 'cable_station', 'leg_press', 'gym_machines', 'smith', 'dip_station', 'multigym'];
const proposalFor = (cp, date = '2026-12-14') => {
  const C = cascade({ cp, date, approvedBefore: true });
  return buildProposal({ ...C.program, block: C.block && C.block.type }, { start: date, weeks: 4 });
};
const refWeek = p => p.sessions.filter(s => s.week === (p.sessions.find(x => x.phase === 'progreso') || p.sessions[0]).week);

test('recuento: principal 1 serie, secundario ½; la potencia no cuenta', () => {
  assert.deepEqual(musclesOf('bench'), [{ m: 'Pectoral', w: 1 }, { m: 'Tríceps', w: 0.5 }]);
  assert.deepEqual(musclesOf('peso_muerto_convencional'), [{ m: 'Isquiosurales', w: 1 }, { m: 'Glúteo', w: 0.5 }]);
  assert.deepEqual(musclesOf('power_clean'), []);
  assert.equal(primaryOf('talones_smith'), 'Gemelos');
});

test('objetivo: lo decide la programación (zona, nivel, modo, bloque y deporte), no el coach', () => {
  const hip = volumeTargets({ mode: 'composicion', zone: 'progreso', level: 'intermedio' });
  assert.deepEqual([hip.muscles.Pectoral.min, hip.muscles.Pectoral.max], [10, 16]);
  assert.ok(hip.muscles['Bíceps'].max < hip.muscles.Pectoral.max && hip.muscles.Gemelos.max < hip.muscles['Bíceps'].max);
  const adv = volumeTargets({ mode: 'composicion', zone: 'progreso', level: 'avanzado' });
  assert.ok(adv.muscles.Pectoral.max > hip.muscles.Pectoral.max);
  const fz = volumeTargets({ mode: 'fuerza', zone: 'progreso', level: 'intermedio' });
  assert.ok(fz.muscles.Pectoral.max < hip.muscles.Pectoral.max, 'fuerza: menos volumen');
  const mant = volumeTargets({ mode: 'composicion', zone: 'mantenimiento', level: 'avanzado' });
  assert.deepEqual([mant.muscles.Pectoral.min, mant.muscles.Pectoral.max], [4, 6]);
  const bjj = volumeTargets({ mode: 'rendimiento', zone: 'progreso', level: 'intermedio', block: 'fuerza', sport: 'bjj', sportRole: 'principal' });
  assert.ok(bjj.muscles['Bíceps'].optional && bjj.muscles.Gemelos.optional && !bjj.muscles.Espalda.optional);
  assert.ok(bjj.muscles.Isquiosurales.min > volumeTargets({ mode: 'rendimiento', zone: 'progreso', level: 'intermedio', block: 'fuerza' }).muscles.Isquiosurales.min, 'músculos prioritarios del deporte ×1,2');
  // Base: el bloque de adaptación no recorta otra vez
  const base = volumeTargets({ mode: 'salud', zone: 'base', level: 'principiante', block: 'adaptacion' });
  assert.deepEqual([base.muscles.Pectoral.min, base.muscles.Pectoral.max], [6, 10]);
});

test('práctica de examen: hipertrofia avanzado 4×75 → los 9 músculos en rango y sesiones dentro del tiempo', () => {
  const p = proposalFor({ objective: 'hipertrofia', level: 'avanzado', age: 24, sex: 'M', daysPerWeek: 4, minutes: 75, equipment: GYM });
  const rep = volumeReport(refWeek(p), p.volume.targets, p.templates);
  assert.deepEqual(rep.filter(r => r.status !== 'ok').map(r => r.m), [], JSON.stringify(rep));
  assert.ok(p.templates.every(t => t.estMin <= 75 * 1.05), p.templates.map(t => t.estMin).join(','));
  assert.ok(p.sessions.every(s => s.method), 'cada sesión lleva su metodología');
  assert.ok(p.volume.log.length > 0, 'el sistema explica lo que ajustó');
  // Determinista
  const q = proposalFor({ objective: 'hipertrofia', level: 'avanzado', age: 24, sex: 'M', daysPerWeek: 4, minutes: 75, equipment: GYM });
  assert.deepEqual(q.sessions.map(s => s.steps.map(x => x.id + x.sets).join()), p.sessions.map(s => s.steps.map(x => x.id + x.sets).join()));
});

test('la variante semanal de un patrón trabaja el mismo músculo principal', () => {
  const p = proposalFor({ objective: 'hipertrofia', level: 'intermedio', age: 30, sex: 'F', daysPerWeek: 4, minutes: 60, equipment: GYM });
  for(const t of p.templates){
    const k = p.templates.indexOf(t);
    const tmpl = t.steps.filter(s => s.phase === 'main').map(s => primaryOf(s.id));
    for(const s of p.sessions.filter(x => x.slot === k && x.phase !== 'descarga'))
      assert.deepEqual(s.steps.filter(x => x.phase === 'main').map(x => primaryOf(x.id)), tmpl, s.key);
  }
});

test('poco tiempo: el objetivo se ajusta a lo que cabe y lo explica', () => {
  const p = proposalFor({ objective: 'estetica', level: 'intermedio', age: 26, sex: 'F', daysPerWeek: 2, minutes: 45, equipment: GYM });
  assert.ok(p.volume.targets.limited && p.volume.targets.limited.k < 1);
  assert.ok(p.volume.targets.why.some(w => /más días o más minutos/.test(w)));
  const ideal = volumeTargets({ mode: 'composicion', zone: 'progreso', level: 'intermedio' });
  assert.ok(p.volume.targets.muscles.Pectoral.min < ideal.muscles.Pectoral.min);
  assert.equal(fitTargetsToTime(ideal, [], 45), ideal);
});

test('metodología: rectas, superseries y circuito cambian el tiempo; 75-90 min eligen sola la de más descanso', () => {
  const st = [{ mode: 'reps', reps: 10, sets: 3, rest: 120, sides: 1 }, { mode: 'reps', reps: 10, sets: 3, rest: 120, sides: 1 }, { mode: 'reps', reps: 10, sets: 2, rest: 120, sides: 1 }];
  const t = m => mainSeconds(st, workOf, blockSizeOf(m));
  assert.ok(t('rectas') > t('superserie') && t('superserie') > t('circuito'));
  // En circuito, el ejercicio con menos series se salta en la última vuelta (no suma tiempo)
  assert.ok(mainSeconds(st, workOf, 3) < mainSeconds(st.map(s => ({ ...s, sets: 3 })), workOf, 3));
  assert.deepEqual(SESSION_MINUTES, [30, 45, 60, 75, 90]);
  const eq = capsFromDetail(new Set(['bodyweight', ...GYM]));
  const p90 = buildGuidedPlan('upper', eq, 90, { goal: 'progreso', level: 'avanzado', objective: 'hipertrofia', rot: 0 });
  assert.equal(p90.method, 'rectas'); assert.ok(p90.methodAuto && p90.estMin <= 95);
  assert.equal(buildGuidedPlan('upper', eq, 45, { goal: 'progreso', level: 'avanzado', rot: 0 }).method, 'circuito');
  assert.equal(buildGuidedPlan('upper', eq, 45, { goal: 'progreso', level: 'avanzado', rot: 0, method: 'superserie' }).method, 'superserie');
  // El plan publicado lleva la metodología a la app del cliente
  const plan = buildPlanFromPrescription({ method: 'rectas', steps: [{ id: 'bench', sets: 4, reps: '6-8', rest: 120 }, { id: 'pullup', sets: 4, reps: '6-10', rest: 120 }] });
  assert.equal(plan.method, 'rectas');
  assert.ok(plan.estMin > buildPlanFromPrescription({ steps: [{ id: 'bench', sets: 4, reps: '6-8', rest: 120 }, { id: 'pullup', sets: 4, reps: '6-10', rest: 120 }] }).estMin);
});

test('todos los perfiles: el contador cubre los 9 músculos y no rompe ninguna propuesta', () => {
  for(const cp of [
    { objective: 'salud', level: 'principiante', age: 70, sex: 'F', daysPerWeek: 3, minutes: 45, equipment: ['yoga_mat', 'dumbbells', 'bands'], populations: ['adulto_mayor'] },
    { objective: 'perdida_grasa', level: 'intermedio', age: 35, sex: 'M', daysPerWeek: 3, minutes: 30, equipment: [] },
    { objective: 'rendimiento', sport: 'bjj', sportRole: 'principal', sportSessions: 4, level: 'intermedio', age: 27, sex: 'M', daysPerWeek: 2, minutes: 60, equipment: GYM },
    { objective: 'fuerza', level: 'intermedio', age: 32, sex: 'M', daysPerWeek: 3, minutes: 90, equipment: GYM },
  ]){
    const p = proposalFor(cp);
    const rep = volumeReport(refWeek(p), p.volume.targets, p.templates);
    assert.deepEqual(rep.map(r => r.m), MUSCLES);
    assert.ok(rep.every(r => ['ok', 'bajo', 'alto', 'sin', 'opcional'].includes(r.status)));
    assert.ok(p.templates.every(t => t.estMin <= cp.minutes * 1.15), `${cp.objective} ${p.templates.map(t => t.estMin)}`);
  }
});

test('día de pierna: siempre flexión de rodilla y sin cargas de agarre como relleno', () => {
  const eq = capsFromDetail(new Set(['bodyweight', ...GYM]));
  for(let rot = 0; rot < 4; rot++){
    const p = buildGuidedPlan('lower', eq, 60, { goal: 'progreso', level: 'intermedio', objective: 'hipertrofia', rot });
    const ids = p.steps.filter(s => s.phase === 'main').map(s => s.id);
    assert.ok(ids.some(id => ['curl_femoral', 'curl_femoral_sentado', 'nordic_curl'].includes(id)), ids.join(','));
    assert.ok(!ids.includes('paseo_granjero'), 'el paseo del granjero no es ejercicio de pierna');
  }
  // Sin máquinas: nórdico (no para principiantes)
  const home = capsFromDetail(new Set(['bodyweight', 'dumbbells', 'bands']));
  assert.ok(buildGuidedPlan('lower', home, 60, { goal: 'progreso', level: 'intermedio', rot: 0 }).steps.some(s => s.id === 'nordic_curl'));
  assert.ok(!buildGuidedPlan('lower', home, 60, { goal: 'progreso', level: 'principiante', rot: 0 }).steps.some(s => s.id === 'nordic_curl'));
});

test('sesión suelta: objetivo por músculo de esa sesión (semanal ÷ días que lo trabajan) y el mismo ajuste', async () => {
  const { fitSession } = await import('../js/proposal.js');
  const { sessionTargets, sessionCap, volumeOf } = await import('../js/volume.js');
  const T = volumeTargets({ mode: 'composicion', zone: 'progreso', level: 'intermedio' });
  const st = sessionTargets(T, 'lower', ['upper', 'lower', 'upper', 'lower']);
  assert.deepEqual([st.muscles['Cuádriceps'].min, st.muscles['Cuádriceps'].max], [5, 8]);
  assert.equal(st.muscles.Pectoral.max, 0);
  assert.ok(sessionCap(T, 'lower', ['upper', 'lower', 'upper', 'lower']) > 15, 'el día de pierna ya no se corta en 15 series');
  const C = cascade({ cp: { age: 19, sex: 'F', level: 'intermedio', objective: 'hipertrofia', daysPerWeek: 4, minutes: 60, equipment: GYM }, date: '2026-12-14' });
  const { template, targets } = fitSession({ ...C.program, block: C.block && C.block.type }, 'lower');
  const v = volumeOf([template]);
  for(const m of ['Cuádriceps', 'Isquiosurales', 'Glúteo']) assert.ok(v[m].sets >= targets.muscles[m].min, `${m} ${v[m].sets}`);
  assert.ok(template.estMin <= 62, String(template.estMin));
});

test('programación normal: los casos del quiz quedan en rango semanal', () => {
  const javier = proposalFor({ age: 45, sex: 'M', level: 'principiante', minutes: 60, equipment: GYM });
  const melissa = proposalFor({ age: 19, sex: 'F', level: 'intermedio', objective: 'hipertrofia', daysPerWeek: 4, minutes: 60, equipment: GYM });
  for(const p of [javier, melissa]){
    const rep = volumeReport(refWeek(p), p.volume.targets, p.templates);
    assert.deepEqual(rep.filter(r => r.status === 'bajo' || r.status === 'alto').map(r => r.m), [], JSON.stringify(rep));
  }
  // Melissa: cada día de pierna con flexión de rodilla
  for(const s of melissa.sessions.filter(s => s.group === 'lower')) assert.ok(s.steps.some(x => ['curl_femoral', 'curl_femoral_sentado', 'nordic_curl'].includes(x.id)), s.key);
});

test('selección: sin variantes repetidas, con carga en gimnasio y el aislamiento no supera a los básicos; adaptación sin recorte en hipertrofia', async () => {
  const { variantKey, getExercise } = await import('../js/exercises.js');
  assert.equal(variantKey('hip_thrust'), variantKey('hip_thrust_smith'));
  assert.notEqual(variantKey('sentadilla_copa'), variantKey('sentadilla_hack'));
  const javier = proposalFor({ age: 45, sex: 'M', level: 'principiante', objective: 'hipertrofia', minutes: 60, equipment: GYM });
  const melissa = proposalFor({ age: 19, sex: 'F', level: 'intermedio', objective: 'hipertrofia', daysPerWeek: 4, minutes: 60, equipment: GYM });
  for(const p of [javier, melissa]) for(const s of p.sessions){
    const main = s.steps.filter(x => x.phase === 'main');
    const keys = main.map(x => variantKey(x.id));
    assert.equal(new Set(keys).size, keys.length, `${s.key}: ${keys}`);
    const comp = Math.max(...main.filter(x => !getExercise(x.id).isolation).map(x => x.sets));
    for(const x of main.filter(x => getExercise(x.id).isolation)) assert.ok(x.sets <= Math.max(2, comp), `${s.key}: ${x.id} ${x.sets} > ${comp}`);
  }
  assert.ok(!javier.sessions.some(s => s.steps.some(x => x.id === 'wall_pushup')), 'en gimnasio, press en máquina antes que flexión en pared');
  // Principiante con hipertrofia: el bloque de adaptación no recorta el volumen (8-12 en músculos grandes)
  assert.equal(javier.block, 'adaptacion');
  assert.deepEqual([javier.volume.targets.muscles.Pectoral.min, javier.volume.targets.muscles.Pectoral.max], [8, 12]);
  assert.ok(volumeTargets({ mode: 'salud', zone: 'progreso', level: 'principiante', block: 'adaptacion' }).muscles.Pectoral.max < 12, 'en salud sí recorta');
});

test('semana de sobrecarga (S3): la serie extra no pasa a ningún músculo de su máximo semanal', () => {
  const cases = [
    { age: 30, sex: 'F', level: 'principiante', objective: 'estetica', daysPerWeek: 4, minutes: 60, equipment: ['yoga_mat', 'dumbbells', 'bench', 'multigym', 'cable_station'] },
    { age: 22, sex: 'F', level: 'intermedio', objective: 'hipertrofia', daysPerWeek: 5, minutes: 45, equipment: GYM },
    { age: 30, sex: 'M', level: 'principiante', objective: 'salud', daysPerWeek: 5, minutes: 75, equipment: GYM },
  ];
  for(const cp of cases){
    const p = proposalFor(cp), T = p.volume.targets;
    const ref = volumeReport(refWeek(p), T), w3 = volumeReport(p.sessions.filter(s => s.week === 3), T);
    for(const r of w3) if(r.status === 'alto') assert.ok(ref.find(x => x.m === r.m).status === 'alto', `${cp.objective}: ${r.m} ${r.sets} (${r.min}-${r.max}) en S3`);
    assert.ok(p.sessions.every(s => s.steps.every(st => !('plus' in st))), 'sin marcas internas');
  }
});
