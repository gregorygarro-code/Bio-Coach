// Catálogo de coreografías: ids, archivo de origen y hash de lo que determina cada vídeo.
// El hash cambia si cambia la coreografía, el maniquí (rig.js), las ayudas del archivo (legIK, seat…)
// o la versión del motor → «build changed» solo regenera esos vídeos.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { CONFIG } from './config.mjs';

const FILES = ['ex.js', 'ex_gym.js'];
const ENTRY = /^  ([a-z_0-9]+):\{/gm;            // cada coreografía empieza con dos espacios y «id:{»

export function loadCatalog(){
  const rig = fs.readFileSync(path.join(CONFIG.studioDir, 'rig.js'), 'utf8');
  const out = new Map();
  for(const file of FILES){
    const src = fs.readFileSync(path.join(CONFIG.studioDir, file), 'utf8');
    const starts = [...src.matchAll(ENTRY)].map(m => ({ id:m[1], at:m.index }));
    // Código compartido del archivo = todo menos las entradas
    let shared = src;
    starts.forEach((s, i) => {
      const end = i + 1 < starts.length ? starts[i + 1].at : src.lastIndexOf('}');
      s.text = src.slice(s.at, end);
    });
    for(const s of starts) shared = shared.replace(s.text, '');
    for(const s of starts){
      const hash = crypto.createHash('sha256').update(`v${CONFIG.engineVersion}\n${rig}\n${shared}\n${s.text}`).digest('hex').slice(0, 16);
      const dur = +(s.text.match(/dur:\s*([0-9.]+)/) || [0, 3])[1];
      out.set(s.id, { id:s.id, file, hash, dur });
    }
  }
  return out;
}

// Manifiesto publicado: media/3d/manifest.json {id: hash} (qué versión de cada coreografía está publicada)
const MANIFEST = () => path.join(CONFIG.mediaDir, 'manifest.json');
export function readManifest(){ try{ return JSON.parse(fs.readFileSync(MANIFEST(), 'utf8')); }catch{ return {}; } }
export function writeManifest(m){
  fs.writeFileSync(MANIFEST(), JSON.stringify(Object.fromEntries(Object.entries(m).sort()), null, 1) + '\n');
}

// Estado de cada coreografía respecto a lo publicado
export function status(){
  const cat = loadCatalog(), man = readManifest();
  return [...cat.values()].map(c => {
    const published = ['mp4', 'webm', 'jpg'].every(e => fs.existsSync(path.join(CONFIG.mediaDir, `${c.id}.${e}`)));
    return { ...c, published, state: !published ? 'missing' : man[c.id] === c.hash ? 'ok' : 'stale' };
  });
}

// Resuelve una lista de ids: «all», «changed» (falta o desactualizado) o ids separados por comas
export function resolveIds(spec){
  const st = status();
  if(!spec || spec === 'changed') return st.filter(s => s.state !== 'ok').map(s => s.id);
  if(spec === 'all') return st.map(s => s.id);
  const known = new Set(st.map(s => s.id));
  const ids = String(spec).split(',').map(s => s.trim()).filter(Boolean);
  const bad = ids.filter(id => !known.has(id));
  if(bad.length) throw new Error(`Coreografías desconocidas: ${bad.join(', ')}`);
  return ids;
}
