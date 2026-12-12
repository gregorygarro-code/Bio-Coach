// Modo arcade de Hábitos: un avatar pixel-art que gana experiencia (XP) y sube de nivel cuando el cliente
// registra y cumple sueño, alimentación e hidratación. Además del día, sigue la semana y el mes con la lógica
// del efecto compuesto (índice compuesto, misiones y multiplicador de constancia). Todo se calcula a partir de
// los registros diarios que ya existen (no se guarda nada nuevo). Módulo sin estado global.
import { ratio } from './habits.js?v=103';

const QUESTS = [
  { id: 'sleep',     label: 'Dormir',      stat: 'SUEÑO',  color: '#ff4d6d', goal: g => `${String(g.sleep).replace('.', ',')} h` },
  { id: 'nutrition', label: 'Comer según tu guía', stat: 'COMIDA', color: '#2ec27e', goal: g => `${g.nutrition}/5` },
  { id: 'water',     label: 'Beber agua',  stat: 'AGUA',   color: '#3a86ff', goal: g => `${String(g.water).replace('.', ',')} L` },
];
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// ---------- Experiencia ----------
// Por hábito registrado: 10 XP + hasta 15 según lo cerca que quede de la meta (25 si la cumple).
// Las tres metas cumplidas el mismo día: combo +20. Racha de días con los tres registrados: +5 por día (máx. +25).
export function dayXP(log, g){
  let xp = 0, met = 0, logged = 0; const parts = {};
  for(const q of QUESTS){
    const r = ratio(q.id, log, g);
    if(r == null){ parts[q.id] = 0; continue; }
    logged++; const p = 10 + Math.round(15 * Math.min(1, r)); parts[q.id] = p; xp += p; if(r >= 1) met++;
  }
  const combo = met === 3 ? 20 : 0;
  return { xp: xp + combo, parts, combo, met, logged };
}
export const needFor = L => 50 * (L - 1) * L;                    // XP acumulada para llegar al nivel L
export const levelOf = xp => { let L = 1; while(xp >= needFor(L + 1)) L++; return L; };
export const TIERS = [
  { from: 1,  title: 'Novato',   shirt: '#8d99ae', shade: '#6c7a91' },
  { from: 3,  title: 'Aprendiz', shirt: '#3a86ff', shade: '#2a66c9' },
  { from: 5,  title: 'Atleta',   shirt: '#06a77d', shade: '#04805f' },
  { from: 8,  title: 'Guerrero', shirt: '#8338ec', shade: '#6326b8' },
  { from: 12, title: 'Leyenda',  shirt: '#ff5a1f', shade: '#c9430f' },
];
export const tierOf = L => [...TIERS].reverse().find(t => L >= t.from);

// ---------- Efecto compuesto: semana y mes ----------
// Pequeñas acciones diarias, mantenidas en el tiempo, se multiplican (y los descuidos también se acumulan).
// - Índice compuesto: empieza en 100 el primer día con registro y cada día se multiplica por 1 + 1 % × (2c − 1),
//   con c = cumplimiento del día (media de las tres misiones; lo no registrado cuenta 0). Día cumplido: +1 %;
//   día sin registro: −1 %. Un año entero cumpliendo: 1,01^365 ≈ ×37,8; un año sin registrar: 0,99^365 ≈ ×0,03.
// - Misión semanal (lunes a domingo): 5 días en meta (c ≥ 80 %). Misión del mes: 20 días en meta.
// - La constancia se acumula: cada semana seguida con la misión cumplida multiplica por 1,1 la XP de la semana
//   siguiente (×1,1 · ×1,21 · ×1,33…, máximo ×2). Las misiones dan 50 XP (semana) y 200 XP (mes), multiplicadas
//   igual por las semanas o meses seguidos. Si una semana no se cumple, el multiplicador vuelve a ×1.
export const DAY_GOAL = 0.8, WEEK_GOAL = 5, MONTH_GOAL = 20, WEEK_BONUS = 50, MONTH_BONUS = 200;
const GROWTH = 1.1, MAX_MULT = 2, DAILY = 0.01;
export const multOf = n => Math.min(MAX_MULT, GROWTH ** n);
export function compliance(log, g){
  let s = 0; for(const q of QUESTS){ const r = ratio(q.id, log, g); s += r == null ? 0 : Math.min(1, r); }
  return s / QUESTS.length;
}
const parseK = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (k, n) => { const d = parseK(k); return keyOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12)); };
export const weekOf = k => addDays(k, -((parseK(k).getDay() + 6) % 7));        // lunes de esa semana
const monthOf = k => k.slice(0, 7);
const levelCell = c => c >= DAY_GOAL ? 3 : c >= 0.5 ? 2 : c > 0 ? 1 : 0;

