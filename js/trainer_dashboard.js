// Panel del coach · un solo coach (rol 'coach' o 'admin', asignado en la consola de Firebase).
// Expediente del cliente, programa (lo que usa la app del cliente), planes asignados,
// valoración del estado físico y guía de nutrición.
import { FIREBASE_ENABLED, fb } from './firebase.js?v=72';
import { EQUIPMENT_DETAIL, capsFromDetail, buildGuidedPlan, OBJECTIVES, DEFAULT_OBJECTIVE, POPULATIONS,
         TRAIN_GOALS, FINISHERS, GROUPS, getExercise, METHOD_LABEL } from './exercises.js?v=72';
import { injuriesToExclude } from './generator.js?v=72';
import * as C from './coach_calc.js?v=72';
import * as IQ from './intake.js?v=72';
import * as PP from './proposal.js?v=72';
import * as HB from './habits.js?v=72';
import * as MN from './menu.js?v=72';
import * as NV from './nutri_view.js?v=72';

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
let review = null;   // propuesta de programación en revisión (guardada o solo sugerida)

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
const PHASE_LABEL = { warmup:'Calentamiento · movilidad y activación', main:'Bloque principal', core:'Core', cond:'Cardio final (WOD o continuo)', cooldown:'Vuelta a la calma' };
// Métodos del catálogo que se muestran junto a cada ejercicio (fuerza se da por hecho)
const methodTags = ex => ((ex && ex.methods) || []).filter(m => m === 'funcional' || m === 'wod').map(m => METHOD_LABEL[m]);

let staticDone = false;
function initStatic(){
  if(staticDone) return; staticDone = true;
  $('#cp-objective').innerHTML = Object.entries(OBJECTIVES).map(([k, o]) => opt(k, o.label)).join('');
  $('#cp-zone').innerHTML = opt('', 'Según el objetivo') + Object.entries(TRAIN_GOALS).map(([k, g]) => opt(k, g.label)).join('');
  const fin = opt('', 'Sin WOD (cardio continuo si hay máquina)') + Object.entries(FINISHERS).map(([k, f]) => opt(k, f.label)).join('');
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
  $$('.td-tabs .tab').forEach(t => t.onclick = () => { selectPane(t.dataset.pane); if(t.dataset.pane === 'plan') ensureSuggestion(); if(t.dataset.pane === 'pn' && cur) renderNutOut(); });
  let rzT; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if(cur && !$('[data-pane="pn"].td-pane').hidden) renderNutOut(); }, 150); });
  $('#pp-days').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="chip" data-wd="${d}">${PP.WEEKDAY[d]}</button>`).join('');
  $$('#pp-days [data-wd]').forEach(b => b.onclick = () => b.classList.toggle('on'));
  $('#td-search').oninput = renderList;
  $$('[data-pane="eval"] input, [data-pane="eval"] textarea').forEach(el => el.addEventListener('input', renderEvalOut));
  $$('[data-pane="nut"] input, [data-pane="nut"] select').forEach(el => el.addEventListener('input', renderNutOut));
  $$('[data-pane="nut"] select').forEach(el => el.addEventListener('change', renderNutOut));
  $('#nu-phase').addEventListener('change', () => { $('#nu-prot').value = C.PHASES[$('#nu-phase').value].prot; nuAdj = null; renderNutOut(); });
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
    loadOverview();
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
  cur = { id, user, dossier:null, cp:{}, intake:{}, evals:[], plans:[], proposals:[], habits:{}, feedback:[] };
  hgDay = null;
  draft = null; review = null;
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
  cur.intake = IQ.fromLegacy(cur.dossier || {});
  renderDossier(); fillProgram(); resetPlanTab();
  await Promise.all([loadPlans(), loadEvals(), loadProposals(), loadHabitsCoach(), loadFeedback()]);
  renderTag(); renderHabitsCoach();   // con los planes ya cargados (días programados)
  fillEvalForm(cur.evals[0] || null); fillNutrition();
  if(!$('[data-pane="plan"].td-pane').hidden) ensureSuggestion();
}
function renderTag(){
  const o = OBJECTIVES[cur.cp.objective];
  const pending = (cur.proposals || []).some(p => p.status === 'pendiente');
  $('#td-c-tag').textContent = pending ? 'Propuesta por revisar' : o ? o.label : 'Sin programa';
}
function tags(arr){ return (arr && arr.length) ? `<div class="td-tags">${arr.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : '<span class="muted small">—</span>'; }
function renderDossier(){
  const d = cur.dossier || {}, box = $('#td-dossier');
  const pct = IQ.completion(cur.intake);
  const st = d.intakeStatus === 'completo' ? 'Completo' : pct ? `En progreso · ${pct} %` : 'Sin responder';
  $('#td-iq-status').textContent = st + (d.privacyAcceptedAt ? ` · privacidad aceptada ${new Date(d.privacyAcceptedAt).toLocaleDateString('es')}` : '');
  if(!pct){ box.innerHTML = '<p class="muted">El cliente aún no ha respondido su cuestionario. Puede hacerlo desde su app, o puedes rellenarlo tú en la entrevista con «Editar cuestionario».</p>'; return; }
  box.innerHTML = `<h3 style="margin-top:6px">Claves para programar</h3>${IQ.keysHTML(cur.intake)}
    <h3 style="margin-top:18px">Respuestas completas</h3>${IQ.answersHTML(cur.intake)}`;
}

