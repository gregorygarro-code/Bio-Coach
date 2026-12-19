// Datos por repetición para el análisis DESPUÉS del entrenamiento (v109). Módulo puro, sin DOM.
// Durante la serie no se muestra nada nuevo: el cliente entrena con el contador, la voz y una corrección. Al terminar,
// cada serie deja un resumen pequeño (lo ve el coach en «Técnica» y el cliente, en dos líneas, en su informe).
//
// Qué se mide (con la misma señal que cuenta las repeticiones, un ángulo en grados casi siempre):
//  · Fases de cada repetición: concéntrica (esfuerzo), excéntrica (control) y pausas en la posición estirada y en la
//    contraída, entre los bordes del 10 % del recorrido. Qué fase es concéntrica depende del ejercicio
//    (concentricFirst).
//  · Recorrido (ROM) y su pérdida al final de la serie frente a las primeras repeticiones.
//  · Velocidad media concéntrica relativa (recorrido / tiempo) y su pérdida al final frente a la 2.ª y la 3.ª:
//    indicador de fatiga y de cercanía al fallo (entrenamiento basado en la velocidad: González-Badillo y
//    Sánchez-Medina 2010-2011, Pareja-Blanco 2017). Es una medida RELATIVA: no depende de la distancia a la cámara.
//  · Fallos de técnica de cada repetición (zonas de TechniqueMonitor) y una nota 0-100 transparente:
//    recorrido < 90 % del de referencia −10 (< 75 % −25); cada zona con aviso −10 (grave −25); bajada en < 0,5 s o
//    muy por debajo de la cadencia pedida −10.
// Límite honesto: vídeo 2D a 15-30 fps. Los tiempos son aproximados (±0,1 s) y la velocidad, orientativa.
import { patternOf } from './biomech.js?v=110';

const r1 = x => Math.round(x * 10) / 10;
const r2 = x => Math.round(x * 100) / 100;
const g3 = x => x == null || !isFinite(x) ? null : +(+x).toPrecision(3);   // 3 cifras: vale para grados y para distancias normalizadas
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const median = a => { if(!a.length) return null; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };

// ¿La fase hacia la posición de esfuerzo del contador es la concéntrica? Sí cuando esa posición es la contraída
// (curl, remo, dominada, elevaciones, press de hombro, hip thrust, gemelos, extensión y curl de pierna, abdominales…);
// no cuando es la estirada (sentadilla, zancada, bisagra, flexiones, press de banca, fondos, prensa…).
const ECC_FIRST_PAT = new Set(['squat', 'hinge', 'hpush']);
const ECC_FIRST_RE = /bench|banca|press_mancuernas|press_inclinado|press_declinado|press_pecho|press_jm|(^|_)dip|fondos|prensa|single_leg_press|hack|pendular|sissy|extension_tras_nuca|extension_unilateral_mancuerna|nordic|pull_through|hiperextension|thruster|squat|aperturas_mancuernas/;
export function concentricFirst(ex){
  if(!ex) return true;
  const id = String(ex.id || '').toLowerCase();
  if(id === 'scapular_pushup') return true;
  return !(ECC_FIRST_PAT.has(patternOf(ex)) || ECC_FIRST_RE.test(id));
}

// Cadencia prescrita «3-1-1-0» (excéntrica-pausa estirado-concéntrica-pausa contraído) → segundos
export function parseTempo(t){
  const m = String(t || '').match(/(\d+|x)\s*[-–]\s*(\d+|x)\s*[-–]\s*(\d+|x)\s*[-–]\s*(\d+|x)/i);
  if(!m) return null;
  const n = v => /x/i.test(v) ? 0 : +v;
  return { ecc: n(m[1]), pStretch: n(m[2]), con: n(m[3]), pTop: n(m[4]) };
}
// RIR prescrito («2-3», «2», 2) → límite bajo
export const rirLow = r => { const n = parseInt(String(r ?? '').split('-')[0], 10); return isFinite(n) ? n : null; };

