# Registro de cambios

## 0.8 beta · diciembre de 2026

### Banco de preguntas
- La opción más larga era la correcta en el 57,7 % de las preguntas de elegir. Se han reescrito opciones hasta dejarlo en el 21,9 % (22,9 % en inglés); el azar daría el 32,9 %, porque casi todas tienen tres opciones.
- Verdadero o falso: de 97 verdaderas de 148 a 74 de 148.
- Tres parejas de explicaciones estaban cruzadas y dos eran un texto de relleno. Corregidas.

### Simulacro
- Trece preguntas se referían a un supuesto que no se mostraba. Ahora aparece.
- Se guarda en cada respuesta: recargar o cerrar la pestaña ya no lo pierde. El reloj va por hora de fin y no se detiene en segundo plano.
- Resultado por bloques, explicación de cada respuesta y aviso de las que quedaron en blanco.
- Se elige de dónde salen las preguntas y si entran las de verdadero o falso (el examen de CertiProf no tiene).

### Guardado
- **Seguridad:** una copia de seguridad manipulada podía ejecutar código al restaurarla. Todo lo que se lee pasa ahora por un saneado y la página lleva una política de seguridad de contenido.
- Una copia incompleta dejaba la app en blanco.
- Con Atlas en dos pestañas, la última en guardar borraba lo de la otra. Ahora se suman.
- La copia incluye el simulador de auditoría, y su importación conserva la nota y las marcas.
- El tema oscuro se perdía al recargar.
- Los errores guardados en inglés se repasaban en inglés aunque la app estuviera en español.
- Aviso cuando el navegador no deja guardar.

### Novedades
- **Mi plan**: objetivo, ritmo, fecha de examen, tareas de hoy y calendario. La duración que promete la bienvenida sale del trabajo real, no de una cifra fija.
- **Buscador** por categorías, con recientes. El número exacto va primero y abre su ficha.
- **Perfil y ajustes** en su propia página, con nombre, iniciales y zona para soltar la copia.
- Barra lateral por secciones en el ordenador; barra de pestañas en el móvil.
- Dos acentos más, carmesí y cian. Los seis cumplen contraste AA en claro y oscuro.
- El vídeo de entrada sale una vez por sesión, no en cada carga, y se puede quitar.
- El calendario de constancia muestra de verdad 18 semanas, de lunes a domingo; antes las colocaba por filas.
- Cada pantalla tiene su título en la pestaña del navegador y su dirección para compartir.

### Accesibilidad
- Contraste, tablas alcanzables con el teclado, foco que no se escapa de los paneles y vuelve a su sitio.

### Para quien toca el código
- Pruebas (`npm test`) y GitHub Actions, capturas del README regenerables, `NOTICE.md` y este registro.

## 0.7 beta · noviembre de 2026
- Simulador de auditoría con cinco casos, inglés en toda la plataforma, modo claro por defecto y licencias GPLv2 y CC BY-SA 4.0.

## 0.6 beta
- Bloque 6 (cláusula 10), ciudad de Albatrel en 3D, «Acerca de», cuatro colores y pie de página.