// ---------- Editor del cuestionario (el coach lo rellena o corrige) ----------
function openIntakeEditor(){
  $('#iq-name').textContent = cur.user.name || cur.user.email || '';
  $('#iq-editor').innerHTML = IQ.INTAKE.map(sec => `<h3>${esc(sec.title)}</h3>${IQ.sectionHTML(sec, cur.intake)}`).join('');
  $('#iq-msg').textContent = '';
  $('#iq-modal').classList.remove('hidden');
}
function readIntakeEditor(){
  const out = {};
  for(const sec of IQ.INTAKE) out[sec.id] = IQ.readSection(sec, $('#iq-editor'));
  return out;
}
IQ.bind($('#iq-editor'), () => IQ.refreshVisibility($('#iq-editor'), readIntakeEditor()));
$('#td-iq-edit').onclick = openIntakeEditor;
const iqClose = () => $('#iq-modal').classList.add('hidden');
$('#iq-close').onclick = iqClose; $('#iq-cancel').onclick = iqClose;
$('#iq-save').onclick = async () => {
  const intake = readIntakeEditor();
  const status = intake.cierre?.consent ? 'completo' : ((cur.dossier || {}).intakeStatus || 'en_progreso');
  const data = { uid: cur.id, intake, intakeStatus: status, intakeUpdatedAt: Date.now(), intakeEditedByCoachAt: Date.now(), ...IQ.legacyMirror(intake) };
  $('#iq-msg').textContent = 'Guardando…';
  try{
    await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id), data, { mergeFields: Object.keys(data) });
    cur.dossier = { ...(cur.dossier || {}), ...data }; cur.intake = intake;
    renderDossier();
    if(!cur.cp.updatedAt) fillProgram();          // programa aún sin guardar: vuelve a prellenarlo
    iqClose();
  }catch(err){ $('#iq-msg').textContent = err.message; }
};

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
  const saved = !!cur.cp.updatedAt;
  const dv = IQ.derive(cur.intake);
  // Programa sin guardar: se prellena con lo que dijo el cliente en su cuestionario
  const cp = saved ? cur.cp : { ...cur.cp, ...Object.fromEntries(Object.entries({
    objective: dv.objective, level: dv.level, age: dv.age, sex: dv.sex, daysPerWeek: dv.daysPerWeek, minutes: dv.minutes,
    populations: dv.populations, injuries: dv.injuries, equipment: dv.equipment.length ? dv.equipment : null,
    equipWeights: dv.equipment.length ? dv.equipWeights : null, likes: dv.likes, weekdays: dv.weekdays,
  }).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length))) };
  const d = cur.dossier || {}, f = d.fisico || {}, ps = d.psicologia || {};
  const guessObj = { salud:'salud', estetica:'estetica', rendimiento:'rendimiento' }[ps.motivation] || DEFAULT_OBJECTIVE;
  $('#cp-prefill').innerHTML = !saved && IQ.completion(cur.intake)
    ? '<p class="td-ok">Prellenado con el cuestionario del cliente. Revísalo y guarda el programa.</p>' + dv.flags.map(x => `<p class="td-flag">${esc(x)}</p>`).join('')
    : '';
  $('#cp-free').checked = !!cp.allowFree;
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
    allowFree: $('#cp-free').checked,
    weekdays: cur.cp.weekdays || IQ.derive(cur.intake).weekdays,
  };
}
async function saveCoachProfile(patch, msgEl){
  const cp = { ...cur.cp, ...patch, updatedAt: Date.now() };
  msgEl.textContent = 'Guardando…';
  try{
    await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id), clean({ uid: cur.id, coachProfile: cp }), { mergeFields: ['uid', 'coachProfile'] });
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
  if(await saveCoachProfile(p, $('#cp-msg'))){
    resetPlanTab();
    if(review && review.status === 'sugerida') review = null;     // la sugerencia se rehace con el programa nuevo
  }
};
$('#cp-to-prop').onclick = () => { selectPane('plan'); ensureSuggestion(); };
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
  if(s.phase === 'main') bits.push(...methodTags(s.ex || getExercise(s.id)));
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
        steps, notes: notes || [], status: 'publicado', createdAt: Date.now(),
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
  if(!cur.plans.length){ box.innerHTML = '<p class="muted small">Aún no hay sesiones publicadas. El cliente solo ve lo que apruebas aquí' + (cur.cp.allowFree ? ' (y puede generar sesiones libres porque las tienes habilitadas).' : '.') + '</p>'; return; }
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

