// Cuestionario de conocimiento del cliente (anamnesis ampliada).
// Un único esquema alimenta el asistente del cliente (onboarding.html) y el editor del coach
// (panel). Las respuestas se guardan en clients_dossier/{uid}.intake = { seccion: { campo: valor } }.
import { EQUIPMENT_DETAIL } from './exercises.js?v=109';
import { SPORTS, SPORT_ORDER, guessSport } from './sports.js?v=109';

const o = (...pairs) => pairs.map(p => Array.isArray(p) ? p : [p, p]);
const WEEKDAYS = o(['1','Lun'],['2','Mar'],['3','Mié'],['4','Jue'],['5','Vie'],['6','Sáb'],['0','Dom']);
const SPORT_OPTS = [...SPORT_ORDER.map(id => [id, SPORTS[id].label]), ['otro', 'Otro']];
// Preguntas del deporte: solo si el deporte importa para este cliente (objetivo de rendimiento, le gustan los deportes
// o ya escribió alguno). Cuestionario adaptativo: cada respuesta tiene un destino en el plan.
const SPORT_WHEN = { any: [{ s:'objetivos', k:'objective', eq:'rendimiento' }, { s:'experiencia', k:'sports', filled:true }, { s:'gustos', k:'likes', has:'deporte' }] };
const HAS_SPORT = { s:'experiencia', k:'sportMain', filled:true };
const ZONES = o(['rodilla','Rodilla'],['hombro','Hombro'],['espalda','Espalda alta'],['lumbar','Zona lumbar'],['cadera','Cadera'],
  ['tobillo','Tobillo'],['muñeca','Muñeca'],['cuello','Cuello'],['codo','Codo']);

