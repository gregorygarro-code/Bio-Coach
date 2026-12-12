// Cálculos del panel del coach: valoración del estado físico, antropometría y nutrición.
// Módulo puro (sin DOM) para poder probarlo y reutilizarlo. Valores orientativos:
// no sustituyen el diagnóstico médico ni la consulta con nutricionista.

const r1 = v => Math.round(v * 10) / 10;
const ok = v => typeof v === 'number' && isFinite(v) && v > 0;

// ---------- Cribado de salud (PAR-Q+, preguntas generales) ----------
export const PARQ = [
  '¿Algún médico te ha dicho que tienes un problema del corazón o presión arterial alta?',
  '¿Sientes dolor en el pecho en reposo, en tu vida diaria o al hacer actividad física?',
  '¿Pierdes el equilibrio por mareos o has perdido el conocimiento en los últimos 12 meses?',
  '¿Te han diagnosticado otra enfermedad crónica (distinta del corazón o la hipertensión)?',
  '¿Tomas actualmente medicamentos recetados para una enfermedad crónica?',
  '¿Tienes (o has tenido en los últimos 12 meses) un problema de huesos, articulaciones o tejidos blandos que pueda empeorar con más actividad física?',
  '¿Algún médico te ha dicho que solo debes hacer actividad física con supervisión médica?',
];
export function parqResult(answers = []){
  const yes = answers.filter(Boolean).length;
  return yes
    ? { clear:false, label:`${yes} respuesta(s) «sí»: pide autorización médica antes de aumentar la actividad o hacer pruebas de esfuerzo.` }
    : { clear:true,  label:'Sin respuestas «sí»: apto para empezar de forma progresiva.' };
}

// ---------- Antropometría ----------
export function bmi(weightKg, heightCm){
  if(!ok(weightKg) || !ok(heightCm)) return null;
  return r1(weightKg / ((heightCm / 100) ** 2));
}
export function bmiClass(v){
  if(v == null) return '';
  if(v < 18.5) return 'Bajo peso';
  if(v < 25)   return 'Normal';
  if(v < 30)   return 'Sobrepeso';
  if(v < 35)   return 'Obesidad I';
  if(v < 40)   return 'Obesidad II';
  return 'Obesidad III';
}
// IMC a partir de 65 años: el corte de la OMS (≥ 25 sobrepeso) no sirve igual. Se usan las bandas por edad y sexo
// de la batería ECFA (García Merino) para la condición física y, para el riesgo de desnutrición, el IMC bajo de GLIM
// (< 20 antes de los 70 años, < 22 desde los 70). Umbrales [muy malo >, malo >, medio >, bueno >]; por debajo, muy bueno.
const ECFA_BMI = {
  M: [[65, [31.6, 29.7, 28.4, 26.0]], [70, [30.6, 28.9, 27.9, 26.0]], [75, [30.0, 28.7, 25.7, 24.1]], [80, [29.9, 27.6, 26.1, 23.0]]],   // hombres
  F: [[65, [32.2, 30.1, 28.5, 26.3]], [70, [33.3, 29.3, 28.0, 26.1]], [75, [33.7, 30.8, 26.0, 25.0]], [80, [30.6, 29.5, 27.1, 22.4]]],   // mujeres
};
const ECFA_LBL = ['Muy malo', 'Malo', 'Medio', 'Bueno', 'Muy bueno'];
export function bmiFor(v, age, sex){
  if(v == null) return '';
  const a = +age || 0;
  if(a < 65 || !ECFA_BMI[sex]) return bmiClass(v);
  if(v < (a >= 70 ? 22 : 20)) return 'Bajo para su edad: vigila desnutrición y masa muscular (GLIM)';
  const t = ECFA_BMI[sex].filter(([from]) => a >= from).pop()[1];
  const i = v > t[0] ? 0 : v > t[1] ? 1 : v > t[2] ? 2 : v > t[3] ? 3 : 4;
  return `${ECFA_LBL[i]} para su edad (ECFA)`;
}
// Hipotensión ortostática: caída ≥ 20 mmHg de sistólica o ≥ 10 de diastólica al pasar de sentado a de pie (1-3 min)
export function orthostatic(sys, dia, sysUp, diaUp){
  if(!ok(sys) || !ok(dia) || !ok(sysUp) || !ok(diaUp)) return null;
  const ds = Math.round(sys - sysUp), dd = Math.round(dia - diaUp);
  return { ortho: ds >= 20 || dd >= 10, ds, dd };
}
// Índice cintura-cadera (OMS: riesgo alto ≥0,90 hombres · ≥0,85 mujeres)
export function waistHip(waist, hip, sex){
  if(!ok(waist) || !ok(hip)) return null;
  const v = Math.round(waist / hip * 100) / 100;
  const cut = sex === 'F' ? 0.85 : 0.90;
  return { value:v, risk: v >= cut ? 'alto' : 'bajo' };
}
// Índice cintura-talla (≥0,5 riesgo cardiometabólico aumentado; ≥0,6 alto)
export function waistHeight(waist, heightCm){
  if(!ok(waist) || !ok(heightCm)) return null;
  const v = Math.round(waist / heightCm * 100) / 100;
  return { value:v, risk: v >= 0.6 ? 'alto' : v >= 0.5 ? 'aumentado' : 'saludable' };
}
// % de grasa por perímetros (método de la Marina de EE. UU., en cm)
export function navyBodyFat({ sex, heightCm, waist, neck, hip }){
  if(!ok(heightCm) || !ok(waist) || !ok(neck)) return null;
  let v;
  if(sex === 'F'){
    if(!ok(hip) || waist + hip - neck <= 0) return null;
    v = 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.22100 * Math.log10(heightCm)) - 450;
  }else{
    if(waist - neck <= 0) return null;
    v = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(heightCm)) - 450;
  }
  return isFinite(v) && v > 2 && v < 70 ? r1(v) : null;
}

