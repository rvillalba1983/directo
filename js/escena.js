/*
 * escena.js — Directo: modo escenario y pedal (nivel 3).
 *
 * D.escena.abrir(ids, indice, nombre, concierto): pantalla completa con la canción en grande (letra y acordes),
 * tono, cejilla, tempo con luz que late, notas, siguiente canción, reloj y tiempo de concierto.
 * Con un concierto: pausas con cuenta atrás, bises, y una lista para saltar a cualquier canción (también del
 * repertorio) y volver después a donde ibas; las que ya han sonado fuera de orden no se repiten.
 * Afinador (afinar.js de musica-comun, con la afinación de la canción) y reloj del concierto: lo que queda del tiempo
 * pactado y, con las duraciones, a qué hora se acaba y si te pasas.
 * «Mi instrumento»: solo letra o solo acordes, y leer en Si♭, Mi♭ o Fa. «Ajustar»: la letra llena la pantalla, en columnas.
 * Cuenta de entrada y clic (con la pantalla bloqueada sigue sonando), desplazar la letra solo,
 * letra más grande o más pequeña, tema de noche o de día. Pantalla siempre encendida.
 * Pedal: cualquier pedal Bluetooth que haga de teclado (pasa páginas: AirTurn, PageFlip, Donner, M-Vave…)
 * o un pedal MIDI. Avanzar baja la letra y, al final, pasa a la siguiente; Volver al revés.
 * Partituras y fotos (partituras.js de musica-comun): si la canción tiene, salen en vez de la letra y se pasan página a página;
 * el botón «Letra» / «Partitura» cambia de una a otra y se recuerda en cada canción. De noche se pueden poner en oscuro.
 * Cambio de sonido por MIDI (midi.js de musica-comun): al llegar a una canción se manda su programa a la pedalera o al
 * teclado. El botón «MIDI n» lo repite; sale tachado si el aparato elegido no está conectado.
 * Bases (pista.js de musica-comun): si la canción tiene su audio marcado para el escenario, «Cuenta» pasa a ser «Base»: la
 * lanza con su cuenta y su clic en un oído, y se para sola. Se prepara al llegar a la canción para que arranque al momento.
 * La utilidad «escenario» de la página son los ajustes y la prueba del pedal.
 */