export const INTAKE = [
  { id:'personal', title:'Sobre ti', lead:'Lo básico para ajustar cargas, volumen y recuperación.', fields:[
    { k:'age', t:'number', label:'Edad', min:10, max:100, unit:'años', req:true },
    { k:'sex', t:'choice', label:'Sexo', opts:o(['F','Mujer'],['M','Hombre'],['','Prefiero no decirlo']) },
    { k:'heightCm', t:'number', label:'Estatura', min:120, max:230, unit:'cm' },
    { k:'weightKg', t:'number', label:'Peso aproximado', min:30, max:250, step:0.5, unit:'kg' },
    { k:'occupation', t:'text', label:'Ocupación', ph:'ej. contadora, estudiante, chofer…' },
  ]},
  { id:'objetivos', title:'Tus objetivos', lead:'Qué quieres lograr, para cuándo y por qué es importante para ti.', fields:[
    { k:'objective', t:'choice', label:'Objetivo principal', req:true, opts:o(['salud','Salud y bienestar'],['estetica','Verme mejor / recomposición'],
      ['hipertrofia','Ganar músculo'],['fuerza','Ganar fuerza'],['rendimiento','Rendir más en mi deporte'],['perdida_grasa','Perder grasa']) },
    { k:'secondary', t:'multi', label:'Objetivos secundarios', opts:o(['movilidad','Movilidad'],['postura','Postura'],['energia','Más energía'],
      ['resistencia','Resistencia'],['dolor','Reducir dolor'],['prevencion','Prevenir lesiones'],['sueno','Dormir mejor'],['estres','Reducir estrés'],['confianza','Confianza en mí']) },
    { k:'goalText', t:'textarea', label:'¿Qué quieres lograr exactamente?', ph:'ej. bajar 6 kg, correr 10 km, hacer 5 dominadas, cargar a mi hijo sin dolor' },
    { k:'horizon', t:'choice', label:'¿En cuánto tiempo?', opts:o(['1-3','1 a 3 meses'],['3-6','3 a 6 meses'],['6-12','6 a 12 meses'],['12+','Más de un año'],['sin_prisa','Sin prisa']) },
    { k:'whyNow', t:'textarea', label:'¿Por qué ahora? ¿Qué cambió?', ph:'Lo que te hizo decidir empezar' },
    { k:'successSign', t:'textarea', label:'¿Cómo sabrás que lo lograste?', ph:'ej. me queda la ropa, subo escaleras sin cansarme, termino mi primera carrera' },
    { k:'event', t:'text', label:'¿Tienes alguna fecha importante?', ph:'boda, competencia, viaje, vacaciones…' },
    { k:'eventDate', t:'date', label:'¿Qué día es?', when:{ s:'objetivos', k:'event', filled:true }, hint:'Tu plan se organiza para que llegues en tu mejor momento a esa fecha.' },
  ]},
  { id:'salud', title:'Salud', lead:'Para entrenar seguro. Si algo requiere autorización médica, tu coach te lo dirá.', fields:[
    { k:'conditions', t:'multi', label:'¿Tienes alguna de estas condiciones?', other:true, opts:o(['ninguna','Ninguna'],['hipertension','Presión alta'],
      ['diabetes','Diabetes'],['cardiaco','Problema cardíaco'],['asma','Asma'],['epoc','EPOC / bronquitis crónica / enfisema'],['colesterol','Colesterol alto'],['tiroides','Tiroides'],
      ['osteoporosis','Osteoporosis / osteopenia'],['artrosis','Artrosis'],['hernia','Hernia discal'],['embarazo','Embarazo actual'],
      ['posparto','Posparto (último año)'],['higado_graso','Hígado graso'],['prediabetes','Prediabetes / resistencia a la insulina'],
      ['sop','Síndrome de ovario poliquístico (SOP)'],['ansiedad','Ansiedad o depresión']) },
    { k:'medications', t:'textarea', label:'Medicamentos que tomas', ph:'nombre y para qué (opcional)' },
    { k:'surgeries', t:'textarea', label:'Cirugías u hospitalizaciones', ph:'qué y cuándo' },
    { k:'injuryZones', t:'multi', label:'Zonas con lesión o molestia (actual o pasada)', opts:ZONES },
    { k:'injuries', t:'textarea', label:'Cuéntanos de esas lesiones', ph:'qué pasó, cuándo y cómo está hoy' },
    { k:'painNow', t:'scale', label:'Dolor actual al moverte', min:0, max:10, lo:'Sin dolor', hi:'Máximo' },
    { k:'medicalClearance', t:'choice', label:'Autorización médica para hacer ejercicio', opts:o(['si','Sí, la tengo'],['no_necesito','No la necesito'],['pendiente','Debo consultarlo']) },
    { k:'cycle', t:'choice', label:'Ciclo menstrual', when:{ s:'personal', k:'sex', eq:'F' }, opts:o(['regular','Regular'],['irregular','Irregular'],
      ['hormonal','Anticonceptivo hormonal'],['menopausia','Perimenopausia / menopausia'],['embarazo','Embarazo'],['nd','Prefiero no decirlo']) },
    { k:'smoke', t:'choice', label:'¿Fumas?', opts:o(['no','No'],['ocasional','Ocasionalmente'],['diario','A diario']) },
    { k:'alcohol', t:'choice', label:'Alcohol', opts:o(['nunca','Nunca'],['ocasional','Ocasional'],['semanal','Cada semana'],['frecuente','Varias veces por semana']) },
  ]},
  { id:'experiencia', title:'Experiencia y condición', lead:'De dónde partes: así la primera semana no será ni muy fácil ni muy dura.', fields:[
    { k:'experience', t:'choice', label:'Experiencia entrenando fuerza', opts:o(['nunca','Nunca'],['<6m','Menos de 6 meses'],['6-24m','De 6 meses a 2 años'],['2a+','Más de 2 años']) },
    { k:'sinceLast', t:'choice', label:'¿Cuánto llevas sin entrenar?', opts:o(['activo','Entreno ahora'],['<1m','Menos de 1 mes'],['1-6m','1 a 6 meses'],['6-12m','6 a 12 meses'],['1a+','Más de 1 año']) },
    { k:'currentActivity', t:'textarea', label:'¿Qué actividad física haces hoy?', ph:'qué, cuántas veces por semana y cuánto tiempo' },
    { k:'sports', t:'text', label:'Deportes que practicas o practicaste', ph:'ej. fútbol, natación, ciclismo' },
    { k:'sportMain', t:'choice', label:'Tu deporte principal hoy', when:SPORT_WHEN, opts:SPORT_OPTS },
    { k:'sportRole', t:'choice', label:'¿Qué papel tiene en tu plan?', when:{ all:[HAS_SPORT, { s:'experiencia', k:'sportMain', ne:'otro' }] },
      opts:o(['principal','Es mi prioridad: quiero rendir más en él'],['recreativo','Lo practico por gusto o salud']) },
    { k:'sportSessions', t:'choice', label:'Sesiones de tu deporte por semana', when:HAS_SPORT, opts:o(['1','1'],['2','2'],['3','3'],['4','4'],['5','5'],['6','6'],['7','7 o más']) },
    { k:'sportDays', t:'multi', label:'¿Qué días lo practicas?', when:HAS_SPORT, hint:'La fuerza irá en otros días para no restarle a tu deporte.', opts:WEEKDAYS },
    { k:'season', t:'choice', label:'¿Estás compitiendo?', when:{ s:'experiencia', k:'sportRole', eq:'principal' },
      opts:o(['no','No compito'],['preparando','Me preparo para una competencia'],['temporada','Estoy en plena temporada de competencias']) },
    { k:'competitionDate', t:'date', label:'Fecha de la competencia', when:{ s:'experiencia', k:'season', eq:'preparando' } },
    { k:'selfStrength', t:'scale', label:'Tu fuerza hoy', min:1, max:5, lo:'Muy baja', hi:'Muy alta' },
    { k:'selfEndurance', t:'scale', label:'Tu resistencia hoy', min:1, max:5, lo:'Muy baja', hi:'Muy alta' },
    { k:'selfMobility', t:'scale', label:'Tu movilidad hoy', min:1, max:5, lo:'Muy baja', hi:'Muy alta' },
    { k:'steps', t:'choice', label:'Pasos al día (aprox.)', opts:o(['<3k','Menos de 3.000'],['3-6k','3.000 a 6.000'],['6-10k','6.000 a 10.000'],['10k+','Más de 10.000'],['ns','No lo sé']) },
    { k:'goodAt', t:'text', label:'Ejercicios que dominas o disfrutas', ph:'ej. sentadilla, correr' },
    { k:'hardAt', t:'text', label:'Ejercicios que te cuestan', ph:'ej. flexiones, dominadas' },
  ]},
  { id:'agenda', title:'Agenda, lugar y equipo', lead:'Tu plan tiene que caber en tu vida real.', fields:[
    { k:'days', t:'multi', label:'Días en los que puedes entrenar', opts:WEEKDAYS },
    { k:'daysPerWeek', t:'choice', label:'¿Cuántos días por semana quieres entrenar?', opts:o(['2','2'],['3','3'],['4','4'],['5','5'],['6','6']) },
    { k:'minutes', t:'choice', label:'Tiempo por sesión', opts:o(['30','30 min'],['45','45 min'],['60','60 min'],['75','75 min'],['90','90 min o más']) },
    { k:'timeOfDay', t:'multi', label:'Horario preferido', opts:o(['temprano','Muy temprano'],['manana','Mañana'],['mediodia','Mediodía'],['tarde','Tarde'],['noche','Noche']) },
    { k:'place', t:'multi', label:'¿Dónde vas a entrenar?', opts:o(['casa','En casa'],['condominio','Gimnasio del condominio'],['gimnasio','Gimnasio comercial'],['aire_libre','Parque / aire libre'],['oficina','Oficina']) },
    { k:'equipment', t:'equip', label:'Equipo disponible (marca y anota los pesos)' },
    { k:'mode', t:'choice', label:'Acompañamiento', opts:o(['presencial','Presencial'],['online','Online'],['mixto','Mixto']) },
  ]},
  { id:'habitos', title:'Hábitos y nutrición', lead:'Lo que pasa fuera del entrenamiento decide buena parte del resultado.', fields:[
    { k:'meals', t:'choice', label:'Comidas al día', opts:o(['1-2','1 o 2'],['3','3'],['4','4'],['5+','5 o más']) },
    { k:'dietType', t:'multi', label:'Tu forma de comer', opts:o(['omnivora','Como de todo'],['vegetariana','Vegetariana'],['vegana','Vegana'],
      ['sin_gluten','Sin gluten'],['low_carb','Baja en carbohidratos / keto'],['ayuno','Ayuno intermitente']) },
    { k:'diet', t:'textarea', label:'Describe un día normal de comidas', ph:'desayuno, almuerzo, cena, meriendas, bebidas' },
    { k:'allergies', t:'text', label:'Alergias o intolerancias', ph:'ej. lactosa, maní' },
    { k:'water', t:'choice', label:'Agua al día', opts:o(['<1','Menos de 1 L'],['1-2','1 a 2 L'],['2-3','2 a 3 L'],['3+','Más de 3 L']) },
    { k:'supplements', t:'text', label:'Suplementos que tomas', ph:'ej. proteína, creatina, multivitamínico' },
    { k:'sleepHours', t:'number', label:'Horas de sueño (media)', min:3, max:14, step:0.5, unit:'h' },
    { k:'sleepQuality', t:'scale', label:'Calidad del sueño', min:1, max:5, lo:'Muy mala', hi:'Excelente' },
    { k:'stress', t:'choice', label:'Nivel de estrés', opts:o(['bajo','Bajo'],['medio','Medio'],['alto','Alto']) },
    { k:'stressSources', t:'text', label:'Principales fuentes de estrés', ph:'trabajo, familia, estudios…' },
    { k:'energy', t:'scale', label:'Energía durante el día', min:1, max:5, lo:'Agotado', hi:'A tope' },
  ]},
  { id:'estilo', title:'Estilo de vida', lead:'Tu día a día condiciona tu recuperación y tu constancia.', fields:[
    { k:'workRoutine', t:'choice', label:'Tu trabajo es', opts:o(['sedentario','Sedentario'],['mixto','Mixto'],['activo','Físicamente activo']) },
    { k:'sittingHours', t:'choice', label:'Horas sentado al día', opts:o(['<4','Menos de 4'],['4-6','4 a 6'],['6-8','6 a 8'],['8+','Más de 8']) },
    { k:'hoursAvailable', t:'number', label:'Horas reales para entrenar a la semana', min:1, max:30, unit:'h' },
    { k:'responsibilities', t:'multi', label:'Responsabilidades que afectan tu agenda', opts:o(['hijos','Hijos pequeños'],['cuidado','Cuidado de familiares'],
      ['turnos','Turnos rotativos'],['viajes','Viajes frecuentes'],['estudios','Estudios']) },
    { k:'support', t:'choice', label:'¿Tu entorno te apoya en este proceso?', opts:o(['mucho','Mucho'],['algo','Algo'],['poco','Poco'],['nada','Nada']) },
  ]},
  { id:'mentalidad', title:'Mentalidad', sensitive:true,
    lead:'Conocerte por dentro ayuda a que tu coach te acompañe mejor. Responde con calma: solo tu coach ve estas respuestas.', fields:[
    { k:'athleteInspiration', t:'text', label:'¿Quién es tu principal inspiración deportiva?', ph:'un atleta, un entrenador, alguien cercano…' },
    { k:'athleteWhy', t:'textarea', label:'¿Qué admiras de esa persona?', ph:'su disciplina, cómo se levantó, su forma de competir…' },
    { k:'inspirations', t:'multi', label:'Tus principales fuentes de inspiración', other:true, opts:o(['familia','Familia / hijos'],['pareja','Pareja'],
      ['atletas','Atletas'],['mentor','Un entrenador o mentor'],['amigos','Amigos'],['redes','Redes sociales'],['musica','Música'],['fe','Fe / espiritualidad'],
      ['salud_ser_querido','La salud de un ser querido'],['logros','Mis propios logros'],['comunidad','Mi comunidad o equipo']) },
    { k:'drivers', t:'multi', label:'¿Qué te mueve más a entrenar?', opts:o(['resultados','Ver resultados'],['sentirme_bien','Sentirme bien'],['retos','Superar retos'],
      ['competir','Competir'],['disciplina','La rutina y la disciplina'],['reconocimiento','El reconocimiento'],['salud','Mi salud a largo plazo'],['ejemplo','Dar ejemplo']) },
    { k:'motivation', t:'choice', label:'Tu motivación principal', opts:o(['salud','Salud'],['estetica','Estética'],['rendimiento','Rendimiento'],['bienestar','Bienestar mental'],['otro','Otra']) },
    { k:'motivationText', t:'textarea', label:'Cuéntalo con tus palabras', ph:'¿qué te mueve de verdad?' },
    { k:'strengths', t:'multi', label:'Tus fortalezas emocionales', other:true, opts:o(['disciplina','Disciplina'],['constancia','Constancia'],['resiliencia','Resiliencia'],
      ['optimismo','Optimismo'],['paciencia','Paciencia'],['competitividad','Competitividad'],['enfoque','Enfoque'],['autoexigencia','Autoexigencia'],
      ['equipo','Trabajo en equipo'],['calma','Manejo del estrés']) },
    { k:'weaknesses', t:'multi', label:'Tus debilidades emocionales', other:true, opts:o(['impaciencia','Impaciencia'],['desmotivacion','Me desmotivo rápido'],
      ['autocritica','Autocrítica excesiva'],['ansiedad','Ansiedad'],['procrastinacion','Procrastinación'],['comparacion','Me comparo con otros'],
      ['abandono','Abandono tras un fallo'],['perfeccionismo','Perfeccionismo'],['comer_emocional','Como por emociones'],['juicio','Miedo al juicio de otros']) },
    { k:'insecurities', t:'textarea', label:'¿Cuáles son tus principales inseguridades?', sensitive:true, ph:'al entrenar, con tu cuerpo, en el gimnasio, frente a otros… (opcional)' },
    { k:'bodyImage', t:'scale', label:'¿Cómo te sientes hoy con tu cuerpo?', sensitive:true, min:1, max:5, lo:'Muy mal', hi:'Muy bien' },
    { k:'barriers', t:'textarea', label:'¿Qué te ha impedido ser constante antes?', ph:'falta de tiempo, lesiones, aburrimiento, falta de resultados…' },
    { k:'setbackReaction', t:'choice', label:'Cuando fallas un día o algo sale mal…', opts:o(['rapido','Me levanto rápido'],['cuesta','Me cuesta, pero sigo'],
      ['dias','Me desmotivo varios días'],['abandono','Suelo abandonar']) },
    { k:'coachStyle', t:'multi', label:'¿Cómo prefieres que te acompañe tu coach?', opts:o(['directo','Directo y exigente'],['cercano','Cercano y paciente'],
      ['datos','Con datos y métricas'],['retos','Con retos y metas cortas'],['positivo','Con refuerzo positivo'],['explicaciones','Explicándome el porqué']) },
    { k:'confidence', t:'scale', label:'¿Qué tan seguro estás de poder cumplir tu plan?', min:1, max:10, lo:'Nada', hi:'Totalmente' },
    { k:'commitment', t:'scale', label:'¿Qué tan listo estás para cambiar hábitos?', min:1, max:10, lo:'Nada', hi:'Totalmente' },
  ]},
  { id:'gustos', title:'Gustos e intereses', lead:'Entrenar algo que disfrutas es la mejor garantía de constancia.', fields:[
    { k:'likes', t:'multi', label:'Actividades que disfrutas', opts:o(['fuerza','Fuerza / pesas'],['funcional','Entrenamiento funcional'],['crossfit','Crossfitness / WOD'],
      ['hiit','HIIT / Tabata'],['cardio','Cardio en máquinas'],['ciclismo','Indoor cycling'],['movilidad','Movilidad / pilates'],['grupal','Clases grupales'],
      ['deporte','Deportes'],['aire_libre','Aire libre']) },
    { k:'dislikes', t:'text', label:'Ejercicios o actividades que no te gustan', ph:'ej. correr, burpees' },
    { k:'company', t:'choice', label:'Prefieres entrenar', opts:o(['solo','Solo'],['coach','Con mi coach'],['pareja','Con pareja o amigos'],['grupo','En grupo']) },
    { k:'music', t:'text', label:'Música que te activa', ph:'géneros, artistas' },
    { k:'hobbies', t:'text', label:'Otros intereses o hobbies', ph:'lo que te gusta fuera del entrenamiento' },
  ]},
  { id:'cierre', title:'Confirmación', lead:'Último paso.', fields:[
    { k:'comments', t:'textarea', label:'¿Algo más que tu coach deba saber?' },
    { k:'consent', t:'check', req:true, label:'Confirmo que la información es veraz y autorizo a mi coach a usarla para programar mi entrenamiento.' },
    { k:'privacy', t:'check', req:true, label:'He leído el aviso de privacidad y acepto que mi coach trate mis datos, incluidos los de salud, para entrenarme.',
      link:{ href:'/privacidad', text:'Leer el aviso de privacidad' } },
  ]},
];

