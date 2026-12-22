/* Pack privado opcional (fuera de Git): material de un curso en local. Solo se busca al servir Atlas desde tu
   propio equipo; en la web publicada no se hace ninguna petición. serve.py responde vacío si no existe. */
if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) ['pack', 'examen-ezequiel'].forEach(f => document.write('<script src="data/private/' + f + '.js"><\/script>'));
