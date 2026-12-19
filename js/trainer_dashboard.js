// Panel del coach · un solo coach (rol 'coach' o 'admin', asignado en la consola de Firebase).
// Expediente del cliente, programa (lo que usa la app del cliente), planes asignados,
// valoración del estado físico y guía de nutrición.
import { FIREBASE_ENABLED, fb } from './firebase.js?v=110';
import { patternOf, tierOf, PATTERN_LABEL, CARDIO_FINAL, usableWith } from './exercises.js?v=110';
import { EQUIPMENT_DETAIL, capsFromDetail, buildGuidedPlan, OBJECTIVES, DEFAULT_OBJECTIVE, POPULATIONS,
         TRAIN_GOALS, FINISHERS, GROUPS, getExercise, METHOD_LABEL, EXERCISES, stepDose, METHODS } from './exercises.js?v=110';
import * as V from './volume.js?v=110';
import { injuriesToExclude } from './generator.js?v=110';
import * as C from './coach_calc.js?v=110';
import * as IQ from './intake.js?v=110';
import * as PP from './proposal.js?v=110';
import * as HB from './habits.js?v=110';
import * as ADH from './adherence.js?v=110';
import * as JR from './journey.js?v=110';
import * as CI from './checkin.js?v=110';
import * as HD from './hardday.js?v=110';
import * as PV from './privacy.js?v=110';
import * as MN from './menu.js?v=110';
import * as NV from './nutri_view.js?v=110';
import * as A from './assess.js?v=110';
import { mountJumpLab } from './jumplab_ui.js?v=110';
import { buildFicha, fichaHTML } from './ficha.js?v=110';
import * as CS from './cascade.js?v=110';
import * as RD from './repdata.js?v=110';
import * as BK from './blocks.js?v=110';
import { SPORTS, FAMILIES, SPORT_ORDER } from './sports.js?v=110';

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
  full:  ['yoga_mat','dumbbells','kettlebell','bands','trx','bench','squat_rack','barbell','plates','pullup_bar','landmine','multigym','cable_station','smith','leg_press','gym_machines','dip_station','hyper_bench','ab_wheel','plyo_box','treadmill','bike','elliptical','rower'],
};
const LIKES = [
  ['fuerza','Fuerza / pesas'], ['funcional','Entrenamiento funcional'], ['crossfit','Crossfitness / WOD'],
  ['hiit','HIIT / Tabata'], ['cardio','Cardio en máquinas'], ['ciclismo','Indoor cycling'],
  ['movilidad','Movilidad / pilates'], ['grupal','Clases grupales'], ['deporte','Deportes'], ['aire_libre','Aire libre'],
];
// Gustos → formato del bloque funcional y modalidad del cardio final: los decide la cascada (js/cascade.js, capa de adherencia)
const PHASE_LABEL = { warmup:'Calentamiento · movilidad y activación', tech:'Bloque técnico · aprendizaje del patrón (EMOM)', main:'Bloque principal (fuerza)', cond:'Bloque funcional', core:'Core', cardio:'Cardio final (aeróbico suave)', cooldown:'Flexibilidad (estiramientos de lo trabajado)' };
// Cabecera de cada parte de la sesión (en la clase funcional, el bloque con formato es el WOD) con su formato y minutos
const phaseLabel = st => {
  const f = st.fmt;
  const base = st.phase === 'cond' && f && f.cls ? 'WOD · bloque metabólico' : (PHASE_LABEL[st.phase] || st.phase);
  return f && (f.cls || st.phase === 'cond') && f.minutes ? `${base} · ${st.phase === 'tech' ? 'EMOM' : f.label} ${f.minutes} min` : base;
};
// Métodos del catálogo que se muestran junto a cada ejercicio (fuerza se da por hecho)
const methodTags = ex => ((ex && ex.methods) || []).filter(m => m === 'funcional' || m === 'wod').map(m => METHOD_LABEL[m]);

