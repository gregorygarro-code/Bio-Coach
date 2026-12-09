// Control de previews de ejercicios: node tools/check-previews.mjs [--videos]
// Comprueba que cada ejercicio del catálogo tenga una demostración válida (vídeo 3D en media/3d o
// animación 2D directa/por alias en js/demos.js) y que media/3d esté completo y coherente.
// --videos: además verifica con ffprobe que cada MP4/WebM tenga 90 fotogramas de 480×480.
// --style: compara los vídeos generados con los originales (encuadre, centro, brillo del maniquí y equipo).
// Sale con código 1 si hay errores (sirve para revisar antes de publicar ejercicios nuevos).
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { EXERCISES } = await import(path.join(ROOT, 'js/exercises.js'));
const demos = fs.readFileSync(path.join(ROOT, 'js/demos.js'), 'utf8');
const DEMO_KEYS = new Set([...demos.matchAll(/^  ([a-z_0-9]+):\s*\{/gm)].map(m => m[1]));
const aliasSrc = demos.slice(demos.indexOf('const DEMO_ALIAS'), demos.indexOf('export function resolveDemo'));
const ALIAS = Object.fromEntries([...aliasSrc.matchAll(/([a-z_0-9]+):'([a-z_0-9]+)'/g)].map(m => [m[1], m[2]]));
const MEDIA = path.join(ROOT, 'media/3d');
const INDEX = new Set(JSON.parse(fs.readFileSync(path.join(MEDIA, 'index.json'), 'utf8')));

const errors = [], warns = [];
const ids = new Set();
for(const e of EXERCISES){
  if(ids.has(e.id)) errors.push(`id repetido en el catálogo: ${e.id}`);
  ids.add(e.id);
  const has3d = INDEX.has(e.id);
  const d2 = DEMO_KEYS.has(e.id) ? e.id : ALIAS[e.id];
  if(ALIAS[e.id] && !DEMO_KEYS.has(ALIAS[e.id])) errors.push(`${e.id}: el alias 2D «${ALIAS[e.id]}» no existe en DEMOS`);
  if(!has3d && !d2) errors.push(`${e.id} (${e.name}): sin vídeo 3D ni animación 2D → solo se vería el emoji`);
  else if(!has3d) warns.push(`${e.id}: solo animación 2D (${d2}); falta el vídeo 3D`);
  else if(!d2) warns.push(`${e.id}: vídeo 3D sin animación 2D de respaldo (si el vídeo no carga se verá el emoji)`);
}
for(const id of INDEX){
  if(!ids.has(id)) warns.push(`media/3d/index.json lista «${id}», que no está en el catálogo`);
  for(const ext of ['mp4', 'webm', 'jpg']){
    const f = path.join(MEDIA, `${id}.${ext}`);
    if(!fs.existsSync(f)) errors.push(`${id}: falta media/3d/${id}.${ext}`);
    else if(fs.statSync(f).size < 2000) errors.push(`${id}: media/3d/${id}.${ext} está vacío o dañado`);
  }
}
const onDisk = new Set(fs.readdirSync(MEDIA).filter(f => f.endsWith('.mp4')).map(f => f.slice(0, -4)));
for(const id of onDisk) if(!INDEX.has(id)) warns.push(`media/3d/${id}.mp4 existe pero no está en index.json (no se usará)`);

if(process.argv.includes('--videos')){
  for(const id of INDEX) for(const ext of ['mp4', 'webm']){
    const f = path.join(MEDIA, `${id}.${ext}`); if(!fs.existsSync(f)) continue;
    try{
      const out = execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames,width,height', '-of', 'csv=p=0', f]).toString().trim();
      const [w, h, n] = out.split(',').map(Number);
      if(w !== 480 || h !== 480 || n !== 90) errors.push(`${id}.${ext}: ${w}×${h}, ${n} fotogramas (se esperan 480×480 y 90)`);
    }catch(err){ errors.push(`${id}.${ext}: no se puede leer (${err.message.split('\n')[0]})`); }
  }
}

// --style: cada vídeo debe parecerse a los originales. Rangos medidos en los 103 vídeos originales
// (rango que cubre ~96 % de ellos; recalibrar con --style-report): encuadre (lo que ocupan cuerpo, equipo de mano y sombra, sumando
// 6 fotogramas), centro, brillo del maniquí y tono del equipo negro.
// Solo se revisan los vídeos generados con el motor (backend/video-engine); los originales son la referencia.
// Los rangos y la medida viven en el motor de vídeo (backend/video-engine/src/quality.mjs): un único sitio.
const { STYLE, styleOfBuffer } = await import(path.join(ROOT, 'backend/video-engine/src/quality.mjs'));
const REPORT = process.argv.includes('--style-report');   // imprime las medidas de todos los vídeos (para recalibrar)
if(process.argv.includes('--style') || REPORT){
  const vis = ['ex.js', 'ex_gym.js'].map(f => fs.readFileSync(path.join(ROOT, 'backend/video-engine/studio', f), 'utf8')).join('\n');
  const GENERATED = new Set([...vis.matchAll(/^  ([a-z_0-9]+):\{/gm)].map(m => m[1]));
  for(const id of INDEX){
    if(!GENERATED.has(id) && !REPORT) continue;
    const f = path.join(MEDIA, `${id}.mp4`); if(!fs.existsSync(f)) continue;
    let buf;
    try{ buf = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', f, '-vf', "select='not(mod(n\\,15))'", '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer:64 << 20 }); }
    catch(err){ errors.push(`${id}: no se pudo analizar el estilo`); continue; }
    const s = styleOfBuffer(buf);
    if(REPORT){ console.log(JSON.stringify({ id, generated:GENERATED.has(id), ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v == null ? null : +v.toFixed(3)])) })); continue; }
    const bad = Object.entries(STYLE).filter(([k, [a, b]]) => s[k] != null && (s[k] < a || s[k] > b))
      .map(([k, [a, b]]) => `${k}=${s[k].toFixed(2)} (esperado ${a}-${b})`);
    if(bad.length) errors.push(`${id}: no coincide con el estilo de los originales: ${bad.join(', ')}`);
  }
}

const n3d = EXERCISES.filter(e => INDEX.has(e.id)).length;
console.log(`Catálogo: ${EXERCISES.length} ejercicios · con vídeo 3D: ${n3d} · solo 2D: ${EXERCISES.length - n3d}`);
warns.forEach(w => console.log('  aviso:', w));
errors.forEach(e => console.log('  ERROR:', e));
console.log(errors.length ? `${errors.length} error(es)` : 'Sin errores');
process.exit(errors.length ? 1 : 0);
