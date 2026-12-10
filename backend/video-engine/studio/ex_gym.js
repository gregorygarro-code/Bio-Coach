// Coreografías con equipo de gimnasio (máquinas, poleas, multipower, cardio). Convenciones en rig.js.
// Las piezas del equipo (gear) se colocan con R(punto, dx, dy, dz) = posición del cuerpo en t = 0.
const merge = (...fr) => { const o = {}; for(const f of fr) for(const [j, v] of Object.entries(f || {})) o[j] = { ...(o[j] || {}), ...v }; return o; };
const deg = r => r * 180 / Math.PI, rad = d => d * Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------- posturas base ----------
const ARMS_DOWN = { shL:{ abd:8 }, shR:{ abd:8 }, elL:{ flex:12 }, elR:{ flex:12 } };
const STAND = merge(ARMS_DOWN, { hipL:{ abd:3 }, hipR:{ abd:3 } });
const SIT = { hipL:{ flex:88, abd:7 }, hipR:{ flex:88, abd:7 }, knL:{ flex:88 }, knR:{ flex:88 }, anL:{ flex:0 }, anR:{ flex:0 } };
const both = (j, v) => ({ [j + 'L']:v, [j + 'R']:v });
const arms = (sh, el) => merge(both('sh', sh), both('el', el));
// Tumbado boca arriba en banco con los pies en el suelo
const SUPINE = { root:{ pitch:-90 }, ...both('hip', { flex:-12, abd:10 }), ...both('kn', { flex:84 }), ...both('an', { flex:-8 }) };

// ---------- cinemática inversa de pierna (plano sagital) ----------
const L1 = 0.44, L2 = 0.43;
// Ángulos de cadera/rodilla/tobillo para llevar el tobillo a `t` [y, z] (mundo) con la pelvis en
// [Y, Z] e inclinación `pitch`. `toe`: giro del pie respecto a plano (0 = pie horizontal).
function legIK(Y, Z, pitch, t, toe = 0){
  const p = rad(pitch), hy = Y - 0.03 * Math.cos(p), hz = Z - 0.03 * Math.sin(p);
  const dy = t[0] - hy, dz = t[1] - hz;
  const y = dy * Math.cos(p) + dz * Math.sin(p), z = -dy * Math.sin(p) + dz * Math.cos(p);
  const d = Math.min(Math.hypot(y, z), L1 + L2 - 1e-3);
  const k = Math.acos(clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1));
  const h = Math.atan2(z, -y) + Math.atan2(L2 * Math.sin(k), L1 + L2 * Math.cos(k));
  return { hip:deg(h), knee:deg(k), ankle:pitch - deg(h) + deg(k) - toe };
}
const legPose = (side, ik, abd = 6) => ({ ['hip' + side]:{ flex:ik.hip, abd }, ['kn' + side]:{ flex:ik.knee }, ['an' + side]:{ flex:ik.ankle } });
// Ciclo muestreado (interpolación lineal) para movimientos circulares: f(u) con u en [0, 1)
const cycle = (n, dur, f) => Array.from({ length:n }, (_, i) => ({ t:i * dur / n, p:f(i / n) }));

// ---------- piezas de equipo ----------
const BLACK_FLOOR = 0.02;
function seat(R, o = {}){
  // Asiento macizo (bloque hasta el suelo, como los bancos de los vídeos originales) y respaldo opcional
  const p = R('pelvis'), b = R('seatBack'), h = p[1] - 0.005, dz = o.dz ?? 0.1;
  const out = [{ k:'box', size:[0.44, h, o.len || 0.44], at:[p[0], h / 2, p[2] + dz], f:1 }];
  if(o.back !== false){
    const bh = o.backH || 0.7, rx = o.recline || 0;   // reclinado: el respaldo se va hacia atrás
    const cy = h + Math.cos(rad(rx)) * bh / 2, cz = b[2] - 0.06 - Math.sin(rad(rx)) * bh / 2;
    out.push({ k:'box', size:[0.42, bh, 0.1], at:[b[0], cy, cz], rot:[-rx, 0, 0], f:1 });
  }
  return out;
}
// Torre con pila de placas (detrás o delante)
const tower = (x, z, h = 2.1, w = 0.32) => [
  { k:'box', size:[w, h, 0.18], at:[x, h / 2, z] },
  { k:'box', size:[w + 0.2, 0.05, 0.6], at:[x, 0.025, z] },
];
// Columna de polea: devuelve las piezas y el punto de la polea a la altura `py`
const column = (x, z, py, h = 2.2) => [
  { k:'box', size:[0.14, h, 0.14], at:[x, h / 2, z] },
  { k:'box', size:[0.5, 0.04, 0.5], at:[x, 0.02, z] },
  { k:'box', size:[0.1, 0.06, 0.1], at:[x, py, z] },
];
// Banco plano bajo el cuerpo tumbado (boca arriba o abajo): de `a` a `b` (puntos [x,y,z]) a la altura `top`
function benchUnder(a, b, top, w = 0.34){
  const cz = (a[2] + b[2]) / 2, cx = (a[0] + b[0]) / 2, len = Math.abs(a[2] - b[2]) + 0.2;
  return [{ k:'box', size:[w, top, len], at:[cx, top / 2, cz], f:1 }];   // banco macizo
}
// Banco inclinado (respaldo a `ang` grados) apoyado bajo la espalda; asiento bajo la pelvis
function benchIncline(R, ang, o = {}){
  const p = R('pelvis'), h = p[1] - 0.005, len = o.len || 1.05;
  const cy = h + Math.sin(rad(ang)) * len / 2, cz = p[2] - 0.12 - Math.cos(rad(ang)) * len / 2;
  return [
    { k:'box', size:[0.34, h, 0.42], at:[p[0], h / 2, p[2] + 0.04], f:1 },                        // asiento macizo
    { k:'box', size:[0.34, 0.1, len], at:[p[0], cy, cz + (o.back ?? 0)], rot:[ang, 0, 0], f:1 },   // respaldo
    { k:'box', size:[0.3, Math.max(0.05, cy - 0.15), 0.3], at:[p[0], Math.max(0.05, cy - 0.15) / 2, cz - 0.05] },  // apoyo del respaldo
  ];
}

// Ciclo de marcha en el sitio (caminata, caminadora)
function walk(dur = 1.2, stride = 1){
  const s = stride;
  const step = (a) => merge(ARMS_DOWN, {   // a: fase 0..1 (pierna izquierda adelante en 0)
    hipL:{ flex:22 * s * Math.cos(2 * Math.PI * a) + 4, abd:3 }, hipR:{ flex:-22 * s * Math.cos(2 * Math.PI * a) + 4, abd:3 },
    knL:{ flex:6 + 40 * Math.max(0, Math.sin(2 * Math.PI * a)) ** 1.5 }, knR:{ flex:6 + 40 * Math.max(0, -Math.sin(2 * Math.PI * a)) ** 1.5 },
    anL:{ flex:6 * Math.cos(2 * Math.PI * a) }, anR:{ flex:-6 * Math.cos(2 * Math.PI * a) },
    shL:{ flex:-18 * Math.cos(2 * Math.PI * a), abd:7 }, shR:{ flex:18 * Math.cos(2 * Math.PI * a), abd:7 },
    elL:{ flex:22 }, elR:{ flex:22 }, chest:{ twist:4 * Math.cos(2 * Math.PI * a) },
  });
  return cycle(12, dur, step);
}

