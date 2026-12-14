// Menú costarricense personalizado: motor puro (sin DOM) que escala platos típicos a las metas
// de kcal y macros de cada cliente, respetando alergias/intolerancias, y proyección de peso.
// Lo usan el panel del coach (editar y previsualizar) y la app del cliente (pestaña Comida).
import * as C from './coach_calc.js?v=106';

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

// ---------- Medidas caseras ----------
function cups(c){
  if(c <= 0.18) return '~2 cdas';   if(c <= 0.30) return '~¼ taza';  if(c <= 0.42) return '~⅓ taza';
  if(c <= 0.58) return '~½ taza';   if(c <= 0.71) return '~⅔ taza';  if(c <= 0.87) return '~¾ taza';
  if(c <= 1.12) return '~1 taza';   if(c <= 1.37) return '~1¼ tazas'; if(c <= 1.62) return '~1½ tazas';
  if(c <= 1.87) return '~1¾ tazas';
  return `~${(Math.round(c * 2) / 2).toString().replace('.5', '½')} tazas`;
}
function units(q, one, many){
  const r = Math.max(0.5, Math.round(q * 2) / 2);
  return `${r === 0.5 ? '½' : String(r).replace('.5', '½')} ${r === 1 ? one : many}`;
}

// ---------- Ingredientes (por 100 g listo) ----------
// role: protein | carb | fat | veg | fixed · cat: carnes | feria | granos | lacteos
// a: alérgenos/intolerancias que contiene (lactosa, huevo, frutos_secos, pescado, gluten)
const I = (name, cat, role, p, c, f, step, min, measure, a = []) => ({ name, cat, role, p, c, f, step, min, measure, a });
export const INGREDIENTS = {
  gallo_pinto:      I('gallo pinto tradicional fit', 'granos', 'carb', 5.5, 25, 2.2, 5, 40, g => cups(g / 170)),
  arroz_blanco:     I('arroz blanco cocido', 'granos', 'carb', 2.7, 28, 0.4, 5, 35, g => cups(g / 160)),
  frijoles_negros:  I('frijoles negros arreglados', 'granos', 'carb', 7.5, 19.5, 0.6, 5, 40, g => cups(g / 170)),
  frijoles_molidos: I('frijoles molidos caseros', 'granos', 'carb', 7, 20, 1.5, 5, 35, g => cups(g / 160)),
  garbanzos:        I('garbanzos arreglados', 'granos', 'carb', 8.5, 24, 2.5, 5, 40, g => cups(g / 165)),
  tortilla_maiz:    I('tortilla de maíz', 'granos', 'carb', 5.5, 44, 2.5, 15, 15, g => units(g / 30, 'tortilla', 'tortillas')),
  pan_integral:     I('pan integral artesanal', 'granos', 'carb', 9, 45, 3.5, 15, 15, g => units(g / 30, 'rebanada', 'rebanadas'), ['gluten']),
  galleta_soda:     I('galleta soda integral', 'granos', 'carb', 9.5, 70, 7.5, 7, 14, g => units(g / 28, 'paquete (4 uds)', 'paquetes'), ['gluten']),
  avena:            I('avena en hojuelas', 'granos', 'carb', 13, 66, 6.5, 5, 15, g => g < 35 ? `~${Math.max(1, Math.round(g / 10))} cdas` : cups(g / 90), ['gluten']),
  platano_maduro:   I('plátano maduro al airfryer', 'feria', 'carb', 1.3, 31, 0.4, 5, 30, g => units(g / 160, 'plátano med.', 'plátanos')),
  yuca_cocida:      I('yuca cocida', 'feria', 'carb', 1.4, 37, 0.3, 5, 35, g => units(g / 70, 'trozo med.', 'trozos med.')),
  camote_cocido:    I('camote al airfryer/cocido', 'feria', 'carb', 1.8, 21, 0.2, 5, 40, g => units(g / 80, 'trozo med.', 'trozos med.')),
  banano_criollo:   I('banano criollo', 'feria', 'carb', 1.1, 23, 0.3, 10, 40, g => units(g / 100, 'banano med.', 'bananos')),
  papaya_pina:      I('papaya y piña picada de feria', 'feria', 'carb', 0.6, 12, 0.2, 10, 60, g => cups(g / 155)),
  pina_fresas:      I('piña y fresas locales', 'feria', 'carb', 0.7, 10.5, 0.2, 10, 60, g => cups(g / 150)),
  mango_manzana:    I('mango cele o manzana fresca', 'feria', 'carb', 0.5, 14.5, 0.2, 10, 60, g => units(g / 150, 'unidad med.', 'unidades')),

  pechuga_pollo:    I('pechuga de pollo (cocida)', 'carnes', 'protein', 31, 0, 3.2, 5, 40, g => `~${Math.max(1, Math.round(g / 30))} oz cocidas`, ['carne']),
  posta_magra:      I('posta o falda magra (cocida)', 'carnes', 'protein', 28.5, 0, 5.5, 5, 40, g => `~${Math.max(1, Math.round(g / 30))} oz cocidas`, ['carne']),
  carne_molida_95:  I('carne molida magra 95/5', 'carnes', 'protein', 26.5, 0, 5.2, 5, 40, g => cups(g / 135), ['carne']),
  tilapia_corvina:  I('filete de tilapia o corvina', 'carnes', 'protein', 24.5, 0, 2.2, 5, 50, g => units(g / 130, 'filete med.', 'filetes'), ['pescado']),
  atun_agua:        I('atún en agua escurrido', 'carnes', 'protein', 24, 0, 1, 5, 45, g => units(g / 100, 'lata chica', 'latas chicas'), ['pescado']),
  jamon_pavo:       I('jamón de pechuga de pavo', 'carnes', 'protein', 20, 2, 1.8, 10, 30, g => units(g / 25, 'lonja', 'lonjas'), ['carne']),
  claras_huevo:     I('claras de huevo', 'carnes', 'protein', 11, 0.7, 0.2, 15, 33, g => `~${Math.max(1, Math.round(g / 33))} claras`, ['huevo']),
  huevo_entero:     I('huevo entero', 'carnes', 'fat', 12.6, 0.8, 10.6, 25, 55, g => units(g / 55, 'huevo', 'huevos'), ['huevo']),
  yogur_griego:     I('yogur griego natural 0%', 'lacteos', 'protein', 10, 3.8, 0.4, 10, 60, g => cups(g / 225), ['lactosa']),
  proteina_whey:    I('proteína whey (vainilla/choc)', 'lacteos', 'protein', 78, 7, 4.5, 5, 15, g => units(g / 30, 'scoop', 'scoops'), ['lactosa']),
  queso_turrialba:  I('queso Turrialba fresco', 'lacteos', 'fat', 18, 2.5, 19, 5, 15, g => units(g / 30, 'rebanada', 'rebanadas'), ['lactosa']),
  queso_fresco_light: I('queso fresco semidescremado', 'lacteos', 'fat', 19.5, 2.5, 13, 5, 15, g => units(g / 30, 'rebanada', 'rebanadas'), ['lactosa']),

  tofu:             I('tofu firme', 'carnes', 'protein', 12, 2, 7, 10, 60, g => units(g / 100, 'bloque chico', 'bloques chicos'), ['soya']),
  soya_texturizada: I('soya texturizada hidratada', 'granos', 'protein', 16, 5, 0.5, 10, 60, g => cups(g / 120), ['soya']),
  proteina_vegetal: I('proteína vegetal en polvo', 'granos', 'protein', 75, 8, 4, 5, 15, g => units(g / 30, 'scoop', 'scoops')),
  lentejas:         I('lentejas cocidas con olores', 'granos', 'carb', 9, 20, 0.5, 5, 40, g => cups(g / 190)),
  aguacate:         I('aguacate criollo / Hass', 'feria', 'fat', 2, 8.5, 15, 5, 15, g => g <= 35 ? '~¼ aguacate' : g <= 55 ? '~⅓ aguacate' : g <= 85 ? '~½ aguacate' : g <= 115 ? '~¾ aguacate' : units(g / 150, 'aguacate', 'aguacates')),
  aceite_oliva:     I('aceite de oliva extra virgen', 'granos', 'fat', 0, 0, 100, 1, 2, g => g < 12 ? `~${Math.max(0.5, Math.round(g / 5 * 2) / 2)} cdita` : `~${Math.max(1, Math.round(g / 14 * 2) / 2)} cda`),
  mani_tostado:     I('maní tostado sin sal', 'granos', 'fat', 25, 16, 49, 2, 6, g => `~${Math.max(1, Math.round(g / 10))} cda${g >= 15 ? 's' : ''}`, ['frutos_secos']),
  almendras_mani:   I('almendras o maní natural', 'granos', 'fat', 21, 18, 50, 2, 6, g => `~${Math.max(5, Math.round(g / 1.25))} uds`, ['frutos_secos']),
  semilla_chia:     I('semillas de chía', 'granos', 'fat', 16.5, 42, 31, 2, 4, g => g < 10 ? `~${Math.max(1, Math.round(g / 4))} cdita` : `~${Math.max(1, Math.round(g / 12))} cda`),

  ensalada_repollo: I('ensalada de repollo, tomate y limón', 'feria', 'veg', 1.2, 4.8, 0.2, 10, 70, g => cups(g / 90)),
  pico_gallo:       I('pico de gallo (tomate, cebolla, culantro)', 'feria', 'veg', 1, 4.5, 0.2, 10, 50, g => cups(g / 120)),
  picadillo_chayote: I('picadillo de chayote con olores', 'feria', 'veg', 1.1, 5.5, 0.4, 10, 60, g => cups(g / 130)),
  picadillo_vainica: I('picadillo de vainica y zanahoria', 'feria', 'veg', 1.8, 7, 0.3, 10, 60, g => cups(g / 130)),
  verduras_olla:    I('ayote, chayote y zanahoria (olla)', 'feria', 'veg', 1.2, 7.5, 0.2, 10, 90, g => cups(g / 140)),
  caldo_frijol:     I('caldo negro con culantro y cebolla', 'granos', 'veg', 2.2, 6.5, 0.3, 20, 180, g => cups(g / 240)),
  olores_ceviche:   I('limón, cebolla morada, chile dulce y culantro', 'feria', 'veg', 0.9, 6, 0.2, 10, 60, () => 'al gusto (~½ taza)'),
  tomate_rodajas:   I('tomate fresco en rodajas y orégano', 'feria', 'veg', 0.9, 3.9, 0.2, 10, 50, g => units(g / 80, 'tomate peq.', 'tomates')),
  cafe_chorreado:   I('café chorreado tico sin azúcar', 'granos', 'fixed', 0.1, 0, 0, 240, 240, () => '1 taza (240 ml)'),
};

