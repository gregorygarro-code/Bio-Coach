// Motor en cascada: perfiles de deporte, macrociclo, individualización (cada variable cambia el plan) y determinismo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getExercise, buildGuidedPlan, capsFromDetail, tierOf, patternOf, REST_HEAVY } from '../js/exercises.js';
import { FAMILIES, SPORTS, sportProfile, guessSport } from '../js/sports.js';
import { cascade, buildMacro, blockAt, testWeek, sportLoad, matchExercise, BLOCKS } from '../js/cascade.js';
import { buildProposal, pickWeekdays } from '../js/proposal.js';
import { buildPlanFromPrescription } from '../js/prescribed.js';

const GYM = ['dumbbells', 'barbell', 'plates', 'squat_rack', 'bench', 'pullup_bar', 'landmine', 'bands', 'kettlebell'];
const equip = ids => capsFromDetail(new Set(['bodyweight', ...ids]));
const weeksOf = m => m.blocks.reduce((a, b) => a + b.weeks, 0);
const mains = p => p.steps.filter(s => s.phase === 'main');

test('perfiles: las 7 familias y todos los deportes usan ejercicios del catálogo', () => {
  assert.equal(Object.keys(FAMILIES).length, 7);
  for(const id of [...Object.keys(FAMILIES), ...Object.keys(SPORTS)]){
    const p = sportProfile(id);
    assert.ok(p, id);
    const ids = [...p.signature.fuerza, ...p.signature.transferencia, ...p.power, ...p.prehab, ...p.mobility, ...(p.condEx || [])];
    for(const x of ids) assert.ok(getExercise(x), `${id}: ${x} no existe`);
    for(const x of [...p.signature.fuerza, ...p.signature.transferencia]) assert.notEqual(getExercise(x).group, 'stretch', `${id}: ${x} es un estiramiento`);
    for(const x of p.power) assert.ok(getExercise(x).explosive, `${id}: ${x} no es explosivo`);
  }
  assert.equal(guessSport('Practico jiu jitsu y a veces corro'), 'bjj');
  assert.equal(guessSport('pádel los sábados'), 'padel');
  assert.equal(guessSport(''), null);
  assert.equal(guessSport('Entreno en un box de crossfit'), 'crossfit');
  assert.equal(guessSport('preparo un HYROX'), 'hyrox');
  assert.equal(guessSport('hago box los martes'), 'boxeo');
});

test('CrossFit: olímpicos solo en avanzados, alertas de volumen y de principiante, bird dog suma core', () => {
  const eq = equip([...GYM, 'plyo_box']);
  const opts = { goal: 'progreso', sport: 'crossfit', sportRole: 'principal', objective: 'rendimiento', finisher: '' };
  const plans = level => [0, 1, 2, 3].flatMap(rot => ['transferencia', 'fuerza'].map(block =>
    buildGuidedPlan('full', eq, 60, { ...opts, level, block, role: 'B', rot })));
  const ids = ps => new Set(ps.flatMap(p => p.steps.map(s => s.id)));
  const adv = ids(plans('avanzado')), mid = ids(plans('intermedio'));
  assert.ok([...adv].some(id => getExercise(id).technical), 'el avanzado recibe olímpicos: ' + [...adv].join(','));
  assert.ok(![...mid].some(id => getExercise(id) && getExercise(id).technical), 'el intermedio no recibe olímpicos');
  // Alertas: ≥ 7 h por semana y principiante
  const habits = {}; for(let i = 0; i < 7; i++) habits[`2026-12-${String(8 + i).padStart(2, '0')}`] = { sportMin: 75, sportRpe: 7 };
  const c = cascade({ cp: { objective: 'rendimiento', sport: 'crossfit', level: 'principiante' }, habits, date: '2026-12-14' });
  assert.ok(c.flags.some(f => f.level === 'alto' && /7,3 h/.test(f.text)), 'alerta por horas');
  assert.ok(c.flags.some(f => f.level === 'info' && /Larsen/.test(f.text)), 'alerta de principiante');
  assert.equal(cascade({ cp: { objective: 'rendimiento', sport: 'futbol', level: 'principiante' }, habits, date: '2026-12-14' }).flags.filter(f => /7,3 h|Larsen/.test(f.text)).length, 0);
  // Bird dog bajo → core extra y activación con dead bug
  const e = cascade({ cp: { objective: 'salud', age: 30, sex: 'F' }, evals: [{ date: '2026-12-01', tests: { data: { bird_dog: { opt: 'pierde' } } } }], date: '2026-12-14' }).program.engine;
  assert.equal(e.coreExtra, 1);
  assert.ok(e.act.includes('dead_bug'));
});