// ---------- Utilidades ----------
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const sectionById = id => INTAKE.find(s => s.id === id);
const labelOf = (f, v) => (f.opts || []).find(([k]) => String(k) === String(v))?.[1] ?? v;
// Condiciones de visibilidad: { s, k, eq | ne | has | filled } o combinadas con { any:[…] } / { all:[…] }
function cond(c, all){
  if(c.any) return c.any.some(x => cond(x, all));
  if(c.all) return c.all.every(x => cond(x, all));
  const v = all?.[c.s]?.[c.k];
  if(c.filled) return Array.isArray(v) ? v.length > 0 : (v != null && String(v).trim() !== '');
  if(c.has) return Array.isArray(v) && v.includes(c.has);
  if(c.ne !== undefined) return v != null && v !== '' && v !== c.ne;
  return (v ?? '') === c.eq;
}
const visible = (f, all) => !f.when || cond(f.when, all);
const EQUIP = EQUIPMENT_DETAIL.filter(e => e.id !== 'bodyweight');

// ---------- Render ----------
function fieldHTML(sec, f, val, all){
  const id = `iq-${sec.id}-${f.k}`;
  const lock = f.sensitive ? ' <span class="iq-lock" title="Solo tu coach lo ve">privado</span>' : '';
  const req = f.req ? ' <span class="iq-req">*</span>' : '';
  const head = f.t === 'check' ? '' : `<label class="iq-label" for="${id}">${esc(f.label)}${req}${lock}</label>`;
  let input = '';
  switch(f.t){
    case 'text': input = `<input id="${id}" type="text" value="${esc(val ?? '')}" placeholder="${esc(f.ph || '')}" />`; break;
    case 'textarea': input = `<textarea id="${id}" rows="2" placeholder="${esc(f.ph || '')}">${esc(val ?? '')}</textarea>`; break;
    case 'date': input = `<input id="${id}" type="date" value="${esc(val ?? '')}" />`; break;
    case 'number': input = `<span class="iq-num"><input id="${id}" type="number" inputmode="decimal" min="${f.min ?? ''}" max="${f.max ?? ''}" step="${f.step ?? 1}" value="${esc(val ?? '')}" />${f.unit ? `<small>${esc(f.unit)}</small>` : ''}</span>`; break;
    case 'choice':
    case 'multi': {
      const sel = f.t === 'multi' ? new Set((val || []).map(String)) : new Set([String(val ?? '\u0000')]);
      input = `<div class="chips iq-chips" data-mode="${f.t}">${f.opts.map(([v, l]) => `<button type="button" class="chip${sel.has(String(v)) ? ' on' : ''}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
      if(f.other) input += `<input class="iq-other" data-other="${f.k}" type="text" placeholder="Otra (escríbela)" value="${esc(all?.[sec.id]?.[f.k + 'Other'] ?? '')}" />`;
      break;
    }
    case 'scale': {
      const n = []; for(let i = f.min; i <= f.max; i++) n.push(i);
      input = `<div class="iq-scale-wrap"><div class="iq-scale" data-mode="choice">${n.map(i => `<button type="button" class="chip${String(val) === String(i) ? ' on' : ''}" data-v="${i}">${i}</button>`).join('')}</div>
        <div class="iq-scale-lbl"><span>${esc(f.lo || '')}</span><span>${esc(f.hi || '')}</span></div></div>`;
      break;
    }
    case 'equip': {
      const ids = new Set(val?.ids || []), w = val?.weights || {};
      input = `<div class="chips-check iq-equip">${EQUIP.map(it => {
        const on = ids.has(it.id);
        const wi = it.weight ? `<input class="pf-w" data-w="${it.id}" type="text" placeholder="${esc(it.ph || it.wl || 'peso')}" value="${esc(w[it.id] || '')}" ${on ? '' : 'hidden'} />` : '';
        return `<div class="equip-row"><button type="button" class="chip-check${on ? ' on' : ''}" data-k="${it.id}"><span>${it.ic}</span>${esc(it.label)}</button>${wi}</div>`;
      }).join('')}</div>`;
      break;
    }
    case 'check': input = `<label class="iq-check"><input id="${id}" type="checkbox" ${val ? 'checked' : ''} /> <span>${esc(f.label)}${req}</span></label>`
      + (f.link ? `<a class="iq-link" href="${esc(f.link.href)}" target="_blank" rel="noopener">${esc(f.link.text)}</a>` : ''); break;
  }
  return `<div class="iq-field" data-s="${sec.id}" data-k="${f.k}" data-t="${f.t}"${visible(f, all) ? '' : ' hidden'}>${head}${f.hint ? `<p class="iq-hint">${esc(f.hint)}</p>` : ''}${input}</div>`;
}

