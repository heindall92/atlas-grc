/* Atlas GRC · estado y progreso.
   Todo se guarda en este navegador (localStorage). Cada norma tiene su propio progreso. */
(function () {
  /* Modo demostración (?demo): progreso de ejemplo guardado aparte; nunca toca el progreso real */
  const DEMO = /[?&]demo(&|$)/.test(location.search);
  const KEY = DEMO ? 'atlas-grc.demo' : 'atlas-grc.v1';
  const BOXES = [0, 1, 3, 7, 14, 30];      // días de espera por caja (Leitner)
  const day = (d = new Date()) => {
    const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return z.toISOString().slice(0, 10);
  };
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return day(d); };

  const blank = () => ({v: 1, theme: null, skin: null, track: 'iso27001', booted: false, name: '', sound: true, intro: true, xp: 0, days: {}, goal: 60, plan: null, recent: [], city: null, tracks: {}});
  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* ── Saneado: del disco o de una copia solo pasa lo que Atlas entiende, con el tipo y los límites que espera.
     Así una copia incompleta no deja la app en blanco y una manipulada no puede inyectar nada. ── */
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const num = (v, max = 1e9, d = 0) => typeof v === 'number' && isFinite(v) ? Math.min(max, Math.max(0, v)) : d;
  const int = (v, max, d) => Math.round(num(v, max, d));
  const str = (v, max = 200) => typeof v === 'string' ? v.slice(0, max) : '';
  const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  const iso = (v) => typeof v === 'string' && DATE.test(v) ? v : null;
  const map = (o, f, okKey = /^[\w.-]{1,40}$/) => { const r = {}; if (isObj(o)) for (const k of Object.keys(o)) { if (k === '__proto__' || !(okKey.test ? okKey.test(k) : okKey(k))) continue; const v = f(o[k], k); if (v != null) r[k] = v; } return r; };
  const list = (a, f, n) => (Array.isArray(a) ? a.map(f).filter(x => x != null).slice(0, n) : []);
  const text = (k) => k.length > 0 && k.length <= 1200;
  function cleanDraft(d) {
    if (!isObj(d) || !Array.isArray(d.ids) || !d.ids.length || d.ids.length > 100) return null;
    const items = d.ids.map(id => ATLAS.items.get(id)); if (items.some(x => !x)) return null;
    const start = num(d.start, 9e15), end = num(d.end, 9e15); if (!start || end <= start) return null;
    const order = items.map((it, k) => {
      const all = it.k === 'tf' ? [true, false] : it.opts.map((_, i) => i), o = (d.order || [])[k];
      return Array.isArray(o) && o.length === all.length && all.every(x => o.includes(x)) ? o : all;
    });
    return {ids: d.ids.slice(), order, ans: items.map((_, k) => order[k].includes((d.ans || [])[k]) ? d.ans[k] : null), flags: list(d.flags, x => Number.isInteger(x) && x >= 0 && x < items.length ? x : null, 100), i: int(d.i, items.length - 1), start, end};
  }
  function clean(o) {
    const s = blank(); if (!isObj(o)) return s;
    s.theme = ['light', 'dark', 'auto'].includes(o.theme) ? o.theme : null;
    s.skin = PINTA.SKINS[o.skin] ? o.skin : null;
    s.track = ATLAS.tracks.some(t => t.id === o.track && t.status === 'activo') ? o.track : 'iso27001';
    s.booted = !!o.booted; s.name = str(o.name, 60); s.sound = o.sound !== false; s.intro = o.intro !== false;
    s.xp = int(o.xp, 1e7); s.goal = [30, 60, 100].includes(o.goal) ? o.goal : 60;
    s.days = map(o.days, d => isObj(d) ? {xp: int(d.xp, 1e5), mins: int(d.mins, 1440), lessons: int(d.lessons, 999), cards: int(d.cards, 9999), revs: int(d.revs, 9999)} : null, DATE);
    if (isObj(o.plan)) {
      const p = o.plan, opt = (v) => [0, 1, 2].includes(v) ? v : 0, t = p.today;
      s.plan = {goal: opt(p.goal), level: opt(p.level), min: [0, 1, 2].includes(p.min) ? p.min : 1, exam: iso(p.exam), today: isObj(t) && iso(t.d) ? {d: t.d, ids: list(t.ids, x => typeof x === 'string' && /^[a-z]+:[\w.-]+$/.test(x) ? x : null, 60)} : null};
    }
    s.recent = list(o.recent, x => typeof x === 'string' && x.length < 140 ? x : null, 6);
    if (isObj(o.city)) s.city = {b: map(o.city.b, v => int(v, 99)), t: int(o.city.t, 9999), l: int(o.city.l, 999), w: int(o.city.w, 999)};
    s.tracks = map(o.tracks, t => isObj(t) ? {
      lessons: map(t.lessons, iso),
      labs: map(t.labs, l => isObj(l) ? {best: num(l.best, 1), first: num(l.first, 1), last: iso(l.last) || day()} : null),
      boss: map(t.boss, b => isObj(b) ? {won: !!b.won, best: num(b.best, 1), last: iso(b.last) || day()} : null),
      cards: map(t.cards, c => isObj(c) ? {box: int(c.box, 5), due: iso(c.due) || day()} : null, text),
      mistakes: mistakes(t.mistakes),
      known: map(t.known, v => v ? 1 : null, /^\d\.\d{1,2}$/), docs: map(t.docs, iso),
      exams: list(t.exams, e => isObj(e) && iso(e.date) && num(e.n, 100) ? {date: e.date, good: int(e.good, 100), n: int(e.n, 100), pct: num(e.pct, 1), pass: !!e.pass, mins: int(e.mins, 999)} : null, 20),
      draft: cleanDraft(t.draft)
    } : null, (k) => ATLAS.tracks.some(x => x.id === k));
    return s;
  }
  /* Un error guarda solo qué pregunta fue y cuándo toca; el texto sale siempre del banco. Las versiones anteriores
     copiaban la pregunta entera: se busca por enunciado y, si no aparece, se conserva sin mostrarla. */
  function mistakes(o) {
    const r = {};
    if (isObj(o)) Object.keys(o).slice(0, 3000).forEach(k => {
      const m = o[k]; if (!isObj(m) || k === '__proto__') return;
      const q = str(isObj(m.item) ? m.item.q : m.q, 1200), id = ATLAS.items.has(k) ? k : q ? ATLAS.itemPorTexto(q) : null;
      if (!id && !q) return;
      const v = {box: int(m.box, 2), due: iso(m.due) || day()}; if (!id) v.q = q;
      const key = id || k.slice(0, 1300), ya = r[key]; if (!ya || v.due < ya.due) r[key] = v;
    });
    return r;
  }

  /* ── Fusión a tres bandas ── */
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const SUMA = new Set(['xp', 'mins', 'lessons', 'cards', 'revs']);
  function merge(base, mine, disk, key) {
    if (same(mine, disk) || same(mine, base)) return disk;
    if (same(disk, base)) return mine;
    if (isObj(mine) && isObj(disk)) {
      const b = isObj(base) ? base : {}, r = {};
      if (key !== 'draft') { new Set([...Object.keys(disk), ...Object.keys(mine)]).forEach(k => { const v = merge(b[k], mine[k], disk[k], k); if (v !== undefined) r[k] = v; }); return r; }
    }
    if (typeof mine === 'number' && typeof disk === 'number') return SUMA.has(key) ? Math.max(0, disk + mine - (base || 0)) : key === 'best' ? Math.max(mine, disk) : mine;
    if (key === 'exams' && Array.isArray(mine) && Array.isArray(disk)) { const old = (base || []).map(x => JSON.stringify(x)); return mine.filter(x => !old.includes(JSON.stringify(x))).concat(disk).slice(0, 20); }
    return mine;
  }

  const listeners = new Set();
  const emit = (what) => listeners.forEach(f => f(what));
  let S;
  try { S = clean(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = blank(); }

  if (DEMO && !S.booted) {
    const t0 = new Date(); const d = (n) => { const x = new Date(t0); x.setDate(x.getDate() - n); return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
    const days = {}; [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 19, 22].forEach((n, i) => { days[d(n)] = {xp: n === 0 ? 42 : 30 + (i * 17) % 70, mins: 12 + (i * 7) % 25, lessons: n === 0 ? 1 : 1, cards: n === 0 ? 6 : 8}; });
    const lab = (b) => ({best: b, first: b, last: d(3)});
    const L = {}, labs = {}, boss = {};
    ['u0', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u9', 'u10'].forEach(u => { L[u] = d(5); });
    ['u0l1', 'u1l1', 'u1l2', 'u1l3', 'u2l1', 'u2l2', 'u3l1', 'u3l2', 'u4l1', 'u4l2', 'u4l3', 'u5l1', 'u5l2', 'u6l1', 'u6l2', 'u7l1', 'u9l1'].forEach((id, i) => { labs[id] = lab(i % 3 ? 1 : .8); });
    ['u0', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6'].forEach(u => { boss[u] = {won: true, best: .9, last: d(4)}; });
    const ex = new Date(t0); ex.setDate(ex.getDate() + 45);
    S = clean({booted: true, name: 'Lucía Marín', xp: 1840, days, goal: 60, plan: {goal: 0, level: 0, min: 1, exam: day(ex)},
      tracks: {iso27001: {lessons: L, labs, boss, cards: {}, mistakes: {}, known: {'5.1': 1, '5.2': 1, '5.3': 1, '5.9': 1, '5.15': 1, '8.5': 1, '8.13': 1, '8.8': 1}, docs: {pol: d(2), ctx: d(2), org: d(1), met: d(1)},
        exams: [{date: d(1), good: 33, n: 40, pct: .825, pass: true, mins: 41}, {date: d(8), good: 27, n: 40, pct: .675, pass: false, mins: 52}]}}});
  }
  /* Solo en la demo: &tema=dark y &piel=coral|azul|verde|carmesi|cian (para las capturas) */
  { const m = location.search.match(/[?&]tema=(light|dark)/), p = location.search.match(/[?&]piel=(\w+)/); if (DEMO && m) S.theme = m[1]; if (DEMO && p) S.skin = p[1]; }

  /* ── Guardado ──
     Con Atlas abierto en dos pestañas, cada una solo conoce lo suyo. Antes de escribir se mira si el disco ha
     cambiado y, si es así, se funden los dos cambios partiendo del último estado común (BASE). */
  let BASE = clone(S), raw = null, warned = false;
  try { raw = localStorage.getItem(KEY); } catch (e) { /* modo privado */ }
  function save() {
    try {
      const disk = localStorage.getItem(KEY);
      if (disk !== raw && disk) { try { S = clean(merge(BASE, S, clean(JSON.parse(disk)))); } catch (e) { /* disco dañado: manda la memoria */ } }
      const txt = JSON.stringify(S);
      localStorage.setItem(KEY, txt); raw = txt; BASE = JSON.parse(txt);
    } catch (e) { if (!warned) { warned = true; setTimeout(() => emit('nosave'), 0); } }
  }
  addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    let d; try { d = clean(JSON.parse(e.newValue || '{}')); } catch (x) { return; }
    S = clean(merge(BASE, S, d)); raw = e.newValue; BASE = clone(d); emit('sync');
  });
  const tr = (id = S.track) => S.tracks[id] || (S.tracks[id] = {lessons: {}, labs: {}, boss: {}, cards: {}, mistakes: {}, known: {}, docs: {}, exams: [], draft: null});
  const today = () => S.days[day()] || (S.days[day()] = {xp: 0, mins: 0, lessons: 0, cards: 0, revs: 0});

  const Store = {
    day, addDays, BOXES,
    get s() { return S; },
    tr,
    today,
    on(f) { listeners.add(f); return () => listeners.delete(f); },
    save,
    set(k, v) { S[k] = v; save(); emit(k); },

    addXP(n) {
      if (!n) return;
      S.xp += n; today().xp += n; save(); emit('xp');
    },
    addMinutes(m) { today().mins += m; save(); },

    streak() {
      let n = 0, d = day();
      if (!(S.days[d] && S.days[d].xp > 0)) d = addDays(d, -1);   // hoy aún no cuenta hasta que estudies
      while (S.days[d] && S.days[d].xp > 0) { n++; d = addDays(d, -1); }
      return n;
    },
    bestStreak() {
      const ds = Object.keys(S.days).filter(k => S.days[k].xp > 0).sort();
      let best = 0, cur = 0, prev = null;
      ds.forEach(k => { cur = prev && addDays(prev, 1) === k ? cur + 1 : 1; best = Math.max(best, cur); prev = k; });
      return best;
    },

    /* Lecciones, prácticas y jefes */
    lessonDone(u) { return !!tr().lessons[u]; },
    finishLesson(u) {
      const first = !tr().lessons[u];
      tr().lessons[u] = day(); if (first) today().lessons++;
      save(); emit('progress'); return first;
    },
    lab(id) { return tr().labs[id] || null; },
    finishLab(id, score) {
      const prev = tr().labs[id];
      const best = Math.max(score, prev ? prev.best : 0);
      tr().labs[id] = {best, first: prev ? prev.first : score, last: day()};
      save(); emit('progress');
      return {best, newUser: score >= .7 && (!prev || prev.best < .7), newRoot: score >= 1 && (!prev || prev.best < 1)};
    },
    boss(u) { return tr().boss[u] || null; },
    finishBoss(u, won, score) {
      const prev = tr().boss[u];
      tr().boss[u] = {won: won || (prev && prev.won), best: Math.max(score, prev ? prev.best : 0), last: day()};
      save(); emit('progress');
      return {firstWin: won && !(prev && prev.won)};
    },

    /* Repaso espaciado de tarjetas (glosario) */
    card(term) { return tr().cards[term] || null; },
    dueCards(terms) {
      const t = day();
      return terms.filter(term => { const c = tr().cards[term]; return !c || c.due <= t; });
    },
    gradeCard(term, ok) {
      const c = tr().cards[term] || {box: 0};
      c.box = ok ? Math.min(c.box + 1, BOXES.length - 1) : 1;
      c.due = addDays(day(), BOXES[c.box]);
      tr().cards[term] = c; today().cards++;
      save(); emit('cards');
    },

    /* Mis errores: cada pregunta fallada vuelve a los 1, 3 y 7 días */
    addMistake(id) {
      if (!ATLAS.items.has(id)) return;
      tr().mistakes[id] = {box: 0, due: addDays(day(), 1)}; save();
    },
    mistakes() { return Object.entries(tr().mistakes).filter(([k]) => ATLAS.items.has(k)); },
    dueMistakes() {
      const t = day();
      return Store.mistakes().filter(([, m]) => m.due <= t).map(([k, m]) => ({key: k, item: ATLAS.items.get(k), box: m.box, due: m.due}));
    },
    gradeMistake(key, ok) {
      const m = tr().mistakes[key]; if (!m) return;
      today().revs++;
      if (ok) {
        m.box++;
        if (m.box >= 3) delete tr().mistakes[key];
        else m.due = addDays(day(), [1, 3, 7][m.box]);
      } else { m.box = 0; m.due = addDays(day(), 1); }
      save(); emit('cards');
    },
    /* Repasos ya programados por día: tarjetas y errores (para el calendario) */
    agenda() {
      const r = {}, t = day(), add = (d) => { const k = d < t ? t : d; r[k] = (r[k] || 0) + 1; };
      Object.values(tr().cards).forEach(c => add(c.due)); Store.mistakes().forEach(([, m]) => add(m.due));
      return r;
    },

    /* Simulacro a medias: sobrevive a una recarga; el reloj sigue corriendo */
    setDraft(d) { tr().draft = d; save(); },

    docBuilt(id) { return !!(tr().docs || {})[id]; },
    markDoc(id) { const d = tr().docs || (tr().docs = {}); const first = !d[id]; d[id] = day(); save(); emit('progress'); return first; },
    toggleKnown(n) { const k = tr().known; if (k[n]) delete k[n]; else k[n] = 1; save(); emit('known'); return !!k[n]; },
    addExam(r) { tr().exams.unshift(r); tr().exams = tr().exams.slice(0, 20); save(); emit('progress'); },

    reset() { const keep = {theme: S.theme, skin: S.skin, name: S.name, sound: S.sound, intro: S.intro}; S = Object.assign(blank(), keep, {booted: true}); save(); window.Audit && Audit.clear(); emit('all'); },
    /* La copia lleva también el simulador de auditoría, que se guarda aparte */
    exportJSON() { return JSON.stringify({app: 'atlas-grc', v: 2, date: day(), state: S, audit: window.Audit ? Audit.state() : null}, null, 1); },
    /* Lee una copia (de esta versión o de las anteriores) y dice qué trae, sin aplicarla */
    readBackup(txt) {
      const o = JSON.parse(txt), st = isObj(o) && o.app === 'atlas-grc' ? o.state : o;
      if (!isObj(st) || !isObj(st.tracks)) throw new Error('No es una copia de Atlas');
      const s = clean(st); s.booted = true;
      return {state: s, audit: isObj(o.audit) ? o.audit : null, date: iso(o.date)};
    },
    restore(b) { S = clean(b.state); save(); if (b.audit && window.Audit) Audit.restore(b.audit); emit('all'); },
    merge, clean
  };
  window.Store = Store;
})();