// ---------- Signos vitales ----------
// Clasificación de presión arterial (ACC/AHA)
export function bpClass(sys, dia){
  if(!ok(sys) || !ok(dia)) return null;
  if(sys >= 180 || dia >= 120) return { id:'crisis',  label:'Crisis hipertensiva: no entrenar y derivar a urgencias' };
  if(sys >= 140 || dia >= 90)  return { id:'hta2',    label:'Hipertensión grado 2: entrenar solo con control médico' };
  if(sys >= 130 || dia >= 80)  return { id:'hta1',    label:'Hipertensión grado 1' };
  if(sys >= 120)               return { id:'elevada', label:'Presión elevada' };
  return { id:'normal', label:'Normal' };
}
// FC máxima estimada (Tanaka) y zonas por FC de reserva (Karvonen)
export function hrZones(age, restHr){
  if(!ok(age)) return null;
  const max = Math.round(208 - 0.7 * age);
  const reserve = ok(restHr) ? max - restHr : null;
  const at = p => reserve != null ? Math.round(restHr + reserve * p) : Math.round(max * p);
  return { max, method: reserve != null ? 'Karvonen' : '% FC máx',
    zones: [ ['Z1 recuperación', at(.5), at(.6)], ['Z2 aeróbica', at(.6), at(.7)],
             ['Z3 tempo', at(.7), at(.8)], ['Z4 umbral', at(.8), at(.9)], ['Z5 máxima', at(.9), max] ] };
}

// ---------- Fuerza ----------
// 1RM estimado (Epley); fiable hasta ~10-12 repeticiones
export function oneRepMax(weight, reps){
  if(!ok(weight) || !ok(reps) || reps > 15) return null;
  return reps === 1 ? weight : r1(weight * (1 + reps / 30));
}

