/*
 * rider.js — Directo: el rider y el plano de escenario de cada concierto (nivel 3, sobre v1/utilidades/rider.js y plano.js).
 *
 * D.rider(k)   lo abre. Se guarda en k.rider y viaja con el concierto; el contacto del grupo va en k.privado.rider y no se comparte.
 */
(function () {
  'use strict';
  const D = window.Directo;
  D.rider = function (k) {
    const tr = D.hojas.tr;
    Rider.abrir({
      datos: k.rider || null,
      contacto: (k.privado || {}).rider || '',
      pie: [[D.hojas.fecha(k.fecha), k.sala, k.ciudad].filter(Boolean).join(' · ')]
        .concat([['Prueba de sonido', k.prueba], ['Salida a escena', k.salida]].filter(x => x[1]).map(x => tr(x[0]) + ': ' + x[1])).filter(Boolean),
      otros: D.conciertos.filter(x => x !== k && x.rider && (x.rider.piezas || []).length).reverse().slice(0, 8)
        .map(x => ({ nombre: [x.nombre || '—', x.fecha].filter(Boolean).join(' · '), datos: x.rider, contacto: (x.privado || {}).rider })),
      nota: tr('El plano va con el concierto cuando lo compartes con la banda. El contacto sale en el rider, pero no se envía a la banda.'),
      guardar(datos, contacto) {
        if (datos) k.rider = datos; else delete k.rider;
        k.privado = Object.assign({}, k.privado, { rider: contacto || undefined });
        D.guardarConciertos();
      },
      compartir: D.compartir
    });
  };
})();