let staticDone = false;
function initStatic(){
  if(staticDone) return; staticDone = true;
  $('#cp-objective').innerHTML = Object.entries(OBJECTIVES).map(([k, o]) => opt(k, o.label)).join('');
  $('#cp-zone').innerHTML = opt('', 'Automático (lo decide el sistema)') + Object.entries(TRAIN_GOALS).map(([k, g]) => opt(k, g.label)).join('');
  const fin = opt('', 'Ninguno (solo fuerza)') + Object.entries(FINISHERS).map(([k, f]) => opt(k, f.label)).join('');
  $('#cp-finisher').innerHTML = opt('auto', 'Automático (según el bloque y sus gustos)') + fin; $('#pl-finisher').innerHTML = fin;
  $('#cp-sport').innerHTML = opt('', 'Ninguno') + Object.entries(FAMILIES).map(([fk, F]) => `<optgroup label="${esc(F.label)}">${
    SPORT_ORDER.filter(id => SPORTS[id].family === fk).map(id => opt(id, SPORTS[id].label)).join('')}</optgroup>`).join('');
  $('#cp-sport-days').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="chip" data-sd="${d}">${PP.WEEKDAY[d]}</button>`).join('');
  $$('#cp-sport-days [data-sd]').forEach(b => b.onclick = () => { b.classList.toggle('on'); renderCascade(); });
  $('#pp-block').innerHTML = opt('', 'El que toca en su macrociclo') + Object.entries(CS.BLOCKS).map(([k, b]) => opt(k, b.label)).join('');
  // La tarjeta «Lo que decide el sistema» se recalcula en vivo al editar el programa
  const prog = $('.td-pane[data-pane="prog"]');   // el panel, no la pestaña (ambos llevan data-pane)
  ['input', 'change'].forEach(ev => prog.addEventListener(ev, () => renderCascade()));
  prog.addEventListener('click', e => { if(e.target.closest('.chip, .chip-check')) setTimeout(renderCascade); });
  $('#pp-start').addEventListener('change', () => { syncBlockControls(); });
  $('#pp-block').addEventListener('change', () => { syncBlockControls(); });
  const car = opt('auto', 'Automático (máquina si hay; si no, caminata)') + opt('', 'Ninguno') + Object.entries(CARDIO_FINAL).map(([k, c]) => opt(k, c.label)).join('');
  $('#cp-cardio').innerHTML = car; $('#pl-cardio').innerHTML = car;
  const finInfo = () => { const f = FINISHERS[$('#cp-finisher').value]; $('#cp-finisher-info').textContent = f ? `${f.label}: ${f.info}` : ''; };
  $('#cp-finisher').addEventListener('change', finInfo);
  $('#pl-group').innerHTML = Object.entries(GROUPS).filter(([k]) => k !== 'all').map(([k, g]) => opt(k, g.label)).join('');
  $('#cp-pops').innerHTML = Object.entries(POPULATIONS).map(([k, p]) => `<button type="button" class="chip" data-pop="${k}">${esc(p.label)}</button>`).join('');
  $('#cp-likes').innerHTML = LIKES.map(([k, l]) => `<button type="button" class="chip" data-like="${k}">${esc(l)}</button>`).join('');
  $('#ev-parq').innerHTML = C.PARQ.map((q, i) => `<label><input type="checkbox" data-parq="${i}" /> <span>${esc(q)}</span></label>`).join('');
  $('#nu-formula').innerHTML = Object.entries(C.FORMULAS).map(([k, l]) => opt(k, l)).join('');
  $('#nu-activity').innerHTML = C.ACTIVITY.map(a => opt(a.id, a.label)).join('');
  $('#nu-phase').innerHTML = Object.entries(C.PHASES).map(([k, p]) => opt(k, p.label)).join('');
  $('#nu-strategy').innerHTML = Object.entries(C.STRATEGIES).map(([k, x]) => opt(k, x.label)).join('');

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
  $$('.td-tabs .tab').forEach(t => t.onclick = () => { selectPane(t.dataset.pane); if(t.dataset.pane === 'plan') ensureSuggestion(); if((t.dataset.pane === 'pn' || t.dataset.pane === 'nut') && cur) renderNutOut(); });
  let rzT; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if(cur && !$('[data-pane="pn"].td-pane').hidden) renderNutOut(); }, 150); });
  $('#pp-days').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" class="chip" data-wd="${d}">${PP.WEEKDAY[d]}</button>`).join('');
  $$('#pp-days [data-wd]').forEach(b => b.onclick = () => b.classList.toggle('on'));
  $('#td-search').oninput = renderList;
  $$('[data-pane="eval"] input, [data-pane="eval"] textarea').forEach(el => el.addEventListener('input', renderEvalOut));
  // La presión de pie cambia las precauciones de las pruebas (hipotensión ortostática): se actualizan al terminar de escribir
  ['#ev-sys', '#ev-dia', '#ev-sys2', '#ev-dia2'].forEach(id => $(id)?.addEventListener('change', () => { if(cur && $('#as-list')) renderAssess(); }));
  $$('[data-pane="nut"] input, [data-pane="nut"] select').forEach(el => el.addEventListener('input', renderNutOut));
  $$('[data-pane="nut"] select').forEach(el => el.addEventListener('change', renderNutOut));
  $('#nu-phase').addEventListener('change', () => { const ph = $('#nu-phase').value; $('#nu-prot').value = C.defaultProtein(ph, { vegan: isVegan() }); $('#nu-fat').value = C.defaultFat(ph); nuAdj = null; renderNutOut(); });
  $('#nu-refeed').addEventListener('change', renderNutOut);
  // Ayuno 16/8: 3 comidas en la ventana de 8 horas
  $('#nu-strategy').addEventListener('change', () => { if($('#nu-strategy').value === 'ayuno' && mn.mealCount > 3){ mn.mealCount = 3; mn.dishes = MN.stylePicks(mn.style === 'custom' ? 'tradicional' : mn.style, mn.exclude, 3); } renderNutOut(); });
}
function selectPane(p){
  $$('.td-tabs .tab').forEach(t => t.classList.toggle('active', t.dataset.pane === p));
  $$('.td-stepgrp').forEach(g => g.classList.toggle('on', !!g.querySelector(`.tab[data-pane="${p}"]`)));
  $$('.td-pane').forEach(el => el.hidden = el.dataset.pane !== p);
  if(p !== 'jl') JL.stop();          // apaga la cámara del laboratorio de saltos al cambiar de pestaña
  if(p === 'mot') renderMotivationPane();
  if(p === 'tec') renderTechPane();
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
  cur = { id, user, dossier:null, cp:{}, intake:{}, evals:[], plans:[], proposals:[], habits:{}, feedback:[], jumps:[] };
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
  await Promise.all([loadPlans(), loadEvals(), loadProposals(), loadHabitsCoach(), loadFeedback(), loadJumpsSummary()]);
  cur.loaded = true; renderPlanList(); renderBlocks();
  renderTag(); renderHabitsCoach();   // con los planes ya cargados (días programados)
  if(!$('.td-pane[data-pane="mot"]').hidden) renderMotivationPane();
  renderCascade(); renderTestWeek();
  JL.open();
  fillEvalForm(cur.evals[0] || null); fillNutrition();
  if(!$('[data-pane="plan"].td-pane').hidden) ensureSuggestion();
}
// Saltos guardados (resumen por sesión): la cascada usa la asimetría y el CMJ
async function loadJumpsSummary(){
  try{
    const snap = await M.getDocs(M.collection(M.db, 'clients_dossier', cur.id, 'jumps'));
    cur.jumps = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }catch{ cur.jumps = []; }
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
  const pv = d.privacyVersion === PV.PRIVACY_VERSION && d.privacyAcceptedAt ? ` · aviso de privacidad vigente aceptado el ${new Date(d.privacyAcceptedAt).toLocaleDateString('es')}`
    : PV.needsPrivacy(d) ? ` · aviso de privacidad del ${PV.PRIVACY_LABEL} pendiente de aceptar (se le pide en su app)` : '';
  $('#td-iq-status').textContent = st + pv;
  if(!pct){ box.innerHTML = '<p class="muted">El cliente aún no ha respondido su cuestionario. Puede hacerlo desde su app, o puedes rellenarlo tú en la entrevista con «Editar cuestionario».</p>'; return; }
  // Cambios del cliente desde la última revisión del coach
  const chg = d.intakeReviewed ? IQ.intakeChanges(d.intakeReviewed, cur.intake) : [];
  const chgBox = chg.length ? `<div class="td-iqchg" id="td-iqchg"><p><b>El cliente actualizó su cuestionario</b>${d.intakeClientChangedAt ? ` el ${new Date(d.intakeClientChangedAt).toLocaleDateString('es')}` : ''} · ${chg.length} ${chg.length === 1 ? 'cambio' : 'cambios'}</p>
    ${IQ.changesHTML(chg)}
    ${chg.some(c => c.prog) ? '<p class="td-hint">Hay cambios que afectan al programa: revisa la pestaña Programa y genera una propuesta nueva si hace falta.</p>' : ''}
    <button type="button" class="btn ghost" id="td-iqchg-ok">Marcar como revisado</button></div>` : '';
  box.innerHTML = `${chgBox}<h3 style="margin-top:6px">Claves para programar</h3>${IQ.keysHTML(cur.intake)}
    <h3 style="margin-top:18px">Respuestas completas</h3>${IQ.answersHTML(cur.intake)}`;
  markIntakeBadge(cur.id, chg.length > 0);
  const ok = $('#td-iqchg-ok');
  if(ok) ok.onclick = async () => {
    ok.disabled = true;
    const data = { intakeReviewed: cur.intake, intakeReviewedAt: Date.now() };
    try{ await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id), data, { mergeFields: Object.keys(data) }); cur.dossier = { ...d, ...data }; renderDossier(); markIntakeBadge(cur.id, false); }
    catch(err){ ok.disabled = false; ok.insertAdjacentHTML('afterend', `<span class="muted small"> ${esc(err.message)}</span>`); }
  };
}
// Marca «cuestionario» en la lista lateral cuando el cliente cambió respuestas que el coach no ha revisado
function markIntakeBadge(id, on){
  const b = document.querySelector(`.td-client[data-id="${CSS.escape(id)}"] b`); if(!b) return;
  const el = b.querySelector('.td-badge.iq');
  if(on && !el) b.insertAdjacentHTML('beforeend', '<span class="td-badge iq">cuestionario</span>');
  if(!on && el) el.remove();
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
  // El coach ya vio lo que guarda (revisado); para el cliente, la versión anterior queda como «lo que ya vio» y su app
  // le muestra qué cambió el coach
  const prevD = cur.dossier || {};
  const data = { uid: cur.id, intake, intakeStatus: status, intakeUpdatedAt: Date.now(), intakeEditedByCoachAt: Date.now(), intakeReviewed: intake, intakeReviewedAt: Date.now(), ...IQ.legacyMirror(intake) };
  if(!prevD.intakeClientSeen && prevD.intakeStatus === 'completo') data.intakeClientSeen = cur.intake;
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
  // Programas anteriores al motor en cascada: «sin elegir» pasa a automático
  $('#cp-finisher').value = cp.finisher == null || (!cp.engineV && cp.finisher === '') ? 'auto' : cp.finisher;
  $('#cp-sport').value = cp.sport ?? dv.sport ?? '';
  $('#cp-sport-role').value = cp.sportRole || dv.sportRole || (cp.objective === 'rendimiento' ? 'principal' : 'recreativo');
  $('#cp-sport-sessions').value = String(cp.sportSessions ?? dv.sportSessions ?? '');
  const sd = cp.sportDays || dv.sportDays || [];
  $$('#cp-sport-days [data-sd]').forEach(b => b.classList.toggle('on', sd.includes(+b.dataset.sd)));
  $('#cp-event').value = cp.eventDate ?? dv.eventDate ?? '';
  $('#cp-season').checked = !!(cp.inSeason ?? dv.inSeason);
  $('#cp-finisher').dispatchEvent(new Event('change')); delete $('#cp-finisher').dataset.touched;
  $('#cp-cardio').value = cp.cardio ?? 'auto';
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
  renderCascade();
}
function readProgram(){
  const eq = collectEquip();
  const likes = $$('#cp-likes .chip.on').map(b => b.dataset.like);
  let finisher = $('#cp-finisher').value;
  return {
    objective: $('#cp-objective').value, zone: $('#cp-zone').value, level: $('#cp-level').value,
    finisher, cardio: $('#cp-cardio').value, age: num('#cp-age'), sex: $('#cp-sex').value,
    daysPerWeek: +$('#cp-days').value, minutes: +$('#cp-minutes').value,
    populations: $$('#cp-pops .chip.on').map(b => b.dataset.pop),
    injuries: $('#cp-injuries').value.split(',').map(s => s.trim()).filter(Boolean),
    equipment: eq.equipment, equipWeights: eq.weights,
    likes, likesText: $('#cp-likes-text').value.trim(), notes: $('#cp-notes').value.trim(),
    allowFree: $('#cp-free').checked,
    weekdays: cur.cp.weekdays || IQ.derive(cur.intake).weekdays,
    sport: $('#cp-sport').value, sportRole: $('#cp-sport').value ? $('#cp-sport-role').value : null,
    sportSessions: $('#cp-sport-sessions').value ? +$('#cp-sport-sessions').value : null,
    sportDays: $$('#cp-sport-days .chip.on').map(b => +b.dataset.sd), eventDate: $('#cp-event').value || null,
    inSeason: $('#cp-season').checked, engineV: 2,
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
  const p = readProgram();   // formato del bloque funcional y cardio: «automático» → los decide la cascada (gustos incluidos)
  if(await saveCoachProfile(p, $('#cp-msg'))){
    resetPlanTab();
    if(review && review.status === 'sugerida') review = null;     // la sugerencia se rehace con el programa nuevo
  }
};
$('#cp-to-prop').onclick = () => { selectPane('plan'); ensureSuggestion(); };
// Sesiones libres: se guarda al marcarla (antes dependía de «Guardar programa» y se perdía al ir a la propuesta).
// Con el programa aún sin guardar, se guarda con él para no perder el prellenado del cuestionario.
$('#cp-free').addEventListener('change', async e => {
  if(!cur) return;
  const on = e.target.checked, msg = $('#cp-free-msg');
  const first = !cur.cp.updatedAt, ok = await saveCoachProfile(first ? readProgram() : { allowFree: on }, msg);
  if(ok && first){ resetPlanTab(); if(review && review.status === 'sugerida') review = null; $('#cp-msg').textContent = 'Programa guardado con las sesiones libres.'; }
  if(ok) msg.textContent = on ? 'Activado y guardado: los días sin sesión publicada verá «Entrenar por mi cuenta».' : 'Desactivado: solo verá las sesiones que publiques.';
  else e.target.checked = !on;
});
// Explicación de la metodología elegida
const METHOD_HINT_AUTO = 'Automática: la que deja más descanso entre series (rectas → superseries → circuito) sin perder volumen ni pasarse del tiempo.';
const methodHint = () => { const m = $('#pp-method').value; $('#pp-method-hint').textContent = m && METHODS[m] ? `${METHODS[m].label}: ${METHODS[m].info}` : METHOD_HINT_AUTO; };
$('#pp-method').addEventListener('change', methodHint);
$('#cp-finisher').addEventListener('change', e => { if(e.isTrusted) e.target.dataset.touched = '1'; });
$('#cp-cardio').addEventListener('change', e => { e.target.dataset.touched = '1'; });

// ---------- Planes ----------
function resetPlanTab(){
  draft = null;
  const cp = cur.cp;
  $('#pl-minutes').value = String(cp.minutes || 45);
  $('#pl-finisher').value = FINISHERS[cp.finisher] ? cp.finisher : '';
  $('#pl-cardio').value = cp.cardio ?? 'auto';
  $('#pl-group').value = 'full';
  $('#pl-title').value = '';
  $('#pl-date').value = todayKey();
  $('#pl-preview').innerHTML = ''; $('#pl-notes').innerHTML = ''; $('#pl-msg').textContent = '';
  $('#pj-date').value = todayKey(); $('#pj-repeat').value = '1';
  show('#pl-send-box', false); $('#pl-regen').disabled = true;
}
function generate(){
  const cp = { ...cur.cp, ...readProgram() };   // usa lo que está en pantalla aunque no se haya guardado
  const equip = capsFromDetail(new Set(['bodyweight', ...(cp.equipment || [])]));
  const goal = cp.zone || (OBJECTIVES[cp.objective] || {}).zone || 'progreso';
  const group = $('#pl-group').value;
  if(['full', 'upper', 'lower'].includes(group)){
    // Mismo motor que la programación: objetivo por músculo de esta sesión (el semanal repartido según sus días) y ajuste
    const C = cascadeFor({ ...effectiveProgram(), ...readProgram() });
    const P = { ...C.program, block: C.block && C.block.type, finisher: $('#pl-finisher').value, cardio: $('#pl-cardio').value };
    const { template: t, targets, log } = PP.fitSession(P, group, { exclude: injuriesToExclude(cp.injuries || []), method: $('#pl-method').value || 'auto', minutes: +$('#pl-minutes').value });
    const steps = t.steps.map(st => { const ex = getExercise(st.id); const hi = parseInt(String(st.reps ?? '').split('-').pop(), 10);
      return { ...st, ex, name: ex.name, emoji: ex.emoji, type: ex.type, bilateral: ex.bilateral, repsLabel: st.reps, reps: hi || st.reps }; });
    const rep = V.volumeReport([{ steps: t.steps }], targets).filter(r => r.max > 0);
    const volNote = t.method === 'clase' ? [] : [`Volumen de esta sesión (objetivo por músculo): ${rep.map(r => `${r.m} ${fmtN(r.sets)} (${r.min}-${r.max})${r.status === 'ok' || r.status === 'opcional' ? '' : ' ' + r.status}`).join(' · ')}.`];
    draft = { steps, notes: [...(t.notes || []), ...volNote,
      ...(log.length && t.method !== 'clase' ? [`Ajustes automáticos: ${log.join(' · ')}.`] : [])], estMin: t.estMin, goal, method: t.method };
  }else{
    const plan = buildGuidedPlan(group, equip, +$('#pl-minutes').value, {
      goal, level: cp.level, age: cp.age, sex: cp.sex,
      exclude: injuriesToExclude(cp.injuries || []),
      finisher: $('#pl-finisher').value, cardio: $('#pl-cardio').value, objective: cp.objective, populations: cp.populations || [],
      method: $('#pl-method').value || 'auto',
    });
    draft = { steps: plan.steps.map(s => ({ ...s })), notes: plan.notes || [], estMin: plan.estMin, goal, method: plan.method };
  }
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
    + (draft.estMin ? `<p class="td-hint">Duración estimada: ~${draft.estMin} min · ${draft.steps.length} ejercicios · ${esc((METHODS[draft.method] || METHODS.circuito).label)}</p>` : '');
  let html = '<div class="td-step-head"><span>Ejercicio</span><span>Series</span><span>Reps / seg</span><span>Desc. (s)</span><span></span></div>', last = '';
  draft.steps.forEach((s, i) => {
    if(s.phase !== last){ html += `<div class="td-phase">${esc(phaseLabel(s))}</div>`; last = s.phase; }
    const hold = s.mode === 'hold';
    html += `<div class="td-step" data-i="${i}">
      <span class="nm">${s.emoji || ''} ${esc(s.name)}<small>${esc(stepMeta(s))}</small></span>
      <label class="f"><span>Series</span><input type="number" min="1" max="10" data-k="sets" value="${s.sets || 1}" aria-label="Series" /></label>
      <label class="f"><span>${hold ? 'Seg.' : 'Reps'}</span><input type="text" data-k="${hold ? 'secs' : 'reps'}" value="${esc(hold ? s.secs : (s.repsLabel || s.reps))}" aria-label="${hold ? 'Segundos' : 'Repeticiones'}" /></label>
      <label class="f"><span>Desc. (s)</span><input type="number" min="0" max="600" step="5" data-k="rest" value="${s.rest ?? ''}" placeholder="—" aria-label="Descanso" /></label>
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
// Secciones del editor (calentamiento, fuerza, core…) plegables: tocar la cabecera oculta sus ejercicios
document.addEventListener('click', e => {
  const h = e.target.closest('.td-phase'); if(!h) return;
  const shut = h.classList.toggle('shut');
  let n = 0;
  for(let el = h.nextElementSibling; el && !el.classList.contains('td-phase'); el = el.nextElementSibling) if(el.classList.contains('td-step')){ el.hidden = shut; n++; }
  let tag = h.querySelector('.n'); if(!tag){ tag = document.createElement('span'); tag.className = 'n'; h.appendChild(tag); }
  tag.textContent = shut ? `${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}` : '';
});
// Paso → JSON prescrito (lo que lee prescribed.js en la app del cliente)
const serializeStep = s => clean({
  id: s.id, phase: s.phase, mode: s.mode, sets: s.sets,
  reps: s.mode === 'hold' ? undefined : String(s.repsLabel || s.reps),
  secs: s.mode === 'hold' ? s.secs : undefined,
  rest: s.rest, rir: s.rir, cat: s.cat, fn: s.fn, fmt: s.fmt,
});
async function assignPlan(steps, { title, dates, estMin, goal, notes, method }, msg = $('#pl-msg')){
  // Una fecha con sesión publicada solo se reemplaza si el coach lo confirma; si era de un bloque, sigue siendo de ese bloque
  const prevOf = d => (cur.plans || []).find(x => x.date === d), taken = dates.filter(prevOf);
  if(taken.length){
    const blk = [...new Set(taken.map(d => blockTitle(prevOf(d).proposalId)).filter(Boolean))];
    if(!confirm(`${taken.length === 1 ? `El ${fmtDay(taken[0])} ya tiene` : `${taken.length} fechas ya tienen`} una sesión publicada${blk.length ? ` del bloque «${blk.join('», «')}»` : ''}. Se reemplazará por esta y el cliente verá el cambio al abrir la app.\n¿Continuar?`)){ msg.textContent = ''; return; }
  }
  msg.textContent = 'Asignando…';
  try{
    for(const date of dates){
      const prev = prevOf(date);
      const keep = prev && prev.proposalId ? { proposalId: prev.proposalId, week: prev.week, phase: prev.phase, phaseLabel: prev.phaseLabel, block: prev.block,
        role: prev.role, overload: prev.overload, test: prev.test, editedAt: Date.now() } : {};
      await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'assigned_plans', date), clean({
        planId: date, date, clientId: cur.id, trainerId: meUid, title: title || 'Plan de tu coach',
        goal: goal || 'progreso', objective: cur.cp.objective, minutes: +$('#pl-minutes').value, estMin,
        steps, notes: notes || [], method: METHODS[method] ? method : 'circuito', status: 'publicado', createdAt: Date.now(), ...keep,
      }));
    }
    msg.textContent = `Plan asignado: ${dates.join(', ')}.`;
    loadPlans();
  }catch(err){ msg.textContent = err.message; }
}
$('#pl-send').onclick = () => {
  if(!draft || !draft.steps.length) return;
  const warn = cascadeFor(effectiveProgram()).flags.filter(f => f.level === 'bloqueo' || f.id === 'sin_valoracion').map(f => f.text);
  if(warn.length && !confirm(`⚠️ ${warn.join(' ')}\n\n¿Asignar la sesión de todos modos?`)) return;
  const base = $('#pl-date').value || todayKey(), n = +$('#pl-repeat').value || 1;
  const dates = Array.from({ length:n }, (_, i) => addDays(base, i * 7));
  assignPlan(draft.steps.map(serializeStep), { title: $('#pl-title').value.trim(), dates, estMin: draft.estMin, goal: draft.goal, notes: draft.notes, method: draft.method });
};
async function loadPlans(){
  const box = $('#pl-list');
  try{
    const snap = await M.getDocs(M.collection(M.db, 'clients_dossier', cur.id, 'assigned_plans'));
    cur.plans = snap.docs.map(d => ({ id:d.id, ...d.data() })).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }catch(err){ box.innerHTML = `<p class="muted small">${esc(err.message)}</p>`; return; }
  renderAdherence();
  if(cur.loaded){ renderPlanList(); renderBlocks(); renderProposalList(); }   // los estados de los bloques dependen de la agenda
}
// Sesiones publicadas: de esta semana en adelante (la más próxima primero), con el bloque al que pertenece cada una
const blockTitle = id => { const p = id && (cur.proposals || []).find(x => x.id === id); return id ? (p && p.title) || 'Bloque' : ''; };
function renderPlanList(){
  const box = $('#pl-list'); if(!box || !cur) return;
  if(!cur.plans.length){ box.innerHTML = '<p class="muted small">Aún no hay sesiones publicadas. El cliente solo ve lo que apruebas aquí' + (cur.cp.allowFree ? ' (y puede generar sesiones libres porque las tienes habilitadas).' : '.') + '</p>'; return; }
  const today = todayKey(), mon = BK.mondayOf(today);
  const row = p => `<div class="row">
      <span><b>${esc(fmtDay(p.date))}</b>${p.date === today ? ' · <span class="pill">hoy</span>' : p.date < today ? ' <span class="muted small">(pasada)</span>' : ''}<br><span class="muted small">${esc(p.title || '')} · ${(p.steps || []).length} ejercicios · ${p.proposalId ? `bloque «${esc(blockTitle(p.proposalId))}»` : 'sesión suelta'}${p.editedAt || p.balancedAt ? ' · ajustada' : ''}</span></span>
      <span><button class="link" data-load="${esc(p.id)}">Editar</button> · <button class="link danger" data-rm="${esc(p.id)}">Eliminar</button></span></div>`;
  const up = cur.plans.filter(p => p.date >= mon).sort((a, b) => a.date.localeCompare(b.date)), past = cur.plans.filter(p => p.date < mon);
  box.innerHTML = (up.length ? up.slice(0, 40).map(row).join('') + (up.length > 40 ? `<p class="muted small">… y ${up.length - 40} más.</p>` : '') : '<p class="muted small">No hay sesiones publicadas desde esta semana.</p>')
    + (past.length ? `<details class="pl-past"><summary>Sesiones anteriores (${past.length})</summary>${past.slice(0, 20).map(row).join('')}</details>` : '');
  box.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
    const p = cur.plans.find(x => x.id === b.dataset.rm); if(!p) return;
    if(!confirm(`¿Eliminar la sesión del ${fmtDay(p.date)}${p.proposalId ? ` del bloque «${blockTitle(p.proposalId)}»` : ''}? Desaparece de la agenda del cliente.`)) return;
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
    renderDraft(); $('#pl-msg').textContent = `Editando la sesión del ${fmtDay(p.date)}${p.proposalId ? ` (bloque «${blockTitle(p.proposalId)}»)` : ''}. Asígnala de nuevo para guardar los cambios: te pedirá confirmación antes de cambiarla en la agenda del cliente.`;
  });
}
$('#td-plan-upload').onclick = () => $('#td-plan-file').click();
$('#td-plan-file').onchange = async ev => { const f = ev.target.files[0]; if(f) $('#td-plan-json').value = await f.text(); };
$('#td-plan-send').onclick = () => {
  let steps;
  try{ steps = JSON.parse($('#td-plan-json').value); if(!Array.isArray(steps)) throw new Error('debe ser un array de pasos'); }
  catch(err){ $('#pj-msg').textContent = 'JSON inválido: ' + err.message; return; }
  const unknown = steps.filter(s => !getExercise(s.id)).map(s => s.id);
  if(unknown.length){ $('#pj-msg').textContent = 'Ejercicios desconocidos: ' + unknown.join(', '); return; }
  const base = $('#pj-date').value || todayKey(), n = +$('#pj-repeat').value || 1;
  assignPlan(steps, { title: $('#pj-title').value.trim() || 'Plan del coach', dates: Array.from({ length: n }, (_, i) => addDays(base, i * 7)), method: $('#pj-method').value }, $('#pj-msg'));
};

// ---------- Propuesta de programación: sugerir → revisar → aprobar y publicar ----------
const fmtDay = k => { const d = new Date(k + 'T12:00:00'); return d.toLocaleDateString('es', { weekday:'short', day:'numeric', month:'short' }); };
const STATUS_LABEL = { sugerida:'Sugerida · sin guardar', pendiente:'Pendiente de aprobación', aprobada:'Aprobada y publicada', descartada:'Descartada' };
// ---------- Bloques publicados (js/blocks.js): lo aprobado queda bloqueado en la agenda del cliente ----------
const blockInfo = () => BK.blockStates(cur.proposals || [], cur.plans || [], todayKey());
const defaultStart = () => (cur && cur.loaded && BK.nextStart(blockInfo())) || PP.nextMonday();
const daysOf = dates => [...new Set(dates.map(d => new Date(d + 'T12:00:00').getDay()))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(d => PP.WEEKDAY[d]).join(', ');
// Estado de una propuesta para el coach (las aprobadas, deducido de lo que de verdad está en la agenda)
function stateLabel(st){
  const t = todayKey();
  switch(st.state){
    case 'en_curso': return `🔒 En curso · semana ${st.week || 1} de ${st.weeks}`;
    case 'proximo': return `🔒 Publicado · empieza el ${fmtDay(st.future[0])}`;
    case 'terminado': return 'Terminado';
    case 'reemplazado': return st.cutBy ? `Reemplazado desde el ${fmtDay(st.cutFrom)} por «${st.cutBy.title}»` : `Sesiones pendientes quitadas el ${fmtDay(st.cutFrom || t)}`;
    case 'sustituido': return st.dupOf ? 'Duplicado: se aprobó dos veces y vale la última aprobación' : `Sustituido por «${(st.by[0] || st.cutBy || {}).title || 'otro bloque'}»: sus sesiones ya no están en la agenda`;
    case 'retirado': return 'Sus sesiones ya no están en la agenda';
    default: return STATUS_LABEL[st.p.status] || st.p.status;
  }
}
const canRepublish = st => ['reemplazado', 'sustituido', 'retirado'].includes(st.state) && !st.dupOf && (st.p.sessions || []).some(x => x.date >= todayKey());
function renderBlocks(){
  const box = $('#pp-active'); if(!box || !cur) return;
  const gen = $('#pp-gen');
  if(!cur.loaded){ box.innerHTML = ''; return; }
  const S = blockInfo(), act = BK.activeBlocks(S), clash = BK.clashes(act);
  if(gen) gen.textContent = act.length ? 'Preparar el siguiente bloque' : 'Generar propuesta';
  if(!act.length){ box.innerHTML = ''; return; }
  const card = st => `<div class="pb-card${st.state === 'proximo' ? ' next' : ''}">
      <div class="pb-head"><span class="pb-kicker">${st.state === 'en_curso' ? 'Bloque activo' : 'Próximo bloque'}</span><span class="pill pb-lock">🔒 Publicado y bloqueado</span></div>
      <p class="pb-title">${esc(st.p.title || 'Bloque')}</p>
      <p class="muted small">Del ${esc(fmtDay(st.live[0]))} al ${esc(fmtDay(st.end))} · ${st.state === 'en_curso' ? `semana ${st.week || 1} de ${st.weeks}` : `${st.weeks} ${st.weeks === 1 ? 'semana' : 'semanas'}`} · ${st.future.length} ${st.future.length === 1 ? 'sesión pendiente' : 'sesiones pendientes'} · ${esc(daysOf(st.future))}</p>
      <div class="td-actions"><button type="button" class="btn ghost" data-blk-view="${esc(st.id)}">Ver sesiones</button>${clash.has(st.id) ? `<button type="button" class="link danger" data-blk-trim="${esc(st.id)}">Quitar sus sesiones pendientes</button>` : ''}</div>
    </div>`;
  box.innerHTML = act.map(card).join('')
    + (clash.size ? `<p class="td-flag">Hay ${clash.size} bloques publicados a la vez en su agenda (${act.filter(x => clash.has(x.id)).map(x => `«${esc(x.p.title || 'Bloque')}», ${esc(daysOf(x.future))}`).join(' y ')}): el cliente ve las sesiones de todos. Quita las sesiones pendientes del que sobre.</p>` : '')
    + `<p class="td-hint">Lo publicado no cambia al generar otra propuesta. El siguiente bloque empieza el <b>${esc(fmtDay(BK.nextStart(S, act)))}</b>.</p>`;
}
$('#pp-active').addEventListener('click', async e => {
  const v = e.target.closest('[data-blk-view]');
  if(v){
    const p = (cur.proposals || []).find(x => x.id === v.dataset.blkView); if(!p) return;
    review = structuredClone(p); setPropControls(null); renderLock(null); renderReview(); $('#pp-msg').textContent = '';
    $('#pp-review').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const t = e.target.closest('[data-blk-trim]'); if(!t) return;
  const st = blockInfo().find(x => x.id === t.dataset.blkTrim); if(!st || !st.future.length) return;
  if(!confirm(`Quitar las ${st.future.length} sesiones pendientes de «${st.p.title || 'Bloque'}» (del ${fmtDay(st.future[0])} al ${fmtDay(st.end)}).\n\nLas sesiones pasadas no cambian. El cliente dejará de verlas al abrir la app. ¿Quitar?`)) return;
  try{
    for(const d of st.future) await M.deleteDoc(M.doc(M.db, 'clients_dossier', cur.id, 'assigned_plans', d));
    await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'proposals', st.id), { cutFrom: st.future[0], cutBy: null, cutAt: Date.now() }, { merge: true });
    await Promise.all([loadPlans(), loadProposals()]);
    if(review && review.id === st.id) review = null;
    renderBlocks(); renderReview(); renderTestWeek();
    $('#pp-msg').textContent = `Sesiones pendientes de «${st.p.title || 'Bloque'}» quitadas de su agenda.`;
  }catch(err){ $('#pp-msg').textContent = err.message; }
});
function effectiveProgram(){
  const dv = IQ.derive(cur.intake);
  return { level: dv.level, age: dv.age, sex: dv.sex, objective: dv.objective || DEFAULT_OBJECTIVE, daysPerWeek: dv.daysPerWeek || 3,
    minutes: dv.minutes || 45, populations: dv.populations, equipment: dv.equipment, weekdays: dv.weekdays,
    sport: dv.sport, sportRole: dv.sportRole, sportSessions: dv.sportSessions, sportDays: dv.sportDays, inSeason: dv.inSeason, eventDate: dv.eventDate,
    ...cur.cp };
}
// ---------- Motor en cascada: todas las variables del cliente → decisiones con su porqué ----------
function cascadeFor(cp, date){
  return CS.cascade({ cp, intake: cur.intake, evals: cur.evals || [], jumps: cur.jumps || [], habits: cur.habits || {}, plans: cur.plans || [], now: todayKey(), date: date || todayKey(),
    approvedBefore: (cur.proposals || []).some(p => p.status === 'aprobada'), exclude: injuriesToExclude(cp.injuries || []) });
}
const fmtShort = k => new Date(k + 'T12:00:00').toLocaleDateString('es', { day:'numeric', month:'short' });
function macroHTML(C, at){
  const k = CS.mondayOf(at || todayKey());
  return `<div class="cs-macro" role="list">${C.macro.blocks.map(b => `<div class="cs-blk${k >= b.start && k < b.end ? ' now' : ''}" role="listitem"><b>${esc(b.label)}</b>
    <span>${b.weeks} sem. · ${esc(fmtShort(b.start))}</span></div>`).join('')}${C.macro.event ? `<div class="cs-blk"><b>🏁 ${esc(fmtShort(C.macro.event))}</b><span>fecha objetivo</span></div>` : '<div class="cs-blk"><b>↻</b><span>el ciclo se repite</span></div>'}</div>`;
}
const flagsHTML = C => C.flags.map(f => `<p class="cs-flag ${f.level}">${esc(f.text)}</p>`).join('');
function renderCascade(){
  const box = $('#cp-cascade'); if(!box || !cur) return;
  let C;
  try{ C = cascadeFor({ ...effectiveProgram(), ...readProgram() }); }
  catch(err){ box.innerHTML = `<p class="muted small">No se pudo calcular: ${esc(err.message)}</p>`; return; }
  box.innerHTML = `<div class="cs-head"><h3>Lo que decide el sistema</h3><span class="cs-mode">Modo: ${esc(C.modeLabel)}</span></div>
    <p class="cs-arch">${esc(C.arch)}${C.block ? ` Ahora: <b>${esc(C.block.label)}</b>, semana ${C.block.week} de ${C.block.weeks}.` : ''}</p>
    ${flagsHTML(C)}${macroHTML(C)}
    ${C.layers.map((l, i) => `<details class="cs-layer"><summary>${i + 1} · ${esc(l.label)} <small>${esc(l.items[0] ? l.items[0].v : '—')}</small></summary>
      ${l.items.map(it => `<div class="cs-item"><span>${esc(it.k)}</span><b>${esc(it.v)}</b>${it.why ? `<em>${esc(it.why)}</em>` : ''}</div>`).join('')}</details>`).join('')}`;
}
function setPropControls(p){
  $('#pp-start').value = p ? p.start : defaultStart();
  $('#pp-method').value = p && p.method ? p.method : ''; methodHint();
  $('#pp-block').value = p && p.block && p.blockManual ? p.block : '';
  const C = cascadeFor(effectiveProgram(), $('#pp-start').value);
  $('#pp-weeks').value = String(p ? p.weeks : Math.min(8, Math.max(1, C.block ? C.block.weeksLeft : 4)));
  const cp = C.program;
  // Días posibles: los que dijo en el cuestionario y los que ya entrena; la fuerza evita los días de su deporte
  const avail = [...new Set([...(IQ.derive(cur.intake).weekdays || []), ...(cp.weekdays || [])])];
  const days = p ? p.weekdays : PP.pickWeekdays(Math.min(6, Math.max(1, +cp.daysPerWeek || 3)), avail, cp.engine.sportDays || []);
  $$('#pp-days [data-wd]').forEach(b => b.classList.toggle('on', days.includes(+b.dataset.wd)));
  renderMacro(C);
}
// Inicio o bloque elegido a mano → semanas por defecto y macrociclo resaltado
function syncBlockControls(){
  if(!cur) return;
  const C = cascadeFor(effectiveProgram(), $('#pp-start').value || defaultStart()), manual = $('#pp-block').value;
  $('#pp-weeks').value = String(Math.min(8, Math.max(1, manual ? CS.BLOCKS[manual].weeks : (C.block ? C.block.weeksLeft : 4))));
  renderMacro(C);
}
function renderMacro(C){
  const box = $('#pp-macro'); if(!box) return;
  const at = $('#pp-start').value || defaultStart();
  box.innerHTML = `<p class="td-hint"><b>Macrociclo · ${esc(C.modeLabel)}</b>${C.macroStarted ? '' : ' · empieza con este bloque al aprobarlo'}</p>${flagsHTML(C)}${macroHTML(C, at)}`;
}
function buildFromControls(){
  const start = $('#pp-start').value || defaultStart();
  const C = cascadeFor(effectiveProgram(), start);
  const weekdays = $$('#pp-days .chip.on').map(b => +b.dataset.wd);
  if(!weekdays.length){ $('#pp-msg').textContent = 'Elige al menos un día.'; return null; }
  const manual = $('#pp-block').value, block = manual || (C.block && C.block.type) || null;
  const cp = { ...C.program, block };
  // Escalón de los ejercicios: uno más por cada bloque que llegó al cliente (fijo dentro del bloque; los duplicados no cuentan)
  const tierStep = BK.reachedCount(blockInfo());
  const p = PP.buildProposal(cp, { start, weeks: +$('#pp-weeks').value, weekdays, exclude: injuriesToExclude(cp.injuries || []), method: $('#pp-method').value, tierStep });
  // Para fijar el macrociclo al aprobar el primer bloque (y rehacerlo si cambian objetivo, deporte, fecha o temporada)
  Object.assign(p, { blockManual: !!manual, macroKey: C.macroKey, macroStart: C.macro.start, macroAdapt: C.adapt, cascadeMode: C.mode,
    flags: C.flags.map(f => f.text) });
  return p;
}
// Al abrir Programación: muestra la propuesta pendiente; con un bloque publicado en curso no sugiere nada encima
// (el siguiente se prepara a mano y empieza al terminar); sin bloque, genera una sugerencia sin guardar
function ensureSuggestion(){
  if(!cur) return;
  if(!cur.loaded){ $('#pp-msg').textContent = 'Cargando su programación…'; return; }
  renderBlocks();
  if(review){ renderReview(); return; }
  const pending = (cur.proposals || []).find(p => p.status === 'pendiente');
  if(pending){ review = structuredClone(pending); setPropControls(review); renderReview(); return; }
  setPropControls(null);
  if(BK.activeBlocks(blockInfo()).length){
    renderReview();
    $('#pp-msg').textContent = `Su bloque está publicado y bloqueado: generar otra propuesta no cambia su agenda. «Preparar el siguiente bloque» empieza el ${fmtDay(defaultStart())}, al terminar.`;
    return;
  }
  review = buildFromControls();
  if(review) renderReview();
  $('#pp-msg').textContent = cur.cp.updatedAt ? 'Sugerencia generada con su programa. Revísala, ajústala y apruébala.'
    : 'Sugerencia generada con el cuestionario. Te conviene guardar antes el programa en la pestaña «Programa».';
}
$('#pp-gen').onclick = () => {
  if(review && review.status === 'pendiente' && !confirm('Ya hay una propuesta pendiente. ¿Generar una nueva sugerencia (la pendiente se conserva)?')) return;
  const p = buildFromControls(); if(!p) return;
  review = p; renderLock(null); renderReview(); $('#pp-msg').textContent = 'Nueva sugerencia generada (aún sin guardar).';
};
function sessionStepsHTML(s, si, ro = false){
  let html = '<div class="td-step-head"><span>Ejercicio</span><span>Series</span><span>Reps / seg</span><span>Desc. (s)</span><span></span></div>', last = '';
  s.steps.forEach((st, k) => {
    const ex = getExercise(st.id) || { name: st.id, emoji: '' };
    if(st.phase !== last){ html += `<div class="td-phase">${esc(phaseLabel(st))}</div>`; last = st.phase; }
    const hold = st.mode === 'hold';
    const pat = st.phase === 'main' && (st.pat || patternOf(st.id)), lvl = pat && tierOf(st.id);
    const meta = [pat && `${PATTERN_LABEL[pat]} · escalón ${lvl}`, st.fmt && !st.fmt.cls && st.fmt.label, st.phase === 'tech' && st.fn, st.cat !== 'Técnica' && st.cat, st.rir && 'RIR ' + st.rir, !st.fmt && st.fn, ...(st.phase === 'main' ? methodTags(ex) : [])].filter(Boolean).join(' · ');
    const sw = !ro && (st.phase === 'main' || st.phase === 'core') ? `<button type="button" class="sw" data-swap="${si}:${k}">⇄ Cambiar</button>` : '';
    html += `<div class="td-step" data-s="${si}" data-k="${k}">
      <span class="nm">${ex.emoji || ''} ${esc(ex.name)}<small>${esc(meta)}</small>${sw}</span>
      <label class="f"><span>Series</span><input type="number" min="1" max="10" data-f="sets" value="${st.sets || 1}" aria-label="Series" /></label>
      <label class="f"><span>${hold ? 'Seg.' : 'Reps'}</span><input type="text" data-f="${hold ? 'secs' : 'reps'}" value="${esc(hold ? st.secs : st.reps)}" aria-label="${hold ? 'Segundos' : 'Repeticiones'}" /></label>
      <label class="f"><span>Desc. (s)</span><input type="number" min="0" max="600" step="5" data-f="rest" value="${st.rest ?? ''}" placeholder="—" aria-label="Descanso" /></label>
      <button class="x" title="Quitar" data-del="${si}:${k}">✕</button></div>`;
  });
  return html;
}
// Ficha técnica: por qué el plan es así (parámetros, lógica de selección, dosis, progresión y evidencia)
function renderFicha(){
  const box = $('#pp-ficha'), open = !!review && !box.hidden;
  $('#pp-ficha-btn').setAttribute('aria-expanded', String(open)); $('#pp-ficha-print').hidden = !open;
  if(!open){ box.innerHTML = ''; return; }
  try{
    const C = cascadeFor(effectiveProgram(), review.start);
    box.innerHTML = fichaHTML(buildFicha({ cp: { ...C.program, block: review.block }, derived: IQ.derive(cur.intake), proposal: review, cascade: C,
      clientName: cur.user.name || cur.user.email || '' }));
  }catch(err){ box.innerHTML = `<p class="muted small">No se pudo generar la ficha: ${esc(err.message)}</p>`; }
}
$('#pp-ficha-btn').onclick = () => { $('#pp-ficha').hidden = !$('#pp-ficha').hidden; renderFicha(); };
$('#pp-ficha-print').onclick = () => window.print();
// ---------- Volumen semanal por músculo (el objetivo lo calcula el sistema: js/volume.js) ----------
const fmtN = v => String(v).replace('.', ',');
const VOL_LABEL = { ok:'En rango', bajo:'Bajo', alto:'Alto', sin:'Sin ejercicio con su equipo', opcional:'Opcional', reducido:'Reducido a propósito' };
let volWeek = null, volOpen = true;
function volTargets(p){
  if(p.volume && p.volume.targets) return p.volume.targets;
  const C = cascadeFor(effectiveProgram(), p.start);
  return PP.targetsFor({ ...C.program, block: p.block });
}
function renderVolume(){
  const box = $('#pp-volume'), p = review; if(!box) return;
  if(!p || !p.sessions.length){ box.innerHTML = ''; return; }
  if(p.method === 'clase'){
    box.innerHTML = `<div class="td-vol"><p><b>Clase funcional / cross training</b></p><p class="td-hint">Cada sesión: calentamiento (movilidad y activación neuromuscular), técnica de un patrón en EMOM (rota por día: bisagra, sentadilla, empuje, tracción), WOD con empuje, tracción, sentadilla, bisagra y un ejercicio metabólico, core y vuelta a la calma. El trabajo se mide por las vueltas o el tiempo del WOD, no por series por músculo. La semana base acorta el WOD (80 %), las de progreso lo repiten para medir la mejora y la descarga lo deja en el 60 %.</p></div>`;
    return;
  }
  const T = volTargets(p), weeks = [...new Set(p.sessions.map(s => s.week))].sort((a, b) => a - b);
  const ref = (p.sessions.find(s => ['progreso', 'mantener', 'afinar'].includes(s.phase)) || p.sessions[0]).week;
  if(!weeks.includes(volWeek)) volWeek = ref;
  const pub = pubWeek(p, volWeek), ss = pub || p.sessions.filter(s => s.week === volWeek), rows = V.volumeReport(ss, T, p.templates || null);
  const plan = PP.weekPlan(p, ss), off = plan ? V.weekOff(ss, plan.goal) : [];
  if(plan) rows.forEach(r => { r.goal = plan.goal[r.m]; });
  // Base, descarga y puesta a punto bajan el volumen a propósito: por debajo del rango no es un fallo
  const reduced = ss[0] && ['base', 'descarga', 'afinar'].includes(ss[0].phase);
  if(reduced) rows.forEach(r => { if(r.status === 'bajo') r.status = 'reducido'; });
  const live = rows.filter(r => !['sin', 'opcional'].includes(r.status)), okN = live.filter(r => r.status === 'ok' || r.status === 'reducido').length;
  const scale = Math.max(1, ...rows.map(r => Math.max(r.max, r.sets))) * 1.1, pct = x => Math.round(Math.min(100, x / scale * 100) * 10) / 10;
  const log = (p.volume && p.volume.log) || [];
  box.innerHTML = `<details class="td-vol"${volOpen ? ' open' : ''}><summary>Volumen semanal por músculo <small>${reduced ? 'volumen reducido a propósito' : `${okN} de ${live.length} en rango`} · semana ${volWeek}${ss[0] ? ' · ' + esc(ss[0].phaseLabel) : ''}</small></summary>
    <div class="chips td-vol-weeks">${weeks.map(w => `<button type="button" class="chip${w === volWeek ? ' on' : ''}" data-volw="${w}">S${w}</button>`).join('')}</div>
    ${planHTML(p, plan, off, volWeek, !!pub)}
    <div class="td-vol-rows">${rows.map(r => `<div class="td-vol-row ${r.status}${r.goal != null && Math.abs(r.sets - r.goal) > 1 ? ' off' : ''}">
      <span class="m">${esc(r.m)}</span>
      <span class="bar" aria-hidden="true"><i class="band" style="left:${pct(r.min)}%;width:${Math.max(0, pct(r.max) - pct(r.min))}%"></i><i class="val" style="width:${pct(r.sets)}%"></i>${r.goal != null && r.goal > 0 ? `<i class="goal" style="left:${pct(r.goal)}%"></i>` : ''}</span>
      <span class="n"><b>${fmtN(r.sets)}</b> / ${r.min}-${r.max}${r.goal != null && r.goal > 0 ? `<small>plan ${fmtN(r.goal)}</small>` : ''}</span><span class="st">${esc(VOL_LABEL[r.status])}</span></div>`).join('')}</div>
    ${rows.filter(r => r.heavySession).map(r => `<p class="td-hint">⚠️ ${esc(r.m)}: ${fmtN(r.maxSession)} series en una sesión; más de ~10 rinden menos, mejor repartirlas en dos días.</p>`).join('')}
    <p class="td-hint">Cada serie de fuerza cuenta 1 para el músculo principal del ejercicio y ½ para el secundario (los de potencia no cuentan). La semana de base empieza más baja; la primera de progreso es la referencia (la marca vertical es el plan de cada músculo); cada semana de progreso siguiente suma un 10 % de series por músculo (mín. 1) sin pasar del máximo, y la descarga baja a la mitad.</p>
    <details class="td-vol-why"><summary class="muted small">Por qué este objetivo${log.length ? ` · ${log.length} ajustes automáticos` : ''}</summary>
      <ul>${T.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul>
      ${log.length ? `<p class="td-hint"><b>Lo que ajustó el sistema para cumplirlo:</b></p><ul>${log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
    </details></details>`;
  box.querySelector('.td-vol').addEventListener('toggle', e => { volOpen = e.target.open; });
}
$('#pp-volume').addEventListener('click', e => {
  const vw = e.target.closest('[data-volw]'); if(vw){ volWeek = +vw.dataset.volw; renderVolume(); return; }
  const bw = e.target.closest('[data-balw]');
  if(bw && review){
    const w = +bw.dataset.balw, ss = review.sessions.filter(s => s.week === w), r = PP.planWeekSessions(review, ss);
    if(!r) return;
    ss.forEach(s => { s.estMin = r.minutesOf(s); });
    volWeek = w; renderReview(); $('#pp-msg').textContent = balanceMsg(r.log, w);
    return;
  }
  const bp = e.target.closest('[data-balpub]'); if(bp && review) balancePublished(+bp.dataset.balpub);
});
// Sesiones publicadas de una semana de una propuesta aprobada (con los datos de la propuesta que no se publican)
function pubWeek(p, w){
  if(!p || p.status !== 'aprobada' || !p.id) return null;
  const pub = (cur.plans || []).filter(x => x.proposalId === p.id && x.week === w);
  if(!pub.length) return null;
  const ps = p.sessions.filter(s => s.week === w);
  return pub.map(x => { const s = ps.find(y => y.date === x.date) || {};
    return { ...structuredClone(x), slot: s.slot ?? Math.max(0, (p.weekdays || []).indexOf(new Date(x.date + 'T12:00:00').getDay())), phase: x.phase || s.phase, overload: x.overload ?? s.overload, minutes: x.minutes || p.minutes };
  }).sort((a, b) => a.date.localeCompare(b.date));
}
// Plan de la semana: referencia o sobrecarga, y si se aparta, el botón para equilibrarla
function planHTML(p, plan, off, w, published){
  if(!plan) return '';
  const ro = p.status === 'aprobada' || p.status === 'descartada';
  const what = plan.k > 0 ? `<b>Sobrecarga planificada</b>: ${plan.k > 1 ? plan.k + ' × ' : ''}+10 % de series por músculo sobre la semana de referencia (mín. +1), sin pasar del máximo de su rango; la sesión puede durar hasta un 10 % más.`
    : '<b>Semana de referencia</b>: el volumen planificado del bloque para cada músculo.';
  const btn = !off.length ? '' : !ro ? `<button type="button" class="btn ghost td-bal" data-balw="${w}">Equilibrar la semana ${w}</button>`
    : published && p.status === 'aprobada' ? `<button type="button" class="btn ghost td-bal" data-balpub="${w}">Equilibrar la semana ${w} publicada</button><span class="muted small"> Las sesiones ya pasadas no se tocan.</span>` : '';
  return `<p class="td-hint">${what}</p>${off.length ? `<p class="td-flag">La semana ${w} se aparta de su plan: ${off.map(o => `${esc(o.m)} ${fmtN(o.sets)} (plan ${fmtN(o.goal)})`).join(' · ')}.</p>${btn}` : '<p class="td-ok">La semana cumple su plan (±1 serie por músculo).</p>'}`;
}
const balDay = k => new Date(k + 'T12:00:00').toLocaleDateString('es', { weekday: 'short', day: 'numeric' });
// Cambios agrupados por sesión y ejercicio: «Sentadilla (mar 15): −2 series»
function balanceLines(log){
  const g = new Map();
  for(const x of log){ const k = `${x.date || ''}|${x.id}`; g.set(k, { ...x, n: ((g.get(k) || {}).n || 0) + x.d }); }
  return [...g.values()].filter(x => x.n).sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .map(x => `${(getExercise(x.id) || {}).name || x.id}${x.date ? ` (${balDay(x.date)})` : ''}: ${x.n > 0 ? '+' : '−'}${Math.abs(x.n)} ${Math.abs(x.n) === 1 ? 'serie' : 'series'}`);
}
function balanceMsg(log, w){
  if(!log.length) return `La semana ${w} no cambió: ya estaba en su plan o no queda tiempo en sus sesiones para más series.`;
  const up = log.filter(x => x.d > 0).length, down = log.length - up, lines = balanceLines(log);
  return `Semana ${w} equilibrada: ${up ? `${up} ${up === 1 ? 'serie más' : 'series más'}` : ''}${up && down ? ' y ' : ''}${down ? `${down} ${down === 1 ? 'serie menos' : 'series menos'}` : ''}. ${lines.slice(0, 6).join(' · ')}${lines.length > 6 ? ' …' : ''}`;
}
// Equilibra una semana ya publicada: solo cambia las series de las sesiones de hoy en adelante
async function balancePublished(w){
  const p = review, ss = pubWeek(p, w); if(!ss) return;
  const today = todayKey(), before = new Map(ss.map(s => [s.date, JSON.stringify(s.steps)]));
  const r = PP.planWeekSessions(p, ss, { locked: s => s.date < today });
  const changed = r ? ss.filter(s => JSON.stringify(s.steps) !== before.get(s.date)) : [];
  if(!changed.length){ $('#pp-msg').textContent = `La semana ${w} no cambió: sus sesiones pendientes ya están en el plan, no tienen tiempo para más series o ya pasaron.`; return; }
  if(!confirm(`Se ajustarán las series de ${changed.length} ${changed.length === 1 ? 'sesión publicada' : 'sesiones publicadas'} de la semana ${w}:\n\n${balanceLines(r.log).join('\n')}\n\nNo cambia ningún ejercicio. El cliente verá el ajuste al abrir la app. ¿Aplicar?`)) return;
  $('#pp-msg').textContent = 'Guardando…';
  try{
    for(const s of changed){
      await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'assigned_plans', s.date), clean({ steps: s.steps, estMin: r.minutesOf(s), balancedAt: Date.now() }), { merge: true });
      const ps = p.sessions.find(x => x.date === s.date); if(ps){ ps.steps = structuredClone(s.steps); ps.estMin = r.minutesOf(s); }
    }
    await saveProposal('aprobada'); await loadPlans();
    volWeek = w; renderReview(); $('#pp-msg').textContent = balanceMsg(r.log, w) + ' Publicado.';
  }catch(err){ $('#pp-msg').textContent = err.message; }
}
const sessMeta = s => `${s.steps.length} ejercicios${s.estMin ? ' · ~' + s.estMin + ' min' : ''}${s.method ? ' · ' + (METHODS[s.method] || METHODS.circuito).label.toLowerCase() : ''}`;
// Segundos de la fuerza de una sesión (para recalcular la duración tras editarla)
const mainSec = s => V.templateSeconds({ nonMainSec: 0, steps: s.steps, method: s.method });
function retime(s, before){ if(s.estMin) s.estMin = Math.max(1, Math.round(s.estMin + (mainSec(s) - before) / 60)); }

// ---------- Cambiar, añadir o quitar ejercicios de la propuesta ----------
const PH_SETS = { base:2, progreso:3, descarga:2, afinar:2, mantener:3 };
const PH_ORDER = ['warmup', 'tech', 'main', 'cond', 'core', 'cardio', 'cooldown'];
function pickCtx(s){   // equipo, exclusiones y nivel del día (los de su plantilla)
  const pk = review.templates && review.templates[s.slot] && review.templates[s.slot].pick;
  if(pk) return { caps: new Set(pk.caps), exclude: new Set(pk.exclude || []), level: pk.level, populations: pk.populations || [], role: pk.role, block: pk.block };
  const cp = effectiveProgram();
  return { caps: capsFromDetail(new Set(['bodyweight', ...(cp.equipment || [])])), exclude: injuriesToExclude(cp.injuries || []), level: cp.level || 'intermedio',
    populations: cp.populations || [], role: s.role, block: s.block };
}
function pickerOptions(s, st){
  const ctx = pickCtx(s), have = new Set(s.steps.map(x => x.id));
  const all = EXERCISES.filter(e => !e.dup && !['stretch', 'cardio'].includes(e.group) && usableWith(e, ctx.caps) && !ctx.exclude.has(e.id)
    && !(e.technical && ctx.level !== 'avanzado') && !have.has(e.id));
  const used = new Set(), groups = [];
  const take = (label, xs) => { xs = xs.filter(e => !used.has(e)); xs.forEach(e => used.add(e)); if(xs.length) groups.push([label, xs]); };
  if(st){
    const pat = st.phase === 'main' && (st.pat || patternOf(st.id)), prim = V.primaryOf(st.id);
    if(pat) take(`Mismo patrón (${PATTERN_LABEL[pat]})`, all.filter(e => patternOf(e.id) === pat));
    if(prim) take(`Mismo músculo principal (${prim})`, all.filter(e => V.primaryOf(e.id) === prim));
    if(st.phase === 'core') take('Core', all.filter(e => e.group === 'core'));
  }
  // Por músculo principal: primero los que esta semana van por debajo del objetivo
  const refWeek = (review.sessions.find(x => ['progreso', 'mantener', 'afinar'].includes(x.phase)) || s).week;   // semana tipo
  const rep = V.volumeReport(review.sessions.filter(x => x.week === refWeek), volTargets(review), review.templates || null);
  const low = new Set(rep.filter(r => r.status === 'bajo').map(r => r.m));
  [...V.MUSCLES].sort((a, b) => low.has(b) - low.has(a)).forEach(m => take(`${m}${low.has(m) ? ' · le falta volumen' : ''}`, all.filter(e => V.primaryOf(e.id) === m)));
  take('Core', all.filter(e => e.group === 'core'));
  take('Otros', all);
  return groups.map(([l, xs]) => `<optgroup label="${esc(l)}">${xs.sort((a, b) => a.name.localeCompare(b.name, 'es')).map(e => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</optgroup>`).join('');
}
function closePicker(){ $$('#pp-weeks-box .td-pick').forEach(x => x.remove()); }
function openPicker(si, k){
  closePicker();
  const s = review.sessions[si], st = k >= 0 ? s.steps[k] : null;
  const anchor = st ? $(`#pp-weeks-box .td-step[data-s="${si}"][data-k="${k}"]`) : $(`#pp-weeks-box [data-add="${si}"]`).closest('.td-sess-actions');
  if(!anchor) return;
  anchor.insertAdjacentHTML('afterend', `<div class="td-pick" data-s="${si}" data-k="${k}">
    <label class="k">${st ? `Cambiar «${esc((getExercise(st.id) || {}).name || st.id)}» por` : 'Añadir un ejercicio'}</label>
    <select aria-label="Ejercicio">${pickerOptions(s, st)}</select>
    <label class="td-pick-all"><input type="checkbox" checked> En todas las semanas de este día (${esc(PP.WEEKDAY[s.weekday] || '')})</label>
    <div class="td-actions"><button type="button" class="btn accent" data-pick-ok>${st ? 'Cambiar' : 'Añadir'}</button>${st ? '<button type="button" class="btn ghost" data-pick-del>Quitar</button>' : ''}<button type="button" class="link" data-pick-cancel>Cancelar</button></div></div>`);
}
// Paso nuevo con la dosis del bloque y la fase de esa semana (si reemplaza a otro, conserva sus series)
function makeStep(ex, s, base){
  const ctx = pickCtx(s), phase = base ? base.phase : (ex.group === 'core' ? 'core' : 'main');
  const sets = base ? base.sets : (phase === 'core' ? 2 : (PH_SETS[s.phase] || 3));
  if(ex.type === 'hold') return clean({ id: ex.id, phase, mode: 'hold', sets, secs: Math.min(ex.holdDefault || 30, 45), rest: phase === 'core' ? 45 : (base && base.rest) || 90 });
  if(phase !== 'main') return clean({ id: ex.id, phase, mode: 'reps', sets, reps: '10-12', rest: 45 });
  const d = stepDose(ex, ctx.populations, ctx.level, s.block || ctx.block, s.role || ctx.role, ctx.caps);
  return clean({ id: ex.id, phase, mode: 'reps', sets, reps: `${d.reps[0]}-${d.reps[1]}`, rest: d.rest, restMax: d.restMax || undefined,
    rir: PP.shiftRir(d.rir, s.phase === 'base' ? 1 : s.phase === 'descarga' ? 2 : 0), cat: d.cat });
}
function insertStep(steps, st){ const oi = PH_ORDER.indexOf(st.phase); const at = steps.findIndex(x => PH_ORDER.indexOf(x.phase) > oi); steps.splice(at < 0 ? steps.length : at, 0, st); }
// Aplica un cambio a la sesión (o a ese día en todas las semanas y a su plantilla), en la misma posición dentro de su fase
function editSlot(si, all, fn, k){
  const s0 = review.sessions[si], st0 = k >= 0 ? s0.steps[k] : null, phase = st0 ? st0.phase : null;
  const pos = st0 ? s0.steps.filter(x => x.phase === phase).indexOf(st0) : -1;
  for(const s of all ? review.sessions.filter(x => x.slot === s0.slot) : [s0]){ const b = mainSec(s); fn(s.steps, pos, phase, s); retime(s, b); }
  const t = all && review.templates && review.templates[s0.slot];
  if(t) fn(t.steps, pos, phase, { ...s0, phase: 'progreso' });
}

function renderReview(){
  const p = review, box = $('#pp-weeks-box');
  show('#pp-review', !!p);
  if(!p){ return; }
  renderFicha();
  $('#pp-title').value = p.title || '';
  const st = p.status === 'aprobada' && p.id && cur.loaded ? blockInfo().find(x => x.id === p.id) : null;
  $('#pp-status').textContent = st ? (['en_curso', 'proximo'].includes(st.state) ? '🔒 Publicada y bloqueada' : stateLabel(st)) : STATUS_LABEL[p.status] || p.status;
  const ro = p.status === 'aprobada' || p.status === 'descartada';
  const dates = p.sessions.map(s => s.date).sort();
  const tiers = [...new Set(p.sessions.map(s => s.tier).filter(Boolean))];
  $('#pp-summary').textContent = p.sessions.length
    ? `${p.sessions.length} sesiones · ${p.weekdays.map(d => PP.WEEKDAY[d]).join(', ')} · del ${fmtDay(dates[0])} al ${fmtDay(dates[dates.length - 1])}`
      + (tiers.length === 1 ? ` · escalón ${tiers[0]} en todo el bloque (el siguiente bloque sube uno) con rotación del equipo disponible`
        : tiers.length ? ` · escalones ${Math.min(...tiers)}→${Math.max(...tiers)} con rotación del equipo disponible` : '')
    : 'Sin sesiones.';
  const weeks = [...new Set(p.sessions.map(s => s.week))].sort((a, b) => a - b);
  box.innerHTML = weeks.map(w => {
    const ss = p.sessions.map((s, i) => [s, i]).filter(([s]) => s.week === w);
    return `<details class="td-week" ${w === weeks[0] ? 'open' : ''}><summary>Semana ${w} · ${esc(ss[0][0].phaseLabel)}${ss[0][0].tier ? ` · escalón ${ss[0][0].tier}` : ''}<small>${ss.length} sesiones</small></summary>
      ${ss.map(([s, i]) => `<details class="td-sess"><summary><b>${esc(fmtDay(s.date))}</b><span>${esc(GROUPS[s.group]?.label || s.group)}</span>
        <span class="muted small" data-est="${i}">${sessMeta(s)}</span></summary>
        <div class="td-sess-body">${(s.notes || []).map(n => `<p class="td-hint">${esc(n)}</p>`).join('')}
          <div class="td-steps">${sessionStepsHTML(s, i, ro)}</div>
          ${ro ? '' : `<div class="td-sess-actions"><button class="link" data-add="${i}">+ Añadir ejercicio</button><button class="link" data-regen="${s.slot}">Regenerar este día en todas las semanas</button><button class="link danger" data-rmsess="${i}">Quitar esta sesión</button></div>`}
        </div></details>`).join('')}</details>`;
  }).join('');
  box.querySelectorAll('input').forEach(inp => { inp.disabled = ro; });
  renderVolume();
  $('#pp-approve').hidden = ro; $('#pp-save').hidden = ro; $('#pp-discard').hidden = ro;   // lo aprobado está bloqueado: no se descarta desde aquí
  $('#pp-title').disabled = ro;
}
// Edición en línea de la propuesta
$('#pp-weeks-box').addEventListener('change', e => {
  const inp = e.target.closest('input[data-f]'); if(!inp || !review) return;
  const row = inp.closest('.td-step'), si = +row.dataset.s, sess = review.sessions[si], st = sess.steps[+row.dataset.k], v = inp.value.trim();
  const before = mainSec(sess);
  if(inp.dataset.f === 'reps') st.reps = v || st.reps;
  else if(inp.dataset.f === 'rest'){ if(v === '') delete st.rest; else st.rest = Math.max(0, +v || 0); }
  else st[inp.dataset.f] = Math.max(1, parseInt(v, 10) || 1);
  retime(sess, before); const el = $(`#pp-weeks-box [data-est="${si}"]`); if(el) el.textContent = sessMeta(sess);
  renderVolume();
});
$('#pp-weeks-box').addEventListener('click', e => {
  if(!review) return;
  const del = e.target.closest('[data-del]');
  if(del){ const [si, k] = del.dataset.del.split(':').map(Number); const sess = review.sessions[si], b = mainSec(sess); sess.steps.splice(k, 1); retime(sess, b); renderReview(); reopen(si); return; }
  const sw = e.target.closest('[data-swap]');
  if(sw){ const [si, k] = sw.dataset.swap.split(':').map(Number); openPicker(si, k); return; }
  const ad = e.target.closest('[data-add]');
  if(ad){ openPicker(+ad.dataset.add, -1); return; }
  if(e.target.closest('[data-pick-cancel]')){ closePicker(); return; }
  const ok = e.target.closest('[data-pick-ok], [data-pick-del]');
  if(ok){
    const box = ok.closest('.td-pick'), si = +box.dataset.s, k = +box.dataset.k, all = box.querySelector('input[type=checkbox]').checked;
    if(ok.matches('[data-pick-del]')) editSlot(si, all, (steps, pos, phase) => { const l = steps.filter(x => x.phase === phase); if(l[pos]) steps.splice(steps.indexOf(l[pos]), 1); }, k);
    else{
      const ex = getExercise(box.querySelector('select').value); if(!ex) return;
      if(k >= 0) editSlot(si, all, (steps, pos, phase, s) => { const l = steps.filter(x => x.phase === phase); if(l[pos]) steps[steps.indexOf(l[pos])] = makeStep(ex, s, l[pos]); }, k);
      else editSlot(si, all, (steps, pos, phase, s) => insertStep(steps, makeStep(ex, s, null)), -1);
    }
    renderReview(); reopen(si);
    $('#pp-msg').textContent = all ? `Cambio aplicado a ese día en todas las semanas.` : 'Cambio aplicado a esta sesión.';
    return;
  }
  const vw = e.target.closest('[data-volw]');
  if(vw){ volWeek = +vw.dataset.volw; renderVolume(); return; }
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
// Cuerpo de una sesión publicada (lo que lee la app del cliente)
const planDoc = (p, s) => clean({
  planId: s.date, date: s.date, clientId: cur.id, trainerId: meUid, title: s.title, goal: p.zone || (OBJECTIVES[p.objective] || {}).zone || 'progreso',
  objective: p.objective, minutes: s.minutes, estMin: s.estMin, steps: s.steps, notes: s.notes, week: s.week, phaseLabel: s.phaseLabel,
  block: s.block || null, role: s.role || null, test: !!s.test, phase: s.phase || null, overload: s.overload || null, method: s.method || 'circuito',
  proposalId: p.id, status: 'publicado', createdAt: Date.now(),
});
// Quita las sesiones pendientes de los bloques que se reemplazan (desde `from`) y deja constancia en cada uno
async function cutBlocks(cf, byId){
  for(const b of cf.blocks){
    for(const d of b.removeOnly) await M.deleteDoc(M.doc(M.db, 'clients_dossier', cur.id, 'assigned_plans', d));
    await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'proposals', b.id), { cutFrom: cf.from, cutBy: byId, cutAt: Date.now() }, { merge: true });
  }
}
const n1 = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// Candado: una propuesta que pisa un bloque publicado no se publica encima. Dos salidas: empezar al terminar o reemplazar.
function renderLock(p, cf){
  const box = $('#pp-lock'); if(!box) return;
  if(!cf){ box.innerHTML = ''; return; }
  const names = cf.blocks.map(b => `«${esc(b.title)}»`).join(' y '), dup = cf.blocks.some(b => b.dup);
  const after = BK.nextStart(null, cf.blocks.map(b => b.state));
  box.innerHTML = `<div class="pb-lockbox" role="alert">
    <p><b>🔒 Estas fechas ya son del bloque ${names}, publicado.</b> ${dup ? 'Es un duplicado: mismo inicio y mismos días que lo ya publicado. Si no querías cambiar nada, descarta esta propuesta.' : 'Para no cambiarle el plan al cliente sin querer, esta propuesta no se publica encima.'}</p>
    <div class="td-actions"><button type="button" class="btn accent" data-lock-after="${esc(after)}">Empezar el ${esc(fmtDay(after))}, al terminar</button>
      <button type="button" class="btn ghost" data-lock-replace>Reemplazar desde el ${esc(fmtDay(cf.from))}</button></div>
    <p class="muted small">Reemplazar quita ${n1(cf.removeCount, 'sesión pendiente', 'sesiones pendientes')} de ${names} (desde el ${esc(fmtDay(cf.from))}) y publica ${n1(cf.publish.length, 'sesión nueva', 'sesiones nuevas')}. Las sesiones pasadas no se tocan.</p>
  </div>`;
}
function approveWarn(p){
  const fl = cascadeFor(effectiveProgram(), p.start).flags;
  const block = fl.filter(f => f.level === 'bloqueo' || f.id === 'sin_valoracion').map(f => f.text);
  return block.length ? `⚠️ ${block.join(' ')}\n\n` : '';
}
let publishing = false;
async function publishProposal(p, cf, replace){
  if(publishing) return;
  const warn = approveWarn(p), names = cf.blocks.map(b => `«${b.title}»`).join(' y ');
  const ok = replace
    ? confirm(`${warn}Reemplazar ${names} desde el ${fmtDay(cf.from)}:\n\n· Se quitan ${n1(cf.removeCount, 'sesión pendiente', 'sesiones pendientes')} de ${names}.\n· Se publican ${n1(cf.publish.length, 'sesión nueva', 'sesiones nuevas')} de «${p.title || 'Bloque'}».\n· Las sesiones ya pasadas no cambian.${cf.manual.length ? `\n· ${n1(cf.manual.length, 'sesión suelta', 'sesiones sueltas')} en esas fechas se reemplaza${cf.manual.length === 1 ? '' : 'n'}.` : ''}\n\nEl cliente verá el cambio al abrir la app. ¿Reemplazar?`)
    : confirm(`${warn}Se publicarán ${n1(cf.publish.length, 'sesión', 'sesiones')} en la agenda del cliente.${cf.manual.length ? `\n${n1(cf.manual.length, 'sesión suelta', 'sesiones sueltas')} en esas fechas se reemplaza${cf.manual.length === 1 ? '' : 'n'}.` : ''}${cf.past ? `\n${n1(cf.past, 'fecha pasada ya tiene', 'fechas pasadas ya tienen')} sesión y no se toca${cf.past === 1 ? '' : 'n'}.` : ''}\nQuedará bloqueado: generar otra propuesta no lo cambia.\n¿Aprobar?`);
  if(!ok) return;
  publishing = true; $('#pp-approve').disabled = true; $('#pp-msg').textContent = 'Publicando…';
  try{
    if(!p.id) p.id = 'prop-' + Date.now();
    if(replace) await cutBlocks(cf, p.id);
    for(const s of cf.publish) await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'assigned_plans', s.date), planDoc(p, s));
    p.approvedAt = Date.now();
    await saveProposal('aprobada');
    // El primer bloque aprobado fija el macrociclo (o lo rehace si cambió el objetivo, el deporte, la fecha o la temporada)
    const patch = { weekdays: p.weekdays };
    if(p.macroKey && (!cur.cp.macroStart || cur.cp.macroKey !== p.macroKey)) Object.assign(patch, { macroStart: p.macroStart, macroAdapt: !!p.macroAdapt, macroKey: p.macroKey });
    await saveCoachProfile(patch, $('#cp-msg'));
    await loadPlans(); renderLock(null); renderBlocks(); renderReview(); renderTag(); renderCascade(); renderTestWeek();
    $('#pp-msg').textContent = `${replace ? `Reemplazado desde el ${fmtDay(cf.from)}. ` : 'Aprobada. '}${n1(cf.publish.length, 'sesión publicada', 'sesiones publicadas')} y bloqueadas: el cliente ya las ve en su app.`;
  }catch(err){ $('#pp-msg').textContent = err.message; }
  finally{ publishing = false; $('#pp-approve').disabled = false; }
}
$('#pp-approve').onclick = () => {
  const p = review; if(!p || !p.sessions.length || publishing) return;
  if(p.status === 'aprobada') return;
  const cf = BK.conflicts(p, blockInfo(), cur.plans || [], todayKey());
  if(cf.blocks.length){ renderLock(p, cf); $('#pp-lock').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  renderLock(null);
  publishProposal(p, cf, false);
};
$('#pp-lock').addEventListener('click', e => {
  const p = review; if(!p) return;
  const a = e.target.closest('[data-lock-after]');
  if(a){
    review = BK.shiftTo(p, a.dataset.lockAfter); $('#pp-start').value = review.start;
    renderLock(null); renderReview();
    $('#pp-msg').textContent = `Movida al ${fmtDay(review.start)}: empieza al terminar el bloque publicado. Revísala y apruébala.`;
    return;
  }
  if(e.target.closest('[data-lock-replace]')){
    const cf = BK.conflicts(p, blockInfo(), cur.plans || [], todayKey());
    if(!cf.blocks.length){ renderLock(null); publishProposal(p, cf, false); return; }
    publishProposal(p, cf, true);
  }
});
// Volver a publicar un bloque reemplazado o sustituido, desde hoy (por si el reemplazo fue un error)
async function republish(id){
  const today = todayKey(), st = blockInfo().find(x => x.id === id); if(!st) return;
  const rest = (st.p.sessions || []).filter(x => x.date >= today); if(!rest.length) return;
  const q = { ...st.p, sessions: rest }, cf = BK.conflicts(q, blockInfo(), cur.plans || [], today);
  const names = cf.blocks.map(b => `«${b.title}»`).join(' y ');
  if(!confirm(`Volver a publicar «${st.p.title || 'Bloque'}» desde hoy:\n\n· Se publican ${n1(cf.publish.length, 'sesión', 'sesiones')} (del ${fmtDay(rest[0].date)} al ${fmtDay(rest[rest.length - 1].date)}), tal como las aprobaste.${cf.blocks.length ? `\n· Se quitan ${n1(cf.removeCount, 'sesión pendiente', 'sesiones pendientes')} de ${names}.` : ''}\n· Las sesiones ya pasadas no cambian.\n\nEl cliente verá el cambio al abrir la app. ¿Continuar?`)) return;
  $('#pp-msg').textContent = 'Publicando…';
  try{
    await cutBlocks(cf, id);
    for(const s of cf.publish) await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'assigned_plans', s.date), planDoc(st.p, s));
    await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'proposals', id), { cutFrom: null, cutBy: null, republishedAt: Date.now() }, { merge: true });
    await Promise.all([loadPlans(), loadProposals()]);
    review = null; renderLock(null); renderBlocks(); renderReview(); renderTestWeek();
    $('#pp-msg').textContent = `«${st.p.title || 'Bloque'}» vuelve a estar publicado desde hoy: ${n1(cf.publish.length, 'sesión', 'sesiones')}.`;
  }catch(err){ $('#pp-msg').textContent = err.message; }
}
$('#pp-discard').onclick = async () => {
  if(!review) return;
  if(review.id && !confirm('¿Descartar esta propuesta?')) return;
  try{
    if(review.id) await saveProposal('descartada');
    review = null; renderLock(null); renderReview(); renderTag();
    $('#pp-msg').textContent = `Propuesta descartada. Pulsa «${$('#pp-gen').textContent}» para crear otra.`;
  }catch(err){ $('#pp-msg').textContent = err.message; }
};
async function loadProposals(){
  try{
    const snap = await M.getDocs(M.collection(M.db, 'clients_dossier', cur.id, 'proposals'));
    cur.proposals = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }catch{ cur.proposals = []; }
  renderProposalList();
  if(cur.loaded){ renderPlanList(); renderBlocks(); }
}
// Historial de propuestas agrupado por lo que de verdad está en la agenda del cliente
const PP_GROUPS = [['En curso', ['en_curso']], ['Próximo', ['proximo']], ['Borradores', ['pendiente']], ['Terminados', ['terminado']],
  ['Reemplazados y duplicados', ['reemplazado', 'sustituido', 'retirado']], ['Descartados', ['descartada']]];