// Zonas de técnica → etiqueta clara (coach y cliente)
export const FAULT_LABEL = {
  columna: 'Espalda redondeada', lumbar: 'Zona lumbar', rodilla: 'Rodillas', cadera: 'Cadera', tronco: 'Impulso del tronco',
  codo: 'Codos', hombro: 'Hombros', pie: 'Talones', rango: 'Recorrido incompleto', control: 'Bajada sin control', cadencia: 'Cadencia más rápida de lo pedido',
};
export const FAULT_TIP = {
  columna: 'pecho fuera y columna neutra; baja el peso si se curva', lumbar: 'abdomen y glúteo firmes; sin arquear',
  rodilla: 'rodillas en la línea de los pies', cadera: 'cadera nivelada y en línea', tronco: 'tronco quieto: si hace falta impulso, el peso es alto',
  codo: 'codos fijos, pegados al cuerpo', hombro: 'hombros abajo, lejos de las orejas', pie: 'talones apoyados, empuja desde el talón',
  rango: 'haz el recorrido completo en cada repetición', control: 'baja en 2-3 s, sin dejarte caer', cadencia: 'respeta la bajada lenta que pide tu coach',
};

// ---------- Registro de una serie ----------
export class RepRecorder{
  constructor(ex, { tempo = null, rir = null } = {}){
    this.ex = ex || {};
    this.effortLow = !this.ex.rep || this.ex.rep.effort !== 'high';
    this.con1 = concentricFirst(this.ex);           // fase 1 (hacia la posición de esfuerzo) = concéntrica
    this.unit = (this.ex.rep && this.ex.rep.unit) ?? '°';
    this.tempo = parseTempo(tempo); this.rir = rirLow(rir);
    this.s = []; this.ev = []; this.faults = [];
    this.phase = 'reset'; this.reps = 0; this.frames = 0; this.valid = 0;
  }
  // Un fotograma: t en ms, v = señal filtrada del contador, phase y reps del contador, alertas de técnica activas
  frame(t, v, phase, reps, alerts){
    this.frames++;
    if(phase && phase !== this.phase){ if(phase === 'effort') this.ev.push({ k: 'e', t }); this.phase = phase; }
    if(reps > this.reps){ this.ev.push({ k: 'r', t }); this.reps = reps; }
    else if(reps < this.reps) this.reps = reps;          // el cliente restó una repetición a mano
    if(v == null || !isFinite(v)) return;
    this.valid++;
    this.s.push({ t, v });
    if(alerts) for(const a of alerts) if(a && a.zone) this.faults.push({ t, z: a.zone, l: a.level === 'bad' ? 2 : 1 });
  }
  // Repeticiones segmentadas: inicio (extremo de reposo), extremo de esfuerzo y final, con sus fases
  reps_(){
    const S = this.s; if(S.length < 4) return [];
    const toEffort = (a, b) => this.effortLow ? a < b : a > b;          // a está más hacia el esfuerzo que b
    const within = (t0, t1) => S.filter(p => p.t >= t0 && p.t <= t1);
    const ext = (pts, eff) => pts.reduce((m, p) => !m || (eff ? toEffort(p.v, m.v) : toEffort(m.v, p.v)) ? p : m, null);
    const R = this.ev.filter(e => e.k === 'r'), out = [];
    const t0 = S[0].t, tEnd = S[S.length - 1].t;
    for(let i = 0; i < R.length; i++){
      const tR = R[i].t, tPrevR = i ? R[i - 1].t : t0;
      const e = this.ev.find(x => x.k === 'e' && x.t > tPrevR && x.t <= tR);
      if(!e) continue;                                                     // repetición sumada a mano: sin datos
      const nextE = this.ev.find(x => x.k === 'e' && x.t > tR), tNext = nextE ? nextE.t : tEnd;
      const A = ext(within(tPrevR, e.t), false), B = ext(within(e.t, tR), true), C = ext(within(tR, tNext), false);
      if(!A || !B || !C) continue;
      const rom = Math.abs(B.v - A.v); if(!(rom > 0)) continue;
      const band = 0.1 * rom, near = (p, X) => Math.abs(p.v - X.v) <= band;
      const seg = within(A.t, C.t);
      // Fase 1: desde que deja la zona de inicio hasta que llega a la de esfuerzo; pausa allí; fase 2 de vuelta
      const iB = seg.findIndex(p => p.t >= B.t);
      let s1 = A.t; for(let k = 0; k <= iB; k++) if(near(seg[k], A)) s1 = seg[k].t;
      const e1p = seg.find(p => p.t >= s1 && near(p, B)), e1 = e1p ? e1p.t : B.t;
      let s2 = e1; for(const p of seg) if(p.t >= e1 && p.t <= tR && near(p, B)) s2 = p.t;
      const e2p = seg.find(p => p.t >= s2 && near(p, C)), e2 = e2p ? e2p.t : C.t;
      const p1 = Math.max(0, e1 - s1) / 1000, pE = Math.max(0, s2 - e1) / 1000, p2 = Math.max(0, e2 - s2) / 1000;
      // Señal irregular: dentro de una fase retrocede > 15 % del recorrido (brazo tapado, detector perdido)
      const back = (t0, t1, from, to) => { let best = from, mx = 0;
        for(const p of seg) if(p.t >= t0 && p.t <= t1){ const toward = Math.abs(to - p.v) < Math.abs(to - best); if(toward) best = p.v; else mx = Math.max(mx, Math.abs(p.v - best)); }
        return mx; };
      const rough = Math.max(back(s1, e1, A.v, B.v), back(s2, e2, B.v, C.v)) > 0.15 * rom;
      const zones = {};
      for(const f of this.faults) if(f.t >= s1 && f.t <= e2) zones[f.z] = Math.max(zones[f.z] || 0, f.l);
      out.push({ rom, p1, p2, pE, s1, e2, zones, rough });
    }
    // Pausa en la posición de inicio: entre el final de una repetición y el comienzo de la siguiente
    out.forEach((r, i) => { r.pR = i ? Math.max(0, (r.s1 - out[i - 1].e2) / 1000) : null; });
    return out;
  }
  summary(){
    const reps = this.reps_(); const n = reps.length;
    const quality = this.frames ? r2(this.valid / this.frames) : 0;
    if(!n) return { n: 0, quality };
    const con = r => this.con1 ? r.p1 : r.p2, ecc = r => this.con1 ? r.p2 : r.p1;
    // Pausa en la posición estirada y en la contraída
    const pStretch = r => this.con1 ? r.pR : r.pE, pTop = r => this.con1 ? r.pE : r.pR;
    const vel = r => !r.rough && con(r) > 0.05 ? (0.8 * r.rom) / con(r) : null;
    const roms = reps.map(r => r.rom), romRef = median(roms.slice().sort((a, b) => b - a).slice(0, Math.max(1, Math.ceil(n / 2))));
    const explosive = !!this.ex.explosive;
    const rows = reps.map((r, i) => {
      const why = []; let pen = 0;
      const ratio = romRef ? r.rom / romRef : 1;
      if(ratio < 0.75){ pen += 25; why.push('rango'); } else if(ratio < 0.9){ pen += 10; why.push('rango'); }
      for(const [z, l] of Object.entries(r.zones)){ if(z === 'rango') continue; pen += l === 2 ? 25 : 10; why.push(z); }
      const e = ecc(r);
      if(!explosive && e != null){
        if(this.tempo && this.tempo.ecc >= 2 && e < 0.6 * this.tempo.ecc){ pen += 10; why.push('cadencia'); }
        else if(e < 0.5){ pen += 10; why.push('control'); }
      }
      return { i: i + 1, s: Math.max(0, 100 - pen), c: r2(con(r)), e: r2(e), ps: pStretch(r) != null ? r2(pStretch(r)) : null, pt: pTop(r) != null ? r2(pTop(r)) : null,
        r: g3(r.rom), v: g3(vel(r)), _v: vel(r), why };
    });
    // Pérdida de velocidad (≥ 5 repeticiones): media de las 2 últimas frente a la de la 2.ª y la 3.ª. La 1.ª no cuenta
    // (colocarse, desenganchar el peso) y comparar parejas neutraliza los ejercicios a lados alternos.
    const vs = rows.map(x => x._v);
    let vl = null;
    const rough = reps.filter(r => r.rough).length;
    if(n >= 5 && rough <= 0.3 * n && [vs[1], vs[2], ...vs.slice(-2)].every(x => x)) vl = r2(Math.max(0, 1 - avg(vs.slice(-2)) / avg([vs[1], vs[2]])));
    const romLoss = n >= 5 ? r2(Math.max(0, 1 - avg(roms.slice(-2)) / avg([roms[1], roms[2]]))) : null;
    const faults = {};
    rows.forEach(x => x.why.forEach(z => { faults[z] = (faults[z] || 0) + 1; }));
    const okEcc = this.tempo && this.tempo.ecc >= 2 ? r2(rows.filter(x => x.e != null && x.e >= 0.8 * this.tempo.ecc).length / n) : null;
    return {
      n, quality, unit: this.unit, con1: this.con1, explosive: explosive || undefined, rough: rough || undefined,
      score: Math.round(avg(rows.map(x => x.s))), low: Math.min(...rows.map(x => x.s)),
      con: r2(avg(rows.map(x => x.c))), ecc: r2(avg(rows.map(x => x.e))),
      ps: avg(rows.map(x => x.ps).filter(x => x != null)) != null ? r2(avg(rows.map(x => x.ps).filter(x => x != null))) : null,
      pt: avg(rows.map(x => x.pt).filter(x => x != null)) != null ? r2(avg(rows.map(x => x.pt).filter(x => x != null))) : null,
      rom: g3(avg(roms)), romLoss, vl, faults,
      tempo: this.tempo || undefined, okEcc, rir: this.rir ?? undefined,
      reps: rows.slice(0, 40).map(({ i, _v, ...x }) => x),
    };
  }
}

