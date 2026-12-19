// ===== FitCoach Casa · app principal =====
import { SPORTS } from './sports.js?v=110';
import { BLOCKS } from './cascade.js?v=110';
import { REGION_LABEL, usableWith, loadTags, BLOCK_SIZE, INTRA_REST, SESSION_MINUTES, nearestMinutes, blockSizeOf, clampRest, CARDIO_FINAL, CARDIO_HINT, cardioMinutes, pickCardio, MACHINE_CAPS, FINISHERS, OBJECTIVES, POPULATIONS, EXERCISES, EQUIPMENT, EQUIPMENT_DETAIL, capsFromDetail, GROUPS, TRAIN_GOALS, getGoal, resolveGoalId, DEFAULT_GOAL, RepCounter, exercisesForGroup, buildGuidedPlan, levelReps, getExercise, POSE_CONNECTIONS, parseWeightList, barbellLadder } from './exercises.js?v=110';
import { createDemoPlayer, resolveDemo } from './demos.js?v=110';
import { FIREBASE_ENABLED, fb } from './firebase.js?v=110';
import { getTodaysPrescribedPlan, buildPlanFromPrescription } from './prescribed.js?v=110';
import { createPoseLandmarker } from './pose.js?v=110';
import * as generator from './generator.js?v=110';
import { generateMonthlyPlan, hasUpcomingPlan } from './planner.js?v=110';
import { LandmarkSmoother, clamp, round, fmtTime, speak, setVoice, vis, LM } from './utils.js?v=110';
import { sfx, setSound, unlock as unlockAudio } from './audio.js?v=110';
import * as api from './api.js?v=110';
import * as store from './storage.js?v=110';
import * as HB from './habits.js?v=110';
import * as ADH from './adherence.js?v=110';
import * as JR from './journey.js?v=110';
import * as CI from './checkin.js?v=110';
import * as HD from './hardday.js?v=110';
import * as RD from './repdata.js?v=110';
import * as PV from './privacy.js?v=110';
import { intakeChanges, changesHTML } from './intake.js?v=110';
import * as AR from './arcade.js?v=110';
import * as ML from './meals.js?v=110';
import { TechniqueMonitor, signatureOf, MovementMatcher } from './biomech.js?v=110';

const $  = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

// Colores del esqueleto en vivo, tomados del tema (con fallback)
const _css = getComputedStyle(document.documentElement);
const OVERLAY_LINE = (_css.getPropertyValue('--accent').trim()||'#34d399');
const OVERLAY_DOT  = (_css.getPropertyValue('--accent2').trim()||'#3b82f6');

// ---------- Estado ----------
let settings = store.loadSettings();
let equipDetail = new Set(['bodyweight','dumbbells','bands','bench','barbell','pullup_bar']); // equipo detallado
let equipWeights = {};                                                                        // pesos por equipo
let equipOther = '';                                                                          // equipo extra escrito por el usuario
let selectedEquip = capsFromDetail(equipDetail);                                              // capacidades derivadas
let currentGroup = 'full';
let currentEx = null;
let counter = null;
let smoother = new LandmarkSmoother(0.55);
let landmarker = null;
let stream = null;
let running = false;
let setActive = false;
let setNumber = 1;
let holdStart = 0;          // para ejercicios de tipo 'hold'
let setMode = 'reps';       // 'reps' | 'amrap' | 'hold'
let targetReps = 10;
let timeLeft = 0;
let repsDone = 0;
let timerInterval = null;
let prepInterval = null;
let lastPhase = 'reset';
let targetReached = false;
let sessionMinutes = 45;                 // tiempo elegido para la rutina guiada
let currentGoal = DEFAULT_GOAL;
let sessionCardio = 'auto';            // cardio final: 'auto' | '' | caminata | bici | eliptica | remo
let sessionFinisher = '';              // bloque de condición física opcional (tabata | hiit)             // objetivo de entrenamiento
let guestSex = '';                        // ajuste rápido para invitados (sexo)
let guestAge = null;                      // ajuste rápido para invitados (edad)
let currentInjuries = [];                 // lesiones activas (de la IA o del perfil) para excluir ejercicios
let paused = false;                       // pausa de la serie/temporizador en curso
let lastDeviations = [];                   // desviaciones de postura detectadas en el último frame
let tech = null;                           // monitor de técnica de la serie (biomech.js)
let rec = null, sideQ = null;              // datos por repetición para después del entrenamiento (repdata.js); sideQ: 1.er lado
let matcher = null;                        // clasificador de movimiento de la serie en curso
let moveWarned = false;                     // ya se avisó de ejercicio no coincidente en esta serie
let currentGuidedPlan = null;            // plan generado (se reusa al empezar / regenerar variante)
let guided = { active:false, plan:null, i:0, set:1, done:0, rest:60 };
let guidedPreview = false;               // el modal de demo abre para el siguiente paso guiado
let lastVideoTs = -1;
let fpsEma = 0, lastFrame = performance.now();
let lastFormRun = 0;
let sessionSetsSummary = [];  // resumen de las series del ejercicio actual
let bilateralEx = false;      // el ejercicio actual se trabaja por lados
let sidePhase = 0;            // 0 = no aplica · 1 = lado 1 · 2 = lado 2
let sideAccum = 0;            // reps/segundos acumulados del primer lado
let continuingSide = false;  // startSet viene de un cambio de lado (no reinicia el conteo bilateral)
let formTally = {};          // informe de técnica: recuento por mensaje {good,warn,bad}

// ---------- DOM ----------
const video = $('#cam'), cvs = $('#overlay'), ctx = cvs.getContext('2d');
const camStatus = $('#cam-status');

setVoice(settings.voice);
setSound(settings.sound);
applyAccessibility();

// ===== Fase 1: accesibilidad =====
function applyAccessibility(){
  const r=document.documentElement;
  r.dataset.scale = settings.textScale || 'normal';
  r.dataset.contrast = settings.contrast ? '1' : '0';
  r.dataset.motion = settings.reduceMotion ? 'off' : 'on';
}

// ======================================================
// Navegación por pestañas
// ======================================================
$$('.tab').forEach(t => t.addEventListener('click', () => {
  $$('.tab').forEach(x=>x.classList.remove('active'));
  t.classList.add('active');
  $$('.view').forEach(v=>v.classList.remove('active'));
  $(`#view-${t.dataset.view}`).classList.add('active');
  updateAuthCTAs();   // FIX 4: mantiene ocultos los CTA de crear perfil en Modo Usuario
  if(t.dataset.view==='entrenar') renderToday();
  if(t.dataset.view==='historial') renderHistory();
  if(t.dataset.view==='calendario') renderCalendar();
  if(t.dataset.view==='perfil') renderPerfil();
  if(t.dataset.view==='habitos'){ showHabits(); updateHabitsDot(); }
  if(t.dataset.view==='comida') ML.renderMeals(coachProfile, auth.user && auth.user.id);
  window.scrollTo({top:0, behavior:'instant'});
}));

// Navegación desde la landing (botones data-goto) y logo → Inicio
function goTo(view){ const b=document.querySelector(`.tab[data-view="${view}"]`); if(b) b.click(); }
document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click', ()=>goTo(b.dataset.goto)));
// «Quiero empezar»: WhatsApp o correo del coach si están en js/config.js; si no, la sección final con la indicación
(function contactCTA(){
  const c = (window.APP_CONFIG && window.APP_CONFIG.contact) || {};
  const wa = String(c.whatsapp || '').replace(/\D/g, ''), mail = String(c.email || '').trim();
  const msg = c.message || 'Hola, quiero empezar con Grego Personal Coach.';
  const href = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(msg)}` : mail ? `mailto:${mail}?subject=${encodeURIComponent('Quiero empezar')}&body=${encodeURIComponent(msg)}` : '';
  document.querySelectorAll('[data-contact]').forEach(a => {
    if(href){ a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.hidden = false; }
    else if(a.hasAttribute('data-contact-final')) a.hidden = true;
  });
  // Agenda del coach para clientes (Perfil → Mi cuenta): solo enlaces https
  const book = document.getElementById('ca-book'), bu = String((window.APP_CONFIG && window.APP_CONFIG.booking) || '').trim();
  if(book && /^https:\/\//.test(bu)){ book.href = bu; book.hidden = false; }
  const hint = document.getElementById('contact-hint');
  if(hint && href) hint.textContent = wa ? 'Te responde por WhatsApp para agendar tu primera conversación.' : 'Te responde por correo para agendar tu primera conversación.';
})();
document.querySelector('.brand')?.addEventListener('click', ()=>goTo('inicio'));

// Vídeos 3D (media/3d): WebM VP9 si el navegador lo reproduce; si no (Safari), MP4
const webmOk=()=> document.createElement('video').canPlayType('video/webm; codecs="vp9"')!=='';

// Animación del hero: sentadilla 3D en bucle (media/3d); el emoji del HTML queda como respaldo.
// El contador de reps avanza con cada vuelta del bucle (3 s = 1 rep).
(function heroDemo(){
  const fig=document.querySelector('.hero-figure'), reps=document.getElementById('hero-reps');
  if(!fig) return;
  const base='media/3d/squat';
  const img=Object.assign(document.createElement('img'), { src:`${base}.jpg?v=110`, alt:'', className:'hero-3d' });
  img.onload=()=>fig.replaceWith(img);
  if(settings.reduceMotion) return;
  // Descarga completa como blob (igual que en la previsualización) para que el service worker la cachee
  fetch(`${base}.${webmOk() ? 'webm' : 'mp4'}?v=110`)
    .then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.blob(); })
    .then(blob=>{
      const v=Object.assign(document.createElement('video'), { src:URL.createObjectURL(blob), muted:true, loop:true, autoplay:true, playsInline:true, className:'hero-3d' });
      v.setAttribute('aria-hidden','true');
      let last=0, n=0;
      v.addEventListener('timeupdate', ()=>{ if(v.currentTime<last && reps){ n=(n%12)+1; reps.textContent=n; } last=v.currentTime; });
      v.addEventListener('loadeddata', ()=>{ (img.isConnected ? img : fig).replaceWith(v); v.play().catch(()=>{}); }, { once:true });
    })
    .catch(()=>{});                              // sin vídeo: queda el póster o el emoji
})();

// ======================================================
// Chips de equipamiento
// ======================================================
function renderEquip(){
  const wrap = $('#equip-chips'); wrap.innerHTML='';
  for(const it of EQUIPMENT_DETAIL){
    const el=document.createElement('button');
    el.className='chip'+(equipDetail.has(it.id)?' on':'');
    el.innerHTML=`<span class="ic">${it.ic}</span>${it.label}`;
    el.onclick=()=>{ toggleEquip(it.id); renderEquip(); renderProfileEquip(); regenPlan(); };
    wrap.appendChild(el);
  }
}
function toggleEquip(id){
  if(equipDetail.has(id)) equipDetail.delete(id); else equipDetail.add(id);
  if(equipDetail.size===0) equipDetail.add('bodyweight');   // nunca vacío
  selectedEquip = capsFromDetail(equipDetail);
}

// Presets rápidos de equipamiento: adaptable sin ser una lista infinita.
const EQUIP_PRESETS = {
  none: ['bodyweight','yoga_mat'],
  home: ['bodyweight','yoga_mat','dumbbells','bands'],
  full: ['bodyweight','yoga_mat','dumbbells','kettlebell','bands','bench','squat_rack','barbell','pullup_bar','landmine'],
  condo:['bodyweight','yoga_mat','dumbbells','bench','multigym','cable_station','treadmill','bike'],
};
function applyEquipPreset(key){
  const ids=EQUIP_PRESETS[key]; if(!ids) return;
  equipDetail=new Set(ids); selectedEquip=capsFromDetail(equipDetail);
  renderEquip(); renderProfileEquip(); regenPlan();
}
$$('[data-preset]').forEach(b=>b.addEventListener('click', ()=>{
  $$('[data-preset]').forEach(x=>x.classList.remove('on')); b.classList.add('on');
  applyEquipPreset(b.dataset.preset);
}));
$('#equip-other')?.addEventListener('input', e=>{ equipOther=e.target.value; });

// Ajuste rápido para invitados (sexo/edad) — el perfil lo sustituye al iniciar sesión
$('#q-sex')?.addEventListener('change', e=>{ guestSex=e.target.value; regenPlan(); });
$('#q-age')?.addEventListener('change', e=>{ guestAge=+e.target.value||null; regenPlan(); });
function updateQuickPersonal(){
  const box=$('#quick-personal'); if(!box) return;
  box.hidden = auth.loggedIn;   // con sesión, manda el perfil
}

// ======================================================
// Chips de grupo muscular
// ======================================================
function renderGroups(){
  const wrap=$('#group-chips'); wrap.innerHTML='';
  for(const [key,{label,ic}] of Object.entries(GROUPS)){
    if(key==='all') continue;  // ya no hay "Todos": el grupo define la sesión
    const el=document.createElement('button');
    el.className='chip group'+(currentGroup===key?' on':'');
    el.innerHTML=`<span class="ic">${ic}</span>${label}`;
    el.onclick=()=>{ currentGroup=key; renderGroups(); regenPlan(); };
    wrap.appendChild(el);
  }
}

// ======================================================
// Chips de objetivo de entrenamiento
// ======================================================
function renderGoals(){
  const wrap=$('#goal-chips'); wrap.innerHTML='';
  for(const [key,g] of Object.entries(TRAIN_GOALS)){
    const el=document.createElement('button');
    el.className='chip goal'+(currentGoal===key?' on':'');
    el.innerHTML=`<span class="ic">${g.ic}</span>${goalName(g)}`;
    el.onclick=()=>{ currentGoal=key; renderGoals(); $('#goal-info').textContent=g.info; regenPlan(); };
    wrap.appendChild(el);
  }
  $('#goal-info').textContent = getGoal(currentGoal).info;
}

// ======================================================
// Rutina guiada del día
// ======================================================
const PHASE_LABEL = { warmup:'Calentamiento', main:'Principal', cooldown:'Flexibilidad' };

function renderFinisherChips(){
  const wrap=$('#finisher-chips'); if(!wrap) return; wrap.innerHTML='';
  // 1) Bloque funcional: formato opcional que organiza varios ejercicios funcionales (no es cardio)
  const none = ['Ninguno', 'Solo fuerza: sin bloque funcional.'];
  for(const [key,label] of [['',none[0]], ...Object.entries(FINISHERS).map(([k,f])=>[k,FMT_NAME[k]||f.label])]){
    const el=document.createElement('button');
    el.className='chip time'+(sessionFinisher===key?' on':'');
    el.textContent=label;
    el.title = key ? CARDIO_HOW[key] : none[1];
    el.onclick=()=>{ sessionFinisher=key; renderFinisherChips(); regenPlan(); };
    wrap.appendChild(el);
  }
  const info=$('#finisher-info');
  if(info) info.innerHTML = sessionFinisher ? `<b>${FMT_NAME[sessionFinisher]}:</b> ${CARDIO_HOW[sessionFinisher]}` : `<b>${none[0]}:</b> ${none[1]}`;
  // 2) Cardio final: aeróbico continuo suave con las opciones que permite el equipo
  const cw=$('#cardio-chips'); if(!cw) return; cw.innerHTML='';
  const auto = sessionCardio === 'auto' ? (pickCardio('', selectedEquip) || pickCardio('caminata', selectedEquip)) : null;   // por defecto: máquina si hay; si no, caminata
  const autoKind = auto ? Object.keys(CARDIO_FINAL).find(k => CARDIO_FINAL[k].ids.includes(auto.id)) : '';
  const shown = sessionCardio === 'auto' ? (autoKind || '') : sessionCardio;
  const opts = [['', 'Ninguno'], ...Object.entries(CARDIO_FINAL).filter(([k]) => k === 'caminata' || pickCardio(k, selectedEquip)?.id !== 'caminata').map(([k, c]) => [k, c.label])];
  for(const [key,label] of opts){
    const el=document.createElement('button');
    el.className='chip time'+(shown===key?' on':'');
    el.textContent=label;
    el.onclick=()=>{ sessionCardio=key; renderFinisherChips(); regenPlan(); };
    cw.appendChild(el);
  }
  const ci=$('#cardio-info');
  if(ci) ci.innerHTML = shown
    ? `<b>${CARDIO_FINAL[shown].label}, ${cardioMinutes(sessionMinutes)} min:</b> ${CARDIO_HINT} Al final, después de la fuerza.`
    : `<b>Sin cardio final:</b> terminas con los estiramientos.`;
}
// Formatos del bloque funcional, explicados en sencillo (con su nombre técnico)
const FMT_NAME = { tabata:'Tabata', hiit:'HIIT', amrap:'AMRAP', rft:'Por tiempo', emom:'EMOM', edt:'EDT' };
const CARDIO_HOW = {
  tabata:'intervalos de 20 s a tope y 10 s de pausa, 8 veces (4 min), alternando ejercicios funcionales.',
  hiit:'intervalos de 30 s fuertes y 30 s de pausa, 6 veces (6 min), alternando ejercicios funcionales.',
  amrap:'«tantas rondas como puedas»: repites un circuito funcional todas las veces posibles en el tiempo marcado.',
  rft:'«por tiempo»: completas 3 rondas de un circuito funcional lo más rápido posible, sin perder la técnica.',
  emom:'«cada minuto»: al empezar cada minuto haces unas repeticiones y descansas lo que sobre del minuto.',
  edt:'«densidad»: dos ejercicios de fuerza alternos durante unos minutos, sumando más repeticiones cada vez.',
};
function renderTimeChips(){
  const wrap=$('#time-chips'); wrap.innerHTML='';
  for(const min of SESSION_MINUTES){
    const el=document.createElement('button');
    el.className='chip time'+(sessionMinutes===min?' on':'');
    el.textContent=`${min} min`;
    el.onclick=()=>{ sessionMinutes=min; renderTimeChips(); regenPlan(); };
    wrap.appendChild(el);
  }
}

// Contexto personal (edad/sexo): del perfil si hay, si no del ajuste rápido de invitado
function personalCtx(){
  const p = profileData || {};
  const cp = coachProfile || {};
  return { age: (p.age ?? cp.age ?? guestAge) || null, sex: p.sex || cp.sex || guestSex || '' };
}

// Genera (y guarda) un plan nuevo mediante el generador experto (carga JSON,
// aplica lesiones y sobrecarga progresiva) y refresca la vista previa.
let prescribedLock = false;

// ===== Programa del coach =====
// Solo hay un coach (cuenta con rol coach/admin, asignado en la consola de Firebase).
// Guarda en clients_dossier/{uid}.coachProfile el objetivo, las poblaciones especiales,
// la zona de volumen, el equipo, etc. La app del cliente lo aplica a la generación
// automática y, si hay plan asignado para hoy, lo carga tal cual.
let coachProfile = null;      // clients_dossier/{uid}.coachProfile
let coachPlanToday = null;    // plan asignado para hoy o null
let coachUpcoming = [];       // próximas sesiones publicadas por el coach
let clientIntake = {};        // cuestionario del cliente (para metas de hábitos por defecto)
let clientCheckins = {};      // check-ins semanales de motivación (expediente.checkins)
let clientIfThen = [];        // planes «si… entonces» (expediente.ifThen)
let fullGuidedPlan = null;    // sesión completa del coach mientras se ve la versión corta («día difícil»)
let intakeByCoach = [];       // cambios que hizo el coach en el cuestionario y el cliente aún no ha visto
let coachFeedback = [];       // feedback del coach (más reciente primero)
let coachPlansAll = [];       // todas las sesiones publicadas (calendario del cliente)
let intakeStatus = null;      // estado del cuestionario del cliente
const COACH_ROLES = ['coach','admin'];
const isCoachSession  = () => FIREBASE_ENABLED && auth.loggedIn && !!auth.user && COACH_ROLES.includes(auth.user.role);
const isClientSession = () => FIREBASE_ENABLED && auth.loggedIn && !!auth.user && !COACH_ROLES.includes(auth.user.role);
const escHTML = t => String(t??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// El coach programa: el cliente solo entrena lo que él publica (y sesiones libres si las habilita).
function setCoachClasses(){
  const managed = isClientSession();
  document.body.classList.toggle('coach-managed', managed);
  document.body.classList.toggle('coach-free', managed && !!(coachProfile && coachProfile.allowFree));
  document.body.classList.toggle('coach-today', managed && !!coachPlanToday);
  const t = $('#guided-title'), sub = $('#guided-sub');
  if(t && sub){
    t.textContent = managed && coachPlanToday ? 'Tu sesión de hoy' : 'Rutina guiada del día';
    const gb = $('#btn-guided'); if(gb) gb.textContent = managed && coachPlanToday ? 'Empezar el plan de hoy' : 'Empezar rutina guiada';
    sub.textContent = managed && coachPlanToday ? 'Programada por tu coach. La app te guía serie a serie y corrige tu técnica.'
      : managed ? 'Sesión libre habilitada por tu coach con los parámetros de tu programa.'
      : 'Sesión automática: combina ejercicios del grupo y objetivo elegidos, avanza sola de una serie/ejercicio al siguiente y se ajusta a tu tiempo.';
  }
}
async function loadUpcoming(uid){
  coachUpcoming = [];
  try{
    const m = await fb();
    const ref = m.collection(m.db,'clients_dossier',uid,'assigned_plans');
    const snap = await m.getDocs(m.query(ref, m.where('date','>=',store.dateKey(new Date())), m.orderBy('date'), m.limit(8)));
    coachUpcoming = snap.docs.map(d=>d.data()).sort((a,b)=>a.date.localeCompare(b.date));
  }catch{}
}
async function loadCoachProfile(uid){
  coachProfile = null; coachPlanToday = null; prescribedLock = false; intakeStatus = null;
  try{
    const m = await fb();
    const s = await m.getDoc(m.doc(m.db,'clients_dossier',uid));
    const d = s.exists() ? s.data() : {};
    coachProfile = d.coachProfile || null;
    intakeStatus = d.intakeStatus || (d.fisico ? 'completo' : null);
    clientIntake = d.intake || {};
    clientCheckins = d.checkins || {};
    maybeAskPrivacy(d);
    clientIfThen = HD.cleanPlans(d.ifThen || []);
    intakeByCoach = d.intakeClientSeen && d.intakeEditedByCoachAt ? intakeChanges(d.intakeClientSeen, clientIntake) : [];
  }catch{}
  await loadUpcoming(uid);
  await loadFeedbackClient(uid);
  try{ const m = await fb(); const snap = await m.getDocs(m.collection(m.db,'clients_dossier',uid,'assigned_plans')); coachPlansAll = snap.docs.map(d=>({ date:d.id, ...d.data() })); }catch{ coachPlansAll = []; }
  if($('#view-calendario')?.classList.contains('active')) renderCalendar();
  setCoachClasses();
  if(coachProfile) applyCoachProfile(coachProfile); else regenPlan();
  updateTabsAccess(); renderToday();   // renderToday también pinta la tarjeta «Tu programa»
  if($('#habits-card') && !$('#habits-card').hidden) renderHabits();   // metas del coach
}
async function loadFeedbackClient(uid){
  coachFeedback = [];
  try{
    const m = await fb();
    const snap = await m.getDocs(m.collection(m.db,'clients_dossier',uid,'feedback'));
    coachFeedback = snap.docs.map(d=>({ id:d.id, ...d.data() })).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  }catch{}
}
// Punto naranja en la pestaña Hábitos cuando hay un mensaje del coach sin leer
function updateHabitsDot(){ document.querySelector('.tab[data-view="habitos"]')?.classList.toggle('has-dot', coachFeedback.some(f=>!f.readAt)); }
async function markFeedbackRead(list){
  const unread = list.filter(f=>!f.readAt); if(!unread.length) return;
  try{
    const m = await fb(); const u = m.auth.currentUser; if(!u) return;
    for(const f of unread){ f.readAt = Date.now(); await m.updateDoc(m.doc(m.db,'clients_dossier',u.uid,'feedback',f.id), { readAt:f.readAt }); }
  }catch{}
}
const fbHTML = (f, cls) => `<div class="${cls}"><span>${f.kind==='semana' ? 'Tu coach · resumen de la semana' : 'Tu coach · ' + escHTML(HB.parseKey(f.date).toLocaleDateString('es-ES',{ weekday:'long', day:'numeric' }))}</span><p>${escHTML(f.text)}</p></div>`;
// ---- Lenguaje sencillo para el cliente (sin jerga técnica de programación) ----
const plainTitle = t => String(t||'').replace(/Full body/gi,'Cuerpo completo').replace(/\bDescarga\b/g,'Recuperación').replace(/\bBase\b/g,'Adaptación').replace(/\bSobrecarga\b/g,'Un paso más');
const POP_PLAIN = {
  adulto_mayor:'Vamos con calma: fuerza, equilibrio y sin saltos.',
  adolescente:'Primero la técnica; nunca entrenes hasta el límite.',
  embarazo:'Sin impactos, sin aguantar la respiración al hacer fuerza y sin llegar al límite. Evita estar mucho rato boca arriba.',
  posparto:'Empezamos suave, trabajando la respiración y el abdomen profundo.',
  hipertension:'No aguantes la respiración al hacer fuerza y no llegues al límite. Mide tu presión antes de entrenar: si está alta, no entrenes y avisa a tu coach.',
  diabetes:'Mide tu glucosa antes y después de entrenar y lleva algo dulce a mano (fruta o zumo).',
  obesidad:'Ejercicios cómodos para tus articulaciones y progreso poco a poco. Suma pasos cada día.',
  osteoporosis:'Fuerza progresiva cuidando la espalda: no dobles ni gires el tronco con peso.',
  menopausia:'La fuerza es tu mejor aliada para huesos y músculos. Cuida el agua y el descanso.',
  ciclo:'Si durante tu menstruación notas más cansancio o dolor, baja un poco el peso y descansa más.',
  lumbalgia:'Abdomen firme y sin dolor: si algo molesta en la espalda, para y avisa a tu coach.',
};
function plainNote(n){
  n = String(n||'');
  if(/^Semana base/i.test(n)) return 'Semana de adaptación: aprende bien cada ejercicio y encuentra tu peso. Termina cada serie con margen.';
  if(/^Semana de progreso/i.test(n)) return 'Semana de progreso: si completas todas las repeticiones con margen, sube un poco el peso.';
  if(/^Semana de sobrecarga/i.test(n)) return 'Semana de un paso más: algunas series más que la semana pasada, con el mismo peso. Si te sobran repeticiones, sube un poco.';
  if(/^Semana de descarga/i.test(n)) return 'Semana de recuperación: menos series y más suave, para que tu cuerpo asimile lo trabajado.';
  if(/^Mantén las cargas/i.test(n)) return 'Mantén el mismo peso y cuida la técnica.';
  if(/^Semana de puesta a punto/i.test(n)) return 'Semana de puesta a punto: menos series con el mismo peso, para llegar fresco y fuerte.';
  if(/^Semana de pruebas/i.test(n)) return 'Esta semana repites las pruebas con tu coach para ver cuánto has mejorado.';
  if(/^Bloque de /i.test(n)) return n.replace(/: (.)/, (m, c) => ': ' + c.toLowerCase()).replace(/\(MEV\)|\(MAV\)/g, '');
  for(const [id,p] of Object.entries(POPULATIONS)) if(n.startsWith(p.label+':')) return POP_PLAIN[id] || n.slice(p.label.length+1).trim();
  return n.replace(/con el RIR indicado/gi,'con margen').replace(/\bRIR\s*(\d)/g,'$1 de sobra');
}
function plainOverload(note){
  const n = String(note||'');
  if(!n || /^Ajuste/i.test(n)) return '';
  if(/\+5 s/.test(n)) return 'Hoy: 5 segundos más';
  if(/sube el peso/i.test(n)) return 'Hoy: sube un poco el peso';
  if(/\+2 reps/.test(n)) return 'Hoy: 2 repeticiones más';
  if(/\+1 serie/.test(n)) return 'Hoy: una serie más';
  if(/descanso/i.test(n)) return 'Hoy: descansa un poco menos';
  if(/variante/i.test(n)) return 'Hoy: prueba una versión más difícil';
  return '';
}
const fmtRest = s => s >= 60 ? `${Math.floor(s/60)} min${s%60 ? ' '+(s%60)+' s' : ''}` : `${s} s`;
const goalName = g => String((g && g.label) || '').replace(/\s*\([^)]*\)/g,'');
const fmtDayShort = k => new Date(k+'T12:00:00').toLocaleDateString('es-ES',{weekday:'short', day:'numeric', month:'short'});
const nextSession = () => coachUpcoming.find(p=>p.date > store.dateKey(new Date()));
// Aplica el programa como valores por defecto (el cliente puede variarlos en la sesión).
function applyCoachProfile(cp){
  if(cp.zone && TRAIN_GOALS[cp.zone]) currentGoal = cp.zone;
  else if(OBJECTIVES[cp.objective]) currentGoal = OBJECTIVES[cp.objective].zone;
  if(cp.finisher==='' || FINISHERS[cp.finisher]) sessionFinisher = cp.finisher || '';
  if(cp.cardio !== undefined && (cp.cardio === '' || cp.cardio === 'auto' || CARDIO_FINAL[cp.cardio])) sessionCardio = cp.cardio;
  if(SESSION_MINUTES.includes(+cp.minutes)) sessionMinutes = +cp.minutes;
  if(cp.level){ settings.level = cp.level; persistSettings(); const sl=$('#sel-level'); if(sl) sl.value=cp.level; }
  if(Array.isArray(cp.equipment) && cp.equipment.length){
    const valid = cp.equipment.filter(id=>EQUIPMENT_DETAIL.some(e=>e.id===id));
    if(valid.length){ equipDetail = new Set(['bodyweight', ...valid]); selectedEquip = capsFromDetail(equipDetail); }
  }
  if(cp.equipWeights) equipWeights = {...equipWeights, ...cp.equipWeights};
  renderEquip(); renderProfileEquip(); renderGoals(); renderTimeChips(); renderFinisherChips();
  regenPlan();
}
// ---- Motivación (js/journey.js): mapa del viaje y «Mi porqué» ----
function journeyState(){
  return JR.journeyFor({ cp: coachProfile || {}, intake: clientIntake || {}, plans: coachPlansAll.length ? coachPlansAll : coachUpcoming, habits: habitLogs,
    today: store.dateKey(new Date()), known: !!habitsFor });
}
// ---- Aviso de privacidad actualizado (js/privacy.js): el cliente acepta la versión vigente ----
// «Ahora no» lo aplaza hasta la próxima visita (sessionStorage); se vuelve a pedir hasta que lo acepte.
const PV_LATER = 'gp.privacy.later';
function maybeAskPrivacy(d){
  const box = $('#privacy-modal'); if(!box) return;
  let later = null; try{ later = sessionStorage.getItem(PV_LATER); }catch{}
  if(!isClientSession() || !PV.needsPrivacy(d) || later === PV.PRIVACY_VERSION){ box.classList.add('hidden'); return; }
  $('#pv-version').textContent = `Versión del ${PV.PRIVACY_LABEL}. Te pedimos que la aceptes para seguir usando la app con tu coach.`;
  $('#pv-changes').innerHTML = PV.PRIVACY_CHANGES.map(c => `<li>${escHTML(c)}</li>`).join('');
  $('#pv-why').textContent = PV.PRIVACY_WHY;
  $('#pv-msg').textContent = '';
  box.classList.remove('hidden');
  setTimeout(() => $('#pv-accept')?.focus(), 50);
}
function closePrivacy(){ $('#privacy-modal')?.classList.add('hidden'); }
$('#pv-accept')?.addEventListener('click', async () => {
  const b = $('#pv-accept'); b.disabled = true; $('#pv-msg').textContent = 'Guardando…';
  try{
    const r = await habitsRef(); if(!r) throw new Error('Inicia sesión de nuevo.');
    await r.m.setDoc(r.m.doc(r.m.db,'clients_dossier',r.uid), { uid: r.uid, ...PV.acceptance() }, { merge: true });
    closePrivacy();
  }catch(err){ $('#pv-msg').textContent = 'No se pudo guardar: ' + err.message; }
  finally{ b.disabled = false; }
});
$('#pv-later')?.addEventListener('click', () => { try{ sessionStorage.setItem(PV_LATER, PV.PRIVACY_VERSION); }catch{} closePrivacy(); });
document.addEventListener('keydown', e => { if(e.key === 'Escape' && !$('#privacy-modal')?.classList.contains('hidden')) $('#pv-later').click(); });

// ---- Check-in semanal (js/checkin.js): 30 s, una vez por semana, lo lee el coach ----
let ciDraft = {};
function checkinRowsNow(){
  return CI.checkinRows({ checkins: clientCheckins, plans: coachPlansAll, habits: habitLogs, today: store.dateKey(new Date()), weeks: 12, cp: coachProfile || {} });
}
function renderCheckin(){
  const card = $('#checkin-card'); if(!card) return;
  if(!isClientSession()){ card.hidden = true; return; }
  const today = store.dateKey(new Date()), mon = CI.weekKey(today);
  const due = CI.dueWeek(clientCheckins, today, JR.programStart({ cp: coachProfile || {}, plans: coachPlansAll }));
  const keys = Object.keys(clientCheckins).sort();
  card.hidden = !due && !keys.length;
  if(card.hidden) return;
  if(due){
    if(card.dataset.week === due && card.querySelector('#ci-send')) return;   // no borra lo que está escribiendo
    card.dataset.week = due; ciDraft = {};
    card.innerHTML = `<div class="row-between"><h2>${due === mon ? 'Check-in de la semana' : '¿Cómo fue la semana pasada?'}</h2><span class="pill">30 segundos</span></div>
      <p class="muted small">Tu coach lo lee para acompañarte mejor. No hay respuestas buenas ni malas.</p>
      ${CI.CHECKIN.map(f => `<div class="ci-q"><p class="ci-label" id="ci-l-${f.k}">${escHTML(f.q)}</p>
        <div class="ci-scale" role="group" aria-labelledby="ci-l-${f.k}">${Array.from({ length: 10 }, (_, i) => i + 1).map(n => `<button type="button" class="chip" data-ci-k="${f.k}" data-v="${n}" aria-pressed="false">${n}</button>`).join('')}</div>
        <div class="ci-ends"><span>1 · ${escHTML(f.lo)}</span><span>10 · ${escHTML(f.hi)}</span></div></div>`).join('')}
      <label class="ci-label" for="ci-hard">¿Qué te costó esta semana?</label><textarea id="ci-hard" rows="2" maxlength="400" placeholder="Opcional"></textarea>
      <label class="ci-label" for="ci-good">¿Qué salió bien?</label><textarea id="ci-good" rows="2" maxlength="400" placeholder="Opcional"></textarea>
      <div class="ci-actions"><button type="button" id="ci-send" class="btn accent" disabled>Enviar a mi coach</button><span id="ci-msg" class="muted small" role="status"></span></div>`;
    return;
  }
  card.dataset.week = '';
  const rows = checkinRowsNow(), last = clientCheckins[keys[keys.length - 1]], thisWeek = !!clientCheckins[mon];
  const insight = CI.clientInsight(rows);
  const open = card.querySelector('details.ci-curve')?.open;
  card.innerHTML = `<div class="row-between"><h2>Mi motivación</h2>${thisWeek ? '<span class="pill">Check-in hecho</span>' : ''}</div>
    <p class="ci-last">${thisWeek ? 'Esta semana' : 'Último check-in'}: ${CI.CHECKIN.map(f => `${f.label} <b>${last[f.k]}</b>`).join(' · ')}</p>
    ${insight ? `<p class="ci-insight">${escHTML(insight)}</p>` : ''}
    ${rows.filter(r => r.mot != null).length >= 2 ? `<details class="ci-curve"${open ? ' open' : ''}><summary>Ver mi curva</summary><div class="ci-plot"><div class="hb-tip" hidden></div><div class="ci-svgbox"></div></div>${CI.legendHTML(rows)}
      <p class="muted small">Las bandas grises son semanas de descarga o de pruebas. Toca una semana para ver el detalle.</p></details>` : ''}`;
  if(open) drawClientCurve();
}
function drawClientCurve(){
  const box = $('#checkin-card .ci-svgbox'); if(!box) return;
  box.innerHTML = CI.curveSVG(checkinRowsNow(), { width: box.clientWidth || 320 });
  const plot = box.parentElement; if(!plot.dataset.tips){ HB.bindTooltips(plot); plot.dataset.tips = '1'; }
}
$('#checkin-card')?.addEventListener('toggle', e => { if(e.target.matches('details.ci-curve') && e.target.open) drawClientCurve(); }, true);
$('#checkin-card')?.addEventListener('click', async e => {
  const b = e.target.closest('[data-ci-k]');
  if(b){
    ciDraft[b.dataset.ciK] = +b.dataset.v;
    $$(`#checkin-card [data-ci-k="${b.dataset.ciK}"]`).forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    $('#ci-send').disabled = !CI.makeEntry(ciDraft);
    return;
  }
  if(!e.target.closest('#ci-send')) return;
  const week = $('#checkin-card').dataset.week, entry = CI.makeEntry({ ...ciDraft, hard: $('#ci-hard').value, good: $('#ci-good').value });
  if(!week || !entry) return;
  $('#ci-send').disabled = true; $('#ci-msg').textContent = 'Enviando…';
  try{
    const r = await habitsRef(); if(!r) throw new Error('Inicia sesión para enviarlo.');
    await r.m.setDoc(r.m.doc(r.m.db,'clients_dossier',r.uid), { uid: r.uid, checkins: { [week]: entry } }, { merge: true });
    clientCheckins = { ...clientCheckins, [week]: entry };
    renderMotivation();
  }catch(err){ $('#ci-msg').textContent = 'No se pudo enviar: ' + err.message; $('#ci-send').disabled = false; }
});

