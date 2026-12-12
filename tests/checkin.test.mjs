// Check-in semanal: cuándo se pregunta, curva por semanas, alertas, lectura para el cliente y mensaje sugerido
import test from 'node:test';
import assert from 'node:assert/strict';
import { dueWeek, makeEntry, checkinRows, checkinAlerts, clientInsight, suggestMessage, curveSVG, legendHTML } from '../js/checkin.js';

const C = (mot, conf, sat, extra = {}) => ({ mot, conf, sat, at: 1, ...extra });

test('cuándo toca: la semana actual desde el jueves; de lunes a miércoles, la pasada si faltó', () => {
  const start = '2026-11-02';
  assert.equal(dueWeek({}, '2026-12-10', start), '2026-12-07', 'jueves');
  assert.equal(dueWeek({}, '2026-12-13', start), '2026-12-07', 'domingo');
  assert.equal(dueWeek({ '2026-12-07': C(7, 7, 7) }, '2026-12-12', start), null, 'ya hecho');
  assert.equal(dueWeek({}, '2026-12-08', start), '2026-11-30', 'martes: la semana pasada');
  assert.equal(dueWeek({ '2026-11-30': C(7, 7, 7) }, '2026-12-08', start), null);
  assert.equal(dueWeek({}, '2026-12-08', '2026-12-07'), null, 'la semana pasada aún no había empezado');
  assert.equal(dueWeek({}, '2026-12-10', null), null, 'sin programa no se pregunta');
});

test('makeEntry valida las tres escalas y recorta los textos', () => {
  assert.equal(makeEntry({ mot: 7, conf: 0, sat: 5 }), null);
  const e = makeEntry({ mot: '7', conf: 6, sat: 8, hard: '  El cierre del mes  ', good: 'x'.repeat(500) });
  assert.deepEqual([e.mot, e.conf, e.sat, e.hard, e.good.length], [7, 6, 8, 'El cierre del mes', 400]);
});

test('filas por semana: semana del programa, fase y adherencia de cada semana', () => {
  const plans = [{ date: '2026-11-23', phase: 'progreso' }, { date: '2026-11-25', phase: 'progreso' }, { date: '2026-11-30', phase: 'descarga' }, { date: '2026-12-02', phase: 'descarga' },
    { date: '2026-12-07', phase: 'base' }, { date: '2026-12-09', phase: 'base' }];
  const habits = { '2026-11-23': { trained: true }, '2026-11-25': { trained: true }, '2026-11-30': { trained: true }, '2026-12-07': { trained: true }, '2026-12-09': { trained: true } };
  const rows = checkinRows({ checkins: { '2026-11-23': C(8, 7, 7), '2026-11-30': C(5, 5, 6, { hard: 'Viaje' }) }, plans, habits, today: '2026-12-12', weeks: 6 });
  assert.equal(rows.length, 3, 'se recortan las semanas previas al programa');
  assert.deepEqual(rows.map(r => r.n), [1, 2, 3]);
  assert.deepEqual(rows.map(r => r.phase), ['progreso', 'descarga', 'base']);
  assert.deepEqual(rows.map(r => r.adh), [100, 50, 100]);
  assert.deepEqual(rows.map(r => r.mot), [8, 5, null]);
  assert.equal(rows[1].hard, 'Viaje');
});

test('alertas: caída, valores bajos, sin check-in y buena semana', () => {
  const today = '2026-12-12';
  assert.deepEqual(checkinAlerts({ '2026-11-30': C(8, 7, 7), '2026-12-07': C(4, 4, 6) }, today).map(a => a.id), ['caida', 'confianza']);
  assert.match(checkinAlerts({ '2026-11-30': C(8, 7, 7), '2026-12-07': C(5, 7, 6) }, today)[0].text, /bajó 3 puntos/);
  assert.deepEqual(checkinAlerts({ '2026-12-07': C(6, 6, 3) }, today).map(a => a.id), ['insatisfecho']);
  assert.deepEqual(checkinAlerts({ '2026-11-16': C(4, 4, 4) }, today).map(a => a.id), ['sin_checkin'], 'lo viejo no cuenta como alerta de valores');
  assert.deepEqual(checkinAlerts({ '2026-12-07': C(9, 8, 8) }, today).map(a => a.id), ['bien']);
  assert.deepEqual(checkinAlerts({}, today), []);
});

test('lectura para el cliente: recuerda que ya bajó antes y se recuperó', () => {
  const r = (n, mot) => ({ n, week: '2026-11-0' + n, mot, conf: 6, sat: 6 });
  assert.match(clientInsight([r(1, 8), r(2, 5), r(3, 7), r(4, 8), r(5, 5)]), /En la semana 2 también bajó \(5\) y después subió a 7/);
  assert.match(clientInsight([r(1, 8), r(2, 8), r(3, 5)]), /Es normal que suba y baje/);
  assert.match(clientInsight([r(1, 5), r(2, 8)]), /sube \(de 5 a 8\)/);
  assert.equal(clientInsight([r(1, 7), r(2, 7)]), null);
  assert.equal(clientInsight([r(1, 7)]), null);
});

test('mensaje sugerido según el estilo y la reacción ante el fallo', () => {
  const A = { index: 45, done: 3, scheduled: 6, weeksActive: 4 };
  const m = suggestMessage({ alerts: [{ id: 'caida' }, { id: 'falta' }], name: 'Laura Méndez', style: ['cercano', 'datos', 'explicaciones'], setback: 'dias',
    hard: 'el cierre del mes', A, why: 'La novedad se acaba y los cambios aún no se ven.' });
  assert.match(m, /^Laura, esta semana no salieron las sesiones programadas \(3 de 6 en dos semanas\)\./);
  assert.match(m, /Vi en tu check-in que las ganas bajaron/);
  assert.match(m, /«el cierre del mes»/);
  assert.match(m, /Tus datos: 45 % del plan/);
  assert.match(m, /Por qué pasa: La novedad se acaba y los cambios aún no se ven\./);
  assert.match(m, /No hay nada que compensar/);
  assert.match(m, /Cuéntame cómo estás/);
  const good = suggestMessage({ alerts: [{ id: 'bien' }], name: 'Carlos', style: ['retos'] });
  assert.match(good, /^Carlos, ¡qué buena semana!/);
  assert.match(good, /suma un poco de carga/);
  assert.doesNotMatch(good, /compensar/);
  assert.equal(suggestMessage({ alerts: [] }), '');
});

test('la curva se dibuja con una línea por medida, bandas de descarga y zonas para el tooltip', () => {
  const rows = [{ week: '2026-11-23', n: 1, phase: 'progreso', mot: 8, conf: 7, sat: 7, adh: 100, done: 2, scheduled: 2 },
    { week: '2026-11-30', n: 2, phase: 'descarga', mot: 5, conf: 5, sat: 6, adh: 50, done: 1, scheduled: 2 },
    { week: '2026-12-07', n: 3, phase: 'base', mot: null, conf: null, sat: null, adh: 100, done: 2, scheduled: 2 }];
  const svg = curveSVG(rows, { width: 400 });
  assert.equal((svg.match(/<path /g) || []).length, 3);
  assert.equal((svg.match(/class="ci-hit"/g) || []).length, 3);
  assert.match(svg, />descarga</);
  assert.match(svg, /aria-label="Curva de motivación de 3 semanas; la última: motivación 5, confianza 5, satisfacción 6"/);
  assert.match(svg, /adherencia 50 % \(1 de 2\)/);
  assert.match(legendHTML(rows), /Motivación <b>5<\/b>/);
  assert.equal(curveSVG([]), '');
});
