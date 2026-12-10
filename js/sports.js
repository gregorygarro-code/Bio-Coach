// Perfiles de deporte por familias: el conocimiento del deporte entra como DATOS que lee el motor en cascada
// (js/cascade.js), no como pantallas. Un deporte hereda el perfil de su familia y ajusta 1-2 campos.
// Módulo puro, sin DOM.
//
// Campos de una familia:
//  qualities  cualidades prioritarias, en orden (fuerza · potencia · fuerza_resistencia · isometria · resistencia)
//  patterns   patrones de fuerza que van primero en la sesión (escaleras de exercises.js: squat, lunge, hinge…)
//  signature  ejercicios «firma» que se reservan en la parte principal según el tipo de bloque
//             (fuerza: base específica · transferencia: potencia y gestos del deporte)
//  power      ejercicios explosivos preferidos para el inicio de la sesión (bloques con potencia)
//  prehab     prevención de sus zonas de riesgo: van en la activación del calentamiento (rotan entre sesiones)
//  mobility   movilidad clave: va primero en el calentamiento
//  cond       bloque funcional con la relación esfuerzo-pausa del deporte (intervalos; null = sin bloque)
//  condEx     ejercicios preferidos para ese bloque funcional
//  cardio     cardio final suave: 'auto' o '' (los deportes de resistencia ya hacen su volumen aeróbico)
//  risk       zonas de lesión más frecuentes (texto para el coach)
//
// Referencias (resumen en research/ y en la ficha técnica): BJJ — Andreato 2017 (perfil físico), Andreato 2015/2017
// (esfuerzo-pausa 6:1 a 13:1), Øvretveit 2018 (fuerza máxima en grapplers); equipo — van der Horst 2015 y Petersen 2011
// (nórdico e isquiosurales); resistencia — Rønnestad y Mujika 2014, Blagrove 2018 (fuerza y economía de carrera);
// raqueta — epicondilalgia y manguito rotador: excéntricos de muñeca y rotación externa; mixto (CrossFit, HYROX) —
// módulo Crossfitness IPT 2026 (research/ref_crossfitness_ipt.md): lesiones de hombro, zona lumbar y rodilla
// (Weisenthal 2014, Mehrab 2017), más en principiantes (Larsen 2020). Los olímpicos con barra son `technical` en el
// catálogo: solo entran con nivel avanzado; el resto de niveles recibe la alternativa con mancuerna o salto.
// Las relaciones de trabajo y pausa del bloque funcional son orientativas: aproximan la del deporte dentro de una
// sesión de fuerza.

export const QUALITY_LABEL = { fuerza:'fuerza máxima', potencia:'potencia', fuerza_resistencia:'fuerza-resistencia',
  isometria:'fuerza isométrica y agarre', resistencia:'resistencia', reactiva:'fuerza reactiva' };

