// ===== Motor biomecánico avanzado =====
// Tres capacidades sobre el seguimiento lineal de articulaciones:
//  1) TechniqueMonitor (una instancia por serie): DESVIACIONES de postura y técnica por patrón
//     de movimiento — espalda redondeada, talones que se despegan, valgo, cadera hundida,
//     impulso del tronco, codos que se adelantan en el curl, hombros encogidos, rango incompleto…
//     Guarda una línea base al inicio de la serie y el estado de cada repetición.
//     detectDeviations() es la versión sin estado (solo reglas instantáneas).
//  2) MovementMatcher: CLASIFICA el movimiento en vivo y comprueba si coincide con
//     el ejercicio esperado (su firma angular/orientación) o parece otra variante.
// Umbrales validados con los vídeos 3D del maniquí (técnica correcta → sin falsas alarmas):
// tools/rep-bench.
//
// Límite honesto de MediaPipe Pose: 33 puntos, sin landmarks de columna media, así
// que el "redondeo/arqueo lumbar" se APROXIMA con el comportamiento del segmento
// tronco (hombro→cadera) y su relación con muslo/tobillo. Detecta los casos gruesos
// y peligrosos (sobre-bisagra, echarse hacia atrás en el lockout, colapso lateral,
// valgo, cadera hundida/en pico, cadera despareja), no micro-curvaturas.

import { LM, angle, midpoint, vis, X } from './utils.js?v=100';

const V = p => vis(p);
const mid = (a,b)=> (a&&b) ? {x:(a.x+b.x)/2, y:(a.y+b.y)/2, ar:a.ar, visibility:Math.min(a.visibility??1,b.visibility??1)} : null;
const dist = (a,b)=> Math.hypot(X(a)-X(b), a.y-b.y);
// Ángulo del segmento a→b respecto a la vertical ascendente (0 = vertical; + hacia +x)
function leanDeg(a,b){ if(!a||!b) return null; return Math.atan2(X(b)-X(a), -(b.y-a.y))*180/Math.PI; }
// Vector unitario del tronco (cadera→hombros)
function trunkVec(hp, sh){
  if(!hp||!sh) return null;
  const v=[X(sh)-X(hp), sh.y-hp.y], m=Math.hypot(...v); return m ? v.map(c=>c/m) : null;
}