export function compute(logs, g, today = keyOf(new Date())){
  const keys = Object.keys(logs).filter(k => k <= today && dayXP(logs[k], g).logged).sort();
  let total = 0, streak = 0, bestStreak = 0, firstCombo = null, idx = 100, maxIdx = 100;
  let sleepRun = 0, waterRun = 0, bestSleepRun = 0, bestWaterRun = 0;
  let wChain = 0, mChain = 0, bestWChain = 0, bestMChain = 0, weeksDone = 0, monthsDone = 0;
  const perDay = {}, weeks = {}, months = {}, series = [];
  let W = null, M = null;
  const open = (map, key, chain) => (map[key] = { key, meta: 0, xp: 0, done: false, bonus: 0, mult: multOf(chain), chain, idxStart: idx, idxEnd: idx });
  for(let k = keys[0]; k && k <= today; k = addDays(k, 1)){
    const log = logs[k] || {};
    // Semana / mes nuevos: la racha de periodos sigue solo si el anterior cumplió su misión
    if(!W || W.key !== weekOf(k)){ if(W) wChain = W.done ? wChain + 1 : 0; W = open(weeks, weekOf(k), wChain); }
    if(!M || M.key !== monthOf(k)){ if(M) mChain = M.done ? mChain + 1 : 0; M = open(months, monthOf(k), mChain); }
    const d = dayXP(log, g), c = compliance(log, g);
    streak = d.logged === 3 ? streak + 1 : 0;
    const bonus = streak > 1 ? Math.min(25, 5 * (streak - 1)) : 0;
    const sr = ratio('sleep', log, g), wr = ratio('water', log, g);
    sleepRun = sr != null && sr >= 1 ? sleepRun + 1 : 0; waterRun = wr != null && wr >= 1 ? waterRun + 1 : 0;
    bestSleepRun = Math.max(bestSleepRun, sleepRun); bestWaterRun = Math.max(bestWaterRun, waterRun);
    bestStreak = Math.max(bestStreak, streak);
    if(d.combo && !firstCombo) firstCombo = k;
    const base = d.xp + bonus, xp = Math.round(base * W.mult);
    let weekBonus = 0, monthBonus = 0;
    if(c >= DAY_GOAL){
      if(++W.meta === WEEK_GOAL){ W.done = true; weekBonus = W.bonus = Math.round(WEEK_BONUS * W.mult); weeksDone++; bestWChain = Math.max(bestWChain, W.chain + 1); }
      if(++M.meta === MONTH_GOAL){ M.done = true; monthBonus = M.bonus = Math.round(MONTH_BONUS * M.mult); monthsDone++; bestMChain = Math.max(bestMChain, M.chain + 1); }
    }
    // Hoy sin nada registrado todavía no resta: el día aún no ha terminado
    if(!(k === today && !d.logged)){ idx *= 1 + DAILY * (2 * c - 1); series.push({ k, idx, c }); maxIdx = Math.max(maxIdx, idx); }
    W.idxEnd = M.idxEnd = idx;
    const dayTotal = xp + weekBonus + monthBonus;
    W.xp += dayTotal; M.xp += dayTotal; total += dayTotal;
    perDay[k] = { ...d, bonus, base, xp, mult: W.mult, weekBonus, monthBonus, streak, c };
  }
  // La racha de hoy sigue viva si ayer se completó aunque hoy aún no
  const t = perDay[today], y = perDay[addDays(today, -1)];
  const curStreak = t && t.streak ? t.streak : y ? y.streak : 0;
  const L = levelOf(total);

  // Resumen de la semana y el mes en curso (y los anteriores, para comparar)
  const cellOf = k => ({ k, future: k > today, today: k === today, lvl: k > today || !perDay[k] ? 0 : levelCell(perDay[k].c), c: perDay[k] ? perDay[k].c : null });
  const period = (map, key) => { const p = map[key]; if(!p) return null;
    return { meta: p.meta, done: p.done, bonus: p.bonus, mult: p.mult, xp: p.xp, growth: p.idxEnd / p.idxStart - 1, chain: p.done ? p.chain + 1 : p.chain }; };
  const wk = weekOf(today), mk = monthOf(today);
  const week = period(weeks, wk) || { meta: 0, done: false, bonus: 0, mult: 1, xp: 0, growth: 0, chain: 0 };
  week.cells = Array.from({ length: 7 }, (_, i) => cellOf(addDays(wk, i)));
  week.prev = period(weeks, addDays(wk, -7));
  const month = period(months, mk) || { meta: 0, done: false, bonus: 0, mult: 1, xp: 0, growth: 0, chain: 0 };
  const md = parseK(today), dim = new Date(md.getFullYear(), md.getMonth() + 1, 0).getDate();
  month.cells = Array.from({ length: dim }, (_, i) => cellOf(`${mk}-${pad(i + 1)}`));
  month.offset = (new Date(md.getFullYear(), md.getMonth(), 1, 12).getDay() + 6) % 7;
  month.label = md.toLocaleDateString('es', { month: 'long' });
  month.prev = period(months, monthOf(addDays(`${mk}-01`, -1)));
  // Proyección: ritmo medio (geométrico) de los últimos 30 días llevado a un año
  const win = series.slice(-31), n = win.length - 1;
  const rate = n >= 7 ? (win[n].idx / win[0].idx) ** (1 / n) - 1 : null;
  const compound = { index: idx, started: series.length > 0, sinceStart: idx / 100 - 1, days: series.length,
    spark: series.slice(-30).map(p => ({ k: p.k, v: p.idx })), rate, proj: rate == null ? null : (1 + rate) ** 365 };

  const badges = [
    { id: 'first',   icon: '🎮', name: 'Primer registro',   ok: keys.length > 0 },
    { id: 'combo',   icon: '⭐', name: 'Combo perfecto',    ok: !!firstCombo },
    { id: 'r3',      icon: '🔥', name: 'Racha de 3 días',   ok: bestStreak >= 3 },
    { id: 'r7',      icon: '🔥', name: 'Racha de 7 días',   ok: bestStreak >= 7 },
    { id: 'r30',     icon: '🏆', name: 'Racha de 30 días',  ok: bestStreak >= 30 },
    { id: 'sleep7',  icon: '🌙', name: '7 noches de sueño', ok: bestSleepRun >= 7 },
    { id: 'water7',  icon: '💧', name: '7 días hidratado',  ok: bestWaterRun >= 7 },
    { id: 'w1',      icon: '📅', name: 'Misión semanal',    ok: weeksDone > 0 },
    { id: 'w4',      icon: '🗓️', name: '4 semanas seguidas', ok: bestWChain >= 4 },
    { id: 'm1',      icon: '🌕', name: 'Misión del mes',    ok: monthsDone > 0 },
    { id: 'idx',     icon: '📈', name: 'Índice +10 %',      ok: maxIdx >= 110 },
    { id: 'lv5',     icon: '🥇', name: 'Nivel 5',           ok: L >= 5 },
    { id: 'lv10',    icon: '👑', name: 'Nivel 10',          ok: L >= 10 },
  ];
  return { total, level: L, tier: tierOf(L), into: total - needFor(L), span: needFor(L + 1) - needFor(L),
    today: t || { xp: 0, base: 0, parts: {}, combo: 0, met: 0, logged: 0, bonus: 0, mult: week.mult, weekBonus: 0, monthBonus: 0 },
    streak: curStreak, bestStreak, badges, week, month, compound };
}