export const FAMILIES = {
  agarre: {
    label:'Agarre y lucha', desc:'Jiu-jitsu, judo, lucha',
    qualities:['fuerza', 'isometria', 'fuerza_resistencia', 'potencia'],
    patterns:['hinge', 'hpull', 'squat', 'vpull', 'hpush', 'lunge', 'vpush'],
    signature:{ fuerza:['paseo_granjero', 'pallof_press', 'hip_thrust'], transferencia:['landmine_rotation', 'landmine_press', 'paseo_granjero', 'hip_thrust'] },
    power:['swing', 'kb_swing_end', 'jump_squat', 'db_clean_press', 'hang_power_clean'],
    prehab:['ext_rotation', 'glute_med_raise', 'ytw', 'extension_muneca'],
    mobility:['hip_9090', 'thoracic_rot', 'worlds_greatest', 'band_dislocates'],
    cond:{ work:50, rest:10, intervals:6, label:'Intervalos de lucha 50/10' }, condEx:['bear_crawl', 'burpee', 'mountain_climber', 'jump_squat'],
    cardio:'auto',
    risk:'rodilla, hombro, codo (palancas), dedos y costillas',
  },
  golpeo: {
    label:'Golpeo', desc:'Boxeo, muay thai, kickboxing, karate, taekwondo',
    qualities:['potencia', 'fuerza_resistencia', 'fuerza', 'resistencia'],
    patterns:['squat', 'hpush', 'hinge', 'hpull', 'lunge', 'vpush', 'vpull'],
    signature:{ fuerza:['pallof_press', 'single_leg_dl', 'landmine_press'], transferencia:['landmine_press', 'landmine_rotation', 'skater', 'push_press'] },
    power:['push_press', 'jump_squat', 'skater', 'db_snatch'],
    prehab:['ext_rotation', 'ytw', 'extension_muneca', 'calf_raise_prehab'],
    mobility:['hip_9090', 'thoracic_rot', 'leg_swings', 'band_dislocates'],
    cond:{ work:40, rest:20, intervals:6, label:'Asaltos cortos 40/20' }, condEx:['shadow_boxing', 'jump_rope', 'high_knees', 'burpee'],
    cardio:'auto',
    risk:'hombro, muñeca y mano, tobillo, rodilla y cuello',
  },
  raqueta: {
    label:'Raqueta', desc:'Tenis, pádel, squash, bádminton',
    qualities:['potencia', 'reactiva', 'fuerza', 'fuerza_resistencia'],
    patterns:['lunge', 'hinge', 'squat', 'hpull', 'vpush', 'hpush', 'vpull'],
    signature:{ fuerza:['bulgarian', 'remo_una_mano', 'pallof_press'], transferencia:['landmine_rotation', 'skater', 'bulgarian_jump', 'pallof_press'] },
    power:['skater', 'jump_squat', 'bulgarian_jump', 'db_snatch', 'box_jump'],
    prehab:['ext_rotation', 'extension_muneca', 'calf_raise_prehab', 'ytw'],
    mobility:['thoracic_rot', 'hip_9090', 'band_dislocates', 'ankle_mob'],
    cond:{ work:10, rest:20, intervals:12, label:'Puntos 10/20' }, condEx:['skater', 'high_knees', 'jumping_jacks', 'mountain_climber'],
    cardio:'auto',
    risk:'hombro (manguito), codo (epicondilitis), muñeca, tobillo y tendón de Aquiles',
  },
  equipo: {
    label:'Equipo (sprints y cambios de dirección)', desc:'Fútbol, baloncesto, vóley, rugby',
    qualities:['potencia', 'fuerza', 'reactiva', 'fuerza_resistencia'],
    patterns:['squat', 'hinge', 'lunge', 'hpush', 'hpull', 'vpull', 'vpush'],
    signature:{ fuerza:['nordic_curl', 'single_leg_dl', 'hip_thrust'], transferencia:['skater', 'bulgarian_jump', 'nordic_curl', 'lunge'] },
    power:['jump_squat', 'bulgarian_jump', 'skater', 'swing', 'hang_power_clean', 'box_jump'],
    prehab:['calf_raise_prehab', 'glute_med_raise', 'ankle_mob', 'clamshell'],
    mobility:['hip_9090', 'leg_swings', 'ankle_mob', 'worlds_greatest'],
    cond:{ work:15, rest:30, intervals:8, label:'Sprints repetidos 15/30' }, condEx:['high_knees', 'skater', 'burpee', 'jump_squat'],
    cardio:'auto',
    risk:'tobillo, rodilla (ligamento cruzado), isquiosurales e ingle',
  },
  resistencia: {
    label:'Resistencia', desc:'Running, ciclismo, natación, triatlón',
    qualities:['fuerza', 'reactiva', 'fuerza_resistencia'],
    patterns:['squat', 'hinge', 'lunge', 'hpull', 'hpush', 'vpull', 'vpush'],
    signature:{ fuerza:['step_ups_peso', 'single_leg_dl', 'calf_raise_prehab'], transferencia:['jump_squat', 'skater', 'step_ups_peso', 'side_plank'] },
    power:['jump_squat', 'skater', 'bulgarian_jump', 'box_jump'],
    prehab:['calf_raise_prehab', 'glute_med_raise', 'clamshell', 'ankle_mob'],
    mobility:['hip_9090', 'ankle_mob', 'leg_swings', 'thoracic_rot'],
    cond:null,                 // su volumen aeróbico ya lo hace en su deporte
    cardio:'',
    risk:'rodilla, tobillo y tendón de Aquiles, cadera y zona lumbar',
  },
  rotacion: {
    label:'Rotación y lanzamiento', desc:'Golf, béisbol, softbol, lanzamientos',
    qualities:['potencia', 'fuerza', 'isometria'],
    patterns:['hinge', 'lunge', 'hpull', 'squat', 'hpush', 'vpull', 'vpush'],
    signature:{ fuerza:['pallof_press', 'single_leg_dl', 'remo_una_mano'], transferencia:['landmine_rotation', 'side_plank_rotation', 'skater', 'pallof_press'] },
    power:['swing', 'db_snatch', 'skater'],
    prehab:['ext_rotation', 'ytw', 'glute_med_raise', 'dead_bug'],
    mobility:['thoracic_rot', 'hip_9090', 'worlds_greatest', 'band_dislocates'],
    cond:null,
    cardio:'auto',
    risk:'zona lumbar, hombro, codo, muñeca y cadera',
  },
  mixto: {
    label:'Fitness mixto', desc:'CrossFit, HYROX, carreras de obstáculos',
    qualities:['fuerza', 'potencia', 'fuerza_resistencia', 'resistencia'],
    patterns:['squat', 'hinge', 'vpush', 'vpull', 'hpush', 'hpull', 'lunge'],
    // Olímpicos primero (avanzados); detrás, sus alternativas sin barra técnica para el resto de niveles
    signature:{ fuerza:['front_squat', 'overhead_squat', 'pullup', 'peso_muerto_convencional'],
                transferencia:['hang_power_clean', 'push_jerk', 'hang_power_snatch', 'box_jump', 'thruster', 'push_press'] },
    power:['hang_power_clean', 'power_clean', 'hang_power_snatch', 'push_jerk', 'jump_shrug', 'box_jump', 'db_snatch', 'swing'],
    prehab:['ext_rotation', 'ytw', 'dead_bug', 'glute_med_raise'],
    mobility:['thoracic_rot', 'band_dislocates', 'ankle_mob', 'hip_9090'],
    cond:{ work:40, rest:20, intervals:8, label:'MetCon 40/20' }, condEx:['box_jump', 'burpee', 'jump_rope', 'thruster'],
    cardio:'auto',
    risk:'hombro, zona lumbar y rodilla (más en principiantes)',
  },
};