export const GYM = {
  // ===================== CALENTAMIENTO (rehechos) =====================
  band_pull_apart:{ cam:{ az:-58, el:14 }, prop:'band', dur:3, keys:[
    { t:0,   p:merge(STAND, arms({ flex:90, abd:8 }, { flex:4 })) },
    { t:1.2, p:merge(STAND, arms({ flex:88, abd:88, hz:8 }, { flex:4 }), { chest:{ flex:-4 } }) },
    { t:1.7, p:merge(STAND, arms({ flex:88, abd:88, hz:8 }, { flex:4 }), { chest:{ flex:-4 } }) },
  ]},
  cossack:{ cam:{ az:-8, el:12 }, dur:3, keys:(() => {
    // Peso a un lado (rodilla flexionada) y la otra pierna estirada con la punta hacia arriba
    const side = s => { const L = s > 0 ? 'L' : 'R', O = s > 0 ? 'R' : 'L';
      return merge(arms({ flex:80, abd:10 }, { flex:70 }), { root:{ x:s * 0.3, pitch:28 }, chest:{ flex:-6 },
        ['hip' + L]:{ flex:105, abd:28 }, ['kn' + L]:{ flex:128 }, ['an' + L]:{ flex:30 },
        ['hip' + O]:{ flex:20, abd:50, rot:-40 }, ['kn' + O]:{ flex:4 }, ['an' + O]:{ flex:40 } }); };
    const mid = merge(arms({ flex:80, abd:10 }, { flex:70 }), { root:{ pitch:12 }, ...both('hip', { flex:30, abd:34 }), ...both('kn', { flex:30 }), ...both('an', { flex:8 }) });
    return [{ t:0, p:mid }, { t:0.7, p:side(1) }, { t:1.5, p:mid }, { t:2.2, p:side(-1) }];
  })() },

  // ===================== MÁQUINAS (multifuncional) =====================
  press_pecho_maquina:{ cam:{ az:-60, el:14 }, dur:3, lockY:true,
    keys:[
      { t:0,   p:merge(SIT, arms({ flex:45, abd:62, hz:28 }, { flex:95 })) },
      { t:1.2, p:merge(SIT, arms({ flex:88, abd:16, hz:0 }, { flex:6 })) },
      { t:1.6, p:merge(SIT, arms({ flex:88, abd:16, hz:0 }, { flex:6 })) },
    ],
    gear:R => [...seat(R), ...tower(0, R('seatBack')[2] - 0.45),
      { k:'lever', pivot:R('shL', 0.12, 0.55, -0.15), to:'haL', pad:0.16, padR:0.02, padAxis:[0, 1, 0] },
      { k:'lever', pivot:R('shR', -0.12, 0.55, -0.15), to:'haR', pad:0.16, padR:0.02, padAxis:[0, 1, 0] }] },
  aperturas_maquina:{ cam:{ az:-20, el:18 }, dur:3, lockY:true,
    keys:[
      { t:0,   p:merge(SIT, arms({ abd:88, hz:25, rot:90 }, { flex:88 })) },
      { t:1.2, p:merge(SIT, arms({ abd:88, hz:-62, rot:90 }, { flex:88 })) },
      { t:1.6, p:merge(SIT, arms({ abd:88, hz:-62, rot:90 }, { flex:88 })) },
    ],
    gear:R => [...seat(R), ...tower(0, R('seatBack')[2] - 0.45),
      { k:'lever', pivot:R('shL', 0.02, 0.6, -0.02), to:'elL', off:[0, 0.1, 0], pad:0.34, padR:0.04, padAxis:[0, 1, 0], r:0.015 },
      { k:'lever', pivot:R('shR', -0.02, 0.6, -0.02), to:'elR', off:[0, 0.1, 0], pad:0.34, padR:0.04, padAxis:[0, 1, 0], r:0.015 }] },
  jalon_pecho:{ cam:{ az:-40, el:8 }, dur:3, lockY:true,
    keys:[
      { t:0,   p:merge(SIT, arms({ abd:158, flex:18 }, { flex:8 })) },
      { t:1.2, p:merge(SIT, arms({ abd:62, flex:22, hz:12 }, { flex:118 }), { root:{ pitch:-8 }, chest:{ flex:-6 } }) },
      { t:1.6, p:merge(SIT, arms({ abd:62, flex:22, hz:12 }, { flex:118 }), { root:{ pitch:-8 }, chest:{ flex:-6 } }) },
    ],
    gear:R => [...seat(R, { back:false }), { k:'cyl', r:0.05, a:R('thighs', 0.25, 0.07, -0.05), b:R('thighs', -0.25, 0.07, -0.05) },
      { k:'cyl', r:0.03, a:R('thighs', 0, 0.07, -0.05), b:[0, R('thighs')[1] + 0.07, R('pelvis')[2] - 0.5] },
      ...tower(0, R('pelvis')[2] - 0.5, 2.45), { k:'box', size:[0.1, 0.1, 0.7], at:[0, 2.4, R('pelvis')[2] - 0.2] },
      { k:'cable', from:[0, 2.35, R('pelvis')[2] + 0.1], to:'hands', handle:'bar', barLen:1.1 }] },
  remo_polea_baja:{ cam:{ az:-78, el:12 }, dur:3, fixY:0.56,
    keys:(() => {
      const legs = { ...both('hip', { flex:82, abd:8 }), ...both('kn', { flex:28 }), ...both('an', { flex:-20 }) };
      return [
        { t:0,   p:merge(legs, { root:{ pitch:12 } }, arms({ flex:78, abd:6 }, { flex:4 })) },
        { t:1.2, p:merge(legs, { root:{ pitch:-6 }, chest:{ flex:-4 } }, arms({ flex:8, abd:12, hz:6 }, { flex:112 })) },
        { t:1.6, p:merge(legs, { root:{ pitch:-6 }, chest:{ flex:-4 } }, arms({ flex:8, abd:12, hz:6 }, { flex:112 })) },
      ]; })(),
    gear:R => [{ k:'box', size:[0.32, 0.4, 1.3], at:[0, 0.2 + 0.03, R('pelvis')[2] + 0.35], f:1 },
      { k:'box', size:[0.4, 0.3, 0.06], at:[0, 0.32, R('feet')[2] + 0.06], rot:[-15, 0, 0] },
      ...column(0, R('feet')[2] + 0.35, 0.3, 0.6), { k:'cable', from:[0, 0.3, R('feet')[2] + 0.3], to:'hands', handle:'bar', barLen:0.22, f:1 }] },
  extension_cuadriceps:{ cam:{ az:-80, el:10 }, dur:3, lockY:true,
    keys:[
      { t:0,   p:merge(SIT, { root:{ pitch:-12 } }, arms({ flex:20, abd:25 }, { flex:20 }), { ...both('hip', { flex:100, abd:6 }), ...both('kn', { flex:92 }) }) },
      { t:1.2, p:merge(SIT, { root:{ pitch:-12 } }, arms({ flex:20, abd:25 }, { flex:20 }), { ...both('hip', { flex:100, abd:6 }), ...both('kn', { flex:6 }), ...both('an', { flex:10 }) }) },
      { t:1.6, p:merge(SIT, { root:{ pitch:-12 } }, arms({ flex:20, abd:25 }, { flex:20 }), { ...both('hip', { flex:100, abd:6 }), ...both('kn', { flex:6 }), ...both('an', { flex:10 }) }) },
    ],
    gear:R => [...seat(R, { recline:12, dz:0.16, len:0.5 }), { k:'box', size:[0.7, 0.04, 0.6], at:[0, 0.02, 0] },
      { k:'lever', pivot:R('kneeOutL', 0.14, 0, 0), to:'shins', pad:0.38, r:0.025 },
      { k:'box', size:[0.08, 0.5, 0.08], at:[R('kneeOutL')[0] + 0.14, 0.25, R('kneeOutL')[2]] }] },
  curl_femoral:{ cam:{ az:-82, el:14 }, dur:3, fixY:0.82,
    keys:(() => { const base = merge({ root:{ pitch:90 }, neck:{ flex:-25 } }, arms({ flex:150, abd:22 }, { flex:75 }), both('hip', { flex:2, abd:5 }));
      return [
        { t:0,   p:merge(base, both('kn', { flex:4 }), both('an', { flex:-10 })) },
        { t:1.2, p:merge(base, both('kn', { flex:115 }), both('an', { flex:10 })) },
        { t:1.6, p:merge(base, both('kn', { flex:115 }), both('an', { flex:10 })) },
      ]; })(),
    gear:R => [...benchUnder(R('chestF', 0, 0, 0.2), R('thighs', 0, 0, 0.05), R('chestF')[1] + 0.01),
      { k:'lever', pivot:R('kneeOutL', 0.14, 0, 0), to:'calves', pad:0.38, r:0.025 }] },
  prensa_piernas:{ cam:{ az:-84, el:10, zoom:1.3 }, dur:3, fixY:0.55, keys:(() => {
      const P = -50, u = [Math.sin(rad(42)), Math.cos(rad(42))];
      const at = d => { const ik = legIK(0.55, 0, P, [0.55 - 0.03 + u[0] * d, u[1] * d], -132);
        return merge({ root:{ pitch:P }, neck:{ flex:30 } }, legPose('L', ik, 12), legPose('R', ik, 12), arms({ flex:30, abd:30 }, { flex:30 })); };
      return [{ t:0, p:at(0.4) }, { t:1.2, p:at(0.83) }, { t:1.6, p:at(0.83) }];
    })(),
    gear:R => { const f = R('feet'); return [
      { k:'box', size:[0.48, 0.08, 0.5], at:[0, R('pelvis')[1] - 0.06, R('pelvis')[2] - 0.02], f:1 },
      { k:'box', size:[0.48, 0.08, 0.85], at:[0, R('pelvis')[1] + 0.26, R('pelvis')[2] - 0.4], rot:[40, 0, 0], f:1 },
      { k:'box', size:[0.36, 0.42, 0.5], at:[0, 0.21, -0.05] },
      { k:'box', size:[0.7, 0.05, 2.2], at:[0, 0.025, 0.45] },
      { k:'cyl', r:0.03, a:[0.34, 0.3, 0.2], b:[0.34, 1.45, 1.47] }, { k:'cyl', r:0.03, a:[-0.34, 0.3, 0.2], b:[-0.34, 1.45, 1.47] },
      { k:'box', size:[0.08, 1.45, 0.08], at:[0.34, 0.72, 1.47] }, { k:'box', size:[0.08, 1.45, 0.08], at:[-0.34, 0.72, 1.47] },
      { k:'follow', to:'feet', size:[0.62, 0.05, 0.5], off:[0, -0.03, 0.02], rot:[48, 0, 0], axis:[0, Math.sin(rad(42)), Math.cos(rad(42))] }]; } },
  sentadilla_smith:{ cam:{ az:-55, el:10 }, dur:3,
    keys:(() => { const hold = arms({ abd:72, flex:10, hz:35 }, { flex:118 });
      return [
        { t:0,   p:merge(STAND, hold) },
        { t:1.3, p:merge(hold, { root:{ pitch:28 }, chest:{ flex:-6 }, ...both('hip', { flex:100, abd:12 }), ...both('kn', { flex:108 }), ...both('an', { flex:22 }) }) },
        { t:1.6, p:merge(hold, { root:{ pitch:28 }, chest:{ flex:-6 }, ...both('hip', { flex:100, abd:12 }), ...both('kn', { flex:108 }), ...both('an', { flex:22 }) }) },
      ]; })(),
    gear:() => [{ k:'bar', at:'traps', len:1.9, plate:0.2, smith:true }] },
  press_banca_smith:{ cam:{ az:-50, el:20 }, dur:3,
    keys:[
      { t:0,   p:merge(SUPINE, arms({ flex:22, abd:62 }, { flex:98 })) },
      { t:1.2, p:merge(SUPINE, arms({ flex:88, abd:14 }, { flex:6 })) },
      { t:1.6, p:merge(SUPINE, arms({ flex:88, abd:14 }, { flex:6 })) },
    ],
    gear:R => [...benchUnder(R('back', 0, 0, -0.35), R('seatBack', 0, 0, 0.1), R('back')[1] + 0.005), { k:'bar', at:'hands', len:1.9, plate:0.2, smith:true }] },
  pull_through_polea:{ cam:{ az:-80, el:10 }, dur:3,
    keys:[
      { t:0,   p:merge(STAND, both('hip', { abd:12 }), arms({ flex:-6, abd:4 }, { flex:4 })) },
      { t:1.3, p:merge({ root:{ pitch:72 }, neck:{ flex:-20 }, ...both('hip', { flex:70, abd:12 }), ...both('kn', { flex:22 }), ...both('an', { flex:8 }) }, arms({ flex:32, abd:4 }, { flex:4 })) },
      { t:1.6, p:merge({ root:{ pitch:72 }, neck:{ flex:-20 }, ...both('hip', { flex:70, abd:12 }), ...both('kn', { flex:22 }), ...both('an', { flex:8 }) }, arms({ flex:32, abd:4 }, { flex:4 })) },
    ],
    gear:R => [...column(0, R('pelvis')[2] - 0.95, 0.18, 1.0), { k:'cable', from:[0, 0.18, R('pelvis')[2] - 0.9], to:'hands', handle:'rope', f:1 }] },

  // ===================== POLEAS =====================
  triceps_polea:{ cam:{ az:-70, el:10 }, dur:3,
    keys:[
      { t:0,   p:merge(STAND, { root:{ pitch:8 } }, arms({ flex:12, abd:6 }, { flex:95 })) },
      { t:1.2, p:merge(STAND, { root:{ pitch:8 } }, arms({ flex:6, abd:6 }, { flex:4 })) },
      { t:1.6, p:merge(STAND, { root:{ pitch:8 } }, arms({ flex:6, abd:6 }, { flex:4 })) },
    ],
    gear:R => [...column(0, R('chestF')[2] + 0.4, 2.05), { k:'cable', from:[0, 2.05, R('chestF')[2] + 0.33], to:'hands', handle:'bar', barLen:0.34, f:1 }] },
  curl_polea:{ cam:{ az:-70, el:10 }, dur:3,
    keys:[
      { t:0,   p:merge(STAND, arms({ flex:4, abd:8 }, { flex:6 })) },
      { t:1.2, p:merge(STAND, arms({ flex:12, abd:8 }, { flex:132 })) },
      { t:1.6, p:merge(STAND, arms({ flex:12, abd:8 }, { flex:132 })) },
    ],
    gear:R => [...column(0, R('chestF')[2] + 0.55, 0.15), { k:'cable', from:[0, 0.15, R('chestF')[2] + 0.48], to:'hands', handle:'bar', barLen:0.5, f:1 }] },
  face_pull_polea:{ cam:{ az:-55, el:10 }, dur:3,
    keys:[
      { t:0,   p:merge(STAND, arms({ flex:88, abd:6 }, { flex:4 })) },
      { t:1.2, p:merge(STAND, arms({ flex:80, abd:80, hz:28, rot:-60 }, { flex:110 })) },
      { t:1.6, p:merge(STAND, arms({ flex:80, abd:80, hz:28, rot:-60 }, { flex:110 })) },
    ],
    gear:R => [...column(0, R('hands')[2] + 0.75, R('head')[1] - 0.12), { k:'cable', from:[0, R('head')[1] - 0.12, R('hands')[2] + 0.68], to:'hands', handle:'rope', f:1 }] },
  elevacion_lateral_polea:{ cam:{ az:-15, el:10 }, dur:3,
    keys:[
      { t:0,   p:merge(STAND, { shR:{ abd:-14, flex:12 }, elR:{ flex:12 }, shL:{ abd:20 }, elL:{ flex:60 } }) },
      { t:1.2, p:merge(STAND, { shR:{ abd:85, flex:12 }, elR:{ flex:12 }, shL:{ abd:20 }, elL:{ flex:60 } }) },
      { t:1.6, p:merge(STAND, { shR:{ abd:85, flex:12 }, elR:{ flex:12 }, shL:{ abd:20 }, elL:{ flex:60 } }) },
    ],
    gear:R => [...column(0.5, R('root')[2] + 0.05, 0.12), { k:'cable', from:[0.5, 0.12, R('root')[2]], to:'haR', handle:'d', f:1 }] },
  cruce_poleas:{ cam:{ az:-25, el:12 }, dur:3,
    keys:(() => { const st = { root:{ pitch:16 }, hipL:{ flex:22, abd:4 }, kn:{}, knL:{ flex:16 }, hipR:{ flex:-8, abd:4 }, knR:{ flex:6 }, anR:{ flex:-8 } };
      return [
        { t:0,   p:merge(st, arms({ abd:78, flex:28, hz:10 }, { flex:18 })) },
        { t:1.2, p:merge(st, arms({ abd:30, flex:62, hz:-42 }, { flex:14 })) },
        { t:1.6, p:merge(st, arms({ abd:30, flex:62, hz:-42 }, { flex:14 })) },
      ]; })(),
    gear:R => { const z = R('root')[2] - 0.2;
      return [...column(0.95, z, 1.95), ...column(-0.95, z, 1.95), { k:'box', size:[2.0, 0.08, 0.1], at:[0, 2.2, z] },
        { k:'cable', from:[0.95, 1.95, z + 0.08], to:'haL', handle:'d', f:1 }, { k:'cable', from:[-0.95, 1.95, z + 0.08], to:'haR', handle:'d', f:1 }]; } },
  pallof_press:{ cam:{ az:-20, el:10, cx:0.56 }, dur:3,
    keys:[
      { t:0,   p:merge(STAND, both('hip', { abd:10 }), both('kn', { flex:12 }), arms({ flex:30, abd:12, hz:-20 }, { flex:105 })) },
      { t:1.2, p:merge(STAND, both('hip', { abd:10 }), both('kn', { flex:12 }), arms({ flex:88, abd:4, hz:-8 }, { flex:4 })) },
      { t:1.7, p:merge(STAND, both('hip', { abd:10 }), both('kn', { flex:12 }), arms({ flex:88, abd:4, hz:-8 }, { flex:4 })) },
    ],
    gear:R => [...column(1.0, R('chestF')[2], R('chestF')[1] - 0.05), { k:'cable', from:[0.93, R('chestF')[1] - 0.05, R('chestF')[2]], to:'hands', handle:'d', f:1 }] },

  // ===================== CARDIO =====================
  caminata:{ cam:{ az:-60, el:8 }, linear:true, dur:1.5, keys:walk(1.5) },
  caminadora:{ cam:{ az:-60, el:10 }, linear:true, dur:1.5, keys:walk(1.5, 1.1),
    gear:R => { const f = R('root'); return [
      { k:'box', size:[0.62, 0.14, 1.75], at:[f[0], 0.07, f[2] + 0.05], f:1 },
      { k:'box', size:[0.08, 1.15, 0.08], at:[0.36, 0.6, f[2] + 0.75] }, { k:'box', size:[0.08, 1.15, 0.08], at:[-0.36, 0.6, f[2] + 0.75] },
      { k:'box', size:[0.8, 0.28, 0.16], at:[0, 1.28, f[2] + 0.78], rot:[-25, 0, 0], f:1 },
      { k:'cyl', r:0.02, a:[0.36, 1.05, f[2] + 0.72], b:[0.36, 1.05, f[2] + 0.2] }, { k:'cyl', r:0.02, a:[-0.36, 1.05, f[2] + 0.72], b:[-0.36, 1.05, f[2] + 0.2] }]; },
    // el cuerpo camina sobre la cinta (la cinta está a 14 cm)
    lift:0.14 },
  bici_estatica:{ cam:{ az:-75, el:10 }, linear:true, dur:1, fixY:0.88, keys:(() => {
      const P = 16, c = [0.3, 0.32], r = 0.17;   // centro de la biela [y, z] y radio
      return cycle(16, 1, u => { const a = 2 * Math.PI * u;
        const pedal = s => [c[0] + 0.065 + r * Math.sin(a + s), c[1] - 0.05 + r * Math.cos(a + s)];
        const L = legIK(0.88, 0, P, pedal(0), 8), Rr = legIK(0.88, 0, P, pedal(Math.PI), 8);
        return merge({ root:{ pitch:P }, chest:{ flex:14 }, neck:{ flex:-18 } }, legPose('L', L, 6), legPose('R', Rr, 6), arms({ flex:62, abd:12 }, { flex:28 })); });
    })(),
    gear:R => [{ k:'box', size:[0.24, 0.07, 0.3], at:[0, R('pelvis')[1] - 0.03, R('pelvis')[2] + 0.02], f:1 },
      { k:'cyl', r:0.03, a:[0, 0.1, -0.05], b:[0, R('pelvis')[1] - 0.06, R('pelvis')[2]] },
      { k:'box', size:[0.5, 0.05, 1.1], at:[0, 0.025, 0.3] },
      { k:'disc', r:0.24, w:0.06, at:[0, 0.32, 0.32], axis:'x' }, { k:'box', size:[0.08, 0.7, 0.24], at:[0, 0.4, 0.62] },
      { k:'cyl', r:0.03, a:[0, 0.7, 0.62], b:[0, R('hands')[1] - 0.02, R('hands')[2] + 0.06] },
      { k:'cyl', r:0.02, a:R('haL', 0.04, 0, 0), b:R('haR', -0.04, 0, 0) },
      { k:'lever', pivot:[0.07, 0.32, 0.32], to:'footL', pad:0.1, padR:0.02, r:0.015 },
      { k:'lever', pivot:[-0.07, 0.32, 0.32], to:'footR', pad:0.1, padR:0.02, r:0.015 }] },
  eliptica:{ cam:{ az:-75, el:10 }, linear:true, dur:1.5, fixY:1.27, keys:(() => {
      return cycle(16, 1.5, u => { const a = 2 * Math.PI * u;
        const ped = s => [0.42 + 0.06 * Math.sin(a + s), 0.06 + 0.22 * Math.cos(a + s)];
        const L = legIK(1.27, 0, 4, ped(0)), Rr = legIK(1.27, 0, 4, ped(Math.PI));
        return merge({ root:{ pitch:4 } }, legPose('L', L, 5), legPose('R', Rr, 5),
          { shL:{ flex:30 - 22 * Math.cos(a), abd:10 }, shR:{ flex:30 + 22 * Math.cos(a), abd:10 }, elL:{ flex:70 }, elR:{ flex:70 } }); });
    })(),
    gear:R => [{ k:'box', size:[0.5, 0.06, 1.6], at:[0, 0.03, 0.15] }, { k:'box', size:[0.3, 1.2, 0.2], at:[0, 0.6, 0.85], f:1 },
      { k:'follow', to:'footL', size:[0.13, 0.03, 0.34], off:[0, -0.02, 0] }, { k:'follow', to:'footR', size:[0.13, 0.03, 0.34], off:[0, -0.02, 0] },
      { k:'lever', pivot:[0.2, 0.35, 0.8], to:'footL', r:0.018 }, { k:'lever', pivot:[-0.2, 0.35, 0.8], to:'footR', r:0.018 },
      { k:'lever', pivot:[0.24, 0.95, 0.78], to:'haL', r:0.018 }, { k:'lever', pivot:[-0.24, 0.95, 0.78], to:'haR', r:0.018 },
      { k:'box', size:[0.5, 0.25, 0.12], at:[0, 1.42, 0.82], rot:[-20, 0, 0], f:1 }] },
  remo_ergometro:{ cam:{ az:-82, el:12 }, linear:true, dur:3, fixY:0.5, keys:(() => {
      const foot = [0.36, 0.86];   // tobillo [y, z] sobre la plataforma
      const at = (z, pitch, sh, el) => { const ik = legIK(0.5, z, pitch, foot, -40);
        return merge({ root:{ z, pitch } }, legPose('L', ik, 8), legPose('R', ik, 8), arms(sh, el)); };
      return [
        { t:0,    p:at(0.34, 22, { flex:82, abd:8 }, { flex:4 }) },
        { t:0.55, p:at(0.12, 10, { flex:78, abd:8 }, { flex:4 }) },
        { t:0.95, p:at(0.0, -16, { flex:28, abd:14, hz:4 }, { flex:96 }) },
        { t:1.3,  p:at(0.0, -16, { flex:30, abd:14, hz:4 }, { flex:94 }) },
        { t:2.0,  p:at(0.02, 12, { flex:80, abd:8 }, { flex:4 }) },
        { t:2.6,  p:at(0.28, 20, { flex:82, abd:8 }, { flex:4 }) },
      ]; })(),
    gear:() => [{ k:'box', size:[0.16, 0.06, 2.1], at:[0, 0.26, 0.2], f:1 }, { k:'box', size:[0.1, 0.24, 0.1], at:[0, 0.12, -0.7] },
      { k:'follow', to:'pelvis', size:[0.3, 0.06, 0.3], off:[0, -0.03, 0], axis:[0, 0, 1] },
      { k:'box', size:[0.36, 0.3, 0.05], at:[0, 0.36, 0.95], rot:[-40, 0, 0] },
      { k:'box', size:[0.46, 0.55, 0.36], at:[0, 0.32, 1.25], f:1 },
      { k:'cable', from:[0, 0.52, 1.07], to:'hands', handle:'bar', barLen:0.5 }] },
};