// ---------- Avatar pixel-art (16 × 21, simétrico) ----------
// Mitades izquierdas (8 columnas) que se reflejan. K contorno, H pelo, S piel, E ojo, M boca, T/t camiseta,
// Y cinturón, P pantalón, W zapatilla, B cinta, G corona, C capa.
const BASE = [
  '........', '........',
  '......KK', '.....KHH', '....KHHH', '....KHSS', '....KSES', '....KSSS', '....KSSM', '.....KSS',
  '....KTTT', '...KTTTT', '..KSKTTT', '..KSKTTT', '..KSKttt', '...KKPPP', '....KPPK', '....KPPK', '....KPPK', '...KWWWK', '...KKKKK',
];
export function avatarSVG(level, mood = 'ok', px = 8){
  const tier = tierOf(level);
  const rows = BASE.map(r => r.split(''));
  if(level >= 3) rows[5] = '....KBBB'.split('');                          // cinta en la frente
  if(level >= 5) rows[14] = '..KSKYYY'.split('');                         // cinturón
  if(level >= 12){ rows[0] = '....G.G.'.split(''); rows[1] = '....GGGG'.split(''); }   // corona
  if(mood === 'tired'){ rows[6] = '....KSSS'.split(''); rows[7] = '....KSKS'.split(''); }   // ojos cerrados
  if(mood === 'happy') rows[8] = '....KSMM'.split('');                   // sonrisa grande
  const full = rows.map(r => [...r, ...r.slice().reverse()]);
  if(level >= 8) for(let y = 10; y <= 18; y++) for(const x of [1, 2, 13, 14]) if(full[y][x] === '.') full[y][x] = 'C';   // capa
  const pal = { K: '#1a1a2e', H: '#3b2a20', S: '#f2c29b', E: '#1a1a2e', M: '#9c2f2f', T: tier.shirt, t: tier.shade, Y: '#ffd60a',
    P: '#2b2d42', W: '#f1f1f1', B: '#ff5a1f', G: '#ffd60a', C: '#c1121f' };
  let r = '';
  full.forEach((row, y) => row.forEach((c, x) => { if(pal[c]) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[c]}"/>`; }));
  const extra = mood === 'tired' ? '<text x="13" y="4" class="ar-z">z</text><text x="14.5" y="2.4" class="ar-z">Z</text>'
    : mood === 'thirsty' ? '<rect x="12.5" y="5" width="1" height="1.4" fill="#4cc9f0"/><rect x="12.7" y="4.4" width=".6" height=".6" fill="#4cc9f0"/>'
    : mood === 'happy' ? '<rect x="1" y="4" width="1" height="1" fill="#ffd60a"/><rect x="14" y="6" width="1" height="1" fill="#ffd60a"/><rect x="0.5" y="8" width=".7" height=".7" fill="#ffd60a"/>' : '';
  return `<svg viewBox="0 0 16 21" width="${16 * px}" height="${21 * px}" shape-rendering="crispEdges" role="img" aria-label="Avatar nivel ${level}, ${tier.title}">${r}${extra}</svg>`;
}
export function moodOf(log, g){
  const s = ratio('sleep', log, g), w = ratio('water', log, g), n = ratio('nutrition', log, g);
  if(s != null && w != null && n != null && s >= 1 && w >= 1 && n >= 1) return 'happy';
  if(s != null && s < 0.75) return 'tired';
  if(w != null && w < 0.4 && new Date().getHours() >= 14) return 'thirsty';
  return 'ok';
}

// ---------- Tarjeta ----------
const bar = (r, color) => { const n = r == null ? 0 : Math.round(Math.min(1, r) * 10);
  return `<span class="ar-bar" style="--c:${color}">${Array.from({ length: 10 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`; };
// XP que da cada misión (para mostrarla junto a su fila de registro): 10 por registrar + hasta 15 según la meta
export const QUEST_IDS = QUESTS.map(q => q.id);
export function questXP(id, log, g){
  if(!QUEST_IDS.includes(id)) return null;
  const r = ratio(id, log, g);
  return { xp: r == null ? 0 : 10 + Math.round(15 * Math.min(1, r)), max: 25, met: r != null && r >= 1, logged: r != null };
}
// Tarjeta: arriba el avatar compacto (nivel, XP, hoy, semana, índice) para que el registro quede a la vista;
// el progreso semanal y mensual, los logros y la explicación van plegados en «Ver progreso».
export function cardHTML(A, log, g, opt = {}){
  const mood = moodOf(log, g);
  const msg = { happy: '¡Combo perfecto! Está a tope.', tired: 'Tiene sueño: hoy, a dormir a tu hora.',
    thirsty: 'Tiene sed: bebe un vaso de agua.', ok: A.today.logged ? 'Sigue así: completa tus misiones.' : 'Registra tus misiones y gana XP.' }[mood];
  const T = A.today, todayXP = T.xp + (T.weekBonus || 0) + (T.monthBonus || 0);
  const extras = [T.combo && `combo +${T.combo}`, T.bonus && `racha +${T.bonus}`, T.mult > 1 && T.base && `constancia ${fx(T.mult)}`,
    T.weekBonus && `¡misión semanal! +${T.weekBonus}`, T.monthBonus && `¡misión del mes! +${T.monthBonus}`].filter(Boolean);
  const W = A.week, nBadges = A.badges.filter(b => b.ok).length;
  return `<div class="ar-screen">
    <div class="ar-top"><span>NV ${A.level}</span><span>${A.tier.title.toUpperCase()}</span><span title="Días seguidos registrando las tres misiones">🔥 ${A.streak}</span></div>
    <div class="ar-main">
      <div class="ar-avatar ar-${mood}">${avatarSVG(A.level, mood, 5)}<div class="ar-float" aria-hidden="true"></div></div>
      <div class="ar-stats">
        ${QUESTS.map(q => `<div class="ar-stat"><b>${q.stat}</b>${bar(ratio(q.id, log, g), q.color)}</div>`).join('')}
        <div class="ar-xp"><b>XP</b><span class="ar-xpbar"><i style="width:${Math.round(A.into / A.span * 100)}%"></i></span><small>${A.into}/${A.span}</small></div>
      </div>
    </div>
    <p class="ar-msg">${msg}</p>
    <div class="ar-strip">
      <div><small>HOY</small><b>+${todayXP} XP</b></div>
      <div><small>SEMANA</small><b>${W.meta}/${WEEK_GOAL}${W.done ? ' ✓' : ''}</b><span class="ar-mini" aria-hidden="true">${W.cells.map(c => `<i class="ar-d c${c.lvl}${c.today ? ' now' : ''}${c.future ? ' fut' : ''}"></i>`).join('')}</span></div>
      <div><small>ÍNDICE</small><b>${num(A.compound.index)}</b></div>
    </div>
    ${extras.length ? `<p class="ar-extras">${extras.join(' · ')}</p>` : ''}
    <details class="ar-more" data-ui="ar-progress"${opt.progressOpen ? ' open' : ''}>
      <summary><span>VER PROGRESO</span><small>Semana, mes y logros ${nBadges}/${A.badges.length}</small></summary>
      ${compoundHTML(A.compound)}
      <div class="ar-periods">${periodHTML('ESTA SEMANA', A.week, WEEK_GOAL, 'semana', 'Semana pasada')}${periodHTML(`ESTE MES · ${A.month.label.toUpperCase()}`, A.month, MONTH_GOAL, 'mes', 'Mes pasado')}</div>
      <div class="ar-legend" aria-hidden="true"><span><i class="ar-d c0"></i>Sin registro</span><span><i class="ar-d c1"></i>&lt; 50 %</span><span><i class="ar-d c2"></i>50-79 %</span><span><i class="ar-d c3"></i>En meta (≥ 80 %)</span></div>
      <div class="ar-badges"><b class="ar-h">LOGROS ${nBadges}/${A.badges.length}</b>
        <div>${A.badges.map(b => `<span class="ar-badge${b.ok ? ' ok' : ''}" title="${b.name}${b.ok ? '' : ' (bloqueado)'}">${b.ok ? b.icon : '🔒'}</span>`).join('')}</div></div>
      <p class="ar-foot">XP total ${A.total} · Nivel ${A.level + 1} en ${A.span - A.into} XP</p>
      <details class="ar-how"><summary>¿Cómo funciona?</summary>
        <p>Cada misión registrada da XP: sueño, comida y agua (+25 cada una si llegas a la meta) y +20 si cumples las tres.</p>
        <p>Lo que haces cada día se acumula. Tu <b>índice</b> empieza en 100: cada día con las tres misiones cumplidas
        suma un 1 % sobre lo que ya llevas, y cada día sin registrar resta un 1 % (cumplir a medias suma o resta menos).
        Un 1 % parece poco, pero un año entero así multiplica tu índice ×37,8; y un año de descuidos lo deja en ×0,03.</p>
        <p><b>Misión semanal:</b> ${WEEK_GOAL} días en meta de lunes a domingo (+${WEEK_BONUS} XP). <b>Misión del mes:</b>
        ${MONTH_GOAL} días en meta (+${MONTH_BONUS} XP). Un día está en meta cuando cumples al menos el 80 % de las tres misiones.</p>
        <p><b>Constancia:</b> cada semana seguida con la misión cumplida hace que la XP de la semana siguiente valga un
        10 % más (×1,1, ×1,21, ×1,33… hasta ×2). Si una semana no la cumples, vuelve a ×1.</p>
      </details>
      <button type="button" class="ar-off-btn" data-ar-off>Ocultar el modo arcade</button>
    </details>
  </div>`;
}

// ---------- Semana, mes e índice ----------
const num = (x, d = 1) => x.toFixed(d).replace('.', ',');
const pctTxt = x => `${x >= 0 ? '+' : '−'}${num(Math.abs(x) * 100)} %`;
const fx = x => '×' + (x >= 10 ? String(Math.round(x)) : num(x, 2));
const dayName = k => parseK(k).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });
const cellHTML = (d, label = '') => `<i class="ar-d c${d.lvl}${d.today ? ' now' : ''}${d.future ? ' fut' : ''}" title="${dayName(d.k)}: ${d.future ? 'aún no' : d.c == null ? 'sin registro' : `${Math.round(d.c * 100)} %`}">${label}</i>`;
const LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
function periodHTML(title, P, goal, unit, prevLbl){
  const cal = unit === 'semana'
    ? `<div class="ar-cal ar-week">${P.cells.map(c => cellHTML(c)).join('')}${LETTERS.map(l => `<span>${l}</span>`).join('')}</div>`
    : `<div class="ar-cal ar-month">${LETTERS.map(l => `<span>${l}</span>`).join('')}${'<b></b>'.repeat(P.offset)}${P.cells.map(c => cellHTML(c)).join('')}</div>`;
  const prev = P.prev ? `<p class="ar-prev">${prevLbl}: ${P.prev.meta} días en meta · índice ${pctTxt(P.prev.growth)} · ${P.prev.xp} XP${P.prev.done ? ' · misión ✓' : ''}</p>` : '';
  return `<section class="ar-period" aria-label="${title}: ${P.meta} de ${goal} días en meta">
    <b class="ar-h">${title}</b>${cal}
    <div class="ar-q${P.done ? ' done' : ''}"><span>${P.done ? '■' : '□'} Misión: ${goal} días en meta</span><span>${P.done ? `+${P.bonus}` : `${P.meta}/${goal}`}</span></div>
    <div class="ar-kv"><span>Índice</span><b>${pctTxt(P.growth)}</b></div>
    <div class="ar-kv"><span>XP ganada</span><b>${P.xp}</b></div>
    ${unit === 'semana' ? `<div class="ar-kv"><span>Constancia</span><b>${fx(P.mult)}</b></div>` : ''}
    ${prev}
  </section>`;
}
function sparkHTML(pts){
  if(pts.length < 2) return '';
  const W = 160, H = 44, P = 4, vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
  const X = i => P + i * (W - 2 * P) / (pts.length - 1), Y = v => H - P - (v - lo) / span * (H - 2 * P);
  const line = pts.map((p, i) => `${X(i).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1], hit = (W - 2 * P) / (pts.length - 1);
  return `<svg class="ar-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Índice de los últimos ${pts.length} días: de ${num(pts[0].v)} a ${num(last.v)}">
    <line x1="${P}" x2="${W - P}" y1="${Y(pts[0].v).toFixed(1)}" y2="${Y(pts[0].v).toFixed(1)}" class="ar-spark-base"/>
    <polyline points="${line}" class="ar-spark-line"/>
    <circle cx="${X(pts.length - 1).toFixed(1)}" cy="${Y(last.v).toFixed(1)}" r="3" class="ar-spark-dot"/>
    ${pts.map((p, i) => `<rect x="${(X(i) - hit / 2).toFixed(1)}" y="0" width="${hit.toFixed(1)}" height="${H}" class="ar-spark-hit"><title>${dayName(p.k)}: ${num(p.v)}</title></rect>`).join('')}
  </svg>`;
}
function compoundHTML(C){
  let msg;
  if(!C.started) msg = 'Tu índice empieza en 100 el día que registres tus hábitos. Cada día cumplido suma un 1 % sobre lo acumulado: un año así lo multiplica ×37,8.';
  else if(C.proj == null) msg = `Llevas ${C.days} ${C.days === 1 ? 'día' : 'días'}. Con 8 días registrados verás a dónde te lleva tu ritmo en un año.`;
  else if(C.rate >= 0) msg = `A tu ritmo de los últimos ${Math.min(30, C.days - 1)} días (${pctTxt(C.rate)} al día), en un año tu índice se multiplicaría ${fx(C.proj)}. Cumpliéndolo todo cada día: ×37,8.`;
  else msg = `A tu ritmo de los últimos ${Math.min(30, C.days - 1)} días (${pctTxt(C.rate)} al día), en un año tu índice bajaría a ${fx(C.proj)}. Los pequeños descuidos también se acumulan: cada día cumplido desde hoy suma.`;
  return `<div class="ar-cx"><b class="ar-h">EFECTO COMPUESTO</b>
    <div class="ar-cx-top">
      <div class="ar-cx-num"><small>ÍNDICE</small><b>${num(C.index)}</b>${C.started ? `<em>${pctTxt(C.sinceStart)} desde el inicio</em>` : ''}</div>
      ${sparkHTML(C.spark)}
    </div>
    <p class="ar-cx-msg">${msg}</p>
  </div>`;
}
