# Lanzamiento con tu primer cliente

Guía corta para arrancar esta semana sin sorpresas. Marca cada punto.

## 1. Antes de crear al cliente (una sola vez, 15 min)

- [ ] **Publica las reglas de Firestore:** Firebase Console → Firestore Database → Reglas →
      pega `firebase/firestore.rules` → Publicar. Sin esto no se guardan hábitos, feedback ni propuestas.
- [ ] **Tu cuenta es coach:** Firestore → `users` → tu documento → `role: "coach"`.
- [ ] **Correos en español:** Authentication → Templates → idioma *Español*, nombre del remitente
      «Grego Personal Coach». Es el correo de «¿Olvidaste tu contraseña?».
- [ ] **Dominio autorizado:** Authentication → Settings → Authorized domains incluye `bio-coach.vercel.app`
      (y tu dominio propio si lo conectas).
- [x] **Contacto de la portada:** `js/config.js · contact.whatsapp` ya tiene tu WhatsApp; «Quiero empezar» abre el
      chat con un mensaje listo. Para cambiarlo (o usar correo: `contact.email`), edita ese archivo.
- [x] **Agenda de consultas:** `js/config.js · booking` tiene tu enlace de Google Calendar; el cliente lo ve en
      Perfil → Mi cuenta → «Agendar una consulta».
- [ ] Abre la app y el panel **una vez en tu móvil** después del despliegue (recarga dos veces):
      así se actualiza la versión guardada y desaparece el enlace roto anterior.

## 2. Ensayo con una cuenta de prueba (20 min)

Crea un cliente ficticio (p. ej. con un email tuyo secundario) y haz el recorrido completo en el móvil:

1. Panel → **Añadir cliente** → nombre, email y contraseña temporal.
2. En el móvil: `bio-coach.vercel.app` → **Acceso de clientes** → entra.
   Debe llevarte directo al **cuestionario** (10 pasos).
3. En el panel: **Expediente** → **Programa** (revisa y guarda) → **Programación** →
   ajusta la propuesta → **Aprobar y publicar**.
4. En el móvil: **Entrenar** muestra la próxima sesión; **Calendario** muestra el bloque.
   Para probar una sesión hoy, publica una «Sesión suelta» con la fecha de hoy.
5. Empieza la sesión y **permite la cámara**. Comprueba en tu espacio real que la cámara ve el cuerpo
   entero (1,5-2,5 m) y que la voz se oye.
6. Registra un día en la pestaña **Hábitos**; en el panel, **Hábitos** → toca el día → envía un feedback;
   en el móvil debe aparecer y quedar como «Visto».
7. Borra el cliente de prueba cuando termines (Firestore → `users` y `clients_dossier`).

## 3. El día de la entrevista con el cliente

- [ ] Créale la cuenta **delante de él** y dale email y contraseña temporal.
- [ ] Que entre en su móvil y **añada la app a la pantalla de inicio** (Chrome: menú ⋮ → *Añadir a pantalla
      de inicio*; iPhone/Safari: Compartir → *Añadir a pantalla de inicio*).
- [ ] Que pulse **Perfil → Mi cuenta → Cambiar mi contraseña** para elegir la suya.
- [ ] Rellenad juntos el cuestionario (o hazlo tú en **Editar cuestionario** mientras habláis).
- [ ] Haz la **Valoración** (PAR-Q+, medidas, pruebas) y guarda la **Nutrición** si aplica.
- [ ] Revisa la propuesta, apruébala y enséñale dónde verá cada sesión.
- [ ] Explícale en un minuto: *«Entrenar» = lo de hoy; «Hábitos» = registrar el día (mis mensajes te
      llegan ahí, con un punto naranja); «Guía» = consejos de nutrición, descanso y mentalidad.*

## 4. Rutina semanal del coach (10 min por cliente)

- Panel → pantalla **Seguimiento**: atiende primero a quien tenga «revisar».
- En **Hábitos**: lee los «puntos para tu feedback», toca los días clave y envía **un resumen semanal**
  (lo que va bien + un ajuste concreto).
- Si el cliente cambia de horario, equipo o tiene una molestia: ajusta **Programa** y genera una nueva
  propuesta.

## Recomendaciones para las próximas semanas

1. **Dominio propio** (p. ej. `app.gregocoach.com`) en Vercel: transmite confianza y es fácil de recordar.
2. **Copia de seguridad semanal** de Firestore (Console → Firestore → *Import/Export*, o una exportación
   programada) en cuanto tengas varios clientes.
3. **Avisos al cliente** (correo o WhatsApp) cuando publiques programación o feedback: hoy el cliente
   lo ve al abrir la app. Es la mejora que más ayudará a la constancia.
4. **Privacidad:** el aviso está en `/privacidad` y el cliente lo acepta en el cuestionario. Revísalo con
   la normativa de protección de datos de tu país y cumple lo prometido: responder solicitudes en
   10 días hábiles y borrar los datos 12 meses después de terminar.
5. **Prueba la cámara en el iPhone** del cliente si lo usa: Safari pide permiso cada vez y algunos modelos
   antiguos van más lentos; sin cámara se puede entrenar igual con los botones + y −.
6. **Revisa la primera semana con él** (videollamada de 10 min): qué le costó entender, y ajusta textos
   o el volumen del plan.
7. El **modo demostración** (`/trainer_dashboard?demo=1`) sirve para enseñar la app a futuros clientes
   sin mostrar datos reales.
