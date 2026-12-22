/* Carga la app en Node sin navegador: los mismos scripts de index.html, en el mismo orden, hasta donde haga falta. */
import fs from 'node:fs';
import vm from 'node:vm';
const APP = new URL('../app/', import.meta.url);
const leer = (f) => fs.readFileSync(new URL(f, APP), 'utf8');
export const html = leer('index.html');

export function cargar({lang = 'es', guardado = {}, hasta = 'js/store.js', ahora} = {}) {
  const disco = new Map(Object.entries(guardado)), oyentes = {};
  const nada = () => ({setAttribute() {}, append() {}, classList: {add() {}}, dataset: {}, style: {}});
  const w = {console, URL, setTimeout, location: {search: '?lang=' + lang, hostname: 'localhost'},
    localStorage: {getItem: k => disco.has(k) ? disco.get(k) : null, setItem: (k, v) => disco.set(k, String(v)), removeItem: k => disco.delete(k)},
    matchMedia: () => ({matches: false}), addEventListener: (t, f) => (oyentes[t] = oyentes[t] || []).push(f),
    document: {documentElement: nada(), head: nada(), createElement: nada, getElementById: () => null, querySelector: () => null, addEventListener() {}, write() {}}};
  w.window = w;
  const c = vm.createContext(w), run = (f) => vm.runInContext(leer(f), c, {filename: f});
  if (ahora) vm.runInContext(`{const D=Date,t=${Date.parse(ahora)};Date=class extends D{constructor(...a){a.length?super(...a):super(t)}static now(){return t}}}`, c);
  const guiones = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(f => !/intro|privado/.test(f));
  for (const f of guiones) {
    run(f);
    if (f === 'js/carga.js' && lang === 'en') diccionarios().forEach(d => run('i18n/en-' + d + '.js'));
    if (f === hasta) break;
  }
  return {w, disco, run, avisar: (t, e) => (oyentes[t] || []).forEach(f => f(e)), eval: (s) => vm.runInContext(s, c)};
}
export const diccionarios = () => { const m = leer('js/carga.js').match(/\[((?:'\w+',?\s*)+)\]/g).find(x => x.includes("'v08'")); return [...m.matchAll(/'(\w+)'/g)].map(x => x[1]); };
export { leer, APP };
