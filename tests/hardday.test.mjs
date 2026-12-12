// Día difícil: versión corta de la sesión y planes «si… entonces»
import test from 'node:test';
import assert from 'node:assert/strict';
import { shortPlan, suggestIfThen, cleanPlans, planText, SHORT_NOTE } from '../js/hardday.js';
import { buildPlanFromPrescription } from '../js/prescribed.js';
import { buildGuidedPlan, EXERCISES, capsFromDetail } from '../js/exercises.js';

const st = (id, phase, extra = {}) => ({ id, phase, sets: 3, reps: 10, rest: 90, ...extra });
const ids = phase => EXERCISES.filter(e => phase === 'stretch' ? e.group === 'stretch' : e.group !== 'stretch' && e.group !== 'cardio' && e.type !== 'hold').map(e => e.id);

test('fuerza: calentamiento corto, 3 ejercicios principales con 2 series y estiramientos', () => {
  const main = ids('main').slice(0, 6), str = ids('stretch');
  const doc = { minutes: 60, method: 'series', steps: [st(str[0], 'warmup', { sets: 1 }), st(str[1], 'warmup', { sets: 1 }), st(str[2], 'warmup', { sets: 1 }),
    ...main.map(id => st(id, 'main', { sets: 4 })), st(main[0], 'core'), st(str[3], 'cooldown', { sets: 1 }), st(str[4], 'cooldown', { sets: 1 }), st(str[5], 'cooldown', { sets: 1 })] };
  const full = buildPlanFromPrescription(doc), s = shortPlan(full);
  assert.equal(s.short, true);
  assert.deepEqual(s.steps.map(x => x.phase), ['warmup', 'warmup', 'main', 'main', 'main', 'cooldown', 'cooldown']);
  assert.deepEqual(s.steps.filter(x => x.phase === 'main').map(x => x.id), main.slice(0, 3), 'los primeros, que son lo esencial');
  assert.ok(s.steps.filter(x => x.phase === 'main').every(x => x.sets === 2));
  assert.ok(s.estMin < full.estMin * 0.6, `${s.estMin} frente a ${full.estMin} min`);
  assert.ok(s.estMin >= 10 && s.estMin <= 28, `~${s.estMin} min`);
  assert.equal(s.fullEstMin, full.estMin);
  assert.deepEqual(s.notes, []);
  assert.equal(s.shortNote, SHORT_NOTE);
  assert.equal(full.steps.filter(x => x.phase === 'main')[0].sets, 4, 'no modifica el plan original');
});

test('clase funcional: sin bloque técnico y el WOD a la mitad', () => {
  const plan = buildGuidedPlan('full', capsFromDetail(new Set(['bodyweight', 'dumbbells', 'kettlebell', 'bench'])), 60, { method: 'clase', level: 'intermedio', age: 34 });
  const wodMin = plan.steps.find(x => x.phase === 'cond' && x.fmt).fmt.minutes;
  const s = shortPlan(plan);
  assert.ok(!s.steps.some(x => x.phase === 'tech'));
  const f = s.steps.find(x => x.phase === 'cond').fmt;
  assert.equal(f.minutes, Math.max(6, Math.round(wodMin / 2)));
  assert.ok(s.steps.filter(x => x.phase === 'cond').every(x => x.fmt === f), 'todo el WOD comparte el mismo reloj');
  assert.ok(s.estMin < plan.estMin, `${s.estMin} < ${plan.estMin}`);
  assert.equal(shortPlan(null), null);
});

test('sugerencias «si… entonces» a partir de sus barreras', () => {
  const laura = { mentalidad: { barriers: 'Cuando tengo cierre en el trabajo lo dejo todo', setbackReaction: 'dias', weaknesses: ['abandono', 'comer_emocional'] },
    estilo: { responsibilities: ['hijos'], hoursAvailable: 4 }, habitos: { stress: 'alto', sleepHours: 6.5 }, agenda: { place: ['condominio'] } };
  const s = suggestIfThen(laura);
  assert.equal(s.length, 4);
  assert.match(planText(s[0]), /^Si tengo un día de mucho trabajo o poco tiempo, entonces hago la versión corta/);
  assert.ok(s.some(p => /me salto una sesión/.test(p.if)));
  assert.ok(s.some(p => /familia/.test(p.if)));
  assert.deepEqual(suggestIfThen({}), [{ if: 'tengo un día difícil', then: 'hago la versión corta de la sesión' }]);
});

test('los planes se limpian: sin vacíos, máximo 3 y con autor', () => {
  const p = cleanPlans([{ if: ' llueve ', then: 'entreno en casa' }, { if: 'x', then: '' }, { if: 'a', then: 'b' }, { if: 'c', then: 'd' }, { if: 'e', then: 'f' }], 'coach');
  assert.equal(p.length, 3);
  assert.deepEqual([p[0].if, p[0].then, p[0].by], ['llueve', 'entreno en casa', 'coach']);
});
