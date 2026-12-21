/*
 * bolo.js — Directo: ficha del bolo y avisos sobre el orden de la lista (nivel 3). Lo usa conciertos.js.
 *
 * D.bolo.html / D.bolo.enlazar(caja) / D.bolo.pintar(caja, k)   la ficha: sala, ciudad, dirección, horas, tiempo pactado, material;
 *     contacto y pago van en k.privado, que no sale en archivos ni enlaces (datos.js)
 * D.avisosOrden(k)   -> [{texto (sin traducir), detalle}]   tonos repetidos, lentas seguidas, cambios de cejilla y afinación, tiempo
 * D.agrupar(k)       -> lista de canciones con las de la misma afinación y cejilla juntas, sin mover las pausas
 */
(function () {
  'use strict';
  const M = window.Musica, D = window.Directo, esc = D.esc;
  const PUB = ['sala', 'ciudad', 'direccion', 'prueba', 'salida', 'tiempo', 'material'], PRIV = ['contacto', 'pago'];
  const LENTA = 80, TONOS = 3, LENTAS = 2, CEJILLAS = 4, AFINACIONES = 2;     // a partir de cuántas avisa

  const html = `
    <details class="anadir bolo">
      <summary>Ficha del bolo</summary>
      <div class="campos">
        <label class="ancho">Sala<input data-b="sala" autocomplete="off"></label>
        <label class="ancho">Ciudad<input data-b="ciudad" autocomplete="off"></label>
        <label class="ancho">Dirección<input data-b="direccion" autocomplete="off"></label>
        <a class="boton ancho b-mapa" target="_blank" rel="noopener">Ver en el mapa</a>
        <label>Prueba de sonido<input data-b="prueba" type="time"></label>
        <label>Salida a escena<input data-b="salida" type="time"></label>
        <label>Tiempo pactado (min)<input data-b="tiempo" type="number" min="0" max="600" inputmode="numeric"></label>
      </div>
      <label class="bloque-campo">Material que llevar<textarea data-b="material" rows="3"></textarea></label>
      <div class="mio b-priv">
        <p class="nota">El contacto y el pago no se envían a la banda.</p>
        <div class="campos">
          <label>Contacto<input data-b="contacto" autocomplete="off"></label>
          <label>Pago<input data-b="pago" autocomplete="off"></label>
        </div>
      </div>
    </details>`;

  function pintar(caja, k) {
    caja.querySelectorAll('[data-b]').forEach(i => {
      const x = i.dataset.b, v = (PRIV.includes(x) ? (k.privado || {})[x] : k[x]);
      if (document.activeElement !== i) i.value = v == null ? '' : v;
    });
    const q = [k.sala, k.direccion, k.ciudad].filter(Boolean).join(', '), a = caja.querySelector('.b-mapa');
    a.hidden = !k.direccion && !(k.sala && k.ciudad);
    a.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  }
  function enlazar(caja) {
    caja.querySelector('.bolo').addEventListener('input', e => {
      const x = e.target.dataset.b, k = D.conciertoActual(); if (!x || !k) return;
      const v = x === 'tiempo' ? Math.max(0, Math.min(600, parseInt(e.target.value, 10) || 0)) || null : e.target.value;
      if (PRIV.includes(x)) k.privado = Object.assign({}, k.privado, { [x]: v }); else if (PUB.includes(x)) k[x] = v;
      D.guardarConciertos();
    });
  }

  // tramos entre pausas: en una pausa se cambia de guitarra o se habla, así que rompe las rachas
  function tramos(k) {
    const out = [[]];
    D.items(k, 'canciones').forEach(x => { if (D.esPausa(x)) out.push([]); else out[out.length - 1].push(D.ver(D.canciones.get(x))); });
    return out.filter(t => t.length);
  }
  function rachas(t, clave, min) {
    const out = []; let r = [];
    const cerrar = () => { if (r.length >= min) out.push(r); r = []; };
    t.forEach(c => { const x = clave(c); if (x == null) { cerrar(); return; } if (r.length && clave(r[0]) !== x) cerrar(); r.push(c); });
    cerrar();
    return out;
  }
  const tono = c => (c.tonica == null ? null : (c.tonica + (c.semitonos || 0) + 120) % 12 + (c.menor ? 'm' : ''));
  const cambios = (t, f) => t.reduce((n, c, i) => n + (i && f(c) !== f(t[i - 1]) ? 1 : 0), 0);
  const nombres = r => r.map(c => c.titulo).join(' → ');

  D.avisosOrden = function (k) {
    const ts = tramos(k), out = [], suma = f => ts.reduce((n, t) => n + cambios(t, f), 0);
    ts.forEach(t => rachas(t, tono, TONOS).forEach(r => out.push({ texto: 'Tres o más seguidas en el mismo tono', detalle: nombres(r) })));
    ts.forEach(t => rachas(t, c => (c.bpm && c.bpm <= LENTA ? 1 : null), LENTAS).forEach(r => out.push({ texto: 'Dos o más lentas seguidas', detalle: nombres(r) })));
    const cej = suma(c => c.capo || 0), afi = suma(c => c.afinacion || '');
    if (cej >= CEJILLAS) out.push({ texto: 'Cambios de cejilla', detalle: String(cej) });
    if (afi >= AFINACIONES) out.push({ texto: 'Cambios de afinación', detalle: String(afi) });
    if (k.tiempo) {
      const l = D.items(k, 'canciones'), dif = D.duracion(l, k) - k.tiempo * 60;
      const completas = D.soloCanciones(l).every(id => D.canciones.get(id).duracion);
      if (dif > 60) out.push({ texto: 'Te pasas del tiempo pactado', detalle: '+' + D.mmss(dif) });
      else if (completas && l.length && dif < -300) out.push({ texto: 'Te falta para el tiempo pactado', detalle: '−' + D.mmss(-dif) });
    }
    return out;
  };
  D.agrupar = function (k) {
    const out = []; let t = [];
    const cerrar = () => {
      const g = new Map();
      t.forEach(id => { const c = D.ver(D.canciones.get(id)), x = (c.afinacion || '') + '|' + (c.capo || 0); if (!g.has(x)) g.set(x, []); g.get(x).push(id); });
      // las afinaciones iguales, seguidas aunque cambie la cejilla
      const afs = [...new Set([...g.keys()].map(x => x.split('|')[0]))];
      afs.forEach(a => g.forEach((l, x) => { if (x.split('|')[0] === a) out.push(...l); }));
      t = [];
    };
    D.items(k, 'canciones').forEach(x => { if (D.esPausa(x)) { cerrar(); out.push(x); } else t.push(x); });
    cerrar();
    return out;
  };
  D.bolo = { html, pintar, enlazar };
})();