function renderProposalList(){
  const box = $('#pp-list'); if(!box || !cur) return;
  if(!cur.proposals.length){ box.innerHTML = ''; return; }
  const S = blockInfo(), ok = new Set(PP_GROUPS.flatMap(g => g[1]));
  const row = st => `<div class="row">
      <span><b>${esc(st.p.title || 'Propuesta')}</b><br><span class="muted small">${esc(stateLabel(st))} · del ${esc(fmtShort(st.first))} al ${esc(fmtShort(st.plannedLast))} · ${(st.p.sessions || []).length} sesiones</span></span>
      <span>${canRepublish(st) ? `<button class="link" data-repub="${esc(st.id)}">Volver a publicar desde hoy</button> · ` : ''}<button class="link" data-open="${esc(st.id)}">Abrir</button></span></div>`;
  box.innerHTML = '<p class="td-hint" style="margin-top:12px">Propuestas guardadas</p>' + PP_GROUPS.map(([label, states]) => {
    const xs = S.filter(st => states.includes(st.state)); if(!xs.length) return '';
    const inner = xs.slice(0, label === 'Descartados' ? 6 : 12).map(row).join('');
    return label === 'Descartados' || label === 'Terminados' && xs.length > 2
      ? `<details class="pp-grp"><summary>${label} (${xs.length})</summary>${inner}</details>` : `<p class="pp-grp-h">${label}</p>${inner}`;
  }).join('') + S.filter(st => !ok.has(st.state)).map(row).join('');
  box.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
    review = structuredClone(cur.proposals.find(x => x.id === b.dataset.open)); setPropControls(review.status === 'aprobada' ? null : review); renderLock(null); renderReview();
    $('#pp-msg').textContent = '';
  });
  box.querySelectorAll('[data-repub]').forEach(b => b.onclick = () => republish(b.dataset.repub));
}