export function sectionHTML(sec, all = {}){
  const data = all[sec.id] || {};
  return `<div class="iq-section" data-s="${sec.id}">
    <p class="iq-lead">${esc(sec.lead || '')}${sec.sensitive ? ' <span class="iq-lock">privado</span>' : ''}</p>
    ${sec.fields.map(f => fieldHTML(sec, f, data[f.k], all)).join('')}</div>`;
}

// Eventos: chips de una/varias opciones, equipo con pesos y campos condicionales
export function bind(root, onChange = () => {}){
  root.addEventListener('click', e => {
    const chip = e.target.closest('.iq-chips .chip, .iq-scale .chip');
    if(chip){
      const box = chip.parentElement, mode = box.dataset.mode;
      if(mode === 'multi'){
        chip.classList.toggle('on');
        if(chip.dataset.v === 'ninguna' && chip.classList.contains('on')) box.querySelectorAll('.chip').forEach(c => { if(c !== chip) c.classList.remove('on'); });
        else if(chip.classList.contains('on')) box.querySelector('.chip[data-v="ninguna"]')?.classList.remove('on');
      }else{
        const was = chip.classList.contains('on');
        box.querySelectorAll('.chip').forEach(c => c.classList.remove('on'));
        if(!was) chip.classList.add('on');
      }
      onChange(); return;
    }
    const eq = e.target.closest('.iq-equip .chip-check');
    if(eq){
      eq.classList.toggle('on');
      const wi = eq.parentElement.querySelector('[data-w]'); if(wi) wi.hidden = !eq.classList.contains('on');
      onChange();
    }
  });
  root.addEventListener('input', () => onChange());
}

