/*
 * repertorio.js — Directo: tus canciones sin límite (nivel 3). Cada una con su tono, tempo, compás, cejilla,
 * duración, notas para el escenario, partituras o fotos y el cifrado (acordes encima de la letra o ChordPro). Se guarda sola.
 */
(function () {
  'use strict';
  const M = window.Musica, D = window.Directo, A = window.Acordes;
  const esc = D.esc;
  const ICONO = '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>';
  const COMPASES = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '9/8', '12/8'];

  const EJEMPLOS = [
    { titulo: 'La Tarara', artista: 'Popular', tonica: 9, menor: true, bpm: 112, compas: '3/4', capo: 0, duracion: 150,
      notas: 'Empieza la guitarra sola: 2 compases.',
      cifrado: 'Intro:\nAm   E7   Am\n\nEstrofa:\n[Am]Tiene la Tarara un [E7]vestido blanco\n[E7]que solo se pone en el [Am]Jueves Santo\n\nEstribillo:\n[Am]La Tarara sí, la [G]Tarara no\n[F]la Tarara niña que la [E7]bailo yo' },
    { titulo: 'Cielito lindo', artista: 'Popular', tonica: 7, menor: false, bpm: 132, compas: '3/4', capo: 2, formas: true, duracion: 180,
      notas: 'Cejilla 2. Final con calderón.',
      cifrado: '{c: Estribillo dos veces al final}\n\nEstribillo:\nG                 D7\nAy, ay, ay, ay, canta y no llores\n                          G\nporque cantando se alegran\nG7       C   D7          G\ncielito lindo, los corazones' }
  ];

  M.registrar({
    id: 'repertorio', titulo: 'Repertorio', icono: ICONO,
    resumen: 'Todas tus canciones, sin límite: tono, tempo, compás, cejilla, duración, notas y la letra con acordes.',
    crear(caja) {
      caja.innerHTML = `
        <div class="barra">
          <button type="button" class="boton primario nueva"><span aria-hidden="true">＋</span> Nueva canción</button>
          <label class="boton"><input type="file" class="importar" accept=".json,.cho,.chopro,.chordpro,.pro,.crd,.txt,application/json,text/plain" multiple hidden>Importar</label>
          <button type="button" class="boton copia">Copia de seguridad</button>
        </div>
        <div class="filtro">
          <input type="search" class="buscar" placeholder="Buscar por título, artista o letra" aria-label="Buscar canciones">
          <select class="orden" aria-label="Ordenar">
            <option value="titulo">Por título</option><option value="artista">Por artista</option><option value="reciente">Las últimas</option>
          </select>
          <select class="ritmo" aria-label="Filtrar por tempo">
            <option value="">Cualquier tempo</option><option value="l">Lentas (hasta 80)</option><option value="m">Medias (81 a 120)</option><option value="r">Rápidas (más de 120)</option>
          </select>
          <select class="como-va" aria-label="Filtrar por cómo va">
            <option value="">Todas, vayan como vayan</option>${D.ensayo.ESTADOS.map(([id, t]) => `<option value="${id}">${t}</option>`).join('')}<option value="pend">Con algo pendiente</option>
          </select>
        </div>
        <div class="etis" role="group" aria-label="Filtrar por etiqueta" hidden></div>
        <button type="button" class="boton todas-mas" hidden>Añadir estas al concierto</button>
        <p class="nota cuenta"></p>
        <ul class="canciones"></ul>
        <div class="vacio" hidden>
          <p>Aún no hay canciones. Crea la primera, importa tus archivos ChordPro o de texto, o carga dos de ejemplo para ver cómo queda.</p>
          <button type="button" class="enlace ejemplos">Cargar dos canciones de ejemplo</button>
        </div>
        <p class="nota">Importar acepta copias de Directo (.json) y cifrados ChordPro (.cho, .chopro, .pro) o de texto (.txt), varios a la vez.</p>`;
      const ul = caja.querySelector('.canciones'), buscar = caja.querySelector('.buscar'), orden = caja.querySelector('.orden'),
        ritmo = caja.querySelector('.ritmo'), va = caja.querySelector('.como-va'), etis = caja.querySelector('.etis'), todasMas = caja.querySelector('.todas-mas');
      let puestas = new Set(), sinUsar = false, vistas = [];       // etiquetas elegidas (todas a la vez) y «No están en el concierto»
      orden.value = M.ajustes.get('orden', 'titulo');

      function pintar() {
        const q = buscar.value.trim().toLowerCase();
        const todas = D.lista(orden.value);
        const actual = D.conciertoActual && D.conciertoActual();
        const hay = D.etiquetas(), claves = new Set(hay.map(D.claveEtiqueta));
        puestas = new Set([...puestas].filter(x => claves.has(x)));
        if (!actual) sinUsar = false;
        const usadas = new Set(sinUsar ? D.plano(actual) : []);
        const tempo = b => (!b ? '' : b <= 80 ? 'l' : b <= 120 ? 'm' : 'r');
        const filtra = !!(q || ritmo.value || va.value || puestas.size || sinUsar);
        const l = !filtra ? todas : todas.filter(c => {
          const suyas = D.etiquetas(c), cl = suyas.map(D.claveEtiqueta);
          return (!q || (c.titulo + ' ' + c.artista + ' ' + suyas.join(' ') + ' ' + c.cifrado).toLowerCase().includes(q)) &&
            (!ritmo.value || tempo(c.bpm) === ritmo.value) &&
            (!va.value || (va.value === 'pend' ? D.ensayo.pendientes(c).length > 0 : c.estado === va.value)) && [...puestas].every(x => cl.includes(x)) && !usadas.has(c.id);
        });
        vistas = l.map(c => c.id);
        const foco = etis.contains(document.activeElement) ? document.activeElement.dataset.e : null;
        etis.hidden = !todas.length || !(hay.length || actual);
        etis.innerHTML = (actual ? `<button type="button" class="eti" data-e="" aria-pressed="${sinUsar}">No están en el concierto</button>` : '') +
          hay.map(e => `<button type="button" class="eti" data-e="${esc(D.claveEtiqueta(e))}" aria-pressed="${puestas.has(D.claveEtiqueta(e))}" translate="no">${esc(e)}</button>`).join('');
        if (foco != null) { const b = [...etis.children].find(x => x.dataset.e === foco); if (b) b.focus(); }
        todasMas.hidden = !(actual && filtra && l.length > 1);
        caja.querySelector('.vacio').hidden = todas.length > 0;
        caja.querySelector('.cuenta').textContent = todas.length ? (filtra ? `${l.length} de ${todas.length} canciones` : (todas.length === 1 ? '1 canción' : `${todas.length} canciones`)) : '';
        ul.innerHTML = l.map(D.ver).map(c => `
          <li data-id="${esc(c.id)}">
            <button type="button" class="ir">
              <span class="t" translate="no">${esc(c.titulo || '—')}</span>
              <span class="a" translate="no">${esc(c.artista)}</span>
              <span class="meta">${D.ensayo.chips(c)}${D.etiquetas(c).map(e => `<span class="chip eti-c" translate="no">${esc(e)}</span>`).join('')}${D.conHojas(c) ? '<span class="chip">Partitura</span>' : ''}${c.tonica != null ? `<span class="chip">${A.tono(c.tonica, c.menor, c.semitonos)}</span>` : ''}${c.bpm ? `<span class="chip" translate="no">${esc(c.bpm)} BPM</span>` : ''}${c.capo ? `<span class="chip"><span>Cejilla</span> ${esc(c.capo)}</span>` : ''}${c.duracion ? `<span class="chip" translate="no">${D.mmss(c.duracion)}</span>` : ''}</span>
            </button>
            ${actual ? `<button type="button" class="mas" title="Añadir al concierto" aria-label="Añadir al concierto">＋</button>` : ''}
          </li>`).join('');
      }
      M.on('canciones', pintar); M.on('conciertos', pintar); M.on('notacion', pintar);
      buscar.addEventListener('input', pintar);
      ritmo.addEventListener('change', pintar); va.addEventListener('change', pintar);
      etis.addEventListener('click', e => {
        const b = e.target.closest('.eti'); if (!b) return;
        const x = b.dataset.e;
        if (!x) sinUsar = !sinUsar; else if (puestas.has(x)) puestas.delete(x); else puestas.add(x);
        pintar();
      });
      todasMas.addEventListener('click', () => {
        const k = D.conciertoActual(); if (!k) return;
        const ya = new Set(D.plano(k)), n = vistas.filter(id => !ya.has(id));
        if (!n.length) { M.aviso('Ya están todas en el concierto'); return; }
        k.canciones.push(...n); D.guardarConciertos(); M.aviso(`Añadidas al concierto: ${n.length}`);
      });
      orden.addEventListener('change', () => { M.ajustes.set('orden', orden.value); pintar(); });
      ul.addEventListener('click', e => {
        const li = e.target.closest('li'); if (!li) return;
        if (e.target.closest('.mas')) {
          const k = D.conciertoActual();
          if (k) { k.canciones.push(li.dataset.id); D.guardarConciertos(); M.aviso('Añadida al concierto'); }
          return;
        }
        if (e.target.closest('.ir')) abrir(D.canciones.get(li.dataset.id));
      });
      caja.querySelector('.nueva').addEventListener('click', () => abrir(D.nueva(), true));
      caja.querySelector('.ejemplos').addEventListener('click', () => {
        EJEMPLOS.forEach(e => D.guardar(D.nueva(e)));
      });
      caja.querySelector('.importar').addEventListener('change', async e => {
        const fs = [...e.target.files]; e.target.value = '';
        if (!fs.length) return;
        try {
          const r = await D.importar(fs);
          if (r.cancelado) return;
          M.aviso(`Importadas: ${r.canciones} canciones y ${r.conciertos} conciertos`, 3500);
        } catch (err) { console.error(err); M.aviso('No se pudo leer el archivo.'); }
      });
      caja.querySelector('.copia').addEventListener('click', () => {
        if (!D.canciones.size) { M.aviso('Aún no hay canciones.'); return; }
        if ([...D.canciones.values()].some(D.conHojas)) M.aviso('Las partituras no van en esta copia: guárdalas con la copia de seguridad del pie de la página.', 8000);
        D.compartir(D.exportar(), 'directo-copia-' + new Date().toISOString().slice(0, 10) + '.json');
      });
      D.listo.then(pintar);
    }
  });

  // ---------- ficha de la canción ----------
  let hoja = null;
  function crearHoja() {
    hoja = document.createElement('dialog');
    hoja.className = 'hoja';
    const notas = Array.from({ length: 12 }, (_, i) => `<option value="${i}" translate="no">${A.nombreNota(i)}</option>`).join('');
    hoja.innerHTML = `
      <form method="dialog" class="ficha-c">
        <header class="ficha-cab">
          <h2>Canción</h2>
          <button type="submit" class="boton primario listo">Listo</button>
        </header>
        <div class="campos">
          <label class="ancho">Título<input name="titulo" autocomplete="off" required></label>
          <label class="ancho">Artista o grupo<input name="artista" autocomplete="off"></label>
          <label>Tono<span class="dos"><select name="tonica"><option value="">—</option>${notas}</select>
            <select name="menor"><option value="0">mayor</option><option value="1">menor</option></select></span></label>
          <label>Tempo (BPM)<span class="dos"><input name="bpm" type="number" min="20" max="320" inputmode="numeric">
            <button type="button" class="boton toques" title="Toca al ritmo para sacar el tempo">Toques</button></span></label>
          <label>Compás<select name="compas">${COMPASES.map(c => `<option translate="no">${c}</option>`).join('')}</select></label>
          <div class="ancho ritmo-c"><span class="etiqueta">Compás para el escenario</span>
            <div class="fila"><button type="button" class="boton ritmo-b"></button><button type="button" class="boton ritmo-x">Quitar</button></div>
            <p class="nota">Bulerías, son, rock… con los sonidos de los metrónomos. Suena con el botón «Clic» del escenario.</p></div>
          <label>Cejilla<input name="capo" type="number" min="0" max="12" inputmode="numeric"></label>
          <label>Afinación<select name="afinacion">${D.AFINACIONES.map(a => `<option value="${a[0]}">${a[1]}</option>`).join('')}</select></label>
          <label>Compositor<input name="compositor" autocomplete="off"></label>
          <label>Arreglador<input name="arreglador" autocomplete="off"></label>
          <label>Duración (min:seg)<input name="duracion" placeholder="3:30" inputmode="numeric" autocomplete="off"></label>
        </div>
        <label class="bloque-campo">Notas para el escenario<input name="notas" autocomplete="off" placeholder="Empieza la guitarra sola, final con calderón…"></label>
        <details class="mp-ficha"><summary>Mapa de la canción: partes, tempo y compás</summary><div class="mp-aqui"></div></details>
        <details class="en-ficha"><summary>Ensayo: cómo va y qué queda pendiente</summary><p class="nota">Lo ve toda la banda al compartir la canción.</p><div class="en-aqui"></div></details>
        <details class="mio">
          <summary>Solo para mí</summary>
          <p class="nota">Esto no se envía a la banda, y se queda aunque te manden otra versión de la canción.</p>
          <label class="bloque-campo">Mis notas<input name="mNotas" autocomplete="off"></label>
          <label class="bloque-campo">Mis etiquetas, separadas por comas<input name="mEtis" autocomplete="off" placeholder="Bodas, acústico, para abrir…"></label>
          <div class="etis m-etis" role="group" aria-label="Etiquetas que ya usas"></div>
          <div class="campos">
            <label>Mi cejilla<select name="mCapo"><option value="">Como la banda</option>${Array.from({ length: 13 }, (_, i) => `<option value="${i}" translate="no">${i}</option>`).join('')}</select></label>
            <label>Mi transporte<select name="mSemi"><option value="">Como la banda</option>${Array.from({ length: 23 }, (_, i) => 11 - i).map(i => `<option value="${i}" translate="no">${i > 0 ? '+' : ''}${i}</option>`).join('')}</select></label>
          </div>
          <div class="midi-c" hidden>
            <div class="campos">
              <label>Programa MIDI<input name="mPrograma" type="number" min="1" max="128" inputmode="numeric" placeholder="1–128"></label>
              <label>Canal<input name="mCanal" type="number" min="1" max="16" inputmode="numeric" placeholder="1"></label>
              <label>Banco<input name="mBanco" type="number" min="0" max="16383" inputmode="numeric" placeholder="—"></label>
            </div>
            <p class="nota">Si tu aparato empieza a contar en 0, suma 1 al programa.</p>
          </div>
        </details>
        <div class="trans">
          <span class="etiqueta">Transportar</span>
          <button type="button" class="paso menos" aria-label="Bajar un semitono">−</button>
          <output class="semi" translate="no">0</output>
          <button type="button" class="paso mas" aria-label="Subir un semitono">＋</button>
          <span class="suena"></span>
          <label class="si formas-l"><input type="checkbox" name="formas"> Ver las formas con cejilla</label>
        </div>
        <div class="hojas-c"></div>
        <div class="cifrado-zona">
          <label class="bloque-campo">Letra y acordes
            <textarea name="cifrado" rows="12" spellcheck="false" placeholder="Acordes encima de la letra:
Am          G
Tiene la Tarara…

o entre corchetes: [Am]Tiene la [G]Tarara"></textarea></label>
          <div class="previa-zona">
            <p class="etiqueta">Así se verá (toca un acorde para oírlo)</p>
            <div class="cifrado previa" translate="no"></div>
          </div>
        </div>
        <div class="quien-c">
          <p class="etiqueta">Quién canta</p>
          <p class="nota">Pon el cursor en la frase, o selecciona varias, y toca un nombre.</p>
          <div class="etis"></div>
          <div class="fila"><input class="quien-n" maxlength="30" autocomplete="off" placeholder="Otro nombre" aria-label="Otro nombre"><button type="button" class="boton quien-mas">Poner aquí</button></div>
        </div>
        <div class="ap-lista" hidden>
          <p class="etiqueta">Elige el audio de esta canción</p>
          <label class="boton"><input type="file" class="ap-archivo" accept="audio/*,video/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac" hidden>Elegir un archivo</label>
          <ul class="lista-ap"></ul>
        </div>
        <div class="base-c" hidden>
          <p class="etiqueta">Base</p>
          <label class="si"><input type="checkbox" class="base-si"> Tocar este audio en el escenario</label>
          <div class="base-dentro">
            <p class="nota">Se lanza con el botón «Base» o con el pedal y se para sola al acabar. Al transportar no cambia.</p>
            <div class="base-editor"></div>
          </div>
        </div>
        <footer class="ficha-pie">
          <button type="button" class="boton escena-1">Probar en escena</button>
          <button type="button" class="boton videos-c" hidden>Vídeos del ensayo</button>
          <a class="boton bordon" href="#" target="_blank" rel="noopener">Bordón en Afina</a>
          <button type="button" class="boton metro" aria-haspopup="menu">Practicar con metrónomo</button>
          <button type="button" class="boton enlace-c">Compartir enlace</button>
          <button type="button" class="boton completa-c">Mandar con partitura y base</button>
          <button type="button" class="boton qr-c">Código QR</button>
          <a class="boton por-que" href="#" target="_blank" rel="noopener">¿Por qué suena así?</a>
          <button type="button" class="boton ap-elegir">Vincular audio de Practica</button>
          <a class="boton ap-abrir" href="#" target="_blank" rel="noopener" hidden>Abrir en Practica</a>
          <button type="button" class="boton ap-quitar" hidden>Quitar el audio</button>
          <button type="button" class="boton anterior-c" hidden>Volver a mi versión anterior</button>
          <button type="button" class="boton peligro borrar-c">Borrar canción</button>
        </footer>
      </form>`;
    document.body.appendChild(hoja);
    hoja.addEventListener('click', e => { if (e.target === hoja) hoja.close(); });
    hoja.addEventListener('close', () => { ponerBase(null); if (hoja._c) guardarYa(); });
    hoja.querySelector('.previa').addEventListener('click', e => { const b = e.target.closest('.ac[data-ac]'); if (b) A.tocar(b.dataset.ac); });
    return hoja;
  }

  // base para el escenario: el editor del clic es común (pista.js) y lo que se elige va con el audio, en Practica
  let edBase = null, idBase = null;
  function ponerBase(c) {
    const id = c && c.practica && c.base ? c.practica : null, caja = hoja.querySelector('.base-c');
    caja.hidden = !c || !c.practica;
    hoja.querySelector('.base-si').checked = !!id;
    hoja.querySelector('.base-dentro').hidden = !id;
    if (id === idBase) return;
    if (edBase) edBase.parar();
    edBase = null; idBase = id;
    const sitio = hoja.querySelector('.base-editor');
    sitio.textContent = '';
    if (!id) return;
    Pista.canciones.leer(id).catch(() => null).then(r => {
      if (idBase !== id) return;
      if (!r) { sitio.innerHTML = '<p class="nota">El audio ya no está en Practica: vuelve a elegirlo.</p>'; return; }
      let buf = null;
      edBase = Pista.editor(sitio, {
        pista: r.pista, bpm: c.bpm || r.bpm, pulsos: D.porCompas(c.compas), nombre: r.nombre, clase: 'boton',
        buffer: () => buf || (buf = Pista.decodificar(r.archivo).catch(e => { buf = null; throw e; })),
        guardar: p => Pista.canciones.ponerPista(id, p).catch(e => console.warn(e))
      });
    });
  }

  let pintarVoces = () => {}, pintarMapa = () => {};
  // Pone «@Nombre» encima de la frase del cursor (o de las seleccionadas) y, detrás, vuelve a quien cantaba antes.
  // Con nombre '' quita las marcas de ese trozo. -> {texto, pos}
  function marcarVoz(txt, desde, hasta, nombre) {
    const ls = txt.split('\n'), nl = p => txt.slice(0, p).split('\n').length - 1, marca = l => /^\s*@[^:]*$/.test(l || '');
    const seccion = i => i < ls.length && (A.lineas(ls[i])[0] || {}).tipo === 'seccion', soloAc = i => i >= 0 && A.esLineaDeAcordes(ls[i]);
    let a = nl(desde), b = nl(hasta > desde && txt[hasta - 1] === '\n' ? hasta - 1 : hasta);
    while (a < b && (!ls[a].trim() || seccion(a))) a++;
    while (b > a && !ls[b].trim()) b--;
    if (marca(ls[a]) && a === b && a + 1 < ls.length) { a++; b++; }        // el cursor estaba en la propia marca
    if (soloAc(b) && b + 1 < ls.length && ls[b + 1].trim()) b++;           // los acordes van con su letra
    if (!marca(ls[a]) && soloAc(a - 1)) a--;
    const vozEn = n => { let v = ''; for (let i = 0; i < n; i++) if (seccion(i)) v = ''; else if (marca(ls[i])) v = ls[i].trim().slice(1).trim(); return v; };
    const dentro = ls.slice(a, b + 1).filter(l => !marca(l)).map(l => l.replace(/^\s*@[^:]*:\s*/, ''));
    const luego = vozEn(b + 1);
    let ini = a; while (ini > 0 && marca(ls[ini - 1])) ini--;              // la marca que había encima se cambia por la nueva
    const antes = vozEn(ini), out = ls.slice(0, ini);
    if (nombre !== antes) out.push('@' + nombre);
    out.push(...dentro);
    const hechas = out.length;
    let sig = b + 1; while (sig < ls.length && !ls[sig].trim()) sig++;
    if (luego !== nombre && sig < ls.length && !marca(ls[sig]) && !seccion(sig)) out.push('@' + luego);
    // fuera las marcas que no cambian nada
    let v = '', pos = 0; const fin = [];
    out.concat(ls.slice(b + 1)).forEach((l, i) => {
      if (i === hechas) pos = fin.join('\n').length;
      if (marca(l)) { const x = l.trim().slice(1).trim(); if (x === v) return; v = x; }
      else if ((A.lineas(l)[0] || {}).tipo === 'seccion') v = '';
      fin.push(l);
    });
    const texto = fin.join('\n');
    return { texto, pos: pos || texto.length };
  }
  D.marcarVoz = marcarVoz;
  // todos los que cantan en el repertorio
  D.voces = function () {
    const m = new Map();
    D.canciones.forEach(c => { if (c.cifrado && c.cifrado.includes('@')) A.voces(c.cifrado).forEach(x => { const k = D.claveEtiqueta(x); if (!m.has(k)) m.set(k, x); }); });
    return [...m.values()];
  };

  let tGuardar = 0;
  function guardarYa() {
    clearTimeout(tGuardar);
    const c = hoja._c;
    if (!c) return;
    if (!c.titulo.trim() && !c.cifrado.trim()) return;
    if (!c.titulo.trim()) c.titulo = (c.cifrado.split('\n').find(l => l.trim() && !A.esLineaDeAcordes(l)) || 'Sin título').trim().slice(0, 60);
    D.guardar(c);
  }

  function abrir(c, nueva) {
    if (!c) return;
    if (!hoja) crearHoja();
    const f = hoja.querySelector('form');
    hoja._c = c;
    const E = f.elements;
    E.titulo.value = c.titulo; E.artista.value = c.artista;
    E.tonica.value = c.tonica == null ? '' : String(c.tonica); E.menor.value = c.menor ? '1' : '0';
    E.bpm.value = c.bpm || ''; E.compas.value = c.compas || '4/4'; E.capo.value = c.capo || 0;
    E.duracion.value = c.duracion ? D.mmss(c.duracion) : ''; E.notas.value = c.notas || ''; E.cifrado.value = c.cifrado || '';
    E.compositor.value = c.compositor || ''; E.arreglador.value = c.arreglador || ''; E.afinacion.value = D.afinacion(c.afinacion)[0];
    E.formas.checked = !!c.formas;
    const trH = s => (window.I18N ? I18N.t(s) : s);
    const mio = c.mio || {};
    E.mNotas.value = mio.notas || ''; E.mCapo.value = mio.capo == null ? '' : String(mio.capo); E.mSemi.value = mio.semitonos == null ? '' : String(mio.semitonos);
    E.mEtis.value = D.etiquetas(c).join(', ');
    // las que ya usas en otras canciones: un toque la pone o la quita
    const mEtis = hoja.querySelector('.m-etis'), conocidas = D.etiquetas();
    const pintarEtis = () => {
      const p = D.etiquetasDe(E.mEtis.value).map(D.claveEtiqueta);
      mEtis.hidden = !conocidas.length;
      mEtis.innerHTML = conocidas.map((e, i) => `<button type="button" class="eti" data-i="${i}" aria-pressed="${p.includes(D.claveEtiqueta(e))}" translate="no">${esc(e)}</button>`).join('');
    };
    mEtis.onclick = e => {
      const b = e.target.closest('.eti'); if (!b) return;
      const x = conocidas[b.dataset.i], l = D.etiquetasDe(E.mEtis.value), k = D.claveEtiqueta(x), q = l.filter(y => D.claveEtiqueta(y) !== k);
      E.mEtis.value = (q.length < l.length ? q : l.concat(x)).join(', ');
      f.oninput();
      mEtis.children[b.dataset.i].focus();
    };
    pintarEtis();
    // quién canta: los nombres de esta letra y los del resto del repertorio
    const otras = D.voces();
    const quien = hoja.querySelector('.quien-c .etis'), quienN = hoja.querySelector('.quien-n');
    pintarVoces = () => {
      const l = [], ya = new Set();
      [...A.voces(E.cifrado.value), ...otras].forEach(x => { const k = D.claveEtiqueta(x); if (!ya.has(k)) { ya.add(k); l.push(x); } });
      quien.innerHTML = l.slice(0, 12).map(x => `<button type="button" class="eti" data-q="${esc(x)}" translate="no">${esc(x)}</button>`).join('') +
        `<button type="button" class="eti" data-q="${esc(trH('Todos'))}">Todos</button><button type="button" class="eti" data-q="">Quitar</button>`;
    };
    const cantar = x => {
      const t = E.cifrado, r = marcarVoz(t.value, t.selectionStart, t.selectionEnd, x.replace(/[:@\n]/g, ' ').trim());
      t.value = r.texto; f.oninput(); t.focus(); t.setSelectionRange(r.pos, r.pos);
    };
    quien.onclick = e => { const b = e.target.closest('.eti'); if (b) cantar(b.dataset.q); };
    quienN.value = '';
    quienN.oninput = quienN.onchange = e => e.stopPropagation();
    quienN.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); hoja.querySelector('.quien-mas').click(); } };
    hoja.querySelector('.quien-mas').onclick = () => { if (quienN.value.trim()) { cantar(quienN.value); quienN.value = ''; } };
    pintarVoces();
    const pintarRitmo = () => {
      const b = hoja.querySelector('.ritmo-b'), r = c.ritmo;
      b.textContent = r ? r.nombre + ' · ' + r.marcaje : trH('Elegir un compás'); if (r) b.setAttribute('translate', 'no'); else b.removeAttribute('translate');
      hoja.querySelector('.ritmo-x').hidden = !r;
    };
    hoja.querySelector('.ritmo-b').onclick = () => Compases.elegir({ ritmo: c.ritmo, bpm: c.bpm, alElegir(r, bpm) {
      c.ritmo = r; if (!E.bpm.value) E.bpm.value = bpm;
      pintarRitmo(); f.oninput();
    } });
    hoja.querySelector('.ritmo-x').onclick = () => { c.ritmo = null; pintarRitmo(); f.oninput(); };
    pintarRitmo();
    hoja.querySelector('.mp-ficha').open = !!c.mapa;
    const mapa = D.mapa.editor(hoja.querySelector('.mp-aqui'), c, dura => { if (dura) { E.duracion.value = D.mmss(c.duracion); f.oninput(); } else { clearTimeout(tGuardar); tGuardar = setTimeout(guardarYa, 300); } });
    // al abrirlo o cambiar algo de la canción (tempo, tono, letra) se pone al día
    hoja.querySelector('.mp-ficha').ontoggle = () => mapa.pintar();
    pintarMapa = () => mapa.pintar();
    hoja.querySelector('.en-ficha').open = !!(c.estado || c.pendientes);
    D.ensayo.editor(hoja.querySelector('.en-aqui'), c, () => { clearTimeout(tGuardar); tGuardar = setTimeout(guardarYa, 300); });
    const mi = mio.midi || {};
    E.mPrograma.value = mi.p || ''; E.mCanal.value = mi.c > 1 ? mi.c : ''; E.mBanco.value = mi.b == null ? '' : mi.b;
    hoja.querySelector('.midi-c').hidden = !mio.midi && !(window.MidiSalida && MidiSalida.puede);
    hoja.querySelector('.mio').open = !!c.mio;
    hoja.querySelector('.anterior-c').hidden = !c.anterior;
    hoja.querySelector('.borrar-c').hidden = !!nueva;
    hoja.querySelector('.borrar-c').textContent = 'Borrar canción';
    hoja.querySelector('.borrar-c').dataset.seguro = '';
    const hojas = Partituras.editor(hoja.querySelector('.hojas-c'), {
      id: D.idHojas(c), clase: 'boton', nota: trH('Se quedan en este aparato: no se envían a la banda. Al transportar no cambian.'),
      alCambiar(n, nombre) {
        // una canción nueva que empieza por su partitura: se llama como el archivo (las fotos no traen un nombre que sirva)
        if (!c.titulo.trim() && n) {
          c.titulo = nombre && !/^(image|imagen|img|foto|photo|pxl|dsc|\d)/i.test(nombre) ? nombre.slice(0, 60) : trH('Sin título');
          if (hoja._c === c) E.titulo.value = c.titulo;
        }
        if (c.titulo.trim()) D.guardar(c);
        refrescar();
      }
    });
    refrescar();
    if (!hoja.open) { if (hoja.showModal) hoja.showModal(); else hoja.setAttribute('open', ''); }
    if (nueva) setTimeout(() => E.titulo.focus(), 60);

    f.oninput = f.onchange = () => {
      c.titulo = E.titulo.value; c.artista = E.artista.value.trim();
      c.tonica = E.tonica.value === '' ? null : Number(E.tonica.value); c.menor = E.menor.value === '1';
      const b = parseInt(E.bpm.value, 10); c.bpm = b >= 20 && b <= 320 ? b : null;
      c.compas = E.compas.value; c.capo = Math.max(0, Math.min(12, parseInt(E.capo.value, 10) || 0));
      c.duracion = D.leerMmss(E.duracion.value); c.notas = E.notas.value; c.cifrado = E.cifrado.value; c.formas = E.formas.checked;
      c.compositor = E.compositor.value.trim(); c.arreglador = E.arreglador.value.trim(); c.afinacion = E.afinacion.value;
      const m = {};
      if (E.mNotas.value.trim()) m.notas = E.mNotas.value;
      if (E.mCapo.value !== '') m.capo = Number(E.mCapo.value);
      if (E.mSemi.value !== '') m.semitonos = Number(E.mSemi.value);
      const num = (e, min, max) => { const v = parseInt(e.value, 10); return v >= min && v <= max ? v : null; };
      const p = num(E.mPrograma, 1, 128);
      if (p) m.midi = { p, c: num(E.mCanal, 1, 16) || 1, b: num(E.mBanco, 0, 16383) };
      const et = D.etiquetasDe(E.mEtis.value); if (et.length) m.etiquetas = et;
      pintarEtis(); pintarVoces(); pintarMapa();
      if (Object.keys(m).length) c.mio = m; else delete c.mio;
      if (c.tonica == null) { const a = A.acordesDe(c.cifrado)[0]; if (a) { c.tonica = a.raiz; c.menor = A.esMenor(a.calidad); E.tonica.value = String(a.raiz); E.menor.value = c.menor ? '1' : '0'; } }
      refrescar();
      clearTimeout(tGuardar); tGuardar = setTimeout(guardarYa, 500);
    };
    hoja.querySelector('.menos').onclick = () => { c.semitonos = (c.semitonos || 0) - 1; if (c.semitonos < -11) c.semitonos = 0; f.oninput(); };
    hoja.querySelector('.mas').onclick = () => { c.semitonos = (c.semitonos || 0) + 1; if (c.semitonos > 11) c.semitonos = 0; f.oninput(); };
    hoja.querySelector('.metro').onclick = e => { if (window.Enlaces) Enlaces.menuMetronomos(e.currentTarget, () => c.bpm); };
    hoja.querySelector('.enlace-c').onclick = () => { guardarYa(); D.enlace(null, c); };
    hoja.querySelector('.completa-c').onclick = () => { guardarYa(); D.completa.mandar({ cancion: c }); };
    hoja.querySelector('.qr-c').onclick = () => { guardarYa(); D.enlace(null, c, true); };
    const apL = hoja.querySelector('.ap-lista');
    apL.hidden = true;
    const vincular = a => {
      c.practica = a.id; c.practicaNombre = a.nombre;
      if (!E.bpm.value && a.bpm >= 20 && a.bpm <= 320) E.bpm.value = Math.round(a.bpm);
      if (!E.duracion.value && a.dur) E.duracion.value = D.mmss(a.dur);
      if (E.tonica.value === '' && a.tonica != null) E.tonica.value = String(a.tonica);
      apL.hidden = true; f.oninput(); M.aviso('Audio vinculado');
    };
    hoja.querySelector('.ap-archivo').onchange = async e => {
      e.stopPropagation();
      const a = e.target.files[0]; e.target.value = '';
      if (!a) return;
      M.aviso('Un momento…', 8000);
      try { const r = await Pista.canciones.anadir(a); if (hoja._c === c) { c.base = true; vincular(r); } }
      catch (err) { console.warn(err); M.aviso(err && err.name === 'QuotaExceededError' ? 'No queda sitio en este aparato.' : 'No se puede abrir ese archivo. Prueba con MP3, M4A, WAV, OGG o FLAC.', 6000); }
    };
    hoja.querySelector('.base-si').onchange = e => { e.stopPropagation(); if (e.target.checked) c.base = true; else delete c.base; f.oninput(); };
    hoja.querySelector('.ap-elegir').onclick = async () => {
      if (!apL.hidden) { apL.hidden = true; return; }
      const ul = apL.querySelector('ul'); ul.textContent = '';
      const l = await D.audiosPractica();
      l.forEach(a => {
        const li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button'; b.className = 'boton'; b.setAttribute('translate', 'no');
        b.textContent = a.nombre + (a.dur ? ' · ' + D.mmss(a.dur) : '') + (a.bpm ? ' · ' + Math.round(a.bpm) + ' BPM' : '');
        b.onclick = () => vincular(a);
        li.appendChild(b); ul.appendChild(li);
      });
      apL.hidden = false;
    };
    hoja.querySelector('.ap-quitar').onclick = () => { delete c.practica; delete c.practicaNombre; delete c.base; f.oninput(); };
    hoja.querySelector('.anterior-c').onclick = () => { clearTimeout(tGuardar); D.recuperarAnterior(c); abrir(c); };
    hoja.querySelector('.escena-1').onclick = () => { guardarYa(); hoja.close(); D.escena && D.escena.abrir([c.id], 0, c.titulo); };
    const btnV = hoja.querySelector('.videos-c');
    btnV.hidden = true;
    D.videos.de(c.id).then(l => { if (hoja._c === c) btnV.hidden = !l.length; });
    btnV.onclick = () => { guardarYa(); hoja.close(); D.videos.ver(c); };   // cerrada: la ficha taparía el vídeo
    hoja.querySelector('.borrar-c').onclick = e => {
      const b = e.currentTarget;
      if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Seguro? Pulsa otra vez para borrar.'; return; }
      hojas.parar(); hoja._c = null; D.borrar(c.id); hoja.close(); M.aviso('Canción borrada');
    };
    hoja.querySelector('.toques').onclick = (() => {
      let t = [];
      return () => {
        const ahora = performance.now();
        if (t.length && ahora - t[t.length - 1] > 2000) t = [];
        t.push(ahora); if (t.length > 8) t.shift();
        if (t.length >= 3) { const bpm = Math.round(60000 * (t.length - 1) / (t[t.length - 1] - t[0])); E.bpm.value = bpm; f.oninput(); }
      };
    })();
  }

  function refrescar() {
    const comun = hoja._c, c = D.ver(comun), E = hoja.querySelector('form').elements;
    const n = c.semitonos || 0, nc = comun.semitonos || 0;
    hoja.querySelector('.semi').textContent = (nc > 0 ? '+' : '') + nc;
    const formas = c.formas && c.capo > 0;
    const ver = n - (formas ? c.capo : 0);
    let s = '';
    if (c.tonica != null && n) s += `<span>Suena en</span> ${A.tono(c.tonica, c.menor, n)}`;
    if (formas && c.tonica != null) s += `${s ? ' · ' : ''}<span>Formas de</span> ${A.tono(c.tonica, c.menor, ver)}`;
    hoja.querySelector('.suena').innerHTML = s;
    hoja.querySelector('.formas-l').hidden = !(c.capo > 0);
    hoja.querySelector('.previa').innerHTML = A.html(c.cifrado, ver, { tonica: c.tonica, menor: c.menor });
    hoja.querySelector('.metro').hidden = !(c.bpm > 0) || !window.Enlaces;
    // Aprende: la lección de la figura (grados y cejilla) abierta en el tono de esta canción
    const pq = hoja.querySelector('.por-que');
    pq.hidden = c.tonica == null;
    if (c.tonica != null) pq.href = '/aprende/?tono=' + ((c.tonica + n + 120) % 12) + '#h-figura';
    const ap = hoja.querySelector('.ap-abrir');
    ap.hidden = !c.practica; hoja.querySelector('.ap-quitar').hidden = !c.practica;
    hoja.querySelector('.ap-elegir').textContent = c.practica ? 'Cambiar audio' : 'Vincular audio de Practica';
    if (c.practica) { ap.href = '/practica/?cancion=' + encodeURIComponent(c.practica); ap.title = c.practicaNombre || ''; }
    hoja.querySelector('.completa-c').hidden = !c.practica && !D.conHojas(comun);
    ponerBase(comun);
    const bor = hoja.querySelector('.bordon');
    bor.hidden = c.tonica == null;
    if (c.tonica != null) bor.href = '/afina/?nota=' + ((c.tonica + n + 120) % 12) + '#h-bordon';
    E.titulo.setAttribute('translate', 'no');
  }

  D.abrirCancion = id => abrir(D.canciones.get(id));
})();
