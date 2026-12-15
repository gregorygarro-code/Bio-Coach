// ===== Biblioteca de ejercicios + motor biomecánico =====
import { LM, angle, angleFromVertical, midpoint, vis, clamp, X } from './utils.js?v=109';
import { sportProfile } from './sports.js?v=109';

// --- helpers de ángulos sobre landmarks ---
function tri(lm, a, b, c){
  if(vis(lm[a]) && vis(lm[b]) && vis(lm[c])) return angle(lm[a], lm[b], lm[c]);
  return null;
}
// media de ambos lados si ambos visibles; si no, el que haya
function bilateral(lm, left, right){
  const l = tri(lm, ...left), r = tri(lm, ...right);
  if(l!=null && r!=null) return (l+r)/2;
  return l!=null ? l : r;
}
function bestSide(lm, left, right){
  const l = tri(lm, ...left), r = tri(lm, ...right);
  const vl = vis(lm[left[1]]) ? (lm[left[1]].visibility??1) : 0;
  const vr = vis(lm[right[1]]) ? (lm[right[1]].visibility??1) : 0;
  if(l!=null && r!=null) return vl>=vr ? l : r;
  return l!=null ? l : r;
}

const ELBOW_L=[LM.L_SHOULDER,LM.L_ELBOW,LM.L_WRIST];
const ELBOW_R=[LM.R_SHOULDER,LM.R_ELBOW,LM.R_WRIST];
const KNEE_L =[LM.L_HIP,LM.L_KNEE,LM.L_ANKLE];
const KNEE_R =[LM.R_HIP,LM.R_KNEE,LM.R_ANKLE];
const HIP_L  =[LM.L_SHOULDER,LM.L_HIP,LM.L_KNEE];
const HIP_R  =[LM.R_SHOULDER,LM.R_HIP,LM.R_KNEE];
const SHLDR_L=[LM.L_HIP,LM.L_SHOULDER,LM.L_ELBOW];   // abducción de hombro (izq)
const SHLDR_R=[LM.R_HIP,LM.R_SHOULDER,LM.R_ELBOW];

const elbow = lm => bilateral(lm, ELBOW_L, ELBOW_R);
const knee  = lm => bilateral(lm, KNEE_L, KNEE_R);
const hip   = lm => bilateral(lm, HIP_L, HIP_R);

// --- Medidas para ejercicios sin un ángulo principal claro (poleas, máquinas, muñeca, rotaciones…) ---
// Las distancias se normalizan por la longitud del tronco (hombros→cadera), que apenas cambia con el
// ángulo de cámara; así valen igual de frente, de lado o a 45°.
// (X(p): x en unidades de y, corregido por la proporción de la imagen)
const midp = (a, b) => (vis(a) && vis(b)) ? { x:(a.x + b.x) / 2, y:(a.y + b.y) / 2, ar:a.ar } : vis(a) ? a : vis(b) ? b : null;
const dst = (a, b) => Math.hypot(X(a) - X(b), a.y - b.y);
const torsoLen = lm => { const sh = midp(lm[LM.L_SHOULDER], lm[LM.R_SHOULDER]), hp = midp(lm[LM.L_HIP], lm[LM.R_HIP]);
  return sh && hp ? dst(sh, hp) || null : null; };
const pairDist = (lm, a, b) => { const T = torsoLen(lm); return T && vis(lm[a]) && vis(lm[b]) ? dst(lm[a], lm[b]) / T : null; };
const pairDx = (lm, a, b) => { const T = torsoLen(lm); return T && vis(lm[a]) && vis(lm[b]) ? Math.abs(X(lm[a]) - X(lm[b])) / T : null; };
const minOf = (l, r) => l != null && r != null ? Math.min(l, r) : l ?? r;
const maxOf = (l, r) => l != null && r != null ? Math.max(l, r) : l ?? r;
// Ejercicios a un brazo: seguir el lado que se mueve (más variación reciente). La media de los dos
// brazos se queda en la mitad del recorrido, y el «lado más visible» puede ser el brazo quieto.
// Cambia de lado solo si el otro se mueve claramente más (histéresis).
const activeSide = (L, Rt) => { let pl = null, pr = null, el = 0, er = 0, side = null;
  return lm => { const l = tri(lm, ...L), r = tri(lm, ...Rt);
    if(l != null && pl != null) el = el * 0.97 + Math.abs(l - pl) * 0.03;
    if(r != null && pr != null) er = er * 0.97 + Math.abs(r - pr) * 0.03;
    if(l != null) pl = l; if(r != null) pr = r;
    if(l == null || r == null) return l ?? r;
    if(side == null || (side === 'L' ? er > el * 2.5 : el > er * 2.5)) side = el >= er ? 'L' : 'R';
    return side === 'L' ? l : r; }; };
const MEASURE = {
  shoulder:   lm => bilateral(lm, SHLDR_L, SHLDR_R),                                   // brazo vs tronco (°)
  shoulder1:  lm => bestSide(lm, SHLDR_L, SHLDR_R),
  elbow1:     lm => bestSide(lm, ELBOW_L, ELBOW_R),
  elbowMin:   lm => minOf(tri(lm, ...ELBOW_L), tri(lm, ...ELBOW_R)),                    // el brazo que trabaja (remo renegado)
  kneeMin:    lm => minOf(tri(lm, ...KNEE_L), tri(lm, ...KNEE_R)),                      // la pierna que flexiona (cossack)
  hipMax:     lm => maxOf(tri(lm, ...HIP_L), tri(lm, ...HIP_R)),                        // la pierna que extiende (patada)
  ankle:      lm => bilateral(lm, [LM.L_KNEE, LM.L_ANKLE, LM.L_FOOT], [LM.R_KNEE, LM.R_ANKLE, LM.R_FOOT]),   // flexión plantar (°)
  wrist:      lm => bestSide(lm, [LM.L_ELBOW, LM.L_WRIST, 19], [LM.R_ELBOW, LM.R_WRIST, 20]),              // codo-muñeca-índice (°)
  kneeSpread: lm => pairDx(lm, LM.L_KNEE, LM.R_KNEE),
  footSpread: lm => pairDx(lm, LM.L_ANKLE, LM.R_ANKLE),
  handSpread: lm => pairDist(lm, LM.L_WRIST, LM.R_WRIST),
  // altura de la mano más alta: 0 = cadera, 1 = hombros, ~1,8 = brazo estirado arriba
  handLift:   lm => { const T = torsoLen(lm), hp = midp(lm[LM.L_HIP], lm[LM.R_HIP]); const w = [lm[LM.L_WRIST], lm[LM.R_WRIST]].filter(vis);
    return T && hp && w.length ? (hp.y - Math.min(...w.map(p => p.y))) / T : null; },
  // hombros → orejas (encogimiento: la distancia baja)
  shrug:      lm => { const T = torsoLen(lm), sh = midp(lm[LM.L_SHOULDER], lm[LM.R_SHOULDER]), ear = midp(lm[7], lm[8]); return T && sh && ear ? (sh.y - ear.y) / T : null; },
  // inclinación lateral del tronco y rotación (manos a un lado de la cadera)
  sideLean:   lm => { const T = torsoLen(lm), sh = midp(lm[LM.L_SHOULDER], lm[LM.R_SHOULDER]), hp = midp(lm[LM.L_HIP], lm[LM.R_HIP]); return T && sh && hp ? Math.abs(X(sh) - X(hp)) / T : null; },
  twist:      lm => { const T = torsoLen(lm), w = midp(lm[LM.L_WRIST], lm[LM.R_WRIST]), hp = midp(lm[LM.L_HIP], lm[LM.R_HIP]); return T && w && hp ? Math.abs(X(w) - X(hp)) / T : null; },
  // rodilla que más sube, respecto a la cadera (−0,9 = de pie, ~0 = rodilla a la altura de la cadera).
  // Vale de frente y de lado (de frente, el ángulo de cadera apenas se ve al subir la rodilla hacia la cámara)
  kneeLift:   lm => { const T = torsoLen(lm), hp = midp(lm[LM.L_HIP], lm[LM.R_HIP]); const k = [lm[LM.L_KNEE], lm[LM.R_KNEE]].filter(vis);
    return T && hp && k.length ? (hp.y - Math.min(...k.map(p => p.y))) / T : null; },
  // tronco respecto a la vertical (0 = de pie, ~90 = tumbado o en plancha)
  trunkTilt:  lm => { const sh = midp(lm[LM.L_SHOULDER], lm[LM.R_SHOULDER]), hp = midp(lm[LM.L_HIP], lm[LM.R_HIP]); return sh && hp ? Math.abs(Math.atan2(X(sh) - X(hp), hp.y - sh.y)) * 180 / Math.PI : null; },
};

// clave de check
const ok   = m => ({level:'good', msg:m});
const warn = m => ({level:'warn', msg:m});
const bad  = m => ({level:'bad',  msg:m});

// alineación tronco-cadera-tobillo (para flexiones/plancha)
function bodyLineAngle(lm){
  const sh=midpoint(lm[LM.L_SHOULDER],lm[LM.R_SHOULDER]);
  const hp=midpoint(lm[LM.L_HIP],lm[LM.R_HIP]);
  const an=midpoint(lm[LM.L_ANKLE],lm[LM.R_ANKLE]);
  return angle(sh,hp,an);
}

// ===== Motor de conteo de repeticiones (máquina de estados con histéresis) =====
export class RepCounter{
  constructor(ex){ this.ex=ex; this.reset(); }
  reset(){
    this.reps=0; this.phase='reset';
    this.repMin=Infinity; this.repMax=-Infinity;
    this.lastRepMin=null; this.lastRepMax=null; this.lastRom=null; this.roms=[];
    this.lo=null; this.hi=null; this.win=[]; this.prev=null; this.prev2=null; this.jit=0;
    this.phaseStart=performance.now(); this.tempo={down:null,up:null};
  }
  // Umbrales de cada repetición. Se sigue la envolvente de lo que se mueve el cliente (lo-hi, se relaja
  // despacio si cambia la postura o la cámara) y:
  //  · rep.adaptive (poleas, máquinas, muñeca, encogimientos…: el valor absoluto depende de la cámara):
  //    umbrales al 70 % y 30 % del recorrido observado; no cuenta si el recorrido < rep.minRange.
  //  · umbrales fijos (ángulos de diseño, medidos de lado): si la cámara está en ángulo o la persona
  //    tiene menos movilidad, el ángulo visible puede no llegar al umbral aunque la repetición sea
  //    buena. Si el recorrido visible es amplio (≥ 80 % del de diseño), se relajan los umbrales a ese
  //    recorrido. Las medias repeticiones siguen sin contar; la profundidad la vigila la técnica.
  thresholds(val){
    const r=this.ex.rep;
    if(this.lo==null){ this.lo=val; this.hi=val; }
    this.lo = val<this.lo ? val : this.lo+(val-this.lo)*0.004;   // ~8 s
    this.hi = val>this.hi ? val : this.hi+(val-this.hi)*0.004;
    const R=this.hi-this.lo;
    // Calidad de la señal: si el valor salta mucho entre fotogramas (detector perdido, brazo tapado)
    // respecto al recorrido, no se cuenta con umbrales relativos: contarían ruido.
    const noisy = this.jit > 0.15*R;
    if(r.adaptive){
      if(R<r.minRange || noisy) return null;
      return r.effort==='low' ? { effort:'low', effortThresh:this.hi-0.7*R, resetThresh:this.hi-0.3*R }
                              : { effort:'high', effortThresh:this.lo+0.7*R, resetThresh:this.lo+0.3*R };
    }
    const design=Math.abs(r.resetThresh-r.effortThresh);
    if(!noisy && R>=Math.max(25, 0.8*design)){
      const t = r.effort==='low'
        ? { effort:'low', effortThresh:Math.max(r.effortThresh, this.hi-0.6*R), resetThresh:Math.min(r.resetThresh, this.hi-0.2*R) }
        : { effort:'high', effortThresh:Math.min(r.effortThresh, this.lo+0.6*R), resetThresh:Math.max(r.resetThresh, this.lo+0.2*R) };
      if(Math.abs(t.resetThresh-t.effortThresh)>=10) return t;
    }
    return r;
  }
  update(raw){
    if(raw==null) return {rep:false, phase:this.phase, reps:this.reps};
    // Mediana de los 5 últimos valores: elimina los saltos de un fotograma del detector (brazo tapado
    // por el cuerpo o la máquina) sin apenas retraso (~2 fotogramas)
    this.win.push(raw); if(this.win.length>5) this.win.shift();
    const val=[...this.win].sort((a,b)=>a-b)[this.win.length>>1];
    this.val=val;   // señal filtrada (la usa el registro por repetición, js/repdata.js)
    // Irregularidad: segunda diferencia (un movimiento rápido pero suave la tiene pequeña; el ruido, grande)
    if(this.prev2!=null) this.jit = this.jit*0.9 + Math.abs(val-2*this.prev+this.prev2)*0.1;
    this.prev2=this.prev; this.prev=val;
    this.repMin=Math.min(this.repMin,val);
    this.repMax=Math.max(this.repMax,val);
    const th=this.thresholds(val), r0=this.ex.rep;
    if(!th) return {rep:false, phase:this.phase, reps:this.reps};
    const {effort, effortThresh, resetThresh}=th;
    let rep=false;
    // Cada fase dura al menos 120 ms (200 ms con umbrales relativos): el temblor del detector alrededor
    // de un umbral no suma repeticiones
    if(performance.now()-this.phaseStart<(th===r0 ? 120 : 200)) return {rep:false, phase:this.phase, reps:this.reps};
    if(this.phase==='reset'){
      const entered = effort==='low' ? val<effortThresh : val>effortThresh;
      if(entered){
        this.phase='effort';
        this.tempo.down=(performance.now()-this.phaseStart)/1000;
        this.phaseStart=performance.now();
      }
    }else{
      const exited = effort==='low' ? val>resetThresh : val<resetThresh;
      if(exited){
        this.phase='reset';
        this.tempo.up=(performance.now()-this.phaseStart)/1000;
        this.phaseStart=performance.now();
        this.lastRepMin=this.repMin; this.lastRepMax=this.repMax;
        this.lastRom=this.repMax-this.repMin; this.roms.push(this.lastRom);
        this.reps++; rep=true;
        this.repMin=Infinity; this.repMax=-Infinity;
      }
    }
    return {rep, phase:this.phase, reps:this.reps};
  }
}

// Equipamiento: 'bodyweight' | 'dumbbell' | 'band' | 'bar'
export const EQUIPMENT = {
  bodyweight:{label:'Peso corporal', ic:'🧍'},
  dumbbell:  {label:'Mancuernas / KB', ic:'🏋️'},
  band:      {label:'Bandas elásticas', ic:'🎗️'},
  bar:       {label:'Barra / banco', ic:'🔩'},
};

// Equipamiento detallado (lo que ve el usuario). Cada item aporta "capacidades"
// (caps) que son las que usan los ejercicios para el filtrado. weight:true habilita
// un campo para indicar los pesos disponibles.
// Unidad de peso por equipo: mancuernas, kettlebell, discos y balón en LB;
// las barras (olímpica/hexagonal) en KG (su peso propio). Las bandas son texto.
export const EQUIPMENT_DETAIL = [
  { id:'bodyweight', label:'Peso corporal',        ic:'🧍', caps:['bodyweight'] },
  { id:'yoga_mat',   label:'Mat de yoga',          ic:'🧘', caps:['bodyweight'] },
  { id:'dumbbells',  label:'Mancuernas',           ic:'🏋️', caps:['dumbbell'], weight:true, unit:'lb', wl:'Pesos disponibles (lb)', ph:'ej. 10, 15, 20, 25' },
  { id:'kettlebell', label:'Kettlebell',           ic:'🔔', caps:['dumbbell'], weight:true, unit:'lb', wl:'Pesos (lb)', ph:'ej. 25, 35, 45' },
  { id:'bands',      label:'Bandas elásticas',     ic:'🎗️', caps:['band'], weight:true, wl:'Resistencias', ph:'ej. media, fuerte' },
  { id:'trx',        label:'TRX / suspensión',     ic:'🪢', caps:['trx'] },
  { id:'med_ball',   label:'Balón medicinal',      ic:'⚽', caps:['dumbbell'], weight:true, unit:'lb', wl:'Peso (lb)', ph:'ej. 10' },
  { id:'plyo_box',   label:'Cajón pliométrico',    ic:'📦', caps:['box'] },
  { id:'bench',      label:'Banca',                ic:'🛋️', caps:['bench'] },
  { id:'squat_rack', label:'Rack de sentadillas',  ic:'🗜️', caps:['rack'] },
  { id:'barbell',    label:'Barra olímpica',       ic:'🏋️', caps:['bar'], weight:true, unit:'kg', wl:'Peso de la barra (kg)', ph:'ej. 20' },
  { id:'plates',     label:'Discos',               ic:'🟠', caps:[],               weight:true, unit:'lb', wl:'Discos por par (lb)', ph:'ej. 5, 10, 25, 45' },
  { id:'hex_bar',    label:'Barra hexagonal',      ic:'⬡',  caps:['hexbar'], weight:true, unit:'kg', wl:'Peso de la barra (kg)', ph:'ej. 25' },
  { id:'pullup_bar', label:'Barra de dominadas',   ic:'🚪', caps:['pullup'] },
  { id:'landmine',   label:'Landmine (barra anclada)', ic:'📐', caps:['landmine'] },
  // Gimnasios de condominio: máquinas guiadas y cardio
  { id:'multigym',     label:'Máquina multifuncional', ic:'🏗️', caps:['machine','cable'], weight:true, unit:'lb', wl:'Placas del stack (lb)', ph:'ej. 10, 20, 30, 40, 50' },
  { id:'cable_station',label:'Polea / estación de cables', ic:'🪢', caps:['cable'], weight:true, unit:'lb', wl:'Placas de la polea (lb)', ph:'ej. 5, 10, 15, 20' },
  { id:'smith',        label:'Máquina Smith',         ic:'🏗️', caps:['smith'], weight:true, unit:'lb', wl:'Discos por par (lb)', ph:'ej. 10, 25, 45' },
  { id:'leg_press',    label:'Prensa de piernas',     ic:'🦵', caps:['leg_press'], weight:true, unit:'lb', wl:'Discos por lado (lb)', ph:'ej. 25, 45' },
  // Gimnasio completo: máquinas específicas y estaciones
  { id:'gym_machines', label:'Máquinas de gimnasio (hombro, cadera, gemelo, hack…)', ic:'🏢', caps:['machine','gym_machine'], weight:true, unit:'lb', wl:'Placas del stack (lb)', ph:'ej. 10, 20, 30, 40, 50' },
  { id:'dip_station',  label:'Paralelas (fondos)',    ic:'🤸', caps:['dip'] },
  { id:'hyper_bench',  label:'Banco de hiperextensiones', ic:'🪑', caps:['hyper'] },
  { id:'ab_wheel',     label:'Rueda abdominal',       ic:'🛞', caps:['ab_wheel'] },
  { id:'treadmill',    label:'Caminadora',            ic:'🏃', caps:['treadmill'] },
  { id:'bike',         label:'Bicicleta estática',    ic:'🚴', caps:['bike'] },
  { id:'elliptical',   label:'Elíptica',              ic:'🌀', caps:['elliptical'] },
  { id:'rower',        label:'Remo ergómetro',        ic:'🚣', caps:['rower'] },
];
// Equipo de cardio (máquinas): se usa en entrada en calor y en condición física
export const CARDIO_MACHINE_CAPS = ['treadmill','bike','elliptical','rower'];
// Equipo guiado con stack/discos propios (la escalera de pesos sale de su inventario)
export const MACHINE_CAPS = { machine:'multigym', gym_machine:'gym_machines', cable:'cable_station', smith:'smith', leg_press:'leg_press' };
// Deriva las capacidades (bodyweight/dumbbell/band/bar) desde la selección detallada
// Equipo de un ejercicio: lista de alternativas; cada una puede combinar equipos con «+» (todos necesarios).
// Ej.: front squat ['bar+rack', 'dumbbell'] = barra y rack, o mancuernas. El primero de cada alternativa es el
// implemento que carga (loadTags); el resto, el apoyo que hace falta (banco, rack…).
export const usableWith = (e, caps) => !!e && (e.equipment || []).some(a => a.split('+').every(k => caps.has(k)));
export const loadTags = e => (e && e.equipment || []).map(a => a.split('+')[0]);
export function capsFromDetail(detailSet){
  const caps=new Set(['bodyweight']);          // el peso corporal siempre está disponible
  for(const it of EQUIPMENT_DETAIL){ if(detailSet.has(it.id)) it.caps.forEach(c=>caps.add(c)); }
  return caps;
}

// ===== Utilidades de peso / progresión automática =====
export const LB_TO_KG = 0.45359237;
// Convierte "10, 15, 20" en [10,15,20] (números positivos, ordenados)
export function parseWeightList(str){
  return String(str||'').split(/[,;]/).map(s=>parseFloat(String(s).replace(',','.')))
    .filter(n=>isFinite(n) && n>0).sort((a,b)=>a-b);
}
// Escalera de cargas de barra: peso de la barra (kg) + pares de discos (lb→kg)
// acumulados de menor a mayor. Devuelve totales en kg (redondeados a 0.5).
export function barbellLadder(barKg, platesLb){
  const bar = (isFinite(barKg) && barKg>0) ? barKg : 20;
  const plates = (platesLb||[]).slice().sort((a,b)=>a-b);
  const ladder = [Math.round(bar*2)/2];
  let total = bar;
  for(const p of plates){ total += 2*p*LB_TO_KG; ladder.push(Math.round(total*2)/2); }  // un par a cada lado
  return ladder;
}

// ===== Definición de ejercicios =====
export const EXERCISES = [
  {
    id:'squat', name:'Sentadilla', emoji:'🦵',
    equipment:['bodyweight','dumbbell','band'],
    muscles:'Cuádriceps · glúteo · core',
    view:'De frente o 45°, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:110, resetThresh:155 },
    gauges:[
      {label:'Rodilla', get:knee, min:70, max:175},
      {label:'Cadera',  get:hip,  min:60, max:180},
    ],
    cues:['Pecho arriba y espalda neutra','Rodillas hacia fuera, en línea con los pies','Baja hasta muslos paralelos','Empuja desde el talón'],
    checks(lm, c){
      const out=[];
      const depth = c.lastRepMin ?? c.repMin;
      if(isFinite(depth)){
        if(depth<=100) out.push(ok('Profundidad correcta'));
        else if(depth<=120) out.push(warn('Baja un poco más (muslos paralelos)'));
        else out.push(bad('Poca profundidad, baja más'));
      }
      // valgo de rodilla (rodillas que se meten hacia dentro) — vista frontal
      if(vis(lm[LM.L_KNEE])&&vis(lm[LM.R_KNEE])&&vis(lm[LM.L_ANKLE])&&vis(lm[LM.R_ANKLE])){
        const kneeGap=Math.abs(lm[LM.L_KNEE].x-lm[LM.R_KNEE].x);
        const ankGap =Math.abs(lm[LM.L_ANKLE].x-lm[LM.R_ANKLE].x);
        if(ankGap>0.02){
          const r=kneeGap/ankGap;
          if(r<0.65) out.push(bad('Rodillas hacia dentro: ábrelas'));
          else if(r<0.8) out.push(warn('Cuida que las rodillas no se metan'));
          else out.push(ok('Rodillas bien alineadas'));
        }
      }
      return out;
    }
  },

  {
    id:'pushup', name:'Flexiones', emoji:'💪',
    equipment:['bodyweight'],
    muscles:'Pecho · tríceps · hombro',
    view:'De lado o 45°, cuerpo entero',
    rep:{ measure:elbow, effort:'low', effortThresh:100, resetThresh:150 },
    gauges:[
      {label:'Codo', get:elbow, min:60, max:175},
      {label:'Cuerpo', get:bodyLineAngle, min:130, max:185},
    ],
    cues:['Cuerpo en línea recta (no subas la cadera)','Codos ~45° del cuerpo','Baja el pecho cerca del suelo','Aprieta el abdomen'],
    checks(lm, c){
      const out=[];
      const depth=c.lastRepMin ?? c.repMin;
      if(isFinite(depth)){
        if(depth<=95) out.push(ok('Buen rango de bajada'));
        else out.push(warn('Baja más, dobla más los codos'));
      }
      const bl=bodyLineAngle(lm);
      if(bl!=null){
        if(bl>=165) out.push(ok('Cuerpo recto'));
        else out.push(bad('Mantén el cuerpo recto (cadera en línea)'));
      }
      return out;
    }
  },

  {
    id:'lunge', name:'Zancadas', emoji:'🚶',
    equipment:['bodyweight','dumbbell'],
    muscles:'Cuádriceps · glúteo',
    view:'De lado, cuerpo entero',
    rep:{ measure:lm=>{ const l=tri(lm,...KNEE_L), r=tri(lm,...KNEE_R);
      const arr=[l,r].filter(v=>v!=null); return arr.length?Math.min(...arr):null; },
      effort:'low', effortThresh:105, resetThresh:155 },
    gauges:[
      {label:'Rodilla', get:lm=>{ const l=tri(lm,...KNEE_L), r=tri(lm,...KNEE_R); const a=[l,r].filter(v=>v!=null); return a.length?Math.min(...a):null; }, min:70, max:175},
      {label:'Cadera', get:hip, min:80, max:180},
    ],
    cues:['Tronco erguido','Rodilla delantera a 90°','La rodilla no pasa la punta del pie','Peso repartido'],
    checks(lm, c){
      const out=[];
      const depth=c.lastRepMin ?? c.repMin;
      if(isFinite(depth)){
        if(depth<=100) out.push(ok('Buena profundidad de zancada'));
        else out.push(warn('Baja más la rodilla trasera'));
      }
      return out;
    }
  },

  {
    id:'plank', name:'Plancha', emoji:'🧘', type:'hold',
    equipment:['bodyweight'],
    muscles:'Core · hombro',
    view:'De lado, cuerpo entero',
    rep:{ measure:bodyLineAngle, effort:'low', effortThresh:0, resetThresh:999 }, // no cuenta reps
    gauges:[ {label:'Cuerpo', get:bodyLineAngle, min:130, max:185} ],
    cues:['Cuerpo en línea recta','No hundas ni subas la cadera','Aprieta abdomen y glúteo','Respira'],
    checks(lm){
      const out=[]; const bl=bodyLineAngle(lm);
      if(bl!=null){
        if(bl>=168) out.push(ok('Alineación perfecta, aguanta'));
        else if(bl>=155) out.push(warn('Corrige la cadera ligeramente'));
        else out.push(bad('Cuerpo recto: corrige la cadera'));
      }
      return out;
    }
  },

  {
    id:'curl', name:'Curl de bíceps', emoji:'💪',
    equipment:['dumbbell','band'],
    muscles:'Bíceps',
    view:'De frente o de lado',
    rep:{ measure:elbow, effort:'low', effortThresh:60, resetThresh:150 },
    gauges:[ {label:'Codo', get:elbow, min:30, max:175} ],
    cues:['Codos pegados al cuerpo','Sube controlando, no balancees','Extiende del todo abajo','Sin impulso de la espalda'],
    checks(lm, c){
      const out=[];
      const rom=c.lastRom;
      if(rom!=null){
        if(rom>=90) out.push(ok('Rango completo'));
        else out.push(warn('Recorrido corto: extiende y flexiona más'));
      }
      // deriva de codo (brazo que se adelanta)
      const drift=Math.min(...[[LM.L_SHOULDER,LM.L_ELBOW],[LM.R_SHOULDER,LM.R_ELBOW]]
        .map(([s,e])=> (vis(lm[s])&&vis(lm[e]))?angleFromVertical(lm[s],lm[e]):999));
      if(drift<900){
        if(drift<=25) out.push(ok('Codos estables'));
        else out.push(warn('Mantén el codo pegado, no lo adelantes'));
      }
      return out;
    }
  },

  {
    id:'ohp', name:'Press de hombro', emoji:'🙆',
    equipment:['dumbbell','band'],
    muscles:'Hombro · tríceps',
    view:'De frente, medio cuerpo',
    rep:{ measure:elbow, effort:'high', effortThresh:155, resetThresh:100 },
    gauges:[ {label:'Codo', get:elbow, min:70, max:180} ],
    cues:['Aprieta el core, no arquees la espalda','Sube hasta extender los codos','Muñecas sobre los hombros','Baja controlado a la altura del mentón'],
    checks(lm, c){
      const out=[];
      const top=c.lastRepMax;
      if(top!=null){
        if(top>=160) out.push(ok('Bloqueo completo arriba'));
        else out.push(warn('Extiende del todo arriba'));
      }
      // muñecas por encima de hombros
      const wristsUp=[[LM.L_WRIST,LM.L_SHOULDER],[LM.R_WRIST,LM.R_SHOULDER]]
        .some(([w,s])=>vis(lm[w])&&vis(lm[s])&&lm[w].y<lm[s].y);
      if(wristsUp) out.push(ok('Trayectoria vertical correcta'));
      return out;
    }
  },

  {
    id:'row', name:'Remo inclinado', emoji:'🚣',
    equipment:['dumbbell','band'],
    muscles:'Espalda · bíceps',
    view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:75, resetThresh:150 },
    gauges:[
      {label:'Codo', get:elbow, min:40, max:175},
      {label:'Cadera', get:hip, min:60, max:180},
    ],
    cues:['Cadera en bisagra, espalda neutra','Lleva el codo hacia atrás y arriba','Aprieta la escápula','No tires con impulso'],
    checks(lm, c){
      const out=[];
      const h=hip(lm);
      if(h!=null){
        if(h<140) out.push(ok('Buena posición de bisagra'));
        else out.push(warn('Inclínate más desde la cadera'));
      }
      const rom=c.lastRom;
      if(rom!=null && rom>=70) out.push(ok('Recorrido de tirón completo'));
      return out;
    }
  },

  {
    id:'rdl', name:'Peso muerto rumano', emoji:'🏋️',
    equipment:['dumbbell','band'],
    muscles:'Isquios · glúteo · espalda',
    view:'De lado, cuerpo entero',
    rep:{ measure:hip, effort:'high', effortThresh:165, resetThresh:120 },
    gauges:[
      {label:'Cadera', get:hip, min:60, max:180},
      {label:'Rodilla', get:knee, min:120, max:180},
    ],
    cues:['Bisagra de cadera, no sentadilla','Espalda recta todo el recorrido','Rodillas ligeramente flexionadas','Termina de pie apretando glúteo'],
    checks(lm, c){
      const out=[];
      const bottom=c.lastRepMin;
      if(bottom!=null){
        if(bottom<=110) out.push(ok('Buena bisagra de cadera'));
        else out.push(warn('Baja más la cadera hacia atrás'));
      }
      const top=c.lastRepMax;
      if(top!=null && top<160) out.push(warn('Termina de pie, aprieta glúteo'));
      return out;
    }
  },

  {
    id:'swing', name:'Swing (kettlebell)', emoji:'🔔',
    equipment:['dumbbell'],
    muscles:'Glúteo · isquios · core',
    view:'De lado, cuerpo entero',
    rep:{ measure:hip, effort:'high', effortThresh:165, resetThresh:120 },
    gauges:[ {label:'Cadera', get:hip, min:60, max:180} ],
    cues:['Potencia desde la cadera, no los brazos','Espalda neutra en la bisagra','Aprieta glúteo arriba','Ritmo explosivo y controlado'],
    checks(lm, c){
      const out=[];
      const top=c.lastRepMax;
      if(top!=null){
        if(top>=165) out.push(ok('Buena extensión de cadera'));
        else out.push(warn('Extiende más la cadera arriba'));
      }
      return out;
    }
  },

  {
    id:'facepull', name:'Face pull (banda)', emoji:'🎗️',
    equipment:['band'],
    muscles:'Deltoides posterior · espalda alta',
    view:'De frente, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:85, resetThresh:150 },
    gauges:[ {label:'Codo', get:elbow, min:50, max:175} ],
    cues:['Codos altos, a la altura de los hombros','Lleva la banda hacia la cara','Aprieta la escápula','Controla la vuelta'],
    checks(lm, c){
      const out=[];
      const rom=c.lastRom;
      if(rom!=null && rom>=55) out.push(ok('Buen tirón hacia la cara'));
      // codos altos
      const high=[[LM.L_ELBOW,LM.L_SHOULDER],[LM.R_ELBOW,LM.R_SHOULDER]]
        .some(([e,s])=>vis(lm[e])&&vis(lm[s])&&lm[e].y<=lm[s].y+0.04);
      out.push(high?ok('Codos a buena altura'):warn('Sube los codos a la altura del hombro'));
      return out;
    }
  },

  {
    id:'lateral', name:'Elevaciones laterales', emoji:'🕊️',
    equipment:['dumbbell','band'],
    muscles:'Deltoides lateral',
    view:'De frente, medio cuerpo',
    rep:{ measure:lm=>bilateral(lm,SHLDR_L,SHLDR_R), effort:'high', effortThresh:78, resetThresh:40 },
    gauges:[ {label:'Hombro', get:lm=>bilateral(lm,SHLDR_L,SHLDR_R), min:10, max:110} ],
    cues:['Sube los brazos a los lados hasta la altura del hombro','No pases de la horizontal','Codos ligeramente flexionados','Baja controlando'],
    checks(lm, c){
      const out=[];
      const top=c.lastRepMax;
      if(top!=null){
        if(top>105) out.push(warn('No subas por encima del hombro'));
        else if(top>=80) out.push(ok('Altura correcta (hasta el hombro)'));
        else out.push(warn('Sube un poco más, hasta la horizontal'));
      }
      // simetría
      const l=tri(lm,...SHLDR_L), r=tri(lm,...SHLDR_R);
      if(l!=null&&r!=null&&Math.abs(l-r)>18) out.push(warn('Sube ambos brazos por igual'));
      return out;
    }
  },

  {
    id:'pullup', name:'Dominadas', emoji:'🧗',
    equipment:['bar'],
    muscles:'Dorsal · bíceps · espalda',
    view:'De frente, cuerpo entero',
    rep:{ measure:elbow, effort:'low', effortThresh:80, resetThresh:160 },
    gauges:[ {label:'Codo', get:elbow, min:40, max:180} ],
    cues:['Cuelga con brazos extendidos','Lleva el pecho a la barra','Aprieta la escápula abajo','Controla la bajada'],
    checks(lm, c){
      const out=[];
      const bottom=c.lastRepMax; // extensión abajo (codo grande)
      if(bottom!=null){
        if(bottom>=160) out.push(ok('Extensión completa abajo'));
        else out.push(warn('Extiende del todo los brazos abajo'));
      }
      // mentón por encima de las muñecas (arriba)
      const chin=[[LM.NOSE,LM.L_WRIST],[LM.NOSE,LM.R_WRIST]]
        .some(([n,w])=>vis(lm[n])&&vis(lm[w])&&lm[n].y<lm[w].y);
      if(c.phase==='effort') out.push(chin?ok('Barbilla sobre la barra'):warn('Sube más, barbilla a la barra'));
      return out;
    }
  },

  {
    id:'dip', name:'Fondos en banco', emoji:'🪑',
    equipment:['bar','bodyweight'],
    muscles:'Tríceps · pecho · hombro',
    view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:100, resetThresh:155 },
    gauges:[ {label:'Codo', get:elbow, min:60, max:175} ],
    cues:['Codos hacia atrás, no hacia fuera','Baja hasta ~90° de codo','Hombros abajo, lejos de las orejas','Empuja hasta extender'],
    checks(lm, c){
      const out=[];
      const depth=c.lastRepMin ?? c.repMin;
      if(isFinite(depth)){
        if(depth<=100) out.push(ok('Buena profundidad'));
        else out.push(warn('Baja un poco más'));
      }
      return out;
    }
  },

  {
    id:'bench', name:'Press de banca', emoji:'🛏️',
    equipment:['bar','dumbbell'],
    muscles:'Pecho · tríceps · hombro',
    view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:95, resetThresh:155 },
    gauges:[ {label:'Codo', get:elbow, min:60, max:180} ],
    cues:['Escápulas retraídas y apoyadas','Baja la barra al pecho controlando','Codos ~45-75° del torso','Empuja hasta extender'],
    checks(lm, c){
      const out=[];
      const depth=c.lastRepMin ?? c.repMin;
      if(isFinite(depth)){
        if(depth<=95) out.push(ok('Buen rango al pecho'));
        else out.push(warn('Baja más la barra al pecho'));
      }
      const top=c.lastRepMax;
      if(top!=null && top>=160) out.push(ok('Extensión completa arriba'));
      return out;
    }
  },

  // ================= CORE =================
  {
    id:'crunch', name:'Crunch abdominal', emoji:'🔻', group:'core',
    equipment:['bodyweight'], muscles:'Abdominales (recto)', view:'De lado, tumbado',
    rep:{ measure:hip, effort:'low', effortThresh:112, resetThresh:132 },
    gauges:[ {label:'Tronco', get:hip, min:95, max:150} ],
    cues:['Tumbado, rodillas flexionadas','Sube los hombros con el abdomen, no con el cuello','Mentón separado del pecho','Baja controlando'],
    checks(lm,c){ const out=[]; const rom=c.lastRom; if(rom!=null) out.push(rom>=16?ok('Buena contracción'):warn('Enrolla un poco más el tronco')); return out; }
  },
  {
    id:'leg_raise', name:'Elevación de piernas', emoji:'🦵', group:'core',
    equipment:['bodyweight'], muscles:'Abdomen inferior · flexores de cadera', view:'De lado, tumbado',
    rep:{ measure:lm=>bilateral(lm,[LM.L_SHOULDER,LM.L_HIP,LM.L_ANKLE],[LM.R_SHOULDER,LM.R_HIP,LM.R_ANKLE]), effort:'low', effortThresh:115, resetThresh:150 },
    gauges:[ {label:'Cadera', get:lm=>bilateral(lm,[LM.L_SHOULDER,LM.L_HIP,LM.L_ANKLE],[LM.R_SHOULDER,LM.R_HIP,LM.R_ANKLE]), min:80, max:175} ],
    cues:['Tumbado boca arriba, piernas rectas','Sube las piernas hacia la vertical','Baja sin tocar el suelo','Zona lumbar pegada al suelo'],
    checks(lm,c){ const out=[]; const b=c.lastRepMin; if(b!=null) out.push(b<=105?ok('Buen rango'):warn('Sube más las piernas')); return out; }
  },
  {
    id:'mountain_climber', name:'Escaladores', emoji:'⛰️', group:'core',
    equipment:['bodyweight'], muscles:'Core · cardio · hombro', view:'De lado, cuerpo entero',
    rep:{ measure:lm=>{ const a=[tri(lm,...KNEE_L),tri(lm,...KNEE_R)].filter(v=>v!=null); return a.length?Math.min(...a):null; }, effort:'low', effortThresh:95, resetThresh:150 },
    gauges:[ {label:'Rodilla', get:lm=>{ const a=[tri(lm,...KNEE_L),tri(lm,...KNEE_R)].filter(v=>v!=null); return a.length?Math.min(...a):null; }, min:60, max:175} ],
    cues:['Posición de plancha alta','Lleva las rodillas al pecho alternando','Cadera baja y estable','Ritmo constante'],
    checks(lm){ const out=[]; const bl=bodyLineAngle(lm); if(bl!=null) out.push(bl>=158?ok('Cadera estable'):warn('No subas la cadera')); return out; }
  },
  {
    id:'bicycle', name:'Bicicleta abdominal', emoji:'🚴', group:'core',
    equipment:['bodyweight'], muscles:'Abdomen · oblicuos', view:'De lado, tumbado',
    rep:{ measure:lm=>{ const a=[tri(lm,...KNEE_L),tri(lm,...KNEE_R)].filter(v=>v!=null); return a.length?Math.min(...a):null; }, effort:'low', effortThresh:95, resetThresh:150 },
    gauges:[ {label:'Rodilla', get:lm=>{ const a=[tri(lm,...KNEE_L),tri(lm,...KNEE_R)].filter(v=>v!=null); return a.length?Math.min(...a):null; }, min:60, max:175} ],
    cues:['Codo hacia la rodilla contraria','Alterna con control','No tires del cuello','Lumbar apoyada'],
    checks(){ return [ok('Alterna codo-rodilla contraria')]; }
  },
  {
    id:'side_plank', name:'Plancha lateral', emoji:'🧍', group:'core', type:'hold',
    equipment:['bodyweight'], muscles:'Oblicuos · core', view:'Lateral, cuerpo entero',
    rep:{ measure:bodyLineAngle, effort:'low', effortThresh:0, resetThresh:999 },
    gauges:[ {label:'Cuerpo', get:bodyLineAngle, min:130, max:185} ],
    cues:['Antebrazo bajo el hombro','Cuerpo en línea recta','Cadera arriba','Aprieta el core'],
    checks(lm){ const out=[]; const bl=bodyLineAngle(lm); if(bl!=null) out.push(bl>=165?ok('Alineación correcta, aguanta'):warn('Sube la cadera, cuerpo recto')); return out; }
  },
  {
    id:'bird_dog', name:'Bird dog', emoji:'🐦', group:'core', type:'hold',
    equipment:['bodyweight'], muscles:'Core · lumbar · glúteo', view:'De lado, cuerpo entero',
    rep:{ measure:hip, effort:'low', effortThresh:0, resetThresh:999 },
    gauges:[ {label:'Cadera', get:hip, min:120, max:185} ],
    cues:['Cuadrupedia, espalda neutra','Extiende brazo y pierna opuestos','Cadera nivelada','No arquees la lumbar'],
    checks(){ return [ok('Mantén el equilibrio, cadera nivelada')]; }
  },
  {
    id:'superman', name:'Superman', emoji:'🦸', group:'core', type:'hold',
    equipment:['bodyweight'], muscles:'Lumbar · glúteo · espalda', view:'De lado, boca abajo',
    rep:{ measure:bodyLineAngle, effort:'low', effortThresh:0, resetThresh:999 },
    gauges:[],
    cues:['Boca abajo, brazos al frente','Eleva brazos y piernas a la vez','Aprieta glúteo y espalda','Cuello neutro'],
    checks(){ return [ok('Eleva brazos y piernas, aprieta arriba')]; }
  },

  // ================= FUERZA (extra) =================
  {
    id:'glute_bridge', name:'Puente de glúteo', emoji:'🌉', group:'lower',
    equipment:['bodyweight','dumbbell'], muscles:'Glúteo · isquios', view:'De lado, tumbado',
    rep:{ measure:hip, effort:'high', effortThresh:160, resetThresh:120 },
    gauges:[ {label:'Cadera', get:hip, min:90, max:185} ],
    cues:['Tumbado, pies apoyados','Empuja la cadera arriba','Aprieta el glúteo en el tope','No arquees la lumbar'],
    checks(lm,c){ const out=[]; const top=c.lastRepMax; if(top!=null) out.push(top>=160?ok('Buena extensión de cadera'):warn('Sube más la cadera, aprieta glúteo')); return out; }
  },
  {
    id:'bulgarian', name:'Sentadilla búlgara', emoji:'🦿', group:'lower',
    equipment:['bodyweight','dumbbell'], muscles:'Cuádriceps · glúteo', view:'De lado, cuerpo entero',
    rep:{ measure:lm=>{ const a=[tri(lm,...KNEE_L),tri(lm,...KNEE_R)].filter(v=>v!=null); return a.length?Math.min(...a):null; }, effort:'low', effortThresh:105, resetThresh:155 },
    gauges:[ {label:'Rodilla', get:lm=>{ const a=[tri(lm,...KNEE_L),tri(lm,...KNEE_R)].filter(v=>v!=null); return a.length?Math.min(...a):null; }, min:70, max:175} ],
    cues:['Pie trasero elevado en un banco','Baja recto, rodilla delantera a 90°','Tronco erguido','Empuja con el talón delantero'],
    checks(lm,c){ const out=[]; const d=c.lastRepMin??c.repMin; if(isFinite(d)) out.push(d<=105?ok('Buena profundidad'):warn('Baja un poco más')); return out; }
  },
  {
    id:'triceps_ext', name:'Extensión de tríceps', emoji:'🔨', group:'upper',
    equipment:['dumbbell','band'], muscles:'Tríceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'high', effortThresh:155, resetThresh:95 },
    gauges:[ {label:'Codo', get:elbow, min:50, max:180} ],
    cues:['Codos arriba y pegados','Extiende del todo arriba','Baja detrás de la cabeza controlando','No muevas los hombros'],
    checks(lm,c){ const out=[]; const top=c.lastRepMax; if(top!=null) out.push(top>=160?ok('Extensión completa'):warn('Extiende del todo arriba')); return out; }
  },
  {
    id:'upright_row', name:'Remo al mentón', emoji:'🏋️', group:'upper',
    equipment:['dumbbell','band'], muscles:'Hombro · trapecio', view:'De frente, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:95, resetThresh:150 },
    gauges:[ {label:'Codo', get:elbow, min:50, max:175} ],
    cues:['Guía el movimiento con los codos altos','Peso cerca del cuerpo','Sube hasta el pecho','Baja controlando'],
    checks(lm){ const out=[]; const high=[[LM.L_ELBOW,LM.L_SHOULDER],[LM.R_ELBOW,LM.R_SHOULDER]].some(([e,s])=>vis(lm[e])&&vis(lm[s])&&lm[e].y<=lm[s].y+0.06); out.push(high?ok('Codos altos, correcto'):warn('Guía con los codos hacia arriba')); return out; }
  },
];

