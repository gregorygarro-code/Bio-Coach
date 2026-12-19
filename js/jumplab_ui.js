// Pestaña «Saltos» del panel del coach: medición en vivo con la cámara (jumplive.js), analizador de
// vídeo fotograma a fotograma como alternativa, registro de intentos, resultados (CMJ, SJ, RSI,
// asimetría, perfil fuerza-velocidad) e historial por sesión.
// Ni la imagen de la cámara ni el vídeo salen del navegador. Datos: clients_dossier/{uid}/jumps/{fecha}.
import * as J from './jumplab.js?v=110';
import { startLiveJump } from './jumplive.js?v=110';
import { createPoseLandmarker } from './pose.js?v=110';

const nf1 = v => v == null ? '—' : String(Math.round(v * 10) / 10).replace('.', ',');
const nf2 = v => v == null ? '—' : (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
const FPS_STD = [24, 25, 30, 48, 50, 60, 90, 120, 240];
const snapFps = f => FPS_STD.reduce((a, b) => Math.abs(b - f) < Math.abs(a - f) ? b : a, 30);
const uid = () => Math.random().toString(36).slice(2, 9);
// Pruebas que se miden en vivo (un vuelo desde el suelo, o la serie 10/5). El drop jump necesita ver la
// caída desde el cajón y el horizontal es una distancia: esos van por vídeo o a mano.
const LIVE = new Set(['cmj', 'sj', 'abk', 'cmj1', 'fv', 'rj105']);
const LIVE_STATE = {
  iniciando: 'Abriendo la cámara y cargando el detector…',
  'sin-persona': 'No se ve a nadie: que el cliente aparezca de cuerpo entero.',
  encuadre: 'Que se vean la cadera y los dos pies en la imagen.',
  calibrando: 'De pie y quieto 1 segundo para calibrar…',
  listo: '¡Listo! Puede saltar.',
  'en-el-aire': 'En el aire…',
};
const QUALITY = { alta: 'fiable', media: 'aceptable', baja: 'dudosa: repítelo' };

export function mountJumpLab({ root, getM, getCur, esc, todayKey, meUid }){
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  let sessions = [], sess = null, test = 'cmj', vid = { url: null, ffps: 30, cfps: 240, events: [] };
  let liveRun = null, rj = null, rjTimer = 0;          // medición en vivo en curso y serie 10/5 abierta

  root.innerHTML = `
  <div class="jl-head"><div><h3>Laboratorio de saltos</h3>
    <p class="td-hint">Mide el salto en vivo con la cámara, como el contador de repeticiones: la app sigue pies y cadera, detecta cada salto y calcula la altura por el tiempo de vuelo (h = g·t²/8, el principio de My Jump Lab y de las plataformas de contacto). La imagen se procesa en este navegador y no se graba ni se sube.</p></div></div>
  <div class="pf-grid jl-base">
    <div class="setting"><label for="jl-date">Fecha de la sesión</label><input id="jl-date" type="date" /></div>
    <div class="setting"><label for="jl-mass">Masa corporal (kg)</label><input id="jl-mass" type="number" step="0.1" /></div>
    <div class="setting"><label for="jl-leg">Pierna estirada (cm) <span class="muted small">para el perfil F-V</span></label><input id="jl-leg" type="number" step="0.5" placeholder="trocánter → punta del pie" /></div>
    <div class="setting"><label for="jl-squat">Cadera a 90° (cm)</label><input id="jl-squat" type="number" step="0.5" placeholder="trocánter → suelo en sentadilla" /></div>
  </div>
  <p id="jl-hpo" class="muted small"></p>
  <details class="jl-help"><summary>¿Cómo medir la distancia de empuje (hpo)?</summary>
    <p>1) Tumbado boca arriba, pierna estirada y tobillo en punta: mide desde el trocánter mayor (el hueso saliente del lateral de la cadera) hasta la punta del pie. 2) En la posición de salida a 90° de rodilla: mide la altura del trocánter al suelo. La diferencia es la distancia de empuje (hpo), normalmente 0,30-0,45 m. Solo hace falta medirla una vez.</p></details>

  <section class="jl-card"><h4>1. Prueba</h4>
    <div id="jl-tests" class="chips"></div>
    <div id="jl-extra" class="pf-grid jl-extra"></div>
    <p id="jl-hint" class="jl-hint"></p>
  </section>

  <section class="jl-card"><h4>2. Mide el salto</h4>
    <div id="jl-live-box">
      <div class="pf-grid jl-live-set">
        <div class="setting"><label for="jl-stature">Estatura del cliente (cm)</label><input id="jl-stature" type="number" step="0.5" min="100" max="230" /></div>
        <div class="setting"><label for="jl-cam">Cámara</label><select id="jl-cam"><option value="environment">Trasera</option><option value="user">Frontal</option></select></div>
      </div>
      <div class="td-actions"><button id="jl-live" type="button" class="btn accent">Empezar en vivo</button></div>
      <details class="jl-help"><summary>Cómo colocar la cámara</summary>
        <p>Teléfono o portátil quieto (apoyado o en trípode) a 2,5-3,5 m, a la altura de la cadera, con el cliente de cuerpo entero y algo de margen por arriba para el salto. De frente o de lado, con buena luz. Al empezar, el cliente se queda de pie y quieto 1 segundo: la app traza la línea del suelo y usa la estatura como escala. Después salta las veces que quieras: cada salto se añade solo a los intentos.</p>
        <p>La estatura solo mejora el control de calidad; la altura del salto sale del tiempo de vuelo. Si un intento sale como «dudoso», bórralo y repítelo.</p></details>
      <div id="jl-stage" class="jl-stage" hidden><video id="jl-lvideo" playsinline muted></video><canvas id="jl-lcanvas"></canvas>
        <div id="jl-lstate" class="jl-lstate" role="status" aria-live="polite"></div></div>
      <p id="jl-lnote" class="jl-lnote"></p>
    </div>
    <p id="jl-live-na" class="muted small" hidden></p>
    <details class="jl-help" id="jl-video-box"><summary>Alternativa: analizar un vídeo a cámara lenta</summary>
    <details class="jl-help"><summary>Cómo grabar</summary>
      <p>Usa la cámara lenta del teléfono (120 o 240 fps). Teléfono quieto en el suelo o un trípode, a 1-1,5 m, enfocando los pies de lado o de frente, con buena luz. Graba un poco antes del salto y hasta que vuelva a apoyar. Después abre aquí el vídeo (desde el teléfono, el ordenador o una carpeta compartida).</p></details>
    <label class="btn ghost jl-file">Abrir vídeo<input id="jl-file" type="file" accept="video/*" hidden /></label>
    <div id="jl-player" hidden>
      <video id="jl-video" playsinline muted preload="auto" tabindex="0"></video>
      <input id="jl-seek" type="range" min="0" max="1000" value="0" aria-label="Posición del vídeo" />
      <div class="jl-ctrl">
        <button type="button" class="btn ghost" data-step="-10" title="10 fotogramas atrás (Mayús + ←)">−10</button>
        <button type="button" class="btn ghost" data-step="-1" title="1 fotograma atrás (←)">−1</button>
        <button type="button" class="btn ghost" id="jl-play">▶ Lento</button>
        <button type="button" class="btn ghost" data-step="1" title="1 fotograma adelante (→)">+1</button>
        <button type="button" class="btn ghost" data-step="10" title="10 fotogramas adelante (Mayús + →)">+10</button>
        <span id="jl-frame" class="jl-frame"></span>
      </div>
      <div class="jl-fps">
        <label>Grabado a <select id="jl-cfps">${[30, 60, 120, 240].map(f => `<option value="${f}">${f} fps</option>`).join('')}</select></label>
        <label>Archivo a <input id="jl-ffps" type="number" min="10" max="1000" step="1" /> fps</label>
        <span class="muted small" id="jl-fps-note"></span>
      </div>
      <div class="jl-marks" id="jl-marks"></div>
      <div id="jl-events" class="jl-events"></div>
      <div id="jl-vres" class="jl-vres"></div>
    </div></details>
    <details class="jl-help" id="jl-manual-box"><summary>Sin vídeo: escribe el dato</summary><div id="jl-manual" class="pf-grid"></div>
      <div class="td-actions"><button id="jl-add-manual" type="button" class="btn ghost">Añadir intento</button></div></details>
    <p id="jl-addmsg" class="muted small"></p>
  </section>

  <section class="jl-card"><h4>3. Intentos de la sesión <span class="muted small">(se usa el mejor de cada prueba)</span></h4><div id="jl-attempts" class="td-table-wrap"></div></section>

  <section class="jl-card"><h4>Resultados</h4><div id="jl-summary" class="pn-kpis"></div><div id="jl-flags"></div><div id="jl-fv"></div>
    <div class="td-actions"><button id="jl-save" type="button" class="btn accent">Guardar sesión</button><button id="jl-new" type="button" class="btn ghost">Nueva sesión</button></div>
    <p id="jl-msg" class="muted small"></p></section>

  <section class="jl-card"><h4>Historial</h4><div id="jl-chart"></div><div id="jl-hist" class="td-table-wrap"></div></section>`;

  const video = $('#jl-video');
  const num = s => { const v = parseFloat(String($(s).value).replace(',', '.')); return isFinite(v) ? v : null; };
  const hpo = () => { const l = num('#jl-leg'), q = num('#jl-squat'); return l && q && l > q ? (l - q) / 100 : null; };

  // ---------- Sesión ----------
  function defaults(){
    const c = getCur(), last = sessions[0] || {};
    const ev = (c.evals || []).find(e => e.weightKg);
    return { date: todayKey(), bodyKg: (ev && ev.weightKg) || (c.intake && c.intake.personal && c.intake.personal.weightKg) || last.bodyKg || null,
      legCm: last.legCm ?? null, squatCm: last.squatCm ?? null, fvJump: last.fvJump || 'sj', attempts: [],
      statureCm: last.statureCm || (c.intake && c.intake.personal && c.intake.personal.heightCm) || null };
  }
  function loadSess(s){
    sess = JSON.parse(JSON.stringify(s));
    $('#jl-date').value = sess.date; $('#jl-mass').value = sess.bodyKg ?? ''; $('#jl-leg').value = sess.legCm ?? ''; $('#jl-squat').value = sess.squatCm ?? '';
    if(!sess.statureCm){ const c = getCur(); sess.statureCm = (c.intake && c.intake.personal && c.intake.personal.heightCm) || null; }
    $('#jl-stature').value = sess.statureCm ?? '';
    $('#jl-msg').textContent = s.updatedAt ? `Sesión guardada el ${new Date(s.updatedAt).toLocaleDateString('es')}.` : '';
    renderAll();
  }
  const readBase = () => { sess.date = $('#jl-date').value || todayKey(); sess.bodyKg = num('#jl-mass'); sess.legCm = num('#jl-leg'); sess.squatCm = num('#jl-squat'); sess.statureCm = num('#jl-stature'); };

  // ---------- Prueba ----------
  function renderTest(){
    $('#jl-tests').innerHTML = Object.entries(J.TESTS).map(([k, t]) => `<button type="button" class="chip${k === test ? ' on' : ''}" data-test="${k}">${esc(t.label)}</button>`).join('');
    const t = J.TESTS[test], x = [];
    if(t.side) x.push(`<div class="setting"><label for="jl-side">Pierna</label><select id="jl-side"><option value="der">Derecha</option><option value="izq">Izquierda</option></select></div>`);
    if(t.box) x.push(`<div class="setting"><label for="jl-box">Altura del cajón (cm)</label><input id="jl-box" type="number" step="1" value="30" /></div>`);
    if(t.load) x.push(`<div class="setting"><label for="jl-load">Carga extra (kg)</label><input id="jl-load" type="number" step="0.5" value="0" /></div>
      <div class="setting"><label for="jl-fvj">Tipo de salto del perfil</label><select id="jl-fvj"><option value="sj"${sess.fvJump === 'sj' ? ' selected' : ''}>SJ (desde 90°)</option><option value="cmj"${sess.fvJump === 'cmj' ? ' selected' : ''}>CMJ</option></select></div>`);
    $('#jl-extra').innerHTML = x.join(''); $('#jl-extra').hidden = !x.length;
    $('#jl-hint').textContent = t.hint;
    const ms = (id, l, ph = '') => `<div class="setting"><label for="${id}">${l}</label><input id="${id}" type="number" step="1" placeholder="${ph}" /></div>`;
    $('#jl-manual').innerHTML = t.distance ? ms('jl-m-dist', 'Distancia (cm)')
      : test === 'rj105' ? ms('jl-m-rsi', 'RSI medio de los 5 mejores (×100)', 'p. ej. 185 = 1,85') + ms('jl-m-h', 'Altura media (cm)')
      : ms('jl-m-flight', 'Tiempo de vuelo (ms)', 'p. ej. 520') + ms('jl-m-h', 'o altura (cm)', 'de otra app o plataforma') + (t.box ? ms('jl-m-contact', 'Tiempo de contacto (ms)') : '');
    if(t.distance) $('#jl-manual-box').open = true;
    const live = LIVE.has(test);
    $('#jl-live-box').hidden = !live;
    $('#jl-live-na').hidden = live;
    $('#jl-live-na').textContent = t.distance ? 'El salto horizontal se mide con cinta: escribe la distancia abajo.'
      : 'El drop jump no se mide en vivo (hay que ver la caída desde el cajón y el contacto): usa un vídeo a cámara lenta o escribe el dato.';
    if(!live){ stopLive(); if(!t.distance) $('#jl-video-box').open = true; }
    else $('#jl-lnote').textContent = live && liveRun ? liveHint() : '';
    rjFlush();
    $('#jl-player').closest('section').querySelector('.jl-file').hidden = !!t.distance;
    if(t.distance) $('#jl-player').hidden = true; else if(vid.url) $('#jl-player').hidden = false;
    vid.events = []; renderMarks();
  }
  const extra = () => ({ side: $('#jl-side') && $('#jl-side').value, boxCm: $('#jl-box') ? num('#jl-box') : undefined,
    loadKg: $('#jl-load') ? (num('#jl-load') || 0) : undefined });

  // ---------- Vídeo ----------
  const frame = () => Math.max(0, Math.round(video.currentTime * vid.ffps - 0.5));   // tolera que el navegador ajuste el tiempo al inicio del fotograma
  const toFrame = k => { const max = Math.floor((video.duration || 0) * vid.ffps) - 1; k = Math.max(0, Math.min(max, k)); video.currentTime = (k + 0.5) / vid.ffps; };
  function showPos(){
    const k = frame();
    $('#jl-frame').textContent = `Fotograma ${k} · ${nf2(k / vid.cfps)} s reales`;
    if(video.duration) $('#jl-seek').value = Math.round(video.currentTime / video.duration * 1000);
  }
  async function detectFps(){
    $('#jl-fps-note').textContent = 'Detectando fps…';
    if(!('requestVideoFrameCallback' in HTMLVideoElement.prototype)){ $('#jl-fps-note').textContent = 'Indica los fps del archivo.'; return; }
    const times = [];
    await new Promise(res => {
      const done = () => { video.pause(); res(); };
      // A 1/8 de velocidad cada fotograma llega a la pantalla aunque el vídeo tenga 240 fps
      const cb = (now, md) => { times.push(md.mediaTime); if(times.length < 10) video.requestVideoFrameCallback(cb); else done(); };
      video.requestVideoFrameCallback(cb); video.playbackRate = 0.125; video.play().catch(done); setTimeout(done, 3500);
    });
    video.playbackRate = 1;
    const d = times.slice(1).map((t, i) => t - times[i]).filter(x => x > 0).sort((a, b) => a - b);
    // Cuartil bajo de los intervalos = duración de un fotograma (algún fotograma puede saltarse)
    if(d.length >= 4){ const f = snapFps(1 / d[Math.floor(d.length / 4)]); vid.ffps = f; $('#jl-ffps').value = f;
      if(f >= 100){ vid.cfps = f; $('#jl-cfps').value = String(f); }
      $('#jl-fps-note').textContent = f >= 100 ? `Archivo a ${f} fps.` : `Archivo a ${f} fps: si se grabó en cámara lenta y se ve lento, elige 120 o 240 en «Grabado a».`; }
    else $('#jl-fps-note').textContent = 'No se pudo detectar: indica los fps del archivo.';
    toFrame(0); showPos();
  }
  $('#jl-ffps').value = vid.ffps; $('#jl-cfps').value = String(vid.cfps);
  $('#jl-file').addEventListener('change', e => {
    const f = e.target.files[0]; if(!f) return;
    if(vid.url) URL.revokeObjectURL(vid.url);
    vid.url = URL.createObjectURL(f); vid.events = [];
    video.src = vid.url; $('#jl-player').hidden = false; renderMarks();
    video.addEventListener('loadeddata', detectFps, { once: true });
  });
  video.addEventListener('seeked', showPos); video.addEventListener('timeupdate', showPos);
  $('#jl-seek').addEventListener('input', e => { if(video.duration) video.currentTime = e.target.value / 1000 * video.duration; });
  $('#jl-cfps').addEventListener('change', e => { vid.cfps = +e.target.value; showPos(); renderMarks(); });
  $('#jl-ffps').addEventListener('change', e => { vid.ffps = Math.max(1, +e.target.value || 30); showPos(); renderMarks(); });
  root.addEventListener('click', e => {
    const st = e.target.closest('[data-step]'); if(st){ video.pause(); toFrame(frame() + +st.dataset.step); return; }
    const mk = e.target.closest('[data-mark]'); if(mk){ addMark(mk.dataset.mark); return; }
    const ev = e.target.closest('[data-goto]'); if(ev){ toFrame(+ev.dataset.goto); return; }
  });
  $('#jl-play').onclick = () => { if(video.paused){ video.playbackRate = vid.ffps >= 100 ? 0.25 : 1; video.play(); $('#jl-play').textContent = '⏸ Pausa'; } else { video.pause(); } };
  video.addEventListener('pause', () => { $('#jl-play').textContent = '▶ Lento'; });
  video.addEventListener('keydown', e => {
    if(e.key === 'ArrowRight' || e.key === 'ArrowLeft'){ e.preventDefault(); video.pause(); toFrame(frame() + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 10 : 1)); }
    else if(e.key === 'd' || e.key === 'D') addMark('off'); else if(e.key === 'a' || e.key === 'A') addMark('on');
  });
  const MARK = { start: 'Inicio del movimiento', off: 'Despegue', on: 'Aterrizaje' };
  function addMark(type){
    if(type === 'undo'){ vid.events.pop(); renderMarks(); return; }
    if(type === 'clear'){ vid.events = []; renderMarks(); return; }
    const k = frame(); vid.events = vid.events.filter(x => x.frame !== k); vid.events.push({ type, frame: k }); vid.events.sort((a, b) => a.frame - b.frame); renderMarks();
  }
  function videoResult(){
    const r = J.fromEvents(test, vid.events, vid.cfps); if(!r) return null;
    const ms = s => s == null ? null : Math.round(s * 1000);
    if(test === 'rj105') return { jumps: r.jumps.map(j => ({ flightMs: ms(j.flight), contactMs: ms(j.contact) })) };
    return { flightMs: ms(r.flight), contactMs: ms(r.contact), toTakeoffMs: ms(r.toTakeoff) };
  }
  function renderMarks(){
    const t = J.TESTS[test];
    $('#jl-marks').innerHTML = (test === 'cmj' ? `<button type="button" class="btn ghost" data-mark="start">Inicio del movimiento</button>` : '')
      + `<button type="button" class="btn accent" data-mark="off">Despegue (D)</button><button type="button" class="btn accent" data-mark="on">Aterrizaje (A)</button>`
      + `<button type="button" class="btn ghost" data-mark="undo">Deshacer</button><button type="button" class="btn ghost" data-mark="clear">Borrar</button>`;
    const need = test === 'dj' ? 'Marca: aterrizaje desde el cajón → despegue → aterrizaje final.' : test === 'rj105' ? 'Marca cada despegue y cada aterrizaje de los 10 saltos.'
      : test === 'cmj' ? 'Marca el despegue (último fotograma con el pie en el suelo) y el aterrizaje (primer fotograma que toca). Opcional: el inicio del movimiento para el RSI modificado.'
      : 'Marca el despegue (último fotograma con el pie en el suelo) y el aterrizaje (primer fotograma que toca).';
    $('#jl-events').innerHTML = `<p class="muted small">${esc(need)}</p>` + vid.events.map(e => `<button type="button" class="jl-ev jl-${e.type}" data-goto="${e.frame}">${esc(MARK[e.type])} · ${e.frame}</button>`).join('');
    const r = videoResult(), box = $('#jl-vres');
    if(!r){ box.innerHTML = ''; return; }
    const m = J.attemptMetrics({ test, ...r });
    const bad = r.flightMs && (r.flightMs < 80 || r.flightMs > 900);
    box.innerHTML = m ? `<div><b>${nf1(m.heightCm)} cm</b> ${r.flightMs ? `· vuelo ${r.flightMs} ms` : ''}${r.contactMs ? ` · contacto ${r.contactMs} ms` : ''}${m.rsi != null ? ` · RSI ${nf2(m.rsi)}` : ''}${m.rsiMod != null ? ` · RSI mod. ${nf2(m.rsiMod)}` : ''}${m.n ? ` · ${m.n} saltos` : ''}</div>
      ${bad ? '<p class="td-flag">Tiempo de vuelo fuera de lo normal: revisa las marcas y los fps.</p>' : ''}
      <button type="button" class="btn accent" id="jl-add-video">Añadir intento</button>` : '';
    const add = $('#jl-add-video'); if(add) add.onclick = () => addAttempt({ ...r, src: 'video', fps: vid.cfps });
  }

  // ---------- En vivo ----------
  const liveHint = () => test === 'rj105' ? '10 saltos seguidos, rápidos y con las rodillas casi rectas: la serie se guarda al terminar.'
    : `${J.TESTS[test].name}: cada salto se añade a los intentos.`;
  async function startLive(){
    readBase();
    if(!sess.statureCm || sess.statureCm < 100 || sess.statureCm > 230){ $('#jl-lnote').textContent = 'Indica la estatura del cliente (cm).'; $('#jl-stature').focus(); return; }
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ $('#jl-lnote').textContent = 'Este navegador no da acceso a la cámara (hace falta https).'; return; }
    const btn = $('#jl-live'), stage = $('#jl-stage'), facing = $('#jl-cam').value;
    btn.disabled = true; stage.hidden = false; stage.classList.toggle('mirror', facing === 'user'); setLiveState('iniciando');
    try{
      liveRun = await startLiveJump({ video: $('#jl-lvideo'), canvas: $('#jl-lcanvas'), statureCm: sess.statureCm, facingMode: facing,
        createLandmarker: d => createPoseLandmarker('lite', () => {}, d), onState: setLiveState, onJump: liveJump });
      btn.textContent = 'Detener cámara'; $('#jl-lnote').textContent = liveHint();
    }catch(err){
      stage.hidden = true; liveRun = null;
      $('#jl-lnote').textContent = err && err.name === 'NotAllowedError' ? 'Permiso de cámara denegado: actívalo en el navegador para medir en vivo.'
        : `No se pudo iniciar la cámara: ${err && err.message || err}`;
    }finally{ btn.disabled = false; }
  }
  function stopLive(){
    if(!liveRun) return;
    liveRun.stop(); liveRun = null; rjFlush();
    $('#jl-stage').hidden = true; $('#jl-live').textContent = 'Empezar en vivo'; $('#jl-lnote').textContent = '';
  }
  function setLiveState(st){
    const el = $('#jl-lstate'); el.textContent = test === 'rj105' && st === 'listo' && rj ? `Serie: ${rj.jumps.length} salto${rj.jumps.length > 1 ? 's' : ''}` : LIVE_STATE[st] || st;
    el.dataset.state = st;
  }
  function liveJump(r){
    const q = r.quality, fpsTxt = r.fps ? ` · ${r.fps} fps` : '';
    if(test === 'rj105'){                       // serie: contacto = despegue siguiente − aterrizaje anterior
      clearTimeout(rjTimer);
      if(rj && r.tOff - rj.lastOn < 1.0) rj.jumps.push({ flightMs: r.flightMs, contactMs: Math.round((r.tOff - rj.lastOn) * 1000) });
      else { rjFlush(); rj = { jumps: [{ flightMs: r.flightMs, contactMs: null }], q: [], fps: r.fps }; }
      rj.lastOn = r.tOn; rj.q.push(q);
      $('#jl-lnote').textContent = `Serie 10/5: salto ${rj.jumps.length} · ${nf1(r.heightCm)} cm${fpsTxt}`;
      if(rj.jumps.length >= 10) rjFlush(); else rjTimer = setTimeout(rjFlush, 1500);
      return;
    }
    addAttempt({ flightMs: r.flightMs, src: 'live', fps: r.fps, quality: q });
    $('#jl-lnote').innerHTML = `<b>${nf1(r.heightCm)} cm</b> · vuelo ${r.flightMs} ms · <span class="jl-q jl-q-${q}">${esc(QUALITY[q])}</span>${fpsTxt}`
      + (r.fps && r.fps < 25 ? ' · <span class="td-flag">pocos fps: más luz o cierra otras apps</span>' : '');
  }
  function rjFlush(){
    clearTimeout(rjTimer);
    if(!rj) return;
    const s = rj; rj = null;
    if(s.jumps.length < 3){ $('#jl-lnote').textContent = 'Serie demasiado corta (menos de 3 saltos seguidos): repítela.'; return; }
    const quality = s.q.includes('baja') ? 'baja' : s.q.includes('media') ? 'media' : 'alta';
    const prev = test; test = 'rj105'; addAttempt({ jumps: s.jumps, src: 'live', fps: s.fps, quality }); test = prev;
  }
  $('#jl-live').onclick = () => liveRun ? stopLive() : startLive();
  $('#jl-stature').addEventListener('input', () => { readBase(); if(liveRun){ liveRun.tracker.stature = (sess.statureCm || 170) / 100; liveRun.tracker.reset(); } });
  document.addEventListener('visibilitychange', () => { if(document.hidden) stopLive(); });

  // ---------- Intentos ----------
  function addAttempt(data){
    readBase();
    const t = J.TESTS[test], x = extra();
    const a = { id: uid(), test, ...data };
    if(t.side) a.side = x.side; if(t.box) a.boxCm = x.boxCm || 0; if(t.load){ a.loadKg = x.loadKg; sess.fvJump = $('#jl-fvj').value; }
    if(!J.attemptMetrics(a)){ $('#jl-addmsg').textContent = 'Faltan datos para calcular el intento.'; return; }
    sess.attempts.push(a);
    $('#jl-addmsg').textContent = `Intento añadido: ${t.name}${a.side ? ` (${a.side === 'der' ? 'derecha' : 'izquierda'})` : ''}${a.loadKg ? ` con ${a.loadKg} kg` : ''}.`;
    vid.events = []; renderMarks(); renderAll(false);
  }
  $('#jl-add-manual').onclick = () => {
    const v = id => $(id) ? num(id) : null;
    if(test === 'broad'){ const d = v('#jl-m-dist'); if(d) addAttempt({ distanceCm: d, src: 'manual' }); return; }
    if(test === 'rj105'){ const r = v('#jl-m-rsi'), h = v('#jl-m-h'); if(r && h){ const c = Math.round(h / 100 / (r / 100) * 1000); addAttempt({ jumps: [{ flightMs: Math.round(Math.sqrt(8 * h / 100 / J.G) * 1000), contactMs: null }, ...Array.from({ length: 5 }, () => ({ flightMs: Math.round(Math.sqrt(8 * h / 100 / J.G) * 1000), contactMs: c }))], src: 'manual' }); } return; }
    const fl = v('#jl-m-flight'), h = v('#jl-m-h'), c = v('#jl-m-contact');
    if(!fl && !h){ $('#jl-addmsg').textContent = 'Escribe el tiempo de vuelo o la altura.'; return; }
    addAttempt({ flightMs: fl || null, heightCm: fl ? undefined : h, contactMs: c || null, src: 'manual' });
  };
  function renderAttempts(){
    const S = J.sessionSummary(sess.attempts, sess.bodyKg, hpo(), sess.fvJump), bestIds = new Set(Object.values(S.best).map(b => b.id));
    if(!sess.attempts.length){ $('#jl-attempts').innerHTML = '<p class="muted small">Todavía no hay intentos en esta sesión.</p>'; return S; }
    const det = a => [a.side && (a.side === 'der' ? 'Derecha' : 'Izquierda'), a.boxCm != null && a.test === 'dj' && `cajón ${a.boxCm} cm`, a.test === 'fv' && `${a.loadKg || 0} kg`].filter(Boolean).join(' · ');
    $('#jl-attempts').innerHTML = `<table class="td-table"><thead><tr><th>Prueba</th><th>Detalle</th><th>Resultado</th><th>Vuelo</th><th>Contacto</th><th>RSI</th><th>Origen</th><th></th></tr></thead><tbody>
      ${sess.attempts.map(a => { const m = J.attemptMetrics(a) || {};
        return `<tr class="${bestIds.has(a.id) ? 'jl-best' : ''}"><td><b>${esc(J.TESTS[a.test].label)}</b>${bestIds.has(a.id) ? ' <span class="pill">mejor</span>' : ''}</td><td>${esc(det(a))}</td>
          <td>${a.test === 'broad' ? `${nf1(m.distanceCm)} cm` : `${nf1(m.heightCm)} cm`}</td><td>${m.flightMs ? m.flightMs + ' ms' : '—'}</td><td>${m.contactMs || a.contactMs ? (m.contactMs || a.contactMs) + ' ms' : '—'}</td>
          <td>${m.rsi != null ? nf2(m.rsi) : m.rsiMod != null ? nf2(m.rsiMod) + ' (mod.)' : '—'}</td><td>${a.src === 'video' ? `vídeo ${a.fps} fps` : a.src === 'live' ? `cámara${a.fps ? ` ${a.fps} fps` : ''}${a.quality ? ` · ${esc(QUALITY[a.quality] || a.quality)}` : ''}` : 'manual'}</td>
          <td><button type="button" class="link" data-del="${a.id}" aria-label="Borrar intento">✕</button></td></tr>`; }).join('')}</tbody></table>`;
    $$('[data-del]').forEach(b => b.onclick = () => { sess.attempts = sess.attempts.filter(a => a.id !== b.dataset.del); renderAll(false); });
    return S;
  }

  // ---------- Resultados ----------
  function readiness(cmj){
    const prev = sessions.filter(s => s.date < sess.date && s.summary && s.summary.cmj).slice(0, 4).map(s => s.summary.cmj);
    if(!cmj || prev.length < 2) return null;
    const base = prev.reduce((a, b) => a + b, 0) / prev.length, pct = (cmj - base) / base * 100;
    return { base, pct, label: pct <= -5 ? 'Posible fatiga: baja el volumen o la intensidad hoy' : pct >= 5 ? 'Por encima de su referencia' : 'Dentro de su variación normal' };
  }
  function renderSummary(S){
    const t = (l, v, s, hl) => v == null ? '' : `<div class="pn-kpi${hl ? ' hl' : ''}"><span>${l}</span><b>${v}</b><em>${s || ''}</em></div>`;
    const rd = readiness(S.cmj);
    $('#jl-summary').innerHTML = [
      t('CMJ', S.cmj != null ? `${nf1(S.cmj)} <small>cm</small>` : null, rd ? `${rd.pct >= 0 ? '+' : ''}${nf1(rd.pct)} % vs. su media (${nf1(rd.base)} cm)` : S.power ? `Potencia estimada ${S.power} W (${nf1(S.power / sess.bodyKg)} W/kg)` : '', true),
      t('SJ', S.sj != null ? `${nf1(S.sj)} <small>cm</small>` : null, S.eur ? `CMJ/SJ ${nf2(S.eur)} · ${S.eur < 1.05 ? 'aprovecha poco el contramovimiento' : S.eur > 1.2 ? 'muy dependiente del rebote' : 'uso normal del contramovimiento'}` : ''),
      t('CMJ con brazos', S.abk != null ? `${nf1(S.abk)} <small>cm</small>` : null, S.arms != null ? `Aporte de los brazos ${nf1(S.arms)} %` : ''),
      t('RSI modificado', S.rsiMod != null ? nf2(S.rsiMod) : null, 'altura / tiempo hasta el despegue'),
      t('Asimetría', S.asym != null ? `${nf1(S.asym)} <small>%</small>` : null, S.asym != null ? `Der. ${nf1(S.right)} · Izq. ${nf1(S.left)} cm · ${S.asym > 15 ? 'alta: trabaja la pierna débil' : S.asym > 10 ? 'moderada: vigílala' : 'normal (< 10 %)'}` : ''),
      t('Drop jump · RSI', S.dj ? nf2(S.dj.rsi) : null, S.dj ? `${J.rsiLabel(S.dj.rsi)} (orientativo) · cajón ${S.dj.boxCm} cm · ${nf1(S.dj.heightCm)} cm en ${S.dj.contactMs} ms` : ''),
      t('10/5 · RSI', S.rj ? nf2(S.rj.rsi) : null, S.rj ? `media de los 5 mejores · contacto ${S.rj.contactMs} ms` : ''),
      t('Salto horizontal', S.broad != null ? `${nf1(S.broad)} <small>cm</small>` : null, ''),
    ].join('') || '<p class="muted small">Añade intentos para ver los resultados.</p>';
    $('#jl-flags').innerHTML = rd && rd.pct <= -5 ? `<p class="td-flag">${esc(rd.label)}.</p>` : '';
    renderFv(S.fv);
  }
  function renderFv(fv){
    const box = $('#jl-fv');
    if(!fv){ box.innerHTML = sess.attempts.some(a => a.test === 'fv') ? '<p class="muted small">Perfil F-V: añade saltos con al menos 2 cargas (incluido 0 kg o el SJ/CMJ sin carga).</p>' : ''; return; }
    if(fv.error){ box.innerHTML = `<div class="jl-fvbox"><h4>Perfil fuerza-velocidad</h4><p class="td-flag">${esc(fv.error)}</p></div>`; return; }
    const cat = J.FV_CATS[fv.cat];
    const W = 520, H = 260, m = { l: 44, r: 16, t: 14, b: 36 };
    const aOpt = -fv.sfvOpt, F0o = 2 * Math.sqrt(fv.Pmax * aOpt), V0o = 2 * Math.sqrt(fv.Pmax / aOpt);
    const xMax = Math.ceil(Math.max(fv.V0, V0o) * 2) / 2, yMax = Math.ceil(Math.max(fv.F0, F0o) / 5) * 5;
    const x = v => m.l + (W - m.l - m.r) * v / xMax, y = f => m.t + (H - m.t - m.b) * (1 - f / yMax);
    const xt = [], yt = []; for(let v = 0; v <= xMax + 1e-9; v += xMax > 4 ? 1 : 0.5) xt.push(v); for(let f = 0; f <= yMax; f += yMax > 40 ? 10 : 5) yt.push(f);
    box.innerHTML = `<div class="jl-fvbox"><div class="row-between"><h4>Perfil fuerza-velocidad <span class="muted small">(${sess.fvJump.toUpperCase()}, Samozino)</span></h4>
      <span class="pn-legend"><span><i style="border-color:var(--s1)"></i>Actual</span><span><i style="border-color:var(--s2);border-top-style:dashed"></i>Óptimo (misma potencia)</span></span></div>
      <div class="pn-kpis">
        <div class="pn-kpi hl"><span>Perfil</span><b style="font-size:20px">${esc(cat.label)}</b><em>${fv.ratio} % del óptimo · desequilibrio ${fv.fvimb} %</em></div>
        <div class="pn-kpi"><span>F0</span><b>${nf1(fv.F0)} <small>N/kg</small></b><em>fuerza máxima teórica</em></div>
        <div class="pn-kpi"><span>V0</span><b>${nf2(fv.V0)} <small>m/s</small></b><em>velocidad máxima teórica</em></div>
        <div class="pn-kpi"><span>Pmax</span><b>${nf1(fv.Pmax)} <small>W/kg</small></b><em>Sfv ${nf2(fv.sfv)} · óptima ${nf2(fv.sfvOpt)}</em></div>
      </div>
      <div class="pn-chart jl-fvchart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Perfil fuerza-velocidad: F0 ${nf1(fv.F0)} N/kg, V0 ${nf2(fv.V0)} m/s">
        ${yt.map(f => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(f)}" y2="${y(f)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${y(f) + 4}" text-anchor="end">${f}</text>`).join('')}
        ${xt.map(v => `<text x="${x(v)}" y="${H - m.b + 16}" text-anchor="middle">${nf1(v)}</text>`).join('')}
        <text x="${(W + m.l) / 2}" y="${H - 4}" text-anchor="middle">Velocidad (m/s)</text>
        <text x="12" y="${(H - m.b + m.t) / 2}" text-anchor="middle" transform="rotate(-90 12 ${(H - m.b + m.t) / 2})">Fuerza (N/kg)</text>
        <line x1="${x(0)}" y1="${y(F0o)}" x2="${x(V0o)}" y2="${y(0)}" stroke="var(--s2)" stroke-width="2" stroke-dasharray="7 5"/>
        <line x1="${x(0)}" y1="${y(fv.F0)}" x2="${x(fv.V0)}" y2="${y(0)}" stroke="var(--s1)" stroke-width="2.5"/>
        ${fv.points.map(p => `<circle cx="${x(p.v)}" cy="${y(p.F)}" r="5" fill="var(--s1)" stroke="#fff" stroke-width="2"><title>${p.loadKg || 0} kg: ${nf1(p.heightCm)} cm · ${nf1(p.F)} N/kg · ${nf2(p.v)} m/s</title></circle>`).join('')}
      </svg></div>
      <p><b>Qué entrenar:</b> ${esc(cat.tip)}</p>
      <p class="muted small">Con un perfil óptimo y la misma potencia saltaría ~${nf1(fv.hOptCm)} cm (modelo: ${nf1(fv.hActCm)} cm). Ajuste R² ${nf2(fv.r2)}.</p>
      ${fv.warn.map(w => `<p class="td-flag">${esc(w)}</p>`).join('')}
      <details class="pn-table"><summary>Ver como tabla</summary><table class="td-table"><thead><tr><th>Carga</th><th>Altura</th><th>Fuerza</th><th>Velocidad</th></tr></thead><tbody>
        ${fv.points.map(p => `<tr><td>${p.loadKg || 0} kg${p.fromBase ? ' (sin carga)' : ''}</td><td>${nf1(p.heightCm)} cm</td><td>${nf1(p.F)} N/kg</td><td>${nf2(p.v)} m/s</td></tr>`).join('')}</tbody></table></details></div>`;
  }

  // ---------- Historial ----------
  function renderHistory(){
    const rows = sessions.filter(s => s.summary);
    if(!rows.length){ $('#jl-hist').innerHTML = '<p class="muted small">Sin sesiones guardadas todavía.</p>'; $('#jl-chart').innerHTML = ''; return; }
    const S = s => s.summary;
    $('#jl-hist').innerHTML = `<table class="td-table"><thead><tr><th>Fecha</th><th>CMJ</th><th>SJ</th><th>CMJ brazos</th><th>Asimetría</th><th>RSI DJ</th><th>RSI 10/5</th><th>Horizontal</th><th>Perfil F-V</th></tr></thead><tbody>
      ${rows.map(s => `<tr data-date="${esc(s.date)}"><td><b>${esc(s.date)}</b></td><td>${nf1(S(s).cmj)}</td><td>${nf1(S(s).sj)}</td><td>${nf1(S(s).abk)}</td><td>${S(s).asym != null ? nf1(S(s).asym) + ' %' : '—'}</td>
        <td>${S(s).djRsi != null ? nf2(S(s).djRsi) : '—'}</td><td>${S(s).rjRsi != null ? nf2(S(s).rjRsi) : '—'}</td><td>${nf1(S(s).broad)}</td><td>${S(s).fv ? esc(J.FV_CATS[S(s).fv.cat].label) + ` (${S(s).fv.ratio} %)` : '—'}</td></tr>`).join('')}</tbody></table>
      <p class="td-hint">Pulsa una fila para abrir la sesión. Alturas en cm.</p>`;
    $$('#jl-hist tr[data-date]').forEach(tr => tr.onclick = () => loadSess(sessions.find(s => s.date === tr.dataset.date)));
    // Evolución del CMJ con su referencia (media de las sesiones anteriores)
    const pts = rows.filter(s => S(s).cmj).slice().reverse();
    if(pts.length < 2){ $('#jl-chart').innerHTML = ''; return; }
    const W = 640, H = 200, m = { l: 40, r: 20, t: 16, b: 30 };
    const vals = pts.map(s => S(s).cmj), lo = Math.floor(Math.min(...vals) * 0.9), hi = Math.ceil(Math.max(...vals) * 1.05);
    const x = i => m.l + (W - m.l - m.r) * (pts.length === 1 ? 0.5 : i / (pts.length - 1)), y = v => m.t + (H - m.t - m.b) * (hi - v) / (hi - lo);
    const step = Math.max(1, Math.ceil((hi - lo) / 5));
    const yt = []; for(let v = Math.ceil(lo / step) * step; v <= hi; v += step) yt.push(v);
    $('#jl-chart').innerHTML = `<div class="pn-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución del CMJ">
      ${yt.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
      <path d="${pts.map((s, i) => `${i ? 'L' : 'M'}${x(i)},${y(S(s).cmj)}`).join('')}" fill="none" stroke="var(--s1)" stroke-width="2.5"/>
      ${pts.map((s, i) => { const prev = pts.slice(Math.max(0, i - 4), i).map(q => S(q).cmj); const base = prev.length >= 2 ? prev.reduce((a, b) => a + b, 0) / prev.length : null;
        const low = base && (S(s).cmj - base) / base <= -0.05;
        return `<circle cx="${x(i)}" cy="${y(S(s).cmj)}" r="${low ? 6 : 5}" fill="${low ? '#C4382C' : 'var(--s1)'}" stroke="#fff" stroke-width="2"><title>${s.date}: ${nf1(S(s).cmj)} cm${base ? ` (${nf1((S(s).cmj - base) / base * 100)} % vs. media anterior)` : ''}</title></circle>
          <text x="${x(i)}" y="${H - m.b + 16}" text-anchor="middle">${s.date.slice(5).split('-').reverse().join('/')}</text>`; }).join('')}
    </svg></div><p class="td-hint">CMJ por sesión (cm). En rojo, bajadas de más del 5 % frente a la media de sus sesiones anteriores: posible fatiga.</p>`;
  }

  function renderAll(withTest = true){
    $('#jl-hpo').textContent = hpo() ? `Distancia de empuje (hpo): ${nf2(hpo())} m` : 'Indica pierna estirada y cadera a 90° para calcular el perfil fuerza-velocidad.';
    if(withTest) renderTest();
    const S = renderAttempts(); renderSummary(S); renderHistory();
  }

  // ---------- Guardar ----------
  $('#jl-save').onclick = async () => {
    readBase(); const M = getM(), c = getCur(), msg = $('#jl-msg');
    if(!sess.attempts.length){ msg.textContent = 'No hay intentos que guardar.'; return; }
    const S = J.sessionSummary(sess.attempts, sess.bodyKg, hpo(), sess.fvJump);
    const summary = { cmj: S.cmj ?? null, sj: S.sj ?? null, abk: S.abk ?? null, eur: S.eur, arms: S.arms, asym: S.asym, rsiMod: S.rsiMod ?? null,
      djRsi: S.dj ? S.dj.rsi : null, rjRsi: S.rj ? S.rj.rsi : null, broad: S.broad ?? null, power: S.power,
      fv: S.fv && !S.fv.error ? { F0: S.fv.F0, V0: S.fv.V0, Pmax: S.fv.Pmax, sfv: S.fv.sfv, sfvOpt: S.fv.sfvOpt, fvimb: S.fv.fvimb, ratio: S.fv.ratio, cat: S.fv.cat } : null };
    const doc = JSON.parse(JSON.stringify({ ...sess, hpo: hpo(), summary, updatedAt: Date.now(), coachId: meUid() }));
    msg.textContent = 'Guardando…';
    try{
      await M.setDoc(M.doc(M.db, 'clients_dossier', c.id, 'jumps', sess.date), doc);
      sessions = [doc, ...sessions.filter(s => s.date !== sess.date)].sort((a, b) => b.date.localeCompare(a.date));
      msg.textContent = `Sesión del ${sess.date} guardada.`; renderHistory();
    }catch(err){ msg.textContent = /permission/i.test(err.message) ? 'Sin permiso para guardar: publica las reglas nuevas de Firestore (firebase/firestore.rules).' : err.message; }
  };
  $('#jl-new').onclick = () => loadSess(defaults());
  ['#jl-mass', '#jl-leg', '#jl-squat', '#jl-date'].forEach(s => $(s).addEventListener('input', () => { readBase(); renderAll(false); }));
  root.addEventListener('change', e => { if(e.target.id === 'jl-fvj'){ sess.fvJump = e.target.value; renderAll(false); } });
  $('#jl-tests').addEventListener('click', e => { const b = e.target.closest('[data-test]'); if(!b) return; test = b.dataset.test; renderTest(); });

  return {
    stop: stopLive,
    async open(){
      stopLive();
      const M = getM(), c = getCur();
      sessions = [];
      try{ const snap = await M.getDocs(M.collection(M.db, 'clients_dossier', c.id, 'jumps'));
        sessions = snap.docs.map(d => ({ date: d.id, ...d.data() })).sort((a, b) => b.date.localeCompare(a.date)); }catch{}
      loadSess(sessions[0] && sessions[0].date === todayKey() ? sessions[0] : defaults());
    },
  };
}
