// Renderizador: Chromium sin ventana (Playwright) con un grupo de páginas en paralelo.
// Cada página carga studio/index.html (maniquí + coreografías) y dibuja fotogramas con R.draw().
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { CONFIG, FRAMES } from './config.mjs';
import { startStaticServer } from './static.mjs';

const require = createRequire(import.meta.url);
function loadPlaywright(){
  try{ return require('playwright'); }
  catch{ throw new Error('Falta Playwright: «npm install» en backend/video-engine (o NODE_PATH con playwright instalado)'); }
}

export class Renderer{
  constructor({ pages = CONFIG.pages, baseUrl = null, log = () => {} } = {}){ this.n = pages; this.baseUrl = baseUrl; this.log = log; this.free = []; this.waiters = []; }
  async start(){
    const { chromium } = loadPlaywright();
    if(!this.baseUrl){ this.srv = await startStaticServer(); this.baseUrl = this.srv.url; }
    // WebGL por software (SwiftShader): mismo resultado en cualquier máquina, con o sin GPU
    this.browser = await chromium.launch({ executablePath:CONFIG.chromium && fs.existsSync(CONFIG.chromium) ? CONFIG.chromium : undefined,
      args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    for(let i = 0; i < this.n; i++){
      const p = await this.browser.newPage({ viewport:{ width:CONFIG.size, height:CONFIG.size } });
      p.on('pageerror', e => this.log(`error en la página: ${e.message}`));
      await p.goto(`${this.baseUrl}/studio/index.html`); await p.waitForFunction(() => window.ready, null, { timeout:30000 });
      this.free.push(p);
    }
    return this;
  }
  async withPage(fn){
    const p = this.free.pop() || await new Promise(r => this.waiters.push(r));
    try{ return await fn(p); }
    finally{ const w = this.waiters.shift(); if(w) w(p); else this.free.push(p); }
  }
  // Fotogramas PNG en dir/f000.png… ; cam: {az, el, zoom, cy, cx} sustituye la cámara de la coreografía
  render(id, dir, { cam = null, frames = FRAMES } = {}){
    return this.withPage(async p => {
      fs.mkdirSync(dir, { recursive:true });
      const urls = await p.evaluate(([id, n, cam, secs]) => {
        const ex0 = EX[id]; if(!ex0) throw new Error(`no existe la coreografía ${id}`);
        const ex = cam ? { ...ex0, cam:{ ...(ex0.cam || {}), ...cam } } : ex0;
        R.setup(ex); const o = [];
        for(let i = 0; i < n; i++) o.push(R.draw(ex, i / n * secs));
        return o;
      }, [id, frames, cam, CONFIG.seconds]);
      urls.forEach((u, i) => fs.writeFileSync(path.join(dir, `f${String(i).padStart(3, '0')}.png`), Buffer.from(u.split(',')[1], 'base64')));
      return urls.length;
    });
  }
  // Control de postura: nada atraviesa el suelo, sin valores no válidos y bucle sin salto
  check(id){
    return this.withPage(p => p.evaluate(([id, secs]) => {
      const ex = EX[id]; if(!ex) return { id, problems:['no existe en ex.js/ex_gym.js'] };
      R.setup(ex); let minY = 9, nan = false;
      for(let i = 0; i < 60; i++){ const q = R.probe(ex, i / 60 * secs); minY = Math.min(minY, q.minY); nan = nan || q.nan; }
      const cyc = secs / (ex.dur || secs), problems = [];
      if(nan) problems.push('postura con valores no válidos (NaN)');
      if(minY < -0.03) problems.push(`atraviesa el suelo (${(minY * 100).toFixed(0)} cm)`);
      if(Math.abs(cyc - Math.round(cyc)) > 1e-6) problems.push(`dur ${ex.dur} s no divide los ${secs} s del vídeo: el bucle salta`);
      return { id, problems };
    }, [id, CONFIG.seconds]));
  }
  async ids(){ return this.withPage(p => p.evaluate(() => Object.keys(EX))); }
  async stop(){ await this.browser?.close(); this.srv?.close(); }
}