// ================= MÓDULO COMPLEMENTARIO: ESTIRAMIENTOS / MOVILIDAD =================
// Son ejercicios de tipo 'hold' (temporizador), con cámara opcional y sin conteo de reps.
const STRETCHES = [
  {id:'hamstring', name:'Estiramiento de isquios', emoji:'🦵', muscles:'Isquiosurales', view:'Cámara opcional', holdDefault:30,
    cues:['Sentado o de pie, pierna estirada','Lleva el pecho hacia el muslo','Espalda recta, no encorves','Respira, sin rebotes']},
  {id:'quad', name:'Estiramiento de cuádriceps', emoji:'🦵', muscles:'Cuádriceps', view:'Cámara opcional', holdDefault:30,
    cues:['De pie, sujeta el tobillo por detrás','Rodillas juntas','Empuja la cadera al frente','Mantén el equilibrio']},
  {id:'hip_flexor', name:'Estiramiento de flexor de cadera', emoji:'🚶', muscles:'Psoas · flexor de cadera', view:'Cámara opcional', holdDefault:30,
    cues:['Zancada, rodilla trasera en el suelo','Empuja la cadera hacia delante','Tronco erguido','Aprieta el glúteo trasero']},
  {id:'calf', name:'Estiramiento de gemelos', emoji:'🦶', muscles:'Gemelos · sóleo', view:'Cámara opcional', holdDefault:30,
    cues:['Manos en la pared, una pierna atrás','Talón en el suelo','Empuja el talón hacia abajo','Cambia de pierna']},
  {id:'chest_open', name:'Estiramiento de pecho', emoji:'🫁', muscles:'Pectoral · hombro', view:'Cámara opcional', holdDefault:30,
    cues:['Antebrazo apoyado en el marco de una puerta','Gira el tronco hacia fuera','Pecho abierto','Hombros abajo']},
  {id:'lat_side', name:'Estiramiento lateral (dorsal)', emoji:'🙆', muscles:'Dorsal · costado', view:'Cámara opcional', holdDefault:30,
    cues:['De pie, brazo por encima de la cabeza','Inclina el tronco al lado contrario','Estira el costado','Alterna lados']},
  {id:'glute_fig4', name:'Estiramiento de glúteo (figura 4)', emoji:'🍑', muscles:'Glúteo · piramidal', view:'Cámara opcional', holdDefault:30,
    cues:['Tumbado, cruza el tobillo sobre la rodilla','Lleva la rodilla al pecho','Nota el estiramiento en el glúteo','Relaja']},
  {id:'cat_cow', name:'Gato-camello', emoji:'🐱', muscles:'Columna · movilidad', view:'Cámara opcional', holdDefault:40,
    cues:['Cuadrupedia','Alterna arquear y redondear la espalda','Mueve con la respiración','Lento y controlado']},
  {id:'child_pose', name:'Postura del niño', emoji:'🧎', muscles:'Espalda · cadera', view:'Cámara opcional', holdDefault:40,
    cues:['De rodillas, siéntate sobre los talones','Estira los brazos al frente','Relaja la espalda','Respira profundo']},
  {id:'cobra', name:'Cobra (extensión lumbar)', emoji:'🐍', muscles:'Abdomen · lumbar', view:'Cámara opcional', holdDefault:30,
    cues:['Boca abajo, manos bajo los hombros','Eleva el pecho estirando los brazos','Hombros abajo','Sin forzar la lumbar']},
  {id:'neck', name:'Estiramiento de cuello', emoji:'🙂', muscles:'Cuello · trapecio', view:'Cámara opcional', holdDefault:25,
    cues:['Sentado o de pie','Inclina la cabeza a un lado','Baja el hombro contrario','Alterna con suavidad']},
  {id:'thoracic_rot', name:'Rotación torácica', emoji:'🔄', muscles:'Columna dorsal · movilidad', view:'Cámara opcional', holdDefault:30,
    cues:['Cuadrupedia, una mano en la nuca','Abre el codo hacia el techo rotando','Sigue el codo con la mirada','Alterna lados']},
  {id:'forward_fold', name:'Flexión de pie', emoji:'🙇', muscles:'Cadena posterior', view:'Cámara opcional', holdDefault:30,
    cues:['De pie, piernas casi rectas','Baja el tronco hacia los pies','Relaja cuello y brazos','Rodillas ligeramente flexionadas']},
  {id:'shoulder_circles', name:'Círculos de hombros', emoji:'🔃', muscles:'Calentamiento · hombro', view:'Cámara opcional', holdDefault:30,
    cues:['De pie, brazos extendidos','Círculos amplios adelante y atrás','Movimiento continuo','Calienta el hombro']},
  // Para cubrir todos los grupos que se entrenan (bloque de flexibilidad): tríceps, hombro posterior, aductores, antebrazo
  {id:'triceps_stretch', name:'Estiramiento de tríceps', emoji:'💪', muscles:'Tríceps · dorsal', view:'Cámara opcional', holdDefault:30,
    cues:['Brazo por encima de la cabeza, codo doblado','La otra mano empuja el codo hacia atrás','Tronco erguido, sin arquear la espalda','Respira, sin rebotes']},
  {id:'shoulder_cross', name:'Estiramiento de hombro cruzado', emoji:'🤲', muscles:'Hombro posterior · trapecio medio', view:'Cámara opcional', holdDefault:30,
    cues:['Cruza un brazo estirado por delante del pecho','La otra mano lo acerca por encima del codo','Hombro abajo, lejos de la oreja','Nota el estiramiento detrás del hombro']},
  {id:'adductor_stretch', name:'Estiramiento de aductores (mariposa)', emoji:'🦋', muscles:'Aductores', view:'Cámara opcional', holdDefault:30,
    cues:['Sentado, plantas de los pies juntas','Rodillas hacia fuera, hacia el suelo','Espalda recta, inclínate un poco al frente','Sin empujar las rodillas con fuerza']},
  {id:'forearm_stretch', name:'Estiramiento de antebrazo', emoji:'🤚', muscles:'Antebrazo · flexores de muñeca · bíceps', view:'Cámara opcional', holdDefault:30,
    cues:['Brazo estirado al frente, palma hacia arriba','La otra mano lleva los dedos hacia abajo','Codo recto, hombro relajado','Luego con la palma hacia abajo']},
];
// Estiramientos por lados (se hace uno y luego el otro)
const SIDED_STRETCH = new Set(['quad','hip_flexor','calf','chest_open','lat_side','glute_fig4','neck','triceps_stretch','shoulder_cross','forearm_stretch','hamstring']);
STRETCHES.forEach(s=>{
  s.type='hold'; s.group='stretch'; s.category='estiramiento'; s.camOptional=true;
  if(SIDED_STRETCH.has(s.id)) s.bilateral = true;
  s.equipment = s.equipment || ['bodyweight'];
  s.gauges = s.gauges || [];
  s.rep = s.rep || { measure:()=>null, effort:'low', effortThresh:0, resetThresh:999 };
  s.checks = s.checks || (()=>[{level:'good', msg:'Respira hondo y relaja, sin rebotes'}]);
});
EXERCISES.push(...STRETCHES);

// ================= BAJO IMPACTO (mayores / rehabilitación / principiantes) =================
const kneeMinHip = lm => { const a=[tri(lm,LM.L_SHOULDER,LM.L_HIP,LM.L_KNEE),tri(lm,LM.R_SHOULDER,LM.R_HIP,LM.R_KNEE)].filter(v=>v!=null); return a.length?Math.min(...a):null; };
const LOWIMPACT = [
  { id:'chair_squat', name:'Sentadilla a la silla', emoji:'🪑', group:'lower', lowImpact:true,
    equipment:['bodyweight'], muscles:'Cuádriceps · glúteo (bajo impacto)', view:'De lado, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:120, resetThresh:160 },
    gauges:[{label:'Rodilla', get:knee, min:80, max:175}],
    cues:['Siéntate y levántate de una silla','Controla la bajada','Pecho arriba','Empuja con los talones'],
    checks(lm,c){ const out=[]; const d=c.lastRepMin??c.repMin; if(isFinite(d)) out.push(d<=130?ok('Buen recorrido'):warn('Baja hasta rozar la silla')); return out; } },
  { id:'wall_pushup', name:'Flexión en pared', emoji:'🧱', group:'upper', lowImpact:true,
    equipment:['bodyweight'], muscles:'Pecho · tríceps (bajo impacto)', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:110, resetThresh:155 },
    gauges:[{label:'Codo', get:elbow, min:70, max:175}],
    cues:['Manos en la pared a la altura del pecho','Acerca el pecho a la pared','Cuerpo recto','Empuja para volver'],
    checks(lm,c){ const out=[]; const d=c.lastRepMin??c.repMin; if(isFinite(d)) out.push(d<=110?ok('Buen rango'):warn('Acércate más a la pared')); return out; } },
  { id:'marching', name:'Marcha en el sitio', emoji:'🚶', group:'core', lowImpact:true,
    equipment:['bodyweight'], muscles:'Core · cardio suave', view:'De frente, cuerpo entero',
    rep:{ measure:kneeMinHip, effort:'low', effortThresh:120, resetThresh:150 },
    gauges:[{label:'Cadera', get:kneeMinHip, min:90, max:175}],
    cues:['Marcha levantando las rodillas','Ritmo cómodo','Los brazos acompañan','Respira'],
    checks(){ return [ok('Sube bien las rodillas, ritmo cómodo')]; } },
  { id:'seated_knee', name:'Elevación de rodilla (sentado)', emoji:'💺', group:'core', lowImpact:true,
    equipment:['bodyweight'], muscles:'Abdomen · flexor de cadera (sentado)', view:'De lado, sentado',
    rep:{ measure:kneeMinHip, effort:'low', effortThresh:85, resetThresh:115 },
    gauges:[{label:'Cadera', get:kneeMinHip, min:60, max:135}],
    cues:['Sentado, espalda recta','Sube una rodilla hacia el pecho','Alterna','Aprieta el abdomen'],
    checks(){ return [ok('Sube la rodilla y aprieta el abdomen')]; } },
];
EXERCISES.push(...LOWIMPACT);

// ================= EXPLOSIVOS / CARDIO (potencia y acondicionamiento) =================
const DYNAMIC = [
  { id:'jump_squat', name:'Sentadilla con salto', emoji:'🆙', group:'lower',
    equipment:['bodyweight'], muscles:'Cuádriceps · glúteo (potencia)', view:'De frente, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:120, resetThresh:165 },
    gauges:[{label:'Rodilla', get:knee, min:70, max:175}],
    cues:['Baja en sentadilla','Salta con fuerza extendiendo la cadera','Aterriza suave, rodillas alineadas','Encadena con control'],
    checks(lm,c){ const out=[]; const d=c.lastRepMin??c.repMin; if(isFinite(d)) out.push(d<=120?ok('Buena carga antes del salto'):warn('Baja algo más antes de saltar')); return out; } },
  { id:'push_press', name:'Press con impulso', emoji:'⏫', group:'upper',
    equipment:['dumbbell','bar'], muscles:'Hombro · tríceps · piernas (potencia)', view:'De frente, cuerpo entero',
    rep:{ measure:elbow, effort:'high', effortThresh:155, resetThresh:95 },
    gauges:[{label:'Codo', get:elbow, min:70, max:180}],
    cues:['Flexiona apenas las piernas','Impulsa y empuja el peso arriba','Bloquea los codos','Baja controlando al hombro'],
    checks(lm,c){ const out=[]; const top=c.lastRepMax; if(top!=null) out.push(top>=160?ok('Bloqueo completo arriba'):warn('Extiende del todo arriba')); return out; } },
  { id:'thruster', name:'Thruster', emoji:'🚀', group:'full',
    equipment:['dumbbell'], muscles:'Full body (potencia)', view:'De frente, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:120, resetThresh:165 },
    gauges:[{label:'Rodilla', get:knee, min:70, max:175},{label:'Codo', get:elbow, min:70, max:180}],
    cues:['Sentadilla profunda','Sube explosivo y empuja el peso arriba','Un solo movimiento fluido','Controla la bajada'],
    checks(lm,c){ const out=[]; const d=c.lastRepMin??c.repMin; if(isFinite(d)) out.push(d<=120?ok('Buena sentadilla'):warn('Baja más en la sentadilla')); return out; } },
];
EXERCISES.push(...DYNAMIC);

// ================= PREVENCIÓN DE LESIONES / PREHAB (ejercicios focalizados) =================
// Trabajo focalizado y de bajo riesgo: manguito rotador, escápulas, glúteo medio,
// core anti-extensión, movilidad de tobillo e isquios excéntricos. Muchos son
// unilaterales (bilateral:true → se trabajan ambos lados) y varios son isométricos.
const shoulderAbd = lm => bilateral(lm, SHLDR_L, SHLDR_R);
const PREHAB = [
  { id:'band_pull_apart', name:'Aperturas con banda (pull-apart)', emoji:'🎗️', group:'prevencion', category:'prevencion', bilateral:false,
    equipment:['band'], muscles:'Manguito · deltoides posterior · escápulas', view:'De frente, medio cuerpo', prehabFocus:'Salud de hombro',
    rep:{ measure:shoulderAbd, effort:'high', effortThresh:95, resetThresh:55 },
    gauges:[{label:'Hombros', get:shoulderAbd, min:20, max:120}],
    cues:['Brazos al frente a la altura del pecho','Abre la banda llevando las manos a los lados','Aprieta las escápulas atrás y abajo','Vuelve controlando, sin encoger el cuello'],
    checks(lm,c){ const out=[]; const rom=c.lastRom; if(rom!=null) out.push(rom>=35?ok('Buena apertura escapular'):warn('Abre más, junta las escápulas')); return out; } },
  { id:'ext_rotation', name:'Rotación externa de hombro', emoji:'🔄', group:'prevencion', category:'prevencion', bilateral:true,
    equipment:['band','dumbbell'], muscles:'Manguito rotador (infraespinoso)', view:'De frente, medio cuerpo', prehabFocus:'Salud de hombro',
    rep:{ measure:lm=>bestSide(lm,ELBOW_L,ELBOW_R), effort:'high', effortThresh:150, resetThresh:110 },
    gauges:[{label:'Codo', get:lm=>bestSide(lm,ELBOW_L,ELBOW_R), min:70, max:180}],
    cues:['Codo pegado al costado, flexionado a 90°','Gira el antebrazo hacia fuera','Movimiento lento y controlado','No separes el codo del cuerpo'],
    checks(lm){ const out=[]; const drift=Math.min(...[[LM.L_SHOULDER,LM.L_ELBOW],[LM.R_SHOULDER,LM.R_ELBOW]].map(([s,e])=>(vis(lm[s])&&vis(lm[e]))?angleFromVertical(lm[s],lm[e]):999)); if(drift<900) out.push(drift<=20?ok('Codo pegado, correcto'):warn('Mantén el codo pegado al costado')); return out; } },
  { id:'wall_slide', name:'Deslizamiento en pared', emoji:'🧱', group:'prevencion', category:'prevencion', bilateral:false,
    equipment:['bodyweight'], muscles:'Escápulas · movilidad de hombro', view:'De frente, medio cuerpo', prehabFocus:'Postura y hombro',
    rep:{ measure:shoulderAbd, effort:'high', effortThresh:130, resetThresh:80 },
    gauges:[{label:'Hombros', get:shoulderAbd, min:40, max:170}],
    cues:['Espalda y brazos apoyados en la pared','Desliza los brazos hacia arriba','Mantén codos y muñecas pegados','Baja apretando las escápulas'],
    checks(lm,c){ const out=[]; const top=c.lastRepMax; if(top!=null) out.push(top>=140?ok('Buena elevación'):warn('Sube un poco más los brazos')); return out; } },
  { id:'clamshell', name:'Almeja (clamshell)', emoji:'🐚', group:'prevencion', category:'prevencion', type:'hold', bilateral:true,
    equipment:['bodyweight','band'], muscles:'Glúteo medio · cadera', view:'Lateral, tumbado', prehabFocus:'Estabilidad de cadera/rodilla', holdDefault:30,
    gauges:[], cues:['Tumbado de lado, rodillas flexionadas','Abre la rodilla de arriba sin girar la cadera','Aprieta el glúteo en la apertura','Controla la bajada'],
    checks(){ return [ok('Abre desde el glúteo, cadera quieta')]; } },
  { id:'glute_med_raise', name:'Elevación lateral de pierna', emoji:'🦵', group:'prevencion', category:'prevencion', bilateral:true,
    equipment:['bodyweight','band'], muscles:'Glúteo medio', view:'Lateral, tumbado', prehabFocus:'Estabilidad de cadera/rodilla',
    rep:{ measure:lm=>bestSide(lm,[LM.L_SHOULDER,LM.L_HIP,LM.L_ANKLE],[LM.R_SHOULDER,LM.R_HIP,LM.R_ANKLE]), effort:'high', effortThresh:172, resetThresh:160 },
    gauges:[{label:'Cadera', get:lm=>bestSide(lm,[LM.L_SHOULDER,LM.L_HIP,LM.L_ANKLE],[LM.R_SHOULDER,LM.R_HIP,LM.R_ANKLE]), min:150, max:185}],
    cues:['Tumbado de lado, pierna estirada','Sube la pierna sin rotar la cadera','Talón ligeramente atrás','Baja controlando'],
    checks(){ return [ok('Sube desde el glúteo medio, sin balanceo')]; } },
  { id:'dead_bug', name:'Dead bug (core)', emoji:'🐞', group:'prevencion', category:'prevencion', type:'hold', bilateral:false,
    equipment:['bodyweight'], muscles:'Core anti-extensión · lumbar', view:'Lateral, tumbado', prehabFocus:'Salud lumbar y core', holdDefault:30,
    gauges:[], cues:['Boca arriba, brazos y rodillas arriba','Extiende brazo y pierna opuestos','Lumbar pegada al suelo','Alterna con control y respirando'],
    checks(){ return [ok('Mantén la lumbar pegada al suelo')]; } },
  { id:'ankle_mob', name:'Movilidad de tobillo', emoji:'🦶', group:'prevencion', category:'prevencion', type:'hold', bilateral:true,
    equipment:['bodyweight'], muscles:'Tobillo · dorsiflexión', view:'Lateral, cuerpo entero', prehabFocus:'Movilidad de tobillo', holdDefault:30,
    gauges:[{label:'Rodilla', get:knee, min:90, max:180}],
    cues:['En zancada, rodilla hacia delante sobre la punta','El talón no se levanta','Empuja la rodilla más allá de los dedos','Sin dolor, rango cómodo'],
    checks(lm){ const out=[]; const k=knee(lm); if(k!=null) out.push(k<=140?ok('Buena dorsiflexión'):warn('Lleva más la rodilla hacia delante')); return out; } },
  { id:'nordic_curl', name:'Curl nórdico (isquios excéntrico)', emoji:'🔻', group:'prevencion', category:'prevencion', bilateral:false,
    equipment:['bodyweight'], muscles:'Isquiosurales (excéntrico)', view:'Lateral, cuerpo entero', prehabFocus:'Prevención de rotura de isquios',
    rep:{ measure:hip, effort:'low', effortThresh:130, resetThresh:168 },
    gauges:[{label:'Cadera', get:hip, min:90, max:185}],
    cues:['De rodillas, pies fijados','Baja el tronco recto muy despacio (frena)','Cadera y hombros en línea','Ayúdate con las manos al llegar abajo'],
    checks(lm){ const out=[]; const bl=bodyLineAngle(lm); if(bl!=null) out.push(bl>=160?ok('Cuerpo recto, buen control'):warn('No rompas la cadera, baja recto')); return out; } },
  { id:'scapular_pushup', name:'Flexión escapular', emoji:'🔩', group:'prevencion', category:'prevencion', bilateral:false,
    equipment:['bodyweight'], muscles:'Serrato · escápulas', view:'Lateral, cuerpo entero', prehabFocus:'Estabilidad de hombro',
    rep:{ measure:bodyLineAngle, effort:'high', effortThresh:178, resetThresh:170 },
    gauges:[{label:'Cuerpo', get:bodyLineAngle, min:150, max:185}],
    cues:['Posición de plancha alta, brazos rectos','Junta las escápulas dejando caer el pecho','Empuja separando las escápulas','Codos siempre extendidos'],
    checks(){ return [ok('Mueve solo las escápulas, brazos rectos')]; } },
  { id:'calf_raise_prehab', name:'Elevación de talones', emoji:'🦶', group:'prevencion', category:'prevencion', bilateral:false,
    equipment:['bodyweight'], muscles:'Gemelos · sóleo · tendón de Aquiles', view:'Lateral, cuerpo entero', prehabFocus:'Salud de tobillo/Aquiles',
    rep:{ measure:knee, effort:'high', effortThresh:176, resetThresh:172 },
    gauges:[{label:'Rodilla', get:knee, min:160, max:185}],
    cues:['De pie, sube sobre las puntas','Sube lo máximo, pausa arriba','Baja lento controlando','Rodillas extendidas'],
    checks(){ return [ok('Sube alto y baja lento, controla el tobillo')]; } },
];
PREHAB.forEach(e=>{ e.equipment = e.equipment || ['bodyweight']; e.gauges = e.gauges || []; if(!e.rep) e.rep = { measure:()=>null, effort:'low', effortThresh:0, resetThresh:999 }; });
EXERCISES.push(...PREHAB);

// ================= MOVILIDAD (FRC) — obligatorios en el calentamiento =================
// Ejercicios por tiempo (type:'hold', cámara opcional). category:'movilidad'.
const MOBILITY = [
  { id:'worlds_greatest', name:"World's Greatest Stretch", emoji:'🌍', group:'stretch', category:'movilidad', type:'hold', bilateral:true, camOptional:true, holdDefault:40,
    equipment:['bodyweight'], muscles:'Cadera · isquios · torácica (movilidad)', view:'Cámara opcional',
    cues:['Zancada larga, mano al suelo por dentro','Lleva el codo hacia el tobillo','Rota el tronco y abre el brazo al techo','Alterna lados con control, sin rebotes'] },
  { id:'hip_9090', name:'90/90 Hip Switches', emoji:'🔄', group:'stretch', category:'movilidad', type:'hold', bilateral:false, camOptional:true, holdDefault:40,
    equipment:['bodyweight'], muscles:'Rotación de cadera (movilidad)', view:'Cámara opcional',
    cues:['Sentado, piernas en 90/90','Gira ambas rodillas de un lado al otro','Tronco erguido, pecho alto','Movimiento lento y controlado'] },
  { id:'cossack', name:'Cossack Squats', emoji:'🦿', group:'stretch', category:'movilidad', type:'hold', bilateral:true, camOptional:true, holdDefault:40,
    equipment:['bodyweight'], muscles:'Aductores · cadera · tobillo (movilidad)', view:'Cámara opcional',
    cues:['Pies anchos, baja hacia un lado','La otra pierna estirada, punta del pie arriba','Talón apoyado y pecho alto','Alterna de lado a lado'] },
];
// ================= CONTROL POSTURAL (Pilates / funcional) =================
const CONTROL = [
  { id:'bird_dog_adv', name:'Bird-dog avanzado', emoji:'🐦', group:'core', category:'control', type:'hold', bilateral:true, holdDefault:30,
    equipment:['bodyweight'], muscles:'Core · estabilidad lumbar', view:'De lado, cuerpo entero',
    gauges:[{label:'Cadera', get:hip, min:120, max:185}],
    cues:['Cuadrupedia con columna neutra','Extiende brazo y pierna opuestos','Pausa 2 s manteniendo la cadera nivelada','No arquees la lumbar'],
    checks(){ return [ok('Mantén el equilibrio y la cadera nivelada')]; } },
  { id:'side_plank_rotation', name:'Plancha lateral con rotación', emoji:'🔃', group:'core', category:'control', type:'hold', bilateral:true, holdDefault:30,
    equipment:['bodyweight'], muscles:'Oblicuos · core · hombro', view:'Lateral, cuerpo entero',
    gauges:[{label:'Cuerpo', get:bodyLineAngle, min:130, max:185}],
    cues:['Plancha lateral estable, cadera alta','Pasa el brazo libre por debajo del tronco (rotación)','Vuelve a abrir el brazo al techo','Control en todo el recorrido'],
    checks(lm){ const bl=bodyLineAngle(lm); return [bl!=null && bl>=160 ? ok('Buena alineación') : warn('Sube la cadera, cuerpo recto')]; } },
  { id:'single_leg_bridge', name:'Glute bridge a una pierna', emoji:'🌉', group:'lower', category:'control', bilateral:true,
    equipment:['bodyweight'], muscles:'Glúteo · isquios · core', view:'De lado, tumbado',
    rep:{ measure:hip, effort:'high', effortThresh:158, resetThresh:120 },
    gauges:[{label:'Cadera', get:hip, min:90, max:185}],
    cues:['Tumbado, una pierna estirada','Empuja la cadera con el talón apoyado','Aprieta el glúteo arriba','Cadera nivelada, sin caer a un lado'],
    checks(lm,c){ const out=[]; const top=c.lastRepMax; if(top!=null) out.push(top>=155?ok('Buena extensión de cadera'):warn('Sube más la cadera')); return out; } },
];
[...MOBILITY, ...CONTROL].forEach(s=>{
  s.equipment = s.equipment || ['bodyweight'];
  s.gauges = s.gauges || [];
  if(!s.rep) s.rep = { measure:()=>null, effort:'low', effortThresh:0, resetThresh:999 };
  if(!s.checks) s.checks = ()=>[{level:'good', msg:'Muévete lento y controlado, sin dolor'}];
});
EXERCISES.push(...MOBILITY, ...CONTROL);
{ const _cc = EXERCISES.find(e=>e.id==='cat_cow'); if(_cc) _cc.category='movilidad'; }   // Cat-Cow → movilidad