// ---- Señales posturales a partir de los landmarks (coordenadas normalizadas, y hacia abajo) ----
export function postureSignals(lm){
  if(!lm) return null;
  const sh = (V(lm[LM.L_SHOULDER])&&V(lm[LM.R_SHOULDER])) ? mid(lm[LM.L_SHOULDER],lm[LM.R_SHOULDER]) : null;
  const hp = (V(lm[LM.L_HIP])&&V(lm[LM.R_HIP])) ? mid(lm[LM.L_HIP],lm[LM.R_HIP]) : null;
  const kn = (V(lm[LM.L_KNEE])&&V(lm[LM.R_KNEE])) ? mid(lm[LM.L_KNEE],lm[LM.R_KNEE]) : null;
  const an = (V(lm[LM.L_ANKLE])&&V(lm[LM.R_ANKLE])) ? mid(lm[LM.L_ANKLE],lm[LM.R_ANKLE]) : null;
  const S = { sh, hp, kn, an };

  // Inclinación del tronco respecto a la vertical (magnitud y dirección en x)
  S.trunkLean = (sh&&hp) ? leanDeg(hp, sh) : null;          // 0 = vertical
  S.trunkLeanAbs = S.trunkLean!=null ? Math.abs(S.trunkLean) : null;
  // Ángulo de cadera (tronco vs muslo): bisagra/sentadilla
  S.hipAngle = (sh&&hp&&kn) ? angle(sh,hp,kn) : null;
  // Rodilla (cadera-rodilla-tobillo)
  S.kneeAngle = (hp&&kn&&an) ? angle(hp,kn,an) : null;

  // Valgo de rodilla (vista frontal): rodillas más juntas que los tobillos
  if(V(lm[LM.L_KNEE])&&V(lm[LM.R_KNEE])&&V(lm[LM.L_ANKLE])&&V(lm[LM.R_ANKLE])){
    const kneeGap=Math.abs(lm[LM.L_KNEE].x-lm[LM.R_KNEE].x);
    const ankGap =Math.abs(lm[LM.L_ANKLE].x-lm[LM.R_ANKLE].x);
    S.valgusRatio = ankGap>0.03 ? kneeGap/ankGap : null;     // <1 = rodillas hacia dentro
  } else S.valgusRatio = null;

  // Inclinación lateral del tronco (frontal): desplazamiento x de hombros vs cadera
  if(sh&&hp && V(lm[LM.L_SHOULDER])&&V(lm[LM.R_SHOULDER])){
    const shW = Math.abs(lm[LM.L_SHOULDER].x-lm[LM.R_SHOULDER].x) || 0.001;
    S.lateralShift = (sh.x-hp.x)/shW;                        // + a la derecha de la imagen
  } else S.lateralShift = null;

  // Cadera / hombros desparejos (asimetría vertical)
  S.hipTilt = (V(lm[LM.L_HIP])&&V(lm[LM.R_HIP])) ? (lm[LM.L_HIP].y-lm[LM.R_HIP].y) : null;
  S.shoulderTilt = (V(lm[LM.L_SHOULDER])&&V(lm[LM.R_SHOULDER])) ? (lm[LM.L_SHOULDER].y-lm[LM.R_SHOULDER].y) : null;

  // Línea del cuerpo (plancha/flexión): rectitud y signo (hundida/en pico)
  if(sh&&hp&&an){
    S.bodyLine = angle(sh,hp,an);                            // ~180 = recto
    // producto cruz (an-sh)×(hp-sh): signo indica a qué lado se desvía la cadera
    S.bodyCross = (an.x-sh.x)*(hp.y-sh.y) - (an.y-sh.y)*(hp.x-sh.x);
  } else { S.bodyLine=null; S.bodyCross=null; }

  // Columna: ángulo cadera-hombro-oreja del lado más visible (~150-175 = cuello y espalda alta alineados
  // con el tronco; si la espalda alta se redondea, la cabeza cae por delante de la línea del tronco).
  const side = (V(lm[LM.L_SHOULDER])?(lm[LM.L_SHOULDER].visibility??1):0) >= (V(lm[LM.R_SHOULDER])?(lm[LM.R_SHOULDER].visibility??1):0) ? 'L' : 'R';
  const P = side==='L' ? { sh:lm[LM.L_SHOULDER], hp:lm[LM.L_HIP], ear:lm[7], heel:lm[LM.L_HEEL], toe:lm[LM.L_FOOT], el:lm[LM.L_ELBOW], wr:lm[LM.L_WRIST] }
                       : { sh:lm[LM.R_SHOULDER], hp:lm[LM.R_HIP], ear:lm[8], heel:lm[LM.R_HEEL], toe:lm[LM.R_FOOT], el:lm[LM.R_ELBOW], wr:lm[LM.R_WRIST] };
  S.spine = (V(P.sh)&&V(P.hp)&&V(P.ear)) ? angle(P.hp, P.sh, P.ear) : null;
  // Longitud del tronco (escala) y vista: de frente si los hombros están separados en x
  S.torso = (sh&&hp) ? dist(sh,hp) : null;
  S.frontal = (S.torso && V(lm[LM.L_SHOULDER])&&V(lm[LM.R_SHOULDER])) ? dist(lm[LM.L_SHOULDER],lm[LM.R_SHOULDER])/S.torso > 0.45 : null;
  // Talón respecto a la punta (vista lateral): >0 = talón más alto que la punta, en longitudes de pie
  if(V(P.heel)&&V(P.toe)){ const fl=dist(P.heel,P.toe);
    S.heelUp = S.torso && fl > 0.18*S.torso ? (P.toe.y-P.heel.y)/fl : null; } else S.heelUp=null;
  // Codo por delante del tronco (curl): ángulo cadera-hombro-codo del lado visible
  S.armFlex = (V(P.hp)&&V(P.sh)&&V(P.el)) ? angle(P.hp, P.sh, P.el) : null;
  // Hombros → orejas (encogimiento) y muñeca respecto al hombro, en longitudes de tronco
  const ear = mid(lm[7], lm[8]);
  S.neck = (sh && ear && S.torso && V(ear)) ? (sh.y-ear.y)/S.torso : null;
  S.wristAboveSh = (S.torso && V(P.wr) && V(P.sh)) ? (P.sh.y-P.wr.y)/S.torso : null;
  S.elbowBelowSh = (S.torso && V(P.el) && V(P.sh)) ? (P.el.y-P.sh.y)/S.torso > 0.3 : null;
  // Hacia dónde mira (de lado): la nariz por delante de los hombros. leanBack > 0 = tronco echado atrás
  const nose = lm[LM.NOSE];
  S.facing = (S.frontal===false && sh && V(nose)) ? Math.sign(nose.x-sh.x) : 0;
  // Apoyo simétrico: los dos tobillos a la misma altura en la imagen (no zancada ni pierna en el aire)
  S.evenStance = (S.torso && V(lm[LM.L_ANKLE]) && V(lm[LM.R_ANKLE])) ? Math.abs(lm[LM.L_ANKLE].y-lm[LM.R_ANKLE].y)/S.torso < 0.12 : false;

  // ¿Muñecas por encima de los hombros? (lockout de press de hombro)
  S.wristsOverhead = (V(lm[LM.L_WRIST])&&V(lm[LM.L_SHOULDER]) && lm[LM.L_WRIST].y < lm[LM.L_SHOULDER].y) ||
                     (V(lm[LM.R_WRIST])&&V(lm[LM.R_SHOULDER]) && lm[LM.R_WRIST].y < lm[LM.R_SHOULDER].y);

  S.trunkV = trunkVec(hp, sh);
  S.leanBack = (S.facing && S.trunkLean!=null) ? -S.trunkLean*S.facing : null;
  S.at = { sh, hp, kn, an };
  return S;
}

