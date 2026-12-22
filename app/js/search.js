/* Atlas GRC · buscador (Ctrl K).
   Adaptado de «Search Card» de Pin UI (MIT, © Rachit Thakur): recientes, fichas de categoría y una lámina que se
   desliza bajo la fila activa. Se abre y se cierra sin animación, porque se usa mucho y con el teclado. */
(function () {
  const {h, icon} = UI;
  const CATS = [['sec', 'Secciones'], ['uni', 'Unidades'], ['cla', 'Cláusulas'], ['ctl', 'Controles'], ['glo', 'Glosario'], ['doc', 'Documentos'], ['aud', 'Auditoría']];
  const plain = (s) => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  let open = null;

  function index() {
    const T = App.T(), out = [], N = T.norma || {clauses: [], controls: []};
    const add = (cat, id, ic, t, s, href, n) => out.push({cat, id: cat + ':' + id, ic, t, s: s || '', href, n: n || null});
    App.SECTIONS.forEach(([, list]) => list.forEach(([href, ic, t, s]) => add('sec', href, ic, t, s, href)));
    Views.allUnits().forEach(u => add('uni', u.id, u.icon || 'book-open', 'Unidad ' + u.n + ' · ' + u.t, u.s, '#/u/' + u.id));
    N.clauses.forEach(c => c.sub.forEach(s => add('cla', s.n, 'scroll-text', s.n + ' · ' + s.t, s.plain, '#/norma/clausulas/' + s.n, s.n)));
    N.controls.forEach(c => add('ctl', c[0], 'shield', c[0] + ' · ' + c[1], c[2], '#/norma/controles/' + c[0], c[0]));
    (T.glossary || []).forEach(g => { const k = g.key || g[0]; add('glo', k, 'book-a', g[0], g[1], '#/glosario/' + encodeURIComponent(k)); });
    ((T.caso && T.caso.docs) || []).forEach(d => add('doc', d.id, 'file-text', d.code + ' · ' + d.t, d.why, '#/doc/' + d.id));
    ((window.AUDIT && AUDIT.order) || []).forEach(id => { const C = AUDIT.cases[id]; add('aud', id, 'scan-search', 'Caso ' + C.n + ' · ' + C.t, C.s, '#/auditoria/' + id); });
    out.forEach(x => { x.t = I18N.t(x.t); x.s = I18N.t(x.s); x.nt = plain(x.t); x.ns = plain(x.s); });
    return out;
  }
  /* Todas las palabras tienen que aparecer. Un número exacto («6.1») va primero; después manda el título */
  function find(idx, text, cat) {
    const q = plain(text).trim().replace(/^(a|anexo a|annex a|control|clausula|clause)[\s.]+(?=\d)/, ''), ws = q.split(/\s+/).filter(Boolean);
    const pool = cat ? idx.filter(x => x.cat === cat) : idx;
    if (!ws.length) return pool;
    return pool.map((x, i) => {
      let s = x.n && x.n === q ? 100 : 0;
      for (const w of ws) { const v = x.n && x.n.startsWith(w) ? 8 : x.nt.startsWith(w) ? 6 : x.nt.includes(' ' + w) ? 5 : x.nt.includes(w) ? 3 : x.ns.includes(w) ? 1 : 0; if (!v) return null; s += v; }
      return [s, i, x];
    }).filter(Boolean).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(r => r[2]);
  }

  function show() {
    if (open || UI.modalOpen()) return;
    const idx = index(); let cat = null, sel = 0, res = [], rows = [];
    const input = h('input', {type: 'text', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'psr', 'aria-autocomplete': 'list', 'aria-label': 'Buscar', placeholder: 'Cláusula, control, término, unidad…', autocomplete: 'off', spellcheck: 'false', maxlength: 80});
    const chips = h('div.psearch-c', {role: 'group', 'aria-label': 'Tipo de resultado'}, CATS.map(([k, t]) => h('button', {type: 'button', 'aria-pressed': 'false', onclick: (e) => { cat = cat === k ? null : k; chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(cat != null && b === e.currentTarget))); draw(); input.focus(); }}, t)));
    const head = h('span', {role: 'status'}), wipe = h('button.link', {type: 'button', onclick: () => { Store.set('recent', []); draw(); input.focus(); }}, 'Borrar recientes');
    const lam = h('span.psearch-m', {'aria-hidden': 'true'}), listEl = h('div', {id: 'psr', role: 'listbox', 'aria-label': 'Resultados'});
    const none = h('p.psearch-e', {hidden: true}, 'Nada coincide. Prueba con una sola palabra o con el número: «6.1», «8.13».');
    const scroller = h('div.psearch-r', {tabindex: '-1'}, lam, listEl, none);
    const box = h('div.psearch', h('div.psearch-f', icon('search'), input, h('button.ib.press', {type: 'button', 'aria-label': 'Cerrar', onclick: () => close()}, icon('x'))), chips,
      h('div.psearch-h', head, wipe), scroller,
      h('div.psearch-k', h('span', h('kbd', '↑↓'), ' moverte'), h('span', h('kbd', 'Intro'), ' abrir'), h('span', h('kbd', 'Esc'), ' cerrar')));
    const wrap = h('div.psearch-w', {role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Buscar'}, h('div.psearch-v', {onclick: () => close()}), box);
    const mark = (still) => {
      rows.forEach((r, i) => r.setAttribute('aria-selected', String(i === sel)));
      const r = rows[sel]; lam.style.opacity = r ? 1 : 0; if (!r) { input.removeAttribute('aria-activedescendant'); return; }
      input.setAttribute('aria-activedescendant', r.id);
      if (still) lam.style.transition = 'none';
      lam.style.height = r.offsetHeight + 'px'; lam.style.transform = `translateY(${r.offsetTop}px)`;
      if (still) { void lam.offsetWidth; lam.style.transition = ''; scroller.scrollTop = 0; } else r.scrollIntoView({block: 'nearest'});
    };
    const draw = () => {
      const q = input.value.trim(), rec = q ? [] : Store.s.recent.map(id => idx.find(x => x.id === id)).filter(x => x && (!cat || x.cat === cat));
      const all = rec.length ? rec : find(idx, q, cat || (q ? null : 'sec')); res = all.slice(0, 40); sel = 0;
      head.textContent = rec.length ? 'Recientes' : !q ? 'Sugerencias' : all.length === 1 ? '1 resultado' : all.length + ' resultados'; wipe.hidden = !rec.length;
      none.hidden = !!res.length; listEl.hidden = !res.length; input.setAttribute('aria-expanded', String(!!res.length));
      rows = res.map((x, i) => h('div.psearch-i', {role: 'option', id: 'ps-' + i, 'aria-selected': 'false', onclick: () => go(i), onpointermove: () => { if (sel !== i) { sel = i; mark(); } }}, h('span.psearch-ic', icon(x.ic)), h('span', h('b', x.t), x.s ? h('small', x.s) : null)));
      listEl.replaceChildren(...rows); mark(true);
    };
    const go = (i) => { const x = res[i]; if (!x) return; Store.set('recent', [x.id, ...Store.s.recent.filter(r => r !== x.id)].slice(0, 6)); close(true); App.go(x.href); };
    let release = () => {};
    const close = () => { if (!open) return; open = null; wrap.remove(); release(); };
    wrap.addEventListener('keydown', (e) => {
      const n = res.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!n) return; e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; mark(); }
      else if (e.key === 'Enter' && e.target === input) { e.preventDefault(); go(sel); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (input.value) { input.value = ''; draw(); input.focus(); } else close(); }
    });
    input.addEventListener('input', draw);
    document.body.append(wrap); open = {close}; release = UI.modal(wrap, close); draw(); input.focus();
  }
  window.Search = {show, toggle: () => open ? open.close() : show(), index, find, plain};
})();