// ---------- Tiempos de comida ----------
export const SLOTS = {
  3: [ { key:'desayuno', label:'Desayuno', icon:'☀️', w:.28 }, { key:'almuerzo', label:'Almuerzo', icon:'🍛', w:.42 },
       { key:'cena', label:'Cena', icon:'🌙', w:.30 } ],
  4: [ { key:'desayuno', label:'Desayuno', icon:'☀️', w:.25 }, { key:'almuerzo', label:'Almuerzo', icon:'🍛', w:.37 },
       { key:'cafe_pm', label:'Café de la tarde', icon:'☕', w:.13 }, { key:'cena', label:'Cena', icon:'🌙', w:.25 } ],
  5: [ { key:'desayuno', label:'Desayuno', icon:'☀️', w:.23 }, { key:'merienda_am', label:'Merienda AM', icon:'🍍', w:.11 },
       { key:'almuerzo', label:'Almuerzo', icon:'🍛', w:.34 }, { key:'cafe_pm', label:'Café de la tarde', icon:'☕', w:.10 },
       { key:'cena', label:'Cena', icon:'🌙', w:.22 } ],
};
const D = (id, name, tag, tip, items) => ({ id, name, tag, tip, items: items.map(([i, g]) => ({ id: i, grams: g })) });
export const DISHES = {
  desayuno: [
    D('des_pinto', 'Gallo pinto fit con huevos, queso y aguacate', 'Clásico tico', 'Usa sartén antiadherente con spray de aceite y 1 cdita de salsa Lizano: mucho sabor con pocas calorías.',
      [['gallo_pinto',140],['claras_huevo',100],['huevo_entero',55],['queso_turrialba',30],['aguacate',40],['cafe_chorreado',240]]),
    D('des_tortillas', 'Tortillas de maíz con huevo picado y frijoles molidos', 'Tradicional de feria', 'Tuesta las tortillas en comal seco (sin margarina) y prepara el pico de gallo con limón ácido.',
      [['tortilla_maiz',60],['frijoles_molidos',80],['claras_huevo',115],['huevo_entero',55],['queso_fresco_light',35],['pico_gallo',70],['cafe_chorreado',240]]),
    D('des_avena', 'Avena con banano criollo, yogur y proteína', 'Alto en proteína', 'Deja la avena remojando desde la noche anterior con canela, chía y yogur griego para una textura cremosa.',
      [['avena',45],['banano_criollo',90],['proteina_whey',25],['yogur_griego',120],['semilla_chia',12],['almendras_mani',12],['cafe_chorreado',240]]),
    D('des_rancheros', 'Huevos rancheros ticos sobre tortilla con aguacate', 'Práctico y saciante', 'Sofríe tomate, chile dulce y cebolla en agua con un toque de achiote: salsa ranchera sin exceso de aceite.',
      [['tortilla_maiz',60],['frijoles_negros',75],['claras_huevo',130],['huevo_entero',55],['aguacate',50],['tomate_rodajas',90],['cafe_chorreado',240]]),
    D('des_tofu_pinto', 'Gallo pinto con tofu revuelto y aguacate', 'Vegano', 'Desmenuza el tofu en sartén con cúrcuma, cebolla y chile dulce: queda como huevo revuelto.',
      [['gallo_pinto',140],['tofu',70],['proteina_vegetal',20],['aguacate',45],['pico_gallo',70],['cafe_chorreado',240]]),
    D('des_avena_veg', 'Avena con banano, proteína vegetal y chía', 'Vegano', 'Cocínala con agua o bebida vegetal y canela; la proteína se agrega al final para que no se corte.',
      [['avena',50],['banano_criollo',90],['proteina_vegetal',25],['semilla_chia',12],['mani_tostado',12],['cafe_chorreado',240]]),
  ],
  merienda_am: [
    D('mam_fruta_yogur', 'Fruta de feria con yogur griego y chía', 'Fresco y ligero', 'Pica papaya y piña de la feria para toda la semana; la chía hidrata y prolonga la saciedad.',
      [['papaya_pina',160],['yogur_griego',150],['semilla_chia',10],['mani_tostado',8]]),
    D('mam_gallito_pavo', 'Gallito rápido de jamón de pavo y queso fresco', 'Práctico / oficina', 'Ideal para llevar envuelto en papel aluminio o en tupper; sirve frío con pico de gallo.',
      [['tortilla_maiz',45],['jamon_pavo',75],['queso_fresco_light',30],['pico_gallo',50]]),
    D('mam_batido', 'Batido de proteína, banano criollo y avena', 'Pre / post entreno', 'Licúa con hielo y una pizca de café o canela para un batido espeso sin azúcar añadida.',
      [['proteina_whey',25],['banano_criollo',80],['avena',20],['mani_tostado',10]]),
    D('mam_mango_mani', 'Mango o manzana con maní y huevo duro', 'Feria económico', 'Acompaña el mango con limón y una pizca de sal; cocina varios huevos duros el domingo.',
      [['mango_manzana',150],['claras_huevo',90],['huevo_entero',55],['mani_tostado',12]]),
    D('mam_veg_batido', 'Batido tropical de piña, banano y proteína vegetal', 'Vegano', 'Licúa con hielo y un chorrito de limón; si sobra, congélalo en moldes.',
      [['pina_fresas',120],['banano_criollo',80],['proteina_vegetal',25],['semilla_chia',10]]),
    D('mam_veg_gallito', 'Gallito de frijol y tofu con aguacate', 'Vegano', 'Dora el tofu en comal seco con un toque de salsa Lizano antes de armar el gallito.',
      [['tortilla_maiz',45],['frijoles_molidos',70],['tofu',35],['proteina_vegetal',12],['aguacate',30]]),
  ],
  almuerzo: [
    D('alm_casado_pollo', 'Casado fit de pollo a la plancha y maduro al airfryer', 'Clásico tico', 'Hornea el plátano maduro 10 min a 180 °C sin freírlo; adereza la ensalada solo con limón y culantro.',
      [['pechuga_pollo',140],['arroz_blanco',110],['frijoles_negros',90],['platano_maduro',65],['picadillo_chayote',80],['ensalada_repollo',90],['aguacate',45],['aceite_oliva',5]]),
    D('alm_arroz_pollo', 'Arroz con pollo tico alto en proteína', 'Alto en proteína', 'Pechuga mechada generosa, achiote natural y muchos olores (chile dulce, apio, culantro) para dar volumen.',
      [['pechuga_pollo',165],['arroz_blanco',125],['frijoles_molidos',85],['ensalada_repollo',110],['aguacate',55],['aceite_oliva',6]]),
    D('alm_olla_carne', 'Olla de carne magra con arroz', 'Feria del agricultor', 'Desgrasa el caldo refrigerándolo y retirando la capa sólida; elige posta o falda limpia.',
      [['posta_magra',150],['yuca_cocida',75],['camote_cocido',85],['arroz_blanco',80],['verduras_olla',160],['aguacate',50],['aceite_oliva',4]]),
    D('alm_tilapia', 'Filete de tilapia o corvina a la plancha estilo casado', 'Ligero y magro', 'Marina el filete 15 min con ajo, limón y culantro; cocínalo en sartén bien caliente para que dore.',
      [['tilapia_corvina',170],['arroz_blanco',120],['frijoles_negros',95],['ensalada_repollo',100],['aguacate',60],['aceite_oliva',6]]),
    D('alm_bistec', 'Bistec encebollado magro con arroz, frijoles y vainica', 'Clásico de soda', 'Carameliza la cebolla con un chorrito de agua y salsa inglesa en vez de aceite; pide lomo o posta delgada.',
      [['posta_magra',150],['arroz_blanco',115],['frijoles_negros',90],['picadillo_vainica',90],['ensalada_repollo',80],['aguacate',45],['aceite_oliva',5]]),
    D('alm_veg_lentejas', 'Casado vegano de lentejas, tofu a la plancha y maduro', 'Vegano', 'Cocina las lentejas con culantro coyote, apio y chile dulce; el tofu marinado con limón y ajo se dora en pocos minutos.',
      [['lentejas',120],['tofu',70],['soya_texturizada',60],['arroz_blanco',100],['platano_maduro',65],['picadillo_vainica',90],['ensalada_repollo',90],['aguacate',45],['aceite_oliva',5]]),
    D('alm_veg_soya', 'Picadillo de soya con arroz y frijoles', 'Vegano', 'Hidrata la soya en caldo de verduras y sofríela con ajo, achiote y comino como si fuera carne molida.',
      [['soya_texturizada',120],['arroz_blanco',110],['frijoles_negros',90],['picadillo_chayote',100],['ensalada_repollo',80],['aguacate',45],['aceite_oliva',5]]),
    D('alm_veg_huevo', 'Casado vegetariano con huevo y queso a la plancha', 'Vegetariano', 'Dora el queso fresco en sartén antiadherente sin aceite y sirve el huevo estrellado con spray.',
      [['claras_huevo',100],['huevo_entero',55],['queso_fresco_light',60],['arroz_blanco',110],['frijoles_negros',90],['platano_maduro',65],['ensalada_repollo',90],['aguacate',40]]),
  ],
  cafe_pm: [
    D('cpm_cafe_turrialba', 'Café chorreado con pan integral, queso y tomate', 'Hora del café tico', 'Tuesta el pan y gratina ligeramente el queso con rodajas de tomate y orégano.',
      [['pan_integral',45],['queso_turrialba',35],['jamon_pavo',50],['tomate_rodajas',60],['cafe_chorreado',240]]),
    D('cpm_gallo_pollo', 'Gallo de pollo mechado en tortilla con aguacate', 'Práctico / oficina', 'Aprovecha el pollo mechado sobrante del almuerzo con chile dulce picado y limón.',
      [['tortilla_maiz',45],['pechuga_pollo',65],['aguacate',35],['pico_gallo',50],['cafe_chorreado',240]]),
    D('cpm_garbanzos_atun', 'Garbanzos arreglados con atún, culantro y galleta soda', 'Alto en proteína', 'Mezcla atún bien escurrido con garbanzos, cebolla morada, culantro y limón; fresco y económico.',
      [['garbanzos',75],['atun_agua',80],['galleta_soda',21],['aceite_oliva',6],['pico_gallo',50]]),
    D('cpm_yogur_frutas', 'Yogur griego con piña o fresas, avena y almendras', 'Dulce saludable', 'Endulza solo con canela o fruta bien madura; ideal si te da antojo de dulce a media tarde.',
      [['yogur_griego',140],['pina_fresas',110],['avena',20],['almendras_mani',12]]),
    D('cpm_veg_hummus', 'Tortilla con hummus de garbanzo, tofu y tomate', 'Vegano', 'Licúa el garbanzo con limón, ajo y un chorrito de aceite; rinde para varios días en el refri.',
      [['garbanzos',75],['tofu',50],['proteina_vegetal',15],['tortilla_maiz',45],['tomate_rodajas',60],['aceite_oliva',6],['cafe_chorreado',240]]),
    D('cpm_veg_queso', 'Pan integral con queso, yogur y tomate', 'Vegetariano', 'Tuesta el pan, gratina el queso con orégano y acompaña con el yogur natural.',
      [['pan_integral',45],['queso_turrialba',30],['yogur_griego',120],['tomate_rodajas',60],['cafe_chorreado',240]]),
  ],
  cena: [
    D('cen_sopa_negra', 'Sopa negra fit con pollo y huevo duro', 'Clásico nocturno', 'Tuesta la tortilla en el airfryer para darle textura a la sopa; agrega culantro y cebolla picada.',
      [['caldo_frijol',260],['frijoles_negros',95],['pechuga_pollo',100],['huevo_entero',55],['tortilla_maiz',45],['aguacate',45]]),
    D('cen_picadillo_carne', 'Picadillo de chayote o vainica con carne molida magra', 'Feria y hogar', 'Cocina la carne con ajo, achiote y comino sin aceite extra; acompaña con tortilla recién palmeada.',
      [['carne_molida_95',130],['picadillo_chayote',140],['tortilla_maiz',60],['queso_fresco_light',35],['aguacate',40]]),
    D('cen_ceviche', 'Ceviche fresco de tilapia o corvina con camote al airfryer', 'Alto en proteína', 'Corta el camote en bastones finos y dóralos 15 min en el airfryer; el ceviche es ligero para dormir.',
      [['tilapia_corvina',165],['camote_cocido',130],['olores_ceviche',90],['aguacate',65],['aceite_oliva',5]]),
    D('cen_gallos_pollo', 'Gallos de pollo mechado con repollo y aguacate', 'Práctico y rápido', 'Arma los gallos abiertos tipo taco con abundante ensalada de repollo con limón para saciarte.',
      [['pechuga_pollo',135],['tortilla_maiz',75],['ensalada_repollo',110],['pico_gallo',60],['aguacate',55],['aceite_oliva',4]]),
    D('cen_veg_sopa', 'Sopa negra vegana con tofu y tortilla', 'Vegano', 'Sustituye el huevo duro por tofu en cubos; agrega abundante culantro y cebolla picada.',
      [['caldo_frijol',260],['frijoles_negros',95],['tofu',70],['soya_texturizada',60],['tortilla_maiz',45],['aguacate',45]]),
    D('cen_veg_picadillo', 'Picadillo de chayote con soya y tortilla', 'Vegano', 'Cocina la soya con ajo, achiote y comino; acompaña con tortilla recién palmeada.',
      [['soya_texturizada',110],['picadillo_chayote',140],['tortilla_maiz',60],['aguacate',40],['aceite_oliva',4]]),
    D('cen_veg_tortilla', 'Tortilla de vegetales con queso, camote y ensalada', 'Vegetariano', 'Mezcla vainica, chayote y cebolla picados con el huevo; cuaja a fuego bajo con tapa.',
      [['claras_huevo',130],['huevo_entero',55],['queso_fresco_light',35],['camote_cocido',130],['ensalada_repollo',100],['aguacate',40]]),
  ],
};