// ================= FUERZA ÚTIL (ENDURANCE) =================
const kneeMinE = lm => { const a=[tri(lm,...KNEE_L),tri(lm,...KNEE_R)].filter(v=>v!=null); return a.length?Math.min(...a):null; };
const ENDURANCE = [
  { id:'deep_squat', name:'Sentadilla profunda', emoji:'🦵', group:'lower', category:'fuerza', objetivo:'endurance', bilateral:false,
    equipment:['bodyweight','dumbbell','bar'], muscles:'Cuádriceps · glúteo · aductores', view:'De frente, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:95, resetThresh:160 }, gauges:[{label:'Rodilla', get:knee, min:60, max:175}],
    cues:['Pies anchos, baja profundo','Talones apoyados, pecho alto','Rodillas hacia fuera','Sube controlando'] },
  { id:'bulgarian_end', name:'Sentadilla búlgara', emoji:'🦿', group:'lower', category:'fuerza', objetivo:'endurance', bilateral:true,
    equipment:['bodyweight','dumbbell'], muscles:'Cuádriceps · glúteo', view:'De lado, cuerpo entero',
    rep:{ measure:kneeMinE, effort:'low', effortThresh:105, resetThresh:155 }, gauges:[{label:'Rodilla', get:kneeMinE, min:70, max:175}],
    cues:['Pie trasero elevado','Baja recto, rodilla a 90°','Tronco erguido','Empuja con el talón delantero'] },
  { id:'hip_thrust', name:'Hip Thrust', emoji:'🍑', group:'lower', category:'fuerza', objetivo:'endurance', bilateral:false,
    equipment:['bodyweight','dumbbell','bar'], muscles:'Glúteo · isquios', view:'De lado, apoyado en banco',
    rep:{ measure:hip, effort:'high', effortThresh:168, resetThresh:120 }, gauges:[{label:'Cadera', get:hip, min:90, max:185}],
    cues:['Espalda alta en el banco','Empuja la cadera al techo','Aprieta el glúteo arriba','Barbilla metida, costillas abajo'] },
  { id:'single_leg_press', name:'Prensa a 1 pierna', emoji:'🦵', group:'lower', category:'fuerza', objetivo:'endurance', bilateral:true,
    equipment:['bodyweight','bar'], muscles:'Cuádriceps · glúteo', view:'Lateral, en máquina',
    rep:{ measure:kneeMinE, effort:'low', effortThresh:95, resetThresh:160 }, gauges:[{label:'Rodilla', get:kneeMinE, min:60, max:175}],
    cues:['Una pierna en la plataforma','Baja controlando','No bloquees de golpe','Empuja con todo el pie'] },
  { id:'front_squat', name:'Front squat', emoji:'🏋️', group:'lower', category:'fuerza', objetivo:'endurance', bilateral:false,
    equipment:['bar','dumbbell'], muscles:'Cuádriceps · core', view:'De frente, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:100, resetThresh:160 }, gauges:[{label:'Rodilla', get:knee, min:60, max:175}],
    cues:['Barra en la clavícula, codos altos','Tronco vertical','Baja profundo','Empuja desde el talón'] },
  { id:'trx_row', name:'Remo en TRX', emoji:'🎗️', group:'upper', category:'fuerza', objetivo:'endurance', bilateral:false,
    equipment:['trx'], muscles:'Espalda · bíceps · core', view:'De lado, cuerpo entero',
    rep:{ measure:elbow, effort:'low', effortThresh:75, resetThresh:155 }, gauges:[{label:'Codo', get:elbow, min:40, max:175}],
    cues:['Cuerpo recto en tensión','Lleva el pecho a las manos','Aprieta la escápula','Baja controlando'] },
  { id:'kb_swing_end', name:'Kettlebell Swing', emoji:'🔔', group:'full', category:'fuerza', objetivo:'endurance', bilateral:false,
    equipment:['dumbbell'], muscles:'Glúteo · isquios · core (potencia)', view:'De lado, cuerpo entero',
    rep:{ measure:hip, effort:'high', effortThresh:165, resetThresh:120 }, gauges:[{label:'Cadera', get:hip, min:60, max:180}],
    cues:['Potencia desde la cadera','Espalda neutra en la bisagra','Aprieta glúteo arriba','Ritmo explosivo'] },
  { id:'bulgarian_jump', name:'Búlgara con salto', emoji:'🆙', group:'lower', category:'fuerza', objetivo:'endurance', bilateral:true,
    equipment:['bodyweight'], muscles:'Cuádriceps · glúteo (potencia)', view:'De lado, cuerpo entero',
    rep:{ measure:kneeMinE, effort:'low', effortThresh:110, resetThresh:160 }, gauges:[{label:'Rodilla', get:kneeMinE, min:70, max:175}],
    cues:['Pie trasero elevado','Baja y salta con fuerza','Aterriza suave y controlado','Alterna por lado'] },
  { id:'scap_dips', name:'Fondos de escápulas', emoji:'🔩', group:'upper', category:'fuerza', objetivo:'endurance', bilateral:false,
    equipment:['bar','bodyweight'], muscles:'Serrato · escápulas', view:'De lado, medio cuerpo',
    rep:{ measure:bodyLineAngle, effort:'high', effortThresh:176, resetThresh:168 }, gauges:[{label:'Cuerpo', get:bodyLineAngle, min:150, max:185}],
    cues:['Apoyo firme, brazos extendidos','Deja caer los hombros (depresión)','Empuja hacia arriba con las escápulas','Codos siempre rectos'] },
  { id:'trx_squat', name:'Sentadilla en TRX', emoji:'🎗️', group:'lower', category:'fuerza', objetivo:'endurance', bilateral:false,
    equipment:['trx'], muscles:'Cuádriceps · glúteo (asistida)', view:'De frente, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:100, resetThresh:160 }, gauges:[{label:'Rodilla', get:knee, min:60, max:175}],
    cues:['Sujeta las cintas en tensión','Baja profundo con el pecho alto','Talones apoyados','Sube apretando el glúteo'] },
  { id:'single_leg_dl', name:'Peso Muerto a 1 Pierna', emoji:'🦩', group:'lower', category:'fuerza', objetivo:'endurance', bilateral:true,
    equipment:['bodyweight','dumbbell'], muscles:'Isquios · glúteo · core', view:'De lado, cuerpo entero',
    rep:{ measure:hip, effort:'low', effortThresh:120, resetThresh:165 }, gauges:[{label:'Cadera', get:hip, min:60, max:185}],
    cues:['Bisagra sobre una pierna','Espalda recta, cadera atrás','La pierna libre alarga hacia atrás','Sube apretando el glúteo'] },
  { id:'plank_static', name:'Plancha estática', emoji:'🧘', group:'core', category:'fuerza', objetivo:'endurance', type:'hold', bilateral:false, holdDefault:40,
    equipment:['bodyweight'], muscles:'Core · hombro', view:'De lado, cuerpo entero',
    gauges:[{label:'Cuerpo', get:bodyLineAngle, min:130, max:185}],
    cues:['Cuerpo en línea recta','Aprieta abdomen y glúteo','No hundas la cadera','Respira'],
    checks(lm){ const bl=bodyLineAngle(lm); return [bl!=null&&bl>=165?ok('Alineación perfecta, aguanta'):warn('Cuerpo recto, corrige la cadera')]; } },
  { id:'plank_dynamic', name:'Plancha dinámica', emoji:'🔃', group:'core', category:'fuerza', objetivo:'endurance', bilateral:false,
    equipment:['bodyweight'], muscles:'Core · hombro', view:'De lado, cuerpo entero',
    rep:{ measure:elbow, effort:'low', effortThresh:100, resetThresh:160 }, gauges:[{label:'Codo', get:elbow, min:60, max:175}],
    cues:['De plancha alta a antebrazos y vuelta','Cadera estable, sin balanceo','Ritmo controlado','Aprieta el core'] },
];
ENDURANCE.forEach(e=>{ e.equipment=e.equipment||['bodyweight']; e.gauges=e.gauges||[]; if(!e.rep) e.rep={measure:()=>null,effort:'low',effortThresh:0,resetThresh:999}; if(!e.checks) e.checks=()=>[{level:'good',msg:'Ritmo controlado, calidad de movimiento'}]; });
EXERCISES.push(...ENDURANCE);

// ================= CATÁLOGO ELITE (barra / mancuernas) =================
// Ejercicios con carga que no estaban representados. Mapeo de equipo → caps:
// barra olímpica → 'bar'; hexagonal → 'hexbar'; rack → 'rack'; banco → 'bench'; mancuernas → 'dumbbell'.
// Equipo combinado: 'a+b' exige ambos a la vez (p. ej. 'dumbbell+bench'); ver GEAR_FIX y usableWith.
const shoulder = lm => bilateral(lm, SHLDR_L, SHLDR_R);
const NOREP = { measure:()=>null, effort:'low', effortThresh:0, resetThresh:999 };  // sin auto-conteo (usar +/-)
const ELITE = [
  // ---- Tren inferior ----
  { id:'sentadilla_trasera', name:'Sentadilla Trasera (Back Squat)', emoji:'🏋️', group:'lower', bilateral:false,
    equipment:['bar'], muscles:'Cuádriceps · glúteo · core', view:'De frente o 45°, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:105, resetThresh:158 }, gauges:[{label:'Rodilla',get:knee,min:60,max:175},{label:'Cadera',get:hip,min:60,max:180}],
    cues:['Barra sobre los trapecios','Pecho alto, core firme','Baja a muslos paralelos','Empuja desde el talón'] },
  { id:'buenos_dias', name:'Buenos Días (Good Mornings)', emoji:'🙇', group:'lower', bilateral:false,
    equipment:['bar'], muscles:'Isquios · glúteo · lumbar', view:'De lado, cuerpo entero',
    rep:{ measure:hip, effort:'low', effortThresh:120, resetThresh:165 }, gauges:[{label:'Cadera',get:hip,min:55,max:185}],
    cues:['Barra en trapecios','Rodillas algo flexionadas','Bisagra de cadera, espalda neutra','No redondees la lumbar'] },
  { id:'peso_muerto_convencional', name:'Peso Muerto Convencional', emoji:'🏋️', group:'lower', bilateral:false,
    equipment:['bar'], muscles:'Cadena posterior completa', view:'De lado, cuerpo entero',
    rep:{ measure:hip, effort:'low', effortThresh:118, resetThresh:168 }, gauges:[{label:'Cadera',get:hip,min:55,max:185},{label:'Rodilla',get:knee,min:90,max:180}],
    cues:['Barra pegada a las espinillas','Espalda neutra, pecho alto','Empuja el suelo con los pies','Bloquea con el glúteo'] },
  { id:'peso_muerto_hexagonal', name:'Peso Muerto Hexagonal', emoji:'⬡', group:'lower', bilateral:false,
    equipment:['bar'], muscles:'Glúteo · cuádriceps · espalda', view:'De lado, cuerpo entero',
    rep:{ measure:hip, effort:'low', effortThresh:120, resetThresh:168 }, gauges:[{label:'Cadera',get:hip,min:55,max:185}],
    cues:['Dentro de la barra hexagonal','Pecho alto, core firme','Empuja con las piernas','Bloquea sin hiperextender'] },
  { id:'paseo_granjero', name:'Paseo del Granjero', emoji:'🚶', group:'lower', type:'hold', bilateral:false, holdDefault:40,
    equipment:['bar','dumbbell'], muscles:'Agarre · core · trapecio', view:'De frente, cuerpo entero',
    gauges:[{label:'Cuerpo',get:bodyLineAngle,min:150,max:185}],
    cues:['Peso alto en ambas manos','Hombros atrás, pecho alto','Pasos cortos y firmes','Core apretado'],
    checks(lm){ const bl=bodyLineAngle(lm); return [bl!=null&&bl>=168?ok('Postura erguida, sigue'):warn('Mantente erguido, no te inclines')]; } },
  { id:'step_ups_peso', name:'Step-Ups con Peso', emoji:'🪜', group:'lower', bilateral:true,
    equipment:['dumbbell'], muscles:'Cuádriceps · glúteo', view:'De lado, cuerpo entero',
    rep:{ measure:kneeMinE, effort:'low', effortThresh:100, resetThresh:160 }, gauges:[{label:'Rodilla',get:kneeMinE,min:70,max:175}],
    cues:['Pie completo sobre el banco','Sube empujando con el talón','Controla la bajada','Alterna la pierna'] },
  { id:'sentadilla_copa', name:'Sentadilla Copa (Goblet Squat)', emoji:'🏆', group:'lower', bilateral:false,
    equipment:['dumbbell'], muscles:'Cuádriceps · glúteo · core', view:'De frente, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:100, resetThresh:158 }, gauges:[{label:'Rodilla',get:knee,min:60,max:175}],
    cues:['Mancuerna al pecho, codos dentro','Tronco vertical','Baja profundo','Empuja desde el talón'] },
  // ---- Empuje (pecho) ----
  { id:'press_banca_inclinado', name:'Press de Banca Inclinado', emoji:'🛋️', group:'upper', bilateral:false,
    equipment:['bar'], muscles:'Pecho superior · hombro · tríceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:95, resetThresh:150 }, gauges:[{label:'Codo',get:elbow,min:55,max:175}],
    cues:['Banco a 30-45°','Baja a la clavícula','Codos ~45° del cuerpo','Empuja sin bloquear de golpe'] },
  { id:'press_banca_declinado', name:'Press de Banca Declinado', emoji:'🛋️', group:'upper', bilateral:false,
    equipment:['bar'], muscles:'Pecho inferior · tríceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:95, resetThresh:150 }, gauges:[{label:'Codo',get:elbow,min:55,max:175}],
    cues:['Banco declinado, pies fijos','Baja al pecho bajo','Codos controlados','Empuja firme'] },
  { id:'press_banca_cerrado', name:'Press de Banca Agarre Cerrado', emoji:'🤏', group:'upper', bilateral:false,
    equipment:['bar'], muscles:'Tríceps · pecho', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:90, resetThresh:150 }, gauges:[{label:'Codo',get:elbow,min:50,max:175}],
    cues:['Manos al ancho de hombros','Codos pegados al cuerpo','Baja al esternón','Empuja con el tríceps'] },
  { id:'press_mancuernas', name:'Press con Mancuernas', emoji:'💪', group:'upper', bilateral:false,
    equipment:['dumbbell'], muscles:'Pecho · hombro · tríceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:95, resetThresh:150 }, gauges:[{label:'Codo',get:elbow,min:55,max:175}],
    cues:['Mancuernas a los lados del pecho','Baja controlando','Empuja y junta arriba','Muñecas firmes'] },
  { id:'aperturas_mancuernas', name:'Aperturas con Mancuernas (Flyes)', emoji:'🦋', group:'upper', bilateral:false,
    equipment:['dumbbell'], muscles:'Pecho', view:'De lado, medio cuerpo',
    rep:{ measure:shoulder, effort:'low', effortThresh:50, resetThresh:85 }, gauges:[{label:'Hombro',get:shoulder,min:20,max:110}],
    cues:['Codos ligeramente flexionados y fijos','Abre en arco amplio','Siente el estiramiento del pecho','Junta arriba sin chocar'] },
  { id:'pullover_mancuerna', name:'Pullover con Mancuerna', emoji:'🏋️', group:'upper', bilateral:false,
    equipment:['dumbbell'], muscles:'Pecho · dorsal · serrato', view:'De lado, medio cuerpo',
    rep:{ measure:shoulder, effort:'high', effortThresh:150, resetThresh:95 }, gauges:[{label:'Hombro',get:shoulder,min:60,max:180}],
    cues:['Mancuerna sobre el pecho','Baja tras la cabeza, codos casi fijos','Siente el estiramiento','Vuelve controlando'] },
  // ---- Tracción (espalda) ----
  { id:'remo_pendlay', name:'Remo Pendlay', emoji:'🏋️', group:'upper', bilateral:false,
    equipment:['bar'], muscles:'Espalda · bíceps · lumbar', view:'De lado, cuerpo entero',
    rep:{ measure:elbow, effort:'low', effortThresh:80, resetThresh:155 }, gauges:[{label:'Codo',get:elbow,min:45,max:175}],
    cues:['Tronco casi paralelo al suelo','Espalda neutra','Tira explosivo al abdomen','Baja al suelo cada rep'] },
  { id:'remo_barra_hexagonal', name:'Remo con Barra Hexagonal', emoji:'⬡', group:'upper', bilateral:false,
    equipment:['bar'], muscles:'Espalda · trapecio · bíceps', view:'De lado, cuerpo entero',
    rep:{ measure:elbow, effort:'low', effortThresh:80, resetThresh:155 }, gauges:[{label:'Codo',get:elbow,min:45,max:175}],
    cues:['Bisagra con espalda neutra','Tira hacia el ombligo','Aprieta escápulas','Baja controlando'] },
  { id:'remo_una_mano', name:'Remo a una mano con Mancuerna', emoji:'🎗️', group:'upper', bilateral:true,
    equipment:['dumbbell'], muscles:'Dorsal · bíceps', view:'De lado, apoyado en banco',
    rep:{ measure:elbow, effort:'low', effortThresh:75, resetThresh:155 }, gauges:[{label:'Codo',get:elbow,min:40,max:175}],
    cues:['Apoya rodilla y mano en el banco','Espalda plana','Tira el codo al costado','Baja con control'] },
  { id:'remo_soporte_pecho', name:'Remo con Soporte en Pecho', emoji:'🛋️', group:'upper', bilateral:false,
    equipment:['dumbbell'], muscles:'Espalda media · bíceps', view:'De lado, tumbado en banco inclinado',
    rep:{ measure:elbow, effort:'low', effortThresh:78, resetThresh:155 }, gauges:[{label:'Codo',get:elbow,min:40,max:175}],
    cues:['Pecho apoyado en banco inclinado','Sin impulso de lumbar','Tira y aprieta escápulas','Baja controlando'] },
  { id:'encogimientos_hexagonal', name:'Encogimientos (Shrugs)', emoji:'🤷', group:'upper', bilateral:false,
    equipment:['bar','dumbbell'], muscles:'Trapecio', view:'De frente, medio cuerpo',
    rep:NOREP, gauges:[],
    cues:['Peso colgando, brazos rectos','Eleva los hombros hacia las orejas','Aprieta arriba 1 s','Baja controlando'] },
  // ---- Hombro ----
  { id:'press_hombros_sentado', name:'Press de Hombros Sentado', emoji:'🪑', group:'upper', bilateral:false,
    equipment:['dumbbell'], muscles:'Hombro · tríceps', view:'De frente, medio cuerpo',
    rep:{ measure:elbow, effort:'high', effortThresh:160, resetThresh:100 }, gauges:[{label:'Codo',get:elbow,min:60,max:180}],
    cues:['Espalda apoyada','Mancuernas a la altura de las orejas','Empuja arriba sin bloquear','Baja controlando'] },
  { id:'elevaciones_frontales', name:'Elevaciones Frontales', emoji:'🙌', group:'upper', bilateral:false,
    equipment:['dumbbell'], muscles:'Deltoides anterior', view:'De lado, medio cuerpo',
    rep:{ measure:shoulder, effort:'high', effortThresh:80, resetThresh:40 }, gauges:[{label:'Hombro',get:shoulder,min:10,max:120}],
    cues:['Sube al frente hasta la horizontal','Sin balanceo','Controla la bajada','Codos casi rectos'] },
  { id:'pajaros', name:'Pájaros (Rear Delt Flyes)', emoji:'🕊️', group:'upper', bilateral:false,
    equipment:['dumbbell'], muscles:'Deltoides posterior · espalda alta', view:'De lado, tronco inclinado',
    rep:{ measure:shoulder, effort:'high', effortThresh:75, resetThresh:35 }, gauges:[{label:'Hombro',get:shoulder,min:10,max:110}],
    cues:['Tronco inclinado, espalda neutra','Abre en arco','Aprieta escápulas','Baja controlando'] },
  // ---- Tríceps ----
  { id:'extension_tras_nuca', name:'Extensión Tras Nuca', emoji:'💪', group:'upper', bilateral:false,
    equipment:['dumbbell'], muscles:'Tríceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:70, resetThresh:155 }, gauges:[{label:'Codo',get:elbow,min:40,max:175}],
    cues:['Mancuerna sobre la cabeza','Codos apuntando al frente','Baja tras la nuca','Extiende arriba'] },
  { id:'patada_triceps', name:'Patada de Tríceps (Kickbacks)', emoji:'🦵', group:'upper', bilateral:true,
    equipment:['dumbbell'], muscles:'Tríceps', view:'De lado, tronco inclinado',
    rep:{ measure:elbow, effort:'high', effortThresh:160, resetThresh:100 }, gauges:[{label:'Codo',get:elbow,min:60,max:180}],
    cues:['Tronco inclinado, codo alto y fijo','Extiende el antebrazo atrás','Aprieta el tríceps','Vuelve controlando'] },
  // ---- Bíceps ----
  { id:'curl_alterno_mancuernas', name:'Curl Alterno con Mancuernas', emoji:'💪', group:'upper', bilateral:false,
    equipment:['dumbbell'], muscles:'Bíceps', view:'De frente, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:55, resetThresh:150 }, gauges:[{label:'Codo',get:elbow,min:30,max:170}],
    cues:['Codos pegados al cuerpo','Sube alternando, sin balanceo','Aprieta arriba','Baja controlando'] },
  { id:'curl_martillo', name:'Curl Martillo (Hammer Curls)', emoji:'🔨', group:'upper', bilateral:false,
    equipment:['dumbbell'], muscles:'Bíceps · braquial · antebrazo', view:'De frente, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:55, resetThresh:150 }, gauges:[{label:'Codo',get:elbow,min:30,max:170}],
    cues:['Agarre neutro (palmas enfrentadas)','Codos fijos','Sube sin balanceo','Baja controlando'] },
  { id:'curl_arana', name:'Curl Araña (Spider Curl)', emoji:'🕷️', group:'upper', bilateral:false,
    equipment:['dumbbell'], muscles:'Bíceps (pico)', view:'De lado, pecho en banco inclinado',
    rep:{ measure:elbow, effort:'low', effortThresh:55, resetThresh:150 }, gauges:[{label:'Codo',get:elbow,min:30,max:170}],
    cues:['Pecho apoyado, brazos colgando','Sube sin mover el hombro','Aprieta el pico arriba','Baja completo'] },
  { id:'curl_concentrado', name:'Curl Concentrado', emoji:'🎯', group:'upper', bilateral:true,
    equipment:['dumbbell'], muscles:'Bíceps (pico)', view:'De lado, sentado',
    rep:{ measure:elbow, effort:'low', effortThresh:55, resetThresh:150 }, gauges:[{label:'Codo',get:elbow,min:30,max:170}],
    cues:['Codo apoyado en el muslo','Sube concentrando el bíceps','Aprieta arriba','Baja controlando'] },
  // ---- Core con peso ----
  { id:'russian_twists_disco', name:'Russian Twists con Disco', emoji:'🌀', group:'core', bilateral:false,
    equipment:['dumbbell'], muscles:'Oblicuos · core', view:'De frente, sentado',
    rep:NOREP, gauges:[],
    cues:['Tronco inclinado atrás, core firme','Gira el peso lado a lado','Controla el giro','Talones ligeros o elevados'] },
  { id:'crunch_peso', name:'Crunch con Peso', emoji:'🔻', group:'core', bilateral:false,
    equipment:['dumbbell'], muscles:'Recto abdominal', view:'De lado, tumbado',
    rep:{ measure:hip, effort:'low', effortThresh:120, resetThresh:150 }, gauges:[{label:'Tronco',get:hip,min:95,max:170}],
    cues:['Peso en el pecho','Enrolla la columna, no el cuello','Aprieta el abdomen arriba','Baja controlando'] },
  { id:'side_bends', name:'Side Bends (Inclinaciones laterales)', emoji:'↔️', group:'core', bilateral:true,
    equipment:['dumbbell'], muscles:'Oblicuos', view:'De frente, de pie',
    rep:NOREP, gauges:[],
    cues:['Mancuerna en un lado','Inclínate lateralmente','Sube contrayendo el oblicuo','Sin girar el tronco'] },
];
ELITE.forEach(e=>{ e.category='fuerza'; e.gauges=e.gauges||[]; if(!e.rep) e.rep=NOREP; if(!e.checks) e.checks=()=>[{level:'good',msg:'Técnica controlada, mantén la calidad'}]; });
EXERCISES.push(...ELITE);

// ================= GIMNASIO DE CONDOMINIO: MÁQUINAS, POLEAS Y CARDIO =================
// Máquinas guiadas (multifuncional, poleas, Smith, prensa). Cuentan repeticiones con el
// mismo ángulo articular que su equivalente libre; las que no tienen un ángulo fiable
// (aperturas) se cuentan a mano con +/-.
const MACHINES = [
  { id:'press_pecho_maquina', name:'Press de pecho en máquina', emoji:'🏗️', group:'upper',
    equipment:['machine'], muscles:'Pecho · hombro · tríceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:95, resetThresh:155 }, gauges:[{label:'Codo',get:elbow,min:60,max:180}],
    cues:['Espalda pegada al respaldo','Agarres a la altura del pecho','Empuja sin bloquear de golpe','Vuelve controlando'] },
  { id:'aperturas_maquina', name:'Aperturas en máquina (pec deck)', emoji:'🦋', group:'upper',
    equipment:['machine'], muscles:'Pecho', view:'De frente, medio cuerpo', rep:NOREP,
    gauges:[{label:'Hombro',get:lm=>bilateral(lm,SHLDR_L,SHLDR_R),min:40,max:110}],
    cues:['Codos ligeramente flexionados','Junta los brazos al frente','Abre sin pasar la línea del hombro','Cuenta con +/-'] },
  { id:'jalon_pecho', name:'Jalón al pecho', emoji:'⬇️', group:'upper',
    equipment:['machine','cable'], muscles:'Dorsal · bíceps', view:'De frente, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:80, resetThresh:160 }, gauges:[{label:'Codo',get:elbow,min:40,max:180}],
    cues:['Pecho alto, ligera inclinación atrás','Baja la barra a la clavícula','Lleva los codos hacia los costados','Sube controlando'] },
  { id:'remo_polea_baja', name:'Remo en polea baja', emoji:'🚣', group:'upper',
    equipment:['machine','cable'], muscles:'Espalda · bíceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:75, resetThresh:150 }, gauges:[{label:'Codo',get:elbow,min:40,max:175}],
    cues:['Espalda neutra, sin balancearte','Lleva los codos atrás','Junta las escápulas','Estira los brazos sin redondear'] },
  { id:'extension_cuadriceps', name:'Extensión de cuádriceps', emoji:'🦵', group:'lower',
    equipment:['machine'], muscles:'Cuádriceps', view:'De lado, cuerpo entero',
    rep:{ measure:knee, effort:'high', effortThresh:160, resetThresh:100 }, gauges:[{label:'Rodilla',get:knee,min:80,max:180}],
    cues:['Rodilla alineada con el eje de la máquina','Extiende del todo arriba','Baja lento','Sin despegar la cadera'] },
  { id:'curl_femoral', name:'Curl femoral en máquina', emoji:'🦵', group:'lower',
    equipment:['machine'], muscles:'Isquiosurales', view:'De lado, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:85, resetThresh:150 }, gauges:[{label:'Rodilla',get:knee,min:40,max:180}],
    cues:['Cadera pegada al banco','Flexiona llevando el talón al glúteo','Baja controlando','Sin arquear la espalda'] },
  { id:'prensa_piernas', name:'Prensa de piernas', emoji:'🦵', group:'lower',
    equipment:['leg_press'], muscles:'Cuádriceps · glúteo', view:'De lado, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:100, resetThresh:155 }, gauges:[{label:'Rodilla',get:knee,min:60,max:180}],
    cues:['Espalda y glúteo pegados al respaldo','Pies al ancho de cadera','Baja hasta ~90° de rodilla','No bloquees las rodillas arriba'] },
  { id:'sentadilla_smith', name:'Sentadilla en Smith', emoji:'🏗️', group:'lower',
    equipment:['smith'], muscles:'Cuádriceps · glúteo', view:'De lado, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:105, resetThresh:158 }, gauges:[{label:'Rodilla',get:knee,min:60,max:175}],
    cues:['Barra sobre los trapecios','Pies algo adelantados','Baja a muslos paralelos','Empuja desde el medio pie'] },
  { id:'press_banca_smith', name:'Press de banca en Smith', emoji:'🏗️', group:'upper',
    equipment:['smith'], muscles:'Pecho · hombro · tríceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:95, resetThresh:155 }, gauges:[{label:'Codo',get:elbow,min:60,max:180}],
    cues:['Barra sobre el pecho medio','Escápulas juntas','Codos ~45° del cuerpo','Empuja controlando'] },
  { id:'pull_through_polea', name:'Pull-through en polea', emoji:'🍑', group:'lower',
    equipment:['cable'], muscles:'Glúteo · isquios', view:'De lado, cuerpo entero',
    rep:{ measure:hip, effort:'low', effortThresh:120, resetThresh:165 }, gauges:[{label:'Cadera',get:hip,min:60,max:185}],
    cues:['Cuerda entre las piernas','Bisagra de cadera, espalda neutra','Extiende la cadera apretando glúteo','No tires con los brazos'] },
  { id:'triceps_polea', name:'Extensión de tríceps en polea', emoji:'🔨', group:'upper',
    equipment:['cable'], muscles:'Tríceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'high', effortThresh:160, resetThresh:85 }, gauges:[{label:'Codo',get:elbow,min:40,max:180}],
    cues:['Codos pegados al cuerpo','Extiende del todo abajo','Sube hasta 90° sin mover el hombro','Sin balancear el tronco'] },
  { id:'curl_polea', name:'Curl de bíceps en polea', emoji:'💪', group:'upper',
    equipment:['cable'], muscles:'Bíceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:60, resetThresh:150 }, gauges:[{label:'Codo',get:elbow,min:30,max:175}],
    cues:['Codos fijos al costado','Sube sin impulso','Aprieta arriba','Extiende del todo abajo'] },
  { id:'face_pull_polea', name:'Face pull en polea', emoji:'🪢', group:'upper',
    equipment:['cable'], muscles:'Deltoides posterior · escápula', view:'De frente, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:85, resetThresh:150 }, gauges:[{label:'Codo',get:elbow,min:50,max:175}],
    cues:['Polea a la altura de la cara','Tira separando la cuerda','Codos altos','Rota los hombros hacia fuera'] },
  { id:'elevacion_lateral_polea', name:'Elevación lateral en polea', emoji:'🕊️', group:'upper', bilateral:true,
    equipment:['cable'], muscles:'Deltoides medial', view:'De frente, medio cuerpo',
    rep:{ measure:lm=>bilateral(lm,SHLDR_L,SHLDR_R), effort:'high', effortThresh:78, resetThresh:30 }, gauges:[{label:'Hombro',get:lm=>bilateral(lm,SHLDR_L,SHLDR_R),min:10,max:110}],
    cues:['Polea baja, del lado contrario','Sube hasta la altura del hombro','Codo ligeramente flexionado','Baja lento'] },
  { id:'cruce_poleas', name:'Cruce de poleas', emoji:'🦋', group:'upper',
    equipment:['cable'], muscles:'Pecho', view:'De frente, medio cuerpo', rep:NOREP,
    gauges:[{label:'Hombro',get:lm=>bilateral(lm,SHLDR_L,SHLDR_R),min:40,max:110}],
    cues:['Un pie adelante, tronco algo inclinado','Junta las manos al frente','Codos ligeramente flexionados','Cuenta con +/-'] },
  { id:'pallof_press', name:'Pallof press', emoji:'🧱', group:'core', bilateral:true,
    equipment:['cable','band'], muscles:'Core · oblicuos (anti-rotación)', view:'De frente, cuerpo entero',
    rep:{ measure:elbow, effort:'high', effortThresh:160, resetThresh:100 }, gauges:[{label:'Codo',get:elbow,min:60,max:180}],
    cues:['De lado a la polea','Empuja las manos al frente','No dejes que el tronco gire','Vuelve al pecho controlando'] },
];
EXERCISES.push(...MACHINES);

// Máquinas de cardio: trabajo por tiempo, sin cámara (entrada en calor y condición física).
const CARDIO_MACHINES = [
  { id:'caminata',    name:'Caminata suave',     emoji:'🚶', equipment:['bodyweight'], muscles:'Aeróbico · recuperación', steadyOnly:true },
  { id:'caminadora',  name:'Caminadora',         emoji:'🏃', equipment:['treadmill'],  muscles:'Cardio · tren inferior' },
  { id:'bici_estatica',name:'Bicicleta estática', emoji:'🚴', equipment:['bike'],       muscles:'Cardio · cuádriceps' },
  { id:'eliptica',    name:'Elíptica',           emoji:'🌀', equipment:['elliptical'], muscles:'Cardio · cuerpo completo' },
  { id:'remo_ergometro',name:'Remo ergómetro',   emoji:'🚣', equipment:['rower'],      muscles:'Cardio · espalda · piernas' },
].map(c=>({ ...c, group:'cardio', category:'cardio', type:'hold', camOptional:true, holdDefault:60, lowImpact:c.id!=='caminadora',
  view:'Cámara opcional', gauges:[], cues:['Ritmo suave y constante: puedes hablar en frases','Postura erguida y respiración tranquila','Si es por intervalos: fuerte en el trabajo y recupera en la pausa','Termina bajando el ritmo poco a poco'] }));
EXERCISES.push(...CARDIO_MACHINES);

