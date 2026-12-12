// Mejoras de seguridad de la valoración (módulo «Salud deportiva: valoración» IPT)
import test from 'node:test';
import assert from 'node:assert/strict';
import { BATTERIES, TEST_STAGE, orderTests, cautionsFor, TESTS } from '../js/assess.js';
import { bmiFor, orthostatic, bmiClass } from '../js/coach_calc.js';
import { cascade } from '../js/cascade.js';
import { derive } from '../js/intake.js';
import { POPULATIONS, buildGuidedPlan, capsFromDetail } from '../js/exercises.js';

const DATE = '2026-12-14';

test('1 · batería ordenada: movimiento y movilidad → fuerza → cardio (la fatiga no falsea las compensaciones)', () => {
  for(const [k, b] of Object.entries(BATTERIES)){
    const st = b.tests.map(id => TEST_STAGE[id] || 2);
    assert.deepEqual(st, [...st].sort((a, b) => a - b), `${k}: ${b.tests.join(' ')}`);
  }
  const s = BATTERIES.salud.tests;
  assert.ok(s.indexOf('overhead_squat') < s.indexOf('pushups') && s.indexOf('overhead_squat') < s.indexOf('wall_sit'));
  assert.equal(s[s.length - 1], 'ruffier');
  assert.deepEqual(orderTests(['ruffier', 'pushups', 'overhead_squat', 'plank']), ['overhead_squat', 'pushups', 'plank', 'ruffier']);
});

test('2 · compensaciones → activación en el calentamiento y estiramiento al final', () => {
  assert.ok(TESTS.overhead_squat.comps.some(c => c[0] === 'arqueo') && TESTS.pistol_chair.comps.some(c => c[0] === 'pelvis'));
  const evals = [{ date: '2026-12-01', parq: [false, false, false, false, false, false, false], computed: {},
    tests: { data: { overhead_squat: { opt: 'comp2', comps: ['rodillas', 'brazos'] }, pistol_chair: { r: 9, l: 9, comps: ['pelvis'] } } } }];
  const C = cascade({ cp: { objective: 'salud', level: 'intermedio', age: 40, sex: 'F' }, evals, date: DATE });
  const E = C.program.engine;
  assert.deepEqual(E.act.slice(0, 3), ['monster_walk', 'clamshell', 'glute_med_raise'], 'lo específico va primero');
  assert.ok(E.act.includes('wall_slide') && E.act.includes('side_plank'));
  assert.ok(['adductor_stretch', 'lat_side', 'chest_open'].every(x => E.str.includes(x)));
  const items = C.layers.find(l => l.id === 'partida').items.filter(i => /^Compensaciones/.test(i.k));
  assert.equal(items.length, 2);
  assert.match(items[0].why, /Rodillas hacia dentro: glúteo medio y mayor débiles/);
  // Los estiramientos de lo tenso entran primero en la vuelta a la calma
  const plan = buildGuidedPlan('full', capsFromDetail(new Set(['bodyweight', 'dumbbells', 'bands'])), 45, { level: 'intermedio', str: E.str, act: E.act });
  const cool = plan.steps.filter(s => s.phase === 'cooldown').map(s => s.id);
  assert.ok(cool.includes('adductor_stretch'), cool.join(' '));
});

test('3 · sin valoración no se programa sin avisar; sin PAR-Q, aviso', () => {
  const cp = { objective: 'salud', level: 'principiante', age: 40, sex: 'F' };
  const none = cascade({ cp, evals: [], date: DATE });
  assert.ok(none.flags.some(f => f.id === 'sin_valoracion' && f.level === 'alto'));
  assert.ok(!cascade({ cp, evals: [], date: DATE, approvedBefore: true }).flags.some(f => f.id === 'sin_valoracion'), 'ya aprobó un bloque antes');
  const noParq = cascade({ cp, evals: [{ date: '2026-12-01', computed: { bmi: 24 } }], date: DATE });
  assert.ok(noParq.flags.some(f => /no tiene PAR-Q/.test(f.text)));
  const ok = cascade({ cp, evals: [{ date: '2026-12-01', parq: [false], computed: { parqClear: true } }], date: DATE });
  assert.ok(!ok.flags.some(f => f.id === 'sin_valoracion' || /PAR-Q/.test(f.text)));
});

test('4 · población especial con objetivo estético y embarazo con pérdida de grasa', () => {
  const ev = [{ date: '2026-12-01', parq: [false], computed: { parqClear: true } }];
  const a = cascade({ cp: { objective: 'estetica', populations: ['hipertension'], age: 50, sex: 'M' }, evals: ev, date: DATE });
  assert.ok(a.flags.some(f => f.level === 'info' && /Hipertensión.*se programa por la mejora de su salud/.test(f.text)));
  const b = cascade({ cp: { objective: 'perdida_grasa', populations: ['embarazo'], age: 30, sex: 'F' }, evals: ev, date: DATE });
  assert.ok(b.flags.some(f => f.level === 'alto' && /Embarazo: no se programa para perder grasa/.test(f.text)));
  const c = cascade({ cp: { objective: 'perdida_grasa', populations: ['obesidad'], age: 40, sex: 'F' }, evals: ev, date: DATE });
  assert.ok(!c.flags.some(f => /Población especial|Embarazo/.test(f.text)), 'perder grasa con obesidad es un objetivo de salud');
});

