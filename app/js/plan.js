/* Atlas GRC · Mi plan: reparte lo que falta entre los días que quedan.
   La primera parte es cálculo puro (lo prueba tests/unit.mjs); la segunda, la pantalla.
   Tareas y calendario adaptados de «Task Card» y «Calendar Card» de Pin UI (MIT, © Rachit Thakur). */
(function () {
  const {h, icon, toast} = UI;
  const MIN = [5, 15, 30], MOCK = 60;

  /* ── Qué hay que hacer, en orden, según el objetivo ── */
  function tasks(plan) {
    const T = App.T(), out = [], level = plan ? plan.level : 0, goal = plan ? plan.goal : 1;
    const mods = T.modules.filter(m => !m.soon);
    const docs = (T.caso && T.caso.docs) || [], aud = (window.AUDIT && AUDIT.order) || [];
    mods.filter(m => +m.n >= level).concat(mods.filter(m => +m.n < level)).forEach(m => m.units.forEach(id => {
      const u = T.units[id], s = Views.unitState(u);
      out.push({id: 'lec:' + id, ic: 'book-open', kind: 'Lección', t: 'Unidad ' + u.n + ' · ' + u.t, min: u.mins, href: '#/leccion/' + id, done: s.lesson});
      u.labs.forEach((l, k) => out.push({id: 'lab:' + l.id, ic: 'flask-conical', kind: 'Práctica', t: 'Unidad ' + u.n + ' · ' + l.t, min: 4, href: '#/lab/' + id + '/' + l.id, done: !!(s.labs[k] && s.labs[k].best >= .7)}));
      out.push({id: 'jefe:' + id, ic: 'swords', kind: 'Jefe', t: 'Unidad ' + u.n + ' · ' + u.t, min: 4, href: '#/jefe/' + id, done: s.won});
    }));
    if (goal >= 1) docs.forEach(d => out.push({id: 'doc:' + d.id, ic: 'file-text', kind: 'Documento', t: d.code + ' · ' + d.t, min: 6, href: '#/construir/' + d.id, done: Store.docBuilt(d.id)}));
    if (goal === 2) aud.forEach(id => { const C = AUDIT.cases[id]; out.push({id: 'aud:' + id, ic: 'scan-search', kind: 'Caso de auditoría', t: 'Caso ' + C.n + ' · ' + C.t, min: C.mins, href: '#/auditoria/' + id, done: Audit.done(id)}); });
    const mocks = Store.tr().exams.filter(e => e.n >= 40).length;
    for (let k = 1; k <= (goal === 0 ? 3 : 1); k++) out.push({id: 'sim:' + k, ic: 'graduation-cap', kind: 'Simulacro', t: goal === 0 ? 'Simulacro ' + k + ' de 3 · 40 preguntas' : 'Simulacro · 40 preguntas', min: MOCK, href: '#/examen', done: mocks >= k});
    return out;
  }
  const diff = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
  /* Con fecha, el ritmo sale de los días que quedan (la víspera se deja para repasar). Sin fecha, de tus minutos al día.
     Cada día se llena hasta su cuota acumulada, así una tarea larga no arrastra retraso a las siguientes. */
  function schedule(left, today, plan) {
    const total = left.reduce((a, t) => a + t.min, 0), pace = MIN[plan ? plan.min : 1];
    const n = plan && plan.exam ? diff(today, plan.exam) : null;
    const days = n != null && n > 0 ? Math.max(1, n - (n > 2 ? 1 : 0)) : Math.max(1, Math.ceil(total / pace));
    const perDay = Math.max(1, Math.ceil(total / days)), out = {};
    let acc = 0;
    left.forEach(t => { const k = Math.min(days - 1, Math.floor(acc / total * days)); const d = Store.addDays(today, k); (out[d] = out[d] || []).push(t); acc += t.min; });
    return {days: out, total, n, span: days, perDay, pace, end: Store.addDays(today, days - 1), tight: n != null && n > 0 && perDay > pace * 1.15};
  }
  const estimate = (plan) => { const left = tasks(plan).filter(t => !t.done), s = schedule(left, Store.day(), Object.assign({}, plan, {exam: null})); return {mins: s.total, weeks: Math.max(1, Math.ceil(s.span / 7))}; };

  /* La lista de hoy se fija la primera vez que se mira: lo hecho sigue ahí, tachado */
  function today() {
    const p = Store.s.plan; if (!p) return null;
    const d = Store.day(), all = tasks(p), left = all.filter(t => !t.done), s = schedule(left, d, p);
    if (!p.today || p.today.d !== d) { p.today = {d, ids: (s.days[d] || []).map(t => t.id)}; Store.save(); }
    const by = new Map(all.map(t => [t.id, t])), list = p.today.ids.map(id => by.get(id)).filter(Boolean);
    return Object.assign(s, {list, done: list.filter(t => t.done).length, left});
  }

  /* ── Tarjeta de tareas ── */
  const row = (t) => h('li.ptask-r' + (t.done ? '.done' : ''), h('span.ptask-i', {'aria-hidden': 'true'}, icon(t.done ? 'check' : t.ic)),
    h('span.ptask-t', h('b', t.t), h('small', t.kind, t.done ? ' · hecha' : ' · ' + t.min + ' min')),
    t.done ? null : h('a.btn.sm.press', {href: t.href, 'aria-label': 'Empezar: ' + t.t}, 'Empezar'));
  function taskCard(s, compact) {
    const T = App.T(), due = Store.dueCards(T.glossary.map(g => g.key || g[0])).length + Store.dueMistakes().length;
    const list = compact ? s.list.filter(t => !t.done).slice(0, 3) : s.list;
    return h('section.card.ptask', {'aria-label': 'Para hoy'},
      h('div.ptask-h', h('h2', 'Para hoy'), s.list.length ? h('span.muted', s.done + ' de ' + s.list.length + (s.list.length === 1 ? ' hecha' : ' hechas')) : null, compact ? h('a.link', {href: '#/plan'}, 'Ver el plan') : null),
      s.list.length ? h('div.ptask-bar', h('i', {style: {transform: 'scaleX(' + s.done / s.list.length + ')'}})) : null,
      h('ul', due ? h('li.ptask-r', h('span.ptask-i', {'aria-hidden': 'true'}, icon('refresh-cw')), h('span.ptask-t', h('b', 'Repaso espaciado'), h('small', due === 1 ? '1 tarjeta o error pendiente' : due + ' tarjetas y errores pendientes')), h('a.btn.sm.press', {href: '#/repaso'}, 'Repasar')) : null, list.map(row)),
      !list.length ? h('p.muted.ptask-e', s.left.length ? (s.list.length ? 'Lo de hoy está hecho. Si te sobra un rato, adelanta lo de mañana.' : 'Hoy no toca nada nuevo.') : 'Has completado todo lo que entraba en el plan. Mantén el repaso al día.') : null);
  }

  /* ── Calendario ── */
  const CAL = {m: null, d: null};
  function calendar(s) {
    const t0 = Store.day(); CAL.m = CAL.m || t0.slice(0, 7); CAL.d = CAL.d || t0;
    const agenda = Store.agenda(), plan = Store.s.plan, box = h('section.card.pcal', {'aria-label': 'Calendario'});
    const nice = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString(I18N.locale, o);
    const info = (d) => ({xp: (Store.s.days[d] || {}).xp || 0, rev: agenda[d] || 0, todo: d === t0 && s ? s.list : (s && s.days[d]) || [], exam: !!(plan && plan.exam === d)});
    const words = (i) => [i.exam ? 'Día del examen' : null, i.xp ? i.xp + ' XP' : null, i.todo.length ? (i.todo.length === 1 ? '1 tarea' : i.todo.length + ' tareas') : null, i.rev ? (i.rev === 1 ? '1 repaso' : i.rev + ' repasos') : null].filter(Boolean).map(x => I18N.t(x)).join(', ');
    const draw = (focus) => {
      const [y, m] = CAL.m.split('-').map(Number), n = new Date(y, m, 0).getDate(), gap = (new Date(y, m - 1, 1).getDay() + 6) % 7;
      const move = (k) => { const d = new Date(y, m - 1 + k, 1, 12); CAL.m = Store.day(d).slice(0, 7); draw(k < 0 ? '.prev' : '.next'); };
      const cells = Array.from({length: n}, (_, k) => {
        const d = CAL.m + '-' + String(k + 1).padStart(2, '0'), i = info(d), w = words(i);
        return h('button.pcal-d' + (d === t0 ? '.hoy' : '') + (i.exam ? '.exam' : '') + (i.xp ? '.act' : ''), {type: 'button', 'data-d': d, tabindex: d === (CAL.d.startsWith(CAL.m) ? CAL.d : CAL.m + '-01') ? '0' : '-1', 'aria-pressed': String(d === CAL.d), 'aria-current': d === t0 ? 'date' : null, 'aria-label': nice(d, {weekday: 'long', day: 'numeric', month: 'long'}) + (w ? ': ' + w : ''), onclick: () => { CAL.d = d; draw('[data-d="' + d + '"]'); }},
          h('span', String(k + 1)), h('i', i.todo.length ? h('b.t') : null, i.rev ? h('b.r') : null));
      });
      const sel = info(CAL.d), w = words(sel);
      box.replaceChildren(
        h('div.pcal-h', h('h2', {'aria-live': 'polite'}, nice(CAL.m + '-01', {month: 'long', year: 'numeric'})),
          h('button.ib.press.prev', {type: 'button', 'aria-label': 'Mes anterior', onclick: () => move(-1)}, icon('chevron-left')), h('button.ib.press.next', {type: 'button', 'aria-label': 'Mes siguiente', onclick: () => move(1)}, icon('chevron-right'))),
        h('div.pcal-w', {'aria-hidden': 'true'}, Array.from({length: 7}, (_, k) => h('span', new Date(2024, 0, 1 + k).toLocaleDateString(I18N.locale, {weekday: 'narrow'})))),
        h('div.pcal-g', {style: {'--gap': gap + 1}, onkeydown: (e) => {
          const k = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7}[e.key]; if (!k) return; e.preventDefault();
          CAL.d = Store.addDays(e.target.closest('[data-d]').dataset.d, k); CAL.m = CAL.d.slice(0, 7); draw('[data-d="' + CAL.d + '"]'); }}, cells),
        h('div.pcal-l', {'aria-hidden': 'true'}, h('span', h('b.a'), 'Estudiaste'), h('span', h('b.t'), 'Tareas'), h('span', h('b.r'), 'Repasos')),
        h('div.pcal-x', h('small.muted', nice(CAL.d, {weekday: 'long', day: 'numeric', month: 'long'})), h('p', w || 'Sin actividad ni tareas.'),
          sel.todo.length ? h('ul', sel.todo.map(t => h('li', icon(t.ic), h('span', t.kind + ' · ' + t.t)))) : null));
      if (focus) { const f = box.querySelector(focus); f && f.focus({preventScroll: true}); }
    };
    draw(); return box;
  }

  /* ── Pantalla ── */
  const GOALS = ['Aprobar CertiProf', 'Aprender GRC', 'Prepararme para auditar'];
  const goalText = ['Unidades y tres simulacros de 40 preguntas.', 'Unidades, los documentos de Albatrel y un simulacro.', 'Unidades, documentos, los casos de auditoría y un simulacro.'];
  const hm = (m) => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '');
  function form(p) {
    const st = Object.assign({goal: 0, level: 0, min: 1, exam: null}, p), t1 = Store.addDays(Store.day(), 1);
    const gText = h('small.muted', goalText[st.goal]), err = h('p.form-err', {role: 'alert', hidden: true});
    const date = h('input', {type: 'date', id: 'plan-date', min: t1, max: Store.addDays(Store.day(), 730), value: st.exam || ''});
    return h('form.card.plan-f', {onsubmit: (e) => {
      e.preventDefault(); const v = date.value;
      if (date.validity.badInput || (v && (v < t1 || v > Store.addDays(Store.day(), 730)))) { err.hidden = false; err.textContent = 'Elige una fecha a partir de mañana, o deja el campo vacío.'; date.focus(); return; }
      Store.set('goal', [30, 60, 100][st.min]); Store.set('plan', {goal: st.goal, level: st.level, min: st.min, exam: v || null, today: null});
      CAL.m = CAL.d = null; App.render(); toast('Plan guardado', {icon: 'calendar'});
    }},
      h('h2', p ? 'Cambiar el plan' : 'Crea tu plan'),
      h('div.fg', h('span.fl', 'Qué preparas'), Pin.tabs('plan-goal', 'Qué preparas', GOALS.map((g, i) => [i, g]), st.goal, v => { st.goal = v; gText.textContent = goalText[v]; }), gText),
      h('div.fg', h('span.fl', 'Por dónde empiezas'), Pin.tabs('plan-level', 'Por dónde empiezas', [[0, 'Desde cero'], [1, 'Bloque 1'], [2, 'Riesgos']], st.level, v => { st.level = v; }), h('small.muted', 'Lo que te saltes no se pierde: va al final.')),
      h('div.fg', h('span.fl', 'Tiempo al día'), Pin.tabs('plan-min', 'Tiempo al día', MIN.map((m, i) => [i, m + ' min']), st.min, v => { st.min = v; })),
      h('div.fg', h('label.fl', {for: 'plan-date'}, 'Fecha del examen o de la auditoría (opcional)'), date, err),
      h('div.plan-b', h('button.btn.primary.press', {type: 'submit'}, p ? 'Guardar cambios' : 'Crear el plan')));
  }
  function view() {
    const p = Store.s.plan, s = today(), exam = p && p.exam;
    const fmt = (d) => new Date(d + 'T12:00:00').toLocaleDateString(I18N.locale, {day: 'numeric', month: 'long', year: 'numeric'});
    const lede = !p ? 'Dile a Atlas cuánto tiempo tienes y reparte lo que te falta entre los días que quedan.'
      : !s.left.length ? 'No te queda nada por hacer en este plan.'
      : exam && s.n < 0 ? 'La fecha del plan ya pasó. Pon otra para seguir.'
      : exam && s.n === 0 ? 'Hoy es el día. Repasa lo pendiente y ve con calma.'
      : null;
    const fact = (l, v) => h('div.mini', h('span', l), h('b', v));
    return h('div.view',
      h('div.eyebrow.track', h('span.dot'), 'Mi plan'), h('h1', 'Tu plan de estudio'),
      lede ? h('p.lede', lede) : h('p.lede', 'Lo que te falta, repartido día a día. Las tareas se marcan solas al terminarlas.'),
      p && s.left.length ? h('div.sec.grid.g4', exam && s.n > 0 ? fact('Días hasta el examen', String(s.n)) : fact('Terminas hacia el', fmt(s.end)), fact('Te falta', hm(s.total)), fact('Ritmo necesario', s.perDay + ' min al día'), fact('Tareas', String(s.left.length))) : null,
      s && s.tight ? h('div.callout.exam.plan-w', icon('triangle-alert'), h('div', h('b', 'A tu ritmo no llegas'), h('span', `Dijiste ${s.pace} minutos al día y hacen falta ${s.perDay}. Sube el tiempo, mueve la fecha o empieza por los bloques que más dudas te den.`))) : null,
      h('div.sec.plan-g', s ? taskCard(s) : form(null), calendar(s)),
      p ? h('div.sec', form(p)) : null);
  }
  window.Plan = {view, today, tasks, schedule, estimate, taskCard, hm, reset: () => { CAL.m = CAL.d = null; }};
})();
