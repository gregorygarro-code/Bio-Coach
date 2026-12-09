// ===== Saltos en vivo con la cámara (sin grabar ni subir vídeo) =====
// La cámara y el detector de postura (MediaPipe, el mismo del contador de repeticiones) dan por fotograma
// la posición de pies, cadera y nariz. Con ellos:
//  1. Calibración: 1 s de pie y quieto → línea del suelo (pies) y escala píxel→metro con la estatura
//     (nariz ≈ 92 % de la estatura).
//  2. Detección: «en el aire» cuando los pies suben > 4 cm sobre el suelo; aterrizaje cuando vuelven.
//  3. Tiempo de vuelo con precisión menor que un fotograma: en el aire solo actúa la gravedad, así que la
//     altura de los pies sigue una parábola con g conocida; se ajusta con todos los fotogramas en el aire y
//     sus dos ceros son el despegue y el aterrizaje exactos. Altura h = g·t²/8 (Bosco 1983, como My Jump Lab).
//  4. Control de calidad: la parábola de la cadera (centro de masas) da la altura por otra vía; ambas
//     deben coincidir.
// JumpTracker no toca el DOM (se prueba con datos sintéticos); startLiveJump() conecta cámara y detector.
const G = 9.81;
const L = { nose:0, hipL:23, hipR:24, heelL:29, heelR:30, toeL:31, toeR:32, ankL:27, ankR:28 };
const NOSE_FRAC = 0.92;                 // altura de la nariz / estatura (antropometría)
const UP_THR = 0.04, EDGE = 0.015;   // m: umbral de despegue; borde del vuelo (aterrizaje cuando el pie baja de EDGE)

const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const sd = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };

export class JumpTracker {
  constructor({ statureCm, onState = () => {}, onJump = () => {} }){
    this.stature = (statureCm || 170) / 100; this.onState = onState; this.onJump = onJump;
    this.reset();
  }
  reset(){ this.win = []; this.base = null; this.air = false; this.buf = []; this.state = 'calibrando'; this.lastT = null; this.dts = []; }
  // Una muestra por fotograma: t en ms (tiempo de captura), lm = 33 puntos normalizados de MediaPipe
  push(t, lm){
    if(!lm || lm.length < 33) return this.set('sin-persona');
    const vis = i => (lm[i].visibility ?? 1) > 0.5;
    if(![L.hipL, L.hipR, L.ankL, L.ankR].every(vis)) return this.set('encuadre');
    if(this.lastT != null && t > this.lastT) this.dts.push(t - this.lastT); if(this.dts.length > 60) this.dts.shift();
    this.lastT = t;
    const feet = Math.max(lm[L.heelL].y, lm[L.heelR].y, lm[L.toeL].y, lm[L.toeR].y);
    const hip = (lm[L.hipL].y + lm[L.hipR].y) / 2, nose = lm[L.nose].y;
    const s = { t:t / 1000, feet, hip, nose };
    if(!this.base){                                   // calibración: 1 s quieto y de pie
      this.win.push(s); while(this.win.length && s.t - this.win[0].t > 1.0) this.win.shift();   // último segundo
      const span = this.win.length > 1 ? this.win[this.win.length - 1].t - this.win[0].t : 0;
      if(span >= 0.9 && sd(this.win.map(w => w.hip)) < 0.004 && sd(this.win.map(w => w.feet)) < 0.004){
        const feet0 = median(this.win.map(w => w.feet)), nose0 = median(this.win.map(w => w.nose));
        const statN = (feet0 - nose0) / NOSE_FRAC;
        if(statN > 0.2){ this.base = { feet0, hip0:median(this.win.map(w => w.hip)), m:this.stature / statN }; this.set('listo'); }
      }
      return this.state;
    }
    const rise = (this.base.feet0 - feet) * this.base.m, hipUp = (this.base.hip0 - hip) * this.base.m;
    this.buf.push({ t:s.t, rise, hipUp }); if(this.buf.length > 240) this.buf.shift();
    if(!this.air && rise > UP_THR){ this.air = true; this.set('en-el-aire'); }
    else if(this.air && rise < EDGE){
      this.air = false;
      const r = this.measure(); this.buf = this.buf.slice(-2);
      if(r) this.onJump(r);
      this.set('listo');
    }
    return this.state;
  }
  set(st){ if(st !== this.state){ this.state = st; this.onState(st); } return st; }
  fps(){ return this.dts.length ? Math.round(1000 / median(this.dts)) : null; }
  // Calcula el salto con las muestras alrededor del vuelo
  measure(){
    const b = this.buf; let i1 = -1;
    for(let i = b.length - 1; i >= 0; i--) if(b[i].rise > UP_THR){ i1 = i; break; }
    if(i1 < 0) return null;
    let i0 = i1; while(i0 > 0 && b[i0 - 1].rise > EDGE) i0--;                // primer fotograma en el aire
    let iL = i1; while(iL < b.length - 1 && b[iL + 1].rise > EDGE) iL++;     // último fotograma en el aire
    if(i0 === 0 || iL === b.length - 1) return null;
    const air = b.slice(i0, iL + 1);
    // y + g·x²/2 = a + v·x  (regresión lineal con g conocida; x = t − t0)
    const fit = key => {
      const t0 = air[0].t, xs = air.map(p => p.t - t0), ys = air.map((p, k) => p[key] + G * xs[k] ** 2 / 2);
      const mx = xs.reduce((s, x) => s + x, 0) / xs.length, my = ys.reduce((s, y) => s + y, 0) / ys.length;
      const v = xs.reduce((s, x, k) => s + (x - mx) * (ys[k] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
      return { t0, a:my - v * mx, v };
    };
    let tOff, flight;
    if(air.length >= 3){
      const f = fit('rise'), disc = f.v * f.v + 2 * G * f.a;          // ceros de la parábola de los pies
      if(disc <= 0) return null;
      flight = 2 * Math.sqrt(disc) / G; tOff = f.t0 + (f.v - Math.sqrt(disc)) / G;
    }else{                                                             // vuelo muy corto: cruces interpolados
      const cross = (p, q) => p.t + (EDGE - p.rise) / (q.rise - p.rise) * (q.t - p.t);
      tOff = cross(b[i0 - 1], b[i0]); flight = cross(b[iL + 1], b[iL]) - tOff;
    }
    if(!(flight > 0.15 && flight < 1.2)) return null;
    const h = G * flight * flight / 8;
    let hApex = null, vTo = null;
    if(air.length >= 3){ const c = fit('hipUp'), apexT = c.t0 + c.v / G; vTo = G * (apexT - tOff); hApex = G * (apexT - tOff) ** 2 / 2; }
    const agree = hApex != null ? Math.abs(hApex - h) / h : null;
    const fps = this.fps(), frames = air.length;
    const quality = agree == null || frames < 4 || (fps || 0) < 15 ? 'baja' : agree < 0.1 && fps >= 25 ? 'alta' : agree < 0.2 ? 'media' : 'baja';
    return { flightMs:Math.round(flight * 1000), heightCm:Math.round(h * 1000) / 10, apexCm:hApex != null ? Math.round(hApex * 1000) / 10 : null,
      takeoffVel:vTo != null ? Math.round(vTo * 100) / 100 : null, fps, framesInAir:frames, quality,
      tOff, tOn:tOff + flight };                                       // s (reloj del vídeo): para el contacto entre saltos seguidos
  }
}

// Cámara + detector + JumpTracker. Devuelve { stop() }.
// opts: { video, canvas, statureCm, createLandmarker(delegate), onState, onJump, facingMode }
export async function startLiveJump(opts){
  const { video, canvas, createLandmarker } = opts;
  const stream = await navigator.mediaDevices.getUserMedia({ audio:false,
    video:{ facingMode:opts.facingMode || 'environment', width:{ ideal:1280 }, height:{ ideal:720 }, frameRate:{ ideal:60 } } });
  video.srcObject = stream; video.muted = true; video.playsInline = true;
  await video.play();
  let landmarker = await createLandmarker('GPU');
  const tracker = new JumpTracker({ statureCm:opts.statureCm, onState:opts.onState, onJump:opts.onJump });
  const ctx = canvas?.getContext('2d');
  let stopped = false, lastTs = -1;
  // Elección automática del motor: si con GPU cada fotograma tarda > 40 ms (GPU por software, equipos
  // antiguos), se prueba la CPU y se queda el más rápido. Menos fps = vuelo medido con menos fotogramas.
  const cost = [], probe = { phase:'GPU', gpuMs:null, switching:false };
  const tune = async ms => {
    if(probe.phase === 'done' || probe.switching) return;
    cost.push(ms); if(cost.length < 20) return;
    const med = median(cost.splice(0));
    if(probe.phase === 'GPU'){
      if(med <= 40){ probe.phase = 'done'; return; }
      probe.gpuMs = med; probe.switching = true;
      try{ const cpu = await createLandmarker('CPU'); if(stopped){ cpu.close?.(); return; } const old = landmarker; landmarker = cpu; old.close?.(); probe.phase = 'CPU'; }
      catch{ probe.phase = 'done'; }
      probe.switching = false;
    }else if(probe.phase === 'CPU'){
      probe.phase = 'done';
      if(med > probe.gpuMs * 1.2){ try{ const gpu = await createLandmarker('GPU'); if(stopped){ gpu.close?.(); return; } const old = landmarker; landmarker = gpu; old.close?.(); }catch{} }
    }
  };
  const step = (now, meta) => {
    if(stopped) return;
    const ts = meta && meta.mediaTime != null ? meta.mediaTime * 1000 : now;    // tiempo de captura del fotograma
    if(ts > lastTs && !probe.switching){
      lastTs = ts;
      const c0 = performance.now();
      const res = landmarker.detectForVideo(video, ts);
      tune(performance.now() - c0);
      const lm = res && res.landmarks && res.landmarks[0];
      if(probe.phase === 'done'){                            // no se mide hasta elegir motor (evita saltos a pocos fps)
        if(!probe.told){ probe.told = true; opts.onState?.(tracker.state); }
        tracker.push(ts, lm);
      }
      if(ctx) drawOverlay(ctx, canvas, video, lm, tracker);
    }
    schedule();
  };
  const schedule = () => video.requestVideoFrameCallback ? video.requestVideoFrameCallback(step) : requestAnimationFrame(t => step(t));
  schedule();
  return { tracker, get engine(){ return probe.phase === 'GPU' ? 'GPU' : probe.phase; },
    stop(){ stopped = true; stream.getTracks().forEach(t => t.stop()); video.srcObject = null; try{ landmarker.close?.(); }catch{} } };
}

function drawOverlay(ctx, canvas, video, lm, tracker){
  const w = video.videoWidth || canvas.width, h = video.videoHeight || canvas.height;
  if(canvas.width !== w || canvas.height !== h){ canvas.width = w; canvas.height = h; }   // redimensionar solo si cambia
  ctx.clearRect(0, 0, w, h);
  if(tracker.base){
    const y = tracker.base.feet0 * h;
    ctx.strokeStyle = 'rgba(255,90,31,.9)'; ctx.lineWidth = Math.max(2, w / 320); ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); ctx.setLineDash([]);
  }
  if(!lm) return;
  ctx.fillStyle = tracker.air ? '#FF5A1F' : '#ffffff';
  for(const i of [L.hipL, L.hipR, L.heelL, L.heelR, L.toeL, L.toeR, L.nose]){ const p = lm[i]; ctx.beginPath(); ctx.arc(p.x * w, p.y * h, Math.max(4, w / 160), 0, 7); ctx.fill(); }
}