// ---------- Propuesta de programación: sugerir → revisar → aprobar y publicar ----------
const fmtDay = k => { const d = new Date(k + 'T12:00:00'); return d.toLocaleDateString('es', { weekday:'short', day:'numeric', month:'short' }); };
const STATUS_LABEL = { sugerida:'Sugerida · sin guardar', pendiente:'Pendiente de aprobación', aprobada:'Aprobada y publicada', descartada:'Descartada' };
function effectiveProgram(){
  const dv = IQ.derive(cur.intake);
  return { level: dv.level, age: dv.age, sex: dv.sex, objective: dv.objective || DEFAULT_OBJECTIVE, daysPerWeek: dv.daysPerWeek || 3,
    minutes: dv.minutes || 45, populations: dv.populations, equipment: dv.equipment, weekdays: dv.weekdays, ...cur.cp };
}
function setPropControls(p){
  $('#pp-start').value = p ? p.start : PP.nextMonday();
  $('#pp-weeks').value = String(p ? p.weeks : 4);
  const cp = effectiveProgram();
  const days = p ? p.weekdays : PP.pickWeekdays(Math.min(6, Math.max(1, +cp.daysPerWeek || 3)), cp.weekdays || []);
  $$('#pp-days [data-wd]').forEach(b => b.classList.toggle('on', days.includes(+b.dataset.wd)));
}
function buildFromControls(){
  const cp = effectiveProgram();
  const weekdays = $$('#pp-days .chip.on').map(b => +b.dataset.wd);
  if(!weekdays.length){ $('#pp-msg').textContent = 'Elige al menos un día.'; return null; }
  return PP.buildProposal(cp, { start: $('#pp-start').value || PP.nextMonday(), weeks: +$('#pp-weeks').value,
    weekdays, exclude: injuriesToExclude(cp.injuries || []) });
}
// Al abrir Programación: muestra la propuesta pendiente o genera una sugerencia sin guardar
function ensureSuggestion(){
  if(!cur) return;
  if(review){ renderReview(); return; }
  const pending = (cur.proposals || []).find(p => p.status === 'pendiente');
  if(pending){ review = structuredClone(pending); setPropControls(review); renderReview(); return; }
  setPropControls(null);
  review = buildFromControls();
  if(review) renderReview();
  $('#pp-msg').textContent = cur.cp.updatedAt ? 'Sugerencia generada con su programa. Revísala, ajústala y apruébala.'
    : 'Sugerencia generada con el cuestionario. Te conviene guardar antes el programa en la pestaña «Programa».';
}
$('#pp-gen').onclick = () => {
  if(review && review.status === 'pendiente' && !confirm('Ya hay una propuesta pendiente. ¿Generar una nueva sugerencia (la pendiente se conserva)?')) return;
  const p = buildFromControls(); if(!p) return;
  review = p; renderReview(); $('#pp-msg').textContent = 'Nueva sugerencia generada (aún sin guardar).';
};
function sessionStepsHTML(s, si){
  let html = '<div class="td-step-head"><span>Ejercicio</span><span>Series</span><span>Reps / seg</span><span>Desc. (s)</span><span></span></div>', last = '';
  s.steps.forEach((st, k) => {
    const ex = getExercise(st.id) || { name: st.id, emoji: '' };
    if(st.phase !== last){ html += `<div class="td-phase">${esc(PHASE_LABEL[st.phase] || st.phase)}</div>`; last = st.phase; }
    const hold = st.mode === 'hold';
    const meta = [st.fmt && st.fmt.label, st.cat, st.rir && 'RIR ' + st.rir, !st.fmt && st.fn, ...(st.phase === 'main' ? methodTags(ex) : [])].filter(Boolean).join(' · ');
    html += `<div class="td-step" data-s="${si}" data-k="${k}">
      <span class="nm">${ex.emoji || ''} ${esc(ex.name)}<small>${esc(meta)}</small></span>
      <input type="number" min="1" max="10" data-f="sets" value="${st.sets || 1}" aria-label="Series" />
      <input type="text" data-f="${hold ? 'secs' : 'reps'}" value="${esc(hold ? st.secs : st.reps)}" aria-label="${hold ? 'Segundos' : 'Repeticiones'}" />
      <input type="number" min="0" max="600" step="5" data-f="rest" value="${st.rest ?? ''}" placeholder="—" aria-label="Descanso" />
      <button class="x" title="Quitar" data-del="${si}:${k}">✕</button></div>`;
  });
  return html;
}
function renderReview(){
  const p = review, box = $('#pp-weeks-box');
  show('#pp-review', !!p);
  if(!p){ return; }
  $('#pp-title').value = p.title || '';
  $('#pp-status').textContent = STATUS_LABEL[p.status] || p.status;
  const ro = p.status === 'aprobada' || p.status === 'descartada';
  const dates = p.sessions.map(s => s.date).sort();
  $('#pp-summary').textContent = p.sessions.length
    ? `${p.sessions.length} sesiones · ${p.weekdays.map(d => PP.WEEKDAY[d]).join(', ')} · del ${fmtDay(dates[0])} al ${fmtDay(dates[dates.length - 1])}`
    : 'Sin sesiones.';
  const weeks = [...new Set(p.sessions.map(s => s.week))].sort((a, b) => a - b);
  box.innerHTML = weeks.map(w => {
    const ss = p.sessions.map((s, i) => [s, i]).filter(([s]) => s.week === w);
    return `<details class="td-week" ${w === weeks[0] ? 'open' : ''}><summary>Semana ${w} · ${esc(ss[0][0].phaseLabel)}<small>${ss.length} sesiones</small></summary>
      ${ss.map(([s, i]) => `<details class="td-sess"><summary><b>${esc(fmtDay(s.date))}</b><span>${esc(GROUPS[s.group]?.label || s.group)}</span>
        <span class="muted small">${s.steps.length} ejercicios${s.estMin ? ' · ~' + s.estMin + ' min' : ''}</span></summary>
        <div class="td-sess-body">${(s.notes || []).map(n => `<p class="td-hint">${esc(n)}</p>`).join('')}
          <div class="td-steps">${sessionStepsHTML(s, i)}</div>
          ${ro ? '' : `<div class="td-sess-actions"><button class="link" data-regen="${s.slot}">Regenerar este día en todas las semanas</button><button class="link danger" data-rmsess="${i}">Quitar esta sesión</button></div>`}
        </div></details>`).join('')}</details>`;
  }).join('');
  box.querySelectorAll('input').forEach(inp => { inp.disabled = ro; });
  $('#pp-approve').hidden = ro; $('#pp-save').hidden = ro; $('#pp-discard').hidden = p.status === 'descartada';
  $('#pp-title').disabled = ro;
}
// Edición en línea de la propuesta
$('#pp-weeks-box').addEventListener('change', e => {
  const inp = e.target.closest('input[data-f]'); if(!inp || !review) return;
  const row = inp.closest('.td-step'), st = review.sessions[+row.dataset.s].steps[+row.dataset.k], v = inp.value.trim();
  if(inp.dataset.f === 'reps') st.reps = v || st.reps;
  else if(inp.dataset.f === 'rest'){ if(v === '') delete st.rest; else st.rest = Math.max(0, +v || 0); }
  else st[inp.dataset.f] = Math.max(1, parseInt(v, 10) || 1);
});
$('#pp-weeks-box').addEventListener('click', e => {
  if(!review) return;
  const del = e.target.closest('[data-del]');
  if(del){ const [si, k] = del.dataset.del.split(':').map(Number); review.sessions[si].steps.splice(k, 1); renderReview(); reopen(si); return; }
  const rg = e.target.closest('[data-regen]');
  if(rg){
    const cp = effectiveProgram();
    PP.regenerateSlot(review, +rg.dataset.regen, cp, injuriesToExclude(cp.injuries || []));
    renderReview(); $('#pp-msg').textContent = 'Día regenerado en todas las semanas.'; return;
  }
  const rm = e.target.closest('[data-rmsess]');
  if(rm){ review.sessions.splice(+rm.dataset.rmsess, 1); renderReview(); }
});
function reopen(si){   // mantiene abierta la sesión editada tras re-renderizar
  const el = $(`#pp-weeks-box .td-step[data-s="${si}"]`); if(!el) return;
  el.closest('.td-sess').open = true; el.closest('.td-week').open = true;
}
$('#pp-title').oninput = () => { if(review) review.title = $('#pp-title').value; };

