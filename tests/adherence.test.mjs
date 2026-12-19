// Adherencia al entrenamiento: separada de los hábitos y sin el sesgo de los días sin registro
import test from 'node:test';
import assert from 'node:assert/strict';
import { adherence, weekSummary, feelVerdict } from '../js/adherence.js';
import * as HB from '../js/habits.js';

const NOW = '2026-12-12';   // sábado
// Lunes, miércoles y viernes de las dos últimas semanas
const PLANS = ['2026-11-30', '2026-12-02', '2026-12-04', '2026-12-07', '2026-12-09', '2026-12-11'].map(date => ({ date, phase: 'progreso' }));

test('los días programados sin registro cuentan como no hechos (antes salía 100 %)', () => {
  const habits = {
    '2026-12-07': { date: '2026-12-07', trained: true, steps: 9000, sleepH: 8, waterMl: 3000, nutrition: 5, mobilityMin: 10 },
    '2026-12-09': { date: '2026-12-09', trained: true, steps: 9000, sleepH: 8, waterMl: 3000, nutrition: 5, mobilityMin: 10 },
  };
  // La medida de hábitos solo promedia los días registrados: 100 %
  const g = HB.defaultGoals();
  const sched = new Set(PLANS.map(p => p.date));
  const S = HB.series(habits, g, 7, k => ({ scheduled: sched.has(k), auto: false }), new Date(NOW + 'T12:00:00'));
  assert.equal(S.avg, 100);
  // La adherencia cuenta las seis sesiones programadas
  const A = adherence({ habits, plans: PLANS, days: 14, now: NOW });
  assert.equal(A.scheduled, 6);
  assert.equal(A.done, 2);
  assert.equal(A.index, 33);
  assert.equal(A.status, 'rojo');
  assert.equal(A.missedStreak, 1, 'solo el viernes 11 queda pendiente al final');
  assert.ok(A.alerts.some(a => /33 %/.test(a)));
});

test('una sesión movida a otro día de la misma semana cuenta como hecha', () => {
  const habits = { '2026-12-08': { trained: true }, '2026-12-09': { trainedAuto: true }, '2026-12-11': { trained: true } };
  const A = adherence({ habits, plans: PLANS.slice(3), days: 7, now: NOW });
  assert.equal(A.scheduled, 3);
  assert.equal(A.done, 3);
  assert.equal(A.index, 100);
  assert.equal(A.status, 'verde');
  const mon = A.rows.find(r => r.date === '2026-12-07');
  assert.equal(mon.doneOn, '2026-12-08');
  assert.equal(A.rows.find(r => r.date === '2026-12-08').coversFor, '2026-12-07');
  // Entrenar en otra semana no compensa
  const B = adherence({ habits: { '2026-11-29': { trained: true }, '2026-12-09': { trained: true }, '2026-12-11': { trained: true } }, plans: PLANS.slice(3), days: 14, now: NOW });
  assert.equal(B.done, 2);
});

test('completitud: series hechas ÷ prescritas; las sesiones que el cliente se genera solo no cuentan', () => {
  const s = (planned, done, extra = {}) => ({ planned, done, ts: 1, ...extra });
  const habits = {
    '2026-12-07': { sessions: [s(20, 20)] },
    '2026-12-09': { sessions: [s(20, 10)] },
    '2026-12-11': { sessions: [s(20, 15), s(12, 0, { coach: false })] },
  };
  const A = adherence({ habits, plans: PLANS.slice(3), days: 7, now: NOW });
  assert.equal(A.attendance, 1);
  assert.equal(A.compN, 3);
  assert.equal(Math.round(A.completeness * 100), 75);
  assert.equal(A.index, 75);
  assert.equal(A.status, 'ambar');
  // Sesión marcada a mano: asiste, pero sin detalle de series
  const B = adherence({ habits: { '2026-12-07': { trained: true } }, plans: PLANS.slice(3, 4), days: 7, now: NOW });
  assert.equal(B.completeness, null);
  assert.equal(B.index, 100);
  assert.equal(B.rows[0].manual, true);
});

