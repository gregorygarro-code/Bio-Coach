// Contador de repeticiones (js/exercises.js RepCounter) con señales sintéticas: cuenta lo que debe,
// no cuenta ruido, y los umbrales relativos rescatan recorridos completos vistos en ángulo.
import test from 'node:test';
import assert from 'node:assert/strict';
let now = 0; globalThis.performance = { now:() => now };
const { RepCounter, EXERCISES } = await import('../js/exercises.js');

// Ejecuta el contador sobre una señal muestreada a 30 fps
function count(rep, f, secs){
  now = 0; const c = new RepCounter({ rep });
  for(let i = 0; i < secs * 30; i++){ now = i * 1000 / 30; c.update(f(i / 30)); }
  return c.reps;
}
const wave = (lo, hi, period) => t => lo + (hi - lo) * (1 - Math.cos(2 * Math.PI * t / period)) / 2;
const squatRep = { measure:() => null, effort:'low', effortThresh:110, resetThresh:155 };

test('sentadilla completa (170°→80°) cada 3 s: 4 repeticiones en 12 s', () => {
  assert.equal(count(squatRep, t => 170 - (wave(0, 90, 3)(t)), 12), 4);
});
test('cuarto de sentadilla (170°→150°): no cuenta', () => {
  assert.equal(count(squatRep, t => 170 - wave(0, 20, 3)(t), 12), 0);
});
test('recorrido completo visto en ángulo (165°→118°, no llega a 110°): cuenta con umbrales relativos', () => {
  assert.equal(count(squatRep, t => 165 - wave(0, 47, 3)(t), 12), 4);
});
test('picos sueltos del detector (un fotograma) no suman repeticiones', () => {
  const f = t => { const i = Math.round(t * 30); return i % 17 === 0 ? 60 : 168; };
  assert.equal(count(squatRep, f, 12), 0);
});
test('señal caótica (detector perdido): no cuenta con umbrales relativos', () => {
  let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  assert.ok(count(squatRep, () => 60 + r() * 70, 12) <= 1);
});
test('medida adaptativa (encogimiento de hombros): cuenta ciclos y no cuenta quieto', () => {
  const rep = { measure:() => null, effort:'low', adaptive:true, minRange:0.06 };
  assert.equal(count(rep, t => 0.40 - wave(0, 0.08, 2)(t), 12), 6);
  assert.equal(count(rep, () => 0.40 + (Math.random() - 0.5) * 0.01, 12), 0);
});
test('todo ejercicio por repeticiones tiene contador automático', () => {
  const manual = EXERCISES.filter(e => e.type !== 'hold' && e.rep && e.rep.effortThresh === 0 && e.rep.resetThresh === 999).map(e => e.id);
  assert.deepEqual(manual, []);
});
