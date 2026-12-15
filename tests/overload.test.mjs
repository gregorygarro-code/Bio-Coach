// Semana de sobrecarga planificada (v108): la 1.ª semana de progreso es la referencia; la siguiente suma un 10 % de series
// por músculo (mín. 1) sin pasar del máximo ni del tiempo; el escalón de los ejercicios es fijo en el bloque; una semana
// desajustada (o ya publicada) se equilibra sola sin tocar las sesiones pasadas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cascade } from '../js/cascade.js';
import { buildProposal, weekPlan, planWeekSessions } from '../js/proposal.js';
import { musclesOf, volumeOf, weekGoal, weekOff, MUSCLES } from '../js/volume.js';
import { blockTier, LEVEL_TIER } from '../js/exercises.js';

const HOME = ['yoga_mat', 'dumbbells', 'bands'];
const GYM = ['dumbbells', 'barbell', 'plates', 'squat_rack', 'bench', 'pullup_bar', 'cable_station', 'leg_press', 'gym_machines', 'smith', 'dip_station', 'multigym', 'yoga_mat', 'bands', 'kettlebell'];
const build = (cp, opts = {}) => {
  const C = cascade({ cp, date: '2026-12-14' });
  return buildProposal({ ...C.program, block: C.block && C.block.type }, { start: '2026-12-14', weeks: 4, ...opts });
};
const week = (p, w) => p.sessions.filter(s => s.week === w);
const CASES = [];
let seed = 3; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; const pick = a => a[Math.floor(rnd() * a.length)];
for(let i = 0; i < 60; i++) CASES.push({ age: pick([24, 33, 47]), sex: pick(['F', 'M']), level: pick(['principiante', 'intermedio', 'avanzado']),
  objective: pick(['salud', 'estetica', 'hipertrofia', 'fuerza', 'perdida_grasa']), daysPerWeek: pick([2, 3, 4, 5]), minutes: pick([45, 60, 75]), equipment: pick([HOME, GYM]) });

test('secundario canónico: las variantes de un mismo empuje o tracción cuentan los mismos músculos', () => {
  for(const id of ['bench', 'press_banca_smith', 'press_mancuernas', 'press_pecho_maquina', 'press_inclinado_mancuernas'])
    assert.deepEqual(musclesOf(id), [{ m: 'Pectoral', w: 1 }, { m: 'Tríceps', w: 0.5 }], id);
  assert.deepEqual(musclesOf('remo_barra_prono'), [{ m: 'Espalda', w: 1 }, { m: 'Bíceps', w: 0.5 }]);
  assert.deepEqual(musclesOf('landmine_press'), [{ m: 'Deltoides', w: 1 }, { m: 'Tríceps', w: 0.5 }]);
});

test('objetivo por semana: referencia, +10 % (mín. 1) por semana de sobrecarga y nunca por encima del máximo', () => {
  const T = { muscles: Object.fromEntries(MUSCLES.map(m => [m, { min: 8, max: 14 }])) };
  const ref = Object.fromEntries(MUSCLES.map((m, i) => [m, [0, 1, 6, 10, 13, 14, 16, 12, 9][i]]));
  assert.deepEqual(weekGoal(ref, T, 'progreso', 0), ref);
  const g = weekGoal(ref, T, 'progreso', 1);
  assert.deepEqual(MUSCLES.map(m => g[m]), [0, 1, 7, 11, 14, 14, 16, 13, 10]);   // sin trabajo no sube; 13 → 14 (tope); 16 ya venía alto
  assert.equal(weekGoal(ref, T, 'descarga', 1), null);
  assert.equal(weekGoal(ref, T, 'base', 0), null);
});

