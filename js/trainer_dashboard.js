// Panel del coach · un solo coach (rol 'coach' o 'admin', asignado en la consola de Firebase).
// Expediente del cliente, programa (lo que usa la app del cliente), planes asignados,
// valoración del estado físico y guía de nutrición.
import { FIREBASE_ENABLED, fb } from './firebase.js?v=59';
import { EQUIPMENT_DETAIL, capsFromDetail, buildGuidedPlan, OBJECTIVES, DEFAULT_OBJECTIVE, POPULATIONS,
         TRAIN_GOALS, FINISHERS, GROUPS, getExercise } from './exercises.js?v=59';
import { injuriesToExclude } from './generator.js?v=59';
import * as C from './coach_calc.js?v=59';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const num = id => { const v = parseFloat(String($(id)?.value ?? '').replace(',', '.')); return isFinite(v) ? v : null; };
const show = (id, on = true) => { const el = $(id); if(el) el.hidden = !on; };
const todayKey = () => new Date().toLocaleDateString('sv-SE');
const addDays = (key, n) => { const d = new Date(key + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
const clean = o => JSON.parse(JSON.stringify(o));   // Firestore no admite undefined
const COACH_ROLES = ['coach', 'admin'];

let M = null, meUid = null, clients = [];
let cur = null;      // { id, user, dossier, cp, evals:[], plans:[] }
let draft = null;    // plan generado/en edición { steps, notes, estMin, goal }

// ---------- Arranque y acceso ----------
async function boot(){
  if(!FIREBASE_ENABLED){ ['#td-auth','#td-gate','#td-dash'].forEach(i => show(i, false)); show('#td-disabled'); return; }
  M = await fb();
  M.onAuthStateChanged(M.auth, async user => {
    ['#td-auth','#td-gate','#td-dash'].forEach(i => show(i, false));
    $('#td-logout').hidden = !user;
    if(!user){ show('#td-auth'); return; }
    meUid = user.uid;
    $('#td-me').textContent = user.email || '';
    let prof = null;
    try{ const s = await M.getDoc(M.doc(M.db, 'users', user.uid)); prof = s.exists() ? s.data() : null; }catch{}
    if(!prof || !COACH_ROLES.includes(prof.role)){
      $('#td-gate-msg').textContent = 'Esta es una cuenta de cliente. Entra desde la app de clientes para ver tu programa.';
      show('#td-gate'); return;
    }
    show('#td-dash');
    initStatic();
    loadClients();
  });
}
$('#td-login').onclick = async () => {
  const msg = $('#td-auth-msg'); msg.textContent = 'Entrando…';
  try{ await M.signInWithEmailAndPassword(M.auth, $('#td-email').value.trim(), $('#td-pass').value); msg.textContent = ''; }
  catch(err){ msg.textContent = err.code === 'auth/invalid-credential' ? 'Email o contraseña incorrectos.' : err.message; }
};
$('#td-pass').addEventListener('keydown', e => { if(e.key === 'Enter') $('#td-login').click(); });
const logout = () => M.signOut(M.auth);
$('#td-logout').onclick = logout; $('#td-gate-logout').onclick = logout;

// ---------- Opciones fijas ----------
const opt = (v, l, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(l)}</option>`;
const EQUIP = EQUIPMENT_DETAIL.filter(e => e.id !== 'bodyweight');
const EQUIP_PRESETS = {
  none:  ['yoga_mat'],
  home:  ['yoga_mat','dumbbells','bands'],
  condo: ['yoga_mat','dumbbells','bench','multigym','cable_station','treadmill','bike'],
  full:  ['yoga_mat','dumbbells','kettlebell','bands','bench','squat_rack','barbell','plates','pullup_bar','multigym','cable_station','smith','leg_press','treadmill','bike','rower'],
};
const LIKES = [
  ['fuerza','Fuerza / pesas'], ['funcional','Entrenamiento funcional'], ['crossfit','Crossfitness / WOD'],
  ['hiit','HIIT / Tabata'], ['cardio','Cardio en máquinas'], ['ciclismo','Indoor cycling'],
  ['movilidad','Movilidad / pilates'], ['grupal','Clases grupales'], ['deporte','Deportes'], ['aire_libre','Aire libre'],
];
// Bloque final sugerido por gustos (si el objetivo no trae uno)
const LIKE_FINISHER = { crossfit:'amrap', hiit:'tabata', funcional:'emom', cardio:'hiit', ciclismo:'hiit' };
const PHASE_LABEL = { warmup:'Calentamiento', main:'Bloque principal', core:'Core', cond:'Condición física', cooldown:'Vuelta a la calma' };

let staticDone = false;
function initStatic(){
  if(staticDone) return; staticDone = true;
  $('#cp-objective').innerHTML = Object.entries(OBJECTIVES).map(([k, o]) => opt(k, o.label)).join('');
  $('#cp-zone').innerHTML = opt('', 'Según el objetivo') + Object.entries(TRAIN_GOALS).map(([k, g]) => opt(k, g.label)).join('');
  const fin = opt('', 'Ninguno') + Object.entries(FINISHERS).map(([k, f]) => opt(k, f.label)).join('');
  $('#cp-finisher').innerHTML = fin; $('#pl-finisher').innerHTML = fin;
  $('#pl-group').innerHTML = Object.entries(GROUPS).filter(([k]) => k !== 'all').map(([k, g]) => opt(k, g.label)).join('');
  $('#cp-pops').innerHTML = Object.entries(POPULATIONS).map(([k, p]) => `<button type="button" class="chip" data-pop="${k}">${esc(p.label)}</button>`).join('');
  $('#cp-likes').innerHTML = LIKES.map(([k, l]) => `<button type="button" class="chip" data-like="${k}">${esc(l)}</button>`).join('');
  $('#ev-parq').innerHTML = C.PARQ.map((q, i) => `<label><input type="checkbox" data-parq="${i}" /> <span>${esc(q)}</span></label>`).join('');
  $('#nu-formula').innerHTML = Object.entries(C.FORMULAS).map(([k, l]) => opt(k, l)).join('');
  $('#nu-activity').innerHTML = C.ACTIVITY.map(a => opt(a.id, a.label)).join('');
  $('#nu-phase').innerHTML = Object.entries(C.PHASES).map(([k, p]) => opt(k, p.label)).join('');

  $$('#cp-pops [data-pop]').forEach(b => b.onclick = () => { b.classList.toggle('on'); renderPopNotes(); });
  $$('#cp-likes [data-like]').forEach(b => b.onclick = () => b.classList.toggle('on'));
  $('#cp-objective').onchange = () => {
    const o = OBJECTIVES[$('#cp-objective').value];
    $('#cp-objective-info').textContent = o ? o.info : '';
    if(o && o.finisher && !$('#cp-finisher').value) $('#cp-finisher').value = o.finisher;
  };
  $$('[data-cp-preset]').forEach(b => b.onclick = () => {
    const k = b.dataset.cpPreset;
    const ids = k === 'dossier' ? ((cur && cur.dossier && cur.dossier.fisico && cur.dossier.fisico.equipment) || []) : EQUIP_PRESETS[k];
    const weights = k === 'dossier' ? ((cur && cur.dossier && cur.dossier.fisico && cur.dossier.fisico.weights) || {}) : collectEquip().weights;
    renderEquip(ids, weights);
  });
  $$('.td-tabs .tab').forEach(t => t.onclick = () => selectPane(t.dataset.pane));
  $('#td-search').oninput = renderList;
  $$('[data-pane="eval"] input, [data-pane="eval"] textarea').forEach(el => el.addEventListener('input', renderEvalOut));
  $$('[data-pane="nut"] input, [data-pane="nut"] select').forEach(el => el.addEventListener('input', renderNutOut));
  $$('[data-pane="nut"] select').forEach(el => el.addEventListener('change', renderNutOut));
  $('#nu-phase').addEventListener('change', () => { $('#nu-prot').value = C.PHASES[$('#nu-phase').value].prot; renderNutOut(); });
}
function selectPane(p){
  $$('.td-tabs .tab').forEach(t => t.classList.toggle('active', t.dataset.pane === p));
  $$('.td-pane').forEach(el => el.hidden = el.dataset.pane !== p);
}

// ---------- Lista de clientes ----------
async function loadClients(selectId){
  const box = $('#td-list');
  try{
    const snap = await M.getDocs(M.query(M.collection(M.db, 'users'), M.where('role', '==', 'client')));
    clients = snap.docs.map(d => ({ id:d.id, ...d.data() }))
      .sort((a, b) => (a.name || a.email || '').localeCompare(b.name || b.email || '', 'es'));
    renderList();
    if(selectId) openClient(selectId);
  }catch(err){ box.innerHTML = `<p class="muted small">${esc(err.message)}</p>`; }
}
function renderList(){
  const q = ($('#td-search').value || '').toLowerCase().trim();
  const list = clients.filter(c => !q || (c.name || '').toLowerCase().includes(q) || (c.email || '').toLowerCase().includes(q));
  $('#td-count').textContent = clients.length ? `(${clients.length})` : '';
  const box = $('#td-list');
  if(!clients.length){ box.innerHTML = '<p class="muted small">Aún no hay clientes. Pulsa «Añadir cliente».</p>'; return; }
  box.innerHTML = list.map(c => `<button class="td-client${cur && cur.id === c.id ? ' on' : ''}" data-id="${c.id}"><b>${esc(c.name || '(sin nombre)')}</b><span class="sub">${esc(c.email || '')}</span></button>`).join('')
    || '<p class="muted small">Sin resultados.</p>';
  box.querySelectorAll('.td-client').forEach(b => b.onclick = () => openClient(b.dataset.id));
}

// ---------- Ficha del cliente ----------
async function openClient(id){
  const user = clients.find(c => c.id === id) || { id };
  cur = { id, user, dossier:null, cp:{}, evals:[], plans:[] };
  draft = null;
  renderList();
  show('#td-empty', false); show('#td-client');
  $('#td-c-name').textContent = user.name || '(sin nombre)';
  $('#td-c-sub').textContent = user.email || '';
  $('#td-dossier').innerHTML = '<p class="muted">Cargando…</p>';
  try{
    const s = await M.getDoc(M.doc(M.db, 'clients_dossier', id));
    cur.dossier = s.exists() ? s.data() : null;
  }catch(err){ $('#td-dossier').innerHTML = `<p class="muted small">${esc(err.message)}</p>`; }
  cur.cp = (cur.dossier && cur.dossier.coachProfile) || {};
  renderTag(); renderDossier(); fillProgram(); resetPlanTab();
  await Promise.all([loadPlans(), loadEvals()]);
  fillEvalForm(cur.evals[0] || null); fillNutrition();
}
function renderTag(){
  const o = OBJECTIVES[cur.cp.objective];
  $('#td-c-tag').textContent = o ? o.label : 'Sin programa';
}
function tags(arr){ return (arr && arr.length) ? `<div class="td-tags">${arr.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : '<span class="muted small">—</span>'; }
function renderDossier(){
  const d = cur.dossier, box = $('#td-dossier');
  if(!d || !d.fisico){ box.innerHTML = '<p class="muted">El cliente aún no ha completado su cuestionario de alta. Puedes configurar su programa igualmente.</p>'; return; }
  const f = d.fisico || {}, h = d.habitos || {}, e = d.estiloVida || {}, p = d.psicologia || {};
  const eqLabel = id => (EQUIPMENT_DETAIL.find(x => x.id === id) || {}).label || id;
  const w = Object.entries(f.weights || {}).map(([k, v]) => `${eqLabel(k)}: ${v}`).join(' · ') || '—';
  box.innerHTML = `
    <h3>Físico y deportivo</h3>
    <p class="td-field"><b>Equipo:</b></p>${tags((f.equipment || []).map(eqLabel))}
    <p class="td-field"><b>Pesos:</b> ${esc(w)}</p>
    <p class="td-field"><b>Deportes:</b></p>${tags(f.sports)}
    <p class="td-field"><b>Lesiones:</b></p>${tags(f.injuries)}
    <h3>Hábitos</h3>
    <p class="td-field"><b>Alimentación:</b> ${esc(h.diet || '—')}</p>
    <p class="td-field"><b>Sueño:</b> ${esc(h.sleepHours ?? '—')} h · <b>Estrés:</b> ${esc(h.stress || '—')}</p>
    <h3>Estilo de vida</h3>
    <p class="td-field"><b>Trabajo:</b> ${esc(e.workRoutine || '—')} · <b>Horas/semana:</b> ${esc(e.hoursAvailable ?? '—')}</p>
    <h3>Psicología</h3>
    <p class="td-field"><b>Motivación:</b> ${esc(p.motivation || '—')}${p.motivationText ? ' — ' + esc(p.motivationText) : ''}</p>
    <p class="td-field"><b>Barreras:</b> ${esc(p.barriers || '—')}</p>`;
}

// ---------- Programa (coachProfile) ----------
function renderEquip(ids = [], weights = {}){
  const sel = new Set(ids);
  $('#cp-equip').innerHTML = EQUIP.map(it => {
    const on = sel.has(it.id);
    const wi = it.weight ? `<input class="pf-w" data-w="${it.id}" type="text" placeholder="${esc(it.ph || it.wl || 'peso')}" value="${esc(weights[it.id] || '')}" ${on ? '' : 'hidden'} />` : '';
    return `<div class="equip-row"><button type="button" class="chip-check${on ? ' on' : ''}" data-k="${it.id}"><span>${it.ic}</span>${esc(it.label)}</button>${wi}</div>`;
  }).join('');
  $('#cp-equip').querySelectorAll('.chip-check').forEach(b => b.onclick = () => {
    b.classList.toggle('on');
    const wi = $('#cp-equip').querySelector(`[data-w="${b.dataset.k}"]`); if(wi) wi.hidden = !b.classList.contains('on');
  });
}
function collectEquip(){
  const equipment = [], weights = {};
  $('#cp-equip').querySelectorAll('.chip-check.on').forEach(b => {
    equipment.push(b.dataset.k);
    const wi = $('#cp-equip').querySelector(`[data-w="${b.dataset.k}"]`);
    if(wi && wi.value.trim()) weights[b.dataset.k] = wi.value.trim();
  });
  return { equipment, weights };
}
function renderPopNotes(){
  const ids = $$('#cp-pops .chip.on').map(b => b.dataset.pop);
  $('#cp-pop-notes').innerHTML = ids.map(id => `<p class="td-flag"><b>${esc(POPULATIONS[id].label)}:</b> ${esc(POPULATIONS[id].note)}</p>`).join('');
}
function fillProgram(){
  const cp = cur.cp, d = cur.dossier || {}, f = d.fisico || {}, ps = d.psicologia || {};
  const guessObj = { salud:'salud', estetica:'estetica', rendimiento:'rendimiento' }[ps.motivation] || DEFAULT_OBJECTIVE;
  $('#cp-objective').value = cp.objective || guessObj;
  $('#cp-objective-info').textContent = (OBJECTIVES[$('#cp-objective').value] || {}).info || '';
  $('#cp-zone').value = cp.zone || '';
  $('#cp-level').value = cp.level || 'intermedio';
  $('#cp-finisher').value = cp.finisher ?? (OBJECTIVES[$('#cp-objective').value] || {}).finisher ?? '';
  $('#cp-age').value = cp.age ?? '';
  $('#cp-sex').value = cp.sex || '';
  $('#cp-days').value = String(cp.daysPerWeek || 3);
  $('#cp-minutes').value = String(cp.minutes || 45);
  $$('#cp-pops [data-pop]').forEach(b => b.classList.toggle('on', (cp.populations || []).includes(b.dataset.pop)));
  renderPopNotes();
  $('#cp-injuries').value = (cp.injuries || f.injuries || []).join(', ');
  renderEquip(cp.equipment || f.equipment || [], cp.equipWeights || f.weights || {});
  $$('#cp-likes [data-like]').forEach(b => b.classList.toggle('on', (cp.likes || []).includes(b.dataset.like)));
  $('#cp-likes-text').value = cp.likesText || (f.sports || []).join(', ');
  $('#cp-notes').value = cp.notes || '';
  $('#cp-msg').textContent = cp.updatedAt ? `Última actualización: ${new Date(cp.updatedAt).toLocaleString('es')}` : 'Programa sin guardar todavía.';
}
function readProgram(){
  const eq = collectEquip();
  const likes = $$('#cp-likes .chip.on').map(b => b.dataset.like);
  let finisher = $('#cp-finisher').value;
  return {
    objective: $('#cp-objective').value, zone: $('#cp-zone').value, level: $('#cp-level').value,
    finisher, age: num('#cp-age'), sex: $('#cp-sex').value,
    daysPerWeek: +$('#cp-days').value, minutes: +$('#cp-minutes').value,
    populations: $$('#cp-pops .chip.on').map(b => b.dataset.pop),
    injuries: $('#cp-injuries').value.split(',').map(s => s.trim()).filter(Boolean),
    equipment: eq.equipment, equipWeights: eq.weights,
    likes, likesText: $('#cp-likes-text').value.trim(), notes: $('#cp-notes').value.trim(),
  };
}
async function saveCoachProfile(patch, msgEl){
  const cp = { ...cur.cp, ...patch, updatedAt: Date.now() };
  msgEl.textContent = 'Guardando…';
  try{
    await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id), clean({ uid: cur.id, coachProfile: cp }), { merge: true });
    cur.cp = cp; renderTag();
    msgEl.textContent = 'Guardado. El cliente lo verá la próxima vez que abra la app.';
    return true;
  }catch(err){ msgEl.textContent = err.message; return false; }
}
$('#cp-save').onclick = async () => {
  const p = readProgram();
  // Sin bloque final elegido: sugerencia por gustos
  if(!p.finisher && !$('#cp-finisher').dataset.touched){
    const like = p.likes.find(l => LIKE_FINISHER[l]);
    if(like) p.finisher = LIKE_FINISHER[like];
  }
  if(await saveCoachProfile(p, $('#cp-msg'))) resetPlanTab();
};
$('#cp-finisher').addEventListener('change', e => { e.target.dataset.touched = '1'; });

