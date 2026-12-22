/* Pruebas en un navegador de verdad: recorridos, dos pestañas, copia de seguridad, simulacro, teclado y accesibilidad.
   Uso:  node tests/e2e.mjs              todas
         SOLO="simulacro" node …         solo las que contienen ese texto
         CHROME=/ruta/chrome node …      con otro Chrome */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(process.env.MODULOS ? process.env.MODULOS + '/' : import.meta.url);
const {chromium} = require('playwright');
const AXE = fs.readFileSync(createRequire(process.env.AXE ? process.env.AXE + '/' : import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const APP = fileURLToPath(new URL('../app/', import.meta.url));
const MIME = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.json': 'application/json'};
const web = http.createServer((q, r) => {
  const f = path.join(APP, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html'));
  if (!f.startsWith(APP) || !fs.existsSync(f)) { r.writeHead(/private|favicon\.ico/.test(f) ? 200 : 404, {'content-type': 'text/javascript'}); return r.end(); }
  r.writeHead(200, {'content-type': MIME[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r);
});
await new Promise(r => web.listen(0, '127.0.0.1', r));
const U = `http://127.0.0.1:${web.address().port}/`;
const nav = await chromium.launch({executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(process.env.CHROME ? ['--no-sandbox'] : [])]});

const RUTAS = ['', 'ruta', 'plan', 'u/u1', 'b/m2', 'norma', 'norma/clausulas/6.1.2', 'norma/controles', 'norma/controles/8.13', 'repaso', 'repaso/tarjetas', 'glosario', 'caso', 'examen', 'biblioteca', 'progreso', 'normas', 'acerca', 'perfil',
  'auditoria', 'auditoria/c01', 'auditoria/c01/plan', 'auditoria/c01/evidencias', 'mas', 'doc/pol', 'doc/soa', 'doc/rsk', 'construir/pol', 'leccion/u1', 'lab/u1/u1l1', 'ciudad', 'no-existe'];
const V1 = 'atlas-grc.v1';
const PRUEBAS = [];
const prueba = (n, f) => PRUEBAS.push([n, f]);
/* Página nueva con todo lo que se queja la consola apuntado: cualquier error suspende la prueba */
async function abrir({q = '?captura', w = 1280, hh = 850, estado = {booted: true}, ctx, errores = [], ...o} = {}) {
  const c = ctx || await nav.newContext({viewport: {width: w, height: hh}, reducedMotion: 'reduce', locale: 'es-ES', ...o});
  const p = await c.newPage(); p.setDefaultTimeout(8000); p.errores = errores;
  p.on('pageerror', e => errores.push('EXCEPCIÓN ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errores.push(m.text().slice(0, 200)); });
  if (!ctx && estado) { await p.goto(U + 'css/atlas.css'); await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [V1, estado]); }
  await p.goto(U + q); return p;
}
const ir = async (p, r, ms = 60) => { await p.evaluate(x => { location.hash = '#/' + x; }, r); await p.waitForTimeout(ms); };
const guardado = (p) => p.evaluate(k => JSON.parse(localStorage.getItem(k)), V1);

/* ── Todas las pantallas, en los modos que importan ── */
const MODOS = [['es', 'light', 1280], ['es', 'dark', 390], ['en', 'light', 390], ['en', 'dark', 1280], ['es', 'light', 900]];
for (const [lang, tema, w] of MODOS) prueba(`pantallas ${lang} ${tema} ${w}`, async () => {
  const p = await abrir({q: `?demo&captura&tema=${tema}&lang=${lang}`, w, estado: null, bypassCSP: true}), mal = [];
  for (const r of RUTAS) {
    await ir(p, r, r === 'ciudad' ? 1200 : 120);
    const sobra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (sobra > 0) mal.push(`${r}: se sale ${sobra}px`);
    if (!await p.evaluate(() => document.querySelector('h1')?.innerText.trim())) mal.push(r + ': sin título');
    if (lang === 'en') for (const t of await p.evaluate(sinTraducir)) mal.push(`${r}: sin traducir «${t}»`);
    await p.evaluate(AXE);
    for (const v of await p.evaluate(() => axe.run(document, {runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']}).then(r => r.violations.map(v => `${v.id} ×${v.nodes.length} ${v.nodes[0].target.join(' ')} ${(v.nodes[0].any[0] || {}).message || ''}`)))) mal.push(`${r}: ${v}`);
  }
  assert.deepEqual([...mal, ...p.errores], []);
});
function sinTraducir() {
  const o = [], w = document.createTreeWalker(document.body, 4);
  while (w.nextNode()) { const e = w.currentNode.parentElement; if (!e.closest('script,style,[lang=es]')) o.push(w.currentNode.nodeValue.trim()); }
  document.querySelectorAll('[title],[aria-label],[placeholder]').forEach(e => ['title', 'aria-label', 'placeholder'].forEach(a => e.getAttribute(a) && o.push(e.getAttribute(a))));
  return [...new Set(o)].filter(t => /[ñ¿¡]|\b(el|la|los|las|una|para|con|que|del|por|tus?|sin|está|más|cada|esta)\b/i.test(t) && !/\b(the|and|of|is|to)\b/i.test(t)).map(t => t.slice(0, 90));
}
prueba('acentos: los seis cumplen contraste en claro y oscuro', async () => {
  const mal = [];
  await Promise.all(['light', 'dark'].map(async tema => { for (const piel of ['carmesi', 'cian', 'coral', 'azul', 'verde']) {
    const p = await abrir({q: `?demo&captura&tema=${tema}&piel=${piel}`, estado: null, bypassCSP: true}); await p.evaluate(AXE);
    for (const r of ['', 'plan', 'u/u1', 'perfil', 'auditoria/c01/plan']) { await ir(p, r); for (const v of await p.evaluate(() => axe.run(document, {runOnly: ['color-contrast']}).then(r => r.violations.flatMap(v => v.nodes.map(n => n.target.join(' ') + ' ' + n.any[0].message))))) mal.push([tema, piel, r, v].join(' ')); }
    await p.context().close();
  } })); assert.deepEqual(mal, []);
});

prueba('letra ancha: en el móvil nada se sale aunque el sistema use otra fuente', async () => {
  const p = await abrir({q: '?demo&captura', w: 390, estado: null}), mal = []; await p.addStyleTag({content: '*{letter-spacing:.055em!important}'});
  for (const r of RUTAS) { await ir(p, r, r === 'ciudad' ? 1200 : 80); const s = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (s > 0) mal.push(`${r}: ${s}px`); }
  assert.deepEqual(mal, []);
});

/* ── Preferencias ── */
prueba('el tema, el acento y el idioma se recuerdan sin parpadeo', async () => {
  const p = await abrir({q: '?captura#/perfil'});
  await p.getByRole('button', {name: 'Carmesí'}).click(); await p.getByRole('group', {name: 'Tema'}).getByRole('button', {name: 'Oscuro'}).click();
  await p.addInitScript(() => { new MutationObserver((m, o) => { if (document.body) { window.PRIMERO = document.documentElement.dataset.theme + ' ' + document.documentElement.dataset.skin; o.disconnect(); } }).observe(document, {childList: true, subtree: true}); });
  await p.reload(); assert.equal(await p.evaluate(() => window.PRIMERO), 'dark carmesi');
  await p.getByRole('group', {name: 'Idioma'}).last().getByRole('button', {name: 'English'}).click(); await p.waitForSelector('html[lang=en]');
  await p.waitForFunction(() => /Profile/.test(document.querySelector('h1')?.innerText || '')); assert.deepEqual(p.errores, []);
});
prueba('la CSP no bloquea nada propio y sí un script ajeno', async () => {
  const p = await abrir({q: '?captura#/ciudad'}); await p.waitForTimeout(1500); assert.deepEqual(p.errores, []);
  await p.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.COLADO=1'; document.body.append(s); }); assert.equal(await p.evaluate(() => window.COLADO), undefined);
});

/* ── Guardado ── */
prueba('dos pestañas se sincronizan y no se pisan', async () => {
  const a = await abrir(), b = await abrir({ctx: a.context()});
  await a.evaluate(() => Store.finishLesson('u1')); await b.waitForFunction(() => Store.lessonDone('u1'));
  await b.evaluate(() => { Store.addXP(7); Store.finishLesson('u2'); }); await a.waitForFunction(() => Store.lessonDone('u2'));
  const s = await guardado(a); assert.ok(s.tracks.iso27001.lessons.u1 && s.tracks.iso27001.lessons.u2); assert.equal(await a.evaluate(() => Store.s.xp), s.xp);
});
prueba('guardar y restaurar la copia, con el simulador de auditoría', async () => {
  const p = await abrir({q: '?captura#/perfil'}); await p.evaluate(() => { Store.finishLesson('u1'); Store.addXP(33); }); const xp = await p.evaluate(() => Store.s.xp);
  const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', {name: 'Guardar copia'}).click()]); const f = await d.path();
  const o = JSON.parse(fs.readFileSync(f, 'utf8')); assert.equal(o.app, 'atlas-grc'); assert.ok('audit' in o);
  const q = await abrir({q: '?captura#/perfil'}); await q.setInputFiles('input[type=file]', {name: 'copia.json', mimeType: 'application/json', buffer: fs.readFileSync(f)});
  await q.getByRole('button', {name: 'Restaurar', exact: true}).click(); await q.waitForFunction(x => Store.s.xp === x && Store.lessonDone('u1'), xp);
  await q.setInputFiles('input[type=file]', {name: 'foto.json', mimeType: 'application/json', buffer: Buffer.from('{"hola":1}')});
  await q.getByText('Ese fichero no es una copia de Atlas').waitFor(); assert.equal(await q.evaluate(() => Store.s.xp), xp); assert.deepEqual(q.errores, []);
});
prueba('una copia de la 0.7 manipulada no ejecuta nada', async () => {
  const x = '<img src=x onerror="window.PWN=1">', mal = {booted: true, name: x, skin: x, plan: {goal: 0, exam: x}, tracks: {iso27001: {lessons: {}, labs: {}, boss: {}, cards: {[x]: {box: 0, due: '2020-01-01'}}, known: {}, exams: [{date: '2026-01-01', n: x, pct: x}], mistakes: {x: {box: 0, due: '2020-01-01', item: {k: 'tf', q: x, a: true}}}}}};
  const p = await abrir({q: '?captura#/perfil'}); await p.setInputFiles('input[type=file]', {name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(mal))});
  await p.getByRole('button', {name: 'Restaurar', exact: true}).click(); for (const r of ['', 'repaso', 'repaso/errores', 'progreso', 'plan', 'examen']) await ir(p, r, 100);
  assert.equal(await p.evaluate(() => window.PWN), undefined); assert.deepEqual(p.errores, []);
});
prueba('empezar de cero borra el progreso y conserva los gustos', async () => {
  const p = await abrir({q: '?captura', estado: {booted: true, name: 'Ana', theme: 'dark', skin: 'cian', xp: 500}}); await p.evaluate(() => { Store.finishLesson('u1'); Store.reset(); });
  const s = await guardado(p); assert.equal(s.xp, 0); assert.deepEqual([s.name, s.theme, s.skin], ['Ana', 'dark', 'cian']);
});

/* ── Simulacro ── */
prueba('simulacro: sobrevive a una recarga y corrige bien', async () => {
  const p = await abrir({q: '?captura#/examen'}); await p.evaluate(() => { const q = App.examBank(); Player.exam(Player.examDraft([q.find(x => x.k === 'choice'), q.find(x => x.k === 'tf'), ...q.filter(x => x.scenario).slice(0, 8)], 15)); });
  const sol = await p.evaluate(() => { const d = Store.tr().draft; return d.ids.map((id, i) => d.order[i].indexOf(ATLAS.items.get(id).a) + 1); });
  for (let i = 0; i < 5; i++) { await p.keyboard.press(String(sol[i])); await p.keyboard.press('ArrowRight'); }
  assert.ok(await p.locator('.scenario').innerText(), 'se ve el escenario');
  await p.reload(); await p.getByText('Tienes un simulacro a medias').waitFor(); await p.getByText('5 de 10 respondidas').waitFor(); await p.getByRole('button', {name: 'Continuar'}).click();
  for (let i = 5; i < 9; i++) { await p.locator('.qnav button').nth(i).click(); await p.keyboard.press(String(sol[i])); }
  const b = p.getByRole('button', {name: 'Mantén para entregar'}), c = await b.boundingBox(); await p.mouse.move(c.x + 20, c.y + 10); await p.mouse.down(); await p.waitForTimeout(1500); await p.mouse.up();
  await p.getByText('9 de 10 correctas').waitFor(); await p.getByText('Dejaste 1 pregunta sin responder.').waitFor();
  const t = (await guardado(p)).tracks.iso27001; assert.equal(t.draft, null); assert.equal(t.exams[0].good, 9); assert.equal(Object.keys(t.mistakes).length, 1); assert.deepEqual(p.errores, []);
});
prueba('simulacro: el reloj no se para con la pestaña cerrada', async () => {
  const p = await abrir({q: '?captura#/examen'}); await p.evaluate(() => { const d = Player.examDraft(App.examBank().slice(0, 10), 15); d.start -= 9e5; d.end = Date.now() - 1000; Store.setDraft(d); });
  await p.reload(); await p.getByText('Se acabó el tiempo de tu simulacro').waitFor(); await p.getByRole('button', {name: 'Ver el resultado'}).click(); await p.getByText('Se acabó el tiempo: se ha corregido').waitFor(); assert.deepEqual(p.errores, []);
});

/* ── Buscador, plan y navegación ── */
prueba('buscador: el número exacto va primero y abre su ficha', async () => {
  const p = await abrir(), foco = () => p.evaluate(() => document.activeElement.getAttribute('role'));
  for (const [q, b, r] of [['4.1', '4.1', /clausulas\/4\.1$/], ['6.1', '6.1', /controles\/6\.1$/], ['8.13', '8.13', /controles\/8\.13$/], ['clausula', null, null]]) {
    await p.keyboard.press('Control+k'); assert.equal(await foco(), 'combobox'); await p.keyboard.type(q); await p.waitForSelector('.psearch-i');
    if (!r) { await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); assert.equal(await p.locator('.psearch').count(), 0); continue; }
    await p.keyboard.press('Enter'); await p.waitForFunction(x => new RegExp(x).test(location.hash), r.source); await p.locator('.big-n', {hasText: new RegExp('^' + b.replace('.', '\\.') + '$')}).waitFor(); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.panel'));
  }
  await p.keyboard.press('/'); await p.keyboard.type('zzzz'); await p.getByText('Nada coincide').waitFor(); assert.deepEqual(p.errores, []);
});
prueba('plan: se crea, reparte y tacha solo', async () => {
  const p = await abrir({q: '?captura#/plan'}); const f = await p.evaluate(() => Store.addDays(Store.day(), 40)); await p.fill('#plan-date', f); await p.getByRole('button', {name: 'Crear el plan'}).click();
  await p.getByRole('heading', {name: 'Para hoy'}).waitFor(); const id = await p.evaluate(() => Store.s.plan.today.ids[0]); assert.match(id, /^lec:/);
  await p.evaluate(u => Store.finishLesson(u), id.slice(4)); await ir(p, ''); await ir(p, 'plan'); assert.equal(await p.locator('.ptask-r.done').count(), 1); assert.equal(await p.locator('.pcal-d.hoy').count(), 1); assert.deepEqual(p.errores, []);
});
prueba('plan: una fecha pasada se rechaza con un mensaje', async () => {
  const p = await abrir({q: '?captura#/plan'}); await p.evaluate(() => { const i = document.querySelector('#plan-date'); i.removeAttribute('min'); i.value = '2020-01-01'; }); await p.getByRole('button', {name: 'Crear el plan'}).click();
  await p.getByText('Elige una fecha a partir de mañana').waitFor(); assert.equal(await p.evaluate(() => Store.s.plan), null);
});
prueba('teclado: el foco no se escapa del panel y vuelve a su sitio', async () => {
  const p = await abrir({q: '?captura#/norma/controles'}); await p.locator('.ctl').first().focus(); await p.keyboard.press('Enter'); await p.waitForSelector('.panel');
  for (let i = 0; i < 25; i++) { await p.keyboard.press('Tab'); assert.ok(await p.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('.panel')), 'Tab ' + i); }
  await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.panel')); assert.ok(await p.evaluate(() => !!document.activeElement.closest('.ctl')));
});
prueba('el título de la pestaña dice dónde estás', async () => {
  const p = await abrir(), t = new Set(); for (const r of ['', 'plan', 'doc/pol', 'b/m2', 'ciudad', 'perfil']) { await ir(p, r); t.add(await p.title()); } assert.equal(t.size, 6);
});
prueba('primera visita: bienvenida completa hasta Hoy', async () => {
  const p = await abrir({estado: null, w: 390, hh: 700}); for (let i = 0; i < 3; i++) await p.locator('.choice button').first().click();
  await p.getByText(/Son unas \d+ horas de trabajo/).waitFor(); await p.getByRole('button', {name: 'Empezar', exact: true}).last().click(); await p.locator('.ob').waitFor({state: 'detached'});
  assert.equal(await p.evaluate(() => Store.s.booted), true); assert.ok((await guardado(p)).plan, 'crea el plan'); assert.deepEqual(p.errores, []);
});
prueba('datos extremos: nombre larguísimo, 400 días y 20 simulacros no rompen el diseño', async () => {
  const days = {}; for (let i = 0; i < 400; i++) days[new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)] = {xp: 9999, mins: 900, lessons: 9, cards: 99, revs: 99};
  const exams = Array.from({length: 20}, () => ({date: '2026-01-01', good: 40, n: 40, pct: 1, pass: true, mins: 999}));
  const p = await abrir({w: 360, estado: {booted: true, name: 'Wolfeschlegelsteinhausenbergerdorff'.repeat(2), xp: 9999999, days, plan: {goal: 2, level: 0, min: 2, exam: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)}, tracks: {iso27001: {exams}}}});
  for (const r of ['', 'plan', 'perfil', 'progreso', 'examen', 'mas']) { await ir(p, r); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), r); } assert.deepEqual(p.errores, []);
});

/* ── Lanzador ── */
const solo = process.env.SOLO, cola = PRUEBAS.filter(([n]) => !solo || solo.split('|').some(s => n.includes(s))); let fallos = 0; const t0 = Date.now(), total = cola.length;
await Promise.all(Array.from({length: +process.env.A_LA_VEZ || 3}, async () => { let x; while ((x = cola.shift())) { try { await x[1](); console.log('✓', x[0]); } catch (e) { fallos++; console.log('✗', x[0], '\n   ', String(e.message).slice(0, 2500)); } } }));
console.log(`\n${total - fallos} de ${total} pruebas bien en ${Math.round((Date.now() - t0) / 1000)} s`);
await nav.close(); web.close(); process.exit(fallos || !total ? 1 : 0);
