// Seguimiento de hábitos diarios: definiciones, metas, cumplimiento y gráficos.
// Módulo compartido por la app del cliente (registro + gráficos) y el panel del coach (gráficos + metas).
// Datos: un registro por día { date, steps, trained, sleepH, sleepQ, waterMl, nutrition, mobilityMin,
//         energy, mood, stress, pain, weightKg, note }.
//
// Gráficos (método dataviz): medidores por hábito para el día; tarjetas de cifras, columnas de
// cumplimiento diario con línea de meta y mapa de calor hábito × día con una rampa ordinal de un
// solo tono (#FF9F75 → #FF5A1F → #B43A0A, validada sobre blanco). Tooltip en hover/foco y vista de tabla.

export const HABITS = [
  { id:'steps',     label:'Pasos',                       short:'Pasos',     unit:'pasos', kind:'num', step:500, max:60000 },
  { id:'training',  label:'Entrenamiento',               short:'Entreno',   kind:'train' },
  { id:'sleep',     label:'Sueño',                       short:'Sueño',     unit:'h',   kind:'num', step:0.5, max:14 },
  { id:'water',     label:'Hidratación',                 short:'Agua',      unit:'L',   kind:'water' },
  { id:'nutrition', label:'Alimentación según tu guía',  short:'Comida',    kind:'scale' },
  { id:'mobility',  label:'Movilidad y estiramientos',   short:'Movilidad', unit:'min', kind:'num', step:5, max:240 },
];
export const WELLBEING = [
  { id:'energy', label:'Energía', min:1, max:5, lo:'Agotado', hi:'A tope' },
  { id:'mood',   label:'Ánimo',   min:1, max:5, lo:'Muy bajo', hi:'Excelente' },
  { id:'stress', label:'Estrés',  min:1, max:5, lo:'Nada', hi:'Muchísimo' },
  { id:'pain',   label:'Dolor o molestias', min:0, max:10, lo:'Nada', hi:'Máximo' },
];
export const RAMP = ['#FF9F75', '#FF5A1F', '#B43A0A'];   // <50 % · 50-99 % · cumplido

const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export function rangeKeys(days, end = new Date()){
  const out = [];
  for(let i = days - 1; i >= 0; i--){ const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - i, 12); out.push(dayKey(d)); }
  return out;
}
const nf = new Intl.NumberFormat('es');
const fmtL = ml => (Math.round(ml / 100) / 10).toLocaleString('es') + ' L';

// ---------- Metas ----------
const STEPS_BY_INTAKE = { '<3k':5000, '3-6k':7000, '6-10k':9000, '10k+':10000 };
export function defaultGoals(cp = {}, intake = {}){
  const kg = intake.personal?.weightKg;
  const water = cp.nutrition?.waterMl ? Math.round(cp.nutrition.waterMl / 100) / 10 : kg ? Math.round(kg * 0.035 * 2) / 2 : 2.5;
  return { steps: STEPS_BY_INTAKE[intake.experiencia?.steps] || 8000, sleep: 7.5, water, nutrition: 4, mobility: 10, target: 80, ...(cp.habitGoals || {}) };
}

// ---------- Cumplimiento ----------
// ctx: { scheduled:bool (sesión programada ese día), auto:bool (la app registró series ese día) }
export function ratio(id, log, g, ctx = {}){
  const L = log || {};
  switch(id){
    case 'steps':     return L.steps == null ? null : Math.min(1, L.steps / g.steps);
    case 'sleep':     return L.sleepH == null ? null : Math.min(1, L.sleepH / g.sleep);
    case 'water':     return !L.waterMl ? null : Math.min(1, L.waterMl / 1000 / g.water);
    case 'nutrition': return L.nutrition == null ? null : Math.min(1, L.nutrition / g.nutrition);
    case 'mobility':  return L.mobilityMin == null ? null : Math.min(1, L.mobilityMin / g.mobility);
    case 'training':  return (L.trained || L.trainedAuto || ctx.auto) ? 1 : ctx.scheduled ? 0 : null;   // día de descanso: no aplica
  }
  return null;
}
const applies = (id, log, ctx) => id !== 'training' || ctx.scheduled || ctx.auto || !!(log && (log.trained || log.trainedAuto));
// Puntuación del día: media de los hábitos que aplican; lo no registrado cuenta 0 si hay registro ese día
export function dayScore(log, g, ctx = {}){
  const hasLog = !!log && HABITS.some(h => h.id !== 'training' && ratio(h.id, log, g, ctx) != null) || !!(log && (log.trained || log.trainedAuto)) || !!ctx.auto;
  const per = {};
  let sum = 0, n = 0, met = 0;
  for(const h of HABITS){
    const r = ratio(h.id, log, g, ctx);
    per[h.id] = applies(h.id, log, ctx) ? (r == null ? (hasLog ? 0 : null) : r) : 'na';
    if(per[h.id] === 'na' || per[h.id] == null) continue;
    sum += per[h.id]; n++; if(per[h.id] >= 1) met++;
  }
  return { hasLog, per, pct: hasLog && n ? Math.round(sum / n * 100) : null, met, total: n };
}
// Serie del periodo + cifras resumen
export function series(logs, g, days, ctxOf){
  const keys = rangeKeys(days);
  const rows = keys.map(k => ({ date: k, log: logs[k] || null, ...dayScore(logs[k], g, ctxOf(k)) }));
  const withData = rows.filter(r => r.pct != null);
  const avg = withData.length ? Math.round(withData.reduce((a, r) => a + r.pct, 0) / withData.length) : null;
  let streak = 0;
  for(let i = rows.length - 1; i >= 0; i--){
    const r = rows[i];
    if(i === rows.length - 1 && r.pct == null) continue;            // hoy aún sin registrar no rompe la racha
    if(r.pct != null && r.pct >= g.target) streak++; else break;
  }
  const habitPct = Object.fromEntries(HABITS.map(h => {
    const v = rows.map(r => r.per[h.id]).filter(x => typeof x === 'number');
    return [h.id, v.length ? Math.round(v.filter(x => x >= 1).length / v.length * 100) : null];
  }));
  return { rows, avg, logged: withData.length, streak, habitPct };
}