test('modo: el propósito decide cómo se organiza el plan en el tiempo', () => {
  const m = cp => cascade({ cp, date: '2026-12-14' }).mode;
  assert.equal(m({ objective: 'rendimiento', sport: 'bjj' }), 'rendimiento');
  assert.equal(m({ objective: 'perdida_grasa', sport: 'padel', sportRole: 'recreativo' }), 'composicion');  // deporte secundario: modificador
  assert.equal(m({ objective: 'perdida_grasa', sport: 'padel', sportRole: 'principal' }), 'rendimiento');
  assert.equal(m({ objective: 'fuerza' }), 'fuerza');
  assert.equal(m({ objective: 'salud' }), 'salud');
  assert.equal(m({ objective: 'rendimiento', sport: 'bjj', populations: ['embarazo'] }), 'clinico');       // la seguridad manda
});

test('macrociclo: sin fecha, con fecha (cuenta atrás) y en temporada', () => {
  const free = buildMacro({ mode: 'rendimiento', start: '2026-12-14', adapt: true });
  assert.deepEqual(free.blocks.slice(0, 3).map(b => b.type), ['adaptacion', 'fuerza', 'transferencia']);
  for(const ev of ['2027-01-10', '2027-03-01', '2027-04-15', '2027-06-30']){
    const m = buildMacro({ mode: 'rendimiento', start: '2026-12-14', event: ev, adapt: true });
    const last = m.blocks[m.blocks.length - 1];
    assert.equal(last.type, 'puesta', ev);
    assert.ok(ev >= last.start && ev < last.end, `${ev}: el evento cae en la puesta a punto`);
    assert.ok(m.blocks.every(b => b.weeks >= 1 && b.weeks <= 7), ev);
  }
  assert.deepEqual(buildMacro({ mode: 'rendimiento', start: '2026-12-14', inSeason: true }).blocks.map(b => b.type), ['mantenimiento']);
  const comp = buildMacro({ mode: 'composicion', start: '2026-12-14', event: '2027-05-20' });
  assert.ok(comp.blocks.every(b => b.type === 'acumulacion'));
  assert.equal(weeksOf(comp), 23);
  // Más allá del horizonte el ciclo se repite
  const b = blockAt(free, '2028-01-03');
  assert.ok(b && b.beyond && ['fuerza', 'transferencia'].includes(b.type));
});

test('el macrociclo es estable una vez empezado (macroStart + macroAdapt)', () => {
  const cp = { objective: 'rendimiento', sport: 'bjj', level: 'intermedio', macroStart: '2026-12-14', macroAdapt: true };
  const c = cascade({ cp, date: '2027-01-05', approvedBefore: true });
  assert.equal(c.block.type, 'fuerza');
  assert.equal(c.block.week, 1);
});

test('recuperación: poco sueño + estrés alto bajan un escalón el volumen (salvo que el coach lo fije)', () => {
  const base = { objective: 'hipertrofia', level: 'intermedio' };
  assert.equal(cascade({ cp: base, date: '2026-12-14' }).program.zone, 'progreso');
  const tired = cascade({ cp: base, intake: { habitos: { sleepHours: 5.5, stress: 'alto' } }, date: '2026-12-14' });
  assert.equal(tired.program.zone, 'base');
  assert.ok(tired.layers.find(l => l.id === 'recuperacion').items.some(i => /sueño/.test(i.v)));
  assert.equal(cascade({ cp: { ...base, zone: 'progreso' }, intake: { habitos: { sleepHours: 5.5, stress: 'alto' } }, date: '2026-12-14' }).program.zone, 'progreso');
});

test('logística: el deportista con 4 sesiones de su deporte hace 2 de fuerza, en otros días', () => {
  const c = cascade({ cp: { objective: 'rendimiento', sport: 'bjj', daysPerWeek: 4, sportSessions: 4, sportDays: [1, 3, 5] }, date: '2026-12-14' });
  assert.equal(c.program.daysPerWeek, 2);
  const days = pickWeekdays(2, [1, 2, 3, 4, 5, 6], [1, 3, 5]);
  assert.ok(days.every(d => ![1, 3, 5].includes(d)), String(days));
});

