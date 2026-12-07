// Laboratorio de saltos: cálculos (sin DOM) con los principios de My Jump Lab.
// - Altura por tiempo de vuelo (Bosco 1983): h = g·t² / 8, con el vuelo medido en vídeo
//   (fotograma de despegue → fotograma de aterrizaje). Validado frente a plataforma de fuerzas
//   (Balsalobre-Fernández et al. 2015).
// - Índice de fuerza reactiva: RSI = altura / tiempo de contacto (drop jump y 10/5);
//   RSI modificado = altura / tiempo hasta el despegue (CMJ).
// - Potencia pico estimada (Sayers 1999): P = 60,7·h(cm) + 45,3·masa(kg) − 2055.
// - Perfil fuerza-velocidad vertical (Samozino 2008, 2012): F = m·g·(h/hpo + 1), v = √(g·h/2);
//   regresión lineal F-v → F0, V0, Pmax, Sfv; perfil óptimo y desequilibrio (Jiménez-Reyes 2017).

export const G = 9.81;
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;

export const TESTS = {
  cmj:   { label: 'CMJ', name: 'Salto con contramovimiento (CMJ)', hint: 'Manos en la cadera, baja y sube sin pausa.', events: ['start?', 'off', 'on'] },
  sj:    { label: 'SJ', name: 'Salto desde sentadilla (SJ)', hint: 'Manos en la cadera; 2-3 s quieto a 90° y sube sin rebote.', events: ['off', 'on'] },
  abk:   { label: 'CMJ con brazos', name: 'CMJ con brazos libres (Abalakov)', hint: 'Igual que el CMJ pero con impulso de brazos.', events: ['off', 'on'] },
  cmj1:  { label: 'CMJ 1 pierna', name: 'CMJ a una pierna', hint: 'Sobre una pierna, manos en la cadera; aterriza con la misma pierna.', side: true, events: ['off', 'on'] },
  dj:    { label: 'Drop jump', name: 'Salto en caída (drop jump)', hint: 'Déjate caer del cajón (no saltes) y rebota lo más alto y rápido posible.', box: true, events: ['on', 'off', 'on'] },
  rj105: { label: '10/5', name: 'Saltos repetidos 10/5', hint: '10 saltos seguidos, rápidos y altos, rodillas casi rectas. Marca todos los despegues y aterrizajes.', events: ['off', 'on', '…'] },
  fv:    { label: 'Saltos con carga', name: 'Saltos con carga (perfil F-V)', hint: 'SJ o CMJ con 0 kg y 3-4 cargas crecientes (mochila, mancuernas o chaleco).', load: true, events: ['off', 'on'] },
  broad: { label: 'Salto horizontal', name: 'Salto horizontal a pies juntos', hint: 'Mide con cinta desde la línea hasta el talón más atrasado.', distance: true, events: [] },
};

export const heightFromFlight = t => G * t * t / 8;                    // t en s → h en m
export const sayersPower = (hCm, kg) => kg ? Math.round(60.7 * hCm + 45.3 * kg - 2055) : null;

// Eventos marcados en el vídeo (fotogramas) → tiempos reales con los fps de grabación
// events: [{ type: 'start'|'off'|'on', frame }] en orden cronológico
export function fromEvents(test, events, captureFps){
  const ev = [...events].sort((a, b) => a.frame - b.frame), s = f => f / captureFps;
  const offs = ev.filter(e => e.type === 'off'), ons = ev.filter(e => e.type === 'on');
  if(test === 'dj'){
    const land = ons[0], off = offs.find(o => land && o.frame > land.frame), land2 = ons.find(o => off && o.frame > off.frame);
    if(!land || !off || !land2) return null;
    return { flight: s(land2.frame - off.frame), contact: s(off.frame - land.frame) };
  }
  if(test === 'rj105'){
    const jumps = [];
    for(const o of offs){
      const on = ons.find(x => x.frame > o.frame); if(!on) continue;
      const prevOn = [...ons].reverse().find(x => x.frame < o.frame);
      jumps.push({ flight: s(on.frame - o.frame), contact: prevOn ? s(o.frame - prevOn.frame) : null });
    }
    return jumps.length ? { jumps } : null;
  }
  const off = offs[0], on = off && ons.find(x => x.frame > off.frame);
  if(!off || !on) return null;
  const st = ev.find(e => e.type === 'start' && e.frame < off.frame);
  return { flight: s(on.frame - off.frame), toTakeoff: st ? s(off.frame - st.frame) : null };
}

