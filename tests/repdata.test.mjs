// Datos por repetición (v109): fases, recorrido, pérdida de velocidad, fallos, nota y lectura para coach y cliente.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RepRecorder, concentricFirst, parseTempo, mergeSummaries, sessionTech, clientTakeaways, techAnalysis, rirCheck, VL_BAND } from '../js/repdata.js';
import { getExercise } from '../js/exercises.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} ≈ ${b} ±${tol}`);
// Serie sintética a 30 fps. Cada repetición: [ida, pausa en esfuerzo, vuelta, pausa en inicio] en segundos.
// Simula el contador: entra en «esfuerzo» al pasar el 30 % del recorrido y cuenta al volver por debajo del 30 %.
function run(ex, reps, { lo = 80, hi = 170, alerts = () => [], noise = null, tempo = null, rir = null } = {}){
  const rec = new RepRecorder(ex, { tempo, rir });
  const low = ex.rep.effort !== 'high', start = low ? hi : lo, end = low ? lo : hi;
  let t = 0, phase = 'reset', n = 0, cur = 0;   // cur: repetición en curso (para atribuir los avisos)
  const thE = start + 0.6 * (end - start), thR = start + 0.3 * (end - start);
  const beyond = (v, th) => low ? v < th : v > th;
  const push = (v, k) => {
    if(phase === 'reset' && beyond(v, thE)) phase = 'effort';
    else if(phase === 'effort' && !beyond(v, thR)){ phase = 'reset'; n++; }
    rec.frame(t, noise ? noise(v, t) : v, phase, n, alerts(cur, t)); t += 1000 / 30;
  };
  for(let i = 0; i < 12; i++) push(start);
  reps.forEach(([d1, pE, d2, pR, depth = 1]) => {
    const f = s => Math.max(1, Math.round(s * 30)), stop = start + (end - start) * depth;
    cur++;
    for(let k = 1; k <= f(d1); k++) push(start + (stop - start) * k / f(d1));
    for(let k = 0; k < f(pE); k++) push(stop);
    for(let k = 1; k <= f(d2); k++) push(stop + (start - stop) * k / f(d2));
    for(let k = 0; k < f(pR); k++) push(start);
  });
  return { rec, q: rec.summary(), counted: n };
}
const SQUAT = getExercise('sentadilla_copa'), CURL = getExercise('curl');

test('qué fase es concéntrica: la que va hacia la posición contraída', () => {
  for(const id of ['curl', 'remo_una_mano', 'pullup', 'jalon_pecho', 'ohp', 'hip_thrust', 'calf_raise_prehab', 'extension_cuadriceps', 'curl_femoral', 'lateral', 'crunch', 'triceps_polea'])
    assert.equal(concentricFirst(getExercise(id)), true, id);
  for(const id of ['sentadilla_copa', 'lunge', 'rdl', 'buenos_dias', 'pushup', 'bench', 'press_mancuernas', 'fondos_paralelas', 'prensa_piernas', 'sentadilla_hack', 'extension_tras_nuca'])
    assert.equal(concentricFirst(getExercise(id)), false, id);
  assert.deepEqual(parseTempo('Cadencia 3-1-1-0'), { ecc: 3, pStretch: 1, con: 1, pTop: 0 });
  assert.equal(parseTempo('rápido'), null);
});

test('sentadilla: bajada (excéntrica) y subida (concéntrica) medidas entre el 10 % y el 90 % del recorrido', () => {
  const { q, counted } = run(SQUAT, Array(6).fill([2, 0.5, 1, 0.6]));
  assert.equal(q.n, counted); assert.equal(q.n, 6);
  assert.equal(q.con1, false);
  near(q.ecc, 1.6, 0.15, 'bajada'); near(q.con, 0.8, 0.15, 'subida');
  near(q.ps, 0.5 + 0.2 + 0.1, 0.2, 'pausa abajo (estirado)');
  near(q.rom, 90, 2, 'recorrido');
  assert.equal(q.vl, 0); assert.equal(q.score, 100); assert.deepEqual(q.faults, {});
});

test('curl: la ida es la concéntrica; la pérdida de velocidad sigue a la fatiga', () => {
  // Subidas cada vez más lentas: 0,8 · 0,9 · 1,0 · 1,1 · 1,2 · 1,3 s
  const reps = [0.8, 0.9, 1.0, 1.1, 1.2, 1.3].map(c => [c, 0.3, 1.5, 0.5]);
  const { q } = run(CURL, reps, { lo: 40, hi: 160 });
  assert.equal(q.con1, true);
  const exp = 1 - ((1 / 1.2 + 1 / 1.3) / 2) / ((1 / 0.9 + 1 / 1.0) / 2);   // 2 últimas frente a 2.ª y 3.ª
  near(q.vl, exp, 0.04, 'pérdida de velocidad');
  assert.equal(VL_BAND(q.vl), 'alta');   // 24 %
});

