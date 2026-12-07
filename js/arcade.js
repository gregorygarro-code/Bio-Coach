// Modo arcade de Hábitos: un avatar pixel-art que gana experiencia (XP) y sube de nivel cuando el cliente
// registra y cumple sueño, alimentación e hidratación. Todo se calcula a partir de los registros diarios
// que ya existen (no se guarda nada nuevo). Módulo sin estado global salvo la última XP mostrada.
import { ratio } from './habits.js?v=77';

const QUESTS = [
  { id: 'sleep',     label: 'Dormir',      stat: 'SUEÑO',  color: '#ff4d6d', goal: g => `${String(g.sleep).replace('.', ',')} h` },
  { id: 'nutrition', label: 'Comer según tu guía', stat: 'COMIDA', color: '#2ec27e', goal: g => `${g.nutrition}/5` },
  { id: 'water',     label: 'Beber agua',  stat: 'AGUA',   color: '#3a86ff', goal: g => `${String(g.water).replace('.', ',')} L` },
];
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const prevKey = k => { const [y, m, d] = k.split('-').map(Number); return keyOf(new Date(y, m - 1, d - 1, 12)); };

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

export function compute(logs, g, today = keyOf(new Date())){
  const days = Object.keys(logs).filter(k => k <= today).sort();
  let total = 0, streak = 0, bestStreak = 0, prev = null, firstCombo = null;
  const perDay = {};
  let sleepRun = 0, waterRun = 0, bestSleepRun = 0, bestWaterRun = 0;
  for(const k of days){
    const d = dayXP(logs[k], g);
    const consecutive = prev && prevKey(k) === prev;
    streak = d.logged === 3 ? (consecutive && streak ? streak + 1 : 1) : 0;
    const bonus = streak > 1 ? Math.min(25, 5 * (streak - 1)) : 0;
    const sr = ratio('sleep', logs[k], g), wr = ratio('water', logs[k], g);
    sleepRun = sr != null && sr >= 1 ? (consecutive ? sleepRun + 1 : 1) : 0;
    waterRun = wr != null && wr >= 1 ? (consecutive ? waterRun + 1 : 1) : 0;
    bestSleepRun = Math.max(bestSleepRun, sleepRun); bestWaterRun = Math.max(bestWaterRun, waterRun);
    bestStreak = Math.max(bestStreak, streak);
    if(d.combo && !firstCombo) firstCombo = k;
    perDay[k] = { ...d, bonus, xp: d.xp + bonus, streak };
    total += d.xp + bonus; prev = k;
  }
  // La racha de hoy sigue viva si ayer se completó aunque hoy aún no
  const t = perDay[today], y = perDay[prevKey(today)];
  const curStreak = t && t.streak ? t.streak : y ? y.streak : 0;
  const L = levelOf(total);
  const badges = [
    { id: 'first',   icon: '🎮', name: 'Primer registro',   ok: days.some(k => perDay[k].logged) },
    { id: 'combo',   icon: '⭐', name: 'Combo perfecto',    ok: !!firstCombo },
    { id: 'r3',      icon: '🔥', name: 'Racha de 3 días',   ok: bestStreak >= 3 },
    { id: 'r7',      icon: '🔥', name: 'Racha de 7 días',   ok: bestStreak >= 7 },
    { id: 'r30',     icon: '🏆', name: 'Racha de 30 días',  ok: bestStreak >= 30 },
    { id: 'sleep7',  icon: '🌙', name: '7 noches de sueño', ok: bestSleepRun >= 7 },
    { id: 'water7',  icon: '💧', name: '7 días hidratado',  ok: bestWaterRun >= 7 },
    { id: 'lv5',     icon: '🥇', name: 'Nivel 5',           ok: L >= 5 },
    { id: 'lv10',    icon: '👑', name: 'Nivel 10',          ok: L >= 10 },
  ];
  return { total, level: L, tier: tierOf(L), into: total - needFor(L), span: needFor(L + 1) - needFor(L),
    today: t || { xp: 0, parts: {}, combo: 0, met: 0, logged: 0, bonus: 0 }, streak: curStreak, bestStreak, badges };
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
export function cardHTML(A, log, g){
  const mood = moodOf(log, g);
  const msg = { happy: '¡Combo perfecto! Tu personaje está a tope.', tired: 'Tu personaje tiene sueño: esta noche, a dormir a tu hora.',
    thirsty: 'Tu personaje tiene sed: bebe un vaso de agua.', ok: A.today.logged ? 'Sigue así: completa tus misiones de hoy.' : 'Registra tus hábitos de hoy para ganar experiencia.' }[mood];
  return `<div class="ar-screen">
    <div class="ar-top"><span>NV ${A.level}</span><span>${A.tier.title.toUpperCase()}</span><span>🔥 ${A.streak}</span></div>
    <div class="ar-main">
      <div class="ar-avatar ar-${mood}">${avatarSVG(A.level, mood)}<div class="ar-float" aria-hidden="true"></div></div>
      <div class="ar-stats">
        ${QUESTS.map(q => `<div class="ar-stat"><b>${q.stat}</b>${bar(ratio(q.id, log, g), q.color)}</div>`).join('')}
        <div class="ar-xp"><b>XP</b><span class="ar-xpbar"><i style="width:${Math.round(A.into / A.span * 100)}%"></i></span><small>${A.into}/${A.span}</small></div>
        <p class="ar-msg">${msg}</p>
      </div>
    </div>
    <div class="ar-quests"><b class="ar-h">MISIONES DE HOY</b>
      ${QUESTS.map(q => { const r = ratio(q.id, log, g), done = r != null && r >= 1;
        return `<div class="ar-q${done ? ' done' : ''}"><span>${done ? '■' : '□'} ${q.label} ${q.goal(g)}</span><span>+${A.today.parts[q.id] || 0}/25</span></div>`; }).join('')}
      <div class="ar-q${A.today.combo ? ' done' : ''}"><span>${A.today.combo ? '■' : '□'} Combo: las tres</span><span>+${A.today.combo}/20</span></div>
      ${A.today.bonus ? `<div class="ar-q done"><span>■ Racha de ${A.today.streak} días</span><span>+${A.today.bonus}</span></div>` : ''}
    </div>
    <div class="ar-badges"><b class="ar-h">LOGROS ${A.badges.filter(b => b.ok).length}/${A.badges.length}</b>
      <div>${A.badges.map(b => `<span class="ar-badge${b.ok ? ' ok' : ''}" title="${b.name}${b.ok ? '' : ' (bloqueado)'}">${b.ok ? b.icon : '🔒'}</span>`).join('')}</div></div>
    <p class="ar-foot">XP total ${A.total} · Nivel ${A.level + 1} en ${A.span - A.into} XP</p>
  </div>`;
}
