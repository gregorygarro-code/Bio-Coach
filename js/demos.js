// ===== Demostraciones animadas de cada ejercicio (figura articulada) =====
// Cinemática directa simple: cada fase se define con ángulos de segmento.
// Convención de ángulos (grados, y hacia abajo): 0=derecha, 90=abajo, -90=arriba.

const LEN = { torso:34, head:12, uarm:18, farm:16, thigh:24, shin:24 };
const DEF = { hipX:100, hipY:120, torso:-90, uarm:90, farm:90, thigh:90, shin:90 };

const dir = d => { const r=d*Math.PI/180; return [Math.cos(r), Math.sin(r)]; };

// Extremidades del lado lejano (opcionales): uarm2, farm2, thigh2, shin2. Si no se dan,
// copian al lado cercano (movimiento simétrico visto de perfil).
const FAR = { uarm2:'uarm', farm2:'farm', thigh2:'thigh', shin2:'shin' };
const seg = (from, len, ang) => { const [x,y]=dir(ang); return [from[0]+len*x, from[1]+len*y]; };
function build(p){
  const P={...DEF,...p};
  for(const [k2,k] of Object.entries(FAR)) if(P[k2]==null) P[k2]=P[k];
  const hip=[P.hipX,P.hipY];
  const sh=seg(hip, LEN.torso, P.torso), head=seg(sh, LEN.head, P.torso);
  const el=seg(sh, LEN.uarm, P.uarm), ha=seg(el, LEN.farm, P.farm);
  const kn=seg(hip, LEN.thigh, P.thigh), an=seg(kn, LEN.shin, P.shin);
  const el2=seg(sh, LEN.uarm, P.uarm2), ha2=seg(el2, LEN.farm, P.farm2);
  const kn2=seg(hip, LEN.thigh, P.thigh2), an2=seg(kn2, LEN.shin, P.shin2);
  return {hip,sh,head,el,ha,kn,an,el2,ha2,kn2,an2};
}
const lerp=(a,b,t)=>a+(b-a)*t;
const KEYS=[...Object.keys(DEF), ...Object.keys(FAR)];
const val=(P,k)=> P[k] ?? (FAR[k] ? (P[FAR[k]] ?? DEF[FAR[k]]) : DEF[k]);
function lerpPose(A,B,t){ const o={}; for(const k of KEYS) o[k]=lerp(val(A,k), val(B,k), t); return o; }
// Secuencia de posturas: {frames:[p0,p1,…]} recorre p0→p1→…→p0 en bucle (varias fases);
// {a,b} va y vuelve entre dos posturas.
function poseAt(d, phase){
  if(!d.frames){ const t=(1-Math.cos(phase*2*Math.PI))/2; return lerpPose(d.a, d.b, t); }
  const n=d.frames.length, x=phase*n, i=Math.floor(x)%n, f=x-Math.floor(x);
  const t=(1-Math.cos(f*Math.PI))/2;   // suave en cada tramo
  return lerpPose(d.frames[i], d.frames[(i+1)%n], t);
}

