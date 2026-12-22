/* Atlas GRC · identidad de cada ejercicio. Corre antes de traducir: el id sale del texto original en español,
   así que es el mismo en los dos idiomas y no cambia al reordenar o añadir preguntas. */
(function () {
  const hash = (s) => { let a = 0x811c9dc5; for (let i = 0; i < s.length; i++) { a ^= s.charCodeAt(i); a = Math.imul(a, 0x01000193); } return (a >>> 0).toString(36); };
  const ITEMS = new Map(), POR_TEXTO = new Map();
  Object.values(ATLAS._data || {}).forEach(T => {
    Object.values(T.units || {}).forEach(u => {
      const add = (it) => {
        const base = u.id + ':' + hash(JSON.stringify([it.k, it.q, it.scenario || '', it.opts || it.pairs || it.items || it.a]));
        let id = base, n = 2; while (ITEMS.has(id)) id = base + '-' + n++;
        it.id = id; it.u = u.id; ITEMS.set(id, it);
        if (!POR_TEXTO.has(it.q)) POR_TEXTO.set(it.q, id);
      };
      u.lesson.filter(x => x.check).forEach(add);
      u.labs.forEach(l => l.items.forEach(add));
      u.boss.forEach(add);
    });
  });
  (window.EXAM_EZEQUIEL || []).forEach(q => {
    const tf = q.opts.length === 2 && q.opts[0] === 'Verdadero';
    const it = {id: 'ez' + q.n, k: tf ? 'tf' : 'choice', q: q.q, opts: tf ? ['Verdadero', 'Falso'] : q.opts, a: tf ? q.a === 0 : q.a, why: q.why + (q.note ? ' (' + q.note + ')' : ''), src: 'Ezequiel', ref: ['exam', q.page]};
    ITEMS.set(it.id, it); if (!POR_TEXTO.has(it.q)) POR_TEXTO.set(it.q, it.id);
  });
  ATLAS.items = ITEMS;
  /* Busca por enunciado los errores guardados por versiones anteriores, que copiaban la pregunta entera
     (también en inglés, si se guardaron en ese idioma) */
  ATLAS.itemPorTexto = (q) => {
    if (POR_TEXTO.has(q)) return POR_TEXTO.get(q);
    if (I18N.lang === 'en') for (const [es, id] of POR_TEXTO) if (I18N.t(es) === q) return id;
    return null;
  };
  I18N.apply();
})();