// ---------- Semana de pruebas (fin de cada bloque) ----------
function renderTestWeek(){
  const box = $('#ev-testweek'); if(!box || !cur) return;
  const t = CS.testWeek(BK.effective(blockInfo()), todayKey());   // solo lo que sigue en su agenda
  box.innerHTML = t ? `<p class="td-flag"><b>Semana de pruebas</b> · cierra el bloque${t.block && CS.BLOCKS[t.block] ? ` de ${esc(CS.BLOCKS[t.block].label.toLowerCase())}` : ''}: repite la batería de pruebas${(cur.jumps || []).length ? ' y los saltos' : ''} para medir el bloque. Al guardarlas, la próxima propuesta se ajusta sola.</p>` : '';
}
// Carga del deporte registrada por el cliente (minutos × esfuerzo): resumen para el coach
function renderSportLoad(){
  const box = $('#hg-sport'); if(!box || !cur) return;
  const cp = effectiveProgram();
  if(!cp.sport || !SPORTS[cp.sport]){ box.innerHTML = ''; return; }
  const L = CS.sportLoad(cur.habits || {}, todayKey());
  box.innerHTML = `<div class="hg-sport"><h3>Carga de ${esc(SPORTS[cp.sport].label)}</h3>
    ${L.sessions7 || L.chronic ? `<p><b>${L.minutes7} min</b> en 7 días · ${L.sessions7} ${L.sessions7 === 1 ? 'sesión' : 'sesiones'} · ${L.acute} UA (minutos × esfuerzo)${L.ratio != null ? ` · <b>${L.ratio}×</b> su media de 4 semanas (${L.chronic} UA)` : ''}</p>
    ${L.ratio != null && L.ratio >= 1.5 ? '<p class="td-flag">Pico de carga: baja el volumen de fuerza esta semana o cambia el día pesado.</p>' : L.ratio != null && L.ratio <= 0.6 ? '<p class="td-hint">Carga baja: buena semana para el día pesado.</p>' : ''}`
    : '<p class="muted small">Aún no registra su deporte en Hábitos. Lo hace con un toque al terminar cada sesión.</p>'}</div>`;
}
// ---------- Técnica con la cámara (js/repdata.js): análisis después del entrenamiento ----------
let tcRange = 28;
const pct0 = x => x == null ? '—' : `${Math.round(x * 100)} %`;
const secTxt = x => x == null ? '—' : `${String(Math.round(x * 10) / 10).replace('.', ',')} s`;
const scoreCls = x => x == null ? '' : x >= 85 ? 'tc-good' : x >= 70 ? 'tc-warn' : 'tc-bad';
const VL_TXT = { baja: 'fatiga baja', moderada: 'fatiga moderada', alta: 'fatiga alta', 'muy alta': 'cerca del fallo' };
function renderTechPane(){
  const box = $('#tc-body'); if(!box || !cur) return;
  $$('#tc-range .chip').forEach(c => c.classList.toggle('on', +c.dataset.r === tcRange));
  const A = RD.techAnalysis(cur.habits || {}, { from: HB.rangeKeys(tcRange)[0] });
  if(!A.sessions.length){
    box.innerHTML = `<p class="muted small">Sin datos de cámara en las últimas ${tcRange / 7} semanas. Se guardan cuando hace la sesión guiada con la cámara encendida y de cuerpo entero en el encuadre.</p>`;
    return;
  }
  const watch = A.rows[0], vls = A.rows.map(r => r.vl).filter(v => v != null), vlAvg = vls.length ? vls.reduce((a, b) => a + b, 0) / vls.length : null;
  const tile = (k, v, sub, cls = '') => `<div class="ad-tile"><b>${k}</b><span class="tc-big ${cls}">${v}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const trendTxt = r => r.trend == null ? '' : r.trend <= -5 ? `<span class="tc-trend down">↓ ${-r.trend}</span>` : r.trend >= 5 ? `<span class="tc-trend up">↑ ${r.trend}</span>` : '<span class="muted small">estable</span>';
  const eccTxt = r => r.ecc == null ? '—' : `${secTxt(r.ecc)}${r.tempo && r.tempo.ecc ? `<small>pedida ${r.tempo.ecc} s</small>` : ''}`;
  const day = k => HB.parseKey(k).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });
  box.innerHTML = `<div class="tc-tiles">
      ${tile('Nota media de técnica', A.score ?? '—', `${A.sessions.length} ${A.sessions.length === 1 ? 'sesión' : 'sesiones'} con cámara`, scoreCls(A.score))}
      ${tile('Ejercicio a vigilar', watch ? esc(watch.name) : '—', watch ? `última nota ${watch.last}${watch.top ? ' · ' + esc(RD.FAULT_LABEL[watch.top.z] || watch.top.z).toLowerCase() : ''}` : '')}
      ${tile('Fatiga en las series', vlAvg == null ? '—' : pct0(vlAvg), vlAvg == null ? 'sin series de 5 o más repeticiones' : `pérdida de velocidad media · ${VL_TXT[RD.VL_BAND(vlAvg)]}`)}
    </div>
    ${A.alerts.map(a => `<p class="${a.level === 'warn' ? 'td-flag' : 'td-hint'}">${esc(a.text)}</p>`).join('')}
    <div class="tc-wrap"><table class="tc-tab"><thead><tr><th>Ejercicio</th><th>Sesiones</th><th>Nota</th><th>Bajada media</th><th>Pérdida de velocidad</th><th>Fallo más repetido</th></tr></thead><tbody>
      ${A.rows.map(r => `<tr><td class="tc-name"><b>${esc(r.name)}</b>${r.rir ? `<small>pedido: ${esc(String(r.rir))} de sobra</small>` : ''}</td><td data-l="Sesiones">${r.n}</td>
        <td data-l="Nota"><span class="${scoreCls(r.last)}"><b>${r.last}</b></span> ${trendTxt(r)}${r.n >= 2 ? `<small>empezó en ${r.first}</small>` : ''}</td>
        <td data-l="Bajada media">${eccTxt(r)}</td><td data-l="Pérdida de velocidad">${r.vl == null ? '—' : `${pct0(r.vl)}<small>${VL_TXT[RD.VL_BAND(r.vl)]}</small>`}</td>
        <td data-l="Fallo más repetido">${r.top ? `${esc(RD.FAULT_LABEL[r.top.z] || r.top.z)}<small>${r.top.k} repeticiones</small>` : '<span class="muted small">ninguno</span>'}</td></tr>`).join('')}
    </tbody></table></div>
    <h3 style="margin-top:16px">Sesiones</h3>
    ${A.sessions.slice(0, 12).map((s, i) => `<details class="tc-sess"${i ? '' : ' open'}><summary>${esc(day(s.date))}${s.phase && PP.PHASES[s.phase] ? ` · ${esc(PP.PHASES[s.phase].label)}` : ''} · nota ${Math.round(s.tech.reduce((a, t) => a + t.score, 0) / s.tech.length)}</summary>
      <ul>${s.tech.map(t => `<li><b>${esc(t.name)}</b>: ${t.sets.length} ${t.sets.length === 1 ? 'serie' : 'series'} · nota ${t.score} · bajada ${secTxt(t.ecc)}${t.vl != null ? ` · pérdida de velocidad ${pct0(t.vl)}` : ''}${Object.keys(t.faults || {}).length ? ` · ${Object.entries(t.faults).map(([z, k]) => `${esc((RD.FAULT_LABEL[z] || z).toLowerCase())} (${k})`).join(', ')}` : ''}</li>`).join('')}</ul></details>`).join('')}`;
}
$('#tc-range')?.addEventListener('click', e => { const c = e.target.closest('[data-r]'); if(!c) return; tcRange = +c.dataset.r; renderTechPane(); });

// ---------- Adherencia al entrenamiento (js/adherence.js): aparte de los hábitos ----------
let adRange = 14;
const pctTxt = x => x == null ? '—' : `${Math.round(x * 100)} %`;
const adDay = k => HB.parseKey(k).toLocaleDateString('es', { weekday:'short', day:'numeric', month:'short' });
const agoTxt = d => d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`;
function renderAdherence(){
  const box = $('#ad-body'); if(!box || !cur) return;
  $$('#ad-range .chip').forEach(c => c.classList.toggle('on', +c.dataset.r === adRange));
  const A = ADH.adherence({ habits: cur.habits || {}, plans: cur.plans || [], days: adRange, now: todayKey() });
  if(!A.rows.length){ box.innerHTML = `<p class="muted small">Sin sesiones programadas ni entrenamientos en los últimos ${adRange} días. La adherencia se mide sobre las sesiones que publicas en su agenda.</p>`; return; }
  const I = A.intensity;
  const int = I.verdict === 'duro' ? ['Por encima de lo previsto', `${I.over} de ${I.n} sesiones más duras de lo esperado para su fase.`]
    : I.verdict === 'corto' ? ['Se le queda corta', `${I.under} de ${I.n} sesiones fáciles para su fase: puede subir carga si la técnica es buena.`]
    : I.verdict === 'ok' ? ['En rango', `${I.n} sesiones valoradas al terminar.`]
    : ['Pocos datos', I.n ? 'Solo una sesión valorada.' : 'El cliente valora el esfuerzo (1-5) al terminar cada sesión guiada.'];
  const head = A.index == null ? '<p class="muted small">Aún no ha vencido ninguna sesión programada en este periodo.</p>'
    : `<div class="ad-head"><span class="ad-big ${A.status}">${A.index} %</span><span class="ad-bar ${A.status}" aria-hidden="true"><i style="width:${A.index}%"></i></span><b>${ADH.STATUS_LABEL[A.status]}</b></div>
       <p class="td-hint">Parte del trabajo prescrito que hizo (asistencia × completitud). Verde ≥ ${ADH.ADH.good} %, ámbar ${ADH.ADH.low}-${ADH.ADH.good - 1} %, rojo < ${ADH.ADH.low} %.</p>`;
  const tile = (t, v, sub) => `<div class="ad-tile"><b>${t}</b><span>${v}</span><small>${sub}</small></div>`;
  const tiles = `<div class="ad-tiles">
    ${tile('Asistencia', A.scheduled ? `${A.done} de ${A.scheduled} ${A.scheduled === 1 ? 'sesión' : 'sesiones'}` : '—', A.scheduled ? `${pctTxt(A.attendance)} · un día programado sin registro cuenta como no hecho` : 'Sin sesiones vencidas')}
    ${tile('Completitud', A.completeness == null ? 'Sin detalle' : `${pctTxt(A.completeness)} de las series`, (A.compN ? `${A.compN} ${A.compN === 1 ? 'sesión guiada' : 'sesiones guiadas'} con detalle` : 'Se mide en las sesiones guiadas por la app') + (A.shortN ? ` · ${A.shortN} en versión corta (día difícil)` : ''))}
    ${tile('Intensidad', int[0], int[1])}
    ${tile('Persistencia', `${A.weeksActive} ${A.weeksActive === 1 ? 'semana seguida' : 'semanas seguidas'}`, A.lastDone ? `Última sesión: ${agoTxt(A.daysSince)}` : 'Sin sesiones registradas')}
  </div>`;
  const alerts = A.alerts.map(t => `<p class="td-flag">${esc(t)}</p>`).join('');
  const rows = A.rows.slice(0, 20).map(r => {
    const state = r.pending ? 'Pendiente (hoy)' : r.scheduled ? (r.doneOn ? (r.doneOn === r.date ? 'Hecha' : `Hecha el ${adDay(r.doneOn)}`) : 'No hecha')
      : r.coversFor ? `Cuenta por la del ${adDay(r.coversFor)}` : 'Extra';
    return `<tr><td><b>${esc(adDay(r.date))}</b></td><td>${r.scheduled ? 'Sí' : '—'}</td><td class="${r.scheduled && !r.doneOn && !r.pending ? 'miss' : ''}">${esc(state)}</td>
      <td>${r.planned ? `${r.done} de ${r.planned}${r.short ? ' · versión corta' : ''}` : r.manual ? 'Marcada a mano' : '—'}</td><td>${r.feel ? `${r.feel} · ${esc(ADH.FEEL_LABEL[r.feel])}` : '—'}</td></tr>`;
  }).join('');
  box.innerHTML = head + tiles + alerts
    + `<div class="td-table-wrap" style="margin-top:12px"><table class="td-table ad-tab"><thead><tr><th>Día</th><th>Programada</th><th>Estado</th><th>Series</th><th>Esfuerzo</th></tr></thead><tbody>${rows}</tbody></table></div>`
    + '<p class="td-hint">Una sesión movida a otro día de la misma semana cuenta como hecha; la de hoy, cuando la termina. El esfuerzo se compara con lo esperado en su fase (en descarga, más llevadero). Las sesiones que el cliente se genera por su cuenta salen como «Extra».</p>';
}
$('#ad-range')?.addEventListener('click', e => { const ch = e.target.closest('[data-r]'); if(!ch || !cur) return; adRange = +ch.dataset.r; renderAdherence(); });

// ---------- Motivación: su porqué y el mapa del viaje (js/journey.js) ----------
let moLib = null;   // los textos del coach para todos sus clientes (users/{coach}.journeyLib)
async function loadJourneyLib(){
  if(moLib) return moLib;
  try{ const d = await M.getDoc(M.doc(M.db, 'users', meUid)); moLib = (d.exists() && d.data().journeyLib) || {}; }catch{ moLib = {}; }
  return moLib;
}
// Check-in semanal: alertas con mensaje sugerido, curva y tabla
function motivationAlerts(){
  const today = todayKey(), plans = cur.plans || [], habits = cur.habits || {};
  const alerts = CI.checkinAlerts((cur.dossier || {}).checkins || {}, today);
  const A = plans.length ? ADH.adherence({ habits, plans, days: 14, now: today }) : null;
  if(A && (A.missedStreak >= 2 || A.status === 'rojo')) alerts.unshift({ id: 'falta', text: A.alerts[0] || `${A.done} de ${A.scheduled} sesiones en 14 días.` });
  const y = new Date(); y.setDate(y.getDate() - 1);
  const low = [today, y.toLocaleDateString('sv-SE')].filter(k => { const L = habits[k]; return L && ((L.mood != null && L.mood <= 2) || (L.energy != null && L.energy <= 2)); });
  if(low.length) alerts.push({ id: 'animo', text: `Ánimo o energía ≤ 2 ${low.length === 2 ? 'hoy y ayer' : low[0] === today ? 'hoy' : 'ayer'}.` });
  return { alerts: alerts.some(a => !a.ok) ? alerts.filter(a => !a.ok) : alerts, A };
}
function renderCheckinCoach(){
  const today = todayKey(), checkins = (cur.dossier || {}).checkins || {};
  const rows = CI.checkinRows({ checkins, plans: cur.plans || [], habits: cur.habits || {}, today, weeks: 12, cp: cur.cp });
  const { alerts, A } = motivationAlerts();
  const keys = Object.keys(checkins).filter(k => k <= today).sort(), last = keys.length ? checkins[keys[keys.length - 1]] : null;
  const J = JR.journeyFor({ cp: cur.cp, intake: cur.intake, plans: cur.plans || [], habits: cur.habits || {}, today });
  const me = cur.intake.mentalidad || {};
  const pm = new Date(CI.weekKey(today) + 'T12:00:00'); pm.setDate(pm.getDate() - 7);
  const recentHard = last && keys[keys.length - 1] >= pm.toLocaleDateString('sv-SE') ? last.hard || '' : '';   // solo lo de la última semana
  const msg = alerts.length ? CI.suggestMessage({ alerts, name: (cur.user && cur.user.name) || '', style: me.coachStyle || [], setback: me.setbackReaction || '',
    hard: recentHard, A, why: J ? J.why : '' }) : '';
  const ok = alerts.length && alerts.every(a => a.ok);
  $('#mo-alerts').innerHTML = alerts.length ? `<div class="mo-alert${ok ? ' ok' : ''}"><b>${ok ? 'Para reconocer' : 'Contactar esta semana'}</b>
      <ul>${alerts.map(a => `<li>${esc(a.text)}</li>`).join('')}</ul>
      <label for="mo-fb" class="small"><b>Mensaje sugerido</b> · según cómo quiere que le acompañes (${esc(IQ.textOf(cur.intake, 'mentalidad', 'coachStyle') || 'sin preferencia')}). Edítalo antes de enviarlo.</label>
      <textarea id="mo-fb" rows="4" maxlength="1200">${esc(msg)}</textarea>
      <div class="td-actions" style="margin-top:8px"><button id="mo-fb-send" class="btn accent">Enviar como feedback</button><span id="mo-fb-msg" class="muted small" role="status"></span></div></div>`
    : `<p class="muted small">${keys.length ? 'Sin alertas: motivación, confianza y satisfacción en rango.' : 'Aún no ha hecho ningún check-in. Le aparece en su inicio desde el jueves cuando su programa ya empezó.'}</p>`;
  const plot = $('#mo-plot');
  plot.hidden = rows.filter(r => r.mot != null).length < 1;
  if(!plot.hidden){
    $('#mo-curve').innerHTML = CI.curveSVG(rows, { width: Math.min(720, $('#mo-curve').clientWidth || 600) });
    if(!plot.dataset.tips){ HB.bindTooltips(plot); plot.dataset.tips = '1'; }
    $('#mo-legend').innerHTML = CI.legendHTML(rows) + '<p class="td-hint">Bandas grises: semanas de descarga o de pruebas. Pasa el cursor por una semana para ver los valores y su adherencia.</p>';
  }else $('#mo-legend').innerHTML = '';
  const tr = rows.slice().reverse().filter(r => r.mot != null || r.adh != null);
  $('#mo-ci-table').innerHTML = tr.length ? `<table class="td-table mo-ci"><thead><tr><th>Semana</th><th>Fase</th><th>Motivación</th><th>Confianza</th><th>Satisfacción</th><th>Adherencia</th><th>Le costó</th><th>Salió bien</th></tr></thead><tbody>
    ${tr.map(r => `<tr><td><b>${r.n ? 'S' + r.n : esc(r.week)}</b></td><td>${esc(r.test ? 'pruebas' : r.phase || '—')}</td><td>${r.mot ?? '—'}</td><td>${r.conf ?? '—'}</td><td>${r.sat ?? '—'}</td>
      <td>${r.adh != null ? `${r.adh}&nbsp;% (${r.done}/${r.scheduled})` : '—'}</td><td class="txt">${esc(r.hard || '—')}</td><td class="txt">${esc(r.good || '—')}</td></tr>`).join('')}</tbody></table>` : '';
}
$('#mo-alerts')?.addEventListener('click', async e => {
  if(!e.target.closest('#mo-fb-send') || !cur) return;
  const text = $('#mo-fb').value.trim(); if(!text) return;
  const f = { kind: 'semana', date: todayKey(), text, createdAt: Date.now(), coachId: meUid, source: 'motivacion' }, id = 'fb-' + Date.now();
  $('#mo-fb-msg').textContent = 'Enviando…';
  try{
    await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id, 'feedback', id), f);
    cur.feedback.unshift({ id, ...f }); renderFeedbackList();
    $('#mo-fb-msg').textContent = 'Enviado. Lo verá en su app (Hábitos).';
  }catch(err){ $('#mo-fb-msg').textContent = err.message; }
});

