/*
 * conciertos.js — Directo: listas de canciones para cada concierto o ensayo (nivel 3). Sin límite.
 * «Audición de alumnos» abre audicion.js de musica-comun (lo carga sello.js al ver #audicion).
 * Ordenar arrastrando o con flechas, duración total, enviar a la banda y salir a escena.
 */
(function () {
  'use strict';
  const M = window.Musica, D = window.Directo, A = window.Acordes;
  const esc = D.esc;
  const ICONO = '<svg viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>';
  let actualId = M.ajustes.get('concierto', null);
  D.conciertoActual = () => D.conciertos.find(k => k.id === actualId) || null;
  D.salirAEscena = k => {
    D.limpiar(k);
    if (!D.soloCanciones(k.canciones.concat(k.bises)).length) { M.aviso('Añade canciones al concierto'); return; }
    D.escena.abrir(k.canciones.concat(k.bises), 0, k.nombre, k);
  };
  // al abrir un enlace con un concierto: queda elegido y se va a Conciertos
  D.verConcierto = id => {
    actualId = id; M.ajustes.set('concierto', id); M.emitir('conciertos');
    if (M.abrirSeccion) M.abrirSeccion('conciertos');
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
          <a class="boton audicion-k" href="#audicion">Audición de alumnos</a>
        </div>
        <div class="vacio-k" hidden><p>Crea un concierto y añade canciones desde el repertorio con el botón ＋ o desde aquí.</p><p class="nota">¿Te han mandado un concierto? Ábrelo con Importar concierto.</p></div>
        <div class="concierto" hidden>
          <div class="k-cab">
            <label>Nombre<input class="k-nombre" autocomplete="off" translate="no"></label>
            <label>Fecha<input class="k-fecha" type="date"></label>
          </div>
          <button type="button" class="k-sgae sgae-k" hidden></button>
          <p class="k-resumen"></p>
          <ol class="setlist"></ol>
          <div class="k-pausas">
            <span class="etiqueta">Añadir una pausa</span>
            <button type="button" class="boton" data-p="Descanso" data-min="15">Descanso</button>
            <button type="button" class="boton" data-p="Presentar a la banda">Presentar a la banda</button>
            <button type="button" class="boton" data-p="Cambio de guitarra">Cambio de guitarra</button>
            <button type="button" class="boton" data-p="">Otra</button>
          </div>
          <details class="anadir">
            <summary>Añadir canciones</summary>
            <input type="search" class="k-buscar" placeholder="Buscar en el repertorio" aria-label="Buscar en el repertorio">
            <ul class="k-repertorio"></ul>
          </details>
          <div class="k-avisos" hidden></div>
          ${D.bolo.html}
          <div class="k-botones">
            <button type="button" class="boton primario grande salir"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg> Salir a escena</button>
            <button type="button" class="boton hoy-k">Hoy ensayamos…</button>
            <button type="button" class="boton graba-k">Grabaciones de los ensayos</button>
            <button type="button" class="boton listo-k">¿Todo listo?</button>
            <button type="button" class="boton imprimir-k">Lista en papel</button>
            <button type="button" class="boton rider-k">Rider y plano</button>
            <button type="button" class="boton sgae-k">Obras tocadas (SGAE)</button>
            <button type="button" class="boton enviar">Enviar a la banda</button>
            <button type="button" class="boton completa-k">Enviar con partituras y bases</button>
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
        sel.innerHTML = D.conciertos.length ? D.conciertos.map(k => `<option value="${esc(k.id)}" translate="no">${esc(k.nombre || '—')}${k.fecha ? ' · ' + esc(k.fecha) : ''}</option>`).join('') : '';
        sel.hidden = !D.conciertos.length;
        let k = D.conciertoActual();
        if (!k && D.conciertos.length) { k = D.conciertos[D.conciertos.length - 1]; actualId = k.id; }
        caja.querySelector('.vacio-k').hidden = !!k;
        caja.querySelector('.concierto').hidden = !k;
        if (!k) return;
        sel.value = k.id;
        if (document.activeElement !== nombre) nombre.value = k.nombre || '';
        if (document.activeElement !== fecha) fecha.value = k.fecha || '';
        const lista = D.items(k, 'canciones'), ids = D.soloCanciones(lista), bises = D.soloCanciones(D.items(k, 'bises'));
        const plano = D.plano(k), vacio = plano.length === 2;
        const total = D.duracion(lista, k), durBises = D.duracion(D.items(k, 'bises'), k), sin = ids.filter(id => !D.canciones.get(id).duracion).length;
        caja.querySelector('.k-resumen').innerHTML = ids.length
          ? `<b>${ids.length} ${ids.length === 1 ? 'canción' : 'canciones'}</b>${total ? ` · <span translate="no">${D.mmss(total)}</span>` : ''}${sin && total ? ` · <span>${sin} sin duración</span>` : ''}${bises.length ? ` · <span>Bises</span> <span translate="no">${durBises ? D.mmss(durBises) : bises.length}</span>` : ''}`
          : '<span>Aún no tiene canciones.</span>';
        const dias = D.sgaeDias(k), avisoS = caja.querySelector('.k-sgae');
        avisoS.hidden = dias == null;
        if (dias != null) avisoS.textContent = dias === 1 ? '¿Has notificado este concierto a SGAE? Queda 1 día.' : `¿Has notificado este concierto a SGAE? Quedan ${dias} días.`;
        D.bolo.pintar(caja, k);
        pintarAvisos(k);
        let num = 0;
        ol.innerHTML = vacio ? '' : plano.map((id, i) => {
          if (id[0] === '#') {
            const hueco = !plano[i + 1] || plano[i + 1][0] === '#';
            num = 0;
            return `<li class="grupo" data-i="${i}"><b>${id === '#bises' ? 'Bises' : 'Reservas'}</b>${hueco ? `<span>${id === '#bises' ? 'Arrastra aquí las canciones para después del final.' : 'Arrastra aquí canciones por si hacen falta. No cuentan en la duración.'}</span>` : ''}</li>`;
          }
          const mover = '<span class="mover"><button type="button" class="sube" aria-label="Subir">▲</button><button type="button" class="baja" aria-label="Bajar">▼</button></span>';
          const p = D.pausa(k, id);
          if (p) return `<li class="pausa" data-i="${i}" data-id="${esc(id)}">
            <span class="asa" aria-hidden="true">⋮⋮</span>
            <input class="p-texto" value="${esc(p.texto)}" aria-label="Pausa o aviso" autocomplete="off" translate="no">
            <label class="p-min"><input type="number" min="0" max="180" step="any" inputmode="decimal" value="${p.seg ? +(p.seg / 60).toFixed(1) : ''}" placeholder="0"><span translate="no">min</span></label>
            ${mover}
            <button type="button" class="quitar" aria-label="Quitar del concierto" title="Quitar del concierto">×</button>
          </li>`;
          num++;
          const c = D.ver(D.canciones.get(id));
          return `<li data-i="${i}" data-id="${esc(id)}">
            <span class="asa" aria-hidden="true">⋮⋮</span>
            <span class="num" translate="no">${num}</span>
            <button type="button" class="ir"><span class="t" translate="no">${esc(c.titulo)}</span>
              <span class="meta">${D.ensayo.chips(c)}${c.tonica != null ? `<span class="chip">${A.tono(c.tonica, c.menor, c.semitonos)}</span>` : ''}${c.bpm ? `<span class="chip" translate="no">${esc(c.bpm)} BPM</span>` : ''}${c.duracion ? `<span class="chip" translate="no">${D.mmss(c.duracion)}</span>` : ''}</span></button>
            ${mover}
            <button type="button" class="quitar" aria-label="Quitar del concierto" title="Quitar del concierto">×</button>
          </li>`;
        }).join('');
        pintarRepertorio();
      }
      let deshacer = null;      // {id, antes, despues}: la lista antes de agrupar, mientras no se toque
      function pintarAvisos(k) {
        const av = D.avisosOrden(k), z = caja.querySelector('.k-avisos'), l = D.items(k, 'canciones');
        if (deshacer && (deshacer.id !== k.id || String(deshacer.despues) !== String(l))) deshacer = null;
        const puede = String(D.agrupar(k)) !== String(l) && av.some(a => /^Cambios/.test(a.texto));
        z.hidden = !av.length && !deshacer;
        z.innerHTML = (av.length ? `<p class="etiqueta">Avisos sobre el orden</p><ul>${av.map(a => `<li><b>${a.texto}</b> <span translate="no">${esc(a.detalle)}</span></li>`).join('')}</ul>` : '')
          + (puede ? '<button type="button" class="enlace k-agrupar">Agrupar por afinación y cejilla</button>' : '')
          + (deshacer ? '<button type="button" class="enlace k-deshacer">Deshacer</button>' : '');
      }
      caja.querySelector('.k-avisos').addEventListener('click', e => {
        const k = D.conciertoActual(); if (!k) return;
        if (e.target.closest('.k-agrupar')) { const antes = D.items(k, 'canciones'); k.canciones = D.agrupar(k); deshacer = { id: k.id, antes, despues: k.canciones.slice() }; D.guardarConciertos(); }
        else if (e.target.closest('.k-deshacer') && deshacer) { k.canciones = deshacer.antes; deshacer = null; D.guardarConciertos(); }
      });
      D.bolo.enlazar(caja);
      function pintarRepertorio() {
        const k = D.conciertoActual(); if (!k) return;
        const q = caja.querySelector('.k-buscar').value.trim().toLowerCase();
        const l = D.lista('titulo').filter(c => !q || (c.titulo + ' ' + c.artista).toLowerCase().includes(q));
        caja.querySelector('.k-repertorio').innerHTML = l.length ? l.map(c => {
          const n = D.plano(k).includes(c.id);
          return `<li><button type="button" class="poner" data-id="${esc(c.id)}"><span class="t" translate="no">${esc(c.titulo)}</span><span class="a" translate="no">${esc(c.artista)}</span>${n ? '<span class="ya">✓</span>' : ''}<span class="mas" aria-hidden="true">＋</span></button></li>`;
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
          if (r.cancelado) return;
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
      const limpiar = D.limpiar;
      // cambia la lista entera (canciones, bises y reservas seguidos) y guarda
      function mover(k, desde, hasta) {
        const l = D.plano(k);
        if (hasta < 0 || hasta >= l.length) return;
        const [x] = l.splice(desde, 1);
        if (hasta != null) l.splice(hasta, 0, x);
        D.ponerPlano(k, l); D.guardarConciertos();
      }
      caja.querySelector('.k-pausas').addEventListener('click', e => {
        const b = e.target.closest('[data-p]'), k = D.conciertoActual(); if (!b || !k) return;
        const id = 'p:' + D.id(), t = b.dataset.p;
        k.pausas = k.pausas || {};
        k.pausas[id] = { texto: t && window.I18N ? I18N.t(t) : t, seg: (Number(b.dataset.min) || 0) * 60 };
        k.canciones.push(id); D.guardarConciertos();
        if (!t) { const i = ol.querySelector(`[data-id="${id}"] .p-texto`); if (i) i.focus(); }
      });
      ol.addEventListener('change', e => {
        const li = e.target.closest('li.pausa'), p = li && D.pausa(D.conciertoActual(), li.dataset.id); if (!p) return;
        p.texto = li.querySelector('.p-texto').value.trim();
        p.seg = Math.max(0, Math.min(180, parseFloat(li.querySelector('.p-min input').value) || 0)) * 60;
        // sin repintar en mitad del toque: el clic que ha quitado el foco se perdería
        setTimeout(() => D.guardarConciertos(), 0);
      });
      ol.addEventListener('click', e => {
        const li = e.target.closest('li'), k = D.conciertoActual(); if (!li || !k) return;
        const i = Number(li.dataset.i);
        if (e.target.closest('.quitar')) mover(k, i, null);
        else if (e.target.closest('.sube')) mover(k, i, i - 1);
        else if (e.target.closest('.baja')) mover(k, i, i + 1);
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
        if (k && hasta !== arr.desde) mover(k, arr.desde, hasta);
        arr = null;
      };
      ol.addEventListener('pointerup', soltar); ol.addEventListener('pointercancel', soltar);

      caja.querySelector('.salir').addEventListener('click', () => {
        const k = D.conciertoActual(); if (k) D.salirAEscena(k);
      });
      caja.querySelector('.completa-k').addEventListener('click', () => { const k = D.conciertoActual(); if (k) { limpiar(k); D.completa.mandar({ concierto: k }); } });
      caja.querySelector('.graba-k').addEventListener('click', () => D.videos.ensayos());
      caja.querySelector('.hoy-k').addEventListener('click', () => { const k = D.conciertoActual(); if (k) { limpiar(k); D.ensayo.hoy(k); } });
      caja.querySelector('.listo-k').addEventListener('click', () => {
        const k = D.conciertoActual(); if (!k) return;
        limpiar(k);
        if (!D.soloCanciones(k.canciones.concat(k.bises)).length) { M.aviso('Añade canciones al concierto'); return; }
        D.todoListo(k);
      });
      caja.querySelector('.enviar').addEventListener('click', () => {
        const k = D.conciertoActual(); if (!k) return;
        limpiar(k);
        D.compartir(D.exportar(k), 'directo-' + (k.nombre || 'concierto').toLowerCase().replace(/[^a-z0-9áéíóúñü]+/gi, '-').replace(/^-|-$/g, '') + '.json');
      });
      caja.querySelector('.imprimir-k').addEventListener('click', () => {
        const k = D.conciertoActual(); if (!k) return;
        limpiar(k);
        if (!D.soloCanciones(k.canciones.concat(k.bises)).length) { M.aviso('Añade canciones al concierto'); return; }
        D.hojas.lista(k);
      });
      caja.querySelector('.rider-k').addEventListener('click', () => { const k = D.conciertoActual(); if (k) D.rider(k); });
      caja.querySelectorAll('.sgae-k').forEach(b => b.addEventListener('click', () => {
        const k = D.conciertoActual(); if (!k) return;
        limpiar(k);
        if (!D.soloCanciones(k.canciones.concat(k.bises)).length) { M.aviso('Añade canciones al concierto'); return; }
        D.hojas.sgae(k);
      }));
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
        const n = Object.assign(JSON.parse(JSON.stringify(k)), { id: D.id(), nombre: (k.nombre || '') + ' (2)' });
        ['versiones', 'linaje', 'cambiada'].forEach(f => delete n[f]);      // es otro concierto: no se mezcla con el de partida
        if (n.privado) delete n.privado.listo;         // el repaso de «¿Todo listo?» empieza de cero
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
