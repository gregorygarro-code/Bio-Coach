// Coreografía de los ejercicios nuevos (posturas clave). Ver convenciones en rig.js.
// Cada vídeo dura 3 s; `dur` es la duración de un ciclo (divisor de 3 para que el bucle sea continuo).
const merge = (...fr) => { const o = {}; for(const f of fr) for(const [j, v] of Object.entries(f || {})) o[j] = { ...(o[j] || {}), ...v }; return o; };
const asin = x => Math.asin(Math.max(-1, Math.min(1, x))) * 180 / Math.PI;

const ARMS_DOWN = { shL:{ abd:8 }, shR:{ abd:8 }, elL:{ flex:12 }, elR:{ flex:12 } };
const STAND = merge(ARMS_DOWN, { hipL:{ abd:3 }, hipR:{ abd:3 } });
// Piernas con pies fijos al desplazar la pelvis (px, pz) — longitud efectiva de pierna `len`
function feet(px, pz, fl, fr, len = 0.86){
  // fl/fr: posición x del pie izquierdo/derecho (m); con pz>0 la pelvis va delante de los pies
  return { root:{ x:px, z:pz }, hipL:{ abd:asin((fl - (px + 0.088)) / len), flex:-asin(pz / len) },
           hipR:{ abd:-asin((fr - (px - 0.088)) / len), flex:-asin(pz / len) } };
}

