// Cuestionario del cliente por pasos → clients_dossier/{uid}.intake
// Se guarda en cada paso (se puede retomar) y al final se marca como completo.
import { FIREBASE_ENABLED, fb } from './firebase.js?v=107';
import { INTAKE, sectionHTML, bind, readSection, refreshVisibility, missing, legacyMirror, fromLegacy } from './intake.js?v=107';
import { acceptance } from './privacy.js?v=107';

const $ = s => document.querySelector(s);
let M = null, mode = 'login', uid = null;
let intake = {}, step = 0, maxSeen = 0, status = 'en_progreso';
// Cambios para revisión: si el cuestionario ya estaba completo, la versión anterior queda como «lo que el coach ya
// revisó» (intakeReviewed) para que su panel le muestre qué cambió; lo que el cliente guarda, él ya lo vio.
let initial = null, needBaseline = false, wasComplete = false;

async function boot(){
  if(!FIREBASE_ENABLED){ $('#ob-disabled').hidden = false; return; }
  M = await fb();
  M.onAuthStateChanged(M.auth, async user => {
    if(!user){ $('#ob-auth').hidden = false; $('#ob-wizard').hidden = true; return; }
    uid = user.uid;
    // El coach no rellena el cuestionario de cliente: a su panel
    try{ const u = await M.getDoc(M.doc(M.db, 'users', uid)); if(u.exists() && ['coach', 'admin'].includes(u.data().role)){ location.replace('/trainer_dashboard'); return; } }catch{}
    $('#ob-auth').hidden = true; $('#ob-wizard').hidden = false;
    $('#ob-who').textContent = user.email || '';
    try{
      const snap = await M.getDoc(M.doc(M.db, 'clients_dossier', uid));
      const d = snap.exists() ? snap.data() : {};
      intake = d.intake || fromLegacy(d);
      status = d.intakeStatus || 'en_progreso';
      initial = JSON.parse(JSON.stringify(intake));
      wasComplete = status === 'completo';
      needBaseline = wasComplete && !d.intakeReviewed;
      maxSeen = status === 'completo' ? INTAKE.length - 1 : Math.min(INTAKE.length - 1, d.intakeStep || 0);
      step = status === 'completo' ? 0 : maxSeen;
    }catch{ intake = {}; }
    if(status === 'completo'){ $('#ob-done').hidden = false; $('#ob-card').hidden = true; }
    render();
  });
}

