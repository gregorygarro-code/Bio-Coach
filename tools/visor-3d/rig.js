// Maniquí procedural (estilo media/3d) + render por fotogramas.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

const D = Math.PI / 180;
const BG = 0xf9f8f4;
const SKIN = 0xdcdcd9;

// ---------- escena ----------
const W = 480, H = 480;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(BG);
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a86, 1.35));
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(-1.2, 6.5, 2.2); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 9; sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 0.5, far: 15 });
scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 0.95); fill.position.set(-2, 3, 4); scene.add(fill);   // luz frontal (sin sombra)
const rim = new THREE.DirectionalLight(0xffffff, 0.5); rim.position.set(3, 2, 1); scene.add(rim);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.2 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const mat = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.66, metalness: 0 });
const black = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.45, metalness: 0.1 });
const sphereG = new THREE.SphereGeometry(1, 48, 32);
const V2 = THREE.Vector2;
function add(parent, geo, x = 0, y = 0, z = 0, rx = 0, rz = 0){
  const me = new THREE.Mesh(geo, mat); me.position.set(x, y, z); me.rotation.set(rx, 0, rz);
  me.castShadow = true; me.receiveShadow = true; parent.add(me); return me;
}
function blob(parent, sx, sy, sz, x = 0, y = 0, z = 0, rx = 0){
  const me = add(parent, sphereG, x, y, z, rx); me.scale.set(sx, sy, sz); return me;
}
// Pieza de contorno anatómico: perfil [t (0 arriba → 1 abajo), radio], extremos redondeados.
// sx/sz achatan la sección (p. ej. tórax ancho y poco profundo).
function lathe(profile, len, sx = 1, sz = 1){
  const pts = [], r0 = profile[0][1], r1 = profile[profile.length - 1][1];
  for(let i = 0; i < 8; i++){ const a = i / 8 * Math.PI / 2; pts.push(new V2(Math.sin(a) * r0, r0 * 0.75 * Math.cos(a))); }
  new THREE.SplineCurve(profile.map(([t, r]) => new V2(r, -t * len))).getPoints(30).forEach(p => pts.push(p));
  for(let i = 1; i <= 8; i++){ const a = i / 8 * Math.PI / 2; pts.push(new V2(Math.cos(a) * r1, -len - r1 * 0.75 * Math.sin(a))); }
  pts[pts.length - 1].x = 0.0001; pts[0].x = 0.0001;
  const g = new THREE.LatheGeometry(pts.reverse(), 48); g.scale(sx, 1, sz); g.computeVertexNormals(); return g;
}
const node = (parent, x = 0, y = 0, z = 0) => { const n = new THREE.Object3D(); n.position.set(x, y, z); parent.add(n); return n; };