// ---- Patrón de movimiento del ejercicio (para asignar reglas de seguridad) ----
export function patternOf(ex){
  const id=(ex.id||'').toLowerCase(), n=(ex.name||'').toLowerCase();
  const has=(...k)=>k.some(w=>id.includes(w)||n.includes(w));
  // Sin reglas posturales generales: tumbado, sentado en máquina, cardio, muñeca, core en el suelo…
  if(ex.cardio || ex.type==='hold' || has('femoral','nordic','muneca','muñeca','hiperext','hip_thrust','puente','bridge','glute',
    'crunch','sit_up','rueda','russian','elevacion_rodillas','leg_raise','prensa','talones','calf','abduccion','aduccion','patada',
    'frances','francés','press_jm','fondo','dip','pullover','pull_through','rotation','burpee','snatch','clean','renegade','encogimiento','shrug',
    'cuadriceps','hack','pendular','sissy','landmine_press','landmine_chest','meadows')) return 'generic';
  if(has('rdl','swing','good_morning','buenos_dias','peso muerto','deadlift','single_leg_dl','hip_hinge','kb_swing','hinge')) return 'hinge';
  if(has('ohp','press de hombro','push_press','thruster','overhead','militar','arnold')) return 'overhead';
  if(has('plank','plancha','bird_dog','dead_bug','hollow','superman','side_plank')) return 'antiext';
  if(has('pushup','push_up','flexion','flexión')) return 'hpush';
  if(has('bench','banca','press_pecho','press_inclinado','press_declinado','press de pecho')) return 'generic';   // tumbado/sentado: la línea del cuerpo no aplica
  if(has('pullup','dominada','row','remo','pulldown','jalon','face','pull')) return 'pull';
  if(has('curl','lateral','elevacion','extension de triceps','triceps','raise')) return 'isostand';
  if(has('squat','sentadilla','lunge','zancada','bulgarian','step','cossack','goblet','wall_sit','prensa','pistol')) return 'squat';
  // por grupo si no hubo coincidencia por nombre
  if(ex.group==='lower') return 'squat';
  return 'generic';
}

