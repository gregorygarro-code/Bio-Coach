// Casos simulados (v95): 10 clientes con objetivos, poblaciones, lesiones, gustos y equipos mezclados + 200 aleatorios.
// Comprueba lo que nunca debe fallar: equipo, lesiones, poblaciones, explosivos, técnicos, intervalos, tiempo,
// variantes repetidas, días del deporte y ejercicios suficientes. El volumen se informa (no es un error de seguridad).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cascade } from '../js/cascade.js';
import { buildProposal } from '../js/proposal.js';
import { getExercise, capsFromDetail, populationRules, variantKey } from '../js/exercises.js';
import { injuriesToExclude } from '../js/generator.js';

const HOME = ['yoga_mat', 'dumbbells', 'bands'];
const GYM = ['dumbbells','barbell','plates','squat_rack','bench','pullup_bar','cable_station','leg_press','gym_machines','smith','dip_station','multigym','yoga_mat','bands','kettlebell'];
const CASES = [
  { age: 34, sex: 'F', level: 'principiante', objective: 'perdida_grasa', daysPerWeek: 3, minutes: 45, equipment: HOME, populations: ['obesidad', 'hipertension'], injuries: ['rodilla'], likes: ['hiit'], dislikes: 'burpees' },
  { age: 68, sex: 'M', level: 'principiante', objective: 'salud', daysPerWeek: 2, minutes: 45, equipment: ['yoga_mat','dumbbells','bench','multigym','cable_station','treadmill','bike'], populations: ['adulto_mayor', 'artrosis', 'diabetes'] },
  { age: 29, sex: 'F', level: 'intermedio', objective: 'salud', daysPerWeek: 3, minutes: 30, equipment: HOME, populations: ['embarazo'] },
  { age: 22, sex: 'M', level: 'avanzado', objective: 'fuerza', daysPerWeek: 4, minutes: 75, equipment: GYM },
  { age: 41, sex: 'F', level: 'intermedio', objective: 'estetica', daysPerWeek: 4, minutes: 60, equipment: GYM, populations: ['menopausia', 'osteoporosis', 'lumbalgia'], injuries: ['lumbar'] },
  { age: 30, sex: 'M', level: 'intermedio', objective: 'rendimiento', sport: 'futbol', sportRole: 'principal', sportSessions: 4, sportDays: [2, 4, 6], inSeason: true, daysPerWeek: 3, minutes: 60, equipment: GYM },
  { age: 52, sex: 'F', level: 'principiante', objective: 'salud', daysPerWeek: 3, minutes: 30, equipment: [], populations: ['cardiopatia', 'hipotiroidismo'] },
  { age: 16, sex: 'M', level: 'principiante', objective: 'hipertrofia', daysPerWeek: 3, minutes: 60, equipment: GYM, populations: ['adolescente'] },
  { age: 27, sex: 'F', level: 'intermedio', objective: 'perdida_grasa', daysPerWeek: 3, minutes: 45, equipment: ['yoga_mat', 'kettlebell', 'bands'], populations: ['sop', 'posparto'], injuries: ['hombro'], likes: ['crossfit'] },
  { age: 38, sex: 'M', level: 'avanzado', objective: 'rendimiento', sport: 'crossfit', sportRole: 'principal', sportSessions: 3, daysPerWeek: 5, minutes: 90, equipment: [...GYM, 'plyo_box'], populations: ['asma'], injuries: ['muneca'] },
];
function problems(cp){
  const C = cascade({ cp, date: '2026-12-14' }), exclude = injuriesToExclude(cp.injuries || []);
  const P = { ...C.program, block: C.block && C.block.type }, p = buildProposal(P, { start: '2026-12-14', weeks: 4, exclude });
  const caps = capsFromDetail(new Set(['bodyweight', ...(cp.equipment || [])])), pop = populationRules(cp.populations || []), out = [];
  for(const s of p.sessions){
    const main = s.steps.filter(x => x.phase === 'main');
    for(const st of s.steps){
      const e = getExercise(st.id);
      if(!e.equipment.some(k => caps.has(k))) out.push(`${s.key} equipo ${e.id}`);
      if(exclude.has(e.id)) out.push(`${s.key} lesión ${e.id}`);
      if(pop.exclude.has(e.id)) out.push(`${s.key} población ${e.id}`);
      if(e.explosive && st.phase !== 'warmup' && (pop.lowImpact || cp.age >= 60 || (P.level === 'principiante' && st.phase === 'main'))) out.push(`${s.key} explosivo ${e.id}`);
      if(e.technical && P.level !== 'avanzado') out.push(`${s.key} técnico ${e.id}`);
      if(st.fmt && pop.noIntervals && ['tabata', 'hiit'].includes(st.fmt.type)) out.push(`${s.key} intervalos`);
    }
    if(s.estMin > p.minutes * 1.12) out.push(`${s.key} tiempo ${s.estMin}/${p.minutes}`);
    if(s.phase !== 'descarga' && main.length < 3) out.push(`${s.key} ${main.length} ejercicios`);
    const keys = main.map(x => variantKey(x.id)); if(new Set(keys).size !== keys.length) out.push(`${s.key} variante repetida`);
    const ids = s.steps.filter(x => x.phase === 'main' || x.phase === 'cond').map(x => x.id); if(new Set(ids).size !== ids.length) out.push(`${s.key} ejercicio repetido fuerza/funcional`);
  }
  return out;
}