// Poblaciones que conviene marcar según la valoración (sugerencias, no automáticas)
export function suggestPopulations({ age, sex, bmiValue, bp }, current = []){
  const out = [];
  const add = (id, why) => { if(!current.includes(id)) out.push({ id, why }); };
  if(age >= 65) add('adulto_mayor', `${age} años`);
  if(age && age < 18) add('adolescente', `${age} años`);
  if(bmiValue >= 30) add('obesidad', `IMC ${bmiValue}`);
  if(bp && ['hta1','hta2','crisis'].includes(bp.id)) add('hipertension', bp.label);
  if(sex === 'F' && age >= 45 && age <= 60) add('menopausia', `mujer de ${age} años`);
  return out;
}

// ---------- Nutrición ----------
export const ACTIVITY = [
  { id:'sedentario', label:'Sedentario (trabajo sentado, poco movimiento)', f:1.2 },
  { id:'ligero',     label:'Ligero (1-3 días de ejercicio/semana)',        f:1.375 },
  { id:'moderado',   label:'Moderado (3-5 días/semana)',                   f:1.55 },
  { id:'alto',       label:'Alto (6-7 días/semana)',                       f:1.725 },
  { id:'muy_alto',   label:'Muy alto (doble sesión o trabajo físico)',     f:1.9 },
];
// Fases (módulo «Nutrición y suplementación deportiva», IPT 2026; resumen en research/ref_nutricion_ipt.md):
//  · volumen: ganar ~1 % del peso al mes (más rápido acumula grasa); proteína 1,6-2,2 g/kg
//  · definición: perder 0,5-1 % del peso por semana; proteína 2,4-3 g/kg según lo agresivo del déficit
//  · minicut: déficit de 500-1000 kcal durante 2-3 semanas como máximo; proteína hasta 3 g/kg
//  · recomposición: ±500 kcal del mantenimiento; proteína 1,2-2,2 g/kg
// rate: cambio de peso buscado (fracción del peso por semana o por mes) · delta: kcal fijas · adj: % del gasto
export const PHASES = {
  definicion_fuerte: { label:'Definición intensa (−1 % del peso por semana)', rate:-0.01, per:'semana', prot:2.7, fat:0.8 },
  definicion:        { label:'Definición (−0,5 % del peso por semana)',       rate:-0.005, per:'semana', prot:2.4, fat:0.8 },
  minicut:           { label:'Minicut (−750 kcal/día, 2-3 semanas)',           delta:-750, prot:3.0, fat:0.7 },
  mantenimiento:     { label:'Mantenimiento',                                  adj:0,     prot:1.6, fat:1.0 },
  recomposicion:     { label:'Recomposición (mantenimiento, proteína alta)',   adj:0,     prot:2.0, fat:0.9 },
  volumen:           { label:'Volumen limpio (+1 % del peso al mes)',          rate:0.01, per:'mes', prot:2.0, fat:1.0 },
};
// Ajustes por defecto de versiones anteriores (para distinguir un ajuste manual guardado de uno por defecto)
export const LEGACY_ADJ = { definicion_fuerte:-0.20, definicion:-0.10, volumen:0.10 };
const KCAL_KG = 7700;
// Ajuste calórico de la fase (fracción del gasto diario) para este peso y gasto
export function phaseAdj(phase, weightKg, tdee){
  const ph = PHASES[phase] || PHASES.mantenimiento;
  if(!ok(tdee)) return ph.adj || 0;
  let kcal = 0;
  if(ph.delta) kcal = ph.delta;
  else if(ph.rate && ok(weightKg)) kcal = ph.rate * weightKg * KCAL_KG / (ph.per === 'mes' ? 30.4 : 7);
  else return ph.adj || 0;
  return Math.max(-0.4, Math.min(0.25, Math.round(kcal / tdee * 1000) / 1000));
}
// Proteína por defecto: la de la fase; con dieta vegana, +0,2 g/kg (menor biodisponibilidad de la proteína vegetal)
export const defaultProtein = (phase, { vegan = false } = {}) => Math.round(((PHASES[phase] || PHASES.mantenimiento).prot + (vegan ? 0.2 : 0)) * 10) / 10;
// Grasas por defecto: ~1 g/kg con kcal de mantenimiento o superávit (ejemplo del módulo); 0,7-0,8 g/kg en déficit
export const defaultFat = phase => (PHASES[phase] || PHASES.mantenimiento).fat || 0.8;
// Estrategias nutricionales (módulo IPT): cómo se organiza la dieta dentro de las kcal y macros
export const STRATEGIES = {
  flexible:   { label:'Flexible (IIFYM 80/20)', note:'Dieta flexible: el 80 % de alimentos frescos y nutritivos; el 20 % libre si cabe en tus macros. Registra lo que comes para cuadrarlos.' },
  real:       { label:'Comida real (clean eating)', note:'Comida real: alimentos frescos y mínimamente procesados, por porciones sencillas; prioriza verduras, frutas y fibra.' },
  ayuno:      { label:'Ayuno intermitente 16/8', note:'Ayuno intermitente: come en una ventana de 8 horas (p. ej. 12:00-20:00) con 2-3 comidas; reparte la proteína entre ellas y entrena dentro o cerca de la ventana.' },
  cetogenica: { label:'Cetogénica (menos de 50 g de carbohidratos)', note:'Cetogénica: menos de 50 g de carbohidratos al día; la energía sale sobre todo de las grasas. Las primeras 1-2 semanas puede costar (gripe keto): agua y sal suficientes.' },
};
// Creatina (módulo IPT): carga 0,25-0,35 g/kg/día 5-7 días + mantenimiento 0,07-0,1 g/kg; o solo mantenimiento (~60 días
// para saturar). Monohidrato: la forma con más evidencia (ISSN, Kreider 2017).
export function creatinePlan(weightKg, protocol = 'mantenimiento'){
  if(!ok(weightKg)) return null;
  const g = f => Math.round(weightKg * f);
  const maint = `${g(0.07)}-${g(0.1)} g/día`;
  return protocol === 'carga'
    ? { protocol, text:`Creatina monohidrato: ${g(0.25)}-${g(0.35)} g/día repartidos en 3-4 tomas durante 5-7 días; después ${maint}. Satura antes (efecto en la primera semana).` }
    : { protocol:'mantenimiento', text:`Creatina monohidrato: ${maint} todos los días, con una comida. Satura en unas 8 semanas, con menos molestias digestivas.` };
}
// Fase sugerida según el objetivo del programa
export const PHASE_BY_OBJECTIVE = { salud:'mantenimiento', estetica:'recomposicion', hipertrofia:'volumen',
  fuerza:'mantenimiento', rendimiento:'mantenimiento', perdida_grasa:'definicion' };