// Deportes: familia + ajustes propios (el resto se hereda). `also` mezcla una segunda familia (p. ej. MMA).
export const SPORTS = {
  bjj:        { label:'Jiu-jitsu brasileño', family:'agarre' },
  judo:       { label:'Judo', family:'agarre', power:['jump_squat', 'swing', 'db_clean_press'] },
  lucha:      { label:'Lucha', family:'agarre' },
  mma:        { label:'MMA (artes marciales mixtas)', family:'agarre', also:'golpeo', cond:{ work:40, rest:20, intervals:6, label:'Asaltos cortos 40/20' } },
  boxeo:      { label:'Boxeo', family:'golpeo' },
  muay_thai:  { label:'Muay thai / kickboxing', family:'golpeo' },
  marciales:  { label:'Karate / taekwondo', family:'golpeo', prehab:['calf_raise_prehab', 'glute_med_raise', 'ext_rotation', 'ankle_mob'] },
  tenis:      { label:'Tenis', family:'raqueta' },
  padel:      { label:'Pádel', family:'raqueta' },
  futbol:     { label:'Fútbol', family:'equipo' },
  baloncesto: { label:'Baloncesto', family:'equipo' },
  voleibol:   { label:'Vóley', family:'equipo', prehab:['ext_rotation', 'calf_raise_prehab', 'glute_med_raise', 'ankle_mob'], risk:'tobillo, rodilla (tendón rotuliano) y hombro' },
  rugby:      { label:'Rugby / fútbol americano', family:'equipo', also:'agarre' },
  running:    { label:'Running / trail', family:'resistencia' },
  ciclismo:   { label:'Ciclismo', family:'resistencia', signature:{ fuerza:['step_ups_peso', 'single_leg_dl', 'hip_thrust'], transferencia:['jump_squat', 'step_ups_peso', 'side_plank', 'bulgarian'] },
                risk:'rodilla, zona lumbar y cuello (postura)' },
  natacion:   { label:'Natación', family:'resistencia', patterns:['vpull', 'hpull', 'hinge', 'squat', 'vpush', 'hpush', 'lunge'],
                signature:{ fuerza:['pullup', 'remo_una_mano', 'pallof_press'], transferencia:['jump_squat', 'remo_una_mano', 'side_plank', 'pullup'] },
                prehab:['ext_rotation', 'ytw', 'band_pull_apart', 'wall_slide'], mobility:['thoracic_rot', 'band_dislocates', 'ankle_mob', 'hip_9090'],
                risk:'hombro (nadador), zona lumbar y rodilla (braza)' },
  triatlon:   { label:'Triatlón', family:'resistencia', prehab:['calf_raise_prehab', 'ext_rotation', 'glute_med_raise', 'ytw'] },
  golf:       { label:'Golf', family:'rotacion' },
  beisbol:    { label:'Béisbol / softbol', family:'rotacion', power:['swing', 'db_snatch', 'skater', 'jump_squat'] },
  crossfit:   { label:'CrossFit / crossfitness', family:'mixto' },
  hyrox:      { label:'HYROX / carreras de obstáculos', family:'mixto',
                signature:{ fuerza:['front_squat', 'paseo_granjero', 'pullup'], transferencia:['paseo_granjero', 'lunge', 'box_jump', 'thruster'] },
                power:['box_jump', 'jump_squat', 'swing', 'db_snatch'],
                cond:{ work:60, rest:30, intervals:6, label:'Estaciones 60/30' }, condEx:['burpee', 'thruster', 'jump_rope', 'box_jump'],
                cardio:'', risk:'rodilla, tobillo, zona lumbar y hombro' },
};
export const SPORT_ORDER = Object.keys(SPORTS);