// ---- Día difícil (js/hardday.js): versión corta de la sesión del coach ----
const shortAvailable = () => isClientSession() && prescribedLock && !!coachPlanToday && !!currentGuidedPlan && (coachProfile || {}).allowShort !== false;
function setShortMode(on){
  if(!shortAvailable() && on) return false;
  if(on && !currentGuidedPlan.short){ fullGuidedPlan = currentGuidedPlan; currentGuidedPlan = HD.shortPlan(fullGuidedPlan) || fullGuidedPlan; }
  else if(!on && currentGuidedPlan && currentGuidedPlan.short && fullGuidedPlan){ currentGuidedPlan = fullGuidedPlan; fullGuidedPlan = null; }
  renderGuidedPreview();
  return true;
}
function updateShortButton(){
  const b = $('#btn-short'); if(!b) return;
  b.hidden = !shortAvailable();
  const on = !!(currentGuidedPlan && currentGuidedPlan.short);
  b.textContent = on ? 'Volver a la sesión completa' : 'Día difícil: versión corta';
  b.setAttribute('aria-pressed', on);
  const g = $('#btn-guided'); if(g && prescribedLock && coachPlanToday) g.textContent = on ? 'Empezar la versión corta' : 'Empezar el plan de hoy';
}
$('#btn-short')?.addEventListener('click', () => setShortMode(!(currentGuidedPlan && currentGuidedPlan.short)));
// Desde las tarjetas de motivación: lleva a Entrenar con la versión corta puesta
document.addEventListener('click', e => {
  if(!e.target.closest('[data-hardday]')) return;
  e.preventDefault();
  document.querySelector('.tab[data-view="entrenar"]')?.click();
  setTimeout(() => { setShortMode(true); $('#guided-preview')?.scrollIntoView({ behavior: settings.reduceMotion ? 'auto' : 'smooth', block: 'start' }); }, 50);
});

// ---- Planes «si… entonces» (los escribe el cliente; el coach puede proponerlos) ----
let ifThenEditing = false;
function ifThenHTML(){
  const sug = HD.suggestIfThen(clientIntake || {}).filter(p => !clientIfThen.some(q => q.if === p.if));
  if(!ifThenEditing) return `<div class="it-box"><p class="jr-line"><span>Mis planes «si… entonces»</span></p>
      ${clientIfThen.length ? `<ul class="it-list">${clientIfThen.map(p => `<li>${escHTML(HD.planText(p))}${p.by === 'coach' ? ' <small class="muted">(con tu coach)</small>' : ''}</li>`).join('')}</ul>`
        : '<p class="muted small">Decide de antemano qué harás cuando aparezca un obstáculo: así es más fácil no saltarte el plan.</p>'}
      <button type="button" class="btn ghost" data-it-edit>${clientIfThen.length ? 'Cambiar mis planes' : 'Escribir mis planes'}</button></div>`;
  const rows = [...clientIfThen, {}, {}, {}].slice(0, HD.MAX_PLANS);
  return `<div class="it-box it-edit"><p class="jr-line"><span>Mis planes «si… entonces»</span></p>
    ${sug.length ? `<p class="muted small">Ideas a partir de tu cuestionario (tócalas para usarlas):</p><div class="it-sug">${sug.map((p, i) => `<button type="button" class="chip" data-it-sug="${i}">${escHTML(HD.planText(p))}</button>`).join('')}</div>` : ''}
    ${rows.map((p, i) => `<div class="it-row"><label>Si <input type="text" data-it-if="${i}" maxlength="160" value="${escHTML(p.if || '')}" placeholder="ej. tengo un día de mucho trabajo" /></label>
      <label>entonces <input type="text" data-it-then="${i}" maxlength="200" value="${escHTML(p.then || '')}" placeholder="ej. hago la versión corta en casa" /></label></div>`).join('')}
    <div class="ci-actions"><button type="button" class="btn accent" data-it-save>Guardar mis planes</button><button type="button" class="btn ghost" data-it-cancel>Cancelar</button><span class="muted small" id="it-msg" role="status"></span></div></div>`;
}
$('#why-card')?.addEventListener('click', async e => {
  const t = e.target;
  if(t.closest('[data-it-edit]')){ ifThenEditing = true; renderMotivation(); return; }
  if(t.closest('[data-it-cancel]')){ ifThenEditing = false; renderMotivation(); return; }
  const sg = t.closest('[data-it-sug]');
  if(sg){
    const p = HD.suggestIfThen(clientIntake || {}).filter(x => !clientIfThen.some(q => q.if === x.if))[+sg.dataset.itSug]; if(!p) return;
    const i = [...$$('#why-card [data-it-if]')].findIndex(x => !x.value.trim()); if(i < 0) return;
    $(`#why-card [data-it-if="${i}"]`).value = p.if; $(`#why-card [data-it-then="${i}"]`).value = p.then; sg.disabled = true;
    return;
  }
  if(!t.closest('[data-it-save]')) return;
  const prev = clientIfThen;
  const list = HD.cleanPlans($$('#why-card [data-it-if]').map((x, i) => {
    const old = prev.find(q => q.if === x.value.trim());
    return { if: x.value, then: $(`#why-card [data-it-then="${i}"]`).value, by: old && old.then === $(`#why-card [data-it-then="${i}"]`).value.trim() ? old.by : 'cliente', at: old ? old.at : Date.now() };
  }));
  $('#it-msg').textContent = 'Guardando…';
  try{
    const r = await habitsRef(); if(!r) throw new Error('Inicia sesión para guardarlos.');
    await r.m.setDoc(r.m.doc(r.m.db,'clients_dossier',r.uid), { uid: r.uid, ifThen: list }, { merge: true });
    clientIfThen = list; ifThenEditing = false; renderMotivation();
  }catch(err){ $('#it-msg').textContent = 'No se pudo guardar: ' + err.message; }
});

function renderMotivation(){
  renderCheckin();
  renderWeekStrip();
  const jc = $('#journey-card'), wc = $('#why-card'); if(!jc || !wc) return;
  const on = isClientSession();
  const J = on ? journeyState() : null, W = JR.whyOf(clientIntake || {}, coachProfile || {});
  const hard = !!J && J.kind === 'situacion';
  jc.hidden = !J;
  if(J) jc.innerHTML = `<div class="row-between"><h2>${J.kind === 'etapa' && J.week ? `Semana ${J.week} · ` : ''}${escHTML(J.label)}</h2><span class="pill">${J.kind === 'etapa' ? 'Tu proceso' : J.kind === 'fase' ? 'Esta semana' : 'Hoy'}</span></div>
    <p class="jr-line"><span>Lo que puedes sentir</span>${escHTML(J.feel)}</p>
    <details class="jr-more"${hard ? ' open' : ''}><summary>Por qué pasa y qué hacer</summary>
      <p class="jr-line"><span>Por qué pasa</span>${escHTML(J.why)}</p><p class="jr-line"><span>Qué hacer</span>${escHTML(J.todo)}</p></details>
    ${hard && shortAvailable() ? '<button type="button" class="btn accent jr-short" data-hardday>Hacer la versión corta de hoy</button>' : ''}`;
  wc.hidden = !(on && W.text);
  if(wc.hidden) return;
  const today = store.dateKey(new Date());
  const WS = habitSched.size ? ADH.weekSummary({ habits: habitLogs, plans: habitSched, now: today }) : null;
  const weekTxt = WS && WS.scheduled ? `Llevas ${WS.done} de ${WS.scheduled} ${WS.scheduled === 1 ? 'sesión' : 'sesiones'} esta semana.` : '';
  wc.classList.toggle('emph', hard);
  if(ifThenEditing && wc.querySelector('.it-edit')) return;   // no borra lo que está escribiendo
  wc.innerHTML = `<div class="row-between"><h2>Mi porqué</h2>${W.by === 'coach' ? '<span class="pill">con tu coach</span>' : ''}</div>
    <blockquote class="why-quote">«${escHTML(W.text)}»</blockquote>
    ${W.inspiration ? `<p class="jr-line"><span>Te inspira</span><b>${escHTML(W.inspiration)}</b>${W.inspirationWhy ? ` · ${escHTML(W.inspirationWhy)}` : ''}</p>` : ''}
    ${W.goal ? `<p class="jr-line"><span>Tu meta</span><b>${escHTML(W.goal)}</b></p>` : ''}
    ${W.success ? `<p class="jr-line"><span>Sabrás que lo lograste cuando</span>${escHTML(W.success)}</p>` : ''}
    ${W.process || weekTxt ? `<p class="jr-line"><span>Lo que depende de ti esta semana</span>${escHTML([W.process, weekTxt].filter(Boolean).join(' · '))}</p>` : ''}
    ${W.by === 'coach' ? '' : '<p class="muted small">Son tus palabras del cuestionario. Puedes cambiarlas en <a href="/onboarding">tu cuestionario</a> o pulirlas con tu coach.</p>'}
    ${ifThenHTML()}`;
}

// ---- Primera vista del programa (v108): lenguaje claro, la semana de un vistazo y el bloque como un camino ----
const PHASE_PLAIN = {
  base: ['Adaptación', 'Aprende bien cada ejercicio y encuentra tu peso. Termina cada serie con margen.'],
  progreso: ['Progreso', 'Si completas las repeticiones con margen, sube un poco el peso.'],
  sobrecarga: ['Un paso más', 'Algunas series más que la semana pasada, con el mismo peso.'],
  descarga: ['Recuperación', 'Menos series y más suave: tu cuerpo asimila lo trabajado.'],
  afinar: ['Puesta a punto', 'Menos series con el mismo peso, para llegar con energía.'],
  mantener: ['Mantenimiento', 'Mantén el peso y cuida la técnica.'],
};
const phaseKey = p => !p ? null : p.phase === 'progreso' && (p.overload || /Sobrecarga/.test(p.phaseLabel || p.title || '')) ? 'sobrecarga' : p.phase || null;
const GROUP_LABELS = Object.values(GROUPS).map(g => g.label);
const groupOf = p => plainTitle(String((p && p.title) || '').split(' · ').find(t => GROUP_LABELS.includes(t)) || '') || 'Tu sesión';
const sessionCount = p => ((p && p.steps) || []).filter(s => !['warmup', 'cooldown'].includes(s.phase)).length;
// Bloque en curso: la sesión de esta semana (o la próxima) y las semanas de su propuesta
function blockInfo(){
  const today = store.dateKey(new Date()), mon = ADH.mondayOf(today);
  const ref = coachPlanToday || coachPlansAll.filter(p => p.date && ADH.mondayOf(p.date) === mon).sort((a, b) => a.date.localeCompare(b.date))[0] || nextSession();
  if(!ref || !ref.week) return null;
  const same = coachPlansAll.filter(p => p.week && (!ref.proposalId || p.proposalId === ref.proposalId));
  const weeks = [...new Set(same.map(p => p.week))].sort((a, b) => a - b);
  if(!weeks.length) return null;
  return { week: ref.week, total: Math.max(...weeks), weeks, phases: weeks.map(w => phaseKey(same.find(x => x.week === w))), cur: phaseKey(ref) };
}
function blockPathHTML(B){
  const P = k => PHASE_PLAIN[k] || ['', ''];
  return `<div class="cb"><p class="cb-top"><b>Semana ${B.week} de ${B.total}</b>${P(B.cur)[0] ? ` · ${escHTML(P(B.cur)[0])}` : ''}</p>
    <div class="cb-bar" aria-hidden="true">${B.weeks.map((w, i) => `<span class="cb-s ${B.phases[i] || ''}${w < B.week ? ' past' : w === B.week ? ' now' : ''}" title="Semana ${w}: ${escHTML(P(B.phases[i])[0])}"></span>`).join('')}</div>
    ${P(B.cur)[1] ? `<p class="cb-txt">${escHTML(P(B.cur)[1])}</p>` : ''}</div>`;
}
// La semana de lunes a domingo: días con sesión, hechos y hoy
function renderWeekStrip(){
  const box = $('#coach-week'); if(!box) return;
  const today = store.dateKey(new Date()), mon = ADH.mondayOf(today);
  const days = Array.from({ length: 7 }, (_, i) => { const d = HB.parseKey(mon); d.setDate(d.getDate() + i); return ADH.keyOf(d); });
  const planned = new Set(coachPlansAll.map(p => p.date));
  const done = k => ADH.trainedOn(habitLogs[k]) || (k === today && store.trainedToday());
  const n = days.filter(k => planned.has(k)).length, nd = days.filter(k => planned.has(k) && done(k)).length;
  const L = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  box.innerHTML = `<div class="cw" role="list" aria-label="Tu semana">${days.map((k, i) => {
      const pl = planned.has(k), dn = done(k), past = k < today;
      const cls = [pl ? 'pl' : '', dn ? 'dn' : '', k === today ? 'td' : '', past && pl && !dn ? 'miss' : ''].filter(Boolean).join(' ');
      const lab = `${HB.parseKey(k).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' })}: ${dn ? 'entrenado' : pl ? (past ? 'sesión sin hacer' : k === today ? 'sesión hoy' : 'sesión') : 'descanso'}`;
      return `<span class="cw-d ${cls}" role="listitem" aria-label="${escHTML(lab)}"><b>${L[i]}</b><i aria-hidden="true">${dn ? '✓' : ''}</i></span>`; }).join('')}</div>
    <p class="cw-txt">${n ? `Esta semana llevas <b>${nd} de ${n}</b> ${n === 1 ? 'sesión' : 'sesiones'}.` : 'Esta semana no tienes sesiones publicadas.'}</p>`;
}
// Primera vez con un programa publicado: cómo funciona (se oculta para siempre al pulsar «Entendido»)
const welcomeKey = () => `gp.welcome.${(auth.user && auth.user.id) || ''}`;
function renderWelcome(){
  const c = $('#welcome-card'); if(!c) return;
  let seen = false; try{ seen = !!localStorage.getItem(welcomeKey()); }catch{}
  c.hidden = !isClientSession() || seen || !coachPlansAll.length;
  if(c.hidden) return;
  c.innerHTML = `<h2>Así funciona tu programa</h2>
    <ol class="wl-steps">
      <li><b>Los días que toca, pulsa «Empezar».</b> La app te guía ejercicio a ejercicio y te avisa de los descansos; con la cámara, además, cuenta tus repeticiones.</li>
      <li><b>¿Dudas con un ejercicio?</b> Tócalo para ver cómo se hace.</li>
      <li><b>Al terminar, di cómo te sentiste.</b> Tu coach lo ve y ajusta lo que haga falta.</li>
      ${(coachProfile || {}).allowShort !== false ? '<li><b>¿Día difícil?</b> Haz la versión corta: también cuenta.</li>' : ''}
    </ol>
    <button type="button" class="btn accent" data-welcome-ok>Entendido</button>`;
}
$('#welcome-card')?.addEventListener('click', e => {
  if(!e.target.closest('[data-welcome-ok]')) return;
  try{ localStorage.setItem(welcomeKey(), '1'); }catch{}
  $('#welcome-card').hidden = true;
});

function renderCoachCard(){
  renderMotivation();
  const card = $('#coach-card'); if(!card) return;
  if(isCoachSession()){
    card.hidden = false;
    $('#coach-card-tag').textContent = 'Coach';
    $('#coach-card-plan').hidden = false;
    $('#coach-card-plan').textContent = 'Estás en la app de clientes. Gestiona programas, planes y valoraciones desde tu panel.';
    $('#coach-card-body').innerHTML = '<a class="btn accent" href="/trainer_dashboard">Abrir el panel del coach</a>';
    return;
  }
  card.hidden = !isClientSession();
  renderWelcome();
  if(card.hidden) return;
  const cp = coachProfile;
  const next = nextSession();
  const intakeCta = intakeStatus !== 'completo'
    ? `<div class="coach-cta"><p class="muted small">Tu coach necesita conocerte para programar tu entrenamiento.</p><a class="btn accent" href="/onboarding">${intakeStatus ? 'Continuar mi cuestionario' : 'Completar mi cuestionario'}</a></div>` : '';
  const upcoming = coachUpcoming.filter(p=>p.date > store.dateKey(new Date())).slice(0,4);
  const list = upcoming.length ? `<details class="coach-more"><summary>Próximas sesiones</summary><ul class="coach-next">${upcoming.map(p=>`<li><b>${escHTML(fmtDayShort(p.date))}</b><span>${escHTML(groupOf(p))}${p.estMin ? ` · ~${p.estMin} min` : ''}</span></li>`).join('')}</ul></details>` : '';
  $('#coach-card-tag').textContent = coachPlanToday ? 'Sesión de hoy' : (upcoming.length || next) ? 'Programación activa' : 'En preparación';
  // La portada del día ya dice qué toca hoy: aquí solo el estado cuando aún no hay programación
  const status = coachPlanToday || next ? ''
    : intakeStatus !== 'completo' ? 'Completa tu cuestionario para que tu coach prepare tu programación.'
    : 'Tu coach está preparando tu programación. Aparecerá aquí cuando la publique.';
  $('#coach-card-plan').textContent = status; $('#coach-card-plan').hidden = !status;
  const week = coachPlansAll.length ? '<div id="coach-week" class="coach-week"></div>' : '';
  if(!cp){ $('#coach-card-body').innerHTML = week + intakeCta + list; renderWeekStrip(); return; }
  const obj = OBJECTIVES[cp.objective];
  const pops = (cp.populations||[]).map(id=>POPULATIONS[id] && POPULATIONS[id].label).filter(Boolean);
  const days = (cp.weekdays && cp.weekdays.length) || cp.daysPerWeek;
  const chips = [obj && obj.label, days ? `${days} días a la semana` : '', cp.minutes ? `${cp.minutes} min por sesión` : ''].filter(Boolean);
  const B = blockInfo();
  const n = cp.nutrition;
  $('#coach-card-body').innerHTML = `<div class="cc-grid"><div class="cc-a">${week}
    ${B ? blockPathHTML(B) : ''}</div><div class="cc-b">
    ${cp.notes ? `<blockquote class="coach-quote">${escHTML(cp.notes)}<cite>Tu coach</cite></blockquote>` : ''}
    ${chips.length ? `<p class="coach-chips">${chips.map(c => `<span>${escHTML(c)}</span>`).join('')}</p>` : ''}
    ${pops.length ? `<p class="muted small">Tu programa tiene en cuenta: ${pops.map(escHTML).join(' · ')}</p>` : ''}
    ${list}
    ${n && n.kcal ? `<details class="coach-more"><summary>Tu guía de nutrición</summary><div class="coach-macros">
      <div><b>${n.kcal}</b><span>kcal/día</span></div><div><b>${n.protein} g</b><span>proteína</span></div>
      <div><b>${n.carbs} g</b><span>carbohidratos</span></div><div><b>${n.fat} g</b><span>grasas</span></div>
      ${n.waterMl ? `<div><b>${(n.waterMl/1000).toFixed(1).replace('.', ',')} L</b><span>agua los días de entreno</span></div>` : ''}</div>
      ${n.strategyNote ? `<p class="muted small">${escHTML(n.strategyNote)}</p>` : ''}
      ${n.waterRestMl ? `<p class="muted small">Agua: ${(n.waterRestMl/1000).toFixed(1).replace('.', ',')} L los días de descanso. Los de entreno, además, 500 ml 2 h antes y 200 ml cada 15 min durante la sesión.</p>` : ''}
      ${n.refeed ? `<p class="muted small">Refeed: 1 día por semana (mejor el de la sesión más dura) sube a ${n.refeed.kcal} kcal con ${n.refeed.carbs} g de carbohidratos.</p>` : ''}
      ${n.creatine ? `<p class="muted small">${escHTML(n.creatine.text)}</p>` : ''}</details>` : ''}
    ${intakeCta}</div></div>`;
  renderWeekStrip();
  const unread = coachFeedback.find(f=>!f.readAt);
  updateHabitsDot();
  if(intakeByCoach.length) $('#coach-card-body').insertAdjacentHTML('afterbegin', `<div class="iq-notice"><p><b>Tu coach actualizó tu cuestionario</b> · ${intakeByCoach.length} ${intakeByCoach.length === 1 ? 'cambio' : 'cambios'}</p>
    ${changesHTML(intakeByCoach.map(c => ({ ...c, prog: false })))}<p class="muted small">Si algo no es correcto, cámbialo en tu cuestionario: tu coach lo verá.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn accent" data-iq-seen>Entendido</button><a class="btn ghost" href="/onboarding">Ver mis respuestas</a></div></div>`);
  if(unread) $('#coach-card-body').insertAdjacentHTML('afterbegin', fbHTML(unread, 'coach-msg').replace('</p></div>', '</p><a href="#" data-goto-habits>Ver en Hábitos</a></div>'));
}
// Si el coach prescribió un plan para HOY, se carga tal cual y se anula la generación
// automática (incluida "Otra variante").
async function loadPrescribedForToday(){
  if(!isClientSession()) return null;
  try{
    const m = await fb();
    const u = m.auth.currentUser;
    if(!u) return null;
    const doc = await getTodaysPrescribedPlan(m, u.uid);
    const changed = (coachPlanToday && coachPlanToday.date) !== (doc && doc.date);
    coachPlanToday = doc || null;
    setCoachClasses();
    if(changed) renderToday();
    if(!doc) return null;
    const plan = buildPlanFromPrescription(doc);
    return plan.steps.length ? plan : null;
  }catch{ return null; }
}

