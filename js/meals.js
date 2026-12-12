// Pestaña «Comida» del cliente: menú que su coach personalizó (kcal y macros de su guía de nutrición,
// alergias respetadas), lista de compras con marcas y guía de intercambios. Todo se calcula en el
// dispositivo a partir de coachProfile.nutrition + coachProfile.menu: no hay que guardar el resultado.
import * as MN from './menu.js?v=103';

const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
let tab = 'plan', menu = null, checked = {}, key = '', cache = '';

const load = () => { try{ checked = JSON.parse(localStorage.getItem(key)) || {}; }catch{ checked = {}; } };
const save = () => { try{ localStorage.setItem(key, JSON.stringify(checked)); }catch{} };

export function hasMenu(cp){ return !!(cp && cp.nutrition && cp.nutrition.kcal); }

export function renderMeals(cp, uid){
  const card = document.getElementById('meal-card'); if(!card) return;
  card.hidden = !hasMenu(cp); if(card.hidden) return;
  const k = 'gp.meals.v1.' + (uid || 'guest'); if(k !== key){ key = k; load(); }
  const n = cp.nutrition, m = cp.menu || {};
  menu = MN.computeMenu({ kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat },
    { mealCount: m.mealCount || 4, dishes: m.dishes || MN.stylePicks('tradicional', m.exclude || [], m.mealCount || 4), exclude: m.exclude || [] });
  const sum = `<div><b>${n.kcal}</b><span>kcal/día</span></div><div><b>${n.protein} g</b><span>proteína</span></div>
    <div><b>${n.carbs} g</b><span>carbohidratos</span></div><div><b>${n.fat} g</b><span>grasas</span></div>${n.waterMl ? `<div><b>${(n.waterMl / 1000).toFixed(1).replace('.', ',')} L</b><span>agua los días de entreno</span></div>` : ''}`;
  document.getElementById('ml-summary').innerHTML = sum;
  document.getElementById('ml-allergy').textContent = (m.exclude || []).length
    ? 'Sin: ' + (m.exclude || []).map(id => (MN.ALLERGENS.find(a => a.id === id) || {}).label).filter(Boolean).join(' · ') : '';
  document.querySelectorAll('#ml-tabs [data-mt]').forEach(b => b.classList.toggle('on', b.dataset.mt === tab));
  for(const t of ['plan', 'shop', 'exch']) document.getElementById('ml-' + t).hidden = t !== tab;
  // Cetogénica: el menú tico (arroz, frijoles, tortilla, plátano) no cabe en menos de 50 g de carbohidratos
  if(n.strategy === 'cetogenica'){
    const keto = `<article class="ml-meal"><h3>🥑 Tu guía es cetogénica</h3>
      <p class="ml-dish">Menos de ${n.carbs} g de carbohidratos al día: el menú típico (arroz, frijoles, tortilla, plátano) no encaja.</p>
      <ul><li><span><b>Base de cada comida</b> · carne, pollo, pescado, huevo o queso</span></li><li><span><b>Grasas</b> · aguacate, aceite de oliva, frutos secos y semillas</span></li>
      <li><span><b>Verduras</b> · de hoja, brócoli, coliflor, pepino, chayote, zucchini</span></li><li><span><b>Evita</b> · arroz, pan, tortilla, frijoles, frutas dulces, azúcar y bebidas azucaradas</span></li></ul>
      <p class="ml-tip">💡 Las primeras 1-2 semanas puede costar (gripe keto): bebe agua y no le quites la sal a la comida.</p></article>`;
    ['ml-plan', 'ml-exch'].forEach(id => { document.getElementById(id).innerHTML = keto; });
    document.getElementById('ml-shop-list').innerHTML = ''; document.getElementById('ml-shop-count').textContent = 'Lista de compras no disponible con la guía cetogénica.';
    return;
  }
  document.getElementById('ml-plan').innerHTML = menu.meals.map(ml => `<article class="ml-meal">
    <div class="row-between"><h3>${ml.icon} ${esc(ml.label)}</h3><span class="muted small">${ml.kcal} kcal · ${ml.pct} % del día</span></div>
    <p class="ml-dish">${esc(ml.dish)} <span class="pill">${esc(ml.tag)}</span></p>
    <p class="ml-macros"><span>P ${ml.p} g</span><span>C ${ml.c} g</span><span>G ${ml.f} g</span></p>
    <ul>${ml.items.map(i => `<li><span><b>${i.id === 'cafe_chorreado' ? esc(i.measure) : `${i.grams} g`}</b>${i.id === 'cafe_chorreado' ? '' : ` <em>(${esc(i.measure)})</em>`} · ${esc(i.name)}</span><small>${i.kcal} kcal</small></li>`).join('')}</ul>
    ${ml.removed.length ? `<p class="muted small">Sin ${esc(ml.removed.join(', '))} por tus alergias.</p>` : ''}
    <p class="ml-tip">💡 ${esc(ml.tip)}</p></article>`).join('');
  renderShop();
  document.getElementById('ml-exch').innerHTML = `<p class="muted small">Si hoy no tienes un ingrediente, cámbialo por otro del <b>mismo bloque</b> con la porción indicada: tus calorías y macros casi no cambian.</p>`
    + MN.EXCHANGES.map(g => `<div class="ml-ex"><h3>${g.title}</h3><p class="muted small">${g.sub}</p><table>${g.rows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</table></div>`).join('');
}
function renderShop(){
  let total = 0, done = 0;
  const html = Object.values(menu.shopping).filter(c => c.items.length).map(c => `<div class="ml-shop"><h3>${c.icon} ${c.title}</h3>${c.items.map(i => {
    total++; const on = !!checked[i.id]; if(on) done++;
    return `<label class="${on ? 'done' : ''}"><input type="checkbox" data-shop="${i.id}"${on ? ' checked' : ''}><span>${esc(i.name)}</span><b>${i.id === 'cafe_chorreado' ? esc(i.measure) : `${i.grams} g`}</b><small>${i.id === 'cafe_chorreado' ? '' : esc(i.measure)}</small></label>`; }).join('')}</div>`).join('');
  document.getElementById('ml-shop-list').innerHTML = html;
  document.getElementById('ml-shop-count').textContent = `${done} de ${total} marcados · cantidades de un día`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('#ml-tabs [data-mt]');
  if(b){ tab = b.dataset.mt; if(menu){ document.querySelectorAll('#ml-tabs [data-mt]').forEach(x => x.classList.toggle('on', x === b));
    for(const t of ['plan', 'shop', 'exch']) document.getElementById('ml-' + t).hidden = t !== tab; } return; }
  if(e.target.closest('#ml-clear')){ checked = {}; save(); if(menu) renderShop(); return; }
  if(e.target.closest('#ml-copy') && menu){
    const txt = MN.shoppingText(menu, checked), done = ok => { const el = document.getElementById('ml-copy'); const o = el.textContent; el.textContent = ok ? 'Copiada ✓' : 'No se pudo copiar'; setTimeout(() => el.textContent = o, 1800); };
    (navigator.clipboard ? navigator.clipboard.writeText(txt).then(() => done(true), () => done(false)) : Promise.resolve(done(false)));
  }
});
document.addEventListener('change', e => {
  const c = e.target.closest('[data-shop]'); if(!c) return;
  checked[c.dataset.shop] = c.checked; save(); if(menu) renderShop();
});
