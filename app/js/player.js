/* Atlas GRC · reproductor en modo foco: lecciones, prácticas, jefes, repaso de errores y simulacro. */
(function () {
  const {h, icon, rich, drawer, toast, confetti, xpFloat, beep, holdButton} = UI;

  /* Diagramas dentro de las lecciones */
  function diagram(d) {
    if (d.dia === 'pdca') return h('div.diagram', h('div.pdca',
      h('div.p', h('b', 'P · Planificar'), h('small', 'Política, objetivos, procesos y cómo tratar el riesgo.')),
      h('div.d', h('b', 'D · Hacer'), h('small', 'Implantar y operar los controles y procesos.')),
      h('div.a', h('b', 'A · Actuar'), h('small', 'Acciones correctivas para mejorar. Y vuelta a empezar.')),
      h('div.c', h('b', 'C · Verificar'), h('small', 'Medir, auditar y revisión por la dirección.'))));
    if (d.dia === 'cia') return h('div.diagram', h('div.triad',
      h('div', {style: {'--c': '#5e5ce6'}}, h('b', 'C'), h('span', 'Confidencialidad')),
      h('div', {style: {'--c': '#ff9f0a'}}, h('b', 'I'), h('span', 'Integridad')),
      h('div', {style: {'--c': '#34c759'}}, h('b', 'D'), h('span', 'Disponibilidad'))));
    if (d.dia === 'dciat') return h('div.diagram', h('div.triad', {style: {gridTemplateColumns: 'repeat(5,1fr)'}},
      [['D', 'Disponib.', '#34c759'], ['C', 'Confid.', '#5e5ce6'], ['I', 'Integridad', '#ff9f0a'], ['A', 'Autentic.', '#bf5af2'], ['T', 'Trazabil.', '#30b0c7']]
        .map(([l, t, c]) => h('div', {style: {'--c': c}}, h('b', l), h('span', t)))));
    if (d.dia === 'riskmatrix') {
      const L = ['MB', 'B', 'M', 'A', 'MA'];
      const col = (s) => s <= 3 ? '#34c759' : s <= 5 ? '#a3d93b' : s <= 6 ? '#ffcc00' : s <= 7 ? '#ff9f0a' : '#ff3b30';
      const g = h('div.rmx');
      g.append(h('span.rmx-y', 'Impacto'));
      [4, 3, 2, 1, 0].forEach(i => { g.append(h('b', L[i])); L.forEach((_, p) => g.append(h('i', {style: {background: col(i + p + 2)}}))); });
      g.append(h('span'), ...L.map(l => h('b', l)));
      return h('div.diagram', g, h('div.rmx-x', 'Probabilidad →'));
    }
    if (d.dia === 'flow') {
      const row = h('div.flow');
      d.items.forEach((t, i) => { if (i) row.append(icon('arrow-right')); row.append(h('span', t)); });
      return h('div.diagram', row);
    }
    return null;
  }

  function ideaSlide(s, T) {
    const body = h('div.body');
    (s.body || []).forEach(b => {
      if (typeof b === 'string') body.append(h('p', {html: rich(b)}));
      else if (b.ul) body.append(h('ul', b.ul.map(([m, t]) => h('li', h('span.bul' + (m.startsWith('i:') ? '.ic' : ''), m.startsWith('i:') ? icon(m.slice(2)) : m), h('span', {html: rich(t)})))));
      else if (b.dia) { const d = diagram(b); d && body.append(d); }
      else if (b.table) body.append(Docs.table(b.table));
    });
    const callouts = [];
    if (s.plain) callouts.push(h('div.callout.plain', icon('lightbulb'), h('div', h('b', 'En cristiano'), h('span', {html: rich(s.plain)}))));
    if (s.case) callouts.push(h('div.callout.case', icon('briefcase'), h('div', h('b', 'Caso Albatrel'), h('span', {html: rich(s.case)}))));
    if (s.cls) callouts.push(h('div.callout.added', icon('book-open'), h('div', h('b', 'Ejemplo'), h('span', {html: rich(s.cls)}))));
    if (s.exam) callouts.push(h('div.callout.exam', icon('target'), h('div', h('b', 'Para el examen'), h('span', {html: rich(s.exam)}))));
    if (s.web) callouts.push(h('div.callout.web', icon('globe'), h('div', h('b', 'Fuente web · ' + s.web.src), h('span', 'Dato de una fuente pública. '), h('a.link', {href: s.web.url, target: '_blank', rel: 'noopener noreferrer'}, 'Ver la fuente'))));
    if (s.added) callouts.push(h('div.callout.added', icon('book-open'), h('div', h('b', 'De la norma'), h('span', 'Parte de esta tarjeta resume la norma o un análisis propio.'))));
    return h('div.idea',
      h('div.k', icon('sparkles'), s.k || 'Idea'),
      h('h2', s.t), body, callouts,
      s.refs && s.refs.length ? h('div.refs.slide-refs', s.refs.map(r => App.refChip(r))) : null);
  }

  const whyOf = (item) => item.why || (App.T().why || {})[item.q] || '';

  /* Contenido de la hoja de respuesta */
  function feedback(ok, item, api, onNext, opts = {}) {
    const why = whyOf(item);
    // La explicación va dentro de la tarjeta, plegada: se despliega con el botón
    const exp = (why || item.ref) ? h('button.ref.cite.why-btn', {type: 'button', 'aria-expanded': 'false'}, icon('lightbulb'), 'Ver la explicación', icon('chevron-down')) : null;
    if (exp) exp.onclick = (e) => {
      e.stopPropagation();
      const row = exp.closest('.fb-row'), nx = row.nextElementSibling;
      if (nx && nx.classList.contains('src-note')) { nx.remove(); exp.setAttribute('aria-expanded', 'false'); return; }
      const n = App.sourceNote(item.ref, why); if (n) { row.after(n); exp.setAttribute('aria-expanded', 'true'); }
    };
    const wrap = h('div.fb' + (ok ? '.ok' : '.ko'),
      h('div.fb-h', h('div.fb-ico', icon(ok ? 'check' : 'x')),
        h('div', h('b', ok ? pick(['¡Correcto!', '¡Bien!', '¡Eso es!', '¡Perfecto!']) : (opts.timeout ? 'Se acabó el tiempo' : 'No exactamente')),
          h('small', ok ? (opts.xp ? '+' + opts.xp + ' XP' : '') : 'Respuesta correcta: ' + App.withTitle(api.answerText)))),
      h('div.fb-row', h('div.refs', exp, item.src ? h('span.tag', item.src) : null),
        h('button.btn.primary.press', {type: 'button', id: 'fb-next', onclick: onNext}, opts.last ? 'Terminar' : 'Continuar', icon('arrow-right'))));
    return wrap;
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  /* ── Reproductor genérico ── */
  function run(cfg) {
    // cfg: {title, steps:[{idea}|{ex}], mode:'lesson'|'lab'|'boss'|'review', onFinish(result), backHref}
    const main = document.getElementById('main');
    document.body.classList.add('focus');
    const steps = cfg.steps;
    let i = 0, lives = 3, combo = 0, score = 0, graded = 0, results = [], dir = 1, sheet = null, cur = null, timerId = null, tLeft = 30, tEnd = 0, finished = false;

    const bar = h('div.bar', h('i'));
    const livesEl = cfg.mode === 'boss' ? h('div.lives', [0, 1, 2].map(() => icon('heart'))) : null;
    const timerEl = cfg.mode === 'boss' ? h('div.timer', {title: 'Tiempo'}, svgTimer(), h('b', '30')) : null;
    const comboEl = h('div.combo');
    const stage = h('div.stage');
    const footBtn = h('button.btn.primary.lg.press', {type: 'button'}, 'Continuar');
    const backBtn = h('button.btn.ghost.press', {type: 'button', hidden: true}, icon('arrow-left'), 'Atrás');
    const hint = h('span.hint');
    const foot = h('div.p-foot', h('div.p-foot-in', h('div', {style: {display: 'flex', gap: '8px', alignItems: 'center'}}, backBtn, hint), footBtn));
    const exit = h('button.ib.press', {type: 'button', 'aria-label': 'Salir', onclick: () => leave()}, icon('x'));
    const view = h('div.player',
      h('div.p-top', exit, bar, livesEl, timerEl, comboEl),
      h('h1.p-title', cfg.title), stage, foot);
    main.textContent = ''; main.append(view);
    scrollTo(0, 0);

    function leave() {
      const go = () => { cleanup(); location.hash = cfg.backHref || '#/'; };
      if (finished || i === 0) return go();
      UI.ask({title: '¿Salir de la sesión?', text: 'Perderás el progreso de esta sesión.', ok: 'Salir', danger: true}).then(ok => { if (ok) go(); });
    }
    function cleanup() {
      clearInterval(timerId); sheet && sheet.close(); sheet = null;
      document.body.classList.remove('focus'); document.removeEventListener('keydown', onKey);
    }
    App.onLeave(cleanup);

    function setBar() { bar.firstChild.style.setProperty('--v', i / steps.length); }

    function show() {
      setBar();
      if (i >= steps.length) return finish();
      const st = steps[i];
      stage.textContent = '';
      const box = h('div.slide' + (dir < 0 ? '.back-dir' : ''));
      backBtn.hidden = !(cfg.mode === 'lesson' && i > 0 && st.idea);
      if (st.idea) {
        cur = null;
        box.append(ideaSlide(st.idea, App.T()));
        footBtn.textContent = i === steps.length - 1 ? 'Terminar' : 'Continuar';
        footBtn.disabled = false; hint.textContent = '';
        footBtn.onclick = () => { dir = 1; i++; show(); };
      } else {
        const item = st.ex;
        cur = Ex.render(item);
        box.append(cur.el);
        footBtn.textContent = 'Comprobar'; footBtn.disabled = true;
        hint.textContent = item.k === 'choice' || item.k === 'tf' ? 'Atajos: 1-4 · Intro' : '';
        cur.onChange = () => { footBtn.disabled = !cur.ready(); };
        footBtn.onclick = () => grade();
        if (cfg.mode === 'boss') startTimer();
      }
      stage.append(box);
      footBtn.focus({preventScroll: true});
    }

    function svgTimer() {
      const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
      s.setAttribute('viewBox', '0 0 36 36');
      s.innerHTML = '<circle class="t-bg" cx="18" cy="18" r="15"/><circle class="t-fg" cx="18" cy="18" r="15" stroke-dasharray="94.25" stroke-dashoffset="0"/>';
      return s;
    }
    function startTimer() {
      clearInterval(timerId); tLeft = 30; tEnd = Date.now() + 30000; paintTimer();
      timerId = setInterval(() => { tLeft = Math.ceil((tEnd - Date.now()) / 1000); paintTimer(); if (tLeft <= 0) { clearInterval(timerId); grade(true); } }, 250);
    }
    function paintTimer() {
      if (!timerEl) return;
      timerEl.querySelector('b').textContent = Math.max(0, tLeft);
      timerEl.querySelector('.t-fg').setAttribute('stroke-dashoffset', 94.25 * (1 - tLeft / 30));
      timerEl.classList.toggle('low', tLeft <= 8);
    }

    function grade(timeout) {
      if (!cur || sheet) return;
      clearInterval(timerId);
      const item = steps[i].ex;
      let r = timeout ? {ok: false} : cur.check();
      if (timeout) { cur.el.querySelectorAll('button,.tile').forEach(b => b.disabled = true); }
      if (!r.ok && cur.reveal) cur.reveal();
      const val = r.ok ? 1 : (r.partial && r.partial >= .5 ? r.partial * .5 : 0);
      score += val; graded++;
      results.push({item, ok: r.ok});
      let xp = 0;
      if (r.ok) {
        combo++; xp = cfg.mode === 'lesson' ? 2 : cfg.mode === 'review' ? 3 : 5 + Math.min(combo - 1, 5);
        Store.addXP(xp); xpFloat(footBtn, xp); beep('ok');
      } else {
        combo = 0; beep('ko');
        if (cfg.mode !== 'lesson' && cfg.mode !== 'review') Store.addMistake(item.id);
        if (cfg.mode === 'boss') { lives--; paintLives(); }
      }
      if (cfg.onGrade) cfg.onGrade(item, r.ok);
      comboEl.textContent = ''; if (combo >= 2) comboEl.append(icon('flame'), '×' + combo);
      const last = i === steps.length - 1 || (cfg.mode === 'boss' && lives <= 0);
      footBtn.disabled = true;
      sheet = drawer(feedback(r.ok, item, cur, next, {xp, last, timeout}), {onClose: () => { if (sheet) { sheet = null; next(); } }});
      setTimeout(() => { const b = document.getElementById('fb-next'); b && b.focus({preventScroll: true}); }, 50);
    }
    function next() {
      if (sheet) { const s = sheet; sheet = null; s.close(); }
      if (cfg.mode === 'boss' && lives <= 0) return finish();
      dir = 1; i++; show();
    }
    function paintLives() {
      [...livesEl.children].forEach((e, k) => e.classList.toggle('lost', k >= lives));
      livesEl.classList.add('shake'); setTimeout(() => livesEl.classList.remove('shake'), 400);
    }

    function finish() {
      finished = true; clearInterval(timerId);
      bar.firstChild.style.setProperty('--v', 1);
      const pct = graded ? score / graded : 1;
      const res = cfg.onFinish({pct, lives, results, graded});
      foot.remove(); backBtn.hidden = true;
      const top = view.querySelector('.p-top'); top && top.remove();
      stage.textContent = '';
      stage.append(resultView(res));
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('focus');
    }

    function resultView(res) {
      const wrong = results.filter(r => !r.ok);
      const v = h('div.result.blur-in',
        h('div.medal.' + (res.medal || 'track'), icon(res.icon || 'trophy')),
        h('h2', res.title),
        res.score != null ? h('div.score', res.score) : null,
        res.text ? h('p.lede', {style: {textAlign: 'center'}}, res.text) : null,
        res.stats ? h('div.stats', res.stats.map(s => h('span', s))) : null,
        h('div', {style: {display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '6px'}},
          res.retry ? h('button.btn.press', {type: 'button', onclick: res.retry}, icon('rotate-ccw'), 'Repetir') : null,
          h('a.btn.primary.press', {href: res.next || cfg.backHref || '#/'}, res.nextLabel || 'Continuar', icon('arrow-right'))),
        wrong.length ? h('div.review', h('h3', {style: {marginTop: '10px'}}, 'Para repasar'),
          wrong.map(r => h('div.rv', r.item.scenario ? h('p.rv-sc', {html: rich(r.item.scenario)}) : null, h('b', {html: rich(r.item.q)}), h('small', h('span.ok', icon('check')), ' ', App.withTitle(Ex.render(r.item).answerText)), whyOf(r.item) ? h('small', whyOf(r.item)) : null))) : null);
      if (res.confetti) setTimeout(() => confetti(), 200);
      return v;
    }

    function onKey(e) {
      if (e.target.matches('input,textarea') || UI.modalOpen()) return;
      if (e.key === 'Enter') {
        if (sheet) { e.preventDefault(); next(); return; }
        const ae = document.activeElement;
        if (ae && ae.matches('.opt') && !ae.disabled) { e.preventDefault(); ae.click(); }
        else if (ae && ae.matches('.mt,.tile,.bucket,a')) return;
        if (!footBtn.disabled) { e.preventDefault(); footBtn.click(); }
      } else if (e.key === 'Escape' && !sheet) leave();
      else if (cur && !sheet && cur.key && /^[1-9vfVF]$/.test(e.key)) cur.key(e.key);
      else if (e.key === 'ArrowRight' && !cur && !sheet) footBtn.click();
      else if (e.key === 'ArrowLeft' && !backBtn.hidden) backBtn.click();
    }
    document.addEventListener('keydown', onKey);
    backBtn.onclick = () => { dir = -1; i--; while (i > 0 && !steps[i].idea) i--; show(); };
    show();
  }

  /* ── Simulacro de examen (tipo CertiProf) ──
     El intento se guarda en cada respuesta (Store.setDraft): recargar o salir por error no lo pierde. El reloj va
     por hora de fin, así que no se detiene en segundo plano ni al cerrar la pestaña, como en el examen real. */
  const examDraft = (qs, minutes) => {
    const start = Date.now();
    return {ids: qs.map(q => q.id), ans: qs.map(() => null), flags: [], i: 0, start, end: start + minutes * 60000,
      order: qs.map(q => q.k === 'tf' ? [true, false] : Ex.optOrder(q))};
  };
  const PASS = .8;
  function exam(d) {
    const main = document.getElementById('main');
    document.body.classList.add('focus');
    const qs = d.ids.map(id => ATLAS.items.get(id)), ans = d.ans;
    let timerId, done = false, warned = false;
    const keep = () => { if (!done) Store.setDraft(d); };
    const clock = h('b.mono', '');
    const chip = h('span.chip', {role: 'timer', 'aria-label': 'Tiempo restante'}, icon('timer'), clock);
    const qnav = h('nav.qnav', {'aria-label': 'Preguntas'});
    const stage = h('div.stage', {style: {paddingBottom: '160px'}});
    const prev = h('button.btn.press', {type: 'button'}, icon('arrow-left'), h('span.lbl', 'Anterior'));
    const nextB = h('button.btn.primary.press', {type: 'button'}, h('span.lbl', 'Siguiente'), icon('arrow-right'));
    const flagT = h('span.lbl', 'Marcar');
    const flagB = h('button.btn.ghost.press', {type: 'button', 'aria-pressed': 'false'}, icon('flag'), flagT);
    const submit = holdButton('Mantén para entregar', 1200, () => finish(), 'dark');
    const bar = h('div.bar', h('i'));
    const quit = () => UI.ask({title: '¿Salir del simulacro?', text: 'Tus respuestas quedan guardadas y puedes seguir después, pero el reloj no se detiene.', ok: 'Salir'}).then(ok => { if (ok) location.hash = '#/examen'; });
    const view = h('div.player',
      h('div.p-top', h('button.ib.press', {type: 'button', 'aria-label': 'Salir', onclick: quit}, icon('x')), bar, chip),
      h('h1.p-title', 'Simulacro · ' + qs.length + ' preguntas'), qnav, stage,
      h('div.p-foot.p-exam', h('div.p-foot-in', h('div', prev, flagB), h('div', submit, nextB))));
    main.textContent = ''; main.append(view); scrollTo(0, 0);
    const cleanup = () => { clearInterval(timerId); document.body.classList.remove('focus'); document.removeEventListener('keydown', onKey); };
    App.onLeave(cleanup);

    function tick() {
      const left = Math.max(0, Math.ceil((d.end - Date.now()) / 1000));
      clock.textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
      chip.classList.toggle('low', left <= 300);
      if (left <= 300 && left > 0 && !warned) { warned = true; if (d.end - d.start > 600000) toast('Quedan 5 minutos', {icon: 'timer'}); }
      if (left <= 0) finish(true);
    }
    function paintNav() {
      qnav.textContent = '';
      qs.forEach((_, k) => qnav.append(h('button', {type: 'button', class: [ans[k] != null ? 'ans' : '', k === d.i ? 'cur' : '', d.flags.includes(k) ? 'flagged' : ''].join(' '), 'aria-current': k === d.i ? 'true' : null, onclick: () => go(k),
        'aria-label': 'Pregunta ' + (k + 1) + (ans[k] != null ? ', respondida' : ', sin responder') + (d.flags.includes(k) ? ', marcada' : '')}, k + 1)));
      bar.firstChild.style.setProperty('--v', ans.filter(a => a != null).length / qs.length);
      const cur = qnav.children[d.i]; if (cur) qnav.scrollLeft = cur.offsetLeft - qnav.clientWidth / 2;
    }
    const go = (k) => { if (k < 0 || k >= qs.length) return; d.i = k; keep(); show(); };
    function show() {
      const q = qs[d.i];
      stage.textContent = '';
      const opts = d.order[d.i].map((v, k) => h('button.opt', {type: 'button', 'aria-pressed': String(ans[d.i] === v), onclick: () => pickOpt(k)},
        h('span.key', q.k === 'tf' ? (v ? 'V' : 'F') : 'ABCDEF'[k]), h('span', q.k === 'tf' ? (v ? 'Verdadero' : 'Falso') : q.opts[v])));
      stage.append(h('div.slide', h('div.ex-k', 'Pregunta ' + (d.i + 1) + ' de ' + qs.length),
        q.scenario ? h('div.scenario', {html: rich(q.scenario)}) : null,
        h('div.ex-q', {html: rich(q.q)}), h('div.opts' + (q.k === 'tf' ? '.tf' : ''), {role: 'group', 'aria-label': 'Respuestas'}, opts)));
      prev.disabled = d.i === 0; nextB.disabled = d.i === qs.length - 1;
      const f = d.flags.includes(d.i); flagT.textContent = f ? 'Desmarcar' : 'Marcar'; flagB.setAttribute('aria-pressed', String(f));
      paintNav();
    }
    function pickOpt(k) {
      const v = d.order[d.i][k]; if (v == null) return;
      ans[d.i] = v; keep();
      stage.querySelectorAll('.opt').forEach((b, j) => b.setAttribute('aria-pressed', String(j === k)));
      paintNav();
    }
    prev.onclick = () => go(d.i - 1); nextB.onclick = () => go(d.i + 1);
    flagB.onclick = () => { const k = d.flags.indexOf(d.i); if (k < 0) d.flags.push(d.i); else d.flags.splice(k, 1); keep(); show(); };
    function onKey(e) {
      if (UI.modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowRight') nextB.click(); else if (e.key === 'ArrowLeft') prev.click();
      else if (e.key === 'Escape') quit();
      else if (/^[1-6a-fA-F]$/.test(e.key)) pickOpt(isNaN(+e.key) ? 'abcdef'.indexOf(e.key.toLowerCase()) : +e.key - 1);
    }
    document.addEventListener('keydown', onKey);
    function finish(timeUp) {
      if (done) return; done = true; cleanup(); UI.closeAll();
      const res = qs.map((q, k) => ({q, a: ans[k], ok: ans[k] === q.a}));
      const good = res.filter(r => r.ok).length, pct = good / qs.length, pass = pct >= PASS, blank = res.filter(r => r.a == null).length;
      res.filter(r => !r.ok).forEach(r => Store.addMistake(r.q.id));
      Store.setDraft(null);
      Store.addXP(good * 2);
      Store.addExam({date: Store.day(), good, n: qs.length, pct, pass, mins: Math.round((Math.min(Date.now(), d.end) - d.start) / 60000)});
      if (pass) { confetti(); beep('win'); }
      main.textContent = '';
      const ansTxt = (q, a) => a == null ? 'Sin responder' : q.k === 'tf' ? (a ? 'Verdadero' : 'Falso') : App.withTitle(q.opts[a]);
      /* Dónde se ha fallado: aciertos por bloque */
      const byBlock = App.T().modules.filter(m => !m.soon).map(m => [m, res.filter(r => m.units.includes(r.q.u))]).filter(x => x[1].length);
      main.append(h('div.view.narrow', h('div.result.blur-in',
        h('div.medal.' + (pass ? 'gold' : 'grey'), icon(pass ? 'award' : 'rotate-ccw')),
        h('h1.h2', {tabindex: '-1'}, pass ? '¡Aprobado!' : 'Todavía no'),
        h('div.score', Math.round(pct * 100) + ' %'),
        h('p.lede', {style: {textAlign: 'center'}}, `${good} de ${qs.length} correctas. Para aprobar necesitas un ${Math.round(PASS * 100)} %.`),
        timeUp === true ? h('p.muted', 'Se acabó el tiempo: se ha corregido lo que habías respondido.') : null,
        blank ? h('p.muted', blank === 1 ? 'Dejaste 1 pregunta sin responder.' : `Dejaste ${blank} preguntas sin responder.`) : null,
        h('div', {style: {display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center'}}, h('a.btn.press', {href: '#/examen', onclick: App.same}, 'Volver'), h('a.btn.primary.press', {href: '#/repaso'}, 'Repasar mis errores')),
        byBlock.length > 1 ? h('div.review', h('h2.h3', 'Por bloques'), h('div.card.blk', byBlock.map(([m, rs]) => { const g = rs.filter(r => r.ok).length; return h('div', h('span', 'Bloque ' + m.n + ' · ' + m.t), h('i', h('em', {style: {transform: 'scaleX(' + g / rs.length + ')'}})), h('b', g + '/' + rs.length)); }))) : null,
        h('div.review', h('h2.h3', 'Pregunta a pregunta'), res.map((r, k) => h('div.rv', r.q.scenario ? h('p.rv-sc', {html: rich(r.q.scenario)}) : null, h('b', {html: (k + 1) + '. ' + rich(r.q.q)}),
          h('small', h('span', {class: r.ok ? 'ok' : 'ko'}, icon(r.ok ? 'check' : 'x')), ' ', 'Tu respuesta: ' + ansTxt(r.q, r.a), r.ok ? '' : ' · Correcta: ' + ansTxt(r.q, r.q.a)),
          whyOf(r.q) ? h('small', whyOf(r.q)) : null))))));
      scrollTo(0, 0); main.querySelector('h1').focus({preventScroll: true});
    }
    keep(); show(); timerId = setInterval(tick, 500); tick();
  }

  window.Player = {run, exam, examDraft, ideaSlide, whyOf};
})();