// Une las dos mitades de una serie unilateral (lado izquierdo + derecho)
export function mergeSummaries(a, b){
  if(!a || !a.n) return b && b.n ? b : (a || b || null);
  if(!b || !b.n) return a;
  const n = a.n + b.n, w = (x, y) => x == null ? y : y == null ? x : (x * a.n + y * b.n) / n;
  const faults = { ...a.faults }; for(const [z, k] of Object.entries(b.faults || {})) faults[z] = (faults[z] || 0) + k;
  return { ...a, n, quality: r2(w(a.quality, b.quality)), score: Math.round(w(a.score, b.score)), low: Math.min(a.low, b.low),
    con: r2(w(a.con, b.con)), ecc: r2(w(a.ecc, b.ecc)), ps: a.ps == null && b.ps == null ? null : r2(w(a.ps, b.ps)), pt: a.pt == null && b.pt == null ? null : r2(w(a.pt, b.pt)),
    rom: g3(w(a.rom, b.rom)), romLoss: a.romLoss == null && b.romLoss == null ? null : r2(Math.max(a.romLoss || 0, b.romLoss || 0)),
    vl: a.vl == null && b.vl == null ? null : r2(Math.max(a.vl || 0, b.vl || 0)), faults,
    okEcc: a.okEcc == null && b.okEcc == null ? null : r2(w(a.okEcc, b.okEcc)), reps: [...(a.reps || []), ...(b.reps || [])].slice(0, 40), sides: 2 };
}

