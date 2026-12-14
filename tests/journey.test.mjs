// Motivación: mapa del viaje (qué ve el cliente cada semana) y «Mi porqué»
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENTRIES, journeyNow, textsFor, diffOverrides, programStart, weekOf, whyOf } from '../js/journey.js';

test('cada entrada tiene sus tres textos y las etapas cubren todas las semanas sin huecos', () => {
  for(const e of ENTRIES) for(const k of ['feel', 'why', 'todo', 'label', 'when']) assert.ok(e[k] && e[k].length > 5, `${e.id}.${k}`);
  const st = ENTRIES.filter(e => e.kind === 'etapa' && !e.returning);
  for(let w = 1; w <= 60; w++) assert.equal(st.filter(e => w >= e.from && w <= e.to).length, 1, `semana ${w}`);
});

test('semana del proceso y etapa que toca', () => {
  assert.equal(weekOf('2026-11-30', '2026-12-12'), 2);
  assert.equal(weekOf('2026-12-02', '2026-12-07'), 2, 'cuenta por semanas de lunes a domingo');
  assert.equal(weekOf('2026-12-14', '2026-12-12'), null, 'aún no ha empezado');
  const at = w => journeyNow({ start: '2026-01-05', today: ['2026-01-05', '2026-01-19', '2026-02-16', '2026-04-06', '2026-07-06'][w] }).id;
  assert.deepEqual([0, 1, 2, 3, 4].map(at), ['inicio', 'novedad', 'habito', 'meseta', 'estilo']);
  assert.equal(programStart({ cp: {}, plans: [{ date: '2026-12-09' }, { date: '2026-12-07' }] }), '2026-12-07');
  assert.equal(programStart({ cp: { macroStart: '2026-11-30' }, plans: [{ date: '2026-12-07' }] }), '2026-11-30');
});

test('prioridad: situación > fase del bloque > momento del proceso', () => {
  const base = { start: '2026-11-02', today: '2026-12-12' };   // semana 6
  assert.equal(journeyNow(base).id, 'novedad');
  assert.equal(journeyNow({ ...base, phase: 'descarga' }).id, 'descarga');
  assert.equal(journeyNow({ ...base, phase: 'descarga', test: true }).id, 'pruebas');
  assert.equal(journeyNow({ ...base, phase: 'descarga', moodLow: true }).id, 'animo');
  assert.equal(journeyNow({ ...base, moodLow: true, missedStreak: 2 }).id, 'vuelta');
  assert.equal(journeyNow({ ...base, daysSince: 9 }).id, 'vuelta');
  assert.equal(journeyNow({ ...base, daysSince: 9, hasPlan: false }).id, 'novedad', 'sin sesiones publicadas no hay «volver al plan»');
  assert.equal(journeyNow({ start: '2026-12-07', today: '2026-12-12', missedStreak: 2 }).id, 'inicio', 'la primera semana nunca es «volver»');
  assert.equal(journeyNow({ start: null, today: '2026-12-12' }), null);
});

test('los textos del coach sustituyen a los de por defecto campo a campo', () => {
  const ov = { novedad: { feel: 'Mi texto', why: '  ' } };
  const t = textsFor('novedad', ov);
  assert.equal(t.feel, 'Mi texto');
  assert.equal(t.why, ENTRIES.find(e => e.id === 'novedad').why, 'vacío → por defecto');
  const j = journeyNow({ start: '2026-11-02', today: '2026-12-12', overrides: ov });
  assert.equal(j.feel, 'Mi texto');
  // Solo se guarda lo que cambia
  const def = ENTRIES.find(e => e.id === 'inicio');
  assert.deepEqual(diffOverrides({ inicio: { feel: def.feel, why: def.why, todo: 'Otro' }, x: { feel: 'y' } }), { inicio: { todo: 'Otro' } });
});