// ---------- Planes ----------
function resetPlanTab(){
  draft = null;
  const cp = cur.cp;
  $('#pl-minutes').value = String(cp.minutes || 45);
  $('#pl-finisher').value = cp.finisher || '';
  $('#pl-group').value = 'full';
  $('#pl-title').value = '';
  $('#pl-date').value = todayKey();
  $('#pl-preview').innerHTML = ''; $('#pl-notes').innerHTML = ''; $('#pl-msg').textContent = '';
  show('#pl-send-box', false); $('#pl-regen').disabled = true;
}
function generate(){
  const cp = { ...cur.cp, ...readProgram() };   // usa lo que está en pantalla aunque no se haya guardado
  const equip = capsFromDetail(new Set(['bodyweight', ...(cp.equipment || [])]));
  const goal = cp.zone || (OBJECTIVES[cp.objective] || {}).zone || 'progreso';
  const plan = buildGuidedPlan($('#pl-group').value, equip, +$('#pl-minutes').value, {
    goal, level: cp.level, age: cp.age, sex: cp.sex,
    exclude: injuriesToExclude(cp.injuries || []),
    finisher: $('#pl-finisher').value, objective: cp.objective, populations: cp.populations || [],
  });
  draft = { steps: plan.steps.map(s => ({ ...s })), notes: plan.notes || [], estMin: plan.estMin, goal };
  if(!$('#pl-title').value.trim()){
    const o = OBJECTIVES[cp.objective];
    $('#pl-title').value = `Plan de tu coach${o ? ' · ' + o.label : ''}`;
  }
  renderDraft();
  $('#pl-regen').disabled = false;
}
$('#pl-gen').onclick = generate;
$('#pl-regen').onclick = generate;
function stepMeta(s){
  const bits = [];
  if(s.fmt) bits.push(s.fmt.label + (s.fmt.minutes ? ` ${s.fmt.minutes} min` : '') + (s.fmt.rounds ? ` · ${s.fmt.rounds} rondas` : ''));
  if(s.cat) bits.push(s.cat);
  if(s.rir) bits.push('RIR ' + s.rir);
  if(s.fn && !s.fmt) bits.push(s.fn);
  if(s.bilateral) bits.push(s.mode === 'hold' ? '×2 lados' : 'por lado');
  return bits.join(' · ');
}
function renderDraft(){
  const box = $('#pl-preview');
  if(!draft || !draft.steps.length){ box.innerHTML = '<p class="muted small">No hay ejercicios con este equipo y estas restricciones.</p>'; show('#pl-send-box', false); return; }
  $('#pl-notes').innerHTML = (draft.notes || []).map(n => `<p class="td-flag">${esc(n)}</p>`).join('')
    + (draft.estMin ? `<p class="td-hint">Duración estimada: ~${draft.estMin} min · ${draft.steps.length} ejercicios</p>` : '');
  let html = '<div class="td-step-head"><span>Ejercicio</span><span>Series</span><span>Reps / seg</span><span>Desc. (s)</span><span></span></div>', last = '';
  draft.steps.forEach((s, i) => {
    if(s.phase !== last){ html += `<div class="td-phase">${esc(PHASE_LABEL[s.phase] || s.phase)}</div>`; last = s.phase; }
    const hold = s.mode === 'hold';
    html += `<div class="td-step" data-i="${i}">
      <span class="nm">${s.emoji || ''} ${esc(s.name)}<small>${esc(stepMeta(s))}</small></span>
      <input type="number" min="1" max="10" data-k="sets" value="${s.sets || 1}" aria-label="Series" />
      <input type="text" data-k="${hold ? 'secs' : 'reps'}" value="${esc(hold ? s.secs : (s.repsLabel || s.reps))}" aria-label="${hold ? 'Segundos' : 'Repeticiones'}" />
      <input type="number" min="0" max="600" step="5" data-k="rest" value="${s.rest ?? ''}" placeholder="—" aria-label="Descanso" />
      <button class="x" title="Quitar" data-del="${i}">✕</button></div>`;
  });
  box.innerHTML = html;
  box.querySelectorAll('input[data-k]').forEach(inp => inp.onchange = () => {
    const s = draft.steps[+inp.closest('.td-step').dataset.i], k = inp.dataset.k, v = inp.value.trim();
    if(k === 'reps'){ s.repsLabel = v; s.reps = parseInt(v, 10) || s.reps; }
    else if(k === 'rest'){ s.rest = v === '' ? undefined : Math.max(0, +v || 0); }
    else s[k] = Math.max(1, parseInt(v, 10) || 1);
  });
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { draft.steps.splice(+b.dataset.del, 1); renderDraft(); });
  show('#pl-send-box');
}
// Paso → JSON prescrito (lo que lee prescribed.js en la app del cliente)
const serializeStep = s => clean({
  id: s.id, phase: s.phase, mode: s.mode, sets: s.sets,
  reps: s.mode === 'hold' ? undefined : String(s.repsLabel || s.reps),
  secs: s.mode === 'hold' ? s.secs : undefined,
  rest: s.rest, rir: s.rir, cat: s.cat, fn: s.fn, fmt: s.fmt,
});
async function assignPlan(steps, { title, dates, estMin, goal, notes }){
  const msg = $('#pl-msg'); msg.textContent = 'Asignando…';
  try{
    for(const date of dates){
      await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'assigned_plans', date), clean({
        planId: date, date, clientId: cur.id, trainerId: meUid, title: title || 'Plan de tu coach',
        goal: goal || 'progreso', objective: cur.cp.objective, minutes: +$('#pl-minutes').value, estMin,
        steps, notes: notes || [], createdAt: Date.now(),
      }));
    }
    msg.textContent = `Plan asignado: ${dates.join(', ')}.`;
    loadPlans();
  }catch(err){ msg.textContent = err.message; }
}
$('#pl-send').onclick = () => {
  if(!draft || !draft.steps.length) return;
  const base = $('#pl-date').value || todayKey(), n = +$('#pl-repeat').value || 1;
  const dates = Array.from({ length:n }, (_, i) => addDays(base, i * 7));
  assignPlan(draft.steps.map(serializeStep), { title: $('#pl-title').value.trim(), dates, estMin: draft.estMin, goal: draft.goal, notes: draft.notes });
};
async function loadPlans(){
  const box = $('#pl-list');
  try{
    const snap = await M.getDocs(M.collection(M.db, 'clients_dossier', cur.id, 'assigned_plans'));
    cur.plans = snap.docs.map(d => ({ id:d.id, ...d.data() })).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }catch(err){ box.innerHTML = `<p class="muted small">${esc(err.message)}</p>`; return; }
  if(!cur.plans.length){ box.innerHTML = '<p class="muted small">Sin planes asignados. Si no hay plan para un día, la app genera la sesión con su programa.</p>'; return; }
  const today = todayKey();
  box.innerHTML = cur.plans.slice(0, 20).map(p => `<div class="row">
      <span><b>${esc(p.date)}</b>${p.date === today ? ' · <span class="pill">hoy</span>' : p.date < today ? ' <span class="muted small">(pasado)</span>' : ''}<br><span class="muted small">${esc(p.title || '')} · ${(p.steps || []).length} ejercicios</span></span>
      <span><button class="link" data-load="${esc(p.id)}">Editar</button> · <button class="link danger" data-rm="${esc(p.id)}">Eliminar</button></span></div>`).join('');
  box.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
    if(!confirm(`¿Eliminar el plan del ${b.dataset.rm}?`)) return;
    try{ await M.deleteDoc(M.doc(M.db, 'clients_dossier', cur.id, 'assigned_plans', b.dataset.rm)); loadPlans(); }
    catch(err){ $('#pl-msg').textContent = err.message; }
  });
  box.querySelectorAll('[data-load]').forEach(b => b.onclick = () => {
    const p = cur.plans.find(x => x.id === b.dataset.load); if(!p) return;
    const steps = (p.steps || []).map(s => {
      const ex = getExercise(s.id); if(!ex) return null;
      const mode = s.mode || (ex.type === 'hold' ? 'hold' : 'reps');
      return { ...s, ex, name: ex.name, emoji: ex.emoji, bilateral: !!ex.bilateral, mode,
               reps: parseInt(s.reps, 10) || 10, repsLabel: s.reps, secs: s.secs || ex.holdDefault || 40 };
    }).filter(Boolean);
    draft = { steps, notes: p.notes || [], estMin: p.estMin, goal: p.goal };
    $('#pl-title').value = p.title || ''; $('#pl-date').value = p.date; $('#pl-repeat').value = '1';
    renderDraft(); $('#pl-msg').textContent = `Editando el plan del ${p.date}. Asígnalo de nuevo para guardar los cambios.`;
  });
}
$('#td-plan-upload').onclick = () => $('#td-plan-file').click();
$('#td-plan-file').onchange = async ev => { const f = ev.target.files[0]; if(f) $('#td-plan-json').value = await f.text(); };
$('#td-plan-send').onclick = () => {
  let steps;
  try{ steps = JSON.parse($('#td-plan-json').value); if(!Array.isArray(steps)) throw new Error('debe ser un array de pasos'); }
  catch(err){ $('#pl-msg').textContent = 'JSON inválido: ' + err.message; return; }
  const unknown = steps.filter(s => !getExercise(s.id)).map(s => s.id);
  if(unknown.length){ $('#pl-msg').textContent = 'Ejercicios desconocidos: ' + unknown.join(', '); return; }
  assignPlan(steps, { title: $('#pl-title').value.trim() || 'Plan del coach', dates: [$('#pl-date').value || todayKey()] });
};