const pt = p => p ? [p.x,p.y] : [0.5,0.5];

// ---- Reglas de desviación por patrón ----
// Cada entrada devuelve {level:'warn'|'bad', msg, at} o null.
const RULES = {
  hinge: (S,phase)=>{
    const out=[];
    // Sobre-bisagra / tronco casi horizontal con cadera aún abierta = riesgo de redondeo
    if(S.trunkLeanAbs!=null && S.hipAngle!=null){
      if(S.trunkLeanAbs>72 && S.hipAngle>95)
        out.push({zone:'lumbar', level:'bad', msg:'⚠ Espalda neutra: no redondees', at:pt(S.hp)});
      else if(S.trunkLeanAbs>60 && S.hipAngle>110)
        out.push({zone:'lumbar', level:'warn', msg:'Mantén la espalda recta en la bisagra', at:pt(S.hp)});
    }
    // Lockout: de pie debe quedar casi vertical; echarse hacia atrás = hiperextensión
    if(phase==='reset' && S.trunkLeanAbs!=null && S.hipAngle!=null && S.hipAngle>150 && S.trunkLeanAbs>18)
      out.push({zone:'lumbar', level:'warn', msg:'No te eches hacia atrás al terminar', at:pt(S.sh)});
    return out;
  },
  overhead: ()=>[],           // el arqueo lumbar se mide en TechniqueMonitor (necesita saber hacia dónde mira)
  squat: (S)=>{
    const out=[];
    // Valgo: solo de frente y con apoyo simétrico (en zancadas y vistas laterales la proporción no vale)
    if(S.valgusRatio!=null && S.frontal && S.evenStance){
      if(S.valgusRatio<0.68) out.push({zone:'rodilla', level:'bad', msg:'⚠ Rodillas hacia dentro', at:pt(S.kn)});
      else if(S.valgusRatio<0.8) out.push({zone:'rodilla', level:'warn', msg:'Empuja las rodillas hacia fuera', at:pt(S.kn)});
    }
    // Inclinación excesiva del tronco en el valle (buenas mañanas = "good-morning squat")
    if(S.trunkLeanAbs!=null && S.kneeAngle!=null && S.kneeAngle<120 && S.trunkLeanAbs>55)
      out.push({zone:'tronco', level:'warn', msg:'Pecho arriba, no te vayas al frente', at:pt(S.sh)});
    return out;
  },
  antiext: (S)=>{
    const out=[];
    if(S.bodyLine!=null && S.bodyLine<160){
      const sag = (S.bodyCross||0) > 0;   // cadera por debajo de la línea hombro-tobillo
      out.push({zone:'cadera', level: S.bodyLine<150?'bad':'warn',
        msg: sag ? '⚠ No hundas la cadera' : 'No subas la cadera (en pico)', at:pt(S.hp)});
    }
    return out;
  },
  hpush: (S)=>{
    const out=[];
    if(S.bodyLine!=null && S.bodyLine<158){
      const sag = (S.bodyCross||0) > 0;
      out.push({zone:'cadera', level: S.bodyLine<148?'bad':'warn',
        msg: sag ? '⚠ No hundas la cadera' : 'Baja la cadera, cuerpo recto', at:pt(S.hp)});
    }
    return out;
  },
  // Remos y aislamiento: el impulso se mide como cambio del tronco DENTRO de cada repetición
  // (TechniqueMonitor); un tronco inclinado y quieto (remo con barra, pájaros) es correcto.
  pull: ()=>[],
  isostand: ()=>[],
  generic: ()=>[],
};

// Reglas globales (aplican a todo de pie): asimetrías marcadas.
function globalRules(S, pattern){
  const out=[];
  if((pattern==='squat'||pattern==='hinge'||pattern==='isostand'||pattern==='overhead') && S.hipTilt!=null && S.frontal && S.evenStance){
    if(Math.abs(S.hipTilt)>0.06) out.push({zone:'cadera', level:'warn', msg:'Nivela la cadera (peso parejo)', at:pt(S.hp)});
  }
  return out;
}

