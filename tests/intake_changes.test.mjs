// Cambios del cuestionario entre coach y cliente: solo lo que de verdad cambió
import test from 'node:test';
import assert from 'node:assert/strict';
import { intakeChanges } from '../js/intake.js';

test('cambios del cuestionario: detecta lo cambiado y marca si afecta al programa', () => {
  const a = { agenda: { daysPerWeek: '3', minutes: '60' }, salud: { injuryZones: ['rodilla'] }, mentalidad: { drivers: ['salud', 'ejemplo'] } };
  const b = { agenda: { daysPerWeek: '4', minutes: '60' }, salud: { injuryZones: ['rodilla', 'hombro'] }, mentalidad: { drivers: ['ejemplo', 'salud'] }, cierre: { consent: false } };
  const ch = intakeChanges(a, b);
  assert.deepEqual(ch.map(c => c.label).sort(), ['Zonas con lesión o molestia (actual o pasada)', '¿Cuántos días por semana quieres entrenar?'].sort());
  assert.ok(ch.every(c => c.prog), 'agenda y salud afectan al programa');
  assert.equal(ch.find(c => /días/.test(c.label)).before, '3');
});

test('mismo cuestionario (otro orden en respuestas múltiples, casillas sin marcar) → sin cambios', () => {
  assert.deepEqual(intakeChanges({ gustos: { likes: ['hiit', 'fuerza'] } }, { gustos: { likes: ['fuerza', 'hiit'] }, cierre: { consent: false } }), []);
});
