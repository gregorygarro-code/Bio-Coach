// Bloques publicados (js/blocks.js): estado real de cada propuesta aprobada, candado al publicar y escalón sin duplicados.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as BK from '../js/blocks.js';

// Propuesta con sesiones en `weekdays` (getDay: 1 = lunes) durante `weeks` semanas desde el lunes `start`
function mk(id, start, weeks, weekdays, extra = {}){
  const sessions = [];
  for(let w = 0; w < weeks; w++) for(const wd of weekdays){
    sessions.push({ date: BK.addDays(start, w * 7 + ((wd + 6) % 7)), week: w + 1, steps: [{ id: 'squat', phase: 'main' }] });
  }
  return { id, title: extra.title || id, status: 'aprobada', start, weeks, weekdays, sessions, ...extra };
}
const pub = (p, dates = p.sessions.map(s => s.date)) => dates.map(date => ({ date, proposalId: p.id }));

test('estados: en curso, próximo y terminado según lo que hay en la agenda', () => {
  const a = mk('a', '2026-11-30', 4, [2, 4]);          // mar/jue del 1 al 24 dic
  const b = mk('b', '2026-12-28', 4, [2, 4]);          // empieza después
  const c = mk('c', '2026-11-02', 4, [1, 3]);          // ya terminó
  const S = BK.blockStates([a, b, c], [...pub(a), ...pub(b), ...pub(c)], '2026-12-19');
  const st = id => S.find(x => x.id === id);
  assert.equal(st('a').state, 'en_curso');
  assert.equal(st('a').week, 3);
  assert.equal(st('a').weeks, 4);
  assert.equal(st('b').state, 'proximo');
  assert.equal(st('c').state, 'terminado');
  assert.deepEqual(BK.activeBlocks(S).map(x => x.id), ['a', 'b']);
  assert.equal(BK.nextStart(S), '2027-01-25');        // el lunes después del último bloque publicado
});

test('aprobada dos veces: la primera queda como duplicado y no sube el escalón', () => {
  const p1 = mk('p1', '2026-12-21', 8, [2, 4], { title: 'Transferencia' });
  const p2 = mk('p2', '2026-12-21', 8, [2, 4], { title: 'Transferencia' });
  const S = BK.blockStates([p2, p1], pub(p2), '2026-12-19');
  const s1 = S.find(x => x.id === 'p1');
  assert.equal(s1.state, 'sustituido');
  assert.equal(s1.dupOf.id, 'p2');
  assert.equal(S.find(x => x.id === 'p2').state, 'proximo');
  assert.equal(BK.reachedCount(S), 1);
});

test('reemplazado desde una fecha: con la marca del panel y deducido de la agenda (datos antiguos)', () => {
  const old = mk('old', '2026-12-14', 4, [1, 3, 5]);
  const nw = mk('new', '2026-12-21', 8, [2, 4]);
  // Con el flujo nuevo: las pendientes del viejo se quitaron y quedó la marca cutFrom
  const plans = [...pub(old, old.sessions.map(s => s.date).filter(d => d < '2026-12-21')), ...pub(nw)];
  let S = BK.blockStates([{ ...old, cutFrom: '2026-12-21', cutBy: 'new' }, nw], plans, '2026-12-22');
  let so = S.find(x => x.id === 'old');
  assert.equal(so.state, 'reemplazado');
  assert.equal(so.cutFrom, '2026-12-21');
  assert.equal(so.cutBy.id, 'new');
  // Datos antiguos: el bloque nuevo pisó las mismas fechas (mismos días) sin marca
  const old2 = mk('old2', '2026-12-14', 4, [2, 4]);
  S = BK.blockStates([old2, nw], [...pub(old2, ['2026-12-15', '2026-12-17']), ...pub(nw)], '2026-12-22');
  so = S.find(x => x.id === 'old2');
  assert.equal(so.state, 'reemplazado');
  assert.equal(so.cutFrom, '2026-12-22');
  assert.equal(BK.reachedCount(S), 2);
});