async function saveProposal(status){
  const p = review; p.status = status; p.updatedAt = Date.now();
  if(!p.id) p.id = 'prop-' + Date.now();
  await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'proposals', p.id), clean(p));
  await loadProposals();
}
$('#pp-save').onclick = async () => {
  if(!review) return;
  $('#pp-msg').textContent = 'Guardando…';
  try{ await saveProposal('pendiente'); renderReview(); renderTag(); $('#pp-msg').textContent = 'Borrador guardado. Queda pendiente de tu aprobación.'; }
  catch(err){ $('#pp-msg').textContent = err.message; }
};
$('#pp-approve').onclick = async () => {
  const p = review; if(!p || !p.sessions.length) return;
  const taken = new Set(cur.plans.map(x => x.date));
  const clash = p.sessions.filter(s => taken.has(s.date)).length;
  if(!confirm(`Se publicarán ${p.sessions.length} sesiones en la agenda del cliente.${clash ? `\n${clash} fecha(s) ya tienen sesión publicada y se reemplazarán.` : ''}\n¿Aprobar?`)) return;
  $('#pp-msg').textContent = 'Publicando…';
  try{
    if(!p.id) p.id = 'prop-' + Date.now();
    for(const s of p.sessions){
      await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'assigned_plans', s.date), clean({
        planId: s.date, date: s.date, clientId: cur.id, trainerId: meUid, title: s.title, goal: p.zone || (OBJECTIVES[p.objective] || {}).zone || 'progreso',
        objective: p.objective, minutes: s.minutes, estMin: s.estMin, steps: s.steps, notes: s.notes, week: s.week, phaseLabel: s.phaseLabel,
        proposalId: p.id, status: 'publicado', createdAt: Date.now(),
      }));
    }
    p.approvedAt = Date.now();
    await saveProposal('aprobada');
    await saveCoachProfile({ weekdays: p.weekdays }, $('#cp-msg'));
    await loadPlans(); renderReview(); renderTag();
    $('#pp-msg').textContent = `Aprobada: ${p.sessions.length} sesiones publicadas. El cliente ya las ve en su app.`;
  }catch(err){ $('#pp-msg').textContent = err.message; }
};
$('#pp-discard').onclick = async () => {
  if(!review) return;
  if(review.id && !confirm('¿Descartar esta propuesta?')) return;
  try{
    if(review.id) await saveProposal('descartada');
    review = null; renderReview(); renderTag();
    $('#pp-msg').textContent = 'Propuesta descartada. Pulsa «Generar propuesta» para crear otra.';
  }catch(err){ $('#pp-msg').textContent = err.message; }
};
async function loadProposals(){
  try{
    const snap = await M.getDocs(M.collection(M.db, 'clients_dossier', cur.id, 'proposals'));
    cur.proposals = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }catch{ cur.proposals = []; }
  const box = $('#pp-list');
  box.innerHTML = cur.proposals.length ? '<p class="td-hint" style="margin-top:12px">Propuestas guardadas</p>' + cur.proposals.slice(0, 8).map(p => `<div class="row">
      <span><b>${esc(p.title || 'Propuesta')}</b><br><span class="muted small">${esc(STATUS_LABEL[p.status] || p.status)} · desde ${esc(fmtDay(p.start))} · ${(p.sessions || []).length} sesiones</span></span>
      <button class="link" data-open="${esc(p.id)}">Abrir</button></div>`).join('') : '';
  box.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
    review = structuredClone(cur.proposals.find(x => x.id === b.dataset.open)); setPropControls(review); renderReview();
    $('#pp-msg').textContent = '';
  });
}

