// Clase funcional / cross training: estructura, tiempos, patrones de la rúbrica, seguridad y progresión semanal
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGuidedPlan, capsFromDetail, getExercise, usableWith, variantKey, patternOf, CLASS_TIME } from '../js/exercises.js';
import { injuriesToExclude } from '../js/generator.js';
import { cascade } from '../js/cascade.js';
import { buildProposal } from '../js/proposal.js';

const BOX = ['yoga_mat', 'dumbbells', 'kettlebell', 'bands', 'bench', 'squat_rack', 'barbell', 'plates', 'pullup_bar', 'plyo_box', 'rower', 'bike', 'trx', 'ab_wheel', 'landmine'];
const HOME = ['yoga_mat', 'dumbbells', 'bands'];
const caps = ids => capsFromDetail(new Set(['bodyweight', ...ids]));
const cls = (eq, minutes = 60, o = {}) => buildGuidedPlan('full', caps(eq), minutes, { method: 'clase', level: 'intermedio', age: 34, ...o });
const FAM = { squat: 'squat', lunge: 'squat', hinge: 'hinge', hpush: 'push', vpush: 'push', hpull: 'pull', vpull: 'pull' };

test('clase: calentamiento → técnica (EMOM) → WOD → core → calma, con los minutos de cada parte', () => {
  for(const minutes of [45, 60, 75]){
    const p = cls(BOX, minutes, { rot: 0 }), T = CLASS_TIME[minutes];
    const order = [...new Set(p.steps.map(s => s.phase))];
    assert.deepEqual(order, ['warmup', 'tech', 'cond', 'core', 'cooldown'], `${minutes}: ${order}`);
    const tech = p.steps.find(s => s.phase === 'tech'), wod = p.steps.find(s => s.phase === 'cond');
    assert.equal(tech.fmt.type, 'emom'); assert.equal(tech.fmt.minutes, T.tech); assert.equal(wod.fmt.minutes, T.wod);
    assert.ok(p.steps.some(s => s.fn === 'Activación neuromuscular'), 'activación neuromuscular en el calentamiento');
    assert.ok(p.estMin >= minutes * 0.8 && p.estMin <= minutes * 1.05, `${minutes} min → ~${p.estMin}`);
    assert.equal(p.method, 'clase');
  }
});

test('clase: cubre empuje, tracción, sentadilla, bisagra y un ejercicio metabólico (con cualquier equipo y nivel)', () => {
  for(const eq of [BOX, HOME, []]) for(const level of ['principiante', 'intermedio', 'avanzado']) for(let rot = 0; rot < 4; rot++){
    const p = cls(eq, 60, { level, rot }), c = caps(eq);
    const tech = p.steps.find(s => s.phase === 'tech'), wod = p.steps.filter(s => s.phase === 'cond');
    const fams = new Set([tech.fmt.pattern, ...wod.map(s => FAM[patternOf(s.id)] || s.pat).filter(Boolean)]);
    for(const f of ['push', 'pull', 'squat', 'hinge']) assert.ok(fams.has(f), `${eq.length} ${level} r${rot}: falta ${f} (${[...fams]})`);
    assert.ok(wod.some(s => !patternOf(s.id) && !s.pat), `${eq.length} ${level} r${rot}: sin ejercicio metabólico`);
    for(const s of p.steps) assert.ok(usableWith(getExercise(s.id), c), `${s.id} sin su equipo`);
    assert.ok(!wod.some(s => variantKey(s.id) === variantKey(tech.id)), 'el WOD no repite el ejercicio técnico');
    if(level !== 'avanzado') assert.ok(!p.steps.some(s => getExercise(s.id).technical), `${level}: sin olímpicos`);
    if(level === 'principiante') assert.ok(!p.steps.some(s => getExercise(s.id).explosive), 'principiante: sin saltos ni explosivos');
  }
});

test('clase: seguridad (embarazo, mayores, bajo impacto, lesión de hombro, cardiopatía)', () => {
  for(const o of [{ populations: ['embarazo'] }, { age: 68, populations: ['adulto_mayor'] }, { populations: ['obesidad'] }])
    for(let rot = 0; rot < 4; rot++){ const p = cls(BOX, 60, { ...o, rot }); assert.ok(!p.steps.some(s => getExercise(s.id).explosive), JSON.stringify(o) + ' explosivo'); }
  const ex = injuriesToExclude(['hombro']);
  for(let rot = 0; rot < 4; rot++){ const p = cls(BOX, 60, { exclude: ex, rot, level: 'avanzado' }); assert.ok(!p.steps.some(s => ex.has(s.id)), 'hombro: ' + p.steps.filter(s => ex.has(s.id)).map(s => s.id)); }
  const cardio = cls(BOX, 60, { populations: ['cardiopatia'], rot: 1 });
  assert.equal(cardio.steps.find(s => s.phase === 'cond').fmt.type, 'emom', 'sin intervalos intensos: WOD en EMOM');
});

test('clase en la programación: cuerpo completo, técnica que rota por día y WOD que progresa (base 80 %, descarga 60 %)', () => {
  const cp = { age: 34, sex: 'F', weightKg: 72, objective: 'perdida_grasa', daysPerWeek: 3, minutes: 60, equipment: BOX, level: 'intermedio' };
  const C = cascade({ cp, date: '2026-12-14', approvedBefore: true });
  const p = buildProposal({ ...C.program, block: C.block && C.block.type }, { start: '2026-12-14', weeks: 4, method: 'clase' });
  assert.ok(p.templates.every(t => t.group === 'full' && t.method === 'clase'));
  assert.equal(new Set(p.templates.map(t => t.steps.find(s => s.phase === 'tech').fmt.pattern)).size, 3, 'un patrón técnico distinto cada día');
  const wodMin = w => p.sessions.find(s => s.week === w && s.slot === 0).steps.find(s => s.phase === 'cond').fmt.minutes;
  assert.deepEqual([1, 2, 3, 4].map(wodMin), [16, 20, 20, 12]);
  assert.ok(p.sessions.every(s => s.steps.some(x => x.phase === 'tech') && s.steps.some(x => x.phase === 'cond')), 'la descarga no quita el WOD');
  assert.ok(p.sessions.find(s => s.week === 2).notes.some(n => /vuelta más/.test(n)));
  assert.ok(p.volume.log.some(l => /Clase funcional/.test(l)));
});