(function () {
  'use strict';
  const M = window.Musica, D = window.Directo, A = window.Acordes;
  const esc = D.esc;
  const ICONO = '<svg viewBox="0 0 24 24"><path d="M12 3v3M5.6 5.6l2.1 2.1M18.4 5.6l-2.1 2.1"/><path d="M8 21l1.5-9h5L16 21"/><path d="M4 21h16"/></svg>';
  const POR_DEFECTO = { PageDown: 'avanzar', ArrowRight: 'avanzar', ArrowDown: 'avanzar', Space: 'avanzar',
    PageUp: 'volver', ArrowLeft: 'volver', ArrowUp: 'volver' };
  const AJ = Object.assign({ letra: 1, modo: 'pagina', cuenta: 1, clic: false, vol: 0.7, luz: true, tocar: true, tema: 'noche',
    desplazar: true, hojasZoom: 0, hojasOscuras: false, aprendidas: {}, ver: 'todo', viento: 0, yo: '', mapa: true,
    ajustar: !M.ajustes.get('escena', null) }, M.ajustes.get('escena', {}));      // a quien ya eligió su tamaño no se le cambia
  // instrumentos que leen en otro tono: [semitonos que se sube lo escrito, nombre]
  const VIENTOS = [[0, 'Suena como se lee'], [2, 'En Si♭ (trompeta, clarinete, saxo tenor)'], [-3, 'En Mi♭ (saxo alto y barítono)'], [7, 'En Fa (trompa)']];
  const guardarAj = () => M.ajustes.set('escena', AJ);

  function accionDe(codigo) {
    if (AJ.aprendidas[codigo]) return AJ.aprendidas[codigo];
    return POR_DEFECTO[codigo] || null;
  }

  // ---------- clic y cuenta de entrada ----------
  const Clic = (function () {
    const salida = () => Pista.destinoClic() || M.salida;       // con el cable puesto, solo a tu oído
    // cada compás es un «marco»: {bpm, p: pulsos, s: pasos por pulso, t: pulsos por tiempo, a: acentos, e: cómo se cuenta, ritmo}
    let vivo = false, siguiente = 0, tid = 0, marco = null, compas = 0, paso = 0, cuentas = 0, o = null, avisado = false;
    let ruido = null;
    function golpe(t, fuerte) {
      const ctx = M.ctx();
      if (!ruido || ruido.sampleRate !== ctx.sampleRate) {
        ruido = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.03), ctx.sampleRate);
        const d = ruido.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.004));
      }
      const vol = AJ.vol * (fuerte ? 1 : 0.6);
      // madera: golpe de ruido filtrado + un «toc» corto y grave que cae enseguida
      const n = ctx.createBufferSource(); n.buffer = ruido;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fuerte ? 2600 : 1900; bp.Q.value = 1.2;
      const gn = ctx.createGain(); gn.gain.value = vol * 1.4;
      n.connect(bp); bp.connect(gn); gn.connect(salida()); n.start(t);
      const o = ctx.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(fuerte ? 1250 : 950, t); o.frequency.exponentialRampToValueAtTime(fuerte ? 600 : 480, t + 0.03);
      const go = ctx.createGain(); go.gain.setValueAtTime(vol * 0.55, t); go.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);
      o.connect(go); go.connect(salida()); o.start(t); o.stop(t + 0.06);
    }
    function programar() {
      const ctx = M.ctx();
      const cuando = t => Math.max(0, (t - ctx.currentTime) * 1000), yo = o;
      while (vivo && siguiente < ctx.currentTime + 0.12) {
        if (paso === 0) {
          const n = compas - cuentas;                     // compás de la canción (los de la cuenta, negativos)
          if (n >= 0 && !avisado) {
            avisado = true;
            if (yo.fin) setTimeout(() => { if (o === yo) yo.fin(); }, cuando(siguiente));
          }
          marco = n >= 0 && !yo.continuo ? null : yo.compas(Math.max(0, n));
          if (!marco) {
            vivo = false;
            setTimeout(() => { if (o !== yo) return; if (window.Movil) Movil.sonando(false); if (yo.alParar) yo.alParar(); }, cuando(siguiente));
            break;
          }
        }
        const m = marco, enCuenta = compas < cuentas, t = siguiente, en = Math.floor(paso / m.s), pulso = paso % m.s === 0, n = compas - cuentas;
        // la cuenta y las canciones sin marcaje, con el clic de madera; si sus sonidos no están, el marcaje también se marca así
        const callado = !enCuenta && yo.mudo && yo.mudo();
        const suena = callado || !enCuenta && m.ritmo && Compases.sonar(m.ritmo, paso, t, { destino: salida(), vol: AJ.vol });
        if (pulso && !suena) golpe(t, m.a.includes(en + 1));
        if (pulso && yo.cada) setTimeout(() => { if (o === yo) yo.cada({ n, en, enCuenta, fuerte: m.a.includes(en + 1), numero: m.e ? m.e[en] : en + 1 }); }, cuando(t));
        siguiente += 60 / (m.bpm * m.t) / m.s;
        if (++paso >= m.p * m.s) { paso = 0; compas++; }
      }
      if (vivo) tid = setTimeout(programar, 25);
    }
    return {
      // x: {compas(n) -> marco del compás n (null: se acabó), cuentas: compases de entrada, continuo, cada(info), fin(): acaba la cuenta, alParar(), mudo(): si el clic está quitado}
      empezar(x) {
        this.parar();
        const ctx = M.ctx();
        cuentas = Math.max(0, x.cuentas || 0); o = x;
        if (!x.continuo && !cuentas) return;
        compas = paso = 0; avisado = false; siguiente = ctx.currentTime + 0.08; vivo = true;
        if (window.Movil) Movil.sonando(true, 'Directo');
        programar();
      },
      parar() { vivo = false; o = null; clearTimeout(tid); if (window.Movil) Movil.sonando(false); },
      get sonando() { return vivo; }
    };
  })();
  // el compás de una canción: su marcaje si lo tiene; si no, un golpe por tiempo
  const marcoDe = D.marco = (bpm, compas, ritmo) => (ritmo ? { bpm, p: ritmo.p, s: ritmo.s, t: ritmo.t, a: ritmo.a, e: ritmo.e, ritmo } : { bpm, p: D.porCompas(compas), s: 1, t: 1, a: [1], e: null });
  M.on('parar-todo', () => { Clic.parar(); if (E) E.pararBase(); if (E) E.pintarBotones(); });

  D.porCompas = function (compas) {
    const [n, d] = String(compas || '4/4').split('/').map(Number);
    if (d === 8 && n % 3 === 0) return n / 3;
    return n || 4;
  };

  // ---------- la pantalla de escenario ----------
  let E = null;
  function crear() {
    const el = document.createElement('div');
    el.className = 'escena';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Modo escenario');
    el.innerHTML = `
      <header class="e-cab">
        <button type="button" class="e-b cerrar" aria-label="Salir del escenario" title="Salir (Esc)">✕</button>
        <button type="button" class="e-b e-lista-b" aria-label="Lista de canciones" title="Lista de canciones"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg><span class="e-pos" translate="no"></span></button>
        <h2 class="e-titulo" translate="no"></h2>
        <button type="button" class="e-reloj" title="Reloj del concierto" aria-label="Reloj del concierto"><span translate="no"><b class="hora"></b><small class="lleva"></small></span></button>
      </header>
      <div class="e-datos">
        <button type="button" class="e-tono" title="Dar el tono" aria-label="Dar el tono"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/></svg><span></span></button><span class="e-capo"></span>
        <span class="e-tempo"><i class="luz" aria-hidden="true"></i><b translate="no"></b></span>
        <span class="e-compas" translate="no"></span>
        <button type="button" class="e-tono e-afin" title="Afinador" aria-label="Afinador"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3v7a4 4 0 0 0 8 0V3M12 14v7"/></svg><span></span></button>
        <button type="button" class="e-tono e-midi" title="Cambio de sonido por MIDI" aria-label="Cambio de sonido por MIDI" hidden><span translate="no"></span></button>
        <button type="button" class="e-tono e-ensayo" title="Cómo va y qué queda pendiente" aria-label="Cómo va y qué queda pendiente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM8.5 9h7M8.5 13h7M8.5 17h4"/></svg><span></span></button>
        <button type="button" class="e-tono e-vista" hidden><span></span></button>
        <button type="button" class="e-tono e-oscura" title="Partitura en oscuro" aria-label="Partitura en oscuro" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg></button>
        <span class="e-pag" translate="no"></span>
      </div>
      <div class="e-mapa" hidden><p><span class="em-a"></span> <span class="em-s"></span></p><div class="em-l" role="group" aria-label="Partes de la canción"></div></div>
      <p class="e-notas de-todos" translate="no"></p>
      <p class="e-notas mias" translate="no"></p>
      <div class="e-cuerpo"><div class="cifrado grande" translate="no"></div><div class="e-hojas"></div><div class="e-fin"></div></div>
      <div class="e-cuenta" aria-hidden="true" translate="no"></div>
      <div class="e-lista" role="dialog" aria-label="Lista de canciones" hidden>
        <div class="e-lista-cab"><input type="search" class="e-buscar" placeholder="Buscar en el repertorio" aria-label="Buscar en el repertorio">
          <button type="button" class="e-b e-lista-x" aria-label="Cerrar">✕</button></div>
        <p class="e-lista-nota">Toca una canción para tocarla ahora: luego vuelves a donde ibas.</p>
        <div class="e-lista-c"></div>
      </div>
      <div class="e-lista e-afinar" role="dialog" aria-label="Afinador" hidden>
        <div class="e-lista-cab"><h3 class="af-t"></h3><button type="button" class="e-b af-x" aria-label="Cerrar">✕</button></div>
        <div class="af-caja"></div>
      </div>
      <div class="e-horas" role="dialog" aria-label="Reloj del concierto" hidden><dl></dl><p></p>
        <div class="fila-botones"><button type="button" class="e-b h-cero">Empezar de cero</button><button type="button" class="e-b h-x">Cerrar</button></div></div>
      <footer class="e-pie">
        <div class="e-herr">
          <button type="button" class="e-t clic" aria-pressed="false" title="Clic durante la canción"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 21h8l-2.6-15h-2.8z"/><path d="M12 15l5-9"/></svg><span>Clic</span></button>
          <button type="button" class="e-t grabar" aria-pressed="false" title="Grabar el ensayo (micrófono y clic)" hidden><i class="punto" aria-hidden="true"></i><span class="grabar-txt">Grabar</span></button>
          <button type="button" class="e-t grabar video" aria-pressed="false" title="Grabar el ensayo en vídeo" aria-label="Grabar el ensayo en vídeo" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h12v10H3zM15 11l6-3.5v9L15 13z"/></svg><span class="grabar-txt video-txt">Vídeo</span></button>
          <button type="button" class="e-t desplazar" aria-pressed="false" title="Desplazar la letra sola"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M6 14l6 6 6-6"/></svg><span>Bajar sola</span></button>
          <span class="e-vel" hidden><button type="button" class="e-t lento" aria-label="Más despacio"><b aria-hidden="true">−</b><span>Más lenta</span></button><button type="button" class="e-t rapido" aria-label="Más deprisa"><b aria-hidden="true">＋</b><span>Más rápida</span></button></span>
          <button type="button" class="e-t ajustar" aria-pressed="false" title="Llenar la pantalla con la letra"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span>Ajustar</span></button>
          <button type="button" class="e-t letra-menos" aria-label="Letra más pequeña"><b aria-hidden="true" translate="no">A−</b><span class="t-letra">Letra</span></button>
          <button type="button" class="e-t letra-mas" aria-label="Letra más grande"><b aria-hidden="true" translate="no">A＋</b><span class="t-letra">Letra</span></button>
        </div>
        <div class="e-nav">
          <button type="button" class="e-b ant" aria-label="Canción anterior"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg><span class="ant-txt">Anterior</span></button>
          <button type="button" class="e-b cuenta" title="Cuenta de entrada"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg><span>Cuenta</span></button>
          <button type="button" class="e-b sig"><span class="sig-txt"><small>Siguiente</small><b translate="no"></b></span><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
        </div>
      </footer>`;
    document.body.appendChild(el);
    const $ = s => el.querySelector(s);
    const cuerpo = $('.e-cuerpo');
    // extra: canción que se toca fuera de orden; vuelta: por dónde se sigue después; hechas: índices ya tocados fuera de orden
    const st = { k: null, extra: null, vuelta: 0, hechas: new Set(), tocadas: new Set(), desde: 0, sono: false, pausas: {}, ids: [], i: 0, nombre: '', inicio: 0, sesion: 0, cierre: 0, despl: false, vel: 1, ultimo: 0, raf: 0, reloj: 0 };

    const idActual = () => st.extra || st.ids[st.i];
    function cancion() { return D.ver(D.canciones.get(idActual())); }
    const pausa = () => (st.extra ? null : D.pausa(st.k, st.ids[st.i]));
    const nombreDe = id => { const p = D.pausa(st.k, id), c = D.canciones.get(id); return p ? p.texto || trG('Pausa o aviso') : c ? c.titulo : ''; };
    const nMain = () => (st.k ? (st.k.canciones || []).length : st.ids.length);
    const siguienteDe = i => { do i++; while (st.hechas.has(i)); return i < st.ids.length ? i : -1; };
    const siguiente = () => (st.extra ? st.vuelta : siguienteDe(st.i));
    function posicion() {
      if (st.extra || st.ids.length < 2 || pausa()) return '';
      const n = nMain(), bis = st.i >= n, g = bis ? st.ids.slice(n) : st.ids.slice(0, n);
      return (bis ? '+' : '') + D.soloCanciones(g.slice(0, st.i - (bis ? n : 0) + 1)).length + '/' + D.soloCanciones(g).length;
    }
    // canción tocada: con cuenta o clic, o más de 40 segundos en pantalla
    const sonoYa = () => st.sono || Date.now() - st.desde > 40000;
    function dejar() {
      if (pausa() || !cancion() || !sonoYa()) return;
      st.tocadas.add(idActual());
      if (st.k && D.apuntarTocada) D.apuntarTocada(st.k.id, idActual(), st.sesion);
    }
    // dar el tono: el acorde de la tónica, flojito, para entrar afinado
    function darTono() {
      const c = pausa() ? null : cancion();
      if (c && c.tonica != null) A.tocar({ raiz: (c.tonica + (c.semitonos || 0) + 120) % 12, calidad: c.menor ? 'm' : '', bajo: null }, { vol: 0.2, dur: 3 });
    }
    // base de la canción: ba.id, el audio que toca; ba.buf, cuando está listo; ba.rep, mientras suena
    const ba = { id: null, buf: null, pista: null, rep: null, falta: false };
    function pararBase() { if (ba.rep) ba.rep.parar(); }
    function prepararBase(otraVez) {
      const c = pausa() ? null : cancion(), id = c && c.base && c.practica || null;
      if (id === ba.id && !otraVez) return;
      pararBase();
      ba.id = id; ba.buf = ba.pista = null; ba.falta = false;
      pintarBotones();
      if (!id) return;
      Pista.canciones.leer(id).then(async r => {
        if (!r) throw new Error('sin audio');
        const b = await Pista.decodificar(r.archivo);
        if (ba.id !== id) return;
        ba.buf = b; ba.pista = r.pista || null; pintarBotones();
      }).catch(e => { console.warn('base:', e); if (ba.id === id) { ba.falta = true; pintarBotones(); } });
    }
    function soltarBase() { pararBase(); ba.id = ba.buf = ba.pista = null; }      // no se queda ocupando memoria
    const conClicBase = () => Pista.vale(ba.pista) && !!ba.pista.clic;
    function lanzarBase() {
      if (ba.rep) { pararBase(); return; }
      if (!ba.buf) return;
      const c = cancion();
      Clic.parar(); st.sono = true;
      ba.rep = Pista.tocar(M.ctx(), ba.buf, ba.pista, {
        nombre: c.titulo,
        alPulso: (n, en, cuenta) => { latir(en === 0, cuenta && conClicBase(), en + 1); if (mp.ps && !cuenta && en === 0) enCompas(Math.round(n / (ba.pista && ba.pista.pulsos || 4))); },
        alEmpezar: () => { if (AJ.desplazar && c.duracion && !st.despl && !(mp.ps && Pista.vale(ba.pista))) desplazar(true); },
        alFin: () => { ba.rep = null; if (mp.ps) verParte(0, 0, false); pintarBotones(); }
      });
      pintarBotones();
    }
    // programa MIDI de la canción (solo si se ha elegido adónde mandarlo)
    const S = window.MidiSalida;
    let conMidi = false;
    function pintarMidi() {
      const c = pausa() ? null : cancion(), m = c && c.mio && c.mio.midi, s = S && S.elegida(), b = $('.e-midi');
      b.hidden = !m || !s;
      if (b.hidden) return;
      b.classList.toggle('sin', !s.conectada);
      $('.e-midi span').textContent = 'MIDI ' + m.p;
    }
    // los sonidos del compás de esta canción y de la siguiente, listos antes de dar la entrada
    function prepararRitmos() {
      const j = siguiente();
      [idActual(), j >= 0 ? st.ids[j] : null].forEach(id => { const c = id && D.canciones.get(id); if (c) D.ritmosDe(c).forEach(r => Compases.preparar(r).catch(e => console.warn('compás:', e))); });
    }
    function mandarMidi() {
      const c = pausa() ? null : cancion();
      if (S && c && c.mio && c.mio.midi) S.programa(c.mio.midi);
    }
    if (S) S.on(() => {
      const s = S.elegida(), ahora = !!(s && s.conectada), vuelve = ahora && !conMidi;
      conMidi = ahora;
      if (el.hidden) return;
      pintarMidi();
      if (vuelve) mandarMidi();      // se enchufa o se vuelve a enchufar a mitad del concierto
    });
    // la de la canción; en una pausa, la de la siguiente
    function afinacion() {
      const c = pausa() ? D.canciones.get(st.ids.slice(st.i).find(id => !D.esPausa(id))) : cancion();
      return D.afinacion(c && c.afinacion);
    }
    let af = null;
    function afinador(si) {
      if (af) { af.parar(); af = null; }
      $('.e-afinar').hidden = !si;
      if (!si) { el.focus(); return; }
      verHoras(false);
      Clic.parar(); pararBase(); desplazar(false);
      $('.af-t').textContent = afinacion()[1];
      af = Afinar.crear($('.af-caja'), { cuerdas: afinacion()[2] });
    }
    // reloj del concierto: lo que falta por tocar (sin bises hasta llegar a ellos) contra lo que queda del tiempo pactado
    function horas() {
      const ahora = Date.now(), n = nMain(), p = pausa(), c = p ? null : cancion();
      const desde = st.extra ? st.vuelta : st.i + 1, enPrincipal = (st.extra ? desde : st.i) < n;
      const falta = desde < 0 ? [] : st.ids.slice(desde, enPrincipal ? n : undefined).filter((x, j) => !st.hechas.has(desde + j));
      const esta = p ? (p.seg || 0) - (ahora - (st.pausas[st.i] || ahora)) / 1000 : ((c && c.duracion) || 0) - (ahora - st.desde) / 1000;
      const completas = (p || (c && c.duracion)) && D.soloCanciones(falta).every(id => D.canciones.get(id).duracion);
      const lleva = (ahora - st.inicio) / 1000, resto = Math.max(0, esta) + D.duracion(falta, st.k);
      const quedan = st.k && st.k.tiempo ? st.k.tiempo * 60 - lleva : null;
      return { lleva, quedan, acaba: completas ? ahora + resto * 1000 : null, pasa: completas && quedan != null ? resto - quedan : null };
    }
    const signo = s => (s < 0 ? '−' : '+') + (D.mmss(Math.abs(s)) || '0:00');
    function pintarReloj() {
      const hora = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      $('.hora').textContent = hora(Date.now());
      const varias = st.ids.length > 1, h = varias && horas();
      $('.e-reloj').disabled = !varias;
      $('.lleva').textContent = !varias ? '' : h.quedan == null ? D.mmss(Math.max(1, h.lleva)) : signo(-h.quedan);
      $('.e-reloj').classList.toggle('tarde', !!h && ((h.quedan != null && h.quedan < 0) || h.pasa > 60));
      if ($('.e-horas').hidden || !varias) return;
      const f = [['Llevas', D.mmss(Math.max(1, h.lleva))]];
      if (h.quedan != null) f.push(h.quedan < 0 ? ['Tiempo pasado', D.mmss(-h.quedan) || '0:00'] : ['Quedan', D.mmss(h.quedan) || '0:00']);
      if (h.acaba) f.push(['Acabarás a las', hora(h.acaba)]);
      if (h.pasa != null) f.push(h.pasa > 60 ? ['Te vas a pasar', D.mmss(h.pasa), 1] : h.pasa < -60 ? ['Te van a sobrar', D.mmss(-h.pasa)] : ['Vas en hora', '✓']);
      $('.e-horas dl').innerHTML = f.map(([t, v, mal]) => `<div${mal ? ' class="tarde"' : ''}><dt>${t}</dt><dd translate="no">${v}</dd></div>`).join('');
      $('.e-horas p').textContent = st.k && !st.k.tiempo ? 'Pon el tiempo pactado en la ficha del bolo y verás cuánto queda.' : !h.acaba ? 'Pon la duración de las canciones y verás a qué hora acabas.' : '';
    }
    // partituras: hj.id es la canción que se está viendo; hj.v, su visor cuando ha terminado de cargar
    const hj = { id: null, v: null, rota: null };
    function quitarHojas() { if (hj.v) hj.v.cerrar(); hj.v = hj.id = null; $('.e-pag').textContent = ''; }
    function pintarHojas(c) {
      const hay = !!c && !!c.id && D.conHojas(c) && hj.rota !== c.id, ver = hay && !(c.vista === 'letra' && c.cifrado);
      $('.cifrado').hidden = $('.e-fin').hidden = ver;
      $('.e-hojas').hidden = $('.e-pag').hidden = !ver;
      $('.e-oscura').hidden = !ver || AJ.tema !== 'noche';
      $('.e-vista').hidden = !hay || !c.cifrado;
      $('.e-vista span').textContent = ver ? 'Letra' : 'Partitura';
      el.querySelectorAll('.t-letra').forEach(x => { x.textContent = ver ? 'Tamaño' : 'Letra'; });
      $('.letra-menos').setAttribute('aria-label', ver ? trG('Tamaño') + ' −' : 'Letra más pequeña');
      $('.letra-mas').setAttribute('aria-label', ver ? trG('Tamaño') + ' +' : 'Letra más grande');
      oscurecer();
      if (!ver) { quitarHojas(); return; }
      if (hj.id === c.id) { if (hj.v) hj.v.inicio(); return; }
      quitarHojas(); hj.id = c.id;
      const id = c.id;
      Partituras.tira(cuerpo, $('.e-hojas'), D.idHojas(c), { zoom: AJ.hojasZoom, alMover: t => { if (hj.id === id) $('.e-pag').textContent = t; } }).then(v => {
        if (hj.id !== id) { if (v) v.cerrar(); return; }       // ya se está viendo otra
        hj.v = v;
        if (v) oscurecer(); else { hj.id = null; hj.rota = id; pintar(); }
      });
    }
    function oscurecer() {
      const si = AJ.hojasOscuras && AJ.tema === 'noche', t = $('.pt-tira');
      if (t) t.classList.toggle('oscura', si);
      $('.e-oscura').setAttribute('aria-pressed', si ? 'true' : 'false');
    }
    function tamano(f) {
      if (!hj.id && AJ.ajustar) { AJ.ajustar = false; AJ.letra = letraVista; $('.cifrado').style.columnCount = ''; $('.e-fin').hidden = false; marcarAjuste(); pintarBotones(); }
      if (hj.id) { if (hj.v) { AJ.hojasZoom = hj.v.zoom(f); guardarAj(); } return; }
      AJ.letra = Math.max(0.6, Math.min(3, +(AJ.letra * f).toFixed(2))); guardarAj(); el.style.setProperty('--letra', AJ.letra);
    }
    // «Ajustar»: la letra más grande que quepa entera, en una, dos o tres columnas. Si no cabe a un tamaño que se lea,
    // se queda como siempre (tu tamaño, y se baja)
    let letraVista = AJ.letra;
    const ajustada = () => AJ.ajustar && !hj.id && !pausa();
    function ajustar() {
      const ci = $('.cifrado'), poner = (v, n) => { el.style.setProperty('--letra', v); ci.style.columnCount = n > 1 ? n : ''; };
      letraVista = AJ.letra;
      $('.e-fin').hidden = !!hj.id;
      poner(AJ.letra, 1);
      if (!ajustada() || !ci.querySelector('.l')) return;
      $('.e-fin').hidden = true;
      const alto = cuerpo.clientHeight - 16, ancho = cuerpo.clientWidth;
      const cabe = sinPartir => {
        if (ci.offsetHeight > alto) return false;
        // los acordes de encima y su letra no se pueden partir: dejarían de cuadrar
        return [...ci.querySelectorAll(sinPartir ? '.l' : '.acordes, .tab, .acordes + .letra')].every(l => l.scrollWidth <= l.clientWidth + 1);
      };
      let mejor = null;
      for (const sinPartir of [true, false]) {
        ci.classList.toggle('sin-partir', sinPartir); ci.classList.toggle('cuadrada', !sinPartir);
        for (let n = 1; n <= (ancho < 640 ? 1 : ancho < 1100 ? 2 : 3); n++) {
          let a = 0.8, b = 2.6;
          poner(a, n);
          if (!cabe(sinPartir)) continue;
          for (let i = 0; i < 7; i++) { const m = (a + b) / 2; poner(m, n); if (cabe(sinPartir)) a = m; else b = m; }
          if (!mejor || a > mejor.a * 1.08) mejor = { a, n };       // más columnas solo si se gana algo
        }
        if (mejor && mejor.a >= 1) break;                          // sin partir ninguna línea se lee bien
      }
      ci.classList.remove('sin-partir', 'cuadrada');
      if (!mejor) { $('.e-fin').hidden = false; poner(AJ.letra, 1); return; }
      letraVista = +mejor.a.toFixed(2);
      poner(Math.floor(mejor.a * 100) / 100, mejor.n);
    }
    const marcarAjuste = () => { const x = document.querySelector('.ajustes-e [name="ajustar"]'); if (x) x.checked = AJ.ajustar; };
    let tAjuste = 0;
    window.addEventListener('resize', () => { clearTimeout(tAjuste); if (!el.hidden) tAjuste = setTimeout(ajustar, 120); });
    function verHoras(si) { $('.e-horas').hidden = !si; if (si) pintarReloj(); }
    function pintarPausa() {
      const p = pausa(); if (!p || !p.seg) return;
      const fin = (st.pausas[st.i] = st.pausas[st.i] || Date.now()) + p.seg * 1000, q = Math.round((fin - Date.now()) / 1000);
      const r = $('.p-resta');
      r.textContent = q > 0 ? D.mmss(q) : '+' + (D.mmss(-q) || '0:00');
      r.classList.toggle('pasada', q <= 0);
      $('.p-hora b').textContent = new Date(fin).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    function pintar() {
      const p = pausa(), c = p ? { titulo: nombreDe(st.ids[st.i]) } : cancion();
      if (!c) return;
      el.className = 'escena tema-' + AJ.tema + (p ? ' en-pausa' : '');
      $('.e-pos').textContent = posicion();
      $('.e-titulo').textContent = c.titulo;
      // un instrumento transpositor lee en su tono, sin cejilla que valga
      const n = (c.semitonos || 0) + AJ.viento, formas = c.formas && c.capo > 0 && !AJ.viento;
      $('.e-tono').hidden = c.tonica == null;
      $('.e-tono span').innerHTML = c.tonica != null ? A.tono(c.tonica, c.menor, n) : '';
      $('.e-capo').innerHTML = AJ.viento ? `<span translate="no">${{ 2: 'Si♭', '-3': 'Mi♭', 7: 'Fa' }[AJ.viento]}</span>` : c.capo ? `<span>Cejilla</span> <b translate="no">${esc(c.capo)}</b>${formas && c.tonica != null ? ` · <span>formas de</span> ${A.tono(c.tonica, c.menor, n - c.capo)}` : ''}` : '';
      $('.e-afin span').textContent = afinacion()[0] ? afinacion()[1] : 'Afinar';
      const pend = p ? 0 : D.ensayo.pendientes(c).length;
      $('.e-ensayo').hidden = !!p;
      $('.e-ensayo span').innerHTML = p ? '' : pend ? `<span>${pend === 1 ? '1 pendiente' : pend + ' pendientes'}</span>` : `<span>${(D.ensayo.ESTADOS.find(x => x[0] === c.estado) || ['', 'Apuntar'])[1]}</span>`;
      pintarMidi();
      $('.e-tempo').hidden = !c.bpm;
      $('.e-tempo b').textContent = c.bpm ? c.bpm + ' BPM' : '';
      $('.e-compas').textContent = c.ritmo && c.bpm ? c.ritmo.nombre : c.compas && c.bpm ? c.compas : '';
      const mias = (c.mio && c.mio.notas) || '';
      $('.e-notas.de-todos').textContent = c.notas || '';
      $('.e-notas.de-todos').hidden = !c.notas;
      $('.e-notas.mias').textContent = mias;
      $('.e-notas.mias').hidden = !mias;
      if (p) $('.cifrado').innerHTML = p.seg ? `<p class="p-resta"></p><p class="p-hora"><span>${esc(trG('Seguimos a las'))}</span> <b></b></p>` : '';
      else $('.cifrado').innerHTML = c.cifrado ? A.html(c.cifrado, n - (formas ? c.capo : 0), { tonica: c.tonica, menor: c.menor, ver: AJ.ver, yo: AJ.yo }) || `<p class="sin-letra">${esc(trG('Sin letra ni acordes'))}</p>` : `<p class="sin-letra">${esc(trG('Sin letra ni acordes'))}</p>`;
      pintarHojas(p ? null : c);
      apuntarTramo();
      const j = siguiente(), s = j >= 0;
      $('.sig').classList.toggle('ultima', !s);
      $('.sig').style.visibility = st.ids.length < 2 && !st.extra ? 'hidden' : '';
      $('.sig-txt b').textContent = s ? nombreDe(st.ids[j]) : '';
      $('.sig-txt small').textContent = s ? (st.k && j >= nMain() && st.i < nMain() ? 'Bises' : 'Siguiente') : (st.ids.length > 1 ? 'Fin del concierto' : '');
      $('.ant').disabled = st.i === 0 && !st.extra;
      $('.desplazar').disabled = !!p;
      pintarPausa();
      pintarMapa(p ? null : c);
      ajustar();
      cuerpo.scrollTop = 0;
      pintarBotones();
    }
    function pintarBotones() {
      const c = pausa() ? null : cancion(), base = !!ba.id, suena = base ? !!ba.rep : Clic.sonando;
      $('.clic').setAttribute('aria-pressed', (base ? conClicBase() : AJ.clic) ? 'true' : 'false');
      $('.clic').disabled = base ? !Pista.vale(ba.pista) : !c || !c.bpm;
      $('.cuenta').disabled = base ? !ba.buf : !c || !c.bpm;
      $('.cuenta').title = base ? 'Base' : 'Cuenta de entrada';
      $('.cuenta').classList.toggle('activo', suena);
      $('.cuenta span').textContent = suena ? 'Parar' : !base ? 'Cuenta' : ba.falta ? 'Falta el audio' : ba.buf ? 'Base' : 'Un momento…';
      $('.cuenta svg').innerHTML = suena ? '<path d="M7 7h10v10H7z"/>' : '<path d="M8 5l11 7-11 7z"/>';
      $('.desplazar').setAttribute('aria-pressed', st.despl ? 'true' : 'false');
      $('.ajustar').setAttribute('aria-pressed', ajustada() ? 'true' : 'false');
      $('.ajustar').disabled = !!hj.id || !!pausa();
      $('.e-vel').hidden = !st.despl;
      if (!c || !c.bpm) $('.luz').classList.remove('late', 'fuerte');
    }
    function latir(fuerte, enCuenta, numero) {
      if (AJ.luz) {
        const l = $('.luz');
        l.classList.remove('late', 'fuerte'); void l.offsetWidth;
        l.classList.add('late'); if (fuerte) l.classList.add('fuerte');
      }
      const k = $('.e-cuenta');
      if (enCuenta) { k.textContent = numero; k.classList.remove('ver'); void k.offsetWidth; k.classList.add('ver'); }
    }
    // ---------- mapa de la canción: en qué parte se va, y la letra detrás ----------
    // ps: partes; i: la de ahora (o desde la que se va a empezar); salto: compás del mapa que suena en el primero tras la cuenta
    const mp = { ps: null, i: 0, n: null, salto: 0, tit: [], suelta: false };
    function pintarMapa(c) {
      const ps = c && AJ.mapa ? D.mapa.leer(c) : null;
      if (!ps || JSON.stringify(ps) !== JSON.stringify(mp.ps)) { mp.i = 0; if (mp.ps && Clic.sonando) Clic.parar(); }
      mp.ps = ps;
      const z = $('.e-mapa'); z.hidden = !ps;
      if (!ps) return;
      const tit = [...el.querySelectorAll('.cifrado .seccion')];
      mp.tit = D.mapa.titulos(ps, tit.map(x => x.textContent)).map(i => tit[i] || null);
      $('.em-l').innerHTML = ps.map((p, i) => `<button type="button" data-i="${i}" style="flex-grow:${Math.max(2, Math.min(24, Number(p.c)))}" title="${esc(p.n)}"><span>${esc(p.n)}</span></button>`).join('');
      verParte(mp.i, 0, Clic.sonando || !!ba.rep);
    }
    function verParte(i, j, sonando) {
      const p = mp.ps && mp.ps[i]; if (!p) return;
      const otra = mp.i !== i; mp.i = i;
      $('.e-tempo b').textContent = Math.round(D.mapa.compas(mp.ps, p.ini + j).marco.bpm) + ' BPM';
      $('.e-compas').textContent = p.ritmo ? p.ritmo.nombre : p.compas || '';
      const c = cancion(), s = mp.ps[i + 1], quedan = p.c - j;
      const tono = p.semi && c && c.tonica != null ? A.tono(c.tonica, c.menor, (c.semitonos || 0) + p.semi + AJ.viento) : '';
      $('.em-a').innerHTML = `<b translate="no">${esc(p.n)}</b> <span translate="no">${sonando ? j + 1 + '/' : ''}${p.c}</span>${tono ? ` <span>${tono}</span>` : ''}`;
      const cerca = sonando && s && quedan <= 2;
      $('.em-s').classList.toggle('ya', !!cerca);
      $('.em-s').innerHTML = s ? `<span>${sonando ? (quedan === 1 ? 'En 1 compás:' : `En ${quedan} compases:`) : 'Después:'}</span> <b translate="no">${esc(s.n)}</b>${s.bpm !== p.bpm || s.fin ? ` <small translate="no">${Math.round(s.bpm)}${s.fin ? '→' + s.fin : ''} BPM</small>` : ''}${s.compas !== p.compas || (s.ritmo || {}).nombre !== (p.ritmo || {}).nombre ? ` <small translate="no">${esc(s.ritmo ? s.ritmo.nombre : s.compas)}</small>` : ''}` : `<span>${sonando ? (quedan === 1 ? 'Acaba en 1 compás' : `Acaba en ${quedan} compases`) : ''}</span>`;
      $('.em-l').querySelectorAll('button').forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); b.classList.toggle('hecha', k < i); });
      mp.tit.forEach(t => t && t.classList.remove('aqui')); if (mp.tit[i]) mp.tit[i].classList.add('aqui');
      if (otra) mp.suelta = false;
    }
    // la letra va con la parte: del título hasta el siguiente, según los compases que lleva
    function seguirLetra(i, j) {
      const t = mp.tit[i];
      if (!t || hj.id || mp.suelta || cuerpo.scrollHeight <= cuerpo.clientHeight + 4) return;
      const arriba = x => x.getBoundingClientRect().top - cuerpo.getBoundingClientRect().top + cuerpo.scrollTop;
      const y = arriba(t), todos = [...el.querySelectorAll('.cifrado .seccion')], sig = todos[todos.indexOf(t) + 1], ci = $('.cifrado');
      const alto = (sig ? arriba(sig) : arriba(ci) + ci.offsetHeight) - y, sobra = Math.max(0, alto - cuerpo.clientHeight * 0.6);
      cuerpo.scrollTo({ top: Math.max(0, y - 12 + sobra * j / Math.max(1, mp.ps[i].c - 1)), behavior: 'smooth' });
    }
    function enCompas(n) {
      const x = mp.ps && D.mapa.compas(mp.ps, n); if (!x) return;
      verParte(x.i, x.j, true); seguirLetra(x.i, x.j);
    }
    ['wheel', 'touchmove'].forEach(t => cuerpo.addEventListener(t, () => { mp.suelta = true; }, { passive: true }));      // si la mueves tú, manda tu dedo hasta la parte siguiente
    $('.em-l').onclick = e => {
      const b = e.target.closest('button'); if (!b || !mp.ps) return;
      const i = Number(b.dataset.i);
      if (ba.rep) return;                                       // con la base sonando manda la base
      if (Clic.sonando && mp.n != null) { mp.salto = mp.ps[i].ini - (mp.n + 1); return; }      // entra en el compás siguiente
      if (Clic.sonando) mp.salto = mp.ps[i].ini;
      mp.suelta = false; verParte(i, 0, false); seguirLetra(i, 0);
    };
    function empezarCuenta() {
      if (ba.id) { lanzarBase(); return; }
      const c = cancion(); if (!c || !c.bpm) return;
      if (Clic.sonando) { Clic.parar(); if (mp.ps) verParte(mp.i, 0, false); pintarBotones(); return; }
      const m = marcoDe(c.bpm, c.compas, c.ritmo);
      st.sono = true;
      if (mp.ps) {       // con mapa: el compás sigue por dentro aunque el clic esté quitado
        const ps = mp.ps; mp.salto = ps[mp.i] ? ps[mp.i].ini : 0;
        desplazar(false);
        Clic.empezar({
          compas: n => { const x = D.mapa.compas(ps, n + mp.salto); return x && x.marco; }, cuentas: Math.max(1, AJ.cuenta), continuo: true, mudo: () => !AJ.clic,
          cada: x => { latir(x.fuerte, x.enCuenta, x.numero); if (!x.enCuenta && x.en === 0) enCompas(x.n + mp.salto); mp.n = x.enCuenta ? null : x.n; },
          fin: pintarBotones,
          alParar: () => { verParte(0, 0, false); pintarBotones(); }
        });
      } else Clic.empezar({
        compas: () => m, cuentas: AJ.cuenta, continuo: AJ.clic,
        cada: x => latir(x.fuerte, x.enCuenta, x.numero),
        fin: () => { pintarBotones(); if (AJ.desplazar && c.duracion && !st.despl) desplazar(true); }
      });
      pintarBotones();
    }
    function ir(i) {
      if (i < 0 || i >= st.ids.length) return;
      dejar(); pararVideo();
      Clic.parar();
      desplazar(false);
      st.extra = null; st.i = i; st.desde = Date.now(); st.sono = false; pararBase(); prepararBase(); pintar(); mandarMidi(); prepararRitmos();
    }
    const atras = () => ir(st.extra ? st.i : st.i - 1);
    // tocar ahora otra canción (del concierto, i es su índice, o del repertorio) y volver después
    function saltar(id, i) {
      if (i === st.i && !st.extra) return;
      const vuelta = st.extra ? st.vuelta : !pausa() && sonoYa() ? siguienteDe(st.i) : st.i;
      if (i != null && i === vuelta) { ir(i); return; }
      dejar(); pararVideo();
      Clic.parar(); desplazar(false);
      st.extra = id; st.vuelta = vuelta; st.desde = Date.now(); st.sono = false;
      if (i != null && i > st.i) st.hechas.add(i);
      pararBase(); prepararBase(); pintar(); mandarMidi(); prepararRitmos();
    }
    function pintarLista() {
      const q = $('.e-buscar').value.trim().toLowerCase(), k = st.k, n = nMain();
      const casa = id => { const c = D.canciones.get(id); return !q || (c && (c.titulo + ' ' + c.artista).toLowerCase().includes(q)); };
      let num = 0;
      const fila = (id, i, conNum) => {
        const p = D.pausa(k, id), c = D.ver(D.canciones.get(id));
        if (!p) num++;
        if (!casa(id)) return '';
        const aqui = i != null && !st.extra ? i === st.i : i == null && id === st.extra;
        const ya = !p && (st.tocadas.has(id) || (aqui && sonoYa()));
        return `<li class="${p ? 'es-pausa' : ''}${aqui ? ' aqui' : ''}${ya ? ' ya' : ''}">
          <button type="button" class="l-ir" data-id="${esc(id)}" ${i != null ? `data-i="${i}"` : ''}><span class="l-n" translate="no">${ya ? '✓' : conNum && !p ? num : ''}</span>
            <span class="l-t" translate="no">${esc(nombreDe(id))}</span>${!p && c.tonica != null ? `<span class="l-m">${A.tono(c.tonica, c.menor, c.semitonos)}</span>` : ''}</button>
          ${i != null ? '<button type="button" class="l-seguir">Seguir desde aquí</button>' : ''}</li>`;
      };
      const grupo = (t, filas) => { const h = filas.join(''); num = 0; return h ? `${t ? `<h3>${t}</h3>` : ''}<ul>${h}</ul>` : ''; };
      const enLista = new Set([...st.ids, ...((k && k.reservas) || [])]);
      const resto = D.lista('titulo').filter(c => !enLista.has(c.id));
      $('.e-lista-c').innerHTML =
        grupo('', (st.ids.length > 1 ? st.ids.slice(0, n) : []).map((id, i) => fila(id, i, true)))
        + grupo('Bises', st.ids.slice(n).map((id, i) => fila(id, n + i, true)))
        + grupo('Reservas', k ? D.items(k, 'reservas').map(id => fila(id, null)) : [])
        + grupo('Repertorio', resto.map(c => fila(c.id, null)))
        || '<p class="e-lista-nota">No hay ninguna canción así.</p>';
    }
    function verLista(si) {
      $('.e-lista').hidden = !si;
      if (!si) { el.focus(); return; }
      $('.e-buscar').value = ''; pintarLista();
      const a = $('.e-lista .aqui'); if (a) a.scrollIntoView({ block: 'center' });
    }
    function avanzar() {
      if (hj.id && AJ.modo === 'pagina') { if (hj.v && !hj.v.avanzar()) ir(siguiente()); return; }
      const max = cuerpo.scrollHeight - cuerpo.clientHeight;
      if (AJ.modo === 'pagina' && cuerpo.scrollTop < max - 4) cuerpo.scrollBy({ top: cuerpo.clientHeight * 0.8, behavior: 'smooth' });
      else ir(siguiente());
    }
    function volver() {
      if (hj.id && AJ.modo === 'pagina') { if (hj.v && !hj.v.volver()) atras(); return; }
      if (AJ.modo === 'pagina' && cuerpo.scrollTop > 4) cuerpo.scrollBy({ top: -cuerpo.clientHeight * 0.8, behavior: 'smooth' });
      else atras();
    }
    // desplazar solo: con la duración de la canción baja toda la letra en ese tiempo; si no, a ritmo de lectura
    function desplazar(si) {
      st.despl = si; cancelAnimationFrame(st.raf); st.ultimo = 0; st.resto = 0;
      if (si) {
        const paso = t => {
          if (!st.despl) return;
          const c = cancion();
          if (st.ultimo) {
            const dt = (t - st.ultimo) / 1000;
            const max = cuerpo.scrollHeight - cuerpo.clientHeight;
            const v = c && c.duracion ? max / c.duracion : 22 * AJ.letra;
            st.resto += v * st.vel * dt;
            if (st.resto >= 1) { const p = Math.floor(st.resto); cuerpo.scrollTop += p; st.resto -= p; }
            if (cuerpo.scrollTop >= max - 1) { st.despl = false; pintarBotones(); return; }
          }
          st.ultimo = t; st.raf = requestAnimationFrame(paso);
        };
        st.raf = requestAnimationFrame(paso);
      }
      pintarBotones();
    }
    function tic() {
      pintarPausa();
      pintarReloj();
    }

    $('.cerrar').onclick = () => cerrar();
    $('.ant').onclick = atras;
    $('.e-tono').onclick = darTono;
    $('.e-afin').onclick = () => afinador(true);
    $('.e-midi').onclick = mandarMidi;
    $('.af-x').onclick = () => afinador(false);
    $('.e-reloj').onclick = () => verHoras($('.e-horas').hidden);
    $('.h-x').onclick = () => verHoras(false);
    $('.h-cero').onclick = () => { st.inicio = Date.now(); pintarReloj(); };
    M.on('oculta', () => { if (af) afinador(false); });
    $('.sig').onclick = () => ir(siguiente());
    $('.e-lista-b').onclick = () => verLista(true);
    $('.e-lista-x').onclick = () => verLista(false);
    $('.e-buscar').oninput = pintarLista;
    $('.e-lista').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); verLista(false); } });
    $('.e-lista-c').onclick = e => {
      const li = e.target.closest('li'), b = li && li.querySelector('.l-ir'); if (!b || !e.target.closest('button')) return;
      const i = b.dataset.i == null ? null : Number(b.dataset.i);
      if (e.target.closest('.l-seguir') || (i != null && D.esPausa(b.dataset.id))) { st.hechas.delete(i); ir(i); }
      else saltar(b.dataset.id, i);
      verLista(false);
    };
    $('.cuenta').onclick = empezarCuenta;
    $('.clic').onclick = () => {
      if (ba.id) {                 // el clic de la base se guarda con ella
        ba.pista = Object.assign({}, ba.pista, { clic: !ba.pista.clic });
        if (ba.rep) ba.rep.conClic(ba.pista.clic);
        Pista.canciones.ponerPista(ba.id, ba.pista).catch(e => console.warn(e));
        pintarBotones(); return;
      }
      AJ.clic = !AJ.clic; guardarAj();
      if (Clic.sonando && !mp.ps) { Clic.parar(); if (AJ.clic) empezarCuenta(); }
      pintarBotones();
    };
    $('.desplazar').onclick = () => desplazar(!st.despl);

    // ---------- grabar el ensayo (Lito, 20-dic): micrófono + clic a Mis grabaciones ----------
    const G = window.Grabacion;
    const gr = { rec: null, reloj: 0, ocupado: false, nombre: '', datos: null };
    const trG = t => (window.I18N ? I18N.t(t) : t);
    function pintarGrabar() {
      const b = $('.grabar');
      b.setAttribute('aria-pressed', gr.rec ? 'true' : 'false');
      $('.video').disabled = !!gr.rec;   // o sonido o vídeo
      $('.grabar-txt').textContent = gr.rec ? G.mmss(gr.rec.segundos()) + ' / ' + G.mmss(G.MAX_SEG || 600) : trG('Grabar');
    }
    // qué canción suena en cada momento de la grabación (para la curva de tempo)
    function apuntarTramo() {
      if (!gr.rec || !gr.datos || !gr.datos.tramos) return;
      const c = pausa() ? null : cancion(), l = gr.datos.tramos, u = l[l.length - 1], id = c ? c.id : null;
      if (u ? u.id === id : !c) return;
      l.push({ t: Math.max(0, Math.round(gr.rec.segundos() * 10) / 10), id, titulo: c ? c.titulo : '', bpm: c && c.bpm || null });
    }
    async function grabarEnsayo() {
      if (gr.ocupado || vi.v) return;
      if (gr.rec) { pararEnsayo(); return; }
      gr.ocupado = true;
      try {
        const ctx = M.ctx();
        const flujo = await G.microfono();
        const c = cancion();
        gr.nombre = trG('Ensayo') + ' · ' + (st.ids.length > 1 && st.nombre ? st.nombre : (c && c.titulo) || 'Directo');
        gr.datos = { app: 'directo', concierto: st.nombre || null, canciones: st.ids.map(id => (D.canciones.get(id) || {}).titulo).filter(Boolean).slice(0, 40), tramos: [] };
        // el clic de la app y, si hay, la base (sin su clic)
        gr.fuente = ctx.createGain(); gr.de = [M.salida, Pista.mesa(ctx).musica];
        gr.de.forEach(n => n.connect(gr.fuente));
        gr.rec = await G.grabar({ ctx, fuente: gr.fuente, flujo, maxSeg: G.MAX_SEG || 600,
          alLimite: () => { pararEnsayo(); if (G.aviso) G.aviso(trG('Máximo 10 minutos por grabación')); } });
        if (G.consejoAuriculares) G.consejoAuriculares();
        gr.reloj = setInterval(pintarGrabar, 250);
        apuntarTramo();
      } catch (e) { M.aviso((e && e.message) || String(e), 5000); gr.rec = null; }
      gr.ocupado = false;
      pintarGrabar();
    }
    async function pararEnsayo() {
      const r = gr.rec; if (!r || gr.ocupado) return;
      gr.ocupado = true; gr.rec = null; clearInterval(gr.reloj); pintarGrabar();
      const ctx = M.ctx();
      const toma = await r.parar((ctx.outputLatency || 0) + (ctx.baseLatency || 0));
      gr.de.forEach(n => { try { n.disconnect(gr.fuente); } catch (e) {} });
      gr.ocupado = false;
      G.panel(toma, { nombre: gr.nombre, datos: gr.datos, fuenteNombre: 'Clic', clave: M.APP.prefijo || 'musica-directo',
        texto: 'Directo · ' + location.origin + location.pathname });
    }
    if (G && G.grabar && G.panel) { $('.grabar').hidden = false; $('.grabar').onclick = grabarEnsayo; }
    // ---------- grabar el ensayo en vídeo (Lito, 22-dic): una canción por vídeo; al empezar, la cámara se queda en un recuadro
    // y al pasar de canción se guarda solo. Se ven en la ficha de la canción (repertorio.js) ----------
    const vi = { v: null, reloj: 0, segundos: null, ocupado: false };
    function pintarVideo() {
      const b = $('.video');
      b.setAttribute('aria-pressed', vi.segundos ? 'true' : 'false');
      b.disabled = vi.ocupado;
      $('.grabar').disabled = !!vi.v;
      $('.video-txt').textContent = vi.segundos ? G.mmss(vi.segundos()) : trG('Vídeo');
    }
    function pararVideo() { const v = vi.v; if (v) { if (vi.segundos) v.parar(); else v.cerrar(); } }
    async function grabarVideo() {
      if (vi.v) { pararVideo(); return; }
      if (vi.ocupado || gr.rec || gr.ocupado || !cancion() || pausa()) return;
      vi.ocupado = true; pintarVideo();
      try {
        const V = await D.videos.preparar();
        if (el.hidden) { vi.ocupado = false; pintarVideo(); return; }
        vi.v = await V.grabar({
          ctx: M.ctx(), fuente: Pista.mesa(M.ctx()).musica,   // la base sí; el clic no
          en: el, mini: true, maxSeg: G.MAX_SEG,
          nombre: () => trG('Ensayo') + ' · ' + cancion().titulo,
          datos: () => ({ app: 'directo', ensayo: idActual() }),
          alGrabar(s) { vi.segundos = s; vi.reloj = setInterval(pintarVideo, 250); pintarVideo(); el.focus(); },
          alGuardar(id, e) { if (e) M.aviso(e.message, 9000); else if (id) M.aviso(trG('Vídeo guardado. Lo tienes en la ficha de la canción.'), 5000); },
          alCerrar: finVideo
        });
      } catch (e) { console.warn(e); M.aviso(trG('No se ha podido encender la cámara. Cierra otras apps que la estén usando y prueba otra vez.'), 5000); }
      vi.ocupado = false; pintarVideo();
    }
    function finVideo() { clearInterval(vi.reloj); vi.v = vi.segundos = null; pintarVideo(); }
    if (D.videos.puede) { $('.video').hidden = false; $('.video').onclick = grabarVideo; }
    $('.lento').onclick = () => { st.vel = Math.max(0.3, st.vel / 1.2); };
    $('.rapido').onclick = () => { st.vel = Math.min(4, st.vel * 1.2); };
    $('.ajustar').onclick = () => { AJ.ajustar = !AJ.ajustar; guardarAj(); marcarAjuste(); desplazar(false); ajustar(); cuerpo.scrollTop = 0; pintarBotones(); };
    $('.letra-menos').onclick = () => tamano(1 / 1.12);
    $('.letra-mas').onclick = () => tamano(1.12);
    $('.e-oscura').onclick = () => { AJ.hojasOscuras = !AJ.hojasOscuras; guardarAj(); oscurecer(); };
    $('.e-ensayo').onclick = () => {
      const c = D.canciones.get(idActual()); if (!c) return;
      // si se está grabando el ensayo, lo apuntado queda también en su minuto de la grabación
      const t = gr.rec ? gr.rec.segundos() : null;
      D.ensayo.hoja(c, { en: el, alApuntar: x => { if (gr.rec && gr.datos) (gr.datos.apuntes = gr.datos.apuntes || []).push({ t: Math.max(0, Math.round(t == null ? gr.rec.segundos() : t)), texto: c.titulo + ': ' + x }); } });
    };
    $('.e-vista').onclick = () => {
      const c = D.canciones.get(idActual()); if (!c) return;
      if (c.vista === 'letra') delete c.vista; else c.vista = 'letra';
      desplazar(false); D.guardar(c);            // guardar avisa y vuelve a pintar
    };
    cuerpo.addEventListener('click', e => {
      const b = e.target.closest('.ac[data-ac]');
      if (b) { A.tocar(b.dataset.ac, { n: -AJ.viento }); return; }      // suena el de verdad, no el escrito
      if (!AJ.tocar) return;
      const r = cuerpo.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (x < 0.3) volver(); else if (x > 0.7) avanzar();
    });

    function abrir(ids, i, nombre, k) {
      // si has salido un momento a mitad del concierto, el reloj y lo ya tocado siguen
      const sigue = !!k && !!st.k && k.id === st.k.id && st.tocadas.size > 0 && Date.now() - st.cierre < 15 * 60000;
      if (!sigue) { st.tocadas = new Set(); st.inicio = st.sesion = Date.now(); }
      verHoras(false);
      hj.rota = null;
      st.k = k || null; st.extra = null; st.hechas = new Set(); st.pausas = {}; st.desde = Date.now(); st.sono = false;
      $('.e-lista').hidden = true;
      st.ids = ids; st.i = i || 0; st.nombre = nombre || ''; st.vel = 1;
      el.hidden = false;
      document.documentElement.classList.add('en-escena');
      conMidi = !!(S && (S.elegida() || {}).conectada);
      prepararBase(true); pintar(); mandarMidi(); prepararRitmos();
      tic(); st.reloj = setInterval(tic, 1000);
      M.despierto(true);
      try { if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: 'hide' })
        // si se cierra antes de llegar a pantalla completa, se sale de ella
        .then(() => { if (el.hidden && document.fullscreenElement) return document.exitFullscreen(); }).catch(() => {}); } catch (e) {}
      history.pushState({ escena: 1 }, '');
      el.focus();
    }
    function cerrar(desdeHistoria) {
      if (el.hidden) return;
      dejar(); st.cierre = Date.now();
      if (af) afinador(false);
      Clic.parar(); soltarBase(); desplazar(false); quitarHojas();
      clearInterval(st.reloj);
      if (gr.rec) pararEnsayo();
      pararVideo();
      el.hidden = true;
      document.documentElement.classList.remove('en-escena');
      M.despierto(false);
      try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
      if (!desdeHistoria && history.state && history.state.escena) history.back();
    }
    window.addEventListener('popstate', () => cerrar(true));
    M.on('canciones', () => { if (!el.hidden) { const y = cuerpo.scrollTop; prepararBase(); pintar(); cuerpo.scrollTop = y; } });
    el.tabIndex = -1;
    return { el, abrir, cerrar, darTono, get enLista() { return !$('.e-lista').hidden; }, verLista, get afinando() { return !!af; }, afinador, avanzar, volver, empezarCuenta, pararBase, pintarBotones, get abierta() { return !el.hidden; },
      clic() { $('.clic').click(); } };
  }

  D.escena = {
    abrir(ids, i, nombre, k) { if (!E) E = crear(); E.abrir(ids, i, nombre, k); },
    probarClic: () => Clic.empezar({ compas: () => marcoDe(100, '4/4'), cuentas: 1 })
  };

  // ---------- pedal: teclas y MIDI ----------
  let aprendiendo = null, alPedal = null;
  function pedal(codigo, e) {
    if (aprendiendo) {
      if (codigo === 'Escape') { aprendiendo(null); return true; }
      aprendiendo(codigo); return true;
    }
    if (alPedal) alPedal(codigo);
    if (!E || !E.abierta) return codigo !== 'Escape' && !!D.pruebaPedal && D.pruebaPedal(codigo, (ACCIONES.find(x => x[0] === accionDe(codigo)) || [])[1]);
    if (codigo === 'Escape') { if (E.afinando) E.afinador(false); else if (E.enLista) E.verLista(false); else E.cerrar(); return true; }
    const a = accionDe(codigo);
    if (E.afinando) { if (a) E.afinador(false); return !!a; }     // cualquier pisada cierra el afinador
    if (E.enLista) return false;
    if (a === 'avanzar') E.avanzar();
    else if (a === 'volver') E.volver();
    else if (a === 'cuenta') E.empezarCuenta();
    else if (a === 'clic') E.clic();
    else if (a === 'tono') E.darTono();
    else if (a === 'afinar') E.afinador(true);
    else return false;
    return true;
  }
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const enCampo = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
    if (enCampo && !aprendiendo) return;
    if (e.target.closest && e.target.closest('dialog') && !aprendiendo) return;      // una ventana encima del escenario se lleva sus teclas
    // en escena, la barra espaciadora no pulsa el botón que tenga el foco
    const codigo = e.code || e.key;
    if (!E || !E.abierta) { if (!aprendiendo && !alPedal && !D.pruebaPedal) return; }
    if (pedal(codigo, e)) e.preventDefault();
  }, true);

  let midi = null;
  async function usarMidi() {
    if (!navigator.requestMIDIAccess) throw new Error('Este navegador no tiene MIDI. Prueba con Chrome o Edge.');
    midi = midi || await navigator.requestMIDIAccess();
    const enganchar = () => midi.inputs.forEach(inp => {
      inp.onmidimessage = m => {
        const [s, d1, d2] = m.data, tipo = s & 0xf0;
        if (tipo === 0xB0 && d2 >= 64) pedal('MIDI CC ' + d1);
        else if (tipo === 0x90 && d2 > 0) pedal('MIDI nota ' + d1);
        else if (tipo === 0xC0) pedal('MIDI PC ' + d1);
      };
    });
    enganchar(); midi.onstatechange = enganchar;
    return [...midi.inputs.values()].map(i => i.name);
  }
  if (M.ajustes.get('midi', false)) usarMidi().catch(() => {});

  // ---------- utilidad «Escenario y pedal» ----------
  const ACCIONES = [['avanzar', 'Avanzar'], ['volver', 'Volver'], ['cuenta', 'Cuenta de entrada'], ['clic', 'Clic sí o no'], ['tono', 'Dar el tono'], ['afinar', 'Afinador']];
  M.registrar({
    id: 'escenario', titulo: 'Escenario y pedal', icono: ICONO,
    resumen: 'Cómo se ve y suena el modo escenario, y tu pedal para pasar páginas y canciones sin manos.',
    crear(caja) {
      caja.innerHTML = `
        <div class="ajustes-e">
          <details class="plegado"><summary>Mi instrumento</summary>
            <p class="nota">Vale para todas las canciones y solo en este aparato.</p>
            <label class="si"><input type="radio" name="ver" value="todo"> Ver letra y acordes</label>
            <label class="si"><input type="radio" name="ver" value="letra"> Solo la letra (para cantar)</label>
            <label class="si"><input type="radio" name="ver" value="acordes"> Solo las partes y los acordes (bajo, teclas, viento…)</label>
            <label class="bloque-campo">Cantas como<input name="yo" list="e-voces" maxlength="30" autocomplete="off" placeholder="Tu nombre en las letras"></label>
            <datalist id="e-voces"></datalist>
            <p class="nota">En las letras que dicen quién canta, tus frases destacan y las de los demás se apagan.</p>
            <label class="fila">Lees en <select name="viento">${VIENTOS.map(([n, t]) => `<option value="${n}">${t}</option>`).join('')}</select></label>
            <p class="nota">Si ya habías puesto «Mi transporte» en alguna canción, quítalo para no transportar dos veces.</p>
          </details>
          <details class="plegado"><summary>Al avanzar</summary>
            <label class="si"><input type="radio" name="modo" value="pagina"> Baja la letra y, al final, pasa a la siguiente canción</label>
            <label class="si"><input type="radio" name="modo" value="cancion"> Pasa directamente a la siguiente canción</label>
            <label class="si"><input type="checkbox" name="tocar"> Tocar a los lados de la letra también avanza o vuelve</label>
          </details>
          <details class="plegado"><summary>Cuenta y clic</summary>
            <label class="fila">Compases de cuenta <select name="cuenta"><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="4">4</option></select></label>
            <label class="si"><input type="checkbox" name="clic"> Clic durante toda la canción (con auriculares)</label>
            <label class="si"><input type="checkbox" name="luz"> Luz que late al tempo</label>
            <label class="si"><input type="checkbox" name="mapa"> Seguir el mapa de la canción, si lo tiene</label>
            <label class="si"><input type="checkbox" name="desplazar"> Bajar la letra sola al acabar la cuenta (si la canción tiene duración)</label>
            <label class="fila">Volumen del clic <input type="range" name="vol" min="0.1" max="1" step="0.05"></label>
            <button type="button" class="boton probar-clic">Probar el clic</button>
          </details>
          <details class="plegado"><summary>Pantalla</summary>
            <label class="si"><input type="radio" name="tema" value="noche"> Noche: letras claras sobre negro</label>
            <label class="si"><input type="radio" name="tema" value="dia"> Día: negro sobre blanco, para tocar al sol</label>
            <label class="si"><input type="checkbox" name="ajustar"> Ajustar: la letra llena la pantalla cuando cabe entera</label>
            <label class="fila">Tamaño de la letra <input type="range" name="letra" min="0.6" max="3" step="0.05"></label>
          </details>
        </div>
        <details class="plegado"><summary>Clic en un oído</summary>
        <p class="nota">Para canciones con base: vincula su audio en la ficha de la canción y marca «Tocar este audio en el escenario».</p>
        <div class="oidos"></div>
        </details>
        <details class="plegado"><summary>Tu pedal</summary>
        <p class="nota">Los pedales Bluetooth para pasar páginas funcionan como un teclado: empareja el pedal con el móvil o el ordenador y ya está. Por defecto, Avanzar = Av Pág, → o ↓ y Volver = Re Pág, ← o ↑. Si el tuyo manda otras teclas, enséñaselas aquí.</p>
        <div class="pedal">
          <div class="pedal-prueba" aria-live="polite"><span class="etiqueta">Pisa el pedal</span><b class="ultima" translate="no">—</b><span class="hace"></span></div>
          <ul class="acciones">${ACCIONES.map(([id, t]) => `<li><span>${t}</span><span class="teclas-a" translate="no" data-a="${id}"></span><button type="button" class="boton ensenar" data-a="${id}">Enseñar</button></li>`).join('')}</ul>
          <div class="fila-botones">
            <button type="button" class="enlace olvidar">Volver a las teclas de siempre</button>
            <button type="button" class="boton midi">Usar un pedal MIDI</button>
          </div>
          <p class="nota midi-estado"></p>
        </div>
        </details>
        <details class="plegado"><summary>Cambio de sonido por MIDI</summary>
        <p class="nota">Al llegar a cada canción, tu pedalera o teclado cambia a su sonido. El número se pone en la ficha de la canción.</p>
        <div class="midi-salida"></div>
        </details>`;
      if (window.MidiSalida) MidiSalida.listo.then(() => MidiSalida.ajustes(caja.querySelector('.midi-salida')));
      Pista.oidos(caja.querySelector('.oidos'), { clase: 'boton', concierto: true });
      const f = n => caja.querySelector(`[name="${n}"]`);
      caja.querySelectorAll('[name="modo"]').forEach(r => { r.checked = r.value === AJ.modo; });
      caja.querySelectorAll('[name="tema"]').forEach(r => { r.checked = r.value === AJ.tema; });
      caja.querySelectorAll('[name="ver"]').forEach(r => { r.checked = r.value === AJ.ver; });
      f('viento').value = String(AJ.viento);
      f('yo').value = AJ.yo;
      f('yo').addEventListener('focus', () => { caja.querySelector('#e-voces').innerHTML = D.voces().map(x => `<option value="${esc(x)}">`).join(''); });
      f('tocar').checked = AJ.tocar; f('ajustar').checked = AJ.ajustar; f('clic').checked = AJ.clic; f('luz').checked = AJ.luz; f('desplazar').checked = AJ.desplazar;
      f('cuenta').value = String(AJ.cuenta); f('vol').value = AJ.vol; f('letra').value = AJ.letra;
      caja.querySelector('.ajustes-e').addEventListener('input', e => {
        const t = e.target;
        if (t.type === 'radio') AJ[t.name] = t.value;
        else if (t.type === 'checkbox') AJ[t.name] = t.checked;
        else if (t.name === 'cuenta') AJ.cuenta = Number(t.value);
        else if (t.name === 'yo') AJ.yo = t.value.trim();
        else if (t.name) AJ[t.name] = Number(t.value);
        guardarAj();
      });
      caja.querySelector('.probar-clic').onclick = D.escena.probarClic;

      const ultima = caja.querySelector('.ultima'), hace = caja.querySelector('.hace');
      function pintarTeclas() {
        caja.querySelectorAll('.teclas-a').forEach(s => {
          const a = s.dataset.a;
          const def = Object.keys(POR_DEFECTO).filter(k => POR_DEFECTO[k] === a && !AJ.aprendidas[k]);
          const apr = Object.keys(AJ.aprendidas).filter(k => AJ.aprendidas[k] === a);
          s.innerHTML = apr.map(k => `<kbd class="nueva">${esc(k)}</kbd>`).join('') + def.map(k => `<kbd>${esc(k)}</kbd>`).join('') || '—';
        });
      }
      pintarTeclas();
      // ver qué manda el pedal (solo mientras esta parte está a la vista)
      let tHace = 0;
      alPedal = codigo => {
        if (!caja.isConnected) return;
        ultima.textContent = codigo;
        const a = accionDe(codigo);
        hace.textContent = a ? '→ ' + (window.I18N ? I18N.t((ACCIONES.find(x => x[0] === a) || [a, a])[1]) : (ACCIONES.find(x => x[0] === a) || [a, a])[1]) : '';
        ultima.classList.remove('pisa'); void ultima.offsetWidth; ultima.classList.add('pisa');
        clearTimeout(tHace);
      };
      caja.querySelectorAll('.ensenar').forEach(b => b.addEventListener('click', () => {
        const a = b.dataset.a;
        caja.querySelectorAll('.ensenar').forEach(x => x.classList.remove('escucha'));
        b.classList.add('escucha'); b.textContent = 'Pisa el pedal…';
        aprendiendo = codigo => {
          aprendiendo = null;
          b.classList.remove('escucha'); b.textContent = 'Enseñar';
          if (!codigo) return;
          AJ.aprendidas[codigo] = a; guardarAj(); pintarTeclas();
          ultima.textContent = codigo;
          M.aviso('Aprendido');
        };
      }));
      caja.querySelector('.olvidar').onclick = () => { AJ.aprendidas = {}; guardarAj(); pintarTeclas(); };
      caja.querySelector('.midi').onclick = async () => {
        const est = caja.querySelector('.midi-estado');
        try {
          const n = await usarMidi(); M.ajustes.set('midi', true);
          est.textContent = n.length ? 'MIDI: ' + n.join(', ') : 'Conecta el pedal MIDI y vuelve a pulsar.';
        } catch (e) { est.textContent = e.message || String(e); }
      };
    }
  });
})();