// ---------- esqueleto ----------
// Mira hacia +Z; su izquierda es +X. Las extremidades cuelgan hacia −Y.
const L = { spine: 0.24, chest: 0.27, neck: 0.07, uarm: 0.29, farm: 0.26, thigh: 0.44, shin: 0.43 };
const root = node(scene);                 // pelvis (altura de cadera)
const body = {};
body.root = root;
// Pelvis tipo «bañador»
add(root, lathe([[0, 0.125], [0.35, 0.15], [0.75, 0.14], [1, 0.1]], 0.15, 1.12, 0.74), 0, 0.075, 0.0);
body.spine = node(root, 0, 0.04, 0);
// Abdomen
add(body.spine, lathe([[0, 0.12], [0.5, 0.108], [1, 0.12]], 0.17, 1.06, 0.74), 0, 0.2, 0.0);
body.chest = node(body.spine, 0, L.spine, 0);
// Tórax ancho + pectorales + trapecios
add(body.chest, lathe([[0, 0.115], [0.12, 0.178], [0.32, 0.186], [0.7, 0.145], [1, 0.106]], 0.3, 1.3, 0.72), 0, 0.27, 0.0);
blob(body.chest, 0.165, 0.075, 0.05, 0, 0.17, 0.07, 0.12);              // placa pectoral
blob(body.chest, 0.11, 0.06, 0.06, 0, 0.06, 0.055);                // costillas bajas
blob(body.chest, 0.13, 0.05, 0.075, 0, 0.265, -0.01);
body.neck = node(body.chest, 0, L.chest, 0);
add(body.neck, lathe([[0, 0.05], [1, 0.06]], 0.09), 0, 0.085, 0);
body.head = node(body.neck, 0, L.neck, 0);
blob(body.head, 0.083, 0.13, 0.098, 0, 0.11, 0.0, -0.22);         // cráneo (huevo)
blob(body.head, 0.066, 0.058, 0.07, 0, 0.04, 0.04, 0.25);         // mandíbula
for(const s of [1, -1]){
  const k = s > 0 ? 'L' : 'R';
  const sh = body['sh' + k] = node(body.chest, s * 0.185, L.chest - 0.035, 0);
  blob(sh, 0.083, 0.078, 0.082, s * 0.008, -0.012, 0);             // deltoides
  add(sh, lathe([[0, 0.058], [0.15, 0.064], [0.45, 0.06], [0.8, 0.047], [1, 0.042]], 0.25, 1, 1.06), 0, -0.035, 0);
  const el = body['el' + k] = node(sh, 0, -L.uarm, 0);
  add(el, lathe([[0, 0.045], [0.22, 0.054], [0.62, 0.041], [1, 0.033]], 0.22, 1.12, 0.95), 0, -0.004, 0);
  const ha = body['ha' + k] = node(el, 0, -L.farm, 0);
  blob(ha, 0.06, 0.062, 0.06, 0, -0.042, 0);                        // puño (bola)
  const hip = body['hip' + k] = node(root, s * 0.088, -0.03, 0);
  add(hip, lathe([[0, 0.09], [0.15, 0.096], [0.55, 0.079], [0.9, 0.058], [1, 0.054]], 0.4, 1, 1.06), 0, -0.01, 0.004);
  const kn = body['kn' + k] = node(hip, 0, -L.thigh, 0);
  add(kn, lathe([[0, 0.058], [0.22, 0.066], [0.5, 0.054], [0.85, 0.038], [1, 0.035]], 0.39, 1, 1.08), 0, -0.012, -0.006);
  const an = body['an' + k] = node(kn, 0, -L.shin, 0);
  const foot = add(an, lathe([[0, 0.042], [0.25, 0.05], [0.7, 0.048], [1, 0.034]], 0.2, 1.1, 0.85), 0, -0.03, -0.045, -Math.PI / 2);
  void foot;
}

// ---------- material ----------
const props = new THREE.Group(); scene.add(props);
function dumbbell(hand){
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.2, 14), black); bar.rotation.z = Math.PI / 2; g.add(bar);
  for(const x of [-0.085, 0.085]){ const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 24), black); p.rotation.z = Math.PI / 2; p.position.x = x; p.castShadow = true; g.add(p); }
  g.position.set(0, -0.035, 0); hand.add(g); return g;
}
const bandMat = new THREE.LineBasicMaterial({ color: 0xd93025 });
const bandLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), bandMat);
bandLine.visible = false; scene.add(bandLine);
let rope = null;

// Landmine: barra anclada en el suelo por un extremo; el otro (manga con discos) va en las manos.
// ex.lm = { side:'front'|'behind', dist (m desde los pies), lateral (m), hand:'R'|undefined (ambas manos) }
let lm = null;
const UP = new THREE.Vector3(0, 1, 0);
function cylBetween(mesh, a, b){
  const d = b.clone().sub(a), len = d.length();
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, d.normalize());
  mesh.scale.set(1, len, 1);
}
function landmineSetup(ex){
  if(lm){ scene.remove(lm.g); lm = null; }
  if(ex.prop !== 'landmine') return;
  setPose(poseAt(ex, 0));
  const toe = wp(body.anR, 0, -0.07, 0.15), heel = wp(body.anR, 0, -0.07, -0.04);
  const toe2 = wp(body.anL, 0, -0.07, 0.15), heel2 = wp(body.anL, 0, -0.07, -0.04);
  const fwd = toe.clone().sub(heel).add(toe2.clone().sub(heel2)).setY(0).normalize();
  const mid = heel.clone().add(heel2).multiplyScalar(0.5).setY(0);
  const o = ex.lm || {};
  const A = mid.addScaledVector(fwd, (o.side === 'behind' ? -1 : 1) * (o.dist ?? 1.3));
  if(o.lateral) A.addScaledVector(new THREE.Vector3(fwd.z, 0, -fwd.x), o.lateral);
  A.y = 0.07;
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.34), black); base.position.set(A.x, 0.0125, A.z); base.receiveShadow = true; g.add(base);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.07, 18), black); post.position.set(A.x, 0.05, A.z); g.add(post);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 14), black); bar.castShadow = true; g.add(bar);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 16), black); sleeve.castShadow = true; g.add(sleeve);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 18), black); g.add(collar);
  const plates = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 1, 32), black); m.castShadow = true; g.add(m); return m; });
  scene.add(g);
  lm = { g, A, bar, sleeve, collar, plates, hand: o.hand };
}
function landmineUpdate(){
  if(!lm) return;
  const grip = lm.hand === 'R' ? wp(body.haR, 0, -0.045, 0)
    : wp(body.haL, 0, -0.045, 0).add(wp(body.haR, 0, -0.045, 0)).multiplyScalar(0.5);
  const u = grip.clone().sub(lm.A).normalize(), at = k => grip.clone().addScaledVector(u, k);
  cylBetween(lm.bar, lm.A, at(-0.40));
  cylBetween(lm.sleeve, at(-0.40), at(0.06));
  cylBetween(lm.collar, at(-0.315), at(-0.285));
  cylBetween(lm.plates[0], at(-0.275), at(-0.235));
  cylBetween(lm.plates[1], at(-0.23), at(-0.19));
}