let regenSeq = 0;   // solo la última llamada escribe el plan (evita que una generación lenta pise la sesión del coach)
async function regenPlan(){
  const my = ++regenSeq;
  renderFinisherChips();   // «Cardio suave» o «Sin cardio» según el equipo elegido
  // Prioridad estricta al plan prescrito por el entrenador.
  if(prescribedLock && currentGuidedPlan){ renderGuidedPreview(); return; }
  const pres = await loadPrescribedForToday();
  if(my !== regenSeq) return;
  if(pres){ currentGuidedPlan = pres; fullGuidedPlan = null; prescribedLock = true; renderGuidedPreview(); return; }
  if(isClientSession() && !(coachProfile && coachProfile.allowFree)){ currentGuidedPlan = null; return; }   // programa el coach

  const pc = personalCtx();
  const plan = await generator.generateRoutine({
    group: currentGroup, equip: selectedEquip, minutes: sessionMinutes,
    goal: currentGoal, level: settings.level, age: pc.age, sex: pc.sex,
    rest: settings.rest, injuries: [...currentInjuries, ...((coachProfile && coachProfile.injuries) || [])],
    finisher: sessionFinisher, cardio: sessionCardio,
    objective: coachProfile && coachProfile.objective, populations: (coachProfile && coachProfile.populations) || [],
    feel: store.lastSessionRPE(currentGroup),   // RPE de la última sesión de este foco
    isBajoImpacto: !!(profileData && profileData.isBajoImpacto),   // filtro poblaciones especiales
  });
  if(my !== regenSeq || prescribedLock) return;
  currentGuidedPlan = plan;
  renderGuidedPreview();
}

// Tarjeta expandible de un ejercicio (reutilizada en la vista por bloques)
function gpItemHTML(s, n, chip){
  const perSide = s.bilateral ? (s.mode==='hold' ? ' ×2 lados' : ' por lado') : '';
  const secs = s.secs >= 120 && s.secs % 60 === 0 ? `${s.secs/60} min` : `${s.secs}s`;   // cardio final en minutos
  const dose = (s.mode==='hold' ? `${s.sets>1?s.sets+'× ':''}${secs}` : s.fmt && (s.phase==='cond' || s.phase==='tech') ? `${String(s.repsLabel||s.reps).replace(/ por lado$/, '')} reps` : `${s.sets} × ${s.repsLabel||s.reps}`) + perSide;
  const ovTxt = s.overload ? plainOverload(s.overload.note) : '';
  const ov = ovTxt ? `<span class="gp-phase ov">${ovTxt}</span>` : '';
  const cues = s.ex.cues.map(c=>`<li>${c}</li>`).join('');
  const tag = n ? `<span class="gp-station">${n}</span>` : '';
  const rir = s.rir ? `<span class="gp-phase" title="Elige un peso con el que podrías hacer ${s.rir} repeticiones más al acabar la serie">Termina con ${s.rir} de sobra</span>` : '';
  const appr = s.approach ? `<span class="gp-phase" title="Calentamiento específico: prepara el ejercicio mejor que el calentamiento general">Antes: 1 serie ligera de aproximación</span>` : '';
  const kg = s.kg ? `<span class="gp-phase" title="Carga de partida calculada por tu coach a partir de tu valoración">Peso sugerido: ~${String(s.kg).replace('.', ',')} kg</span>` : '';
  const tempo = s.tempo ? `<span class="gp-phase" title="Segundos de cada fase: bajada · pausa abajo · subida · pausa arriba">Cadencia ${escHTML(s.tempo)}</span>` : '';
  return `<details class="gp-item">
    <summary class="gp-sum">
      ${tag}<span class="gp-emoji">${s.emoji}</span>
      <span class="gp-main"><span class="gp-name">${s.name}</span> ${chip?`<span class="gp-phase">${chip}</span>`:''} ${appr} ${kg} ${tempo} ${rir} ${ov}</span>
      <span class="gp-sets">${dose}</span>
      <span class="gp-chevron">▾</span>
    </summary>
    <div class="gp-detail">
      <p class="gp-muscles">${s.ex.muscles} · ${s.ex.view}</p>
      <p class="gp-cues-title">Cómo hacerlo bien</p>
      <ul>${cues}</ul>
      <button class="link gp-demo" data-id="${s.id}">Ver demostración animada</button>
    </div>
  </details>`;
}
function renderGuidedPreview(){
  const box=$('#guided-preview');
  const plan=currentGuidedPlan;
  if(!plan || !plan.steps.length){ box.innerHTML='<p class="muted small">No hay ejercicios para esta combinación. Prueba con otro equipamiento u objetivo.</p>'; return; }
  const label = plan.prescribed ? 'Tu coach' : plainTitle(GROUPS[currentGroup]?.label || 'Full body');
  const G = plan.goal;
  const fullRest = (G && G.rest) || settings.rest;

  const warm = plan.steps.filter(s=>s.phase==='warmup');
  const main = plan.steps.filter(s=>s.phase==='main');
  const cool = plan.steps.filter(s=>s.phase==='cooldown');
  const coreB = plan.steps.filter(s=>s.phase==='core');
  const tech = plan.steps.filter(s=>s.phase==='tech');                                 // clase funcional: bloque técnico
  const cond = plan.steps.filter(s=>s.phase==='cond' && s.fmt);                       // bloque funcional (WOD en la clase)
  const cardioB = plan.steps.filter(s=>s.phase==='cardio' || (s.phase==='cond' && !s.fmt));   // cardio final (y planes antiguos)
  const STATION = i => String.fromCharCode(65+i);   // A, B, C…
  const foldAll = isClientSession();   // el cliente del coach ve primero el mapa de la sesión; toca cada parte para abrirla

  // Bloque genérico (cabecera + ejercicios + nota de descanso)
  // Cada sección se puede plegar (toca la cabecera); plegada muestra cuántos ejercicios tiene
  const blockHTML = (title, cls, items, restNote) => {
    const n = (items.match(/class="gp-item"/g) || []).length;
    return `<details class="gp-block ${cls}"${foldAll ? '' : ' open'}>
       <summary class="gp-bhead"><span class="gp-btitle">${title}</span><span class="gp-bcount">${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}</span><span class="gp-chevron" aria-hidden="true">▾</span></summary>
       <div class="gp-list">${items}</div>
       ${restNote?`<p class="gp-brest muted small">${restNote}</p>`:''}
     </details>`; };

  let html = '';
  if(warm.length){
    html += blockHTML('Calentamiento · movilidad y activación', 'warm', warm.map(s=>gpItemHTML(s, '', s.fn)).join(''),
      'Primero suelta las articulaciones y después activa los músculos que vas a usar. Ritmo suave, sin cansarte.');
  }
  if(tech.length){
    const f = tech[0].fmt || { minutes:10 };
    html += blockHTML(`Bloque técnico · ${escHTML((tech[0].fn || 'técnica').replace(/^Técnica de /, ''))}`, 'main', tech.map(s=>gpItemHTML({...s, rir:null, sets:1})).join(''),
      `${f.minutes} min: al empezar cada minuto haz ${escHTML(String(tech[0].repsLabel || tech[0].reps))} repeticiones con técnica perfecta y carga ligera-moderada; descansa lo que quede del minuto. Si la técnica se rompe, baja el peso.`);
  }
  // Metodología: series rectas (1), superseries (2) o circuito de 3 (por defecto)
  const BS = blockSizeOf(plan.method), BNAME = BS === 1 ? 'Ejercicio' : BS === 2 ? 'Superserie' : 'Bloque';
  for(let i=0, b=1; i<main.length; i+=BS, b++){
    const block = main.slice(i, i+BS);
    const size = block.length, rounds = Math.max(...block.map(s=>s.sets||1));
    const items = block.map((s,idx)=>gpItemHTML(s, size>1 ? STATION(idx) : '')).join('');
    const roundRest = blockRest(block, fullRest);
    const names = block.map((_,idx)=>STATION(idx)), seq = names.slice(0,-1).join(', ') + ' y ' + names[names.length-1];
    // Si un ejercicio del bloque lleva menos series, en las últimas vueltas se salta
    const fewer = block.map((s,idx)=>[STATION(idx), s.sets||1]).filter(([,n])=>n<rounds);
    const fewerTxt = fewer.length ? ` ${fewer.map(([k,n])=>`${k} solo ${n} ${n===1?'serie':'series'}`).join('; ')}: en las vueltas que sobran, sáltalo.` : '';
    const rest = size>1
      ? `Haz ${seq} seguidos (descansa ${INTRA_REST} s entre uno y otro). Repite ${rounds} vueltas y descansa ${fmtRest(roundRest)} entre vuelta y vuelta.${fewerTxt}`
      : `${rounds} series. Descansa ${fmtRest(roundRest)} entre series.`;
    html += blockHTML(`${size === 1 && BS > 1 ? 'Bloque' : BNAME} ${b}`, 'main', items, rest);
  }
  if(cond.length){
    const f = cond[0].fmt;
    const desc = {
      tabata:`${f.intervals} rondas de ${f.work} s a buen ritmo y ${f.rest} s de pausa, alternando los ejercicios.`,
      hiit:`${f.intervals} rondas de ${f.work} s a buen ritmo y ${f.rest} s de pausa, alternando los ejercicios.`,
      amrap:`${f.minutes} min: haz tantas vueltas como puedas, a tu ritmo.`,
      rft:`Completa ${f.rounds} vueltas lo más rápido que puedas, con buena técnica (máximo ${f.minutes} min).`,
      emom:`${f.minutes} min: al empezar cada minuto haz las repeticiones de un ejercicio y descansa lo que quede de ese minuto.`,
      edt:`${f.minutes} min: alterna 5 repeticiones de cada ejercicio con un peso exigente; descansa lo que necesites.`,
    }[f.type] || `${cond[0].secs} s de trabajo y ${cond[0].rest} s de pausa.`;
    html += blockHTML(`${f.wod ? 'WOD' : 'Bloque funcional'} · ${f.sport ? f.label : (FMT_NAME[f.type] || f.label)}`, 'main', cond.map(s=>gpItemHTML({...s, rir:null, sets:1})).join(''),
      desc + (f.wod ? ' Apunta tus vueltas o tu tiempo: es tu marca para la próxima semana.' : ''));
  }
  if(coreB.length){
    html += blockHTML('Abdomen', 'main', coreB.map(s=>gpItemHTML({...s, rir:null, overload:null})).join(''),
      `${coreB[0].sets} series. Descansa 45 s entre series.`);
  }
  if(cardioB.length){
    html += blockHTML(`Cardio final · ${escHTML(cardioB[0].ex ? cardioB[0].ex.name : 'continuo')}`, 'main', cardioB.map(s=>gpItemHTML({...s, rir:null, sets:1})).join(''),
      `${Math.round((cardioB[0].secs||300)/60)} min. ${CARDIO_HINT}`);
  }
  if(cool.length){
    // Qué estira cada uno (todos los grupos trabajados hoy) y para qué sirve, sin prometer lo que no hace
    const groups = [...new Set(cool.flatMap(s => s.covers || []))].map(r => REGION_LABEL[r] || r);
    html += blockHTML('Flexibilidad · estira lo que has trabajado', 'cool', cool.map(s=>gpItemHTML(s, 0, (s.covers || []).map(r => REGION_LABEL[r] || r).join(', '))).join(''),
      `${groups.length ? `Grupos de hoy: ${groups.join(', ')}. ` : ''}Mantén cada estiramiento sin rebotes, hasta notar tensión (no dolor). Sirve para ganar movilidad con la práctica; no evita las agujetas.`);
  }

  updateShortButton();
  const ifThen = plan.short && clientIfThen[0] ? `<p class="gp-short-plan">Tu plan: ${escHTML(HD.planText(clientIfThen[0]))}</p>` : '';
  box.innerHTML = `<div class="gp-head"><span><b>${escHTML(label)}</b>${plan.estMin ? ` · ~${plan.estMin} min` : ''} · ${main.length + tech.length + coreB.length + cond.length + cardioB.length} ejercicios</span></div>
    ${plan.short ? `<div class="gp-short"><b>Versión corta · día difícil</b> ~${plan.estMin} min en lugar de ~${plan.fullEstMin}. Hoy vale con esto y cuenta como sesión hecha.${ifThen}</div>` : ''}
    ${(plan.notes||[]).map(n=>`<div class="gp-scheme gp-note">${escHTML(plainNote(n))}</div>`).join('')}
    <details class="gp-glossary"${foldAll ? '' : ' open'}><summary><b>Cómo leer tu sesión</b></summary> «3 × 10» son 3 series de 10 repeticiones. <b>«Termina con 2 de sobra»</b>: elige un peso
      con el que podrías hacer 2 repeticiones más al acabar; debe costar, pero sin llegar al límite. Muévete controlado y descansa lo que indica
      cada bloque: la app te avisa. Toca un ejercicio para ver cómo se hace.</details>
    ${html}`;
  box.querySelectorAll('.gp-demo').forEach(b=>b.addEventListener('click', e=>{
    e.preventDefault(); e.stopPropagation(); openPreview(getExercise(b.dataset.id), true);
  }));
}

// Construye la COLA de ejecución por super-series. Cada celda = una serie a
// realizar, con el descanso que va DESPUÉS (corto dentro del par, completo tras él).
// En una superserie [A,B] el orden es A(r1)→B(r1)→A(r2)→B(r2)… alternando.
// BLOCK_SIZE (3 ejercicios por bloque) e INTRA_REST (20 s entre estaciones) vienen de exercises.js: el
// generador calcula el tiempo de la sesión con la misma estructura con la que se ejecuta aquí.
const PHASE_REST = 10;   // descanso tras calentamiento/movilidad
// Fase principal en formato CIRCUITO: se agrupan los ejercicios en bloques de hasta 3.
// En cada ronda se hace una serie de cada ejercicio del bloque (A→B→C) con un descanso
// corto entre estaciones y un descanso COMPLETO entre rondas (el del ejercicio más
// exigente del bloque): los descansos largos favorecen la tensión mecánica.
function blockRest(block, fallback){
  // fuerza: 90-120 s entre vueltas (hasta 180 s si el bloque de fuerza máxima lo indica con restMax)
  return clampRest(Math.max(...block.map(s=>s.rest||0), 0) || fallback, Math.max(0, ...block.map(s=>s.restMax||0)) || undefined);
}
function buildSupersetQueue(steps, fullRest, bsize = BLOCK_SIZE){
  const warm = steps.filter(s=>s.phase==='warmup');
  const main = steps.filter(s=>s.phase==='main');
  const cool = steps.filter(s=>s.phase==='cooldown');
  const q=[]; let blockNo=0;
  const single=(s,tipo,rest)=>{ blockNo++; const t=s.sets||1; const between=s.rest||fullRest;
    for(let set=1;set<=t;set++) q.push({ step:s, ex:s.ex, setNum:set, totalSets:t, blockNo, tipo,
      posInBlock:0, blockSize:1, restAfter:(set===t?rest:between), newExercise:(set===1) }); };

  warm.forEach(s=>single(s, s.fn || 'Calentamiento', PHASE_REST));
  // Clase funcional: bloque técnico (EMOM de un ejercicio) antes de lo demás
  const techB = steps.filter(s=>s.phase==='tech' && s.fmt);
  if(techB.length) appendIntervalBlock(q, techB, ++blockNo);

  const TIPO = {1:'Serie', 2:'Superserie', 3:'Bloque de 3 ejercicios'};
  for(let i=0;i<main.length;i+=bsize){
    const block=main.slice(i,i+bsize);
    const roundRest = blockRest(block, fullRest);
    if(block.length===1){ single(block[0],'Serie',roundRest); continue; }
    blockNo++;
    const size=block.length, tipo=TIPO[size]||'Bloque';
    const rounds=Math.max(...block.map(s=>s.sets||1));
    for(let r=1;r<=rounds;r++){
      // en cada vuelta, solo los ejercicios a los que aún les quedan series
      const on = block.filter(s=>(s.sets||1)>=r);
      on.forEach((s,k)=>{
        const lastStation = k===on.length-1;
        // entre estaciones: descanso corto · fin de ronda y de bloque: descanso completo
        const restAfter = lastStation ? roundRest : INTRA_REST;
        q.push({ step:s, ex:s.ex, setNum:r, totalSets:s.sets||1, blockNo, tipo,
                 posInBlock:block.indexOf(s), blockSize:size, restAfter, newExercise:true });
      });
    }
  }

  // Orden: fuerza → bloque funcional (formato) → abdomen → cardio final suave → estiramientos
  const cond = steps.filter(s=>s.phase==='cond' && s.fmt);
  if(cond.length) appendIntervalBlock(q, cond, ++blockNo);
  steps.filter(s=>s.phase==='core').forEach(s=>single(s,'Abdomen',s.rest||45));
  steps.filter(s=>s.phase==='cardio' || (s.phase==='cond' && !s.fmt)).forEach(s=>single(s,'Cardio final',0));
  cool.forEach(s=>single(s,'Flexibilidad',PHASE_REST));
  if(q.length) q[q.length-1].restAfter=0;   // sin descanso tras la última serie
  return q;
}

// ===== Formatos por intervalos (Tabata, HIIT, AMRAP, rondas por tiempo, EMOM, EDT) =====
// Cada celda lleva fmt; el reloj del bloque (ivClock) controla el tiempo límite, las
// rondas extra de AMRAP/EDT y el descanso restante del minuto en EMOM.
function appendIntervalBlock(q, cond, blockNo){
  const f = cond[0].fmt, n = cond.length;
  const cell = (s, i, extra) => ({ step:s, ex:s.ex, blockNo, tipo:f.label, posInBlock:i%n, blockSize:n,
    fmt:f, quick:q.length>0 && q[q.length-1].blockNo===blockNo, newExercise:!(q.length>0 && q[q.length-1].blockNo===blockNo), restAfter:0, ...extra });
  if(f.type==='tabata' || f.type==='hiit'){
    for(let i=0;i<f.intervals;i++) q.push(cell(cond[i%n], i, { setNum:i+1, totalSets:f.intervals, restAfter:f.rest }));
  }else if(f.type==='emom'){
    for(let i=0;i<f.minutes;i++) q.push(cell(cond[i%n], i, { setNum:i+1, totalSets:f.minutes }));
  }else if(f.type==='rft'){
    for(let r=1;r<=f.rounds;r++) cond.forEach((s,i)=>q.push(cell(s, i, { setNum:r, totalSets:f.rounds, round:r, roundEnd:i===n-1 })));
  }else{   // amrap / edt: una ronda; el reloj añade más mientras quede tiempo
    cond.forEach((s,i)=>q.push(cell(s, i, { setNum:1, totalSets:1, round:1, roundEnd:i===n-1 })));
  }
  q[q.length-1].restAfter = PHASE_REST;
}
let ivClock = null;
// Nombres y explicaciones sencillas de los formatos de cardio (sin siglas)
const CARDIO_NAME = { tabata:'Tabata', hiit:'HIIT', amrap:'AMRAP, máximas rondas', rft:'Por tiempo', emom:'EMOM, cada minuto', edt:'EDT, densidad' };
const CARDIO_INFO = { tabata:'Trabaja fuerte y descansa poco, alternando ejercicios.', hiit:'Trabaja fuerte y descansa, alternando ejercicios.',
  amrap:'Haz tantas vueltas como puedas en el tiempo.', rft:'Completa las vueltas lo más rápido que puedas, con buena técnica.',
  emom:'Al empezar cada minuto haz las repeticiones y descansa lo que quede.', edt:'Alterna los dos ejercicios, cinco repeticiones de cada uno.' };
const cardioName = f => (f.tech && 'Bloque técnico') || (f.wod && `WOD ${CARDIO_NAME[f.type] || f.label}`) || (f.sport && f.label) || CARDIO_NAME[f.type] || f.label;
function ivStart(c){
  ivStop();
  const f=c.fmt, cap = f.intervals ? null : (f.minutes||10)*60;
  ivClock = { blockNo:c.blockNo, f, cap, elapsed:0, cellElapsed:0, rounds:0, expired:false, timer:null };
  ivClock.timer = setInterval(ivTick, 1000);
  speak(`${cardioName(f)}. ${f.tech ? 'Cada minuto, las repeticiones con técnica perfecta y peso ligero; descansa lo que quede.' : (CARDIO_INFO[f.type]||'')}`, {force:true});
}
function ivStop(){ if(ivClock && ivClock.timer) clearInterval(ivClock.timer); ivClock=null; }
function ivTick(){
  if(!ivClock || paused) return;
  const cur = guided.active && guided.queue && guided.queue[guided.qi];
  if(!cur || cur.blockNo!==ivClock.blockNo){ ivStop(); return; }   // se saltó el bloque
  ivClock.elapsed++; ivClock.cellElapsed++;
  const t = ivClock.f.type;
  if(ivClock.cap && ivClock.elapsed>=ivClock.cap && !ivClock.expired && t!=='emom'){
    ivClock.expired = true; sfx.bell(); speak('Tiempo', {force:true});
    if(setActive) endSet(true);
  }
  if(t==='emom' && ivClock.cellElapsed>=60 && setActive) endSet(true);
  updateGuidedBar();
}
function ivTitle(c){
  const f=c.fmt, k=ivClock && ivClock.blockNo===c.blockNo ? ivClock : { elapsed:0, cellElapsed:0, rounds:0 };
  if(f.type==='tabata' || f.type==='hiit') return `${cardioName(f)} · ${c.setNum} de ${c.totalSets}`;
  if(f.type==='emom') return `Cada minuto · minuto ${c.setNum} de ${c.totalSets} · ${fmtTime(Math.max(0,60-k.cellElapsed))}`;
  if(f.type==='rft') return `Contra reloj · vuelta ${c.round} de ${f.rounds} · ${fmtTime(k.elapsed)} (máximo ${f.minutes} min)`;
  return `${cardioName(f)} · vuelta ${k.rounds+1} · quedan ${fmtTime(Math.max(0,(f.minutes||10)*60-k.elapsed))}`;
}
// Tras cada celda del bloque: cuenta rondas, añade otra ronda si queda tiempo, o cierra el bloque.
function ivAfterCell(prev){
  if(!ivClock || ivClock.blockNo!==prev.blockNo) return;
  const q=guided.queue, f=prev.fmt;
  if(prev.roundEnd) ivClock.rounds++;
  if((f.type==='amrap'||f.type==='edt') && prev.roundEnd && !ivClock.expired){
    const round = q.filter(c=>c.blockNo===prev.blockNo && c.round===1);
    const again = round.map(c=>({ ...c, quick:true, newExercise:false, round:ivClock.rounds+1, restAfter:0 }));
    q.splice(guided.qi+1, 0, ...again);
  }
}
function ivFinish(prevCell){
  if(!ivClock) return;
  const f=ivClock.f, k=ivClock;
  let res;
  if(f.type==='amrap'||f.type==='edt') res = `${k.rounds} vueltas completas`;
  else if(f.type==='rft') res = k.expired ? `${k.rounds} de ${f.rounds} vueltas (máximo ${f.minutes} min)` : `${f.rounds} vueltas en ${fmtTime(k.elapsed)}`;
  else if(f.type==='emom') res = `${prevCell?.setNum||f.minutes} minutos`;
  else res = `${f.intervals} rondas`;
  (guided.results = guided.results || []).push(`${cardioName(f)}: ${res}`);
  speak(`${cardioName(f)} terminado. ${res}`, {force:true});
  ivStop();
}

