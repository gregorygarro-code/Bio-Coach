// ===== Service Worker · Grego Personal Coach (PWA offline) =====
// Cachea los estáticos locales (HTML, CSS, JS, JSON de ejercicios, iconos) para
// funcionar sin conexión y sin servidor. Los recursos externos (MediaPipe, fuentes,
// Supabase) se cachean bajo demanda tras el primer uso.
const V = 'v82';
const CACHE = 'fitcoach-' + V;

// Estáticos locales a precachear. Las rutas con ?v= deben coincidir con index.html.
const ASSETS = [
  './',
  'manifest.json',
  'icon.svg',
  'favicon.svg',
  'apple-touch-icon.png',
  'icon-192.png',
  'og-image.svg',
  'brand/logo/grego-horizontal-corto-color.svg?v=82',
  'css/styles.css?v=82',
  'js/app.js?v=82',
  'js/exercises.js?v=82',
  'js/biomech.js?v=82',
  'js/generator.js?v=82',
  'js/demos.js?v=82',
  'js/pose.js?v=82',
  'js/utils.js?v=82',
  'js/menu.js?v=82',
  'js/meals.js?v=82',
  'js/arcade.js?v=82',
  'js/audio.js?v=82',
  'js/storage.js?v=82',
  'js/api.js?v=82',
  'js/config.js?v=82',
  'data/exercises.json?v=82',
  'media/3d/index.json?v=82',   // los vídeos 3D se cachean al verlos (app.js los pide enteros)
];

self.addEventListener('install', e=>{
  e.waitUntil(
    caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())
  );
});

self.addEventListener('activate', e=>{
  e.waitUntil(
    caches.keys().then(keys=>Promise.all(
      keys.filter(k=>k.startsWith('fitcoach-') && k!==CACHE).map(k=>caches.delete(k))
    )).then(()=>self.clients.claim())
  );
});

// Una respuesta que llegó tras una redirección no se puede entregar a una navegación
// (Chrome la convierte en error de red: era el «link roto» entre el panel y la app).
function clean(res){
  if(!res || !res.redirected) return res;
  return res.blob().then(body => new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers }));
}

self.addEventListener('fetch', e=>{
  const req = e.request;
  if(req.method!=='GET') return;                 // no interceptamos POST
  const url = new URL(req.url);

  // Páginas (navegación): red primero para ver siempre la última versión; caché solo sin conexión.
  if(req.mode === 'navigate'){
    e.respondWith(
      fetch(req).then(clean).catch(()=>caches.match('./').then(clean))
    );
    return;
  }

  // Estáticos locales: caché primero, con actualización en segundo plano.
  if(url.origin === self.location.origin){
    e.respondWith(
      caches.match(req).then(hit=>{
        const net = fetch(req).then(res=>{
          if(res && res.ok && !res.redirected){ const copy=res.clone(); caches.open(CACHE).then(c=>c.put(req, copy)); }
          return res;
        }).catch(()=>hit);
        return hit ? clean(hit) : net;
      })
    );
    return;
  }

  // Externo (MediaPipe/fuentes/CDN): network-first con respaldo en caché.
  e.respondWith(
    fetch(req).then(res=>{
      if(res && res.ok && (res.type==='basic' || res.type==='cors')){
        const copy=res.clone(); caches.open(CACHE).then(c=>c.put(req, copy));
      }
      return res;
    }).catch(()=>caches.match(req))
  );
});