// Lee una sección del DOM
export function readSection(sec, root){
  const out = {};
  const box = root.querySelector(`.iq-section[data-s="${sec.id}"]`); if(!box) return out;
  for(const f of sec.fields){
    const el = box.querySelector(`.iq-field[data-k="${f.k}"]`); if(!el) continue;
    if(f.t === 'text' || f.t === 'textarea'){ out[f.k] = el.querySelector('input,textarea').value.trim(); }
    else if(f.t === 'date'){ out[f.k] = el.querySelector('input').value || null; }
    else if(f.t === 'number'){ const v = parseFloat(el.querySelector('input').value); out[f.k] = isFinite(v) ? v : null; }
    else if(f.t === 'multi'){ out[f.k] = [...el.querySelectorAll('.chip.on')].map(c => c.dataset.v); }
    else if(f.t === 'choice'){ out[f.k] = el.querySelector('.chip.on')?.dataset.v ?? null; }
    else if(f.t === 'scale'){ const v = el.querySelector('.chip.on')?.dataset.v; out[f.k] = v != null ? +v : null; }
    else if(f.t === 'check'){ out[f.k] = el.querySelector('input').checked; }
    else if(f.t === 'equip'){
      const ids = [], weights = {};
      el.querySelectorAll('.chip-check.on').forEach(b => { ids.push(b.dataset.k); const wi = el.querySelector(`[data-w="${b.dataset.k}"]`); if(wi && wi.value.trim()) weights[b.dataset.k] = wi.value.trim(); });
      out[f.k] = { ids, weights };
    }
    if(f.other){ const ot = el.querySelector('.iq-other'); out[f.k + 'Other'] = ot ? ot.value.trim() : ''; }
  }
  return out;
}