// ================= CALENTAMIENTO: MOVILIDAD Y ACTIVACIÓN =================
// Movilidad: articulaciones que la sesión va a usar (sin cardio). Activación: despertar
// los músculos estabilizadores antes de cargar (glúteo medio, escápulas, core).
const hipFlex = lm => bilateral(lm, HIP_L, HIP_R);
const WARMUP_EXTRA = [
  { id:'leg_swings', name:'Balanceos de pierna', emoji:'🦵', group:'stretch', category:'movilidad', type:'hold', bilateral:true, camOptional:true, holdDefault:30,
    equipment:['bodyweight'], muscles:'Cadera · isquios · flexores (movilidad)', view:'Cámara opcional',
    cues:['Apóyate en una pared o silla','Balancea la pierna adelante y atrás, relajada','Aumenta el recorrido poco a poco','Tronco quieto, sin arquear la espalda'] },
  { id:'hip_circles', name:'Círculos de cadera', emoji:'⭕', group:'stretch', category:'movilidad', type:'hold', camOptional:true, holdDefault:30,
    equipment:['bodyweight'], muscles:'Cadera · zona lumbar (movilidad)', view:'Cámara opcional',
    cues:['De pie, manos en la cintura','Dibuja círculos amplios con la cadera','Cambia de sentido a la mitad','Rodillas suaves, respira'] },
  { id:'inchworm', name:'Inchworm (gusano)', emoji:'🐛', group:'stretch', category:'movilidad', type:'hold', camOptional:true, holdDefault:40,
    equipment:['bodyweight'], muscles:'Isquios · hombros · core (movilidad)', view:'Cámara opcional',
    cues:['De pie, baja las manos al suelo','Camina con las manos hasta la plancha','Vuelve caminando con las manos hacia los pies','Rodillas algo flexionadas si lo necesitas'] },
  { id:'band_dislocates', name:'Pases de hombro con banda', emoji:'🎗️', group:'stretch', category:'movilidad', type:'hold', camOptional:true, holdDefault:30,
    equipment:['band','bodyweight'], muscles:'Hombros · pecho (movilidad)', view:'Cámara opcional',
    cues:['Banda, palo o toalla con agarre ancho','Pasa los brazos estirados por encima de la cabeza hacia atrás','Vuelve al frente sin forzar','Abre más el agarre si duele'] },
  { id:'squat_to_stand', name:'Sentadilla profunda con apertura', emoji:'🧘', group:'stretch', category:'movilidad', type:'hold', camOptional:true, holdDefault:40,
    equipment:['bodyweight'], muscles:'Tobillo · cadera · espalda (movilidad)', view:'Cámara opcional',
    cues:['Baja a sentadilla profunda agarrando las puntas de los pies','Codos empujan las rodillas hacia fuera','Sube la cadera estirando las piernas','Alterna abrir un brazo al techo'] },
  { id:'monster_walk', name:'Pasos laterales con banda', emoji:'🦀', group:'prevencion', category:'activacion', type:'hold', camOptional:true, holdDefault:30,
    equipment:['band','bodyweight'], muscles:'Glúteo medio (activación)', view:'Cámara opcional', prehabFocus:'Estabilidad de cadera/rodilla',
    cues:['Banda sobre las rodillas o tobillos','Media sentadilla, pecho arriba','Pasos laterales cortos sin juntar los pies','Rodillas hacia fuera todo el tiempo'] },
  { id:'ytw', name:'Y-T-W en el suelo', emoji:'🕊️', group:'prevencion', category:'activacion', type:'hold', camOptional:true, holdDefault:30,
    equipment:['bodyweight'], muscles:'Escápulas · espalda alta (activación)', view:'Cámara opcional', prehabFocus:'Postura y hombro',
    cues:['Boca abajo, frente apoyada','Eleva los brazos formando una Y, luego T y luego W','Pulgares hacia arriba','Aprieta las escápulas sin subir los hombros'] },
];
WARMUP_EXTRA.forEach(e=>{ e.gauges=[]; e.rep={ measure:()=>null, effort:'low', effortThresh:0, resetThresh:999 };
  e.checks = ()=>[ok(e.category==='activacion' ? 'Controla el movimiento y siente el músculo' : 'Movimiento amplio y suave, sin dolor')]; });
EXERCISES.push(...WARMUP_EXTRA);

// ================= FUNCIONAL Y WOD (metcon) =================
// Ejercicios de cuerpo completo, cíclicos y balísticos para AMRAP, EMOM, rondas por
// tiempo e intervalos. Conteo con los botones +/− (o cámara cuando es fiable).
const FUNCTIONAL = [
  { id:'burpee', name:'Burpee', emoji:'🤸', group:'full', equipment:['bodyweight'], muscles:'Cuerpo completo · cardio', view:'De lado, cuerpo entero', rep:NOREP,
    cues:['Baja las manos al suelo y lleva los pies atrás','Pecho al suelo (o plancha si estás empezando)','Pies a las manos','Salta con las manos arriba'] },
  { id:'jumping_jacks', name:'Saltos de tijera', emoji:'⭐', group:'full', equipment:['bodyweight'], muscles:'Cardio · hombros · piernas', view:'De frente, cuerpo entero',
    rep:{ measure:shoulderAbd, effort:'high', effortThresh:130, resetThresh:60 }, gauges:[{label:'Brazos', get:shoulderAbd, min:20, max:175}],
    cues:['Abre piernas y sube los brazos a la vez','Aterriza suave sobre la punta de los pies','Ritmo constante','Sin impacto: abre un pie cada vez'] },
  { id:'high_knees', name:'Rodillas arriba', emoji:'🏃', group:'full', equipment:['bodyweight'], muscles:'Cardio · flexores de cadera · core', view:'De frente, cuerpo entero',
    rep:{ measure:kneeMinHip, effort:'low', effortThresh:110, resetThresh:150 }, gauges:[{label:'Cadera', get:kneeMinHip, min:70, max:175}],
    cues:['Corre en el sitio subiendo las rodillas a la cadera','Brazos activos','Apoya la punta del pie','Más suave: marcha rápida'] },
  { id:'skater', name:'Saltos de patinador', emoji:'⛸️', group:'lower', equipment:['bodyweight'], muscles:'Glúteo · piernas · cardio', view:'De frente, cuerpo entero', rep:NOREP,
    cues:['Salta de lado de un pie al otro','Aterriza suave flexionando la rodilla','La otra pierna cruza por detrás','Sin salto: paso lateral largo'] },
  { id:'jump_rope', name:'Saltar la cuerda', emoji:'🪢', group:'full', type:'hold', camOptional:true, holdDefault:40, equipment:['bodyweight'],
    muscles:'Cardio · gemelos · coordinación', view:'Cámara opcional', rep:NOREP,
    cues:['Saltos pequeños sobre la punta de los pies','Gira la cuerda con las muñecas','Codos cerca del cuerpo','Sin cuerda: simula el gesto'] },
  { id:'shadow_boxing', name:'Boxeo de sombra', emoji:'🥊', group:'full', type:'hold', camOptional:true, holdDefault:40, lowImpact:true, equipment:['bodyweight'],
    muscles:'Cardio · hombros · core (bajo impacto)', view:'Cámara opcional', rep:NOREP,
    cues:['Guardia alta, pies separados','Golpes rectos alternos','Gira la cadera en cada golpe','Respira con cada golpe'] },
  { id:'bear_crawl', name:'Gateo de oso', emoji:'🐻', group:'full', type:'hold', camOptional:true, holdDefault:30, equipment:['bodyweight'],
    muscles:'Core · hombros · cuádriceps', view:'Cámara opcional', rep:NOREP,
    cues:['Manos bajo hombros, rodillas a 2 cm del suelo','Avanza mano y pie contrarios','Espalda plana, cadera baja','Pasos cortos y controlados'] },
  { id:'db_snatch', name:'Arrancada con mancuerna', emoji:'🏋️', group:'full', equipment:['dumbbell'], muscles:'Cadera · hombros · espalda (potencia)', view:'De lado, cuerpo entero', rep:NOREP,
    cues:['Mancuerna entre los pies, bisagra de cadera','Extiende la cadera con fuerza','Lleva la mancuerna arriba en un solo gesto, brazo estirado','Alterna brazos cada repetición'] },
  { id:'db_clean_press', name:'Cargada y press con mancuernas', emoji:'🏋️', group:'full', equipment:['dumbbell'], muscles:'Piernas · hombros · core', view:'De lado, cuerpo entero', rep:NOREP,
    cues:['Mancuernas a los lados, bisagra de cadera','Súbelas a los hombros con un impulso de cadera','Empuja por encima de la cabeza','Baja controlando'] },
  { id:'renegade_row', name:'Remo renegado', emoji:'🛡️', group:'upper', equipment:['dumbbell'], muscles:'Espalda · core (anti-rotación)', view:'De lado, cuerpo entero', rep:NOREP,
    cues:['Plancha sobre dos mancuernas, pies separados','Rema un brazo sin girar la cadera','Alterna lados','Abdomen y glúteo apretados'] },
  { id:'sentadilla_sumo', name:'Sentadilla sumo con mancuerna', emoji:'🏋️', group:'lower', equipment:['dumbbell'],
    muscles:'Glúteo · aductores · cuádriceps', view:'De frente, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:110, resetThresh:155 }, gauges:[{label:'Rodilla', get:knee, min:70, max:175}],
    cues:['Pies más abiertos que los hombros y puntas hacia fuera','Mancuerna o kettlebell colgando entre las piernas','Baja con el pecho alto y las rodillas siguiendo a los pies','Sube apretando glúteos'] },
  { id:'sit_up', name:'Abdominal completo (sit-up)', emoji:'🙆', group:'core', equipment:['bodyweight'], muscles:'Abdomen · flexores de cadera', view:'De lado, tumbado',
    rep:{ measure:hipFlex, effort:'low', effortThresh:85, resetThresh:140 }, gauges:[{label:'Cadera', get:hipFlex, min:50, max:175}],
    cues:['Tumbado, plantas juntas o pies apoyados','Sube el tronco hasta sentarte','Baja controlando','Sin tirar del cuello'] },
];
FUNCTIONAL.forEach(e=>{ e.category = e.category || 'fuerza'; e.gauges = e.gauges || [];
  e.checks = e.checks || (()=>[ok('Técnica primero, luego velocidad')]); });
EXERCISES.push(...FUNCTIONAL);

// ===== Landmine: barra anclada al suelo por un extremo (base o esquina) y cargada en el otro =====
// El arco de la barra guía el movimiento: más estable para el hombro y la zona lumbar que la barra libre.
const kneeMin = lm=>{ const l=tri(lm,...KNEE_L), r=tri(lm,...KNEE_R); const a=[l,r].filter(v=>v!=null); return a.length?Math.min(...a):null; };
const LANDMINE = [
  { id:'landmine_press', name:'Press landmine a una mano', emoji:'📐', group:'upper', bilateral:true, equipment:['landmine'],
    muscles:'Hombro · pecho alto · tríceps · core', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'high', effortThresh:150, resetThresh:95 }, gauges:[{label:'Codo', get:elbow, min:60, max:180}],
    cues:['Extremo de la barra a la altura del hombro, codo a 45°','Empuja hacia arriba y adelante siguiendo el arco','Costillas abajo, sin arquear la espalda','Baja controlado al hombro'] },
  { id:'landmine_squat', name:'Sentadilla landmine', emoji:'📐', group:'lower', equipment:['landmine'],
    muscles:'Cuádriceps · glúteo · core', view:'De lado o 45°, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:110, resetThresh:155 }, gauges:[{label:'Rodilla', get:knee, min:70, max:175},{label:'Cadera', get:hip, min:60, max:180}],
    cues:['Extremo de la barra al pecho con las dos manos','Inclínate un poco hacia la barra','Baja entre las rodillas, talones apoyados','Sube empujando el suelo'] },
  { id:'landmine_row', name:'Remo en T con landmine', emoji:'📐', group:'upper', equipment:['landmine'],
    muscles:'Espalda media · dorsal · bíceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:80, resetThresh:150 }, gauges:[{label:'Codo', get:elbow, min:40, max:175},{label:'Cadera', get:hip, min:60, max:180}],
    cues:['Con la barra entre los pies, agarra bajo los discos','Bisagra de cadera, espalda neutra','Lleva los discos al pecho apretando escápulas','Baja sin redondear la espalda'] },
  { id:'landmine_rotation', name:'Rotaciones landmine (arcoíris)', emoji:'🌈', group:'core', equipment:['landmine'],
    muscles:'Oblicuos · core (rotación controlada) · hombros', view:'De frente, cuerpo entero', rep:NOREP,
    cues:['Brazos estirados sujetando el extremo de la barra','Lleva la barra de una cadera a la otra en arco','Gira desde la cadera y los pies, no solo la espalda','Controla, sin impulso'] },
  { id:'landmine_thruster', name:'Thruster con landmine', emoji:'📐', group:'full', equipment:['landmine'],
    muscles:'Piernas · hombros · core (potencia)', view:'De lado, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:115, resetThresh:160 }, gauges:[{label:'Rodilla', get:knee, min:70, max:175},{label:'Codo', get:elbow, min:60, max:180}],
    cues:['Barra al pecho con las dos manos','Sentadilla y, al subir, empuja la barra arriba y adelante','Un solo movimiento fluido','Vuelve la barra al pecho al bajar'] },
  { id:'landmine_rdl', name:'Peso muerto rumano con landmine', emoji:'📐', group:'lower', equipment:['landmine'],
    muscles:'Isquiotibiales · glúteo · espalda baja', view:'De lado, cuerpo entero',
    rep:{ measure:hip, effort:'low', effortThresh:110, resetThresh:160 }, gauges:[{label:'Cadera', get:hip, min:60, max:180}],
    cues:['De frente al anclaje, extremo de la barra con las dos manos frente a los muslos','Rodillas un poco flexionadas y fijas','Lleva la cadera atrás con la espalda neutra','Sube apretando glúteos'] },
  { id:'landmine_meadows_row', name:'Remo Meadows con landmine', emoji:'📐', group:'upper', bilateral:true, equipment:['landmine'],
    muscles:'Dorsal · espalda media · bíceps · agarre', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'low', effortThresh:80, resetThresh:150 }, gauges:[{label:'Codo', get:elbow, min:40, max:175}],
    cues:['De lado a la barra, piernas en zancada y cadera en bisagra','Agarra el extremo de la manga con una mano','Lleva el codo arriba y atrás','Baja estirando el dorsal sin girar el tronco'] },
  { id:'landmine_chest_press', name:'Press de pecho con landmine', emoji:'📐', group:'upper', equipment:['landmine'],
    muscles:'Pecho · hombro anterior · tríceps', view:'De lado, medio cuerpo',
    rep:{ measure:elbow, effort:'high', effortThresh:150, resetThresh:95 }, gauges:[{label:'Codo', get:elbow, min:60, max:180}],
    cues:['De pie, extremo de la barra al pecho con las dos manos','Inclínate un poco hacia la barra','Empuja al frente y arriba hasta extender los codos','Vuelve al pecho controlando'] },
  { id:'landmine_reverse_lunge', name:'Zancada atrás con landmine', emoji:'📐', group:'lower', bilateral:true, equipment:['landmine'],
    muscles:'Glúteo · cuádriceps · equilibrio', view:'De lado, cuerpo entero',
    rep:{ measure:kneeMin, effort:'low', effortThresh:105, resetThresh:155 }, gauges:[{label:'Rodilla', get:kneeMin, min:70, max:175}],
    cues:['Barra al pecho con las dos manos','Da un paso atrás y baja la rodilla cerca del suelo','Tronco erguido, rodilla delantera sobre el pie','Vuelve empujando con la pierna de delante'] },
];
LANDMINE.forEach(e=>{ e.category = 'fuerza'; e.gauges = e.gauges || []; e.checks = e.checks || (()=>[ok('Sigue el arco de la barra, sin prisa')]); });
EXERCISES.push(...LANDMINE);

// ================= GUÍA DE EJERCICIOS IPT 2026: VARIANTES QUE FALTABAN =================
// `guia`: repeticiones sugeridas por la guía (ver exerciseDosing). Las máquinas «de gimnasio»
// (hombro, cadera, gemelo, hack, péndulo…) usan la capacidad `gym_machine`; la multifuncional
// de casa/condominio sigue siendo `machine`.
const likeRep = id => { const e = EXERCISES.find(x => x.id === id); return e ? { rep:e.rep, gauges:e.gauges } : { rep:NOREP, gauges:[] }; };
const MANUAL = { rep:NOREP, gauges:[] };
const HINGE_REP = { rep:{ measure:hip, effort:'low', effortThresh:120, resetThresh:165 }, gauges:[{ label:'Cadera', get:hip, min:60, max:185 }] };
const IPT = [
  // --- Pectoral ---
  { id:'press_inclinado_mancuernas', name:'Press inclinado con mancuernas', emoji:'📐', group:'upper', equipment:['dumbbell'], guia:[6,10],
    muscles:'Pecho superior · hombro · tríceps', view:'De lado, medio cuerpo', ...likeRep('press_mancuernas'),
    cues:['Banco a 30-45°','Escápulas juntas y pies firmes en el suelo','Baja las mancuernas a la altura del pecho alto','Empuja arriba acercándolas sin chocarlas'] },
  { id:'press_inclinado_maquina', name:'Press inclinado en máquina', emoji:'🏗️', group:'upper', equipment:['gym_machine'], guia:[8,15],
    muscles:'Pecho superior · hombro · tríceps', view:'De lado, medio cuerpo', ...likeRep('press_pecho_maquina'),
    cues:['Asiento con los agarres a la altura del pecho alto','Espalda y cabeza pegadas al respaldo','Empuja sin bloquear de golpe','Vuelve controlando hasta notar el estiramiento'] },
  { id:'press_declinado_maquina', name:'Press declinado en máquina', emoji:'🏗️', group:'upper', equipment:['gym_machine'], guia:[8,15],
    muscles:'Pecho inferior · tríceps', view:'De lado, medio cuerpo', ...likeRep('press_pecho_maquina'),
    cues:['Agarres a la altura del pecho bajo','Escápulas juntas contra el respaldo','Empuja hacia delante y abajo','Vuelve lento sin perder la postura'] },
  { id:'fondos_paralelas', name:'Fondos en paralelas', emoji:'🤸', group:'upper', equipment:['dip'], guia:[3,8],
    muscles:'Pecho · tríceps · hombro', view:'De lado, cuerpo entero', ...likeRep('dip'),
    cues:['Hombros lejos de las orejas','Tronco algo inclinado adelante para el pecho','Baja hasta ~90° de codo sin dolor','Sube empujando las paralelas'] },
  { id:'fondos_maquina', name:'Fondos en máquina', emoji:'🏗️', group:'upper', equipment:['gym_machine'], guia:[6,10],
    muscles:'Tríceps · pecho', view:'De lado, medio cuerpo', ...likeRep('dip'),
    cues:['Espalda pegada al respaldo','Codos atrás, cerca del cuerpo','Empuja hasta extender los brazos','Sube controlando sin encoger los hombros'] },
  // --- Espalda: dorsal ancho y trapecios ---
  { id:'jalon_neutro', name:'Jalón al pecho con agarre neutro', emoji:'⬇️', group:'upper', equipment:['machine','cable'], guia:[8,15],
    muscles:'Dorsal · bíceps', view:'De frente, medio cuerpo', ...likeRep('jalon_pecho'),
    cues:['Palmas enfrentadas, pecho alto','Lleva el agarre a la parte alta del pecho','Codos hacia abajo y atrás','Sube estirando los dorsales sin soltar la tensión'] },
  { id:'remo_alto_unilateral_polea', name:'Remo alto unilateral en polea (sentado)', emoji:'🪢', group:'upper', equipment:['cable'], guia:[6,10], bilateral:true,
    muscles:'Dorsal · redondo mayor · bíceps', view:'De lado, medio cuerpo', ...likeRep('jalon_pecho'),
    cues:['Polea alta por delante, sentado','Tira del codo hacia la cadera','Pecho alto, sin girar el tronco','Estira el brazo arriba y adelante al volver'] },
  { id:'jalon_unilateral_maquina', name:'Jalón unilateral en máquina', emoji:'🏗️', group:'upper', equipment:['gym_machine'], guia:[6,10], bilateral:true,
    muscles:'Dorsal', view:'De frente, medio cuerpo', ...likeRep('jalon_pecho'),
    cues:['Muslos bajo el rodillo','Baja el codo hacia el costado','Sin inclinarte hacia el lado que tira','Sube hasta estirar del todo'] },
  { id:'jalon_unilateral_rodilla', name:'Jalón unilateral en polea de rodillas', emoji:'🪢', group:'upper', equipment:['cable'], guia:[6,10], bilateral:true,
    muscles:'Dorsal', view:'De frente, cuerpo entero', ...likeRep('jalon_pecho'),
    cues:['De rodillas frente a la polea alta','Tira del codo hacia la cadera','Tronco firme, sin rotar','Deja subir el brazo estirando el dorsal'] },
  { id:'pullover_polea_rodillas', name:'Pullover en polea de rodillas', emoji:'🪢', group:'upper', equipment:['cable'], guia:[8,15],
    muscles:'Dorsal · redondo mayor', view:'De lado, cuerpo entero', ...MANUAL,
    cues:['De rodillas, cadera atrás y tronco inclinado','Brazos casi rectos','Lleva la barra o cuerda hacia los muslos','Sube balanceando el tronco con control, sin doblar codos'] },
  { id:'pullover_unilateral_polea', name:'Pullover unilateral en polea', emoji:'🪢', group:'upper', equipment:['cable'], guia:[8,15], bilateral:true,
    muscles:'Dorsal', view:'De lado, cuerpo entero', ...MANUAL,
    cues:['Polea alta, brazo casi recto','Lleva la mano hasta el muslo','Siente el dorsal, no el tríceps','Sube lento hasta estirar'] },
  { id:'remo_unilateral_rodilla_polea', name:'Remo unilateral en polea de rodillas', emoji:'🪢', group:'upper', equipment:['cable'], guia:[8,15], bilateral:true,
    muscles:'Dorsal · romboides · bíceps', view:'De lado, cuerpo entero', ...likeRep('row'),
    cues:['Rodilla del lado que tira en el suelo','Tira del codo hacia atrás y abajo','Tronco quieto','Estira el brazo adelante al volver'] },
  { id:'encogimientos_polea', name:'Encogimientos en polea', emoji:'🤷', group:'upper', equipment:['cable'], guia:[6,10],
    muscles:'Trapecio superior', view:'De frente, medio cuerpo', ...MANUAL,
    cues:['Una polea baja en cada mano','Sube los hombros hacia las orejas','Pausa arriba','Baja lento, sin girar los hombros'] },
  { id:'jalon_maquina', name:'Jalón al pecho en máquina (agarre prono)', emoji:'🏗️', group:'upper', equipment:['gym_machine'], guia:[8,15],
    muscles:'Dorsal · bíceps', view:'De frente, medio cuerpo', ...likeRep('jalon_pecho'),
    cues:['Agarre prono, algo más ancho que los hombros','Pecho alto','Baja los codos hacia los costados','Sube controlando'] },
  { id:'remo_polea_prono', name:'Remo Gironda con agarre prono', emoji:'🚣', group:'upper', equipment:['machine','cable'], guia:[8,15],
    muscles:'Espalda alta · deltoides posterior · bíceps', view:'De lado, medio cuerpo', ...likeRep('remo_polea_baja'),
    cues:['Barra ancha con agarre prono','Tronco erguido y quieto','Lleva la barra al abdomen alto con codos abiertos','Estira los brazos sin redondear'] },
  { id:'remo_barra_prono', name:'Remo con barra (agarre prono)', emoji:'🏋️', group:'upper', equipment:['bar'], guia:[3,8],
    muscles:'Dorsal · espalda alta · bíceps', view:'De lado, cuerpo entero', ...likeRep('row'),
    cues:['Bisagra de cadera, espalda neutra','Barra cerca de los muslos','Tira hacia el ombligo','Baja sin perder la inclinación'] },
  { id:'remo_smith', name:'Remo prono en multipower', emoji:'🏗️', group:'upper', equipment:['smith'], guia:[6,10],
    muscles:'Dorsal · espalda alta', view:'De lado, cuerpo entero', ...likeRep('row'),
    cues:['Bisagra de cadera bajo la barra','Agarre prono al ancho de hombros','Tira hacia el abdomen','Baja controlando'] },
  { id:'remo_invertido', name:'Remo invertido con peso corporal', emoji:'🙃', group:'upper', equipment:['bar','smith'], guia:[8,15],
    muscles:'Espalda · bíceps · core', view:'De lado, cuerpo entero', ...likeRep('row'),
    cues:['Barra a la altura de la cadera (rack o multipower)','Cuerpo recto como una plancha','Lleva el pecho a la barra','Baja estirando los brazos'] },
  // --- Tríceps ---
  { id:'triceps_polea_unilateral', name:'Extensión de tríceps unilateral en polea alta', emoji:'🔨', group:'upper', equipment:['cable'], guia:[8,15], bilateral:true,
    muscles:'Tríceps', view:'De lado, medio cuerpo', ...likeRep('triceps_polea'),
    cues:['Codo pegado al costado','Extiende hasta abajo','Sube hasta 90° sin mover el hombro','Sin balancear el cuerpo'] },
  { id:'triceps_katana', name:'Extensión de tríceps Katana (polea)', emoji:'⚔️', group:'upper', equipment:['cable'], guia:[8,15], bilateral:true,
    muscles:'Tríceps (porción larga)', view:'De frente, medio cuerpo', ...MANUAL,
    cues:['De espaldas a una polea baja, mano junto al hombro contrario','Extiende el brazo en diagonal hacia arriba','Codo quieto apuntando al frente','Baja controlando'] },
  { id:'extension_unilateral_mancuerna', name:'Extensión de tríceps unilateral con mancuerna', emoji:'🔨', group:'upper', equipment:['dumbbell'], guia:[8,15], bilateral:true,
    muscles:'Tríceps (porción larga)', view:'De lado, medio cuerpo', ...likeRep('extension_tras_nuca'),
    cues:['Mancuerna sobre la cabeza','Codo apuntando al techo','Baja detrás de la cabeza','Extiende sin abrir el codo'] },
  { id:'press_frances_mancuernas', name:'Press francés con mancuernas', emoji:'🔨', group:'upper', equipment:['dumbbell'], guia:[8,15],
    muscles:'Tríceps', view:'De lado, medio cuerpo', ...likeRep('triceps_polea'),
    cues:['Tumbado en el banco, brazos verticales','Baja las mancuernas junto a la cabeza','Codos quietos y cerrados','Extiende sin chocar arriba'] },
  { id:'press_frances_barra', name:'Press francés con barra Z', emoji:'🔨', group:'upper', equipment:['bar'], guia:[8,15],
    muscles:'Tríceps', view:'De lado, medio cuerpo', ...likeRep('triceps_polea'),
    cues:['Tumbado, barra sobre los ojos','Baja hacia la frente doblando solo los codos','Codos al ancho de hombros','Extiende controlando'] },
  { id:'press_jm', name:'Press JM', emoji:'🔨', group:'upper', equipment:['bar'], guia:[8,15],
    muscles:'Tríceps · pecho', view:'De lado, medio cuerpo', ...likeRep('press_banca_cerrado'),
    cues:['Agarre cerrado en el banco','Baja la barra hacia la barbilla doblando codos','Codos al frente, no abiertos','Empuja hasta extender'] },
  // --- Bíceps ---
  { id:'curl_barra_z', name:'Curl con barra Z', emoji:'💪', group:'upper', equipment:['bar'], guia:[8,15],
    muscles:'Bíceps · braquial', view:'De lado, medio cuerpo', ...likeRep('curl'),
    cues:['Codos fijos a los costados','Sube sin balancear','Aprieta arriba','Baja hasta extender'] },
  { id:'curl_inclinado', name:'Curl con mancuernas en banco inclinado', emoji:'💪', group:'upper', equipment:['dumbbell'], guia:[8,15],
    muscles:'Bíceps (porción larga)', view:'De lado, medio cuerpo', ...likeRep('curl'),
    cues:['Banco a 45-60°, brazos colgando','Sube sin adelantar los codos','Gira la palma hacia arriba','Baja hasta estirar del todo'] },
  { id:'curl_predicador', name:'Curl predicador con barra Z', emoji:'💪', group:'upper', equipment:['bar'], guia:[8,15],
    muscles:'Bíceps · braquial', view:'De lado, medio cuerpo', ...likeRep('curl'),
    cues:['Axilas apoyadas en el cojín','Sube sin levantar los codos','Baja lento casi hasta extender','No rebotes abajo'] },
  { id:'curl_predicador_unilateral', name:'Curl predicador unilateral con mancuerna', emoji:'💪', group:'upper', equipment:['dumbbell'], guia:[8,15], bilateral:true,
    muscles:'Bíceps', view:'De lado, medio cuerpo', ...likeRep('curl'),
    cues:['Brazo apoyado en el cojín','Sube sin despegar el codo','Aprieta arriba','Baja controlando'] },
  { id:'curl_bayesian', name:'Curl Bayesian (polea por detrás)', emoji:'💪', group:'upper', equipment:['cable'], guia:[8,15], bilateral:true,
    muscles:'Bíceps (porción larga)', view:'De lado, medio cuerpo', ...likeRep('curl'),
    cues:['De espaldas a la polea baja, un paso adelante','Brazo detrás del cuerpo','Sube sin adelantar el codo','Baja hasta estirar el bíceps'] },
  // --- Deltoides ---
  { id:'press_militar_barra', name:'Press militar con barra sentado', emoji:'🏋️', group:'upper', equipment:['bar'], guia:[3,8],
    muscles:'Deltoides anterior · tríceps', view:'De frente, medio cuerpo', ...likeRep('ohp'),
    cues:['Sentado, espalda apoyada','Barra a la altura de la clavícula','Empuja vertical y mete la cabeza al pasar','Baja controlando a la clavícula'] },
  { id:'press_hombro_maquina', name:'Press militar en máquina sentado', emoji:'🏗️', group:'upper', equipment:['gym_machine'], guia:[8,15],
    muscles:'Deltoides anterior · tríceps', view:'De frente, medio cuerpo', ...likeRep('ohp'),
    cues:['Agarres a la altura de los hombros','Espalda pegada al respaldo','Empuja sin bloquear de golpe','Baja hasta la altura de la barbilla'] },
  { id:'press_militar_smith', name:'Press militar en multipower sentado', emoji:'🏗️', group:'upper', equipment:['smith'], guia:[8,15],
    muscles:'Deltoides anterior · tríceps', view:'De frente, medio cuerpo', ...likeRep('ohp'),
    cues:['Banco bajo la barra, respaldo vertical','Barra delante de la cara','Empuja arriba sin arquear la espalda','Baja a la altura de la barbilla'] },
  { id:'landmine_press_rodillas', name:'Press landmine de rodillas', emoji:'📐', group:'upper', equipment:['landmine'], guia:[8,15], bilateral:true,
    muscles:'Deltoides anterior · pecho alto · core', view:'De lado, cuerpo entero', ...likeRep('landmine_press'),
    cues:['De rodillas, glúteos apretados','Extremo de la barra junto al hombro','Empuja arriba y adelante','Baja sin arquear la espalda'] },
  { id:'elevacion_lateral_apoyado', name:'Elevación lateral con mancuernas apoyado en banco', emoji:'🕊️', group:'upper', equipment:['dumbbell'], guia:[12,20],
    muscles:'Deltoides medial', view:'De frente, cuerpo entero', ...likeRep('lateral'),
    cues:['Pecho apoyado en un banco inclinado','Sube los brazos hacia los lados','Hasta la altura de los hombros','Baja lento, sin impulso'] },
  { id:'elevacion_lateral_sentado', name:'Elevación lateral sentado con mancuernas', emoji:'🕊️', group:'upper', equipment:['dumbbell'], guia:[12,20],
    muscles:'Deltoides medial', view:'De frente, medio cuerpo', ...likeRep('lateral'),
    cues:['Sentado, espalda recta','Codos ligeramente flexionados','Sube hasta la altura de los hombros','Baja lento'] },
  { id:'pajaros_polea', name:'Abducción horizontal en polea (pájaros)', emoji:'🪢', group:'upper', equipment:['cable'], guia:[12,20],
    muscles:'Deltoides posterior', view:'De frente, medio cuerpo', ...likeRep('pajaros'),
    cues:['Poleas cruzadas a la altura de los hombros','Abre los brazos hacia atrás','Codos casi rectos','Vuelve controlando'] },
  { id:'pajaros_maquina', name:'Abducción horizontal en máquina (contractor inverso)', emoji:'🏗️', group:'upper', equipment:['gym_machine'], guia:[12,20],
    muscles:'Deltoides posterior', view:'De frente, medio cuerpo', ...likeRep('pajaros'),
    cues:['Pecho contra el respaldo','Abre los brazos hacia atrás','No encojas los hombros','Vuelve lento'] },
  // --- Antebrazo ---
  { id:'curl_muneca', name:'Flexión de muñeca con mancuerna', emoji:'✊', group:'upper', equipment:['dumbbell'], guia:[8,15],
    muscles:'Flexores del antebrazo', view:'De lado, medio cuerpo', ...MANUAL,
    cues:['Antebrazo apoyado en el muslo o banco, palma arriba','Deja bajar la mancuerna hacia los dedos','Sube flexionando la muñeca','Movimiento corto y controlado'] },
  { id:'extension_muneca', name:'Extensión de muñeca con mancuerna', emoji:'✊', group:'upper', equipment:['dumbbell'], guia:[8,15],
    muscles:'Extensores del antebrazo', view:'De lado, medio cuerpo', ...MANUAL,
    cues:['Antebrazo apoyado, palma abajo','Sube el dorso de la mano','Pausa arriba','Baja lento'] },
  // --- Cuádriceps ---
  { id:'sentadilla_hack', name:'Sentadilla hack', emoji:'🏗️', group:'lower', equipment:['gym_machine'], guia:[6,10],
    muscles:'Cuádriceps · glúteo', view:'De lado, cuerpo entero', ...likeRep('sentadilla_smith'),
    cues:['Espalda pegada al respaldo','Pies al ancho de cadera en la plataforma','Baja hasta muslos paralelos o más','Empuja sin bloquear las rodillas'] },
  { id:'sentadilla_pendular', name:'Sentadilla pendular', emoji:'🏗️', group:'lower', equipment:['gym_machine'], guia:[6,10],
    muscles:'Cuádriceps · glúteo', view:'De lado, cuerpo entero', ...likeRep('sentadilla_smith'),
    cues:['Hombros bajo los cojines','Baja profundo con rodillas hacia delante','Talones apoyados','Sube empujando la plataforma'] },
  { id:'sissy_squat', name:'Sentadilla sissy', emoji:'🦵', group:'lower', equipment:['bodyweight'], guia:[12,20],
    muscles:'Cuádriceps (recto femoral)', view:'De lado, cuerpo entero', ...likeRep('squat'),
    cues:['Sujétate a un apoyo','Sube a puntillas y lleva las rodillas adelante','Cadera y tronco en línea, inclinándote atrás','Sube empujando con los cuádriceps'] },
  // --- Isquiosurales ---
  { id:'curl_femoral_sentado', name:'Curl femoral sentado', emoji:'🦵', group:'lower', equipment:['gym_machine'], guia:[12,20],
    muscles:'Isquiosurales', view:'De lado, cuerpo entero', ...likeRep('curl_femoral'),
    cues:['Rodilla alineada con el eje de la máquina','Muslos sujetos por el rodillo','Lleva los talones hacia abajo y atrás','Vuelve lento sin dejar caer el peso'] },
  // --- Glúteo ---
  { id:'hip_thrust_smith', name:'Hip thrust en multipower', emoji:'🍑', group:'lower', equipment:['smith'], guia:[6,10],
    muscles:'Glúteo mayor', view:'De lado, cuerpo entero', ...likeRep('hip_thrust'),
    cues:['Espalda alta en el banco, barra sobre la cadera','Pies al ancho de cadera','Sube la cadera hasta alinear tronco y muslos','Aprieta glúteos arriba y baja controlando'] },
  { id:'hiperextension_gluteo', name:'Hiperextensión para glúteos', emoji:'🍑', group:'lower', equipment:['hyper'], guia:[8,15],
    muscles:'Glúteo mayor · isquios', view:'De lado, cuerpo entero', ...HINGE_REP,
    cues:['Cadera justo sobre el borde del cojín','Espalda alta redondeada, mirada abajo','Baja flexionando la cadera','Sube apretando glúteos, sin hiperextender la lumbar'] },
  { id:'bulgara_smith', name:'Sentadilla búlgara en multipower', emoji:'🏗️', group:'lower', equipment:['smith'], guia:[8,15], bilateral:true,
    muscles:'Cuádriceps · glúteo', view:'De lado, cuerpo entero', ...likeRep('bulgarian'),
    cues:['Pie trasero en el banco','Barra sobre los trapecios','Baja recto hasta casi tocar el suelo con la rodilla','Empuja con el pie delantero'] },
  { id:'patada_gluteo_polea', name:'Patada de glúteo en polea con banco', emoji:'🍑', group:'lower', equipment:['cable'], guia:[12,20], bilateral:true,
    muscles:'Glúteo mayor', view:'De lado, cuerpo entero', ...MANUAL,
    cues:['Tronco apoyado en un banco inclinado, tobillera en la polea baja','Empuja el talón atrás y arriba','Aprieta el glúteo sin arquear la lumbar','Vuelve lento'] },
  { id:'patada_lateral_polea', name:'Patada lateral de glúteo en polea', emoji:'🍑', group:'lower', equipment:['cable'], guia:[12,20], bilateral:true,
    muscles:'Glúteo medio', view:'De frente, cuerpo entero', ...MANUAL,
    cues:['De lado a la polea baja, tobillera en la pierna lejana','Lleva la pierna hacia fuera','Tronco quieto, puntera al frente','Vuelve controlando'] },
  { id:'abduccion_maquina', name:'Abducción de cadera en máquina', emoji:'🏗️', group:'lower', equipment:['gym_machine'], guia:[12,20],
    muscles:'Glúteo medio y menor', view:'De frente, cuerpo entero', ...MANUAL,
    cues:['Espalda apoyada','Abre las piernas contra los cojines','Pausa fuera','Cierra lento sin chocar el peso'] },
  // --- Aductor ---
  { id:'aduccion_maquina', name:'Aducción de cadera en máquina', emoji:'🏗️', group:'lower', equipment:['gym_machine'], guia:[12,20],
    muscles:'Aductores', view:'De frente, cuerpo entero', ...MANUAL,
    cues:['Espalda apoyada, rodillas contra los cojines','Junta las piernas','Pausa dentro','Abre lento hasta notar el estiramiento'] },
  // --- Gemelo ---
  { id:'talones_prensa', name:'Elevación de talones en prensa', emoji:'🦶', group:'lower', equipment:['leg_press'], guia:[8,15],
    muscles:'Gemelos', view:'De lado, cuerpo entero', ...MANUAL,
    cues:['Puntas de los pies en el borde bajo de la plataforma','Rodillas casi rectas','Empuja con las puntas lo más alto posible','Baja hasta estirar el gemelo'] },
  { id:'talones_sentado_maquina', name:'Elevación de talones sentado en máquina', emoji:'🦶', group:'lower', equipment:['gym_machine'], guia:[12,20],
    muscles:'Sóleo · gemelos', view:'De lado, cuerpo entero', ...MANUAL,
    cues:['Rodillas bajo el cojín','Puntas en el escalón','Sube los talones del todo','Baja lento hasta estirar'] },
  { id:'talones_smith', name:'Elevación de talones en multipower', emoji:'🦶', group:'lower', equipment:['smith'], guia:[8,15],
    muscles:'Gemelos', view:'De lado, cuerpo entero', ...likeRep('calf_raise_prehab'),
    cues:['Barra sobre los trapecios, puntas en un escalón','Rodillas casi rectas','Sube a puntillas','Baja hasta estirar el gemelo'] },
  // --- Recto abdominal ---
  { id:'crunch_polea', name:'Crunch abdominal en polea', emoji:'🔻', group:'core', equipment:['cable'], guia:[8,15],
    muscles:'Recto abdominal', view:'De lado, cuerpo entero', ...MANUAL,
    cues:['De rodillas, cuerda junto a la cabeza','Enrolla la columna llevando los codos a los muslos','La cadera no se mueve','Sube lento estirando el abdomen'] },
  { id:'elevacion_rodillas', name:'Elevación de rodillas (colgado o en paralelas)', emoji:'🦵', group:'core', equipment:['bar','dip'], guia:[12,20],
    muscles:'Recto abdominal · flexores de cadera', view:'De lado, cuerpo entero', ...likeRep('leg_raise'),
    cues:['Hombros activos, sin balancearte','Sube las rodillas hacia el pecho','Enrolla la pelvis arriba','Baja controlando'] },
  { id:'rueda_abdominal', name:'Rueda abdominal', emoji:'🛞', group:'core', equipment:['ab_wheel'], guia:[8,15],
    muscles:'Recto abdominal · core', view:'De lado, cuerpo entero', ...MANUAL,
    cues:['De rodillas, rueda bajo los hombros','Rueda hacia delante con el abdomen apretado','Sin hundir la zona lumbar','Vuelve tirando con el abdomen'] },
  // --- Erectores ---
  { id:'hiperextension', name:'Hiperextensiones (erectores)', emoji:'🧱', group:'lower', equipment:['hyper'], guia:[8,15],
    muscles:'Erectores espinales · glúteo', view:'De lado, cuerpo entero', ...HINGE_REP,
    cues:['Cadera sobre el cojín, tobillos sujetos','Baja con la espalda neutra','Sube hasta alinear el cuerpo','No pases de la línea recta'] },
];
EXERCISES.push(...IPT);