// Definición de fases por ejercicio {a, b, speed?}
export const DEMOS = {
  squat:{ a:{uarm:40,farm:40}, b:{hipX:96,hipY:150,torso:-62,uarm:18,farm:18,thigh:40,shin:128} },
  pushup:{ a:{hipX:96,hipY:120,torso:-12,uarm:92,farm:92,thigh:192,shin:192},
           b:{hipX:96,hipY:132,torso:-12,uarm:120,farm:62,thigh:192,shin:192} },
  lunge:{ a:{uarm:90,farm:90}, b:{hipX:100,hipY:142,torso:-84,uarm:88,farm:88,thigh:58,shin:120} },
  plank:{ a:{hipX:96,hipY:122,torso:-12,uarm:92,farm:92,thigh:192,shin:192},
          b:{hipX:96,hipY:125,torso:-12,uarm:92,farm:92,thigh:192,shin:192}, speed:0.5 },
  curl:{ a:{uarm:88,farm:88}, b:{uarm:82,farm:-18} },
  ohp:{ a:{uarm:-138,farm:-92}, b:{uarm:-90,farm:-90} },
  row:{ a:{hipX:100,hipY:118,torso:-34,thigh:90,shin:90,uarm:82,farm:82},
        b:{hipX:100,hipY:118,torso:-34,thigh:90,shin:90,uarm:58,farm:-8} },
  rdl:{ a:{torso:-90,uarm:90,farm:90}, b:{hipX:100,hipY:116,torso:-38,uarm:72,farm:72,thigh:94,shin:92} },
  swing:{ a:{hipX:100,hipY:116,torso:-42,uarm:58,farm:58,thigh:94,shin:92},
          b:{torso:-90,uarm:32,farm:32}, speed:1.4 },
  facepull:{ a:{uarm:12,farm:12}, b:{uarm:-8,farm:-150} },
  lateral:{ a:{uarm:90,farm:90}, b:{uarm:3,farm:3} },
  pullup:{ a:{hipX:100,hipY:120,uarm:-90,farm:-90,thigh:92,shin:92},
           b:{hipX:100,hipY:110,uarm:-118,farm:-66,thigh:92,shin:92} },
  dip:{ a:{hipX:100,hipY:118,uarm:92,farm:92,thigh:18,shin:44},
        b:{hipX:100,hipY:132,uarm:118,farm:66,thigh:18,shin:44} },
  bench:{ a:{hipX:78,hipY:150,torso:2,thigh:205,shin:150,uarm:-90,farm:-90},
          b:{hipX:78,hipY:150,torso:2,thigh:205,shin:150,uarm:-90,farm:-138} },

  // ===== CORE =====
  crunch:{ a:{hipX:82,hipY:150,torso:-8,uarm:20,farm:20,thigh:-35,shin:55},
           b:{hipX:82,hipY:150,torso:-34,uarm:-12,farm:-42,thigh:-35,shin:55} },
  leg_raise:{ a:{hipX:100,hipY:150,torso:178,uarm:120,farm:120,thigh:6,shin:6},
              b:{hipX:100,hipY:150,torso:178,uarm:120,farm:120,thigh:-70,shin:-70} },
  mountain_climber:{ a:{hipX:96,hipY:120,torso:-12,uarm:92,farm:92,thigh:192,shin:192},
                     b:{hipX:96,hipY:120,torso:-12,uarm:92,farm:92,thigh:150,shin:120}, speed:1.5 },
  bicycle:{ a:{hipX:100,hipY:150,torso:175,uarm:150,farm:150,thigh:20,shin:60},
            b:{hipX:100,hipY:150,torso:175,uarm:150,farm:150,thigh:-40,shin:20}, speed:1.3 },
  side_plank:{ a:{hipX:100,hipY:130,torso:-26,uarm:92,farm:92,thigh:200,shin:200},
               b:{hipX:100,hipY:132,torso:-26,uarm:92,farm:92,thigh:200,shin:200}, speed:0.5 },
  bird_dog:{ a:{hipX:100,hipY:118,torso:-15,uarm:22,farm:22,thigh:158,shin:200},
             b:{hipX:100,hipY:120,torso:-15,uarm:26,farm:26,thigh:162,shin:200}, speed:0.5 },
  superman:{ a:{hipX:100,hipY:150,torso:-8,uarm:26,farm:16,thigh:196,shin:172},
             b:{hipX:100,hipY:146,torso:-8,uarm:20,farm:8,thigh:200,shin:166}, speed:0.6 },

  // ===== FUERZA (extra) =====
  glute_bridge:{ a:{hipX:100,hipY:150,torso:168,uarm:120,farm:120,thigh:60,shin:120},
                 b:{hipX:100,hipY:134,torso:162,uarm:120,farm:120,thigh:44,shin:132} },
  bulgarian:{ a:{uarm:88,farm:88,thigh:90,shin:90},
              b:{hipX:100,hipY:142,torso:-84,uarm:88,farm:88,thigh:58,shin:120} },
  triceps_ext:{ a:{uarm:-90,farm:-135}, b:{uarm:-90,farm:-90} },
  upright_row:{ a:{uarm:88,farm:88}, b:{uarm:48,farm:14} },

  // ===== ESTIRAMIENTOS / MOVILIDAD =====
  hamstring:{ a:{torso:-72,uarm:44,farm:44}, b:{torso:-40,uarm:20,farm:20}, speed:0.4 },
  quad:{ a:{thigh:90,shin:90,uarm:90,farm:90}, b:{thigh:90,shin:-18,uarm:90,farm:64}, speed:0.4 },
  hip_flexor:{ a:{hipX:100,hipY:132,torso:-85,thigh:55,shin:120}, b:{hipX:100,hipY:138,torso:-85,thigh:52,shin:122}, speed:0.4 },
  calf:{ a:{torso:-72,uarm:18,farm:18,thigh:112,shin:92}, b:{torso:-70,uarm:18,farm:18,thigh:114,shin:92}, speed:0.4 },
  chest_open:{ a:{uarm:150,farm:150}, b:{uarm:172,farm:172}, speed:0.4 },
  lat_side:{ a:{torso:-90,uarm:-80,farm:-80}, b:{torso:-68,uarm:-58,farm:-58}, speed:0.4 },
  glute_fig4:{ a:{hipX:100,hipY:150,torso:176,uarm:130,farm:130,thigh:-42,shin:18}, b:{hipX:100,hipY:150,torso:176,uarm:130,farm:130,thigh:-52,shin:12}, speed:0.4 },
  cat_cow:{ a:{hipX:100,hipY:118,torso:-16,uarm:80,farm:80,thigh:168,shin:168}, b:{hipX:100,hipY:126,torso:-26,uarm:80,farm:80,thigh:172,shin:172}, speed:0.5 },
  child_pose:{ a:{hipX:112,hipY:150,torso:-28,uarm:20,farm:20,thigh:205,shin:250}, b:{hipX:112,hipY:150,torso:-30,uarm:16,farm:16,thigh:205,shin:250}, speed:0.4 },
  cobra:{ a:{hipX:90,hipY:150,torso:-22,uarm:92,farm:92,thigh:190,shin:190}, b:{hipX:90,hipY:150,torso:-42,uarm:96,farm:96,thigh:190,shin:190}, speed:0.5 },
  neck:{ a:{torso:-90,uarm:90,farm:90}, b:{torso:-84,uarm:90,farm:90}, speed:0.4 },
  thoracic_rot:{ a:{hipX:100,hipY:120,torso:-15,uarm:60,farm:60,thigh:170,shin:170}, b:{hipX:100,hipY:120,torso:-15,uarm:-42,farm:-42,thigh:170,shin:170}, speed:0.5 },
  forward_fold:{ a:{torso:-78,uarm:20,farm:20}, b:{torso:-34,uarm:44,farm:44}, speed:0.4 },
  shoulder_circles:{ a:{uarm:40,farm:40}, b:{uarm:-40,farm:-40}, speed:0.8 },

  // ===== BAJO IMPACTO =====
  chair_squat:{ a:{uarm:35,farm:35}, b:{hipX:96,hipY:146,torso:-58,uarm:15,farm:15,thigh:40,shin:118} },
  wall_pushup:{ a:{torso:-90,uarm:10,farm:10}, b:{torso:-90,uarm:18,farm:-46} },
  marching:{ a:{uarm:70,farm:70,thigh:90,shin:90}, b:{uarm:70,farm:70,thigh:40,shin:70}, speed:1.2 },
  seated_knee:{ a:{hipX:96,hipY:120,torso:-90,uarm:70,farm:70,thigh:6,shin:92}, b:{hipX:96,hipY:120,torso:-90,uarm:70,farm:70,thigh:-28,shin:45}, speed:0.9 },

  // ===== EXPLOSIVOS / CARDIO =====
  jump_squat:{ a:{hipX:100,hipY:104,uarm:-40,farm:-40,thigh:92,shin:92}, b:{hipX:96,hipY:150,torso:-58,uarm:20,farm:20,thigh:40,shin:126}, speed:1.4 },
  push_press:{ a:{hipX:100,hipY:126,torso:-90,uarm:-135,farm:-92,thigh:70,shin:110}, b:{uarm:-90,farm:-90,thigh:90,shin:90}, speed:1.3 },
  thruster:{ a:{hipX:96,hipY:150,torso:-58,uarm:-130,farm:-96,thigh:40,shin:126}, b:{uarm:-90,farm:-90,thigh:90,shin:90}, speed:1.2 },

  // ===== PREVENCIÓN DE LESIONES / PREHAB =====
  band_pull_apart:{ a:{uarm:6,farm:6}, b:{uarm:2,farm:-14}, speed:0.8 },
  ext_rotation:{ a:{uarm:70,farm:12}, b:{uarm:70,farm:70}, speed:0.7 },
  wall_slide:{ a:{torso:-90,uarm:-40,farm:-40}, b:{torso:-90,uarm:-92,farm:-92}, speed:0.6 },
  clamshell:{ a:{hipX:100,hipY:150,torso:176,uarm:150,farm:150,thigh:-30,shin:30}, b:{hipX:100,hipY:150,torso:176,uarm:150,farm:150,thigh:-58,shin:6}, speed:0.7 },
  glute_med_raise:{ a:{hipX:100,hipY:150,torso:178,uarm:150,farm:150,thigh:2,shin:2}, b:{hipX:100,hipY:150,torso:178,uarm:150,farm:150,thigh:-24,shin:-24}, speed:0.7 },
  dead_bug:{ a:{hipX:100,hipY:150,torso:178,uarm:-70,farm:-70,thigh:-70,shin:-10}, b:{hipX:100,hipY:150,torso:178,uarm:120,farm:120,thigh:6,shin:60}, speed:0.6 },
  ankle_mob:{ a:{hipX:100,hipY:130,torso:-85,thigh:60,shin:120}, b:{hipX:100,hipY:136,torso:-85,thigh:48,shin:126}, speed:0.5 },
  nordic_curl:{ a:{hipX:100,hipY:120,torso:-90,thigh:90,shin:90,uarm:80,farm:80}, b:{hipX:100,hipY:120,torso:-52,thigh:90,shin:90,uarm:40,farm:40}, speed:0.4 },
  scapular_pushup:{ a:{hipX:96,hipY:122,torso:-12,uarm:92,farm:92,thigh:192,shin:192}, b:{hipX:96,hipY:118,torso:-12,uarm:92,farm:92,thigh:192,shin:192}, speed:0.6 },
  calf_raise_prehab:{ a:{hipX:100,hipY:122,uarm:70,farm:70}, b:{hipX:100,hipY:112,uarm:70,farm:70}, speed:0.7 },

  // ===== MOVILIDAD (FRC) + CONTROL POSTURAL =====
  worlds_greatest:{ a:{hipX:100,hipY:140,torso:-70,uarm:70,farm:70,thigh:55,shin:120}, b:{hipX:100,hipY:140,torso:-50,uarm:-70,farm:-70,thigh:55,shin:120}, speed:0.45 },
  hip_9090:{ a:{hipX:100,hipY:150,torso:-90,uarm:40,farm:40,thigh:20,shin:70}, b:{hipX:100,hipY:150,torso:-90,uarm:40,farm:40,thigh:-30,shin:20}, speed:0.5 },
  cossack:{ a:{uarm:35,farm:35,thigh:90,shin:90}, b:{hipX:112,hipY:150,torso:-64,uarm:20,farm:20,thigh:40,shin:120}, speed:0.5 },
  bird_dog_adv:{ a:{hipX:100,hipY:118,torso:-15,uarm:22,farm:22,thigh:158,shin:200}, b:{hipX:100,hipY:120,torso:-15,uarm:20,farm:20,thigh:162,shin:205}, speed:0.45 },
  side_plank_rotation:{ a:{hipX:100,hipY:130,torso:-26,uarm:-70,farm:-70,thigh:200,shin:200}, b:{hipX:100,hipY:132,torso:-26,uarm:40,farm:120,thigh:200,shin:200}, speed:0.6 },
  single_leg_bridge:{ a:{hipX:100,hipY:150,torso:168,uarm:120,farm:120,thigh:60,shin:120}, b:{hipX:100,hipY:132,torso:162,uarm:120,farm:120,thigh:6,shin:6}, speed:0.7 },

  // ===== Catálogo Elite / Fuerza útil: animaciones propias =====
  // Sentadillas (varían brazos y profundidad)
  sentadilla_trasera:{ a:{uarm:-120,farm:-158}, b:{hipX:96,hipY:150,torso:-62,uarm:-120,farm:-158,thigh:40,shin:128} },
  front_squat:{ a:{uarm:-55,farm:-150}, b:{hipX:96,hipY:150,torso:-70,uarm:-55,farm:-150,thigh:42,shin:126} },
  sentadilla_copa:{ a:{uarm:55,farm:-40}, b:{hipX:96,hipY:150,torso:-64,uarm:55,farm:-40,thigh:42,shin:126} },
  deep_squat:{ a:{uarm:40,farm:40}, b:{hipX:96,hipY:162,torso:-56,uarm:16,farm:16,thigh:28,shin:134} },
  // Bisagra de cadera / peso muerto
  peso_muerto_convencional:{ a:{torso:-90,uarm:90,farm:90}, b:{hipX:100,hipY:140,torso:-30,uarm:74,farm:74,thigh:66,shin:104} },
  peso_muerto_hexagonal:{ a:{torso:-90,uarm:90,farm:90}, b:{hipX:100,hipY:140,torso:-40,uarm:88,farm:88,thigh:66,shin:104} },
  buenos_dias:{ a:{uarm:-120,farm:-158,torso:-90}, b:{hipX:100,hipY:122,torso:-32,uarm:-120,farm:-158,thigh:86,shin:92} },
  single_leg_dl:{ a:{torso:-90,uarm:90,farm:90}, b:{hipX:100,hipY:116,torso:-26,uarm:78,farm:78,thigh:42,shin:16} },
  step_ups_peso:{ a:{uarm:88,farm:88,thigh:90,shin:90}, b:{hipX:100,hipY:120,uarm:88,farm:88,thigh:40,shin:96} },
  hip_thrust:{ a:{hipX:100,hipY:150,torso:150,uarm:120,farm:120,thigh:52,shin:126}, b:{hipX:100,hipY:134,torso:160,uarm:120,farm:120,thigh:40,shin:132} },
  paseo_granjero:{ a:{uarm:90,farm:90,thigh:88,shin:88}, b:{uarm:90,farm:90,thigh:70,shin:96}, speed:1.1 },
  // Empuje (pecho / hombro)
  press_banca_inclinado:{ a:{hipX:82,hipY:150,torso:-28,thigh:200,shin:150,uarm:-90,farm:-90}, b:{hipX:82,hipY:150,torso:-28,thigh:200,shin:150,uarm:-90,farm:-135} },
  press_banca_declinado:{ a:{hipX:74,hipY:150,torso:24,thigh:210,shin:150,uarm:-90,farm:-90}, b:{hipX:74,hipY:150,torso:24,thigh:210,shin:150,uarm:-90,farm:-135} },
  aperturas_mancuernas:{ a:{hipX:80,hipY:150,torso:2,thigh:205,shin:150,uarm:-20,farm:-20}, b:{hipX:80,hipY:150,torso:2,thigh:205,shin:150,uarm:-90,farm:-90} },
  pullover_mancuerna:{ a:{hipX:80,hipY:150,torso:2,thigh:205,shin:150,uarm:-90,farm:-90}, b:{hipX:80,hipY:150,torso:2,thigh:205,shin:150,uarm:-150,farm:-150}, speed:0.7 },
  press_hombros_sentado:{ a:{hipX:100,hipY:132,torso:-90,uarm:-135,farm:-92,thigh:20,shin:110}, b:{hipX:100,hipY:132,torso:-90,uarm:-90,farm:-90,thigh:20,shin:110} },
  // Tracción (espalda / deltoide posterior)
  remo_una_mano:{ a:{hipX:100,hipY:120,torso:-30,thigh:70,shin:90,uarm:84,farm:84}, b:{hipX:100,hipY:120,torso:-30,thigh:70,shin:90,uarm:70,farm:0} },
  pajaros:{ a:{hipX:100,hipY:118,torso:-32,thigh:90,shin:90,uarm:70,farm:70}, b:{hipX:100,hipY:118,torso:-32,thigh:90,shin:90,uarm:6,farm:6} },
  // Tríceps
  patada_triceps:{ a:{hipX:100,hipY:118,torso:-32,thigh:90,shin:90,uarm:40,farm:120}, b:{hipX:100,hipY:118,torso:-32,thigh:90,shin:90,uarm:40,farm:20} },
  // Core con peso
  side_bends:{ a:{torso:-90,uarm:90,farm:90}, b:{torso:-66,uarm:96,farm:96}, speed:0.7 },
  russian_twists_disco:{ a:{hipX:96,hipY:150,torso:-52,uarm:20,farm:-30,thigh:-30,shin:40}, b:{hipX:96,hipY:150,torso:-52,uarm:60,farm:10,thigh:-30,shin:40}, speed:1.2 },

  // ===== Calentamiento y funcional/WOD (respaldo 2D de los vídeos 3D) =====
  leg_swings:{ a:{uarm2:0,farm2:0,thigh:28,shin:40,thigh2:90,shin2:90}, b:{uarm2:0,farm2:0,thigh:128,shin:118,thigh2:90,shin2:90} },
  hip_circles:{ frames:[
    {hipX:104,torso:-86,uarm:125,farm:40,thigh:88,shin:92},
    {hipX:100,hipY:118,torso:-96,uarm:125,farm:40,thigh:92,shin:90},
    {hipX:96,torso:-94,uarm:125,farm:40,thigh:94,shin:88},
    {hipX:100,hipY:122,torso:-84,uarm:125,farm:40,thigh:90,shin:92} ], speed:1.2 },
  inchworm:{ frames:[
    {},
    {torso:70,uarm:90,farm:90},
    {hipX:92,hipY:116,torso:30,uarm:78,farm:78,thigh:122,shin:122},
    {hipX:96,hipY:122,torso:-12,uarm:92,farm:92,thigh:192,shin:192},
    {hipX:92,hipY:116,torso:30,uarm:78,farm:78,thigh:122,shin:122},
    {torso:70,uarm:90,farm:90} ], speed:0.9 },
  monster_walk:{ a:{hipY:134,torso:-72,uarm:40,farm:-20,thigh:52,shin:118,thigh2:72,shin2:106},
                 b:{hipY:134,torso:-72,uarm:40,farm:-20,thigh:72,shin:106,thigh2:52,shin2:118}, prop:'legband', speed:1.1 },
  burpee:{ frames:[
    {uarm:90,farm:90},
    {hipX:96,hipY:150,torso:-62,uarm:80,farm:80,thigh:40,shin:128},
    {hipX:96,hipY:122,torso:-12,uarm:92,farm:92,thigh:192,shin:192},
    {hipX:96,hipY:132,torso:-12,uarm:120,farm:62,thigh:192,shin:192},
    {hipX:96,hipY:122,torso:-12,uarm:92,farm:92,thigh:192,shin:192},
    {hipX:96,hipY:150,torso:-62,uarm:80,farm:80,thigh:40,shin:128},
    {hipY:100,uarm:-92,farm:-92,thigh:92,shin:98} ], speed:1.3 },
  jumping_jacks:{ a:{uarm:82,farm:84,uarm2:98,farm2:96,thigh:88,shin:89,thigh2:92,shin2:91},
                  b:{hipY:112,uarm:-58,farm:-62,uarm2:-122,farm2:-118,thigh:76,shin:76,thigh2:104,shin2:104}, speed:1.6 },
  jump_rope:{ a:{hipY:114,uarm:100,farm:20,uarm2:100,farm2:20,thigh:94,shin:100,thigh2:94,shin2:100},
              b:{hipY:122,uarm:100,farm:20,uarm2:100,farm2:20,thigh:78,shin:104,thigh2:78,shin2:104}, prop:'rope', speed:2 },
  shadow_boxing:{ frames:[
    {uarm:62,farm:-100,uarm2:72,farm2:-108,thigh:80,shin:96,thigh2:102,shin2:90},
    {uarm:2,farm:0,uarm2:72,farm2:-108,thigh:80,shin:96,thigh2:102,shin2:90,torso:-94},
    {uarm:62,farm:-100,uarm2:72,farm2:-108,thigh:80,shin:96,thigh2:102,shin2:90},
    {uarm:62,farm:-100,uarm2:-2,farm2:0,thigh:80,shin:96,thigh2:104,shin2:92,torso:-82} ], speed:1.6 },
};