// ---- API principal de desviaciones ----
// Devuelve hasta 2 alertas [{zone, level, msg, at:[x,y] normalizado}] más severas.
export function detectDeviations(lm, ex, counter){
  const S = postureSignals(lm);
  if(!S) return [];
  const pattern = ex ? patternOf(ex) : 'generic';
  const phase = counter ? counter.phase : null;
  let out = [];
  try{ out = out.concat((RULES[pattern]||RULES.generic)(S, phase) || []); }catch{}
  try{ out = out.concat(globalRules(S, pattern) || []); }catch{}
  const sev = {bad:2, warn:1};
  out.sort((a,b)=>(sev[b.level]||0)-(sev[a.level]||0));
  return out.slice(0,2);
}

// ======================================================
// Monitor de técnica por serie (con línea base y estado por repetición)
// ======================================================
// Uso: const mon = new TechniqueMonitor(ex); por fotograma → mon.observe(lm, counter) → alertas.
// Las alertas se mantienen ~1,2 s para que se lean y no parpadeen.
const median = a => { const b=[...a].sort((x,y)=>x-y); return b.length ? b[b.length>>1] : null; };
// Umbrales de las reglas con estado (calibrados con tools/rep-bench)
const SPINE_BAD = 100, SPINE_WARN = 110, HEEL_UP = 0.5, MOMENTUM_DEG = 35, CURL_ELBOW = 50, SHRUG_FRAC = 0.6, ARCH_DEG = 30;
export class TechniqueMonitor{
  constructor(ex){
    this.ex = ex || {}; this.pattern = ex ? patternOf(ex) : 'generic';
    const id = (this.ex.id||'').toLowerCase(), has = (...k)=>k.some(w=>id.includes(w));
    this.kind = {
      curl: has('curl') && !has('femoral','muneca','predicador','concentrado','bayesian','polea','inclinado'),
      lateral: /(^|_)lateral(_|$)/.test(id) && !has('patada','plank','side','band'),       // ojo: «unilateral» no
      sissy: has('sissy'),
      shrugOk: has('encogimiento','shrug','press','ohp','push_press','thruster','snatch','clean','overhead','militar','arnold','y_raise','ytw','predicador','concentrado','arana'),
      rdl: this.pattern==='hinge' && has('rdl','rumano','good_morning','buenos_dias','stiff'),
      heel: this.pattern==='squat' && !this.ex.explosive && !has('jump','salto','skater','calf','talon','sissy','lunge','zancada','bulgar','split','step','cossack'),
      momentum: this.pattern==='pull' || this.pattern==='isostand',
      unilateral: has('unilateral','una_','single','bulgar','lunge','zancada','step','pistol','cossack','renegade','concentrado','alterno','katana','snatch','split','lateral_'),
    };
    this.base = { neck:[], heel:[] }; this.ref = null;
    this.streak = new Map();          // msg → fotogramas seguidos (una alerta debe durar ≥ 6 fotogramas)
    this.rep = { n:0, v0:null, dev:0 };      // desviación máxima del tronco respecto al inicio de la repetición
    this.hold = new Map();            // msg → {alert, until}
    this.t = 0;
  }
  // Encogimiento de hombros: solo medible con el tronco erguido y los codos por debajo del hombro
  // (inclinado o con los brazos arriba, la distancia hombro-oreja cambia sin encoger)
  shrugApplies(S){
    return (this.pattern==='pull'||this.pattern==='isostand') && !this.kind.shrugOk && this.ref && this.ref.neck>0 && S.neck!=null
      && S.trunkLeanAbs!=null && S.trunkLeanAbs<25 && S.elbowBelowSh===true;
  }
  observe(lm, counter){
    const S = postureSignals(lm); if(!S) return [];
    this.t = (typeof performance!=='undefined' ? performance.now() : this.t + 33);
    const phase = counter ? counter.phase : null, reps = counter ? counter.reps : 0;
    const out = [];
    try{ out.push(...((RULES[this.pattern]||RULES.generic)(S, phase) || [])); }catch{}
    try{ out.push(...(globalRules(S, this.pattern) || [])); }catch{}

    // Línea base: primeros ~1,5 s de la serie, antes de la primera repetición y en posición inicial
    if(!this.ref){
      if(S.neck!=null) this.base.neck.push(S.neck);
      if(S.heelUp!=null) this.base.heel.push(S.heelUp);
      if(this.base.neck.length>=45 || reps>0) this.ref = { neck:median(this.base.neck), heel:median(this.base.heel) };
    }
    // Estado de la repetición en curso (se reinicia al contarse una)
    if(reps !== this.rep.n){ this.rep = { n:reps, v0:null, dev:0 }; }
    if(S.trunkV){ if(!this.rep.v0) this.rep.v0=S.trunkV;
      const d=S.trunkV.reduce((s,c,i)=>s+c*this.rep.v0[i],0); this.rep.dev=Math.max(this.rep.dev, Math.acos(Math.max(-1,Math.min(1,d)))*180/Math.PI); }

    // Métricas de esta observación (para calibrar umbrales con tools/rep-bench)
    this.dbg = { spine:(S.trunkLeanAbs>30 && S.frontal===false) ? S.spine : null,
      heel:(S.frontal===false && this.ref && this.ref.heel!=null && S.heelUp!=null) ? S.heelUp-this.ref.heel : null,
      dev:this.rep.dev, armFlex:S.frontal===false ? S.armFlex : null,
      neck:this.shrugApplies(S) ? S.neck/this.ref.neck : null,
      lean:S.wristsOverhead ? S.leanBack : null, hip:S.hipAngle, knee:S.kneeAngle };
    // Umbrales por encima de lo que marca el maniquí con técnica correcta en los vídeos de prueba
    // (tools/rep-bench): solo saltan con desviaciones claras.
    // 1. Espalda alta / columna redondeada en sentadilla, bisagra y remos con el tronco inclinado (de lado)
    if((this.pattern==='squat'||this.pattern==='hinge'||this.pattern==='pull') && S.spine!=null && S.trunkLeanAbs!=null && S.trunkLeanAbs>30 && S.frontal===false){
      if(S.spine<SPINE_BAD) out.push({zone:'columna', level:'bad', msg:'⚠ Espalda redondeada: pecho fuera, columna neutra', at:pt(S.sh)});
      else if(S.spine<SPINE_WARN) out.push({zone:'columna', level:'warn', msg:'Mantén la espalda recta (no curves la columna)', at:pt(S.sh)});
    }
    // 2. Talones que se despegan en sentadillas y zancadas (de lado)
    if(this.kind.heel && S.frontal===false && this.ref && this.ref.heel!=null && S.heelUp!=null && S.heelUp-this.ref.heel>HEEL_UP)
      out.push({zone:'pie', level:'warn', msg:'Talones apoyados: empuja desde el talón', at:pt(S.an)});
    // 3. Bisagra hecha con las rodillas (peso muerto rumano y variantes)
    if(this.kind.rdl && S.hipAngle!=null && S.kneeAngle!=null && S.hipAngle<110 && S.kneeAngle<120)
      out.push({zone:'rodilla', level:'warn', msg:'Es bisagra: lleva la cadera atrás, rodillas casi fijas', at:pt(S.kn)});
    // 4. Impulso del tronco dentro de la repetición (remos, curls, elevaciones)
    if(this.kind.momentum && this.rep.dev>MOMENTUM_DEG)
      out.push({zone:'tronco', level:'warn', msg:'Sin impulso: tronco quieto durante la repetición', at:pt(S.sh)});
    // 5. Curl: el codo se adelanta (hombro trabajando)
    if(this.kind.curl && S.armFlex!=null && S.armFlex>CURL_ELBOW && S.frontal===false)
      out.push({zone:'codo', level:'warn', msg:'Codos pegados al cuerpo', at:pt(S.sh)});
    // 6. Elevaciones laterales por encima del hombro
    if(this.kind.lateral && S.wristAboveSh!=null && S.wristAboveSh>0.25)
      out.push({zone:'hombro', level:'warn', msg:'Sube solo hasta la altura de los hombros', at:pt(S.sh)});
    // 7. Hombros encogidos (remos, jalones, curls, elevaciones), con los brazos por debajo del hombro
    if(this.shrugApplies(S) && S.neck<this.ref.neck*SHRUG_FRAC)
      out.push({zone:'hombro', level:'warn', msg:'Hombros abajo, lejos de las orejas', at:pt(S.sh)});
    // 8. Arqueo lumbar con los brazos arriba (press de hombro), de lado: tronco echado hacia atrás
    if(this.pattern==='overhead' && S.wristsOverhead && S.leanBack!=null && S.leanBack>ARCH_DEG)
      out.push({zone:'lumbar', level:'bad', msg:'⚠ Arqueo lumbar: aprieta abdomen y glúteo', at:pt(S.hp)});
    // 9. Rango incompleto: la última repetición recorrió mucho menos que las anteriores
    if(counter && counter.roms && counter.roms.length>=3){
      const last = counter.roms[counter.roms.length-1], ref = median(counter.roms.slice(0,-1));
      if(ref && last < ref*0.65 && this.lastRomRep!==counter.reps){ this.lastRomRep = counter.reps;
        out.push({zone:'rango', level:'warn', msg:'Rango incompleto: haz el recorrido completo', at:pt(S.hp), ttl:2000}); }
    }

    // Una alerta debe repetirse ≥ 6 fotogramas seguidos (~0,2 s) para mostrarse (salvo las de una vez,
    // con ttl); después se mantiene ~1,2 s para que se lea sin parpadeo. Devuelve las 2 más graves.
    const now=new Set(out.map(a=>a.msg));
    for(const k of [...this.streak.keys()]) if(!now.has(k)) this.streak.delete(k);
    for(const a of out){
      const n=(this.streak.get(a.msg)||0)+1; this.streak.set(a.msg, n);
      if(n>=6 || a.ttl) this.hold.set(a.msg, { a, until:this.t+(a.ttl||1200) });
    }
    const live=[]; for(const [k,h] of this.hold){ if(h.until<this.t) this.hold.delete(k); else live.push(h.a); }
    const sev={bad:2,warn:1};
    return live.sort((a,b)=>(sev[b.level]||0)-(sev[a.level]||0)).slice(0,2);
  }
}