// ---------- Valoración ----------
const EV_FIELDS = { weightKg:'#ev-weight', heightCm:'#ev-height', waist:'#ev-waist', hip:'#ev-hip', neck:'#ev-neck',
  bodyFatMeasured:'#ev-bf', restHr:'#ev-rhr', sys:'#ev-sys', dia:'#ev-dia', pushups:'#ev-pushups', plank:'#ev-plank',
  chairStand:'#ev-chair', sitReach:'#ev-reach', rmWeight:'#ev-rm-w', rmReps:'#ev-rm-r' };
function readEval(){
  const e = { date: $('#ev-date').value || todayKey(), rmExercise: $('#ev-rm-ex').value.trim(), notes: $('#ev-notes').value.trim(),
              parq: $$('#ev-parq [data-parq]').map(c => c.checked) };
  for(const [k, id] of Object.entries(EV_FIELDS)) e[k] = num(id);
  return e;
}
function evalComputed(e){
  const sex = cur.cp.sex, age = cur.cp.age;
  const bmiV = C.bmi(e.weightKg, e.heightCm);
  const navy = C.navyBodyFat({ sex, heightCm:e.heightCm, waist:e.waist, neck:e.neck, hip:e.hip });
  const bodyFat = e.bodyFatMeasured || navy;
  return { bmi:bmiV, bmiClass:C.bmiClass(bmiV), whr:C.waistHip(e.waist, e.hip, sex), whtr:C.waistHeight(e.waist, e.heightCm),
    bodyFat, bfMethod: e.bodyFatMeasured ? 'medido' : navy ? 'perímetros (Navy)' : '',
    fatKg: bodyFat && e.weightKg ? Math.round(e.weightKg * bodyFat / 10) / 10 : null,
    bp: C.bpClass(e.sys, e.dia), hr: C.hrZones(age, e.restHr), oneRm: C.oneRepMax(e.rmWeight, e.rmReps),
    parq: C.parqResult(e.parq) };
}
function renderEvalOut(){
  if(!cur) return;
  const e = readEval(), k = evalComputed(e);
  const tile = (label, val, sub) => val != null && val !== '' ? `<div><span>${esc(label)}</span><b>${esc(val)}</b>${sub ? `<em>${esc(sub)}</em>` : ''}</div>` : '';
  $('#ev-out').innerHTML =
      tile('IMC', k.bmi, k.bmiClass)
    + tile('Cintura / cadera', k.whr && k.whr.value, k.whr && `riesgo ${k.whr.risk}`)
    + tile('Cintura / talla', k.whtr && k.whtr.value, k.whtr && k.whtr.risk)
    + tile('% grasa', k.bodyFat != null ? k.bodyFat + ' %' : null, k.bfMethod)
    + tile('Masa grasa / magra', k.fatKg != null ? `${k.fatKg} / ${Math.round((e.weightKg - k.fatKg) * 10) / 10} kg` : null)
    + tile('Presión arterial', k.bp && `${e.sys}/${e.dia}`, k.bp && k.bp.label)
    + tile('FC máx. estimada', k.hr && k.hr.max + ' lpm', k.hr && `Z2: ${k.hr.zones[1][1]}-${k.hr.zones[1][2]} lpm (${k.hr.method})`)
    + tile('1RM estimado', k.oneRm != null ? k.oneRm + ' kg' : null, e.rmExercise || 'Epley')
    || '<p class="muted small">Rellena los datos para ver los resultados.</p>';
  const flags = [];
  $('#ev-parq-out').innerHTML = `<p class="${k.parq.clear ? 'td-ok' : 'td-flag'}">${esc(k.parq.label)}</p>`;
  if(k.bp && (k.bp.id === 'crisis' || k.bp.id === 'hta2')) flags.push(`<p class="td-flag"><b>Presión arterial:</b> ${esc(k.bp.label)}.</p>`);
  if(!cur.cp.age || !cur.cp.sex) flags.push('<p class="td-flag">Completa edad y sexo en «Programa» para afinar % de grasa, riesgo y zonas de FC.</p>');
  const sug = C.suggestPopulations({ age:cur.cp.age, sex:cur.cp.sex, bmiValue:k.bmi, bp:k.bp }, cur.cp.populations || []);
  if(sug.length) flags.push(`<p class="td-flag">Sugerencia: considera ${sug.map(s => `<b>${esc(POPULATIONS[s.id].label)}</b> (${esc(s.why)}) <button class="link" data-addpop="${s.id}">añadir al programa</button>`).join(' · ')}</p>`);
  $('#ev-flags').innerHTML = flags.join('');
  $('#ev-flags').querySelectorAll('[data-addpop]').forEach(b => b.onclick = async () => {
    const pops = [...new Set([...(cur.cp.populations || []), b.dataset.addpop])];
    if(await saveCoachProfile({ populations: pops }, $('#ev-msg'))){ fillProgram(); renderEvalOut(); }
  });
}
function fillEvalForm(e){
  $('#ev-date').value = (e && e.date) || todayKey();
  for(const [k, id] of Object.entries(EV_FIELDS)) $(id).value = e && e[k] != null ? e[k] : '';
  $('#ev-rm-ex').value = (e && e.rmExercise) || '';
  $('#ev-notes').value = (e && e.notes) || '';
  $$('#ev-parq [data-parq]').forEach((c, i) => c.checked = !!(e && e.parq && e.parq[i]));
  renderEvalOut();
}
$('#ev-new').onclick = () => {
  const last = cur.evals[0];
  fillEvalForm(null);
  if(last && last.heightCm) $('#ev-height').value = last.heightCm;   // la talla rara vez cambia
  $('#ev-msg').textContent = '';
  renderEvalOut();
};
$('#ev-save').onclick = async () => {
  const e = readEval(), k = evalComputed(e);
  const msg = $('#ev-msg'); msg.textContent = 'Guardando…';
  try{
    await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'evaluations', e.date), clean({
      ...e, computed: { bmi:k.bmi, whr:k.whr && k.whr.value, whtr:k.whtr && k.whtr.value, bodyFat:k.bodyFat,
        bfMethod:k.bfMethod, bp:k.bp && k.bp.id, oneRm:k.oneRm, parqClear:k.parq.clear },
      createdAt: Date.now(), coachId: meUid }));
    msg.textContent = `Valoración del ${e.date} guardada.`;
    await loadEvals(); fillNutrition();
  }catch(err){ msg.textContent = err.message; }
};
async function loadEvals(){
  const box = $('#ev-hist');
  try{
    const snap = await M.getDocs(M.collection(M.db, 'clients_dossier', cur.id, 'evaluations'));
    cur.evals = snap.docs.map(d => ({ id:d.id, ...d.data() })).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }catch(err){ box.innerHTML = `<p class="muted small">${esc(err.message)}</p>`; return; }
  if(!cur.evals.length){ box.innerHTML = '<p class="muted small">Sin valoraciones todavía.</p>'; return; }
  const cols = [ ['Peso', e => e.weightKg, 'kg'], ['IMC', e => e.computed && e.computed.bmi, ''], ['Cintura', e => e.waist, 'cm'],
    ['% grasa', e => e.computed && e.computed.bodyFat, '%'], ['PA', e => e.sys && e.dia ? `${e.sys}/${e.dia}` : null, null],
    ['Flexiones', e => e.pushups, ''], ['Plancha', e => e.plank, 's'], ['Silla 30 s', e => e.chairStand, ''],
    ['1RM', e => e.computed && e.computed.oneRm, 'kg'] ];
  const cell = (e, prev, [, f, u]) => {
    const v = f(e); if(v == null || v === '') return '<td>—</td>';
    const p = prev ? f(prev) : null;
    const d = u !== null && typeof v === 'number' && typeof p === 'number' && v !== p ? ` <span class="muted small">(${v > p ? '+' : ''}${Math.round((v - p) * 10) / 10})</span>` : '';
    return `<td>${esc(v)}${d}</td>`;
  };
  box.innerHTML = `<table class="td-table"><thead><tr><th>Fecha</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>
    ${cur.evals.map((e, i) => `<tr data-id="${esc(e.id)}"><td><b>${esc(e.date)}</b></td>${cols.map(c => cell(e, cur.evals[i + 1], c)).join('')}</tr>`).join('')}
    </tbody></table><p class="td-hint">Pulsa una fila para verla o corregirla. Entre paréntesis, el cambio respecto a la anterior.</p>`;
  box.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = () => fillEvalForm(cur.evals.find(e => e.id === tr.dataset.id)));
}