// ================= TREN SUPERIOR CON PESO CORPORAL (sin material, o con una silla/mesa de casa) =================
// Completa la escalera de empuje y tracción para quien entrena en casa: antes, una sesión de tren superior con
// solo peso corporal tenía 4 ejercicios y se quedaba corta de tiempo.
const kneeLine = lm => { const sh = midpoint(lm[LM.L_SHOULDER], lm[LM.R_SHOULDER]), hp = midpoint(lm[LM.L_HIP], lm[LM.R_HIP]), kn = midpoint(lm[LM.L_KNEE], lm[LM.R_KNEE]); return angle(sh, hp, kn); };
const pushChecks = (line = bodyLineAngle, depthOk = 95) => (lm, c) => {
  const out = [], depth = c.lastRepMin ?? c.repMin;
  if(isFinite(depth)) out.push(depth <= depthOk ? ok('Buen rango de bajada') : warn('Baja más, dobla más los codos'));
  const bl = line(lm); if(bl != null) out.push(bl >= 160 ? ok('Cuerpo recto') : bad('Mantén el cuerpo recto (cadera en línea)'));
  return out;
};
const BW_UPPER = [
  { id:'pushup_knees', name:'Flexión con rodillas apoyadas', emoji:'🧎', group:'upper', equipment:['bodyweight'], guia:[8,15],
    muscles:'Pecho · tríceps · hombro', view:'De lado, cuerpo entero',
    rep:{ measure:elbow, effort:'low', effortThresh:100, resetThresh:150 }, gauges:[{ label:'Codo', get:elbow, min:60, max:175 }, { label:'Cuerpo', get:kneeLine, min:130, max:185 }],
    cues:['Rodillas en el suelo (sobre una toalla)','Línea recta de hombros a rodillas','Codos a ~45° del cuerpo','Baja el pecho cerca del suelo'],
    checks:pushChecks(kneeLine) },
  { id:'pushup_diamond', name:'Flexión diamante', emoji:'💎', group:'upper', equipment:['bodyweight'], guia:[6,12],
    muscles:'Tríceps · pecho · hombro', view:'De lado, cuerpo entero', ...likeRep('pushup'),
    cues:['Manos juntas bajo el pecho (pulgares e índices forman un rombo)','Codos pegados al cuerpo, hacia atrás','Cuerpo recto','Si cuesta: con rodillas apoyadas'],
    checks:pushChecks(bodyLineAngle, 100) },
  { id:'pushup_decline', name:'Flexión declinada (pies en una silla)', emoji:'🪑', group:'upper', equipment:['bodyweight'], guia:[6,12],
    muscles:'Pecho superior · hombro · tríceps', view:'De lado, cuerpo entero', ...likeRep('pushup'),
    cues:['Pies sobre una silla estable contra la pared','Manos algo más anchas que los hombros','Cuerpo recto, sin hundir la cadera','Baja la cabeza por delante de las manos'],
    checks:pushChecks() },
  { id:'pushup_archer', name:'Flexión arquero', emoji:'🏹', group:'upper', equipment:['bodyweight'], guia:[4,8], bilateral:true,
    muscles:'Pecho · tríceps · hombro', view:'De frente, desde arriba, cuerpo entero',
    rep:{ measure:lm => { const l = tri(lm, ...ELBOW_L), r = tri(lm, ...ELBOW_R); return l != null && r != null ? Math.min(l, r) : l ?? r; }, effort:'low', effortThresh:100, resetThresh:150 },
    gauges:[{ label:'Codo', get:lm => { const l = tri(lm, ...ELBOW_L), r = tri(lm, ...ELBOW_R); return l != null && r != null ? Math.min(l, r) : l ?? r; }, min:60, max:175 }],
    cues:['Manos muy separadas','Baja sobre un brazo; el otro se estira hacia el lado','Cuerpo recto y cadera quieta','Alterna los lados'],
    checks:pushChecks() },
  { id:'pike_pushup', name:'Flexión en pica (pike)', emoji:'🔺', group:'upper', equipment:['bodyweight'], guia:[6,12],
    muscles:'Hombro · tríceps · trapecio', view:'De lado, cuerpo entero',
    rep:{ measure:elbow, effort:'low', effortThresh:105, resetThresh:150 }, gauges:[{ label:'Codo', get:elbow, min:60, max:175 }, { label:'Cadera', get:hip, min:50, max:180 }],
    cues:['Cadera alta, el cuerpo forma una V invertida','Baja la cabeza entre las manos','Codos hacia atrás, no hacia fuera','Empuja hasta estirar los brazos'],
    checks(lm, c){ const out = [], depth = c.lastRepMin ?? c.repMin, h = hip(lm);
      if(isFinite(depth)) out.push(depth <= 100 ? ok('Buen rango de bajada') : warn('Baja más la cabeza hacia el suelo'));
      if(h != null) out.push(h <= 120 ? ok('Cadera alta') : warn('Sube la cadera: forma una V invertida'));
      return out; } },
  { id:'table_row', name:'Remo invertido bajo una mesa', emoji:'🪵', group:'upper', equipment:['bodyweight'], guia:[8,15],
    muscles:'Dorsal · romboides · bíceps', view:'De lado, cuerpo entero', ...likeRep('row'),
    cues:['Mesa firme que no se vuelque (prueba antes con las manos)','Agarra el borde, rodillas dobladas y pies apoyados','Cuerpo recto de hombros a rodillas','Lleva el pecho al borde y baja controlando'],
    checks(lm, c){ const out = [], top = c.lastRepMin ?? c.repMin, bl = kneeLine(lm);
      if(isFinite(top)) out.push(top <= 85 ? ok('Buen recorrido') : warn('Lleva el pecho más cerca de la mesa'));
      if(bl != null) out.push(bl >= 155 ? ok('Cuerpo recto') : warn('No dejes caer la cadera'));
      return out; } },
];
EXERCISES.push(...BW_UPPER);

// ================= HALTEROFILIA Y CROSSFIT (módulo Crossfitness, IPT) =================
// Derivados olímpicos en el orden de enseñanza del módulo: 2.º tirón (encogimiento con salto) → 3.er tirón (tirón
// alto) → entrada sin descenso (cargada y arrancada colgantes) → primer tirón (cargada desde el suelo); empuje:
// press con impulso → envión de empuje; recepción y movilidad: sentadilla overhead. `technical`: solo nivel avanzado
// (la técnica bajo fatiga es la principal causa de lesión en CrossFit; los principiantes se lesionan más, Larsen 2020).
const OLY_CUES_PULL = ['Barra pegada al cuerpo (el «brush» con el muslo)','Espalda firme, hombros por delante de la barra','Extiende tobillos, rodillas y cadera a la vez'];
const OLY = [
  { id:'jump_shrug', name:'Encogimiento con salto (jump shrug)', emoji:'⬆️', group:'full', equipment:['bar'], guia:[3,5], technical:true,
    muscles:'Cadera · trapecio · gemelos (potencia)', view:'De lado, cuerpo entero',
    rep:{ measure:hip, effort:'high', adaptive:true, minRange:16, joint:'hip', unit:'°' }, gauges:[{ label:'Cadera', get:hip, min:120, max:185 }],
    cues:['Barra colgando sobre las rodillas, brazos estirados', ...OLY_CUES_PULL.slice(1), 'Encoge los hombros con un pequeño salto, sin doblar los codos'] },
  { id:'high_pull', name:'Tirón alto con barra (high pull)', emoji:'🔝', group:'full', equipment:['bar'], guia:[3,5], technical:true,
    muscles:'Cadera · trapecio · hombro (potencia)', view:'De frente, cuerpo entero (de lado el disco tapa las manos)',
    rep:{ measure:elbow, effort:'low', adaptive:true, minRange:40, joint:'elbow', unit:'°' }, gauges:[{ label:'Codo', get:elbow, min:50, max:180 }],
    cues:[...OLY_CUES_PULL, 'Al final, codos altos y hacia fuera: la barra sube a la altura del pecho'] },
  { id:'hang_power_clean', name:'Cargada de potencia colgante (hang power clean)', emoji:'🏋️', group:'full', equipment:['bar'], guia:[2,5], technical:true,
    muscles:'Cadera · piernas · espalda alta (potencia)', view:'De lado, cuerpo entero',
    rep:{ measure:elbow, effort:'low', effortThresh:80, resetThresh:150 }, gauges:[{ label:'Codo', get:elbow, min:20, max:180 }],
    cues:['Empieza con la barra sobre las rodillas', OLY_CUES_PULL[0], 'Extiende la cadera con fuerza y métete bajo la barra', 'Recibe en media sentadilla con los codos rápidos hacia delante (rack)'] },
  { id:'power_clean', name:'Cargada de potencia (power clean)', emoji:'🏋️', group:'full', equipment:['bar'], guia:[2,5], technical:true,
    muscles:'Cadera · piernas · espalda (potencia)', view:'De lado, cuerpo entero',
    rep:{ measure:elbow, effort:'low', effortThresh:80, resetThresh:150 }, gauges:[{ label:'Codo', get:elbow, min:20, max:180 }],
    cues:['Pies bajo la barra, espalda con máxima tensión', 'Primer tirón: sube primero el tronco… no la cadera', ...OLY_CUES_PULL.slice(2), 'Recibe en media sentadilla con los codos altos'] },
  { id:'push_jerk', name:'Envión de empuje (push jerk)', emoji:'⏫', group:'full', equipment:['bar'], guia:[2,5], technical:true,
    muscles:'Hombro · tríceps · piernas (potencia)', view:'De frente o de lado, cuerpo entero',
    rep:{ measure:elbow, effort:'high', effortThresh:155, resetThresh:95 }, gauges:[{ label:'Codo', get:elbow, min:20, max:180 }],
    cues:['Barra en rack sobre los hombros, codos un poco adelantados', 'Flexión corta de rodillas con el tronco vertical', 'Empuja con las piernas y métete bajo la barra con los brazos bloqueados', 'Ponte de pie con la barra arriba y bájala controlando'] },
  { id:'overhead_squat', name:'Sentadilla overhead (barra arriba)', emoji:'🙌', group:'full', equipment:['bar'], guia:[3,6], technical:true,
    muscles:'Cuádriceps · glúteo · hombros · core', view:'De lado, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:110, resetThresh:160 }, gauges:[{ label:'Rodilla', get:knee, min:50, max:180 }],
    cues:['Agarre ancho, brazos bloqueados y barra sobre la nuca', 'Empuja la barra hacia arriba durante toda la bajada', 'Pecho alto y rodillas hacia fuera', 'Empieza con un palo o barra vacía'] },
  { id:'hang_power_snatch', name:'Arrancada de potencia colgante (hang power snatch)', emoji:'🏋️', group:'full', equipment:['bar'], guia:[2,5], technical:true,
    muscles:'Cadera · espalda · hombros (potencia)', view:'De lado, cuerpo entero',
    rep:{ measure:shoulder, effort:'high', effortThresh:140, resetThresh:60 }, gauges:[{ label:'Hombro', get:shoulder, min:10, max:190 }],
    cues:['Agarre ancho (a más estatura, más ancho), barra sobre las rodillas', OLY_CUES_PULL[0], 'Extiende la cadera y tira de la barra cerca del cuerpo', 'Recibe arriba con los brazos bloqueados en media sentadilla'] },
  { id:'hollow_hold', name:'Hollow (posición hueca)', emoji:'🍌', group:'core', type:'hold', holdDefault:30, equipment:['bodyweight'],
    muscles:'Abdomen · core anti-extensión', view:'De lado, tumbado',
    cues:['Boca arriba, lumbar pegada al suelo', 'Despega hombros y piernas: el cuerpo forma un arco', 'Brazos estirados junto a las orejas', 'Si la lumbar se despega, dobla las rodillas'] },
  { id:'box_jump', name:'Salto al cajón', emoji:'📦', group:'full', equipment:['box'], guia:[5,10],
    muscles:'Cuádriceps · glúteo · gemelos (potencia)', view:'De lado, cuerpo entero',
    rep:{ measure:knee, effort:'low', effortThresh:120, resetThresh:160 }, gauges:[{ label:'Rodilla', get:knee, min:60, max:180 }],
    cues:['Cajón estable a una altura que domines', 'Brazos atrás, cadera atrás y salta con fuerza', 'Aterriza suave con todo el pie y rodillas alineadas', 'Baja del cajón paso a paso (no saltando hacia atrás)'] },
];
EXERCISES.push(...OLY);
export const OLY_LADDER = { tiron:['jump_shrug', 'high_pull', 'hang_power_clean', 'power_clean'], empuje:['push_press', 'push_jerk'], arrancada:['overhead_squat', 'hang_power_snatch'] };

// ===== Conteo automático de los ejercicios sin ángulo principal =====
// joint: articulación para el clasificador de movimiento ('body' = no comparar). unit: unidad del ROM.
// Validado con los vídeos 3D: tools/rep-bench (MediaPipe sobre el maniquí, ver LEEME).
const ad = (measure, effort, minRange, joint, unit = '°') => ({ rep:{ measure, effort, adaptive:true, minRange, joint, unit }, gauges:[] });
const AUTO_REP = {
  encogimientos_hexagonal:  ad(MEASURE.shrug, 'low', 0.06, 'body', ''),
  encogimientos_polea:      ad(MEASURE.shrug, 'low', 0.06, 'body', ''),
  russian_twists_disco:     ad(MEASURE.twist, 'high', 0.25, 'body', ''),
  landmine_rotation:        ad(MEASURE.twist, 'high', 0.3, 'body', ''),
  side_bends:               ad(MEASURE.sideLean, 'high', 0.1, 'body', ''),
  aperturas_maquina:        ad(MEASURE.handSpread, 'low', 0.35, 'shoulder', ''),
  cruce_poleas:             ad(MEASURE.handSpread, 'low', 0.35, 'shoulder', ''),
  burpee:                   ad(MEASURE.trunkTilt, 'high', 45, 'body'),
  skater:                   ad(MEASURE.kneeMin, 'low', 25, 'knee'),            // cada aterrizaje flexiona una rodilla
  db_snatch:                ad(MEASURE.handLift, 'high', 0.8, 'shoulder', ''),
  db_clean_press:           ad(MEASURE.handLift, 'high', 0.8, 'shoulder', ''),
  renegade_row:             ad(MEASURE.elbowMin, 'low', 35, 'elbow'),
  pullover_polea_rodillas:  ad(MEASURE.shoulder, 'low', 40, 'shoulder'),
  pullover_unilateral_polea:ad(MEASURE.shoulder1, 'low', 40, 'shoulder'),
  triceps_katana:           ad(MEASURE.elbow1, 'high', 35, 'elbow'),
  curl_muneca:              ad(MEASURE.wrist, 'high', 15, 'body'),
  extension_muneca:         ad(MEASURE.wrist, 'high', 15, 'body'),
  patada_gluteo_polea:      ad(MEASURE.hipMax, 'high', 30, 'hip'),
  patada_lateral_polea:     ad(MEASURE.footSpread, 'high', 0.15, 'body', ''),
  abduccion_maquina:        ad(MEASURE.kneeSpread, 'high', 0.12, 'body', ''),
  aduccion_maquina:         ad(MEASURE.kneeSpread, 'low', 0.12, 'body', ''),
  talones_prensa:           ad(MEASURE.ankle, 'high', 12, 'body'),
  talones_sentado_maquina:  ad(MEASURE.ankle, 'high', 12, 'body'),
  crunch_polea:             ad(hip, 'low', 20, 'hip'),
  rueda_abdominal:          ad(hip, 'high', 35, 'hip'),
};
for(const e of EXERCISES){ const a = AUTO_REP[e.id]; if(a && e.rep === NOREP) Object.assign(e, a); }
// Rodillas arriba y marcha: cada paso cuenta; se mide la altura de la rodilla (ver MEASURE.kneeLift)
for(const id of ['high_knees', 'marching']){ const e = EXERCISES.find(x => x.id === id); if(e) Object.assign(e, ad(MEASURE.kneeLift, 'high', 0.15, 'hip', '')); }
// A un brazo: mismo umbral que su versión a dos brazos, pero midiendo el brazo que trabaja
const ONE_ARM = { elbow:['remo_una_mano', 'curl_concentrado', 'landmine_meadows_row', 'remo_alto_unilateral_polea', 'jalon_unilateral_maquina',
  'jalon_unilateral_rodilla', 'remo_unilateral_rodilla_polea', 'triceps_polea_unilateral', 'extension_unilateral_mancuerna', 'curl_predicador_unilateral'],
  shoulder:['pullover_unilateral_polea'] };
for(const [j, ids] of Object.entries(ONE_ARM)) for(const id of ids){
  const e = EXERCISES.find(x => x.id === id); if(!e || !e.rep) continue;
  const m = j === 'elbow' ? activeSide(ELBOW_L, ELBOW_R) : activeSide(SHLDR_L, SHLDR_R);
  e.rep = { ...e.rep, measure:m };            // copia: likeRep comparte el objeto con el ejercicio a dos brazos
  e.oneSide = true;
  // De lado, el brazo del fondo queda tapado por el cuerpo: la cámara debe ver el que trabaja
  if(/lado/i.test(e.view || '') && !/hacia la cámara/.test(e.view)) e.view += ', con el brazo que trabaja hacia la cámara';
}
// Clasificación de los ejercicios de la guía (aplicada más abajo, cuando existen los catálogos):
// m: grupos de rotación (M), pat: [patrón, escalón], iso: aislamiento, contra: lesiones (generator.js)
const IPT_META = {
  // halterofilia y CrossFit (sin patrón: no sustituyen a los básicos; entran por la potencia o a mano)
  jump_shrug:{ contra:['lumbar','cuello'] }, high_pull:{ contra:['hombro','lumbar','cuello'] },
  hang_power_clean:{ contra:['muneca','codo','hombro','lumbar'] }, power_clean:{ contra:['muneca','codo','hombro','lumbar','espalda'] },
  push_jerk:{ contra:['hombro','codo','muneca','lumbar'] }, overhead_squat:{ contra:['hombro','lumbar','rodilla'] },
  hang_power_snatch:{ contra:['hombro','muneca','lumbar'] }, hollow_hold:{ m:['core'], contra:['lumbar'] }, box_jump:{ contra:['rodilla','tobillo'] },
  // tren superior con peso corporal
  pushup_knees:{ m:['chest','push'], pat:['hpush',1], contra:['muneca'] },
  pushup_diamond:{ m:['triceps','push','chest'], pat:['hpush',3], contra:['muneca','codo','hombro'] },
  pushup_decline:{ m:['chest','push'], pat:['hpush',3], contra:['muneca','hombro'] },
  pushup_archer:{ m:['chest','push'], pat:['hpush',5], contra:['muneca','hombro'] },
  pike_pushup:{ m:['shoulder','push'], pat:['vpush',2], contra:['hombro','muneca','cuello'] },
  table_row:{ m:['back','pull'], pat:['hpull',2] },
  press_inclinado_mancuernas:{ m:['chest','push'], pat:['hpush',3] },
  press_inclinado_maquina:{ m:['chest','push'], pat:['hpush',2] },
  press_declinado_maquina:{ m:['chest','push'], pat:['hpush',2] },
  fondos_paralelas:{ m:['chest','push','triceps'], pat:['hpush',5], contra:['hombro','codo','muneca'] },
  fondos_maquina:{ m:['triceps','push'], contra:['hombro','codo'] },
  jalon_neutro:{ m:['back','pull'], pat:['vpull',1] },
  remo_alto_unilateral_polea:{ m:['back','pull'], pat:['vpull',2] },
  jalon_unilateral_maquina:{ m:['back','pull'], pat:['vpull',2] },
  jalon_unilateral_rodilla:{ m:['back','pull'], pat:['vpull',2] },
  pullover_polea_rodillas:{ m:['back'], iso:true },
  pullover_unilateral_polea:{ m:['back'], iso:true },
  remo_unilateral_rodilla_polea:{ m:['back','pull'], pat:['hpull',2] },
  encogimientos_polea:{ m:['back'], iso:true },
  jalon_maquina:{ m:['back','pull'], pat:['vpull',1] },
  remo_polea_prono:{ m:['back','pull'], pat:['hpull',1] },
  remo_barra_prono:{ m:['back','pull'], pat:['hpull',4], contra:['espalda','lumbar'] },
  remo_smith:{ m:['back','pull'], pat:['hpull',3], contra:['lumbar'] },
  remo_invertido:{ m:['back','pull'], pat:['hpull',2] },
  triceps_polea_unilateral:{ m:['triceps'], iso:true },
  triceps_katana:{ m:['triceps'], iso:true, contra:['codo'] },
  extension_unilateral_mancuerna:{ m:['triceps'], iso:true, contra:['codo','hombro'] },
  press_frances_mancuernas:{ m:['triceps'], iso:true, contra:['codo'] },
  press_frances_barra:{ m:['triceps'], iso:true, contra:['codo'] },
  press_jm:{ m:['triceps','push'], contra:['codo','hombro'] },
  curl_barra_z:{ m:['biceps'], iso:true },
  curl_inclinado:{ m:['biceps'], iso:true },
  curl_predicador:{ m:['biceps'], iso:true, contra:['codo'] },
  curl_predicador_unilateral:{ m:['biceps'], iso:true, contra:['codo'] },
  curl_bayesian:{ m:['biceps'], iso:true },
  press_militar_barra:{ m:['shoulder','push'], pat:['vpush',4], contra:['hombro'] },
  press_hombro_maquina:{ m:['shoulder','push'], pat:['vpush',1], contra:['hombro'] },
  press_militar_smith:{ m:['shoulder','push'], pat:['vpush',2], contra:['hombro'] },
  landmine_press_rodillas:{ m:['shoulder','push'], pat:['vpush',2] },
  elevacion_lateral_apoyado:{ m:['shoulder'], iso:true },
  elevacion_lateral_sentado:{ m:['shoulder'], iso:true },
  pajaros_polea:{ m:['shoulder'], iso:true },
  pajaros_maquina:{ m:['shoulder'], iso:true },
  curl_muneca:{ iso:true, contra:['muneca'] },
  extension_muneca:{ iso:true, contra:['muneca'] },
  sentadilla_hack:{ m:['knee'], pat:['squat',4], contra:['rodilla'] },
  sentadilla_pendular:{ m:['knee'], pat:['squat',4], contra:['rodilla'] },
  sissy_squat:{ m:['knee'], iso:true, contra:['rodilla'] },
  curl_femoral_sentado:{ m:['hinge'], iso:true },
  hip_thrust_smith:{ m:['hinge'], pat:['hinge',2] },
  hiperextension_gluteo:{ m:['hinge'], pat:['hinge',2], contra:['lumbar'] },
  bulgara_smith:{ m:['knee'], pat:['lunge',3], contra:['rodilla','cadera'] },
  patada_gluteo_polea:{ m:['hinge'], iso:true },
  patada_lateral_polea:{ iso:true },
  abduccion_maquina:{ iso:true },
  aduccion_maquina:{ iso:true },
  talones_prensa:{ iso:true },
  talones_sentado_maquina:{ iso:true },
  talones_smith:{ iso:true },
  crunch_polea:{ m:['core'], iso:true, contra:['cuello'] },
  elevacion_rodillas:{ m:['core'] },
  rueda_abdominal:{ m:['core'], contra:['lumbar','muneca'] },
  hiperextension:{ m:['hinge'], iso:true, contra:['lumbar','espalda'] },
};
// Contraindicaciones por lesión de los ejercicios de la guía (se suman a las de generator.js)
export const IPT_CONTRA = {};
for(const [id, m] of Object.entries(IPT_META)) (m.contra || []).forEach(k => (IPT_CONTRA[k] ||= []).push(id));
// Repeticiones sugeridas por la guía para ejercicios que ya estaban en el catálogo.
// (Omitidos a propósito: cruce de poleas y extensión de rodilla, que la guía pone a 3-8.)
const GUIA_REPS = {
  bench:[3,8], press_banca_inclinado:[3,8], press_banca_declinado:[3,8], press_mancuernas:[6,10], press_banca_smith:[8,15],
  press_pecho_maquina:[8,15], aperturas_maquina:[12,20], pushup:[6,10], jalon_pecho:[8,15], remo_soporte_pecho:[8,15],
  remo_polea_baja:[6,10], landmine_row:[6,10], landmine_meadows_row:[6,10], remo_una_mano:[6,10], pullup:[6,10],
  triceps_polea:[8,15], dip:[8,15], curl_alterno_mancuernas:[8,15], curl_polea:[8,15], curl_arana:[8,15],
  press_hombros_sentado:[8,15], elevacion_lateral_polea:[8,15], lateral:[12,20], front_squat:[3,8], sentadilla_trasera:[3,8],
  sentadilla_copa:[8,15], lunge:[8,15], rdl:[6,10], curl_femoral:[12,20], peso_muerto_convencional:[3,8], prensa_piernas:[8,15],
  crunch:[8,15], leg_raise:[8,15], pallof_press:[8,15],
};
for(const [id, r] of Object.entries(GUIA_REPS)){ const e = EXERCISES.find(x => x.id === id); if(e && !e.guia) e.guia = r; }

// --- Equipo combinado (revisión v96 de los 230 ejercicios): lo que necesita a la vez cada ejercicio ---
// bench = banco · rack = rack de sentadillas · pullup = barra de dominadas · hexbar = barra hexagonal
const GEAR_FIX = {
  bench:['bar+bench', 'dumbbell+bench'], press_jm:['bar+bench'], press_banca_cerrado:['bar+bench'], press_banca_declinado:['bar+bench'],
  press_banca_inclinado:['bar+bench'], press_frances_barra:['bar+bench'], curl_predicador:['bar+bench'],
  sentadilla_trasera:['bar+rack'], front_squat:['bar+rack', 'dumbbell'], overhead_squat:['bar+rack'], buenos_dias:['bar+rack'],
  press_militar_barra:['bar+rack+bench'], remo_invertido:['bar+rack', 'smith'],
  press_mancuernas:['dumbbell+bench'], press_inclinado_mancuernas:['dumbbell+bench'], aperturas_mancuernas:['dumbbell+bench'],
  pullover_mancuerna:['dumbbell+bench'], press_hombros_sentado:['dumbbell+bench'], elevacion_lateral_apoyado:['dumbbell+bench'],
  remo_soporte_pecho:['dumbbell+bench'], curl_inclinado:['dumbbell+bench'], curl_arana:['dumbbell+bench'], curl_predicador_unilateral:['dumbbell+bench'],
  hip_thrust:['bodyweight', 'dumbbell', 'bar+bench'], patada_gluteo_polea:['cable+bench'],
  hip_thrust_smith:['smith+bench'], press_banca_smith:['smith+bench'], press_militar_smith:['smith+bench'],
  pullup:['pullup'], elevacion_rodillas:['pullup', 'dip'], scap_dips:['dip', 'bodyweight'], dip:['bodyweight'],
  peso_muerto_hexagonal:['hexbar'], remo_barra_hexagonal:['hexbar'], encogimientos_hexagonal:['hexbar', 'bar', 'dumbbell'],
  paseo_granjero:['dumbbell', 'hexbar'], single_leg_press:['leg_press'],
};
for(const [id, alts] of Object.entries(GEAR_FIX)){ const e = EXERCISES.find(x => x.id === id); if(e) e.equipment = alts; }

// --- Grupo muscular, categoría, atributos y enlace de vídeo por ejercicio ---
const GROUP_MAP = {
  squat:'lower', pushup:'upper', lunge:'lower', plank:'core', curl:'upper',
  ohp:'upper', row:'upper', rdl:'lower', swing:'full', facepull:'upper',
  lateral:'upper', pullup:'upper', dip:'upper', bench:'upper',
};
const A_EXPLOSIVE = new Set(['swing','kb_swing_end','jump_squat','thruster','push_press','bulgarian_jump',
  'burpee','jumping_jacks','high_knees','skater','jump_rope','db_snatch','db_clean_press',
  'jump_shrug','high_pull','hang_power_clean','power_clean','push_jerk','hang_power_snatch','box_jump']);
const A_CARDIO    = new Set(['mountain_climber','bicycle','marching','jump_squat','thruster','caminadora','bici_estatica','eliptica','remo_ergometro',
  'burpee','jumping_jacks','high_knees','skater','jump_rope','shadow_boxing','bear_crawl','box_jump']);
const A_ISOLATION = new Set(['curl','lateral','triceps_ext','facepull','upright_row',
  'aperturas_mancuernas','pullover_mancuerna','encogimientos_hexagonal','elevaciones_frontales','pajaros',
  'extension_tras_nuca','patada_triceps','curl_alterno_mancuernas','curl_martillo','curl_arana','curl_concentrado',
  'crunch_peso','russian_twists_disco','side_bends',
  'aperturas_maquina','extension_cuadriceps','curl_femoral','triceps_polea','curl_polea','face_pull_polea','elevacion_lateral_polea','cruce_poleas']);
const A_COMPOUND  = new Set(['sentadilla_sumo','landmine_rdl','landmine_meadows_row','landmine_chest_press','squat','lunge','rdl','bulgarian','glute_bridge','pushup','ohp','row','pullup','dip','bench','thruster','push_press','chair_squat','wall_pushup','jump_squat',
  'sentadilla_trasera','buenos_dias','peso_muerto_convencional','peso_muerto_hexagonal','sentadilla_copa','step_ups_peso','paseo_granjero',
  'press_banca_inclinado','press_banca_declinado','press_banca_cerrado','press_mancuernas',
  'remo_pendlay','remo_barra_hexagonal','remo_una_mano','remo_soporte_pecho','press_hombros_sentado',
  'press_pecho_maquina','jalon_pecho','remo_polea_baja','prensa_piernas','sentadilla_smith','press_banca_smith','pull_through_polea',
  // revisión del catálogo: multiarticulares que no estaban marcados
  'deep_squat','front_squat','hip_thrust','trx_row','trx_squat','single_leg_dl','single_leg_press','kb_swing_end','bulgarian_end','swing',
  'burpee','db_snatch','db_clean_press','renegade_row',
  'landmine_press','landmine_squat','landmine_row','landmine_thruster','landmine_reverse_lunge',
  'jump_shrug','high_pull','hang_power_clean','power_clean','push_jerk','overhead_squat','hang_power_snatch','box_jump']);
// Ejercicios unilaterales: se ejecutan y cuentan por cada lado (izquierdo y derecho).
for(const [id, m] of Object.entries(IPT_META)) (m.iso ? A_ISOLATION : A_COMPOUND).add(id);
const A_BILATERAL = new Set([
  'lunge','bulgarian','seated_knee','side_plank',
  'hamstring','quad','hip_flexor','calf','lat_side','glute_fig4','thoracic_rot','neck',
]);
EXERCISES.forEach(e=>{
  e.group = e.group || GROUP_MAP[e.id] || 'full';
  e.category = e.category || 'fuerza';
  e.weighted = ['dumbbell','bar','hexbar','landmine','machine','gym_machine','cable','smith','leg_press','hyper','pullup','dip'].some(k=>loadTags(e).includes(k));  // admite registrar peso (dominadas y fondos: lastre)
  e.lowImpact = !!e.lowImpact;
  e.explosive = A_EXPLOSIVE.has(e.id);
  e.cardio    = A_CARDIO.has(e.id);
  e.isolation = A_ISOLATION.has(e.id);
  e.compound  = A_COMPOUND.has(e.id);
  e.prehab    = e.category==='prevencion';
  if(e.bilateral===undefined) e.bilateral = A_BILATERAL.has(e.id);   // los prehab ya traen su flag
  e.youtube_id = e.youtube_id || null;   // id de vídeo real (si existe → embed); si no, se usa la búsqueda
  e.yt = 'https://www.youtube.com/results?search_query='+encodeURIComponent('técnica '+e.name+' ejercicio en casa');
});