test('«Mi porqué»: lo pulido por el coach o, si no, sus palabras', () => {
  const intake = { mentalidad: { motivation: 'salud', motivationText: 'Quiero ver crecer a mis hijos', athleteInspiration: 'Caterine Ibargüen', athleteWhy: 'Nunca se rindió' },
    objetivos: { goalText: 'Bajar 6 kg', successSign: 'Correr con mi hija' } };
  const a = whyOf(intake, {});
  assert.equal(a.text, 'Quiero ver crecer a mis hijos'); assert.equal(a.by, 'cliente');
  assert.equal(a.goal, 'Bajar 6 kg'); assert.equal(a.inspiration, 'Caterine Ibargüen');
  const b = whyOf(intake, { why: { text: 'Estar sana y con energía para mis hijos', goal: 'Bajar 6 kg en 6 meses', process: '3 sesiones y 7 h de sueño' } });
  assert.equal(b.by, 'coach'); assert.equal(b.goal, 'Bajar 6 kg en 6 meses'); assert.equal(b.process, '3 sesiones y 7 h de sueño');
  assert.equal(whyOf({ mentalidad: { motivation: 'estetica' } }, {}).text, 'Estética');
  assert.equal(whyOf({}, {}).by, null);
});

test('journeyFor: fase de la semana, sesiones perdidas y ánimo bajo a partir de los datos', async () => {
  const { journeyFor } = await import('../js/journey.js');
  const plans = [{ date: '2026-11-02', phase: 'base' }, { date: '2026-12-02', phase: 'progreso' }, { date: '2026-12-04', phase: 'progreso' },
    { date: '2026-12-07', phase: 'descarga' }, { date: '2026-12-09', phase: 'descarga' }];
  const trained = { '2026-12-02': { trained: true }, '2026-12-04': { trained: true }, '2026-12-07': { trained: true }, '2026-12-09': { trained: true } };
  assert.equal(journeyFor({ plans, habits: trained, today: '2026-12-10' }).id, 'descarga');
  assert.equal(journeyFor({ plans, habits: { ...trained, '2026-12-10': { mood: 2 } }, today: '2026-12-10' }).id, 'animo');
  assert.equal(journeyFor({ plans, habits: {}, today: '2026-12-10' }).id, 'vuelta');
  assert.equal(journeyFor({ plans, habits: {}, today: '2026-12-10', known: false }).id, 'descarga', 'sin registros cargados no se asume que falló');
  assert.equal(journeyFor({ plans: [], habits: {}, today: '2026-12-10' }), null);
});

test('volver después de un parón: con experiencia y 6 meses o más sin entrenar, las 4 primeras semanas', async () => {
  const { journeyFor, isReturning } = await import('../js/journey.js');
  const back = { experiencia: { experience: '2a+', sinceLast: '1a+' } };
  assert.equal(isReturning(back), true);
  assert.equal(isReturning({ experiencia: { experience: '<6m', sinceLast: '1a+' } }), false, 'sin experiencia previa es un arranque normal');
  assert.equal(isReturning({ experiencia: { experience: '2a+', sinceLast: '1-6m' } }), false);
  assert.equal(isReturning({}, { returning: true }), true, 'el coach lo puede forzar (p. ej. viene del deporte)');
  assert.equal(isReturning(back, { returning: false }), false, 'y quitar');
  const plans = [{ date: '2026-11-23' }, { date: '2026-11-25' }];
  const trained = { '2026-11-23': { trained: true }, '2026-11-25': { trained: true } };
  assert.equal(journeyFor({ intake: back, plans, habits: trained, today: '2026-11-26' }).id, 'regreso');      // semana 1
  assert.equal(journeyFor({ intake: back, plans, habits: trained, today: '2026-12-17', known: false }).id, 'regreso');   // semana 4
  assert.equal(journeyFor({ intake: back, plans, habits: trained, today: '2026-12-24', known: false }).id, 'novedad');   // semana 5
  assert.equal(journeyFor({ plans, habits: trained, today: '2026-11-26' }).id, 'inicio');
  const j = journeyFor({ intake: back, plans, habits: trained, today: '2026-11-26' });
  assert.equal(j.label, 'Volver después de un parón');
  assert.match(j.todo, /No te compares con quien eras/);
});
