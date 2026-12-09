#!/usr/bin/env node
// Motor de vídeos de ejercicios · línea de órdenes
//   node cli.mjs status                     estado de cada coreografía (ok / cambió / sin publicar)
//   node cli.mjs build [changed|all|ids]    genera y controla (no publica)  [--publish] [--bench]
//   node cli.mjs check [all|ids]            solo control de posturas (rápido)
//   node cli.mjs bench [all|ids]            banco de pruebas del contador de la app con la vista recomendada
//   node cli.mjs serve [--port 8790]        API + panel web en http://127.0.0.1:8790
// Sale con código 1 si algún control falla (sirve para CI).
import { status, resolveIds } from './src/catalog.mjs';
import { build, checkPoses, benchOnly } from './src/pipeline.mjs';
import { startServer } from './src/api.mjs';
import { CONFIG } from './src/config.mjs';

const [cmd = 'status', spec, ...rest] = process.argv.slice(2);
const flag = f => process.argv.includes(f);
const arg = (f, d) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : d; };
const target = spec && !spec.startsWith('--') ? spec : undefined;

if(cmd === 'status'){
  const st = status(), by = k => st.filter(s => s.state === k);
  for(const s of st) if(s.state !== 'ok') console.log(`${s.state === 'missing' ? 'sin publicar' : 'cambió     '}  ${s.id}  (${s.file})`);
  console.log(`${st.length} coreografías · al día ${by('ok').length} · cambiaron ${by('stale').length} · sin publicar ${by('missing').length}`);
}else if(cmd === 'build'){
  const ids = resolveIds(target || 'changed');
  if(!ids.length){ console.log('Todo al día.'); process.exit(0); }
  console.log(`Generando ${ids.length} vídeo(s) con ${CONFIG.pages} página(s) en paralelo${flag('--publish') ? ' y publicando en media/3d' : ''}…`);
  const t0 = Date.now(), res = await build(ids, { publish:flag('--publish'), bench:flag('--bench') });
  const bad = res.filter(r => r.problems.length);
  console.log(`${res.length - bad.length}/${res.length} correctos en ${Math.round((Date.now() - t0) / 1000)} s.${!flag('--publish') && !bad.length ? ' Revisa out/video/ y repite con --publish.' : ''}`);
  if(flag('--publish') && res.some(r => r.published)) console.log('Recuerda subir la versión de caché de la app (?v= y sw.js) para que los clientes vean los vídeos nuevos.');
  process.exit(bad.length ? 1 : 0);
}else if(cmd === 'check'){
  const out = await checkPoses(resolveIds(target || 'all'));
  console.log(`${out.length} coreografías revisadas, ${out.filter(o => o.problems.length).length} con problemas`);
  process.exit(out.some(o => o.problems.length) ? 1 : 0);
}else if(cmd === 'bench'){
  const out = await benchOnly(resolveIds(target || 'all')), tested = out.filter(o => o.reps != null);
  console.log(`Contador: ${tested.filter(o => o.countOk).length}/${tested.length} cuentan bien · ${tested.filter(o => o.falseAlerts.length).length} con falsas alarmas · ${out.filter(o => o.detected != null && o.reps == null).length} sin detección · ${out.filter(o => o.skipped).length} por tiempo`);
}else if(cmd === 'serve'){
  const port = +arg('--port', CONFIG.port), srv = await startServer({ port });
  console.log(`Motor de vídeo en http://${CONFIG.host}:${srv.address().port}  (Ctrl+C para salir)`);
}else{
  console.log('Órdenes: status · build [changed|all|ids] [--publish] [--bench] · check · bench · serve'); process.exit(1);
}
