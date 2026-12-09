// Maniquí procedural (estilo media/3d) + render por fotogramas.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

const D = Math.PI / 180;
const BG = 0xf9f8f4;
const SKIN = 0xd6d6d6;          // gris neutro claro (medido en los vídeos originales)

// ---------- escena ----------
const W = 480, H = 480;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;   // admite radio de desenfoque
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;   // luces suaves sin quemar (como los originales)
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(BG);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);   // objetivo angular como los vídeos originales
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 0.55));
const sun = new THREE.DirectionalLight(0xffffff, 0.75);
sun.position.set(2.0, 6.5, -1.0); sun.castShadow = true;   // la posición real la fija lightsFor() según la cámara
sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 7; sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 0.5, far: 15 });
sun.shadow.camera.up.set(0, 0, 1);   // luz casi cenital: con up=(0,1,0) la sombra se deforma
scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 2.5); fill.position.set(-2, 3, 4); scene.add(fill, fill.target);   // luz principal frontal (sin sombra)
const rim = new THREE.DirectionalLight(0xffffff, 0.35); rim.position.set(3, 2, 1); scene.add(rim, rim.target);
const side = new THREE.DirectionalLight(0xffffff, 0.55); scene.add(side, side.target);   // relleno desde la derecha: el borde en sombra no se ennegrece
scene.add(sun.target);
const SUN = { back:-1.3, right:0.8, up:9.5 }, KEY = { front:3.2, left:2.4, up:1.6 };
const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.22 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const mat = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.66, metalness: 0 });
const black = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.5, metalness: 0.05 });   // mancuernas, barras, discos, cables
const slate = new THREE.MeshStandardMaterial({ color: 0x2a2d35, roughness: 0.72, metalness: 0 });     // bancos, asientos y máquinas (gris pizarra de los originales)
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
add(root, lathe([[0, 0.13], [0.35, 0.158], [0.75, 0.148], [1, 0.105]], 0.15, 1.18, 0.78), 0, 0.075, 0.0);
body.spine = node(root, 0, 0.04, 0);
// Abdomen
add(body.spine, lathe([[0, 0.12], [0.5, 0.108], [1, 0.12]], 0.17, 1.06, 0.74), 0, 0.2, 0.0);
body.chest = node(body.spine, 0, L.spine, 0);
// Tórax ancho + pectorales + trapecios
add(body.chest, lathe([[0, 0.125], [0.12, 0.198], [0.32, 0.21], [0.7, 0.165], [1, 0.115]], 0.3, 1.42, 0.82), 0, 0.27, 0.0);
blob(body.chest, 0.165, 0.075, 0.05, 0, 0.17, 0.07, 0.12);              // placa pectoral
blob(body.chest, 0.13, 0.05, 0.075, 0, 0.265, -0.01);
body.neck = node(body.chest, 0, L.chest, 0);
add(body.neck, lathe([[0, 0.05], [1, 0.06]], 0.09), 0, 0.085, 0);
body.head = node(body.neck, 0, L.neck, 0);
blob(body.head, 0.098, 0.15, 0.113, 0, 0.125, 0.0, -0.22);         // cráneo (huevo)
blob(body.head, 0.078, 0.067, 0.082, 0, 0.047, 0.047, 0.25);         // mandíbula
for(const s of [1, -1]){
  const k = s > 0 ? 'L' : 'R';
  const sh = body['sh' + k] = node(body.chest, s * 0.185, L.chest - 0.035, 0);
  blob(sh, 0.106, 0.1, 0.104, s * 0.016, -0.016, 0);             // deltoides
  add(sh, lathe([[0, 0.074], [0.15, 0.082], [0.45, 0.077], [0.8, 0.06], [1, 0.053]], 0.25, 1, 1.06), 0, -0.035, 0);
  const el = body['el' + k] = node(sh, 0, -L.uarm, 0);
  add(el, lathe([[0, 0.058], [0.22, 0.069], [0.62, 0.052], [1, 0.042]], 0.22, 1.12, 0.95), 0, -0.004, 0);
  blob(el, 0.05, 0.05, 0.05, 0, 0.0, -0.01);                       // codo
  const ha = body['ha' + k] = node(el, 0, -L.farm, 0);
  blob(ha, 0.07, 0.072, 0.07, 0, -0.045, 0);                        // puño (bola)
  const hip = body['hip' + k] = node(root, s * 0.088, -0.03, 0);
  add(hip, lathe([[0, 0.106], [0.15, 0.115], [0.55, 0.095], [0.9, 0.069], [1, 0.064]], 0.4, 1, 1.06), 0, -0.01, 0.004);
  const kn = body['kn' + k] = node(hip, 0, -L.thigh, 0);
  add(kn, lathe([[0, 0.068], [0.22, 0.079], [0.5, 0.064], [0.85, 0.045], [1, 0.041]], 0.39, 1, 1.08), 0, -0.012, -0.006);
  blob(kn, 0.05, 0.055, 0.04, 0, 0.005, 0.045);                        // rótula
  const an = body['an' + k] = node(kn, 0, -L.shin, 0);
  const foot = add(an, lathe([[0, 0.047], [0.25, 0.057], [0.7, 0.054], [1, 0.038]], 0.21, 1.1, 0.85), 0, -0.03, -0.05, -Math.PI / 2);
  void foot;
}