// Recalcula la visibilidad de los campos condicionales con los datos actuales
export function refreshVisibility(root, all){
  root.querySelectorAll('.iq-field').forEach(el => {
    const f = sectionById(el.dataset.s)?.fields.find(x => x.k === el.dataset.k);
    if(f && f.when) el.hidden = !visible(f, all);
  });
}

// Campos obligatorios sin responder en una sección
export function missing(sec, data = {}, all = {}){
  return sec.fields.filter(f => f.req && visible(f, all) && (data[f.k] == null || data[f.k] === '' || data[f.k] === false)).map(f => f.label);
}

// Progreso: % de preguntas respondidas
export function completion(intake = {}){
  let n = 0, a = 0;
  for(const s of INTAKE) for(const f of s.fields){
    if(!visible(f, intake)) continue;
    n++;
    const v = intake[s.id]?.[f.k];
    if(f.t === 'equip' ? (v?.ids?.length) : Array.isArray(v) ? v.length : (v != null && v !== '' && v !== false)) a++;
  }
  return n ? Math.round(a / n * 100) : 0;
}

// ---------- Del cuestionario al programa ----------
const COND_TO_POP = { hipertension:'hipertension', diabetes:'diabetes', osteoporosis:'osteoporosis', embarazo:'embarazo', posparto:'posparto', hernia:'lumbalgia',
  cardiaco:'cardiopatia', asma:'asma', epoc:'epoc', colesterol:'metabolico', prediabetes:'metabolico', artrosis:'artrosis', higado_graso:'higado_graso', sop:'sop' };
