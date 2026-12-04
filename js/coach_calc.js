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
export const PHASES = {
  definicion_fuerte: { label:'Definición (−20 %)',             adj:-0.20, prot:2.2 },
  definicion:        { label:'Definición suave (−10 %)',       adj:-0.10, prot:2.0 },
  mantenimiento:     { label:'Mantenimiento',                  adj:0,     prot:1.6 },
  recomposicion:     { label:'Recomposición (mantenimiento, proteína alta)', adj:0, prot:2.0 },
  volumen:           { label:'Volumen limpio (+10 %)',         adj:0.10,  prot:1.8 },
};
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
// Plan de nutrición: kcal objetivo, macros por kg y agua.
// Con IMC ≥30, proteína y grasa se calculan sobre el peso de referencia (IMC 25).
export function nutritionPlan(p){
  const base = bmr(p);
  if(base == null) return null;
  const act = ACTIVITY.find(a => a.id === p.activity) || ACTIVITY[2];
  const ph = PHASES[p.phase] || PHASES.mantenimiento;
  const tdee = base * act.f;
  const adj = Number.isFinite(p.adj) ? p.adj : ph.adj;   // ajuste manual (p. ej. −0,18) sobre el de la fase
  const kcal = Math.round(tdee * (1 + adj) / 10) * 10;
  const b = bmi(p.weightKg, p.heightCm);
  const refWeight = b && b >= 30 ? r1(25 * (p.heightCm / 100) ** 2) : p.weightKg;
  const protPerKg = ok(p.protPerKg) ? p.protPerKg : ph.prot;
  const fatPerKg = ok(p.fatPerKg) ? p.fatPerKg : 0.8;
  const protein = Math.round(protPerKg * refWeight);
  const fat = Math.round(fatPerKg * refWeight);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  // Agua: 35 ml/kg + ~600 ml por hora de entrenamiento (días de entreno)
  const waterMl = Math.round((Math.min(p.weightKg * 35, 4000) + ((p.minutes || 45) / 60) * 600) / 50) * 50;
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
  if(carbs < 100) warnings.push('Carbohidratos muy bajos para entrenar con intensidad.');
  return { bmr:Math.round(base), tdee:Math.round(tdee), kcal, protein, fat, carbs, waterMl, refWeight,
           protPerKg, fatPerKg, adj, phase:p.phase || 'mantenimiento', activity:act.id, formula:p.formula || 'mifflin',
           pct:{ protein:pct(protein * 4), carbs:pct(carbs * 4), fat:pct(fat * 9) }, warnings };
}