// Intento → métricas. a: { test, flightMs?, contactMs?, toTakeoffMs?, heightCm?, distanceCm?, jumps? }
export function attemptMetrics(a){
  if(a.test === 'broad') return { distanceCm: a.distanceCm };
  if(a.test === 'rj105'){
    const js = (a.jumps || []).map(j => { const h = heightFromFlight(j.flightMs / 1000); return { h, c: j.contactMs, rsi: j.contactMs ? h / (j.contactMs / 1000) : null }; });
    const reb = js.filter(j => j.rsi != null).sort((x, y) => y.rsi - x.rsi).slice(0, 5);
    if(!reb.length) return null;
    const mean = k => reb.reduce((s, j) => s + j[k], 0) / reb.length;
    return { heightCm: r1(mean('h') * 100), contactMs: Math.round(mean('c')), rsi: r2(mean('rsi')), n: js.length };
  }
  const h = a.flightMs ? heightFromFlight(a.flightMs / 1000) : a.heightCm != null ? a.heightCm / 100 : null;
  if(h == null) return null;
  const m = { heightCm: r1(h * 100), flightMs: a.flightMs ? Math.round(a.flightMs) : Math.round(Math.sqrt(8 * h / G) * 1000) };
  if(a.test === 'dj' && a.contactMs) m.rsi = r2(h / (a.contactMs / 1000));
  if(a.test === 'cmj' && a.toTakeoffMs) m.rsiMod = r2(h / (a.toTakeoffMs / 1000));
  return m;
}

// ---------- Perfil fuerza-velocidad (Samozino) ----------
// pts: [{ loadKg, heightCm }] (mejor altura por carga) · bodyKg · hpo en m
export function fvProfile(pts, bodyKg, hpo){
  if(!bodyKg || !hpo || hpo < 0.15 || hpo > 0.7) return { error: 'Falta la masa corporal o la distancia de empuje (hpo).' };
  const P = pts.filter(p => p.heightCm > 0).map(p => {
    const h = p.heightCm / 100, m = bodyKg + (p.loadKg || 0);
    return { ...p, F: m * G * (h / hpo + 1) / bodyKg, v: Math.sqrt(G * h / 2) };   // F relativa (N/kg)
  });
  if(P.length < 2) return { error: 'Hacen falta saltos con al menos 2 cargas distintas (mejor 4-5).', points: P };
  const n = P.length, mx = P.reduce((s, p) => s + p.v, 0) / n, my = P.reduce((s, p) => s + p.F, 0) / n;
  const sxy = P.reduce((s, p) => s + (p.v - mx) * (p.F - my), 0), sxx = P.reduce((s, p) => s + (p.v - mx) ** 2, 0);
  if(sxx < 1e-6) return { error: 'Las alturas son demasiado parecidas: usa cargas más diferentes.', points: P };
  const slope = sxy / sxx, F0 = my - slope * mx;
  if(slope >= 0 || F0 <= G) return { error: 'Los datos no forman un perfil válido (la altura debe bajar al subir la carga).', points: P };
  const V0 = -F0 / slope, Pmax = F0 * V0 / 4;
  const ssr = P.reduce((s, p) => s + (p.F - (F0 + slope * p.v)) ** 2, 0), sst = P.reduce((s, p) => s + (p.F - my) ** 2, 0);
  const r2v = sst ? 1 - ssr / sst : 1;
  const opt = optimalSfv(Pmax, hpo), ratio = slope / opt.sfv * 100;
  const cat = ratio < 60 ? 'fuerza_alto' : ratio < 90 ? 'fuerza_bajo' : ratio <= 110 ? 'equilibrado' : ratio <= 140 ? 'vel_bajo' : 'vel_alto';
  const warn = [];
  if(n < 3) warn.push('Con 2 cargas el perfil es orientativo; usa 4-5 cargas.');
  if(r2v < 0.95 && n >= 3) warn.push(`El ajuste es bajo (R² ${r2(r2v)}): repite los saltos que se salen de la línea.`);
  if(Math.max(...P.map(p => p.v)) - Math.min(...P.map(p => p.v)) < 0.25) warn.push('Poca diferencia entre cargas: añade una carga más pesada.');
  return { points: P, F0: r1(F0), V0: r2(V0), Pmax: r1(Pmax), sfv: r2(slope), sfvOpt: r2(opt.sfv), hOptCm: r1(opt.h * 100),
    hActCm: r1(jumpHeight(F0, -slope, hpo) * 100), fvimb: Math.round(Math.abs(100 - ratio)), ratio: Math.round(ratio), cat, r2: r2(r2v), warn };
}
// Altura teórica sin carga para un perfil (F0 en N/kg, a = −Sfv)
export function jumpHeight(F0, a, hpo){
  if(F0 <= G) return 0;
  const v = (-a * hpo + Math.sqrt(a * a * hpo * hpo + 8 * hpo * (F0 - G))) / 4;   // velocidad media de empuje
  return 2 * v * v / G;
}
// Pendiente óptima: la que maximiza la altura con la misma potencia máxima (búsqueda de sección áurea)
export function optimalSfv(Pmax, hpo){
  const hOf = la => { const a = Math.exp(la); return jumpHeight(2 * Math.sqrt(Pmax * a), a, hpo); };
  let lo = Math.log(0.5), hi = Math.log(400);
  const k = (Math.sqrt(5) - 1) / 2;
  let x1 = hi - k * (hi - lo), x2 = lo + k * (hi - lo), f1 = hOf(x1), f2 = hOf(x2);
  for(let i = 0; i < 80; i++){
    if(f1 < f2){ lo = x1; x1 = x2; f1 = f2; x2 = lo + k * (hi - lo); f2 = hOf(x2); }
    else { hi = x2; x2 = x1; f2 = f1; x1 = hi - k * (hi - lo); f1 = hOf(x1); }
  }
  const a = Math.exp((lo + hi) / 2);
  return { sfv: -a, h: jumpHeight(2 * Math.sqrt(Pmax * a), a, hpo) };
}
export const FV_CATS = {
  fuerza_alto: { label: 'Déficit de fuerza alto', tip: 'Prioriza fuerza máxima: sentadilla, peso muerto y empujes pesados (≥ 80 % 1RM, 2-5 reps) y saltos con cargas altas. Mantén algo de pliometría.' },
  fuerza_bajo: { label: 'Déficit de fuerza leve', tip: 'Más peso en el programa: fuerza pesada 2 días y saltos con carga moderada-alta; pliometría como complemento.' },
  equilibrado: { label: 'Perfil equilibrado', tip: 'Trabajo mixto: fuerza, potencia con cargas moderadas y pliometría, para subir la potencia sin desequilibrar el perfil.' },
  vel_bajo:    { label: 'Déficit de velocidad leve', tip: 'Más velocidad: saltos sin carga o con carga ligera, pliometría y lanzamientos; mantén la fuerza con menos volumen.' },
  vel_alto:    { label: 'Déficit de velocidad alto', tip: 'Prioriza la velocidad: pliometría, saltos con ayuda o cuesta abajo, sprints cortos y cargas ligeras a máxima velocidad.' },
};