// ======================================================================
// GUÍA IPT 2026: ejercicios nuevos
// ======================================================================
const KNEEL = { ...both('hip', { flex:0, abd:6 }), ...both('kn', { flex:92 }), ...both('an', { flex:-45 }) };
// Rodilla derecha en el suelo, pie izquierdo delante (posición de caballero)
const HALF_KNEEL = { hipL:{ flex:88, abd:6 }, knL:{ flex:88 }, anL:{ flex:0 }, hipR:{ flex:-12, abd:6 }, knR:{ flex:96 }, anR:{ flex:-45 } };
const INCLINE = P => ({ root:{ pitch:P }, ...both('hip', { flex:90 + P, abd:8 }), ...both('kn', { flex:90 }), ...both('an', { flex:0 }) });
const rep = (a, b, hold = 0.4, up = 1.2) => [{ t:0, p:a }, { t:up, p:b }, { t:up + hold, p:b }];
const flatBench = R => benchUnder(R('back', 0, 0, -0.35), R('seatBack', 0, 0, 0.12), R('back')[1] + 0.005);
// Pila de placas con palancas: pivotes respecto al hombro
const pairLevers = (R, off, to = ['haL', 'haR'], o = {}) => [
  { k:'lever', pivot:R('shL', off[0], off[1], off[2]), to:to[0], pad:o.pad ?? 0.16, padR:o.padR ?? 0.02, padAxis:o.axis ?? [0, 1, 0], off:o.off },
  { k:'lever', pivot:R('shR', -off[0], off[1], off[2]), to:to[1], pad:o.pad ?? 0.16, padR:o.padR ?? 0.02, padAxis:o.axis ?? [0, 1, 0], off:o.off }];