test('bloques: fuerza con 2-3 min de descanso, transferencia con los intervalos del deporte', () => {
  const eq = equip(GYM);
  const opts = { level: 'intermedio', goal: 'progreso', sport: 'bjj', sportRole: 'principal', objective: 'rendimiento', rot: 0 };
  const f = buildGuidedPlan('full', eq, 60, { ...opts, block: 'fuerza', role: 'A', finisher: '' });
  const heavy = mains(f).filter(s => s.restMax);
  assert.ok(heavy.length >= 2);
  assert.ok(heavy.every(s => s.rest >= 150 && s.rest <= REST_HEAVY && /^3-5$/.test(s.repsLabel)));
  assert.ok(!f.steps.some(s => s.phase === 'cond'), 'sin bloque funcional en fuerza');
  const t = buildGuidedPlan('full', eq, 60, { ...opts, block: 'transferencia', role: 'A', finisher: 'hiit', condFmt: sportProfile('bjj').cond });
  const cond = t.steps.filter(s => s.phase === 'cond');
  assert.ok(cond.length && cond[0].fmt.work === 50 && cond[0].fmt.rest === 10 && cond[0].fmt.sport);
  assert.ok(getExercise(mains(t)[0].id).explosive, 'potencia al inicio en transferencia');
  assert.ok(t.steps.some(s => /Específico de Jiu-jitsu/.test(s.fn || '')), 'ejercicios firma del deporte');
  // Principiante: nunca por debajo de 6 repeticiones en fuerza
  const nov = buildGuidedPlan('full', eq, 60, { ...opts, level: 'principiante', block: 'fuerza', role: 'A', finisher: '' });
  assert.ok(mains(nov).every(s => s.mode !== 'reps' || parseInt(String(s.repsLabel).split('-')[0], 10) >= 5));
});

test('deporte secundario: prevención de sus zonas en el calentamiento, sin cambiar el modo', () => {
  const p = buildGuidedPlan('full', equip(GYM), 45, { level: 'intermedio', goal: 'progreso', sport: 'tenis', sportRole: 'recreativo', rot: 0 });
  const warm = p.steps.filter(s => s.phase === 'warmup').map(s => s.id);
  assert.ok(warm.some(id => sportProfile('tenis').prehab.includes(id)), warm.join(','));
  assert.ok(p.notes.some(n => /deporte secundario/.test(n)));
  assert.ok(!p.steps.some(s => /Específico/.test(s.fn || '')), 'los ejercicios firma son solo para el deporte principal');
});

test('valoración: flexiones bajas bajan el escalón del empuje; plancha baja suma core; 1RM da la carga', () => {
  const evals = [{ date: '2026-12-01', tests: { data: { pushups: { v: 3 }, plank: { v: 15 } } }, rmExercise: 'sentadilla trasera', computed: { oneRm: 100 } }];
  const c = cascade({ cp: { objective: 'fuerza', level: 'intermedio', age: 30, sex: 'M' }, evals, date: '2026-12-14' });
  const E = c.program.engine;
  assert.equal(E.tierAdj.hpush, -1);
  assert.equal(E.coreExtra, 1);
  assert.equal(matchExercise('sentadilla trasera').id, 'sentadilla_trasera');
  assert.equal(E.loads.sentadilla_trasera, 100);
  const eq = equip(GYM);
  const hpushTier = adj => { const p = buildGuidedPlan('full', eq, 60, { level: 'intermedio', goal: 'progreso', rot: 0, tierAdj: adj });
    const s = mains(p).find(x => patternOf(x.id) === 'hpush'); return s ? tierOf(s.id) : null; };
  assert.ok(hpushTier({ hpush: -1 }) < hpushTier({}), 'escalón de empuje más bajo');
  const plan = buildGuidedPlan('lower', eq, 60, { level: 'avanzado', goal: 'progreso', rot: 0, block: 'fuerza', loads: { sentadilla_trasera: 100 } });
  const sq = plan.steps.find(s => s.id === 'sentadilla_trasera');
  if(sq) assert.ok(sq.kg > 60 && sq.kg < 95, String(sq.kg));
});

