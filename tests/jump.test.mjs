// Salto en vivo (js/jumplive.js): con datos sintéticos de vuelo conocido, la altura debe salir con < 1 cm de error.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JumpTracker } from '../js/jumplive.js';

const G = 9.81;
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());

// Persona de 1,75 m de pie y quieta, contramovimiento y vuelo de T s; ruido del detector ~2 mm
function simulate(T, fps, noise = 0.002){
  const m = 1.75 / 0.7, feet0 = 0.85, nose0 = feet0 - 0.92 * 0.7, hip0 = feet0 - 0.53 / m;
  const v = G * T / 2, tStand = 1.3, tCM = 0.45, tPush = 0.25, tLand = 0.4;
  const pos = t => {
    if(t < tStand) return [0, 0];
    let u = t - tStand;
    if(u < tCM) return [-0.25 * Math.sin(Math.PI / 2 * u / tCM), 0];
    u -= tCM; if(u < tPush) return [-0.25 + 0.35 * (u / tPush), 0];
    u -= tPush; if(u < T){ const y = v * u - G * u * u / 2; return [0.10 + y, y]; }
    u -= T; if(u < tLand) return [0.10 - 0.3 * Math.sin(Math.PI * u / tLand), 0];
    return [0, 0];
  };
  let res = null; const tr = new JumpTracker({ statureCm:175, onJump:r => res = r });
  for(let k = 0; k < 4 * fps; k++){
    const t = k / fps + (rnd() - 0.5) * 0.004, [hu, rise] = pos(t);
    const lm = Array.from({ length:33 }, () => ({ x:0.5, y:0.5, visibility:0.99 })), n = () => gauss() * noise;
    lm[0].y = nose0 - hu / m + n();
    lm[23].y = lm[24].y = hip0 - hu / m + n();
    for(const i of [29, 30, 31, 32]) lm[i].y = feet0 - rise / m + n();
    lm[27].y = lm[28].y = feet0 - 0.05 / m - rise / m + n();
    tr.push(t * 1000, lm);
  }
  return res;
}

for(const fps of [30, 60]) for(const T of [0.4, 0.5, 0.6]){
  test(`salto de ${T}s de vuelo a ${fps} fps`, () => {
    const truth = G * T * T / 8 * 100;
    for(let i = 0; i < 10; i++){
      const r = simulate(T, fps);
      assert.ok(r, 'el salto debe detectarse');
      assert.ok(Math.abs(r.heightCm - truth) < 1, `altura ${r.heightCm} cm frente a ${truth.toFixed(1)} cm`);
      assert.ok(r.tOn > r.tOff, 'aterrizaje después del despegue');
    }
  });
}