// ---- Revisión del catálogo: método(s) de entrenamiento de cada ejercicio ----
//  fuerza: series y repeticiones con carga o peso corporal.
//  funcional: patrones globales (sentadilla, bisagra, zancada, empuje, tracción, acarreo,
//             core anti-movimiento) con peso libre o corporal; fuera máquinas guiadas y aislamiento.
//  wod: apto para AMRAP, EMOM, rondas por tiempo e intervalos (técnica sencilla, ritmo alto,
//       sin barra pesada ni banco). cardio · movilidad · activacion · estiramiento · prevencion.
const NOT_WOD = new Set(['sentadilla_trasera','buenos_dias','peso_muerto_convencional','peso_muerto_hexagonal','front_squat','deep_squat',
  'bench','press_banca_inclinado','press_banca_declinado','press_banca_cerrado','press_mancuernas','press_hombros_sentado',
  'remo_pendlay','remo_barra_hexagonal','remo_soporte_pecho','hip_thrust','single_leg_press','pullup','dip','nordic_curl',
  'paseo_granjero','glute_bridge','bulgarian_jump','scap_dips','remo_barra_prono','press_militar_barra','press_jm','press_inclinado_mancuernas','fondos_paralelas','hiperextension','hiperextension_gluteo','rueda_abdominal','elevacion_rodillas',
  // olímpicos: técnica exigente, no se eligen solos para un WOD (la fatiga degrada la técnica)
  'jump_shrug','high_pull','hang_power_clean','power_clean','push_jerk','overhead_squat','hang_power_snatch']);
const WOD_EXTRA = new Set(['plank_dynamic','sit_up','crunch','bicycle','mountain_climber','marching','jump_rope','shadow_boxing','bear_crawl']);
const FUNC_CORE = new Set(['hollow_hold','plank','plank_static','plank_dynamic','dead_bug','pallof_press','bird_dog','bird_dog_adv','side_plank',
  'side_plank_rotation','mountain_climber','bear_crawl','renegade_row','superman','paseo_granjero','landmine_rotation']);
const MACHINE_ONLY = e => loadTags(e).every(k=>['machine','gym_machine','cable','smith','leg_press','treadmill','bike','elliptical','rower'].includes(k));
// Variantes repetidas del mismo ejercicio: se conservan (planes ya publicados) pero no se eligen.
const DUPLICATES = { bulgarian_end:'bulgarian', kb_swing_end:'swing' };
export const METHOD_LABEL = { fuerza:'Fuerza', funcional:'Funcional', wod:'WOD', cardio:'Cardio', movilidad:'Movilidad',
  activacion:'Activación', estiramiento:'Estiramiento', prevencion:'Prevención' };
EXERCISES.forEach(e=>{
  e.dup = DUPLICATES[e.id] || null;
  const m = [];
  if(e.category==='movilidad') m.push('movilidad');
  else if(e.category==='activacion') m.push('activacion');
  else if(e.group==='stretch') m.push('estiramiento');
  else if(e.group==='prevencion') m.push('prevencion');
  else if(e.group==='cardio') m.push('cardio','wod');
  else{
    if(!(e.cardio && !e.compound && e.group!=='core')) m.push('fuerza');
    if(!MACHINE_ONLY(e) && !e.isolation && (e.compound || e.explosive || e.cardio || e.bilateral || FUNC_CORE.has(e.id))) m.push('funcional');
    if(!MACHINE_ONLY(e) && !NOT_WOD.has(e.id) && ((e.type!=='hold' && (e.compound || e.cardio || e.explosive)) || WOD_EXTRA.has(e.id))) m.push('wod');
    if(e.cardio) m.push('cardio');
  }
  e.methods = e.steadyOnly ? ['cardio'] : m;
});
export const hasMethod = (e, m) => !!(e && e.methods && e.methods.includes(m));

// Escalado por nivel de dificultad (Fase 2)
export function levelReps(base, level){
  const m = level==='principiante' ? 0.8 : level==='avanzado' ? 1.3 : 1;
  return Math.max(5, Math.round((base||10)*m));
}
export function levelSets(baseSets, level){
  return Math.max(2, (baseSets||3) + (level==='avanzado'?1:0) - (level==='principiante'?1:0));
}

export const GROUPS = {
  all:    {label:'Todos',          ic:'🗂️'},
  full:   {label:'Full body',      ic:'🔥'},
  upper:  {label:'Tren superior',  ic:'💪'},
  lower:  {label:'Tren inferior',  ic:'🦵'},
  core:   {label:'Core',           ic:'🎯'},
  prevencion:{label:'Prevención',  ic:'🛡️'},
  stretch:{label:'Estiramiento',   ic:'🧘'},
};

// Zonas de volumen (series efectivas por grupo muscular / semana). Sustituyen a los
// antiguos objetivos por rango de repeticiones (fuerza/hipertrofia/resistencia…):
// el estímulo lo determinan las series efectivas (cerca del fallo, técnica estricta),
// la frecuencia y la progresión de cargas, no el rango de reps elegido.
// MRV (>20 series) no se ofrece: es zona de riesgo de estancamiento.
const GOAL_COMMON = {
  rest:120, reps:[8,12], tempo:'1-0-1', bias:'balanced', setsDelta:0, exDelta:0,
  load:'Series efectivas: RIR 2-3 en básicos, 1-2 en accesorios, 0-1 en aislamiento',
};
export const TRAIN_GOALS = {
  mantenimiento:{ ...GOAL_COMMON, label:'Mantenimiento (MV)', weekly:4,  setsPerEx:2,
    info:'~4 series efectivas por grupo muscular a la semana. Conserva lo ganado con poco tiempo o para grupos secundarios.' },
  base:         { ...GOAL_COMMON, label:'Base (MEV)',         weekly:6,  setsPerEx:2,
    info:'~6 series efectivas por grupo/semana. Punto de partida para principiantes o ejercicios nuevos.' },
  progreso:     { ...GOAL_COMMON, label:'Progreso (MAV)',     weekly:10, setsPerEx:3,
    info:'8-12 series efectivas por grupo/semana: la zona más eficiente para ganar músculo y fuerza.' },
};
// Ids de objetivos antiguos (perfiles y planes guardados) → zona de volumen equivalente
const LEGACY_GOALS = { general:'base', resistencia:'base', perdida_grasa:'base',
  hipertrofia:'progreso', fuerza:'progreso', potencia:'progreso' };
export const DEFAULT_GOAL = 'progreso';
export function resolveGoalId(id){
  if(TRAIN_GOALS[id]) return id;
  return LEGACY_GOALS[id] || DEFAULT_GOAL;
}
export function getGoal(id){ return TRAIN_GOALS[resolveGoalId(id)]; }

// Prescripción por TIPO de ejercicio (no por objetivo): básicos con menos reps y RIR
// más alto, aislamiento con más reps cerca del fallo. Descanso completo (≥2 min) en
// series efectivas pesadas; 60-90 s en ejercicios sencillos (estrés metabólico).
export function exerciseDosing(ex, level){
  const d = ex.isolation ? { cat:'Aislamiento', reps:[12,20], rir:'0-1', rest:75 }
    : (ex.type!=='hold' && ex.compound && ex.weighted && loadTags(ex).some(k => k === 'bar' || k === 'hexbar') && !loadTags(ex).includes('bodyweight'))
      ? { cat:'Básico', reps:[6,8], rir:'2-3', rest:150 }
      : { cat:'Accesorio', reps:[8,15], rir:'1-2', rest:120 };
  // Rango de la guía IPT 2026 si el ejercicio lo trae; los principiantes no bajan de 8 repeticiones
  if(ex.guia){
    let [lo, hi] = ex.guia;
    if(level === 'principiante' && lo < 8){ lo = 8; hi = Math.max(hi, 12); }
    // Fuera de los bloques de fuerza máxima (que fijan sus 3-6 en blockDose), nunca por debajo de 6 repeticiones
    if(lo < 6){ lo = 6; hi = Math.max(hi, lo + 2); }
    d.reps = [lo, hi];
  }
  return d;
}

function matchGroup(e, group){
  if(group==='all')    return true;
  if(group==='full')   return e.group!=='stretch' && e.group!=='prevencion';  // full body = fuerza; prevención es su propia sesión
  if(group==='upper')  return e.group==='upper' || e.group==='core';
  if(group==='lower')  return e.group==='lower';
  if(group==='core')   return e.group==='core';
  if(group==='prevencion')return e.group==='prevencion';
  if(group==='stretch')return e.group==='stretch';
  return true;
}

// Ejercicios disponibles para un grupo + equipamiento
export function exercisesForGroup(group, equip){
  return EXERCISES.filter(e => !e.dup && usableWith(e, equip) && matchGroup(e, group));
}

// Sugerencia de rutina equilibrada para el día
export function suggestRoutine(group, equip){
  const pool = EXERCISES.filter(e => usableWith(e, equip));
  const g = key => pool.filter(e=>e.group===key);
  const push = pool.filter(e=>['pushup','ohp','lateral','dip','bench'].includes(e.id));
  const pull = pool.filter(e=>['row','facepull','pullup','curl'].includes(e.id));
  const interleave = (a,b,max)=>{ const r=[]; let i=0,j=0;
    while(r.length<max && (i<a.length||j<b.length)){ if(i<a.length)r.push(a[i++]); if(r.length<max&&j<b.length)r.push(b[j++]); }
    return r; };
  let list;
  if(group==='lower')       list=[...g('lower'), ...g('core')].slice(0,5);
  else if(group==='core')   list=[...g('core'), ...g('lower')].slice(0,5);
  else if(group==='upper')  list=[...interleave(push,pull,5), ...g('core')].slice(0,6);
  else if(group==='stretch')list=g('stretch').slice(0,8);
  else /* full / all */     list=[...g('lower').slice(0,2), ...interleave(push,pull,3), ...g('core').slice(0,1)];
  return [...new Map(list.map(e=>[e.id,e])).values()]; // dedupe manteniendo el orden
}

export function getExercise(id){ return EXERCISES.find(e=>e.id===id); }
// Variante de un mismo ejercicio (nombre sin el implemento): «Hip thrust» y «Hip thrust en multipower» son el mismo.
// Solo cuenta si quedan 2 palabras o más (así «Press con mancuernas» no choca con otros press).
export function variantKey(idOrEx){
  const e = typeof idOrEx === 'string' ? getExercise(idOrEx) : idOrEx; if(!e) return '';
  const k = e.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)/g, ' ').split(/ (?:en|con) /)[0].replace(/\s+/g, ' ').trim();
  return k.split(' ').length >= 2 ? k : e.id;
}

// ===== Estructura de la sesión: la fuerza es la prioridad =====
// Bloques de fuerza en circuito de 3 ejercicios: 20 s entre estaciones y descanso de 90-120 s entre vueltas
// (ACSM 2009: 1-2 min en la zona de 6-12 repeticiones; Singer 2024: ventaja pequeña por encima de 60 s y
// sin diferencias más allá de 90 s). Las fases de apoyo tienen un tope para que la fuerza ocupe el resto:
// calentamiento ~10 % (ACSM 5-10 min; en fuerza, lo más útil es el calentamiento específico: una serie de
// aproximación ligera del primer ejercicio), flexibilidad ~10 %, cardio final corto.
// Excepción aprobada por el coach: en los bloques de fuerza máxima (deportistas y modo fuerza) los básicos con carga
// descansan 2-3 min (ACSM/Ratamess 2009: 2-3 min o más con cargas altas); el paso lo indica con `restMax` (≤ 180 s).
export const BLOCK_SIZE = 3, INTRA_REST = 20, REST_MIN = 90, REST_MAX = 120, REST_HEAVY = 180;
// Duraciones de sesión disponibles (minutos)
export const SESSION_MINUTES = [30, 45, 60, 75, 90];
export const nearestMinutes = m => SESSION_MINUTES.reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a, 45);
// Metodología de la parte principal: cuántos ejercicios van seguidos antes del descanso completo.
//  rectas: todas las series de un ejercicio con su descanso y después el siguiente (máximo descanso; más tiempo)
//  superserie: dos ejercicios alternos (A1-A2), idealmente de músculos distintos, con 20 s entre ellos
//  circuito: bloques de 3 (A-B-C) con 20 s entre estaciones (lo más eficiente en tiempo)
// Rendimiento: alternar músculos distintos mantiene las repeticiones y ahorra tiempo (Robbins 2010; Weakley 2017).
export const METHODS = {
  rectas:     { label: 'Series rectas', size: 1, info: 'Todas las series de un ejercicio con su descanso; después, el siguiente.' },
  superserie: { label: 'Superseries', size: 2, info: 'Dos ejercicios alternos (A1-A2) con 20 s entre ellos y el descanso completo tras cada vuelta.' },
  circuito:   { label: 'Circuito de 3', size: 3, info: 'Tres ejercicios seguidos (A-B-C) con 20 s entre estaciones y el descanso completo tras cada vuelta.' },
  clase:      { label: 'Clase funcional / cross training', size: 3, info: 'Calentamiento con activación neuromuscular, técnica de un patrón (EMOM), WOD, core y vuelta a la calma.' },
};
export const blockSizeOf = method => (METHODS[method] || METHODS.circuito).size;
// Segundos de trabajo de una serie (≈ 3,2 s por repetición; los unilaterales, por lado)
export const workOf = (mode, reps, secs, sides = 1) => (mode === 'hold' ? secs : Math.round(reps * 3.2)) * sides + (sides > 1 ? 8 : 0);
export const clampRest = (r, max) => Math.max(REST_MIN, Math.min(Math.min(REST_HEAVY, max || REST_MAX), r || REST_MIN));
// Carga para unas repeticiones dejando `rir` en reserva a partir del 1RM (Epley invertida), redondeada a 2,5 kg
export const loadFor = (oneRm, reps, rir = 2) => oneRm ? Math.round(oneRm / (1 + (reps + rir) / 30) / 2.5) * 2.5 : null;
// Tiempo real de los ejercicios principales ejecutados por bloques del tamaño de la metodología (como los hace la
// app): en cada vuelta se hace una serie de cada ejercicio que aún tenga series; descanso completo tras la vuelta
export function mainSeconds(mainSteps, wk = workOf, size = BLOCK_SIZE){
  let t = 0;
  for(let i = 0; i < mainSteps.length; i += size){
    const b = mainSteps.slice(i, i + size), rounds = Math.max(...b.map(s => s.sets || 1)), R = Math.max(...b.map(s => s.rest || REST_MIN));
    for(let r = 1; r <= rounds; r++){
      const on = b.filter(s => (s.sets || 1) >= r);
      t += on.reduce((a, s) => a + wk(s.mode, s.reps, s.secs, s.sides), 0) + INTRA_REST * (on.length - 1) + R;
    }
    t += 20;
  }
  return t;
}

// ===== Flexibilidad al final de la sesión: estirar lo que se ha trabajado =====
// Qué dice la evidencia (fuentes en js/ficha.js, REFS):
//  · NO: estirar después de entrenar no reduce las agujetas de forma relevante (Cochrane, Herbert 2011), no
//    previene lesiones (Lauersen 2014; Behm 2016) y la vuelta a la calma no acelera la recuperación
//    (Van Hooren y Peake 2018). No se presenta como «recuperación».
//  · SÍ: con práctica regular aumenta el rango de movimiento (Konrad 2024, 77 estudios). El ACSM recomienda
//    estirar cada grupo músculo-tendinoso principal ≥2-3 días/semana, 10-30 s por estiramiento (30-60 s en
//    mayores de 65), unos 60 s por ejercicio; es más eficaz con el músculo caliente (al final de la sesión).
//    Aquí: 20 s por lado (30 s en mayores) para un bloque corto; la ficha propone repetirlo en casa.
// Por eso el bloque elige los estiramientos que cubren TODOS los grupos trabajados en la sesión (el mínimo
// número de estiramientos, prefiriendo los que estiran varios grupos a la vez).
export const REGION_LABEL = { pecho:'pecho', hombro_ant:'hombro (delante)', hombro_post:'hombro (detrás)', dorsal:'dorsal',
  trapecio:'trapecio', triceps:'tríceps', biceps:'bíceps', antebrazo:'antebrazo', abdomen:'abdomen', espalda_baja:'zona lumbar',
  gluteo:'glúteo', flexor_cadera:'flexores de cadera', cuadriceps:'cuádriceps', isquios:'isquiosurales', aductores:'aductores', gemelos:'gemelos' };
export const STRETCH_TARGETS = {
  chest_open:['pecho','hombro_ant','biceps'], triceps_stretch:['triceps','dorsal'], shoulder_cross:['hombro_post','trapecio'],
  lat_side:['dorsal','abdomen'], child_pose:['dorsal','espalda_baja'], forearm_stretch:['antebrazo','biceps'], neck:['trapecio'],
  cobra:['abdomen'], forward_fold:['isquios','espalda_baja','gemelos'], hamstring:['isquios'], quad:['cuadriceps','flexor_cadera'],
  hip_flexor:['flexor_cadera','cuadriceps'], glute_fig4:['gluteo'], adductor_stretch:['aductores'], calf:['gemelos'],
};
const strip = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const REGION_WORDS = [
  [/pecho|pectoral/, ['pecho']], [/tricep/, ['triceps']], [/bicep|braquial/, ['biceps']], [/antebrazo|muneca|agarre/, ['antebrazo']],
  [/posterior|romboide|manguito|rotador|escapul/, ['hombro_post']], [/hombro|deltoide/, ['hombro_ant']], [/dorsal|espalda|redondo/, ['dorsal']],
  [/trapecio/, ['trapecio']], [/lumbar|erector/, ['espalda_baja']], [/abdom|core|oblicuo/, ['abdomen']], [/gluteo/, ['gluteo']],
  [/cuadricep/, ['cuadriceps']], [/isquio|femoral/, ['isquios']], [/aductor/, ['aductores']], [/gemelo|soleo|pantorrilla/, ['gemelos']],
  [/flexor(es)? de cadera|psoas/, ['flexor_cadera']], [/cadena posterior/, ['isquios', 'gluteo', 'espalda_baja']],
  [/tren inferior|piernas?\b/, ['cuadriceps', 'gluteo', 'isquios']],
];
// Grupos por patrón de movimiento, por si la descripción de músculos se queda corta
const PATTERN_REGIONS = { squat:['cuadriceps','gluteo','aductores'], lunge:['cuadriceps','gluteo','flexor_cadera'], hinge:['isquios','gluteo','espalda_baja'],
  hpush:['pecho','hombro_ant','triceps'], vpush:['hombro_ant','triceps','trapecio'], hpull:['dorsal','hombro_post','biceps'], vpull:['dorsal','biceps','antebrazo'] };
export function regionsOf(ex){
  // Músculos principales: los 3 primeros de la descripción («Cuádriceps · glúteo · core»); el agarre no cuenta
  const out = new Set(), m = strip(ex.muscles).split(/[·,]/).slice(0, 3).filter(t => !/agarre/.test(t)).join(' · ');
  for(const [rx, rs] of REGION_WORDS) if(rx.test(m)) rs.forEach(r => out.add(r));
  const pat = PAT_OF[ex.id] && PAT_OF[ex.id].pat;
  if(pat) PATTERN_REGIONS[pat].forEach(r => out.add(r));
  return out;
}
// steps de la sesión → estiramientos (fase 'cooldown') que cubren todos sus grupos
// prefer: estiramientos que van primero (lo que la valoración marcó como tenso: compensaciones de la sentadilla)
export function flexBlock(steps, { minutes = 45, older = false, available, mk, prefer = [] }){
  const need = new Set();
  for(const s of steps) if(['main', 'cond', 'core'].includes(s.phase) && s.ex) regionsOf(s.ex).forEach(r => need.add(r));
  const pool = available.filter(e => STRETCH_TARGETS[e.id]);
  const chosen = [], left = new Set(need);
  for(const id of prefer){ const e = pool.find(x => x.id === id); if(e && !chosen.includes(e) && chosen.length < 2){ chosen.push(e); STRETCH_TARGETS[e.id].forEach(r => { left.delete(r); need.add(r); }); } }
  while(left.size){
    // grupos cubiertos por segundo: prefiere los que estiran varios grupos y los que no van por lados
    let best = null, gain = 0;
    for(const e of pool){ if(chosen.includes(e)) continue;
      const n = STRETCH_TARGETS[e.id].filter(r => left.has(r)).length, g = n / (e.bilateral ? 2 : 1.2);
      if(n && g > gain){ gain = g; best = e; } }
    if(!best) break;                                   // grupo sin estiramiento disponible (p. ej. excluido por lesión)
    chosen.push(best); STRETCH_TARGETS[best.id].forEach(r => left.delete(r));
  }
  // Dosis (decisión del coach): 20 s por estiramiento y por lado, una vez (dentro de los 10-30 s del ACSM);
  // mayores de 65: 30 s (su rango es 30-60 s). Para no restar tiempo a la fuerza, la selección usa el mínimo
  // de tiempo que cubre todos los grupos (estiramientos que cubren varios grupos y sin lados primero).
  const secs = older ? 30 : 20, reps = 1;
  return chosen.map(e => { const st = mk(e, 'hold', reps, 0, secs, 'cooldown');
    st.est = reps * secs * (e.bilateral ? 2 : 1) + 10; st.fn = 'Flexibilidad';
    st.covers = STRETCH_TARGETS[e.id].filter(r => need.has(r)); return st; });
}
// Tiempo aproximado del bloque de flexibilidad para reservarlo al elegir ejercicios (grupos típicos por zona)
const FLEX_RESERVE = { upper:4, lower:4, full:6, core:3 };

