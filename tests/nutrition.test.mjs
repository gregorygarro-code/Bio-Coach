// Nutrición alineada con el módulo «Nutrición y suplementación deportiva» (IPT 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { nutritionPlan, phaseAdj, defaultProtein, defaultFat, creatinePlan, PHASES, STRATEGIES } from '../js/coach_calc.js';

const base = { sex: 'M', age: 24, weightKg: 76, heightCm: 178, activity: 'moderado', minutes: 60 };
const plan = (o = {}) => nutritionPlan({ ...base, ...o });

test('fases: ritmos del módulo (−0,5 / −1 % por semana, +1 % al mes, minicut −750 kcal)', () => {
  assert.ok(Math.abs(plan({ phase: 'definicion' }).pctWeek + 0.5) <= 0.1);
  assert.ok(Math.abs(plan({ phase: 'definicion_fuerte' }).pctWeek + 1) <= 0.1);
  const v = plan({ phase: 'volumen' });
  assert.ok(Math.abs(v.pctWeek * 4.35 - 1) <= 0.2, `${v.pctWeek} %/semana`);
  const m = plan({ phase: 'minicut' });
  assert.ok(Math.abs(m.tdee - m.kcal - 750) <= 10);
  assert.equal(phaseAdj('mantenimiento', 76, 2700), 0);
  assert.equal(plan({ phase: 'definicion', adj: -0.1 }).adj, -0.1, 'el ajuste manual manda');
});

test('proteína y grasas por fase; vegana +0,2 g/kg', () => {
  assert.ok(defaultProtein('volumen') >= 1.6 && defaultProtein('volumen') <= 2.2);
  assert.ok(defaultProtein('recomposicion') >= 1.2 && defaultProtein('recomposicion') <= 2.2);
  assert.ok(defaultProtein('definicion') >= 2.4 && defaultProtein('definicion_fuerte') <= 3 && defaultProtein('definicion_fuerte') > defaultProtein('definicion'));
  assert.equal(defaultProtein('minicut'), 3);
  assert.equal(defaultProtein('volumen', { vegan: true }), 2.2);
  assert.equal(plan({ phase: 'volumen', vegan: true }).protPerKg, 2.2);
  assert.equal(defaultFat('volumen'), 1);
  for(const ph of ['mantenimiento', 'volumen', 'recomposicion', 'definicion']){
    const r = plan({ phase: ph });
    assert.ok(r.pct.fat >= 20, `${ph}: grasas ${r.pct.fat} %`);
  }
});

test('agua 40 ml/kg + 500 ml antes + 200 ml cada 15 min; efecto térmico del reparto', () => {
  const r = plan({ phase: 'mantenimiento', minutes: 60 });
  assert.equal(r.waterRestMl, 3050);                       // 76 × 40 = 3040 → redondeo a 50 ml
  assert.equal(r.waterMl, 3050 + 500 + 4 * 200);
  assert.equal(r.tef, Math.round(r.carbs * 4 * 0.07 + r.protein * 4 * 0.27 + r.fat * 9 * 0.025));
});

test('estrategias: cetogénica < 50 g de carbohidratos; refeed en déficit; avisos de ritmo', () => {
  assert.deepEqual(Object.keys(STRATEGIES), ['flexible', 'real', 'ayuno', 'cetogenica']);
  const k = plan({ phase: 'definicion', strategy: 'cetogenica' });
  assert.ok(k.carbs <= 50 && k.pct.fat >= 50, JSON.stringify(k.pct));
  assert.ok(k.warnings.some(w => /esfuerzos muy intensos/.test(w)));
  const rf = plan({ phase: 'definicion', refeed: true });
  assert.ok(rf.refeed && rf.refeed.kcal > rf.kcal && rf.refeed.carbs > rf.carbs);
  assert.equal(plan({ phase: 'volumen', refeed: true }).refeed, null, 'sin déficit no hay refeed');
  assert.ok(plan({ phase: 'definicion', adj: -0.4 }).warnings.some(w => /0,5-1 %/.test(w)));
  assert.ok(plan({ phase: 'volumen', adj: 0.2 }).warnings.some(w => /~1 %/.test(w)));
  assert.ok(plan({ phase: 'recomposicion', adj: -0.25 }).warnings.some(w => /500 kcal/.test(w)));
  assert.ok(plan({ phase: 'minicut' }).warnings.some(w => /2-3 semanas/.test(w)));
});

test('creatina: carga 0,25-0,35 g/kg y mantenimiento 0,07-0,1 g/kg', () => {
  assert.match(creatinePlan(76, 'carga').text, /19-27 g\/día.*5-8 g\/día/);
  assert.match(creatinePlan(76).text, /5-8 g\/día/);
  assert.ok(plan({ phase: 'mantenimiento', creatine: 'carga', populations: ['adolescente'] }).warnings.some(w => /Creatina/.test(w)));
  assert.ok(Object.values(PHASES).every(p => p.prot >= 1.2 && p.prot <= 3));
});
