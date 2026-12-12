// ===== Check-in semanal de motivación (módulo puro: datos, alertas, mensaje sugerido y la curva como SVG en texto) =====
// Una vez por semana (30 s): motivación, confianza y satisfacción con el progreso (1-10) y dos preguntas abiertas.
// Se guarda en clients_dossier/{cliente}.checkins = { 'lunes YYYY-MM-DD': { mot, conf, sat, hard, good, at } }
// (el cliente ya puede escribir su expediente salvo coachProfile: sin cambios en las reglas).
// Con eso se dibuja la curva de motivación sobre las fases del bloque y el panel avisa al coach con un mensaje
// sugerido según cómo quiere el cliente que le acompañe. El mensaje nunca se envía solo: el coach lo edita.
import { adherence, mondayOf } from './adherence.js?v=105';
import { weekOf, programStart } from './journey.js?v=105';

export const CHECKIN = [
  { k: 'mot',  label: 'Motivación',   q: '¿Cuántas ganas tienes de entrenar?',                           lo: 'Ninguna', hi: 'Muchísimas' },
  { k: 'conf', label: 'Confianza',    q: '¿Qué tan seguro estás de cumplir tu plan la próxima semana?', lo: 'Nada',    hi: 'Totalmente' },
  { k: 'sat',  label: 'Satisfacción', q: '¿Qué tan satisfecho estás con tu progreso?',                  lo: 'Nada',    hi: 'Totalmente' },
];
// Paleta categórica validada (3 series, todos los pares: CVD ΔE ≥ 12,6). Contraste < 3:1 en naranja y aguamarina:
// por eso la leyenda lleva el nombre y el valor en texto y el panel tiene la tabla.
export const SERIES_COLOR = { mot: '#257de0', conf: '#f47230', sat: '#00b894' };

const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return keyOf(d); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const valid = c => c && CHECKIN.every(f => +c[f.k] >= 1 && +c[f.k] <= 10);
export const weekKey = today => mondayOf(today);
const dayLbl = k => parse(k).toLocaleDateString('es', { day: 'numeric', month: 'short' });

// ¿Qué semana toca preguntar? La actual desde el jueves; de lunes a miércoles, la pasada si quedó sin hacer.
// Solo si el programa ya empezó (start: inicio del programa).
export function dueWeek(checkins = {}, today, start = null){
  if(!start || start > today) return null;
  const mon = mondayOf(today), dow = (parse(today).getDay() + 6) % 7, prev = addDays(mon, -7);
  if(checkins[mon]) return null;
  if(dow >= 3) return mon;
  if(!checkins[prev] && start <= addDays(prev, 6)) return prev;
  return null;
}

// Normaliza lo que envía el cliente
export function makeEntry(v = {}){
  const e = { at: Date.now() };
  for(const f of CHECKIN){ const n = Math.round(+v[f.k]); if(!(n >= 1 && n <= 10)) return null; e[f.k] = n; }
  e.hard = String(v.hard || '').trim().slice(0, 400);
  e.good = String(v.good || '').trim().slice(0, 400);
  return e;
}

// Una fila por semana (las últimas `weeks`): check-in, semana del programa, fase y adherencia de esa semana
export function checkinRows({ checkins = {}, plans = [], habits = {}, today, weeks = 12, cp = {} } = {}){
  const start = programStart({ cp, plans });
  const cur = mondayOf(today), rows = [];
  for(let i = weeks - 1; i >= 0; i--){
    const mon = addDays(cur, -7 * i), sun = addDays(mon, 6), c = valid(checkins[mon]) ? checkins[mon] : null;
    const wk = plans.filter(p => p && p.date >= mon && p.date <= sun);
    const A = wk.length ? adherence({ habits, plans, days: 7, end: sun, now: today }) : null;
    rows.push({ week: mon, n: weekOf(start, mon), phase: (wk.find(p => p.phase) || {}).phase || null, test: wk.some(p => p.test),
      mot: c ? +c.mot : null, conf: c ? +c.conf : null, sat: c ? +c.sat : null, hard: c ? c.hard || '' : '', good: c ? c.good || '' : '',
      adh: A && A.index != null ? A.index : null, done: A ? A.done : null, scheduled: A ? A.scheduled : null });
  }
  while(rows.length && rows[0].mot == null && rows[0].adh == null && !rows[0].phase) rows.shift();   // semanas previas al programa
  return rows;
}
const weekLbl = r => r.n ? `la semana ${r.n}` : `la semana del ${dayLbl(r.week)}`;