// ---------- Nutrición ----------
function fillNutrition(){
  const cp = cur.cp, n = cp.nutrition || {}, last = cur.evals[0] || {};
  $('#nu-sex').value = cp.sex || 'F';
  $('#nu-age').value = cp.age ?? '';
  $('#nu-weight').value = last.weightKg ?? n.weightKg ?? '';
  $('#nu-height').value = last.heightCm ?? n.heightCm ?? '';
  $('#nu-bf').value = (last.computed && last.computed.bodyFat) ?? n.bodyFat ?? '';
  const days = cp.daysPerWeek || 3;
  $('#nu-activity').value = n.activity || (days <= 3 ? 'ligero' : days <= 5 ? 'moderado' : 'alto');
  $('#nu-phase').value = n.phase || C.PHASE_BY_OBJECTIVE[cp.objective] || 'mantenimiento';
  $('#nu-formula').value = n.formula || 'mifflin';
  $('#nu-prot').value = n.protPerKg || C.PHASES[$('#nu-phase').value].prot;
  $('#nu-fat').value = n.fatPerKg || 0.8;
  $('#nu-msg').textContent = n.updatedAt ? `Compartida con el cliente el ${new Date(n.updatedAt).toLocaleDateString('es')}.` : '';
  renderNutOut();
}
function readNut(){
  return { sex: $('#nu-sex').value, age: num('#nu-age'), weightKg: num('#nu-weight'), heightCm: num('#nu-height'),
    bodyFat: num('#nu-bf'), formula: $('#nu-formula').value, activity: $('#nu-activity').value, phase: $('#nu-phase').value,
    protPerKg: num('#nu-prot'), fatPerKg: num('#nu-fat'), minutes: cur.cp.minutes || 45, populations: cur.cp.populations || [] };
}
function renderNutOut(){
  if(!cur) return;
  const inp = readNut();
  const katchNoBf = inp.formula === 'katch' && !inp.bodyFat;
  const r = C.nutritionPlan(katchNoBf ? { ...inp, formula:'mifflin' } : inp);
  if(!r){ $('#nu-out').innerHTML = '<p class="muted small">Indica edad, peso y talla.</p>'; $('#nu-flags').innerHTML = ''; return null; }
  const t = (l, v, s) => `<div><span>${l}</span><b>${v}</b>${s ? `<em>${s}</em>` : ''}</div>`;
  $('#nu-out').innerHTML = t('TMB', r.bmr + ' kcal', C.FORMULAS[r.formula].split(' (')[0]) + t('Gasto diario (GET)', r.tdee + ' kcal')
    + t('Objetivo', r.kcal + ' kcal', C.PHASES[r.phase].label) + t('Proteína', r.protein + ' g', `${r.pct.protein} % · ${r.protPerKg} g/kg`)
    + t('Carbohidratos', r.carbs + ' g', `${r.pct.carbs} %`) + t('Grasas', r.fat + ' g', `${r.pct.fat} % · ${r.fatPerKg} g/kg`)
    + t('Agua', (r.waterMl / 1000).toFixed(1) + ' L', 'días de entrenamiento');
  const notes = [...r.warnings];
  if(katchNoBf) notes.unshift('Katch-McArdle necesita el % de grasa: se usa Mifflin-St Jeor.');
  if(r.refWeight !== inp.weightKg) notes.push(`Proteína y grasas calculadas sobre un peso de referencia de ${r.refWeight} kg (IMC ≥ 30).`);
  $('#nu-flags').innerHTML = notes.map(w => `<p class="td-flag">${esc(w)}</p>`).join('');
  return r;
}
$('#nu-save').onclick = async () => {
  const r = renderNutOut(); if(!r) return;
  const inp = readNut();
  await saveCoachProfile({ nutrition: clean({ ...r, weightKg: inp.weightKg, heightCm: inp.heightCm, bodyFat: inp.bodyFat, updatedAt: Date.now() }) }, $('#nu-msg'));
};

