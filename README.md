# Directo

Repertorio y modo escenario para músicos: tus canciones sin límite (tono, tempo, compás, cejilla, duración,
notas, letra con acordes, partituras y fotos), la lista de cada concierto con su duración total, el modo escenario (letra en
grande, cuenta de entrada, clic, bases propias con el clic en un oído, luz al tempo, letra que baja sola) con pedal Bluetooth o MIDI, y armonía
rápida (transportar, cejilla, escalas con sus acordes, oír acordes y progresiones). Todo se queda en el
aparato (IndexedDB) y se comparte por archivo, enlace o QR; solo si un enlace es muy largo se guarda en el servidor
para acortarlo. PWA: funciona sin conexión en ordenador y móvil. 62 idiomas.

Web: https://rvillalba1983.github.io/directo/

## Qué hace

- **Para la banda:** enviar canciones o conciertos enteros, con sus partituras y bases dentro si se quiere; ver qué cambia antes de aceptarlo; cuaderno de ensayo con los pendientes de todos; quién canta cada frase, y «¿Corremos?», la curva de tempo de cada canción grabada.
- **Cada músico, lo suyo:** notas, cejilla y transporte propios, etiquetas, y «Mi instrumento» (solo letra, solo acordes, o leer en Si♭, Mi♭ o Fa).
- **La canción por dentro:** mapa por secciones (compases, tempo, compás y tono de cada parte), y el compás de cualquiera de los cuatro metrónomos en el escenario.
- **En el escenario:** letra que llena la pantalla, saltar de canción, pausas, bises y reservas, afinador, dar el tono, reloj del concierto, vídeo del ensayo y cambio de sonido por MIDI.
- **Antes y después del concierto:** ficha del bolo, «¿Todo listo?», rider y plano de escenario, lista en papel, obras tocadas (SGAE) y audición de alumnos.

Usa el código común de [musica-comun](https://github.com/rvillalba1983/musica-comun)
(`/musica-comun/v1/base/` y `/musica-comun/v1/utilidades/`, incluido `acordes.js`). Lo propio de Directo:
`css/estilo.css`, `img/`, `i18n/` (diccionarios: clave = texto en español; los demás idiomas, traducidos con IA desde el inglés) y `js/`:

| Archivo | Qué contiene |
|---|---|
| `config.js`, `datos.js` | `window.MusicaApp`; `window.Directo`: repertorio y conciertos, compartir, mezclar y limpiar lo que llega |
| `repertorio.js`, `mapa.js`, `videos.js` | Ficha de la canción, mapa por secciones y vídeos del ensayo |
| `conciertos.js`, `bolo.js`, `listo.js`, `hojas.js`, `rider.js`, `sgae.js` | Listas, ficha del bolo y avisos, «¿Todo listo?», lista en papel, rider y plano, obras tocadas |
| `escena.js` | Modo escenario y pedal |
| `ensayo.js`, `curva.js`, `cambios.js`, `completa.js` | Cuaderno de ensayo, «¿Corremos?», ver los cambios de la banda y enviar con partituras y bases |
| `armonia.js` | Armonía rápida |

Un campo nuevo que comparta la banda se añade a `COMUNES` y `NUEVOS` y se limpia en `datos.js`, y se enseña en `cambios.js`.

Probar en local: servir la carpeta que contiene este repo y `musica-comun` (`python3 -m http.server 8765`)
y abrir `http://localhost:8765/directo/`.

## Configuración

Pages y lo demás que se configura fuera del código: [docs/CONFIGURACION.md](docs/CONFIGURACION.md).

## Licencia

El código propio de este proyecto se publica bajo la **BSD Zero Clause License
(0BSD)**: puedes usarlo, copiarlo, modificarlo, venderlo e incluirlo en productos
cerrados sin pedir permiso, sin pagar y sin tener que citar al autor. Ver [LICENSE](LICENSE).

Las dependencias y recursos de terceros (tipografías, sonidos, librerías, voces…)
**mantienen su propia licencia**: ver [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
