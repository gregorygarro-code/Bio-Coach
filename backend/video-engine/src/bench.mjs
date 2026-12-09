// Banco de pruebas del contador de repeticiones y de la técnica (control de calidad opcional).
// 1. Renderiza la coreografía con la cámara que la app pide al cliente («De lado» → perfil, «De frente»).
// 2. Pasa MediaPipe Pose (mismo modelo que la app) por cada fotograma.
// 3. Reproduce 4 bucles con el MISMO código de la app (js/exercises.js RepCounter, js/biomech.js
//    TechniqueMonitor, js/utils.js LandmarkSmoother) y compara:
//    - repeticiones contadas vs. las del vídeo (periodo dominante de la señal del contador);
//    - alertas de técnica: el maniquí hace la técnica correcta → cualquier alerta sostenida es falsa.
// Límite: es un maniquí, no una persona. Si MediaPipe no lo detecta (equipo que tapa el cuerpo) se
// marca «sin detección» (no verificable), no «falla».
import fs from 'fs';
import path from 'path';
import https from 'https';
import { pathToFileURL } from 'url';
import { CONFIG, REPO_ROOT } from './config.mjs';

const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const LOOPS = 4;

async function ensureModel(){
  const f = path.join(CONFIG.cacheDir, 'pose_landmarker_lite.task');
  if(fs.existsSync(f) && fs.statSync(f).size > 1e6) return f;
  fs.mkdirSync(CONFIG.cacheDir, { recursive:true });
  await new Promise((resolve, reject) => https.get(MODEL_URL, res => {
    if(res.statusCode !== 200) return reject(new Error(`descarga del modelo: HTTP ${res.statusCode}`));
    res.pipe(fs.createWriteStream(f)).on('finish', resolve).on('error', reject);
  }).on('error', reject));
  return f;
}

// Código de la app (se importa tal cual: lo que se prueba es lo que se publica)
async function appModules(){
  const imp = f => import(pathToFileURL(path.join(REPO_ROOT, 'js', f)).href);
  const [{ EXERCISES, RepCounter }, B, U] = await Promise.all([imp('exercises.js'), imp('biomech.js'), imp('utils.js')]);
  return { EXERCISES, RepCounter, B, U };
}

// Vista que pide la app (ex.view) → cámara del estudio
export function viewCam(ex){
  const v = (ex.view || '').toLowerCase(), at = k => { const i = v.indexOf(k); return i < 0 ? 99 : i; };
  const first = [['lado', -90], ['frente', 0], ['45', -45]].sort((a, b) => at(a[0]) - at(b[0]))[0];
  return { az: at(first[0]) === 99 ? -90 : first[1], el: 6 };
}

// Repeticiones reales por bucle: ciclos de la coreografía (segundos / dur, exacto) y, si la señal del
// contador se repite a mitad de ciclo (ejercicios alternos: un lado y otro), el doble.
function cyclesPerLoop(sig, base){
  const s0 = sig.filter(v => v != null); if(s0.length < 60) return base;
  const s = [...sig];
  for(let i = 0; i < s.length; i++) if(s[i] == null){ let j = i; while(j < s.length && s[j] == null) j++;
    const a = s[i - 1] ?? s[j], b = s[j] ?? a; for(let k = i; k < j; k++) s[k] = a + (b - a) * (k - i + 1) / (j - i + 1); i = j; }
  const m = s.reduce((a, b) => a + b, 0) / s.length, d = s.map(v => v - m), n = d.length;
  const ac = p => d.reduce((a, v, i) => a + v * d[(i + Math.round(p)) % n], 0), a0 = ac(0) || 1;
  return ac(n / base / 2) / a0 > 0.6 ? base * 2 : base;
}