const BONES=[['head','sh'],['sh','hip'],['sh','el'],['el','ha'],['hip','kn'],['kn','an']];

// Alias: ejercicios nuevos (barra/mancuernas) reutilizan una animación equivalente.
const DEMO_ALIAS = {
  sentadilla_trasera:'squat', sentadilla_copa:'chair_squat', peso_muerto_convencional:'rdl',
  peso_muerto_hexagonal:'rdl', buenos_dias:'rdl', step_ups_peso:'lunge', paseo_granjero:'marching',
  press_banca_inclinado:'bench', press_banca_declinado:'bench', press_banca_cerrado:'bench',
  press_mancuernas:'bench', aperturas_mancuernas:'bench', pullover_mancuerna:'bench',
  remo_pendlay:'row', remo_barra_hexagonal:'row', remo_una_mano:'row', remo_soporte_pecho:'row',
  encogimientos_hexagonal:'upright_row', press_hombros_sentado:'ohp', elevaciones_frontales:'lateral',
  pajaros:'facepull', extension_tras_nuca:'triceps_ext', patada_triceps:'triceps_ext',
  curl_alterno_mancuernas:'curl', curl_martillo:'curl', curl_arana:'curl', curl_concentrado:'curl',
  russian_twists_disco:'bicycle', crunch_peso:'crunch', side_bends:'superman',
  // Bloque "fuerza útil" (endurance)
  deep_squat:'squat', front_squat:'squat', trx_squat:'chair_squat', single_leg_press:'squat',
  bulgarian_end:'bulgarian', bulgarian_jump:'bulgarian', hip_thrust:'glute_bridge',
  single_leg_dl:'rdl', trx_row:'row', kb_swing_end:'swing', scap_dips:'dip',
  plank_static:'plank', plank_dynamic:'plank',
  // Calentamiento y funcional/WOD (movimiento equivalente)
  squat_to_stand:'squat', band_dislocates:'shoulder_circles', ytw:'superman',
  bear_crawl:'mountain_climber', high_knees:'marching', caminata:'marching', skater:'lunge', sit_up:'crunch',
  db_snatch:'swing', db_clean_press:'thruster', renegade_row:'row',
  // Landmine (respaldo 2D si no carga el vídeo 3D)
  landmine_press:'ohp', landmine_squat:'sentadilla_copa', landmine_row:'row', landmine_rotation:'russian_twists_disco',
  landmine_thruster:'thruster', landmine_reverse_lunge:'lunge', landmine_rdl:'rdl', landmine_meadows_row:'row',
  landmine_chest_press:'bench', sentadilla_sumo:'sentadilla_copa',
  // Máquinas, poleas y cardio (respaldo 2D si no carga el vídeo 3D)
  press_pecho_maquina:'bench', aperturas_maquina:'pajaros', jalon_pecho:'pullup', remo_polea_baja:'row', extension_cuadriceps:'seated_knee',
  curl_femoral:'nordic_curl', prensa_piernas:'squat', sentadilla_smith:'sentadilla_trasera', press_banca_smith:'bench', pull_through_polea:'rdl',
  triceps_polea:'triceps_ext', curl_polea:'curl', face_pull_polea:'facepull', elevacion_lateral_polea:'lateral', cruce_poleas:'pajaros',
  pallof_press:'ext_rotation', caminadora:'marching', bici_estatica:'seated_knee', eliptica:'marching', remo_ergometro:'row',
  // Guía IPT 2026
  press_inclinado_mancuernas:'press_banca_inclinado', press_inclinado_maquina:'press_banca_inclinado', press_declinado_maquina:'press_banca_declinado',
  fondos_paralelas:'dip', fondos_maquina:'dip', jalon_neutro:'pullup', remo_alto_unilateral_polea:'pullup', jalon_unilateral_maquina:'pullup',
  jalon_unilateral_rodilla:'pullup', pullover_polea_rodillas:'pullover_mancuerna', pullover_unilateral_polea:'pullover_mancuerna',
  remo_unilateral_rodilla_polea:'remo_una_mano', encogimientos_polea:'upright_row', jalon_maquina:'pullup', remo_polea_prono:'row',
  remo_barra_prono:'row', remo_smith:'row', remo_invertido:'row',
  // Tren superior con peso corporal y estiramientos del bloque de flexibilidad
  pushup_knees:'pushup', pushup_diamond:'pushup', pushup_decline:'pushup', pushup_archer:'pushup', pike_pushup:'pushup', table_row:'row',
  triceps_stretch:'lat_side', shoulder_cross:'chest_open', forearm_stretch:'chest_open', adductor_stretch:'hamstring', triceps_polea_unilateral:'triceps_ext', triceps_katana:'triceps_ext',
  extension_unilateral_mancuerna:'triceps_ext', press_frances_mancuernas:'triceps_ext', press_frances_barra:'triceps_ext', press_jm:'bench',
  curl_barra_z:'curl', curl_inclinado:'curl', curl_predicador:'curl', curl_predicador_unilateral:'curl', curl_bayesian:'curl',
  press_militar_barra:'press_hombros_sentado', press_hombro_maquina:'press_hombros_sentado', press_militar_smith:'press_hombros_sentado',
  landmine_press_rodillas:'ohp', elevacion_lateral_apoyado:'lateral', elevacion_lateral_sentado:'lateral', pajaros_polea:'pajaros',
  pajaros_maquina:'pajaros', curl_muneca:'curl', extension_muneca:'curl', sentadilla_hack:'squat', sentadilla_pendular:'deep_squat',
  sissy_squat:'squat', curl_femoral_sentado:'seated_knee', hip_thrust_smith:'hip_thrust', hiperextension_gluteo:'superman',
  bulgara_smith:'bulgarian', patada_gluteo_polea:'glute_bridge', patada_lateral_polea:'glute_med_raise', abduccion_maquina:'clamshell',
  aduccion_maquina:'clamshell', talones_prensa:'calf_raise_prehab', talones_sentado_maquina:'calf_raise_prehab', talones_smith:'calf_raise_prehab',
  crunch_polea:'crunch', elevacion_rodillas:'leg_raise', rueda_abdominal:'plank', hiperextension:'superman',
  // Halterofilia y CrossFit (respaldo 2D si no carga el vídeo 3D)
  jump_shrug:'swing', high_pull:'upright_row', hang_power_clean:'thruster', power_clean:'rdl', push_jerk:'ohp',
  overhead_squat:'squat', hang_power_snatch:'swing', hollow_hold:'leg_raise', box_jump:'jump_squat',
};
// Devuelve la clave de animación válida para un id (directa o por alias), o null.
export function resolveDemo(id){
  if(DEMOS[id]) return id;
  const a=DEMO_ALIAS[id];
  return (a && DEMOS[a]) ? a : null;
}