test('candado: una sugerencia que pisa el bloque en curso se detecta, con lo que quitaría y lo que publicaría', () => {
  const a = mk('a', '2026-12-14', 8, [1, 3, 5]);
  const S = BK.blockStates([a], pub(a), '2026-12-19');
  const sug = mk(undefined, '2026-12-21', 3, [2, 4], { status: 'sugerida' });
  const cf = BK.conflicts(sug, S, pub(a), '2026-12-19');
  assert.equal(cf.blocks.length, 1);
  assert.equal(cf.blocks[0].id, 'a');
  assert.equal(cf.from, '2026-12-22');
  assert.equal(cf.publish.length, 6);
  // Reemplazar quita todas las pendientes del bloque desde el inicio del nuevo (no solo las mismas fechas)
  assert.equal(cf.blocks[0].remove[0], '2026-12-23');
  assert.equal(cf.removeCount, a.sessions.filter(s => s.date >= '2026-12-22').length);
  assert.equal(cf.blocks[0].dup, false);
  // Empezando al terminar no hay conflicto
  const after = BK.shiftTo(sug, BK.nextStart(S));
  assert.equal(after.start, '2027-02-08');
  assert.equal(after.sessions[0].date, '2027-02-09');
  assert.equal(after.sessions.length, 6);
  assert.equal(BK.conflicts(after, S, pub(a), '2026-12-19').blocks.length, 0);
});

test('candado: el duplicado exacto se marca como tal y las fechas pasadas no se tocan', () => {
  const a = mk('a', '2026-12-14', 4, [2, 4]);
  const S = BK.blockStates([a], pub(a), '2026-12-19');
  const again = mk(undefined, '2026-12-14', 4, [2, 4], { status: 'sugerida' });
  const cf = BK.conflicts(again, S, pub(a), '2026-12-19');
  assert.equal(cf.blocks[0].dup, true);
  assert.equal(cf.past, 2);                                   // 15 y 17 dic ya tienen sesión: no se reescriben
  assert.ok(cf.publish.every(s => s.date >= '2026-12-19'));
  assert.deepEqual(cf.blocks[0].removeOnly, []);              // sus pendientes caen en las mismas fechas: se sobrescriben
});

test('dos bloques publicados a la vez con días distintos: se detecta el choque', () => {
  const a = mk('a', '2026-12-14', 4, [1, 3, 5]);
  const b = mk('b', '2026-12-21', 8, [2, 4]);
  const S = BK.blockStates([a, b], [...pub(a), ...pub(b)], '2026-12-19');
  assert.deepEqual([...BK.clashes(BK.activeBlocks(S))].sort(), ['a', 'b']);
  // Una sesión suelta encima de una fecha del bloque: ni viva ni de otro bloque
  const S2 = BK.blockStates([a], [...pub(a).filter(x => x.date !== '2026-12-21'), { date: '2026-12-21' }], '2026-12-19');
  assert.deepEqual(S2[0].gone, ['2026-12-21']);
  assert.equal(S2[0].state, 'en_curso');
});

test('semana de pruebas y demás: solo cuentan las sesiones que siguen en la agenda', () => {
  const a = mk('a', '2026-12-14', 4, [2, 4]);
  const b = mk('b', '2026-12-21', 4, [2, 4]);
  const S = BK.blockStates([a, b], [...pub(a, ['2026-12-15', '2026-12-17']), ...pub(b)], '2026-12-19');
  const eff = BK.effective(S);
  assert.equal(eff.find(p => p.id === 'a').sessions.length, 2);
  assert.equal(eff.find(p => p.id === 'b').sessions.length, 8);
  // Pendientes y borradores no cuentan como bloques
  const S3 = BK.blockStates([{ ...a, status: 'pendiente' }], [], '2026-12-19');
  assert.equal(S3[0].state, 'pendiente');
  assert.equal(BK.reachedCount(S3), 0);
});