function render(){
  const sec = INTAKE[step];
  $('#ob-step-lbl').textContent = `Paso ${step + 1} de ${INTAKE.length} · ${sec.title}`;
  $('#ob-bar').style.width = `${Math.round((step + 1) / INTAKE.length * 100)}%`;
  $('#ob-dots').innerHTML = INTAKE.map((s, i) => `<button type="button" class="iq-dot${i === step ? ' on' : ''}${i <= maxSeen ? ' seen' : ''}" data-i="${i}" ${i <= maxSeen ? '' : 'disabled'} title="${s.title}">${i + 1}</button>`).join('');
  $('#ob-sec-title').textContent = sec.title;
  $('#ob-sec').innerHTML = sectionHTML(sec, intake);
  $('#ob-prev').hidden = step === 0;
  $('#ob-next').textContent = step === INTAKE.length - 1 ? 'Enviar a mi coach' : 'Guardar y seguir';
  $('#ob-msg').textContent = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function collect(){
  const sec = INTAKE[step];
  intake = { ...intake, [sec.id]: readSection(sec, $('#ob-sec')) };
  return sec;
}

async function save(extra = {}){
  const ref = M.doc(M.db, 'clients_dossier', uid);
  const data = { uid, intake, intakeStatus: status, intakeStep: maxSeen, intakeUpdatedAt: Date.now(), intakeClientSeen: intake, ...legacyMirror(intake), ...extra };
  if(wasComplete && JSON.stringify(initial) !== JSON.stringify(intake)){
    data.intakeClientChangedAt = Date.now();
    if(needBaseline) data.intakeReviewed = initial;
  }
  await M.setDoc(ref, data, { mergeFields: Object.keys(data) });   // reemplaza estos campos, conserva el resto (programa del coach)
  if(data.intakeReviewed) needBaseline = false;
}

bind($('#ob-sec'), () => { collect(); refreshVisibility($('#ob-sec'), intake); });

$('#ob-dots').addEventListener('click', async e => {
  const b = e.target.closest('.iq-dot'); if(!b || b.disabled) return;
  collect(); step = +b.dataset.i; render();
});
$('#ob-prev').onclick = () => { collect(); step = Math.max(0, step - 1); render(); };
// Salir a mitad: guarda lo escrito (sin validar) y vuelve a la app
$('#ob-exit').onclick = async () => {
  if(uid && status !== 'completo'){ collect(); $('#ob-msg').textContent = 'Guardando…'; try{ await save(); }catch{} }
  location.href = '/#entrenar';
};
$('#ob-next').onclick = async () => {
  const sec = collect();
  const miss = missing(sec, intake[sec.id], intake);
  if(miss.length){ $('#ob-msg').textContent = 'Falta responder: ' + miss.join(', '); return; }
  const last = step === INTAKE.length - 1;
  if(!last){ step++; maxSeen = Math.max(maxSeen, step); }
  $('#ob-msg').textContent = 'Guardando…';
  try{
    if(last){
      status = 'completo';
      await save({ intakeCompletedAt: Date.now(), ...acceptance() });   // acepta la versión vigente del aviso de privacidad
      $('#ob-done').hidden = false; $('#ob-card').hidden = true;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    await save();
    render();
  }catch(err){ $('#ob-msg').textContent = err.message; if(!last) step--; }
};
$('#ob-review').onclick = () => { $('#ob-done').hidden = true; $('#ob-card').hidden = false; step = 0; render(); };

// ---- Acceso ----
$('#ob-toggle').onclick = () => {
  mode = mode === 'register' ? 'login' : 'register';
  $('#ob-auth-title').textContent = mode === 'register' ? 'Crear cuenta de cliente' : 'Iniciar sesión';
  $('#ob-submit').textContent = mode === 'register' ? 'Crear cuenta' : 'Entrar';
  $('#ob-toggle').textContent = mode === 'register' ? '¿Ya tienes cuenta? Iniciar sesión' : '¿No tienes cuenta? Crear una';
  $('#ob-name-row').hidden = mode === 'login';
};
$('#ob-submit').onclick = async () => {
  const email = $('#ob-email').value.trim(), pass = $('#ob-pass').value;
  const msg = $('#ob-auth-msg'); msg.textContent = 'Procesando…';
  try{
    if(mode === 'register'){
      const cred = await M.createUserWithEmailAndPassword(M.auth, email, pass);
      await M.setDoc(M.doc(M.db, 'users', cred.user.uid), {
        uid: cred.user.uid, email, name: $('#ob-name').value.trim(), role: 'client', isApproved: true, createdAt: Date.now(),
      });
    }else{
      await M.signInWithEmailAndPassword(M.auth, email, pass);
    }
    msg.textContent = '';
  }catch(err){ msg.textContent = err.code === 'auth/invalid-credential' ? 'Email o contraseña incorrectos.' : err.message; }
};
$('#ob-logout').onclick = () => M.signOut(M.auth);
$('#ob-forgot').onclick = async () => {
  const email = $('#ob-email').value.trim(), msg = $('#ob-auth-msg');
  if(!email){ msg.textContent = 'Escribe tu email y vuelve a pulsar.'; return; }
  try{ await M.sendPasswordResetEmail(M.auth, email); msg.textContent = `Te enviamos un correo a ${email} para elegir una contraseña nueva.`; }
  catch{ msg.textContent = 'No pudimos enviar el correo. Revisa el email o pídele ayuda a tu coach.'; }
};

boot();
