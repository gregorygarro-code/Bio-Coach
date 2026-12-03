// Plan nutricional del panel del coach: vista para revisar con el cliente en la sesión 1 a 1.
// Cifras clave, macros (barra 100 % con etiquetas) y proyección de peso en SVG con tooltip.
// Colores (método dataviz): categóricos 1-3 validados en todas las parejas sobre blanco
// (azul #257de0, naranja #f47230, aguamarina #00b894). Su contraste < 3:1 se compensa con
// etiquetas directas, leyenda y vista de tabla. La meta es una referencia gris, no una serie.

const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const nf0 = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('es-CR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dfmt = new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short', year: 'numeric' });
export const kg = v => nf1.format(v) + ' kg';
export const weekDate = w => dfmt.format(new Date(Date.now() + w * 7 * 864e5));

// Zona del ajuste calórico (adj = −0,18 → déficit del 18 %)
export function zoneOf(adj){
  const d = -adj * 100;
  if(d > 22)  return { id:'agresivo', icon:'⚠️', text:`Déficit agresivo (${nf0.format(d)} %): más hambre y riesgo de perder músculo. Úsalo poco tiempo.` };
  if(d >= 15) return { id:'optimo', icon:'✅', text:`Déficit óptimo (${nf0.format(d)} %): buen ritmo y sostenible.` };
  if(d >= 3)  return { id:'suave', icon:'🟢', text:`Déficit suave (${nf0.format(d)} %): progreso lento pero muy llevadero.` };
  if(d > -3)  return { id:'mant', icon:'⚖️', text:'Mantenimiento: el peso se mantiene; el foco es la composición corporal.' };
  return { id:'sup', icon:'📈', text:`Superávit (+${nf0.format(-d)} %): para ganar masa muscular.` };
}

export function kpisHTML({ r, formulaName, activityLabel, proj, goal }){
  const diff = r.kcal - r.tdee, pct = r.tdee ? Math.round(diff / r.tdee * 100) : 0;
  const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + nf0.format(Math.abs(v));
  let when = '—', whenSub = goal ? 'No se alcanza con este plan' : 'Indica un peso objetivo';
  if(proj && proj.valid && proj.goalWeek != null){
    when = weekDate(proj.goalWeek); whenSub = `~${Math.ceil(proj.goalWeek)} semanas para llegar a ${kg(goal)}`;
  }else if(proj && proj.valid && proj.stalled) whenSub = 'Se estanca antes: habrá que reajustar';
  const t = (l, v, s, hl) => `<div class="pn-kpi${hl ? ' hl' : ''}"><span>${l}</span><b>${v}</b><em>${s}</em></div>`;
  return t('Metabolismo en reposo', `${nf0.format(r.bmr)} <small>kcal</small>`, esc(formulaName))
    + t('Gasto diario total', `${nf0.format(r.tdee)} <small>kcal</small>`, esc(activityLabel))
    + t('Meta diaria', `${nf0.format(r.kcal)} <small>kcal</small>`, diff ? `${sign(pct)} % · ${sign(diff)} kcal/día` : 'Mantenimiento', true)
    + t('Llega a su meta', esc(when), esc(whenSub));
}

export function macrosHTML(r){
  const rows = [
    { k:'Proteína', g:r.protein, kcal:r.protein * 4, pct:r.pct.protein, gkg:r.protPerKg, c:'var(--s1)' },
    { k:'Carbohidratos', g:r.carbs, kcal:r.carbs * 4, pct:r.pct.carbs, gkg:null, c:'var(--s2)' },
    { k:'Grasas', g:r.fat, kcal:r.fat * 9, pct:r.pct.fat, gkg:r.fatPerKg, c:'var(--s3)' },
  ];
  const tot = rows.reduce((a, x) => a + x.kcal, 0) || 1;
  return `<div class="pn-stack" role="img" aria-label="${rows.map(x => `${x.k} ${x.pct} %`).join(', ')}">${rows.map(x =>
      `<div style="flex:${x.kcal / tot};background:${x.c}" title="${x.k}: ${x.pct} % (${nf0.format(x.kcal)} kcal)"></div>`).join('')}</div>
    <div class="pn-mac">${rows.map(x => `<div><span><i style="background:${x.c}"></i>${x.k}</span><b>${nf0.format(x.g)} g</b>
      <em>${x.pct} % · ${nf0.format(x.kcal)} kcal${x.gkg ? ` · ${nf1.format(x.gkg)} g/kg` : ''}</em></div>`).join('')}</div>`;
}

