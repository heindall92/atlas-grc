/* Atlas GRC · interruptor de tema, pestañas líquidas, zona para soltar y ayudas.
   Adaptado de «Theme Switch», «Liquid Tabs» y «Dynamic Drop Zone» de Pin UI (MIT, © Rachit Thakur):
   github.com/shadcn-labs/Pin-UI. Reescrito sin React ni Motion. Ver NOTICE.md. */
(function () {
  const {h, icon} = UI;
  const EASE = 'cubic-bezier(.23,1,.32,1)';
  const dark = () => document.documentElement.getAttribute('data-theme') === 'dark';

  /* ── Interruptor de tema: el tema nuevo se descubre en círculo desde el botón ── */
  function themeSwitch() {
    return h('button.ib.press.pts', {type: 'button', role: 'switch', 'aria-checked': String(dark()), 'aria-label': 'Modo oscuro', title: 'Modo claro u oscuro', onclick: (e) => setTheme(dark() ? 'light' : 'dark', e.currentTarget)},
      h('span.pts-moon', icon('moon')), h('span.pts-sun', icon('sun')));
  }
  function setTheme(t, from) {
    const apply = () => { PINTA.tema(t); Store.set('theme', t); document.querySelectorAll('.pts').forEach(b => b.setAttribute('aria-checked', String(dark()))); };
    if (!from || !document.startViewTransition || UI.RM()) return apply();
    const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.documentElement.classList.add('vt-theme');
    const vt = document.startViewTransition(apply);
    vt.ready.then(() => document.documentElement.animate({clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`]}, {duration: 420, easing: EASE, pseudoElement: '::view-transition-new(root)'})).catch(() => {});
    vt.finished.catch(() => {}).finally(() => document.documentElement.classList.remove('vt-theme'));
  }

  /* ── Pestañas líquidas: dos gotas bajo un filtro que las funde viajan a distinta velocidad hasta la activa.
     Se recuerda dónde estaban aunque la pantalla se vuelva a pintar. Solo se anima transform. ── */
  const DROPS = new Map();
  function liquid(root) {
    (root || document).querySelectorAll('[data-liquid]').forEach(nav => {
      const act = nav.querySelector('[aria-pressed="true"],[aria-current="page"]'), key = nav.dataset.liquid;
      let layer = nav.querySelector(':scope > .pltabs');
      RO.observe(nav);
      if (!act || !act.offsetParent) { layer && layer.remove(); return; }
      if (!layer) { layer = h('span.pltabs', {'aria-hidden': 'true'}, h('i'), h('i')); nav.prepend(layer); }
      const a = {x: act.offsetLeft, y: act.offsetTop, w: act.offsetWidth, h: act.offsetHeight}, old = DROPS.get(key);
      [...layer.children].forEach((g, i) => {
        Object.assign(g.style, {width: a.w + 'px', height: a.h + 'px', transform: `translate(${a.x}px,${a.y}px)`});
        if (old && old.y === a.y && old.x !== a.x && !UI.RM()) g.animate({transform: [`translate(${old.x}px,${old.y}px)`, `translate(${a.x}px,${a.y}px)`]}, {duration: i ? 420 : 240, easing: EASE});
      });
      DROPS.set(key, a);
    });
  }
  /* Si el grupo cambia de ancho sin que nadie lo pulse (al traducirse, al llegar la letra) la gota se recoloca */
  const RO = new ResizeObserver(es => es.forEach(({target: t}) => { if (t.isConnected) { DROPS.delete(t.dataset.liquid); liquid(t.parentNode); } else RO.unobserve(t); }));
  addEventListener('resize', () => { DROPS.clear(); liquid(); });
  /* Grupo de opciones con pestañas líquidas */
  function tabs(key, label, opts, value, on) {
    const el = h('div.seg', {role: 'group', 'aria-label': label, 'data-liquid': key}, opts.map(([v, t, tip]) =>
      h('button', {type: 'button', 'aria-pressed': String(v === value), title: tip || null, onclick: (e) => {
        el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); liquid(el.parentNode); on(v); }}, t)));
    requestAnimationFrame(() => el.isConnected && liquid(el.parentNode));
    return el;
  }

  /* ── Zona para soltar: es la etiqueta de un <input type="file">, así que sirve igual con ratón, teclado,
     dedo y lector de pantalla. Lo que se suelta sigue el mismo camino que lo que se elige. ── */
  const MAX = 5 * 1024 * 1024;
  function dropZone({id, title, detail, accept = '.json,application/json', onFile}) {
    const note = h('p.pdz-n', {id: id + '-n', 'aria-live': 'polite'});
    const input = h('input', {id, type: 'file', accept, 'aria-describedby': id + '-n', onchange: () => {
      const f = input.files[0]; if (!f) return; input.value = '';
      if (f.size > MAX) { note.textContent = 'Ese archivo pesa demasiado para ser una copia de Atlas.'; return; }
      note.textContent = f.name; onFile(f);
    }});
    return h('div.pdz', {'data-for': id}, input,
      h('label.pdz-card', {for: id}, h('span.pdz-rings', {'aria-hidden': 'true'}, h('i'), h('i'), h('i'), h('i')), h('span.pdz-ic', icon('upload')), h('span.pdz-t', h('b', title), h('small', detail))), note);
  }
  const files = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  const over = (z) => document.querySelectorAll('.pdz').forEach(x => x.classList.toggle('over', x === z));
  document.addEventListener('dragover', (e) => {
    if (!files(e)) return;
    e.preventDefault();   // también fuera de la zona: soltar un archivo no debe sacarte de la app
    const z = e.target.closest && e.target.closest('.pdz'); e.dataTransfer.dropEffect = z ? 'copy' : 'none'; over(z);
  });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) over(null); });
  document.addEventListener('drop', (e) => {
    if (!files(e)) return;
    e.preventDefault(); over(null);
    const z = e.target.closest && e.target.closest('.pdz'); if (!z || !e.dataTransfer.files.length) return;
    const inp = document.getElementById(z.dataset.for), dt = new DataTransfer(); dt.items.add(e.dataTransfer.files[0]);
    inp.files = dt.files; inp.dispatchEvent(new Event('change'));
  });

  /* ── Ayudas: el title de cualquier control se muestra con el estilo de la app. La primera espera 400 ms; mientras
     sigas pasando por otros controles, salen al momento. También con el foco del teclado. ── */
  const bubble = h('div.tip', {id: 'tip', role: 'tooltip', hidden: true});
  let tT, warmUntil = 0, owner = null;
  function showTip(el, text) {
    owner = el; bubble.textContent = text; bubble.hidden = false;
    const r = el.getBoundingClientRect(), w = bubble.offsetWidth, hh = bubble.offsetHeight;
    const below = r.top < hh + 14, x = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2));
    bubble.style.left = x + 'px'; bubble.style.top = (below ? r.bottom + 8 : r.top - hh - 8) + 'px';
    bubble.style.transformOrigin = (r.left + r.width / 2 - x) + 'px ' + (below ? 'top' : 'bottom');
    el.setAttribute('aria-describedby', 'tip');
  }
  function hideTip() {
    clearTimeout(tT); if (!owner) return;
    if (owner.getAttribute('aria-describedby') === 'tip') owner.removeAttribute('aria-describedby');
    if (owner.matches('.help-b')) owner.setAttribute('aria-expanded', 'false');
    owner = null; bubble.hidden = true; warmUntil = Date.now() + 500;
  }
  const tipOf = (t) => {
    const el = t && t.closest && t.closest('[title],[data-tip]'); if (!el || el.closest('svg')) return null;
    if (el.hasAttribute('title')) {   // se guarda para que el navegador no enseñe además el suyo
      const s = el.getAttribute('title'); el.dataset.tip = s; el.removeAttribute('title');
      if (!el.textContent.trim() && !el.hasAttribute('aria-label')) el.setAttribute('aria-label', s);
    }
    return el.dataset.tip ? el : null;
  };
  const arm = (e, wait) => {
    const el = tipOf(e.target); if (el === owner) return; hideTip(); if (!el) return;
    const now = Date.now() < warmUntil; bubble.classList.toggle('now', now);
    tT = setTimeout(() => el.isConnected && showTip(el, el.dataset.tip), now ? 0 : wait);
  };
  document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') arm(e, 400); });
  document.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse' && !e.relatedTarget) hideTip(); });
  document.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) arm(e, 400); });
  document.addEventListener('focusout', hideTip);
  document.addEventListener('pointerdown', (e) => { if (!(e.target.closest && e.target.closest('.help-b'))) hideTip(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
  addEventListener('scroll', hideTip, {passive: true, capture: true});
  /* «?» junto a un título: se abre también con un toque */
  function help(text) {
    return h('button.help-b', {type: 'button', 'aria-label': 'Ayuda', 'data-tip': text, 'aria-expanded': 'false', onclick: (e) => {
      e.preventDefault(); const b = e.currentTarget; clearTimeout(tT); showTip(b, I18N.t(text)); b.setAttribute('aria-expanded', 'true'); }}, icon('circle-help'));
  }
  document.body.append(bubble);

  window.Pin = {themeSwitch, setTheme, liquid, tabs, dropZone, help, hideTip};
})();
