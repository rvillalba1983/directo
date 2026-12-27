/*
 * ensayo.js — Directo: cuaderno de ensayo de la banda (nivel 3). Cómo va cada canción y qué queda por arreglar.
 * Es de todos: viaja con la canción (datos.js mezcla los pendientes de cada uno).
 *
 * D.ensayo.ESTADOS            [[id, nombre]]   '' es sin marcar
 * D.ensayo.pendientes(c)      -> [textos]      (c.pendientes: uno por línea)
 * D.ensayo.falta(c)           -> true si no está lista o le queda algo pendiente
 * D.ensayo.chips(c)           -> HTML de las etiquetas para las listas
 * D.ensayo.editor(caja, c, alCambiar)   estado y pendientes de una canción; guarda alCambiar
 * D.ensayo.hoja(c, {en, alApuntar(texto)})   lo mismo en una ventana, para el escenario
 * D.ensayo.hoy(k)             «Hoy tocamos esto»: elegir canciones del concierto y salir a ensayarlas
 * D.ensayo.ventana(clase, titulo, en)   una ventana como estas, vacía (.en-c); se borra al cerrarse
 */
(function () {
  'use strict';
  const M = window.Musica, D = window.Directo, esc = D.esc;
  const tr = s => (window.I18N ? I18N.t(s) : s);
  const ESTADOS = [['nueva', 'Nueva'], ['marcha', 'En marcha'], ['lista', 'Lista']];
  const pendientes = c => String(c.pendientes || '').split('\n').map(x => x.trim()).filter(Boolean);
  const falta = c => c.estado !== 'lista' || pendientes(c).length > 0;
  const nombreE = id => (ESTADOS.find(e => e[0] === id) || [])[1];
  const chips = c => {
    const n = pendientes(c).length;
    return (nombreE(c.estado) ? `<span class="chip en-${c.estado}">${nombreE(c.estado)}</span>` : '') +
      (n ? `<span class="chip en-pend">${n === 1 ? '1 pendiente' : n + ' pendientes'}</span>` : '');
  };

  // hechos: los que se acaban de tachar siguen a la vista, por si ha sido sin querer
  function editor(caja, c, alCambiar, alApuntar) {
    const hechos = new Set();
    let todos = pendientes(c);
    caja.classList.add('en-ed');
    caja.innerHTML = `
      <div class="etis en-estados" role="group" aria-label="Cómo va">${ESTADOS.map(([id, t]) => `<button type="button" class="eti" data-e="${id}">${t}</button>`).join('')}</div>
      <ul class="en-lista"></ul>
      <div class="fila en-nuevo"><input class="en-txt" maxlength="200" autocomplete="off" placeholder="El final no entra junto…" aria-label="Qué queda por arreglar"><button type="button" class="boton en-mas">Apuntar</button></div>`;
    const ul = caja.querySelector('.en-lista'), txt = caja.querySelector('.en-txt');
    const guardar = () => { c.pendientes = todos.filter(x => !hechos.has(x)).join('\n'); alCambiar(); pintar(); };
    function pintar() {
      caja.querySelectorAll('.en-estados .eti').forEach(b => b.setAttribute('aria-pressed', b.dataset.e === c.estado));
      ul.innerHTML = todos.map((x, i) => `<li><label class="si"><input type="checkbox" data-i="${i}" ${hechos.has(x) ? 'checked' : ''}><span translate="no">${esc(x)}</span></label></li>`).join('');
    }
    caja.querySelector('.en-estados').onclick = e => {
      const b = e.target.closest('.eti'); if (!b) return;
      c.estado = c.estado === b.dataset.e ? '' : b.dataset.e; alCambiar(); pintar();
    };
    // sus campos no son de la ficha: que no la hagan releer entera
    caja.oninput = e => e.stopPropagation();
    ul.onchange = e => {
      e.stopPropagation();
      const x = todos[e.target.dataset.i]; if (x == null) return;
      if (e.target.checked) hechos.add(x); else hechos.delete(x);
      const i = e.target.dataset.i; guardar(); const y = ul.querySelector(`[data-i="${i}"]`); if (y) y.focus();
    };
    txt.onchange = e => e.stopPropagation();
    const apuntar = () => {
      const x = txt.value.replace(/\s+/g, ' ').trim(); if (!x) return;
      txt.value = ''; hechos.delete(x);
      if (!todos.includes(x)) { todos = todos.concat(x); if (alApuntar) alApuntar(x); }
      guardar(); txt.focus();
    };
    caja.querySelector('.en-mas').onclick = apuntar;
    txt.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); apuntar(); } };
    pintar();
  }

  function ventana(clase, titulo, en) {
    const d = document.createElement('dialog');
    d.className = 'hoja en-hoja ' + clase;
    d.innerHTML = `<header class="ficha-cab"><h2></h2><button type="button" class="boton primario en-x">Listo</button></header><div class="en-c"></div>`;
    d.querySelector('h2').textContent = titulo;
    (en || document.body).appendChild(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target === d) d.close(); e.stopPropagation(); });
    d.querySelector('.en-x').onclick = () => d.close();
    d.showModal();
    return d;
  }

  function hoja(c, o) {
    o = o || {};
    const d = ventana('', c.titulo, o.en);
    d.querySelector('h2').setAttribute('translate', 'no');
    editor(d.querySelector('.en-c'), c, () => D.guardar(c), o.alApuntar);
  }

  function hoy(k) {
    const ids = [...new Set(D.soloCanciones(['canciones', 'bises', 'reservas'].flatMap(g => D.items(k, g))))];
    if (!ids.length) { M.aviso('Añade canciones al concierto'); return; }
    const d = ventana('en-hoy', tr('Hoy tocamos esto')), c = d.querySelector('.en-c');
    c.innerHTML = `
      <p class="nota">Vienen marcadas las que no están listas o tienen algo pendiente.</p>
      <ul class="en-lista">${ids.map(id => { const x = D.canciones.get(id); return `<li><label class="si"><input type="checkbox" value="${esc(id)}" ${falta(x) ? 'checked' : ''}><span><b translate="no">${esc(x.titulo)}</b> ${chips(x)}
        ${pendientes(x).map(p => `<small translate="no">${esc(p)}</small>`).join('')}</span></label></li>`; }).join('')}</ul>
      <p class="en-total" role="status"></p>
      <div class="fila-botones"><button type="button" class="boton primario en-ir">Salir a ensayar</button><button type="button" class="boton en-guardar">Guardar como lista nueva</button></div>`;
    const marcadas = () => [...c.querySelectorAll('input:checked')].map(i => i.value);
    const total = () => {
      const l = marcadas(), s = D.duracion(l);
      c.querySelector('.en-total').innerHTML = `<b>${l.length === 1 ? '1 canción' : l.length + ' canciones'}</b>${s ? ` · <span translate="no">${D.mmss(s)}</span>` : ''}`;
      c.querySelectorAll('.fila-botones button').forEach(b => { b.disabled = !l.length; });
    };
    c.addEventListener('change', total); total();
    c.querySelector('.en-ir').onclick = () => { const l = marcadas(); d.close(); D.escena.abrir(l, 0, tr('Ensayo') + ' · ' + (k.nombre || '')); };
    c.querySelector('.en-guardar').onclick = () => {
      const hoyF = new Date(), n = { id: D.id(), nombre: tr('Ensayo') + ' · ' + (k.nombre || ''), fecha: hoyF.toISOString().slice(0, 10), canciones: marcadas() };
      D.conciertos.push(n); D.guardarConciertos(); d.close(); D.verConcierto(n.id); M.aviso('Lista de ensayo guardada');
    };
  }

  D.ensayo = { ESTADOS, pendientes, falta, chips, editor, hoja, hoy, ventana };
})();
