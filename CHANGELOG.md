# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y
[SemVer](https://semver.org/lang/es/).

## [Sin publicar]

### Seguridad
- Un enlace o un archivo preparado con mala idea podía ejecutar código al abrirlo. Ahora todo lo que entra (enlaces, archivos y lo ya guardado) se limpia antes de usarlo: ids, números y textos.

### Cambiado
- Las funciones nuevas para bandas, traducidas a los 62 idiomas.
- Documentación al día: README con lo que hace la app y qué hay en cada archivo, y configuración.
- «Escenario y pedal»: los ajustes van plegados en seis apartados.

### Corregido
- Recibir un concierto que ya tienes ya no sustituye tu lista: se juntan los cambios de los dos (canciones, bises, pausas y ficha).
- Lista del concierto en papel: el nombre y la fecha ya no se montan sobre la primera canción.
- Recibir un concierto que ya tienes, enviado desde una versión sin rider, no borra el tuyo.
- Recibir una versión más nueva de una canción ya no borra lo tuyo: se mezcla campo a campo y, si los dos habéis tocado lo mismo, lo tuyo se guarda.
- Abrir y cerrar una canción sin cambiarla ya no la marca como más nueva que la de la banda.
- Los textos traducidos se guardan bien para usarlos sin conexión.

### Añadido
- Mapa de la canción por secciones: compases, tempo (también gradual), compás y tono de cada parte. En el escenario el clic lo sigue, la letra baja a cada parte y se anuncia la siguiente.
- «¿Corremos?» en las grabaciones de los ensayos: la curva de tempo de cada canción, si la banda corre o se frena y dónde.
- Mandar canciones o conciertos con sus partituras y bases dentro, en un solo archivo. Al recibirlo, lo tuyo no se sustituye si no lo marcas.
- Cambios de la banda: antes de aceptar un archivo o un enlace que cambia algo tuyo se ve qué cambia, y se elige qué aceptar.
- Compás para el escenario: cada canción puede llevar un marcaje de los cuatro metrónomos, con sus sonidos y su cuenta de entrada; «¿Todo listo?» mira si está guardado para tocar sin conexión.
- Cuaderno de ensayo de la banda: cómo va cada canción, pendientes que se mezclan entre todos, «Hoy ensayamos…» y las grabaciones de los ensayos.
- Quién canta cada frase: marcas «@Ana» en la letra, con botones para ponerlas, colores por voz y «Cantas como» para destacar las tuyas en el escenario.
- Repertorio: etiquetas propias de cada músico, filtros por etiqueta, por tempo y «No están en el concierto», y añadir de una vez las canciones filtradas.
- Escenario, «Ajustar»: la letra llena la pantalla, en una, dos o tres columnas, cuando la canción cabe entera.
- Escenario, «Mi instrumento»: solo letra, solo partes y acordes, y leer en Si♭, Mi♭ o Fa en todas las canciones.
- Una herramienta por pantalla, con menú fijo abajo en el móvil y cabecera pequeña. Sin conciertos todavía, se abre por las canciones.
- La letra con acordes admite tablaturas: se ven alineadas y caben en el ancho del móvil. Practica puede enviar aquí un tarareo pasado a notas.
- Vídeo del ensayo, uno por canción: el botón «Vídeo» del escenario graba con la cámara mientras se ve la letra (la imagen queda en un recuadro pequeño). Al pasar de canción se guarda solo, y en la ficha de la canción están sus vídeos, con «Comparar vídeos».
- Bases en el escenario: una canción puede llevar su audio («Tocar este audio en el escenario») y lanzarlo con el botón «Base» o el pedal, con cuenta de entrada y el clic en un solo oído. Se para sola al acabar. El audio se elige desde la ficha o viene de Practica, se queda en el aparato, y «¿Todo listo?» avisa si falta (piezas comunes `pista.js` y `pulso.js` de musica-comun).
- Partituras y fotos en cada canción: se añaden desde un PDF o desde la cámara, se ordenan y se giran, y en el escenario salen en grande y se pasan con el pedal, tocando a los lados o solas. Con dos páginas a la vez en pantallas anchas y en oscuro para la noche. Se quedan en el aparato: no viajan al compartir (pieza común `partituras.js` de musica-comun).
- «Audición de alumnos» en Conciertos: turnos con alumno, obra, autor, instrumento y duración, programa de mano, guion para el profesor y pantalla para la sala (pieza común `audicion.js` de musica-comun).
- «Rider y plano» en cada concierto: se dibuja cómo se coloca el grupo y salen solos los canales, los monitores y el material para el técnico. En PDF, imagen o texto; se puede copiar de otro concierto. Va con el concierto al compartirlo, menos el contacto.
- Cambio de sonido por MIDI: cada canción puede llevar su número de programa (y canal y banco) en «Solo para mí», y al llegar a ella en el escenario se manda a la pedalera o al teclado conectado. El aparato se elige en «Escenario y pedal».
- Escenario: afinador con la afinación de cada canción (en una pausa, la de la siguiente). Reconoce sola la cuerda, y al tocarla en pantalla suena. También con el pedal.
- Escenario: reloj del concierto. Con el tiempo pactado cuenta lo que queda y, con la duración de las canciones, dice a qué hora acabas y si te vas a pasar. Si sales un momento a mitad del concierto, sigue contando.
- «¿Todo listo?» en cada concierto: antes de salir repasa las canciones sin letra, tempo o duración, si la app está guardada para usarla sin internet, si la pantalla se queda encendida, la batería, el pedal y el sonido; y casillas para lo demás, con el material de la ficha del bolo.
- «Ficha del bolo»: sala, dirección con mapa, prueba de sonido, salida a escena, tiempo pactado y material. El contacto y el pago se quedan en tu aparato: no viajan al compartir el concierto.
- Avisos sobre el orden: tres seguidas en el mismo tono, lentas seguidas, muchos cambios de cejilla o de afinación, y si la lista se pasa o se queda corta del tiempo pactado. «Agrupar por afinación y cejilla» con «Deshacer».
- Afinación de la guitarra en cada canción; se ve en el escenario y en la hoja del técnico.
- «Obras tocadas (SGAE)»: hoja con título, compositor, arreglador, veces y duración de lo que ha sonado en escena, para notificar el concierto a la entidad de autores. Se corrige, se copia, se imprime o se baja para Excel. Avisa si va a pasar un mes sin notificarlo.
- Compositor y arreglador en la ficha de canción.
- Escenario: tocar el tono de la canción da el acorde, flojito. También con el pedal.
- «Lista en papel»: la lista del concierto para imprimir o guardar en PDF. Una hoja para el suelo con los títulos lo más grandes que quepan y otra para el técnico con tono, tempo, compás, cejilla, duración y notas.
- Escenario: lista para saltar a cualquier canción del concierto o del repertorio y volver después a donde ibas; las tocadas salen con ✓ y no se repiten.
- Conciertos: pausas y avisos con minutos (cuenta atrás en escena), bises y canciones de reserva.
- «Solo para mí» en cada canción: mis notas, mi cejilla y mi transporte. No se envían a la banda.
- Atajos del icono (Android y ordenador): Siguiente concierto, Repertorio, Armonía rápida, Mi práctica.
- Acordes y escalas con sonido de guitarra española (muestras de nailon comunes).
- Modo escenario: pie replanteado (herramientas en baldosas con icono y nombre; anterior, cuenta y siguiente en grande).
- Armonía rápida: elegir una canción del repertorio y llevar sus acordes a las cuatro tarjetas; guardar el tono en la canción.
- Conciertos: botón Importar concierto para abrir el archivo de Enviar a la banda.
- Licencia 0BSD y documentación del Open Source Starter Kit.