// ---------- Hábitos del cliente ----------
let hgRange = 30;
const HG_FIELDS = { steps:'#hg-steps', sleep:'#hg-sleep', water:'#hg-water', mobility:'#hg-mobility', nutrition:'#hg-nutrition', target:'#hg-target' };
const habitGoalsOf = () => HB.defaultGoals(cur.cp, cur.intake);
async function loadHabitsCoach(){
  cur.habits = {};
  try{
    const snap = await M.getDocs(M.query(M.collection(M.db, 'clients_dossier', cur.id, 'habits'), M.where('date', '>=', HB.rangeKeys(30)[0])));
    snap.docs.forEach(d => { cur.habits[d.id] = d.data(); });
  }catch{}
  renderHabitsCoach();
}
function renderHabitsCoach(){
  const g = habitGoalsOf();
  for(const [k, id] of Object.entries(HG_FIELDS)) $(id).value = g[k];
  const sched = new Set(cur.plans.map(p => p.date));
  const S = HB.series(cur.habits, g, hgRange, k => ({ scheduled: sched.has(k), auto: !!cur.habits[k]?.trainedAuto }));
  $('#hg-charts').innerHTML = S.logged ? HB.chartsHTML(S, g, hgRange)
    : '<p class="muted small">El cliente aún no ha registrado hábitos en este periodo. Los registra desde su perfil en la app.</p>';
  $$('#hg-range .chip').forEach(c => c.classList.toggle('on', +c.dataset.r === hgRange));
  $('#hg-insights').innerHTML = S.logged ? HB.insights(S, g).map(i => `<p class="${i.kind}">${esc(i.text)}</p>`).join('') : '';
  if(!hgDay){ const last = S.rows.slice().reverse().find(r => r.pct != null); hgDay = last ? last.date : HB.rangeKeys(1)[0]; }
  renderHgDay();
  // Bienestar y notas: últimos registros, con alertas
  const rows = Object.values(cur.habits).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10)
    .filter(l => ['energy', 'mood', 'stress', 'pain', 'sleepQ', 'weightKg', 'note'].some(k => l[k] != null && l[k] !== ''));
  const flag = l => (l.pain >= 6 || l.stress >= 4 || (l.mood != null && l.mood <= 2) || (l.energy != null && l.energy <= 2));
  const c = v => v == null || v === '' ? '—' : esc(v);
  $('#hg-well').innerHTML = rows.length ? `<table class="td-table"><thead><tr><th>Día</th><th>Energía</th><th>Ánimo</th><th>Estrés</th><th>Dolor</th><th>Sueño</th><th>Peso</th><th>Nota</th></tr></thead><tbody>
    ${rows.map(l => `<tr${flag(l) ? ' class="hg-flag"' : ''}><td><b>${esc(HB.parseKey(l.date).toLocaleDateString('es', { weekday:'short', day:'numeric', month:'short' }))}</b>${flag(l) ? ' <span class="pill">revisar</span>' : ''}</td>
      <td>${c(l.energy)}</td><td>${c(l.mood)}</td><td>${c(l.stress)}</td><td>${c(l.pain)}</td><td>${c(l.sleepQ)}</td><td>${l.weightKg ? esc(l.weightKg) + ' kg' : '—'}</td>
      <td style="white-space:normal;min-width:160px">${c(l.note)}</td></tr>`).join('')}</tbody></table>
    <p class="td-hint">Escalas 1-5 (dolor 0-10). «Revisar»: dolor ≥ 6, estrés ≥ 4, o ánimo o energía ≤ 2.</p>`
    : '<p class="muted small">Sin registros de bienestar todavía.</p>';
}
let hgDay = null, hgKind = 'dia';
function renderHgDay(){
  if(!cur) return;
  const g = habitGoalsOf(), sched = new Set(cur.plans.map(p => p.date));
  $('#hg-day').innerHTML = HB.dayDetailHTML(hgDay, cur.habits[hgDay], g, { scheduled: sched.has(hgDay), auto: !!cur.habits[hgDay]?.trainedAuto });
  $$('#hg-charts [data-date]').forEach(el => el.classList.toggle('sel', el.dataset.date === hgDay));
  $('#hg-fb-text').placeholder = hgKind === 'dia'
    ? `Feedback para el ${HB.parseKey(hgDay).toLocaleDateString('es', { weekday:'long', day:'numeric' })}: reconoce lo que va bien y propone un ajuste concreto.`
    : 'Resumen de la semana: lo que mejoró, lo que toca reforzar y el foco de la próxima semana.';
}
$('#hg-charts').addEventListener('click', e => { const el = e.target.closest('[data-date]'); if(!el) return; hgDay = el.dataset.date; renderHgDay(); });
$('#hg-charts').addEventListener('keydown', e => { if(e.key !== 'Enter') return; const el = e.target.closest('[data-date]'); if(el){ hgDay = el.dataset.date; renderHgDay(); } });
$('#hg-fb-kind').addEventListener('click', e => { const c = e.target.closest('[data-k]'); if(!c) return; hgKind = c.dataset.k;
  $$('#hg-fb-kind .chip').forEach(x => x.classList.toggle('on', x === c)); renderHgDay(); });
async function loadFeedback(){
  cur.feedback = [];
  try{
    const snap = await M.getDocs(M.collection(M.db, 'clients_dossier', cur.id, 'feedback'));
    cur.feedback = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }catch{}
  renderFeedbackList();
}
function renderFeedbackList(){
  $('#hg-fb-list').innerHTML = cur.feedback.length ? cur.feedback.slice(0, 15).map(f => `<div class="row"><div>
      <b>${f.kind === 'semana' ? 'Resumen de la semana' : 'Día ' + esc(HB.parseKey(f.date).toLocaleDateString('es', { weekday:'short', day:'numeric', month:'short' }))}</b>
      <span class="muted small"> · ${esc(new Date(f.createdAt).toLocaleDateString('es'))}</span><p>${esc(f.text)}</p></div>
      <span class="muted small">${f.readAt ? 'Visto' : 'Sin leer'}</span></div>`).join('')
    : '<p class="muted small">Aún no has enviado feedback a este cliente.</p>';
}
$('#hg-fb-send').onclick = async () => {
  const text = $('#hg-fb-text').value.trim(); if(!text || !cur) return;
  const f = { kind: hgKind, date: hgKind === 'dia' ? hgDay : HB.rangeKeys(1)[0], text, createdAt: Date.now(), coachId: meUid };
  const id = 'fb-' + Date.now();
  $('#hg-fb-msg').textContent = 'Enviando…';
  try{
    await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'feedback', id), f);
    cur.feedback.unshift({ id, ...f }); renderFeedbackList();
    $('#hg-fb-text').value = ''; $('#hg-fb-msg').textContent = 'Enviado. El cliente lo verá en su app.';
  }catch(err){ $('#hg-fb-msg').textContent = err.message; }
};

