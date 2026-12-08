// node render.js id1,id2 [--sheet] : renderiza fotogramas (o una hoja de contacto)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ids = process.argv[2].split(','); const sheet = process.argv.includes('--sheet');
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 480, height: 480 } });
  // Sin acceso al CDN: THREE_LOCAL=/ruta/three.module.js sirve three.js desde una copia local (misma versión)
  if (process.env.THREE_LOCAL) await p.route(/cdn\.jsdelivr\.net\/npm\/three@/, r => r.fulfill({ path: process.env.THREE_LOCAL, contentType: 'text/javascript' }));
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://127.0.0.1:' + (process.env.PORT || 8796) + '/index.html'); await p.waitForFunction(() => window.ready, null, { timeout: 20000 });
  if (process.argv.includes('--check')) {          // node render.js all|id1,id2 --check : posturas imposibles
    const list = ids[0] === 'all' ? await p.evaluate(() => Object.keys(EX)) : ids; let bad = 0;
    for (const id of list) {
      const r = await p.evaluate(id => { const ex = EX[id]; if (!ex) return { missing: true }; R.setup(ex); let minY = 9, nan = false;
        for (let i = 0; i < 60; i++) { const q = R.probe(ex, i / 60 * 3); minY = Math.min(minY, q.minY); nan = nan || q.nan; } return { minY, nan }; }, id);
      const msg = r.missing ? 'no existe en ex.js/ex_gym.js' : r.nan ? 'postura con valores no válidos (NaN)' : r.minY < -0.03 ? `atraviesa el suelo (${(r.minY * 100).toFixed(0)} cm)` : '';
      if (msg) { bad++; console.log('MAL', id, msg); }
    }
    console.log(`${list.length} coreografías revisadas, ${bad} con problemas`);
    if (errs.length) console.log('ERR', errs);
    await b.close(); process.exit(bad ? 1 : 0);
  }
  for (const id of ids) {
    const n = sheet ? 8 : 90, dir = path.join(__dirname, 'out', id); fs.mkdirSync(dir, { recursive: true });
    const urls = await p.evaluate(async ([id, n]) => { const ex = EX[id]; R.setup(ex); const dur = 3; const o = [];
      for (let i = 0; i < n; i++) o.push(R.draw(ex, i / n * dur)); return o; }, [id, n]);
    urls.forEach((u, i) => fs.writeFileSync(path.join(dir, `f${String(i).padStart(3, '0')}.png`), Buffer.from(u.split(',')[1], 'base64')));
    console.log(id, urls.length);
  }
  if (errs.length) console.log('ERR', errs);
  await b.close();
})();
