// Modo demostración (?demo=1): Firebase simulado en memoria con un caso de seguimiento.
// Nada sale del navegador: los datos viven en sessionStorage de esta pestaña y se pueden restablecer.
//
// Caso principal — Laura Méndez, 41 años, contadora, pérdida de grasa con hipertensión controlada:
// arranca fuerte (semanas 1-2), tiene una semana de cierre contable con poco sueño, estrés alto,
// sesiones perdidas y comida emocional (semana 3), y se está recuperando (semana 4) con una molestia
// de rodilla puntual. Su coach ya le dejó dos mensajes. Contexto: Carlos (constante) y Marta (sin registrar).
import { buildProposal, nextMonday } from './proposal.js?v=110';
import { sessionSummary } from './jumplab.js?v=110';
import { getExercise } from './exercises.js?v=110';

const FS = 'gp_demo_fs', USER = 'gp_demo_user';
const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysAgo = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
function rng(seed){ return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ACCOUNTS = { 'coach@demo.grego': 'coach-demo', 'laura@demo.grego': 'cli-laura', 'carlos@demo.grego': 'cli-carlos', 'marta@demo.grego': 'cli-marta',
  ...(() => { try{ return JSON.parse(sessionStorage.getItem('gp_demo_acc') || '{}'); }catch{ return {}; } })() };

// ---------- Datos del caso ----------
function publish(store, uid, cp, startAgo, weeks = 4){
  const monday = daysAgo(startAgo); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const p = buildProposal(cp, { start: key(monday), weeks, weekdays: cp.weekdays });
  p.status = 'aprobada'; p.id = 'prop-demo'; p.approvedAt = Date.now() - startAgo * 864e5;
  store[`clients_dossier/${uid}/proposals/${p.id}`] = p;
  for(const s of p.sessions){
    store[`clients_dossier/${uid}/assigned_plans/${s.date}`] = { planId: s.date, date: s.date, clientId: uid, trainerId: 'coach-demo', title: s.title,
      goal: 'progreso', objective: cp.objective, minutes: s.minutes, estMin: s.estMin, steps: s.steps, notes: s.notes, week: s.week, phaseLabel: s.phaseLabel, phase: s.phase || null, overload: s.overload || null,
      proposalId: p.id, status: 'publicado', createdAt: Date.now() };
  }
  return new Set(p.sessions.map(s => s.date));
}
// Técnica con la cámara (v109): lo que guarda una sesión guiada por ejercicio. `m.knee`: puntos que resta la rodilla en
// sentadillas y zancadas; `m.vl`: pérdida de velocidad de partida; `m.fast`: bajadas rápidas.
const r2 = x => Math.round(x * 100) / 100;
function demoTech(store, uid, k, rnd, m = {}){
  const plan = store[`clients_dossier/${uid}/assigned_plans/${k}`]; if(!plan) return null;
  const mains = (plan.steps || []).filter(st => st.phase === 'main' && st.mode !== 'hold').slice(0, 4);
  const out = mains.map(st => {
    const knee = m.knee && /sentadilla|squat|zancada|lunge|step|bulgar/.test(st.id) ? m.knee : 0;
    const base = 94 - knee - Math.round(rnd() * 5), n = Math.max(1, st.sets || 3), reps = parseInt(String(st.reps || '10').split('-').pop(), 10) || 10;
    const sets = Array.from({ length: n }, (_, j) => ({ r: reps - (j === n - 1 && m.vl > 0.2 ? 1 : 0), s: Math.max(40, base - j * 2), c: r2(0.8 + rnd() * 0.3 + j * 0.05),
      e: r2(m.fast ? 0.7 + rnd() * 0.3 : 1.6 + rnd() * 0.6), vl: r2((m.vl || 0.12) + rnd() * 0.06 + j * 0.04), rl: r2(j * 0.02), ok: 0.96 }));
    const faults = {}; if(knee) faults.rodilla = Math.round(knee / 4); if(m.fast) faults.control = n * 2;
    const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
    return { id: st.id, name: (getExercise(st.id) || {}).name || st.id, sets, faults, rir: st.rir || null,
      score: Math.round(avg(sets.map(x => x.s))), ecc: r2(avg(sets.map(x => x.e))), vl: Math.max(...sets.map(x => x.vl)) };
  });
  return out.length ? out : null;
}
function seed(){
  const s = {};
  s['users/coach-demo'] = { uid: 'coach-demo', email: 'coach@demo.grego', name: 'Grego (coach)', role: 'coach' };
  // ===== Laura =====
  const lauraIntake = {
    personal: { age: 41, sex: 'F', heightCm: 165, weightKg: 84, occupation: 'Contadora' },
    objetivos: { objective: 'perdida_grasa', secondary: ['energia', 'estres'], goalText: 'Bajar 8 kg y volver a correr 5 km sin parar', horizon: '6-12',
      whyNow: 'Mi médico me alertó por la presión y quiero tener energía para mis hijos', successSign: 'Correr con mi hija en la carrera del colegio', event: 'Carrera familiar en abril' },
    salud: { conditions: ['hipertension'], medications: 'Losartán 50 mg', injuryZones: ['rodilla'], injuries: 'Esguince de rodilla derecha hace 3 años', painNow: 2, medicalClearance: 'si', cycle: 'regular', smoke: 'no', alcohol: 'ocasional' },
    experiencia: { experience: '<6m', sinceLast: '1a+', currentActivity: 'Camino 2 veces por semana', sports: 'Atletismo en el colegio', selfStrength: 2, selfEndurance: 2, selfMobility: 3, steps: '3-6k', hardAt: 'Flexiones, sentadilla profunda' },
    agenda: { days: ['1', '3', '5', '6'], daysPerWeek: '3', minutes: '45', timeOfDay: ['temprano'], place: ['condominio'], mode: 'mixto',
      equipment: { ids: ['dumbbells', 'bench', 'multigym', 'cable_station', 'treadmill', 'bike'], weights: { dumbbells: '5, 10, 15, 20', multigym: '10 a 100' } } },
    habitos: { meals: '3', dietType: ['omnivora'], diet: 'Desayuno rápido, almuerzo en la oficina, ceno tarde', water: '1-2', sleepHours: 6.5, sleepQuality: 3, stress: 'alto', stressSources: 'Cierres contables, dos hijos', energy: 2 },
    estilo: { workRoutine: 'sedentario', sittingHours: '8+', hoursAvailable: 4, responsibilities: ['hijos'], support: 'algo' },
    mentalidad: { athleteInspiration: 'Caterine Ibargüen', athleteWhy: 'Ganó su mejor medalla después de los 30 y nunca se rindió', inspirations: ['familia', 'atletas'], inspirationsOther: 'mi hija',
      drivers: ['salud', 'ejemplo', 'resultados'], motivation: 'salud', motivationText: 'Quiero estar sana para ver crecer a mis hijos',
      strengths: ['disciplina', 'constancia'], weaknesses: ['abandono', 'comer_emocional', 'autocritica'], insecurities: 'Que me vean en el gimnasio del condominio y no poder seguir el ritmo',
      bodyImage: 2, barriers: 'Cuando tengo cierre en el trabajo lo dejo todo', setbackReaction: 'dias', coachStyle: ['cercano', 'datos', 'explicaciones'], confidence: 6, commitment: 9 },
    gustos: { likes: ['funcional', 'cardio', 'aire_libre'], dislikes: 'Burpees', company: 'coach', music: 'Salsa y pop latino' },
    cierre: { consent: true },
  };
  const lauraCp = { objective: 'perdida_grasa', level: 'principiante', age: 41, sex: 'F', daysPerWeek: 3, minutes: 45, populations: ['hipertension'],
    injuries: ['rodilla'], equipment: lauraIntake.agenda.equipment.ids, equipWeights: lauraIntake.agenda.equipment.weights, likes: ['funcional', 'cardio'],
    finisher: 'hiit', weekdays: [1, 3, 5], notes: 'Laura: prioridad, constancia. Mide tu presión antes de entrenar y avísame si pasa de 140/90.',
    nutrition: { kcal: 1750, protein: 140, carbs: 175, fat: 55, waterMl: 3000, phase: 'definicion' },
    habitGoals: { steps: 7000, sleep: 7, water: 2.5, mobility: 10, nutrition: 4, target: 80 }, updatedAt: Date.now() - 30 * 864e5 };
  s['users/cli-laura'] = { uid: 'cli-laura', email: 'laura@demo.grego', name: 'Laura Méndez', role: 'client' };
  // Check-ins semanales (lunes de cada semana): arranque con ganas, bache en la semana de cierre y recuperación parcial
  const monAgo = w => { const d = daysAgo(7 * w); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return key(d); };
  const lauraCheckins = {
    [monAgo(4)]: { mot: 8, conf: 7, sat: 8, hard: '', good: 'Arranqué con muchas ganas', at: daysAgo(26).getTime() },
    [monAgo(3)]: { mot: 7, conf: 6, sat: 7, hard: 'Las agujetas de los primeros días', good: 'Hice las 3 sesiones', at: daysAgo(19).getTime() },
    [monAgo(2)]: { mot: 4, conf: 4, sat: 5, hard: 'El cierre contable: salía a las 9 de la noche y no entrené', good: '', at: daysAgo(12).getTime() },
    [monAgo(1)]: { mot: 6, conf: 6, sat: 6, hard: 'Me costó volver después del cierre', good: 'Volví a caminar 8.000 pasos', at: daysAgo(5).getTime() },
  };
  s['clients_dossier/cli-laura'] = { uid: 'cli-laura', intake: lauraIntake, intakeStatus: 'completo', coachProfile: lauraCp, checkins: lauraCheckins,
    ifThen: [{ if: 'tengo cierre en el trabajo', then: 'hago la versión corta en casa', by: 'cliente', at: daysAgo(10).getTime() }],
    privacyVersion: '2026-12-15', privacyAcceptedAt: daysAgo(0).getTime() };
  const lauraSched = publish(s, 'cli-laura', lauraCp, 27, 6);
  const r = rng(7), rs = rng(13);
  for(let n = 27; n >= 1; n--){
    const k = key(daysAgo(n)), sched = lauraSched.has(k);
    const crunch = n >= 9 && n <= 15;                 // semana de cierre contable
    const early = n > 15;
    if(crunch && r() < 0.3) continue;                 // días sin registrar
    const j = (a, b) => a + (b - a) * r();
    const log = {
      date: k,
      steps: Math.round((crunch ? j(3000, 5200) : early ? j(6500, 9500) : j(6000, 8800)) / 100) * 100,
      sleepH: Math.round((crunch ? j(5, 6.2) : j(6.5, 7.8)) * 2) / 2,
      waterMl: Math.round((crunch ? j(1000, 1800) : j(2000, 3000)) / 250) * 250,
      nutrition: crunch ? (r() < 0.6 ? 2 : 3) : (r() < 0.75 ? 4 : 5),
      mobilityMin: crunch ? (r() < 0.5 ? 0 : 5) : Math.round(j(5, 15) / 5) * 5,
      energy: crunch ? (r() < 0.5 ? 2 : 1) : (r() < 0.6 ? 4 : 3), mood: crunch ? 2 : (r() < 0.6 ? 4 : 3), stress: crunch ? (r() < 0.5 ? 5 : 4) : (r() < 0.6 ? 2 : 3),
      sleepQ: crunch ? 2 : (r() < 0.6 ? 4 : 3),
    };
    if(sched) log.trained = crunch ? r() < 0.3 : r() < 0.92;
    // Resumen de la sesión guiada (series hechas ÷ prescritas y esfuerzo 1-5): otro generador para no alterar el resto
    if(log.trained && rs() < 0.85) log.sessions = [{ planned: 22, done: crunch ? 14 : 22 - Math.floor(rs() * 4), feel: crunch ? 4 : (rs() < 0.6 ? 3 : 4), coach: true, ts: daysAgo(n).getTime() }];
    // La rodilla empieza a molestar en las últimas dos semanas (las sentadillas pierden técnica) y en la de cierre
    // llega más cerca del fallo de lo pedido; con la cámara, en 3 de cada 4 sesiones
    if(log.sessions && rs() < 0.75){ const t = demoTech(s, 'cli-laura', k, rs, { knee: n <= 12 ? 18 : n <= 18 ? 6 : 0, vl: crunch ? 0.3 : 0.14 }); if(t) log.sessions[0].tech = t; }
    if(n === 12) log.note = 'Semana de cierre, salgo a las 9 de la noche. Cené lo que encontré.';
    if(n === 10) log.note = 'Me siento culpable por no entrenar.';
    if(n === 4){ log.pain = 6; log.note = 'Molestia en la rodilla derecha al bajar escaleras después de las zancadas.'; }
    if(n === 2) log.note = '¡Volví a caminar 8.000 pasos!';
    if(n % 7 === 1) log.weightKg = Math.round((84 - (27 - n) * 0.09 + (crunch ? 0.4 : 0)) * 10) / 10;
    s[`clients_dossier/cli-laura/habits/${k}`] = log;
  }
  // Primera semana del programa (antes del registro diario): las tres sesiones hechas, guiadas por la app
  [...lauraSched].filter(k => k < key(daysAgo(27))).forEach((k, i) => { s[`clients_dossier/cli-laura/habits/${k}`] = { date: k, trained: true,
    sessions: [{ planned: 22, done: 22 - i, feel: 3, coach: true, ts: new Date(k + 'T18:00:00').getTime() }] }; });
  s[`clients_dossier/cli-laura/feedback/fb-1`] = { kind: 'semana', date: key(daysAgo(20)), createdAt: daysAgo(20).getTime(), coachId: 'coach-demo', readAt: daysAgo(19).getTime(),
    text: '¡Primera semana completa, Laura! 3 de 3 sesiones y tus pasos por encima de la meta. Esta semana el foco: agua (vas en 2 L, la meta es 2,5).' };
  s[`clients_dossier/cli-laura/feedback/fb-2`] = { kind: 'dia', date: key(daysAgo(10)), createdAt: daysAgo(9).getTime(), coachId: 'coach-demo', readAt: daysAgo(9).getTime(),
    text: 'No hay culpa: una semana de cierre no borra tres de trabajo. Esta semana con 2 caminatas de 20 min y dormir 7 h ya ganamos.' };
  s[`clients_dossier/cli-laura/evaluations/${key(daysAgo(28))}`] = { date: key(daysAgo(28)), weightKg: 84, heightCm: 165, waist: 98, hip: 112, neck: 35, restHr: 78, sys: 134, dia: 86, pushups: 3, plank: 25, chairStand: 12,
    parq: [true, false, false, false, true, false, false], computed: { bmi: 30.9, bodyFat: 41.2, bp: 'hta1', parqClear: false }, notes: 'Valoración inicial. Autorización médica entregada.' };
  s[`clients_dossier/cli-laura/evaluations/${key(daysAgo(1))}`] = { date: key(daysAgo(1)), weightKg: 81.7, heightCm: 165, waist: 95, hip: 110, neck: 34.5, restHr: 72, sys: 128, dia: 82, pushups: 7, plank: 45, chairStand: 15,
    parq: [true, false, false, false, true, false, false], computed: { bmi: 30, bodyFat: 39.6, bp: 'hta1', parqClear: false }, notes: 'Mejora en fuerza y resistencia. Vigilar rodilla.' };

  // ===== Carlos: constante =====
  const carlosCp = { objective: 'hipertrofia', level: 'intermedio', age: 29, sex: 'M', daysPerWeek: 4, minutes: 60, equipment: ['dumbbells', 'bench', 'barbell', 'squat_rack', 'pullup_bar', 'cable_station'],
    weekdays: [1, 2, 4, 5], habitGoals: { steps: 8000, sleep: 7.5, water: 3, mobility: 10, nutrition: 4, target: 80 }, updatedAt: Date.now() };
  s['users/cli-carlos'] = { uid: 'cli-carlos', email: 'carlos@demo.grego', name: 'Carlos Rojas', role: 'client' };
  const cMon = w => { const d = daysAgo(7 * w); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return key(d); };
  s['clients_dossier/cli-carlos'] = { uid: 'cli-carlos', intakeStatus: 'completo', coachProfile: carlosCp, intake: { personal: { age: 29, sex: 'M', weightKg: 76, heightCm: 178 } },
    checkins: { [cMon(2)]: { mot: 8, conf: 8, sat: 7, hard: '', good: 'Subí peso en sentadilla', at: daysAgo(12).getTime() },
      [cMon(1)]: { mot: 9, conf: 8, sat: 8, hard: 'Poco sueño el miércoles', good: 'Récord en press banca', at: daysAgo(5).getTime() },
      [cMon(0)]: { mot: 9, conf: 9, sat: 8, hard: '', good: 'Todas las sesiones completas', at: daysAgo(0).getTime() } } };
  const carlosSched = publish(s, 'cli-carlos', carlosCp, 20);
  const r2 = rng(11), rc = rng(17);
  for(let n = 20; n >= 0; n--){
    const k = key(daysAgo(n));
    s[`clients_dossier/cli-carlos/habits/${k}`] = { date: k, steps: Math.round((7800 + r2() * 3000) / 100) * 100, sleepH: 7 + Math.round(r2() * 2) / 2, waterMl: 2750 + Math.round(r2() * 4) * 250,
      nutrition: r2() < 0.8 ? 5 : 4, mobilityMin: 10, trained: carlosSched.has(k) ? r2() < 0.97 : false, energy: 4, mood: 4, stress: 2, sleepQ: 4 };
    const L = s[`clients_dossier/cli-carlos/habits/${k}`];
    if(L.trained) L.sessions = [{ planned: 24, done: 24 - Math.floor(rc() * 2), feel: rc() < 0.5 ? 2 : 3, coach: true, ts: daysAgo(n).getTime() }];
    if(L.sessions){ const t = demoTech(s, 'cli-carlos', k, rc, { vl: 0.1, fast: n <= 6 }); if(t) L.sessions[0].tech = t; }
  }
  // Saltos de Carlos: 4 sesiones (la tercera con fatiga) y un perfil fuerza-velocidad
  const fl = cm => Math.round(Math.sqrt(8 * cm / 100 / 9.81) * 1000);
  [[27, 40.1, 35.2], [20, 41.0, 35.8], [13, 37.6, 34.9], [6, 42.2, 36.4]].forEach(([ago, cmj, sj], i) => {
    const date = key(daysAgo(ago)), id = n => `d${i}${n}`;
    const attempts = [
      { id: id(1), test: 'cmj', flightMs: fl(cmj - 0.8), src: 'video', fps: 240 }, { id: id(2), test: 'cmj', flightMs: fl(cmj), toTakeoffMs: 760, src: 'video', fps: 240 },
      { id: id(3), test: 'sj', flightMs: fl(sj), src: 'video', fps: 240 }, { id: id(4), test: 'abk', flightMs: fl(cmj * 1.13), src: 'video', fps: 240 },
      { id: id(5), test: 'cmj1', side: 'der', flightMs: fl(cmj * 0.52), src: 'video', fps: 240 }, { id: id(6), test: 'cmj1', side: 'izq', flightMs: fl(cmj * 0.45), src: 'video', fps: 240 },
      { id: id(7), test: 'dj', boxCm: 30, flightMs: fl(cmj * 0.85), contactMs: 215, src: 'video', fps: 240 },
    ];
    if(i === 3) attempts.push({ id: id(8), test: 'fv', loadKg: 20, flightMs: fl(26.8), src: 'video', fps: 240 }, { id: id(9), test: 'fv', loadKg: 40, flightMs: fl(19.9), src: 'video', fps: 240 },
      { id: id(10), test: 'fv', loadKg: 60, flightMs: fl(14.6), src: 'video', fps: 240 });
    const S = sessionSummary(attempts, 76, 0.41, 'sj');
    s[`clients_dossier/cli-carlos/jumps/${date}`] = { date, bodyKg: 76, legCm: 98, squatCm: 57, hpo: 0.41, fvJump: 'sj', attempts, updatedAt: daysAgo(ago).getTime(), coachId: 'coach-demo',
      summary: { cmj: S.cmj, sj: S.sj, abk: S.abk, eur: S.eur, arms: S.arms, asym: S.asym, rsiMod: S.rsiMod ?? null, djRsi: S.dj && S.dj.rsi, rjRsi: null, broad: null, power: S.power,
        fv: S.fv && !S.fv.error ? { F0: S.fv.F0, V0: S.fv.V0, Pmax: S.fv.Pmax, sfv: S.fv.sfv, sfvOpt: S.fv.sfvOpt, fvimb: S.fv.fvimb, ratio: S.fv.ratio, cat: S.fv.cat } : null } };
  });
  // ===== Marta: no registra =====
  const martaCp = { objective: 'salud', level: 'principiante', age: 67, sex: 'F', daysPerWeek: 2, minutes: 30, populations: ['adulto_mayor', 'osteoporosis'], equipment: ['bands', 'bench'], weekdays: [2, 4], updatedAt: Date.now() };
  s['users/cli-marta'] = { uid: 'cli-marta', email: 'marta@demo.grego', name: 'Marta Solís', role: 'client' };
  s['clients_dossier/cli-marta'] = { uid: 'cli-marta', intakeStatus: 'completo', privacyVersion: '2026-12-03', privacyAcceptedAt: daysAgo(14).getTime(), coachProfile: martaCp, intake: { personal: { age: 67, sex: 'F', weightKg: 62, heightCm: 158 } } };
  publish(s, 'cli-marta', martaCp, 14);
  for(const n of [13, 12, 9]){ const k = key(daysAgo(n)); s[`clients_dossier/cli-marta/habits/${k}`] = { date: k, steps: 3200 + n * 40, sleepH: 6.5, waterMl: 1250, nutrition: 4, mobilityMin: 10, energy: 3, mood: 3, stress: 2, pain: n === 9 ? 5 : 2 }; }
  return s;
}

// ---------- Firebase simulado ----------
const L = k => { try{ return JSON.parse(sessionStorage.getItem(k) || 'null'); }catch{ return null; } };
let store = L(FS);
if(!store){ store = seed(); try{ sessionStorage.setItem(FS, JSON.stringify(store)); }catch{} }
const save = () => { try{ sessionStorage.setItem(FS, JSON.stringify(store)); }catch{} };
const coachPage = /trainer_dashboard|admin/.test(location.pathname);
let user = L(USER);
if(user === 'out') user = null;                       // cerró sesión: se respeta (sirve para probar el acceso)
else if(!user || (coachPage && user.uid !== 'coach-demo')) user = coachPage ? { uid: 'coach-demo', email: 'coach@demo.grego' } : user || { uid: 'cli-laura', email: 'laura@demo.grego' };
const setUser = u => { user = u; try{ sessionStorage.setItem(USER, JSON.stringify(u || 'out')); }catch{} listeners.forEach(cb => cb(user)); };
const listeners = [];
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
const merge = (a, b) => { const out = { ...a }; for(const k in b) out[k] = isObj(a[k]) && isObj(b[k]) ? merge(a[k], b[k]) : clone(b[k]); return out; };
const auth = { get currentUser(){ return user; } };
const mods = {
  app: {}, auth, db: {}, CONFIG: {}, DEMO: true,
  doc: (d, ...p) => ({ path: p.join('/'), id: p[p.length - 1] }),
  collection: (d, ...p) => ({ path: p.join('/') }),
  where: (f, op, v) => ({ f, op, v }), orderBy: f => ({ orderBy: f }), limit: n => ({ limit: n }),
  query: (c, ...w) => ({ ...c, where: w.filter(x => x.op), lim: (w.find(x => x.limit) || {}).limit }),
  async getDoc(r){ const d = store[r.path]; return { id: r.id, exists: () => d !== undefined, data: () => clone(d) }; },
  async setDoc(r, data, o){
    if(o && o.mergeFields){ const c = { ...(store[r.path] || {}) }; for(const k of o.mergeFields) c[k] = clone(data[k]); store[r.path] = c; }
    else store[r.path] = o && o.merge ? merge(store[r.path] || {}, data) : clone(data);
    save();
  },
  async updateDoc(r, data){ store[r.path] = merge(store[r.path] || {}, data); save(); },
  async deleteDoc(r){ delete store[r.path]; save(); },
  async getDocs(q){
    const pre = q.path + '/';
    const docs = Object.keys(store).filter(k => k.startsWith(pre) && !k.slice(pre.length).includes('/'))
      .map(k => ({ id: k.slice(pre.length), data: () => clone(store[k]) }))
      .filter(d => (q.where || []).every(w => { const v = d.data()[w.f]; return w.op === '>=' ? v >= w.v : w.op === '<=' ? v <= w.v : v === w.v; }))
      .sort((a, b) => a.id.localeCompare(b.id)).slice(0, q.lim || 1e9);
    return { docs, empty: !docs.length, forEach: f => docs.forEach(f) };
  },
  onAuthStateChanged(a, cb){ listeners.push(cb); setTimeout(() => cb(user), 0); return () => {}; },
  async signInWithEmailAndPassword(a, email){
    const uid = ACCOUNTS[String(email).trim().toLowerCase()];
    if(!uid) throw Object.assign(new Error('En la demo usa coach@demo.grego o laura@demo.grego (cualquier contraseña).'), { code: 'demo' });
    setUser({ uid, email }); return { user };
  },
  async createUserWithEmailAndPassword(a, email){
    const uid = 'cli-' + Math.random().toString(36).slice(2, 8); ACCOUNTS[String(email).trim().toLowerCase()] = uid;
    try{ const acc = L('gp_demo_acc') || {}; acc[String(email).trim().toLowerCase()] = uid; sessionStorage.setItem('gp_demo_acc', JSON.stringify(acc)); }catch{}
    const u = { uid, email }; if(!a.secondary) setUser(u); return { user: u };
  },
  async sendPasswordResetEmail(){ /* demo: no se envía nada */ },
  async signOut(a){ if(a && a.secondary) return; setUser(null); },
  initializeApp: () => ({}), getAuth: () => ({ secondary: true, currentUser: null }), getFirestore: () => ({}), deleteApp: async () => {},
};
export function demoFb(){ return mods; }

// ---------- Barra de la demo ----------
function banner(){
  if(document.getElementById('demo-bar')) return;
  const bar = document.createElement('div');
  bar.id = 'demo-bar';
  bar.innerHTML = `<b>Modo demostración</b><span>Datos simulados: nada se guarda en tu cuenta.</span>
    <span class="demo-actions"><a href="/trainer_dashboard?demo=1" data-as="coach-demo">Ver como coach</a>
    <a href="/?demo=1#perfil" data-as="cli-laura">Ver como Laura (cliente)</a>
    <a href="#" data-reset>Restablecer</a><a href="/?demo=0">Salir</a></span>`;
  document.body.prepend(bar);
  bar.addEventListener('click', e => {
    const as = e.target.closest('[data-as]');
    if(as){ try{ sessionStorage.setItem(USER, JSON.stringify({ uid: as.dataset.as, email: as.dataset.as === 'coach-demo' ? 'coach@demo.grego' : 'laura@demo.grego' })); }catch{} return; }
    if(e.target.closest('[data-reset]')){ e.preventDefault(); sessionStorage.removeItem(FS); sessionStorage.removeItem(USER); location.reload(); }
  });
}
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', banner); else banner();
export { nextMonday };