// Día difícil y planes «si… entonces» (expediente.ifThen: los escribe el cliente; el coach puede proponer)
function renderIfThenCoach(){
  const plans = HD.cleanPlans((cur.dossier || {}).ifThen || []);
  const sug = HD.suggestIfThen(cur.intake).filter(p => !plans.some(q => q.if === p.if));
  $('#mo-short').checked = cur.cp.allowShort !== false;
  const rows = [...plans, {}, {}, {}].slice(0, HD.MAX_PLANS);
  $('#mo-it').innerHTML = (plans.length ? `<p class="small"><b>Sus planes ahora:</b></p><ul>${plans.map(p => `<li>${esc(HD.planText(p))} <span class="muted small">(${p.by === 'coach' ? 'propuesto por ti' : 'escrito por el cliente'})</span></li>`).join('')}</ul>`
      : '<p class="muted small">Aún no tiene planes «si… entonces».</p>')
    + (sug.length ? `<p class="small"><b>Sugerencias a partir de su cuestionario</b> (toca para añadir):</p><div class="mo-it-sug">${sug.map((p, i) => `<button type="button" class="chip" data-mo-sug="${i}">${esc(HD.planText(p))}</button>`).join('')}</div>` : '')
    + rows.map((p, i) => `<div class="mo-it-row"><label>Si<input type="text" data-mo-if="${i}" maxlength="160" value="${esc(p.if || '')}" /></label><label>entonces<input type="text" data-mo-then="${i}" maxlength="200" value="${esc(p.then || '')}" /></label></div>`).join('');
}
$('#mo-it')?.addEventListener('click', e => {
  const b = e.target.closest('[data-mo-sug]'); if(!b || !cur) return;
  const plans = HD.cleanPlans((cur.dossier || {}).ifThen || []);
  const p = HD.suggestIfThen(cur.intake).filter(x => !plans.some(q => q.if === x.if))[+b.dataset.moSug]; if(!p) return;
  const i = $$('#mo-it [data-mo-if]').findIndex(x => !x.value.trim()); if(i < 0){ $('#mo-it-msg').textContent = 'Máximo 3 planes: vacía uno para añadir otro.'; return; }
  $(`#mo-it [data-mo-if="${i}"]`).value = p.if; $(`#mo-it [data-mo-then="${i}"]`).value = p.then; b.disabled = true;
});
$('#mo-it-save')?.addEventListener('click', async () => {
  if(!cur) return;
  const prev = HD.cleanPlans((cur.dossier || {}).ifThen || []);
  const ifThen = HD.cleanPlans($$('#mo-it [data-mo-if]').map((x, i) => {
    const then = $(`#mo-it [data-mo-then="${i}"]`).value.trim(), old = prev.find(q => q.if === x.value.trim() && q.then === then);
    return { if: x.value, then, by: old ? old.by : 'coach', at: old ? old.at : Date.now() };
  }), 'coach');
  const msg = $('#mo-it-msg'); msg.textContent = 'Guardando…';
  try{
    await M.setDoc(M.doc(M.db, 'clients_dossier', cur.id), { uid: cur.id, ifThen }, { mergeFields: ['uid', 'ifThen'] });
    cur.dossier = { ...(cur.dossier || {}), ifThen };
    const allow = $('#mo-short').checked;
    if((cur.cp.allowShort !== false) !== allow) await saveCoachProfile({ allowShort: allow }, msg);
    msg.textContent = 'Guardado. Los verá en «Mi porqué».';
    renderIfThenCoach();
  }catch(err){ msg.textContent = err.message; }
});