// ---------- Textos de valor ----------
export function valueText(id, log, g){
  const L = log || {};
  switch(id){
    case 'steps':     return `${L.steps != null ? nf.format(L.steps) : '—'} / ${nf.format(g.steps)}`;
    case 'sleep':     return `${L.sleepH != null ? String(L.sleepH).replace('.', ',') : '—'} / ${String(g.sleep).replace('.', ',')} h`;
    case 'water':     return `${L.waterMl ? fmtL(L.waterMl) : '—'} / ${String(g.water).replace('.', ',')} L`;
    case 'nutrition': return `${L.nutrition ?? '—'} / 5 (meta ${g.nutrition})`;
    case 'mobility':  return `${L.mobilityMin ?? '—'} / ${g.mobility} min`;
    case 'training':  return L.trained || L.trainedAuto ? 'Hecho' : '—';
  }
  return '';
}
const pctTxt = r => r == null ? 'sin registro' : r === 'na' ? 'no aplica (descanso)' : `${Math.round(r * 100)} %`;
const levelOf = r => r == null ? 'none' : r === 'na' ? 'na' : r >= 1 ? 'l3' : r >= 0.5 ? 'l2' : 'l1';
const LEVEL_TXT = { none:'Sin registro', na:'No aplica', l1:'Menos del 50 %', l2:'50-99 %', l3:'Cumplido' };
const dayLbl = k => parseKey(k).toLocaleDateString('es', { weekday:'short', day:'numeric', month:'short' });