// ---------- material ----------
const props = new THREE.Group(); scene.add(props);
function dumbbell(hand){
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.2, 14), black); bar.rotation.z = Math.PI / 2; g.add(bar);
  for(const x of [-0.085, 0.085]){ const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 24), black); p.rotation.z = Math.PI / 2; p.position.x = x; p.castShadow = true; g.add(p); }
  g.position.set(0, dbOffset, 0); hand.add(g); return g;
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


// ---------- equipo de gimnasio (ex.gear) ----------
// ex.gear(R) → lista de piezas. R(nombre) da puntos del cuerpo en la postura inicial (t = 0) para
// colocar bancos, columnas y máquinas. Estáticas: {k:'box', size:[x,y,z], at:[x,y,z], rot:[rx,ry,rz]},
// {k:'cyl', r, a:[..], b:[..]}, {k:'disc', r, w, at:[..], axis:'x'|'y'|'z'}. Dinámicas (cada fotograma):
// {k:'bar', at:'hands'|'traps'|'hips'|'clav', len, plate (radio), smith} barra libre, Z o de multipower;
// {k:'cable', from:[..], to:punto, handle:'d'|'rope'|'bar'|'strap'|'none'} polea → mano/tobillo;
// {k:'lever', pivot:[..], to:punto, pad:largo} brazo de máquina; {k:'follow', to:punto, size, off, rot} pieza
// que acompaña a un punto (plataforma, carro, asiento); {k:'wheel', to:punto} rueda abdominal.
// `f:1` en una pieza estática la incluye en el encuadre.
const tmpV = new THREE.Vector3();
const PTS = {
  haL: () => wp(body.haL, 0, -0.045, 0), haR: () => wp(body.haR, 0, -0.045, 0),
  hands: () => PTS.haL().add(PTS.haR()).multiplyScalar(0.5),
  footL: () => wp(body.anL, 0, -0.065, 0.05), footR: () => wp(body.anR, 0, -0.065, 0.05),
  feet: () => PTS.footL().add(PTS.footR()).multiplyScalar(0.5),
  toeL: () => wp(body.anL, 0, -0.06, 0.15), toeR: () => wp(body.anR, 0, -0.06, 0.15),
  toes: () => PTS.toeL().add(PTS.toeR()).multiplyScalar(0.5),
  anL: () => wp(body.anL, 0, -0.02, 0), anR: () => wp(body.anR, 0, -0.02, 0),
  shinL: () => wp(body.knL, 0, -0.34, 0.075), shinR: () => wp(body.knR, 0, -0.34, 0.075),
  shins: () => PTS.shinL().add(PTS.shinR()).multiplyScalar(0.5),
  calfL: () => wp(body.knL, 0, -0.34, -0.075), calfR: () => wp(body.knR, 0, -0.34, -0.075),
  calves: () => PTS.calfL().add(PTS.calfR()).multiplyScalar(0.5),
  thighL: () => wp(body.hipL, 0, -0.33, 0.1), thighR: () => wp(body.hipR, 0, -0.33, 0.1),
  thighs: () => PTS.thighL().add(PTS.thighR()).multiplyScalar(0.5),
  kneeOutL: () => wp(body.knL, 0.075, 0.02, 0), kneeOutR: () => wp(body.knR, -0.075, 0.02, 0),
  kneeInL: () => wp(body.knL, -0.07, 0.02, 0), kneeInR: () => wp(body.knR, 0.07, 0.02, 0),
  traps: () => wp(body.chest, 0, 0.29, -0.1), clav: () => wp(body.chest, 0, 0.27, 0.13),
  hips: () => wp(root, 0, -0.02, 0.16), pelvis: () => wp(root, 0, -0.13, -0.01), seatBack: () => wp(root, 0, -0.04, -0.16),
  back: () => wp(body.chest, 0, 0.14, -0.15), chestF: () => wp(body.chest, 0, 0.14, 0.15),
  elL: () => wp(body.elL), elR: () => wp(body.elR), shL: () => wp(body.shL), shR: () => wp(body.shR),
  head: () => wp(body.head, 0, 0.12, 0), root: () => wp(root),
};
const pt = (name) => Array.isArray(name) ? new THREE.Vector3(...name) : PTS[name]();
const lateral = (node) => wp(node, 1, 0, 0).sub(wp(node)).normalize();
const XAX = new THREE.Vector3(1, 0, 0);
let gear = null;
function gearClear(){ if(gear){ scene.remove(gear.g); gear = null; } }
function mesh(geo, parent, material = black, cast = true){ const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; }
// Equipo fijo: gris pizarra; las piezas altas (columnas, rieles, torres) no proyectan sombra, como en los originales
const fixedMesh = (geo, parent, h) => mesh(geo, parent, slate, h < 1.2);
function barGroup(len, plateR, nPlates){
  const g = new THREE.Group();
  const bar = mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 14), g); bar.rotation.z = Math.PI / 2;
  if(plateR){
    for(const s of [1, -1]){
      const sl = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 14), g); sl.rotation.z = Math.PI / 2; sl.position.x = s * (len / 2 - 0.18);
      for(let i = 0; i < nPlates; i++){ const p = mesh(new THREE.CylinderGeometry(plateR - i * 0.04, plateR - i * 0.04, 0.045, 32), g);
        p.rotation.z = Math.PI / 2; p.position.x = s * (len / 2 - 0.33 + i * 0.05); }
      const c = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 18), g); c.rotation.z = Math.PI / 2; c.position.x = s * (len / 2 - 0.36);
    }
  }
  return g;
}
function gearSetup(ex){
  gearClear();
  if(!ex.gear) return;
  setPose(poseAt(ex, 0));
  const g = new THREE.Group(); scene.add(g);
  const dyn = [], frame = [];
  const R = (n, dx = 0, dy = 0, dz = 0) => pt(n).add(new THREE.Vector3(dx, dy, dz)).toArray();
  for(const it of ex.gear(R)){
    if(it.k === 'box'){
      const m = fixedMesh(new THREE.BoxGeometry(...it.size), g, it.size[1]); m.position.set(...it.at);
      if(it.rot) m.rotation.set(...it.rot.map(a => a * D), 'YXZ');
      if(it.f){ m.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m); frame.push(bb.min.clone(), bb.max.clone()); }
    }else if(it.k === 'cyl'){
      const m = fixedMesh(new THREE.CylinderGeometry(it.r, it.r, 1, 20), g, Math.abs(it.a[1] - it.b[1])); cylBetween(m, new THREE.Vector3(...it.a), new THREE.Vector3(...it.b));
      if(it.f) frame.push(new THREE.Vector3(...it.a), new THREE.Vector3(...it.b));
    }else if(it.k === 'disc'){
      const m = fixedMesh(new THREE.CylinderGeometry(it.r, it.r, it.w || 0.04, 28), g, 2 * it.r); m.position.set(...it.at);
      if(it.axis === 'x') m.rotation.z = Math.PI / 2; else if(it.axis === 'z') m.rotation.x = Math.PI / 2;
    }else if(it.k === 'bar'){
      const len = it.len || 1.9, b = barGroup(len, it.plate ?? 0.21, it.plates || 2); g.add(b);
      const node = it.at === 'traps' || it.at === 'clav' ? body.chest : root;
      const place = () => {
        const c = it.at && it.at !== 'hands' ? pt(it.at) : PTS.hands();
        if(it.lock) { c.x = it.lock[0]; c.z = it.lock[1]; }
        let d = it.at && it.at !== 'hands' ? lateral(node) : PTS.haL().sub(PTS.haR());
        if(d.length() < 0.15) d = lateral(root); d.normalize();
        b.position.copy(c); b.quaternion.setFromUnitVectors(XAX, d);
        return { c, d };
      };
      const { c, d } = place();
      if(it.smith){ it.lock = [c.x, c.z];
        for(const s of [1, -1]){ const e = c.clone().addScaledVector(d, s * (len / 2 - 0.1)); e.y = 0;
          const rail = mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.2, 14), g, slate, false); rail.position.set(e.x, 1.1, e.z);
          const foot = mesh(new THREE.BoxGeometry(0.12, 0.04, 0.5), g, slate); foot.position.set(e.x, 0.02, e.z); foot.quaternion.setFromUnitVectors(XAX, d); }
        const top = mesh(new THREE.CylinderGeometry(0.025, 0.025, len - 0.2, 14), g, slate, false); top.position.set(c.x, 2.2, c.z); top.quaternion.setFromUnitVectors(UP, d);
      }
      dyn.push(() => { const { c, d } = place(); frame.push(c.clone().addScaledVector(d, len / 2), c.clone().addScaledVector(d, -len / 2)); });
    }else if(it.k === 'cable'){
      const from = new THREE.Vector3(...it.from);
      const pul = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 24), g); pul.position.copy(from);
      const wire = mesh(new THREE.CylinderGeometry(0.005, 0.005, 1, 8), g);
      const h = it.handle === 'none' ? null : mesh(it.handle === 'bar' ? new THREE.CylinderGeometry(0.014, 0.014, it.barLen || 0.5, 12)
        : it.handle === 'rope' ? new THREE.CylinderGeometry(0.02, 0.02, 0.32, 12) : new THREE.CylinderGeometry(0.018, 0.018, 0.13, 12), g);
      dyn.push(() => {
        const to = pt(it.to); cylBetween(wire, from, to); wire.scale.x = wire.scale.z = 1;
        const u = to.clone().sub(from).normalize();
        pul.quaternion.setFromUnitVectors(UP, new THREE.Vector3(-u.z, 0, u.x).lengthSq() > 1e-4 ? new THREE.Vector3(-u.z, 0, u.x).normalize() : XAX);
        if(h){ h.position.copy(to);
          const ax = it.handle === 'bar' || it.handle === 'rope' ? (it.to === 'hands' ? PTS.haL().sub(PTS.haR()).normalize() : lateral(root)) : lateral(root);
          if(it.handle === 'strap'){ h.position.copy(to); h.quaternion.setFromUnitVectors(UP, lateral(root)); }
          else h.quaternion.setFromUnitVectors(UP, ax); }
      });
      if(it.f) frame.push(from.clone());
    }else if(it.k === 'lever'){
      const pv = new THREE.Vector3(...it.pivot);
      const rod = mesh(new THREE.CylinderGeometry(it.r || 0.02, it.r || 0.02, 1, 12), g);
      const hub = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 20), g); hub.position.copy(pv); hub.quaternion.setFromUnitVectors(UP, lateral(root));
      const pad = it.pad ? mesh(new THREE.CylinderGeometry(it.padR || 0.05, it.padR || 0.05, it.pad, 20), g) : null;
      dyn.push(() => { const to = pt(it.to); if(it.off) to.add(new THREE.Vector3(...it.off)); cylBetween(rod, pv, to);
        if(pad){ pad.position.copy(to); pad.quaternion.setFromUnitVectors(UP, it.padAxis ? new THREE.Vector3(...it.padAxis).normalize() : lateral(root)); } });
    }else if(it.k === 'follow'){
      const m = mesh(new THREE.BoxGeometry(...it.size), g, slate); if(it.rot) m.rotation.set(...it.rot.map(a => a * D), 'YXZ');
      const fixed = it.axis ? new THREE.Vector3(...it.axis) : null;   // solo se mueve a lo largo de este eje
      const p0 = pt(it.to).add(new THREE.Vector3(...(it.off || [0, 0, 0])));
      dyn.push(() => { const p = pt(it.to).add(new THREE.Vector3(...(it.off || [0, 0, 0])));
        if(fixed){ const n = fixed.clone().normalize(); p.copy(p0).addScaledVector(n, p.clone().sub(p0).dot(n)); }
        m.position.copy(p); });
    }else if(it.k === 'wheel'){
      const w = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 28), g);
      const ax = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 12), g);
      dyn.push(() => { const p = pt(it.to || 'hands'); p.y = 0.09; w.position.copy(p); ax.position.copy(p);
        const d = PTS.haL().sub(PTS.haR()).normalize(); w.quaternion.setFromUnitVectors(UP, d); ax.quaternion.setFromUnitVectors(UP, d); });
    }
  }
  gear = { g, dyn, frame };
}
function gearUpdate(){ if(gear){ gear.frame.length = gear.frameStatic ?? gear.frame.length; gear.dyn.forEach(f => f()); } }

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
    body['sh' + k].position.y = SH_Y + g('sh' + k, 'up');                 // encogimiento de hombros (m)
    body['ha' + k].rotation.set(g('ha' + k, 'flex') * D, 0, 0);             // muñeca (>0 flexión palmar con la palma arriba)
    body['el' + k].rotation.set(-g('el' + k, 'flex') * D, 0, 0);
    limbRot(body['hip' + k], g('hip' + k, 'flex'), g('hip' + k, 'abd'), g('hip' + k, 'rot'), g('hip' + k, 'hz'), s);
    body['kn' + k].rotation.set(g('kn' + k, 'flex') * D, 0, 0);
    body['an' + k].rotation.set(-g('an' + k, 'flex') * D, 0, 0);
  }
  scene.updateMatrixWorld(true);
  // apoyo en el suelo: el punto más bajo toca y = 0 (+ salto)
  if(absY) root.position.y = g('root', 'y');
  else if(fixedY != null) root.position.y = fixedY + (g('root', 'air') || 0);
  else { const pts = contactPoints(); const minY = Math.min(...pts.map(p => p.y)); root.position.y += -minY + (g('root', 'air') || 0) + liftY; }
  scene.updateMatrixWorld(true);
  if(hangAt){ const h = wp(body.haL, 0, -0.045, 0).add(wp(body.haR, 0, -0.045, 0)).multiplyScalar(0.5);
    root.position.add(hangAt.clone().sub(h)); scene.updateMatrixWorld(true); }
}
const tmp = new THREE.Vector3();
let fixedY = null, liftY = 0, absY = false, hangAt = null;
const SH_Y = 0.235;   // altura del hombro en el tórax (ver esqueleto)   // ex.lift: el suelo de apoyo está más alto (cinta de correr, step)    // ex.fixY: altura fija de la pelvis (apoyado en máquina/banco); ex.lockY: la de la postura inicial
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
// Como en los vídeos originales: objetivo angular, cámara algo elevada y el contenido (cuerpo, barra,
// mancuernas y equipo marcado con f) ocupando ~FILL del cuadro, centrado. Columnas, rieles y torres
// altas pueden salirse del cuadro (igual que en los originales).
const FILL = 0.76, CENTER_Y = 0.5, EL_LIFT = 6;
function frameCamera(ex){
  const pts = [];
  for(let i = 0; i < 24; i++){ const t = i / 24 * (ex.dur || 3); setPose(poseAt(ex, t)); propsUpdate(ex, t);
    bodyPoints().forEach(p => pts.push(p)); if(gear) gear.frame.forEach(p => pts.push(p.clone())); }
  if(lm && !(ex.lm && ex.lm.crop)) pts.push(lm.A.clone());
  const box = new THREE.Box3().setFromPoints(pts);
  const target = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const az = (ex.cam?.az ?? -35) * D, el = ((ex.cam?.el ?? 12) + EL_LIFT) * D;   // algo más elevada, como los originales
  const dirv = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  // La sombra también forma parte del cuadro (como en los originales): se proyectan los puntos al suelo
  const back = new THREE.Vector3(-dirv.x, 0, -dirv.z).normalize(), rightH = new THREE.Vector3(-back.z, 0, back.x);
  const L = back.clone().multiplyScalar(SUN.back).addScaledVector(rightH, SUN.right).add(new THREE.Vector3(0, SUN.up, 0)).normalize();
  for(const p of pts.slice()) if(p.y > 0.02) pts.push(new THREE.Vector3(p.x - L.x * p.y / L.y, 0, p.z - L.z * p.y / L.y));
  box.setFromPoints(pts); box.getCenter(target);
  let dist = (Math.max(size.x, size.y, size.z) * 0.5 + 0.2) / Math.tan(camera.fov * D / 2) * 1.3;
  const fill = FILL / (ex.cam?.zoom ?? 1), tanH = Math.tan(camera.fov * D / 2);
  for(let k = 0; k < 8; k++){
    camera.position.copy(target).addScaledVector(dirv, dist); camera.lookAt(target); camera.updateMatrixWorld(true);
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for(const p of pts){ const q = p.clone().project(camera); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    const ext = Math.max(x1 - x0, y1 - y0) / 2;                  // fracción del cuadro que ocupa
    // cam.cy / cam.cx: centro deseado (0-1 desde arriba/izquierda) cuando el equipo alto o la sombra descentran el cuerpo
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, wantY = 1 - 2 * (ex.cam?.cy ?? CENTER_Y), wantX = 2 * (ex.cam?.cx ?? 0.5) - 1;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    target.addScaledVector(right, (cx - wantX) * dist * tanH).addScaledVector(up, (cy - wantY) * dist * tanH);
    dist *= ext / fill;
  }
  camera.position.copy(target).addScaledVector(dirv, dist); camera.lookAt(target);
  lightsFor(target);
}
// Luces ligadas a la cámara (como en los originales: la sombra cae siempre abajo a la izquierda del cuadro).
// Luz principal sin sombra desde delante-izquierda-arriba; luz de sombra desde atrás-derecha, alta.
function lightsFor(target){
  camera.updateMatrixWorld(true);
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
  const back = target.clone().sub(camera.position).setY(0).normalize();          // hacia el fondo del cuadro
  const ground = new THREE.Vector3(target.x, 0, target.z);
  sun.position.copy(ground).addScaledVector(back, SUN.back).addScaledVector(right, SUN.right).add(new THREE.Vector3(0, SUN.up, 0));
  sun.target.position.copy(ground); sun.target.updateMatrixWorld();
  fill.position.copy(ground).addScaledVector(back, -KEY.front).addScaledVector(right, -KEY.left).add(new THREE.Vector3(0, KEY.up, 0));
  fill.target.position.copy(target); fill.target.updateMatrixWorld();
  rim.position.copy(ground).addScaledVector(back, 2).addScaledVector(right, -3).add(new THREE.Vector3(0, 2.5, 0));
  rim.target.position.copy(target); rim.target.updateMatrixWorld();
  side.position.copy(ground).addScaledVector(back, -1).addScaledVector(right, 3).add(new THREE.Vector3(0, 0.5, 0));
  side.target.position.copy(target); side.target.updateMatrixWorld();
}

function propsUpdate(ex, time){
  landmineUpdate(); gearUpdate();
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
let dbOffset = -0.035;
export function setup(ex){
  dbOffset = ex.dbOff ?? -0.035;
  dbs.forEach(g => g.parent.remove(g)); dbs.length = 0;
  if(ex.prop === 'db' || ex.prop === 'db2'){ dbs.push(dumbbell(body.haR)); if(ex.prop === 'db2') dbs.push(dumbbell(body.haL)); }
  if(rope){ scene.remove(rope); rope = null; }
  fixedY = ex.fixY ?? null; liftY = ex.lift || 0; absY = !!ex.absY; hangAt = ex.hang ? new THREE.Vector3(...ex.hang) : null;
  if(ex.lockY){ fixedY = null; setPose(poseAt(ex, 0)); fixedY = root.position.y; }
  landmineSetup(ex);
  gearSetup(ex);
  if(gear) gear.frameStatic = gear.frame.length;
  frameCamera(ex);
}
export function draw(ex, time){
  setPose(poseAt(ex, time)); propsUpdate(ex, time);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
}

// Control de calidad: punto más bajo del cuerpo y valores no finitos en el instante `time`
export function probe(ex, time){
  setPose(poseAt(ex, time)); propsUpdate(ex, time);
  const pts = bodyPoints();
  return { minY: Math.min(...pts.map(p => p.y)), nan: pts.some(p => !isFinite(p.x + p.y + p.z)) };
}
// Estatura del maniquí de pie (m): útil para calibrar pruebas de medición con vídeos generados
export function standingHeight(){ setPose({}); const top = wp(body.head, 0, 0.27, 0).y; return Math.round(top * 1000) / 1000; }
