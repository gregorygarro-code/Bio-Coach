// API HTTP + panel web del motor. Una cola de trabajos (uno a la vez; cada trabajo renderiza en paralelo).
//   GET  /                     panel (ui/index.html)
//   GET  /api/status           coreografías y su estado (ok · stale = cambió · missing = sin publicar)
//   POST /api/jobs             {ids:'changed'|'all'|'a,b', publish:bool, bench:bool} → {id}
//   GET  /api/jobs             trabajos (sin registro)
//   GET  /api/jobs/:id         trabajo con registro y resultados
// Seguridad: escucha en 127.0.0.1 por defecto. Para exponerlo (p. ej. en Docker) hace falta ENGINE_TOKEN
// y cada petición a /api/* debe llevar «Authorization: Bearer <token>». Cuerpo máximo 4 KB; los ids se
// validan contra el catálogo (no hay rutas de archivo en la entrada).
import http from 'http';
import crypto from 'crypto';
import { CONFIG } from './config.mjs';
import { status, resolveIds } from './catalog.mjs';
import { serveStatic } from './static.mjs';
import { build } from './pipeline.mjs';

const jobs = new Map(); const queue = []; let running = null;

function newJob(spec){
  const ids = resolveIds(spec.ids);
  const job = { id:crypto.randomUUID().slice(0, 8), ids, publish:!!spec.publish, bench:!!spec.bench, state:'queued',
    createdAt:Date.now(), done:0, total:ids.length, log:[], results:[] };
  jobs.set(job.id, job); queue.push(job); pump();
  return job;
}
async function pump(){
  if(running || !queue.length) return;
  running = queue.shift(); running.state = 'running'; running.startedAt = Date.now();
  const log = m => { running.log.push(`${new Date().toISOString().slice(11, 19)} ${m}`); if(running.log.length > 2000) running.log.shift(); };
  try{
    if(!running.ids.length) log('Nada que generar: todo está al día.');
    else running.results = await build(running.ids, { publish:running.publish, bench:running.bench, log, progress:(d, t) => { running.done = d; running.total = t; } });
    running.state = running.results.some(r => r.problems.length) ? 'done-with-errors' : 'done';
  }catch(err){ log(`error: ${err.message}`); running.state = 'failed'; }
  running.finishedAt = Date.now(); running = null; pump();
}

const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type':'application/json', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' }); res.end(JSON.stringify(obj)); };
const isLocal = h => ['127.0.0.1', 'localhost', '::1'].includes(h);
function authorized(req){
  if(!CONFIG.token) return true;
  const got = Buffer.from(String(req.headers.authorization || '').replace(/^Bearer /, '')), want = Buffer.from(CONFIG.token);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}
function readBody(req, max = 4096){
  return new Promise((resolve, reject) => { let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if(n > max){ reject(new Error('cuerpo demasiado grande')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try{ resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}); }catch{ reject(new Error('JSON no válido')); } }); });
}

export function startServer({ port = CONFIG.port, host = CONFIG.host } = {}){
  if(!isLocal(host) && !CONFIG.token) throw new Error(`Para escuchar en ${host} define ENGINE_TOKEN (el API permite generar y publicar vídeos).`);
  const srv = http.createServer(async (req, res) => {
    try{
      const url = new URL(req.url, 'http://x');
      if(!url.pathname.startsWith('/api/')){
        if(req.method !== 'GET') return json(res, 405, { error:'método no permitido' });
        if(url.pathname === '/') req.url = '/ui/index.html';
        return serveStatic(req, res);
      }
      if(!authorized(req)) return json(res, 401, { error:'falta o no vale el token' });
      if(req.method === 'GET' && url.pathname === '/api/status') return json(res, 200, { status:status(), engineVersion:CONFIG.engineVersion });
      if(req.method === 'GET' && url.pathname === '/api/jobs') return json(res, 200, [...jobs.values()].reverse().map(({ log, results, ...j }) => j));
      const m = url.pathname.match(/^\/api\/jobs\/([a-f0-9]{8})$/);
      if(req.method === 'GET' && m){ const j = jobs.get(m[1]); return j ? json(res, 200, j) : json(res, 404, { error:'no existe' }); }
      if(req.method === 'POST' && url.pathname === '/api/jobs'){
        const body = await readBody(req);
        try{ const j = newJob({ ids:body.ids || 'changed', publish:body.publish, bench:body.bench }); return json(res, 202, { id:j.id, total:j.total }); }
        catch(err){ return json(res, 400, { error:err.message }); }
      }
      json(res, 404, { error:'ruta desconocida' });
    }catch(err){ json(res, 500, { error:err.message }); }
  });
  return new Promise(resolve => srv.listen(port, host, () => resolve(srv)));
}
