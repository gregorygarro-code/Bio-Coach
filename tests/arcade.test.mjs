// Modo arcade de Hábitos: XP diaria, misiones semanal y mensual, multiplicador de constancia e índice compuesto.
import test from 'node:test';
import assert from 'node:assert/strict';
const AR = await import('../js/arcade.js');

const g = { sleep: 7.5, water: 2.5, nutrition: 4 };
const PERFECT = { sleepH: 8, waterMl: 2600, nutrition: 4 };
const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Registros de los últimos días hasta `today` según un patrón: P = día cumplido, . = sin registro
function logsFor(pattern, today){
  const [y, m, d] = today.split('-').map(Number), logs = {};
  [...pattern].forEach((p, i) => { if(p === 'P') logs[key(new Date(y, m - 1, d - (pattern.length - 1 - i), 12))] = { ...PERFECT }; });
  return logs;
}
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('índice compuesto: +1 % por día cumplido, −1 % por día sin registro, hoy sin registro no resta', () => {
  close(AR.compute(logsFor('PPP', '2026-12-09'), g, '2026-12-09').compound.index, 100 * 1.01 ** 3);
  // 2 días cumplidos, 2 sin registro (ayer y anteayer) y hoy aún vacío
  close(AR.compute(logsFor('PP...', '2026-12-09'), g, '2026-12-09').compound.index, 100 * 1.01 ** 2 * 0.99 ** 2);
  assert.equal(AR.compute({}, g, '2026-12-09').compound.started, false);
});

test('proyección a un año: cumplirlo todo multiplica ×37,8', () => {
  const C = AR.compute(logsFor('P'.repeat(40), '2026-12-09'), g, '2026-12-09').compound;
  close(C.proj, 1.01 ** 365, 1e-6);
  assert.equal(AR.compute(logsFor('PPP', '2026-12-09'), g, '2026-12-09').compound.proj, null);   // pocos días: sin proyección
});

test('misión semanal: 5 días en meta de lunes a domingo dan el bonus una sola vez', () => {
  // 2026-12-07 es lunes; hoy viernes 11 con 5 días cumplidos
  const A = AR.compute(logsFor('PPPPP', '2026-12-11'), g, '2026-12-11');
  assert.equal(AR.weekOf('2026-12-11'), '2026-12-07');
  assert.equal(A.week.meta, 5); assert.equal(A.week.done, true); assert.equal(A.week.bonus, AR.WEEK_BONUS);
  assert.equal(A.today.weekBonus, AR.WEEK_BONUS);
  assert.equal(A.week.cells.length, 7); assert.equal(A.week.cells.filter(c => c.future).length, 2);
  const B = AR.compute(logsFor('PPPPPP', '2026-12-12'), g, '2026-12-12');
  assert.equal(B.week.bonus, AR.WEEK_BONUS); assert.equal(B.today.weekBonus, 0);
});

test('constancia: cada semana seguida cumplida multiplica ×1,1 la XP siguiente y se reinicia si falla', () => {
  // 3 semanas completas (lunes 16 nov → domingo 6 dic) y hoy lunes 7 dic
  const A = AR.compute(logsFor('P'.repeat(22), '2026-12-07'), g, '2026-12-07');
  close(A.week.mult, 1.1 ** 3); assert.equal(A.today.xp, Math.round(A.today.base * 1.1 ** 3));
  // la semana del 30 nov sin cumplir (solo 2 días): el multiplicador vuelve a ×1
  const logs = logsFor('P'.repeat(14), '2026-11-29');
  Object.assign(logs, logsFor('PP', '2026-12-01'), logsFor('P', '2026-12-07'));
  assert.equal(AR.compute(logs, g, '2026-12-07').week.mult, 1);
  assert.equal(AR.multOf(30), 2);   // tope ×2
});

test('misión del mes: 20 días en meta y comparación con el mes anterior', () => {
  const A = AR.compute(logsFor('P'.repeat(20), '2026-12-20'), g, '2026-12-20');
  assert.equal(A.month.meta, 20); assert.equal(A.month.done, true); assert.equal(A.today.monthBonus, AR.MONTH_BONUS);
  assert.equal(A.month.cells.length, 31); assert.equal(A.month.offset, 1);   // 1 dic 2026 es martes
  const B = AR.compute(logsFor('P'.repeat(45), '2026-12-09'), g, '2026-12-09');
  assert.equal(B.month.prev.meta, 30); assert.equal(B.month.prev.done, true);
});

test('la tarjeta se genera sin valores vacíos en todos los casos', () => {
  for(const pat of ['', 'P', 'PP...', 'P'.repeat(60), 'P.'.repeat(20)]){
    const logs = logsFor(pat, '2026-12-09'), A = AR.compute(logs, g, '2026-12-09');
    const html = AR.cardHTML(A, logs['2026-12-09'] || {}, g);
    assert.doesNotMatch(html, /undefined|NaN|Infinity/);
    assert.match(html, /EFECTO COMPUESTO/); assert.match(html, /ESTA SEMANA/); assert.match(html, /ESTE MES/);
  }
});

test('XP por misión junto a cada fila: potencial, parcial y cumplida', () => {
  assert.deepEqual(AR.questXP('sleep', {}, g), { xp: 0, max: 25, met: false, logged: false });
  assert.equal(AR.questXP('sleep', { sleepH: 6 }, g).xp, 10 + Math.round(15 * 6 / 7.5));
  assert.equal(AR.questXP('water', { waterMl: 2500 }, g).met, true);
  assert.equal(AR.questXP('steps', { steps: 9000 }, g), null);   // los pasos no son misión del avatar
});

test('el progreso del avatar va plegado salvo que el cliente lo tenga abierto', () => {
  const logs = logsFor('PPP', '2026-12-09'), A = AR.compute(logs, g, '2026-12-09');
  assert.match(AR.cardHTML(A, logs['2026-12-09'], g), /<details class="ar-more" data-ui="ar-progress">/);
  assert.match(AR.cardHTML(A, logs['2026-12-09'], g, { progressOpen: true }), /<details class="ar-more" data-ui="ar-progress" open>/);
  assert.match(AR.cardHTML(A, logs['2026-12-09'], g), /data-ar-off/);
});
