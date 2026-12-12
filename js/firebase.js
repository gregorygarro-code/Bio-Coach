// Inicialización perezosa de Firebase (Auth + Firestore) vía CDN modular v10.
// Solo carga el SDK cuando FIREBASE_ENABLED === true y se solicita.
import { FIREBASE_CONFIG, FIREBASE_ENABLED as CONFIG_ENABLED } from './firebase-config.js?v=103';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';
let _mods = null, _loading = null;

// Modo demostración: ?demo=1 activa un Firebase simulado con un caso de ejemplo (js/demo.js);
// ?demo=0 lo apaga. Se recuerda en esta pestaña para poder navegar entre la app y el panel.
export const DEMO_MODE = (() => {
  try{
    const q = new URLSearchParams(location.search);
    if(q.get('demo') === '0'){ ['gp_demo', 'gp_demo_fs', 'gp_demo_user'].forEach(k => sessionStorage.removeItem(k)); return false; }
    if(q.has('demo')) sessionStorage.setItem('gp_demo', '1');
    return sessionStorage.getItem('gp_demo') === '1';
  }catch{ return false; }
})();
export const FIREBASE_ENABLED = CONFIG_ENABLED || DEMO_MODE;

// Devuelve { app, auth, db, ...funciones de auth y firestore } o lanza si está deshabilitado.
export async function fb(){
  if(DEMO_MODE){ const d = await import('./demo.js?v=103'); return d.demoFb(); }
  if(!FIREBASE_ENABLED) throw new Error('Firebase deshabilitado (configura js/firebase-config.js)');
  if(_mods) return _mods;
  if(_loading) return _loading;
  _loading = (async ()=>{
    const [appM, authM, fsM] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-auth.js`),
      import(`${SDK}/firebase-firestore.js`),
    ]);
    const app  = appM.initializeApp(FIREBASE_CONFIG);
    const auth = authM.getAuth(app);
    const db   = fsM.getFirestore(app);
    _mods = { app, auth, db, CONFIG: FIREBASE_CONFIG, ...appM, ...authM, ...fsM };
    return _mods;
  })();
  return _loading;
}

// Espera a saber si hay sesión y devuelve el user (o null).
export async function currentUser(){
  const m = await fb();
  return new Promise(res=>{
    const off = m.onAuthStateChanged(m.auth, u=>{ off(); res(u||null); });
  });
}

// Lee users/{uid} → perfil con rol.
export async function getProfile(uid){
  const m = await fb();
  const snap = await m.getDoc(m.doc(m.db, 'users', uid));
  return snap.exists() ? snap.data() : null;
}