async function renderMotivationPane(){
  if(!cur) return;
  renderCheckinCoach();
  renderIfThenCoach();
  const id = cur.id, me = cur.intake.mentalidad || {}, W = JR.whyOf(cur.intake, cur.cp);
  const t = (sec, k) => IQ.textOf(cur.intake, sec, k);
  const ans = [['Motivación principal', t('mentalidad', 'motivation')], ['En sus palabras', me.motivationText], ['Le mueve', t('mentalidad', 'drivers')],
    ['Su inspiración', [me.athleteInspiration, me.athleteWhy].filter(Boolean).join(' · ')], ['Qué quiere lograr', t('objetivos', 'goalText')],
    ['Por qué ahora', t('objetivos', 'whyNow')], ['Sabrá que lo logró cuando', t('objetivos', 'successSign')], ['Ante un fallo', t('mentalidad', 'setbackReaction')],
    ['Cómo quiere que le acompañes', t('mentalidad', 'coachStyle')], ['Confianza · disposición', [me.confidence, me.commitment].every(v => v != null && v !== '') ? `${me.confidence}/10 · ${me.commitment}/10` : '']]
    .filter(([, v]) => v);
  $('#mo-answers').innerHTML = ans.length ? ans.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')
    : '<p class="muted small">Aún no ha respondido la sección «Mentalidad» del cuestionario.</p>';
  const w = cur.cp.why || {};
  $('#mo-text').value = w.text || me.motivationText || '';
  $('#mo-goal').value = w.goal || (cur.intake.objetivos || {}).goalText || '';
  $('#mo-process').value = w.process || '';
  $('#mo-msg').textContent = W.by === 'coach' ? 'El cliente ve esta versión.' : W.text ? 'Ahora ve sus palabras del cuestionario.' : '';
  // Mapa del viaje: lo que ve ahora y los textos (los de este cliente, o tu biblioteca, o los de por defecto)
  const lib = await loadJourneyLib(); if(!cur || cur.id !== id) return;
  const own = cur.cp.journey && Object.keys(cur.cp.journey).length ? cur.cp.journey : null;
  const J = JR.journeyFor({ cp: cur.cp, intake: cur.intake, plans: cur.plans || [], habits: cur.habits || {}, today: todayKey() });
  const autoBack = JR.isReturning(cur.intake, {}), back = JR.isReturning(cur.intake, cur.cp);
  $('#mo-return').checked = back;
  $('#mo-return-hint').textContent = typeof cur.cp.returning === 'boolean' ? `Elegido por ti (según su cuestionario: ${autoBack ? 'sí' : 'no'}).` : `Automático según su cuestionario: experiencia de fuerza y tiempo sin entrenar (${autoBack ? 'sí' : 'no'}).`;
  $('#mo-now').innerHTML = J ? `<div class="mo-now"><b>Ahora ve: ${J.kind === 'etapa' && J.week ? `semana ${J.week} · ` : ''}${esc(J.label)}</b> <span class="muted small">(${esc(JR.KIND_LABEL[J.kind])})</span>
      <p class="small" style="margin:6px 0 0">${esc(J.feel)}</p></div>`
    : '<p class="muted small">Lo verá cuando publiques su primera sesión: las semanas se cuentan desde el inicio de su programa.</p>';
  const src = own || lib;
  let kind = '';
  $('#mo-entries').innerHTML = (!own && Object.keys(lib).length ? '<p class="td-hint">Se muestran tus textos de la biblioteca. Pulsa «Guardar para este cliente» para que los vea.</p>' : '')
    + JR.ENTRIES.map(e => {
      const tx = JR.textsFor(e.id, src), head = e.kind !== kind ? `<p class="mo-kind">${esc(JR.KIND_LABEL[e.kind])}</p>` : '';
      kind = e.kind;
      const changed = src[e.id] && Object.keys(src[e.id]).length;
      return `${head}<details data-jr="${e.id}"${J && J.id === e.id ? ' open' : ''}><summary>${esc(e.label)} <small>${esc(e.when)}${J && J.id === e.id ? ' · lo ve ahora' : ''}${changed ? ' · con tus textos' : ''}</small></summary>
        ${JR.FIELDS.map(([k, label]) => `<div class="setting"><label for="jr-${e.id}-${k}">${esc(label)}</label><textarea id="jr-${e.id}-${k}" data-k="${k}" rows="2" maxlength="400">${esc(tx[k])}</textarea></div>`).join('')}
        <button type="button" class="btn ghost" data-jr-reset="${e.id}">Volver al texto por defecto</button></details>`;
    }).join('');
  $('#mo-jr-msg').textContent = own ? 'Este cliente ve tus textos.' : 'Este cliente ve los textos por defecto.';
}
const readJourney = () => JR.diffOverrides(Object.fromEntries($$('#mo-entries details[data-jr]').map(d =>
  [d.dataset.jr, Object.fromEntries([...d.querySelectorAll('textarea[data-k]')].map(t => [t.dataset.k, t.value]))])));