function startGuided(){
  if(!currentGuidedPlan || !currentGuidedPlan.steps.length){ alert(isClientSession() ? 'Hoy no tienes una sesión publicada por tu coach.' : 'No hay ejercicios para esta combinación de equipamiento y objetivo.'); return; }
  unlockAudio();
  const fullRest = (currentGuidedPlan.goal && currentGuidedPlan.goal.rest) || settings.rest;
  const queue = buildSupersetQueue(currentGuidedPlan.steps, fullRest, blockSizeOf(currentGuidedPlan.method));
  guided={ active:true, queue, qi:0, done:0, rest:fullRest, plan:currentGuidedPlan.steps, skipped:0, quitLeft:0, started:Date.now(),
    coach: !!(prescribedLock && coachPlanToday), phase: (prescribedLock && coachPlanToday && coachPlanToday.phase) || null, short: !!currentGuidedPlan.short };
  guidedPreview=true;
  formTally={};   // reinicia el informe de técnica de la rutina
  // Enciende la cámara ya, mientras el usuario ve la demo del primer ejercicio.
  if(!running) startCamera().catch(()=>{});
  openPreview(queue[0].ex);   // demo del primer ejercicio; "Empezar" carga la primera celda
}

// Carga la celda de la cola (un ejercicio + su objetivo) y arranca la serie
function loadGuidedCell(qi){
  const c=guided.queue[qi]; if(!c) return;
  openSession(c.ex);               // prepara la sesión (resetea contadores, demo, etc.)
  if(c.step.mode==='hold' && c.ex.type!=='hold'){ $('#in-timed').checked=true; $('#obj-time').classList.remove('hidden'); $('#in-secs').value=c.step.secs; }
  else if(c.step.mode==='hold'){ $('#in-secs').value=c.step.secs; }
  else { $('#in-timed').checked=false; $('#obj-time').classList.add('hidden'); $('#in-target').value=c.step.reps; }
  const sp=$('#session-plan');
  if(sp){ const g=c.step.mode==='hold'?`${c.step.secs}s`:`${c.step.repsLabel||c.step.reps} reps`; const w=c.ex.weighted?` · ${c.ex.suggestedWeight||0} ${c.ex.suggestedUnit||'kg'}`:''; sp.textContent=`${g}${w}${c.step.rir?` · termina con ${c.step.rir} de sobra`:''}`; }
  $('#guided-bar').classList.remove('hidden');
  updateGuidedBar();
  if(running || c.ex.camOptional){ startSet(); }
  else { $('#cam-status').innerHTML='Activa la cámara para empezar la rutina guiada'; }
}
const loadGuidedStep = loadGuidedCell;   // alias (compatibilidad)

function updateGuidedBar(){
  const q=guided.queue, c=q&&q[guided.qi]; if(!c) return;
  const totalBlocks=q[q.length-1].blockNo;
  const perSide = c.step.bilateral ? (c.step.mode==='hold'?' ×2 lados':' por lado') : '';
  const dose = (c.step.mode==='hold' ? `${c.step.secs}s` : `${c.step.repsLabel||c.step.reps} reps`) + perSide;
  const station = String.fromCharCode(65 + (c.posInBlock||0));   // A, B, C…
  const tag = c.blockSize>=2 ? `Ejercicio ${station} · Vuelta` : (c.tipo && c.tipo!=='Serie' ? `${c.tipo} · Serie` : 'Serie');
  $('#gb-title').textContent = c.fmt ? ivTitle(c) : `Bloque ${c.blockNo} de ${totalBlocks} · ${tag} ${c.setNum} de ${c.totalSets}`;
  $('#gb-fill').style.width=`${(guided.qi/q.length)*100}%`;
  const next=q[guided.qi+1];
  $('#gb-next').innerHTML = next
    ? `Ahora: <b>${c.step.name}</b> (${dose}) · Luego: ${next.ex.emoji} ${next.step.name}`
    : `Ahora: <b>${c.step.name}</b> (${dose}) · Última serie`;
}

// Llamado desde endSet cuando el modo guiado está activo y se guardó una serie/celda
function guidedAfterCell(){
  const prev=guided.queue[guided.qi];
  if(prev.fmt) ivAfterCell(prev);
  guided.done++;
  guided.qi++;
  // Bloque por intervalos: si se acabó el tiempo, salta lo que quede del bloque
  if(prev.fmt && ivClock && ivClock.expired){
    while(guided.qi<guided.queue.length && guided.queue[guided.qi].blockNo===prev.blockNo) guided.qi++;
  }
  if(prev.fmt && (guided.qi>=guided.queue.length || guided.queue[guided.qi].blockNo!==prev.blockNo)) ivFinish(prev);
  if(guided.qi>=guided.queue.length){ guidedFinish(); return; }
  let rest=prev.restAfter||0;
  if(prev.fmt && prev.fmt.type==='emom' && ivClock) rest = Math.max(0, 60 - ivClock.cellElapsed);
  const next=guided.queue[guided.qi];
  updateGuidedBar();
  if(next.quick){
    // siguiente intervalo del mismo bloque: sin demo ni cuenta atrás
    const go=()=>{ if(guided.active) loadGuidedCell(guided.qi); };
    if(rest>0) startRest(go, rest); else go();
    return;
  }
  if(next.newExercise){
    // cambia de estación (otro ejercicio del par o del siguiente bloque): muestra su demo
    guidedPreview=true;
    openPreview(next.ex);
    const go=()=>{ if(guided.active && guidedPreview){ guidedPreview=false; closePreview(); loadGuidedCell(guided.qi); } };
    if(rest>0) startRest(go, rest); else go();
  }else{
    // misma estación, siguiente serie (bloque de un solo ejercicio)
    if(rest>0) startRest(()=>{ if(guided.active) startSet(); }, rest);
    else if(guided.active) startSet();
  }
}
const guidedAfterSet = guidedAfterCell;   // alias (compatibilidad con endSet)

function guidedFinish(){
  ivStop();
  const total=guided.done;
  // Resumen para la adherencia: celdas de la cola hechas frente a prescritas. Lo que salta el reloj de un bloque por
  // intervalos (AMRAP, EMOM…) cuenta como hecho: es el formato, no un fallo.
  const planned=(guided.queue||[]).length, doneCells=Math.max(0, planned-(guided.skipped||0)-(guided.quitLeft||0));
  const techS = RD.sessionTech(guided.tech || []);   // técnica por ejercicio (cámara): la ve el coach en «Técnica»
  if(guided.active && planned && doneCells>0) recordSession({ planned, done:doneCells, coach:!!guided.coach, phase:guided.phase||null, ...(guided.short ? { short:true } : {}),
    min: guided.started ? Math.max(1, Math.round((Date.now()-guided.started)/60000)) : null, ts:Date.now(), ...(techS.length ? { tech: techS } : {}) });
  reportTake = RD.clientTakeaways(techS);
  guided.active=false;
  $('#guided-bar').classList.add('hidden');
  clearInterval(restInterval); $('#rest-timer').classList.add('hidden');
  paused=false; updatePauseBtn(); updateSideBadge();
  speak('Rutina completada, buen trabajo',{force:true});
  const sub=`¡Rutina completada! · ${total} series · ${plainTitle(GROUPS[currentGroup]?.label||'Full body')} · ${goalName(getGoal(currentGoal))} · ${sessionMinutes} min`
    + ((guided.results||[]).length ? ` · ${guided.results.join(' · ')}` : '');
  $('#panel-session').classList.add('hidden');
  $('#panel-setup').classList.remove('hidden');
  // Primero el feedback de esfuerzo (Likert 1-5), luego el informe de técnica.
  showSessionFeel(currentGroup, currentGoal, ()=>{ showReport('Informe de la rutina', sub); renderToday(); });
  regenPlan();   // propone una variante nueva para la próxima
}

$('#btn-guided').addEventListener('click', startGuided);
$('#btn-variant').addEventListener('click', ()=>{ regenPlan(); });
$('#gb-skip').addEventListener('click', ()=>{
  if(!guided.active) return;
  if(setActive) endSet(false);
  clearInterval(restInterval); $('#rest-timer').classList.add('hidden');
  guided.qi++;   // salta a la siguiente celda de la cola (siguiente serie/estación)
  guided.skipped=(guided.skipped||0)+1;
  if(guided.qi < guided.queue.length){ guidedPreview=true; updateGuidedBar(); openPreview(guided.queue[guided.qi].ex); }
  else guidedFinish();
});
$('#gb-quit').addEventListener('click', ()=>{ if(setActive) endSet(false); if(guided.active) guided.quitLeft=Math.max(0, guided.queue.length-guided.qi); guidedFinish(); });

// ======================================================
// Modal de demostración (antes de empezar)
// ======================================================
let previewEx=null, previewDemo=null, previewToken=0, previewBlobUrl=null;
// Demos 3D pregrabadas (visor-3d → media/3d/<id>.webm|mp4|jpg); index.json lista los ids disponibles.
let video3d=null;
const video3dIds=()=> video3d ??= fetch('media/3d/index.json?v=110')
  .then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); }).then(a=>new Set(a))
  .catch(()=>{ video3d=null; return new Set(); });   // sin memorizar el fallo: se reintenta en la siguiente demo

// Previsualización: vídeo 3D si existe; si no, animación 2D (con alias); si tampoco, un emoji grande.
// El botón "Ver en YouTube" (búsqueda) complementa.
function renderPreviewVideo(ex){
  const box=$('#preview-video'); if(!box) return;
  stopPreviewMedia();
  box.innerHTML='';
  const token=previewToken;
  video3dIds().then(ids=>{
    if(token!==previewToken) return;          // el modal se cerró o cambió de ejercicio
    if(ids.has(ex.id)) renderPreview3d(box, ex, token);
    else renderPreview2d(box, ex);
  });
}
function renderPreview3d(box, ex, token){
  const base=`media/3d/${ex.id}`;
  const img=document.createElement('img');
  img.className='demo-video'; img.src=`${base}.jpg?v=110`; img.alt=`Demostración 3D: ${ex.name}`;
  box.appendChild(img);                         // póster inmediato (y único fotograma con movimiento reducido)
  if(settings.reduceMotion) return;
  // Se descarga entero como blob: <video> pide rangos (206) que el service worker no puede cachear
  fetch(`${base}.${webmOk() ? 'webm' : 'mp4'}?v=110`)
    .then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.blob(); })
    .then(blob=>{
      if(token!==previewToken) return;
      previewBlobUrl=URL.createObjectURL(blob);
      const v=Object.assign(document.createElement('video'), { src:previewBlobUrl, muted:true, loop:true, autoplay:true, playsInline:true });
      v.className='demo-video'; v.setAttribute('aria-label', img.alt);
      v.addEventListener('loadeddata', ()=>{
        if(token!==previewToken) return;
        img.replaceWith(v);
        v.play().catch(()=>{});                // sin sonido: autoplay permitido; si falla queda el primer fotograma
      }, { once:true });
    })
    .catch(()=>{ if(token===previewToken){ box.innerHTML=''; renderPreview2d(box, ex); } });
}
function renderPreview2d(box, ex){
  const key=resolveDemo(ex.id);
  if(key){
    const c=document.createElement('canvas'); c.width=260; c.height=260; c.className='demo-canvas';
    box.appendChild(c);
    previewDemo=createDemoPlayer(c);
    previewDemo.play(key, settings.reduceMotion);
  }else{
    box.innerHTML=`<div class="demo-fallback">${ex.emoji||'🏋️'}</div>`;
  }
}
function stopPreviewMedia(){
  previewToken++;
  previewDemo?.stop(); previewDemo=null;
  if(previewBlobUrl){ URL.revokeObjectURL(previewBlobUrl); previewBlobUrl=null; }
}
function openPreview(ex, review=false){
  previewEx=ex;
  $('#preview-name').textContent=`${ex.emoji} ${ex.name}`;
  $('#preview-muscles').textContent=ex.muscles;
  $('#preview-view').textContent=`Vista recomendada: ${ex.view}`;
  $('#preview-cues').innerHTML=ex.cues.map(c=>`<li>${c}</li>`).join('');
  $('#preview-start').hidden = review;   // en modo repaso no se inicia, solo se revisa
  $('#preview').classList.remove('hidden');
  renderPreviewVideo(ex);
}
function closePreview(){
  $('#preview').classList.add('hidden');
  stopPreviewMedia();
}
$('#preview-close').addEventListener('click', closePreview);
$('#preview').addEventListener('click', e=>{ if(e.target.id==='preview') closePreview(); });
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && !$('#preview').classList.contains('hidden')) closePreview(); });
$('#preview-start').addEventListener('click', ()=>{
  const ex=previewEx; closePreview();
  if(guided.active && guidedPreview){
    guidedPreview=false;
    clearInterval(restInterval); restOnDone=null; $('#rest-timer').classList.add('hidden'); // continuar ya, sin esperar el descanso
    loadGuidedCell(guided.qi);
  }
  else { guided.active=false; openSession(ex); }   // abrir un ejercicio suelto sale del modo guiado
});
$('#preview-yt').addEventListener('click', ()=>{ if(previewEx) window.open(previewEx.yt, '_blank', 'noopener'); });

// ======================================================
// Abrir / cerrar sesión de ejercicio
// ======================================================
function openSession(ex){
  currentEx=ex;
  counter=new RepCounter(ex);
  setNumber=1; setActive=false; sessionSetsSummary=[];
  bilateralEx=!!ex.bilateral; sidePhase=bilateralEx?1:0; sideAccum=0; continuingSide=false;
  if(!guided.active) formTally={};   // informe de técnica por ejercicio (en guiado se acumula toda la rutina)
  $('#panel-setup').classList.add('hidden');
  $('#panel-session').classList.remove('hidden');
  $('#guided-bar').classList.add('hidden');
  $('#ex-name').textContent=`${ex.emoji} ${ex.name}`;
  $('#ex-equip').textContent=`${ex.muscles} · Vista: ${ex.view}`;
  $('#cue-list').innerHTML=ex.cues.map(c=>`<li>${c}</li>`).join('');
  // etiquetas de gauges
  $('#g1-label').textContent=ex.gauges[0]?.label||'—';
  $('#g2-label').textContent=ex.gauges[1]?.label||'—';
  $('.gauges .gauge-row:nth-child(2)').style.display = ex.gauges[1]?'':'none';
  $('#set-count').textContent=setNumber;
  $('#rep-count').textContent='0';
  $('#rom-val').textContent='—';
  $('#btn-set').textContent = ex.type==='hold' ? 'Iniciar' : 'Iniciar serie';
  configureObjective(ex);
  resetFormList();
  updateSetButtons();
}

// Configura el control de objetivo según el tipo de ejercicio
function configureObjective(ex){
  targetReached=false;
  if(ex.type==='hold'){
    $('#obj-reps').classList.add('hidden');
    $('#obj-time').classList.remove('hidden');
    $('#obj-time-lbl').textContent='Duración';
    $('#in-secs').value = ex.holdDefault || settings.holdSecs;
  }else{
    $('#obj-reps').classList.remove('hidden');
    $('#in-target').value = levelReps(settings.targetReps, settings.level);  // ajustado al nivel
    $('#in-timed').checked=false;
    $('#obj-time').classList.add('hidden');
    $('#obj-time-lbl').textContent='Tiempo límite';
    $('#in-secs').value=60;
  }
  // registro de peso solo en ejercicios con carga. La unidad varía según el
  // equipo: barra en kg, mancuernas y discos en lb (el usuario puede alternar).
  // Progresión automática: sugiere el peso a partir del inventario + historial.
  $('#obj-weight').classList.toggle('hidden', !ex.weighted);
  const hint = $('#weight-hint');
  if(ex.weighted){
    const s = suggestWeight(ex);
    // Carga de partida del coach (desde el 1RM de la valoración) mientras no haya historial propio
    const cell = guided.active && guided.queue && guided.queue[guided.qi];
    const ckg = cell && cell.ex && cell.ex.id === ex.id && cell.step && cell.step.kg;
    if(ckg && !store.lastResultFor(ex.id)?.weight){
      const v = s.unit === 'lb' ? Math.round(ckg / 0.4536) : ckg;
      const { ladder } = loadLadder(ex);
      s.weight = ladder.length ? ladder.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a, ladder[0]) : v;
      s.hint = `Peso de partida que te propone tu coach: ~${String(ckg).replace('.', ',')} kg`;
    }
    ex.suggestedWeight = s.weight || 0; ex.suggestedUnit = s.unit;   // inyectado en el objeto (P3)
    $('#in-weight').value = s.weight || 0;
    const wu = $('#in-wunit'); if(wu) wu.value = s.unit;
    if(hint) hint.textContent = s.hint || '';
  }else{
    $('#in-weight').value = 0;
    if(hint) hint.textContent = '';
  }
  // Plan de la serie en modo solo-lectura (sin inputs manuales) — P1/P3
  const sp=$('#session-plan');
  if(sp){
    const goalTxt = ex.type==='hold' ? `${$('#in-secs').value}s` : `${$('#in-target').value} reps`;
    const wTxt = ex.weighted ? ` · ${ex.suggestedWeight||0} ${ex.suggestedUnit||'kg'}` : '';
    sp.textContent = `${goalTxt}${wTxt}`;
  }
}
// Unidad de peso sugerida: barra → kg; mancuernas/discos → lb
// Máquina guiada que usa el ejercicio y que el cliente tiene (multifuncional, polea, Smith, prensa)
function machineOf(ex){
  for(const [cap, id] of Object.entries(MACHINE_CAPS)) if(loadTags(ex).includes(cap) && equipDetail.has(id)) return id;
  if(loadTags(ex).includes('cable') && equipDetail.has('multigym')) return 'multigym';
  return null;
}
function defaultWeightUnit(ex){
  const eq = loadTags(ex);
  if(machineOf(ex)) return 'lb';                      // stacks y discos de máquina en lb
  if(eq.includes('landmine')) return 'kg';             // landmine: discos en el extremo de la barra
  const hasBarbell = equipDetail.has('barbell') || equipDetail.has('hex_bar');
  if((eq.includes('bar') || eq.includes('hexbar')) && hasBarbell) return 'kg';   // usando barra → kg
  if(eq.includes('dumbbell')) return 'lb';            // mancuernas / discos → lb
  if(eq.includes('bar')) return 'kg';
  return 'kg';
}
// Pesos disponibles (números) para una unidad, según el inventario del perfil
function availableWeights(unit){
  const out = [];
  for(const it of EQUIPMENT_DETAIL){
    if(!it.weight || it.unit!==unit || !equipDetail.has(it.id)) continue;
    out.push(...parseWeightList(equipWeights[it.id]));
  }
  return [...new Set(out)].sort((a,b)=>a-b);
}
// Escalera de cargas para un ejercicio, según el implemento y el inventario.
function loadLadder(ex){
  const unit = defaultWeightUnit(ex);
  const mach = machineOf(ex);
  if(mach) return { unit:'lb', ladder: parseWeightList(equipWeights[mach]) };
  if(loadTags(ex).includes('landmine')){   // carga = discos en el extremo (sin contar la barra), lb → kg
    const pl = parseWeightList(equipWeights.plates); const sums = new Set();
    (pl.length ? pl : [5,10,25]).forEach((a,i,arr)=>{ sums.add(a); arr.slice(i).forEach(b=>sums.add(a+b)); });
    return { unit:'kg', ladder: [...sums].map(lb=>Math.round(lb*0.4536*2)/2).sort((a,b)=>a-b) };
  }
  if(unit==='kg'){   // barra: peso de la barra (kg) + pares de discos (lb→kg)
    const barId = equipDetail.has('barbell') ? 'barbell' : (equipDetail.has('hex_bar') ? 'hex_bar' : null);
    const barKg = barId ? (parseWeightList(equipWeights[barId])[0] || 20) : 20;
    const platesLb = parseWeightList(equipWeights.plates);
    return { unit, ladder: barbellLadder(barKg, platesLb) };
  }
  return { unit, ladder: availableWeights('lb') };   // mancuernas / kettlebell / balón
}
// Sugerencia de peso: empieza en el mínimo (dominar técnica) y sube al siguiente
// disponible cuando la última vez se alcanzó el objetivo de repeticiones.
function suggestWeight(ex){
  const { unit, ladder } = loadLadder(ex);
  const last = store.lastResultFor(ex.id);
  if(!ladder.length){
    return { weight: last?.weight || 0, unit: last?.wunit || unit, hint: last?.weight ? '' : 'Añade tus pesos en Perfil › Equipo para sugerencias automáticas.' };
  }
  if(!last || !last.weight){
    return { weight: ladder[0], unit, hint:`Empieza ligero para dominar la técnica · ${ladder[0]} ${unit}` };
  }
  const w = last.weight;
  const target = levelReps(settings.targetReps, settings.level);
  if(last.unit==='reps' && last.reps >= target){
    const next = ladder.find(x => x > w + 0.01);
    if(next!=null) return { weight: next, unit, hint:`Superaste ${last.reps} reps → sube a ${next} ${unit}` };
    return { weight: w, unit, hint:`Máximo disponible (${w} ${unit}): progresa con más reps o tempo` };
  }
  return { weight: w, unit, hint:`Repite ${w} ${unit} hasta dominar la técnica` };
}
// Alterna "por tiempo" (AMRAP) en ejercicios de repeticiones
$('#in-timed').addEventListener('change', e=>{
  $('#obj-time').classList.toggle('hidden', !e.target.checked);
});
$('#btn-back').addEventListener('click', ()=>{
  if(setActive) endSet(false);
  guided.active=false;
  clearInterval(restInterval); $('#rest-timer').classList.add('hidden');
  $('#guided-bar').classList.add('hidden');
  $('#panel-session').classList.add('hidden');
  $('#panel-setup').classList.remove('hidden');
});

function updateSetButtons(){
  const canStart = running || (currentEx && currentEx.camOptional);
  $('#btn-set').disabled = !canStart;
  $('#btn-finish').disabled = !canStart;
}

// ======================================================
// Cámara + modelo de pose
// ======================================================
async function ensureModel(){
  if(landmarker) return;
  showLoader('Cargando modelo de pose…');
  try{
    landmarker = await createPoseLandmarker(settings.model, m=>setLoader(m));
  }catch(e){
    hideLoader();
    alert('No pudimos cargar la cámara inteligente.\n\nRevisa tu conexión a internet y vuelve a intentarlo. La primera vez tarda unos segundos en descargarse.\n\nMientras tanto puedes entrenar igual: cuenta tus repeticiones con los botones + y −.'); console.warn(e);
    throw e;
  }
  hideLoader();
}

async function listCameras(){
  try{
    const devs=await navigator.mediaDevices.enumerateDevices();
    const cams=devs.filter(d=>d.kind==='videoinput');
    const sel=$('#sel-cam'); sel.innerHTML='';
    cams.forEach((c,i)=>{
      const o=document.createElement('option');
      o.value=c.deviceId; o.textContent=c.label||`Cámara ${i+1}`;
      sel.appendChild(o);
    });
    if(settings.camId) sel.value=settings.camId;
  }catch{}
}

async function startCamera(){
  unlockAudio();
  await ensureModel();
  showLoader('Activando cámara…');
  try{
    if(stream) stream.getTracks().forEach(t=>t.stop());
    const constraints={ video:{ width:{ideal:960}, height:{ideal:720},
      deviceId: settings.camId?{exact:settings.camId}:undefined }, audio:false };
    stream=await navigator.mediaDevices.getUserMedia(constraints);
    video.srcObject=stream;
    await video.play();
    await listCameras();
  }catch(e){
    hideLoader();
    alert('No pudimos usar tu cámara.\n\nToca el candado o el icono de la barra de direcciones y permite «Cámara» para esta página. Si otra app la está usando (videollamada), ciérrala.\n\nTambién puedes entrenar sin cámara contando con los botones + y −.'); console.warn(e);
    return;
  }
  applyMirror();
  camStatus.classList.add('hidden');
  hideLoader();
  running=true;
  $('#btn-cam').textContent='Cámara activa';
  $('#btn-cam').disabled=true;
  updateSetButtons();
  updatePauseBtn();   // pausa disponible en cuanto la cámara está activa
  requestAnimationFrame(loop);
  // en rutina guiada, arranca automáticamente la serie pendiente al activar la cámara
  // (solo si ya hay un ejercicio cargado y no estamos en la demo previa)
  if(guided.active && !setActive && !guidedPreview && currentEx) startSet();
}
$('#btn-cam').addEventListener('click', startCamera);

function applyMirror(){
  const t = settings.mirror ? 'scaleX(-1)' : 'none';
  video.style.transform=t; cvs.style.transform=t;
}

// ======================================================
// Bucle de detección
// ======================================================
function loop(){
  if(!running) return;
  if(video.readyState>=2 && landmarker){
    let ts=performance.now();
    if(ts<=lastVideoTs) ts=lastVideoTs+1;
    lastVideoTs=ts;
    let result;
    try{ result=landmarker.detectForVideo(video, ts); }catch{}
    const now=performance.now();
    const dt=now-lastFrame; lastFrame=now;
    fpsEma = fpsEma? fpsEma*0.9 + (1000/dt)*0.1 : 1000/dt;
    $('#badge-fps').textContent=`${Math.round(fpsEma)} fps`;

    let lm = result?.landmarks?.[0] || null;
    if(lm){ const ar = video.videoWidth && video.videoHeight ? video.videoWidth/video.videoHeight : 1;   // proporción: ángulos sin deformar
      lm = smoother.smooth(lm.map(p => ({ ...p, ar }))); }
    drawSkeleton(lm);
    if(lm) analyze(lm); else setQuality(false);
  }
  requestAnimationFrame(loop);
}