export const FORMULAS = {
  mifflin: 'Mifflin-St Jeor',
  harris:  'Harris-Benedict revisada',
  katch:   'Katch-McArdle (requiere % de grasa)',
};
export function bmr({ sex, age, weightKg, heightCm, bodyFat, formula = 'mifflin' }){
  if(!ok(weightKg)) return null;
  if(formula === 'katch' && ok(bodyFat)) return 370 + 21.6 * weightKg * (1 - bodyFat / 100);
  if(!ok(heightCm) || !ok(age)) return null;
  if(formula === 'harris'){
    return sex === 'F' ? 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.330 * age
                       : 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * age;
  }
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'F' ? -161 : 5);
}
// Plan de nutrición: kcal objetivo, macros por kg, agua, estrategia, refeed y creatina.
// Con IMC ≥30, proteína, grasa y agua se calculan sobre el peso de referencia (IMC 25).
export function nutritionPlan(p){
  const base = bmr(p);
  if(base == null) return null;
  const act = ACTIVITY.find(a => a.id === p.activity) || ACTIVITY[2];
  const ph = PHASES[p.phase] || PHASES.mantenimiento;
  const tdee = base * act.f;
  const adj = Number.isFinite(p.adj) ? p.adj : phaseAdj(p.phase, p.weightKg, tdee);   // ajuste manual (p. ej. −0,18) o el de la fase
  const kcal = Math.round(tdee * (1 + adj) / 10) * 10;
  const b = bmi(p.weightKg, p.heightCm);
  const refWeight = b && b >= 30 ? r1(25 * (p.heightCm / 100) ** 2) : p.weightKg;
  const protPerKg = ok(p.protPerKg) ? p.protPerKg : defaultProtein(p.phase, { vegan: !!p.vegan });
  const fatPerKg = ok(p.fatPerKg) ? p.fatPerKg : defaultFat(p.phase);
  const strategy = STRATEGIES[p.strategy] ? p.strategy : 'flexible';
  const protein = Math.round(protPerKg * refWeight);
  let fat = Math.round(fatPerKg * refWeight), carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  // Cetogénica: carbohidratos por debajo de 50 g (5-10 % de las kcal) y el resto de la energía en grasas
  if(strategy === 'cetogenica'){ carbs = Math.min(50, Math.max(20, Math.round(kcal * 0.07 / 4))); fat = Math.max(0, Math.round((kcal - protein * 4 - carbs * 4) / 9)); }
  // Agua (módulo IPT): 40 ml/kg al día; los días de entreno, 500 ml 2 h antes y 200 ml cada 15 min durante la sesión
  const mins = p.minutes || 45;
  const waterRestMl = Math.round(refWeight * 40 / 50) * 50;
  const waterMl = waterRestMl + 500 + Math.ceil(mins / 15) * 200;
  // Efecto térmico de los alimentos con este reparto (módulo IPT): ya va incluido en el factor de actividad
  const tef = Math.round(carbs * 4 * 0.07 + protein * 4 * 0.27 + fat * 9 * 0.025);
  // Ritmo de cambio de peso esperado con estas kcal
  const weeklyKg = (kcal - tdee) * 7 / KCAL_KG;
  const pctWeek = ok(p.weightKg) ? Math.round(weeklyKg / p.weightKg * 1000) / 10 : 0;
  const pct = x => kcal ? Math.round(x / kcal * 100) : 0;
  const warnings = [];
  const pops = p.populations || [];
  if(adj < 0 && pops.some(x => x === 'embarazo' || x === 'posparto')) warnings.push('Embarazo / posparto: no apliques déficit calórico; deriva a nutricionista.');
  if(adj < -0.15 && pops.includes('adolescente')) warnings.push('Adolescente: evita déficits agresivos; prioriza hábitos.');
  if(pops.includes('diabetes')) warnings.push('Diabetes: reparte los carbohidratos y coordina con su médico o nutricionista.');
  if(pops.includes('higado_graso')) warnings.push(adj < -0.25 ? 'Hígado graso: el déficit es demasiado agresivo; busca 0,5-1 kg/semana.' : 'Hígado graso: sin alcohol, poca azúcar añadida (refrescos, jugos, repostería) y pérdida gradual: un 7-10 % del peso mejora el hígado.');
  if(pops.includes('cirrosis')) warnings.push('Fibrosis avanzada / cirrosis: no apliques déficit sin el hepatólogo; proteína 1,2-1,5 g/kg, colación nocturna y sin ayunos largos.');
  if(pops.includes('metabolico')) warnings.push('Prediabetes / colesterol: reparte los carbohidratos, prioriza fibra y legumbres y limita azúcares y ultraprocesados.');
  if(pops.includes('sop')) warnings.push('SOP: déficit moderado, proteína suficiente y carbohidratos ricos en fibra; evita dietas extremas.');
  if(pops.includes('hipotiroidismo')) warnings.push('Hipotiroidismo: el gasto real puede ser algo menor que el estimado; revisa el progreso cada 2-3 semanas.');
  if(pops.includes('cardiopatia')) warnings.push('Cardiopatía: limita la sal y coordina la alimentación con su cardiólogo.');
  if(kcal < (p.sex === 'F' ? 1200 : 1500)) warnings.push('Las kcal quedan por debajo del mínimo prudente: reduce el déficit.');
  if(strategy !== 'cetogenica' && carbs < 100) warnings.push('Carbohidratos muy bajos para entrenar con intensidad.');
  // Ritmos del módulo: perder 0,5-1 % por semana; ganar ~1 % al mes; recomposición dentro de ±500 kcal
  const phase = p.phase || 'mantenimiento';
  if(pctWeek < -1 && phase !== 'minicut') warnings.push(`Pérdida estimada del ${String(-pctWeek).replace('.', ',')} % del peso por semana: por encima del 0,5-1 % recomendado; más riesgo de perder músculo.`);
  if(pctWeek * 4.35 > 1.5) warnings.push(`Ganancia estimada del ${String(Math.round(pctWeek * 43.5) / 10).replace('.', ',')} % del peso al mes: por encima del ~1 % recomendado; acumula más grasa.`);
  if(phase === 'recomposicion' && Math.abs(kcal - tdee) > 500) warnings.push('Recomposición: quédate a menos de 500 kcal del mantenimiento (más arriba no pierdes grasa; más abajo frenas el músculo).');
  if(phase === 'minicut') warnings.push('Minicut: no más de 2-3 semanas. Proteína alta (hasta 3 g/kg), carbohidratos alrededor del entrenamiento y el mismo volumen e intensidad de entrenamiento.');
  if(['volumen', 'recomposicion'].includes(phase) && protPerKg < 1.2) warnings.push('Menos de 1,2 g/kg de proteína no favorece ganar músculo (ideal 1,6-2,2 g/kg).');
  if(strategy !== 'cetogenica' && kcal && fat * 9 / kcal < 0.2) warnings.push('Grasas por debajo del 20 % de las kcal: súbelas a 0,8-1 g/kg.');
  if(strategy === 'cetogenica'){
    warnings.push('Cetogénica: rinde peor en esfuerzos muy intensos (series largas, intervalos, CrossFit); valora carbohidratos alrededor del entrenamiento si el rendimiento cae.');
    if(pops.some(x => ['diabetes', 'embarazo', 'posparto', 'cirrosis', 'adolescente'].includes(x))) warnings.push('Cetogénica con diabetes, embarazo, posparto, adolescencia o hepatopatía: solo con médico o nutricionista.');
  }
  if(strategy === 'ayuno' && pops.some(x => ['diabetes', 'embarazo', 'posparto', 'cirrosis', 'adolescente'].includes(x))) warnings.push('Ayuno intermitente con diabetes, embarazo, posparto, adolescencia o hepatopatía: solo con médico o nutricionista.');
  // Refeed (módulo IPT): en déficit, 1 día por semana a mantenimiento subiendo sobre todo los carbohidratos
  const refeed = p.refeed && kcal < tdee ? { kcal: Math.round(tdee / 10) * 10, carbs: carbs + Math.round((Math.round(tdee / 10) * 10 - kcal) / 4) } : null;
  const creatine = p.creatine ? creatinePlan(p.weightKg, p.creatine) : null;
  if(creatine && pops.some(x => ['embarazo', 'posparto', 'adolescente'].includes(x))) warnings.push('Creatina en embarazo, posparto o adolescencia: solo con indicación médica.');
  if(creatine && pops.includes('cirrosis')) warnings.push('Creatina con hepatopatía avanzada: consúltalo con su médico.');
  return { bmr:Math.round(base), tdee:Math.round(tdee), kcal, protein, fat, carbs, waterMl, waterRestMl, refWeight, tef, weeklyKg: Math.round(weeklyKg * 100) / 100, pctWeek,
           protPerKg, fatPerKg, adj, phase, activity:act.id, formula:p.formula || 'mifflin', strategy, strategyNote: STRATEGIES[strategy].note, refeed, creatine,
           pct:{ protein:pct(protein * 4), carbs:pct(carbs * 4), fat:pct(fat * 9) }, warnings };
}