// ---------- Vista general: seguimiento de todos los clientes ----------
async function loadOverview(){
  const box = $('#td-overview'); if(!box) return;
  if(!clients.length){ box.innerHTML = '<p class="muted small">Aún no hay clientes.</p>'; return; }
  const start = HB.rangeKeys(7)[0];
  const data = await Promise.all(clients.map(async c => {
    const habits = {}, plans = new Set(); let fb = [];
    try{
      const [h, p, f] = await Promise.all([
        M.getDocs(M.query(M.collection(M.db, 'clients_dossier', c.id, 'habits'), M.where('date', '>=', HB.rangeKeys(30)[0]))),
        M.getDocs(M.query(M.collection(M.db, 'clients_dossier', c.id, 'assigned_plans'), M.where('date', '>=', start))),
        M.getDocs(M.collection(M.db, 'clients_dossier', c.id, 'feedback')),
      ]);
      h.docs.forEach(d => { habits[d.id] = d.data(); }); p.docs.forEach(d => plans.add(d.data().date || d.id)); fb = f.docs.map(d => d.data());
    }catch{}
    let goals = HB.defaultGoals();
    try{ const d = await M.getDoc(M.doc(M.db, 'clients_dossier', c.id)); if(d.exists()) goals = HB.defaultGoals(d.data().coachProfile || {}, d.data().intake || {}); }catch{}
    const S = HB.series(habits, goals, 7, k => ({ scheduled: plans.has(k), auto: !!habits[k]?.trainedAuto }));
    const last = Object.keys(habits).sort().pop();
    const alerts = HB.insights(S, goals).filter(i => i.kind === 'alert').length + (S.avg != null && S.avg < 60 ? 1 : 0) + (!last || last < start ? 1 : 0);
    const lastFb = fb.map(x => x.createdAt).sort().pop();
    return { c, S, last, alerts, lastFb };
  }));
  data.sort((a, b) => b.alerts - a.alerts || (a.S.avg ?? -1) - (b.S.avg ?? -1));
  const ago = k => { if(!k) return 'nunca'; const d = Math.round((HB.parseKey(HB.rangeKeys(1)[0]) - HB.parseKey(k)) / 864e5); return d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`; };
  box.innerHTML = `<table class="td-ov"><thead><tr><th>Cliente</th><th>Cumplimiento 7 días</th><th>Último registro</th><th>Racha</th><th>Último feedback</th><th></th></tr></thead><tbody>
    ${data.map(({ c, S, last, alerts, lastFb }) => `<tr data-id="${esc(c.id)}"><td><b>${esc(c.name || c.email)}</b></td>
      <td>${S.avg != null ? `<span class="bar"><i style="width:${S.avg}%"></i></span>${S.avg} %` : '—'}</td>
      <td>${esc(ago(last))}</td><td>${S.streak} d</td><td>${lastFb ? esc(new Date(lastFb).toLocaleDateString('es')) : '—'}</td>
      <td>${alerts ? `<span class="pill">revisar</span>` : ''}</td></tr>`).join('')}</tbody></table>`;
  box.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = () => { openClient(tr.dataset.id); selectPane('hab'); });
  // Marca en la lista lateral
  data.forEach(({ c, alerts }) => { const b = document.querySelector(`.td-client[data-id="${CSS.escape(c.id)}"] b`); if(b && alerts && !b.querySelector('.td-badge')) b.insertAdjacentHTML('beforeend', '<span class="td-badge">revisar</span>'); });
}

HB.bindTooltips($('#hg-charts'));
$('#hg-range').addEventListener('click', e => { const ch = e.target.closest('[data-r]'); if(!ch || !cur) return; hgRange = +ch.dataset.r; renderHabitsCoach(); });
$('#hg-save').onclick = async () => {
  const goals = {};
  for(const [k, id] of Object.entries(HG_FIELDS)){ const v = num(id); if(v != null) goals[k] = v; }
  if(await saveCoachProfile({ habitGoals: goals }, $('#hg-msg'))) renderHabitsCoach();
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
  $('#pn-goal').value = n.goalKg ?? '';
  nuAdj = Number.isFinite(n.adj) && n.adj !== (C.PHASES[$('#nu-phase').value] || {}).adj ? n.adj : null;
  $('#pn-title').textContent = 'Plan nutricional de ' + ((cur.user && (cur.user.name || cur.user.email)) || 'tu cliente');
  fillMenu();
  $('#nu-msg').textContent = n.updatedAt ? `Compartida con el cliente el ${new Date(n.updatedAt).toLocaleDateString('es')}.` : '';
  renderNutOut();
}
function readNut(){
  return { sex: $('#nu-sex').value, age: num('#nu-age'), weightKg: num('#nu-weight'), heightCm: num('#nu-height'),
    bodyFat: num('#nu-bf'), formula: $('#nu-formula').value, activity: $('#nu-activity').value, phase: $('#nu-phase').value,
    adj: nuAdj ?? undefined, protPerKg: num('#nu-prot'), fatPerKg: num('#nu-fat'), minutes: cur.cp.minutes || 45, populations: cur.cp.populations || [] };
}
function renderNutOut(){
  if(!cur) return;
  const inp = readNut();
  const katchNoBf = inp.formula === 'katch' && !inp.bodyFat;
  const r = C.nutritionPlan(katchNoBf ? { ...inp, formula:'mifflin' } : inp);
  if(!r){ $('#nu-out').innerHTML = '<p class="muted small">Indica edad, peso y talla.</p>'; $('#nu-flags').innerHTML = ''; $('#mn-sec').hidden = true; $('#pn-body').hidden = true; $('#pn-empty').hidden = false; return null; }
  const t = (l, v, s) => `<div><span>${l}</span><b>${v}</b>${s ? `<em>${s}</em>` : ''}</div>`;
  $('#nu-out').innerHTML = t('TMB', r.bmr + ' kcal', C.FORMULAS[r.formula].split(' (')[0]) + t('Gasto diario (GET)', r.tdee + ' kcal')
    + t('Objetivo', r.kcal + ' kcal', C.PHASES[r.phase].label) + t('Proteína', r.protein + ' g', `${r.pct.protein} % · ${r.protPerKg} g/kg`)
    + t('Carbohidratos', r.carbs + ' g', `${r.pct.carbs} %`) + t('Grasas', r.fat + ' g', `${r.pct.fat} % · ${r.fatPerKg} g/kg`)
    + t('Agua', (r.waterMl / 1000).toFixed(1) + ' L', 'días de entrenamiento');
  const notes = [...r.warnings];
  if(katchNoBf) notes.unshift('Katch-McArdle necesita el % de grasa: se usa Mifflin-St Jeor.');
  if(r.refWeight !== inp.weightKg) notes.push(`Proteína y grasas calculadas sobre un peso de referencia de ${r.refWeight} kg (IMC ≥ 30).`);
  $('#nu-flags').innerHTML = notes.map(w => `<p class="td-flag">${esc(w)}</p>`).join('');
  renderPlan(inp, r, katchNoBf, notes);
  renderMenu(r);
  return r;
}
async function saveNutrition(msgEl){
  const r = renderNutOut(); if(!r){ msgEl.textContent = 'Faltan edad, peso o talla en Nutrición.'; return; }
  const inp = readNut(), goalKg = num('#pn-goal');
  const ok = await saveCoachProfile({
    nutrition: clean({ ...r, weightKg: inp.weightKg, heightCm: inp.heightCm, bodyFat: inp.bodyFat, goalKg, updatedAt: Date.now() }),
    menu: clean({ mealCount: mn.mealCount, style: mn.style, dishes: mn.dishes, exclude: mn.exclude, updatedAt: Date.now() }),
  }, msgEl);
  if(ok){ $('#nu-msg').textContent = $('#pn-msg').textContent = msgEl.textContent; }
}
$('#nu-save').onclick = () => saveNutrition($('#nu-msg'));
$('#pn-save').onclick = () => saveNutrition($('#pn-msg'));
$('#nu-to-plan').onclick = () => { selectPane('pn'); renderNutOut(); };

// ---------- Plan nutricional (vista para la sesión 1 a 1) ----------
let nuAdj = null;   // ajuste calórico manual (−0,18 = −18 %); null = el de la fase
function renderPlan(inp, r, katchNoBf, notes){
  $('#pn-body').hidden = false; $('#pn-empty').hidden = true;
  const goal = num('#pn-goal');
  const proj = goal && inp.weightKg ? MN.projection({ ...inp, formula: katchNoBf ? 'mifflin' : inp.formula, goalKg: goal, kcal: r.kcal }) : null;
  const act = C.ACTIVITY.find(a => a.id === r.activity);
  $('#pn-kpis').innerHTML = NV.kpisHTML({ r, formulaName: C.FORMULAS[r.formula].split(' (')[0], activityLabel: act ? act.label.split(' (')[0] : '', proj, goal });
  $('#pn-alerts').innerHTML = notes.map(w => `<p class="td-flag">${esc(w)}</p>`).join('');
  const adjPct = Math.round(r.adj * 100);
  if(document.activeElement !== $('#pn-adj')) $('#pn-adj').value = adjPct;
  $('#pn-adj-out').textContent = (adjPct > 0 ? '+' : adjPct < 0 ? '−' : '') + Math.abs(adjPct) + ' %';
  const z = NV.zoneOf(r.adj);
  $('#pn-zone').textContent = `${z.icon} ${z.text}`;
  $('#pn-adj-reset').hidden = nuAdj == null;
  const wk = (r.tdee - r.kcal) * 7 / 7700;
  $('#pn-rate').textContent = Math.abs(wk) < 0.01 ? 'Estable' : `${wk > 0 ? '−' : '+'}${Math.abs(wk).toFixed(2).replace('.', ',')} kg/sem`;
  $('#pn-rate2').textContent = inp.weightKg && Math.abs(wk) >= 0.01 ? `${(Math.abs(wk) / inp.weightKg * 100).toFixed(2).replace('.', ',')} % del peso por semana` : '';
  $('#pn-macros').innerHTML = NV.macrosHTML(r);
  const chart = $('#pn-chart'), legend = $('#pn-chart-legend');
  if(!goal){ chart.innerHTML = '<p class="muted small">Indica el peso objetivo para ver la proyección en el tiempo.</p>'; legend.innerHTML = ''; $('#pn-mile').innerHTML = ''; return; }
  if(!proj || !proj.valid){
    chart.innerHTML = `<p class="td-flag">Con ${r.kcal} kcal ${goal < inp.weightKg ? 'no hay déficit' : 'no hay superávit'} para llegar a ${NV.kg(goal)}: mueve el ajuste de calorías.</p>`;
    legend.innerHTML = ''; $('#pn-mile').innerHTML = ''; return;
  }
  NV.renderProjectionChart(chart, legend, proj, inp.weightKg, goal);
  $('#pn-mile').innerHTML = NV.milestonesHTML(proj, inp.weightKg, goal);
}
$('#pn-adj').addEventListener('input', e => { nuAdj = +e.target.value / 100; renderNutOut(); });
$('#pn-goal').addEventListener('input', () => renderNutOut());
$('#pn-adj-reset').addEventListener('click', () => { nuAdj = null; renderNutOut(); });
$('#pn-present').addEventListener('click', async () => {
  const on = !document.body.classList.contains('pn-present');
  document.body.classList.toggle('pn-present', on);
  $('#pn-present').textContent = on ? 'Salir de pantalla completa' : 'Pantalla completa';
  try{ if(on && !document.fullscreenElement) await document.documentElement.requestFullscreen(); else if(!on && document.fullscreenElement) await document.exitFullscreen(); }catch{}
  renderNutOut();
});
document.addEventListener('fullscreenchange', () => { if(!document.fullscreenElement && document.body.classList.contains('pn-present')){ document.body.classList.remove('pn-present'); $('#pn-present').textContent = 'Pantalla completa'; renderNutOut(); } });

// ---------- Menú personalizado ----------
let mn = { mealCount: 4, style: 'tradicional', dishes: {}, exclude: [] };
function fillMenu(){
  const m = cur.cp.menu, hab = (cur.intake && cur.intake.habitos) || {};
  const fromIntake = [...MN.allergensFromText(hab.allergies || ''), ...MN.dietExclusions(hab.dietType || []), ...((hab.dietType || []).includes('sin_gluten') ? ['gluten'] : [])];
  const meals = { '3': 3, '4': 4, '5+': 5 }[hab.meals];
  mn = m ? { mealCount: m.mealCount || 4, style: m.style || 'custom', dishes: { ...(m.dishes || {}) }, exclude: [...(m.exclude || [])] }
         : { mealCount: meals || 4, style: 'tradicional', dishes: {}, exclude: [...new Set(fromIntake)] };
  if(!m) mn.dishes = MN.stylePicks(mn.style, mn.exclude, mn.mealCount);
  const diet = (hab.dietType || []).filter(d => MN.DIETS[d]);
  $('#mn-intake').textContent = [hab.allergies && `Cuestionario: «${hab.allergies}»`, diet.length && `Dieta: ${diet.join(', ')}`].filter(Boolean).join(' · ');
}
function renderMenu(r){
  $('#mn-sec').hidden = false;
  const chip = (attr, val, label, on) => `<button type="button" class="chip${on ? ' on' : ''}" ${attr}="${val}">${esc(label)}</button>`;
  $('#mn-count').innerHTML = [3, 4, 5].map(n => chip('data-mc', n, `${n} comidas`, mn.mealCount === n)).join('');
  $('#mn-style').innerHTML = Object.entries(MN.STYLES).map(([k, v]) => chip('data-ms', k, v.label, mn.style === k)).join('');
  $('#mn-allergens').innerHTML = Object.entries(MN.DIETS).map(([k, d]) => chip('data-mdiet', k, d.label, d.ex.every(x => mn.exclude.includes(x)))).join('') + MN.ALLERGENS.map(a => chip('data-ma', a.id, a.label, mn.exclude.includes(a.id))).join('');
  const slots = MN.SLOTS[mn.mealCount];
  $('#mn-slots').innerHTML = slots.map(sl => `<label>${sl.icon} ${esc(sl.label)}<select data-md="${sl.key}">${MN.DISHES[sl.key].map((d, i) => {
    const bad = MN.resolveDish(sl.key, i, mn.exclude); const flag = bad.idx !== i ? ' ⚠ no compatible' : bad.removed.length ? ' ⚠ sin ' + bad.removed.length : '';
    return `<option value="${i}"${(mn.dishes[sl.key] ?? 0) === i ? ' selected' : ''}>${esc(d.name)}${flag}</option>`; }).join('')}</select></label>`).join('');
  const menu = MN.computeMenu({ kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat }, { mealCount: mn.mealCount, dishes: mn.dishes, exclude: mn.exclude });
  const t = (l, v, s) => `<div><span>${l}</span><b>${v}</b><em>${s}</em></div>`;
  $('#mn-sum').innerHTML = t('Kcal', menu.totals.kcal, `${menu.comp.kcal} % de ${r.kcal}`) + t('Proteína', menu.totals.p + ' g', `${menu.comp.p} % de ${r.protein}`)
    + t('Carbohidratos', menu.totals.c + ' g', `${menu.comp.c} % de ${r.carbs}`) + t('Grasas', menu.totals.f + ' g', `${menu.comp.f} % de ${r.fat}`);
  const notes = menu.meals.filter(m => m.removed.length).map(m => `${m.label}: se quita ${m.removed.join(', ')} por las alergias marcadas.`);
  if(!menu.exact) notes.push('El menú no llega al 95-105 % de todas las metas: prueba otro plato o perfil.');
  $('#mn-notes').innerHTML = notes.map(n => `<p class="td-flag">${esc(n)}</p>`).join('');
  $('#mn-preview').innerHTML = menu.meals.map(m => `<div class="mn-card"><b>${m.icon} ${esc(m.label)} · ${m.kcal} kcal</b>${esc(m.dish)}
    <ul>${m.items.map(i => `<li>${i.id === 'cafe_chorreado' ? esc(i.measure) : `${i.grams} g (${esc(i.measure)})`} · ${esc(i.name)}</li>`).join('')}</ul></div>`).join('');
}
function menuChanged(){ const r = renderNutOut(); return r; }
$('#mn-sec').addEventListener('click', e => {
  const b = e.target.closest('button'); if(!b) return;
  if(b.dataset.mc){ mn.mealCount = +b.dataset.mc; mn.dishes = MN.stylePicks(mn.style === 'custom' ? 'tradicional' : mn.style, mn.exclude, mn.mealCount); }
  else if(b.dataset.ms){ mn.style = b.dataset.ms; mn.dishes = MN.stylePicks(mn.style, mn.exclude, mn.mealCount); }
  else if(b.dataset.mdiet){ const ex = MN.DIETS[b.dataset.mdiet].ex, on = ex.every(x => mn.exclude.includes(x));
    mn.exclude = on ? mn.exclude.filter(x => !ex.includes(x)) : [...new Set([...mn.exclude, ...ex])];
    mn.dishes = Object.fromEntries(MN.SLOTS[mn.mealCount].map(sl => [sl.key, MN.resolveDish(sl.key, mn.dishes[sl.key], mn.exclude).idx])); }
  else if(b.dataset.ma){ const i = mn.exclude.indexOf(b.dataset.ma); if(i < 0) mn.exclude.push(b.dataset.ma); else mn.exclude.splice(i, 1);
    mn.dishes = Object.fromEntries(MN.SLOTS[mn.mealCount].map(sl => [sl.key, MN.resolveDish(sl.key, mn.dishes[sl.key], mn.exclude).idx])); }
  else if(b.id === 'mn-shuffle'){ mn.style = 'custom';
    mn.dishes = Object.fromEntries(MN.SLOTS[mn.mealCount].map(sl => { const n = MN.DISHES[sl.key].length; return [sl.key, MN.resolveDish(sl.key, Math.floor(Math.random() * n), mn.exclude).idx]; })); }
  else return;
  menuChanged();
});
$('#mn-slots').addEventListener('change', e => {
  const s = e.target.closest('select[data-md]'); if(!s) return;
  mn.dishes[s.dataset.md] = +s.value; mn.style = 'custom'; menuChanged();
});

// ---------- Alta de cliente (cuenta + expediente) sin perder la sesión del coach ----------
const ncOpen  = () => { $('#nc-msg').textContent = ''; $('#nc-modal').classList.remove('hidden'); };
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
    await M.setDoc(M.doc(secDb, 'clients_dossier', cid), { uid:cid, updatedAt:Date.now(), intakeStatus:'en_progreso' });
    await M.signOut(secAuth);
    await M.deleteApp(sec);
    msg.textContent = 'Cliente creado.';
    const fill = $('#nc-fill').checked;
    ['nc-name','nc-email','nc-pass'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
    setTimeout(async () => { ncClose(); await loadClients(cid); selectPane('exp'); if(fill) openIntakeEditor(); }, 700);
  }catch(err){
    try{ await M.deleteApp(sec); }catch{}
    msg.textContent = err.code === 'auth/email-already-in-use' ? 'Ese email ya tiene cuenta.' : err.message;
  }
});

boot();
