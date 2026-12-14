// Aviso de privacidad: a quién se le pide aceptar la versión vigente
import test from 'node:test';
import assert from 'node:assert/strict';
import { needsPrivacy, acceptance, PRIVACY_VERSION, PRIVACY_CHANGES } from '../js/privacy.js';

test('se pide a quien aceptó una versión anterior o ya completó el cuestionario', () => {
  assert.equal(needsPrivacy({ intakeStatus: 'completo', privacyVersion: '2026-12-03', privacyAcceptedAt: 1 }), true);
  assert.equal(needsPrivacy({ intakeStatus: 'completo' }), true, 'cuestionario completo antes de que se guardara la versión');
  assert.equal(needsPrivacy({ intakeStatus: 'completo', privacyVersion: PRIVACY_VERSION, privacyAcceptedAt: 1 }), false);
  assert.equal(needsPrivacy({ intakeStatus: 'en_progreso' }), false, 'la acepta al terminar el cuestionario');
  assert.equal(needsPrivacy({}), false);
  assert.equal(needsPrivacy(null), false);
  const a = acceptance();
  assert.equal(a.privacyVersion, PRIVACY_VERSION);
  assert.ok(Date.now() - a.privacyAcceptedAt < 1000);
  assert.ok(PRIVACY_CHANGES.length >= 3);
});