// ===== Rutina guiada del día (ajustada al tiempo, al objetivo y con variedad) =====
// Azar de la selección: libre en las sesiones sueltas (variedad); con semilla en la programación (rot definido), para
// que los mismos datos den siempre el mismo plan (reproducible y comprobable en las pruebas).
let rand = Math.random;
const seeded = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hashStr = t => { let h = 2166136261; for(const c of String(t)){ h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(rand()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
const PUSH_IDS=['pushup','ohp','lateral','dip','bench','triceps_ext','upright_row','push_press','wall_pushup','landmine_press','landmine_chest_press'];
const PULL_IDS=['row','facepull','pullup','curl','landmine_row','landmine_meadows_row'];

// Selección de ejercicios principales con variedad (barajada) y sesgo según el objetivo
function selectMain(pool, n, bias){
  let p = pool.slice();
  if(bias==='compound')  p = p.filter(e=>e.compound).length>=3 ? p.filter(e=>e.compound) : p;
  if(bias==='explosive'){ const ex=p.filter(e=>e.explosive||e.compound); if(ex.length>=3) p=ex; p=p.filter(e=>!e.isolation); }
  const lower=prefer(p.filter(e=>e.group==='lower'));
  const push =shuffle(p.filter(e=>PUSH_IDS.includes(e.id)));
  const pull =shuffle(p.filter(e=>PULL_IDS.includes(e.id)));
  const core =shuffle(p.filter(e=>e.group==='core'));
  const cardio=shuffle(p.filter(e=>e.cardio));
  const explosive=shuffle(p.filter(e=>e.explosive));
  let rot;
  if(bias==='explosive')   rot=[explosive,lower,push,pull,explosive,core];
  else if(bias==='cardio') rot=[cardio,lower,push,pull,cardio,core];
  else                     rot=[lower,push,pull,core];
  rot=rot.concat([lower,push,pull,core]); // relleno equilibrado
  const seq=[]; let guard=0;
  while(seq.length<n && guard++<300){
    let progressed=false;
    for(const bucket of rot){
      if(seq.length>=n) break;
      const x=bucket.find(e=>!seq.includes(e));
      if(x){ seq.push(x); progressed=true; }
    }
    if(!progressed) break;
  }
  for(const e of shuffle(p)){ if(seq.length>=n) break; if(!seq.includes(e)) seq.push(e); } // relleno final
  return seq.slice(0,n);
}

// ===== Selección por AISLAMIENTO ROTATIVO (P4) =====
// tren_superior → 1 pecho, 1 espalda, 1 hombro, 1 bíceps, 1 tríceps (repite ciclo).
// fullbody      → 1 rodilla, 1 bisagra, 1 empuje, 1 tracción, 1 core (repite ciclo).
const M = {
  chest:   new Set(['landmine_chest_press','pushup','wall_pushup','bench','press_mancuernas','aperturas_mancuernas','pullover_mancuerna','press_banca_inclinado','press_banca_declinado','press_banca_cerrado','press_pecho_maquina','aperturas_maquina','press_banca_smith','cruce_poleas']),
  back:    new Set(['landmine_row','landmine_meadows_row','row','pullup','facepull','trx_row','upright_row','remo_pendlay','remo_barra_hexagonal','remo_una_mano','remo_soporte_pecho','encogimientos_hexagonal','scap_dips','jalon_pecho','remo_polea_baja','face_pull_polea']),
  shoulder:new Set(['landmine_press','ohp','lateral','push_press','thruster','press_hombros_sentado','elevaciones_frontales','pajaros','band_pull_apart','elevacion_lateral_polea']),
  biceps:  new Set(['curl','curl_alterno_mancuernas','curl_martillo','curl_arana','curl_concentrado','curl_polea']),
  triceps: new Set(['triceps_ext','extension_tras_nuca','patada_triceps','press_banca_cerrado','dip','triceps_polea']),
  knee:    new Set(['landmine_squat','landmine_reverse_lunge','sentadilla_sumo','squat','lunge','bulgarian','bulgarian_end','bulgarian_jump','deep_squat','front_squat','sentadilla_trasera','sentadilla_copa','trx_squat','single_leg_press','step_ups_peso','chair_squat','jump_squat','cossack','prensa_piernas','sentadilla_smith','extension_cuadriceps']),
  hinge:   new Set(['landmine_rdl','rdl','hip_thrust','glute_bridge','single_leg_bridge','single_leg_dl','swing','kb_swing_end','peso_muerto_convencional','peso_muerto_hexagonal','buenos_dias','curl_femoral','pull_through_polea']),
  push:    new Set(['landmine_press','landmine_chest_press','landmine_thruster','pushup','wall_pushup','bench','ohp','dip','press_mancuernas','press_banca_inclinado','press_banca_declinado','press_banca_cerrado','press_hombros_sentado','thruster','push_press','scap_dips','press_pecho_maquina','press_banca_smith']),
  pull:    new Set(['landmine_row','landmine_meadows_row','row','pullup','facepull','trx_row','upright_row','remo_pendlay','remo_barra_hexagonal','remo_una_mano','remo_soporte_pecho','encogimientos_hexagonal','jalon_pecho','remo_polea_baja','face_pull_polea']),
  core:    new Set(['hollow_hold','landmine_rotation','plank','crunch','leg_raise','mountain_climber','bicycle','side_plank','bird_dog','superman','dead_bug','bird_dog_adv','side_plank_rotation','plank_static','plank_dynamic','russian_twists_disco','crunch_peso','side_bends','pallof_press']),
};
// Orden de preferencia dentro de un patrón: primero los compuestos y, si el cliente tiene
// equipo (mancuernas, barra, máquinas), los que lo aprovechan antes que el peso corporal.
const usesGear = e => !loadTags(e).includes('bodyweight');
function prefer(list, compoundFirst=true){
  const key = e => (compoundFirst && e.compound ? 0 : 2) + (usesGear(e) ? 0 : 1);
  return shuffle(list.slice()).sort((a,b)=>key(a)-key(b));
}

// ===== Progresiones por patrón de movimiento (escalones 1-5) =====
// De menor a mayor exigencia técnica y de carga. Sentadilla: sin peso → goblet/landmine → sumo →
// Smith/prensa → libre con barra. El nivel del cliente fija el escalón de partida y el tope; la
// programación mantiene el escalón en todo el bloque y sube uno por bloque aprobado (blockTier) y, dentro
// del mismo escalón, rota el equipo disponible entre sesiones y semanas.
export const LADDERS = {
  squat: [['chair_squat','squat','trx_squat'], ['sentadilla_copa','landmine_squat'], ['sentadilla_sumo'], ['sentadilla_smith','prensa_piernas'], ['front_squat','sentadilla_trasera']],
  lunge: [['lunge'], ['step_ups_peso','landmine_reverse_lunge'], ['bulgarian'], [], []],
  hinge: [['glute_bridge'], ['rdl','hip_thrust','landmine_rdl','pull_through_polea','single_leg_bridge'], ['single_leg_dl','swing'], ['peso_muerto_hexagonal','buenos_dias'], ['peso_muerto_convencional']],
  hpush: [['wall_pushup','press_pecho_maquina'], ['pushup','landmine_chest_press'], ['press_mancuernas','press_banca_smith'], ['bench','press_banca_inclinado'], ['press_banca_cerrado','press_banca_declinado','dip']],
  vpush: [['press_hombros_sentado'], ['landmine_press'], ['ohp'], ['push_press'], []],
  hpull: [['trx_row','remo_polea_baja'], ['remo_soporte_pecho','row'], ['remo_una_mano','landmine_row'], ['landmine_meadows_row','remo_barra_hexagonal','renegade_row'], ['remo_pendlay']],
  vpull: [['jalon_pecho'], [], [], ['pullup'], []],
};
for(const [id, m] of Object.entries(IPT_META)){
  (m.m || []).forEach(k => M[k].add(id));
  if(m.pat) LADDERS[m.pat[0]][m.pat[1] - 1].push(id);
}
export const PATTERN_LABEL = { squat:'Sentadilla', lunge:'Zancada', hinge:'Bisagra de cadera', hpush:'Empuje horizontal', vpush:'Empuje vertical', hpull:'Tracción horizontal', vpull:'Tracción vertical' };
export const LEVEL_TIER = { principiante:{ base:1, max:2 }, intermedio:{ base:2, max:4 }, avanzado:{ base:4, max:5 } };
const PAT_OF = {};
for(const [p, tiers] of Object.entries(LADDERS)) tiers.forEach((ids, i) => ids.forEach(id => { if(!PAT_OF[id]) PAT_OF[id] = { pat:p, tier:i + 1 }; }));
export const patternOf = id => PAT_OF[id] ? PAT_OF[id].pat : null;
export const tierOf = id => PAT_OF[id] ? PAT_OF[id].tier : null;
// Escalón para una semana del bloque (semana 1-2 → partida, 3-4 → +1, 5-6 → +2…, descarga → partida)
export function tierFor(level, week = 1, phase){
  const L = LEVEL_TIER[level] || LEVEL_TIER.intermedio;
  if(phase === 'descarga') return L.base;
  return Math.min(L.max, L.base + Math.floor((Math.max(1, week) - 1) / 2));
}
// Escalón de un bloque de la programación: fijo en todo el bloque (también en la descarga) y un escalón más por cada
// bloque ya aprobado, hasta el tope del nivel. Así la semana de sobrecarga sube el volumen sin cambiar a la vez la
// dificultad de los ejercicios (una variable cada vez).
export function blockTier(level, step = 0){
  const L = LEVEL_TIER[level] || LEVEL_TIER.intermedio;
  return Math.min(L.max, L.base + Math.max(0, step | 0));
}
// Elige el ejercicio de un patrón: el escalón más cercano al objetivo (antes uno más fácil que uno
// más difícil), con equipo antes que peso corporal en el mismo escalón y, entre los empatados,
// rota según `rot` (determinista: la misma propuesta da siempre lo mismo).
export function ladderPick(pat, { equip, exclude = new Set(), used = new Set(), group = 'full', level, tier, rot = 0, age = 0 } = {}){
  const L = LEVEL_TIER[level] || LEVEL_TIER.intermedio, target = tier || L.base;
  const hasGear = [...equip].some(k => k !== 'bodyweight');
  const cands = [];
  (LADDERS[pat] || []).forEach((ids, i) => ids.forEach(id => {
    const e = getExercise(id);
    if(!e || e.dup || used.has(id) || exclude.has(id) || !matchGroup(e, group) || !usableWith(e, equip) || (age >= 60 && e.explosive)) return;
    const t = i + 1, d = t - target;
    // Con equipo: mejor una variante con carga un escalón por debajo que una solo con peso corporal
    const loadable = e.equipment.some(a => a.split('+')[0] !== 'bodyweight' && a.split('+').every(k => equip.has(k)));
    cands.push({ e, t, score: (d > 0 ? d * 12 : -d * 10) + (t > L.max ? 15 : 0) + (hasGear && !loadable ? 11 : 0) });
  }));
  if(!cands.length) return null;
  const best = Math.min(...cands.map(c => c.score));
  const top = cands.filter(c => c.score === best).sort((a, b) => a.e.id.localeCompare(b.e.id));
  return top[((rot % top.length) + top.length) % top.length].e;
}
// Patrones principales de cada sesión (rot alterna variantes: sentadilla/zancada, horizontal/vertical)
const KNEE_FLEX = ['curl_femoral', 'curl_femoral_sentado', 'nordic_curl'];
const CARRIES = new Set(['paseo_granjero']);
export function sessionPatterns(group, rot = 0){
  const odd = Math.abs(rot) % 2 === 1;
  if(group === 'full')  return odd ? ['lunge','hinge','vpush','hpull','squat','hpush','vpull'] : ['squat','hinge','hpush','hpull','lunge','vpush','vpull'];
  if(group === 'lower') return odd ? ['squat','hinge','lunge'] : ['squat','lunge','hinge'];
  if(group === 'upper') return odd ? ['vpush','hpull','hpush','vpull'] : ['hpush','hpull','vpush','vpull'];
  return [];
}
// ===== Dosis por tipo de bloque (programación por bloques: deportistas y modo fuerza) =====
// Solo cambia los compuestos con carga (los «básicos» de cada patrón); aislamiento y ejercicios por tiempo, como siempre.
// role: 'A' = día pesado · 'B' = día dinámico (ondulación dentro de la semana, Moesgaard 2022).
// Principiantes: nunca por debajo de 6 repeticiones ni sin reserva (técnica antes que carga).
export const HEAVY_BLOCKS = new Set(['fuerza', 'transferencia', 'mantenimiento', 'puesta']);
// Compuestos que se pueden cargar (los de peso corporal en barra o paralelas progresan por variante, no por carga)
const BW_ON_BAR = new Set(['pullup', 'remo_invertido', 'dip', 'fondos_paralelas', 'scap_dips', 'elevacion_rodillas', 'table_row']);
const LOAD_GEAR = ['bar', 'hexbar', 'dumbbell', 'landmine', 'machine', 'gym_machine', 'cable', 'smith', 'leg_press'];
// equip (capacidades del cliente, opcional): con equipo conocido, solo si tiene con qué cargar ese ejercicio
const loadable = (e, equip) => e.compound && e.weighted && !BW_ON_BAR.has(e.id)
  && (e.equipment || []).some(a => LOAD_GEAR.includes(a.split('+')[0]) && (!equip || a.split('+').every(k => equip.has(k))));
export function blockDose(ex, d, block, role = 'A', level = 'intermedio', equip = null){
  if(!block || !ex || ex.type === 'hold' || ex.isolation) return d;
  const out = { ...d };
  if(block === 'adaptacion'){ out.reps = [Math.max(8, d.reps[0]), Math.max(12, d.reps[1])]; out.rir = shiftRir(d.rir, 1); return out; }
  if(!HEAVY_BLOCKS.has(block)) return d;
  // Balísticos (swing, cargadas, saltos): potencia, pocas repeticiones rápidas y con margen
  if(ex.explosive) return { ...d, reps: [3, 5], rir: '3-4', rest: 120, cat: 'Potencia' };
  if(!loadable(ex, equip)) return d;
  const novice = level === 'principiante';
  out.reps = novice ? (block === 'transferencia' || block === 'puesta' ? [5, 8] : [6, 8])
    : block === 'fuerza' ? (role === 'B' ? [5, 6] : [3, 5]) : block === 'mantenimiento' ? [3, 6] : [3, 5];
  out.rir = novice ? '2-3' : block === 'mantenimiento' ? '2' : '1-2';
  out.rest = loadTags(ex).includes('bar') ? REST_HEAVY : 150; out.restMax = REST_HEAVY; out.cat = 'Fuerza máxima';
  return out;
}
// Dosis de un ejercicio para una población (la usa la programación al cambiar de variante)
export function stepDose(ex, populations = [], level, block, role, equip){
  const pop = populationRules(populations), d = blockDose(ex, exerciseDosing(ex, level), block, role, level, equip);
  return { cat:d.cat, reps:d.reps, rir:shiftRir(d.rir, pop.rirPlus, pop.minRir), restMax:d.restMax || null,
    rest: clampRest(pop.longRest ? Math.max(d.rest, REST_MAX) : d.rest, d.restMax) };
}
function selectRotating(pool, g, n, bias){
  const seq = g==='upper' ? ['chest','back','shoulder','biceps','triceps']
            : g==='full'  ? ['knee','hinge','push','pull','core'] : null;
  if(!seq) return selectMain(pool, n, bias);
  const buckets={}; for(const k of seq) buckets[k]=prefer(pool.filter(e=>M[k].has(e.id)), ['chest','back','knee','hinge','push','pull'].includes(k));
  const out=[]; let guard=0;
  while(out.length<n && guard++<400){
    let progressed=false;
    for(const k of seq){
      if(out.length>=n) break;
      const x=buckets[k].find(e=>!out.includes(e));
      if(x){ out.push(x); progressed=true; }
    }
    if(!progressed) break;
  }
  for(const e of shuffle(pool)){ if(out.length>=n) break; if(!out.includes(e)) out.push(e); }  // relleno si falta stock
  return out.slice(0,n);
}

// ===== Objetivo del cliente (qué busca) =====
// No cambia los rangos de repeticiones (los fija el tipo de ejercicio): cambia la
// selección, el orden de la parte central y los bloques que se añaden.
export const OBJECTIVES = {
  salud:        { label:'Salud y bienestar', info:'Patrones básicos, core y movilidad; constancia antes que intensidad.', zone:'base' },
  estetica:     { label:'Estética / recomposición', info:'Volumen bien repartido por grupo y trabajo de aislamiento en zonas prioritarias.', zone:'progreso' },
  hipertrofia:  { label:'Hipertrofia / culturismo', info:'Series efectivas en zona MAV, con compuestos y aislamiento.', zone:'progreso' },
  fuerza:       { label:'Fuerza / powerlifting', info:'Básicos (sentadilla, press, peso muerto) primero y con descanso completo.', zone:'progreso' },
  rendimiento:  { label:'Rendimiento deportivo', info:'Bloque de potencia y velocidad al inicio, fuerza general y condición física.', zone:'progreso' },
  perdida_grasa:{ label:'Pérdida de grasa', info:'Fuerza para conservar músculo, un bloque funcional por intervalos y cardio suave al final.', zone:'progreso', finisher:'hiit' },
};
export const DEFAULT_OBJECTIVE = 'salud';

// ===== Poblaciones especiales (patológicas y no patológicas) =====
// Reglas conservadoras y orientativas. Siempre con autorización médica cuando aplique.
const FLEXION_CORE = ['crunch','crunch_peso','leg_raise','bicycle','russian_twists_disco','side_bends'];
const SUPINE = ['dead_bug','glute_bridge','single_leg_bridge','bench','press_mancuernas','aperturas_mancuernas','pullover_mancuerna','press_banca_inclinado','press_banca_declinado','press_banca_cerrado','press_banca_smith'];
export const POPULATIONS = {
  adulto_mayor: { label:'Adulto mayor (65+)', lowImpact:true, rirPlus:1,
    note:'Prioriza fuerza funcional, equilibrio y prevención de caídas. Sin saltos; progresa despacio.' },
  adolescente:  { label:'Adolescente', rirPlus:1,
    note:'Técnica antes que carga; sin máximos ni fallo. Variedad de patrones.' },
  embarazo:     { label:'Embarazo', lowImpact:true, rirPlus:1, maxZone:'base', minRir:2,
    exclude:[...FLEXION_CORE,...SUPINE,'superman','cobra','plank','plank_static','plank_dynamic','mountain_climber','sentadilla_trasera','peso_muerto_convencional','buenos_dias','nordic_curl','landmine_rotation','hollow_hold','rueda_abdominal','renegade_row'],
    note:'Requiere autorización médica. Sin fallo ni apnea (Valsalva), sin impacto y evita estar boca arriba mucho tiempo desde el segundo trimestre.' },
  posparto:     { label:'Posparto', lowImpact:true, rirPlus:1, maxZone:'base',
    exclude:[...FLEXION_CORE,'mountain_climber','plank_dynamic','hollow_hold','rueda_abdominal'],
    note:'Con alta médica. Reintroduce el core desde la respiración y el suelo pélvico; valora diástasis antes de cargar.' },
  hipertension: { label:'Hipertensión', rirPlus:1, minRir:2, longRest:true, exclude:['pushup_decline','pike_pushup'],   // cabeza por debajo del corazón
    note:'Evita el fallo y la apnea (Valsalva). Mide la presión antes de entrenar; no entrenes si está descontrolada.' },
  diabetes:     { label:'Diabetes', rirPlus:0,
    note:'Controla la glucosa antes y después; ten a mano un carbohidrato rápido. Revisa los pies si hay neuropatía.' },
  obesidad:     { label:'Sobrepeso / obesidad', lowImpact:true, rirPlus:1,
    note:'Bajo impacto articular, ejercicios estables y progresión gradual. Suma pasos diarios (NEAT).' },
  osteoporosis: { label:'Osteoporosis / osteopenia', lowImpact:true, rirPlus:1, exclude:[...FLEXION_CORE,'swing','kb_swing_end','landmine_rotation'],
    note:'Fuerza con carga progresiva, sin flexión ni rotación de columna con peso. Trabaja el equilibrio.' },
  menopausia:   { label:'Perimenopausia / menopausia', rirPlus:0,
    note:'Prioriza la fuerza con cargas progresivas (salud ósea y masa muscular) y algo de impacto controlado si no hay osteoporosis. Cuida hidratación y descanso.' },
  ciclo:        { label:'Mujer · ajuste al ciclo menstrual', rirPlus:0,
    note:'Fase folicular: buen momento para progresar cargas. Fase lútea tardía y menstruación: si hay fatiga, dolor o mal descanso, deja 1 repetición más en reserva y alarga el descanso.' },
  lumbalgia:    { label:'Dolor lumbar', rirPlus:1, exclude:['crunch','crunch_peso','leg_raise','russian_twists_disco','side_bends','buenos_dias','peso_muerto_convencional','sentadilla_trasera','remo_pendlay','landmine_rotation','hollow_hold','rueda_abdominal'],
    note:'Core por funciones (anti-extensión, anti-rotación). Sin dolor durante ni después; deriva si hay síntomas neurológicos.' },
  higado_graso: { label:'Hígado graso (MASLD)', rirPlus:0, cardioPlus:true,
    note:'Suma cardio y fuerza: 150-300 min/semana de cardio moderado y fuerza 2-3 días (la fuerza reduce la grasa del hígado aunque no baje el peso). Sin alcohol y pérdida de peso gradual (0,5-1 kg/semana).' },
  cirrosis:     { label:'Hígado: fibrosis avanzada o cirrosis', lowImpact:true, rirPlus:1, minRir:2, longRest:true, maxZone:'base', noIntervals:true, cardioPlus:true,
    note:'Solo con autorización del hepatólogo. Sin apnea (Valsalva) ni cargas máximas (riesgo si hay várices). Fuerza moderada para frenar la pérdida de músculo; evita ayunos largos.' },
  metabolico:   { label:'Prediabetes / colesterol alto / síndrome metabólico', rirPlus:0, cardioPlus:true,
    note:'Fuerza 2-3 días y cardio la mayoría de días; caminar 10-15 min después de las comidas mejora la glucosa. Déficit moderado si hay sobrepeso.' },
  sop:          { label:'Síndrome de ovario poliquístico (SOP)', rirPlus:0,
    note:'Prioriza la fuerza (mejora la sensibilidad a la insulina) con cardio complementario. Déficit moderado, sin dietas extremas; ajusta según energía y ciclo.' },
  hipotiroidismo:{ label:'Hipotiroidismo', rirPlus:0,
    note:'Si está controlado no limita el entrenamiento. Progresión gradual; vigila fatiga y recuperación y ajusta las expectativas de pérdida de peso. Consulta si aparecen síntomas nuevos.' },
  artrosis:     { label:'Artrosis (rodilla o cadera)', lowImpact:true, rirPlus:1,
    note:'Bajo impacto y rangos sin dolor (molestia ≤ 3/10 que no aumente al día siguiente). Fuerza de cuádriceps y glúteo: el movimiento mejora el dolor.' },
  asma:         { label:'Asma', rirPlus:0,
    note:'Inhalador de rescate a mano y calentamiento progresivo de 10-15 min. Intervalos intensos con cuidado y en ambiente templado; detén ante silbidos o falta de aire.' },
  epoc:         { label:'EPOC o enfermedad respiratoria crónica', rirPlus:1, longRest:true, noIntervals:true, cardioPlus:true,
    note:'Con alta médica y su medicación al día (el broncodilatador antes de entrenar si se lo han pautado). Dosifica por la falta de aire: que pueda hablar con frases cortas. Pausas más largas y sin apnea; prioriza la fuerza de piernas y la resistencia aeróbica continua. Detén ante falta de aire desproporcionada, labios morados, mareo o dolor en el pecho.' },
  cardiopatia:  { label:'Cardiopatía o evento cardíaco previo', lowImpact:true, rirPlus:1, minRir:2, longRest:true, maxZone:'base', noIntervals:true, cardioPlus:true,
    exclude:['pushup_decline','pike_pushup'],   // cabeza por debajo del corazón (como en hipertensión)
    note:'Solo con alta médica (idealmente tras rehabilitación cardíaca). Sin fallo ni apnea; intensidad moderada (puede hablar mientras se ejercita). Detén ante dolor en el pecho, mareo o palpitaciones.' },
};
const ZONE_ORDER = ['mantenimiento','base','progreso'];
function shiftRir(rir, by, min=0){
  if(!rir || !by && !min) return rir;
  const [a,b] = String(rir).split('-').map(Number);
  const lo = Math.max(min, a+by), hi = Math.max(lo, (isFinite(b)?b:a)+by);
  return lo===hi ? String(lo) : `${lo}-${hi}`;
}
// Combina las reglas de las poblaciones marcadas
export function populationRules(ids=[]){
  const r = { exclude:new Set(), lowImpact:false, rirPlus:0, minRir:0, maxZone:null, longRest:false, noIntervals:false, cardioPlus:false, notes:[], labels:[] };
  for(const id of ids){
    const p = POPULATIONS[id]; if(!p) continue;
    (p.exclude||[]).forEach(x=>r.exclude.add(x));
    r.lowImpact = r.lowImpact || !!p.lowImpact;
    r.rirPlus = Math.max(r.rirPlus, p.rirPlus||0);
    r.minRir = Math.max(r.minRir, p.minRir||0);
    r.longRest = r.longRest || !!p.longRest;
    r.noIntervals = r.noIntervals || !!p.noIntervals;   // sin Tabata/HIIT: cardio continuo moderado
    r.cardioPlus = r.cardioPlus || !!p.cardioPlus;      // asegurar cardio al final de cada sesión
    if(p.maxZone && (!r.maxZone || ZONE_ORDER.indexOf(p.maxZone) < ZONE_ORDER.indexOf(r.maxZone))) r.maxZone = p.maxZone;
    r.notes.push(`${p.label}: ${p.note}`); r.labels.push(p.label);
  }
  if(r.lowImpact) EXERCISES.forEach(e=>{ if(e.explosive || (e.cardio && !e.lowImpact && e.group!=='cardio')) r.exclude.add(e.id); });
  return r;
}

// ===== Entrenamiento funcional (módulo IPT) =====
// Calentamiento SIN cardio: primero movilidad de las articulaciones que se van a usar y
// después activación de los músculos estabilizadores del grupo que se entrena.
// El cardio va al final de la sesión (WOD o cardio continuo en máquina).
const WARMUP_PLAN = {
  lower: { mob:['ankle_mob','hip_9090','leg_swings','worlds_greatest','squat_to_stand','hip_circles','cossack'],
           act:['glute_bridge','monster_walk','clamshell','glute_med_raise'] },
  upper: { mob:['thoracic_rot','band_dislocates','shoulder_circles','cat_cow'],
           act:['scapular_pushup','band_pull_apart','ytw','wall_slide','ext_rotation'] },
  core:  { mob:['cat_cow','hip_circles','thoracic_rot','hip_9090'],
           act:['dead_bug','bird_dog','glute_bridge'] },
};
// Full body: alterna movilidad/activación de tren inferior y superior (se mezcla en cada sesión)
const mix = (a, b) => a.flatMap((x, i) => [x, b[i]]).concat(b.slice(a.length)).filter(Boolean);
const FULL_PARTS = { mobL:['worlds_greatest','hip_9090','leg_swings','inchworm','squat_to_stand'], mobU:['thoracic_rot','band_dislocates','shoulder_circles','cat_cow'],
                     actL:['glute_bridge','monster_walk','dead_bug','clamshell'], actU:['scapular_pushup','band_pull_apart','ytw','wall_slide'] };
WARMUP_PLAN.full = { get mob(){ return mix(shuffle(FULL_PARTS.mobL.slice()), shuffle(FULL_PARTS.mobU.slice())); },
                     get act(){ return mix(shuffle(FULL_PARTS.actL.slice()), shuffle(FULL_PARTS.actU.slice())); } };
// El catálogo refleja qué ejercicios sirven de movilidad o activación en el calentamiento
for(const [k, ids] of Object.entries({ movilidad:[...WARMUP_PLAN.lower.mob, ...WARMUP_PLAN.upper.mob, ...WARMUP_PLAN.core.mob, ...FULL_PARTS.mobL, ...FULL_PARTS.mobU],
                                       activacion:[...WARMUP_PLAN.lower.act, ...WARMUP_PLAN.upper.act, ...WARMUP_PLAN.core.act, ...FULL_PARTS.actL, ...FULL_PARTS.actU] }))
  ids.forEach(id=>{ const e = getExercise(id); if(e && !e.methods.includes(k)) e.methods.push(k); });
export const WARMUP_COUNT = { 30:[2,1], 45:[2,2], 60:[3,2], 75:[3,2], 90:[3,3] };   // [movilidad, activación] según duración
function usable(id, equip, exclude){
  const e = getExercise(id);
  return e && !exclude.has(id) && usableWith(e, equip) ? e : null;
}
// Devuelve [{ex, kind:'Movilidad'|'Activación'}] — el primero de cada lista es el más específico;
// el resto rota para dar variedad entre sesiones.
// pref: { mob:[ids], act:[ids] } van primero (movilidad clave del deporte o de la valoración; prevención de sus
// zonas de riesgo en la activación), sin repetir.
function warmupFor(g, equip, exclude, minutes, pref = {}){
  const plan = WARMUP_PLAN[g] || WARMUP_PLAN.full;
  const [nMob, nAct] = WARMUP_COUNT[minutes] || WARMUP_COUNT[45];
  const pick = (ids, n, first = []) => {
    const lead = [...new Set(first)].map(id=>usable(id, equip, exclude)).filter(Boolean);
    const ok = ids.map(id=>usable(id, equip, exclude)).filter(e=>e && !lead.includes(e));
    return [...lead, ...(g==='full' ? ok : [ok[0], ...shuffle(ok.slice(1))].filter(Boolean))].slice(0, n); };
  const mob = pick(plan.mob, nMob, pref.mob || []);
  const act = pick(plan.act, nAct, pref.act || []).filter(e=>!mob.includes(e));
  return [...mob.map(ex=>({ ex, kind:'Movilidad' })), ...act.map(ex=>({ ex, kind:(pref.act || []).includes(ex.id) && ex.group==='prevencion' ? 'Prevención' : 'Activación' }))];
}
// Core por funciones: su trabajo principal es RESISTIR el movimiento.
export const CORE_FUNCTIONS = [
  ['Anti-extensión',       ['plank','plank_static','dead_bug','hollow_hold']],
  ['Anti-rotación',        ['pallof_press','bird_dog','bird_dog_adv']],
  ['Anti-lateralización',  ['side_plank','side_plank_rotation']],
  ['Estabilidad dinámica', ['plank_dynamic','mountain_climber']],
];
function buildCoreBlock(equip, exclude, n, mk){
  const out = [];
  for(const [fn, ids] of shuffle(CORE_FUNCTIONS.slice())){
    if(out.length >= n) break;
    const ex = shuffle(ids.slice()).map(id=>usable(id, equip, exclude)).find(Boolean);
    if(!ex) continue;
    const st = ex.type==='hold' ? mk(ex,'hold',2,0,ex.holdDefault||30,'core') : mk(ex,'reps',2,12,0,'core','12');
    st.fn = fn; st.rest = 45;
    out.push(st);
  }
  return out;
}
// Bloque de condición física por intervalos (Tabata 20/10 · HIIT 30/30) con ejercicios cardio.
// Bloque de condición física por intervalos (módulo IPT). Todos los ejercicios del bloque
// comparten el mismo formato (step.fmt) y el ejecutor lo arma con su propio reloj.
//  tabata/hiit: intervalos fijos alternando 2 ejercicios (máximas reps o tiempo).
//  amrap: máximas rondas en el tiempo · rft: rondas fijas lo antes posible (con tope).
//  emom: cada minuto N reps y se descansa lo que sobra · edt: 2 ejercicios alternos, 5 reps.
// Formatos del BLOQUE FUNCIONAL (entrenamiento funcional de alta intensidad o de densidad). No son
// «cardio»: organizan el trabajo de varios ejercicios funcionales. Referencias: Tabata et al. 1996
// (20 s/10 s × 8); Feito et al. 2018 (HIFT: AMRAP, rondas por tiempo…); Staley (EDT, densidad).
export const FINISHERS = {
  tabata: { label:'Tabata', info:'Protocolo de intervalos: 8 × (20 s de trabajo intenso + 10 s de pausa) = 4 min.' },
  hiit:   { label:'HIIT por intervalos', info:'Intervalos de alta intensidad: 6 × (30 s de trabajo + 30 s de pausa) = 6 min.' },
  amrap:  { label:'AMRAP', info:'Tantas rondas como sea posible de un circuito funcional en un tiempo fijo.' },
  rft:    { label:'Por tiempo (For Time)', info:'Un número fijo de rondas de un circuito lo antes posible, con tiempo límite.' },
  emom:   { label:'EMOM', info:'Cada minuto, al empezar, las repeticiones indicadas; el resto del minuto se descansa.' },
  edt:    { label:'EDT (densidad)', info:'Dos ejercicios de fuerza alternos durante 10-15 min, buscando más repeticiones totales cada sesión.' },
};
export const FORMATS = FINISHERS;
// CARDIO FINAL: trabajo aeróbico continuo de intensidad baja-moderada (puede hablar en frases) tras la
// fuerza (ese orden favorece la fuerza: Murlasits 2018; Eddens 2018). Independiente del bloque funcional.
export const CARDIO_FINAL = {
  caminata: { label:'Caminata', ids:['caminadora','caminata'] },
  bici:     { label:'Bicicleta estática', ids:['bici_estatica'] },
  eliptica: { label:'Elíptica', ids:['eliptica'] },
  remo:     { label:'Remo de aire', ids:['remo_ergometro'] },
};
export const CARDIO_HINT = 'Ritmo suave y constante: puedes hablar en frases (zona 2).';
// Minutos del cardio final según la duración de la sesión (y más largo si la condición lo pide)
// Cardio final suave: corto por defecto (la sesión prioriza la fuerza; el volumen aeróbico semanal se completa
// fuera de la sesión). Con condiciones que lo requieren (hígado graso, cardiopatía…), más largo.
export const cardioMinutes = (minutes, plus) => plus ? (minutes >= 75 ? 20 : minutes >= 60 ? 15 : minutes >= 45 ? 10 : 5) : (minutes >= 75 ? 10 : minutes >= 60 ? 8 : minutes >= 45 ? 6 : 4);
// Ejercicio del cardio final: la modalidad pedida (o la primera máquina disponible en «auto»); caminata si no hay
export function pickCardio(kind, equip, exclude = new Set()){
  const ok = id => { const e = getExercise(id); return e && !exclude.has(id) && usableWith(e, equip) ? e : null; };
  if(kind && CARDIO_FINAL[kind]) return CARDIO_FINAL[kind].ids.map(ok).find(Boolean) || ok('caminata');
  return ['bici_estatica','eliptica','remo_ergometro','caminadora'].map(ok).find(Boolean) || null;
}
const METCON_GEAR_OK = e => !loadTags(e).every(k=>['bar','hexbar','smith','leg_press','machine'].includes(k));
// Regresiones (bajo impacto o muy sencillas): en un WOD solo si no hay alternativa (p.ej. poblaciones de bajo impacto)
const WOD_REGRESSION = new Set(['chair_squat','wall_pushup','marching','crunch','bicycle','seated_knee']);
const byPriority = list => [...shuffle(list.filter(e=>!WOD_REGRESSION.has(e.id))), ...shuffle(list.filter(e=>WOD_REGRESSION.has(e.id)))];
// over: { work, rest, intervals, label } — intervalos con la relación esfuerzo-pausa del deporte (prefer: sus ejercicios)
function buildConditioning(kind, equip, exclude, age, mk, used=new Set(), minutes=45, over=null, prefer=[], level='intermedio'){
  if(!FINISHERS[kind]) return [];
  // Principiantes: sin saltos (pliometría) si hay al menos 3 alternativas
  const soft = list => level === 'principiante' && list.filter(e => !e.explosive).length >= 3 ? list.filter(e => !e.explosive) : list;
  const has = e => !e.dup && !e.steadyOnly && !exclude.has(e.id) && !used.has(e.id) && usableWith(e, equip) && !(age>=60 && e.explosive) && !e.bilateral;
  const size = minutes <= 30 ? 0 : minutes <= 45 ? 1 : 2;   // escala la duración al tiempo de sesión
  const label = over && over.label || FINISHERS[kind].label;
  const out = [];
  const add = (ex, mode, reps, secs, fmt) => {
    const st = mk(ex, mode, 1, reps, secs, 'cond', mode==='reps' ? String(reps) : null);
    st.fmt = { type:kind, label, ...fmt, ...(over ? { sport:true } : {}) }; st.fn = label; st.rest = fmt.rest || 0;
    out.push(st); return st;
  };
  if(kind==='tabata' || kind==='hiit'){
    const f = over ? { work:over.work, rest:over.rest, intervals:Math.max(4, Math.round(over.intervals * [0.67, 1, 1.33][size])) }
      : kind==='tabata' ? { work:20, rest:10, intervals:8 } : { work:30, rest:30, intervals:6 };
    // Bloque funcional: ejercicios funcionales/WOD alternos (las máquinas de cardio van al cardio final)
    const base = soft(EXERCISES.filter(e=>hasMethod(e,'cardio') && has(e) && e.group!=='cardio'));
    const lead = prefer.map(id=>base.find(e=>e.id===id)).filter(Boolean);
    const pool = [...lead, ...byPriority(base.filter(e=>!lead.includes(e)))];
    pool.slice(0,2).forEach(ex=>add(ex, 'hold', 0, f.work, f));
  }else if(kind==='edt'){
    const minEdt = [8,10,15][size];
    const gear = EXERCISES.filter(e=>has(e) && e.compound && e.type!=='hold' && e.group!=='cardio' && loadTags(e).some(k=>k!=='bodyweight'));
    const pool = gear.length>=2 ? gear : EXERCISES.filter(e=>has(e) && e.compound && e.type!=='hold' && e.group!=='cardio');
    const lower = shuffle(pool.filter(e=>e.group==='lower'))[0], upper = shuffle(pool.filter(e=>e.group==='upper'))[0];
    [lower, upper].filter(Boolean).forEach(ex=>add(ex, 'reps', 5, 0, { minutes:minEdt, rest:0 }));
  }else{
    const pool = soft(EXERCISES.filter(e=>has(e) && hasMethod(e,'wod') && e.type!=='hold' && e.group!=='cardio' && METCON_GEAR_OK(e)));
    // Un ejercicio de piernas, uno de empuje/tracción y uno de cuerpo completo o cardio (core si no hay)
    const pick = n => { const lo=byPriority(pool.filter(e=>e.group==='lower')), up=byPriority(pool.filter(e=>e.group==='upper')),
      // el tercero, de cuerpo completo antes que otro de piernas (no dos sentadillas en un WOD de 3)
      ca=[...byPriority(pool.filter(e=>e.group==='full' || (e.cardio && !['core','lower'].includes(e.group)))), ...byPriority(pool.filter(e=>e.cardio && e.group==='lower')), ...byPriority(pool.filter(e=>e.group==='core'))];
      return [lo[0], up[0], ca.find(e=>e!==lo[0]&&e!==up[0])].filter(Boolean).slice(0,n); };
    if(kind==='amrap'){ const m=[6,8,10][size]; pick(3).forEach((ex,i)=>add(ex,'reps',[15,12,10][i],0,{ minutes:m, rest:0 })); }
    if(kind==='rft'){ const cap=[8,10,12][size]; pick(3).forEach((ex,i)=>add(ex,'reps',[12,10,8][i],0,{ rounds:3, minutes:cap, rest:0 })); }
    if(kind==='emom'){ const m=[6,8,10][size]; pick(2).forEach(ex=>add(ex,'reps',8,0,{ minutes:m, rest:0 })); }
  }
  // Tiempo estimado del bloque (reparte entre sus pasos para el presupuesto de la sesión)
  const f0 = out[0]?.fmt; if(!f0) return out;
  const blockSecs = f0.intervals ? f0.intervals*(f0.work+f0.rest) : (f0.minutes||8)*60;
  out.forEach(st=>{ st.est = Math.round(blockSecs/out.length); });
  return out;
}

// ================= CLASE FUNCIONAL / CROSS TRAINING =================
// Estructura de una clase funcional (módulo IPT de entrenamiento funcional y cross training):
// calentamiento (movilidad + activación neuromuscular) → bloque técnico (aprendizaje de un patrón, EMOM con carga
// ligera) → WOD (bloque metabólico) → core / estabilidad → vuelta a la calma. Cubre empuje, tracción, sentadilla,
// bisagra y un ejercicio metabólico. Minutos de cada parte según la duración de la sesión:
export const CLASS_TIME = {
  30: { warm:5,  tech:5,  wod:12, core:4,  cool:3 },
  45: { warm:8,  tech:8,  wod:15, core:5,  cool:4 },
  60: { warm:10, tech:10, wod:20, core:7,  cool:5 },
  75: { warm:12, tech:12, wod:25, core:8,  cool:6 },
  90: { warm:12, tech:15, wod:30, core:10, cool:8 },
};
// Patrón del bloque técnico: rota por día (bisagra → sentadilla → empuje → tracción). Por nivel, de la variante más
// sencilla a la más técnica; si no hay equipo para la del nivel, baja a la anterior.
export const CLASS_TECH_ORDER = ['hinge', 'squat', 'push', 'pull'];
const CLASS_TECH = {
  hinge: { principiante:['rdl', 'landmine_rdl', 'hip_thrust', 'glute_bridge'], intermedio:['swing', 'rdl', 'landmine_rdl', 'single_leg_dl', 'glute_bridge'],
           avanzado:['hang_power_clean', 'swing', 'rdl', 'landmine_rdl', 'single_leg_dl'] },
  squat: { principiante:['sentadilla_copa', 'landmine_squat', 'trx_squat', 'squat', 'chair_squat'], intermedio:['front_squat', 'sentadilla_copa', 'landmine_squat', 'squat'],
           avanzado:['overhead_squat', 'front_squat', 'sentadilla_copa', 'squat'] },
  push:  { principiante:['landmine_press', 'pushup_knees', 'wall_pushup'], intermedio:['push_press', 'landmine_press', 'pushup', 'pike_pushup', 'pushup_knees'],
           avanzado:['push_jerk', 'push_press', 'pushup', 'pike_pushup'] },
  pull:  { principiante:['trx_row', 'remo_invertido', 'table_row', 'row'], intermedio:['remo_invertido', 'trx_row', 'remo_una_mano', 'table_row', 'row'],
           avanzado:['pullup', 'remo_invertido', 'trx_row', 'remo_una_mano', 'table_row'] },
};
const CLASS_PAT_LABEL = { hinge:'bisagra de cadera', squat:'sentadilla', push:'empuje', pull:'tracción' };
const WOD_PATS = { squat:['squat', 'lunge'], push:['hpush', 'vpush'], pull:['hpull', 'vpull'], hinge:['hinge'] };
// Activación neuromuscular del calentamiento: ejercicios dinámicos cortos (sin impacto si la población lo pide)
const NEURO_DRILLS = ['jumping_jacks', 'high_knees', 'skater', 'jump_rope', 'shadow_boxing', 'marching', 'bear_crawl'];
// Ejercicio metabólico del WOD: monoestructural o de cuerpo completo
const WOD_METABOLIC = ['remo_ergometro', 'bici_estatica', 'burpee', 'jump_rope', 'box_jump', 'jumping_jacks', 'high_knees', 'skater', 'mountain_climber', 'bear_crawl', 'shadow_boxing', 'marching'];
const nearestClass = m => [30, 45, 60, 75, 90].reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a, 60);

function buildClassInner(equip, minutes, opts = {}){
  const level = opts.level || 'intermedio';
  const pop = populationRules(opts.populations || []);
  const age = +opts.age || 0;
  const exclude = new Set([...(opts.exclude instanceof Set ? opts.exclude : (opts.exclude || [])), ...pop.exclude, ...(opts.avoid || [])]);
  const T = CLASS_TIME[nearestClass(minutes)];
  const noJump = level === 'principiante' || age >= 60 || pop.lowImpact;
  const okEx = (e, { tech = false } = {}) => e && !e.dup && !exclude.has(e.id) && usableWith(e, equip) && !(noJump && e.explosive)
    && !(e.technical && (level !== 'avanzado' || !tech));
  const sides = ex => ex.bilateral ? 2 : 1;
  const mk = (ex, mode, sets, reps, secs, phase, repsLabel) => ({ id:ex.id, ex, name:ex.name, emoji:ex.emoji, type:ex.type, mode, sets, reps, secs, phase,
    repsLabel, bilateral:ex.bilateral, sides:sides(ex), est: sets * (workOf(mode, reps, secs, sides(ex)) + 15) });
  const steps = [], used = new Set();
  const take = st => { steps.push(st); used.add(st.id); return st; };
  const rot = Number.isFinite(opts.rot) ? opts.rot : Math.floor(rand() * 4);

  // 1) Calentamiento: movilidad articular + activación (estabilizadores) + activación neuromuscular (dinámicos cortos)
  const warmSecs = T.warm * 60;
  const nMob = T.warm >= 10 ? 4 : T.warm >= 8 ? 3 : 2, nAct = T.warm >= 10 ? 3 : 2;
  const wf = warmupFor('full', equip, exclude, 90, { mob: opts.mob || [], act: opts.act || [] });
  wf.filter(w => w.kind === 'Movilidad').slice(0, nMob).forEach(({ ex }) => {
    const st = ex.type === 'hold' ? mk(ex, 'hold', 1, 0, 40, 'warmup') : mk(ex, 'reps', 1, 10, 0, 'warmup', '10'); st.fn = 'Movilidad'; take(st); });
  wf.filter(w => w.kind !== 'Movilidad').slice(0, nAct).forEach(({ ex, kind }) => {
    const st = ex.type === 'hold' ? mk(ex, 'hold', 1, 0, 30, 'warmup') : mk(ex, 'reps', 1, 12, 0, 'warmup', '12'); st.fn = kind; take(st); });
  const neuro = shuffle(NEURO_DRILLS.map(getExercise).filter(e => okEx(e) && !used.has(e.id)));
  for(const ex of neuro){
    const warmNow = steps.reduce((a, x) => a + x.est, 0);
    if(warmNow + 45 > warmSecs * 1.05 && steps.filter(x => x.fn === 'Activación neuromuscular').length >= 1) break;
    const st = mk(ex, 'hold', 1, 0, 30, 'warmup'); st.fn = 'Activación neuromuscular'; take(st);
    if(steps.filter(x => x.fn === 'Activación neuromuscular').length >= 3) break;
  }
  // Si sobra tiempo del calentamiento, una segunda vuelta de la movilidad (2 × en lugar de 1 ×)
  const warmSteps = steps.filter(x => x.phase === 'warmup');
  for(const st of warmSteps){ if(warmSteps.reduce((a, x) => a + x.est, 0) + st.est > warmSecs * 1.05) break; if(st.fn === 'Movilidad'){ st.sets = 2; st.est *= 2; } }

  // 2) Bloque técnico: un patrón por día, EMOM con carga ligera-moderada y técnica perfecta
  const techPat = opts.techPattern || CLASS_TECH_ORDER[rot % CLASS_TECH_ORDER.length];
  const ladder = l => (CLASS_TECH[techPat] || CLASS_TECH.hinge)[l] || [];
  const order = level === 'avanzado' ? ['avanzado', 'intermedio', 'principiante'] : level === 'intermedio' ? ['intermedio', 'principiante'] : ['principiante'];
  let techEx = null;
  for(const l of order){ techEx = ladder(l).map(getExercise).find(e => okEx(e, { tech: true }) && !used.has(e.id)); if(techEx) break; }
  if(!techEx) for(const p of CLASS_TECH_ORDER){ techEx = CLASS_TECH[p].principiante.map(getExercise).find(e => okEx(e) && !used.has(e.id)); if(techEx) break; }
  let techPatUsed = techPat;
  if(techEx){
    techPatUsed = Object.entries(CLASS_TECH).find(([, L]) => Object.values(L).some(ids => ids.includes(techEx.id)))?.[0] || techPat;
    const reps = techEx.technical ? 3 : techEx.id === 'swing' ? 10 : 5;
    const st = mk(techEx, 'reps', 1, reps, 0, 'tech', `${reps}${techEx.bilateral ? ' por lado' : ''}`);
    st.fmt = { type:'emom', label:'Técnica', minutes:T.tech, rest:0, tech:true, cls:true, pattern:techPatUsed };
    st.fn = `Técnica de ${CLASS_PAT_LABEL[techPatUsed] || 'patrón'}`; st.cat = 'Técnica'; st.rir = '4-5'; st.rest = 0; st.est = T.tech * 60 + 30;
    take(st);
  }

  // 3) WOD: una estación por patrón (el del bloque técnico con otra variante) + un ejercicio metabólico
  // Cardiopatía, cirrosis (sin intervalos intensos): EMOM, que reparte el trabajo con pausa cada minuto
  const kind = pop.noIntervals ? 'emom' : ['amrap', 'rft', 'emom'].includes(opts.finisher) ? opts.finisher : 'amrap';
  const techKey = techEx ? variantKey(techEx.id) : null;
  // En el WOD (repeticiones con fatiga) la variante no pasa del escalón máximo del nivel
  const wodOk = e => okEx(e) && !used.has(e.id) && !e.technical && variantKey(e.id) !== techKey && e.group !== 'stretch' && e.group !== 'prevencion' && METCON_GEAR_OK(e)
    && (tierOf(e.id) || 0) <= (LEVEL_TIER[level] || LEVEL_TIER.intermedio).max;
  const tierGoal = { principiante:1, intermedio:2, avanzado:3 }[level] || 2;
  const gear = e => loadTags(e).some(k => k !== 'bodyweight' && equip.has(k)) && e.equipment.some(a => a.split('+').every(k => equip.has(k)) && a.split('+')[0] !== 'bodyweight');
  const wodPick = pat => {
    const c = EXERCISES.filter(e => WOD_PATS[pat].includes(patternOf(e.id)) && wodOk(e));
    const pref = c.filter(e => hasMethod(e, 'wod'));
    const list = (pref.length ? pref : c).slice();
    // La variante más cercana al nivel; a igualdad, con material (si lo hay) y bilateral
    const dist = e => Math.abs((tierOf(e.id) || tierGoal) - tierGoal);
    const L = shuffle(list).sort((a, b) => dist(a) - dist(b) || gear(b) - gear(a) || (!!a.bilateral - !!b.bilateral));
    return L[0] || null;
  };
  const station = [];
  const pats = ['squat', 'hinge', 'push', 'pull'];
  for(const pat of pats){ const e = wodPick(pat); if(e){ station.push({ e, pat }); used.add(e.id); } }
  const met = shuffle(WOD_METABOLIC.slice()).map(getExercise).filter(e => okEx(e) && !used.has(e.id) && METCON_GEAR_OK(e) || (e && ['remo_ergometro', 'bici_estatica'].includes(e.id) && okEx(e) && !used.has(e.id)));
  // Máquina de remo o bici si las hay; si no, de peso corporal
  met.sort((a, b) => (b.group === 'cardio') - (a.group === 'cardio'));
  if(met[0]){ station.push({ e: met[0], pat: 'met' }); used.add(met[0].id); }
  const REPS = { squat:15, hinge:12, push:10, pull:12 };
  const k = level === 'principiante' ? 0.75 : level === 'avanzado' ? 1.2 : 1;
  const metDose = e => e.group === 'cardio' ? { mode:'hold', secs:60, label: e.id === 'remo_ergometro' ? '250 m (≈1 min)' : '1 min' }
    : e.type === 'hold' ? { mode:'hold', secs:30 } : { mode:'reps', reps: { burpee:8, box_jump:10, jumping_jacks:30, high_knees:30, skater:20, mountain_climber:20 }[e.id] || 20 };
  const fmt = { type:kind, label:FINISHERS[kind].label, minutes:T.wod, rest:0, cls:true, wod:true };
  if(kind === 'rft'){ fmt.rounds = Math.max(3, Math.round(T.wod / 5)); }
  station.forEach(({ e, pat }) => {
    let st;
    if(pat === 'met'){ const d = metDose(e); st = d.mode === 'hold' ? mk(e, 'hold', 1, 0, d.secs, 'cond') : mk(e, 'reps', 1, d.reps, 0, 'cond', String(Math.round(d.reps * (kind === 'emom' ? 0.6 : 1)))); if(d.label) st.repsLabel = d.label; }
    else { let r = Math.round((e.id === 'swing' ? 15 : REPS[pat]) * k * (kind === 'emom' ? 0.6 : 1)); if(e.bilateral) r = Math.max(5, Math.round(r / 2)); st = mk(e, 'reps', 1, r, 0, 'cond', `${r}${e.bilateral ? ' por lado' : ''}`); }
    st.fmt = fmt; st.fn = 'WOD'; st.rest = 0; st.est = Math.round(T.wod * 60 / station.length); if(pat !== 'met') st.pat = pat;
    take(st);
  });
  // 4) Core / estabilidad: por funciones (anti-extensión, anti-rotación…)
  const nCore = T.core >= 7 ? 3 : 2;
  const core = buildCoreBlock(equip, new Set([...exclude, ...used]), nCore, (ex, mode, sets, reps, secs, phase, lbl) => mk(ex, mode, sets, reps, secs, phase, lbl));
  core.forEach(st => { st.rest = 30; st.est = st.sets * (workOf(st.mode, st.reps, st.secs, st.sides) + 30); });
  // Que quepa en sus minutos: quita el último ejercicio (mínimo 2) y, si aún se pasa, acorta la pausa a 20 s
  while(core.length > 2 && core.reduce((a, x) => a + x.est, 0) > T.core * 60) core.pop();
  if(core.reduce((a, x) => a + x.est, 0) > T.core * 60) core.forEach(st => { st.rest = 20; st.est = st.sets * (workOf(st.mode, st.reps, st.secs, st.sides) + 20); });
  core.forEach(take);
  // 5) Vuelta a la calma: respiración y estiramientos de lo trabajado (lo que quepa en sus minutos)
  const stretchPool = exercisesForGroup('stretch', equip).filter(e => !exclude.has(e.id));
  const older = (opts.populations || []).includes('adulto_mayor') || age >= 65;
  const flex = flexBlock(steps, { minutes, older, available: stretchPool, prefer: opts.str || [], mk: (ex, mode, sets, reps, secs, phase) => mk(ex, mode, sets, reps, secs, phase) });
  let coolSecs = 0;
  for(const st of flex){ if(coolSecs + st.est > T.cool * 60) break; coolSecs += st.est; steps.push(st); }
  const estMin = Math.round(steps.reduce((a, x) => a + (x.fmt ? 0 : x.est), 0) / 60 + T.tech + T.wod + 1);
  const notes = [...pop.notes,
    `Clase funcional: técnica de ${CLASS_PAT_LABEL[techPatUsed] || 'un patrón'} (${T.tech} min) y WOD ${FINISHERS[kind].label} de ${T.wod} min. Anota las vueltas o el tiempo del WOD: es tu marca para la semana que viene.`,
    ...(pop.noIntervals || pop.lowImpact || level === 'principiante' ? ['WOD a ritmo controlado: deberías poder hablar con frases cortas (esfuerzo 6 de 10).'] : [])];
  return { steps, estMin, minutes, goal: { key:'clase', label:'Clase funcional', load:'Técnica: ligera-moderada · WOD: moderada', tempo:'Controlado en la técnica; constante en el WOD' },
    objective: OBJECTIVES[opts.objective] ? opts.objective : null, notes, tier: null, exclude: [...exclude], block: opts.block || null, role: opts.role || null,
    method: 'clase', format: 'clase', techPattern: techPatUsed };
}

// Devuelve {steps:[{id,ex,name,emoji,type,mode,sets,reps,repsLabel,secs,phase,est}], estMin, minutes, goal}
// Opciones del motor en cascada (js/cascade.js → proposal.js): block (tipo de bloque), role ('A' pesado · 'B' dinámico),
// sport (id o perfil) + sportRole ('principal' | 'recreativo'), tierAdj {patrón: ±n}, mob/act (calentamiento),
// coreExtra, cardioPlus, balance (unilateral primero), loads {id: 1RM}, avoid [ids fuera del bloque funcional y del
// cardio], condFmt (intervalos del deporte).
export function buildGuidedPlan(group, equip, minutes, opts={}){
  // Clase funcional / cross training: estructura propia (siempre de cuerpo completo)
  if(opts.method === 'clase' && !['stretch', 'prevencion'].includes(group)){
    if(!Number.isFinite(opts.rot)) return buildClassInner(equip, minutes, opts);
    const prev = rand;
    rand = seeded(hashStr(['clase', minutes, opts.rot, opts.level || '', opts.finisher || ''].join('|')));
    try{ return buildClassInner(equip, minutes, opts); } finally { rand = prev; }
  }
  // Metodología automática (por defecto desde 75 min): la que deja más descanso entre series (rectas → superseries →
  // circuito) sin perder volumen ni pasarse del tiempo. Hasta 60 min, circuito de 3 salvo que se elija otra.
  const method = opts.method ?? (minutes >= 75 ? 'auto' : 'circuito');
  if(method === 'auto' && !['stretch', 'prevencion'].includes(group)){
    const vol = p => p.steps.filter(s => s.phase === 'main').reduce((a, s) => a + (s.sets || 1), 0);
    const cands = ['rectas', 'superserie', 'circuito'].map(m => buildGuidedPlan(group, equip, minutes, { ...opts, method: m }));
    const best = Math.max(...cands.map(vol));
    const pick = cands.find(p => vol(p) >= best * 0.95 && p.estMin <= minutes * 1.05) || cands[cands.length - 1];
    pick.methodAuto = true;
    return pick;
  }
  if(method !== opts.method) opts = { ...opts, method };
  if(!Number.isFinite(opts.rot)) return buildPlanInner(group, equip, minutes, opts);
  const prev = rand;
  rand = seeded(hashStr([group, minutes, opts.rot, opts.week || 1, opts.block || '', opts.role || '', opts.sport && (opts.sport.id || opts.sport) || '', opts.level || ''].join('|')));
  try{ return buildPlanInner(group, equip, minutes, opts); } finally { rand = prev; }
}
function buildPlanInner(group, equip, minutes, opts={}){
  const level = opts.level || 'intermedio';
  const pop = populationRules(opts.populations || []);
  const block = opts.block || null, role = opts.role || 'A';
  const prof = opts.sport ? (typeof opts.sport === 'string' ? sportProfile(opts.sport) : opts.sport) : null;
  const athlete = !!prof && opts.sportRole === 'principal';
  const tierAdj = opts.tierAdj || {};
  const avoid = new Set(opts.avoid || []);
  // La población puede limitar la zona de volumen (p.ej. embarazo → como máximo MEV)
  let goalId = resolveGoalId(opts.goal);
  if(pop.maxZone && ZONE_ORDER.indexOf(goalId) > ZONE_ORDER.indexOf(pop.maxZone)) goalId = pop.maxZone;
  const goal = getGoal(goalId);
  const objective = OBJECTIVES[opts.objective] ? opts.objective : null;
  const obj = objective ? OBJECTIVES[objective] : null;
  let finisher = opts.finisher !== undefined ? opts.finisher : (obj && obj.finisher) || '';
  if(pop.noIntervals && ['tabata','hiit'].includes(finisher)) finisher = '';   // cardiopatía, cirrosis: sin intervalos intensos
  const condOver = finisher === 'hiit' && opts.condFmt ? opts.condFmt : null;
  // Descanso completo entre series efectivas (la tensión mecánica manda sobre el estrés metabólico)
  const restMain = goal.rest;
  const trans = 20;
  const g = (group==='all') ? 'full' : group;
  // Exclusión por lesiones (ids contraindicados que envía el generador experto)
  const exclude = new Set([...(opts.exclude instanceof Set ? opts.exclude : (opts.exclude||[])), ...pop.exclude]);
  const stretchPool = exercisesForGroup('stretch', equip).filter(e=>!exclude.has(e.id));
  const byId = id => stretchPool.find(e=>e.id===id);
  const sidesOf = ex => ex.bilateral ? 2 : 1;   // unilaterales = dos lados
  // Metodología de la parte principal (tamaño del bloque): circuito de 3 por defecto
  const bs = blockSizeOf(opts.method);
  // tiempo realista: principal = series*(trabajo+descanso)+transición; movilidad = duración + transición corta
  // El descanso ocurre ENTRE series, no tras la última (ahí se transiciona al
  // siguiente ejercicio). Contar (sets-1) descansos evita inflar el tiempo y
  // deja que la sesión empaque más ejercicios hasta llenar el tiempo real.
  const estOf = (mode,sets,reps,secs,phase,sides=1)=> phase==='main' ? sets*workOf(mode,reps,secs,sides)+Math.max(0,sets-1)*restMain+trans : (workOf(mode,reps,secs,sides)+15);
  const mk = (ex,mode,sets,reps,secs,phase,repsLabel)=>{ const sides=sidesOf(ex); return { id:ex.id, ex, name:ex.name, emoji:ex.emoji, type:ex.type, mode, sets, reps, secs, phase, repsLabel, bilateral:ex.bilateral, sides, est:estOf(mode,sets,reps,secs,phase,sides) }; };
  const meta = { key: goalId, ...goal };
  const steps=[];

  // Sesión de estiramiento/movilidad (ignora el objetivo de fuerza)
  if(g==='stretch'){
    const target = Math.round(minutes / 5) || 8;
    for(const ex of shuffle(stretchPool.slice())){ if(steps.length>=target) break; steps.push(mk(ex,'hold',1,0,ex.holdDefault||30,'main')); }
    return { steps, estMin:Math.round(steps.reduce((s,x)=>s+x.est,0)/60), minutes, goal:meta, objective, notes:pop.notes };
  }

  // Sesión de prevención de lesiones / prehab (holds + reps controladas, sin objetivo de fuerza)
  if(g==='prevencion'){
    const prehabPool = shuffle(exercisesForGroup('prevencion', equip).filter(e=>!exclude.has(e.id)));
    const target = Math.round(minutes / 5) || 8;
    const setsP = ({30:1,45:2,60:2,75:3,90:3}[minutes] || 2) + (level==='avanzado'?1:0);
    const budgetP = minutes*60; const totP=()=>steps.reduce((s,x)=>s+x.est,0);
    for(const ex of prehabPool){
      const mainCount = steps.filter(s=>s.phase==='main').length;
      if(mainCount>=target) break;
      const st = ex.type==='hold' ? mk(ex,'hold',setsP,0,ex.holdDefault||30,'main')
                                  : mk(ex,'reps',setsP,15,0,'main','12-15');
      if(mainCount<3 || totP()+st.est <= budgetP*1.05) steps.push(st);
    }
    return { steps, estMin:Math.round(totP()/60), minutes, goal:{...meta, label:'Prevención de lesiones', load:'Ligero y controlado', tempo:'Lento, sin dolor'}, objective, notes:pop.notes };
  }

  // Personalización por edad (impacto/potencia) — no restrictiva, solo ajusta la selección
  const age = +opts.age || 0, sex = opts.sex || '';
  let bias = goal.bias;
  let adjSets = 0;
  if(age>=60){ if(bias==='explosive'||bias==='cardio') bias='balanced'; adjSets = -1; }
  if(age && age<=15){ if(bias==='explosive') bias='balanced'; }
  // Series por ejercicio según la zona de volumen; principiantes empiezan con menos.
  const sets = Math.max(2, goal.setsPerEx + adjSets - (level==='principiante' && goal.setsPerEx>2 ? 1 : 0));
  // Series efectivas por patrón/grupo en ESTA sesión = volumen semanal / frecuencia (F2).
  const freq = +opts.frequency || 2;
  const perPattern = Math.max(sets, Math.round(goal.weekly / freq));
  const nPatterns = {full:5, upper:5, lower:3, core:1}[g] || 3;
  // Tope de series de la sesión: el de la zona, o el que fija la programación con el objetivo por músculo (opts.maxSets)
  const maxMainSets = Number.isFinite(opts.maxSets) ? opts.maxSets : perPattern * nPatterns;
  // El core va en su propio bloque (por funciones), salvo en una sesión de core
  // Calentamiento (movilidad + activación del grupo); sus ejercicios no se repiten en la parte central
  // Calentamiento: movilidad clave (valoración y deporte) y prevención de sus zonas de riesgo (rota entre sesiones)
  const rot0 = Number.isFinite(opts.rot) ? opts.rot : 0;
  const prehab = prof ? prof.prehab.filter(id => !exclude.has(id)) : [];
  const prehabNow = prehab.length ? [prehab[rot0 % prehab.length], prehab[(rot0 + 1) % prehab.length]] : [];
  const warmPref = { mob:[...(opts.mob || []), ...(prof ? prof.mobility : [])], act:[...(opts.act || []), ...prehabNow] };
  const warmSteps = warmupFor(g, equip, exclude, minutes, warmPref).map(({ex, kind})=>{
    const st = ex.type==='hold' ? mk(ex,'hold',1,0,Math.min(ex.holdDefault||30,30),'warmup')
                                : mk(ex,'reps',1,kind!=='Movilidad'?12:10,0,'warmup', kind!=='Movilidad'?'12':'10');
    st.fn = kind; return st;
  });
  const warmIds = new Set(warmSteps.map(s=>s.id));
  let pool = exercisesForGroup(g, equip).filter(e=>e.group!=='stretch' && e.group!=='prevencion' && e.group!=='cardio' && (g==='core' || e.group!=='core') && !exclude.has(e.id) && !warmIds.has(e.id)
    && !e.technical    // olímpicos: no entran como relleno; solo por la vía de la potencia o del deporte (avanzados)
    && !CARRIES.has(e.id));   // cargas de agarre (paseo del granjero): no son ejercicio de pierna; solo como ejercicio del deporte
  if(age>=60) pool = pool.filter(e=>!e.explosive) .length ? pool.filter(e=>!e.explosive) : pool;  // mayores: evita explosivos si hay alternativa
  const older = (opts.populations || []).includes('adulto_mayor') || age >= 65;

  const budget=minutes*60;
  // Tiempo total: fases de apoyo por su duración y los principales por bloques (ver mainSeconds)
  const nonMain=()=>steps.filter(s=>s.phase!=='main').reduce((s,x)=>s+x.est,0);
  const total=()=>nonMain()+mainSeconds(steps.filter(s=>s.phase==='main'), workOf, bs);
  // Bloques posteriores a la parte central: core por funciones y condición física opcional.
  const nCore = ({30:1,45:2,60:2,75:2,90:3}[minutes] || 2) + (opts.coreExtra ? 1 : 0);
  const coreBlock = g==='core' ? [] : buildCoreBlock(equip, exclude, nCore, mk);
  // Ejercicios «firma» del deporte (solo deporte principal y bloques con dosis por bloque): los de core encabezan el
  // bloque de core; el resto entra en la parte principal tras los 3 primeros patrones.
  const sigKey = block === 'transferencia' || block === 'puesta' ? 'transferencia' : 'fuerza';
  const sigUsable = id => { const e = getExercise(id);
    return e && !e.dup && !exclude.has(id) && usableWith(e, equip) && !(age >= 60 && e.explosive) && !(level === 'principiante' && e.explosive) && !(e.technical && level !== 'avanzado') ? e : null; };
  const sigAll = athlete && block ? (prof.signature[sigKey] || []).map(sigUsable).filter(Boolean) : [];
  const sig = sigAll.length ? [0, 1].map(i => sigAll[(rot0 + i) % sigAll.length]).filter((e, i, a) => e && a.indexOf(e) === i).slice(0, minutes <= 30 ? 1 : 2) : [];
  const coreSig = sig.find(e => e.group === 'core'), mainSig = sig.filter(e => e.group !== 'core');
  if(coreSig && !coreBlock.some(st => st.id === coreSig.id)){
    const st = coreSig.type==='hold' ? mk(coreSig,'hold',2,0,coreSig.holdDefault||30,'core') : mk(coreSig,'reps',2,10,0,'core','10');
    st.fn = `Específico de ${prof.label}`; st.rest = 45;
    coreBlock.unshift(st); if(coreBlock.length > nCore) coreBlock.pop();
  }
  // Bloque funcional (formato: Tabata, HIIT, AMRAP, EMOM, por tiempo, EDT): opcional, tras la fuerza.
  let condBlock = buildConditioning(finisher, equip, new Set([...exclude, ...avoid]), age, mk, new Set(coreBlock.map(x=>x.id)), minutes, condOver, prof ? prof.condEx || [] : [], level);
  // Cardio final: aeróbico continuo suave, independiente del bloque funcional. opts.cardio: 'auto' (por defecto:
  // máquina si hay; si no, caminata, en cualquier duración), '' sin cardio, o una modalidad.
  const cardioKind = opts.cardio === undefined ? 'auto' : opts.cardio;
  let cardioBlock = [];
  // Sesiones de hasta 45 min con bloque funcional: ese bloque ya es el trabajo de condición; el cardio final automático
  // se omite para no restar tiempo a la fuerza (salvo que lo elija el coach o lo pida la condición del cliente)
  const cardioPlus = pop.cardioPlus || !!opts.cardioPlus;
  const skipAutoCardio = cardioKind === 'auto' && minutes <= 45 && condBlock.length && !cardioPlus;
  const exCardio = new Set([...exclude, ...avoid]);
  if(cardioKind && !skipAutoCardio){
    const auto = cardioKind === 'auto';
    const ex = auto ? (pickCardio('', equip, exCardio) || pickCardio('caminata', equip, exCardio))
                    : pickCardio(cardioKind, equip, exCardio);
    if(ex){ const secs = cardioMinutes(minutes, cardioPlus) * 60;
      const st = mk(ex,'hold',1,0,secs,'cardio'); st.fn = 'Cardio final'; st.rest = 0; st.est = secs + 15; cardioBlock = [st]; }
  }
  const flexEach = (older ? 30 : 20) * 1.6 + 10;   // ~media con lados
  const coolReserve = (FLEX_RESERVE[g] || 4) * flexEach + [...coreBlock, ...condBlock, ...cardioBlock].reduce((a,x)=>a+x.est,0);
  // Volumen dinámico REAL: el nº de ejercicios lo limita el TIEMPO disponible
  // (TUT + descansos ≤ minutos). Con más descanso/series → menos ejercicios.
  const MAX_MAIN = 16;   // tope alto; el límite efectivo es el presupuesto de tiempo
  const MIN_MAIN = 4;    // mínimo razonable de la fase principal

  steps.push(...warmSteps);

  // Selección por aislamiento rotativo (upper/full) o balanceada; ajuste fino por tiempo.
  let mainList = selectRotating(pool, g, MAX_MAIN, bias);
  // Movimientos principales por escaleras de progresión: escalón según nivel y semana, y variante según
  // el equipo disponible (rotando entre sesiones). El resto de huecos se rellena como antes.
  const tierNow = opts.tier || tierFor(level, opts.week || 1, opts.phase);
  const rot = Number.isFinite(opts.rot) ? opts.rot : Math.floor(Math.random() * 6);
  const poolIds = new Set(pool.map(e => e.id)), picked = [], pickedPat = new Map();
  // Orden de los patrones: el del deporte principal (sus patrones prioritarios primero); con poco equilibrio o
  // asimetría, la zancada (unilateral) sube al segundo puesto
  let pats = sessionPatterns(g, rot);
  if(athlete) pats = pats.slice().sort((a, b) => prof.patterns.indexOf(a) - prof.patterns.indexOf(b));
  if(opts.balance && pats.includes('lunge')) pats = [pats[0] === 'lunge' ? 'lunge' : pats[0], ...(pats[0] === 'lunge' ? [] : ['lunge']), ...pats.slice(1).filter(p => p !== 'lunge')];
  pats.forEach((pat, k) => {
    const tierPat = Math.max(1, Math.min(5, tierNow + (tierAdj[pat] || 0)));
    const e = ladderPick(pat, { equip, exclude, used: new Set([...warmIds, ...picked.map(x => x.id), ...sig.map(x => x.id)]), group: g, level, tier: tierPat, rot: rot + k, age });
    if(e && poolIds.has(e.id)){ picked.push(e); pickedPat.set(e.id, pat); }
  });
  if(picked.length){
    const usedPats = new Set(pickedPat.values()), others = mainList.filter(e => !pickedPat.has(e.id));
    // Otra variante de un patrón ya elegido solo al final: entra si queda tiempo y no hay más opciones
    // (p. ej. tren superior solo con peso corporal: flexión + flexión diamante)
    const near = e => Math.abs((tierOf(e.id) || tierNow) - tierNow);       // variantes del nivel del cliente primero
    mainList = [...picked, ...others.filter(e => !usedPats.has(patternOf(e.id))), ...others.filter(e => usedPats.has(patternOf(e.id))).sort((a, b) => near(a) - near(b))];
  }
  // Día de pierna (y cuerpo completo largo): siempre una flexión de rodilla. La bisagra de cadera no basta para los
  // isquiosurales: el curl femoral los trabaja en otra longitud y función (Maeo 2021). Nórdico si no hay máquina.
  if(g === 'lower' || (g === 'full' && minutes >= 75)){
    const kf = KNEE_FLEX.map(getExercise).find(e => e && !exclude.has(e.id) && !warmIds.has(e.id) && usableWith(e, equip)
      && !(e.id === 'nordic_curl' && level === 'principiante'));
    if(kf && !mainList.includes(kf)){ const at = Math.min(3, mainList.length); mainList = [...mainList.slice(0, at), kf, ...mainList.slice(at)]; }
  }
  if(mainSig.length){ const at = Math.min(3, picked.length); mainList = [...mainList.slice(0, at).filter(e => !mainSig.includes(e)), ...mainSig, ...mainList.slice(at).filter(e => !mainSig.includes(e))]; }
  // El relleno también respeta el nivel: principiantes sin explosivos ni variantes de escalones altos
  const LT = LEVEL_TIER[level] || LEVEL_TIER.intermedio;
  const fits = e => pickedPat.has(e.id) || mainSig.includes(e) || ((tierOf(e.id) || 0) <= LT.max + 1 && !(level === 'principiante' && e.explosive));
  if(mainList.filter(fits).length >= MIN_MAIN) mainList = mainList.filter(fits);
  // Fuerza / powerlifting: los básicos primero (sentadilla, press, peso muerto con barra)
  if(objective==='fuerza') mainList = [...mainList].sort((a,b)=>(exerciseDosing(b).cat==='Básico')-(exerciseDosing(a).cat==='Básico'));
  // Potencia al inicio (si la población y la edad lo permiten): objetivo de rendimiento sin bloques, o deportista en
  // transferencia, puesta a punto, mantenimiento y el día dinámico (B) del bloque de fuerza. Prefiere los del deporte.
  const powerBlock = block ? ((athlete || objective==='rendimiento') && (['transferencia','puesta','mantenimiento'].includes(block) || (block==='fuerza' && role==='B')))
                           : objective==='rendimiento';
  if(powerBlock && g!=='core' && level!=='principiante'){
    const okP = e => e.explosive && (g==='full' || e.group===g || e.group==='full') && !mainSig.includes(e);
    // Como mucho 2 olímpicos (técnicos) por sesión: si los firma ya son 2, la potencia va sin barra técnica
    const techFull = mainSig.filter(e => e.technical).length >= 2;
    const fav = prof ? prof.power.map(id => (pool.find(e => e.id === id) || sigUsable(id))).filter(e => e && okP(e) && !warmIds.has(e.id) && !(techFull && e.technical)) : [];
    const power = fav.length ? fav[rot0 % fav.length] : shuffle(pool.filter(okP))[0];
    if(power){
      const st = mk(power,'reps',3,5,0,'main','3-5');
      st.cat='Potencia'; st.rir='3-4'; st.rest=120;
      steps.push(st);
      mainList = mainList.filter(e=>e.id!==power.id);
    }
  }
  // Nudge suave por sexo (no restrictivo): asegura una zona a menudo infra-entrenada.
  // Solo aplica en full body, donde hay margen para equilibrar.
  if(g==='full' && sex){
    const wantIds = sex==='femenino' ? ['glute_bridge','rdl','hip_thrust','bulgarian']
                  : sex==='masculino' ? ['row','facepull','pullup','rdl'] : [];
    const has = wantIds.some(id=>mainList.some(e=>e.id===id));
    if(!has){ const add = pool.find(e=>wantIds.includes(e.id) && !mainList.some(m=>m.id===e.id)); if(add && mainList.length) mainList[mainList.length-1]=add; }
  }
  for(const ex of mainList){
    // Sin repetir variante en la misma sesión (dos hip thrust, dos press de banca…)
    if(steps.some(s => s.phase === 'main' && variantKey(s.ex) === variantKey(ex))) continue;
    // Como mucho 2 ejercicios del mismo patrón por sesión (no tres sentadillas distintas)
    const patE = patternOf(ex.id); if(patE && steps.filter(s => s.phase === 'main' && patternOf(s.id) === patE).length >= 2) continue;
    let st;
    const dose = blockDose(ex, exerciseDosing(ex, level), block, role, level, equip);
    if(ex.type==='hold'){
      st = mk(ex,'hold',sets,0,ex.holdDefault||40,'main');
    }else{
      const [lo,hi] = dose.reps;
      st = mk(ex,'reps',sets,hi,0,'main', `${lo}-${hi}`);  // el contador usa el extremo alto
    }
    st.cat = dose.cat; st.rir = shiftRir(dose.rir, pop.rirPlus, pop.minRir);
    st.rest = clampRest(pop.longRest ? Math.max(dose.rest, REST_MAX) : dose.rest, dose.restMax);   // 90-120 s (180 en fuerza máxima)
    if(dose.restMax) st.restMax = dose.restMax;
    if(mainSig.includes(ex)) st.fn = `Específico de ${prof.label}`;
    if(pickedPat.has(ex.id)) st.pat = pickedPat.get(ex.id);   // la programación puede cambiar la variante por semana
    const mainCount = steps.filter(s=>s.phase==='main').length;
    const mainSets = steps.filter(s=>s.phase==='main').reduce((a,s)=>a+s.sets,0);
    if(mainCount>=MAX_MAIN) break;
    if(mainCount>=MIN_MAIN && mainSets+st.sets > maxMainSets) break;   // tope de volumen de la zona
    // Ajuste estricto al tiempo (en bloques de 3, como se ejecuta): solo añade si cabe (mín MIN_MAIN).
    const withIt = nonMain() + mainSeconds([...steps.filter(s=>s.phase==='main'), st], workOf, bs);
    if(mainCount < MIN_MAIN || withIt+coolReserve <= budget) steps.push(st);
    else break;
  }

  // El bloque funcional no repite ejercicios de la fuerza (se eligió antes): si coincide alguno, se rehace sin ellos
  // (tampoco otra versión del mismo: «peso muerto rumano» y «peso muerto rumano con landmine» cuentan igual)
  const mainKeys = new Set(steps.filter(s => s.phase === 'main').map(s => variantKey(s.id)));
  if(condBlock.some(s => mainKeys.has(variantKey(s.id)))){
    const same = EXERCISES.filter(e => mainKeys.has(variantKey(e.id))).map(e => e.id);
    const again = buildConditioning(finisher, equip, new Set([...exclude, ...avoid, ...same]), age, mk, new Set(coreBlock.map(x=>x.id)), minutes, condOver, prof ? prof.condEx || [] : [], level);
    if(again.length) condBlock = again;
  }
  steps.push(...condBlock, ...coreBlock, ...cardioBlock);
  const flex = () => flexBlock(steps, { minutes, older, available:stretchPool, mk, prefer: opts.str || [] });
  steps.push(...flex());

  // Recorta si se pasó del tiempo (respeta el rango; nunca baja de MIN_MAIN).
  while(total() > budget*1.05){
    const idxMain = steps.map((s,i)=>s.phase==='main'?i:-1).filter(i=>i>=0);
    if(idxMain.length<=MIN_MAIN) break;
    steps.splice(idxMain[idxMain.length-1],1);
  }
  // Evita un bloque suelto de 1 ejercicio en circuito: si el nº principal deja resto 1 al agrupar
  // en bloques de 3, quita el último para dejar bloques limpios (3 o 3+2).
  const mainIdx = () => steps.map((s,i)=>s.phase==='main'?i:-1).filter(i=>i>=0);
  if(bs === 3 && mainIdx().length % 3 === 1 && mainIdx().length > MIN_MAIN) steps.splice(mainIdx().pop(),1);
  // Si aun con el mínimo de ejercicios no cabe (p. ej. 30 min + cardio final), quita series empezando por
  // el último ejercicio principal, nunca por debajo de 2 series.
  for(let guard = 0; total() > budget*1.05 && guard < 12; guard++){
    const st = steps.filter(s=>s.phase==='main' && s.sets>2).pop();
    if(!st) break;
    st.sets--; st.est = estOf(st.mode, st.sets, st.reps, st.secs, 'main', st.sides);
  }
  // Los recortes pueden haber quitado algún grupo: se recalcula la flexibilidad con la sesión final
  const rest = steps.filter(s => s.phase !== 'cooldown'); steps.length = 0; steps.push(...rest); steps.push(...flex());
  // Si sobra tiempo, va a la fuerza: una vuelta más a un bloque (una serie más a cada uno de sus ejercicios),
  // sin pasar del tope de volumen de la zona ni de una serie por encima de lo previsto
  { const mains = steps.filter(s => s.phase === 'main');
    for(let i = 0; i < mains.length; i += bs){
      const b = mains.slice(i, i + bs);
      const setsNow = mains.reduce((a, s) => a + s.sets, 0);
      if(b.some(s => s.mode !== 'reps' || s.sets >= sets + 1) || setsNow + b.length > maxMainSets) continue;
      b.forEach(s => s.sets++);
      if(total() > budget * 1.03) b.forEach(s => s.sets--);
    } }
  // Minutos de cada principal = su parte del bloque; el primero lleva una serie de aproximación ligera
  // (calentamiento específico: lo que más prepara para la fuerza)
  const mains = steps.filter(s => s.phase === 'main');
  for(let i = 0; i < mains.length; i += bs){ const b = mains.slice(i, i + bs), t = mainSeconds(b, workOf, bs); b.forEach(s => { s.est = t / b.length; }); }
  if(mains[0] && mains[0].mode === 'reps' && mains[0].ex && !mains[0].ex.explosive) mains[0].approach = true;
  // Carga de partida desde el 1RM de la valoración (extremo alto del rango y su reserva)
  const loads = opts.loads || {};
  mains.forEach(s => { const rm = loads[s.id]; if(rm && s.mode === 'reps'){ const hi = parseInt(String(s.repsLabel || s.reps).split('-').pop(), 10) || s.reps;
    const rir = parseInt(String(s.rir || '2').split('-')[0], 10); s.kg = loadFor(rm, hi, isFinite(rir) ? rir : 2); } });
  const notes = [...pop.notes];
  if(prof && !athlete) notes.push(`${prof.label} (deporte secundario): calentamiento con prevención de ${prof.risk}; evita la fuerza pesada el mismo día que el deporte o sepárala al menos 3 h.`);
  return { steps, estMin:Math.round(total()/60), minutes, goal:meta, objective, notes, tier:tierNow, exclude:[...exclude], block, role, method: METHODS[opts.method] ? opts.method : 'circuito' };
}

// Filtra por equipamiento seleccionado (set de claves) y texto de búsqueda
export function filterExercises(selected, query=''){
  const q=query.trim().toLowerCase();
  return EXERCISES.filter(e=>{
    const eqOk = usableWith(e, selected);
    const qOk = !q || e.name.toLowerCase().includes(q) || e.muscles.toLowerCase().includes(q);
    return eqOk && qOk;
  });
}

// Conexiones para dibujar el esqueleto
export const POSE_CONNECTIONS = [
  [11,12],[11,13],[13,15],[12,14],[14,16],       // brazos + hombros
  [11,23],[12,24],[23,24],                        // torso
  [23,25],[25,27],[24,26],[26,28],                // piernas
  [27,29],[27,31],[28,30],[28,32],                // pies
];