// ---------- Resumen de una sesión para guardarla (lo lee el coach) ----------
// entries: series guardadas con su resumen técnico `q` → [{ id, name, sets: [{ r, w, s, c, e, vl, rl, ok }], score, ecc, vl, faults, tempo, rir }]
export function sessionTech(entries = []){
  const by = new Map();
  for(const e of entries){
    if(!e || !e.q || !e.q.n || (e.q.quality ?? 1) < 0.5) continue;
    const x = by.get(e.exerciseId) || { id: e.exerciseId, name: e.name, sets: [], faults: {}, tempo: e.q.tempo || null, rir: e.q.rir ?? null };
    x.sets.push({ r: e.reps, w: e.weight ?? null, u: e.wunit || null, s: e.q.score, c: e.q.con, e: e.q.ecc, vl: e.q.vl, rl: e.q.romLoss, ok: e.q.quality });
    for(const [z, k] of Object.entries(e.q.faults || {})) x.faults[z] = (x.faults[z] || 0) + k;
    by.set(e.exerciseId, x);
  }
  return [...by.values()].map(x => {
    const vls = x.sets.map(s => s.vl).filter(v => v != null);
    return { ...x, score: Math.round(avg(x.sets.map(s => s.s))), ecc: r2(avg(x.sets.map(s => s.e).filter(v => v != null)) ?? 0),
      vl: vls.length ? r2(Math.max(...vls)) : null, tempo: x.tempo || undefined, rir: x.rir ?? undefined };
  });
}

