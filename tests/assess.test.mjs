// Valoración: baterías, pruebas sin baremo (WOD de referencia) y comparación con la marca anterior.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TESTS, BATTERIES, suggestBattery, rateTest, display, trend, cautionsFor } from '../js/assess.js';

const ctx = { age: 32, sex: 'M' };

test('baterías: todas sus pruebas existen; CrossFit y HYROX van a la batería mixta', () => {
  for(const [k, b] of Object.entries(BATTERIES)) for(const id of b.tests) assert.ok(TESTS[id], `${k}: ${id}`);
  assert.ok(BATTERIES.salud.tests.includes('bird_dog') && BATTERIES.rendimiento.tests.includes('bird_dog'));
  assert.equal(suggestBattery({ age: 30, family: 'mixto' }), 'mixto');
  assert.equal(suggestBattery({ age: 70, family: 'mixto' }), 'mayor');     // la edad manda
  assert.equal(suggestBattery({ age: 30, objective: 'fuerza' }), 'rendimiento');
});

test('WOD de referencia: sin baremo, se comparan con la marca anterior y la misma variante', () => {
  const r = rateTest('fran_mod', { v: 385, variant: '11kg' }, ctx);
  assert.equal(r.level, null);
  assert.match(r.ref, /Sin baremo/);
  assert.equal(display('fran_mod', { v: 385, variant: '11kg' }), '6:25 min · unos 11 kg en total');
  assert.equal(trend('fran_mod', { v: 300, variant: '11kg' }, { v: 385, variant: '11kg' }, ctx), 'mejora');   // menos es mejor
  assert.equal(trend('cindy_mod', { v: 8, variant: 'pies' }, { v: 10, variant: 'pies' }, ctx), 'baja');      // más es mejor
  assert.equal(trend('fran_mod', { v: 300, variant: 'mas' }, { v: 385, variant: '11kg' }, ctx), 'otra');
  assert.equal(trend('pushups', { v: 30 }, { v: 12 }, ctx), 'mejora');                                       // con baremo: por nivel
  assert.equal(display('plank', { v: 90 }), '90 s');                                                         // el resto no cambia
});

test('precauciones: los WOD se saltan con cardiopatía, embarazo, adulto mayor o PAR-Q positivo', () => {
  for(const id of ['cindy_mod', 'fran_mod']){
    for(const pops of [['cardiopatia'], ['embarazo'], ['adulto_mayor']])
      assert.ok(cautionsFor(id, { pops }).some(c => c.skip), `${id} ${pops}`);
    assert.ok(cautionsFor(id, { pops: [], parqClear: false }).some(c => c.skip));
    assert.ok(!cautionsFor(id, { pops: ['hipertension'] }).some(c => c.skip), 'hipertensión: aviso, no exclusión');
  }
  assert.equal(rateTest('bird_dog', { opt: 'pierde' }, ctx).level, 2);
});