Object.assign(GYM, {
  // ---------------- PECTORAL ----------------
  press_inclinado_mancuernas:{ cam:{ az:-55, el:16 }, prop:'db2', dur:3,
    keys:rep(merge(INCLINE(-55), arms({ flex:28, abd:64 }, { flex:100 })), merge(INCLINE(-55), arms({ flex:92, abd:10 }, { flex:6 }))),
    gear:R => benchIncline(R, 35) },
  press_inclinado_maquina:{ cam:{ az:-60, el:14 }, dur:3, lockY:true,
    keys:rep(merge(INCLINE(-25), arms({ flex:42, abd:60, hz:26 }, { flex:98 })), merge(INCLINE(-25), arms({ flex:118, abd:14 }, { flex:6 }))),
    gear:R => [...seat(R, { recline:25, backH:0.8 }), ...tower(0, R('seatBack')[2] - 0.6), ...pairLevers(R, [0.12, 0.5, -0.3])] },
  press_declinado_maquina:{ cam:{ az:-60, el:14 }, dur:3, lockY:true,
    keys:rep(merge(SIT, arms({ flex:22, abd:58, hz:26 }, { flex:96 })), merge(SIT, arms({ flex:62, abd:14 }, { flex:6 }))),
    gear:R => [...seat(R), ...tower(0, R('seatBack')[2] - 0.45), ...pairLevers(R, [0.12, 0.6, -0.2])] },
  fondos_paralelas:{ cam:{ az:-70, el:10 }, dur:3, hang:[0, 1.18, 0.02],
    keys:rep(merge({ root:{ pitch:8 } }, both('hip', { flex:25, abd:4 }), both('kn', { flex:75 }), arms({ flex:4, abd:12 }, { flex:4 })),
             merge({ root:{ pitch:26 } }, both('hip', { flex:38, abd:4 }), both('kn', { flex:80 }), arms({ flex:-42, abd:14 }, { flex:92 })), 0.3, 1.3),
    gear:() => [{ k:'cyl', r:0.02, a:[0.27, 1.13, -0.35], b:[0.27, 1.13, 0.45] }, { k:'cyl', r:0.02, a:[-0.27, 1.13, -0.35], b:[-0.27, 1.13, 0.45] },
      ...[[0.27, -0.3], [0.27, 0.4], [-0.27, -0.3], [-0.27, 0.4]].map(([x, z]) => ({ k:'cyl', r:0.025, a:[x, 0, z], b:[x, 1.13, z] }))] },
  fondos_maquina:{ cam:{ az:-65, el:12 }, dur:3, lockY:true,
    keys:rep(merge(SIT, arms({ flex:-28, abd:14 }, { flex:96 })), merge(SIT, arms({ flex:-4, abd:12 }, { flex:6 }))),
    gear:R => [...seat(R), ...tower(0, R('seatBack')[2] - 0.45), ...pairLevers(R, [0.2, -0.15, 0.6], ['haL', 'haR'], { axis:[0, 0, 1] })] },

  // ---------------- ESPALDA ----------------
  jalon_neutro:{ cam:{ az:-40, el:8 }, dur:3, lockY:true,
    keys:rep(merge(SIT, arms({ flex:168, abd:10 }, { flex:8 })), merge(SIT, { root:{ pitch:-8 }, chest:{ flex:-6 } }, arms({ flex:30, abd:18, hz:6 }, { flex:128 }))),
    gear:R => [...seat(R, { back:false }), { k:'cyl', r:0.05, a:R('thighs', 0.25, 0.07, -0.05), b:R('thighs', -0.25, 0.07, -0.05) },
      ...tower(0, R('pelvis')[2] - 0.5, 2.45), { k:'box', size:[0.1, 0.1, 0.7], at:[0, 2.4, R('pelvis')[2] - 0.2] },
      { k:'cable', from:[0, 2.35, R('pelvis')[2] + 0.1], to:'hands', handle:'bar', barLen:0.3 }] },
  remo_alto_unilateral_polea:{ cam:{ az:-60, el:8, cy:0.47 }, dur:3, lockY:true,
    keys:rep(merge(SIT, { shL:{ flex:20, abd:12 }, elL:{ flex:60 }, shR:{ flex:150, abd:12 }, elR:{ flex:6 }, chest:{ twist:-8 } }),
             merge(SIT, { shL:{ flex:20, abd:12 }, elL:{ flex:60 }, shR:{ flex:12, abd:16, hz:18 }, elR:{ flex:105 }, chest:{ twist:8 } })),
    gear:R => [...seat(R, { back:false }), ...column(-0.15, R('feet')[2] + 0.45, 1.95), { k:'cable', from:[-0.15, 1.95, R('feet')[2] + 0.38], to:'haR', handle:'d', f:1 }] },
  jalon_unilateral_maquina:{ cam:{ az:-30, el:8 }, dur:3, lockY:true,
    keys:rep(merge(SIT, { shL:{ flex:20, abd:12 }, elL:{ flex:60 }, shR:{ abd:160, flex:12 }, elR:{ flex:8 } }),
             merge(SIT, { shL:{ flex:20, abd:12 }, elL:{ flex:60 }, shR:{ abd:42, flex:16, hz:14 }, elR:{ flex:112 }, chest:{ side:-4 } })),
    gear:R => [...seat(R, { back:false }), { k:'cyl', r:0.05, a:R('thighs', 0.25, 0.07, -0.05), b:R('thighs', -0.25, 0.07, -0.05) },
      ...tower(0, R('pelvis')[2] - 0.55, 2.2), { k:'lever', pivot:R('shR', -0.1, 0.9, -0.4), to:'haR', pad:0.16, padR:0.02, padAxis:[0, 1, 0] }] },
  jalon_unilateral_rodilla:{ cam:{ az:-35, el:8, cy:0.44 }, dur:3,
    keys:rep(merge(KNEEL, { shL:{ abd:20 }, elL:{ flex:20 }, shR:{ flex:160, abd:22 }, elR:{ flex:6 } }),
             merge(KNEEL, { shL:{ abd:20 }, elL:{ flex:20 }, shR:{ flex:14, abd:24, hz:16 }, elR:{ flex:108 } })),
    gear:R => [...column(-0.2, R('root')[2] + 0.75, 2.0), { k:'cable', from:[-0.2, 2.0, R('root')[2] + 0.68], to:'haR', handle:'d', f:1 }] },
  pullover_polea_rodillas:{ cam:{ az:-80, el:10, cy:0.43 }, dur:3,
    keys:rep(merge(KNEEL, { root:{ pitch:42 }, ...both('hip', { flex:48, abd:8 }), chest:{ flex:-6 } }, arms({ flex:178, abd:10 }, { flex:12 })),
             merge(KNEEL, { root:{ pitch:30 }, ...both('hip', { flex:36, abd:8 }), chest:{ flex:8 } }, arms({ flex:42, abd:10 }, { flex:10 }))),
    gear:R => [...column(0, R('head')[2] + 0.75, 1.9), { k:'cable', from:[0, 1.9, R('head')[2] + 0.68], to:'hands', handle:'bar', barLen:0.6, f:1 }] },
  pullover_unilateral_polea:{ cam:{ az:-75, el:8 }, dur:3,
    keys:rep(merge(STAND, { root:{ pitch:25 }, ...both('hip', { flex:25, abd:4 }), ...both('kn', { flex:14 }), shL:{ flex:25 }, elL:{ flex:30 }, shR:{ flex:170, abd:8 }, elR:{ flex:10 } }),
             merge(STAND, { root:{ pitch:25 }, ...both('hip', { flex:25, abd:4 }), ...both('kn', { flex:14 }), shL:{ flex:25 }, elL:{ flex:30 }, shR:{ flex:22, abd:8 }, elR:{ flex:8 } })),
    gear:R => [...column(-0.1, R('head')[2] + 0.85, 1.95), { k:'cable', from:[-0.1, 1.95, R('head')[2] + 0.78], to:'haR', handle:'d', f:1 }] },
  remo_unilateral_rodilla_polea:{ cam:{ az:-70, el:10 }, dur:3,
    keys:rep(merge(HALF_KNEEL, { root:{ pitch:10 }, shL:{ flex:30 }, elL:{ flex:70 }, shR:{ flex:78, abd:8 }, elR:{ flex:6 }, chest:{ twist:-10 } }),
             merge(HALF_KNEEL, { root:{ pitch:10 }, shL:{ flex:30 }, elL:{ flex:70 }, shR:{ flex:-12, abd:14, hz:6 }, elR:{ flex:100 }, chest:{ twist:8 } })),
    gear:R => [...column(-0.15, R('hands')[2] + 0.75, 0.75), { k:'cable', from:[-0.15, 0.75, R('hands')[2] + 0.68], to:'haR', handle:'d', f:1 }] },
  encogimientos_polea:{ cam:{ az:-30, el:8 }, dur:1.5,
    keys:rep(merge(STAND, arms({ abd:14 }, { flex:4 })), merge(STAND, arms({ abd:14, up:0.1 }, { flex:4 }), { neck:{ flex:-4 } }), 0.25, 0.6),
    gear:R => [...column(0.62, R('root')[2], 0.12), ...column(-0.62, R('root')[2], 0.12),
      { k:'cable', from:[0.55, 0.12, R('root')[2]], to:'haL', handle:'d' }, { k:'cable', from:[-0.55, 0.12, R('root')[2]], to:'haR', handle:'d' }] },
  jalon_maquina:{ cam:{ az:-40, el:8 }, dur:3, lockY:true,
    keys:rep(merge(SIT, arms({ abd:150, flex:24 }, { flex:8 })), merge(SIT, { root:{ pitch:-6 }, chest:{ flex:-6 } }, arms({ abd:58, flex:24, hz:14 }, { flex:118 }))),
    gear:R => [...seat(R, { back:false }), { k:'cyl', r:0.05, a:R('thighs', 0.25, 0.07, -0.05), b:R('thighs', -0.25, 0.07, -0.05) },
      ...tower(0, R('pelvis')[2] - 0.55, 2.3), ...pairLevers(R, [0.15, 1.0, -0.45])] },
  remo_polea_prono:{ cam:{ az:-60, el:12 }, dur:3, fixY:0.56,
    keys:(() => { const legs = { ...both('hip', { flex:82, abd:8 }), ...both('kn', { flex:28 }), ...both('an', { flex:-20 }) };
      return rep(merge(legs, { root:{ pitch:10 } }, arms({ flex:80, abd:12 }, { flex:4 })),
                 merge(legs, { root:{ pitch:-4 }, chest:{ flex:-4 } }, arms({ flex:62, abd:70, hz:40 }, { flex:100 }))); })(),
    gear:R => [{ k:'box', size:[0.32, 0.4, 1.3], at:[0, 0.23, R('pelvis')[2] + 0.35], f:1 },
      { k:'box', size:[0.4, 0.3, 0.06], at:[0, 0.32, R('feet')[2] + 0.06], rot:[-15, 0, 0] },
      ...column(0, R('feet')[2] + 0.35, 0.45, 0.7), { k:'cable', from:[0, 0.45, R('feet')[2] + 0.3], to:'hands', handle:'bar', barLen:0.8, f:1 }] },
  remo_barra_prono:{ cam:{ az:-62, el:10 }, dur:3,
    keys:(() => { const hinge = { root:{ pitch:62 }, neck:{ flex:-22 }, ...both('hip', { flex:58, abd:8 }), ...both('kn', { flex:24 }), ...both('an', { flex:12 }) };
      return rep(merge(hinge, arms({ flex:62, abd:12 }, { flex:4 })), merge(hinge, arms({ flex:10, abd:30, hz:10 }, { flex:100 }))); })(),
    gear:() => [{ k:'bar', at:'hands', len:1.9, plate:0.21 }] },
  remo_smith:{ cam:{ az:-62, el:10 }, dur:3,
    keys:(() => { const hinge = { root:{ pitch:58 }, neck:{ flex:-22 }, ...both('hip', { flex:55, abd:8 }), ...both('kn', { flex:22 }), ...both('an', { flex:12 }) };
      return rep(merge(hinge, arms({ flex:58, abd:12 }, { flex:4 })), merge(hinge, arms({ flex:8, abd:30, hz:10 }, { flex:98 }))); })(),
    gear:() => [{ k:'bar', at:'hands', len:1.9, plate:0.2, smith:true }] },
  remo_invertido:{ cam:{ az:-80, el:10 }, dur:3, hang:[0, 1.16, 0],
    keys:rep(merge({ root:{ pitch:-68 } }, both('hip', { flex:0, abd:6 }), both('kn', { flex:2 }), both('an', { flex:-10 }), arms({ flex:90, abd:16 }, { flex:4 })),
             merge({ root:{ pitch:-55.5 } }, both('hip', { flex:0, abd:6 }), both('kn', { flex:2 }), both('an', { flex:-22 }), arms({ flex:28, abd:40, hz:6 }, { flex:110 }))),
    gear:() => [{ k:'bar', at:'hands', len:1.9, plate:0, lock:[0, 0] }, { k:'cyl', r:0.03, a:[0.75, 0, 0], b:[0.75, 1.6, 0] }, { k:'cyl', r:0.03, a:[-0.75, 0, 0], b:[-0.75, 1.6, 0] },
      { k:'box', size:[0.2, 0.04, 0.6], at:[0.75, 0.02, 0] }, { k:'box', size:[0.2, 0.04, 0.6], at:[-0.75, 0.02, 0] }] },

  // ---------------- TRÍCEPS ----------------
  triceps_polea_unilateral:{ cam:{ az:-70, el:10 }, dur:3,
    keys:rep(merge(STAND, { root:{ pitch:8 }, shL:{ abd:14 }, elL:{ flex:30 }, shR:{ flex:10, abd:6 }, elR:{ flex:95 } }),
             merge(STAND, { root:{ pitch:8 }, shL:{ abd:14 }, elL:{ flex:30 }, shR:{ flex:4, abd:6 }, elR:{ flex:4 } })),
    gear:R => [...column(-0.1, R('chestF')[2] + 0.4, 2.05), { k:'cable', from:[-0.1, 2.05, R('chestF')[2] + 0.33], to:'haR', handle:'d', f:1 }] },
  triceps_katana:{ cam:{ az:-25, el:10 }, dur:3,
    keys:rep(merge(STAND, { shL:{ abd:14 }, elL:{ flex:20 }, shR:{ flex:120, abd:-28, hz:-10 }, elR:{ flex:135 }, chest:{ twist:-8 } }),
             merge(STAND, { shL:{ abd:14 }, elL:{ flex:20 }, shR:{ flex:140, abd:28 }, elR:{ flex:6 }, chest:{ twist:4 } })),
    gear:R => [...column(0.55, R('root')[2] - 0.35, 0.15), { k:'cable', from:[0.5, 0.15, R('root')[2] - 0.3], to:'haR', handle:'d', f:1 }] },
  extension_unilateral_mancuerna:{ cam:{ az:-70, el:10 }, prop:'db', dur:3,
    keys:rep(merge(STAND, { shR:{ flex:172, abd:4 }, elR:{ flex:140 }, shL:{ abd:14 }, elL:{ flex:30 } }),
             merge(STAND, { shR:{ flex:172, abd:4 }, elR:{ flex:6 }, shL:{ abd:14 }, elL:{ flex:30 } })) },
  press_frances_mancuernas:{ cam:{ az:-70, el:16 }, prop:'db2', dur:3,
    keys:rep(merge(SUPINE, arms({ flex:108, abd:10 }, { flex:118 })), merge(SUPINE, arms({ flex:96, abd:10 }, { flex:6 }))),
    gear:flatBench },
  press_frances_barra:{ cam:{ az:-70, el:16 }, dur:3,
    keys:rep(merge(SUPINE, arms({ flex:108, abd:8 }, { flex:118 })), merge(SUPINE, arms({ flex:96, abd:8 }, { flex:6 }))),
    gear:R => [...flatBench(R), { k:'bar', at:'hands', len:1.25, plate:0.13, plates:1 }] },
  press_jm:{ cam:{ az:-62, el:16 }, dur:3,
    keys:rep(merge(SUPINE, arms({ flex:50, abd:14 }, { flex:118 })), merge(SUPINE, arms({ flex:90, abd:8 }, { flex:6 }))),
    gear:R => [...flatBench(R), { k:'bar', at:'hands', len:1.9, plate:0.21 }] },

  // ---------------- BÍCEPS ----------------
  curl_barra_z:{ cam:{ az:-60, el:10 }, dur:3,
    keys:rep(merge(STAND, arms({ flex:4, abd:10 }, { flex:6 })), merge(STAND, arms({ flex:14, abd:10 }, { flex:134 }))),
    gear:() => [{ k:'bar', at:'hands', len:1.25, plate:0.13, plates:1 }] },
  curl_inclinado:{ cam:{ az:-70, el:12 }, prop:'db2', dur:3,
    keys:rep(merge(INCLINE(-35), arms({ flex:-35, abd:8 }, { flex:6 })), merge(INCLINE(-35), arms({ flex:-28, abd:8 }, { flex:132 }))),
    gear:R => benchIncline(R, 55) },
  curl_predicador:{ cam:{ az:-72, el:14 }, dur:3, lockY:true,
    keys:rep(merge(SIT, { root:{ pitch:10 } }, arms({ flex:52, abd:10 }, { flex:18 })), merge(SIT, { root:{ pitch:10 } }, arms({ flex:52, abd:10 }, { flex:128 }))),
    gear:R => { const e = R('elL'), s = R('shL'); const c = [0, (e[1] + s[1]) / 2 - 0.06, (e[2] + s[2]) / 2 + 0.02];
      return [...seat(R, { back:false }), { k:'box', size:[0.55, 0.05, 0.36], at:c, rot:[42, 0, 0] },
        { k:'cyl', r:0.035, a:[0, 0, c[2] + 0.05], b:[0, c[1] - 0.12, c[2] + 0.05] }, { k:'bar', at:'hands', len:1.25, plate:0.13, plates:1 }]; } },
  curl_predicador_unilateral:{ cam:{ az:-72, el:14 }, prop:'db', dur:3, lockY:true,
    keys:rep(merge(SIT, { root:{ pitch:10 }, shL:{ flex:40, abd:-6 }, elL:{ flex:60 }, shR:{ flex:52, abd:4 }, elR:{ flex:18 } }),
             merge(SIT, { root:{ pitch:10 }, shL:{ flex:40, abd:-6 }, elL:{ flex:60 }, shR:{ flex:52, abd:4 }, elR:{ flex:128 } })),
    gear:R => { const e = R('elR'), s = R('shR'); const c = [e[0] + 0.05, (e[1] + s[1]) / 2 - 0.06, (e[2] + s[2]) / 2 + 0.02];
      return [...seat(R, { back:false }), { k:'box', size:[0.45, 0.05, 0.36], at:c, rot:[42, 0, 0] },
        { k:'cyl', r:0.035, a:[c[0], 0, c[2] + 0.05], b:[c[0], c[1] - 0.12, c[2] + 0.05] }]; } },
  curl_bayesian:{ cam:{ az:-75, el:10 }, dur:3,
    keys:rep(merge(STAND, { hipL:{ flex:16 }, knL:{ flex:10 }, hipR:{ flex:-10 }, shL:{ flex:10, abd:10 }, elL:{ flex:20 }, shR:{ flex:-28, abd:8 }, elR:{ flex:6 } }),
             merge(STAND, { hipL:{ flex:16 }, knL:{ flex:10 }, hipR:{ flex:-10 }, shL:{ flex:10, abd:10 }, elL:{ flex:20 }, shR:{ flex:-22, abd:8 }, elR:{ flex:128 } })),
    gear:R => [...column(-0.15, R('root')[2] - 0.75, 0.2), { k:'cable', from:[-0.15, 0.2, R('root')[2] - 0.68], to:'haR', handle:'d', f:1 }] },

  // ---------------- DELTOIDES ----------------
  press_militar_barra:{ cam:{ az:-40, el:10 }, dur:3, lockY:true,
    keys:rep(merge(SIT, arms({ abd:78, flex:18, hz:8 }, { flex:122 })), merge(SIT, arms({ abd:170, flex:10 }, { flex:4 }))),
    gear:R => [...seat(R, { backH:0.9 }), { k:'bar', at:'hands', len:1.9, plate:0.2 }] },
  press_hombro_maquina:{ cam:{ az:-45, el:10 }, dur:3, lockY:true,
    keys:rep(merge(SIT, arms({ abd:80, flex:16, hz:8 }, { flex:118 })), merge(SIT, arms({ abd:165, flex:12 }, { flex:6 }))),
    gear:R => [...seat(R, { backH:0.9 }), ...tower(0, R('seatBack')[2] - 0.45), ...pairLevers(R, [0.42, -0.15, -0.12])] },
  press_militar_smith:{ cam:{ az:-40, el:10 }, dur:3, lockY:true,
    keys:rep(merge(SIT, arms({ abd:76, flex:24, hz:4 }, { flex:118 })), merge(SIT, arms({ abd:168, flex:18 }, { flex:4 }))),
    gear:R => [...seat(R, { backH:0.9 }), { k:'bar', at:'hands', len:1.9, plate:0.2, smith:true }] },
  landmine_press_rodillas:{ cam:{ az:-76, el:10 }, prop:'landmine', lm:{ side:'front', dist:1.3, lateral:0.14, hand:'R' }, dur:3,
    keys:rep(merge(HALF_KNEEL, { root:{ pitch:6 }, shL:{ abd:12 }, elL:{ flex:20 }, shR:{ flex:18, abd:34, hz:-28 }, elR:{ flex:122 } }),
             merge(HALF_KNEEL, { root:{ pitch:10 }, shL:{ abd:12 }, elL:{ flex:20 }, shR:{ flex:130, abd:10, hz:-16 }, elR:{ flex:4 }, chest:{ twist:-6 } })) },
  elevacion_lateral_apoyado:{ cam:{ az:-20, el:12 }, prop:'db2', dur:3,
    keys:rep(merge({ root:{ pitch:45 } }, both('hip', { flex:30, abd:6 }), both('kn', { flex:18 }), both('an', { flex:10 }), arms({ flex:45, abd:8 }, { flex:10 })),
             merge({ root:{ pitch:45 } }, both('hip', { flex:30, abd:6 }), both('kn', { flex:18 }), both('an', { flex:10 }), arms({ flex:45, abd:80 }, { flex:10 }))),
    gear:R => { const c = R('chestF', 0, -0.03, 0.03); return [{ k:'box', size:[0.3, 0.06, 0.8], at:[0, c[1] - 0.2, c[2] - 0.22], rot:[-45, 0, 0], f:1 },
      { k:'cyl', r:0.035, a:[0, 0, c[2] - 0.1], b:[0, c[1] - 0.35, c[2] - 0.25] }, { k:'box', size:[0.5, 0.04, 0.8], at:[0, 0.02, c[2] - 0.3] }]; } },
  elevacion_lateral_sentado:{ cam:{ az:-20, el:10 }, prop:'db2', dur:3, lockY:true,
    keys:rep(merge(SIT, arms({ abd:10 }, { flex:10 })), merge(SIT, arms({ abd:86, flex:8 }, { flex:10 }))),
    gear:R => seat(R, { back:false }) },
  pajaros_polea:{ cam:{ az:-25, el:10 }, dur:3,
    keys:rep(merge(STAND, arms({ flex:88, abd:4, hz:-28 }, { flex:6 })), merge(STAND, arms({ flex:88, abd:4, hz:62 }, { flex:6 }))),
    gear:R => { const z = R('hands')[2] + 0.55, y = R('shL')[1];
      return [...column(0.8, z, y), ...column(-0.8, z, y), { k:'cable', from:[-0.75, y, z - 0.05], to:'haL', handle:'d' }, { k:'cable', from:[0.75, y, z - 0.05], to:'haR', handle:'d' }]; } },
  pajaros_maquina:{ cam:{ az:-140, el:16 }, dur:3, lockY:true,
    keys:rep(merge(SIT, { root:{ pitch:6 } }, arms({ flex:88, abd:4, hz:-12 }, { flex:6 })), merge(SIT, { root:{ pitch:6 } }, arms({ flex:88, abd:4, hz:70 }, { flex:6 }))),
    gear:R => [...seat(R, { back:false }), { k:'box', size:[0.36, 0.55, 0.07], at:R('chestF', 0, -0.05, 0.05), f:1 },
      ...tower(0, R('chestF')[2] + 0.6), ...pairLevers(R, [0.02, 0.45, 0.45])] },

  // ---------------- ANTEBRAZO ----------------
  curl_muneca:{ cam:{ az:-75, el:16 }, prop:'db2', dbOff:-0.07, dur:1.5, lockY:true,
    keys:rep(merge(SIT, { root:{ pitch:28 } }, arms({ flex:42, abd:4, rot:-90 }, { flex:62 }), both('ha', { flex:-40 })),
             merge(SIT, { root:{ pitch:28 } }, arms({ flex:42, abd:4, rot:-90 }, { flex:62 }), both('ha', { flex:45 })), 0.25, 0.6),
    gear:R => seat(R, { back:false }) },
  extension_muneca:{ cam:{ az:-75, el:16 }, prop:'db2', dbOff:-0.07, dur:1.5, lockY:true,
    keys:rep(merge(SIT, { root:{ pitch:28 } }, arms({ flex:42, abd:4, rot:90 }, { flex:62 }), both('ha', { flex:-35 })),
             merge(SIT, { root:{ pitch:28 } }, arms({ flex:42, abd:4, rot:90 }, { flex:62 }), both('ha', { flex:40 })), 0.25, 0.6),
    gear:R => seat(R, { back:false }) },
});