// Referencias orientativas de RSI en drop jump (m/s)
export const rsiLabel = v => v == null ? '' : v >= 2.5 ? 'excelente' : v >= 2 ? 'muy bueno' : v >= 1.5 ? 'bueno' : v >= 1 ? 'moderado' : 'bajo';
export const asym = (a, b) => a && b ? Math.round(Math.abs(a - b) / Math.max(a, b) * 1000) / 10 : null;

// Resumen de una sesión: mejor intento por prueba/lado/carga e índices derivados
export function sessionSummary(attempts, bodyKg, hpo, fvJump = 'sj'){
  const best = {}, key = a => a.test + (a.side ? ':' + a.side : '') + (a.test === 'fv' ? ':' + (a.loadKg || 0) : '') + (a.test === 'dj' ? ':' + (a.boxCm || 0) : '');
  for(const a of attempts){
    const m = attemptMetrics(a); if(!m) continue;
    const k = key(a), score = a.test === 'broad' ? m.distanceCm : a.test === 'dj' || a.test === 'rj105' ? (m.rsi || 0) : m.heightCm;
    if(!best[k] || score > best[k].score) best[k] = { ...a, m, score };
  }
  const get = k => best[k] && best[k].m;
  const cmj = get('cmj'), sj = get('sj'), abk = get('abk'), r = get('cmj1:der'), l = get('cmj1:izq');
  const djs = Object.values(best).filter(b => b.test === 'dj').sort((x, y) => (y.m.rsi || 0) - (x.m.rsi || 0));
  const fvPts = Object.values(best).filter(b => b.test === 'fv').map(b => ({ loadKg: b.loadKg || 0, heightCm: b.m.heightCm }));
  // Sin carga: si no hay un salto «con carga» de 0 kg se usa el mejor SJ o CMJ (el tipo elegido para el perfil)
  const base0 = get(fvJump);
  if(fvPts.length && base0 && !fvPts.some(p => !p.loadKg)) fvPts.push({ loadKg: 0, heightCm: base0.heightCm, fromBase: true });
  return {
    best,
    cmj: cmj && cmj.heightCm, sj: sj && sj.heightCm, abk: abk && abk.heightCm,
    rsiMod: cmj && cmj.rsiMod,
    eur: cmj && sj ? r2(cmj.heightCm / sj.heightCm) : null,
    arms: cmj && abk ? r1((abk.heightCm - cmj.heightCm) / cmj.heightCm * 100) : null,
    right: r && r.heightCm, left: l && l.heightCm, asym: r && l ? asym(r.heightCm, l.heightCm) : null,
    dj: djs[0] ? { rsi: djs[0].m.rsi, boxCm: djs[0].boxCm, heightCm: djs[0].m.heightCm, contactMs: djs[0].contactMs } : null,
    rj: get('rj105'), broad: get('broad') && get('broad').distanceCm,
    power: cmj && bodyKg ? sayersPower(cmj.heightCm, bodyKg) : null,
    fv: fvPts.length >= 2 ? fvProfile(fvPts, bodyKg, hpo) : null,
  };
}
