# Seguridad

## Cómo informar de un problema
Escribe al propietario del proyecto (no abras una incidencia pública) con los pasos para reproducirlo.

## Medidas aplicadas

**Cabeceras HTTP (vercel.json, todas las rutas)**
- `Content-Security-Policy`: solo se ejecuta código propio y de los CDN necesarios con versión fija
  (Firebase en `www.gstatic.com`, MediaPipe en `cdn.jsdelivr.net`, `apis.google.com` para Firebase Auth);
  sin scripts en línea, sin `eval` (solo `wasm-unsafe-eval` para el WebAssembly de MediaPipe), sin `<object>`,
  `base-uri` y `form-action` propios y `frame-ancestors 'none'` (no se puede incrustar: evita clickjacking).
  Conexiones solo a la propia web, `*.googleapis.com` (Firestore, Auth, modelo de MediaPipe) y los CDN.
- `Strict-Transport-Security` (2 años, subdominios): siempre HTTPS.
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
- `Permissions-Policy`: cámara solo para la propia web; micrófono, ubicación, pagos, USB, etc. desactivados.
- `Cross-Origin-Opener-Policy: same-origin`: aísla la ventana de otras webs.

**Datos y acceso (Firestore)**
- Las reglas (`firebase/firestore.rules`) son la frontera de seguridad: cada cliente solo lee y escribe lo suyo;
  el coach (rol asignado a mano en la consola, nunca desde la app) ve a sus clientes.
- El alta solo puede crear rol `client`, con su propio uid y los campos previstos; el cliente no puede cambiarse
  el rol ni tocar el programa del coach, las propuestas, las valoraciones ni los saltos.
- La configuración web de Firebase (`js/firebase-config.js`) es pública por diseño de Firebase; no es un secreto.

**Código**
- Todo texto de usuario o de Firestore se escapa antes de insertarlo como HTML (`esc`/`escHTML`).
- Sin dependencias npm en la web (nada que auditar en `node_modules` del lado del cliente); los CDN con versión
  exacta. Los módulos dinámicos (`import()`) no admiten SRI: la CSP limita de dónde pueden venir.
- La cámara y el vídeo se procesan en el navegador; no se graban ni se suben.
- No se publican en la web los archivos de desarrollo (`.vercelignore`: herramientas, motor de vídeo, reglas,
  documentación interna, investigación).

**Motor de vídeo (`backend/video-engine`)**
- Escucha solo en 127.0.0.1; para exponerlo exige `ENGINE_TOKEN` (comparación en tiempo constante).
- Entrada validada contra el catálogo (los ids nunca son rutas); los archivos servidos no salen de sus carpetas;
  cuerpo de petición máximo 4 KB. En Docker corre sin root.

## Pendiente del propietario (necesita sus credenciales)
1. **Publicar las reglas** de Firestore tras cada cambio: `firebase deploy --only firestore:rules`.
2. **Restringir la API key de Firebase** en Google Cloud Console → Credenciales: referentes HTTP
   `https://bio-coach.vercel.app/*` (y el dominio propio si lo hay) y solo las APIs usadas
   (Identity Toolkit, Token Service, Firestore).
3. **Activar App Check** (reCAPTCHA Enterprise) en Firebase para que solo la web pueda usar el proyecto.
4. **Verificación en dos pasos** en las cuentas con acceso a Firebase, Vercel y GitHub.
5. En Firebase Auth: activar la protección de enumeración de correos y limitar la creación de cuentas si no se
   usa el alta libre.
6. Si se activa la IA de Gemini (`js/api.js`), usar una clave restringida por referente y por API: queda
   visible en el navegador.

## Revisión periódica
- Tras añadir un CDN o servicio nuevo: añadirlo a la CSP y probar (la consola del navegador muestra
  «Refused to …» si falta algo).
- Revisar las reglas de Firestore cuando se añada una colección: por defecto todo lo no listado se deniega.