// Perfiles de menú: índice del plato por tiempo de comida
export const STYLES = {
  tradicional: { label:'Tico tradicional fit', sub:'Pinto, casado, sopa',     picks:{ desayuno:0, merienda_am:0, almuerzo:0, cafe_pm:0, cena:0 } },
  deportivo:   { label:'Alto en proteína',     sub:'Recuperación muscular',   picks:{ desayuno:2, merienda_am:2, almuerzo:1, cafe_pm:2, cena:2 } },
  feria:       { label:'Feria del agricultor', sub:'Económico y local',       picks:{ desayuno:1, merienda_am:3, almuerzo:2, cafe_pm:3, cena:1 } },
  oficina:     { label:'Práctico / oficina',   sub:'Rápido en tupper',        picks:{ desayuno:3, merienda_am:1, almuerzo:3, cafe_pm:1, cena:3 } },
};
export const ALLERGENS = [
  { id:'lactosa', label:'Lácteos / lactosa' }, { id:'huevo', label:'Huevo' }, { id:'frutos_secos', label:'Maní y frutos secos' },
  { id:'pescado', label:'Pescado' }, { id:'gluten', label:'Gluten (pan, galleta, avena)' }, { id:'soya', label:'Soya (tofu, soya)' },
  { id:'carne', label:'Carne y pollo' },
];
// Dietas: conjuntos de exclusión
export const DIETS = { vegetariana:{ label:'Vegetariana', ex:['carne','pescado'] }, vegana:{ label:'Vegana', ex:['carne','pescado','huevo','lactosa'] } };
// Texto libre del cuestionario ("lactosa, maní") → ids de exclusión
export function allergensFromText(txt = ''){
  const t = String(txt).toLowerCase(), out = [];
  const has = (...w) => w.some(x => t.includes(x));
  if(has('lact', 'leche', 'lácte', 'lacte', 'queso', 'yogur')) out.push('lactosa');
  if(has('huevo')) out.push('huevo');
  if(has('maní', 'mani', 'nuez', 'nueces', 'almendra', 'frutos secos', 'marañón')) out.push('frutos_secos');
  if(has('pescado', 'marisco', 'atún', 'atun', 'tilapia')) out.push('pescado');
  if(has('soya', 'soja')) out.push('soya');
  if(has('gluten', 'celiaq', 'celíaq', 'trigo')) out.push('gluten');
  return out;
}
export function dietExclusions(types = []){ return [...new Set(types.flatMap(t => (DIETS[t] || {}).ex || []))]; }

