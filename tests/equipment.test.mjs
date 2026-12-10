// Equipo combinado: los ejercicios que necesitan dos cosas a la vez (mancuernas + banco, barra + rack…)
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, getExercise, capsFromDetail, usableWith, loadTags, buildGuidedPlan } from '../js/exercises.js';

const caps = ids => capsFromDetail(new Set(['bodyweight', ...ids]));

test('cada equipo da solo lo suyo: banco ≠ barra, barra de dominadas ≠ barra olímpica, rack ≠ barra', () => {
  assert.deepEqual([...caps(['bench'])].sort(), ['bench', 'bodyweight']);
  assert.ok(!caps(['pullup_bar']).has('bar'));
  assert.ok(!caps(['squat_rack']).has('bar'));
  assert.ok(!caps(['barbell']).has('dumbbell'));
});

test('combinaciones: press con mancuernas pide banco; sentadilla trasera, barra y rack; front squat, rack o mancuernas', () => {
  const pm = getExercise('press_mancuernas');
  assert.ok(!usableWith(pm, caps(['dumbbells'])));
  assert.ok(usableWith(pm, caps(['dumbbells', 'bench'])));
  const bt = getExercise('sentadilla_trasera');
  assert.ok(!usableWith(bt, caps(['barbell'])) && !usableWith(bt, caps(['squat_rack'])));
  assert.ok(usableWith(bt, caps(['barbell', 'squat_rack'])));
  const fs = getExercise('front_squat');
  assert.ok(usableWith(fs, caps(['dumbbells'])) && !usableWith(fs, caps(['barbell'])));
  assert.ok(!usableWith(getExercise('pullup'), caps(['barbell'])) && usableWith(getExercise('pullup'), caps(['pullup_bar'])));
  assert.ok(usableWith(getExercise('hip_thrust'), caps([])), 'hip thrust también con peso corporal');
  assert.deepEqual(loadTags(getExercise('bench')), ['bar', 'dumbbell']);
});

test('todas las etiquetas del catálogo existen en algún equipo', () => {
  const known = new Set(['bodyweight']);
  for(const id of ['yoga_mat','dumbbells','kettlebell','bands','trx','bench','squat_rack','barbell','hex_bar','plates','pullup_bar','landmine','multigym','cable_station','smith','leg_press','gym_machines','dip_station','hyper_bench','ab_wheel','plyo_box','treadmill','bike','elliptical','rower'])
    capsFromDetail(new Set([id])).forEach(c => known.add(c));
  const unknown = new Set();
  for(const e of EXERCISES) for(const a of e.equipment || []) for(const k of a.split('+')) if(!known.has(k)) unknown.add(`${e.id}:${k}`);
  assert.deepEqual([...unknown], []);
});

test('el plan con mancuernas sin banco no pide banco; con barra sin rack, nada de rack', () => {
  for(const [ids, bad] of [[['dumbbells'], 'bench'], [['barbell', 'plates', 'bench'], 'rack']]){
    const c = caps(ids);
    for(const g of ['upper', 'lower', 'full']) for(let rot = 0; rot < 4; rot++){
      const p = buildGuidedPlan(g, c, 60, { level: 'avanzado', goal: 'progreso', rot });
      for(const s of p.steps){ const e = getExercise(s.id); assert.ok(usableWith(e, c), `${g}/${rot}: ${s.id} necesita ${e.equipment.join(' o ')}`); }
    }
    assert.ok(!EXERCISES.some(e => usableWith(e, c) && e.equipment.every(a => a.includes(bad))), bad);
  }
});