test('la sesión de hoy solo cuenta cuando ya está hecha', () => {
  const plans = [{ date: NOW, phase: 'progreso' }];
  const A = adherence({ habits: {}, plans, days: 7, now: NOW });
  assert.equal(A.scheduled, 0);
  assert.equal(A.index, null);
  assert.equal(A.rows[0].pending, true);
  const B = adherence({ habits: { [NOW]: { sessions: [{ planned: 10, done: 10 }] } }, plans, days: 7, now: NOW });
  assert.equal(B.scheduled, 1);
  assert.equal(B.index, 100);
});

test('sesiones seguidas sin hacer, persistencia y días desde la última', () => {
  const habits = { '2026-11-23': { trained: true }, '2026-11-30': { trained: true }, '2026-12-07': { trained: true } };
  const A = adherence({ habits, plans: PLANS.slice(3), days: 7, now: NOW });
  assert.equal(A.missedStreak, 2);
  assert.ok(A.alerts.some(a => /2 sesiones programadas seguidas/.test(a)));
  assert.equal(A.lastDone, '2026-12-07');
  assert.equal(A.daysSince, 5);
  assert.equal(A.weeksActive, 3);
});

test('intensidad: esfuerzo de la sesión frente a lo esperado en su fase', () => {
  assert.equal(feelVerdict(5, 'progreso'), 'over');
  assert.equal(feelVerdict(2, 'progreso'), 'under');
  assert.equal(feelVerdict(4, 'progreso'), 'ok');
  assert.equal(feelVerdict(2, 'base'), 'ok');
  assert.equal(feelVerdict(4, 'descarga'), 'over');
  assert.equal(feelVerdict(1, 'descarga'), 'ok');
  const f = (feel) => ({ sessions: [{ planned: 10, done: 10, feel }] });
  const hard = adherence({ habits: { '2026-12-07': f(5), '2026-12-09': f(5), '2026-12-11': f(3) }, plans: PLANS.slice(3), days: 7, now: NOW });
  assert.equal(hard.intensity.verdict, 'duro');
  assert.ok(hard.alerts.some(a => /esfuerzo por encima/.test(a)));
  const easy = adherence({ habits: { '2026-12-07': f(1), '2026-12-09': f(2), '2026-12-11': f(3) }, plans: PLANS.slice(3), days: 7, now: NOW });
  assert.equal(easy.intensity.verdict, 'corto');
  const one = adherence({ habits: { '2026-12-07': f(5) }, plans: PLANS.slice(3), days: 7, now: NOW });
  assert.equal(one.intensity.verdict, null, 'con una sola sesión no hay veredicto');
});

test('resumen de la semana para el cliente', () => {
  const plans = ['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-13'];
  const W = weekSummary({ habits: { '2026-12-07': { trained: true }, '2026-12-10': { trainedAuto: true } }, plans, now: NOW });
  assert.deepEqual(W, { scheduled: 4, done: 2, trained: 2, left: 1 });
});

test('la propuesta (cascada) usa la adherencia medida de las últimas 4 semanas', async () => {
  const { cascade } = await import('../js/cascade.js');
  const plans = ['2026-11-16', '2026-11-18', '2026-11-23', '2026-11-30', '2026-12-07'].map(date => ({ date }));
  const low = cascade({ habits: { '2026-12-07': { trained: true } }, plans, now: NOW, date: '2026-12-14' });
  const item = low.layers.find(l => l.id === 'adherencia').items.find(i => /Adherencia real/.test(i.k));
  assert.match(item.v, /20 % · 1 de 5 sesiones/);
  assert.ok(low.flags.some(f => /Adherencia del 20 %/.test(f.text)));
  const all = Object.fromEntries(plans.map(p => [p.date, { trained: true }]));
  const good = cascade({ habits: all, plans, now: NOW, date: '2026-12-14' });
  assert.ok(!good.flags.some(f => /Adherencia del/.test(f.text)));
  // Sin sesiones publicadas (o sin pasar plans) no opina
  const none = cascade({ habits: all, date: '2026-12-14' });
  assert.ok(!none.layers.find(l => l.id === 'adherencia').items.some(i => /Adherencia real/.test(i.k)));
});
