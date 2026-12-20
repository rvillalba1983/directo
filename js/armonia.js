/*
 * armonia.js — Directo: armonía rápida (nivel 3). Transportar un cifrado, calcular la cejilla,
 * escalas con los acordes de su tonalidad y oír cualquier acorde o progresión.
 */
(function () {
  'use strict';
  const M = window.Musica, D = window.Directo, A = window.Acordes;
  const esc = D.esc;
  const ICONO = '<svg viewBox="0 0 24 24"><path d="M4 5h16M4 9.5h16M4 14h16M4 18.5h16"/><circle cx="9" cy="14" r="2.2"/><circle cx="15" cy="9.5" r="2.2"/></svg>';
  const ESCALAS = [
    ['mayor', 'Mayor', [0, 2, 4, 5, 7, 9, 11]],
    ['menor', 'Menor natural', [0, 2, 3, 5, 7, 8, 10]],
    ['armonica', 'Menor armónica', [0, 2, 3, 5, 7, 8, 11]],
    ['melodica', 'Menor melódica', [0, 2, 3, 5, 7, 9, 11]],
    ['flamenco', 'Modo flamenco (frigio mayor)', [0, 1, 4, 5, 7, 8, 10]],
    ['frigia', 'Frigia', [0, 1, 3, 5, 7, 8, 10]],
    ['dorica', 'Dórica', [0, 2, 3, 5, 7, 9, 10]],
    ['mixolidia', 'Mixolidia', [0, 2, 4, 5, 7, 9, 10]],
    ['lidia', 'Lidia', [0, 2, 4, 6, 7, 9, 11]],
    ['locria', 'Locria', [0, 1, 3, 5, 6, 8, 10]],
    ['pentamayor', 'Pentatónica mayor', [0, 2, 4, 7, 9]],
    ['pentamenor', 'Pentatónica menor', [0, 3, 5, 7, 10]],
    ['blues', 'Blues', [0, 3, 5, 6, 7, 10]]
  ];
  const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const FACILES_MAY = [0, 2, 4, 7, 9], FACILES_MEN = [9, 4, 2];   // Do Re Mi Sol La · Lam Mim Rem
  const opcionesNota = () => Array.from({ length: 12 }, (_, i) => `<option value="${i}" translate="no">${A.nombreNota(i)}</option>`).join('');

  // acordes de tríada de cada grado (y la séptima)
  function grados(tonica, iv, flamenco) {
    if (iv.length !== 7) return [];
    const menorTon = iv[2] === 3;
    const bm = A.bemolDe(tonica, menorTon || flamenco);
    return iv.map((x, g) => {
      const t = iv[(g + 2) % 7] - x + (g + 2 >= 7 ? 12 : 0), q = iv[(g + 4) % 7] - x + (g + 4 >= 7 ? 12 : 0);
      const s = iv[(g + 6) % 7] - x + (g + 6 >= 7 ? 12 : 0);
      let tipo = t === 4 && q === 7 ? '' : t === 3 && q === 7 ? 'm' : t === 3 && q === 6 ? 'dim' : t === 4 && q === 8 ? 'aug' : '';
      if (flamenco && g === 0) tipo = '';                    // en el modo flamenco el I es mayor (Mi en el «por arriba»)
      let rom = ROMANOS[g];
      if (tipo === 'm' || tipo === 'dim') rom = rom.toLowerCase();
      rom += tipo === 'dim' ? '°' : tipo === 'aug' ? '+' : '';
      const sep = tipo === 'dim' ? (s === 9 ? 'dim7' : 'm7b5') : tipo === 'aug' ? 'aug' : (tipo === 'm' ? 'm' : '') + (s === 11 ? (tipo === 'm' ? 'maj7' : 'maj7') : '7');
      const raiz = (tonica + x) % 12;
      const a = { raiz, bemol: bm, calidad: tipo, bajo: null };
      return { rom, nombre: A.escribir(a, 0, bm), con7: A.escribir({ raiz, calidad: sep, bajo: null }, 0, bm) };
    });
  }

  M.registrar({
    id: 'armonia', titulo: 'Armonía rápida', icono: ICONO,
    resumen: 'Transporta un cifrado, encuentra la cejilla, mira las escalas con sus acordes y oye cualquier acorde.',
    crear(caja) {
      caja.innerHTML = `
        <div class="a-cancion">
          <label>Canción del repertorio <select class="a-elegir"></select></label>
          <button type="button" class="boton a-guardar" hidden>Guardar este tono en la canción</button>
          <p class="nota">Elige una de tus canciones y sus acordes pasan a Transportar, Cejilla, Escalas y Oír acordes.</p>
        </div>
        <div class="rejilla-a">
          <section class="tarjeta transportar">
            <h3>Transportar</h3>
            <p class="nota">Pega la letra con acordes (o solo los acordes) y súbela o bájala.</p>
            <textarea rows="6" class="t-entrada" spellcheck="false" placeholder="Am   G   F   E"></textarea>
            <div class="trans">
              <button type="button" class="paso t-menos" aria-label="Bajar un semitono">−</button>
              <output class="t-semi" translate="no">0</output>
              <button type="button" class="paso t-mas" aria-label="Subir un semitono">＋</button>
              <span class="t-tono"></span>
            </div>
            <pre class="t-salida cifrado" translate="no"></pre>
            <div class="fila-botones">
              <button type="button" class="boton t-copiar">Copiar</button>
              <button type="button" class="boton t-guardar">Guardar como canción</button>
            </div>
          </section>

          <section class="tarjeta cejilla">
            <h3>Cejilla</h3>
            <p class="nota">¿En qué tono suena la canción? Aquí ves con qué cejilla puedes tocarla con formas fáciles.</p>
            <div class="fila"><select class="c-nota" aria-label="Tono">${opcionesNota()}</select>
              <select class="c-modo" aria-label="Mayor o menor"><option value="0">mayor</option><option value="1">menor</option></select></div>
            <table class="c-tabla"><thead><tr><th>Cejilla</th><th>Formas de</th></tr></thead><tbody></tbody></table>
          </section>

          <section class="tarjeta escalas">
            <h3>Escalas y acordes de la tonalidad</h3>
            <div class="fila"><select class="e-nota" aria-label="Nota">${opcionesNota()}</select>
              <select class="e-tipo" aria-label="Escala">${ESCALAS.map(e => `<option value="${e[0]}">${e[1]}</option>`).join('')}</select></div>
            <div class="e-notas fichas" translate="no"></div>
            <button type="button" class="boton e-tocar">Tocar la escala</button>
            <div class="e-grados"></div>
          </section>

          <section class="tarjeta oir">
            <h3>Oír acordes</h3>
            <p class="nota">Escribe acordes separados por espacios (C, Am7, Sol, Mim, F#m7b5…) y tócalos o oye la progresión.</p>
            <input class="o-entrada" spellcheck="false" autocomplete="off" placeholder="Am G F E">
            <div class="o-fichas fichas" translate="no"></div>
            <div class="fila"><label class="fila">Tempo <input type="number" class="o-bpm" min="40" max="240" value="90" inputmode="numeric"></label>
              <button type="button" class="boton o-tocar">Tocar la progresión</button></div>
          </section>
        </div>`;
      const $ = s => caja.querySelector(s);
      const tocarAc = b => { const x = b.closest('[data-ac]'); if (x) { A.tocar(x.dataset.ac); x.classList.remove('suena'); void x.offsetWidth; x.classList.add('suena'); } };
      caja.addEventListener('click', e => { if (e.target.closest('[data-ac]')) tocarAc(e.target); });

      // --- transportar
      let n = 0;
      function transp() {
        $('.t-semi').textContent = (n > 0 ? '+' : '') + n;
        const txt = $('.t-entrada').value;
        $('.t-salida').innerHTML = A.html(txt, n);
        const a = A.acordesDe(txt)[0];
        $('.t-tono').innerHTML = a && n ? `<span>De</span> ${A.tono(a.raiz, A.esMenor(a.calidad))} <span>a</span> ${A.tono(a.raiz, A.esMenor(a.calidad), n)}` : '';
      }
      $('.t-entrada').addEventListener('input', transp);
      // ?acordes=Am G F E (desde Aprende, «Llévalo al resto del kit»): llegan puestos en el transportador
      const pedido = window.Enlaces && Enlaces.recibir ? Enlaces.recibir('acordes') : null;
      if (pedido) { $('.t-entrada').value = pedido.slice(0, 2000); transp(); }
      $('.t-menos').onclick = () => { n = n <= -11 ? 0 : n - 1; transp(); };
      $('.t-mas').onclick = () => { n = n >= 11 ? 0 : n + 1; transp(); };
      $('.t-copiar').onclick = async () => {
        try { await navigator.clipboard.writeText(A.transportarTexto($('.t-entrada').value, n)); M.aviso('Copiado'); }
        catch (e) { M.aviso('No se pudo copiar'); }
      };
      $('.t-guardar').onclick = () => {
        const txt = A.transportarTexto($('.t-entrada').value, n);
        if (!txt.trim()) return;
        const a = A.acordesDe(txt)[0];
        const c = D.nueva({ cifrado: txt, titulo: '', tonica: a ? a.raiz : null, menor: a ? A.esMenor(a.calidad) : false });
        D.abrirCancion && (D.canciones.set(c.id, c), D.abrirCancion(c.id));
      };

      // --- cejilla
      function cejilla() {
        const pc = Number($('.c-nota').value), menor = $('.c-modo').value === '1';
        const faciles = menor ? FACILES_MEN : FACILES_MAY;
        $('.c-tabla tbody').innerHTML = Array.from({ length: 10 }, (_, k) => {
          const f = (pc - k + 120) % 12, facil = faciles.indexOf(f) >= 0;
          return `<tr class="${facil ? 'facil' : ''}"><td translate="no">${k}</td><td>${A.tono(f, menor)}${facil ? ' <span class="ok">fácil</span>' : ''}</td></tr>`;
        }).join('');
      }
      $('.c-nota').addEventListener('change', cejilla); $('.c-modo').addEventListener('change', cejilla);

      // --- escalas
      function escalas() {
        const pc = Number($('.e-nota').value), tipo = ESCALAS.find(e => e[0] === $('.e-tipo').value);
        const iv = tipo[2], fl = tipo[0] === 'flamenco';
        const bm = A.bemolDe(pc, iv[2] === 3 || fl || tipo[0] === 'frigia' || tipo[0] === 'locria');
        $('.e-notas').innerHTML = iv.map(x => `<span class="ficha">${A.nombreNota(pc + x, bm)}</span>`).join('');
        // modo flamenco: los acordes salen de la frigia con el I mayor (Mi – Fa – Sol – Lam…: la tercera cambia)
        const g = grados(pc, fl ? ESCALAS.find(e => e[0] === 'frigia')[2] : iv, fl);
        $('.e-grados').innerHTML = g.length ? `<p class="etiqueta">Acordes de cada grado (toca para oírlos)</p>
          <div class="grados">${g.map(x => `<button type="button" class="grado" data-ac="${x.nombre}"><small translate="no">${x.rom}</small><b translate="no">${x.nombre}</b><span translate="no">${x.con7}</span></button>`).join('')}</div>
          ${fl ? `<p class="nota">Cadencia andaluza: <button type="button" class="enlace e-andaluza" translate="no">${[g[3], g[2], g[1], g[0]].map(x => x.nombre).join(' – ')}</button></p>` : ''}` : '';
        const and = $('.e-andaluza');
        if (and) and.onclick = () => progresion([g[3], g[2], g[1], g[0]].map(x => x.nombre), 80);
      }
      $('.e-nota').addEventListener('change', escalas); $('.e-tipo').addEventListener('change', escalas);
      $('.e-tocar').onclick = () => {
        const pc = Number($('.e-nota').value), iv = ESCALAS.find(e => e[0] === $('.e-tipo').value)[2];
        const ctx = M.ctx(), t0 = ctx.currentTime + 0.05, base = 57 + ((pc - 9 + 12) % 12);
        iv.concat([12]).forEach((x, i) => window.Nylon
          ? Nylon.pulsar(base + x, { t: t0 + i * 0.32, vol: 0.5, dur: 1.4 })
          : Sintes.pulsar(M.notas.frec(base + x, 440), { t: t0 + i * 0.32, vol: 0.45, dur: 1.4 }));
      };

      // --- oír acordes
      function fichas() {
        const ts = $('.o-entrada').value.split(/[\s,|]+/).filter(Boolean);
        $('.o-fichas').innerHTML = ts.map(t => A.leer(t) ? `<button type="button" class="ficha ac-b" data-ac="${esc(t)}">${esc(t)}</button>` : `<span class="ficha mala">${esc(t)}</span>`).join('');
      }
      $('.o-entrada').addEventListener('input', fichas);
      function progresion(lista, bpm) {
        const ctx = M.ctx(), t0 = ctx.currentTime + 0.08, comp = 2 * 60 / bpm;
        lista.forEach((t, i) => { A.tocar(t, { t: t0 + i * comp }); A.tocar(t, { t: t0 + i * comp + comp / 2, vol: 0.22 }); });
      }
      $('.o-tocar').onclick = () => {
        const l = $('.o-entrada').value.split(/[\s,|]+/).filter(t => A.leer(t));
        if (!l.length) { M.aviso('Escribe algún acorde'); return; }
        progresion(l, Math.max(40, Math.min(240, Number($('.o-bpm').value) || 90)));
      };

      // --- canción del repertorio (Lito, 20-dic): sus acordes rellenan las cuatro tarjetas
      let elegida = null;
      function opcionesCanciones() {
        const l = D.lista('titulo').filter(c => c.cifrado || c.tonica != null);
        const sel = $('.a-elegir'), v = elegida ? elegida.id : '';
        sel.innerHTML = `<option value="">${esc(trA('Ninguna: escribo yo los acordes'))}</option>` +
          l.map(c => `<option value="${c.id}" translate="no">${esc(c.titulo || '—')}${c.artista ? ' · ' + esc(c.artista) : ''}</option>`).join('');
        sel.value = l.some(c => c.id === v) ? v : '';
        if (!sel.value) elegida = null;
        $('.a-cancion').hidden = !l.length;
        pintarGuardar();
      }
      function pintarGuardar() { $('.a-guardar').hidden = !elegida || (elegida.semitonos || 0) === n; }
      function usarCancion(c) {
        elegida = c || null;
        if (!c) { pintarGuardar(); return; }
        n = c.semitonos || 0;
        $('.t-entrada').value = c.cifrado || '';
        transp();
        rellenar();
        if (c.bpm) $('.o-bpm').value = c.bpm;
      }
      // cejilla, escalas y oír acordes en el tono en que suena ahora (cambia con ＋/− de Transportar)
      function rellenar() {
        const c = elegida; if (!c) return;
        const ac = A.acordesDe(c.cifrado || '');
        const ton = c.tonica != null ? c.tonica : ac[0] ? ac[0].raiz : null;
        const menor = c.tonica != null ? !!c.menor : ac[0] ? A.esMenor(ac[0].calidad) : false;
        if (ton != null) {
          const suena = (ton + n + 120) % 12;
          $('.c-nota').value = String(suena); $('.c-modo').value = menor ? '1' : '0';
          $('.e-nota').value = String(suena); $('.e-tipo').value = menor ? 'menor' : 'mayor';
          cejilla(); escalas();
        }
        const bm = ton != null ? A.bemolDe(ton + n, menor) : undefined;
        const nombres = [];
        ac.forEach(a => { const t = A.escribir(a, n, bm); if (nombres.indexOf(t) < 0) nombres.push(t); });
        if (nombres.length) { $('.o-entrada').value = nombres.slice(0, 16).join(' '); fichas(); }
        pintarGuardar();
      }
      const trA = t => (window.I18N ? I18N.t(t) : t);
      $('.a-elegir').addEventListener('change', e => usarCancion(D.canciones.get(e.target.value)));
      $('.a-guardar').onclick = () => {
        if (!elegida) return;
        elegida.semitonos = n; D.guardar(elegida);
        M.aviso('Tono guardado en la canción'); pintarGuardar();
      };
      [$('.t-menos'), $('.t-mas')].forEach(b => b.addEventListener('click', () => { rellenar(); pintarGuardar(); }));
      M.on('canciones', opcionesCanciones);
      D.listo.then(opcionesCanciones);

      // valores de partida: La menor (cejilla), Mi flamenco (escalas)
      $('.c-nota').value = '9'; $('.c-modo').value = '1';
      $('.e-nota').value = '4'; $('.e-tipo').value = 'flamenco';
      $('.o-entrada').value = 'Am G F E';
      cejilla(); escalas(); fichas(); transp();
      M.on('notacion', () => { cejilla(); escalas(); transp(); });
    }
  });
})();