// Sentadilla guiada con los pies fijos en una plataforma: la pelvis recorre `path(u)` → [Y, Z]
function guidedSquat(pitch, ankle, path, toe = 0, extra = {}){
  return cycle(12, 3, u => { const s = (1 - Math.cos(2 * Math.PI * u)) / 2, [Y, Z] = path(s);
    const ik = legIK(Y, Z, pitch, ankle, toe);
    return merge({ root:{ y:Y, z:Z, pitch } }, legPose('L', ik, 10), legPose('R', ik, 10), extra); });
}
const HOLD_BACK = arms({ abd:72, flex:10, hz:35 }, { flex:118 });   // manos en la barra sobre los trapecios

Object.assign(GYM, {
  // ---------------- CUÁDRICEPS ----------------
  sentadilla_hack:{ cam:{ az:-70, el:14 }, linear:true, dur:3, absY:true,
    keys:guidedSquat(-38, [0.24, 0.4], s => [0.98 - 0.4 * s, 0.18 * s], -20, arms({ flex:20, abd:30 }, { flex:120 })),
    gear:R => { const a = R('back'), d = [0, -0.4, 0.18]; const n = Math.hypot(d[1], d[2]);
      return [{ k:'follow', to:'back', size:[0.42, 0.9, 0.07], off:[0, -0.08, -0.06], rot:[-38, 0, 0], axis:[0, d[1] / n, d[2] / n] },
        { k:'box', size:[0.7, 0.05, 0.5], at:[0, 0.18, 0.46], rot:[-20, 0, 0], f:1 }, { k:'box', size:[0.7, 0.18, 0.6], at:[0, 0.09, 0.46] },
        { k:'cyl', r:0.03, a:[0.3, 0.2, 0.55], b:[0.3, a[1] + 0.9, a[2] - 0.45] }, { k:'cyl', r:0.03, a:[-0.3, 0.2, 0.55], b:[-0.3, a[1] + 0.9, a[2] - 0.45] }]; } },
  sentadilla_pendular:{ cam:{ az:-80, el:10 }, linear:true, dur:3, absY:true,
    keys:guidedSquat(-14, [0.22, 0.32], s => [0.98 - 0.44 * s, -0.06 * s], -8, arms({ flex:30, abd:20 }, { flex:120 })),
    gear:R => [{ k:'lever', pivot:[0, 1.95, -0.75], to:'traps', pad:0.45, padR:0.05, r:0.035 },
      { k:'box', size:[0.7, 0.05, 0.5], at:[0, 0.17, 0.36], rot:[-8, 0, 0] }, { k:'box', size:[0.7, 0.15, 0.6], at:[0, 0.075, 0.36] },
      { k:'box', size:[0.12, 2.0, 0.12], at:[0, 1.0, -0.8] }, { k:'box', size:[0.6, 0.04, 0.6], at:[0, 0.02, -0.8] }] },
  sissy_squat:{ cam:{ az:-80, el:10 }, dur:3,
    keys:rep(merge(STAND, { shL:{ flex:60, abd:30 }, elL:{ flex:20 }, ...both('an', { flex:-22 }), ...both('kn', { flex:8 }) }),
             merge({ root:{ pitch:-30 }, neck:{ flex:20 }, shL:{ flex:80, abd:30 }, elL:{ flex:10 }, shR:{ flex:60, abd:10 }, elR:{ flex:60 } },
               both('hip', { flex:10, abd:6 }), both('kn', { flex:108 }), both('an', { flex:-28 })), 0.3, 1.3),
    gear:R => [{ k:'cyl', r:0.025, a:R('haL', 0.04, -2, 0), b:R('haL', 0.04, 0.25, 0) }, { k:'box', size:[0.3, 0.04, 0.3], at:R('haL', 0.04, -R('haL')[1] + 0.02, 0) }] },

  // ---------------- ISQUIOSURALES ----------------
  curl_femoral_sentado:{ cam:{ az:-80, el:12 }, dur:3, fixY:0.66,
    keys:rep(merge(SIT, { root:{ pitch:-15 } }, both('hip', { flex:98, abd:6 }), both('kn', { flex:8 }), both('an', { flex:10 }), arms({ flex:30, abd:25 }, { flex:30 })),
             merge(SIT, { root:{ pitch:-15 } }, both('hip', { flex:98, abd:6 }), both('kn', { flex:100 }), both('an', { flex:10 }), arms({ flex:30, abd:25 }, { flex:30 }))),
    gear:R => [...seat(R, { recline:15, dz:0.16, len:0.5 }), { k:'cyl', r:0.05, a:R('thighs', 0.26, 0.09, 0.02), b:R('thighs', -0.26, 0.09, 0.02) },
      { k:'lever', pivot:R('kneeOutL', 0.14, 0, 0), to:'calves', pad:0.38, r:0.025 }, { k:'box', size:[0.08, 0.5, 0.08], at:[R('kneeOutL')[0] + 0.14, 0.25, R('kneeOutL')[2]] }] },

  // ---------------- GLÚTEO ----------------
  hip_thrust_smith:{ cam:{ az:-22, el:26 }, dur:3, absY:true, keys:(() => {
      const foot = [0.07, 0.5];
      const at = (y, z, pitch) => { const ik = legIK(y, z, pitch, foot); return merge({ root:{ y, z, pitch }, neck:{ flex:30 } }, legPose('L', ik, 10), legPose('R', ik, 10), arms({ flex:20, abd:34 }, { flex:40 })); };
      return rep(at(0.24, -0.08, -60), at(0.5, 0.0, -90), 0.4, 1.2); })(),
    gear:() => [{ k:'box', size:[0.9, 0.08, 0.35], at:[0, 0.41, -0.72], f:1 }, { k:'box', size:[0.8, 0.37, 0.2], at:[0, 0.185, -0.72] }, { k:'bar', at:'hips', len:1.9, plate:0.2, smith:true }] },
  hiperextension_gluteo:{ cam:{ az:-80, el:8 }, dur:3, fixY:1.0, keys:(() => {
      const at = (p, flex) => merge({ root:{ pitch:p }, spine:{ flex }, chest:{ flex }, neck:{ flex } }, both('hip', { flex:p - 45, abd:12, rot:20 }), both('kn', { flex:8 }), both('an', { flex:-20 }), arms({ flex:40, abd:-6 }, { flex:130 }));
      return rep(at(118, 22), at(45, 12), 0.4, 1.2); })(),
    gear:R => hyperBench(R) },
  hiperextension:{ cam:{ az:-80, el:8 }, dur:3, fixY:1.0, keys:(() => {
      const at = (p, flex) => merge({ root:{ pitch:p }, spine:{ flex }, chest:{ flex:0 }, neck:{ flex:0 } }, both('hip', { flex:p - 45, abd:5 }), both('kn', { flex:4 }), both('an', { flex:-20 }), arms({ flex:40, abd:-6 }, { flex:130 }));
      return rep(at(118, 4), at(45, -4), 0.4, 1.2); })(),
    gear:R => hyperBench(R) },
  bulgara_smith:{ cam:{ az:-52, el:12 }, linear:true, dur:3, absY:true, keys:(() => {
      return cycle(12, 3, u => { const s = (1 - Math.cos(2 * Math.PI * u)) / 2, Y = 0.9 - 0.36 * s, Z = -0.04 * s, P = 6;
        const F = legIK(Y, Z, P, [0.07, 0.32]), B = legIK(Y, Z, P, [0.5, -0.62], 95);
        return merge({ root:{ y:Y, z:Z, pitch:P } }, legPose('L', F, 6), legPose('R', B, 6), HOLD_BACK); }); })(),
    gear:R => [{ k:'box', size:[0.36, 0.06, 0.4], at:[R('anR')[0], 0.42, R('anR')[2] - 0.05], f:1 }, { k:'box', size:[0.3, 0.4, 0.3], at:[R('anR')[0], 0.2, R('anR')[2] - 0.05] },
      { k:'bar', at:'traps', len:1.9, plate:0.2, smith:true }] },
  patada_gluteo_polea:{ cam:{ az:-80, el:10 }, dur:3,
    keys:rep(merge({ root:{ pitch:55 }, neck:{ flex:-20 }, hipL:{ flex:52, abd:4 }, knL:{ flex:12 }, anL:{ flex:6 }, hipR:{ flex:72, abd:4 }, knR:{ flex:95 } }, arms({ flex:75, abd:12 }, { flex:70 })),
             merge({ root:{ pitch:55 }, neck:{ flex:-20 }, hipL:{ flex:52, abd:4 }, knL:{ flex:12 }, anL:{ flex:6 }, hipR:{ flex:-12, abd:4 }, knR:{ flex:30 } }, arms({ flex:75, abd:12 }, { flex:70 }))),
    gear:R => { const c = R('chestF', 0, -0.02, 0); return [{ k:'box', size:[0.32, 0.06, 0.7], at:[0, c[1] - 0.17, c[2] - 0.05], rot:[-30, 0, 0] },
      { k:'cyl', r:0.035, a:[0, 0, c[2] - 0.05], b:[0, c[1] - 0.3, c[2] - 0.08] }, { k:'box', size:[0.5, 0.04, 0.5], at:[0, 0.02, c[2]] },
      ...column(-0.1, R('root')[2] - 1.0, 0.15, 1.0), { k:'cable', from:[-0.1, 0.15, R('root')[2] - 0.93], to:'anR', handle:'strap', f:1 }]; } },
  patada_lateral_polea:{ cam:{ az:-15, el:10 }, dur:3,
    keys:rep(merge(STAND, { shR:{ abd:55, flex:10 }, elR:{ flex:20 }, shL:{ abd:12 }, elL:{ flex:20 }, hipL:{ abd:4 } }),
             merge(STAND, { shR:{ abd:55, flex:10 }, elR:{ flex:20 }, shL:{ abd:12 }, elL:{ flex:20 }, hipL:{ abd:40 }, chest:{ side:-6 } })),
    gear:R => [...column(-0.62, R('root')[2] + 0.05, 0.12), { k:'cable', from:[-0.55, 0.12, R('root')[2]], to:'anL', handle:'strap', f:1 }] },
  abduccion_maquina:{ cam:{ az:-15, el:22 }, dur:3, lockY:true,
    keys:rep(merge(SIT, { root:{ pitch:-18 } }, both('hip', { flex:78, abd:5 }), both('kn', { flex:86 }), arms({ flex:20, abd:30 }, { flex:40 })),
             merge(SIT, { root:{ pitch:-18 } }, both('hip', { flex:78, abd:34 }), both('kn', { flex:86 }), arms({ flex:20, abd:30 }, { flex:40 }))),
    gear:R => [...seat(R, { recline:18 }), { k:'lever', pivot:R('pelvis', 0.16, 0.02, 0.12), to:'kneeOutL', pad:0.28, padR:0.05, padAxis:[0, 1, 0], r:0.02 },
      { k:'lever', pivot:R('pelvis', -0.16, 0.02, 0.12), to:'kneeOutR', pad:0.28, padR:0.05, padAxis:[0, 1, 0], r:0.02 },
      { k:'follow', to:'footL', size:[0.14, 0.03, 0.3], off:[0, -0.02, 0] }, { k:'follow', to:'footR', size:[0.14, 0.03, 0.3], off:[0, -0.02, 0] }] },
  aduccion_maquina:{ cam:{ az:-15, el:22 }, dur:3, lockY:true,
    keys:rep(merge(SIT, { root:{ pitch:-18 } }, both('hip', { flex:78, abd:36 }), both('kn', { flex:86 }), arms({ flex:20, abd:30 }, { flex:40 })),
             merge(SIT, { root:{ pitch:-18 } }, both('hip', { flex:78, abd:6 }), both('kn', { flex:86 }), arms({ flex:20, abd:30 }, { flex:40 }))),
    gear:R => [...seat(R, { recline:18 }), { k:'lever', pivot:R('pelvis', 0.16, 0.02, 0.12), to:'kneeInL', pad:0.28, padR:0.05, padAxis:[0, 1, 0], r:0.02 },
      { k:'lever', pivot:R('pelvis', -0.16, 0.02, 0.12), to:'kneeInR', pad:0.28, padR:0.05, padAxis:[0, 1, 0], r:0.02 },
      { k:'follow', to:'footL', size:[0.14, 0.03, 0.3], off:[0, -0.02, 0] }, { k:'follow', to:'footR', size:[0.14, 0.03, 0.3], off:[0, -0.02, 0] }] },

  // ---------------- GEMELO ----------------
  talones_prensa:{ cam:{ az:-84, el:10, zoom:1.3 }, dur:1.5, fixY:0.55, keys:(() => {
      const P = -50, u = [Math.sin(rad(42)), Math.cos(rad(42))];
      const at = (d, toe) => { const ik = legIK(0.55, 0, P, [0.52 + u[0] * d, u[1] * d], toe);
        return merge({ root:{ pitch:P }, neck:{ flex:30 } }, legPose('L', ik, 12), legPose('R', ik, 12), arms({ flex:30, abd:30 }, { flex:30 })); };
      return rep(at(0.8, -140), at(0.86, -100), 0.25, 0.6); })(),
    gear:R => [
      { k:'box', size:[0.48, 0.08, 0.5], at:[0, R('pelvis')[1] - 0.06, R('pelvis')[2] - 0.02], f:1 },
      { k:'box', size:[0.48, 0.08, 0.85], at:[0, R('pelvis')[1] + 0.26, R('pelvis')[2] - 0.4], rot:[40, 0, 0], f:1 },
      { k:'box', size:[0.36, 0.42, 0.5], at:[0, 0.21, -0.05] }, { k:'box', size:[0.7, 0.05, 2.2], at:[0, 0.025, 0.45] },
      { k:'cyl', r:0.03, a:[0.34, 0.3, 0.2], b:[0.34, 1.45, 1.47] }, { k:'cyl', r:0.03, a:[-0.34, 0.3, 0.2], b:[-0.34, 1.45, 1.47] },
      { k:'follow', to:'toes', size:[0.62, 0.05, 0.5], off:[0, -0.05, 0.12], rot:[48, 0, 0], axis:[0, Math.sin(rad(42)), Math.cos(rad(42))] }] },
  talones_sentado_maquina:{ cam:{ az:-80, el:12 }, dur:1.5, lockY:true,
    keys:rep(merge(SIT, arms({ flex:30, abd:12 }, { flex:70 }), both('an', { flex:14 })),
             merge(SIT, arms({ flex:30, abd:12 }, { flex:70 }), both('hip', { flex:97, abd:7 }), both('kn', { flex:86 }), both('an', { flex:-30 })), 0.25, 0.6),
    gear:R => [...seat(R, { back:false }), { k:'box', size:[0.5, 0.08, 0.22], at:R('toes', 0, -0.1, -0.02) },
      { k:'follow', to:'thighs', size:[0.5, 0.07, 0.18], off:[0, 0.1, 0.06], axis:[0, 1, 0] }, { k:'box', size:[0.08, 0.6, 0.08], at:[0.32, 0.3, R('thighs')[2] + 0.05] }] },
  talones_smith:{ cam:{ az:-70, el:10 }, dur:1.5, lift:0.1,
    keys:rep(merge(STAND, HOLD_BACK, both('an', { flex:4 })), merge(STAND, HOLD_BACK, both('an', { flex:-32 })), 0.25, 0.6),
    gear:() => [{ k:'box', size:[0.6, 0.1, 0.3], at:[0, 0.05, 0.06] }, { k:'bar', at:'traps', len:1.9, plate:0.2, smith:true }] },

  // ---------------- ABDOMEN ----------------
  crunch_polea:{ cam:{ az:-80, el:10 }, dur:3,
    keys:rep(merge(KNEEL, { root:{ pitch:14 }, ...both('hip', { flex:14, abd:6 }), spine:{ flex:4 }, chest:{ flex:4 } }, arms({ flex:150, abd:22 }, { flex:140 })),
             merge(KNEEL, { root:{ pitch:34 }, ...both('hip', { flex:34, abd:6 }), spine:{ flex:30 }, chest:{ flex:32 }, neck:{ flex:15 } }, arms({ flex:150, abd:22 }, { flex:140 }))),
    gear:R => [...column(0, R('head')[2] + 0.7, 1.95), { k:'cable', from:[0, 1.95, R('head')[2] + 0.63], to:'hands', handle:'rope', f:1 }] },
  elevacion_rodillas:{ cam:{ az:-70, el:6 }, dur:3, hang:[0, 2.15, 0],
    keys:rep(merge(arms({ flex:178, abd:16 }, { flex:4 }), both('hip', { flex:2, abd:4 }), both('kn', { flex:10 }), both('an', { flex:-20 })),
             merge(arms({ flex:178, abd:16 }, { flex:4 }), { root:{ pitch:-14 } }, both('hip', { flex:105, abd:6 }), both('kn', { flex:100 }), both('an', { flex:-20 }))),
    gear:() => [{ k:'cyl', r:0.018, a:[0.62, 2.18, 0], b:[-0.62, 2.18, 0] }, { k:'cyl', r:0.03, a:[0.62, 0, 0], b:[0.62, 2.2, 0] }, { k:'cyl', r:0.03, a:[-0.62, 0, 0], b:[-0.62, 2.2, 0] },
      { k:'box', size:[0.2, 0.04, 0.7], at:[0.62, 0.02, 0] }, { k:'box', size:[0.2, 0.04, 0.7], at:[-0.62, 0.02, 0] }] },
  rueda_abdominal:{ cam:{ az:-80, el:12 }, dur:3,
    keys:rep(merge({ root:{ pitch:66 }, neck:{ flex:-10 } }, both('hip', { flex:66, abd:6 }), both('kn', { flex:90 }), both('an', { flex:-40 }), arms({ flex:66, abd:8 }, { flex:4 })),
             merge({ root:{ pitch:80 }, neck:{ flex:-14 } }, both('hip', { flex:20, abd:6 }), both('kn', { flex:30 }), both('an', { flex:-40 }), arms({ flex:172, abd:8 }, { flex:4 })), 0.3, 1.3),
    gear:() => [{ k:'wheel' }] },

  // ---------------- HALTEROFILIA Y CROSSFIT (derivados olímpicos, orden de enseñanza IPT) ----------------
  // Posturas: colgado (hang, barra sobre las rodillas) → posición de potencia (barra en la cadera) → triple
  // extensión (puntas de pie, cadera y rodilla extendidas, encogimiento) → recepción (rack o por encima de la cabeza).
  jump_shrug:{ cam:{ az:-72, el:8 }, dur:1.5, keys:(() => {
    const g = 10;   // agarre al ancho de hombros
    const hang = merge({ root:{ pitch:34 } }, both('hip', { flex:50, abd:5 }), both('kn', { flex:24 }), both('an', { flex:10 }), arms({ flex:34, abd:g }, { flex:0 }));
    const dip = merge({ root:{ pitch:16 } }, both('hip', { flex:38, abd:5 }), both('kn', { flex:36 }), both('an', { flex:20 }), arms({ flex:16, abd:g }, { flex:0 }));
    const top = merge({ root:{ pitch:-6, air:0.08 } }, both('hip', { flex:-8, abd:5 }), both('kn', { flex:2 }), both('an', { flex:-40 }), arms({ flex:0, abd:g, up:0.07 }, { flex:0 }));
    return [{ t:0, p:hang }, { t:0.4, p:dip }, { t:0.7, p:top }, { t:1.05, p:dip }];
  })(), gear:() => [{ k:'bar', at:'hands', len:2.0, plate:0.2 }] },
  high_pull:{ cam:{ az:-72, el:8 }, dur:1.5, keys:(() => {
    const g = 10;
    const hang = merge({ root:{ pitch:26 } }, both('hip', { flex:38, abd:5 }), both('kn', { flex:22 }), both('an', { flex:10 }), arms({ flex:26, abd:g }, { flex:0 }));
    const dip = merge({ root:{ pitch:14 } }, both('hip', { flex:34, abd:5 }), both('kn', { flex:34 }), both('an', { flex:20 }), arms({ flex:14, abd:g }, { flex:0 }));
    const ext = merge({ root:{ pitch:-5 } }, both('hip', { flex:-5, abd:5 }), both('kn', { flex:4 }), both('an', { flex:-30 }), arms({ flex:2, abd:g, up:0.05 }, { flex:0 }));
    const high = merge({ root:{ pitch:-3 } }, both('hip', { flex:-3, abd:5 }), both('kn', { flex:6 }), both('an', { flex:-26 }), arms({ flex:30, abd:78, up:0.04 }, { flex:112 }));
    return [{ t:0, p:hang }, { t:0.35, p:dip }, { t:0.6, p:ext }, { t:0.8, p:high }, { t:1.2, p:dip }];
  })(), gear:() => [{ k:'bar', at:'hands', len:2.0, plate:0.2 }] },
  hang_power_clean:{ cam:{ az:-72, el:8 }, dur:3, keys:(() => {
    const g = 10;
    const hang = merge({ root:{ pitch:26 } }, both('hip', { flex:38, abd:5 }), both('kn', { flex:22 }), both('an', { flex:10 }), arms({ flex:26, abd:g }, { flex:0 }));
    const dip = merge({ root:{ pitch:14 } }, both('hip', { flex:34, abd:5 }), both('kn', { flex:34 }), both('an', { flex:20 }), arms({ flex:14, abd:g }, { flex:0 }));
    const ext = merge({ root:{ pitch:-5 } }, both('hip', { flex:-5, abd:5 }), both('kn', { flex:4 }), both('an', { flex:-30 }), arms({ flex:4, abd:g, up:0.05 }, { flex:10 }));
    const catchR = merge({ root:{ pitch:10 } }, both('hip', { flex:48, abd:8 }), both('kn', { flex:58 }), both('an', { flex:26 }), arms({ flex:92, abd:18 }, { flex:150 }));
    const rack = merge({ root:{ pitch:0 } }, both('hip', { flex:0, abd:5 }), both('kn', { flex:0 }), both('an', { flex:0 }), arms({ flex:92, abd:18 }, { flex:150 }));
    return [{ t:0, p:hang }, { t:0.45, p:dip }, { t:0.75, p:ext }, { t:1.0, p:catchR }, { t:1.6, p:rack }, { t:2.1, p:rack }, { t:2.6, p:hang }];
  })(), gear:() => [{ k:'bar', at:'hands', len:2.0, plate:0.2 }] },
  power_clean:{ cam:{ az:-72, el:8 }, dur:3, keys:(() => {
    const g = 10;
    const floor = merge({ root:{ pitch:56 } }, both('hip', { flex:96, abd:8 }), both('kn', { flex:96 }), both('an', { flex:30 }), arms({ flex:56, abd:g }, { flex:0 }));
    const knee = merge({ root:{ pitch:44 } }, both('hip', { flex:62, abd:6 }), both('kn', { flex:34 }), both('an', { flex:12 }), arms({ flex:44, abd:g }, { flex:0 }));
    const ext = merge({ root:{ pitch:-5 } }, both('hip', { flex:-5, abd:5 }), both('kn', { flex:4 }), both('an', { flex:-30 }), arms({ flex:4, abd:g, up:0.05 }, { flex:10 }));
    const catchR = merge({ root:{ pitch:10 } }, both('hip', { flex:48, abd:8 }), both('kn', { flex:58 }), both('an', { flex:26 }), arms({ flex:92, abd:18 }, { flex:150 }));
    const rack = merge({ root:{ pitch:0 } }, both('hip', { flex:0, abd:5 }), both('kn', { flex:0 }), both('an', { flex:0 }), arms({ flex:92, abd:18 }, { flex:150 }));
    const hang = merge({ root:{ pitch:26 } }, both('hip', { flex:38, abd:5 }), both('kn', { flex:22 }), both('an', { flex:10 }), arms({ flex:26, abd:g }, { flex:0 }));
    return [{ t:0, p:floor }, { t:0.45, p:knee }, { t:0.8, p:ext }, { t:1.05, p:catchR }, { t:1.6, p:rack }, { t:2.05, p:rack }, { t:2.45, p:hang }, { t:2.8, p:floor }];
  })(), gear:() => [{ k:'bar', at:'hands', len:2.0, plate:0.2 }] },
  push_jerk:{ cam:{ az:-60, el:8 }, dur:3, keys:(() => {
    const rackArms = arms({ flex:92, abd:18 }, { flex:150 }), up = arms({ flex:174, abd:12 }, { flex:0 });
    const stand = merge(both('hip', { abd:5 }), rackArms);
    const dip = merge({ root:{ pitch:2 } }, both('hip', { flex:22, abd:5 }), both('kn', { flex:26 }), both('an', { flex:16 }), rackArms);
    const drive = merge({ root:{ pitch:-2 } }, both('hip', { flex:-2, abd:5 }), both('an', { flex:-22 }), arms({ flex:130, abd:14 }, { flex:60 }));
    const catchJ = merge({ root:{ pitch:4 } }, both('hip', { flex:34, abd:6 }), both('kn', { flex:40 }), both('an', { flex:22 }), up);
    const lock = merge(both('hip', { abd:5 }), up);
    return [{ t:0, p:stand }, { t:0.4, p:dip }, { t:0.65, p:drive }, { t:0.9, p:catchJ }, { t:1.5, p:lock }, { t:2.0, p:lock }, { t:2.6, p:stand }];
  })(), gear:() => [{ k:'bar', at:'hands', len:2.0, plate:0.2 }] },
  overhead_squat:{ cam:{ az:-62, el:8 }, dur:3, keys:(() => {
    const up = arms({ flex:176, abd:30 }, { flex:0 });
    const stand = merge(both('hip', { abd:8 }), up);
    const bottom = merge({ root:{ pitch:26 }, chest:{ flex:-8 } }, both('hip', { flex:108, abd:14 }), both('kn', { flex:118 }), both('an', { flex:32 }), arms({ flex:196, abd:30 }, { flex:0 }));
    return [{ t:0, p:stand }, { t:1.3, p:bottom }, { t:1.6, p:bottom }, { t:2.6, p:stand }];
  })(), gear:() => [{ k:'bar', at:'hands', len:2.0, plate:0.2 }] },
  hang_power_snatch:{ cam:{ az:-64, el:8 }, dur:3, keys:(() => {
    const g = 34;   // agarre ancho de arrancada
    const hang = merge({ root:{ pitch:28 } }, both('hip', { flex:40, abd:6 }), both('kn', { flex:22 }), both('an', { flex:10 }), arms({ flex:28, abd:g }, { flex:0 }));
    const dip = merge({ root:{ pitch:16 } }, both('hip', { flex:36, abd:6 }), both('kn', { flex:34 }), both('an', { flex:20 }), arms({ flex:16, abd:g }, { flex:0 }));
    const ext = merge({ root:{ pitch:-5 } }, both('hip', { flex:-5, abd:5 }), both('kn', { flex:4 }), both('an', { flex:-30 }), arms({ flex:20, abd:g, up:0.05 }, { flex:40 }));
    const catchS = merge({ root:{ pitch:14 }, chest:{ flex:-6 } }, both('hip', { flex:52, abd:10 }), both('kn', { flex:62 }), both('an', { flex:26 }), arms({ flex:188, abd:34 }, { flex:0 }));
    const lock = merge(both('hip', { abd:6 }), arms({ flex:178, abd:34 }, { flex:0 }));
    return [{ t:0, p:hang }, { t:0.45, p:dip }, { t:0.75, p:ext }, { t:1.0, p:catchS }, { t:1.55, p:lock }, { t:2.0, p:lock }, { t:2.6, p:hang }];
  })(), gear:() => [{ k:'bar', at:'hands', len:2.0, plate:0.2 }] },
  hollow_hold:{ cam:{ az:-80, el:14 }, dur:3, keys:(() => {
    const h = (d = 0) => merge({ root:{ pitch:-90 }, spine:{ flex:12 + d }, chest:{ flex:12 + d }, neck:{ flex:14 } },
      both('hip', { flex:26 + d, abd:3 }), both('kn', { flex:4 }), both('an', { flex:-25 }), arms({ flex:172 - d, abd:6 }, { flex:4 }));
    return [{ t:0, p:h(0) }, { t:1.5, p:h(3) }];
  })() },
  box_jump:{ cam:{ az:-78, el:10 }, dur:3, keys:(() => {
    const H = 0.5, Z = 0.62;   // cajón de 50 cm delante
    const stand = merge(STAND, { root:{ z:0 } });
    const load = merge({ root:{ pitch:42, z:0 } }, both('hip', { flex:88, abd:6 }), both('kn', { flex:96 }), both('an', { flex:28 }), arms({ flex:-40, abd:8 }, { flex:10 }));
    const fly = merge({ root:{ pitch:8, z:Z * 0.55, air:H + 0.22 } }, both('hip', { flex:70, abd:6 }), both('kn', { flex:95 }), both('an', { flex:-10 }), arms({ flex:100, abd:10 }, { flex:20 }));
    const land = merge({ root:{ pitch:22, z:Z, air:H } }, both('hip', { flex:56, abd:6 }), both('kn', { flex:64 }), both('an', { flex:22 }), arms({ flex:70, abd:10 }, { flex:20 }));
    const top = merge(STAND, { root:{ z:Z, air:H } });
    const down = merge({ root:{ z:Z * 0.55, air:H * 0.45 } }, { hipL:{ flex:8, abd:4 }, knL:{ flex:30 }, anL:{ flex:10 }, hipR:{ flex:-18, abd:4 }, knR:{ flex:6 }, anR:{ flex:-20 } }, ARMS_DOWN);
    return [{ t:0, p:stand }, { t:0.45, p:load }, { t:0.75, p:fly }, { t:1.0, p:land }, { t:1.45, p:top }, { t:1.9, p:top }, { t:2.35, p:down }, { t:2.75, p:stand }];
  })(), gear:() => [{ k:'box', size:[0.6, 0.5, 0.5], at:[0, 0.25, 0.62], f:1 }] },
});

// Banco de hiperextensiones a 45°: cojín delante de la cadera y apoyo de tobillos
function hyperBench(R){
  const h = R('hips'), f = R('feet'), n = [0, -Math.sin(rad(45)), Math.cos(rad(45))];
  const c = [0, h[1] + n[1] * 0.06, h[2] + n[2] * 0.06];
  return [{ k:'box', size:[0.42, 0.34, 0.09], at:c, rot:[45, 0, 0], f:1 },
    { k:'cyl', r:0.035, a:[0, c[1] - 0.05, c[2] + 0.05], b:[0, 0.08, f[2] + 0.1] },
    { k:'box', size:[0.5, 0.06, 1.4], at:[0, 0.03, (c[2] + f[2]) / 2] },
    { k:'cyl', r:0.045, a:R('calves', 0.2, 0, -0.02), b:R('calves', -0.2, 0, -0.02) },
    { k:'box', size:[0.36, 0.04, 0.3], at:R('feet', 0, -0.04, 0), rot:[-45, 0, 0] }];
}