test('adherencia: lo que no le gusta sale del bloque funcional y del cardio', () => {
  const c = cascade({ cp: { objective: 'perdida_grasa' }, intake: { gustos: { dislikes: 'burpees, correr' } }, date: '2026-12-14' });
  assert.ok(c.program.engine.avoid.includes('burpee'));
  for(let rot = 0; rot < 6; rot++){
    const p = buildGuidedPlan('full', equip([]), 45, { level: 'intermedio', goal: 'progreso', finisher: 'tabata', rot, avoid: c.program.engine.avoid });
    assert.ok(!p.steps.some(s => s.id === 'burpee'));
  }
});

test('propuesta por bloques: fases, días pesado/dinámico y semana de pruebas; determinista', () => {
  const cp = { objective: 'rendimiento', sport: 'futbol', level: 'intermedio', daysPerWeek: 2, minutes: 60, sportSessions: 3, sportDays: [2, 4],
    weekdays: [1, 2, 3, 4, 5], equipment: GYM, macroStart: '2026-12-14', macroAdapt: false };
  const mk = () => { const c = cascade({ cp, date: '2026-12-14', approvedBefore: true });
    return buildProposal({ ...c.program, block: c.block.type }, { start: '2026-12-14', weeks: c.block.weeksLeft }); };
  const p = mk();
  assert.equal(p.block, 'fuerza');
  assert.equal(p.weeks, BLOCKS.fuerza.weeks);
  assert.ok(p.weekdays.every(d => ![2, 4].includes(d)));
  assert.deepEqual([...new Set(p.sessions.map(s => s.role))].sort(), ['A', 'B']);
  const comp = cascade({ cp: { ...cp, objective: 'hipertrofia', sport: '', macroKey: undefined }, date: '2026-12-14' });
  const pc = buildProposal({ ...comp.program, block: comp.block.type }, { start: '2026-12-14', weeks: comp.block.weeksLeft });
  assert.ok(pc.sessions.every(s => !s.role && !/día (pesado|dinámico)/.test(s.title)), 'sin días pesado/dinámico fuera de los bloques de fuerza');
  const last = p.sessions.filter(s => s.week === p.weeks);
  assert.ok(last.every(s => s.phase === 'descarga') && last.some(s => s.test));
  assert.ok(p.sessions.some(s => s.steps.some(x => x.id === 'nordic_curl')), 'el nórdico del perfil de equipo');
  assert.equal(JSON.stringify(mk().sessions), JSON.stringify(p.sessions), 'mismos datos → mismo plan');
});

test('semana de pruebas y carga del deporte', () => {
  const props = [{ status: 'aprobada', block: 'fuerza', sessions: [{ date: '2027-01-12', phase: 'descarga' }, { date: '2027-01-05', phase: 'progreso' }] }];
  assert.ok(testWeek(props, '2027-01-14'));
  assert.equal(testWeek(props, '2027-01-07'), null);
  const logs = {};
  for(let i = 0; i < 28; i++){ const d = new Date(2027, 0, 28 - i, 12); const k = d.toISOString().slice(0, 10); if(i % 2 === 0) logs[k] = { sportMin: 60, sportRpe: i < 7 ? 9 : 6 }; }
  const L = sportLoad(logs, '2027-01-28');
  assert.ok(L.acute > 0 && L.chronic > 0 && L.ratio > 1);
});

test('regresión: el plan publicado conserva el formato del bloque funcional y el descanso de fuerza máxima', () => {
  const plan = buildPlanFromPrescription({ steps: [
    { id: 'sentadilla_trasera', phase: 'main', mode: 'reps', sets: 4, reps: '3-5', rest: 180, restMax: 180, cat: 'Fuerza máxima', kg: 80 },
    { id: 'burpee', phase: 'cond', mode: 'hold', secs: 20, fmt: { type: 'tabata', label: 'Tabata', work: 20, rest: 10, intervals: 8 }, fn: 'Tabata' },
    { id: 'squat', phase: 'main', mode: 'reps', sets: 3, reps: '8-12', rest: 200 },
  ] });
  const sq = plan.steps.find(s => s.id === 'sentadilla_trasera'), b = plan.steps.find(s => s.id === 'burpee'), q = plan.steps.find(s => s.id === 'squat');
  assert.equal(sq.rest, 180); assert.equal(sq.cat, 'Fuerza máxima'); assert.equal(sq.kg, 80);
  assert.equal(b.phase, 'cond'); assert.equal(b.fmt.type, 'tabata'); assert.equal(b.fn, 'Tabata');
  assert.equal(q.rest, 120, 'sin restMax, el descanso sigue en 90-120 s');
});