// ---------- poses ----------
// Ángulos en grados. flex>0 = hacia delante; abd>0 = hacia fuera; rot = giro sobre el eje del hueso.
// Hombro/cadera: primero abducción (plano frontal), luego flexión (plano sagital); hz = giro
// horizontal alrededor del eje vertical del tronco (>0 hacia atrás); rot = rotación sobre el hueso.
const QX = new THREE.Vector3(1, 0, 0), QY = new THREE.Vector3(0, 1, 0), QZ = new THREE.Vector3(0, 0, 1);
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function limbRot(n, flex, abd, rot, hz, s){
  n.quaternion.setFromAxisAngle(QY, s * hz * D)
    .multiply(qa.setFromAxisAngle(QX, -flex * D))
    .multiply(qb.setFromAxisAngle(QZ, s * abd * D))
    .multiply(qa.setFromAxisAngle(QY, s * rot * D));
}
const JOINTS = ['root', 'spine', 'chest', 'neck', 'shL', 'shR', 'elL', 'elR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR'];
function setPose(P){
  const g = (k, f) => (P[k] && P[k][f]) || 0;
  // cuerpo entero: pitch (inclinar hacia delante), yaw (girar), roll (de lado)
  root.rotation.set(g('root', 'pitch') * D, g('root', 'yaw') * D, -g('root', 'roll') * D, 'YXZ');
  root.position.set(g('root', 'x'), 0.95, g('root', 'z'));
  body.spine.rotation.set(g('spine', 'flex') * D, g('spine', 'twist') * D, g('spine', 'side') * D);
  body.chest.rotation.set(g('chest', 'flex') * D, g('chest', 'twist') * D, g('chest', 'side') * D);
  body.neck.rotation.set(g('neck', 'flex') * D, g('neck', 'twist') * D, 0);
  for(const [k, s] of [['L', 1], ['R', -1]]){
    limbRot(body['sh' + k], g('sh' + k, 'flex'), g('sh' + k, 'abd'), g('sh' + k, 'rot'), g('sh' + k, 'hz'), s);
    body['el' + k].rotation.set(-g('el' + k, 'flex') * D, 0, 0);
    limbRot(body['hip' + k], g('hip' + k, 'flex'), g('hip' + k, 'abd'), g('hip' + k, 'rot'), g('hip' + k, 'hz'), s);
    body['kn' + k].rotation.set(g('kn' + k, 'flex') * D, 0, 0);
    body['an' + k].rotation.set(-g('an' + k, 'flex') * D, 0, 0);
  }
  scene.updateMatrixWorld(true);
  // apoyo en el suelo: el punto más bajo toca y = 0 (+ salto)
  const pts = contactPoints();
  const minY = Math.min(...pts.map(p => p.y));
  root.position.y += -minY + (g('root', 'air') || 0);
  scene.updateMatrixWorld(true);
}
const tmp = new THREE.Vector3();
function wp(n, x = 0, y = 0, z = 0){ return n.localToWorld(new THREE.Vector3(x, y, z)); }
function contactPoints(){
  const out = [];
  for(const k of ['L', 'R']){
    out.push(wp(body['an' + k], 0, -0.07, 0.15), wp(body['an' + k], 0, -0.07, -0.04));   // punta y talón
    out.push(wp(body['ha' + k], 0, -0.085, 0), wp(body['kn' + k], 0, 0, 0.05).add(new THREE.Vector3(0, -0.05, 0)));
    out.push(wp(body['el' + k], 0, -0.04, 0));
  }
  out.push(wp(root, 0, -0.1, 0), wp(root, 0, 0, -0.1), wp(body.chest, 0, 0.12, -0.115), wp(body.chest, 0, 0.12, 0.125),
           wp(body.head, 0, 0.1, -0.1), wp(body.head, 0, 0.1, 0.11), wp(body.head, 0, 0.22, 0));
  return out;
}
function bodyPoints(){
  const out = contactPoints();
  out.push(wp(body.head, 0, 0.23, 0));
  for(const k of ['L', 'R']) out.push(wp(body['ha' + k], 0, -0.1, 0), wp(body['sh' + k]), wp(body['el' + k]));
  return out;
}