// Plato adaptado a las exclusiones: quita lo que contiene el alérgeno y lo anota
function adapt(dish, exclude){
  const removed = [];
  const items = dish.items.filter(it => {
    const bad = INGREDIENTS[it.id].a.some(a => exclude.includes(a));
    if(bad) removed.push(INGREDIENTS[it.id].name);
    return !bad;
  });
  return { items, removed };
}
// Elige el plato: el pedido si es compatible; si no, el compatible más cercano; si no hay, el que menos quita
export function resolveDish(slotKey, wanted, exclude = []){
  const bank = DISHES[slotKey], n = bank.length;
  const w = ((wanted ?? 0) % n + n) % n;
  const order = Array.from({ length: n }, (_, k) => (w + k) % n);
  const rated = order.map(i => ({ i, ...adapt(bank[i], exclude) }));
  const best = rated.find(r => !r.removed.length) || rated.reduce((a, b) => b.removed.length < a.removed.length ? b : a);
  return { idx: best.i, ...best };
}
export function stylePicks(style, exclude = [], mealCount = 4){
  const base = (STYLES[style] || STYLES.tradicional).picks, out = {};
  for(const s of SLOTS[mealCount] || SLOTS[4]) out[s.key] = resolveDish(s.key, base[s.key], exclude).idx;
  return out;
}