export class Bench{
  constructor(renderer, { log = () => {} } = {}){ this.r = renderer; this.log = log; }
  async start(){
    await ensureModel();
    this.app = await appModules();
    this.page = await this.r.browser.newPage();
    await this.page.goto(`${this.r.baseUrl}/test/landmarks.html`);
    await this.page.waitForFunction(() => window.ready, null, { timeout:60000 });
    return this;
  }
  // Un detector compartido: las pruebas van de una en una (en paralelo mezclarían fotogramas)
  run(id){ const p = (this.chain || Promise.resolve()).then(() => this.runOne(id)); this.chain = p.catch(() => {}); return p; }
  async runOne(id){
    const { EXERCISES, RepCounter, B, U } = this.app;
    const ex = EXERCISES.find(e => e.id === id);
    if(!ex) return { id, skipped:'no está en el catálogo de la app' };
    if(!ex.rep || ex.type === 'hold') return { id, skipped:'ejercicio por tiempo (sin contador)' };
    // A un brazo y de lado: la app pide el brazo que trabaja hacia la cámara → se prueban los dos perfiles
    const cam = viewCam(ex), cams = ex.oneSide && cam.az === -90 ? [cam, { ...cam, az:90 }] : [cam];
    let best = null;
    for(const c of cams){
      const r = await this.trial(ex, c);
      const score = x => (x.countOk ? 2 : 0) + (x.falseAlerts && !x.falseAlerts.length ? 1 : 0) + (x.reps != null ? 0.5 : 0);
      if(!best || score(r) > score(best)) best = r;
      if(best.verdict === 'ok') break;
    }
    return best;
  }
  async trial(ex, cam){
    const { RepCounter, B, U } = this.app, id = ex.id;
    const dir = path.join(CONFIG.workDir, 'bench', id);
    const n = await this.r.render(id, dir, { cam });
    const rel = path.relative(CONFIG.workDir, dir).split(path.sep).join('/');
    const seq = (await this.page.evaluate(urls => window.landmarks(urls), Array.from({ length:n }, (_, i) => `/work/${rel}/f${String(i).padStart(3, '0')}.png`)))
      .map(f => f && f.map(([x, y, z, v]) => ({ x, y, z, visibility:v })));
    fs.rmSync(dir, { recursive:true, force:true });
    const detected = seq.filter(Boolean).length;
    if(detected < 0.66 * n) return { id, view:cam, detected, verdict:'sin detección (no verificable con el maniquí)' };
    const base = Math.round(CONFIG.seconds / (await this.r.withPage(p => p.evaluate(id => EX[id].dur || 3, id))));
    // Reproducción con el código de la app, reloj simulado a 30 fps (sin «await» mientras dura el reloj falso)
    let t = 0; const realPerf = globalThis.performance; globalThis.performance = { now:() => t };
    try{
      const c = new RepCounter(ex), mon = new B.TechniqueMonitor(ex), sm = new U.LandmarkSmoother(0.55), alerts = {}, sig = [];
      for(let L = 0; L < LOOPS; L++) for(const lm0 of seq){
        t += 1000 / CONFIG.fps; if(!lm0) { if(L === 0) sig.push(null); continue; }
        const lm = sm.smooth(lm0), v = ex.rep.measure(lm); if(L === 0) sig.push(v);
        c.update(v);
        const out = mon.observe(lm, c);
        if(L > 0) for(const a of out) alerts[a.msg] = (alerts[a.msg] || 0) + 1;
      }
      const cyc = cyclesPerLoop(sig, base), expected = LOOPS * cyc;
      const frames = (LOOPS - 1) * n, falseAlerts = Object.entries(alerts).filter(([, k]) => k / frames >= 0.05).map(([m, k]) => `${m} (${Math.round(k / frames * 100)} %)`);
      const countOk = Math.abs(c.reps - expected) <= 1;
      return { id, view:cam, detected, reps:c.reps, expected, countOk, falseAlerts,
        verdict: countOk && !falseAlerts.length ? 'ok' : [!countOk && `cuenta ${c.reps} de ${expected}`, falseAlerts.length && 'falsas alarmas'].filter(Boolean).join(' · ') };
    }finally{ globalThis.performance = realPerf; }
  }
  async stop(){ await this.page?.close(); }
}