// ---------- Proyección ----------
// Serie teórica (7 700 kcal/kg constante) y realista (adaptativa), con la meta como referencia.
export function projectionData(proj, start, goal){
  const H = Math.max(8, Math.min(104, Math.ceil(Math.max(proj.goalWeek ?? 52, Math.min(proj.linearWeeks, 104)))));
  const real = [], lin = [];
  for(let w = 0; w <= H; w++){
    real.push(proj.series[Math.min(w, proj.series.length - 1)]);
    const l = start - proj.weeklyKg * w;
    lin.push(proj.goingDown ? Math.max(goal, l) : Math.min(goal, l));
  }
  if(proj.goalWeek != null) real[Math.min(H, Math.ceil(proj.goalWeek))] = goal;
  return { H, real, lin };
}

export function milestonesHTML(proj, start, goal){
  const { H, real, lin } = projectionData(proj, start, goal);
  const gw = proj.goalWeek != null ? Math.ceil(proj.goalWeek) : null;
  const weeks = [...new Set([4, 8, 12, 16, 24].filter(w => w <= H && (gw == null || w < gw)).concat(gw != null ? [gw] : [H]))];
  return `<table class="td-table"><thead><tr><th>Hito</th><th>Fecha</th><th>Realista</th><th>Teórico</th><th>Cambio</th></tr></thead><tbody>
    ${weeks.map(w => `<tr><td><b>${w === gw ? `Meta (sem. ${w})` : `Semana ${w}`}</b></td><td>${weekDate(w)}</td><td>${kg(real[w])}</td><td>${kg(lin[w])}</td>
      <td>${real[w] - start > 0 ? '+' : '−'}${kg(Math.abs(real[w] - start))}</td></tr>`).join('')}</tbody></table>`;
}