// ======================================================
// Dibujo del esqueleto
// ======================================================
function drawSkeleton(lm){
  const box=video.getBoundingClientRect();
  if(cvs.width!==Math.round(box.width)||cvs.height!==Math.round(box.height)){
    cvs.width=Math.round(box.width); cvs.height=Math.round(box.height);
  }
  ctx.clearRect(0,0,cvs.width,cvs.height);
  if(!lm) return;
  const W=cvs.width,H=cvs.height,W0=video.videoWidth||W,H0=video.videoHeight||H;
  const scale=Math.max(W/W0,H/H0), dw=W0*scale, dh=H0*scale;
  const ox=(W-dw)/2, oy=(H-dh)/2;
  const pt=l=>{ let x=l.x*W0*scale+ox; const y=l.y*H0*scale+oy; return [x,y]; };

  // conexiones (color del tema)
  ctx.lineWidth=5; ctx.strokeStyle=OVERLAY_LINE; ctx.lineCap='round';
  for(const [a,b] of POSE_CONNECTIONS){
    if(!vis(lm[a])||!vis(lm[b])) continue;
    const [x1,y1]=pt(lm[a]),[x2,y2]=pt(lm[b]);
    ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  }
  // articulaciones
  for(let i=0;i<lm.length;i++){
    if(i<11) continue; // ignoramos la cara para no saturar
    if(!vis(lm[i])) continue;
    const [x,y]=pt(lm[i]);
    ctx.beginPath(); ctx.arc(x,y,5,0,Math.PI*2);
    ctx.fillStyle=OVERLAY_DOT; ctx.fill();
  }
  // Alertas de desviación en tiempo real: valgo, lumbar, cadera, impulso… por patrón
  if(setActive){
    const alerts=tech ? tech.observe(lm, counter) : [];
    lastDeviations=alerts;
    for(const a of alerts){
      const [ax,ay]=pt({x:a.at[0], y:a.at[1]});
      const col = a.level==='bad' ? '#E5484D' : '#F5A623';
      ctx.beginPath(); ctx.arc(ax,ay,18,0,Math.PI*2);
      ctx.lineWidth=4; ctx.strokeStyle=col; ctx.stroke();
      ctx.font='600 14px Inter, system-ui, sans-serif'; ctx.textAlign='center';
      ctx.lineWidth=4; ctx.strokeStyle='rgba(0,0,0,.55)'; ctx.strokeText(a.msg, ax, ay-26);
      ctx.fillStyle=col; ctx.fillText(a.msg, ax, ay-26);
    }
    if(alerts.some(a=>a.level==='bad')){ const c=$('#cue-main'); if(c){ c.textContent=alerts.find(a=>a.level==='bad').msg; c.className='cue bad'; } }
  }
}

// ======================================================
// Análisis biomecánico por frame
// ======================================================
function setQuality(good){
  const b=$('#badge-quality');
  b.textContent = good?'Encuadre: bien':'Encuadre: ajústate';
  b.style.borderColor = good?'var(--good)':'var(--warn)';
}

// Guía de encuadre de cámara (Fase 1)
function framing(lm){
  if(!lm) return {ok:false, msg:'Colócate frente a la cámara'};
  const torso=[LM.L_HIP,LM.R_HIP,LM.L_SHOULDER,LM.R_SHOULDER].filter(i=>vis(lm[i])).length;
  if(torso<3) return {ok:false, msg:'Sepárate para verte de cuerpo entero'};
  const knees=[LM.L_KNEE,LM.R_KNEE].some(i=>vis(lm[i]));
  if(!knees) return {ok:false, msg:'Aléjate un poco: no se ven las piernas'};
  return {ok:true, msg:'Encuadre correcto'};
}

function analyze(lm){
  const ex=currentEx; if(!ex) return;

  // gauges
  const g1=ex.gauges[0]?.get(lm), g2=ex.gauges[1]?.get(lm);
  updateGauge('#g1-fill','#g1-val',ex.gauges[0],g1);
  if(ex.gauges[1]) updateGauge('#g2-fill','#g2-val',ex.gauges[1],g2);

  const measure=ex.rep.measure(lm);
  const fr=framing(lm);
  setQuality(fr.ok);

  if(!setActive){
    // guía de encuadre antes de iniciar la serie (Fase 1)
    $('#cue-main').textContent = fr.ok ? 'Listo. Pulsa Iniciar serie' : fr.msg;
    $('#cue-main').className = 'cue '+(fr.ok?'good':'warn');
    return;
  }
  if(paused) return;   // en pausa no se cuenta ni se corrige

  // conteo de reps (el temporizador gestiona el tiempo en 'hold')
  if(setMode!=='hold'){
    const r=counter.update(measure);
    if(rec) rec.frame(performance.now(), measure==null ? null : counter.val, counter.phase, counter.reps, lastDeviations);
    // tic al alcanzar la fase de esfuerzo (profundidad/rango)
    if(counter.phase!==lastPhase){
      if(counter.phase==='effort') sfx.bottom();
      lastPhase=counter.phase;
    }
    if(r.rep){
      repsDone=r.reps;
      $('#rep-count').textContent=r.reps;
      if(setMode==='reps' && counter.lastRom!=null && (ex.rep.unit ?? '°')==='°') $('#rom-val').textContent=Math.round(counter.lastRom)+'°';
      sfx.rep(r.reps);
      speak(String(r.reps));
      tempoFeedback();
      if(setMode==='reps') checkTarget(r.reps);
    }
  }

  // clasificación del movimiento (¿coincide con el ejercicio esperado?)
  if(matcher && setMode!=='hold'){ matcher.observe(lm); updateMoveVerdict(); }

  // feedback de técnica (throttle ~150ms)
  const now=performance.now();
  if(now-lastFormRun>150){
    lastFormRun=now;
    runFormChecks(lm);
  }
}

// Muestra el veredicto del clasificador y avisa una vez si no coincide el ejercicio.
function updateMoveVerdict(){
  if(!matcher) return;
  const r=matcher.score();
  const mb=$('#badge-move'); if(!mb) return;
  if(!r.ready){ return; }
  mb.classList.remove('hidden');
  if(r.pct>=60){
    mb.textContent=`${currentEx.name} ${r.pct}%`;
    mb.className='badge move ok';
  }else{
    const alt=matcher.suggest(EXERCISES);
    const altTxt = (alt && alt.id!==currentEx.id) ? ` · ¿${alt.name}?` : '';
    mb.textContent=`Movimiento no coincide${altTxt}`;
    mb.className='badge move warnmove';
    if(!moveWarned){
      moveWarned=true;
      speak('El movimiento no coincide con el ejercicio seleccionado');
    }
  }
}

function updateGauge(fillSel,valSel,gauge,val){
  if(val==null){ $(valSel).textContent='—'; $(fillSel).style.width='0%'; return; }
  const pct=clamp((val-gauge.min)/(gauge.max-gauge.min)*100,0,100);
  $(fillSel).style.width=pct+'%';
  $(valSel).textContent=Math.round(val)+'°';
}

function runFormChecks(lm){
  const ex=currentEx;
  const technique = ex.checks ? ex.checks(lm, counter) : [];
  // Desviaciones de postura/seguridad (valgo, lumbar, cadera…) van primero y marcadas.
  const safety = (lastDeviations||[]).map(d=>({level:d.level, msg:d.msg, safety:true}));
  const checks = safety.concat(technique);
  // cue principal = severidad más alta
  const order={bad:3,warn:2,good:1};
  let main=null;
  for(const c of checks){ if(!main||order[c.level]>order[main.level]) main=c; }
  const cue=$('#cue-main');
  if(main){
    cue.textContent=main.msg;
    cue.className='cue '+main.level;
    if(main.level==='bad') speak(main.msg);
  }else{
    cue.textContent='Sigue así'; cue.className='cue neutral';
  }
  // lista detallada
  const ul=$('#form-list');
  if(checks.length){
    ul.innerHTML=checks.map(c=>`<li class="${c.level}${c.safety?' safety':''}">${c.msg}</li>`).join('');
  }
  // recuento para el informe de técnica (solo con la serie activa)
  if(setActive && !paused){
    for(const c of checks){
      const t = formTally[c.msg] || (formTally[c.msg] = {good:0,warn:0,bad:0, ex:currentEx.name});
      t[c.level] = (t[c.level]||0)+1;
    }
  }
}

function tempoFeedback(){
  const t=counter.tempo, sub=$('#cue-tempo');
  const down=t.down, up=t.up;
  let msg='';
  if(down!=null && up!=null){
    msg=`Tempo — fase 1: ${down.toFixed(1)}s · fase 2: ${up.toFixed(1)}s`;
    if(down<0.5 || up<0.5) msg+=' · ¡controla más el movimiento!';
  }
  sub.textContent=msg;
}

function resetFormList(){
  $('#form-list').innerHTML='<li class="muted">Empieza una serie para recibir correcciones.</li>';
  $('#cue-main').textContent='Colócate de cuerpo entero en el encuadre';
  $('#cue-main').className='cue neutral';
  $('#cue-tempo').textContent='';
}

// ======================================================
// Control de series
// ======================================================
let setTargetSecs=0;   // duración inicial en modos con temporizador

$('#btn-set').addEventListener('click', ()=>{
  if(setActive) endSet(true);
  else if(!prepInterval) startSet();      // ignora clics durante la cuenta atrás
});
$('#btn-finish').addEventListener('click', ()=>{
  if(setActive) endSet(true);
  finishExercise();
});

// --- Pausa de la serie / temporizador en curso ---
// Se puede pausar durante toda la sesión: serie activa, descanso o cuenta atrás.
const canPause = () => running || setActive;
function togglePause(){
  if(!canPause()) return;
  paused=!paused;
  updatePauseBtn();
  if(paused){ sfx.tick?.(); speak('Pausa',{force:true}); }
  else{ sfx.go?.(); speak('Seguimos',{force:true}); }
}
function updatePauseBtn(){
  const btn=$('#btn-pause'), ov=$('#pause-overlay');
  if(btn){
    btn.classList.toggle('hidden', !canPause());
    btn.textContent = paused ? 'Reanudar' : 'Pausar';
    btn.classList.toggle('accent', paused);
  }
  if(ov) ov.classList.toggle('hidden', !(canPause() && paused));
}
$('#btn-pause')?.addEventListener('click', togglePause);

// --- Cuenta atrás / número grande sobre el vídeo ---
function showBig(val, lbl='', urgent=false){
  const el=$('#big-timer');
  el.classList.remove('hidden');
  el.classList.toggle('urgent', urgent);
  $('#big-timer-val').textContent=val;
  $('#big-timer-lbl').textContent=lbl;
}
function hideBig(){ $('#big-timer').classList.add('hidden'); $('#big-timer').classList.remove('urgent'); }

function checkTarget(reps){
  if(targetReached) return;
  if(reps===targetReps-1){ sfx.last(); speak('última repetición',{force:true}); }
  if(reps>=targetReps){
    targetReached=true; sfx.target();
    speak(`Objetivo cumplido, ${reps} repeticiones`,{force:true});
    $('#cue-main').textContent=`¡Objetivo de ${targetReps} reps cumplido!`;
    $('#cue-main').className='cue good';
    if(guided.active) setTimeout(()=>{ if(setActive && guided.active) endSet(true); }, 1300); // avanza solo
  }
}

function startSet(){
  if(!running && !currentEx.camOptional){ alert('Activa la cámara para que la app cuente tus repeticiones y corrija tu técnica: botón «Activar cámara».'); return; }
  unlockAudio();
  // determinar modo y objetivo
  if(currentEx.type==='hold'){
    setMode='hold'; timeLeft=clampInt($('#in-secs').value,5,600,settings.holdSecs);
  }else if($('#in-timed').checked){
    setMode='amrap'; timeLeft=clampInt($('#in-secs').value,5,600,60); targetReps=Infinity;
  }else{
    setMode='reps'; targetReps=clampInt($('#in-target').value,1,100,settings.targetReps);
  }
  setTargetSecs=timeLeft;
  targetReached=false; repsDone=0; lastPhase='reset'; paused=false;
  if(bilateralEx && !continuingSide){ sidePhase=1; sideAccum=0; }  // serie nueva → empieza por el lado 1
  continuingSide=false;
  updatePauseBtn();
  $('#rest-timer').classList.add('hidden');
  // cuenta atrás de preparación (no entre intervalos de un mismo bloque)
  const cell = guided.active && guided.queue && guided.queue[guided.qi];
  if(cell && cell.fmt && cell.quick) beginSet(); else runPrep(beginSet);
}

function runPrep(done){
  if(!settings.prep){ done(); return; }
  let n=3;
  showBig(n,'prepárate'); sfx.tick();
  $('#btn-set').textContent='Preparados…'; $('#btn-set').disabled=true;
  prepInterval=setInterval(()=>{
    n--;
    if(n>0){ showBig(n,'prepárate'); sfx.tick(); }
    else if(n===0){ showBig('¡YA!',''); sfx.go(); }
    else{ clearInterval(prepInterval); prepInterval=null; $('#btn-set').disabled=false; done(); }
  },1000);
}

function beginSet(){
  setActive=true; paused=false; updatePauseBtn();
  { const cell = guided.active && guided.queue && guided.queue[guided.qi];
    if(cell && cell.fmt){ if(!ivClock || ivClock.blockNo!==cell.blockNo) ivStart(cell); ivClock.cellElapsed=0; } }
  counter.reset(); smoother.reset(); lastPhase='reset';
  // Clasificador de movimiento de la serie (identifica si coincide con el ejercicio)
  try{ matcher = currentEx ? new MovementMatcher(signatureOf(currentEx)) : null; }catch{ matcher=null; }
  tech = currentEx ? new TechniqueMonitor(currentEx) : null;      // línea base y estado por repetición
  // Datos por repetición (fases, recorrido, velocidad, fallos): no se muestran durante la serie, se guardan al terminarla
  { const step = guided.active && guided.queue && guided.queue[guided.qi] && guided.queue[guided.qi].step;
    rec = currentEx && currentEx.rep && setMode !== 'hold' ? new RD.RepRecorder(currentEx, { tempo: step && step.tempo, rir: step && step.rir }) : null; }
  moveWarned=false; lastDeviations=[];
  const mb=$('#badge-move'); if(mb){ mb.classList.add('hidden'); }
  holdStart=performance.now();
  updateSideBadge();
  $('#btn-set').textContent = currentEx.type==='hold' ? 'Terminar' : 'Terminar serie';
  $('#btn-set').classList.remove('accent'); $('#btn-set').classList.add('primary');
  $('#rep-adjust').classList.toggle('hidden', setMode==='hold');  // corrección manual solo en reps

  if(setMode==='reps'){
    hideBig();
    $('#main-label').textContent='reps'; $('#rom-label').textContent='ROM';
    $('#rep-count').textContent='0'; $('#rom-val').textContent='—';
    speak(`Empieza. Objetivo ${targetReps} repeticiones`,{force:true});
  }else if(setMode==='amrap'){
    $('#main-label').textContent='reps'; $('#rom-label').textContent='seg';
    $('#rep-count').textContent='0'; $('#rom-val').textContent=timeLeft;
    speak('Máximas repeticiones, empieza',{force:true});
    startCountdown();
  }else{ // hold
    $('#main-label').textContent='seg'; $('#rom-label').textContent='ROM';
    $('#rom-val').textContent='—';
    speak('Aguanta la posición',{force:true});
    startCountdown();
  }
}

function startCountdown(){
  clearInterval(timerInterval);
  showBig(timeLeft,'seg');
  if(setMode==='hold') $('#rep-count').textContent=timeLeft;
  timerInterval=setInterval(()=>{
    if(paused) return;   // temporizador congelado durante la pausa
    timeLeft--;
    const urgent = timeLeft<=3;
    showBig(Math.max(timeLeft,0), timeLeft<=0?'':'seg', urgent);
    if(setMode==='hold') $('#rep-count').textContent=Math.max(timeLeft,0);
    if(setMode==='amrap') $('#rom-val').textContent=Math.max(timeLeft,0);
    if(timeLeft<=3 && timeLeft>0) sfx.urgent();
    if(timeLeft<=0){ clearInterval(timerInterval); timerInterval=null; sfx.bell(); endSet(true); }
  },1000);
}

function endSet(save){
  clearInterval(timerInterval); timerInterval=null;
  clearInterval(prepInterval); prepInterval=null;
  hideBig();
  $('#rep-adjust').classList.add('hidden');
  setActive=false; paused=false; updatePauseBtn(); updateSideBadge();
  matcher=null; lastDeviations=[]; { const mb=$('#badge-move'); if(mb) mb.classList.add('hidden'); }
  $('#btn-set').disabled=false;
  $('#btn-set').textContent = currentEx.type==='hold' ? 'Iniciar' : 'Iniciar serie';
  $('#btn-set').classList.add('accent'); $('#btn-set').classList.remove('primary');
  // Resumen técnico de la serie (sin el detalle por repetición, para que el historial siga siendo ligero)
  let q = null;
  if(rec){ try{ q = rec.summary(); }catch{ q = null; } rec = null; }
  if(save){
    let reps, unit;
    if(setMode==='hold'){ reps=Math.max(0, setTargetSecs-Math.max(timeLeft,0)); unit='seg'; }
    else { reps=counter.reps; unit='reps'; }

    // Ejercicio unilateral: al terminar el lado 1, pasa automáticamente al lado 2 y suma ambos.
    if(bilateralEx && sidePhase===1){
      sideAccum = reps; sideQ = q;
      sidePhase = 2;
      switchSide();
      return;
    }
    if(bilateralEx && sidePhase===2){ reps = sideAccum + reps; q = RD.mergeSummaries(sideQ, q); sideQ = null; }   // total de los dos lados
    updateSideBadge();

    if(reps>0){
      const weight = currentEx.weighted ? Math.max(0, parseFloat($('#in-weight').value)||0) : 0;
      const wunit = ($('#in-wunit')?.value) || 'kg';
      const entry={
        exerciseId:currentEx.id, name:currentEx.name, reps, unit,
        weight: weight>0 ? weight : null,
        wunit: weight>0 ? wunit : null,
        // Recorrido medio de la serie (antes guardaba el de la última repetición)
        avgRom: (currentEx.rep.unit ?? '°')==='°' ? (q && q.n ? Math.round(q.rom) : counter.lastRom!=null ? Math.round(counter.lastRom) : null) : null,
        bilateral: bilateralEx || undefined,
        set:setNumber, ts:Date.now(),
        q: q && q.n ? (({ reps, ...x }) => x)(q) : undefined,
      };
      store.saveSet(entry);
      syncProgress();
      markTrainedToday();
      sessionSetsSummary.push(entry);
      if(guided.active) (guided.tech || (guided.tech = [])).push(entry);   // para el resumen técnico de la sesión
      const sideMsg = bilateralEx ? ' entre los dos lados' : '';
      speak(`Serie completada, ${reps} ${unit==='seg'?'segundos':'repeticiones'}${sideMsg}`, {force:true});
      setNumber++;
      $('#set-count').textContent=setNumber;
      sidePhase = bilateralEx?1:0; sideAccum=0;   // preparar la siguiente serie
      if(guided.active){ guidedAfterSet(); }
      else { if(!askRPE()) startRest(); }   // en modo manual pregunta el esfuerzo antes del descanso
    }else if(guided.active && guided.queue && guided.queue[guided.qi]?.fmt){
      guidedAfterSet();   // intervalo sin reps registradas (p.ej. se acabó el minuto): sigue el bloque
    }
  }
}

// Transición entre lados en ejercicios unilaterales
function switchSide(){
  hideBig();
  showBig('LADO 2','cambia de lado', true);
  speak('Cambia de lado',{force:true});
  updateSideBadge();
  setTimeout(()=>{ hideBig(); continuingSide=true; startSet(); }, 3200);
}

function updateSideBadge(){
  const b=$('#badge-side'); if(!b) return;
  if(bilateralEx && setActive){ b.classList.remove('hidden'); b.textContent = sidePhase===2?'Lado derecho':'Lado izquierdo'; }
  else b.classList.add('hidden');
}

function clampInt(v,min,max,def){ v=parseInt(v,10); if(isNaN(v)) return def; return Math.max(min,Math.min(max,v)); }

function finishExercise(){
  reportTake = RD.clientTakeaways(RD.sessionTech(sessionSetsSummary));
  const summary = sessionSetsSummary.length
    ? `${sessionSetsSummary.length} ${sessionSetsSummary.length===1?'serie':'series'} · ${sessionSetsSummary.reduce((s,e)=>s+e.reps,0)} ${sessionSetsSummary[0].unit} en total`
    : '';
  showReport(`Informe · ${currentEx?.name||'Ejercicio'}`, summary);
  $('#panel-session').classList.add('hidden');
  $('#panel-setup').classList.remove('hidden');
  regenPlan();
}

// ======================================================
// Informe de técnica (hallazgos de movilidad / fuerza + adaptaciones)
// ======================================================
function adaptationTip(msg){
  const m=msg.toLowerCase();
  if(/profundidad|baja más|baja un poco|rango|dorsiflex|sube más|más las piernas/.test(m))
    return 'Sugerencia: mejora la movilidad (tobillo/cadera) o reduce el rango hasta donde controles sin molestias.';
  if(/rodillas hacia dentro|valgo|rodillas no se metan/.test(m))
    return 'Sugerencia: refuerza glúteo medio (almeja, banda) y empuja las rodillas hacia fuera.';
  if(/recto|cadera en línea|espalda|neutra|alineac|no rompas|no subas la cadera/.test(m))
    return 'Sugerencia: activa el core antes de cada rep y baja la carga/ritmo hasta dominar la postura.';
  if(/extiende|bloqueo|arriba|aprieta glúteo|termina de pie/.test(m))
    return 'Sugerencia: trabaja la fuerza en el rango final (pausas arriba) y activa el glúteo.';
  if(/codo|escápula|hombro|banda hacia la cara|codos altos/.test(m))
    return 'Sugerencia: añade trabajo de prevención de hombro (rotación externa, pull-apart).';
  return 'Sugerencia: baja el ritmo y prioriza la técnica antes de subir la intensidad.';
}

let reportTake = null;   // { good, next } a partir de los datos por repetición (repdata.js)
function takeHTML(){
  const k = reportTake; reportTake = null;
  if(!k) return '';
  return `<div class="rep-take">${k.good ? `<p class="rt-good"><span>Lo mejor de hoy</span>${escHTML(k.good)}</p>` : ''}${k.next ? `<p class="rt-next"><span>Para la próxima</span>${escHTML(k.next)}</p>` : ''}</div>`;
}
function buildReportHTML(){
  const take = takeHTML();
  return take + buildTallyHTML(!!take);
}
function buildTallyHTML(short){
  const entries=Object.entries(formTally);
  if(!entries.length) return short ? '' : '<p class="muted">No se registraron suficientes datos de técnica en esta sesión. Enciende la cámara y colócate de cuerpo entero para el análisis biomecánico.</p>';
  const good=[], improve=[];
  for(const [msg,t] of entries){
    const bad=t.bad||0, warn=t.warn||0, gd=t.good||0;
    if(gd>=warn+bad) good.push({msg, ex:t.ex});
    else improve.push({msg, ex:t.ex, score:warn+bad*2, level: bad>=warn?'bad':'warn'});
  }
  improve.sort((a,b)=>b.score-a.score);
  let html='';
  if(improve.length){
    html+='<h3>A trabajar</h3><ul class="rep-list">'+improve.slice(0,short?3:6).map(x=>
      `<li class="${x.level}"><b>${x.msg}</b><span class="muted small"> · ${x.ex}</span><br><span class="rep-tip">${adaptationTip(x.msg)}</span></li>`).join('')+'</ul>';
  }
  if(good.length){
    html+='<h3>Bien ejecutado</h3><ul class="rep-list">'+good.slice(0,short?3:6).map(x=>
      `<li class="good">${x.msg}<span class="muted small"> · ${x.ex}</span></li>`).join('')+'</ul>';
  }
  if(!improve.length) html='<p class="good" style="font-weight:600">Técnica sólida en toda la sesión. ¡Buen trabajo!</p>'+html;
  return html;
}

function showReport(title, subtitle){
  const box=$('#report-modal'); if(!box) return;
  $('#report-title').textContent=title;
  $('#report-sub').textContent=subtitle||'';
  $('#report-body').innerHTML=buildReportHTML();
  box.classList.remove('hidden');
}
$('#report-close')?.addEventListener('click', ()=>$('#report-modal').classList.add('hidden'));
$('#report-close2')?.addEventListener('click', ()=>$('#report-modal').classList.add('hidden'));
$('#report-modal')?.addEventListener('click', e=>{ if(e.target.id==='report-modal') $('#report-modal').classList.add('hidden'); });

// ======================================================
// Temporizador de descanso
// ======================================================
let restInterval=null;
let restOnDone=null;
function startRest(onDone, secs){
  clearInterval(restInterval);
  restOnDone = onDone || null;
  // secs explícito (p.ej. descanso corto de superserie); si no, el del esquema/ajustes
  let left = (secs!=null) ? secs : ((guided.active && guided.rest) ? guided.rest : settings.rest);
  const el=$('#rest-timer'), val=$('#rest-val');
  const lbl=el.querySelector('span'); if(lbl) lbl.textContent = (secs!=null && secs<=INTRA_REST) ? 'Descanso corto' : 'Descanso';
  el.classList.remove('hidden'); val.textContent=fmtTime(left);
  restInterval=setInterval(()=>{
    if(paused) return;   // descanso congelado durante la pausa
    left--; val.textContent=fmtTime(left);
    if(left<=3 && left>0) sfx.urgent();
    if(left<=0){
      clearInterval(restInterval); el.classList.add('hidden'); sfx.go();
      speak('Descanso terminado',{force:true});
      const cb=restOnDone; restOnDone=null; if(cb) cb();
    }
  },1000);
}
$('#rest-skip').addEventListener('click', ()=>{
  clearInterval(restInterval); $('#rest-timer').classList.add('hidden');
  const cb=restOnDone; restOnDone=null; if(cb) cb();     // saltar el descanso continúa la rutina guiada
});

// ======================================================
// Historial
// ======================================================
function renderHistory(){
  const h=store.loadHistory();
  const s=store.summary(h);
  $('#history-summary').innerHTML=`
    <div class="stat"><b>${s.days}</b><span>días entrenados</span></div>
    <div class="stat"><b>${s.totalSets}</b><span>series totales</span></div>
    <div class="stat"><b>${s.totalReps}</b><span>reps/seg totales</span></div>`;
  const list=$('#history-list'); list.innerHTML='';
  if(!h.length){ list.innerHTML='<p class="muted">Aún no hay entrenamientos registrados.</p>'; return; }
  const days=store.groupByDay(h);
  for(const [day,entries] of Object.entries(days).reverse()){
    const div=document.createElement('div'); div.className='hist-day';
    div.innerHTML=`<h4>${day}</h4>`+entries.map(e=>{
      const t=new Date(e.ts).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
      const w=e.weight?` · ${e.weight} ${e.wunit||'kg'}`:'';
      const rpe=e.rpe?` · RPE ${e.rpe}${e.pain?' ':''}`:'';
      return `<div class="hist-ex"><span>${t} · ${e.name} (serie ${e.set})</span><b>${e.reps} ${e.unit}${w}${rpe}</b></div>`;
    }).join('');
    list.appendChild(div);
  }
  renderProgress();
}