// Perfil completo de un deporte (o de una familia si se pasa su id). null si no se reconoce.
export function sportProfile(id){
  if(!id) return null;
  const s = SPORTS[id], famId = s ? s.family : (FAMILIES[id] ? id : null);
  if(!famId) return null;
  const F = FAMILIES[famId], A = s && s.also ? FAMILIES[s.also] : null;
  const uniq = (...lists) => [...new Set(lists.flat().filter(Boolean))];
  const p = {
    id, family: famId, familyLabel: F.label, label: s ? s.label : F.label,
    qualities: [...F.qualities], patterns: [...F.patterns],
    signature: { fuerza: uniq(F.signature.fuerza, A && A.signature.fuerza.slice(0, 1)), transferencia: uniq(F.signature.transferencia, A && A.signature.transferencia.slice(0, 1)) },
    power: uniq(F.power, A && A.power.slice(0, 2)), prehab: uniq(F.prehab, A && A.prehab.slice(0, 1)), mobility: uniq(F.mobility, A && A.mobility.slice(0, 1)),
    cond: F.cond ? { ...F.cond } : null, condEx: uniq(F.condEx, A && A.condEx), cardio: F.cardio, risk: A ? `${F.risk}; ${A.risk}` : F.risk,
  };
  if(s) for(const k of ['patterns', 'signature', 'power', 'prehab', 'mobility', 'cond', 'condEx', 'cardio', 'risk']) if(s[k] !== undefined) p[k] = JSON.parse(JSON.stringify(s[k]));
  return p;
}

// Texto libre del cuestionario («juego pádel y corro») → id de deporte reconocido (el primero que aparezca)
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const WORDS = [
  ['bjj', /\b(bjj|jiu ?-?jitsu|jiujitsu|grappling)\b/], ['judo', /\bjudo/], ['lucha', /\b(lucha|wrestling)\b/], ['mma', /\b(mma|artes marciales mixtas)\b/],
  ['boxeo', /\b(boxeo|box)\b(?!\s+de\s+cross)/], ['muay_thai', /\b(muay|kick ?boxing)\b/], ['marciales', /\b(karate|taekwondo|tkd)\b/],
  ['tenis', /\btenis\b/], ['padel', /\bpadel\b/], ['futbol', /\b(futbol|soccer|futsal)\b/], ['baloncesto', /\b(baloncesto|basquet|basket|basketball)\b/],
  ['voleibol', /\b(voley|voleibol|volleyball)\b/], ['rugby', /\b(rugby|futbol americano)\b/], ['triatlon', /\btriatlon/], ['running', /\b(running|correr|corro|maraton|trail|atletismo)\b/],
  ['ciclismo', /\b(ciclismo|bici|mtb|ruta)\b/], ['crossfit', /\b(crossfit|cross ?fitness|wods?|halterofilia)\b/], ['hyrox', /\b(hyrox|ocr|spartan|carreras? de obstaculos)\b/], ['natacion', /\b(natacion|nado|nadar)\b/], ['golf', /\bgolf\b/], ['beisbol', /\b(beisbol|softbol|softball|baseball)\b/],
];
export function guessSport(text){
  const t = norm(text);
  if(!t) return null;
  let best = null, at = Infinity;
  for(const [id, re] of WORDS){ const m = t.match(re); if(m && m.index < at){ best = id; at = m.index; } }
  return best;
}
