// ===== Configuración de backend =====
// Supabase retirado: la app usa Firebase (Auth + Firestore). Ver js/firebase-config.js.
// Se deja vacío para desactivar por completo la capa Supabase/api antigua.
window.APP_CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  // Contacto para quien aún no es cliente (botón «Quiero empezar» de la portada). Vacío = el botón lleva a la sección
  // final con la indicación de escribir por el medio habitual. whatsapp: número con prefijo de país, solo dígitos.
  contact: { whatsapp: '50672541784', email: '', message: 'Hola, quiero empezar con Grego Personal Coach.' },
  // Agenda del coach (Google Calendar, citas): «Agendar una consulta» en Perfil → Mi cuenta del cliente. Vacío = no se muestra.
  booking: 'https://calendar.app.google/b42mMgxeVKxJovst9',
};