// ---------- Alta de cliente (cuenta + expediente) sin perder la sesión del coach ----------
function renderNcEquip(){
  const box = $('#nc-equip'); if(!box) return;
  box.innerHTML = EQUIP.map(it => {
    const w = it.weight ? `<input class="pf-w" data-w="${it.id}" type="text" placeholder="${esc(it.ph || it.wl || 'peso')}" hidden />` : '';
    return `<div class="equip-row"><button type="button" class="chip-check" data-k="${it.id}"><span>${it.ic}</span>${esc(it.label)}</button>${w}</div>`;
  }).join('');
  box.querySelectorAll('.chip-check').forEach(b => b.onclick = () => { b.classList.toggle('on');
    const wi = box.querySelector(`[data-w="${b.dataset.k}"]`); if(wi) wi.hidden = !b.classList.contains('on'); });
}
function ncCollectEquip(){
  const box = $('#nc-equip'), equipment = [], weights = {};
  box.querySelectorAll('.chip-check.on').forEach(b => { equipment.push(b.dataset.k);
    const wi = box.querySelector(`[data-w="${b.dataset.k}"]`); if(wi && wi.value.trim()) weights[b.dataset.k] = wi.value.trim(); });
  return { equipment, weights };
}
const ncOpen  = () => { renderNcEquip(); $('#nc-msg').textContent = ''; $('#nc-modal').classList.remove('hidden'); };
const ncClose = () => $('#nc-modal').classList.add('hidden');
$('#td-add-client').addEventListener('click', ncOpen);
$('#nc-close').addEventListener('click', ncClose);
$('#nc-cancel').addEventListener('click', ncClose);
$('#nc-modal').addEventListener('click', e => { if(e.target.id === 'nc-modal') ncClose(); });

