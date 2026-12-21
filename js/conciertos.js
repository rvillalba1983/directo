/*
 * conciertos.js — Directo: listas de canciones para cada concierto o ensayo (nivel 3). Sin límite.
 * Ordenar arrastrando o con flechas, duración total, enviar a la banda y salir a escena.
 */
(function () {
  'use strict';
  const M = window.Musica, D = window.Directo, A = window.Acordes;
  const esc = D.esc;
  const ICONO = '<svg viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>';
  let actualId = M.ajustes.get('concierto', null);
  D.conciertoActual = () => D.conciertos.find(k => k.id === actualId) || null;
  // al abrir un enlace con un concierto: queda elegido y se va a Conciertos
  D.verConcierto = id => {
    actualId = id; M.ajustes.set('concierto', id); M.emitir('conciertos');
    const s = document.getElementById('h-conciertos'); if (s) s.scrollIntoView({ behavior: 'smooth' });
  };

  M.registrar({
    id: 'conciertos', titulo: 'Conciertos', icono: ICONO,
    resumen: 'Prepara la lista de cada concierto o ensayo, en orden, con su duración total, y sal a escena con ella.',
    crear(caja) {
      caja.innerHTML = `
        <div class="barra">
          <select class="elegir" aria-label="Concierto"></select>
          <button type="button" class="boton nuevo"><span aria-hidden="true">＋</span> Nuevo concierto</button>
          <label class="boton importar-k"><input type="file" class="importar-k-archivo" accept=".json,application/json" multiple hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg> Importar concierto</label>
        </div>
        <div class="vacio-k" hidden><p>Crea un concierto y añade canciones desde el repertorio con el botón ＋ o desde aquí.</p><p class="nota">¿Te han mandado un concierto? Ábrelo con Importar concierto.</p></div>
        <div class="concierto" hidden>
          <div class="k-cab">
            <label>Nombre<input class="k-nombre" autocomplete="off" translate="no"></label>
            <label>Fecha<input class="k-fecha" type="date"></label>
          </div>
          <p class="k-resumen"></p>
          <ol class="setlist"></ol>
          <details class="anadir">
            <summary>Añadir canciones</summary>
            <input type="search" class="k-buscar" placeholder="Buscar en el repertorio" aria-label="Buscar en el repertorio">
            <ul class="k-repertorio"></ul>
          </details>
          <div class="k-botones">
            <button type="button" class="boton primario grande salir"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg> Salir a escena</button>
            <button type="button" class="boton enviar">Enviar a la banda</button>
            <button type="button" class="boton enlace-k">Compartir enlace</button>
            <button type="button" class="boton qr-k">Código QR</button>
            <button type="button" class="boton duplicar">Duplicar</button>
            <button type="button" class="boton peligro borrar-k">Borrar concierto</button>
          </div>
          <p class="nota">Enviar a la banda manda un archivo con el concierto y sus canciones: quien lo reciba lo abre en Directo con Importar concierto y lo tendrá igual.</p>
          <p class="nota">Compartir enlace hace lo mismo con un enlace: quien lo abra lo tendrá igual.</p>
        </div>`;
      const sel = caja.querySelector('.elegir'), ol = caja.querySelector('.setlist');
      const nombre = caja.querySelector('.k-nombre'), fecha = caja.querySelector('.k-fecha');

      function pintar() {
        sel.innerHTML = D.conciertos.length ? D.conciertos.map(k => `<option value="${k.id}" translate="no">${esc(k.nombre || '—')}${k.fecha ? ' · ' + esc(k.fecha) : ''}</option>`).join('') : '';
        sel.hidden = !D.conciertos.length;
        let k = D.conciertoActual();
        if (!k && D.conciertos.length) { k = D.conciertos[D.conciertos.length - 1]; actualId = k.id; }
        caja.querySelector('.vacio-k').hidden = !!k;
        caja.querySelector('.concierto').hidden = !k;
        if (!k) return;
        sel.value = k.id;
        if (document.activeElement !== nombre) nombre.value = k.nombre || '';
        if (document.activeElement !== fecha) fecha.value = k.fecha || '';
        const ids = k.canciones.filter(id => D.canciones.has(id));
        const total = D.duracion(ids), sin = ids.filter(id => !D.canciones.get(id).duracion).length;
        caja.querySelector('.k-resumen').innerHTML = ids.length
          ? `<b>${ids.length} ${ids.length === 1 ? 'canción' : 'canciones'}</b>${total ? ` · <span translate="no">${D.mmss(total)}</span>` : ''}${sin && total ? ` · <span>${sin} sin duración</span>` : ''}`
          : '<span>Aún no tiene canciones.</span>';
        ol.innerHTML = ids.map((id, i) => {
          const c = D.ver(D.canciones.get(id));
          return `<li data-i="${i}" data-id="${id}">
            <span class="asa" aria-hidden="true">⋮⋮</span>
            <span class="num" translate="no">${i + 1}</span>
            <button type="button" class="ir"><span class="t" translate="no">${esc(c.titulo)}</span>
              <span class="meta">${c.tonica != null ? `<span class="chip">${A.tono(c.tonica, c.menor, c.semitonos)}</span>` : ''}${c.bpm ? `<span class="chip" translate="no">${c.bpm} BPM</span>` : ''}${c.duracion ? `<span class="chip" translate="no">${D.mmss(c.duracion)}</span>` : ''}</span></button>
            <span class="mover"><button type="button" class="sube" aria-label="Subir">▲</button><button type="button" class="baja" aria-label="Bajar">▼</button></span>
            <button type="button" class="quitar" aria-label="Quitar del concierto" title="Quitar del concierto">×</button>
          </li>`;
        }).join('');
        pintarRepertorio();
      }
      function pintarRepertorio() {
        const k = D.conciertoActual(); if (!k) return;
        const q = caja.querySelector('.k-buscar').value.trim().toLowerCase();
        const l = D.lista('titulo').filter(c => !q || (c.titulo + ' ' + c.artista).toLowerCase().includes(q));
        caja.querySelector('.k-repertorio').innerHTML = l.length ? l.map(c => {
          const n = k.canciones.filter(x => x === c.id).length;
          return `<li><button type="button" class="poner" data-id="${c.id}"><span class="t" translate="no">${esc(c.titulo)}</span><span class="a" translate="no">${esc(c.artista)}</span>${n ? '<span class="ya">✓</span>' : ''}<span class="mas" aria-hidden="true">＋</span></button></li>`;
        }).join('') : '<li class="nota">El repertorio está vacío.</li>';
      }
      M.on('canciones', pintar); M.on('conciertos', pintar); M.on('notacion', pintar);
      caja.querySelector('.k-buscar').addEventListener('input', pintarRepertorio);
      sel.addEventListener('change', () => { actualId = sel.value; M.ajustes.set('concierto', actualId); M.emitir('conciertos'); });
      caja.querySelector('.nuevo').addEventListener('click', () => {
        const k = { id: D.id(), nombre: (window.I18N ? I18N.t('Concierto') : 'Concierto') + ' ' + (D.conciertos.length + 1), fecha: new Date().toISOString().slice(0, 10), canciones: [] };
        D.conciertos.push(k); actualId = k.id; M.ajustes.set('concierto', actualId); D.guardarConciertos();
        setTimeout(() => { nombre.focus(); nombre.select(); }, 50);
      });
      // importar el archivo de «Enviar a la banda» (Lito, 20-dic): queda elegido y listo para salir a escena
      caja.querySelector('.importar-k-archivo').addEventListener('change', async e => {
        const fs = [...e.target.files]; e.target.value = '';
        if (!fs.length) return;
        try {
          const r = await D.importar(fs);
          if (!r.conciertos) { M.aviso('Este archivo no trae ningún concierto.', 3500); return; }
          M.aviso(`Importadas: ${r.canciones} canciones y ${r.conciertos} conciertos`, 3500);
          actualId = r.idsConciertos[r.idsConciertos.length - 1]; M.ajustes.set('concierto', actualId); M.emitir('conciertos');
        } catch (err) { console.error(err); M.aviso('No se pudo leer el archivo.'); }
      });
      nombre.addEventListener('input', () => { const k = D.conciertoActual(); if (k) { k.nombre = nombre.value; D.guardarConciertos(); } });
      fecha.addEventListener('change', () => { const k = D.conciertoActual(); if (k) { k.fecha = fecha.value; D.guardarConciertos(); } });
      caja.querySelector('.k-repertorio').addEventListener('click', e => {
        const b = e.target.closest('.poner'); const k = D.conciertoActual();
        if (b && k) { k.canciones.push(b.dataset.id); D.guardarConciertos(); }
      });
      function limpiar(k) { k.canciones = k.canciones.filter(id => D.canciones.has(id)); }
      ol.addEventListener('click', e => {
        const li = e.target.closest('li'), k = D.conciertoActual(); if (!li || !k) return;
        limpiar(k);
        const i = Number(li.dataset.i);
        if (e.target.closest('.quitar')) { k.canciones.splice(i, 1); D.guardarConciertos(); }
        else if (e.target.closest('.sube') && i > 0) { k.canciones.splice(i - 1, 0, k.canciones.splice(i, 1)[0]); D.guardarConciertos(); }
        else if (e.target.closest('.baja') && i < k.canciones.length - 1) { k.canciones.splice(i + 1, 0, k.canciones.splice(i, 1)[0]); D.guardarConciertos(); }
        else if (e.target.closest('.ir')) D.abrirCancion(li.dataset.id);
      });
      // arrastrar por el asa (ratón y dedo)
      let arr = null;
      ol.addEventListener('pointerdown', e => {
        const asa = e.target.closest('.asa'); if (!asa) return;
        const li = asa.closest('li');
        e.preventDefault();
        arr = { li, desde: Number(li.dataset.i) };
        li.classList.add('arrastrando');
        asa.setPointerCapture(e.pointerId);
      });
      ol.addEventListener('pointermove', e => {
        if (!arr) return;
        const otros = [...ol.children].filter(x => x !== arr.li);
        const sobre = otros.find(x => { const r = x.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
        if (sobre) ol.insertBefore(arr.li, sobre); else ol.appendChild(arr.li);
      });
      const soltar = () => {
        if (!arr) return;
        const k = D.conciertoActual();
        const hasta = [...ol.children].indexOf(arr.li);
        arr.li.classList.remove('arrastrando');
        if (k && hasta !== arr.desde) { limpiar(k); k.canciones.splice(hasta, 0, k.canciones.splice(arr.desde, 1)[0]); D.guardarConciertos(); }
        arr = null;
      };
      ol.addEventListener('pointerup', soltar); ol.addEventListener('pointercancel', soltar);

      caja.querySelector('.salir').addEventListener('click', () => {
        const k = D.conciertoActual(); if (!k) return;
        limpiar(k);
        if (!k.canciones.length) { M.aviso('Añade canciones al concierto'); return; }
        D.escena.abrir(k.canciones.slice(), 0, k.nombre);
      });
      caja.querySelector('.enviar').addEventListener('click', () => {
        const k = D.conciertoActual(); if (!k) return;
        limpiar(k);
        D.compartir(D.exportar(k), 'directo-' + (k.nombre || 'concierto').toLowerCase().replace(/[^a-z0-9áéíóúñü]+/gi, '-').replace(/^-|-$/g, '') + '.json');
      });
      caja.querySelector('.enlace-k').addEventListener('click', () => {
        const k = D.conciertoActual(); if (!k) return;
        limpiar(k);
        D.enlace(k);
      });
      caja.querySelector('.qr-k').addEventListener('click', () => {
        const k = D.conciertoActual(); if (!k) return;
        limpiar(k);
        D.enlace(k, null, true);
      });
      caja.querySelector('.duplicar').addEventListener('click', () => {
        const k = D.conciertoActual(); if (!k) return;
        const n = Object.assign({}, k, { id: D.id(), nombre: (k.nombre || '') + ' (2)', canciones: k.canciones.slice() });
        D.conciertos.push(n); actualId = n.id; M.ajustes.set('concierto', actualId); D.guardarConciertos();
      });
      caja.querySelector('.borrar-k').addEventListener('click', e => {
        const b = e.currentTarget, k = D.conciertoActual(); if (!k) return;
        if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Seguro? Pulsa otra vez para borrar.'; setTimeout(() => { b.dataset.seguro = ''; b.textContent = 'Borrar concierto'; }, 4000); return; }
        D.conciertos = D.conciertos.filter(x => x.id !== k.id); actualId = null; D.guardarConciertos();
        b.dataset.seguro = ''; b.textContent = 'Borrar concierto';
      });
      D.listo.then(pintar);
    }
  });
})();