// Alertas para el coach a partir de los check-ins
export function checkinAlerts(checkins = {}, today){
  const keys = Object.keys(checkins).filter(k => k <= today && valid(checkins[k])).sort();
  if(!keys.length) return [];
  const mon = mondayOf(today), lastK = keys[keys.length - 1], last = checkins[lastK], prev = keys.length > 1 ? checkins[keys[keys.length - 2]] : null;
  const recent = lastK >= addDays(mon, -7), out = [];
  if(recent){
    if(prev && prev.mot - last.mot >= 3) out.push({ id: 'caida', text: `La motivación bajó ${prev.mot - last.mot} puntos (de ${prev.mot} a ${last.mot}).` });
    else if(last.mot <= 4) out.push({ id: 'caida', text: `Motivación baja: ${last.mot}/10.` });
    if(last.conf <= 4) out.push({ id: 'confianza', text: `Poca confianza en cumplir el plan: ${last.conf}/10.` });
    if(last.sat <= 4) out.push({ id: 'insatisfecho', text: `Poco satisfecho con su progreso: ${last.sat}/10.` });
    if(!out.length && last.mot >= 8 && last.sat >= 7) out.push({ id: 'bien', ok: true, text: `Buena semana: motivación ${last.mot}/10 y satisfacción ${last.sat}/10.` });
  }else out.push({ id: 'sin_checkin', text: `Lleva dos semanas o más sin hacer el check-in (el último, la semana del ${dayLbl(lastK)}).` });
  return out;
}

// Para el cliente: leer su curva («en la semana 4 también bajaste y luego subió»)
export function clientInsight(rows = []){
  const pts = rows.filter(r => r.mot != null);
  if(pts.length < 2) return null;
  const last = pts[pts.length - 1], prev = pts[pts.length - 2];
  if(last.mot <= prev.mot - 2){
    for(let i = pts.length - 3; i >= 1; i--){
      const a = pts[i - 1], b = pts[i];
      if(b.mot <= a.mot - 2){
        const after = pts.slice(i + 1, -1).find(x => x.mot >= b.mot + 2);
        if(after) return `Tu motivación bajó esta semana. En ${weekLbl(b)} también bajó (${b.mot}) y después subió a ${after.mot}: es parte del proceso.`;
      }
    }
    return 'Tu motivación bajó esta semana. Es normal que suba y baje: lo que cuenta es seguir con lo mínimo y contárselo a tu coach.';
  }
  if(last.mot >= prev.mot + 2) return `Tu motivación sube (de ${prev.mot} a ${last.mot}). Apunta qué hiciste distinto esta semana para repetirlo.`;
  return null;
}

// Mensaje sugerido para el coach (lo edita antes de enviarlo)
// alerts: de checkinAlerts + { id: 'falta' } (adherencia) + { id: 'animo' } (bienestar)
// style: coachStyle del cuestionario · setback: setbackReaction · hard: lo que le costó · A: adherencia · why: «por qué pasa» del mapa
const CORE = {
  falta:        d => `esta semana no salieron las sesiones programadas${d.A && d.A.scheduled ? ` (${d.A.done} de ${d.A.scheduled} en dos semanas)` : ''}.`,
  sin_checkin:  () => 'hace un par de semanas que no sé cómo vas.',
  caida:        () => 'vi en tu check-in que las ganas bajaron. Es normal: la motivación sube y baja, y no hace falta tenerla alta para entrenar.',
  animo:        () => 'vi que estos días tu ánimo o tu energía están bajos.',
  confianza:    () => 'me dices que no te ves seguro de cumplir el plan la próxima semana.',
  insatisfecho: () => 'me dices que no estás contento con tu progreso. Miremos también lo que sí está cambiando.',
  bien:         () => '¡qué buena semana! Con ganas y contento con tu progreso.',
};
const ORDER = ['falta', 'sin_checkin', 'caida', 'animo', 'confianza', 'insatisfecho', 'bien'];
export function suggestMessage({ alerts = [], name = '', style = [], setback = '', hard = '', A = null, why = '' } = {}){
  const ids = new Set(alerts.map(a => a.id));
  const main = ORDER.find(id => ids.has(id));
  if(!main) return '';
  const d = { A }, first = String(name || '').trim().split(/\s+/)[0];
  const out = [`${first ? first + ', ' : ''}${CORE[main](d)}`];
  const second = ORDER.filter(id => id !== main && ids.has(id) && id !== 'bien')[0];
  if(second && main !== 'bien') out.push(CORE[second](d).replace(/^./, c => c.toUpperCase()));
  if(hard && main !== 'bien') out.push(`Me cuentas que te costó: «${hard}».`);
  const S = new Set(style || []), good = main === 'bien';
  if(S.has('datos') && A && A.index != null) out.push(`Tus datos: ${A.index} % del plan en las últimas dos semanas${A.weeksActive ? ` y ${A.weeksActive} ${A.weeksActive === 1 ? 'semana seguida' : 'semanas seguidas'} entrenando` : ''}.`);
  if(S.has('explicaciones') && why && !good) out.push(`Por qué pasa: ${String(why).trim().split(/(?<=[.!?])\s+/)[0]}`);   // la primera frase basta en un mensaje
  if(S.has('positivo') && !good) out.push(A && A.weeksActive ? `Lo que ya llevas hecho cuenta: ${A.weeksActive} ${A.weeksActive === 1 ? 'semana' : 'semanas'} entrenando.` : 'Lo que ya llevas hecho cuenta, y mucho.');
  if(S.has('retos')) out.push(good ? 'Reto para esta semana: repite lo mismo y suma un poco de carga donde la técnica vaya sobrada.' : 'Te propongo un reto corto: completar las sesiones de esta semana, aunque sea en su versión corta.');
  if(S.has('directo') && !good) out.push('El objetivo de esta semana es claro: hacer las sesiones programadas, aunque sean cortas.');
  if(!good && ['dias', 'abandono'].includes(setback)) out.push('No hay nada que compensar: la próxima sesión es la importante.');
  out.push(good ? '¿Qué te funcionó para repetirlo?' : S.has('cercano') ? 'Cuéntame cómo estás y ajustamos lo que haga falta: ¿sesiones más cortas, otro día u otra cosa?'
    : '¿Qué te ayudaría esta semana: sesiones más cortas, cambiar el día u otra cosa?');
  return out.join(' ');
}