// ---------- Lectura para el cliente: dos líneas claras (lo mejor y lo que cuidar la próxima vez) ----------
const nameOf = x => x.name || x.id;
const sec = s => `${String(Math.round(s * 10) / 10).replace('.', ',')} s`;
export function clientTakeaways(tech = []){
  const T = tech.filter(x => x.sets && x.sets.length);
  if(!T.length) return null;
  const best = [...T].sort((a, b) => b.score - a.score)[0];
  // Lo más repetido: el fallo con más repeticiones en toda la sesión
  const tally = {};
  for(const x of T) for(const [z, k] of Object.entries(x.faults || {})) { const t = tally[z] || (tally[z] = { k: 0, ex: x }); t.k += k; if(k > (t.top || 0)){ t.top = k; t.ex = x; } }
  const worst = Object.entries(tally).sort((a, b) => b[1].k - a[1].k)[0];
  const good = best.score >= 85 ? `${nameOf(best)}: técnica muy constante (${best.score}/100).`
    : best.score >= 70 ? `${nameOf(best)} fue tu ejercicio más limpio (${best.score}/100).` : null;
  let next = null;
  if(worst && worst[1].k >= 2){
    const [z, t] = worst;
    const ecc = t.ex.tempo && t.ex.tempo.ecc >= 2 && (z === 'cadencia' || z === 'control') ? ` Bajaste en ${sec(t.ex.ecc)}; tu coach pide ${t.ex.tempo.ecc} s.` : z === 'control' && t.ex.ecc ? ` Bajaste en ${sec(t.ex.ecc)} de media.` : '';
    next = `${nameOf(t.ex)}: ${FAULT_TIP[z] || 'cuida la técnica'}.${ecc}`;
  }
  return good || next ? { good, next } : null;
}

