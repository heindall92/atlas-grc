/* Atlas GRC · lo que hay que decidir antes de pintar: tema, color de acento e idioma (sin parpadeo). */
(function () {
  const q = (k) => (location.search.match(new RegExp('[?&]' + k + '=([\\w-]+)')) || [])[1];
  const DEMO = /[?&]demo(&|$)/.test(location.search);
  const root = document.documentElement;
  /* Acentos. Sin acento elegido manda el color de la norma activa (malva en la ISO 27001).
     Todos cumplen 4,5:1 como texto y como fondo de botón (lo comprueba tests/unit.mjs). */
  const SKINS = {
    carmesi: {n: 'Carmesí', color: '#c80a1e', color2: '#ff5a3c', dark: '#ff6b7a', dark2: '#ffa38f'},
    cian: {n: 'Cian', color: '#176f91', color2: '#2fb5c4', dark: '#53bbdd', dark2: '#8fe0e8'},
    coral: {n: 'Coral', color: '#c93a42', color2: '#ff9a76', dark: '#ff8287', dark2: '#ffb199'},
    azul: {n: 'Azul eléctrico', color: '#1f5cff', color2: '#00b8ff', dark: '#7aa5ff', dark2: '#4fd8ff'},
    verde: {n: 'Verde', color: '#0a7541', color2: '#7cc83a', dark: '#34d27d', dark2: '#a6e65a'}
  };
  const MALVA = {n: 'Malva', color: '#5e5ce6', color2: '#bf5af2', dark: '#9a97ff', dark2: '#da8fff'};
  let s = {};
  try { s = JSON.parse(localStorage.getItem(DEMO ? 'atlas-grc.demo' : 'atlas-grc.v1') || '{}') || {}; } catch (e) { /* modo privado o datos dañados: valores por defecto */ }
  const tema = (DEMO && q('tema')) || s.theme || 'light';
  const piel = (DEMO && q('piel')) || s.skin;

  window.PINTA = {
    SKINS, MALVA, intro: s.intro !== false,
    tema(t) {
      const real = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t === 'dark' ? 'dark' : 'light';
      root.setAttribute('data-theme', real); return real;
    },
    acento(id, norma) {
      const c = SKINS[id] || norma || MALVA;
      if (SKINS[id]) root.dataset.skin = id; else delete root.dataset.skin;
      let st = document.getElementById('track-style');
      if (!st) { st = document.createElement('style'); st.id = 'track-style'; document.head.append(st); }
      st.textContent = `:root:root{--track:${c.color};--track-2:${c.color2};--track-ink:#fff;--deep:${c.color};--deep-2:${c.color2}}:root:root[data-theme="dark"]{--track:${c.dark};--track-2:${c.dark2};--track-ink:#0b0a1a}`;
      const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', c.color);
      return c;
    }
  };
  PINTA.tema(tema); PINTA.acento(piel);
  /* &captura: sin animaciones de entrada (para las capturas del README y las pruebas) */
  if (/[?&]captura(&|$)/.test(location.search)) root.classList.add('captura');
  /* En inglés se cargan los diccionarios (solo entonces) */
  if (I18N.lang === 'en') ['ui', 'extra', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12', 'c13', 'audit', 'audit2', 'v08'].forEach(f => document.write('<script src="i18n/en-' + f + '.js"><\/script>'));
})();