// ---- La curva (SVG en texto; el contenedor pone el ancho real para que el texto se lea a 12 px) ----
const PHASE_LBL = { descarga: 'descarga', afinar: 'puesta a punto', base: 'base' };
export function curveSVG(rows = [], { width = 360, height = 200 } = {}){
  if(!rows.length) return '';
  const W = Math.max(280, Math.round(width)), H = height, L = 26, R = 10, T = 18, B = 26;
  const pw = W - L - R, ph = H - T - B, n = rows.length, step = pw / n;
  const x = i => L + step * (i + 0.5), y = v => T + ph - (v - 1) / 9 * ph;
  const bands = rows.map((r, i) => (r.phase === 'descarga' || r.phase === 'afinar' || r.test)
    ? `<rect x="${(L + step * i).toFixed(1)}" y="${T}" width="${step.toFixed(1)}" height="${ph}" fill="#F2F2F0"/>
       <text x="${x(i).toFixed(1)}" y="${T - 6}" text-anchor="middle" font-size="10" fill="#6B6B68">${r.test ? 'pruebas' : PHASE_LBL[r.phase]}</text>` : '').join('');
  const grid = [1, 5, 10].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#E2E2DF" stroke-width="1"/>
    <text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#6B6B68">${v}</text>`).join('');
  const every = Math.ceil(n / Math.max(1, Math.floor(pw / 34)));   // etiquetas del eje x sin solaparse
  const xl = rows.map((r, i) => (i % every === 0 || i === n - 1) ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#6B6B68">${r.n ? 'S' + r.n : dayLbl(r.week)}</text>` : '').join('');
  const lines = CHECKIN.map(f => {
    const segs = []; let cur = [];
    rows.forEach((r, i) => { if(r[f.k] != null) cur.push([x(i), y(r[f.k])]); else if(cur.length){ segs.push(cur); cur = []; } });
    if(cur.length) segs.push(cur);
    const path = segs.filter(s => s.length > 1).map(s => `<path d="M${s.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L')}" fill="none" stroke="${SERIES_COLOR[f.k]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
    const dots = rows.map((r, i) => r[f.k] != null ? `<circle cx="${x(i).toFixed(1)}" cy="${y(r[f.k]).toFixed(1)}" r="4" fill="${SERIES_COLOR[f.k]}" stroke="#fff" stroke-width="2"/>` : '').join('');
    return path + dots;
  }).join('');
  const hits = rows.map((r, i) => {
    const v = r.mot != null ? CHECKIN.map(f => `${f.label} ${r[f.k]}`).join(' · ') : 'Sin check-in';
    const tip = [r.n ? `Semana ${r.n}` : `Semana del ${dayLbl(r.week)}`, r.test ? 'pruebas' : r.phase, r.adh != null ? `adherencia ${r.adh} % (${r.done} de ${r.scheduled})` : ''].filter(Boolean).join(' · ');
    return `<rect class="ci-hit" x="${(L + step * i).toFixed(1)}" y="${T}" width="${step.toFixed(1)}" height="${ph}" tabindex="0" data-v="${esc(v)}" data-tip="${esc(tip)}"><title>${esc(tip + ': ' + v)}</title></rect>`;
  }).join('');
  const lastPt = rows.filter(r => r.mot != null).pop();
  const label = `Curva de motivación de ${n} semanas` + (lastPt ? `; la última: ${CHECKIN.map(f => `${f.label.toLowerCase()} ${lastPt[f.k]}`).join(', ')}` : '');
  return `<svg class="ci-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}">${bands}${grid}${xl}${lines}${hits}</svg>`;
}
// Leyenda con nombre y último valor en texto (la identidad nunca depende solo del color)
export function legendHTML(rows = []){
  const last = rows.filter(r => r.mot != null).pop();
  return `<div class="ci-legend">${CHECKIN.map(f => `<span><i style="background:${SERIES_COLOR[f.k]}"></i>${f.label}${last ? ` <b>${last[f.k]}</b>` : ''}</span>`).join('')}</div>`;
}
