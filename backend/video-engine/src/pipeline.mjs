// Flujo completo de un lote: control de postura → render → codificación → control de calidad →
// (publicar en media/3d) → (banco de pruebas del contador). Lo usan la CLI y el API.
import fs from 'fs';
import path from 'path';
import { CONFIG } from './config.mjs';
import { loadCatalog, readManifest, writeManifest } from './catalog.mjs';
import { Renderer } from './renderer.mjs';
import { encode } from './encoder.mjs';
import { checkVideo } from './quality.mjs';
import { Bench } from './bench.mjs';

// Ejecuta tareas con un límite de concurrencia
async function pool(items, limit, fn){
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length:Math.min(limit, items.length) }, async () => { while(i < items.length){ const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

function publish(id, files, hash){
  for(const f of files) fs.copyFileSync(f, path.join(CONFIG.mediaDir, path.basename(f)));
  const idxFile = path.join(CONFIG.mediaDir, 'index.json');
  const idx = new Set(JSON.parse(fs.readFileSync(idxFile, 'utf8')));
  if(!idx.has(id)){ idx.add(id); fs.writeFileSync(idxFile, JSON.stringify([...idx].sort()) + '\n'); }
  const man = readManifest(); man[id] = hash; writeManifest(man);
}

// opts: { publish, bench, log(msg), progress(done, total), renderer (opcional, compartido con el API) }
export async function build(ids, opts = {}){
  const log = opts.log || console.log, progress = opts.progress || (() => {});
  const cat = loadCatalog(), results = [];
  const ownRenderer = !opts.renderer, r = opts.renderer || await new Renderer({ log }).start();
  const framesRoot = path.join(CONFIG.workDir, 'frames'), videoRoot = path.join(CONFIG.workDir, 'video');
  fs.mkdirSync(videoRoot, { recursive:true });
  let done = 0, bench = null;
  try{
    if(opts.bench){ bench = await new Bench(r, { log }).start(); }
    await pool(ids, r.n, async id => {
      const res = { id, hash:cat.get(id)?.hash, problems:[] };
      try{
        const chk = await r.check(id); res.problems.push(...chk.problems);
        if(!res.problems.length){
          const fdir = path.join(framesRoot, id);
          await r.render(id, fdir);
          const files = await encode(id, fdir, videoRoot);
          fs.rmSync(fdir, { recursive:true, force:true });
          const q = await checkVideo(id, files); res.style = q.style; res.problems.push(...q.problems);
          if(opts.publish && !res.problems.length){ publish(id, files, res.hash); res.published = true; }
        }
        if(bench) res.bench = await bench.run(id);
      }catch(err){ res.problems.push(`error: ${err.message}`); }
      results.push(res); progress(++done, ids.length);
      log(`${res.problems.length ? '✗' : '✓'} ${id}${res.published ? ' (publicado)' : ''}${res.problems.length ? ' · ' + res.problems.join(' · ') : ''}${res.bench ? ' · contador: ' + (res.bench.verdict || res.bench.skipped) : ''}`);
    });
  }finally{ await bench?.stop(); if(ownRenderer) await r.stop(); }
  return results;
}

// Solo controles de postura (rápido, sin renderizar)
export async function checkPoses(ids, { log = console.log } = {}){
  const r = await new Renderer({ log }).start();
  try{ const out = await pool(ids, r.n, id => r.check(id)); out.filter(o => o.problems.length).forEach(o => log(`✗ ${o.id}: ${o.problems.join(' · ')}`)); return out; }
  finally{ await r.stop(); }
}

// Solo banco de pruebas del contador (sin publicar)
export async function benchOnly(ids, { log = console.log } = {}){
  const r = await new Renderer({ log, pages:1 }).start();
  const b = await new Bench(r, { log }).start(), out = [];
  try{ for(const id of ids){ const x = await b.run(id); out.push(x); log(`${x.verdict === 'ok' ? '✓' : '·'} ${id}: ${x.verdict || x.skipped}${x.reps != null ? ` (cuenta ${x.reps}/${x.expected})` : ''}${x.falseAlerts?.length ? ' · ' + x.falseAlerts.join(' · ') : ''}`); } }
  finally{ await b.stop(); await r.stop(); }
  return out;
}