// ======================================================
// Clasificación del movimiento (¿coincide con el ejercicio?)
// ======================================================
// Firma esperada derivada de la definición del ejercicio.
export function signatureOf(ex){
  const label = (ex.gauges && ex.gauges[0] && ex.gauges[0].label || '').toLowerCase();
  let joint = (ex.rep && ex.rep.joint) || 'hip';
  if(/rodilla/.test(label)) joint='knee';
  else if(/codo/.test(label)) joint='elbow';
  else if(/hombro/.test(label)) joint='shoulder';
  else if(/cadera|tronco/.test(label)) joint='hip';
  else if(/cuerpo/.test(label)) joint='body';
  const view = (ex.view||'').toLowerCase();
  const orient = /frente|frontal/.test(view) ? 'front' : 'side';
  const g = ex.gauges && ex.gauges[0];
  const amp = g ? Math.abs((g.max??180)-(g.min??0)) : 90;
  return { id:ex.id, name:ex.name, joint, orient, amp, pattern:patternOf(ex) };
}

// Ángulos de todas las articulaciones candidatas en un frame (para medir cuál se mueve).
function jointAngles(lm){
  const a=(x,y,z)=> (V(lm[x])&&V(lm[y])&&V(lm[z])) ? angle(lm[x],lm[y],lm[z]) : null;
  const avg=(p,q)=>{ const v=[p,q].filter(x=>x!=null); return v.length?v.reduce((s,x)=>s+x,0)/v.length:null; };
  const sh=mid(lm[LM.L_SHOULDER],lm[LM.R_SHOULDER]), hp=mid(lm[LM.L_HIP],lm[LM.R_HIP]), an=mid(lm[LM.L_ANKLE],lm[LM.R_ANKLE]);
  return {
    knee: avg(a(LM.L_HIP,LM.L_KNEE,LM.L_ANKLE), a(LM.R_HIP,LM.R_KNEE,LM.R_ANKLE)),
    elbow:avg(a(LM.L_SHOULDER,LM.L_ELBOW,LM.L_WRIST), a(LM.R_SHOULDER,LM.R_ELBOW,LM.R_WRIST)),
    hip:  avg(a(LM.L_SHOULDER,LM.L_HIP,LM.L_KNEE), a(LM.R_SHOULDER,LM.R_HIP,LM.R_KNEE)),
    shoulder:avg(a(LM.L_HIP,LM.L_SHOULDER,LM.L_ELBOW), a(LM.R_HIP,LM.R_SHOULDER,LM.R_ELBOW)),
    body: (sh&&hp&&an) ? angle(sh,hp,an) : null,
  };
}

