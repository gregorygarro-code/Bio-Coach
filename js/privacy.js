// ===== Versión vigente del aviso de privacidad (privacidad.html) =====
// El cliente la acepta al completar el cuestionario (js/onboarding.js) y, cuando cambia algo importante, la app le
// pide aceptarla de nuevo. Se guarda en clients_dossier/{id}: privacyVersion + privacyAcceptedAt (el cliente escribe
// su expediente salvo coachProfile: sin cambios en las reglas). Para publicar un cambio importante: actualiza
// privacidad.html, sube PRIVACY_VERSION y resume aquí lo que cambia.
export const PRIVACY_VERSION = '2026-12-15';
export const PRIVACY_LABEL = '15 de diciembre de 2026';
export const PRIVACY_CHANGES = [
  'Las medidas de técnica de cada serie con la cámara (recorrido, tiempo de subida y de bajada, velocidad y avisos de técnica). El vídeo sigue sin grabarse ni salir de tu equipo.',
  'El resumen de cada sesión guiada: series hechas frente a las programadas y el esfuerzo que marcas al terminar.',
  'Tu check-in semanal: motivación, confianza, satisfacción y lo que te costó.',
  'Tus planes «si… entonces» y tu porqué, si los escribes.',
  'La presión arterial de pie, si tu coach la mide en la valoración.',
];
export const PRIVACY_WHY = 'Con eso tu coach ve si sigues el plan y te acompaña mejor. Solo tu coach ve tus datos; no los vendemos ni los usamos para publicidad.';

// ¿Hay que pedirle que acepte la versión vigente? Solo a quien ya aceptó una anterior o ya completó el cuestionario
// (quien aún no lo ha completado la acepta al terminarlo).
export function needsPrivacy(d = {}){
  if(!d) return false;
  const started = !!d.privacyAcceptedAt || d.intakeStatus === 'completo';
  return started && d.privacyVersion !== PRIVACY_VERSION;
}
export const acceptance = () => ({ privacyVersion: PRIVACY_VERSION, privacyAcceptedAt: Date.now() });