// ===== Fase 3: panel de progreso =====
function renderProgress(){
  const st=$('#prog-stats');
  const s=store.summary(store.loadHistory());
  st.innerHTML=`
    <div class="stat"><b>${store.streak()}</b><span>racha (días)</span></div>
    <div class="stat"><b>${s.days}</b><span>días entrenados</span></div>
    <div class="stat"><b>${s.totalSets}</b><span>series totales</span></div>`;
  const weeks=store.weeklyVolume(8);
  const max=Math.max(1, ...weeks.map(w=>w.sets));
  $('#prog-chart').innerHTML=weeks.map(w=>{
    const h=Math.round(w.sets/max*100);
    return `<div class="prog-bar"><b>${w.sets||''}</b><i style="height:${h}%"></i><span>${w.label}</span></div>`;
  }).join('');
  const prs=store.personalRecords().filter(p=>p.bestReps>0||p.bestWeight>0)
    .sort((a,b)=>(b.bestWeight-a.bestWeight)||(b.bestReps-a.bestReps));
  $('#pr-list').innerHTML = prs.length
    ? prs.map(p=>{
        const best = p.bestWeight>0 ? `${p.bestWeight} ${p.wunit||'kg'} × ${p.bestReps}` : `${p.bestReps} ${p.unit||'reps'}`;
        return `<div class="pr-item"><span>${p.name}</span><b>${best}</b></div>`;
      }).join('')
    : '<p class="muted">Aún no hay récords. ¡Entrena para verlos aquí!</p>';
}

$('#btn-clear-history').addEventListener('click', ()=>{
  if(confirm('¿Borrar todo el historial de entrenamientos?')){ store.clearHistory(); syncProgress(true); renderHistory(); }
});

// ======================================================
// Calendario (planificación de cargas + seguimiento)
// ======================================================
let calMonth = new Date(); calMonth.setDate(1);
let dayKeyOpen = null;
const FOCUS = {
  rest:{label:'Descanso', cls:'plan-rest'},
  full:{label:'Full body', cls:'plan-full'},
  upper:{label:'Superior', cls:'plan-upper'},
  lower:{label:'Inferior', cls:'plan-lower'},
  core:{label:'Core', cls:'plan-core'},
  stretch:{label:'Estiramiento', cls:'plan-stretch'},
};

function renderCalendar(){
  const y=calMonth.getFullYear(), m=calMonth.getMonth();
  $('#cal-title').textContent = calMonth.toLocaleDateString('es-ES',{month:'long', year:'numeric'});
  const first=new Date(y,m,1);
  const offset=(first.getDay()+6)%7;           // lunes primero
  const daysInMonth=new Date(y,m+1,0).getDate();
  const managed = isClientSession();
  const plans = managed ? {} : store.loadPlans();
  const byDate=store.historyByDate();
  const todayKey=store.dateKey(new Date());
  const coachDays = new Map(coachPlansAll.map(p=>[p.date, p]));
  $('#cal-intro').textContent = managed
    ? 'Tus sesiones programadas por tu coach y lo que ya entrenaste. Toca una sesión para ver sus ejercicios.'
    : 'Planifica tus cargas (toca un día) y revisa lo entrenado. Los días con entrenamiento muestran el volumen realizado.';

  const grid=$('#cal-grid'); grid.innerHTML='';
  for(let i=0;i<offset;i++){ const e=document.createElement('div'); e.className='cal-cell empty'; grid.appendChild(e); }
  for(let d=1; d<=daysInMonth; d++){
    const date=new Date(y,m,d), key=store.dateKey(date);
    const cell=document.createElement('button'); cell.className='cal-cell';
    if(key===todayKey) cell.classList.add('today');
    let html=`<span class="cal-day">${d}</span>`;
    const plan=plans[key];
    const cs = coachDays.get(key);
    if(cs) html+=`<span class="cal-plan coach">${escHTML(plainTitle(cs.phaseLabel || 'Sesión'))}</span>`;
    if(plan && plan.focus){
      const f=FOCUS[plan.focus]||{label:plan.focus,cls:''};
      html+=`<span class="cal-plan ${f.cls}">${f.label}</span>`;
      if(plan.intensity) html+=`<i class="cal-int int-${plan.intensity}" title="${plan.intensity}"></i>`;
    }
    const done=byDate[key];
    if(done && done.length){
      html+=`<span class="cal-vol">${done.length} ${done.length===1?'serie':'series'}</span>`;
    }
    cell.innerHTML=html;
    // Día futuro con plan → abre la previsualización de la rutina; si no, el editor del día.
    const planned = plan && plan.focus && plan.focus!=='rest';
    if(managed){ cell.onclick = cs ? ()=>openCoachSession(cs) : null; grid.appendChild(cell); continue; }
    cell.onclick = (key>todayKey && planned)
      ? ()=>openRoutinePreview(key, plan, date)
      : ()=>openDay(key, date);
    grid.appendChild(cell);
  }
}

function openDay(key, date){
  dayKeyOpen=key;
  $('#day-title').textContent = date.toLocaleDateString('es-ES',{weekday:'long', day:'numeric', month:'long', year:'numeric'});
  const plan=store.loadPlans()[key] || {};
  $('#day-focus').value=plan.focus||'';
  $('#day-intensity').value=plan.intensity||'medio';
  $('#day-note').value=plan.note||'';
  // realizado
  const done=store.historyByDate()[key]||[];
  const box=$('#day-done');
  if(done.length){
    box.innerHTML=done.map(e=>{
      const t=new Date(e.ts).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
      return `<div class="hist-ex"><span>${t} · ${e.name}</span><b>${e.reps} ${e.unit}</b></div>`;
    }).join('');
  }else{
    box.innerHTML='<p class="muted">Sin entrenamientos registrados.</p>';
  }
  $('#day-modal').classList.remove('hidden');
}
function closeDay(){ $('#day-modal').classList.add('hidden'); dayKeyOpen=null; }

// ===== Previsualización de la rutina de un día futuro (dialog nativo) =====
let previewPlanFocus = null;
async function openRoutinePreview(key, plan, date){
  const dlg=$('#modal-rutina-preview'); if(!dlg) return;
  const prof = profileData || {};
  const goalId  = plan.goal || prof.goal || currentGoal;
  const minutes = plan.minutes || prof.time || sessionMinutes;
  previewPlanFocus = plan.focus;
  $('#mrp-modify').hidden = false;
  $('#mrp-title').textContent = date.toLocaleDateString('es-ES',{weekday:'long', day:'numeric', month:'long'});
  $('#mrp-obj').textContent   = `Objetivo: ${goalName(getGoal(goalId))} · ${plainTitle(GROUPS[plan.focus]?.label||plan.focus)} · ${minutes} min`;
  $('#mrp-est').textContent   = '';
  $('#mrp-body').innerHTML    = '<p class="muted">Generando vista previa…</p>';
  if(typeof dlg.showModal==='function') dlg.showModal(); else dlg.setAttribute('open','');
  // Resolución Just-In-Time de la estructura por bloques (super-series)
  const routine = await generator.generateRoutine({
    group:plan.focus, equip:selectedEquip, minutes, goal:goalId,
    level:settings.level, age:prof.age, sex:prof.sex, rest:settings.rest,
    injuries:currentInjuries, isBajoImpacto:!!prof.isBajoImpacto,
  });
  renderPreviewBlocks(routine);
}
// Sesión publicada por el coach: vista previa de sus ejercicios, tal cual se entrenará
const PHASE_NAME = { warmup:'Calentamiento · movilidad y activación', main:'Ejercicios principales', core:'Abdomen', cond:'Bloque funcional', cardio:'Cardio final', cooldown:'Flexibilidad · estiramientos de lo trabajado' };
function openCoachSession(cs){
  const dlg=$('#modal-rutina-preview'); if(!dlg) return;
  const plan = buildPlanFromPrescription(cs);
  $('#mrp-title').textContent = HB.parseKey(cs.date).toLocaleDateString('es-ES',{weekday:'long', day:'numeric', month:'long'});
  $('#mrp-obj').textContent = plainTitle(cs.title) || 'Sesión de tu coach';
  $('#mrp-est').textContent = `${plan.steps.length} ejercicios${cs.estMin ? ` · ~${cs.estMin} min` : ''}`;
  let last='', html='';
  plan.steps.forEach(s=>{
    if(s.phase!==last){ if(last) html+='</ul></div>'; html+=`<div class="mrp-block"><div class="mrp-bhead"><span>${escHTML(PHASE_NAME[s.phase]||s.phase)}</span></div><ul>`; last=s.phase; }
    const dose = s.mode==='hold' ? `${s.sets>1?s.sets+'× ':''}${s.secs}s` : `${s.sets} × ${escHTML(s.repsLabel||s.reps)}`;
    html+=`<li><span>${s.emoji||''} ${escHTML(s.name)}</span><b>${dose}${s.bilateral?(s.mode==='hold'?' ×2 lados':' por lado'):''}</b></li>`;
  });
  if(last) html+='</ul></div>';
  $('#mrp-body').innerHTML = (cs.notes||[]).map(n=>`<p class="gp-glossary">${escHTML(plainNote(n))}</p>`).join('') + html;
  $('#mrp-modify').hidden = true;
  if(typeof dlg.showModal==='function') dlg.showModal(); else dlg.setAttribute('open','');
}
function renderPreviewBlocks(routine){
  const blocks = routine.blocks || [];
  $('#mrp-est').textContent = `~${routine.estMin} min estimados · ${blocks.length} bloques`;
  $('#mrp-body').innerHTML = blocks.map(b=>{
    const exs = b.ejercicios.map(e=>{
      const dose = e.modo==='hold' ? `${e.series>1?e.series+'× ':''}${e.segundos}s` : `${e.series} × ${e.reps}`;
      const side = e.bilateral ? (e.modo==='hold'?' ×2 lados':' por lado') : '';
      return `<li><span>${e.emoji} ${e.nombre}</span><b>${dose}${side}</b></li>`;
    }).join('');
    const rest = b.ejercicios.length>1 ? `Descansa ${b.descanso_entre_ejercicios} s entre ejercicios y ` : 'Descansa ';
    return `<div class="mrp-block">
      <div class="mrp-bhead"><span>Bloque ${b.bloque}</span></div>
      <ul>${exs}</ul>
      <p class="mrp-rest muted small">${rest}${fmtRest(b.descanso_post_bloque)} al terminar el bloque</p>
    </div>`;
  }).join('') || '<p class="muted">No hay ejercicios para esta combinación.</p>';
}
$('#mrp-close')?.addEventListener('click', ()=>$('#modal-rutina-preview')?.close?.());
// "Modificar rutina (IA)": lleva a Entrenar con ese foco y despliega el input de IA
$('#mrp-modify')?.addEventListener('click', ()=>{
  $('#modal-rutina-preview')?.close?.();
  if(previewPlanFocus && GROUPS[previewPlanFocus]){ currentGroup=previewPlanFocus; renderGroups(); regenPlan(); }
  goTo('entrenar');
  revealAI(true);
});
$('#day-close').addEventListener('click', closeDay);
$('#day-modal').addEventListener('click', e=>{ if(e.target.id==='day-modal') closeDay(); });
$('#day-save').addEventListener('click', ()=>{
  if(!dayKeyOpen) return;
  const focus=$('#day-focus').value;
  if(!focus){ store.deletePlan(dayKeyOpen); }
  else store.savePlan(dayKeyOpen, {focus, intensity:$('#day-intensity').value, note:$('#day-note').value.trim()});
  syncProgress();
  closeDay(); renderCalendar();
});
$('#day-clear').addEventListener('click', ()=>{
  if(dayKeyOpen) store.deletePlan(dayKeyOpen);
  syncProgress();
  closeDay(); renderCalendar();
});
$('#cal-prev').addEventListener('click', ()=>{ calMonth.setMonth(calMonth.getMonth()-1); renderCalendar(); });
$('#cal-next').addEventListener('click', ()=>{ calMonth.setMonth(calMonth.getMonth()+1); renderCalendar(); });
$('#cal-today').addEventListener('click', ()=>{ calMonth=new Date(); calMonth.setDate(1); renderCalendar(); });

// ======================================================
// Ajustes
// ======================================================
$('#chk-mirror').checked=settings.mirror;
$('#sel-model').value=settings.model;
$('#rng-rest').value=settings.rest; $('#rest-label').textContent=settings.rest+'s';
$('#chk-voice').checked=settings.voice;
$('#chk-sound').checked=settings.sound;
$('#chk-prep').checked=settings.prep;
$('#in-def-target').value=settings.targetReps;
$('#in-def-secs').value=settings.holdSecs;

$('#chk-mirror').addEventListener('change', e=>{ settings.mirror=e.target.checked; persistSettings(); applyMirror(); });
$('#chk-voice').addEventListener('change', e=>{ settings.voice=e.target.checked; setVoice(settings.voice); persistSettings(); });
$('#chk-sound').addEventListener('change', e=>{ settings.sound=e.target.checked; setSound(settings.sound); persistSettings(); if(settings.sound){ unlockAudio(); sfx.rep(1); } });
$('#chk-prep').addEventListener('change', e=>{ settings.prep=e.target.checked; persistSettings(); });
$('#in-def-target').addEventListener('change', e=>{ settings.targetReps=clampInt(e.target.value,1,100,10); e.target.value=settings.targetReps; persistSettings(); });
$('#in-def-secs').addEventListener('change', e=>{ settings.holdSecs=clampInt(e.target.value,5,600,40); e.target.value=settings.holdSecs; persistSettings(); });
$('#rng-rest').addEventListener('input', e=>{ settings.rest=+e.target.value; $('#rest-label').textContent=settings.rest+'s'; persistSettings(); });
$('#sel-model').addEventListener('change', async e=>{
  settings.model=e.target.value; persistSettings();
  if(landmarker){ try{ landmarker.close?.(); }catch{} landmarker=null; running=false; await ensureModel(); if(stream){ running=true; requestAnimationFrame(loop);} }
});
$('#sel-cam').addEventListener('change', e=>{ settings.camId=e.target.value; persistSettings(); if(stream) startCamera(); });

// --- Accesibilidad y nivel (Fase 1 y 2) ---
$('#sel-scale').value=settings.textScale;
$('#chk-contrast').checked=settings.contrast;
$('#chk-motion').checked=settings.reduceMotion;
$('#sel-level').value=settings.level;
$('#sel-scale').addEventListener('change', e=>{ settings.textScale=e.target.value; persistSettings(); applyAccessibility(); });
$('#chk-contrast').addEventListener('change', e=>{ settings.contrast=e.target.checked; persistSettings(); applyAccessibility(); });
$('#chk-motion').addEventListener('change', e=>{ settings.reduceMotion=e.target.checked; persistSettings(); applyAccessibility(); });
$('#sel-level').addEventListener('change', e=>{ settings.level=e.target.value; persistSettings(); renderGuidedPreview(); });
$('#btn-tutorial').addEventListener('click', ()=>startOnboarding(true));

// ======================================================
// Onboarding (Fase 1)
// ======================================================
const ONB_STEPS = [
  {emoji:'', h:'Bienvenido a Grego Personal Coach', p:'Tu entrenador con cámara: cuenta series y repeticiones y te corrige la técnica en tiempo real. Todo se procesa en tu equipo.'},
  {emoji:'', h:'Elige objetivo y tiempo', p:'Marca tu equipamiento y objetivo, y usa la Rutina guiada (30/45/60 min): la app arma la sesión y avanza sola.'},
  {emoji:'', h:'Coloca bien la cámara', p:'Ponte a 2-3 m, de cuerpo entero y con buena luz. Cada ejercicio te dice si mirar de frente o de lado.'},
  {emoji:'', h:'Sonido y accesibilidad', p:'Activa pitidos y voz para no mirar la pantalla. En Ajustes puedes agrandar el texto, subir el contraste y elegir tu nivel.'},
];
let onbIdx=0;
function startOnboarding(force){
  if(!force && settings.onboardingDone) return;
  onbIdx=0; renderOnb(); $('#onboarding').classList.remove('hidden');
}
function renderOnb(){
  const s=ONB_STEPS[onbIdx];
  $('#onb-step').innerHTML=`<div class="onb-emoji">${s.emoji}</div><h2>${s.h}</h2><p>${s.p}</p>`;
  $('#onb-dots').innerHTML=ONB_STEPS.map((_,i)=>`<i class="${i===onbIdx?'on':''}"></i>`).join('');
  $('#onb-next').textContent = onbIdx===ONB_STEPS.length-1 ? 'Empezar' : 'Siguiente';
}
function finishOnb(){ settings.onboardingDone=true; persistSettings(); $('#onboarding').classList.add('hidden'); }
$('#onb-next').addEventListener('click', ()=>{ if(onbIdx<ONB_STEPS.length-1){ onbIdx++; renderOnb(); } else finishOnb(); });
$('#onb-skip').addEventListener('click', finishOnb);

// ======================================================
// Corrección manual de repeticiones (Fase 2)
// ======================================================
function adjustReps(d){
  if(!setActive || setMode==='hold' || !counter) return;
  counter.reps = Math.max(0, counter.reps + d);
  repsDone = counter.reps;
  $('#rep-count').textContent = counter.reps;
  if(d>0){ sfx.rep(counter.reps); checkTarget(counter.reps); }   // el conteo manual también cierra la serie
}
$('#rep-plus').addEventListener('click', ()=>adjustReps(+1));
$('#rep-minus').addEventListener('click', ()=>adjustReps(-1));

// ======================================================
// RPE / molestia tras la serie — solo modo manual (Fase 2)
// ======================================================
function askRPE(){
  if(guided.active || currentEx.type==='hold') return false;   // no interrumpe rutinas ni isométricos
  const sc=$('#rpe-scale');
  if(!sc.dataset.built){
    for(let i=1;i<=10;i++){ const b=document.createElement('button'); b.textContent=i; b.onclick=()=>submitRPE(i); sc.appendChild(b); }
    sc.dataset.built='1';
  }
  $('#rpe-pain').checked=false;
  $('#rpe-modal').classList.remove('hidden');
  return true;
}
function submitRPE(n){
  const pain=$('#rpe-pain').checked;
  store.patchLastSet({rpe:n, pain});
  $('#rpe-modal').classList.add('hidden');
  if(pain) alert('Has marcado molestia o dolor.\nSi persiste, detén el ejercicio y consulta a un profesional.');
  startRest();
}
$('#rpe-skip').addEventListener('click', ()=>{ $('#rpe-modal').classList.add('hidden'); startRest(); });

// ======================================================
// Loader helpers
// ======================================================
function showLoader(msg){ setLoader(msg); $('#loader').classList.remove('hidden'); }
function setLoader(msg){ $('#loader-msg').textContent=msg; }
function hideLoader(){ $('#loader').classList.add('hidden'); }

// ======================================================
// Cuenta y perfil de usuario
// ======================================================
let auth = { backend:false, loggedIn:false, user:null };
let profileData = null;
let authMode = 'login';
let syncTimer = null;

// Guarda ajustes en local y (si hay sesión) los sincroniza por usuario
function persistSettings(){ store.saveSettings(settings); syncProgress(); }

function syncProgress(now=false){
  if(!auth.loggedIn) return;
  clearTimeout(syncTimer);
  const go = ()=> api.saveProgress(store.loadHistory(), store.loadPlans(), settings);
  if(now) go(); else syncTimer = setTimeout(go, 800);
}

// Muestra/oculta las pestañas personales según la sesión
function updateTabsAccess(){
  updateQuickPersonal();
  // Con perfil (local o en la nube) se desbloquean Calendario/Historial/Ajustes.
  const unlocked = hasProfile();
  const gated=['calendario','historial','ajustes'];
  gated.forEach(v=>{ const b=document.querySelector(`.tab[data-view="${v}"]`); if(b) b.hidden = !unlocked; });
  // Cliente con sesión: la portada promocional sobra; su casa es Entrenar
  const inicio=document.querySelector('.tab[data-view="inicio"]');
  const member = auth.loggedIn && !isCoachSession();
  if(inicio){ inicio.hidden = member; if(member && inicio.classList.contains('active')) document.querySelector('.tab[data-view="entrenar"]').click(); }
  if(!unlocked){
    const active=document.querySelector('.tab.active')?.dataset.view;
    if(gated.includes(active)) document.querySelector('.tab[data-view="entrenar"]').click();
  }
  // Hábitos: pestaña propia junto a Entrenar para quien tiene cuenta
  const hab=document.querySelector('.tab[data-view="habitos"]');
  if(hab){ hab.hidden = !habitsVisible(); if(hab.hidden && hab.classList.contains('active')) document.querySelector('.tab[data-view="entrenar"]').click(); }
  // Comida: menú personalizado, solo si el coach ya compartió su guía de nutrición
  const com=document.querySelector('.tab[data-view="comida"]');
  if(com){ com.hidden = !(habitsVisible() && ML.hasMenu(coachProfile)); if(com.hidden && com.classList.contains('active')) document.querySelector('.tab[data-view="entrenar"]').click(); }
  // Cliente del coach: Ajustes queda dentro de Perfil → Mi cuenta (menos pestañas)
  const aj=document.querySelector('.tab[data-view="ajustes"]');
  if(aj && isClientSession()) aj.hidden = true;
}

// Refleja los ajustes actuales en los controles de la vista Ajustes
function applySettingsToUI(){
  setVoice(settings.voice); setSound(settings.sound); applyAccessibility(); applyMirror();
  const set=(id,val,prop='value')=>{ const el=$(id); if(el) el[prop]=val; };
  set('#chk-mirror',settings.mirror,'checked'); set('#sel-model',settings.model);
  set('#rng-rest',settings.rest); if($('#rest-label')) $('#rest-label').textContent=settings.rest+'s';
  set('#chk-voice',settings.voice,'checked'); set('#chk-sound',settings.sound,'checked'); set('#chk-prep',settings.prep,'checked');
  set('#in-def-target',settings.targetReps); set('#in-def-secs',settings.holdSecs);
  set('#sel-scale',settings.textScale); set('#chk-contrast',settings.contrast,'checked'); set('#chk-motion',settings.reduceMotion,'checked');
  set('#sel-level',settings.level);
}

// Aplica el perfil a los valores por defecto de la rutina guiada
function applyProfileDefaults(p){
  if(!p) return;
  if(Array.isArray(p.equip)){
    const valid = p.equip.filter(id=>EQUIPMENT_DETAIL.some(e=>e.id===id));
    if(valid.length){ equipDetail = new Set(valid); }
  }
  if(p.equipWeights) equipWeights = {...p.equipWeights};
  if(p.equipOther!==undefined) equipOther = p.equipOther;
  // Deriva lesiones desde las notas del perfil para excluir ejercicios de riesgo
  if(p.notes){ const t=p.notes.toLowerCase();
    currentInjuries=['rodilla','hombro','espalda','lumbar','cadera','tobillo','muñeca','cuello','codo'].filter(z=>t.includes(z)); }
  selectedEquip = capsFromDetail(equipDetail);
  if(p.goal) currentGoal = resolveGoalId(p.goal);
  if(p.time && SESSION_MINUTES.includes(+p.time)) sessionMinutes = +p.time;
  if(p.level){ settings.level = p.level; persistSettings(); const sl=$('#sel-level'); if(sl) sl.value=p.level; }
  renderEquip(); renderGoals(); renderTimeChips(); regenPlan();
}

function currentProfile(){
  return profileData || {
    time: sessionMinutes, goal: currentGoal, level: settings.level, sex: guestSex, age: guestAge,
    equip: [...equipDetail], equipWeights: {...equipWeights}, equipOther,
  };
}