// Acumula el rango de movimiento por articulación y la orientación durante una serie.
export class MovementMatcher{
  constructor(expectedSig){ this.exp=expectedSig; this.reset(); }
  reset(){
    this.min={knee:Infinity,elbow:Infinity,hip:Infinity,shoulder:Infinity,body:Infinity};
    this.max={knee:-Infinity,elbow:-Infinity,hip:-Infinity,shoulder:-Infinity,body:-Infinity};
    this.frontVotes=0; this.sideVotes=0; this.frames=0;
  }
  observe(lm){
    if(!lm) return;
    this.frames++;
    const ja=jointAngles(lm);
    for(const k in ja){ if(ja[k]!=null){ this.min[k]=Math.min(this.min[k],ja[k]); this.max[k]=Math.max(this.max[k],ja[k]); } }
    // Orientación: ancho de hombros en x vs profundidad → frontal si ambos hombros bien separados y visibles
    const ls=lm[LM.L_SHOULDER], rs=lm[LM.R_SHOULDER];
    if(V(ls)&&V(rs)){
      const span=Math.abs(ls.x-rs.x);
      if(span>0.18) this.frontVotes++; else this.sideVotes++;
    }
  }
  rom(j){ const r=this.max[j]-this.min[j]; return isFinite(r)?r:0; }
  liveSignature(){
    const joints=['knee','elbow','hip','shoulder'];
    let best='hip', bestRom=-1;
    for(const j of joints){ const r=this.rom(j); if(r>bestRom){ bestRom=r; best=j; } }
    const orient = this.frontVotes>=this.sideVotes ? 'front' : 'side';
    return { joint:best, rom:bestRom, orient, bodyRom:this.rom('body') };
  }
  // Puntuación 0..1 de coincidencia con el ejercicio esperado.
  score(){
    const live=this.liveSignature();
    if(this.frames<10 || live.rom<12) return { pct:null, live, ready:false };
    let s=0;
    // Articulación principal que más se mueve (peso alto)
    if(live.joint===this.exp.joint || (this.exp.joint==='body')) s+=0.6;
    else if(sameChain(live.joint,this.exp.joint)) s+=0.3;
    // Orientación de cámara
    if(live.orient===this.exp.orient) s+=0.2; else s+=0.05;
    // Amplitud plausible (el rango vivo alcanza al menos el 45% del esperado)
    if(live.rom >= this.exp.amp*0.45) s+=0.2;
    return { pct:Math.round(Math.min(1,s)*100), live, ready:true };
  }
  // Mejor ejercicio alternativo de la biblioteca para el movimiento observado.
  suggest(library){
    const live=this.liveSignature();
    let best=null, bestScore=-1;
    for(const ex of library){
      const sg=signatureOf(ex); let sc=0;
      if(sg.joint===live.joint) sc+=2; else if(sameChain(sg.joint,live.joint)) sc+=1;
      if(sg.orient===live.orient) sc+=0.5;
      if(sc>bestScore){ bestScore=sc; best=ex; }
    }
    return best;
  }
}
function sameChain(a,b){
  const lower=new Set(['knee','hip']), upperPush=new Set(['elbow','shoulder']);
  return (lower.has(a)&&lower.has(b)) || (upperPush.has(a)&&upperPush.has(b));
}