export function renderProjectionChart(box, legendEl, proj, start, goal){
  const { H, real, lin } = projectionData(proj, start, goal);
  const W = Math.max(340, Math.min(760, box.clientWidth || 760)), Ht = W < 520 ? 250 : 300, m = { l: 34, r: 84, t: 18, b: 34 };
  const all = [...real, ...lin, goal, start];
  let lo = Math.min(...all), hi = Math.max(...all);
  const span = Math.max(2, hi - lo), stepY = [1, 2, 5, 10, 20].find(st => (Ht - m.t - m.b) / (span * 1.12 / st) >= 24) || 20;
  lo = Math.floor((lo - span * 0.06) / stepY) * stepY; hi = Math.ceil((hi + span * 0.06) / stepY) * stepY;
  const x = w => m.l + (W - m.l - m.r) * w / H;
  const y = v => m.t + (Ht - m.t - m.b) * (hi - v) / (hi - lo);
  const path = arr => arr.map((v, w) => `${w ? 'L' : 'M'}${x(w).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const stepX = (H <= 12 ? 2 : H <= 26 ? 4 : H <= 52 ? 8 : 16) * (W < 520 ? 2 : 1);
  const yt = []; for(let v = lo; v <= hi + 1e-9; v += stepY) yt.push(v);
  const xt = []; for(let w = 0; w <= H; w += stepX) xt.push(w);
  const gw = proj.goalWeek != null ? Math.min(H, proj.goalWeek) : null;
  // Etiquetas directas donde las dos líneas más se separan (al final coinciden en la meta)
  let wl = 0, gap = -1;
  for(let w = Math.round(H * 0.25); w <= Math.round(H * 0.85); w++){ const g = Math.abs(y(real[w]) - y(lin[w])); if(g > gap){ gap = g; wl = w; } }
  const realAbove = y(real[wl]) <= y(lin[wl]);
  const labels = gap >= 14 ? `<text x="${x(wl)}" y="${y(real[wl]) + (realAbove ? -10 : 18)}" text-anchor="middle" class="lbl">Realista</text>
    <text x="${x(wl)}" y="${y(lin[wl]) + (realAbove ? 18 : -10)}" text-anchor="middle" class="lbl">Teórico</text>` : '';
  box.innerHTML = `<svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Proyección de peso de ${kg(start)} a ${kg(goal)} en ${H} semanas">
    <g>${yt.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/>
      <text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${nf0.format(v)}</text>`).join('')}</g>
    <g>${xt.map(w => `<text x="${x(w)}" y="${Ht - m.b + 18}" text-anchor="middle">${w ? 'Sem ' + w : 'Hoy'}</text>`).join('')}</g>
    <line x1="${m.l}" x2="${W - m.r}" y1="${y(goal)}" y2="${y(goal)}" stroke="var(--goal)" stroke-width="1.5" stroke-dasharray="2 4"/>
    <text x="${W - m.r + 8}" y="${y(goal) + 4}" class="lbl" style="fill:var(--muted)">Meta ${kg(goal)}</text>
    <path d="${path(lin)}" fill="none" stroke="var(--s2)" stroke-width="2" stroke-dasharray="7 5" stroke-linecap="round"/>
    <path d="${path(real)}" fill="none" stroke="var(--s1)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${labels}
    <circle cx="${x(0)}" cy="${y(start)}" r="5" fill="var(--s1)" stroke="#fff" stroke-width="2"/>
    ${gw != null ? `<circle cx="${x(gw)}" cy="${y(goal)}" r="6" fill="var(--s1)" stroke="#fff" stroke-width="2"/>
      <text x="${W - m.r + 8}" y="${y(goal) + 20}" class="lbl">${weekDate(gw)}</text>` : ''}
    <g class="hov" style="display:none"><line y1="${m.t}" y2="${Ht - m.b}" stroke="var(--muted)" stroke-width="1"/>
      <circle r="5" fill="var(--s1)" stroke="#fff" stroke-width="2"/><circle r="5" fill="var(--s2)" stroke="#fff" stroke-width="2"/></g>
    <rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${Ht - m.t - m.b}" fill="transparent" tabindex="0" aria-label="Explorar la proyección semana a semana"/>
  </svg><div class="pn-tip"></div>`;
  legendEl.innerHTML = `<span><i style="border-color:var(--s1)"></i>Realista (ajusta el gasto al bajar de peso)</span><span><i style="border-color:var(--s2);border-top-style:dashed"></i>Teórico (7 700 kcal/kg)</span>`;
  const svg = box.querySelector('svg'), hov = svg.querySelector('.hov'), tip = box.querySelector('.pn-tip'), hit = svg.querySelector('rect');
  const [ln, c1, c2] = hov.children;
  const show = w => {
    w = Math.max(0, Math.min(H, w));
    const X = x(w); hov.style.display = '';
    ln.setAttribute('x1', X); ln.setAttribute('x2', X);
    c1.setAttribute('cx', X); c1.setAttribute('cy', y(real[w])); c2.setAttribute('cx', X); c2.setAttribute('cy', y(lin[w]));
    const k = box.clientWidth / W;
    tip.innerHTML = `<b>${w ? 'Semana ' + w : 'Hoy'}</b> · ${weekDate(w)}<br>Realista: <b>${kg(real[w])}</b><br>Teórico: ${kg(lin[w])}`;
    tip.style.left = Math.min(box.clientWidth - 90, Math.max(90, X * k)) + 'px';
    tip.style.top = (Math.min(y(real[w]), y(lin[w])) * k - 10) + 'px'; tip.style.opacity = 1;
    hit._w = w;
  };
  const hide = () => { hov.style.display = 'none'; tip.style.opacity = 0; };
  hit.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); show(Math.round(((e.clientX - r.left) * W / r.width - m.l) / (W - m.l - m.r) * H)); });
  hit.addEventListener('pointerleave', hide); hit.addEventListener('blur', hide);
  hit.addEventListener('focus', () => show(hit._w ?? 0));
  hit.addEventListener('keydown', e => { if(e.key === 'ArrowRight' || e.key === 'ArrowLeft'){ e.preventDefault(); show((hit._w ?? 0) + (e.key === 'ArrowRight' ? 1 : -1)); } });
}