// Lee un color de las variables CSS del tema (con fallback), para que las
// demostraciones combinen con la identidad visual actual.
function themeColors(canvas){
  let accent='#ff5a1f', accent2='#ffd21e', skin='#f1f5f9';
  try{
    const cs=getComputedStyle(canvas);
    const a=cs.getPropertyValue('--accent').trim(); if(a) accent=a;
    const b=cs.getPropertyValue('--accent2').trim(); if(b) accent2=b;
  }catch{}
  return {accent, accent2, skin};
}

export function createDemoPlayer(canvas){
  const ctx=canvas.getContext('2d');
  let raf=null, ex=null, start=0;
  let col=themeColors(canvas);

  function frame(now){
    if(!ex){ return; }
    const d=DEMOS[ex], speed=d?.speed || 1;
    const period=(d?.frames ? 1100*d.frames.length : 2200)/speed;   // ~1,1 s por fase
    render(((now-start)%period)/period);
    raf=requestAnimationFrame(frame);
  }

  // Dibuja un hueso como cápsula redondeada (más grueso = más cuerpo, menos "monigote").
  function limb(X,Y,a,b,w){
    ctx.lineWidth=w; ctx.beginPath();
    ctx.moveTo(X(a),Y(a)); ctx.lineTo(X(b),Y(b)); ctx.stroke();
  }

  function render(phase){
    const d=DEMOS[ex]; if(!d) return;
    const pts=build(poseAt(d, phase));
    const W=canvas.width, H=canvas.height;
    ctx.clearRect(0,0,W,H);
    const sx=W/200, sy=H/220, s=(sx+sy)/2;
    const X=p=>p[0]*sx, Y=p=>p[1]*sy;
    ctx.lineCap='round'; ctx.lineJoin='round';

    // suelo con sombra suave del cuerpo
    ctx.fillStyle='rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.ellipse(X(pts.hip), 194*sy, 46*sx, 6*sy, 0, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.08)'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(0,192*sy); ctx.lineTo(W,192*sy); ctx.stroke();

    // --- lado lejano (offset y más tenue → sensación de volumen/3D) ---
    const off=7*sx;
    ctx.save(); ctx.translate(off,0); ctx.globalAlpha=0.35;
    ctx.strokeStyle=col.accent;
    limb(X,Y,pts.sh,pts.el2,9*s); limb(X,Y,pts.el2,pts.ha2,7*s);
    limb(X,Y,pts.hip,pts.kn2,11*s); limb(X,Y,pts.kn2,pts.an2,9*s);
    if(d.prop==='db' && d.both) dumbbell(X(pts.ha2), Y(pts.ha2), s);
    ctx.restore();

    // --- material: banda entre las manos o cuerda que pasa bajo los pies ---
    if(d.prop==='band'){
      ctx.strokeStyle=col.skin; ctx.globalAlpha=.85; ctx.lineWidth=3*s;
      ctx.beginPath(); ctx.moveTo(X(pts.ha),Y(pts.ha)); ctx.lineTo(X(pts.ha2)+off,Y(pts.ha2)); ctx.stroke(); ctx.globalAlpha=1;
    }
    if(d.prop==='legband'){
      ctx.strokeStyle=col.skin; ctx.globalAlpha=.85; ctx.lineWidth=3*s;
      ctx.beginPath(); ctx.moveTo(X(pts.kn),Y(pts.kn)); ctx.lineTo(X(pts.kn2)+off,Y(pts.kn2)); ctx.stroke(); ctx.globalAlpha=1;
    }
    if(d.prop==='rope'){
      const lo=Math.max(pts.an[1], pts.an2[1])+6, hi=Math.min(pts.head[1])-14;
      const yy = lerp(lo, hi, (1-Math.cos(phase*2*Math.PI))/2);   // la cuerda sube y baja
      ctx.strokeStyle=col.skin; ctx.globalAlpha=.7; ctx.lineWidth=2.5*s;
      ctx.beginPath(); ctx.moveTo(X(pts.ha),Y(pts.ha));
      ctx.quadraticCurveTo(X(pts.hip)+(yy<pts.hip[1]?-34:-22)*sx, yy*sy, X(pts.ha2)+off,Y(pts.ha2)); ctx.stroke(); ctx.globalAlpha=1;
    }

    // --- torso relleno (cápsula) ---
    ctx.globalAlpha=1; ctx.strokeStyle=col.accent2; ctx.lineWidth=22*s;
    ctx.beginPath(); ctx.moveTo(X(pts.hip),Y(pts.hip)); ctx.lineTo(X(pts.sh),Y(pts.sh)); ctx.stroke();

    // --- lado cercano ---
    ctx.strokeStyle=col.accent;
    limb(X,Y,pts.sh,pts.el,10*s); limb(X,Y,pts.el,pts.ha,8*s);
    limb(X,Y,pts.hip,pts.kn,12*s); limb(X,Y,pts.kn,pts.an,10*s);

    if(d.prop==='db') dumbbell(X(pts.ha), Y(pts.ha), s);

    // articulaciones
    ctx.fillStyle=col.accent2;
    for(const k of ['sh','el','ha','hip','kn','an']){
      ctx.beginPath(); ctx.arc(X(pts[k]),Y(pts[k]),4.5*s,0,Math.PI*2); ctx.fill();
    }
    // cuello + cabeza
    ctx.strokeStyle=col.skin; ctx.lineWidth=7*s;
    ctx.beginPath(); ctx.moveTo(X(pts.sh),Y(pts.sh)); ctx.lineTo(X(pts.head),Y(pts.head)); ctx.stroke();
    ctx.fillStyle=col.skin;
    ctx.beginPath(); ctx.arc(X(pts.head),Y(pts.head),11*s,0,Math.PI*2); ctx.fill();
  }

  // Mancuerna en la mano (barra corta + dos discos)
  function dumbbell(x, y, s){
    ctx.save(); ctx.strokeStyle=col.skin; ctx.lineWidth=3*s;
    ctx.beginPath(); ctx.moveTo(x-8*s,y); ctx.lineTo(x+8*s,y); ctx.stroke();
    ctx.fillStyle=col.skin; ctx.fillRect(x-11*s,y-5*s,4*s,10*s); ctx.fillRect(x+7*s,y-5*s,4*s,10*s);
    ctx.restore();
  }

  return {
    play(id, still=false, at=null){   // at: fase concreta (0-1) para un fotograma fijo
      ex=resolveDemo(id)||id; col=themeColors(canvas); cancelAnimationFrame(raf); raf=null;
      if(still){ render(at ?? (DEMOS[ex]?.frames ? 0.25 : 0.5)); return; }         // reducir movimiento: fotograma estático
      start=performance.now(); raf=requestAnimationFrame(frame);
    },
    stop(){ cancelAnimationFrame(raf); raf=null; ex=null; ctx.clearRect(0,0,canvas.width,canvas.height); },
  };
}
