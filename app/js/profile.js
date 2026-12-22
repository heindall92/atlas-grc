/* Atlas GRC · perfil y ajustes (#/perfil): quién estudia, cómo se ve la app y qué pasa con sus datos. */
(function () {
  const {h, icon, toast, holdButton} = UI;
  const initials = (n) => n.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => [...w][0].toUpperCase()).join('');
  const avatar = (cls = '') => { const i = initials(Store.s.name); return h('span.avatar' + cls, {'aria-hidden': 'true'}, i || icon('user-round')); };

  const row = (ic, t, s, ctl, tip) => h('div.set', h('span.set-i', {'aria-hidden': 'true'}, icon(ic)), h('div.set-t', h('b', t, tip ? Pin.help(tip) : null), s ? h('small', s) : null), h('div.set-c', ctl));
  const onOff = (label, on, set) => h('button.sw.press', {type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': label, onclick: (e) => { const v = e.currentTarget.getAttribute('aria-checked') !== 'true'; e.currentTarget.setAttribute('aria-checked', String(v)); set(v); }}, h('i'));

  function accents() {
    const all = [['', PINTA.MALVA], ...Object.entries(PINTA.SKINS)];
    const el = h('div.accents', {role: 'group', 'aria-label': 'Color de acento'}, all.map(([k, c]) => h('button.accent.press', {type: 'button', 'aria-pressed': String((Store.s.skin || '') === k), style: {'--a': c.color, '--b': c.color2}, onclick: (e) => {
      App.setSkin(k || null); el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); }}, h('i', icon('check')), h('span', c.n))));
    return el;
  }
  function download() {
    const url = URL.createObjectURL(new Blob([Store.exportJSON()], {type: 'application/json'}));
    const a = h('a', {href: url, download: 'atlas-grc-copia-' + Store.day() + '.json'}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Copia guardada', {icon: 'download'});
  }
  function restore(file) {
    file.text().then(t => {
      const b = Store.readBackup(t), tr = b.state.tracks.iso27001 || {}, n = Object.keys(tr.lessons || {}).length;
      const what = `La copia tiene ${b.state.xp} XP y ${n} ` + (n === 1 ? 'lección hecha' : 'lecciones hechas') + (b.audit ? ', y el simulador de auditoría.' : '. No trae el simulador de auditoría, que se queda como está.');
      return UI.ask({title: '¿Restaurar esta copia?', text: what + ' Sustituye tu progreso actual en este navegador.', ok: 'Restaurar', danger: true}).then(ok => { if (!ok) return; Store.restore(b); toast('Copia restaurada'); });
    }).catch(() => toast('Ese fichero no es una copia de Atlas', {icon: 'x', kind: 'bad'}));
  }

  function view() {
    const s = Store.s, units = Views.allUnits(), done = units.filter(u => Views.unitState(u).complete).length;
    const big = h('div.prof-av', avatar('.lg'));
    const name = h('input.inp', {id: 'prof-name', type: 'text', maxlength: 60, autocomplete: 'name', placeholder: 'Cómo quieres que te llame', value: s.name, onchange: (e) => { Store.set('name', e.target.value.trim()); big.replaceChildren(avatar('.lg')); }});
    return h('div.view.narrow.prof',
      h('div.eyebrow.track', h('span.dot'), 'Tu espacio'), h('h1', 'Perfil y ajustes'),
      h('section.card.prof-h', big, h('div.fg', h('label.fl', {for: 'prof-name'}, 'Tu nombre'), name, h('small.muted', 'Solo se guarda en este navegador.')),
        h('div.prof-s', h('span', h('b', String(s.xp)), ' XP'), h('span', h('b', String(Store.streak())), ' ', Store.streak() === 1 ? 'día de racha' : 'días de racha'), h('span', h('b', done + '/' + units.length), ' unidades'))),
      h('div.sec', h('h2', 'Apariencia'), h('div.card.sets',
        row('moon', 'Tema', 'Se recuerda entre visitas.', Pin.tabs('set-theme', 'Tema', [['light', 'Claro'], ['dark', 'Oscuro'], ['auto', 'Sistema']], s.theme || 'light', v => Pin.setTheme(v))),
        row('languages', 'Idioma', 'Interfaz y contenido. El progreso es el mismo.', Pin.tabs('set-lang', 'Idioma', [['es', 'Español'], ['en', 'English']], I18N.lang, v => I18N.set(v))),
        h('div.set.col', h('span.set-i', {'aria-hidden': 'true'}, icon('palette')), h('div.set-t', h('b', 'Color de acento')), accents()))),
      h('div.sec', h('h2', 'Estudio'), h('div.card.sets',
        row('target', 'Meta diaria', 'La que cierra el anillo «Practicar».', Pin.tabs('set-goal', 'Meta diaria', [30, 60, 100].map(v => [v, v + ' XP']), s.goal, v => Store.set('goal', v)), 'Una práctica bien hecha da entre 25 y 50 XP; una lección, 20 más las preguntas rápidas.'),
        row('calendar', 'Mi plan', s.plan ? 'Objetivo, ritmo y fecha del examen.' : 'Aún no tienes plan.', h('a.btn.sm.press', {href: '#/plan'}, s.plan ? 'Ver el plan' : 'Crear el plan')),
        row('volume-2', 'Sonidos', 'Aciertos, fallos y victorias.', onOff('Sonidos', s.sound, v => { Store.set('sound', v); if (v) UI.beep('ok'); })),
        row('film', 'Vídeo de entrada', 'Una vez por sesión, nunca al cambiar de idioma.', onOff('Vídeo de entrada', s.intro, v => Store.set('intro', v))))),
      h('div.sec', h('h2', 'Tus datos'), h('div.card.prof-d',
        h('p', 'Todo se guarda en este navegador y no sale de él. Si borras los datos del navegador, se pierde: guarda una copia de vez en cuando. Incluye el simulador de auditoría.'),
        h('div', h('button.btn.primary.press', {type: 'button', onclick: download}, icon('download'), 'Guardar copia')),
        Pin.dropZone({id: 'backup', title: 'Restaurar una copia', detail: 'Suelta aquí el archivo .json o pulsa para elegirlo', onFile: restore}),
        h('hr'), h('p.muted', 'Empezar de cero borra lecciones, repasos, plan, simulacros y casos de auditoría. Conserva tu nombre, el tema y el color.'),
        h('div', holdButton('Mantén para borrar todo el progreso', 1600, () => { Store.reset(); toast('Progreso borrado', {icon: 'trash-2'}); }, 'sm')))),
      h('div.sec', h('h2', 'Atajos de teclado'), h('div.card', h('dl.keys', [
        [['Ctrl', 'K'], 'Buscar (también con /)'], [['1', '…', '4'], 'Elegir una respuesta'], [['Intro'], 'Comprobar y continuar'], [['←', '→'], 'Moverte por la lección o el simulacro'], [['Espacio'], 'Girar una tarjeta'], [['Esc'], 'Cerrar o salir']
      ].map(([k, t]) => h('div', h('dt', k.map(x => h('kbd', x))), h('dd', t)))))),
      h('div.sec', h('a.lib-i', {href: '#/acerca'}, h('span.li', icon('info')), h('div', h('b', 'Acerca de Atlas'), h('small', 'Autor, código, licencias y las demás herramientas GRC')), icon('chevron-right'))));
  }
  window.Profile = {view, avatar};
})();
