# Directo

Repertorio y modo escenario para músicos: tus canciones sin límite (tono, tempo, compás, cejilla, duración,
notas, letra con acordes, partituras y fotos), la lista de cada concierto con su duración total, el modo escenario (letra en
grande, cuenta de entrada, clic, bases propias con el clic en un oído, luz al tempo, letra que baja sola) con pedal Bluetooth o MIDI, y armonía
rápida (transportar, cejilla, escalas con sus acordes, oír acordes y progresiones). Todo se queda en el
aparato (IndexedDB): no se sube nada. PWA: funciona sin conexión en ordenador y móvil. 62 idiomas.

Web: https://rvillalba1983.github.io/directo/

Usa el código común de [musica-comun](https://github.com/rvillalba1983/musica-comun)
(`/musica-comun/v1/base/` y `/musica-comun/v1/utilidades/`, incluido `acordes.js`). Lo propio de Directo:
`js/config.js` (window.MusicaApp), `js/datos.js` (window.Directo), `js/conciertos.js`,
`js/repertorio.js`, `js/videos.js`, `js/escena.js`, `js/armonia.js`, `css/estilo.css`, `img/` e `i18n/` (diccionarios:
clave = texto en español; inglés a mano, el resto traducción automática desde el inglés).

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