// ---------- Cálculo del menú ----------
const macrosOf = (id, g) => {
  const d = INGREDIENTS[id], f = g / 100, p = d.p * f, c = d.c * f, fa = d.f * f;
  return { p, c, f: fa, kcal: p * 4 + c * 4 + fa * 9 };
};

/**
 * target: { kcal, protein, carbs, fat }  ·  opts: { mealCount, dishes:{slot:idx}, exclude:[ids] }
 * Escala los ingredientes por rol (proteína, carbohidrato, grasa) con un sistema 3×3, redondea a pasos
 * prácticos y afina; los vegetales y el café no se escalan. Devuelve comidas, totales, cumplimiento y compras.
 */
export function computeMenu(target, opts = {}){
  const mealCount = [3, 4, 5].includes(opts.mealCount) ? opts.mealCount : 4;
  const exclude = opts.exclude || [];
  const tKcal = Math.max(800, target.kcal), tP = Math.max(30, target.protein), tC = Math.max(10, target.carbs), tF = Math.max(15, target.fat);

  const meals = SLOTS[mealCount].map(slot => {
    const pick = resolveDish(slot.key, (opts.dishes || {})[slot.key], exclude);
    const dish = DISHES[slot.key][pick.idx];
    const base = pick.items.reduce((s, it) => s + macrosOf(it.id, it.grams).kcal, 0);
    const pre = base > 0 ? clamp(tKcal * slot.w / base, 0.45, 2.4) : 1;
    const items = pick.items.map(it => {
      const role = INGREDIENTS[it.id].role;
      const g = role === 'fixed' ? it.grams : role === 'veg' ? it.grams * clamp(pre, 0.75, 1.35) : it.grams * pre;
      return { id: it.id, role, baseG: g, grams: g };
    });
    return { slot, dish, idx: pick.idx, removed: pick.removed, items };
  });

  // Vectores por rol y resolución de multiplicadores (Cramer + refinamiento iterativo)
  const vec = { protein:{p:0,c:0,f:0}, carb:{p:0,c:0,f:0}, fat:{p:0,c:0,f:0}, fixed:{p:0,c:0,f:0} };
  meals.forEach(m => m.items.forEach(it => {
    const x = macrosOf(it.id, it.baseG), b = vec[['protein','carb','fat'].includes(it.role) ? it.role : 'fixed'];
    b.p += x.p; b.c += x.c; b.f += x.f;
  }));
  const rP = Math.max(5, tP - vec.fixed.p), rC = Math.max(0, tC - vec.fixed.c), rF = Math.max(5, tF - vec.fixed.f);
  let aP = 1, aC = 1, aF = 1;
  const det = m => m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1]) - m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0]) + m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
  const A = [[vec.protein.p, vec.carb.p, vec.fat.p], [vec.protein.c, vec.carb.c, vec.fat.c], [vec.protein.f, vec.carb.f, vec.fat.f]];
  const Dt = det(A);
  if(Math.abs(Dt) > 1e-3){
    const col = (k, r) => A.map((row, i) => row.map((v, j) => j === k ? r[i] : v));
    const r = [rP, rC, rF], x = [0, 1, 2].map(k => det(col(k, r)) / Dt);
    if(x.every(Number.isFinite)){ aP = clamp(x[0], .25, 3.2); aC = clamp(x[1], .15, 3.2); aF = clamp(x[2], .2, 3.5); }
  }
  for(let k = 0; k < 25; k++){
    if(vec.protein.p > .5) aP = clamp((rP - aC*vec.carb.p - aF*vec.fat.p) / vec.protein.p, .2, 3.5);
    if(vec.carb.c > .5)    aC = clamp((rC - aP*vec.protein.c - aF*vec.fat.c) / vec.carb.c, .12, 3.5);
    if(vec.fat.f > .5)     aF = clamp((rF - aP*vec.protein.f - aC*vec.carb.f) / vec.fat.f, .15, 3.8);
  }
  const scale = { protein: aP, carb: aC, fat: aF, veg: 1, fixed: 1 };
  meals.forEach(m => m.items.forEach(it => {
    const d = INGREDIENTS[it.id];
    if(d.role === 'fixed'){ it.grams = d.min; return; }
    const step = d.step || 5, minG = d.role === 'veg' ? d.min : Math.max(step, Math.round(d.min * (d.role === 'fat' ? .2 : .45) / step) * step);
    it.grams = Math.max(minG, Math.round(it.baseG * (scale[it.role] || 1) / step) * step);
  }));

  const totals = () => {
    const t = { p:0, c:0, f:0, kcal:0 };
    meals.forEach(m => m.items.forEach(it => { const x = macrosOf(it.id, it.grams); t.p += x.p; t.c += x.c; t.f += x.f; t.kcal += x.kcal; }));
    return t;
  };
  // Micro-ajuste tras el redondeo: mueve el ingrediente que más aporta de cada rol
  const key = { protein:'p', carb:'c', fat:'f' };
  const best = role => { let b = null, mx = -1; meals.forEach(m => m.items.forEach(it => {
    if(it.role !== role) return; const s = INGREDIENTS[it.id][key[role]] * it.grams; if(s > mx){ mx = s; b = it; } })); return b; };
  for(let pass = 0; pass < 8; pass++){
    const t = totals(), err = { protein: tP - t.p, carb: tC - t.c, fat: tF - t.f }, tol = { protein: 2.5, carb: 3.5, fat: 1.8 };
    if(Object.keys(err).every(r => Math.abs(err[r]) <= tol[r])) break;
    for(const role of ['protein', 'carb', 'fat']){
      if(Math.abs(err[role]) <= tol[role]) continue;
      const it = best(role); if(!it) continue;
      const d = INGREDIENTS[it.id], steps = Math.round(err[role] / Math.max(d[key[role]], 1) * 100 / d.step);
      if(steps) it.grams = Math.max(d.step, it.grams + Math.sign(steps) * d.step * Math.min(Math.abs(steps), 2));
    }
  }

  const tot = totals(), shop = {};
  const out = meals.map(m => {
    let kcal = 0, p = 0, c = 0, f = 0;
    const items = m.items.map(it => {
      const d = INGREDIENTS[it.id], x = macrosOf(it.id, it.grams);
      kcal += x.kcal; p += x.p; c += x.c; f += x.f;
      (shop[it.id] ||= { id: it.id, name: d.name, cat: d.cat, grams: 0 }).grams += it.grams;
      return { id: it.id, name: d.name, grams: it.grams, measure: d.measure(it.grams), role: d.role, kcal: Math.round(x.kcal) };
    });
    return { key: m.slot.key, label: m.slot.label, icon: m.slot.icon, dish: m.dish.name, tag: m.dish.tag, tip: m.dish.tip,
      idx: m.idx, count: DISHES[m.slot.key].length, removed: m.removed, kcal: Math.round(kcal), p: Math.round(p), c: Math.round(c),
      f: Math.round(f), pct: tot.kcal ? Math.round(kcal / tot.kcal * 100) : Math.round(m.slot.w * 100), items };
  });
  const cats = { carnes:{ title:'Carnes, huevos y proteína vegetal', icon:'🍗', items:[] }, feria:{ title:'Feria del agricultor', icon:'🥑', items:[] },
                 granos:{ title:'Granos y abarrotes', icon:'🫘', items:[] }, lacteos:{ title:'Lácteos', icon:'🧀', items:[] } };
  Object.values(shop).forEach(s => cats[s.cat].items.push({ id: s.id, name: s.name, grams: Math.round(s.grams), measure: INGREDIENTS[s.id].measure(Math.round(s.grams)) }));
  const comp = { kcal: Math.round(tot.kcal / tKcal * 100), p: Math.round(tot.p / tP * 100), c: Math.round(tot.c / tC * 100), f: Math.round(tot.f / tF * 100) };
  return { meals: out, totals: { kcal: Math.round(tot.kcal), p: Math.round(tot.p), c: Math.round(tot.c), f: Math.round(tot.f) },
    comp, exact: comp.kcal >= 96 && comp.kcal <= 104 && comp.p >= 95 && comp.p <= 105 && comp.c >= 94 && comp.c <= 106 && comp.f >= 94 && comp.f <= 106,
    shopping: cats, dishes: Object.fromEntries(meals.map(m => [m.slot.key, m.idx])) };
}

