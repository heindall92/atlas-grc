/* Pruebas sin navegador: el banco de preguntas, la traducción, el guardado, el plan y los colores. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cargar, diccionarios, html, APP} from './entorno.mjs';

const {w} = cargar();
const T = w.ATLAS.track('iso27001');
const banco = [...w.ATLAS.items.values()];
const deLaApp = (o) => JSON.parse(JSON.stringify(o));   // los objetos de otro contexto no comparten prototipo

/* ── Banco de preguntas ── */
test('la opción más larga no delata la respuesta', () => {
  const q = banco.filter(x => x.k === 'choice');
  const larga = q.filter(x => { const l = x.opts.map(o => o.length), m = Math.max(...l); return l[x.a] === m && l.filter(n => n === m).length === 1; }).length / q.length;
  assert.ok(q.length > 150);
  assert.ok(larga > .12 && larga < .4, `la correcta es la más larga en el ${(larga * 100).toFixed(1)} % (al azar sería un 33 %)`);
});
test('verdadero o falso está equilibrado', () => {
  const q = banco.filter(x => x.k === 'tf'), v = q.filter(x => x.a === true).length / q.length;
  assert.ok(v > .4 && v < .6, `${(v * 100).toFixed(0)} % verdaderas`);
});
test('ninguna pregunta está rota', () => {
  for (const q of banco) {
    assert.ok(q.q && q.q.length > 5, q.id);
    if (q.k === 'choice') { assert.ok(q.opts[q.a], q.q); assert.equal(new Set(q.opts).size, q.opts.length, 'opciones repetidas: ' + q.q); }
    if (q.k === 'tf') assert.equal(typeof q.a, 'boolean', q.q);
  }
});
test('cada pregunta de examen se explica', () => {
  const sin = banco.filter(q => (q.k === 'choice' || q.k === 'tf') && !q.why && !(T.why || {})[q.q]);
  assert.deepEqual(sin.map(q => q.q), []);
});
test('los identificadores no dependen del idioma', () => {
  const en = cargar({lang: 'en'}).w.ATLAS.items;
  assert.deepEqual([...en.keys()], banco.map(q => q.id));
});
test('todo el banco está en inglés', () => {
  const en = [...cargar({lang: 'en'}).w.ATLAS.items.values()], sin = [];
  en.forEach((q, i) => { if (q.q === banco[i].q) sin.push(q.q); (q.opts || []).forEach((o, k) => { if (typeof o === 'string' && o === banco[i].opts[k] && o !== 'Hospital Clínic' && /[áéíóúñ¿]|\b(el|la|los|las|una|que|del|para)\b/.test(o)) sin.push(o); }); });
  assert.deepEqual(sin, []);
});

/* ── Ficheros ── */
test('todo lo que carga la página existe', () => {
  const f = [...html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css|svg|png|webp|ico|webmanifest)[^"]*)"/g)].map(m => m[1].split('?')[0]).concat(diccionarios().map(d => `i18n/en-${d}.js`));
  assert.ok(f.length > 40);
  f.forEach(x => assert.ok(fs.existsSync(new URL(x, APP)), x));
});

