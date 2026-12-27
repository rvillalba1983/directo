/*
 * listo.js — Directo: «¿Todo listo?», repaso antes de salir (nivel 3). Lo abre conciertos.js.
 *
 * D.todoListo(k)   canciones sin letra, tempo o duración; sin conexión, pantalla, batería, pedal y sonido (comprobar.js de
 *     musica-comun); y casillas a mano, con el material de la ficha del bolo. Lo marcado va en k.privado.listo: no se comparte.
 */
(function () {
  'use strict';
  const M = window.Musica, D = window.Directo, esc = D.esc;
  const MANO = ['Modo avión (con Bluetooth si usas pedal)', 'Notificaciones en silencio', 'Cargador a mano', 'Instrumento afinado'];
  const BATERIA = 50;
  const ritmosDe = D.ritmosDe = c => [c.ritmo, ...(c.mapa || []).map(p => p.ritmo)].filter(Boolean);      // también los de cada parte del mapa
  let repintar = null;
  M.on('canciones', () => { if (repintar) repintar(); });

  D.todoListo = function (k) {
    const P = window.PanelKit;
    const ap = { red: null, pantalla: null, bateria: undefined, bases: null, ritmos: null };       // null: comprobando
    P.abrir({ hash: '#todo-listo', titulo: window.I18N ? I18N.t('¿Todo listo?') : '¿Todo listo?', pintar(caja) {
      caja.className = 'tl';
      caja.innerHTML = `
        <p class="tl-total" role="status"></p>
        <h3>Canciones</h3><ul class="tl-can"></ul>
        <h3>Este aparato</h3><ul class="tl-ap"></ul>
        <ul><li class="tl-pedal"><i></i><div><b>Pedal</b><span>Si usas pedal, písalo ahora.</span></div></li>
          <li class="neutro"><i></i><div><b>Sonido</b></div><button type="button" class="pk-b tl-clic">Probar el clic</button></li></ul>
        <h3>Antes de salir</h3><div class="tl-mano"></div>
        <div class="pk-acciones"><button type="button" class="pk-b pk-fuerte tl-salir">Salir a escena</button>
          <button type="button" class="pk-b tl-otra">Mirar otra vez</button></div>`;
      const $ = s => caja.querySelector(s);
      const hechas = () => ((k.privado || {}).listo) || {};
      const mano = () => MANO.concat(String(k.material || '').split('\n').map(x => x.trim()).filter(Boolean));
      const fila = (ok, titulo, detalle) => `<li class="${ok == null ? 'neutro' : ok ? 'bien' : 'mal'}"><i></i><div><b>${titulo}</b>${detalle || ''}</div></li>`;

      function pintar() {
        if (!caja.isConnected) { repintar = null; return; }
        const ids = [...new Set(D.soloCanciones(['canciones', 'bises', 'reservas'].flatMap(g => D.items(k, g))))];
        const cs = ids.map(id => D.ver(D.canciones.get(id)));
        const faltas = [['Letra o acordes', c => c.cifrado || D.conHojas(c)], ['Tempo', c => c.bpm], ['Duración', c => c.duracion]].map(([t, f]) => [t, cs.filter(c => !f(c))]);
        $('.tl-can').innerHTML = faltas.map(([t, l]) => fila(!l.length, t, l.length
          ? `<span>Falta en:</span><span class="tl-faltan">${l.map(c => `<button type="button" data-id="${esc(c.id)}" translate="no">${esc(c.titulo)}</button>`).join('')}</span>` : '')).join('');
        if (ap.bases) {        // bases que se lanzan en escena: que su audio siga en el aparato
          const l = cs.filter(c => c.practica && c.base), falta = l.filter(c => !ap.bases.has(c.practica));
          if (l.length) $('.tl-can').insertAdjacentHTML('beforeend', fila(!falta.length, 'Base', falta.length
            ? `<span>Falta en:</span><span class="tl-faltan">${falta.map(c => `<button type="button" data-id="${esc(c.id)}" translate="no">${esc(c.titulo)}</button>`).join('')}</span>` : ''));
        }
        if (ap.ritmos) {       // sonidos del compás de cada canción, guardados para tocar sin conexión
          const l = cs.filter(c => ritmosDe(c).length), falta = l.filter(c => ritmosDe(c).some(r => !ap.ritmos[r.web]));
          if (l.length) $('.tl-can').insertAdjacentHTML('beforeend', fila(!falta.length, 'Compás para el escenario', falta.length
            ? '<span>Aún falta algo por guardar. Abre la app con internet y mira otra vez.</span>' : ''));
        }
        const b = ap.bateria, malB = b && !b.cargando && b.nivel < BATERIA;
        const espera = '<span>Comprobando…</span>';
        $('.tl-ap').innerHTML = fila(ap.red, 'Funciona sin conexión', ap.red == null ? espera : ap.red ? '' : '<span>Aún falta algo por guardar. Abre la app con internet y mira otra vez.</span>')
          + fila(ap.pantalla, 'La pantalla no se apaga', ap.pantalla == null ? espera : ap.pantalla ? '' : '<span>Este aparato no lo permite: quita el bloqueo automático en sus ajustes.</span>')
          + (b ? fila(!malB, 'Batería', `<span translate="no">${b.nivel} %${b.cargando ? ' ⚡' : ''}</span>`) : '');
        const h = hechas(), l = mano();
        $('.tl-mano').innerHTML = l.map((t, i) => `<label><input type="checkbox" data-t="${esc(t)}" ${h[t] ? 'checked' : ''}><span ${i >= MANO.length ? 'translate="no"' : ''}>${esc(t)}</span></label>`).join('');
        total();
      }
      function total() {
        const h = hechas(), n = caja.querySelectorAll('.tl-can .mal, .tl-ap .mal').length + mano().filter(t => !h[t]).length;
        const mirando = ap.red == null || ap.pantalla == null;
        const t = $('.tl-total');
        t.textContent = n ? `Por mirar: ${n}` : mirando ? 'Comprobando…' : 'Todo listo';
        t.classList.toggle('bien', !n && !mirando);
      }
      async function mirar() {
        ap.red = ap.pantalla = null; pintar();
        const C = window.Comprobar;
        await Promise.all([
          C.sinConexion(window.Nylon ? Nylon.archivos : []).then(x => { ap.red = x; pintar(); }),
          D.audiosPractica().then(l => { ap.bases = new Set(l.map(a => a.id)); pintar(); }),
          Promise.all(Compases.WEBS.map(async ([w]) => {
            const c = D.soloCanciones(['canciones', 'bises', 'reservas'].flatMap(g => D.items(k, g))).flatMap(id => ritmosDe(D.canciones.get(id))).find(r => r.web === w);
            if (!c) return [w, true];
            await Compases.preparar(c).catch(() => {});
            return [w, await Compases.guardado(w).catch(() => false)];
          })).then(l => { ap.ritmos = Object.fromEntries(l); pintar(); }),
          C.pantalla().then(x => { ap.pantalla = x; pintar(); }),
          C.bateria().then(x => { ap.bateria = x; pintar(); })
        ]);
      }
      repintar = pintar;
      // el pedal: escena.js avisa de cada pisada mientras esto está abierto
      D.pruebaPedal = (codigo, accion) => {
        if (!caja.isConnected) { D.pruebaPedal = null; return false; }
        if (!accion && !/^MIDI/.test(codigo)) return false;
        const li = $('.tl-pedal');
        li.className = 'tl-pedal ' + (accion ? 'bien' : 'mal');
        li.querySelector('span').innerHTML = `<span translate="no">${esc(codigo)}</span> → <span>${accion || 'Esta tecla aún no hace nada.'}</span>`;
        return true;
      };
      $('.tl-can').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) D.abrirCancion(b.dataset.id); });
      $('.tl-mano').addEventListener('change', e => {
        const t = e.target.dataset.t; if (!t) return;
        const l = Object.assign({}, hechas()); if (e.target.checked) l[t] = 1; else delete l[t];
        k.privado = Object.assign({}, k.privado, { listo: l });
        D.guardarConciertos(); total();
      });
      $('.tl-clic').onclick = () => D.escena.probarClic();
      $('.tl-otra').onclick = mirar;
      $('.tl-salir').onclick = () => { P.cerrar(); D.salirAEscena(k); };
      mirar();
    } });
  };
})();