$('#mo-return')?.addEventListener('change', async e => {
  if(!cur) return;
  if(await saveCoachProfile({ returning: e.target.checked }, $('#mo-jr-msg'))) renderMotivationPane();
});
$('#mo-entries')?.addEventListener('click', e => {
  const b = e.target.closest('[data-jr-reset]'); if(!b) return;
  const en = JR.ENTRY[b.dataset.jr];
  b.closest('details').querySelectorAll('textarea[data-k]').forEach(t => { t.value = en[t.dataset.k]; });
});
$('#mo-save')?.addEventListener('click', async () => {
  if(!cur) return;
  const why = { text: $('#mo-text').value.trim(), goal: $('#mo-goal').value.trim(), process: $('#mo-process').value.trim(), updatedAt: Date.now() };
  if(await saveCoachProfile({ why }, $('#mo-msg'))) $('#mo-msg').textContent = 'Guardado. Lo verá en su inicio como «Mi porqué».';
});
$('#mo-jr-save')?.addEventListener('click', async () => {
  if(!cur) return;
  if(await saveCoachProfile({ journey: readJourney() }, $('#mo-jr-msg'))) renderMotivationPane();
});
$('#mo-jr-all')?.addEventListener('click', async () => {
  if(!cur) return;
  const journey = readJourney(), n = clients.length;
  if(!confirm(`Se aplicarán estos textos a tus ${n} clientes (reemplazan los que tuvieran) y quedarán como tu biblioteca para los nuevos. ¿Seguir?`)) return;
  const msg = $('#mo-jr-msg'); msg.textContent = 'Aplicando…';
  try{
    await M.setDoc(M.doc(M.db, 'users', meUid), { journeyLib: journey }, { mergeFields: ['journeyLib'] });
    moLib = journey;
    let ok = 0;
    for(const c of clients){
      try{
        const d = await M.getDoc(M.doc(M.db, 'clients_dossier', c.id));
        const cp = { ...((d.exists() && d.data().coachProfile) || {}), journey, updatedAt: Date.now() };
        await M.setDoc(M.doc(M.db, 'clients_dossier', c.id), { uid: c.id, coachProfile: cp }, { mergeFields: ['uid', 'coachProfile'] });
        if(c.id === cur.id) cur.cp = cp;
        ok++;
      }catch{}
    }
    msg.textContent = `Aplicado a ${ok} de ${n} clientes.`;
    renderMotivationPane();
  }catch(err){ msg.textContent = err.message; }
});