/* ── Guardado ── */
const V1 = 'atlas-grc.v1';
test('una copia incompleta o absurda no rompe nada', () => {
  for (const mala of ['{"tracks":{"iso27001":{}}}', '[]', 'null', '"x"', '{roto', '{"xp":"mucho","days":[],"tracks":7}', '{"track":"no-existe","goal":-3}']) {
    const {w} = cargar({guardado: {[V1]: mala}});
    assert.equal(w.Store.s.track, 'iso27001', mala); assert.equal(typeof w.Store.s.xp, 'number');
    assert.deepEqual(deLaApp(w.Store.tr().exams), []); assert.equal(w.Store.dueMistakes().length, 0);
  }
});
test('una copia manipulada no cuela HTML', () => {
  const x = '<img src=x onerror=alert(1)>';
  const {w} = cargar({guardado: {[V1]: JSON.stringify({skin: x, theme: x, plan: {exam: x, goal: x, today: {d: x, ids: [x]}}, days: {[x]: {xp: 1}}, tracks: {iso27001: {lessons: {[x]: x}, mistakes: {[x]: {box: 0, due: '2020-01-01', item: {k: 'tf', q: x, a: true}}}, exams: [{date: x, n: 1}]}}})}});
  assert.equal(w.Store.dueMistakes().length, 0);
  const s = deLaApp(w.Store.s); delete s.tracks.iso27001.mistakes;
  assert.ok(!JSON.stringify(s).includes('<img'), JSON.stringify(s));
});
test('un error guardado por la 0.7, incluso en inglés, encuentra su pregunta', () => {
  const q = banco.find(x => x.k === 'choice'), en = cargar({lang: 'en'}).w.ATLAS.items.get(q.id).q;
  const viejo = (t) => JSON.stringify({tracks: {iso27001: {mistakes: {['u1:boss:' + t]: {box: 0, due: '2020-01-01', item: {k: 'choice', q: t}}}}}});
  assert.equal(Object.keys(cargar({guardado: {[V1]: viejo(q.q)}}).w.Store.tr().mistakes)[0], q.id);
  assert.equal(Object.keys(cargar({lang: 'en', guardado: {[V1]: viejo(en)}}).w.Store.tr().mistakes)[0], q.id);
});
test('dos pestañas suman su progreso en vez de pisarse', () => {
  const a = cargar(); a.w.Store.addXP(10);
  const b = cargar({guardado: Object.fromEntries(a.disco)});
  a.w.Store.finishLesson('u1'); const xpA = a.w.Store.s.xp;
  /* b no se ha enterado (sin evento) y escribe después: el disco es el mismo */
  b.disco.set(V1, a.disco.get(V1)); b.w.Store.addXP(5);
  const fin = JSON.parse(b.disco.get(V1));
  assert.equal(fin.xp, xpA + 5); assert.ok(fin.tracks.iso27001.lessons.u1);
});
test('si el navegador no deja guardar, la app sigue y avisa una vez', async () => {
  const {w} = cargar(); w.localStorage.setItem = () => { throw new Error('QuotaExceeded'); };
  let n = 0; w.Store.on(x => { if (x === 'nosave') n++; });
  w.Store.addXP(1); w.Store.addXP(1); await new Promise(r => setTimeout(r, 5));
  assert.equal(n, 1); assert.equal(w.Store.s.xp, 2);
});

/* ── Mi plan ── */
const plan = (() => {
  const e = cargar(); e.w.UI = {h() {}, icon() {}, toast() {}}; e.w.Views = {}; e.run('js/plan.js'); return e.w.Plan;
})();
const tareas = (mins) => mins.map((min, i) => ({id: 't' + i, min}));
test('el plan reparte todo, en orden y antes del examen', () => {
  const L = tareas(Array.from({length: 60}, (_, i) => [15, 4, 4, 60][i % 4]));
  for (const n of [1, 2, 3, 10, 45, 300]) {
    const hoy = '2027-03-20', ex = w.Store.addDays(hoy, n), s = plan.schedule(L, hoy, {min: 1, exam: ex});
    const dias = Object.keys(s.days).sort();
    assert.deepEqual(dias.flatMap(d => deLaApp(s.days[d]).map(t => t.id)), L.map(t => t.id), 'n=' + n);
    assert.ok(dias[0] >= hoy && dias.at(-1) < ex, dias.at(-1) + ' < ' + ex);
    if (n > 2) assert.ok(dias.at(-1) <= w.Store.addDays(ex, -2), 'la víspera queda libre');
  }
});
test('el plan avisa cuando no da tiempo, y no cuando sobra', () => {
  const L = tareas(Array(40).fill(15));
  assert.equal(plan.schedule(L, '2027-03-20', {min: 1, exam: '2027-03-25'}).tight, true);
  assert.equal(plan.schedule(L, '2027-03-20', {min: 1, exam: '2027-09-25'}).tight, false);
  assert.equal(plan.schedule(L, '2027-03-20', {min: 1, exam: null}).tight, false);
});
test('un plan vacío o vencido no falla', () => {
  assert.deepEqual(deLaApp(plan.schedule([], '2027-03-20', {min: 1, exam: '2027-04-01'}).days), {});
  assert.ok(plan.schedule(tareas([15]), '2027-03-20', {min: 1, exam: '2026-01-01'}).n < 0);
});
test('sumar días respeta años bisiestos y cambios de hora', () => {
  assert.equal(w.Store.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(w.Store.addDays('2027-03-27', 2), '2027-03-29');
  assert.equal(w.Store.addDays('2026-12-31', 1), '2027-01-01');
});

/* ── Colores ── */
const lum = (h) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
test('los seis acentos se leen en claro y en oscuro', () => {
  const P = w.PINTA, todos = {malva: P.MALVA, ...P.SKINS};
  assert.equal(Object.keys(todos).length, 6);
  for (const [k, c] of Object.entries(todos)) {
    assert.ok(contraste(c.color, '#ffffff') >= 4.5, k + ' en claro');
    assert.ok(contraste(c.dark, '#242426') >= 4.5, k + ' en oscuro'); assert.ok(contraste(c.dark, '#0b0a1a') >= 4.5, k + ' botón oscuro');
  }
});