test('lados alternos y primera repetición irregular no fingen fatiga; la señal con saltos no da velocidad', () => {
  const alt = run(SQUAT, [[0.6, 0.4, 0.4, 0.5], ...Array(4).fill([[2, 0.5, 1, 0.6], [2.2, 0.5, 1.4, 0.6]]).flat()]);
  assert.equal(alt.q.vl, 0, 'alternas A/B y 1.ª distinta');
  const rough = run(SQUAT, Array(6).fill([2, 0.5, 1, 0.6]), { noise: (v, t) => v + (Math.floor(t / 100) % 3 === 1 ? 25 : 0) });
  assert.equal(rough.q.vl, null);
  assert.ok(rough.q.rough >= 2);
});

test('nota transparente: fallos de técnica, recorrido corto y bajada rápida frente a la cadencia pedida', () => {
  // Rodillas hacia dentro en las repeticiones 4 y 5; la 6.ª, a dos tercios del recorrido (sigue contando)
  const reps = [...Array(5).fill([2, 0.5, 1, 0.6]), [1.4, 0.3, 0.7, 0.6, 0.7]];
  const { q } = run(SQUAT, reps, { alerts: n => (n === 4 || n === 5) ? [{ zone: 'rodilla', level: 'warn' }] : [] });
  assert.equal(q.faults.rodilla, 2);
  assert.deepEqual(q.reps.map(r => r.s).slice(0, 5), [100, 100, 100, 90, 90]);
  assert.equal(q.reps.length, 6);
  assert.ok(q.reps[5].r < 70 && q.reps[5].why.includes('rango') && q.reps[5].s === 75, JSON.stringify(q.reps[5]));
  // Misma serie con cadencia 3-1-1-0: bajar en 1,6 s (< 60 % de 3 s) resta por cadencia
  const t = run(SQUAT, Array(5).fill([2, 0.5, 1, 0.6]), { tempo: '3-1-1-0' });
  assert.ok(t.q.reps.every(r => r.why.includes('cadencia')) && t.q.score === 90);
  assert.equal(t.q.okEcc, 0);
});

test('series unilaterales, resumen de sesión y lectura para el cliente', () => {
  const a = run(SQUAT, Array(5).fill([2, 0.5, 1, 0.6])).q, b = run(SQUAT, Array(5).fill([1.4, 0.5, 1, 0.6]), { alerts: n => n <= 3 ? [{ zone: 'rodilla', level: 'warn' }] : [] }).q;
  const m = mergeSummaries(a, b);
  assert.equal(m.n, 10); assert.equal(m.faults.rodilla, 3); assert.equal(m.sides, 2);
  const entries = [
    { exerciseId: 'sentadilla_copa', name: 'Sentadilla goblet', reps: 10, q: m },
    { exerciseId: 'curl', name: 'Curl', reps: 10, q: run(CURL, Array(6).fill([1, 0.3, 1.5, 0.5]), { lo: 40, hi: 160 }).q },
    { exerciseId: 'curl', name: 'Curl', reps: 8, q: { n: 0, quality: 1 } },
  ];
  const T = sessionTech(entries);
  assert.equal(T.length, 2);
  assert.equal(T.find(x => x.id === 'sentadilla_copa').faults.rodilla, 3);
  assert.equal(T.find(x => x.id === 'curl').sets.length, 1, 'las series sin datos no cuentan');
  const k = clientTakeaways(T);
  assert.match(k.good, /^Curl: técnica muy constante \(100\/100\)/);
  assert.match(k.next, /^Sentadilla goblet: rodillas en la línea de los pies/);
});

test('análisis del coach: técnica que baja, más cerca del fallo de lo pedido y cadencia', () => {
  const set = (s, vl, r = 8) => ({ r, s, c: 0.8, e: 0.9, vl });
  const day = (score, vl) => ({ sessions: [{ phase: 'progreso', tech: [{ id: 'sentadilla_copa', name: 'Sentadilla goblet', score, ecc: 0.9, vl,
    faults: { rodilla: 3 }, tempo: { ecc: 3, pStretch: 1, con: 1, pTop: 0 }, rir: '2-3', sets: [set(score, vl), set(score, vl)] }] }] });
  const A = techAnalysis({ '2026-12-01': day(92, 0.12), '2026-12-03': day(88, 0.32), '2026-12-05': day(74, 0.35) });
  const r = A.rows[0];
  assert.equal(r.n, 3); assert.equal(r.trend, -18); assert.equal(r.flags.cerca, 4); assert.equal(r.top.z, 'rodilla');
  const txt = A.alerts.map(a => a.text).join(' | ');
  assert.match(txt, /la técnica bajó de 92 a 74/);
  assert.match(txt, /Más cerca del fallo de lo previsto en Sentadilla goblet/);
  assert.match(txt, /Baja más rápido de lo pedido en Sentadilla goblet \(~0,9 s de 3 s\)/);
  assert.match(txt, /aviso de rodillas en 9 repeticiones/);
  assert.equal(A.sessions[0].date, '2026-12-05', 'más reciente primero');
  assert.equal(rirCheck({ vl: 0.05, r: 8 }, '0-1'), 'lejos');
  assert.equal(rirCheck({ vl: 0.05, r: 8 }, null), null);
});
