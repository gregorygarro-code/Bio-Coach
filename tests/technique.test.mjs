// Monitor de técnica (js/biomech.js): postura correcta → sin alertas; espalda redondeada → alerta.
import test from 'node:test';
import assert from 'node:assert/strict';
let now = 0; globalThis.performance = { now:() => now };
const { TechniqueMonitor } = await import('../js/biomech.js');

// Figura de perfil (mira a +x) en bisagra: tronco inclinado `lean`°, cabeza en línea o caída `drop`°
function hinge(lean, drop = 0){
  const P = (x, y) => ({ x, y, visibility:0.99 });
  const lm = Array.from({ length:33 }, () => P(0.5, 0.5));
  const hip = [0.45, 0.55], rad = d => d * Math.PI / 180, L = 0.25;
  const sh = [hip[0] + L * Math.sin(rad(lean)), hip[1] - L * Math.cos(rad(lean))];
  const neckDir = rad(lean + drop), ear = [sh[0] + 0.08 * Math.sin(neckDir), sh[1] - 0.08 * Math.cos(neckDir)];
  for(const i of [11, 12]) lm[i] = P(sh[0] + (i === 11 ? 0.005 : -0.005), sh[1]);
  for(const i of [23, 24]) lm[i] = P(hip[0] + (i === 23 ? 0.005 : -0.005), hip[1]);
  for(const i of [25, 26]) lm[i] = P(0.47, 0.70); for(const i of [27, 28]) lm[i] = P(0.46, 0.85);
  for(const i of [29, 30]) lm[i] = P(0.43, 0.87); for(const i of [31, 32]) lm[i] = P(0.52, 0.87);
  lm[7] = lm[8] = P(ear[0], ear[1]); lm[0] = P(ear[0] + 0.03, ear[1] + 0.01);
  for(const i of [13, 14]) lm[i] = P(sh[0] + 0.02, sh[1] + 0.12); for(const i of [15, 16]) lm[i] = P(sh[0] + 0.03, sh[1] + 0.24);
  return lm;
}
const run = (ex, frames) => { now = 0; const m = new TechniqueMonitor(ex); let out = [];
  frames.forEach((lm, i) => { now = i * 33; out = m.observe(lm, { phase:'effort', reps:0, roms:[] }); }); return out.map(a => a.msg); };

test('peso muerto rumano con espalda neutra: sin alertas', () => {
  const ex = { id:'rdl', name:'Peso muerto rumano' };
  assert.deepEqual(run(ex, Array.from({ length:60 }, (_, i) => hinge(20 + i % 30))), []);
});
test('peso muerto rumano con la espalda alta redondeada: alerta de columna', () => {
  const ex = { id:'rdl', name:'Peso muerto rumano' };
  const msgs = run(ex, Array.from({ length:30 }, () => hinge(50, 85)));
  assert.ok(msgs.some(m => /Espalda redondeada|espalda recta/.test(m)), msgs.join(' | '));
});
test('una alerta de un solo fotograma no se muestra', () => {
  const ex = { id:'rdl', name:'Peso muerto rumano' };
  const frames = Array.from({ length:30 }, (_, i) => hinge(50, i === 15 ? 85 : 0));
  assert.deepEqual(run(ex, frames), []);
});