test('la semana 3 sube de forma repartida: ±1 serie de su plan, sin pasar del máximo ni del tiempo', () => {
  let weeks = 0, raised = 0;
  for(const cp of CASES){
    const p = build(cp); if(p.method === 'clase') continue;
    const T = p.volume.targets.muscles, w2 = week(p, 2), w3 = week(p, 3);
    if(w3[0].phase !== 'progreso' || w2[0].phase !== 'progreso') continue;
    weeks++;
    const v2 = volumeOf(w2), v3 = volumeOf(w3), tag = JSON.stringify(cp);
    for(const m of MUSCLES){
      if(v3[m].sets > T[m].max) assert.ok(v2[m].sets > T[m].max, `${m} pasa del máximo en S3 · ${tag}`);
      assert.ok(v3[m].sets - v2[m].sets <= 2.5, `${m} salta ${v2[m].sets} → ${v3[m].sets} · ${tag}`);
      assert.ok(v3[m].sets >= v2[m].sets - 1, `${m} baja ${v2[m].sets} → ${v3[m].sets} en la sobrecarga · ${tag}`);
    }
    for(const s of w3) assert.ok(!s.estMin || s.estMin <= p.minutes * 1.12, `S3 ${s.estMin} min de ${p.minutes} · ${tag}`);
    // Las dos semanas cumplen su plan y la sobrecarga, si la hay, se llama así
    for(const ss of [w2, w3]) assert.ok(weekOff(ss, weekPlan(p, ss).goal).length <= 1, `semana ${ss[0].week} fuera de plan · ${tag}`);
    const up = MUSCLES.some(m => v3[m].sets > v2[m].sets);
    if(up) raised++;
    assert.equal(w3[0].phaseLabel, up ? 'Sobrecarga' : 'Progreso', tag);
  }
  assert.ok(weeks >= 40 && raised / weeks > 0.8, `${raised} de ${weeks} semanas con sobrecarga`);
});

test('escalón de los ejercicios: fijo en todo el bloque (también la descarga) y +1 por bloque aprobado', () => {
  const cp = { age: 30, sex: 'F', level: 'intermedio', objective: 'hipertrofia', daysPerWeek: 3, minutes: 60, equipment: GYM };
  const a = build(cp), b = build(cp, { tierStep: 1 }), c = build(cp, { tierStep: 9 });
  assert.deepEqual([...new Set(a.sessions.map(s => s.tier))], [LEVEL_TIER.intermedio.base]);
  assert.deepEqual([...new Set(b.sessions.map(s => s.tier))], [LEVEL_TIER.intermedio.base + 1]);
  assert.deepEqual([...new Set(c.sessions.map(s => s.tier))], [LEVEL_TIER.intermedio.max]);
  assert.equal(blockTier('principiante', 5), LEVEL_TIER.principiante.max);
  assert.equal(b.tierStep, 1);
});

test('equilibrar una semana desajustada la devuelve a su plan sin tocar las sesiones bloqueadas (ya hechas)', () => {
  const cp = { age: 31, sex: 'F', level: 'intermedio', objective: 'estetica', daysPerWeek: 3, minutes: 60, equipment: GYM };
  const p = build(cp), ss = structuredClone(week(p, 3));
  // Desajuste como el de una propuesta antigua: el tren inferior con series de más y el superior con de menos
  for(const s of ss) for(const st of s.steps) if(st.phase === 'main' && st.mode !== 'hold'){
    const m = (musclesOf(st.id)[0] || {}).m;
    st.sets = ['Cuádriceps', 'Glúteo', 'Isquiosurales'].includes(m) ? 5 : 2;
  }
  const goal = weekPlan(p, ss).goal, before = weekOff(ss, goal).length, locked0 = JSON.stringify(ss[0].steps);
  assert.ok(before >= 3, `desajuste de partida: ${before}`);
  const r = planWeekSessions(p, ss, { locked: s => s === ss[0] });
  assert.equal(JSON.stringify(ss[0].steps), locked0, 'la sesión bloqueada no cambia');
  assert.ok(weekOff(ss, goal).length < before, `fuera de plan: ${before} → ${weekOff(ss, goal).length}`);
  assert.ok(r.log.length > 0 && r.log.every(x => Math.abs(x.d) === 1 && x.m));
  // Sin bloquear nada, la semana queda en su plan
  const ss2 = structuredClone(week(p, 3));
  for(const s of ss2) for(const st of s.steps) if(st.phase === 'main' && st.mode !== 'hold') st.sets = 3;
  planWeekSessions(p, ss2);
  assert.ok(weekOff(ss2, goal).length <= 1, JSON.stringify(weekOff(ss2, goal)));
});

test('propuestas anteriores (sin marca de sobrecarga): la 2.ª semana de progreso se planifica como sobrecarga', () => {
  const cp = { age: 31, sex: 'M', level: 'intermedio', objective: 'hipertrofia', daysPerWeek: 4, minutes: 60, equipment: GYM };
  const p = build(cp);
  p.sessions.forEach(s => { delete s.overload; });
  assert.equal(weekPlan(p, week(p, 2)).k, 0);
  assert.equal(weekPlan(p, week(p, 3)).k, 1);
  assert.equal(weekPlan(p, week(p, 4)), null);   // descarga
});
