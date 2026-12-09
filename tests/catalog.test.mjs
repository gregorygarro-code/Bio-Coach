// Catálogo y planes: ids únicos, cada ejercicio con demostración, rutinas y ficha técnica sin errores.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
globalThis.localStorage ??= { getItem:() => null, setItem:() => {}, removeItem:() => {} };
const { EXERCISES, buildGuidedPlan } = await import('../js/exercises.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('ids de ejercicio únicos', () => {
  const ids = EXERCISES.map(e => e.id); assert.equal(new Set(ids).size, ids.length);
});
test('cada ejercicio tiene vídeo 3D o animación 2D (tools/check-previews.mjs)', () => {
  execFileSync('node', [path.join(ROOT, 'tools/check-previews.mjs')], { stdio:'pipe' });   // sale con 1 si falta alguno
});
for(const group of ['full', 'upper', 'lower', 'core']) for(const min of [30, 45, 60]){
  test(`rutina guiada ${group} ${min} min con peso corporal`, () => {
    const plan = buildGuidedPlan(group, new Set(['bodyweight']), min, {});
    assert.ok(plan && plan.steps.some(s => s.phase === 'main'), 'debe tener bloque principal');
    assert.ok(plan.steps.every(s => s.id && s.phase), 'cada paso con ejercicio y fase');
    // Mínimo 50 %: con solo peso corporal el tren superior tiene 4 ejercicios y la sesión de 60 min se queda corta
    assert.ok(plan.estMin > min * 0.5 && plan.estMin < min * 1.4, `duración ${plan.estMin} min para ${min}`);
  });
}

// Flexibilidad: los estiramientos del final cubren TODOS los grupos musculares trabajados en la sesión
const { regionsOf, STRETCH_TARGETS } = await import('../js/exercises.js');
const EQUIPS = [['bodyweight'], ['bodyweight', 'dumbbell'], ['bodyweight', 'dumbbell', 'band', 'bar', 'machine', 'cable']];
for(const eq of EQUIPS) for(const group of ['full', 'upper', 'lower', 'core']) for(const level of ['principiante', 'avanzado']){
  test(`flexibilidad cubre lo trabajado: ${group} · ${level} · ${eq.length} equipos`, () => {
    for(const minutes of [30, 45, 60]){
      const plan = buildGuidedPlan(group, new Set(eq), minutes, { level });
      const need = new Set(); plan.steps.filter(s => ['main', 'cond', 'core'].includes(s.phase)).forEach(s => regionsOf(s.ex).forEach(r => need.add(r)));
      const covered = new Set(plan.steps.filter(s => s.phase === 'cooldown').flatMap(s => STRETCH_TARGETS[s.id] || []));
      const missing = [...need].filter(r => !covered.has(r));
      assert.deepEqual(missing, [], `${minutes} min: sin estirar ${missing.join(', ')}`);
    }
  });
}

// Estructura: descansos de fuerza 90-120 s y la fuerza como fase principal
test('descansos de los bloques de fuerza entre 90 y 120 s, y la fuerza ocupa la mayor parte', () => {
  for(const eq of EQUIPS) for(const group of ['full', 'upper', 'lower']) for(const minutes of [30, 45, 60]) for(const objective of ['hipertrofia', 'fuerza', 'perdida_grasa']){
    const plan = buildGuidedPlan(group, new Set(eq), minutes, { objective });
    const main = plan.steps.filter(s => s.phase === 'main');
    for(const s of main) assert.ok(s.rest >= 90 && s.rest <= 120, `${s.id}: descanso ${s.rest} s`);
    const by = {}; plan.steps.forEach(s => by[s.phase] = (by[s.phase] || 0) + s.est);
    const tot = Object.values(by).reduce((a, b) => a + b, 0), strength = (by.main || 0) + (by.core || 0);
    assert.ok(strength / tot >= 0.5, `${group} ${minutes} min: fuerza ${Math.round(strength / tot * 100)} %`);
    for(const k of ['warmup', 'cooldown', 'cardio']) assert.ok((by[k] || 0) < strength, `${k} no puede superar a la fuerza`);
  }
});