export const shoppingText = (menu, checked = {}) => ['LISTA DE COMPRAS', ...Object.values(menu.shopping).filter(c => c.items.length).flatMap(c =>
  ['', c.title.toUpperCase(), ...c.items.map(i => `${checked[i.id] ? '[x]' : '[ ]'} ${i.name} — ${i.id === 'cafe_chorreado' ? i.measure : `${i.grams} g (${i.measure})`}`)])].join('\n');

// ---------- Guía de intercambios ----------
export const EXCHANGES = [
  { title:'Carbohidratos', sub:'1 intercambio ≈ 20-22 g de carbohidratos (~100-110 kcal)', cls:'c', rows:[
    ['Arroz blanco o integral cocido','80 g (~½ taza)'], ['Frijoles negros o rojos cocidos','100 g (~½ taza)'], ['Gallo pinto fit','90 g (~½ taza)'],
    ['Tortilla de maíz','45 g (1½ tortillas)'], ['Plátano maduro (airfryer u horno)','75 g (~⅓ plátano)'], ['Yuca cocida','65 g (~1 trozo)'],
    ['Camote asado o cocido','100 g (~1 trozo grande)'], ['Avena en hojuelas (cruda)','30 g (~3 cdas)'], ['Banano criollo / piña / papaya','95 g banano · 180 g fruta'] ] },
  { title:'Proteínas', sub:'1 intercambio ≈ 20-22 g de proteína (~100-145 kcal)', cls:'p', rows:[
    ['Pechuga de pollo cocida','70 g (~½ pechuga)'], ['Posta o falda magra cocida','75 g'], ['Carne molida magra 95/5','80 g cocida'],
    ['Filete de tilapia o corvina','90 g (~1 filete pequeño)'], ['Atún en agua escurrido','90 g (~1 lata chica)'], ['Huevos','1 entero + 4 claras'],
    ['Queso Turrialba o fresco','100 g (~3 rebanadas)'], ['Yogur griego natural 0%','200 g (~¾ taza)'], ['Proteína whey','28 g (~1 scoop)'] ] },
  { title:'Grasas saludables', sub:'1 intercambio ≈ 10 g de grasa (~90-105 kcal)', cls:'f', rows:[
    ['Aguacate Hass o criollo','65 g (~½ mediano)'], ['Aceite de oliva','10 g (2 cditas)'], ['Maní tostado sin sal','20 g (~2 cdas)'],
    ['Almendras o marañón','20 g (~16 almendras)'], ['Mantequilla de maní natural','20 g (~1 cda)'], ['Chía o linaza','30 g (~2½ cdas)'],
    ['Queso Turrialba (como grasa)','50 g (~1½ rebanada)'], ['Yema de huevo extra','2 yemas'] ] },
];

