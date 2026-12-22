/* Atlas GRC · aplicación: cabecera, rutas, buscador (Ctrl K), arranque y normas. */
(function () {
  const {h, icon, toast, menu, ticker, transition} = UI;
  const $ = (s) => document.querySelector(s);
  /* Navegación: en escritorio, barra lateral por secciones; en pantallas pequeñas, barra inferior con las cuatro
     más usadas y «Más» */
  const SECTIONS = [
    ['Estudiar', [['#/', 'house', 'Hoy', 'Tu siguiente paso'], ['#/ruta', 'map', 'Ruta', 'Los bloques y sus unidades'], ['#/plan', 'calendar', 'Mi plan', 'Fecha, tareas y calendario']]],
    ['Practicar', [['#/repaso', 'refresh-cw', 'Repaso', 'Tarjetas y errores pendientes'], ['#/examen', 'graduation-cap', 'Simulacro', 'Ensaya el examen de CertiProf'], ['#/auditoria', 'scan-search', 'Simulador de auditoría', 'Cinco casos con Albatrel']]],
    ['Consultar', [['#/norma', 'layers', 'Norma', 'Cláusulas y 93 controles'], ['#/glosario', 'book-a', 'Glosario', 'Los términos clave'], ['#/caso', 'briefcase', 'Caso Albatrel', 'Tu empresa de prácticas'], ['#/ciudad', 'building-2', 'Ciudad', 'La que levantas estudiando'], ['#/biblioteca', 'library', 'Biblioteca', 'Enlaces oficiales y gratuitos']]],
    ['Tú', [['#/progreso', 'chart-column', 'Progreso', 'Racha, constancia e insignias'], ['#/perfil', 'user-round', 'Perfil y ajustes', 'Nombre, tema, idioma y copia'], ['#/acerca', 'info', 'Acerca de', 'Autor, código y herramientas GRC']]]
  ];
  const DOCK = ['#/', '#/ruta', '#/repaso', '#/examen'];
  let leaveFns = [];

  const App = {
    T: () => ATLAS.track(Store.s.track),
    trackInfo: () => ATLAS.tracks.find(t => t.id === Store.s.track) || ATLAS.tracks[0],
    onLeave(f) { leaveFns.push(f); },
    docUrl(f, page) { return '/material/' + f.split('/').map(encodeURIComponent).join('/') + (page && /\.pdf$/i.test(f) ? '#page=' + page : ''); },
    /* Ruta local de un documento del curso: solo existe con el pack privado */
    docFile(key) { return (App.T().docFiles || {})[key] || null; },
    /* Explicación con palabras propias del tema en que se apoya cada idea o ejercicio
       (data/iso27001/fuentes.js). No enlaza ni reproduce material ajeno: solo lo explica. */
    sourceNote(ref, why) {
      const S = ref ? (App.T().sources || {})[ref[0] + '|' + (ref[1] || '')] : null;
      if (!S && !why) return null;
      return h('div.src-note',
        h('div.src-h', icon('lightbulb'), h('span', 'La explicación')),
        why ? h('p.src-why', {html: UI.rich(why)}) : null,
        S ? [h('b.src-t', S.t), h('ul', S.p.map(t => h('li', t)))] : null);
    },
    /* Botón que despliega la explicación debajo (sin documentos ni páginas) */
    refChip(ref) {
      if (!ref) return null;
      const key = ref[0] + '|' + (ref[1] || '');
      const S = (App.T().sources || {})[key];
      if (!S) return null;
      const chip = h('button.ref.cite', {type: 'button', 'aria-expanded': 'false', title: 'Ver la explicación'}, icon('lightbulb'), S.t, icon('chevron-down'));
      chip.onclick = (e) => {
        e.stopPropagation();
        const box = chip.closest('.fb-row') || chip.closest('.refs') || chip.parentNode;   // en la corrección, debajo de toda la fila
        const nx = box.nextElementSibling, open = nx && nx.classList.contains('src-note') && nx.dataset.k === key;
        if (nx && nx.classList.contains('src-note')) nx.remove();
        box.querySelectorAll('.ref.cite').forEach(c => c.setAttribute('aria-expanded', 'false'));
        if (open) return;
        const n = App.sourceNote(ref); n.dataset.k = key; box.after(n); chip.setAttribute('aria-expanded', 'true');
      };
      return chip;
    },
    /* «8.13» → «8.13 · Copias de seguridad de la información» (solo tras responder: en el examen real no sale el nombre) */
    withTitle(txt) {
      const N = App.T().norma; if (!N) return txt;
      const name = (n) => { const c = N.controls.find(x => x[0] === n); if (c) return n + ' ' + c[1]; for (const cl of N.clauses) for (const s of cl.sub) if (s.n === n || (n.startsWith(s.n + '.') && s.n.length > 2)) return n + ' ' + s.t; return n; };
      const parts = String(txt).split(/\s+y\s+/);
      if (parts.every(p => /^\d{1,2}\.\d{1,2}(\.\d)?$/.test(p.trim()))) return parts.map(p => name(p.trim())).join(' y ');
      return txt;
    },
    /* Preguntas del simulacro: prácticas y jefes, sin repetir enunciado */
    examBank() {
      const bank = [], seen = new Set();
      const add = (it) => { const k = it.q + '|' + (it.scenario || ''); if ((it.k === 'choice' || it.k === 'tf') && !seen.has(k)) { seen.add(k); bank.push(it); } };
      ATLAS.items.forEach(it => { if (it.src === 'Ezequiel') add(it); });
      Object.values(App.T().units || {}).forEach(u => [...u.boss, ...u.labs.flatMap(l => l.items)].forEach(add));
      return bank;
    },
    SECTIONS,
    /* Ir a una dirección aunque sea la misma en la que ya estás */
    go(href) { if (location.hash === href || (href === '#/' && !location.hash)) route(); else location.hash = href; },
    same(e) { if (location.hash === e.currentTarget.getAttribute('href')) { e.preventDefault(); route(); } },
    setTrack(id) { Store.set('track', id); applyTrack(); renderHeader(); markTabs(); },
    setSkin(s) {
      const root = document.documentElement;
      if (!UI.RM()) { root.classList.add('theme-anim'); setTimeout(() => root.classList.remove('theme-anim'), 380); }
      Store.set('skin', s); applyTrack();
    },
    render: () => route()
  };
  window.App = App;

  /* ── Color: el acento elegido o, si no hay, el de la norma activa ── */
  function applyTrack() { const t = App.trackInfo(); PINTA.acento(Store.s.skin, {color: t.color, color2: t.color2, dark: PINTA.MALVA.dark, dark2: t.dark2}); }
  const applyTheme = () => { PINTA.tema(Store.s.theme || 'light'); document.querySelectorAll('.pts').forEach(b => b.setAttribute('aria-checked', String(document.documentElement.dataset.theme === 'dark'))); };

  /* ── Pie de página: marca, mapa del sitio, ecosistema y autor ── */
  function renderFooter() {
    const f = $('#ftr'); if (!f) return; f.textContent = '';
    const ext = (href, cls, ...kids) => h('a' + cls, {href, target: '_blank', rel: 'noopener noreferrer'}, ...kids);
    const REPO = 'https://github.com/heindall92/atlas-grc';
    const cols = [
      ['Aprender', [['#/', 'Hoy'], ['#/ruta', 'Ruta'], ['#/norma', 'Mapa de la norma'], ['#/examen', 'Simulacro'], ['#/auditoria', 'Simulador de auditoría'], ['#/repaso', 'Repaso']]],
      ['Albatrel', [['#/caso', 'El caso'], ['#/ciudad', 'La ciudad'], ['#/caso', 'Sus 15 documentos'], ['#/glosario', 'Glosario']]],
      ['Ecosistema', [['https://heindall92.github.io/rosetta_multinorma/', 'Rosetta'], ['https://heindall92.github.io/argos-grc/', 'ARGOS'], ['https://heindall92.github.io/grc_ens_compliance_studio/app/dist/ens-compliance-studio.html', 'ENS Compliance Studio'], ['https://heindall92.github.io/kairos/', 'KAIROS', 1], ['#/acerca', 'Ver las 9 herramientas', 1]]]
    ];
    const link = ([href, t]) => href.startsWith('#') ? h('a.ft-a', {href}, t) : ext(href, '.ft-a', t, icon('arrow-up-right'));
    const socials = (cls) => h('div' + cls, social.map(([k, l, href]) => ext(href, '.ft-soc', Views.brand(k), h('span.sr', l))));
    const social = [['linkedin', 'LinkedIn', 'https://www.linkedin.com/in/yoandyrd92/'], ['github', 'GitHub', 'https://github.com/heindall92'], ['globe', 'Portafolio', 'https://yoandyramirez.com'], ['hackthebox', 'HackTheBox', 'https://profile.hackthebox.com/profile/019c5812-b4ca-7315-b12f-14db6d2b42fa']];
    f.append(h('div.ft-card',
      h('div.ft-top',
        h('div.ft-brand',
          h('a.ft-logo', {href: '#/', 'aria-label': 'Atlas GRC, inicio'}, h('span.mark', icon('atlas')), h('b', 'Atlas GRC')),
          h('p.ft-tag', 'Aprende la ISO/IEC 27001 desde cero. Busca siempre el norte.'),
          h('b.ft-cta-h', 'Hecho en abierto para aprender GRC en español'),
          h('div.ft-cta',
            ext(REPO, '.ft-btn.primary', Views.brand('github'), h('span', 'Código', h('span.ft-long', ' en GitHub'))),
            ext(REPO + '/issues/new', '.ft-btn', icon('lightbulb'), h('span', 'Proponer', h('span.ft-long', ' una'), ' mejora')))),
        h('nav.ft-cols', {'aria-label': 'Mapa del sitio'}, cols.map(([t, ls]) => h('div.ft-col', h('h3', t), h('ul', ls.map(l => h('li' + (l[2] ? '.ft-more' : ''), link(l)))))),
          // En el móvil las redes ocupan el hueco junto a «Ecosistema»
          h('div.ft-col.ft-soc-col', h('h3', 'El autor'), socials('.ft-soc-grid')))),
      socials('.ft-social'),
      h('div.ft-bottom',
        h('span', '© 2026 Yoandy Ramírez Delgado · Atlas GRC ' + Views.VERSION),
        h('span.ft-legal', h('a', {href: '#/acerca'}, 'Acerca de'), h('i', '•'), ext(REPO, '', 'Código'), h('i', '•'), h('span', {title: 'El progreso se guarda solo en tu navegador'}, 'Sin cuentas ni seguimiento')))));
    // Aparece con un fundido suave al llegar a él
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { f.classList.add('in'); io.disconnect(); } }, {threshold: .15});
      io.observe(f);
    } else f.classList.add('in');
  }

  /* ── Cabecera, barra lateral y barra inferior ── */
  const mark = () => h('a.mark', {href: '#/', 'aria-label': 'Atlas GRC, inicio'}, icon('atlas'));
  const trackBtn = () => h('button.track-btn.press', {type: 'button', 'aria-haspopup': 'menu', title: 'Norma que estudias', onclick: (e) => trackMenu(e.currentTarget)}, h('i'), App.trackInfo().short, icon('chevron-down'));
  function renderHeader() {
    const xp = h('span#xp-n', String(Store.s.xp)); xp.dataset.v = String(Store.s.xp);
    $('#hdr').replaceChildren(
      h('div.brand', mark(), h('div.wordmark', h('b', 'Atlas GRC'))),
      h('button.search.press', {type: 'button', onclick: Search.show, 'aria-label': 'Buscar (Ctrl K)'}, icon('search'), h('span.lbl', 'Buscar cláusulas, controles, términos…'), h('kbd', 'Ctrl K')),
      h('div.hdr-r',
        h('span.chip.streak', {title: 'Días seguidos estudiando'}, icon('flame'), h('span#streak-n', String(Store.streak())), h('span.sr', ' días de racha')),
        h('span.chip.xp', {title: 'Experiencia total'}, icon('zap'), xp, h('span.sr', ' XP')),
        h('div.lang-seg', {role: 'group', 'aria-label': 'Idioma'}, [['es', 'ES', 'Español'], ['en', 'EN', 'English']].map(([k, l, full]) =>
          h('button.press', {type: 'button', 'aria-pressed': String(I18N.lang === k), 'aria-label': full, lang: k, onclick: () => { if (I18N.lang !== k) I18N.set(k); }}, l))),
        Pin.themeSwitch(),
        h('a.ib.press.me', {href: '#/perfil', 'aria-label': 'Perfil y ajustes', title: 'Perfil y ajustes'}, Profile.avatar())));
    const link = ([href, ic, t]) => h('a', {href}, icon(ic), h('span', t), href === '#/repaso' ? h('b.due', {hidden: true}) : null);
    $('#side').replaceChildren(h('div.side-h', mark(), h('div.wordmark', h('b', 'Atlas GRC')), trackBtn()),
      h('nav', {'aria-label': 'Secciones'}, SECTIONS.map(([t, l]) => h('div.side-s', h('h2', t), l.map(link)))));
    const all = SECTIONS.flatMap(x => x[1]);
    $('#dock').replaceChildren(...DOCK.map(k => link(all.find(x => x[0] === k))), h('a', {href: '#/mas'}, icon('ellipsis'), h('span', 'Más')));
    paintDue();
  }
  /* Cuántos repasos esperan hoy */
  function paintDue() {
    const n = Store.dueCards(App.T().glossary.map(g => g.key || g[0])).length + Store.dueMistakes().length;
    document.querySelectorAll('.due').forEach(b => { b.hidden = !n; b.textContent = n > 99 ? '99+' : n; });
  }
  function markTabs() {
    const seg = (location.hash.slice(2) || '').split('/')[0];
    const base = '#/' + ({u: 'ruta', b: 'ruta', leccion: 'ruta', lab: 'ruta', jefe: 'ruta', doc: 'caso', construir: 'caso', normas: 'mas'}[seg] || seg);
    document.querySelectorAll('.side a, .dock a, .me').forEach(a => { if (a.getAttribute('href') === base) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (!document.querySelector('.dock a[aria-current]')) { const m = $('.dock a[href="#/mas"]'); m && m.setAttribute('aria-current', 'page'); }
  }
  function trackMenu(anchor) {
    menu(anchor, ATLAS.tracks.map(t => h('button.menu-i', {type: 'button', role: 'menuitem', disabled: t.status !== 'activo' || null, style: {'--c': t.color},
      onclick: () => { App.setTrack(t.id); UI.closeAll(); route(); }},
      h('i'), h('div', h('b', t.name), h('small', t.status === 'activo' ? t.sub : 'Próximamente')), t.id === Store.s.track ? icon('check') : null)));
  }
  Store.on((what) => {
    if (what === 'xp' || what === 'all' || what === 'sync') { const x = $('#xp-n'); x && ticker(x, Store.s.xp); const s = $('#streak-n'); s && (s.textContent = Store.streak()); }
    if (what === 'name') { const m = $('.me'); m && m.replaceChildren(Profile.avatar()); }
    if (what === 'cards' || what === 'progress') paintDue();
    if (what === 'nosave') toast('Este navegador no deja guardar: tu progreso se perderá al cerrar la pestaña', {icon: 'triangle-alert', ms: 9000, kind: 'bad'});
    if (what === 'all') { applyTheme(); applyTrack(); renderHeader(); Plan.reset(); route(); }
    /* Otra pestaña ha guardado algo: se repinta si no hay un ejercicio, un diálogo ni un texto a medias */
    if (what === 'sync') { applyTheme(); applyTrack(); paintDue(); if (!document.body.classList.contains('focus') && !UI.modalOpen() && !document.activeElement.matches('input,textarea,select,.flash')) route(true); }
  });

  /* ── Rutas ── */
  let first = true;
  function route(quiet) {
    leaveFns.forEach(f => { try { f(); } catch (e) { /* nada */ } }); leaveFns = [];
    document.body.classList.remove('focus');
    UI.closeAll(); Pin.hideTip();
    const parts = (location.hash.slice(2) || '').split('/').map(p => { try { return decodeURIComponent(p); } catch (e) { return p; } });
    const T = App.T();
    const main = $('#main');
    const r = parts[0], own = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null;
    const U = own(T.units, parts[1]);
    document.title = pageTitle(parts, U) + ' · Atlas GRC';
    markTabs();
    if (!quiet) scrollTo(0, 0);
    /* Entrar por un enlace a una práctica o un jefe todavía cerrados lleva a su unidad */
    if ((r === 'lab' || r === 'jefe') && U && !Store.lessonDone(U.id)) { toast('Primero, la lección de esta unidad', {icon: 'lock'}); location.replace('#/u/' + U.id); return; }
    if (r === 'leccion' && U) return startLesson(U);
    if (r === 'lab' && U) return startLab(U, parts[2]);
    if (r === 'jefe' && U) return startBoss(U);
    if (r === 'repaso' && parts[1] === 'errores') return startMistakes();
    if (r === 'construir') return Docs.build(parts[1]);
    let el;
    switch (r) {
      case '': el = Views.today(); break;
      case 'ruta': el = Views.path(); break;
      case 'u': el = Views.unit(parts[1]); break;
      case 'b': el = Views.block(parts[1]); break;
      case 'doc': el = Docs.view(parts[1]); break;
      case 'norma': el = Views.norma(parts[1], parts[2]); break;
      case 'repaso': el = parts[1] === 'tarjetas' ? Views.flashcards() : Views.review(); break;
      case 'glosario': el = Views.glossary(parts[1]); break;
      case 'plan': el = Plan.view(); break;
      case 'perfil': el = Profile.view(); break;
      case 'caso': el = Views.caso(); break;
      case 'ciudad': el = City.view(); break;
      case 'examen': el = Views.examCover(); break;
      case 'biblioteca': el = Views.library(); break;
      case 'progreso': el = Views.progress(); break;
      case 'normas': el = Views.tracks(); break;
      case 'acerca': el = Views.aboutView(); break;
      case 'auditoria': el = Audit.view(parts[1], parts[2]); break;
      case 'mas': el = moreView(); break;
      default: el = Views.notFound();
    }
    main.replaceChildren(el); Pin.liquid(main);
    /* El foco va al título de la pantalla nueva: con teclado o lector no hay que volver a recorrer el menú */
    if (!first && !quiet && !UI.modalOpen()) { const t = main.querySelector('h1'); if (t && !main.contains(document.activeElement)) { t.tabIndex = -1; t.focus({preventScroll: true}); } }
    first = false;
  }
  function pageTitle(p, u) {
    const T = App.T(), r = p[0], t = (s) => I18N.t(s);
    if (u) return t('Unidad ' + u.n) + ' · ' + u.t;
    if (r === 'b') { const m = T.modules.find(x => x.id === p[1]); if (m) return t('Bloque ' + m.n) + ' · ' + m.t; }
    if (r === 'doc' || r === 'construir') { const d = T.caso.docs.find(x => x.id === p[1]); if (d) return d.code + ' · ' + d.t; }
    if (r === 'auditoria' && p[1]) { const C = Object.prototype.hasOwnProperty.call(AUDIT.cases, p[1]) && AUDIT.cases[p[1]]; if (C) return t('Caso ' + C.n) + ' · ' + C.t; }
    if (r === 'repaso' && p[1]) return t(p[1] === 'tarjetas' ? 'Tarjetas' : 'Mis errores');
    const s = SECTIONS.flatMap(x => x[1]).find(x => x[0] === '#/' + r);
    return t(s ? s[2] : r === 'mas' ? 'Más' : r === 'normas' ? 'Normas' : 'Página no encontrada');
  }
  function moreView() {
    const shown = new Set(DOCK);
    return h('div.view', h('h1', 'Más'), SECTIONS.map(([t, l]) => { const rest = l.filter(x => !shown.has(x[0])); return rest.length ? h('div.sec.more-s', h('h2', t), h('div.lib', rest.map(([href, ic, n, s]) => h('a.lib-i', {href}, h('span.li', icon(ic)), h('div', h('b', n), h('small', s)), icon('chevron-right'))))) : null; }),
      h('div.sec.more-s', h('h2', 'Norma'), h('div.lib', h('a.lib-i', {href: '#/normas'}, h('span.li', icon('compass')), h('div', h('b', 'Normas'), h('small', 'ISO 27001 hoy; ENS y más después')), icon('chevron-right')))));
  }

  /* ── Arrancar reproductores ── */
  function startLesson(u) {
    Player.run({
      title: 'Unidad ' + u.n + ' · ' + u.t + ' · Lección', mode: 'lesson', backHref: '#/u/' + u.id,
      steps: u.lesson.map(s => s.check ? {ex: s} : {idea: s}),
      onFinish({pct}) {
        const first = Store.finishLesson(u.id);
        if (first) { Store.addXP(20); toast('+20 XP · Lección terminada', {icon: 'zap', kind: 'xp'}); }
        UI.beep('win');
        return {title: 'Lección terminada', icon: 'book-open', medal: 'track', text: first ? 'Ya puedes hacer las prácticas de esta unidad.' : 'Repasada. Las ideas se fijan mejor la segunda vez.',
          stats: [Math.round(pct * 100) + ' % en las preguntas rápidas'], confetti: first, next: u.labs[0] ? '#/lab/' + u.id + '/' + u.labs[0].id : '#/u/' + u.id, nextLabel: u.labs[0] ? 'Ir a la práctica 1' : 'Volver a la unidad'};
      }
    });
  }
  function startLab(u, labId) {
    const k = u.labs.findIndex(l => l.id === labId); const lab = u.labs[k];
    if (!lab) { location.hash = '#/u/' + u.id; return; }
    Player.run({
      title: 'Unidad ' + u.n + ' · Práctica ' + (k + 1) + ' · ' + lab.t, mode: 'lab', backHref: '#/u/' + u.id,
      steps: lab.items.map(it => ({ex: it})),
      onFinish({pct}) {
        const r = Store.finishLab(lab.id, pct);
        let bonus = 0;
        if (r.newUser) bonus += 10; if (r.newRoot) bonus += 15;
        if (bonus) { Store.addXP(bonus); toast('+' + bonus + ' XP · ' + (r.newRoot ? 'Bandera dorada' : 'Bandera azul'), {icon: r.newRoot ? 'crown' : 'flag', kind: r.newRoot ? 'gold' : 'xp'}); }
        const nextLab = u.labs[k + 1];
        const pass = pct >= .7;
        if (pass) UI.beep('win');
        return {title: pct >= 1 ? '¡Perfecto!' : pass ? 'Práctica superada' : 'Casi', icon: pct >= 1 ? 'crown' : pass ? 'flag' : 'rotate-ccw', medal: pct >= 1 ? 'gold' : pass ? 'track' : 'grey',
          score: Math.round(pct * 100) + ' %', text: pass ? (pct >= 1 ? 'Bandera dorada conseguida.' : 'Bandera azul. Con un 100 % ganas la dorada.') : 'Necesitas un 70 % para la bandera azul. Los fallos irán a tu repaso.',
          confetti: r.newRoot, retry: () => startLab(u, labId),
          next: pass ? (nextLab ? '#/lab/' + u.id + '/' + nextLab.id : '#/jefe/' + u.id) : '#/u/' + u.id, nextLabel: pass ? (nextLab ? 'Siguiente práctica' : 'Enfrentar al jefe') : 'Volver a la unidad'};
      }
    });
  }
  function startBoss(u) {
    const s = Views.unitState(u);
    if (!s.bossOpen) { toast('Primero la lección y una práctica', {icon: 'lock'}); location.hash = '#/u/' + u.id; return; }
    Player.run({
      title: 'Unidad ' + u.n + ' · Jefe', mode: 'boss', backHref: '#/u/' + u.id,
      steps: Ex.shuffle(u.boss).map(it => ({ex: it})),
      onFinish({pct, lives}) {
        const won = lives > 0;
        const r = Store.finishBoss(u.id, won, pct);
        if (won) { const xp = r.firstWin ? 40 : 10; Store.addXP(xp); toast('+' + xp + ' XP · Jefe vencido', {icon: 'trophy', kind: 'gold'}); UI.beep('win'); }
        const T = App.T(); const ids = Views.allUnits().map(x => x.id); const nxt = T.units[ids[ids.indexOf(u.id) + 1]];
        return {title: won ? 'Jefe vencido' : 'Te quedaste sin vidas', icon: won ? 'trophy' : 'swords', medal: won ? 'gold' : 'grey', score: Math.round(pct * 100) + ' %',
          text: won ? (nxt ? 'Siguiente: Unidad ' + nxt.n + ' · ' + nxt.t : 'Has completado todo lo disponible.') : 'Repasa la lección y vuelve a intentarlo. Los fallos irán a tu repaso.',
          stats: ['Vidas: ' + Math.max(0, lives) + '/3'], confetti: won && r.firstWin, retry: () => startBoss(u),
          next: won && nxt ? '#/u/' + nxt.id : '#/u/' + u.id, nextLabel: won && nxt ? 'Siguiente unidad' : 'Volver a la unidad'};
      }
    });
  }
  function startMistakes() {
    const due = Store.dueMistakes().slice(0, 15);
    if (!due.length) { toast('No tienes errores pendientes hoy'); location.hash = '#/repaso'; return; }
    Player.run({
      title: due.length === 1 ? 'Mis errores · 1 pregunta' : 'Mis errores · ' + due.length + ' preguntas', mode: 'review', backHref: '#/repaso',
      steps: due.map(m => ({ex: m.item})),
      onGrade: (it, ok) => Store.gradeMistake(it.id, ok),
      onFinish({pct}) {
        return {title: 'Repaso de errores hecho', icon: 'target', medal: pct >= .7 ? 'track' : 'grey', score: Math.round(pct * 100) + ' %',
          text: 'Los que has acertado vuelven más tarde; los fallados, mañana. Al acertar 3 veces salen de la lista.', next: '#/repaso', nextLabel: 'Volver al repaso'};
      }
    });
  }

  /* ── Arranque (primera visita) ── */
  function boot() {
    if (Store.s.booted) return;
    Views.onboarding();
  }

  /* ── Minutos de estudio: cuenta un minuto si hubo actividad en él ── */
  let active = false;
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { active = true; }, {passive: true}));
  setInterval(() => { if (active && !document.hidden) Store.addMinutes(1); active = false; }, 60000);

  /* ── Inicio ── */
  I18N.observe();
  applyTheme(); applyTrack(); renderHeader(); renderFooter();
  addEventListener('hashchange', () => transition(() => route()));
  addEventListener('scroll', () => $('#hdr').classList.toggle('scrolled', scrollY > 4), {passive: true});
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  addEventListener('keydown', (e) => {
    const typing = e.target.matches && e.target.matches('input,textarea,select'), focus = document.body.classList.contains('focus');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!focus) Search.toggle(); }
    else if (e.key === '/' && !typing && !focus && !UI.modalOpen()) { e.preventDefault(); Search.show(); }
  });
  route(); boot();
  /* La página abierta de un día para otro: al volver se repinta con la fecha nueva */
  let today = Store.day();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Store.day() !== today) { today = Store.day(); if (!document.body.classList.contains('focus') && !UI.modalOpen()) { Plan.reset(); route(true); } } });
})();