export function derive(intake = {}){
  const p = intake.personal || {}, ob = intake.objetivos || {}, sa = intake.salud || {}, ex = intake.experiencia || {},
        ag = intake.agenda || {}, gu = intake.gustos || {};
  const pops = new Set();
  (sa.conditions || []).forEach(c => COND_TO_POP[c] && pops.add(COND_TO_POP[c]));
  if((sa.injuryZones || []).includes('lumbar')) pops.add('lumbalgia');
  if(p.age >= 65) pops.add('adulto_mayor');
  if(p.age && p.age < 18) pops.add('adolescente');
  if(p.heightCm && p.weightKg && p.weightKg / ((p.heightCm / 100) ** 2) >= 30) pops.add('obesidad');
  if(sa.cycle === 'menopausia') pops.add('menopausia');
  if(sa.cycle === 'embarazo') pops.add('embarazo');
  let level = 'intermedio';
  if(['nunca', '<6m'].includes(ex.experience) || ['6-12m', '1a+'].includes(ex.sinceLast)) level = 'principiante';
  else if(ex.experience === '2a+' && ['activo', '<1m'].includes(ex.sinceLast)) level = 'avanzado';
  const flags = [];
  if((sa.conditions || []).includes('cardiaco')) flags.push('Problema cardíaco: pide autorización médica antes de empezar.');
  if((sa.conditions || []).includes('tiroides')) flags.push('Tiroides: confirma si es hipotiroidismo (añádelo en Programa) o hipertiroidismo (requiere control médico).');
  if((sa.conditions || []).includes('higado_graso')) flags.push('Hígado graso: confirma con su médico que no hay fibrosis avanzada ni cirrosis.');
  if((sa.conditions || []).some(c => ['embarazo', 'posparto'].includes(c))) flags.push('Embarazo / posparto: confirma autorización médica.');
  if(sa.medicalClearance === 'pendiente') flags.push('El cliente debe consultar a su médico antes de entrenar.');
  if(sa.painNow >= 6) flags.push(`Dolor actual alto (${sa.painNow}/10): valora y adapta antes de cargar.`);
  const injuries = [...(sa.injuryZones || [])];
  const sport = ex.sportMain && ex.sportMain !== 'otro' ? ex.sportMain : guessSport(ex.sports);
  return {
    sport: sport || null, sportRole: sport ? (ex.sportRole || (ob.objective === 'rendimiento' ? 'principal' : 'recreativo')) : null,
    sportSessions: ex.sportSessions ? +ex.sportSessions : null, sportDays: (ex.sportDays || []).map(Number),
    inSeason: ex.season === 'temporada', eventDate: (ex.season === 'preparando' && ex.competitionDate) || ob.eventDate || null,
    age: p.age ?? null, sex: p.sex || '', objective: ob.objective || null, level,
    daysPerWeek: ag.daysPerWeek ? +ag.daysPerWeek : null, minutes: ag.minutes ? +ag.minutes : null,
    weekdays: (ag.days || []).map(Number),
    equipment: ag.equipment?.ids || [], equipWeights: ag.equipment?.weights || {},
    injuries, populations: [...pops], likes: gu.likes || [], flags,
  };
}

// Copia de compatibilidad con los campos antiguos del expediente (fisico, habitos, estiloVida, psicologia)
export function legacyMirror(intake = {}){
  const sa = intake.salud || {}, ex = intake.experiencia || {}, ag = intake.agenda || {}, ha = intake.habitos || {},
        es = intake.estilo || {}, me = intake.mentalidad || {};
  return {
    fisico: { equipment: ag.equipment?.ids || [], weights: ag.equipment?.weights || {},
      sports: (ex.sports || '').split(',').map(s => s.trim()).filter(Boolean),
      injuries: [...(sa.injuryZones || []), ...(sa.injuries ? [sa.injuries] : [])] },
    habitos: { diet: ha.diet || '', sleepHours: ha.sleepHours ?? null, stress: ha.stress || '' },
    estiloVida: { workRoutine: es.workRoutine || '', hoursAvailable: es.hoursAvailable ?? null },
    psicologia: { motivation: me.motivation || '', motivationText: me.motivationText || '', barriers: me.barriers || '' },
  };
}

// Expedientes antiguos → formato nuevo (para prellenar el cuestionario)
export function fromLegacy(d = {}){
  if(d.intake) return d.intake;
  const f = d.fisico || {}, h = d.habitos || {}, e = d.estiloVida || {}, p = d.psicologia || {};
  const zones = ZONES.map(z => z[0]);
  return {
    experiencia: { sports: (f.sports || []).join(', ') },
    salud: { injuryZones: (f.injuries || []).filter(x => zones.includes(x)), injuries: (f.injuries || []).filter(x => !zones.includes(x)).join(', ') },
    agenda: { equipment: { ids: f.equipment || [], weights: f.weights || {} } },
    habitos: { diet: h.diet || '', sleepHours: h.sleepHours ?? null, stress: h.stress || null },
    estilo: { workRoutine: e.workRoutine || null, hoursAvailable: e.hoursAvailable ?? null },
    mentalidad: { motivation: p.motivation || null, motivationText: p.motivationText || '', barriers: p.barriers || '' },
  };
}