// ---------- Hábitos del cliente ----------
let hgRange = 30;
const HG_FIELDS = { steps:'#hg-steps', sleep:'#hg-sleep', water:'#hg-water', mobility:'#hg-mobility', nutrition:'#hg-nutrition', target:'#hg-target' };
const habitGoalsOf = () => HB.defaultGoals(cur.cp, cur.intake);
async function loadHabitsCoach(){
  cur.habits = {};
  try{
    const snap = await M.getDocs(M.query(M.collection(M.db, 'clients_dossier', cur.id, 'habits'), M.where('date', '>=', HB.rangeKeys(91)[0])));   // 13 semanas: curva de motivación
    snap.docs.forEach(d => { cur.habits[d.id] = d.data(); });
  }catch{}
  renderHabitsCoach();
}
function renderHabitsCoach(){
  renderSportLoad();
  renderAdherence();
  if(!$('.td-pane[data-pane="tec"]')?.hidden) renderTechPane();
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
    const habits = {}, plans = new Set(), planDocs = []; let fb = [];
    try{
      const [h, p, f] = await Promise.all([
        M.getDocs(M.query(M.collection(M.db, 'clients_dossier', c.id, 'habits'), M.where('date', '>=', HB.rangeKeys(30)[0]))),
        M.getDocs(M.query(M.collection(M.db, 'clients_dossier', c.id, 'assigned_plans'), M.where('date', '>=', HB.rangeKeys(28)[0]))),
        M.getDocs(M.collection(M.db, 'clients_dossier', c.id, 'feedback')),
      ]);
      h.docs.forEach(d => { habits[d.id] = d.data(); });
      p.docs.forEach(d => { const x = d.data(), date = x.date || d.id; planDocs.push({ date, phase: x.phase || null }); if(date >= start) plans.add(date); });
      fb = f.docs.map(d => d.data());
    }catch{}
    let goals = HB.defaultGoals();
    let iqChanged = false, ciAlerts = [], pvPending = false;
    try{ const d = await M.getDoc(M.doc(M.db, 'clients_dossier', c.id)); if(d.exists()){ const x = d.data(); goals = HB.defaultGoals(x.coachProfile || {}, x.intake || {});
      ciAlerts = CI.checkinAlerts(x.checkins || {}, todayKey()).filter(a => !a.ok);
      pvPending = PV.needsPrivacy(x);
      iqChanged = !!x.intakeReviewed && IQ.intakeChanges(x.intakeReviewed, x.intake || {}).length > 0; } }catch{}
    const S = HB.series(habits, goals, 7, k => ({ scheduled: plans.has(k), auto: !!habits[k]?.trainedAuto }));
    const last = Object.keys(habits).sort().pop();
    // Adherencia al entrenamiento (14 días): aparte de los hábitos y contando los días programados sin registro
    const A = ADH.adherence({ habits, plans: planDocs, days: 14, now: todayKey() });
    const alerts = HB.insights(S, goals).filter(i => i.kind === 'alert').length + (S.avg != null && S.avg < 60 ? 1 : 0) + (!last || last < start ? 1 : 0) + A.alerts.length + ciAlerts.length;
    const lastFb = fb.map(x => x.createdAt).sort().pop();
    return { c, S, A, last, alerts, lastFb, iqChanged, ciAlerts, pvPending };
  }));
  data.sort((a, b) => b.alerts - a.alerts || (a.A.index ?? 101) - (b.A.index ?? 101) || (a.S.avg ?? -1) - (b.S.avg ?? -1));
  const ago = k => { if(!k) return 'nunca'; const d = Math.round((HB.parseKey(HB.rangeKeys(1)[0]) - HB.parseKey(k)) / 864e5); return d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`; };
  const adhCell = A => A.index == null ? `—<small>${A.rows.length ? 'Sin sesiones vencidas' : 'Sin sesiones programadas'}</small>`
    : `<span class="bar ${A.status}"><i style="width:${A.index}%"></i></span>${A.index}&nbsp;%<small>${ADH.STATUS_LABEL[A.status]} · ${A.done} de ${A.scheduled} ${A.scheduled === 1 ? 'sesión' : 'sesiones'}${A.completeness != null ? ` · series ${Math.round(A.completeness * 100)} %` : ''}</small>`;
  box.innerHTML = `<table class="td-ov"><thead><tr><th>Cliente</th><th>Adherencia 14 días</th><th>Hábitos 7 días</th><th>Último registro</th><th>Racha</th><th>Último feedback</th><th></th></tr></thead><tbody>
    ${data.map(({ c, S, A, last, alerts, lastFb, iqChanged, ciAlerts, pvPending }) => `<tr data-id="${esc(c.id)}"><td><b>${esc(c.name || c.email)}</b></td>
      <td>${adhCell(A)}</td>
      <td>${S.avg != null ? `<span class="bar"><i style="width:${S.avg}%"></i></span>${S.avg}&nbsp;%<small>${S.logged} de 7 días registrados</small>` : '—<small>Sin registros</small>'}</td>
      <td>${esc(ago(last))}</td><td>${S.streak} d</td><td>${lastFb ? esc(new Date(lastFb).toLocaleDateString('es')) : '—'}</td>
      <td>${alerts ? `<span class="pill">revisar</span>` : ''}${ciAlerts.length ? ` <span class="pill" title="${esc(ciAlerts.map(a => a.text).join(' '))}">motivación</span>` : ''}${iqChanged ? ` <span class="pill">cuestionario</span>` : ''}${pvPending ? ` <span class="pill" title="Aún no acepta el aviso de privacidad del ${PV.PRIVACY_LABEL}; se le pide al abrir su app.">privacidad</span>` : ''}</td></tr>`).join('')}</tbody></table>
    <p class="td-hint">Adherencia: parte del trabajo programado que hizo (sesiones × series); un día programado sin registro cuenta como no hecho. Hábitos: media de los días que registró.</p>`;
  box.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = () => { openClient(tr.dataset.id); selectPane('hab'); });
  // Marca en la lista lateral
  data.forEach(({ c, alerts, iqChanged }) => { const b = document.querySelector(`.td-client[data-id="${CSS.escape(c.id)}"] b`); if(b && alerts && !b.querySelector('.td-badge:not(.iq)')) b.insertAdjacentHTML('beforeend', '<span class="td-badge">revisar</span>'); markIntakeBadge(c.id, iqChanged); });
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
  bodyFatMeasured:'#ev-bf', restHr:'#ev-rhr', sys:'#ev-sys', dia:'#ev-dia', sysUp:'#ev-sys2', diaUp:'#ev-dia2', rmWeight:'#ev-rm-w', rmReps:'#ev-rm-r' };
function readEval(){
  const e = { date: $('#ev-date').value || todayKey(), rmExercise: $('#ev-rm-ex').value.trim(), notes: $('#ev-notes').value.trim(),
              parq: $$('#ev-parq [data-parq]').map(c => c.checked) };
  for(const [k, id] of Object.entries(EV_FIELDS)) e[k] = num(id);
  return Object.assign(e, asSaveData());
}
function evalComputed(e){
  const sex = cur.cp.sex, age = cur.cp.age;
  const bmiV = C.bmi(e.weightKg, e.heightCm);
  const navy = C.navyBodyFat({ sex, heightCm:e.heightCm, waist:e.waist, neck:e.neck, hip:e.hip });
  const bodyFat = e.bodyFatMeasured || navy;
  return { bmi:bmiV, bmiClass:C.bmiFor(bmiV, age, sex), ortho:C.orthostatic(e.sys, e.dia, e.sysUp, e.diaUp), whr:C.waistHip(e.waist, e.hip, sex), whtr:C.waistHeight(e.waist, e.heightCm),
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
    + tile('De pie', k.ortho && `${e.sysUp}/${e.diaUp}`, k.ortho && (k.ortho.ortho ? `baja ${k.ortho.ds}/${k.ortho.dd}: hipotensión ortostática` : `baja ${Math.max(0, k.ortho.ds)}/${Math.max(0, k.ortho.dd)}: normal`))
    + tile('FC máx. estimada', k.hr && k.hr.max + ' lpm', k.hr && `Z2: ${k.hr.zones[1][1]}-${k.hr.zones[1][2]} lpm (${k.hr.method})`)
    + tile('1RM estimado', k.oneRm != null ? k.oneRm + ' kg' : null, e.rmExercise || 'Epley')
    || '<p class="muted small">Rellena los datos para ver los resultados.</p>';
  const flags = [];
  $('#ev-parq-out').innerHTML = `<p class="${k.parq.clear ? 'td-ok' : 'td-flag'}">${esc(k.parq.label)}</p>`;
  if(k.bp && (k.bp.id === 'crisis' || k.bp.id === 'hta2')) flags.push(`<p class="td-flag"><b>Presión arterial:</b> ${esc(k.bp.label)}.</p>`);
  if(k.ortho && k.ortho.ortho) flags.push(`<p class="td-flag"><b>Hipotensión ortostática:</b> la presión baja ${k.ortho.ds}/${k.ortho.dd} mmHg al ponerse de pie. Cambios de posición lentos (del suelo a de pie, al terminar un ejercicio tumbado), buena hidratación, y coméntalo con su médico.</p>`);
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
  asLoad(e);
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
        bfMethod:k.bfMethod, bp:k.bp && k.bp.id, ortho:k.ortho, oneRm:k.oneRm, parqClear:k.parq.clear, assessAvg:e.tests.avg },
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
  renderCascade();   // la valoración cambia lo que decide el sistema (compensaciones, avisos)
  if(!cur.evals.length){ box.innerHTML = '<p class="muted small">Sin valoraciones todavía.</p>'; return; }
  const cols = [ ['Peso', e => e.weightKg, 'kg'], ['IMC', e => e.computed && e.computed.bmi, ''], ['Cintura', e => e.waist, 'cm'],
    ['% grasa', e => e.computed && e.computed.bodyFat, '%'], ['PA', e => e.sys && e.dia ? `${e.sys}/${e.dia}` : null, null],
    ['Suelo (0-10)', e => e.sitRise, ''], ['Capacidades', e => e.tests && e.tests.avg, '/5'],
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

// ---------- Laboratorio de saltos ----------
const JL = mountJumpLab({ root: $('#jl-root'), getM: () => M, getCur: () => cur, esc, todayKey: () => todayKey(), meUid: () => meUid });

// ---------- Evaluación de capacidades (guiada) ----------
let as = { battery: 'salud', data: {}, skip: {}, cur: 0, guided: false };
const asCtx = () => {
  const parq = $$('#ev-parq [data-parq]').map(c => c.checked);
  return { sex: cur.cp.sex, age: cur.cp.age, pops: cur.cp.populations || [],
    zones: [...new Set([...((cur.intake && cur.intake.salud && cur.intake.salud.injuryZones) || []), ...(cur.cp.injuries || [])])],
    parqClear: !parq.some(Boolean), ortho: !!(C.orthostatic(num('#ev-sys'), num('#ev-dia'), num('#ev-sys2'), num('#ev-dia2')) || {}).ortho };
};
const asIds = () => A.BATTERIES[as.battery].tests;
// Valoración anterior con datos de esta prueba (para comparar)
function asPrev(id){
  const date = $('#ev-date').value || todayKey();
  const e = cur.evals.find(x => x.date < date && x.tests && x.tests.data && A.valueOf(id, x.tests.data[id]) != null);
  return e ? { date: e.date, d: e.tests.data[id] } : null;
}
function asLoad(e){
  const t = e && e.tests;
  as.data = t && t.data ? JSON.parse(JSON.stringify(t.data)) : {};
  as.skip = t && t.skip ? { ...t.skip } : {};
  if(e && !t){   // valoraciones antiguas: se conservan flexiones, plancha y silla
    if(e.pushups != null) as.data.pushups = { v: e.pushups };
    if(e.plank != null) as.data.plank = { v: e.plank };
    if(e.chairStand != null) as.data.chair30 = { v: e.chairStand };
  }
  as.battery = (t && t.battery && A.BATTERIES[t.battery] ? t.battery : null)
    || A.suggestBattery({ age: cur.cp.age, pops: cur.cp.populations || [], objective: cur.cp.objective, family: (SPORTS[cur.cp.sport] || {}).family });
  as.cur = 0;
  renderAssess();
}
const fieldHTML = (id, f, label, attrs = '') => `<div class="setting"><label>${esc(label)}</label><input data-as="${id}" data-f="${f}" type="number" inputmode="decimal" ${attrs} value="${esc((as.data[id] || {})[f] ?? '')}" /></div>`;
const selHTML = (id, f, label, opts) => `<div class="setting"><label>${esc(label)}</label><select data-as="${id}" data-f="${f}"><option value="">—</option>${opts.map(o => `<option value="${o[0]}"${(as.data[id] || {})[f] === o[0] ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>`;
function asRecordHTML(id){
  const t = A.TESTS[id], d = as.data[id] || {};
  const timer = t.timer ? `<div class="as-timer" data-timer-for="${id}"><span class="as-clock">${t.timer.mode === 'down' ? fmtClock(t.timer.s) : '0,0'}</span>
      <button type="button" class="btn accent" data-tm="go">Iniciar</button><button type="button" class="btn ghost" data-tm="reset">Reiniciar</button>
      ${t.timer.mode === 'up' ? (t.kind === 'sides' ? '<button type="button" class="btn ghost" data-tm="use" data-side="r">→ Der.</button><button type="button" class="btn ghost" data-tm="use" data-side="l">→ Izq.</button>' : '<button type="button" class="btn ghost" data-tm="use">Usar tiempo</button>') : ''}</div>` : '';
  let f = '';
  if(t.kind === 'reps' || t.kind === 'secs') f = (t.variants ? selHTML(id, 'variant', 'Variante', t.variants) : '') + fieldHTML(id, 'v', t.kind === 'secs' ? 'Resultado (s)' : `Resultado (${t.unit || 'reps'})`, t.signed ? 'step="0.5"' : 'min="0" step="' + (t.kind === 'secs' ? '0.1' : '1') + '"');
  else if(t.kind === 'sitrise') f = `<div class="as-three">${fieldHTML(id, 'down', 'Apoyos al bajar', 'min="0" max="5" step="1"')}${fieldHTML(id, 'up', 'Apoyos al subir', 'min="0" max="5" step="1"')}${fieldHTML(id, 'wobble', 'Desequilibrios', 'min="0" max="10" step="1"')}</div>`;
  else if(t.kind === 'ruffier') f = `<div class="as-three">${fieldHTML(id, 'p0', 'P0 en reposo')}${fieldHTML(id, 'p1', 'P1 al terminar')}${fieldHTML(id, 'p2', 'P2 al minuto')}</div>`;
  else if(t.kind === 'choice') f = selHTML(id, 'opt', 'Resultado', t.options);
  else if(t.kind === 'sides') f = `<div class="as-two">${t.choice ? selHTML(id, 'r', 'Derecha', t.options) + selHTML(id, 'l', 'Izquierda', t.options)
      : fieldHTML(id, 'r', `Derecha (${t.unit})`, `min="0" ${t.max ? `max="${t.max}"` : ''} step="${t.unit === 's' ? '0.1' : '1'}"`) + fieldHTML(id, 'l', `Izquierda (${t.unit})`, `min="0" ${t.max ? `max="${t.max}"` : ''} step="${t.unit === 's' ? '0.1' : '1'}"`)}</div>`;
  // Compensaciones observadas (cualquier tipo de prueba): van al calentamiento y a la vuelta a la calma del plan
  if(t.comps) f += `<label class="k" style="font-size:12.5px;color:var(--muted)">Compensaciones (marca las que veas)</label><div class="as-chips">${t.comps.map(c => `<label><input type="checkbox" data-as="${id}" data-comp="${c[0]}"${(d.comps || []).includes(c[0]) ? ' checked' : ''}>${esc(c[1])}</label>`).join('')}</div>`;
  return `<div class="as-rec">${timer}${f}<div class="as-res" data-res="${id}"></div>
    <label class="as-skip"><input type="checkbox" data-skip="${id}"${as.skip[id] ? ' checked' : ''}> No se hizo esta prueba</label></div>`;
}
function renderAssess(){
  const ctx = asCtx(), ids = asIds();
  $('#as-batt').innerHTML = Object.entries(A.BATTERIES).map(([k, b]) => `<button type="button" class="chip${as.battery === k ? ' on' : ''}" data-batt="${k}">${esc(b.label)} <span class="muted small">· ${esc(b.sub)}</span></button>`).join('');
  $('#as-list').innerHTML = ids.map((id, i) => {
    const t = A.TESTS[id], cs = A.cautionsFor(id, ctx);
    return `<details class="as-test" data-id="${id}"${as.guided && i === as.cur ? ' open' : ''}>
      <summary><span class="as-n">${i + 1}</span><span class="as-t"><b>${esc(t.name)}</b><small data-sub="${id}">${esc(t.area)}</small></span><span class="as-lv" data-lv="${id}"></span></summary>
      <div class="as-body"><div class="as-guide">
        ${cs.map(c => `<p class="as-warn${c.skip ? ' skip' : ''}">${c.skip ? '⛔' : '⚠️'} ${esc(c.msg)}</p>`).join('')}
        <p>${esc(t.goal)}</p>
        <span class="k">Preparación</span><p>${esc(t.setup)}</p>
        <span class="k">Protocolo</span><ol>${t.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        <span class="k">Cómo puntuar</span><p>${esc(t.scoring)}</p>
        <span class="k">Detener si</span><p>${esc(t.stop)}</p>
        <span class="k">Errores frecuentes</span><p>${esc(t.errors)}</p>
      </div>${asRecordHTML(id)}</div></details>`;
  }).join('');
  ids.forEach(asUpdateCard);
  asUpdateSummary();
  asGuidedSync();
}
function asUpdateCard(id){
  const ctx = asCtx(), r = A.rateTest(id, as.data[id], ctx), prev = asPrev(id), card = $(`.as-test[data-id="${id}"]`); if(!card) return;
  const lv = card.querySelector('[data-lv]'), shown = A.display(id, as.data[id]);
  card.classList.toggle('done', !!shown || !!as.skip[id]);
  lv.textContent = as.skip[id] ? 'No se hizo' : r && r.level ? r.label : shown ? 'Sin calificar' : '';
  lv.dataset.l = !as.skip[id] && r && r.level ? r.level : '';
  card.querySelector(`[data-sub="${id}"]`).textContent = A.TESTS[id].area + (shown && !as.skip[id] ? ' · ' + shown : '');
  const tr = prev ? { mejora: ' · mejora ↑', baja: ' · baja ↓', igual: ' · igual', otra: ' · otra variante: no comparable' }[A.trend(id, as.data[id], prev.d, ctx)] || '' : '';
  card.querySelector(`[data-res="${id}"]`).innerHTML = !r ? (prev ? `<em>Anterior (${esc(prev.date)}): ${esc(A.display(id, prev.d))}</em>` : '')
    : `<b>${esc(shown)}</b>${r.level ? ` · ${esc(r.label)}` : ''}<em>${esc(r.ref)}</em>${r.flag ? `<p class="as-warn skip">${esc(r.flag)}</p>` : ''}${r.asym ? '<p class="as-warn">Diferencia clara entre lados.</p>' : ''}
      ${prev ? `<em>Anterior (${esc(prev.date)}): ${esc(A.display(id, prev.d))}${esc(tr)}</em>` : ''}`;
}
function asUpdateSummary(){
  const ids = asIds(), ctx = asCtx(), s = A.summarize(ids.filter(id => !as.skip[id]), as.data, ctx);
  $('#as-progress').innerHTML = ids.map(id => `<span class="${as.skip[id] ? 'skip' : A.valueOf(id, as.data[id]) != null ? 'done' : ''}" title="${esc(A.TESTS[id].name)}"></span>`).join('');
  if(!s.done){ $('#as-summary').innerHTML = ''; return; }
  $('#as-summary').innerHTML = `<div class="as-sum"><h4>Resumen · ${s.done} de ${ids.length} pruebas · nivel medio ${String(s.avg).replace('.', ',')} / 5</h4>
    ${s.strengths.length ? `<p><b>Puntos fuertes:</b> ${esc([...new Set(s.strengths)].join(' · '))}</p>` : ''}
    ${s.priorities.length ? `<p><b>Prioridades para el programa:</b></p><ul>${s.priorities.map(p => `<li><b>${esc(p.area)}</b> (${esc(p.name)}): ${esc(p.tip)}</li>`).join('')}</ul>` : '<p>Sin prioridades marcadas: ningún resultado bajo.</p>'}
    ${s.flags.length ? s.flags.map(f => `<p class="as-warn">${esc(f)}</p>`).join('') : ''}</div>`;
}
// Cronómetro (uno a la vez)
let tm = null;
const fmtClock = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m ? `${m}:${String(Math.floor(r)).padStart(2, '0')}` : r.toFixed(1).replace('.', ','); };
function beep(ms = 350, f = 880){ try{ const c = beep.c || (beep.c = new (window.AudioContext || window.webkitAudioContext)()); const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.connect(g); g.connect(c.destination); g.gain.value = 0.15; o.start(); o.stop(c.currentTime + ms / 1000); }catch{} }
function tmTick(){
  if(!tm) return;
  const box = $(`[data-timer-for="${tm.id}"]`); if(!box){ tm = null; return; }
  const el = (performance.now() - tm.t0) / 1000 + tm.acc, clock = box.querySelector('.as-clock');
  if(tm.mode === 'down'){
    const left = tm.s - el; clock.textContent = fmtClock(left);
    if(tm.running && Math.ceil(left) !== tm.lastS && left > 0 && left <= 3){ tm.lastS = Math.ceil(left); beep(120, 660); }
    if(left <= 0){ tm.running = false; clock.classList.add('end'); clock.textContent = '0,0'; beep(700, 990); box.querySelector('[data-tm="go"]').textContent = 'Iniciar'; return; }
  }else clock.textContent = fmtClock(el);
  if(tm.running) requestAnimationFrame(tmTick);
}
$('#as-list').addEventListener('click', e => {
  const b = e.target.closest('[data-tm]'); if(!b) return;
  const box = b.closest('[data-timer-for]'), id = box.dataset.timerFor, t = A.TESTS[id].timer, clock = box.querySelector('.as-clock'), go = box.querySelector('[data-tm="go"]');
  if(tm && tm.id !== id){ tm.running = false; const ob = $(`[data-timer-for="${tm.id}"] [data-tm="go"]`); if(ob) ob.textContent = 'Iniciar'; tm = null; }
  const act = b.dataset.tm;
  if(act === 'go'){
    if(tm && tm.running){ tm.acc += (performance.now() - tm.t0) / 1000; tm.running = false; go.textContent = 'Seguir'; tmTick(); return; }
    if(!tm || (tm.mode === 'down' && clock.classList.contains('end'))){ tm = { id, mode: t.mode, s: t.s, acc: 0 }; clock.classList.remove('end'); }
    tm.t0 = performance.now(); tm.running = true; go.textContent = 'Parar'; beep(150, 770); requestAnimationFrame(tmTick);
  }else if(act === 'reset'){ tm = null; clock.classList.remove('end'); clock.textContent = t.mode === 'down' ? fmtClock(t.s) : '0,0'; go.textContent = 'Iniciar'; }
  else if(act === 'use'){
    const secs = tm && tm.id === id ? (tm.running ? (performance.now() - tm.t0) / 1000 + tm.acc : tm.acc) : 0;
    if(tm && tm.running){ tm.acc = secs; tm.running = false; go.textContent = 'Seguir'; }
    const T = A.TESTS[id], v = Math.round(Math.min(secs, T.max || 1e9) * 10) / 10;
    const f = b.dataset.side || 'v'; (as.data[id] ||= {})[f] = v;
    const inp = box.parentElement.querySelector(`[data-f="${f}"]`); if(inp) inp.value = v;
    asUpdateCard(id); asUpdateSummary();
  }
});
const asInput = e => {
  const el = e.target;
  if(el.dataset.skip){ as.skip[el.dataset.skip] = el.checked; asUpdateCard(el.dataset.skip); asUpdateSummary(); return; }
  const id = el.dataset.as; if(!id) return;
  const d = (as.data[id] ||= {});
  if(el.dataset.comp){ const s = new Set(d.comps || []); el.checked ? s.add(el.dataset.comp) : s.delete(el.dataset.comp); d.comps = [...s]; }
  else d[el.dataset.f] = el.tagName === 'SELECT' ? el.value : (el.value === '' ? null : +el.value);
  asUpdateCard(id); asUpdateSummary();
};
$('#as-list').addEventListener('input', asInput);
$('#as-list').addEventListener('change', e => { if(e.target.type === 'checkbox' || e.target.tagName === 'SELECT') asInput(e); });
$('#as-batt').addEventListener('click', e => { const b = e.target.closest('[data-batt]'); if(!b) return; as.battery = b.dataset.batt; as.cur = 0; renderAssess(); });
$('#ev-parq').addEventListener('change', () => { if(cur) renderAssess(); });
// Modo guiado: una prueba por pantalla
function asGuidedSync(){
  document.body.classList.toggle('as-guided', as.guided);
  $('#as-nav').hidden = !as.guided;
  $('#as-guided').textContent = as.guided ? 'Salir del modo guiado' : 'Modo guiado';
  if(!as.guided) return;
  const ids = asIds(); as.cur = Math.max(0, Math.min(ids.length - 1, as.cur));
  $$('.as-test').forEach((d, i) => { d.classList.toggle('cur', i === as.cur); if(i === as.cur) d.open = true; });
  $('#as-pos').textContent = `Prueba ${as.cur + 1} de ${ids.length}`;
  $('#as-prev').disabled = as.cur === 0;
  $('#as-next').textContent = as.cur === ids.length - 1 ? 'Terminar' : 'Siguiente →';
}
$('#as-guided').onclick = async () => {
  as.guided = !as.guided;
  if(as.guided){ const ids = asIds(); const k = ids.findIndex(id => A.valueOf(id, as.data[id]) == null && !as.skip[id]); as.cur = k < 0 ? 0 : k; }
  try{ if(as.guided && !document.fullscreenElement) await document.documentElement.requestFullscreen(); else if(!as.guided && document.fullscreenElement) await document.exitFullscreen(); }catch{}
  asGuidedSync(); window.scrollTo({ top: $('#as-sec').offsetTop - 10 });
};
$('#as-prev').onclick = () => { as.cur--; asGuidedSync(); };
$('#as-next').onclick = () => {
  if(as.cur === asIds().length - 1){ as.guided = false; if(document.fullscreenElement) document.exitFullscreen().catch(() => {}); asGuidedSync(); $('#as-summary').scrollIntoView({ block: 'center' }); return; }
  as.cur++; asGuidedSync(); window.scrollTo({ top: $('#as-sec').offsetTop - 10 });
};
document.addEventListener('fullscreenchange', () => { if(!document.fullscreenElement && as.guided){ as.guided = false; asGuidedSync(); } });
const asSaveData = () => {
  const ids = asIds(), s = A.summarize(ids.filter(id => !as.skip[id]), as.data, asCtx());
  const keep = Object.fromEntries(Object.entries(as.data).filter(([id]) => A.valueOf(id, as.data[id]) != null || (as.data[id] && as.data[id].comps && as.data[id].comps.length)));
  return { tests: { battery: as.battery, data: keep, skip: as.skip, avg: s.avg, done: s.done },
    pushups: A.valueOf('pushups', as.data.pushups), plank: A.valueOf('plank', as.data.plank), chairStand: A.valueOf('chair30', as.data.chair30),
    sitRise: A.valueOf('sit_rise', as.data.sit_rise) };
};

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
  const hab = (cur.intake && cur.intake.habitos) || {};
  $('#nu-strategy').value = C.STRATEGIES[n.strategy] ? n.strategy : (hab.dietType || []).includes('ayuno') ? 'ayuno' : 'flexible';
  $('#nu-creatine').value = n.creatine && n.creatine.protocol ? n.creatine.protocol : '';
  $('#nu-refeed').checked = !!n.refeed;
  fillMenu();
  $('#nu-prot').value = n.protPerKg || C.defaultProtein($('#nu-phase').value, { vegan: isVegan() });
  $('#nu-fat').value = n.fatPerKg || C.defaultFat($('#nu-phase').value);
  $('#pn-goal').value = n.goalKg ?? '';
  // Ajuste calórico manual guardado (los ajustes por defecto de versiones anteriores no cuentan como manuales)
  nuAdj = n.adjManual ? n.adj : (n.adjManual === undefined && Number.isFinite(n.adj) && n.adj !== 0 && n.adj !== C.LEGACY_ADJ[$('#nu-phase').value]) ? n.adj : null;
  $('#pn-title').textContent = 'Plan nutricional de ' + ((cur.user && (cur.user.name || cur.user.email)) || 'tu cliente');
  $('#nu-msg').textContent = n.updatedAt ? `Compartida con el cliente el ${new Date(n.updatedAt).toLocaleDateString('es')}.` : '';
  renderNutOut();
}
function readNut(){
  return { sex: $('#nu-sex').value, age: num('#nu-age'), weightKg: num('#nu-weight'), heightCm: num('#nu-height'),
    bodyFat: num('#nu-bf'), formula: $('#nu-formula').value, activity: $('#nu-activity').value, phase: $('#nu-phase').value,
    adj: nuAdj ?? undefined, protPerKg: num('#nu-prot'), fatPerKg: num('#nu-fat'), minutes: cur.cp.minutes || 45, populations: cur.cp.populations || [],
    strategy: $('#nu-strategy').value, creatine: $('#nu-creatine').value || null, refeed: $('#nu-refeed').checked, vegan: isVegan() };
}
// Dieta vegana (cuestionario o menú sin carne, pescado, huevo ni lácteos): +0,2 g/kg de proteína por defecto
function isVegan(){
  const hab = (cur && cur.intake && cur.intake.habitos) || {};
  return (hab.dietType || []).includes('vegana') || (!!mn && MN.DIETS.vegana.ex.every(x => (mn.exclude || []).includes(x)));
}
function renderNutOut(){
  if(!cur) return;
  const inp = readNut();
  const katchNoBf = inp.formula === 'katch' && !inp.bodyFat;
  const r = C.nutritionPlan(katchNoBf ? { ...inp, formula:'mifflin' } : inp);
  if(!r){ $('#nu-out').innerHTML = '<p class="muted small">Indica edad, peso y talla.</p>'; $('#nu-flags').innerHTML = ''; $('#mn-sec').hidden = true; $('#pn-body').hidden = true; $('#pn-empty').hidden = false; return null; }
  const t = (l, v, s) => `<div><span>${l}</span><b>${v}</b>${s ? `<em>${s}</em>` : ''}</div>`;
  $('#nu-out').innerHTML = t('TMB', r.bmr + ' kcal', C.FORMULAS[r.formula].split(' (')[0]) + t('Gasto diario (GET)', r.tdee + ' kcal')
    + t('Objetivo', r.kcal + ' kcal', C.PHASES[r.phase].label) + t('Proteína', r.protein + ' g', `${r.pct.protein} % · ${fmtN(r.protPerKg)} g/kg`)
    + t('Carbohidratos', r.carbs + ' g', `${r.pct.carbs} %`) + t('Grasas', r.fat + ' g', `${r.pct.fat} % · ${fmtN(r.fatPerKg)} g/kg`)
    + t('Agua', (r.waterMl / 1000).toFixed(1).replace('.', ',') + ' L', `días de entreno (descanso ${(r.waterRestMl / 1000).toFixed(1).replace('.', ',')} L)`)
    + t('Ritmo', `${r.pctWeek > 0 ? '+' : ''}${String(r.pctWeek).replace('.', ',')} %/sem.`, `${r.weeklyKg > 0 ? '+' : ''}${String(r.weeklyKg).replace('.', ',')} kg por semana`)
    + t('Efecto térmico', r.tef + ' kcal', 'de este reparto (incluido en el gasto)')
    + (r.refeed ? t('Día de refeed', r.refeed.kcal + ' kcal', `${r.refeed.carbs} g de carbohidratos · 1 día/semana`) : '');
  // Información (estrategia, agua, creatina) y avisos por separado
  const info = [r.strategyNote, 'Agua los días de entreno: 500 ml 2 h antes y 200 ml cada 15 min durante la sesión (40 ml/kg el resto del día).',
    ...(r.creatine ? [r.creatine.text] : []), ...(isVegan() ? ['Dieta vegana: la proteína por defecto sube 0,2 g/kg por la menor biodisponibilidad de la proteína vegetal.'] : [])];
  const notes = [...r.warnings];
  if(katchNoBf) notes.unshift('Katch-McArdle necesita el % de grasa: se usa Mifflin-St Jeor.');
  if(r.refWeight !== inp.weightKg) notes.push(`Proteína y grasas calculadas sobre un peso de referencia de ${r.refWeight} kg (IMC ≥ 30).`);
  $('#nu-flags').innerHTML = info.map(w => `<p class="td-hint">${esc(w)}</p>`).join('') + notes.map(w => `<p class="td-flag">${esc(w)}</p>`).join('');
  renderPlan(inp, r, katchNoBf, notes);
  renderMenu(r);
  return r;
}
async function saveNutrition(msgEl){
  const r = renderNutOut(); if(!r){ msgEl.textContent = 'Faltan edad, peso o talla en Nutrición.'; return; }
  const inp = readNut(), goalKg = num('#pn-goal');
  const ok = await saveCoachProfile({
    nutrition: clean({ ...r, weightKg: inp.weightKg, heightCm: inp.heightCm, bodyFat: inp.bodyFat, goalKg, adjManual: nuAdj != null, updatedAt: Date.now() }),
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
  const strat = $('#nu-strategy').value;
  if(strat === 'cetogenica') notes.unshift('Cetogénica: el menú tico lleva arroz, frijoles y tortilla y no encaja. El cliente verá una guía cetogénica (proteína, grasas y verduras) en lugar del menú.');
  else if(!menu.exact) notes.push('El menú no llega al 95-105 % de todas las metas: prueba otro plato o perfil.');
  if(strat === 'ayuno' && mn.mealCount > 3) notes.push('Ayuno 16/8: en una ventana de 8 horas caben 2-3 comidas; elige «3 comidas».');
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