// Equipo detallado con pesos (en el perfil)
function renderProfileEquip(){
  const ec=$('#pf-equip'); if(!ec) return;
  ec.innerHTML = EQUIPMENT_DETAIL.map(it=>{
    const on = equipDetail.has(it.id);
    const wv = (equipWeights[it.id]||'').replace(/"/g,'&quot;');
    const winput = it.weight
      ? `<input class="pf-w" data-k="${it.id}" type="text" placeholder="${it.wl}: ${it.ph||''}" value="${wv}" ${on?'':'hidden'} />`
      : '';
    return `<div class="equip-row">
      <button type="button" class="chip-check${on?' on':''}" data-k="${it.id}"><span>${it.ic}</span>${it.label}</button>
      ${winput}
    </div>`;
  }).join('');
  ec.querySelectorAll('.chip-check').forEach(b=>b.onclick=()=>{ toggleEquip(b.dataset.k); renderProfileEquip(); renderEquip(); regenPlan(); });
  ec.querySelectorAll('.pf-w').forEach(inp=>inp.oninput=()=>{ equipWeights[inp.dataset.k]=inp.value; });
}

function fillProfileForm(p){
  p = p || {};
  $('#pf-age').value = p.age ?? '';
  if($('#pf-sex')) $('#pf-sex').value = p.sex ?? '';
  if($('#equip-other')){ equipOther = p.equipOther ?? equipOther; $('#equip-other').value = equipOther; }
  $('#pf-weight').value = p.weight ?? '';
  $('#pf-height').value = p.height ?? '';
  $('#pf-days').value = p.days ?? '';
  $('#pf-time').value = p.time ?? sessionMinutes;
  $('#pf-goal').value = resolveGoalId(p.goal ?? currentGoal);
  $('#pf-level').value = p.level ?? settings.level;
  $('#pf-notes').value = p.notes ?? '';
  if($('#pf-bajo-impacto')) $('#pf-bajo-impacto').checked = !!p.isBajoImpacto;   // toggle bajo impacto
  renderProfileEquip();     // refleja equipDetail + equipWeights globales
}

function gatherProfile(){
  return {
    age:+$('#pf-age').value||null, sex:($('#pf-sex')?.value)||'', weight:+$('#pf-weight').value||null, height:+$('#pf-height').value||null,
    days:+$('#pf-days').value||null, time:+$('#pf-time').value, goal:$('#pf-goal').value,
    level:$('#pf-level').value, equip:[...equipDetail], equipWeights:{...equipWeights}, equipOther,
    notes:$('#pf-notes').value.trim(),
    isBajoImpacto: $('#pf-bajo-impacto')?.checked || false,   // se persiste dentro del perfil (localStorage/nube)
  };
}

function renderPerfil(){
  const gp=$('#pf-goal');
  if(!gp.dataset.built){ gp.innerHTML=Object.entries(TRAIN_GOALS).map(([k,g])=>`<option value="${k}">${goalName(g)}</option>`).join(''); gp.dataset.built='1'; }
  // Invitado con backend: mostramos el login como OPCIÓN (para sincronizar en la nube),
  // pero permitimos crear/editar el perfil localmente (modo invitado, localStorage).
  const guest = !auth.loggedIn;
  $('#auth-card').hidden = !guest;
  if(guest) updateAuthMode();
  // Sin modo invitado: el perfil solo existe tras iniciar sesión.
  $('#profile-card').hidden = guest;
  if(auth.loggedIn){
    $('#profile-who').textContent = `${auth.user.name} · ${auth.user.email}`;
    $('#profile-mode').textContent = '';
    $('#pf-logout').hidden = false;
  }
  // FIX 1 · Sin perfil guardado → estado vacío con un único botón "Crear Perfil".
  //         El formulario detallado solo se revela tras pulsarlo (o si ya hay perfil).
  const showForm = hasProfile() || profileFormRevealed;
  $('#profile-empty').hidden = showForm;
  $('#profile-form').hidden = !showForm;

  fillProfileForm(currentProfile());
  renderPlanStatus();   // FIX 5: botón inteligente Generar/Revisar
  const managed = isClientSession();
  $('#client-account').hidden = !managed;
  // Coach en la app de clientes: sin formulario de perfil; volver al panel o cerrar sesión
  const coach = isCoachSession();
  $('#coach-account').hidden = !coach;
  if(coach){
    $('#profile-card').hidden = true; $('#auth-card').hidden = true;
    $('#co-who').textContent = `${auth.user.name || ''}${auth.user.name ? ' · ' : ''}${auth.user.email || ''}`;
  }
  if(managed){
    $('#profile-card').hidden = true;
    $('#ca-who').textContent = `${auth.user.name || ''}${auth.user.name ? ' · ' : ''}${auth.user.email || ''}`;
    $('#ca-iq').textContent = intakeByCoach.length ? 'Tu coach actualizó algunas respuestas · revísalas' : intakeStatus === 'completo' ? 'Completo · revisa o actualiza tus respuestas' : 'Pendiente · complétalo para que tu coach te programe';
  }
  showHabits();
}

// ======================================================
// Hábitos diarios: registro (pasos, entrenamiento, sueño, agua, comida, movilidad, bienestar)
// y cumplimiento de metas. Cliente del coach → Firestore; resto de cuentas → este navegador.
// ======================================================
let habitDay = store.dateKey(new Date()), habitRange = 7, habitLogs = {}, habitSched = new Set();
let habitsFor = null, habitSaveT = null, habitHist = {};
const habitsLocalKey = () => 'gp.habits.v1.' + ((auth.user && auth.user.id) || 'guest');
const habitGoals = () => HB.defaultGoals(coachProfile || {}, clientIntake || {});
const habitCtx = k => ({ scheduled: habitSched.has(k), auto: !!habitHist[k] });
const habitsVisible = () => auth.loggedIn && !isCoachSession();
async function habitsRef(){ const m = await fb(); const u = m.auth.currentUser; return u ? { m, uid: u.uid } : null; }
function showHabits(){
  const card = $('#habits-card'); if(!card) return;
  card.hidden = !habitsVisible();
  if(card.hidden){ const ar = $('#arcade-card'); if(ar) ar.hidden = true; return; }
  const who = (auth.user && auth.user.id) || 'guest';
  if(habitsFor !== who){ habitsFor = who; loadHabits(); } else renderHabits();
}
async function loadHabits(){
  const start = HB.rangeKeys(30)[0], startXp = HB.rangeKeys(365)[0];   // el modo arcade suma la experiencia de todo el año
  habitLogs = {}; habitSched = new Set(); arcadeLast = null;
  if(isClientSession()){
    try{
      const r = await habitsRef();
      if(r){
        const { m, uid } = r;
        const hs = await m.getDocs(m.query(m.collection(m.db,'clients_dossier',uid,'habits'), m.where('date','>=',startXp)));
        hs.docs.forEach(d=>{ habitLogs[d.id] = d.data(); });
        const ps = await m.getDocs(m.query(m.collection(m.db,'clients_dossier',uid,'assigned_plans'), m.where('date','>=',start)));
        ps.docs.forEach(d=>habitSched.add(d.data().date || d.id));
      }
    }catch{}
  }else{
    try{ habitLogs = JSON.parse(localStorage.getItem(habitsLocalKey())) || {}; }catch{ habitLogs = {}; }
    Object.entries(store.loadPlans()).forEach(([k,p])=>{ if(p && p.focus && p.focus!=='rest') habitSched.add(k); });
  }
  renderHabits();
}
function habitLog(k = habitDay){ return habitLogs[k] || (habitLogs[k] = { date:k }); }
function habitNum(v){ const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && n >= 0 ? n : null; }
function queueHabitSave(k){
  $('#hb-save').textContent = 'Guardando…';
  clearTimeout(habitSaveT); habitSaveT = setTimeout(()=>saveHabit(k), 500);
}
async function saveHabit(k){
  const log = JSON.parse(JSON.stringify({ ...habitLogs[k], date:k, updatedAt:Date.now() }));
  try{
    if(isClientSession()){
      const r = await habitsRef(); if(!r) return;
      await r.m.setDoc(r.m.doc(r.m.db,'clients_dossier',r.uid,'habits',k), log);
    }else{
      localStorage.setItem(habitsLocalKey(), JSON.stringify(habitLogs));
    }
    $('#hb-save').textContent = 'Guardado';
  }catch(err){ $('#hb-save').textContent = 'No se pudo guardar: ' + err.message; }
}
// ---- Adherencia: lo que la app sabe del entrenamiento se guarda en el registro del día (el coach ya lo lee) ----
// Se escribe con merge y solo esos campos: nunca pisa los hábitos del día aunque aún no estén cargados.
let lastSession = null;   // { k, ts } de la última sesión guiada guardada (para añadirle el esfuerzo)
async function writeTraining(k, fields){
  const L = habitLog(k); Object.assign(L, fields);
  try{
    if(isClientSession()){
      const r = await habitsRef(); if(!r) return;
      await r.m.setDoc(r.m.doc(r.m.db,'clients_dossier',r.uid,'habits',k), { date:k, ...JSON.parse(JSON.stringify(fields)), updatedAt:Date.now() }, { merge:true });
    }else if(auth.loggedIn){ localStorage.setItem(habitsLocalKey(), JSON.stringify(habitLogs)); }
  }catch{}
}
async function loadDayForWrite(k){
  if(habitLogs[k] || !isClientSession() || habitsFor === ((auth.user && auth.user.id) || 'guest')) return;
  try{ const r = await habitsRef(); if(!r) return; const d = await r.m.getDoc(r.m.doc(r.m.db,'clients_dossier',r.uid,'habits',k)); if(d.exists() && !habitLogs[k]) habitLogs[k] = d.data(); }catch{}
}
async function recordSession(entry){
  if(!auth.loggedIn || isCoachSession()) return;
  const k = store.dateKey(new Date());
  await loadDayForWrite(k);
  const prev = Array.isArray(habitLog(k).sessions) ? habitLog(k).sessions : [];
  lastSession = { k, ts: entry.ts };
  await writeTraining(k, { sessions: [...prev, entry].slice(-6), trainedAuto: true });
  if(!$('#habits-card')?.hidden) renderHabits();
}
function attachSessionFeel(feel){
  if(!lastSession) return;
  const { k, ts } = lastSession, ss = Array.isArray(habitLog(k).sessions) ? habitLog(k).sessions.map(s => ({ ...s })) : [];
  const s = ss.find(x => x.ts === ts); if(!s) return;
  s.feel = feel; lastSession = null;
  writeTraining(k, { sessions: ss });
}
async function markTrainedToday(){
  if(!auth.loggedIn || isCoachSession()) return;
  const k = store.dateKey(new Date());
  if(habitLogs[k] && habitLogs[k].trainedAuto) return;
  await loadDayForWrite(k);
  if(!habitLog(k).trainedAuto) await writeTraining(k, { trainedAuto: true });
}
const HB_DAY_BACK = 6;   // se puede completar hasta 6 días atrás
function habitDayLabel(k){
  const today = store.dateKey(new Date());
  const y = new Date(); y.setDate(y.getDate()-1);
  if(k === today) return 'Hoy';
  if(k === store.dateKey(y)) return 'Ayer';
  return HB.parseKey(k).toLocaleDateString('es-ES',{ weekday:'short', day:'numeric', month:'short' });
}
// Registro con la menor fricción posible: primero las tres misiones del avatar (sueño, agua, comida), todo con
// uno o dos toques (sin teclado salvo los pasos). Sueño y movilidad proponen el último valor (o la meta): un
// toque lo confirma y − / + lo ajusta. La XP de cada misión se ve en su fila. Tocar un valor ya registrado no lo
// borra: cada fila con registro tiene su botón «Borrar».
const HB_STEP = { sleepH:{ d:0.5, max:14, unit:'h', goal:'sleep' }, mobilityMin:{ d:5, max:240, unit:'min', goal:'mobility' }, sportMin:{ d:15, max:300, unit:'min', def:60 } };
// Esfuerzo de la sesión del deporte (escala 1-10 simplificada): minutos × esfuerzo = carga (lo ve el coach)
const SPORT_RPE = [[3,'Suave'],[5,'Moderado'],[7,'Duro'],[9,'Muy duro']];
// Tocar un valor registrado NO lo borra (evita borrados sin querer): cada fila con registro trae su botón «Borrar»
const hbHas = (L, fields) => fields.split(',').some(f => L[f] != null && L[f] !== '' && !(f === 'waterMl' && !L[f]));
const clearBtn = (L, fields, label) => hbHas(L, fields)
  ? `<button type="button" class="hb-clear" data-clear="${fields}" aria-label="Borrar el registro de ${escHTML(label.toLowerCase())}">Borrar</button>` : '';
const fmtN = v => String(v).replace('.', ',');
function habitSuggest(f){
  for(let i = 1; i <= 7; i++){ const d = HB.parseKey(habitDay); d.setDate(d.getDate() - i); const v = habitLogs[store.dateKey(d)]?.[f]; if(typeof v === 'number' && v > 0) return v; }
  return HB_STEP[f].goal ? habitGoals()[HB_STEP[f].goal] : (HB_STEP[f].def || 0);
}
// «Esta semana: 2 de 3 sesiones»: en neutro, sin tono de castigo (solo si el día mostrado es de la semana en curso)
function habitWeekText(k){
  const today = store.dateKey(new Date());
  if(!habitSched.size || ADH.mondayOf(k) !== ADH.mondayOf(today)) return '';
  const W = ADH.weekSummary({ habits: habitLogs, plans: habitSched, now: today });
  return W.scheduled ? ` · Esta semana: ${W.done} de ${W.scheduled} ${W.scheduled === 1 ? 'sesión' : 'sesiones'}` : '';
}
function habitRowsHTML(){
  const g = habitGoals(), k = habitDay, L = habitLogs[k] || {}, ctx = habitCtx(k), xpOn = !arcadeOff();
  const chips = (field, min, max, cur) => Array.from({length:max-min+1},(_,i)=>min+i)
    .map(n=>`<button type="button" class="chip${cur===n?' on':''}" data-set="${field}" data-v="${n}" aria-pressed="${cur===n}">${n}</button>`).join('');
  const stepper = (f, label) => { const S = HB_STEP[f], v = L[f], has = typeof v === 'number', sv = has ? v : habitSuggest(f);
    return `<button type="button" class="hb-btn hb-step" data-step="${f}" data-d="-${S.d}" aria-label="${label}: ${fmtN(S.d)} ${S.unit} menos">−</button>`
      + `<button type="button" class="hb-btn hb-fill${has ? ' on' : ''}" data-fill="${f}" data-v="${sv}" aria-pressed="${has}" aria-label="${has ? `${label}: ${fmtN(v)} ${S.unit} registrado` : `Registrar ${fmtN(sv)} ${S.unit}`}">${fmtN(sv)} ${S.unit}</button>`
      + `<button type="button" class="hb-btn hb-step" data-step="${f}" data-d="${S.d}" aria-label="${label}: ${fmtN(S.d)} ${S.unit} más">+</button>`; };
  const xp = id => { const q = xpOn && AR.questXP(id, L, g); if(!q) return '';
    return `<span class="hb-xp${q.met ? ' met' : q.logged ? ' part' : ''}" title="${q.logged ? 'XP ganada' : 'XP que puedes ganar'}">${q.met ? '✓ ' : ''}+${q.logged ? q.xp : q.max} XP</span>`; };
  const row = (id, ctrl, sub='', clear='') => { const r = id === 'training' ? null : HB.ratio(id, L, g, ctx), name = HB.HABITS.find(h=>h.id===id).label;
    return `<div class="hb-row hb-log" data-row="${id}">
      <div class="hb-head"><span class="hb-name">${escHTML(name)}</span>${xp(id)}<span class="hb-val" data-val="${id}">${escHTML(HB.valueText(id, L, g))}</span>${clear ? clearBtn(L, clear, name) : ''}</div>
      <div class="hb-ctrl">${ctrl}</div>
      ${sub ? `<span class="hb-sub">${escHTML(sub)}</span>` : ''}
      <div class="hb-meterline" data-meter="${id}"${r == null ? ' hidden' : ''}>${HB.meterHTML(id, L, g, ctx)}</div></div>`; };
  const trainedTxt = ctx.auto ? 'Registrado por la app' : L.trained ? 'Entrené' : 'Marcar como hecho';
  const tapHint = f => typeof L[f] === 'number' ? '' : 'toca el valor para confirmarlo';
  return [
    row('sleep', stepper('sleepH', 'Sueño'), ['Anoche', tapHint('sleepH')].filter(Boolean).join(' · '), 'sleepH'),
    row('water', `<button type="button" class="hb-btn" data-water="-250" aria-label="Quitar 250 ml">−</button><button type="button" class="hb-btn" data-water="250">+250 ml</button><button type="button" class="hb-btn" data-water="500">+500 ml</button>`, '', 'waterMl'),
    row('nutrition', chips('nutrition', 1, 5, L.nutrition), '1 = nada · 5 = totalmente según tu guía', 'nutrition'),
    row('steps', `<input type="number" inputmode="numeric" min="0" step="500" data-field="steps" value="${L.steps == null ? '' : L.steps}" placeholder="pasos" aria-label="Pasos" />`,
        'Del reloj o del teléfono'),
    row('training', `<button type="button" class="chip${(L.trained||ctx.auto)?' on':''}" data-toggle="trained" ${ctx.auto?'disabled':''}>${escHTML(trainedTxt)}</button>`,
        (ctx.scheduled ? 'Tienes una sesión programada' : 'Día de descanso: si entrenas, márcalo') + habitWeekText(k)),
    row('mobility', stepper('mobilityMin', 'Movilidad'), tapHint('mobilityMin').replace(/^t/, 'T'), 'mobilityMin'),
    sportRowHTML(L),
  ].join('');
}
// Su deporte (solo si el coach lo registró): minutos con un toque y el esfuerzo de la sesión
function sportRowHTML(L){
  const sp = coachProfile && SPORTS[coachProfile.sport]; if(!sp) return '';
  const has = typeof L.sportMin === 'number', v = has ? L.sportMin : habitSuggest('sportMin');
  const val = has ? `${L.sportMin} min${L.sportRpe ? ' · ' + (SPORT_RPE.find(r=>r[0]===L.sportRpe)||[,''])[1].toLowerCase() : ''}` : '—';
  return `<div class="hb-row hb-log" data-row="sport">
    <div class="hb-head"><span class="hb-name">${escHTML(sp.label)}</span><span class="hb-val">${escHTML(val)}</span>${clearBtn(L, 'sportMin,sportRpe', sp.label)}</div>
    <div class="hb-ctrl"><button type="button" class="hb-btn hb-step" data-step="sportMin" data-d="-15" aria-label="${escHTML(sp.label)}: 15 min menos">−</button><button type="button" class="hb-btn hb-fill${has ? ' on' : ''}" data-fill="sportMin" data-v="${v}" aria-pressed="${has}" aria-label="${has ? `${escHTML(sp.label)}: ${L.sportMin} min registrados` : `Registrar ${v} min de ${escHTML(sp.label)}`}">${v} min</button><button type="button" class="hb-btn hb-step" data-step="sportMin" data-d="15" aria-label="${escHTML(sp.label)}: 15 min más">+</button></div>
    ${has ? `<div class="hb-ctrl">${SPORT_RPE.map(([n, l])=>`<button type="button" class="chip${L.sportRpe===n?' on':''}" data-set="sportRpe" data-v="${n}" aria-pressed="${L.sportRpe===n}">${l}</button>`).join('')}</div>` : ''}
    <span class="hb-sub">${has ? '¿Qué tan dura fue la sesión?' : 'Si hoy entrenaste tu deporte, toca los minutos'}</span></div>`;
}
function habitWellHTML(){
  const L = habitLogs[habitDay] || {};
  const scale = (f, label, min, max, lo, hi) => `<div class="hb-row"><div><span class="hb-name">${escHTML(label)}</span>${clearBtn(L, f, label)}<span class="hb-sub">${escHTML(lo)} · ${escHTML(hi)}</span></div>
    <div class="hb-ctrl">${Array.from({length:max-min+1},(_,i)=>min+i).map(n=>`<button type="button" class="chip${L[f]===n?' on':''}" data-set="${f}" data-v="${n}">${n}</button>`).join('')}</div></div>`;
  const W = JR.whyOf(clientIntake || {}, coachProfile || {});
  const low = (L.mood != null && L.mood <= 2) || (L.energy != null && L.energy <= 2);
  const remind = low && W.text ? `<p class="why-remind">Un día bajo también cuenta. Recuerda por qué empezaste: <b>«${escHTML(W.text)}»</b>. Si hoy cuesta, haz el calentamiento y decide después.${shortAvailable() ? ' <button type="button" class="btn ghost" data-hardday>Ver la versión corta de hoy</button>' : ''}</p>` : '';
  return remind + HB.WELLBEING.map(w=>scale(w.id, w.label, w.min, w.max, `${w.min} ${w.lo}`, `${w.max} ${w.hi}`)).join('')
    + scale('sleepQ', 'Calidad del sueño', 1, 5, '1 Muy mala', '5 Excelente')
    + `<div class="hb-row"><div><span class="hb-name">Peso</span><span class="hb-sub">Opcional, una vez por semana basta</span></div>
        <div class="hb-ctrl"><input type="number" inputmode="decimal" min="0" step="0.1" data-field="weightKg" value="${L.weightKg ?? ''}" placeholder="kg" aria-label="Peso en kg" /></div></div>
      <div class="hb-row" style="grid-template-columns:1fr"><label class="hb-name" for="hb-note">Nota para tu coach</label>
        <textarea id="hb-note" rows="2" data-field="note" data-text="1" placeholder="Cómo te fue, molestias, dudas…">${escHTML(L.note || '')}</textarea></div>`;
}
// Refresca puntuación, medidores y gráficos sin rehacer los campos (no se pierde el foco al escribir)
function refreshHabitStatus(){
  const g = habitGoals(), k = habitDay, L = habitLogs[k] || {}, ctx = habitCtx(k);
  const d = HB.dayScore(habitLogs[k], g, ctx);
  $('#hb-score').innerHTML = d.pct == null
    ? `<p class="hb-empty">${habitDay === store.dateKey(new Date()) ? 'Nada registrado aún hoy · tu coach lo verá.' : 'Sin registro este día. Puedes completarlo ahora.'}</p>`
    : `<b>${d.met}/${d.total}</b><span>hábitos cumplidos · ${d.pct} % del día</span>`;
  HB.HABITS.forEach(h=>{
    const v = document.querySelector(`[data-val="${h.id}"]`); if(v) v.textContent = HB.valueText(h.id, L, g);
    const m = document.querySelector(`[data-meter="${h.id}"]`);
    if(m){ m.hidden = h.id === 'training' || HB.ratio(h.id, L, g, ctx) == null; m.innerHTML = HB.meterHTML(h.id, L, g, ctx); }
  });
  const S7 = HB.series(habitLogs, g, 7, habitCtx);
  $('#hb-more-sum').textContent = S7.avg != null ? `Últimos 7 días: ${S7.avg} % de cumplimiento · ${S7.logged} de 7 días registrados` : 'Aparecerán cuando registres algunos días';
  if($('#hb-more').open) renderHabitCharts();
  renderArcade();
}
// ---------- Modo arcade ----------
let arcadeAction = false, arcadeLast = null;
const arcadeOff = () => { try{ return localStorage.getItem('gp.arcade.off') === '1'; }catch{ return false; } };
function renderArcade(){
  const card = $('#arcade-card'); if(!card) return;
  card.hidden = !habitsVisible(); if(card.hidden) return;
  const off = arcadeOff();
  $('#ar-toggle').textContent = off ? 'Mostrar' : 'Ocultar';
  $('#ar-body').hidden = off; card.classList.toggle('ar-off', off);
  const g = habitGoals(), today = store.dateKey(new Date());
  const A = AR.compute(habitLogs, g, today);
  if(!off){ $('#ar-body').innerHTML = AR.cardHTML(A, habitLogs[today] || {}, g, { progressOpen: uiOpen('ar-progress') }); watchUse($('#ar-body .ar-more')); }
  // Al registrar: «+N XP», moneda y, si sube de nivel, fanfarria
  if(arcadeAction && arcadeLast && A.total > arcadeLast.total && !off){
    const f = $('#ar-body .ar-float'); if(f){ f.textContent = `+${A.total - arcadeLast.total} XP`; f.classList.add('go'); }
    if(A.level > arcadeLast.level){
      const lu = $('#ar-levelup'); lu.innerHTML = `<b>¡NIVEL ${A.level}!</b><span>${A.tier.title}${A.tier.from === A.level ? ' · nuevo aspecto desbloqueado' : ''}</span>`;
      lu.hidden = false; clearTimeout(lu._t); lu._t = setTimeout(() => { lu.hidden = true; }, 2600); sfx.levelUp();
    }else sfx.coin();
  }
  arcadeAction = false; arcadeLast = { total: A.total, level: A.level };
}
const arcadeSwitch = ()=>{ try{ localStorage.setItem('gp.arcade.off', arcadeOff() ? '0' : '1'); }catch{} renderHabits(); };
$('#ar-toggle')?.addEventListener('click', arcadeSwitch);
$('#arcade-card')?.addEventListener('click', e=>{ if(e.target.closest('[data-ar-off]')) arcadeSwitch(); });
// ---------- Secciones plegables que se adaptan al uso ----------
// Los gráficos y el progreso del avatar empiezan plegados. Si el cliente los abre, siguen abiertos mientras los
// mire; si pasa una semana sin abrirlos ni mirarlos (≥ 2 s en pantalla), se vuelven a plegar solos.
const UI_TTL = 7 * 864e5;
function uiOpen(id){ try{ const v = JSON.parse(localStorage.getItem('gp.ui.' + id)); return !!(v && v.open && Date.now() - v.t < UI_TTL); }catch{ return false; } }
function uiMark(id, open){ try{ localStorage.setItem('gp.ui.' + id, JSON.stringify({ open, t: Date.now() })); }catch{} }
const uiTimers = new Map(); let uiWatched = null;
const uiIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => {
  const d = en.target; clearTimeout(uiTimers.get(d));
  if(en.isIntersecting && d.open) uiTimers.set(d, setTimeout(() => { if(d.isConnected && d.open) uiMark(d.dataset.ui, true); }, 2000));
}), { threshold: 0.3 }) : null;
function watchUse(d){ if(!uiIO || !d) return; if(uiWatched && uiWatched !== d) uiIO.unobserve(uiWatched); uiWatched = d; uiIO.observe(d); }
document.addEventListener('click', e=>{ const s = e.target.closest('details[data-ui] > summary'); if(s) uiMark(s.parentElement.dataset.ui, !s.parentElement.open); });
$('#hb-more')?.addEventListener('toggle', ()=>{ if($('#hb-more').open) renderHabitCharts(); });
if($('#hb-more')){ $('#hb-more').open = uiOpen('hb-charts'); uiIO?.observe($('#hb-more')); }
function renderHabitCharts(){
  const g = habitGoals();
  const S = HB.series(habitLogs, g, habitRange, habitCtx);
  $('#hb-charts').innerHTML = HB.chartsHTML(S, g, habitRange);
  $$('#hb-range .chip').forEach(c=>c.classList.toggle('on', +c.dataset.r === habitRange));
}
function renderHabits(){
  if($('#habits-card').hidden) return;
  habitHist = store.historyByDate();
  // Lo que la app registró como entrenamiento (últimos 7 días) se guarda para que el coach lo vea
  const since = new Date(); since.setDate(since.getDate() - HB_DAY_BACK);
  Object.keys(habitHist).filter(k=>k >= store.dateKey(since) && !(habitLogs[k] && habitLogs[k].trainedAuto))
    .forEach(k=>{ habitLog(k).trainedAuto = true; saveHabit(k); });
  const today = store.dateKey(new Date());
  const min = new Date(); min.setDate(min.getDate() - HB_DAY_BACK);
  $('#hb-day').textContent = habitDayLabel(habitDay);
  $('#hb-prev').disabled = habitDay <= store.dateKey(min);
  $('#hb-next').disabled = habitDay >= today;
  // Hoy: lo no leído + el resumen semanal reciente; otros días: el feedback de ese día
  const isToday = habitDay === store.dateKey(new Date()), weekAgo = Date.now() - 7*864e5;
  const fbs = coachFeedback.filter(f=> isToday
    ? (!f.readAt || f.date === habitDay || (f.kind==='semana' && f.createdAt >= weekAgo && f === coachFeedback.find(x=>x.kind==='semana')))
    : (f.kind==='dia' && f.date===habitDay));
  $('#hb-feedback').innerHTML = fbs.map(f=>fbHTML(f, 'hb-fb')).join('');
  if($('#view-habitos')?.classList.contains('active')) markFeedbackRead(fbs).then(updateHabitsDot);   // visto solo si el cliente lo tiene delante
  $('#hb-rows').innerHTML = habitRowsHTML();
  $('#hb-wellbeing').innerHTML = habitWellHTML();
  refreshHabitStatus();
  renderMotivation();
}
function shiftHabitDay(n){
  const d = HB.parseKey(habitDay); d.setDate(d.getDate() + n);
  habitDay = store.dateKey(d); $('#hb-save').textContent = ''; renderHabits();
}
if($('#hb-charts')) HB.bindTooltips($('#hb-charts'));
document.addEventListener('click', async e=>{ const b = e.target.closest('[data-iq-seen]'); if(!b) return;
  b.disabled = true;
  try{ const m = await fb(); const data = { intakeClientSeen: clientIntake, intakeClientSeenAt: Date.now() };
    await m.setDoc(m.doc(m.db,'clients_dossier',auth.user.id), data, { mergeFields: Object.keys(data) }); intakeByCoach = []; b.closest('.iq-notice')?.remove(); }
  catch{ b.disabled = false; }
});
document.addEventListener('click', e=>{ if(!e.target.closest('[data-goto-habits]')) return; e.preventDefault();
  document.querySelector('button[data-view="habitos"]')?.click(); });
