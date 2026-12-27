/*
 * videos.js — Vídeos del ensayo, uno por canción (nivel 3). Se graban en el escenario (escena.js) y se ven en la ficha de la
 * canción (repertorio.js). La cámara es la pieza común video-solo.js, que se carga al hacer falta; quedan en «Mis grabaciones» con
 * datos {app: 'directo', ensayo: id de la canción} y no salen del aparato.
 *
 * Directo.videos = { puede, preparar() -> Promise<VideoSolo>, de(idCancion) -> Promise<[ficha]>, ver(cancion) }
 */
(function () {
  'use strict';
  const D = window.Directo, G = window.Grabacion;
  const tr = t => (window.I18N ? I18N.t(t) : t);
  let trayendo = null;
  function preparar() {
    if (!trayendo) {
      trayendo = new Promise((ok, mal) => {
        const s = document.createElement('script');
        s.charset = 'utf-8'; s.src = '/musica-comun/v1/base/video-solo.js';
        s.onload = ok; s.onerror = () => { s.remove(); mal(new Error('video-solo.js')); };
        document.head.appendChild(s);
      }).then(() => VideoSolo.preparar()).then(() => VideoSolo);
      trayendo.catch(() => { trayendo = null; });
    }
    return trayendo;
  }
  const es = id => m => !!m.datos && m.datos.ensayo === id;
  D.videos = {
    puede: !!(G && G.guardarVideo && window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    preparar,
    de: id => (G ? G.biblioteca.lista().then(l => l.filter(es(id)), () => []) : Promise.resolve([])),
    ver: c => preparar().then(V => V.lista({ titulo: '🎥 ' + c.titulo, filtro: es(c.id),
      nota: tr('Graba la canción en el escenario con el botón «Vídeo». Al pasar a otra canción, se guarda solo.'), extras: D.curva ? [D.curva] : [], texto: 'Directo · ' + location.origin + location.pathname }))
      .catch(e => console.warn(e)),
    // todo lo grabado en Directo, con sus apuntes por minuto
    ensayos: () => preparar().then(V => V.lista({ titulo: tr('Grabaciones de los ensayos'), filtro: m => !!m.datos && m.datos.app === 'directo',
      nota: tr('Lo que grabas en el escenario con «Grabar» o «Vídeo». Escúchalo y apunta en qué minuto hay algo que arreglar.'), extras: D.curva ? [D.curva] : [], texto: 'Directo · ' + location.origin + location.pathname }))
      .catch(e => console.warn(e))
  };
})();