// ---------- Análisis para el coach ----------
// Fatiga de la serie por pérdida de velocidad (bandas habituales del entrenamiento por velocidad)
export const VL_BAND = v => v == null ? null : v < 0.1 ? 'baja' : v < 0.2 ? 'moderada' : v < 0.3 ? 'alta' : 'muy alta';
// ¿Encaja la fatiga con el RIR pedido? Orientativo: con ≥ 2 de sobra, perder ≥ 30 % de velocidad sugiere que llegó
// más cerca del fallo de lo previsto; con ≤ 1 de sobra y < 10 % en series de ≥ 6, que se quedó lejos.
export function rirCheck(set, rir){
  const k = rirLow(rir); if(k == null || set.vl == null) return null;
  if(k >= 2 && set.vl >= 0.3) return 'cerca';
  if(k <= 1 && set.vl < 0.1 && (set.r || 0) >= 6) return 'lejos';
  return 'ok';
}
// habits { día: { sessions: [{ tech }] } } → filas por ejercicio con su evolución, avisos y sesiones
export function techAnalysis(habits = {}, { from = null } = {}){
  const days = Object.keys(habits).filter(k => !from || k >= from).sort();
  const sessions = [];
  for(const k of days) for(const s of ((habits[k] || {}).sessions || [])) if(Array.isArray(s.tech) && s.tech.length) sessions.push({ date: k, phase: s.phase || null, tech: s.tech });
  const ex = new Map();
  for(const s of sessions) for(const t of s.tech){
    const x = ex.get(t.id) || { id: t.id, name: t.name, points: [], faults: {}, ecc: [], vl: [], tempo: t.tempo || null, rir: t.rir ?? null, flags: { cerca: 0, lejos: 0, cadencia: 0 } };
    x.points.push({ date: s.date, score: t.score, phase: s.phase });
    for(const [z, k] of Object.entries(t.faults || {})) x.faults[z] = (x.faults[z] || 0) + k;
    if(t.ecc) x.ecc.push(t.ecc);
    if(t.vl != null) x.vl.push(t.vl);
    for(const st of t.sets || []){ const c = rirCheck(st, t.rir); if(c === 'cerca' || c === 'lejos') x.flags[c]++; }
    if(t.tempo && t.tempo.ecc >= 2 && t.ecc && t.ecc < 0.6 * t.tempo.ecc) x.flags.cadencia++;
    x.tempo = t.tempo || x.tempo; x.rir = t.rir ?? x.rir;
    ex.set(t.id, x);
  }
  const rows = [...ex.values()].map(x => {
    const first = x.points[0].score, last = x.points[x.points.length - 1].score;
    const top = Object.entries(x.faults).sort((a, b) => b[1] - a[1])[0] || null;
    return { id: x.id, name: x.name, n: x.points.length, first, last, trend: x.points.length >= 2 ? last - first : null, points: x.points,
      ecc: x.ecc.length ? r2(avg(x.ecc)) : null, vl: x.vl.length ? r2(avg(x.vl)) : null, tempo: x.tempo, rir: x.rir,
      top: top ? { z: top[0], k: top[1] } : null, flags: x.flags };
  }).sort((a, b) => (a.last ?? 100) - (b.last ?? 100));
  // Avisos para el coach (los más útiles primero); los del mismo tipo se agrupan en uno
  const alerts = [], list = xs => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
  for(const r of rows) if(r.trend != null && r.trend <= -15) alerts.push({ id: r.id, level: 'warn', text: `${r.name}: la técnica bajó de ${r.first} a ${r.last}/100. Revisa la carga o la variante.` });
  for(const r of rows) if(r.top && r.top.k >= 4 && !['rango', 'control', 'cadencia'].includes(r.top.z))
    alerts.push({ id: r.id, level: 'warn', text: `${r.name}: aviso de ${(FAULT_LABEL[r.top.z] || r.top.z).toLowerCase()} en ${r.top.k} repeticiones (${FAULT_TIP[r.top.z] || 'revisa la técnica'}).` });
  const cerca = rows.filter(r => r.flags.cerca >= 2), lejos = rows.filter(r => r.flags.lejos >= 2), cad = rows.filter(r => r.flags.cadencia >= 2 && r.tempo);
  if(cerca.length) alerts.push({ level: 'warn', ids: cerca.map(r => r.id), text: `Más cerca del fallo de lo previsto en ${list(cerca.map(r => r.name))}: pierde ≥ 30 % de velocidad en series con ${cerca[0].rir} de sobra pedidas. Puede que el peso sea alto o que llegue con fatiga.` });
  if(lejos.length) alerts.push({ level: 'info', ids: lejos.map(r => r.id), text: `Lejos del fallo en ${list(lejos.map(r => r.name))}: apenas pierde velocidad con ${lejos[0].rir} de sobra pedidas. Puede subir carga.` });
  if(cad.length) alerts.push({ level: 'info', ids: cad.map(r => r.id), text: `Baja más rápido de lo pedido en ${list(cad.map(r => `${r.name} (~${sec(r.ecc || 0)} de ${r.tempo.ecc} s)`))}.` });
  const all = sessions.flatMap(s => s.tech.map(t => t.score)).filter(x => x != null);
  return { sessions: sessions.reverse(), rows, alerts, score: all.length ? Math.round(avg(all)) : null };
}