export const EX = {
  // ===================== CALENTAMIENTO: MOVILIDAD =====================
  leg_swings:{ cam:{ az:-75 }, dur:1.5, keys:[
    { t:0,    p:merge(STAND, { shL:{ abd:80, flex:10 }, elL:{ flex:10 }, hipR:{ flex:55 }, knR:{ flex:8 }, anR:{ flex:10 } }) },
    { t:0.75, p:merge(STAND, { shL:{ abd:80, flex:10 }, elL:{ flex:10 }, hipR:{ flex:-30 }, knR:{ flex:15 }, chest:{ flex:6 } }) },
  ]},
  hip_circles:{ cam:{ az:-30 }, linear:true, dur:3, keys:(() => {
    const hands = { shL:{ abd:36, hz:20, rot:-90 }, shR:{ abd:36, hz:20, rot:-90 }, elL:{ flex:92 }, elR:{ flex:92 }, knL:{ flex:14 }, knR:{ flex:14 } };
    const d = 0.1, n = 8, pts = Array.from({ length:n }, (_, i) => [Math.cos(i / n * 2 * Math.PI) * d, Math.sin(i / n * 2 * Math.PI) * d]);
    return pts.map(([x, z], i) => ({ t:i * 3 / n, p:merge(hands, feet(x, z, 0.19, -0.19, 0.84), { chest:{ side:x * 140, flex:-z * 160 } }) }));
  })() },
  inchworm:{ cam:{ az:-78, el:10 }, dur:3, keys:[
    { t:0,   p:merge(STAND) },
    { t:0.6, p:{ root:{ pitch:105 }, hipL:{ flex:105 }, hipR:{ flex:105 }, knL:{ flex:8 }, knR:{ flex:8 }, shL:{ flex:105 }, shR:{ flex:105 }, neck:{ flex:10 } } },
    { t:1.2, p:{ root:{ pitch:98, z:-0.05 }, hipL:{ flex:65 }, hipR:{ flex:65 }, shL:{ flex:140 }, shR:{ flex:140 }, anL:{ flex:-25 }, anR:{ flex:-25 } } },
    { t:1.8, p:{ root:{ pitch:76, z:-0.22 }, hipL:{ flex:0 }, hipR:{ flex:0 }, shL:{ flex:80 }, shR:{ flex:80 }, anL:{ flex:-50 }, anR:{ flex:-50 }, neck:{ flex:-10 } } },
    { t:2.4, p:{ root:{ pitch:100, z:-0.05 }, hipL:{ flex:80 }, hipR:{ flex:80 }, shL:{ flex:120 }, shR:{ flex:120 }, anL:{ flex:-20 }, anR:{ flex:-20 } } },
  ]},
  band_dislocates:{ cam:{ az:-38 }, prop:'band', dur:3, keys:[
    { t:0,   p:merge(STAND, { shL:{ flex:15, abd:28 }, shR:{ flex:15, abd:28 }, elL:{ flex:0 }, elR:{ flex:0 } }) },
    { t:0.9, p:merge(STAND, { shL:{ flex:175, abd:32 }, shR:{ flex:175, abd:32 }, elL:{ flex:0 }, elR:{ flex:0 } }) },
    { t:1.5, p:merge(STAND, { shL:{ flex:235, abd:36 }, shR:{ flex:235, abd:36 }, elL:{ flex:0 }, elR:{ flex:0 }, chest:{ flex:-4 } }) },
    { t:2.1, p:merge(STAND, { shL:{ flex:175, abd:32 }, shR:{ flex:175, abd:32 }, elL:{ flex:0 }, elR:{ flex:0 } }) },
  ]},
  squat_to_stand:{ cam:{ az:-45 }, dur:3, keys:(() => {
    const squat = { root:{ pitch:38 }, hipL:{ flex:118, abd:18 }, hipR:{ flex:118, abd:18 }, knL:{ flex:135 }, knR:{ flex:135 },
      anL:{ flex:28 }, anR:{ flex:28 }, shL:{ flex:72, abd:8 }, shR:{ flex:72, abd:8 }, elL:{ flex:5 }, elR:{ flex:5 }, chest:{ flex:-8 } };
    return [
      { t:0,   p:squat },
      { t:0.8, p:{ root:{ pitch:108 }, hipL:{ flex:108, abd:8 }, hipR:{ flex:108, abd:8 }, knL:{ flex:10 }, knR:{ flex:10 }, shL:{ flex:100 }, shR:{ flex:100 }, neck:{ flex:15 } } },
      { t:1.6, p:squat },
      { t:2.2, p:merge(squat, { chest:{ twist:-45, flex:-10, side:-6 }, spine:{ twist:-15 }, shR:{ flex:20, abd:150 }, elR:{ flex:0 }, neck:{ twist:-25 } }) },
      { t:2.7, p:squat },
    ];
  })() },

  // ===================== CALENTAMIENTO: ACTIVACIÓN =====================
  monster_walk:{ cam:{ az:-15, el:14 }, prop:'legband', dur:3, keys:(() => {
    const half = { root:{ pitch:18 }, chest:{ flex:4 }, knL:{ flex:45 }, knR:{ flex:45 }, anL:{ flex:12 }, anR:{ flex:12 },
      shL:{ flex:35, abd:10 }, shR:{ flex:35, abd:10 }, elL:{ flex:80 }, elR:{ flex:80 } };
    const at = (px, fl, fr, liftL = 0, liftR = 0) => { const f = feet(px, 0, fl, fr, 0.74);
      f.hipL.flex = 30 + liftL * 18; f.hipR.flex = 30 + liftR * 18;
      return merge(half, f, { knL:{ flex:45 + liftL * 35 }, knR:{ flex:45 + liftR * 35 } }); };
    return [
      { t:0,    p:at(0,    0.2,  -0.2) },
      { t:0.5,  p:at(0.03, 0.34, -0.2, 1, 0) },
      { t:0.75, p:at(0.09, 0.42, -0.2) },
      { t:1.25, p:at(0.15, 0.42, -0.07, 0, 1) },
      { t:1.5,  p:at(0.18, 0.42, -0.02) },
      { t:2.0,  p:at(0.15, 0.42, -0.07, 0, 1) },
      { t:2.25, p:at(0.09, 0.42, -0.2) },
      { t:2.75, p:at(0.03, 0.34, -0.2, 1, 0) },
    ];
  })() },
  ytw:{ cam:{ az:-35, el:38 }, dur:3, keys:(() => {
    const prone = { root:{ pitch:90 }, neck:{ flex:-18 }, anL:{ flex:-60 }, anR:{ flex:-60 }, hipL:{ abd:4 }, hipR:{ abd:4 } };
    const Y = merge(prone, { shL:{ flex:195, abd:35 }, shR:{ flex:195, abd:35 }, elL:{ flex:0 }, elR:{ flex:0 } });
    const T = merge(prone, { shL:{ flex:-12, abd:90 }, shR:{ flex:-12, abd:90 }, elL:{ flex:0 }, elR:{ flex:0 } });
    const Wp = merge(prone, { shL:{ flex:-15, abd:55, rot:-90 }, shR:{ flex:-15, abd:55, rot:-90 }, elL:{ flex:95 }, elR:{ flex:95 } });
    return [{ t:0, p:Y }, { t:0.7, p:Y }, { t:1.0, p:T }, { t:1.7, p:T }, { t:2.0, p:Wp }, { t:2.7, p:Wp }];
  })() },

  // ===================== FUNCIONAL / WOD =====================
  burpee:{ cam:{ az:-72, el:10, cy:0.44 }, dur:3, keys:(() => {
    const squat = { root:{ pitch:55 }, hipL:{ flex:115 }, hipR:{ flex:115 }, knL:{ flex:120 }, knR:{ flex:120 }, anL:{ flex:22 }, anR:{ flex:22 },
      shL:{ flex:62 }, shR:{ flex:62 }, elL:{ flex:5 }, elR:{ flex:5 } };
    const plank = { root:{ pitch:76, z:-0.32 }, shL:{ flex:76 }, shR:{ flex:76 }, anL:{ flex:-45 }, anR:{ flex:-45 }, neck:{ flex:-8 } };
    const low = { root:{ pitch:86, z:-0.3 }, shL:{ flex:40, abd:15 }, shR:{ flex:40, abd:15 }, elL:{ flex:95 }, elR:{ flex:95 }, anL:{ flex:-55 }, anR:{ flex:-55 }, neck:{ flex:-12 } };
    return [
      { t:0,    p:merge(STAND) },
      { t:0.4,  p:squat },
      { t:0.8,  p:plank },
      { t:1.15, p:low },
      { t:1.5,  p:plank },
      { t:1.9,  p:squat },
      { t:2.3,  p:merge(STAND, { root:{ air:0.18 }, shL:{ flex:175 }, shR:{ flex:175 }, elL:{ flex:0 }, elR:{ flex:0 }, anL:{ flex:-30 }, anR:{ flex:-30 } }) },
      { t:2.65, p:merge(STAND, { knL:{ flex:25 }, knR:{ flex:25 }, hipL:{ flex:20 }, hipR:{ flex:20 }, root:{ pitch:8 } }) },
    ];
  })() },
  jumping_jacks:{ cam:{ az:-22 }, dur:1, keys:[
    { t:0,    p:merge(STAND, { shL:{ abd:10 }, shR:{ abd:10 }, knL:{ flex:12 }, knR:{ flex:12 } }) },
    { t:0.25, p:{ root:{ air:0.07 }, shL:{ abd:95 }, shR:{ abd:95 }, hipL:{ abd:10 }, hipR:{ abd:10 }, anL:{ flex:-25 }, anR:{ flex:-25 } } },
    { t:0.5,  p:{ shL:{ abd:168 }, shR:{ abd:168 }, elL:{ flex:8 }, elR:{ flex:8 }, hipL:{ abd:16 }, hipR:{ abd:16 }, knL:{ flex:12 }, knR:{ flex:12 } } },
    { t:0.75, p:{ root:{ air:0.07 }, shL:{ abd:95 }, shR:{ abd:95 }, hipL:{ abd:10 }, hipR:{ abd:10 }, anL:{ flex:-25 }, anR:{ flex:-25 } } },
  ]},
  high_knees:{ cam:{ az:-58 }, dur:0.75, keys:(() => {
    const up = (s, o) => ({ root:{ air:0.03, pitch:-3 }, ['hip' + s]:{ flex:88 }, ['kn' + s]:{ flex:95 }, ['an' + s]:{ flex:-15 },
      ['hip' + o]:{ flex:0 }, ['kn' + o]:{ flex:8 }, ['an' + o]:{ flex:-20 },
      ['sh' + o]:{ flex:55 }, ['el' + o]:{ flex:90 }, ['sh' + s]:{ flex:-30 }, ['el' + s]:{ flex:80 } });
    return [{ t:0, p:up('L', 'R') }, { t:0.375, p:up('R', 'L') }];
  })() },
  skater:{ cam:{ az:-12, el:12 }, dur:1.5, keys:(() => {
    const land = (s, o, x) => ({ root:{ x, pitch:32 }, chest:{ twist:(s === 'L' ? -1 : 1) * 15 },
      ['hip' + s]:{ flex:55, abd:4 }, ['kn' + s]:{ flex:60 }, ['an' + s]:{ flex:15 },
      ['hip' + o]:{ flex:-10, abd:-22 }, ['kn' + o]:{ flex:75 },
      ['sh' + s]:{ flex:-35, abd:10 }, ['sh' + o]:{ flex:70, abd:-25 }, ['el' + s]:{ flex:20 }, ['el' + o]:{ flex:30 } });
    const air = { root:{ x:0, air:0.14, pitch:18 }, hipL:{ flex:30 }, hipR:{ flex:30 }, knL:{ flex:40 }, knR:{ flex:40 }, shL:{ flex:20 }, shR:{ flex:20 }, elL:{ flex:30 }, elR:{ flex:30 } };
    return [{ t:0, p:land('L', 'R', 0.38) }, { t:0.375, p:air }, { t:0.75, p:land('R', 'L', -0.38) }, { t:1.125, p:air }];
  })() },
  jump_rope:{ cam:{ az:-40 }, prop:'rope', ropePeriod:0.5, dur:0.5, keys:[
    { t:0,    p:{ root:{ air:0.07 }, knL:{ flex:12 }, knR:{ flex:12 }, anL:{ flex:-35 }, anR:{ flex:-35 }, shL:{ abd:28, flex:10 }, shR:{ abd:28, flex:10 }, elL:{ flex:70 }, elR:{ flex:70 } } },
    { t:0.25, p:{ root:{ air:0 }, hipL:{ flex:12 }, hipR:{ flex:12 }, knL:{ flex:25 }, knR:{ flex:25 }, anL:{ flex:5 }, anR:{ flex:5 }, shL:{ abd:28, flex:10 }, shR:{ abd:28, flex:10 }, elL:{ flex:70 }, elR:{ flex:70 } } },
  ]},
  shadow_boxing:{ cam:{ az:-40 }, dur:1, keys:(() => {
    const base = { hipL:{ flex:14, abd:6 }, hipR:{ flex:-12, abd:6 }, knL:{ flex:16 }, knR:{ flex:16 }, anR:{ flex:-12 }, root:{ yaw:-15 } };
    const guard = { shL:{ flex:45, abd:22 }, shR:{ flex:40, abd:22 }, elL:{ flex:130 }, elR:{ flex:135 } };
    const jab = merge(guard, { shL:{ flex:90, abd:8 }, elL:{ flex:5 }, chest:{ twist:-12 } });
    const cross = merge(guard, { shR:{ flex:92, abd:4 }, elR:{ flex:5 }, chest:{ twist:28 }, spine:{ twist:10 }, anR:{ flex:-25 } });
    return [{ t:0, p:merge(base, guard) }, { t:0.22, p:merge(base, jab) }, { t:0.45, p:merge(base, guard) }, { t:0.7, p:merge(base, cross) }];
  })() },
  bear_crawl:{ cam:{ az:-70, el:14 }, dur:1.5, keys:(() => {
    // tronco casi horizontal, rodillas a pocos centímetros del suelo (apoyo en manos y puntas de pie)
    const q = { root:{ pitch:80 }, neck:{ flex:-20 }, anL:{ flex:-45 }, anR:{ flex:-45 }, elL:{ flex:6 }, elR:{ flex:6 }, hipL:{ abd:6 }, hipR:{ abd:6 } };
    const o = s => s === 'L' ? 'R' : 'L';
    const step = (aF, lF) => merge(q, { ['sh' + aF]:{ flex:96 }, ['sh' + o(aF)]:{ flex:68 },
      ['hip' + lF]:{ flex:98 }, ['kn' + lF]:{ flex:100 }, ['hip' + o(lF)]:{ flex:66 }, ['kn' + o(lF)]:{ flex:74 } });
    const mid = (aF, lF) => merge(q, { ['sh' + aF]:{ flex:82 }, ['el' + aF]:{ flex:30 }, ['sh' + o(aF)]:{ flex:82 },
      ['hip' + lF]:{ flex:82 }, ['kn' + lF]:{ flex:100 }, ['hip' + o(lF)]:{ flex:82 }, ['kn' + o(lF)]:{ flex:84 } });
    return [{ t:0, p:step('R', 'L') }, { t:0.375, p:mid('L', 'R') }, { t:0.75, p:step('L', 'R') }, { t:1.125, p:mid('R', 'L') }];
  })() },
  db_snatch:{ cam:{ az:-50 }, prop:'db', dur:3, keys:[
    { t:0,    p:{ root:{ pitch:48 }, hipL:{ flex:62, abd:8 }, hipR:{ flex:62, abd:8 }, knL:{ flex:42 }, knR:{ flex:42 }, anL:{ flex:10 }, anR:{ flex:10 }, shR:{ flex:48 }, shL:{ flex:30, abd:25 }, elL:{ flex:20 } } },
    { t:0.55, p:{ root:{ pitch:-4 }, hipL:{ flex:-4, abd:6 }, hipR:{ flex:-4, abd:6 }, anL:{ flex:-30 }, anR:{ flex:-30 }, shR:{ flex:95, abd:40 }, elR:{ flex:95 }, shL:{ flex:10, abd:30 } } },
    { t:0.9,  p:{ root:{ pitch:12 }, hipL:{ flex:28, abd:8 }, hipR:{ flex:28, abd:8 }, knL:{ flex:35 }, knR:{ flex:35 }, anL:{ flex:12 }, anR:{ flex:12 }, shR:{ flex:178, abd:8 }, elR:{ flex:0 }, shL:{ flex:20, abd:35 } } },
    { t:1.5,  p:{ hipL:{ abd:6 }, hipR:{ abd:6 }, shR:{ flex:178, abd:8 }, elR:{ flex:0 }, shL:{ abd:25 } } },
    { t:2.2,  p:{ hipL:{ abd:6 }, hipR:{ abd:6 }, shR:{ flex:40, abd:15 }, elR:{ flex:140 }, shL:{ abd:20 } } },
  ]},
  db_clean_press:{ cam:{ az:-45 }, prop:'db2', dur:3, keys:(() => {
    const rack = { shL:{ flex:30, abd:18 }, shR:{ flex:30, abd:18 }, elL:{ flex:140 }, elR:{ flex:140 } };
    return [
      { t:0,    p:{ root:{ pitch:42 }, hipL:{ flex:56, abd:6 }, hipR:{ flex:56, abd:6 }, knL:{ flex:38 }, knR:{ flex:38 }, anL:{ flex:10 }, anR:{ flex:10 }, shL:{ flex:42 }, shR:{ flex:42 } } },
      { t:0.6,  p:merge(rack, { root:{ pitch:10 }, hipL:{ flex:28, abd:6 }, hipR:{ flex:28, abd:6 }, knL:{ flex:32 }, knR:{ flex:32 }, anL:{ flex:12 }, anR:{ flex:12 } }) },
      { t:1.0,  p:merge(rack, { hipL:{ abd:5 }, hipR:{ abd:5 } }) },
      { t:1.5,  p:{ hipL:{ abd:5 }, hipR:{ abd:5 }, shL:{ flex:172, abd:12 }, shR:{ flex:172, abd:12 }, elL:{ flex:5 }, elR:{ flex:5 } } },
      { t:2.0,  p:merge(rack, { hipL:{ abd:5 }, hipR:{ abd:5 } }) },
    ];
  })() },
  renegade_row:{ cam:{ az:-62, el:16 }, prop:'db2', dur:3, keys:(() => {
    const plank = { root:{ pitch:78 }, hipL:{ abd:12 }, hipR:{ abd:12 }, shL:{ flex:80, abd:6 }, shR:{ flex:80, abd:6 }, anL:{ flex:-45 }, anR:{ flex:-45 }, neck:{ flex:-6 } };
    const row = s => merge(plank, { ['sh' + s]:{ flex:22, abd:12 }, ['el' + s]:{ flex:95 }, chest:{ twist:(s === 'R' ? 1 : -1) * 8 } });
    return [{ t:0, p:plank }, { t:0.7, p:row('R') }, { t:1.5, p:plank }, { t:2.2, p:row('L') }];
  })() },
  sit_up:{ cam:{ az:-72, el:14 }, dur:3, keys:(() => {
    // muslo apuntando a 135° (rodillas arriba): flexión de cadera = 135 + inclinación del tronco
    const at = (pitch, arms, curl) => ({ root:{ pitch }, spine:{ flex:curl }, chest:{ flex:curl }, neck:{ flex:curl },
      hipL:{ flex:135 + pitch, abd:6 }, hipR:{ flex:135 + pitch, abd:6 }, knL:{ flex:105 }, knR:{ flex:105 }, anL:{ flex:8 }, anR:{ flex:8 },
      shL:{ flex:arms }, shR:{ flex:arms }, elL:{ flex:5 }, elR:{ flex:5 } });
    return [{ t:0, p:at(-88, 165, 0) }, { t:0.5, p:at(-88, 165, 0) }, { t:1.4, p:at(-15, 80, 12) }, { t:1.9, p:at(-15, 80, 12) }];
  })() },

  // ===================== LANDMINE (barra anclada) =====================
  landmine_press:{ cam:{ az:-76, el:10 }, prop:'landmine', lm:{ side:'front', dist:1.62, lateral:0.14, hand:'R' }, dur:1.5, keys:(() => {
    const base = { root:{ pitch:9 }, hipL:{ flex:18, abd:4 }, hipR:{ flex:-6, abd:4 }, knL:{ flex:16 }, knR:{ flex:4 }, anL:{ flex:6 },
      shL:{ abd:10, flex:5 }, elL:{ flex:15 }, chest:{ twist:6 } };
    return [
      { t:0,   p:merge(base, { shR:{ flex:18, abd:34, hz:-28 }, elR:{ flex:122 } }) },
      { t:0.6, p:merge(base, { root:{ pitch:13 }, shR:{ flex:132, abd:10, hz:-16 }, elR:{ flex:4 }, chest:{ twist:-6 } }) },
      { t:0.85,p:merge(base, { root:{ pitch:13 }, shR:{ flex:134, abd:10, hz:-16 }, elR:{ flex:3 }, chest:{ twist:-6 } }) },
    ];
  })() },
  landmine_squat:{ cam:{ az:-74, el:12 }, prop:'landmine', lm:{ side:'front', dist:1.5 }, dur:3, keys:(() => {
    const hold = { shL:{ flex:42, abd:14, hz:-24 }, shR:{ flex:42, abd:14, hz:-24 }, elL:{ flex:128 }, elR:{ flex:128 } };
    const up = merge(hold, { root:{ pitch:8 }, hipL:{ flex:10, abd:10 }, hipR:{ flex:10, abd:10 }, knL:{ flex:6 }, knR:{ flex:6 } });
    const down = merge(hold, { root:{ pitch:30 }, hipL:{ flex:112, abd:18 }, hipR:{ flex:112, abd:18 }, knL:{ flex:128 }, knR:{ flex:128 }, anL:{ flex:26 }, anR:{ flex:26 }, chest:{ flex:-6 } });
    return [{ t:0, p:up }, { t:1.1, p:down }, { t:1.5, p:down }, { t:2.5, p:up }];
  })() },
  landmine_row:{ cam:{ az:-74, el:14 }, prop:'landmine', lm:{ side:'behind', dist:1.3 }, dur:1.5, keys:(() => {
    const hinge = { root:{ pitch:52 }, hipL:{ flex:68, abd:16 }, hipR:{ flex:68, abd:16 }, knL:{ flex:30 }, knR:{ flex:30 }, anL:{ flex:12 }, anR:{ flex:12 }, neck:{ flex:-14 } };
    return [
      { t:0,   p:merge(hinge, { shL:{ flex:56, abd:4, hz:-10 }, shR:{ flex:56, abd:4, hz:-10 }, elL:{ flex:6 }, elR:{ flex:6 } }) },
      { t:0.6, p:merge(hinge, { root:{ pitch:48 }, shL:{ flex:-16, abd:16, hz:-2 }, shR:{ flex:-16, abd:16, hz:-2 }, elL:{ flex:118 }, elR:{ flex:118 }, chest:{ flex:-6 } }) },
      { t:0.8, p:merge(hinge, { root:{ pitch:48 }, shL:{ flex:-18, abd:16, hz:-2 }, shR:{ flex:-18, abd:16, hz:-2 }, elL:{ flex:122 }, elR:{ flex:122 }, chest:{ flex:-6 } }) },
    ];
  })() },
  landmine_rotation:{ cam:{ az:-48, el:12 }, prop:'landmine', lm:{ side:'front', dist:1.7 }, dur:3, keys:(() => {
    const legs = { hipL:{ abd:12 }, hipR:{ abd:12 }, knL:{ flex:12 }, knR:{ flex:12 } };
    const arms = f => ({ shL:{ flex:f, abd:4, hz:-16 }, shR:{ flex:f, abd:4, hz:-16 }, elL:{ flex:6 }, elR:{ flex:6 } });
    const side = s => merge(legs, arms(38), { root:{ yaw:s * 14 }, chest:{ twist:s * 38 }, spine:{ twist:s * 16 }, neck:{ twist:-s * 10 },
      ['kn' + (s > 0 ? 'R' : 'L')]:{ flex:22 }, ['hip' + (s > 0 ? 'R' : 'L')]:{ rot:s * 18 } });
    const top = merge(legs, arms(115), { root:{ pitch:-2 } });
    return [{ t:0, p:side(1) }, { t:0.75, p:top }, { t:1.5, p:side(-1) }, { t:2.25, p:top }];
  })() },
  landmine_thruster:{ cam:{ az:-74, el:12 }, prop:'landmine', lm:{ side:'front', dist:1.55 }, dur:3, keys:(() => {
    const hold = { shL:{ flex:42, abd:14, hz:-24 }, shR:{ flex:42, abd:14, hz:-24 }, elL:{ flex:128 }, elR:{ flex:128 } };
    const stand = merge(hold, { root:{ pitch:8 }, hipL:{ flex:10, abd:10 }, hipR:{ flex:10, abd:10 }, knL:{ flex:6 }, knR:{ flex:6 } });
    const down = merge(hold, { root:{ pitch:30 }, hipL:{ flex:110, abd:18 }, hipR:{ flex:110, abd:18 }, knL:{ flex:124 }, knR:{ flex:124 }, anL:{ flex:26 }, anR:{ flex:26 }, chest:{ flex:-6 } });
    const press = { root:{ pitch:6 }, hipL:{ flex:6, abd:10 }, hipR:{ flex:6, abd:10 }, knL:{ flex:3 }, knR:{ flex:3 }, anL:{ flex:-6 }, anR:{ flex:-6 },
      shL:{ flex:122, abd:8, hz:-10 }, shR:{ flex:122, abd:8, hz:-10 }, elL:{ flex:8 }, elR:{ flex:8 } };
    return [{ t:0, p:stand }, { t:0.8, p:down }, { t:1.0, p:down }, { t:1.55, p:press }, { t:1.9, p:press }, { t:2.5, p:stand }];
  })() },
  landmine_reverse_lunge:{ cam:{ az:-76, el:10 }, prop:'landmine', lm:{ side:'front', dist:1.5 }, dur:3, keys:(() => {
    const hold = { shL:{ flex:42, abd:14, hz:-24 }, shR:{ flex:42, abd:14, hz:-24 }, elL:{ flex:128 }, elR:{ flex:128 } };
    const stand = merge(hold, { root:{ pitch:6 }, hipL:{ flex:6, abd:4 }, hipR:{ flex:6, abd:4 }, knL:{ flex:4 }, knR:{ flex:4 } });
    const lunge = b => { const f = b === 'R' ? 'L' : 'R';
      return merge(hold, { root:{ pitch:8, z:-0.18 }, ['hip' + f]:{ flex:88, abd:4 }, ['kn' + f]:{ flex:92 }, ['an' + f]:{ flex:4 },
        ['hip' + b]:{ flex:-20, abd:4 }, ['kn' + b]:{ flex:102 }, ['an' + b]:{ flex:-48 } }); };
    return [{ t:0, p:stand }, { t:0.7, p:lunge('R') }, { t:1.5, p:stand }, { t:2.2, p:lunge('L') }];
  })() },

  sentadilla_sumo:{ cam:{ az:-22, el:12 }, prop:'db', dur:3, keys:(() => {
    const arms = { shL:{ flex:6, abd:-14 }, shR:{ flex:6, abd:-14 }, elL:{ flex:8 }, elR:{ flex:8 } };
    const up = merge(arms, { root:{ pitch:4 }, hipL:{ abd:26, rot:28, flex:4 }, hipR:{ abd:26, rot:28, flex:4 }, knL:{ flex:6 }, knR:{ flex:6 } });
    const down = merge({ shL:{ flex:22, abd:-12 }, shR:{ flex:22, abd:-12 }, elL:{ flex:8 }, elR:{ flex:8 } },
      { root:{ pitch:16 }, hipL:{ abd:34, rot:30, flex:88 }, hipR:{ abd:34, rot:30, flex:88 }, knL:{ flex:104 }, knR:{ flex:104 }, anL:{ flex:14 }, anR:{ flex:14 }, chest:{ flex:-6 } });
    return [{ t:0, p:up }, { t:1.1, p:down }, { t:1.5, p:down }, { t:2.5, p:up }];
  })() },
  landmine_rdl:{ cam:{ az:-78, el:10 }, prop:'landmine', lm:{ side:'front', dist:1.75 }, dur:3, keys:(() => {
    const up = { root:{ pitch:4 }, hipL:{ flex:6, abd:5 }, hipR:{ flex:6, abd:5 }, knL:{ flex:12 }, knR:{ flex:12 }, anL:{ flex:4 }, anR:{ flex:4 },
      shL:{ flex:8, abd:-8 }, shR:{ flex:8, abd:-8 }, elL:{ flex:6 }, elR:{ flex:6 } };
    const down = { root:{ pitch:66 }, hipL:{ flex:72, abd:5 }, hipR:{ flex:72, abd:5 }, knL:{ flex:22 }, knR:{ flex:22 }, anL:{ flex:12 }, anR:{ flex:12 },
      shL:{ flex:62, abd:-8 }, shR:{ flex:62, abd:-8 }, elL:{ flex:6 }, elR:{ flex:6 }, neck:{ flex:-14 } };
    return [{ t:0, p:up }, { t:1.2, p:down }, { t:1.5, p:down }, { t:2.6, p:up }];
  })() },
  landmine_meadows_row:{ cam:{ az:-20, el:16 }, prop:'landmine', lm:{ side:'front', dist:0.42, lateral:1.55, hand:'R' }, dur:1.5, keys:(() => {
    const base = { root:{ pitch:52 }, hipL:{ flex:80, abd:6 }, knL:{ flex:46 }, anL:{ flex:16 }, hipR:{ flex:38, abd:10 }, knR:{ flex:18 }, anR:{ flex:6 },
      shL:{ flex:62, abd:8 }, elL:{ flex:88 }, neck:{ flex:-12 } };
    return [
      { t:0,   p:merge(base, { shR:{ flex:60, abd:6 }, elR:{ flex:6 }, chest:{ twist:-4 } }) },
      { t:0.6, p:merge(base, { shR:{ flex:-8, abd:26 }, elR:{ flex:104 }, chest:{ twist:10 } }) },
      { t:0.8, p:merge(base, { shR:{ flex:-10, abd:26 }, elR:{ flex:108 }, chest:{ twist:11 } }) },
    ];
  })() },
  landmine_chest_press:{ cam:{ az:-76, el:10 }, prop:'landmine', lm:{ side:'front', dist:1.6 }, dur:1.5, keys:(() => {
    const legs = { root:{ pitch:12 }, hipL:{ flex:24, abd:4 }, hipR:{ flex:-8, abd:4 }, knL:{ flex:20 }, knR:{ flex:6 }, anL:{ flex:8 }, anR:{ flex:-6 } };
    const chest = merge(legs, { shL:{ flex:40, abd:14, hz:-24 }, shR:{ flex:40, abd:14, hz:-24 }, elL:{ flex:126 }, elR:{ flex:126 } });
    const out = merge(legs, { shL:{ flex:96, abd:6, hz:-12 }, shR:{ flex:96, abd:6, hz:-12 }, elL:{ flex:6 }, elR:{ flex:6 } });
    return [{ t:0, p:chest }, { t:0.6, p:out }, { t:0.8, p:out }];
  })() },

  // ===================== TREN SUPERIOR CON PESO CORPORAL =====================
  // Flexiones: plancha arriba y abajo como en el burpee; el punto más bajo (manos/pies) toca el suelo.
  pushup_knees:{ cam:{ az:-80, el:10 }, dur:3, keys:(() => {
    const knees = { hipL:{ flex:0, abd:6 }, hipR:{ flex:0, abd:6 }, knL:{ flex:95 }, knR:{ flex:95 }, anL:{ flex:-20 }, anR:{ flex:-20 } };
    const top = merge(knees, { root:{ pitch:66 }, shL:{ flex:66, abd:8 }, shR:{ flex:66, abd:8 }, elL:{ flex:2 }, elR:{ flex:2 }, neck:{ flex:-8 } });
    const low = merge(knees, { root:{ pitch:84 }, shL:{ flex:34, abd:20 }, shR:{ flex:34, abd:20 }, elL:{ flex:100 }, elR:{ flex:100 }, neck:{ flex:-12 } });
    return [{ t:0, p:top }, { t:1.3, p:low }, { t:1.6, p:low }];
  })() },
  pushup_diamond:{ cam:{ az:-72, el:12 }, dur:3, keys:(() => {
    const legs = { hipL:{ abd:2 }, hipR:{ abd:2 }, anL:{ flex:-45 }, anR:{ flex:-45 } };
    const top = merge(legs, { root:{ pitch:76 }, shL:{ flex:78, abd:-6 }, shR:{ flex:78, abd:-6 }, elL:{ flex:4 }, elR:{ flex:4 }, neck:{ flex:-6 } });
    const low = merge(legs, { root:{ pitch:86 }, shL:{ flex:38, abd:-2, hz:-14 }, shR:{ flex:38, abd:-2, hz:-14 }, elL:{ flex:104 }, elR:{ flex:104 }, anL:{ flex:-55 }, anR:{ flex:-55 }, neck:{ flex:-12 } });
    return [{ t:0, p:top }, { t:1.3, p:low }, { t:1.6, p:low }];
  })() },
  pushup_decline:{ cam:{ az:-80, el:10 }, dur:3, keys:(() => {
    // Pies sobre una silla (caja de 45 cm): el cuerpo queda con la cabeza más baja que los pies
    const legs = { hipL:{ abd:3 }, hipR:{ abd:3 }, anL:{ flex:-30 }, anR:{ flex:-30 } };
    const top = merge(legs, { root:{ pitch:98 }, shL:{ flex:96, abd:8 }, shR:{ flex:96, abd:8 }, elL:{ flex:3 }, elR:{ flex:3 }, neck:{ flex:-4 } });
    const low = merge(legs, { root:{ pitch:106 }, shL:{ flex:52, abd:20 }, shR:{ flex:52, abd:20 }, elL:{ flex:100 }, elR:{ flex:100 }, neck:{ flex:-10 } });
    return [{ t:0, p:top }, { t:1.3, p:low }, { t:1.6, p:low }];
  })(), gear:R => [{ k:'box', size:[0.46, 0.44, 0.4], at:R('toes', 0, -0.22, -0.08), f:1 }] },
  pushup_archer:{ cam:{ az:-10, el:34 }, dur:3, keys:(() => {
    // Manos muy separadas; baja sobre un brazo mientras el otro se estira hacia el lado
    const legs = { hipL:{ abd:7 }, hipR:{ abd:7 }, anL:{ flex:-45 }, anR:{ flex:-45 } };
    const top = merge(legs, { root:{ pitch:76 }, shL:{ flex:72, abd:42 }, shR:{ flex:72, abd:42 }, elL:{ flex:4 }, elR:{ flex:4 }, neck:{ flex:-6 } });
    const low = s => { const o = s === 'L' ? 'R' : 'L';
      return merge(legs, { root:{ pitch:85, x:(s === 'L' ? 0.16 : -0.16) }, ['sh' + s]:{ flex:34, abd:30 }, ['el' + s]:{ flex:105 }, ['sh' + o]:{ flex:58, abd:82 }, ['el' + o]:{ flex:2 }, neck:{ flex:-10 }, anL:{ flex:-52 }, anR:{ flex:-52 } }); };
    return [{ t:0, p:top }, { t:0.6, p:low('L') }, { t:0.8, p:low('L') }, { t:1.5, p:top }, { t:2.1, p:low('R') }, { t:2.3, p:low('R') }];
  })() },
  // Flexión en pica: cadera alta (V invertida); la cabeza baja entre las manos (empuje vertical)
  pike_pushup:{ cam:{ az:-82, el:8 }, dur:3, keys:(() => {
    const legs = { hipL:{ flex:96, abd:4 }, hipR:{ flex:96, abd:4 }, knL:{ flex:4 }, knR:{ flex:4 }, anL:{ flex:-22 }, anR:{ flex:-22 } };
    const top = merge(legs, { root:{ pitch:132 }, shL:{ flex:168, abd:10 }, shR:{ flex:168, abd:10 }, elL:{ flex:2 }, elR:{ flex:2 }, neck:{ flex:-10 } });
    const low = merge(legs, { root:{ pitch:146 }, hipL:{ flex:82 }, hipR:{ flex:82 }, shL:{ flex:130, abd:26 }, shR:{ flex:130, abd:26 }, elL:{ flex:96 }, elR:{ flex:96 }, neck:{ flex:-4 } });
    return [{ t:0, p:top }, { t:1.3, p:low }, { t:1.6, p:low }];
  })() },
  // Remo invertido bajo una mesa: manos fijas en el borde (hang), talones en el suelo
  table_row:{ cam:{ az:-80, el:10 }, dur:3, hang:[0, 0.77, 0], keys:((TR = { p1:-104, k1:70, p2:-92, k2:70 }) => {   // ajustado: pies en el suelo arriba y abajo
    // Rodillas dobladas y pies apoyados (la versión habitual bajo una mesa de 75 cm); cuerpo recto de hombros a rodillas
    const body = a => ({ hipL:{ flex:0, abd:6 }, hipR:{ flex:0, abd:6 }, knL:{ flex:a }, knR:{ flex:a }, anL:{ flex:a - 90 }, anR:{ flex:a - 90 } });
    const low = merge(body(TR.k1), { root:{ pitch:TR.p1 }, shL:{ flex:90, abd:16 }, shR:{ flex:90, abd:16 }, elL:{ flex:4 }, elR:{ flex:4 } });
    const high = merge(body(TR.k2), { root:{ pitch:TR.p2 }, shL:{ flex:24, abd:40, hz:6 }, shR:{ flex:24, abd:40, hz:6 }, elL:{ flex:112 }, elR:{ flex:112 } });
    return [{ t:0, p:low }, { t:1.2, p:high }, { t:1.6, p:high }];
  })(), gear:() => [{ k:'box', size:[1.3, 0.05, 0.8], at:[0, 0.795, 0.3], f:1 },
    { k:'box', size:[0.06, 0.77, 0.06], at:[0.6, 0.385, -0.05] }, { k:'box', size:[0.06, 0.77, 0.06], at:[-0.6, 0.385, -0.05] },
    { k:'box', size:[0.06, 0.77, 0.06], at:[0.6, 0.385, 0.65] }, { k:'box', size:[0.06, 0.77, 0.06], at:[-0.6, 0.385, 0.65] }] },

  // ===================== ESTIRAMIENTOS (bloque de flexibilidad) =====================
  // Posturas sostenidas con una respiración suave (el ciclo de 3 s cierra el bucle sin salto)
  triceps_stretch:{ cam:{ az:-35, el:8 }, dur:3, keys:(() => {
    const p = d => merge(STAND, { shR:{ flex:172 + d, abd:8 }, elR:{ flex:150 }, shL:{ flex:150 + d, abd:-18, hz:20 }, elL:{ flex:115 }, neck:{ flex:6 } });
    return [{ t:0, p:p(0) }, { t:1.5, p:p(4) }];
  })() },
  shoulder_cross:{ cam:{ az:-30, el:8 }, dur:3, keys:(() => {
    const p = d => merge(STAND, { shR:{ flex:88, abd:-38 - d, hz:-40 }, elR:{ flex:4 }, shL:{ flex:62, abd:-8, hz:-30 }, elL:{ flex:112 } });
    return [{ t:0, p:p(0) }, { t:1.5, p:p(6) }];
  })() },
  forearm_stretch:{ cam:{ az:-78, el:8 }, dur:3, keys:(() => {
    const p = d => merge(STAND, { shR:{ flex:88, abd:6, rot:90 }, elR:{ flex:2 }, haR:{ flex:-55 - d }, shL:{ flex:66, abd:-4, hz:-18 }, elL:{ flex:58 } });
    return [{ t:0, p:p(0) }, { t:1.5, p:p(8) }];
  })() },
  adductor_stretch:{ cam:{ az:-20, el:14 }, dur:3, keys:(() => {
    // Mariposa: sentado en el suelo, plantas juntas, rodillas hacia fuera
    const p = d => ({ root:{ pitch:12 + d }, spine:{ flex:4 + d }, hipL:{ flex:62, abd:52, rot:40 }, hipR:{ flex:62, abd:52, rot:40 },
      knL:{ flex:128 }, knR:{ flex:128 }, anL:{ flex:12 }, anR:{ flex:12 }, shL:{ flex:40, abd:10 }, shR:{ flex:40, abd:10 }, elL:{ flex:30 }, elR:{ flex:30 } });
    return [{ t:0, p:p(0) }, { t:1.5, p:p(5) }];
  })() },
};