// Interpolación entre fotogramas clave (suavizada) en un bucle
function lerpPose(A, B, t){
  const o = {};
  for(const j of new Set([...Object.keys(A), ...Object.keys(B)])){
    o[j] = {}; const a = A[j] || {}, b = B[j] || {};
    for(const f of new Set([...Object.keys(a), ...Object.keys(b)])) o[j][f] = (a[f] || 0) + ((b[f] || 0) - (a[f] || 0)) * t;
  }
  return o;
}
function poseAt(ex, time){
  const keys = ex.keys, dur = ex.dur || 3, t = ((time % dur) + dur) % dur;
  for(let i = 0; i < keys.length; i++){
    const a = keys[i], b = keys[i + 1] || { ...keys[0], t: dur };
    if(t >= a.t && t <= b.t){ const u = (t - a.t) / Math.max(1e-6, b.t - a.t); const s = ex.linear ? u : (1 - Math.cos(u * Math.PI)) / 2;
      return lerpPose(a.p, b.p, s); }
  }
  return keys[0].p;
}

// ---------- cámara: encuadre fijo que abarca toda la animación ----------
function frameCamera(ex){
  const box = new THREE.Box3();
  for(let i = 0; i < 24; i++){ setPose(poseAt(ex, i / 24 * (ex.dur || 3))); propsUpdate(ex, i / 24 * (ex.dur || 3)); bodyPoints().forEach(p => box.expandByPoint(p)); }
  if(lm && !(ex.lm && ex.lm.crop)) box.expandByPoint(lm.A);   // que se vea el anclaje del landmine
  box.expandByPoint(new THREE.Vector3(box.min.x, 0, box.min.z));
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const az = (ex.cam?.az ?? -35) * D, el = (ex.cam?.el ?? 12) * D;
  const dirv = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const radius = Math.max(size.x, size.y, size.z) * 0.5 + 0.12;
  const dist = radius / Math.sin(camera.fov * D / 2) * (ex.cam?.zoom ?? 1.22);
  camera.position.copy(c).addScaledVector(dirv, dist);
  camera.lookAt(c.x, c.y - size.y * 0.04, c.z);
}

function propsUpdate(ex, time){
  landmineUpdate();
  bandLine.visible = ex.prop === 'band' || ex.prop === 'legband';
  if(bandLine.visible){
    const a = ex.prop === 'band' ? wp(body.haL, 0, -0.035, 0) : wp(body.knL, 0, -0.1, 0);
    const b = ex.prop === 'band' ? wp(body.haR, 0, -0.035, 0) : wp(body.knR, 0, -0.1, 0);
    bandLine.geometry.setFromPoints([a, b]);
  }
  if(ex.prop === 'rope'){
    if(rope){ scene.remove(rope); rope.geometry.dispose(); }
    const a = wp(body.haL, 0, -0.035, 0), b = wp(body.haR, 0, -0.035, 0);
    const ang = (time / (ex.ropePeriod || 0.5)) * Math.PI * 2;
    const mid = a.clone().add(b).multiplyScalar(0.5), axis = b.clone().sub(a).normalize();
    // arco que gira alrededor del eje entre las manos, pasando bajo los pies
    const pts = [];
    for(let i = 0; i <= 24; i++){
      const u = i / 24, along = a.clone().lerp(b, u);
      const r = Math.pow(Math.sin(u * Math.PI), 0.55) * 0.97;
      const v = new THREE.Vector3(0, -r, 0).applyAxisAngle(axis, ang);
      pts.push(along.add(v));
    }
    rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.008, 6), black);
    scene.add(rope);
    void mid;
  }
}

const dbs = [];
export function setup(ex){
  dbs.forEach(g => g.parent.remove(g)); dbs.length = 0;
  if(ex.prop === 'db' || ex.prop === 'db2'){ dbs.push(dumbbell(body.haR)); if(ex.prop === 'db2') dbs.push(dumbbell(body.haL)); }
  if(rope){ scene.remove(rope); rope = null; }
  landmineSetup(ex);
  frameCamera(ex);
}
export function draw(ex, time){
  setPose(poseAt(ex, time)); propsUpdate(ex, time);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
}
