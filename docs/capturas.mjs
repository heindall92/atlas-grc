/* Regenera las capturas del README en docs/img/readme (WebP a doble resolución).
   Uso:  python3 serve.py 8643 --no-browser &   node docs/capturas.mjs [nombre…] */
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const {chromium} = createRequire(process.env.MODULOS ? process.env.MODULOS + '/' : import.meta.url)('playwright');
const U = process.env.ATLAS || 'http://127.0.0.1:8643/', OUT = fileURLToPath(new URL('./img/readme/', import.meta.url));
const D = [1360, 850], M = [390, 844];
/* nombre: [ruta, parámetros de la demo, tamaño, qué hacer antes] */
const FOTOS = {
  'hoy-light': ['', ''], 'hoy-dark': ['', 'tema=dark'], 'hoy-en-light': ['', 'lang=en'],
  'plan-light': ['plan', ''], 'perfil-dark': ['perfil', 'tema=dark'],
  'buscador-light': ['', '', D, async (p) => { await p.keyboard.press('Control+k'); await p.keyboard.type('riesgo'); }],
  'bloque-light': ['b/m2', ''], 'leccion-light': ['leccion/u8', ''], 'norma-dark': ['norma/controles', 'tema=dark'], 'caso-light': ['caso', ''],
  'soa-dark': ['doc/soa', 'tema=dark'], 'doc-light': ['doc/ctx', ''], 'examen-dark': ['examen', 'tema=dark'],
  'simulacro-light': ['examen', '', D, async (p) => { await p.evaluate(() => { const q = App.examBank(), e = q.find(x => x.scenario && x.k === 'choice'); Player.exam(Player.examDraft([e, ...q.filter(x => x !== e && x.k === 'choice').slice(0, 39)], 60)); }); await p.keyboard.press('2'); }],
  'ciudad-light': ['ciudad', '', D, (p) => p.waitForTimeout(6000)], 'ciudad-dark': ['ciudad', 'tema=dark', D, (p) => p.waitForTimeout(6000)],
  'auditoria-light': ['auditoria', ''], 'auditoria-evidencias-light': ['auditoria/c01/evidencias', ''],
  'piel-carmesi': ['', 'piel=carmesi'], 'piel-cian': ['', 'piel=cian'], 'piel-coral': ['', 'piel=coral'], 'piel-azul': ['', 'piel=azul'], 'piel-verde': ['', 'piel=verde'],
  'movil-light': ['', '', M], 'movil-dark': ['plan', 'tema=dark', M], 'movil-en-light': ['mas', 'lang=en', M]
};
const quiero = process.argv.slice(2), b = await chromium.launch({executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(process.env.CHROME ? ['--no-sandbox'] : [])]});
const cola = Object.entries(FOTOS).filter(([n]) => !quiero.length || quiero.includes(n));
await Promise.all([0, 1, 2].map(async () => { let x; while ((x = cola.shift())) {
  const [n, [ruta, q, [width, height] = D, antes]] = x, c = await b.newContext({viewport: {width, height}, deviceScaleFactor: 2, reducedMotion: 'reduce', locale: 'es-ES'}), p = await c.newPage();
  await p.goto(`${U}?demo&captura&${q}#/${ruta}`); await p.waitForTimeout(700); if (antes) { await antes(p); await p.waitForTimeout(300); }
  const png = (await p.screenshot()).toString('base64'), t = await c.newPage();
  const webp = await t.evaluate(async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; k.getContext('2d').drawImage(i, 0, 0); return k.toDataURL('image/webp', .88).split(',')[1]; }, png);
  fs.writeFileSync(OUT + n + '.webp', Buffer.from(webp, 'base64')); console.log('✓', n); await c.close();
} }));
await b.close();