test('5 · EPOC como población (ACSM: respiratorias crónicas) desde el cuestionario', () => {
  assert.ok(POPULATIONS.epoc && POPULATIONS.epoc.noIntervals && POPULATIONS.epoc.longRest);
  assert.ok(derive({ salud: { conditions: ['epoc'] } }).populations.includes('epoc'));
  assert.ok(cautionsFor('cindy_mod', { pops: ['epoc'] }).some(c => c.skip));
});

test('6 · IMC desde los 65 años con las bandas por edad (ECFA) y el IMC bajo de GLIM', () => {
  assert.equal(bmiFor(27.5, 40, 'M'), bmiClass(27.5));
  assert.equal(bmiFor(27.5, 67, 'M'), 'Bueno para su edad (ECFA)');
  assert.equal(bmiFor(29, 72, 'F'), 'Medio para su edad (ECFA)');
  assert.equal(bmiFor(32.5, 66, 'M'), 'Muy malo para su edad (ECFA)');
  assert.equal(bmiFor(25, 81, 'F'), 'Bueno para su edad (ECFA)');
  assert.match(bmiFor(21, 71, 'F'), /Bajo para su edad.*GLIM/);
  assert.match(bmiFor(19.5, 66, 'M'), /Bajo para su edad/);
  assert.equal(bmiFor(21, 66, 'M'), 'Muy bueno para su edad (ECFA)');
});

test('7 · presión sentado y de pie: hipotensión ortostática', () => {
  assert.deepEqual(orthostatic(130, 80, 105, 75), { ortho: true, ds: 25, dd: 5 });
  assert.deepEqual(orthostatic(120, 80, 115, 69), { ortho: true, ds: 5, dd: 11 });
  assert.equal(orthostatic(120, 80, 115, 76).ortho, false);
  assert.equal(orthostatic(120, 80, null, null), null);
  const C = cascade({ cp: { objective: 'salud', age: 70, sex: 'F' }, evals: [{ date: '2026-12-01', parq: [false], computed: { parqClear: true, ortho: { ortho: true, ds: 25, dd: 5 } } }], date: DATE });
  assert.ok(C.flags.some(f => /Hipotensión ortostática \(la presión baja 25\/5 mmHg/.test(f.text)));
  assert.ok(cautionsFor('sit_rise', { ortho: true }).some(c => /ortostática/.test(c.msg)));
  assert.ok(!cautionsFor('sit_rise', { ortho: false }).some(c => /ortostática/.test(c.msg)));
});

test('8 · Senior Fitness Test completo: batería, baremos por edad y sexo, y efecto en el plan', async () => {
  const { rateTest, display } = await import('../js/assess.js');
  const sft = ['chair30', 'arm_curl', 'step2min', 'chair_reach', 'back_scratch', 'up_go_8ft', 'walk6'];
  assert.ok(sft.every(id => BATTERIES.mayor.tests.includes(id)), BATTERIES.mayor.tests.join(' '));
  assert.equal(BATTERIES.mayor.tests[BATTERIES.mayor.tests.length - 1], 'walk6', 'la caminata de 6 min, al final');
  const F72 = { age: 72, sex: 'F' }, M66 = { age: 66, sex: 'M' };
  assert.equal(rateTest('arm_curl', { v: 18 }, F72).level, 5);
  assert.equal(rateTest('arm_curl', { v: 10 }, F72).flag !== '', true, '< 11: zona de riesgo');
  assert.equal(rateTest('arm_curl', { v: 15 }, M66).level, 3);
  assert.equal(rateTest('chair_reach', { v: 11 }, F72).level, 5);
  assert.equal(rateTest('chair_reach', { v: -9 }, F72).level, 1);
  assert.equal(display('chair_reach', { v: 4.5 }), '+4,5 cm');
  assert.equal(rateTest('up_go_8ft', { v: 4.5 }, F72).level, 5);
  assert.equal(rateTest('up_go_8ft', { v: 9.6 }, F72).level, 1);
  assert.match(rateTest('up_go_8ft', { v: 9.6 }, F72).flag, /riesgo de caídas/);
  assert.equal(rateTest('walk6', { v: 650 }, M66).level, 5);
  assert.match(rateTest('walk6', { v: 300 }, F72).flag, /zona de riesgo/);
  const evals = [{ date: '2026-12-01', parq: [false], computed: { parqClear: true },
    tests: { data: { arm_curl: { v: 8 }, chair_reach: { v: -10 }, up_go_8ft: { v: 10 }, walk6: { v: 280 } } } }];
  const E = cascade({ cp: { objective: 'salud', age: 72, sex: 'F', populations: ['adulto_mayor'] }, evals, date: DATE }).program.engine;
  assert.equal(E.tierAdj.hpush, -1); assert.equal(E.tierAdj.hpull, -1);
  assert.ok(E.str.includes('hamstring') && E.mob.includes('leg_swings') && E.balance && E.cardioPlus);
});
