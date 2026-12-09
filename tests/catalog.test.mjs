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