$('#hb-prev')?.addEventListener('click', ()=>shiftHabitDay(-1));
$('#hb-next')?.addEventListener('click', ()=>shiftHabitDay(1));
$('#hb-range')?.addEventListener('click', e=>{ const c = e.target.closest('[data-r]'); if(!c) return; habitRange = +c.dataset.r; uiMark('hb-charts', true); renderHabitCharts(); });
$('#habits-card')?.addEventListener('input', e=>{
  const el = e.target.closest('[data-field]'); if(!el) return;
  const L = habitLog(); L[el.dataset.field] = el.dataset.text ? el.value : habitNum(el.value);
  arcadeAction = true; refreshHabitStatus(); queueHabitSave(habitDay);
});
$('#habits-card')?.addEventListener('click', e=>{
  const L = habitLog();
  const set = e.target.closest('[data-set]');
  if(set){ L[set.dataset.set] = +set.dataset.v; }                       // tocar el elegido no lo borra: para eso, «Borrar»
  else if(e.target.closest('[data-clear]')){ e.target.closest('[data-clear]').dataset.clear.split(',').forEach(f => { L[f] = null; }); }
  else if(e.target.closest('[data-toggle]')){ L.trained = !L.trained; }
  else if(e.target.closest('[data-water]')){ L.waterMl = Math.max(0, (L.waterMl || 0) + +e.target.closest('[data-water]').dataset.water); }
  else if(e.target.closest('[data-add]')){ const b = e.target.closest('[data-add]'); L[b.dataset.add] = (L[b.dataset.add] || 0) + +b.dataset.v; }
  else if(e.target.closest('[data-fill]')){ const b = e.target.closest('[data-fill]'), f = b.dataset.fill; if(typeof L[f] !== 'number') L[f] = +b.dataset.v; }
  else if(e.target.closest('[data-step]')){ const b = e.target.closest('[data-step]'), f = b.dataset.step, S = HB_STEP[f];
    const cur = typeof L[f] === 'number' ? L[f] : habitSuggest(f); L[f] = Math.max(0, Math.min(S.max, Math.round((cur + +b.dataset.d) * 10) / 10)); }
  else return;
  const open = $('#hb-well').open;
  arcadeAction = true; renderHabits(); $('#hb-well').open = open;
  queueHabitSave(habitDay);
});
// Revela el formulario de perfil desde el estado vacío
$('#btn-open-profile-form')?.addEventListener('click', ()=>{
  profileFormRevealed = true;
  renderPerfil();
  $('#profile-form')?.scrollIntoView({behavior:'smooth', block:'start'});
});

function updateAuthMode(){
  const reg = authMode!=='login';
  $('#auth-title').textContent = reg ? 'Crear cuenta de cliente' : 'Acceso de clientes';
  $('#auth-name-row').hidden = !reg;
  $('#auth-submit').textContent = reg ? 'Crear cuenta' : 'Entrar';
  $('#auth-toggle').textContent = reg ? '¿Ya tienes cuenta? Inicia sesión' : '¿No tienes cuenta? Crear una';
}

// Acceso de clientes vía Firebase. Toda alta desde aquí es 'client': el rol de coach
// solo existe en la consola de Firebase, y si el coach entra aquí se le lleva a su panel.
async function firebaseAuth(email, pass, name){
  const m = await fb();
  let uid;
  if(authMode==='login'){
    const cred = await m.signInWithEmailAndPassword(m.auth, email, pass);
    uid = cred.user.uid;
  }else{
    const cred = await m.createUserWithEmailAndPassword(m.auth, email, pass);
    uid = cred.user.uid;
    await m.setDoc(m.doc(m.db,'users',uid), {
      uid, email, name: name||'', role:'client', isApproved:true, createdAt: Date.now(),
    }, { merge:true });
  }
  let role = 'client';
  try{ const s = await m.getDoc(m.doc(m.db,'users',uid)); if(s.exists()) role = s.data().role || 'client'; }catch{}
  if(COACH_ROLES.includes(role)){ location.href = '/trainer_dashboard'; return; }
  // Cliente: si no tiene expediente aún → cuestionario; si ya lo tiene → a entrenar.
  let done=false;
  try{ const d = await m.getDoc(m.doc(m.db,'clients_dossier',uid)); done = d.exists() && (d.data().intakeStatus==='completo' || !!d.data().fisico); }catch{}
  if(done){ if(location.pathname==='/' ){ location.hash='entrenar'; openHashView(); } else location.href='/#entrenar'; }
  else location.href = '/onboarding';
}

// Recuperar contraseña (Firebase envía el correo)
async function sendReset(email, msgEl){
  if(!email){ msgEl.textContent = 'Escribe tu email y vuelve a pulsar.'; return; }
  try{ const m = await fb(); await m.sendPasswordResetEmail(m.auth, email); msgEl.textContent = `Te enviamos un correo a ${email} para elegir una contraseña nueva. Revisa también el spam.`; }
  catch(err){ msgEl.textContent = err.code === 'auth/invalid-email' ? 'Ese email no es válido.' : 'No pudimos enviar el correo. Revisa el email o pídele ayuda a tu coach.'; }
}
$('#auth-forgot')?.addEventListener('click', ()=>sendReset($('#auth-email').value.trim(), $('#auth-msg')));
$('#ca-pass')?.addEventListener('click', ()=>sendReset(auth.user && auth.user.email, $('#ca-who')));
$('#auth-toggle').addEventListener('click', ()=>{ authMode = authMode==='login'?'register':'login'; $('#auth-msg').textContent=''; updateAuthMode(); });
$('#auth-submit').addEventListener('click', async ()=>{
  const email=$('#auth-email').value.trim(), pass=$('#auth-pass').value, name=$('#auth-name').value.trim();
  if(!email || !pass){ $('#auth-msg').textContent='Escribe email y contraseña.'; return; }
  $('#auth-msg').textContent='Procesando…';
  if(FIREBASE_ENABLED){
    try{ await firebaseAuth(email, pass, name); }
    catch(err){
      const c = err && err.code || '';
      $('#auth-msg').textContent = /invalid-credential|wrong-password|user-not-found|invalid-email/.test(c) ? 'Email o contraseña incorrectos. Revisa los datos que te dio tu coach.'
        : /too-many-requests/.test(c) ? 'Demasiados intentos. Espera unos minutos o usa «¿Olvidaste tu contraseña?».'
        : /network/.test(c) ? 'Sin conexión. Revisa tu internet y vuelve a intentarlo.'
        : (err && err.message) || 'No se pudo completar.';
    }
    return;
  }
  const r = authMode==='login' ? await api.login(email,pass) : await api.register(email,name,pass);
  if(r.ok && r.loggedIn){
    auth.loggedIn=true; auth.user=r.user;
    if(r.progress){ store.replaceAll(r.progress); }
    else { syncProgress(true); }               // primera vez: sube el progreso local de invitado
    profileData = r.profile || profileData;
    if(profileData){ applyProfileDefaults(profileData); if(!r.profile) api.saveProfile(profileData); }
    $('#auth-msg').textContent='';
    updateTabsAccess(); renderPerfil(); renderHistory();
  }else{
    $('#auth-msg').textContent = r.error || 'No se pudo completar.';
  }
});
$('#ca-logout')?.addEventListener('click', ()=>$('#pf-logout').click());
$('#co-logout')?.addEventListener('click', ()=>$('#pf-logout').click());
$('#pf-logout').addEventListener('click', async ()=>{
  if(FIREBASE_ENABLED){ try{ const m=await fb(); await m.signOut(m.auth); }catch{} }
  else { await api.logout(); }
  auth.loggedIn=false; auth.user=null; updateTabsAccess(); renderPerfil();
});
$('#pf-save').addEventListener('click', async ()=>{
  const p = gatherProfile(); profileData = p;
  if(auth.loggedIn && !FIREBASE_ENABLED) await api.saveProfile(p); else store.saveProfileLocal(p);
  applyProfileDefaults(p);
  updateTabsAccess();        // FIX: al crear perfil se desbloquean Calendario/Historial/Ajustes
  renderToday();             // refresca dashboard + oculta CTAs (FIX 2 y 4)
  $('#pf-msg').textContent = 'Perfil guardado. La rutina guiada se ha ajustado a tu perfil.';
  setTimeout(()=>{ $('#pf-msg').textContent=''; }, 3000);
});

async function loadAccountState(){
  const s = await api.me();
  auth.backend = s.backend; auth.loggedIn = !!s.loggedIn; auth.user = s.user || null;
  if(s.loggedIn && s.progress){
    store.replaceAll(s.progress);                              // historial + planes del usuario
    if(s.progress.settings){                                  // ajustes del usuario
      settings = {...settings, ...s.progress.settings};
      store.saveSettings(settings); applySettingsToUI();
    }
  }
  profileData = (s.loggedIn ? s.profile : null) || store.loadProfile();
  if(profileData) applyProfileDefaults(profileData);
  updateTabsAccess();
  renderPerfil();
  renderToday();
  if($('#view-historial').classList.contains('active')) renderHistory();
  if($('#view-calendario').classList.contains('active')) renderCalendar();
}
async function initAccount(){
  if(FIREBASE_ENABLED){
    try{
      const m = await fb();
      m.onAuthStateChanged(m.auth, async (u)=>{
        // Aísla el almacenamiento por usuario (historial/planes/perfil/sesiones).
        store.setNamespace(u ? u.uid : null);
        if(u){
          let prof=null; try{ const s=await m.getDoc(m.doc(m.db,'users',u.uid)); prof=s.exists()?s.data():null; }catch{}
          auth.backend=true; auth.loggedIn=true;
          auth.user={ id:u.uid, email:u.email, name:(prof&&prof.name)||u.email, role:(prof&&prof.role)||'client', trainerId:(prof&&prof.trainerId)||null };
          if(!COACH_ROLES.includes(auth.user.role)) loadCoachProfile(u.uid);
        }else{
          auth.backend=true; auth.loggedIn=false; auth.user=null;
          document.body.classList.remove('free-open'); coachProfile=null; coachPlanToday=null; prescribedLock=false; coachUpcoming=[]; intakeStatus=null; clientIntake={}; clientCheckins={}; clientIfThen=[]; fullGuidedPlan=null; $('#privacy-modal')?.classList.add('hidden'); intakeByCoach=[]; habitsFor=null; setCoachClasses();
        }
        profileData = store.loadProfile();
        renderHistory();
        if(profileData) applyProfileDefaults(profileData);
        updateTabsAccess(); renderPerfil(); renderToday();
        if($('#view-historial').classList.contains('active')) renderHistory();
        if($('#view-calendario').classList.contains('active')) renderCalendar();
      });
    }catch{ await loadAccountState(); }
    return;
  }
  await loadAccountState();
  // reacciona al login/confirmación por email (token en la URL) y logout
  api.onAuthChange(async (event)=>{
    if(event==='SIGNED_IN' || event==='SIGNED_OUT' || event==='TOKEN_REFRESHED'){
      await loadAccountState();
    }
  });
}

// ======================================================
// Dashboard "Hoy" (One-Click Start) + racha + planificador
// ======================================================
let todayFocus = null;
let todaySession = null;   // {focus, goal, minutes} de la sesión de hoy (calendario, incl. ajuste IA)
let profileFormRevealed = false;   // FIX 1: el invitado abrió el formulario de perfil

// ¿El usuario tiene un perfil creado? (cloud o guardado en localStorage)
function hasProfile(){ return !!profileData || !!coachProfile || store.hasSavedProfile(); }   // el programa del coach cuenta como perfil

// FIX 4 · Oculta CTAs de "crear cuenta/perfil" cuando ya existe usuario
function updateAuthCTAs(){
  const ready = hasProfile() || isCoachSession();   // el coach no crea perfil de cliente
  document.querySelectorAll('#cta-create-account, #btn-create-profile')
    .forEach(el=>{ el.hidden = ready; });   // en Modo Usuario no se muestran
  const cl = $('#coach-panel-link'); if(cl) cl.hidden = !isCoachSession();   // salida fija al panel del coach
}

// Renderiza el dashboard "Hoy". Es también renderTodayDashboard() (alias abajo).
function renderToday(){
  renderCoachCard();
  const card=$('#today-card'); if(!card) return;
  const prof = profileData || {};
  const days = prof.days || 3;
  const profileReady = hasProfile() || isClientSession();   // el cliente del coach no necesita perfil propio

  // FIX 2 · La racha (🔥) solo tiene sentido con perfil → se oculta a invitados.
  const streakEl = card.querySelector('.streak');
  if(streakEl){
    streakEl.hidden = !profileReady;
    if(profileReady){ const n = store.sessionStreak(days); $('#streak-n').textContent = n; streakEl.hidden = !n; }
  }
  const today=new Date();
  $('#today-date').textContent = today.toLocaleDateString('es-ES',{weekday:'long', day:'numeric', month:'long'});

  // FIX 4 · Oculta los CTA de crear cuenta/perfil cuando ya hay usuario.
  updateAuthCTAs();

  // FIX 1 · Sin perfil → solo el CTA "Crea tu perfil"; oculta el plan de hoy.
  $('#today-noprofile').hidden = profileReady;
  if(!profileReady){
    $('#today-has').hidden = true;
    $('#today-none').hidden = true;
    todayFocus = null; todaySession = null;
    return;
  }

  // --- Plan asignado por el coach para hoy: manda sobre el calendario local ---
  if(coachPlanToday){
    $('#today-has').hidden = false; $('#today-none').hidden = true;
    todayFocus = null; todaySession = { coach:true };
    // En claro: qué toca (grupo), cuánto dura, cuántos ejercicios y en qué semana del bloque va
    $('#today-summary').textContent = groupOf(coachPlanToday);
    const B = blockInfo(), n = sessionCount(coachPlanToday), mins = coachPlanToday.estMin || coachPlanToday.minutes;
    const meta = [mins ? `~${mins} min` : '', n ? `${n} ejercicios` : '', B ? `semana ${B.week} de ${B.total}${PHASE_PLAIN[B.cur] ? ' · ' + PHASE_PLAIN[B.cur][0].toLowerCase() : ''}` : ''].filter(Boolean).join(' · ');
    $('#today-meta').textContent = meta; $('#today-meta').hidden = !meta;
    const done = store.trainedToday();
    $('#today-done').hidden = !done;
    $('#btn-start-today').textContent = done ? 'Entrenar otra vez' : 'Empezar';
    $('#btn-see-today').hidden = false;
    $('#btn-modify-today').hidden = true;   // el plan del coach no se modifica desde aquí
    return;
  }
  $('#today-meta').hidden = true; $('#btn-see-today').hidden = true;

  $('#btn-modify-today').hidden = false;
  const managed = isClientSession();
  const free = !managed || !!(coachProfile && coachProfile.allowFree);
  $('#btn-plan-month').hidden = managed;            // la programación la hace el coach
  $('#btn-freestyle').hidden = !free;
  // Cliente del coach con sesiones libres: un botón claro (antes era un enlace pequeño) y por qué puede usarlo
  $('#btn-freestyle').className = managed ? 'btn ghost today-free' : 'link';
  $('#btn-freestyle').textContent = managed ? 'Entrenar por mi cuenta' : 'Entrenar algo libre ahora';
  $('#today-free-hint').hidden = !(managed && free);
  const nx = managed ? nextSession() : null;
  $('#today-none-lbl').textContent = managed ? (nx ? 'Hoy descansas' : 'Hoy no tienes sesión') : 'No tienes una sesión programada hoy';
  $('#today-next').hidden = !nx;
  if(nx) $('#today-next').textContent = `Próxima sesión: ${fmtDayShort(nx.date)} · ${groupOf(nx)}`;
  if(managed){ $('#today-has').hidden = true; $('#today-none').hidden = false; todayFocus = null; todaySession = null; return; }
  // --- localStorage: sesión programada para hoy ---
  const plan = store.loadPlans()[store.dateKey(today)];
  const has = !!(plan && plan.focus && plan.focus!=='rest');
  $('#today-has').hidden = !has;
  $('#today-none').hidden = has;
  if(has){
    // La sesión puede traer goal/minutes propios (p.ej. tras un ajuste de IA)
    const goalId = plan.goal || prof.goal || currentGoal;
    const mins   = plan.minutes || prof.time || sessionMinutes;
    todayFocus = plan.focus;
    todaySession = { focus:plan.focus, goal:goalId, minutes:mins };
    // --- DOM: resumen de la sesión ---
    $('#today-summary').textContent = `${goalName(getGoal(goalId))} · ${plainTitle(GROUPS[plan.focus]?.label||plan.focus)} · ${mins} min`;
    const done = store.trainedToday();
    $('#today-done').hidden = !done;
    $('#btn-start-today').textContent = done ? 'Entrenar otra vez' : 'Iniciar sesión';
  }else{
    todayFocus = null; todaySession = null;
  }
}
const renderTodayDashboard = renderToday;   // alias pedido en el requerimiento

// One-Click Start: resuelve la rutina Just-In-Time con los parámetros de HOY
// (incluye cualquier ajuste hecho por la IA, no la sesión original).
async function startTodaySession(){
  const s = todaySession; if(!s) return;
  if(s.coach){ await regenPlan(); startGuided(); return; }   // plan prescrito tal cual
  currentGroup = s.focus;
  if(s.goal) currentGoal = resolveGoalId(s.goal);
  if(s.minutes && SESSION_MINUTES.includes(+s.minutes)) sessionMinutes = +s.minutes;
  renderGroups(); renderGoals(); renderTimeChips();
  await regenPlan();          // JIT: arma la sesión en este instante (historial + RPE + lesiones)
  startGuided();              // enciende cámara + demo del primer ejercicio
}
$('#btn-start-today')?.addEventListener('click', startTodaySession);
// CTA "Crea tu perfil" → lleva a la pestaña Perfil
$('#btn-create-profile')?.addEventListener('click', ()=>goTo('perfil'));

// FIX 2 · Estado del botón "Generar Plan Mensual" en el Perfil
function renderPlanStatus(){
  const status=$('#plan-status'), btnMain=$('#pf-plan-month'), btnRegen=$('#pf-plan-regen');
  if(!status || !btnMain || !btnRegen) return;
  const active = hasUpcomingPlan(14);   // ¿hay sesiones programadas a futuro? (localStorage)
  btnMain.hidden = false;
  if(active){
    // FIX 5 · Ya hay plan → el botón principal REVISA (va al Calendario), no regenera.
    status.textContent = 'Plan activo: tienes sesiones programadas para las próximas semanas.';
    btnMain.textContent = 'Revisar mi plan de entrenamiento';
    btnMain.dataset.mode = 'review';
    btnRegen.hidden = false;             // regenerar queda como opción secundaria
  }else{
    status.textContent = 'Aún no tienes un plan mensual. Genera tu mesociclo para ver tu sesión cada día.';
    btnMain.textContent = 'Generar Plan Mensual';
    btnMain.dataset.mode = 'generate';
    btnRegen.hidden = true;
  }
}
function doGenerateMonthly(){
  const prof = profileData || gatherProfile() || { days:3 };
  const r = generateMonthlyPlan(prof);   // escribe el esqueleto en localStorage (calendario)
  syncProgress();                        // sincroniza los planes si hay sesión en la nube
  renderPlanStatus(); renderToday();
  if($('#view-calendario')?.classList.contains('active')) renderCalendar();
  return r;
}
$('#pf-plan-month')?.addEventListener('click', ()=>{
  // FIX 5 · Si ya hay plan, este botón lleva al Calendario en vez de regenerar.
  if($('#pf-plan-month').dataset.mode === 'review'){ goTo('calendario'); return; }
  const r=doGenerateMonthly();
  $('#pf-msg').textContent = `Plan mensual creado: ${r.count} sesiones en 4 semanas (${r.days} días/sem).`;
});
$('#pf-plan-regen')?.addEventListener('click', ()=>{
  // Advertencia de confirmación para no borrar el progreso por error
  if(!confirm('Regenerar sobrescribirá tu planificación FUTURA (los días automáticos).\n\nNo se borra tu historial ni tu progreso, y se respetan los días que editaste a mano.\n\n¿Continuar?')) return;
  const r=doGenerateMonthly();
  $('#pf-msg').textContent = `Plan regenerado: ${r.count} sesiones.`;
});

// "Modificar sesión de hoy" → despliega el input de IA
function revealAI(focus=true){
  const ai=$('#ai-card'); if(ai){ ai.hidden=false; ai.classList.add('flash'); }
  if(focus){ const inp=$('#ai-input'); if(inp){ inp.focus(); inp.scrollIntoView({behavior:'smooth',block:'center'}); } }
}
$('#btn-modify-today')?.addEventListener('click', ()=>revealAI(true));

// Planificar el mes (mesociclo) e inyectarlo en el calendario
$('#btn-plan-month')?.addEventListener('click', ()=>{
  const prof = profileData || { days:3 };
  const r = generateMonthlyPlan(prof);
  syncProgress();                         // los planes van al backend si hay sesión
  renderToday();
  if($('#view-calendario')?.classList.contains('active')) renderCalendar();
  alert(`Plan mensual creado.\n\n${r.count} sesiones programadas para las próximas 4 semanas (${r.days} días/semana).\nCada día verás tu sesión lista para empezar de un toque.`);
});
$('#btn-freestyle')?.addEventListener('click', ()=>{
  document.body.classList.add('free-open');   // el cliente del coach ve el configurador solo cuando lo pide
  revealAI(false); regenPlan();
  ($('#ai-card') || $('#group-chips'))?.scrollIntoView({behavior: settings.reduceMotion ? 'auto' : 'smooth', block:'start'});
});
$('#btn-see-today')?.addEventListener('click', ()=>{ $('.guided-card')?.scrollIntoView({ behavior: settings.reduceMotion ? 'auto' : 'smooth', block: 'start' }); });

// ======================================================
// Feedback post-sesión (Escala Likert 1-5)
// ======================================================
let feelThen = null;
const FEEL_LABELS = {1:'Muy fácil', 2:'Fácil', 3:'Perfecto', 4:'Dura', 5:'Extenuante'};
function showSessionFeel(focus, goal, then){
  const box=$('#feel-modal');
  if(!box){ then && then(); return; }
  feelThen = then;
  const sc=$('#feel-scale');
  if(!sc.dataset.built){
    for(let i=1;i<=5;i++){
      const b=document.createElement('button');
      b.className='feel-btn feel-'+i;
      b.innerHTML=`<b>${i}</b><span>${FEEL_LABELS[i]}</span>`;
      b.onclick=()=>submitFeel(i);
      sc.appendChild(b);
    }
    sc.dataset.built='1';
  }
  box.dataset.focus = focus; box.dataset.goal = goal;
  box.classList.remove('hidden');
}
function submitFeel(rpe){
  const box=$('#feel-modal');
  store.saveSessionFeedback({ focus:box.dataset.focus, goal:box.dataset.goal, rpe });
  attachSessionFeel(rpe);
  box.classList.add('hidden');
  const cb=feelThen; feelThen=null; if(cb) cb();
}
$('#feel-skip')?.addEventListener('click', ()=>{ $('#feel-modal').classList.add('hidden'); const cb=feelThen; feelThen=null; if(cb) cb(); });

// ======================================================
// IA conversacional: texto libre → params → generador
// ======================================================
const EQ_WORD_TO_ID = { 'peso corporal':'bodyweight','mancuernas':'dumbbells','kettlebell':'kettlebell','bandas':'bands','barra':'barbell','banca':'bench','dominadas':'pullup_bar' };
function applyParsed(p){
  // Equipo: mapea las palabras del JSON a los ids de la app y refresca los chips
  if(Array.isArray(p.equipo) && p.equipo.length){
    const ids=new Set(['bodyweight']);
    p.equipo.forEach(w=>{ const id=EQ_WORD_TO_ID[String(w).toLowerCase()]; if(id) ids.add(id); });
    equipDetail=ids; selectedEquip=capsFromDetail(equipDetail); renderEquip(); renderProfileEquip();
  }
  // Foco/zona (grupo) que devuelve la IA → cambia el grupo muscular del día
  if(p.grupo && GROUPS[p.grupo]){ currentGroup=p.grupo; renderGroups(); }
  if(p.objetivo){ currentGoal=resolveGoalId(p.objetivo); renderGoals(); }
  if(p.tiempo_minutos){ // ajusta al chip más cercano (30/45/60)
    sessionMinutes=nearestMinutes(p.tiempo_minutos);
    renderTimeChips();
  }
  if(p.nivel){ settings.level=p.nivel; persistSettings(); const sl=$('#sel-level'); if(sl) sl.value=p.nivel; }
  currentInjuries = Array.isArray(p.lesiones) ? p.lesiones : [];
  regenPlan();   // reconstruye la vista previa de la rutina con los nuevos parámetros

  // FIX 3 · Si hay perfil, la IA SOBREESCRIBE la sesión de hoy en localStorage,
  // refresca el dashboard (DOM) y deja el botón START vinculado a la nueva rutina.
  if(hasProfile()){
    const key = store.dateKey(new Date());
    store.savePlan(key, { focus:currentGroup, goal:currentGoal, minutes:sessionMinutes, intensity:'medio', note:'Ajuste IA', auto:true });  // localStorage
    syncProgress();               // los planes se sincronizan si hay sesión en la nube
    renderTodayDashboard();       // DOM: resumen y START reflejan la sesión modificada
  }
}
async function runAI(){
  const inp=$('#ai-input'); if(!inp) return;
  const text=inp.value.trim(); if(!text){ inp.focus(); return; }
  $('#ai-msg').textContent='Interpretando…';
  let p; try{ p = await api.parseUserRequest(text); }
  catch{ $('#ai-msg').textContent='No se pudo interpretar la petición.'; return; }
  applyParsed(p);
  const src = p._source==='gemini' ? 'Gemini' : 'Intérprete local';
  $('#ai-msg').textContent = `${src}: ${goalName(getGoal(p.objetivo))} · ${sessionMinutes} min${(p.lesiones&&p.lesiones.length)?' · cuidando '+p.lesiones.join(', '):''}. Rutina actualizada ↓`;
}
$('#ai-go')?.addEventListener('click', runAI);
$('#ai-input')?.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); runAI(); } });

// ======================================================
// Copia de seguridad (export / import) — item 5
// ======================================================
$('#btn-export')?.addEventListener('click', ()=>{ store.exportUserData(); $('#backup-msg').textContent='Descargado grego_backup.json'; });
$('#btn-import')?.addEventListener('click', ()=> $('#import-file')?.click());
$('#import-file')?.addEventListener('change', e=>{
  const f=e.target.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=()=>{
    const res=store.importUserData(r.result);
    if(res.ok){
      settings=store.loadSettings(); applySettingsToUI();
      profileData=store.loadProfile()||profileData; if(profileData) applyProfileDefaults(profileData);
      updateTabsAccess(); renderHistory(); renderToday();
      $('#backup-msg').textContent='Datos restaurados en este navegador.';
    }else{ $('#backup-msg').textContent=''+res.error; }
  };
  r.readAsText(f); e.target.value='';
});

// ======================================================
// Init
// ======================================================
renderEquip();
renderGroups();
renderGoals();
renderTimeChips();
renderFinisherChips();
regenPlan();
applyMirror();
initAccount();            // detecta backend/sesión, carga perfil y progreso

// Abre la vista indicada en el enlace (p. ej. index.html#perfil)
const openHashView = ()=>{ const v = (location.hash || '').slice(1); if(v) document.querySelector(`.tab[data-view="${CSS.escape(v)}"]:not([hidden])`)?.click(); };
setTimeout(openHashView, 600);
window.addEventListener('hashchange', openHashView);

// Registro del Service Worker (PWA / offline). Aquí y no en un <script> en línea: la CSP lo prohíbe.
if('serviceWorker' in navigator){
  const reg = () => navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW no registrado:', err));
  if(document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
}