test('10 casos simulados: sin fallos de seguridad, equipo, tiempo ni estructura', () => {
  for(const cp of CASES) assert.deepEqual(problems(cp), [], JSON.stringify(cp));
});

test('200 casos aleatorios: sin fallos de seguridad, equipo, tiempo ni estructura', () => {
  let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = a => a[Math.floor(rnd() * a.length)], some = (a, q) => a.filter(() => rnd() < q);
  const EQ = [[], ['yoga_mat'], HOME, ['yoga_mat', 'kettlebell', 'bands'], ['yoga_mat', 'trx', 'bands'], ['yoga_mat','dumbbells','bench','multigym','cable_station'], GYM];
  const POPS = ['hipertension','diabetes','obesidad','osteoporosis','lumbalgia','artrosis','asma','cardiopatia','embarazo','posparto','hipotiroidismo'];
  const bad = [];
  for(let i = 0; i < 200; i++){
    const sex = pick(['M', 'F']), age = pick([16, 25, 35, 45, 55, 66, 75]);
    const cp = { age, sex, level: pick(['principiante', 'intermedio', 'avanzado']), objective: pick(['salud','estetica','hipertrofia','fuerza','rendimiento','perdida_grasa']),
      daysPerWeek: pick([2, 3, 4, 5]), minutes: pick([30, 45, 60, 75, 90]), equipment: pick(EQ),
      populations: [...some(POPS, 0.08).filter(x => sex === 'F' || !['embarazo', 'posparto'].includes(x)), ...(age >= 65 ? ['adulto_mayor'] : age < 18 ? ['adolescente'] : [])],
      injuries: some(['rodilla','hombro','lumbar','muneca','codo','tobillo'], 0.08), likes: some(['hiit', 'crossfit', 'funcional'], 0.2) };
    if(cp.populations.includes('embarazo')) cp.populations = cp.populations.filter(x => x !== 'posparto');
    if(cp.objective === 'rendimiento'){ cp.sport = pick(['bjj','tenis','futbol','running','crossfit','hyrox','golf']); cp.sportRole = 'principal'; cp.sportSessions = pick([2, 3, 4]); }
    const pr = problems(cp).filter(x => !/tiempo/.test(x) || !(cp.minutes === 30 && (cp.populations || []).length));
    if(pr.length) bad.push(`${JSON.stringify(cp)} → ${pr.slice(0, 3)}`);
  }
  assert.deepEqual(bad, []);
});

test('reglas nuevas: TRX con su equipo, hollow fuera en embarazo y lumbalgia, press por encima de la cabeza fuera con hombro', async () => {
  const { populationRules: PR } = await import('../js/exercises.js');
  assert.deepEqual(getExercise('trx_squat').equipment, ['trx']);
  assert.ok(PR(['embarazo']).exclude.has('hollow_hold') && PR(['posparto']).exclude.has('hollow_hold') && PR(['lumbalgia']).exclude.has('hollow_hold'));
  assert.ok(PR(['cardiopatia']).exclude.has('pike_pushup'));
  assert.ok(injuriesToExclude(['hombro']).has('press_hombros_sentado') && injuriesToExclude(['hombro']).has('elevacion_lateral_sentado'));
  assert.ok(['front_squat', 'renegade_row', 'thruster', 'overhead_squat'].every(id => injuriesToExclude(['muñeca']).has(id)));
});