// ---------- Gráficos ----------
export function chartsHTML(S, g, days){
  const tile = (label, value, sub) => `<div class="hb-tile"><span>${esc(label)}</span><b>${esc(value)}</b>${sub ? `<em>${esc(sub)}</em>` : ''}</div>`;
  const tiles = `<div class="hb-tiles">
    ${tile('Cumplimiento medio', S.avg != null ? `${S.avg} %` : '—', `meta ${g.target} %`)}
    ${tile('Días registrados', `${S.logged} de ${days}`)}
    ${tile('Racha en meta', `${S.streak} ${S.streak === 1 ? 'día' : 'días'}`)}
  </div>`;
  // Columnas de cumplimiento diario (una serie: sin leyenda; el título la nombra)
  const showLbl = (i) => days <= 7 || i % 7 === (days - 1) % 7;
  const cols = S.rows.map((r, i) => {
    const h = r.pct ?? 0;
    const v = r.pct != null ? `${r.pct} %` : 'Sin registro';
    const tip = `${dayLbl(r.date)}${r.pct != null ? ` · ${r.met} de ${r.total} hábitos cumplidos` : ''}`;
    return `<div class="hb-col" tabindex="0" data-v="${esc(v)}" data-tip="${esc(tip)}" aria-label="${esc(v + ', ' + tip)}">
      <i class="${r.pct == null ? 'empty' : ''}" style="height:${r.pct == null ? 0 : Math.max(2, h)}%"></i>
      <small>${showLbl(i) ? esc(days <= 7 ? parseKey(r.date).toLocaleDateString('es', { weekday:'narrow' }) : parseKey(r.date).getDate()) : ''}</small></div>`;
  }).join('');
  const columns = `<div class="hb-chart">
    <p class="hb-chart-title">Cumplimiento diario <span class="hb-key"><i></i>Meta ${g.target} %</span></p>
    <div class="hb-plot" style="--target:${g.target}%">
      <div class="hb-grid"><span style="bottom:100%">100 %</span><span style="bottom:50%">50 %</span><span style="bottom:0">0</span></div>
      <div class="hb-target" style="bottom:${g.target}%"></div>
      <div class="hb-cols">${cols}</div>
    </div></div>`;
  // Mapa de calor hábito × día
  const heat = `<div class="hb-chart">
    <p class="hb-chart-title">Hábito por día</p>
    <div class="hb-heat" style="--n:${days}">
      ${HABITS.map(h => `<span class="hb-hl">${esc(h.short)}</span>${S.rows.map(r => {
        const v = r.per[h.id], lv = levelOf(v);
        const val = pctTxt(v) + (r.log && typeof v === 'number' ? ' · ' + valueText(h.id, r.log, g) : '');
        const tip = `${h.label} · ${dayLbl(r.date)}`;
        return `<span class="hb-cell ${lv}" tabindex="0" data-v="${esc(val)}" data-tip="${esc(tip)}" aria-label="${esc(val + ', ' + tip)}"></span>`;
      }).join('')}<span class="hb-hp">${S.habitPct[h.id] != null ? S.habitPct[h.id] + ' %' : '—'}</span>`).join('')}
    </div>
    <div class="hb-legend">${['l3', 'l2', 'l1', 'none', 'na'].map(l => `<span><i class="hb-cell ${l}"></i>${LEVEL_TXT[l]}</span>`).join('')}</div>
    <p class="hb-note">La última columna es el % de días en que cumpliste cada hábito.</p>
  </div>`;
  // Vista de tabla (accesible, sin depender del color ni del hover)
  const table = `<details class="hb-table"><summary>Ver como tabla</summary><div class="hb-table-wrap"><table>
    <thead><tr><th>Día</th>${HABITS.map(h => `<th>${esc(h.short)}</th>`).join('')}<th>Total</th></tr></thead>
    <tbody>${S.rows.slice().reverse().map(r => `<tr><td>${esc(dayLbl(r.date))}</td>${HABITS.map(h => `<td>${esc(r.log && r.per[h.id] !== 'na' && r.per[h.id] != null ? valueText(h.id, r.log, g).split(' / ')[0] : r.per[h.id] === 'na' ? 'desc.' : '—')}</td>`).join('')}<td>${r.pct != null ? r.pct + ' %' : '—'}</td></tr>`).join('')}</tbody>
  </table></div></details>`;
  return `${tiles}${columns}${heat}${table}<div class="hb-tip" role="tooltip" hidden></div>`;
}

// Tooltip único para columnas y celdas (hover y foco de teclado); texto con textContent
export function bindTooltips(root){
  const tip = () => root.querySelector('.hb-tip');
  const showFor = el => {
    const t = tip(); if(!t || !el) return;
    t.textContent = '';
    const b = document.createElement('b'); b.textContent = el.dataset.v || '';            // el valor manda
    const sp = document.createElement('span'); sp.textContent = el.dataset.tip || '';      // la etiqueta acompaña
    t.append(b, sp); t.hidden = false;
    const rb = root.getBoundingClientRect(), eb = el.getBoundingClientRect();
    const x = Math.min(Math.max(8, eb.left - rb.left + eb.width / 2 - t.offsetWidth / 2), rb.width - t.offsetWidth - 8);
    t.style.left = x + 'px'; t.style.top = (eb.top - rb.top - t.offsetHeight - 8) + 'px';
    root.querySelectorAll('.is-hover').forEach(x => x.classList.remove('is-hover')); el.classList.add('is-hover');
  };
  const hide = () => { const t = tip(); if(t) t.hidden = true; root.querySelectorAll('.is-hover').forEach(x => x.classList.remove('is-hover')); };
  root.addEventListener('pointerover', e => { const el = e.target.closest('[data-tip]'); if(el) showFor(el); });
  root.addEventListener('pointerleave', hide);
  root.addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if(el) showFor(el); });
  root.addEventListener('focusout', hide);
}

// Medidor de un hábito (lista de medidores del día)
export function meterHTML(id, log, g, ctx){
  const r = ratio(id, log, g, ctx);
  const na = !applies(id, log, ctx);
  const pct = r == null ? 0 : Math.round(r * 100);
  const state = na ? 'Día de descanso' : r != null && r >= 1 ? 'Cumplido' : r == null ? 'Sin registrar' : `${pct} %`;
  return `<div class="hb-meter${r >= 1 ? ' met' : ''}${na ? ' na' : ''}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(state)}">
    <i style="width:${na ? 0 : pct}%"></i></div><span class="hb-state${r >= 1 ? ' met' : ''}">${r >= 1 ? '<b aria-hidden="true">✓</b> ' : ''}${esc(state)}</span>`;
}
