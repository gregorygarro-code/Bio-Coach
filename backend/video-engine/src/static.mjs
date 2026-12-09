// Servidor estático mínimo para el estudio 3D (lo usa el renderizador y el panel).
// Sirve studio/ y ui/, y three.js desde node_modules (sin depender del CDN): rig.js importa three desde
// jsDelivr para poder abrirse también en un navegador cualquiera; aquí se reescribe a /vendor/.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { CONFIG, ENGINE_DIR } from './config.mjs';

const require = createRequire(import.meta.url);
const TYPES = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg', '.mp4':'video/mp4', '.webm':'video/webm', '.wasm':'application/wasm' };
export const THREE_CDN = /https:\/\/cdn\.jsdelivr\.net\/npm\/three@[0-9.]+\/build\/three\.module\.js/g;

function threePath(){
  try{ return path.join(path.dirname(require.resolve('three')), 'three.module.js'); }     // build/three.cjs → build/three.module.js
  catch{ if(process.env.THREE_LOCAL) return process.env.THREE_LOCAL; throw new Error('Falta three: ejecuta «npm install» en backend/video-engine'); }
}

// Raíces servidas: /studio/*, /ui/*, /test/*, /media/* (vídeos publicados), /work/* (intermedios), /vendor/three.module.js
const ROOTS = { studio:CONFIG.studioDir, ui:path.join(ENGINE_DIR, 'ui'), test:path.join(ENGINE_DIR, 'test'), media:CONFIG.mediaDir, work:CONFIG.workDir,
  model:CONFIG.cacheDir };
// MediaPipe (solo para el banco de pruebas del contador): /mp/* → node_modules/@mediapipe/tasks-vision
try{ ROOTS.mp = path.dirname(require.resolve('@mediapipe/tasks-vision')); }catch{}

// Devuelve la ruta del archivo o null (sin salir de la raíz: nada de «..»)
export function resolveStatic(urlPath){
  const p = decodeURIComponent(urlPath.split('?')[0]);
  if(p === '/vendor/three.module.js') return threePath();
  const m = p.match(/^\/([a-z]+)\/(.+)$/); if(!m || !ROOTS[m[1]]) return null;
  const root = ROOTS[m[1]], f = path.resolve(root, m[2]);
  if(!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return null;
  return f;
}

export function serveStatic(req, res){
  let f;
  try{ f = resolveStatic(req.url); }catch(err){ res.writeHead(500); res.end(err.message); return; }
  if(!f){ res.writeHead(404); res.end('No encontrado'); return; }
  let body = fs.readFileSync(f);
  if(f.endsWith('.js') && f.startsWith(CONFIG.studioDir)) body = Buffer.from(body.toString().replace(THREE_CDN, '/vendor/three.module.js'));
  res.writeHead(200, { 'Content-Type':TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control':'no-cache', 'X-Content-Type-Options':'nosniff' });
  res.end(body);
}

// Servidor solo de estáticos en un puerto libre (para el renderizador cuando no corre el API)
export function startStaticServer(){
  return new Promise(resolve => {
    const srv = http.createServer(serveStatic).listen(0, '127.0.0.1', () => resolve({ url:`http://127.0.0.1:${srv.address().port}`, close:() => srv.close() }));
  });
}