// ---------- Proyección de peso ----------
// Lineal: 7 700 kcal/kg. Adaptativa: recalcula el gasto cada semana al bajar de peso.
// p: { sex, age, weightKg, heightCm, bodyFat, formula, activity (id), goalKg, kcal }
export function projection(p, maxWeeks = 104){
  const f = (C.ACTIVITY.find(a => a.id === p.activity) || C.ACTIVITY[2]).f;
  if(!(p.goalKg > 0) || !(p.weightKg > 0) || !(p.kcal > 0)) return null;
  const b0 = C.bmr(p); if(b0 == null) return null;
  const goingDown = p.goalKg < p.weightKg;
  const deficit0 = b0 * f - p.kcal;
  if(goingDown ? deficit0 <= 15 : deficit0 >= -15) return { valid: false, reason: goingDown ? 'sin déficit' : 'sin superávit', deficit: Math.round(deficit0) };
  const dir = goingDown ? 1 : -1;
  const weekly = Math.abs(deficit0) * 7 / 7700;
  const linear = Math.ceil(Math.abs(p.weightKg - p.goalKg) / weekly);
  const series = [p.weightKg];
  let w = p.weightKg, lbm = p.bodyFat ? p.weightKg * (1 - p.bodyFat / 100) : null, goalWeek = null, stalled = false;
  for(let k = 1; k <= maxWeeks; k++){
    const bm = C.bmr({ ...p, weightKg: w, bodyFat: lbm && w ? 100 * (1 - lbm / w) : p.bodyFat });
    const d = (bm * f - p.kcal) * dir;
    if(d <= 15){ stalled = true; series.push(w); continue; }
    const step = d * 7 / 7700;
    const next = w - dir * step;
    if((goingDown && next <= p.goalKg) || (!goingDown && next >= p.goalKg)){
      goalWeek = k - 1 + clamp(Math.abs(w - p.goalKg) / step, 0, 1); w = p.goalKg; series.push(w); break;
    }
    if(lbm && goingDown) lbm = Math.max(20, lbm - step * .15);
    w = next; series.push(w);
  }
  return { valid: true, weeklyKg: +(weekly * dir).toFixed(2), linearWeeks: linear, goalWeek, stalled, series, goingDown };
}