// ---------- Lectura para el coach ----------
function valueText(f, v, data){
  if(v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
  if(f.t === 'multi'){ const t = v.map(x => labelOf(f, x)); if(data[f.k + 'Other']) t.push(data[f.k + 'Other']); return t.join(' · '); }
  if(f.t === 'choice') return labelOf(f, v);
  if(f.t === 'scale') return `${v} / ${f.max}`;
  if(f.t === 'number') return `${v}${f.unit ? ' ' + f.unit : ''}`;
  if(f.t === 'check') return v ? 'Sí' : 'No';
  if(f.t === 'date'){ const d = new Date(v + 'T12:00:00'); return isNaN(d) ? String(v) : d.toLocaleDateString('es', { day:'numeric', month:'long', year:'numeric' }); }
  if(f.t === 'equip'){ const lab = id => (EQUIP.find(x => x.id === id) || {}).label || id;
    return (v.ids || []).map(id => lab(id) + (v.weights?.[id] ? ` (${v.weights[id]})` : '')).join(' · '); }
  return String(v);
}
const fieldOf = (s, k) => sectionById(s).fields.find(f => f.k === k);
export function textOf(intake, s, k){ return valueText(fieldOf(s, k), intake?.[s]?.[k], intake?.[s] || {}); }

// Cambios entre dos versiones del cuestionario (lo que ya revisó la otra parte → lo actual): [{ sec, label, before, after, prog }]
// prog: el cambio afecta a la programación (objetivo, agenda, equipo, salud, deporte o nivel)
const PROG_SECS = new Set(['objetivos', 'agenda', 'salud', 'experiencia']);
export function intakeChanges(before = {}, after = {}){
  const out = [];
  for(const sec of INTAKE) for(const f of sec.fields){
    if(!visible(f, after) && !visible(f, before)) continue;
    // Mismas respuestas en otro orden o «no marcado» frente a vacío no son cambios
    const norm = (v) => f.t === 'multi' && Array.isArray(v) ? [...v].sort((x, y) => f.opts.findIndex(o => String(o[0]) === String(x)) - f.opts.findIndex(o => String(o[0]) === String(y)))
      : f.t === 'check' ? (v ? true : undefined) : v;
    const a = valueText(f, norm(before?.[sec.id]?.[f.k]), before?.[sec.id] || {}), b = valueText(f, norm(after?.[sec.id]?.[f.k]), after?.[sec.id] || {});
    if(a !== b) out.push({ sec: sec.title, label: f.label, before: a || '—', after: b || '—', prog: PROG_SECS.has(sec.id) && !f.sensitive || ['personal'].includes(sec.id) && ['age', 'sex', 'weightKg'].includes(f.k) });
  }
  return out;
}
export function changesHTML(list){
  return `<ul class="iq-chg">${list.map(c => `<li><span class="muted small">${esc(c.sec)}${c.prog ? ' · <b>afecta al programa</b>' : ''}</span><b>${esc(c.label)}</b>
    <span><s>${esc(c.before)}</s> → ${esc(c.after)}</span></li>`).join('')}</ul>`;
}

// Respuestas completas por sección (solo lo respondido)
export function answersHTML(intake = {}){
  return INTAKE.map(sec => {
    const d = intake[sec.id] || {};
    const rows = sec.fields.filter(f => visible(f, intake)).map(f => [f, valueText(f, d[f.k], d)]).filter(([, t]) => t);
    if(!rows.length) return '';
    return `<details class="iq-ans"><summary>${esc(sec.title)} <span class="muted small">${rows.length} ${rows.length === 1 ? 'respuesta' : 'respuestas'}</span></summary>
      <dl>${rows.map(([f, t]) => `<dt>${esc(f.label)}</dt><dd>${esc(t)}</dd>`).join('')}</dl></details>`;
  }).join('') || '<p class="muted small">Sin respuestas todavía.</p>';
}

// Claves para programar: lo esencial de cada bloque en una tarjeta
export function keysHTML(intake = {}){
  const t = (s, k) => textOf(intake, s, k);
  const row = (label, val) => val ? `<div><span>${esc(label)}</span><b>${esc(val)}</b></div>` : '';
  const d = derive(intake);
  const blocks = [
    ['Objetivo', [row('Principal', t('objetivos', 'objective')), row('Meta', t('objetivos', 'goalText')), row('Plazo', t('objetivos', 'horizon')),
      row('Por qué ahora', t('objetivos', 'whyNow')), row('Fecha clave', [t('objetivos', 'event'), t('objetivos', 'eventDate')].filter(Boolean).join(' · ')),
      row('Deporte', [t('experiencia', 'sportMain'), t('experiencia', 'sportRole'), t('experiencia', 'sportSessions') && t('experiencia', 'sportSessions') + ' por semana', t('experiencia', 'season'), t('experiencia', 'competitionDate')].filter(Boolean).join(' · '))]],
    ['Agenda', [row('Días', t('agenda', 'days')), row('Frecuencia', t('agenda', 'daysPerWeek') && t('agenda', 'daysPerWeek') + ' días/semana'),
      row('Sesión', t('agenda', 'minutes')), row('Lugar', t('agenda', 'place')), row('Horario', t('agenda', 'timeOfDay'))]],
    ['Mentalidad', [row('Inspiración deportiva', t('mentalidad', 'athleteInspiration')), row('Le inspira', t('mentalidad', 'inspirations')),
      row('Le mueve', t('mentalidad', 'drivers')), row('Fortalezas', t('mentalidad', 'strengths')), row('Debilidades', t('mentalidad', 'weaknesses')),
      row('Inseguridades', t('mentalidad', 'insecurities')), row('Ante un fallo', t('mentalidad', 'setbackReaction')),
      row('Estilo de coaching', t('mentalidad', 'coachStyle')), row('Confianza', t('mentalidad', 'confidence')), row('Compromiso', t('mentalidad', 'commitment'))]],
    ['Punto de partida', [row('Experiencia', t('experiencia', 'experience')), row('Sin entrenar', t('experiencia', 'sinceLast')),
      row('Nivel sugerido', { principiante:'Principiante', intermedio:'Intermedio', avanzado:'Avanzado' }[d.level]),
      row('Le cuesta', t('experiencia', 'hardAt')), row('Disfruta', t('gustos', 'likes')), row('No le gusta', t('gustos', 'dislikes'))]],
  ];
  const flags = d.flags.map(f => `<p class="td-flag">${esc(f)}</p>`).join('');
  const health = [t('salud', 'conditions'), t('salud', 'injuryZones')].filter(Boolean).join(' · ');
  return `${flags}${health ? `<p class="iq-health"><b>Salud:</b> ${esc(health)}</p>` : ''}
    <div class="iq-keys">${blocks.map(([h, rows]) => rows.join('') ? `<div class="iq-key"><h4>${esc(h)}</h4>${rows.join('')}</div>` : '').join('')}</div>`;
}