$('#nc-save').addEventListener('click', async () => {
  const msg = $('#nc-msg');
  const email = $('#nc-email').value.trim(), pass = $('#nc-pass').value, name = $('#nc-name').value.trim();
  if(!email || pass.length < 6){ msg.textContent = 'Email válido y contraseña de mínimo 6 caracteres.'; return; }
  msg.textContent = 'Creando cliente…';
  // App secundaria: crea la cuenta sin cerrar la sesión del coach.
  const sec = M.initializeApp(M.CONFIG, 'client-alta-' + Date.now());
  const secAuth = M.getAuth(sec), secDb = M.getFirestore(sec);
  try{
    const cred = await M.createUserWithEmailAndPassword(secAuth, email, pass);
    const cid = cred.user.uid;
    await M.setDoc(M.doc(secDb, 'users', cid), { uid:cid, email, name, role:'client', isApproved:true, createdAt:Date.now() });
    const eq = ncCollectEquip();
    await M.setDoc(M.doc(secDb, 'clients_dossier', cid), {
      uid:cid, updatedAt:Date.now(),
      fisico:{ equipment:eq.equipment, weights:eq.weights,
        sports: $('#nc-sports').value.split(',').map(s => s.trim()).filter(Boolean),
        injuries: $('#nc-injuries').value.split(',').map(s => s.trim()).filter(Boolean) },
      habitos:{ diet:$('#nc-diet').value.trim(), sleepHours:+$('#nc-sleep').value || null, stress:$('#nc-stress').value },
      estiloVida:{ workRoutine:$('#nc-work').value, hoursAvailable:+$('#nc-hours').value || null },
      psicologia:{ motivation:$('#nc-motiv').value, motivationText:$('#nc-motiv-text').value.trim(), barriers:$('#nc-barriers').value.trim() },
    });
    await M.signOut(secAuth);
    await M.deleteApp(sec);
    msg.textContent = 'Cliente creado. Ahora configura su programa.';
    ['nc-name','nc-email','nc-pass','nc-sports','nc-injuries','nc-diet','nc-sleep','nc-hours','nc-motiv-text','nc-barriers'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
    setTimeout(async () => { ncClose(); await loadClients(cid); selectPane('prog'); }, 700);
  }catch(err){
    try{ await M.deleteApp(sec); }catch{}
    msg.textContent = err.code === 'auth/email-already-in-use' ? 'Ese email ya tiene cuenta.' : err.message;
  }
});

boot();
