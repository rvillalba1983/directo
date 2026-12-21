/*
 * escena.js — Directo: modo escenario y pedal (nivel 3).
 *
 * D.escena.abrir(ids, indice, nombre): pantalla completa con la canción en grande (letra y acordes),
 * tono, cejilla, tempo con luz que late, notas, siguiente canción, reloj y tiempo de concierto.
 * Cuenta de entrada y clic (con la pantalla bloqueada sigue sonando), desplazar la letra solo,
 * letra más grande o más pequeña, tema de noche o de día. Pantalla siempre encendida.
 * Pedal: cualquier pedal Bluetooth que haga de teclado (pasa páginas: AirTurn, PageFlip, Donner, M-Vave…)
 * o un pedal MIDI. Avanzar baja la letra y, al final, pasa a la siguiente; Volver al revés.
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
    desplazar: true, aprendidas: {} }, M.ajustes.get('escena', {}));
  const guardarAj = () => M.ajustes.set('escena', AJ);

  function accionDe(codigo) {
    if (AJ.aprendidas[codigo]) return AJ.aprendidas[codigo];
    return POR_DEFECTO[codigo] || null;
  }

  // ---------- clic y cuenta de entrada ----------
  const Clic = (function () {
    let vivo = false, siguiente = 0, pulso = 0, tid = 0, bpm = 100, porCompas = 4, cuentaHasta = 0, seguir = false, alAcabar = null, enCada = null;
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
      n.connect(bp); bp.connect(gn); gn.connect(M.salida); n.start(t);
      const o = ctx.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(fuerte ? 1250 : 950, t); o.frequency.exponentialRampToValueAtTime(fuerte ? 600 : 480, t + 0.03);
      const go = ctx.createGain(); go.gain.setValueAtTime(vol * 0.55, t); go.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);
      o.connect(go); go.connect(M.salida); o.start(t); o.stop(t + 0.06);
    }
    function programar() {
      const ctx = M.ctx();
      const cuando = t => Math.max(0, (t - ctx.currentTime) * 1000);
      while (vivo && siguiente < ctx.currentTime + 0.12) {
        if (!seguir && pulso >= cuentaHasta) {
          vivo = false;
          const f = alAcabar; alAcabar = null;
          setTimeout(() => { if (window.Movil) Movil.sonando(false); if (f) f(); }, cuando(siguiente));
          break;
        }
        if (seguir && pulso === cuentaHasta && alAcabar) { const f = alAcabar; alAcabar = null; setTimeout(f, cuando(siguiente)); }
        const enCompas = pulso % porCompas, p = pulso, t = siguiente, enCuenta = pulso < cuentaHasta;
        golpe(t, enCompas === 0);
        setTimeout(() => { if (enCada) enCada(p, enCompas, enCuenta); }, cuando(t));
        pulso++;
        siguiente += 60 / bpm;
      }
      if (vivo) tid = setTimeout(programar, 25);
    }
    return {
      // o: {bpm, porCompas, compases (de cuenta), continuo, cada(pulso, enCompas, enCuenta), fin()}
      empezar(o) {
        this.parar();
        const ctx = M.ctx();
        bpm = o.bpm; porCompas = o.porCompas || 4; cuentaHasta = Math.max(0, o.compases || 0) * porCompas;
        seguir = !!o.continuo; enCada = o.cada; alAcabar = o.fin || null;
        if (!seguir && !cuentaHasta) return;
        pulso = 0; siguiente = ctx.currentTime + 0.08; vivo = true;
        if (window.Movil) Movil.sonando(true, 'Directo');
        programar();
      },
      parar() { vivo = false; clearTimeout(tid); if (window.Movil) Movil.sonando(false); },
      get sonando() { return vivo; },
      ajustarBpm(b) { bpm = b; }
    };
  })();
  M.on('parar-todo', () => { Clic.parar(); if (E) E.pintarBotones(); });

  function porCompasDe(compas) {
    const [n, d] = String(compas || '4/4').split('/').map(Number);
    if (d === 8 && n % 3 === 0) return n / 3;
    return n || 4;
  }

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
        <span class="e-pos" translate="no"></span>
        <h2 class="e-titulo" translate="no"></h2>
        <span class="e-reloj" translate="no"><b class="hora"></b><small class="lleva"></small></span>
      </header>
      <div class="e-datos">
        <span class="e-tono"></span><span class="e-capo"></span>
        <span class="e-tempo"><i class="luz" aria-hidden="true"></i><b translate="no"></b></span>
        <span class="e-compas" translate="no"></span>
      </div>
      <p class="e-notas de-todos" translate="no"></p>
      <p class="e-notas mias" translate="no"></p>
      <div class="e-cuerpo"><div class="cifrado grande" translate="no"></div><div class="e-fin"></div></div>
      <div class="e-cuenta" aria-hidden="true" translate="no"></div>
      <footer class="e-pie">
        <div class="e-herr">
          <button type="button" class="e-t clic" aria-pressed="false" title="Clic durante la canción"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 21h8l-2.6-15h-2.8z"/><path d="M12 15l5-9"/></svg><span>Clic</span></button>
          <button type="button" class="e-t grabar" aria-pressed="false" title="Grabar el ensayo (micrófono y clic)" hidden><i class="punto" aria-hidden="true"></i><span class="grabar-txt">Grabar</span></button>
          <button type="button" class="e-t desplazar" aria-pressed="false" title="Desplazar la letra sola"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M6 14l6 6 6-6"/></svg><span>Bajar sola</span></button>
          <span class="e-vel" hidden><button type="button" class="e-t lento" aria-label="Más despacio"><b aria-hidden="true">−</b><span>Más lenta</span></button><button type="button" class="e-t rapido" aria-label="Más deprisa"><b aria-hidden="true">＋</b><span>Más rápida</span></button></span>
          <button type="button" class="e-t letra-menos" aria-label="Letra más pequeña"><b aria-hidden="true" translate="no">A−</b><span>Letra</span></button>
          <button type="button" class="e-t letra-mas" aria-label="Letra más grande"><b aria-hidden="true" translate="no">A＋</b><span>Letra</span></button>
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
    const st = { ids: [], i: 0, nombre: '', inicio: 0, despl: false, vel: 1, ultimo: 0, raf: 0, reloj: 0 };

    function cancion() { return D.ver(D.canciones.get(st.ids[st.i])); }
    function pintar() {
      const c = cancion();
      if (!c) return;
      el.className = 'escena tema-' + AJ.tema;
      el.style.setProperty('--letra', AJ.letra);
      $('.e-pos').textContent = st.ids.length > 1 ? (st.i + 1) + '/' + st.ids.length : '';
      $('.e-titulo').textContent = c.titulo;
      const n = c.semitonos || 0, formas = c.formas && c.capo > 0;
      $('.e-tono').innerHTML = c.tonica != null ? A.tono(c.tonica, c.menor, n) : '';
      $('.e-capo').innerHTML = c.capo ? `<span>Cejilla</span> <b translate="no">${c.capo}</b>${formas && c.tonica != null ? ` · <span>formas de</span> ${A.tono(c.tonica, c.menor, n - c.capo)}` : ''}` : '';
      $('.e-tempo').hidden = !c.bpm;
      $('.e-tempo b').textContent = c.bpm ? c.bpm + ' BPM' : '';
      $('.e-compas').textContent = c.compas && c.bpm ? c.compas : '';
      const mias = (c.mio && c.mio.notas) || '';
      $('.e-notas.de-todos').textContent = c.notas || '';
      $('.e-notas.de-todos').hidden = !c.notas;
      $('.e-notas.mias').textContent = mias;
      $('.e-notas.mias').hidden = !mias;
      $('.cifrado').innerHTML = c.cifrado ? A.html(c.cifrado, n - (formas ? c.capo : 0), { tonica: c.tonica, menor: c.menor }) : '<p class="sin-letra">Sin letra ni acordes</p>';
      const s = D.canciones.get(st.ids[st.i + 1]);
      $('.sig').classList.toggle('ultima', !s);
      $('.sig').style.visibility = st.ids.length < 2 ? 'hidden' : '';
      $('.sig-txt b').textContent = s ? s.titulo : '';
      $('.sig-txt small').textContent = s ? 'Siguiente' : (st.ids.length > 1 ? 'Fin del concierto' : '');
      $('.ant').disabled = st.i === 0;
      $('.cuenta').disabled = !c.bpm;
      $('.clic').disabled = !c.bpm;
      cuerpo.scrollTop = 0;
      pintarBotones();
    }
    function pintarBotones() {
      const c = cancion();
      $('.clic').setAttribute('aria-pressed', AJ.clic ? 'true' : 'false');
      $('.cuenta').classList.toggle('activo', Clic.sonando);
      $('.cuenta span').textContent = Clic.sonando ? 'Parar' : 'Cuenta';
      $('.cuenta svg').innerHTML = Clic.sonando ? '<path d="M7 7h10v10H7z"/>' : '<path d="M8 5l11 7-11 7z"/>';
      $('.desplazar').setAttribute('aria-pressed', st.despl ? 'true' : 'false');
      $('.e-vel').hidden = !st.despl;
      if (!c || !c.bpm) $('.luz').classList.remove('late', 'fuerte');
    }
    function latir(enCompas, enCuenta, numero) {
      if (AJ.luz) {
        const l = $('.luz');
        l.classList.remove('late', 'fuerte'); void l.offsetWidth;
        l.classList.add('late'); if (enCompas === 0) l.classList.add('fuerte');
      }
      const k = $('.e-cuenta');
      if (enCuenta) { k.textContent = numero; k.classList.remove('ver'); void k.offsetWidth; k.classList.add('ver'); }
    }
    function empezarCuenta() {
      const c = cancion(); if (!c || !c.bpm) return;
      if (Clic.sonando) { Clic.parar(); pintarBotones(); return; }
      const pc = porCompasDe(c.compas);
      Clic.empezar({
        bpm: c.bpm, porCompas: pc, compases: AJ.cuenta, continuo: AJ.clic,
        cada: (p, enCompas, enCuenta) => latir(enCompas, enCuenta, enCompas + 1),
        fin: () => { pintarBotones(); if (AJ.desplazar && c.duracion && !st.despl) desplazar(true); }
      });
      pintarBotones();
    }
    function ir(i) {
      if (i < 0 || i >= st.ids.length) return;
      Clic.parar();
      desplazar(false);
      st.i = i; pintar();
    }
    function avanzar() {
      const max = cuerpo.scrollHeight - cuerpo.clientHeight;
      if (AJ.modo === 'pagina' && cuerpo.scrollTop < max - 4) cuerpo.scrollBy({ top: cuerpo.clientHeight * 0.8, behavior: 'smooth' });
      else if (st.i < st.ids.length - 1) ir(st.i + 1);
    }
    function volver() {
      if (AJ.modo === 'pagina' && cuerpo.scrollTop > 4) cuerpo.scrollBy({ top: -cuerpo.clientHeight * 0.8, behavior: 'smooth' });
      else if (st.i > 0) ir(st.i - 1);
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
      const d = new Date();
      $('.hora').textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      $('.lleva').textContent = st.ids.length > 1 ? D.mmss(Math.max(1, (Date.now() - st.inicio) / 1000)) : '';
    }

    $('.cerrar').onclick = () => cerrar();
    $('.ant').onclick = () => ir(st.i - 1);
    $('.sig').onclick = () => ir(st.i + 1);
    $('.cuenta').onclick = empezarCuenta;
    $('.clic').onclick = () => {
      AJ.clic = !AJ.clic; guardarAj();
      if (Clic.sonando) { Clic.parar(); if (AJ.clic) empezarCuenta(); }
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
      $('.grabar-txt').textContent = gr.rec ? G.mmss(gr.rec.segundos()) + ' / ' + G.mmss(G.MAX_SEG || 600) : trG('Grabar');
    }
    async function grabarEnsayo() {
      if (gr.ocupado) return;
      if (gr.rec) { pararEnsayo(); return; }
      gr.ocupado = true;
      try {
        const ctx = M.ctx();
        const flujo = await G.microfono();
        const c = cancion();
        gr.nombre = trG('Ensayo') + ' · ' + (st.ids.length > 1 && st.nombre ? st.nombre : (c && c.titulo) || 'Directo');
        gr.datos = { app: 'directo', concierto: st.nombre || null, canciones: st.ids.map(id => (D.canciones.get(id) || {}).titulo).filter(Boolean).slice(0, 40) };
        gr.rec = await G.grabar({ ctx, fuente: M.salida, flujo, maxSeg: G.MAX_SEG || 600,
          alLimite: () => { pararEnsayo(); if (G.aviso) G.aviso(trG('Máximo 10 minutos por grabación')); } });
        if (G.consejoAuriculares) G.consejoAuriculares();
        gr.reloj = setInterval(pintarGrabar, 250);
      } catch (e) { M.aviso((e && e.message) || String(e), 5000); gr.rec = null; }
      gr.ocupado = false;
      pintarGrabar();
    }
    async function pararEnsayo() {
      const r = gr.rec; if (!r || gr.ocupado) return;
      gr.ocupado = true; gr.rec = null; clearInterval(gr.reloj); pintarGrabar();
      const ctx = M.ctx();
      const toma = await r.parar((ctx.outputLatency || 0) + (ctx.baseLatency || 0));
      gr.ocupado = false;
      G.panel(toma, { nombre: gr.nombre, datos: gr.datos, fuenteNombre: 'Clic', clave: M.APP.prefijo || 'musica-directo',
        texto: 'Directo · ' + location.origin + location.pathname });
    }
    if (G && G.grabar && G.panel) { $('.grabar').hidden = false; $('.grabar').onclick = grabarEnsayo; }
    $('.lento').onclick = () => { st.vel = Math.max(0.3, st.vel / 1.2); };
    $('.rapido').onclick = () => { st.vel = Math.min(4, st.vel * 1.2); };
    $('.letra-menos').onclick = () => { AJ.letra = Math.max(0.6, +(AJ.letra / 1.12).toFixed(2)); guardarAj(); el.style.setProperty('--letra', AJ.letra); };
    $('.letra-mas').onclick = () => { AJ.letra = Math.min(3, +(AJ.letra * 1.12).toFixed(2)); guardarAj(); el.style.setProperty('--letra', AJ.letra); };
    cuerpo.addEventListener('click', e => {
      const b = e.target.closest('.ac[data-ac]');
      if (b) { A.tocar(b.dataset.ac); return; }
      if (!AJ.tocar) return;
      const r = cuerpo.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      if (x < 0.3) volver(); else if (x > 0.7) avanzar();
    });

    function abrir(ids, i, nombre) {
      st.ids = ids; st.i = i || 0; st.nombre = nombre || ''; st.inicio = Date.now(); st.vel = 1;
      el.hidden = false;
      document.documentElement.classList.add('en-escena');
      pintar();
      tic(); st.reloj = setInterval(tic, 1000);
      M.despierto(true);
      try { if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (e) {}
      history.pushState({ escena: 1 }, '');
      el.focus();
    }
    function cerrar(desdeHistoria) {
      if (el.hidden) return;
      Clic.parar(); desplazar(false);
      clearInterval(st.reloj);
      if (gr.rec) pararEnsayo();
      el.hidden = true;
      document.documentElement.classList.remove('en-escena');
      M.despierto(false);
      try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
      if (!desdeHistoria && history.state && history.state.escena) history.back();
    }
    window.addEventListener('popstate', () => cerrar(true));
    M.on('canciones', () => { if (!el.hidden) pintar(); });
    el.tabIndex = -1;
    return { el, abrir, cerrar, avanzar, volver, empezarCuenta, pintarBotones, get abierta() { return !el.hidden; },
      clic() { $('.clic').click(); } };
  }

  D.escena = {
    abrir(ids, i, nombre) { if (!E) E = crear(); E.abrir(ids, i, nombre); }
  };

  // ---------- pedal: teclas y MIDI ----------
  let aprendiendo = null, alPedal = null;
  function pedal(codigo, e) {
    if (aprendiendo) {
      if (codigo === 'Escape') { aprendiendo(null); return true; }
      aprendiendo(codigo); return true;
    }
    if (alPedal) alPedal(codigo);
    if (!E || !E.abierta) return false;
    if (codigo === 'Escape') { E.cerrar(); return true; }
    const a = accionDe(codigo);
    if (a === 'avanzar') E.avanzar();
    else if (a === 'volver') E.volver();
    else if (a === 'cuenta') E.empezarCuenta();
    else if (a === 'clic') E.clic();
    else return false;
    return true;
  }
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const enCampo = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
    if (enCampo && !aprendiendo) return;
    // en escena, la barra espaciadora no pulsa el botón que tenga el foco
    const codigo = e.code || e.key;
    if (!E || !E.abierta) { if (!aprendiendo && !alPedal) return; }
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
  const ACCIONES = [['avanzar', 'Avanzar'], ['volver', 'Volver'], ['cuenta', 'Cuenta de entrada'], ['clic', 'Clic sí o no']];
  M.registrar({
    id: 'escenario', titulo: 'Escenario y pedal', icono: ICONO,
    resumen: 'Cómo se ve y suena el modo escenario, y tu pedal para pasar páginas y canciones sin manos.',
    crear(caja) {
      caja.innerHTML = `
        <div class="ajustes-e">
          <div class="perilla">
            <p class="etiqueta">Al avanzar</p>
            <label class="si"><input type="radio" name="modo" value="pagina"> Baja la letra y, al final, pasa a la siguiente canción</label>
            <label class="si"><input type="radio" name="modo" value="cancion"> Pasa directamente a la siguiente canción</label>
            <label class="si"><input type="checkbox" name="tocar"> Tocar a los lados de la letra también avanza o vuelve</label>
          </div>
          <div class="perilla">
            <p class="etiqueta">Cuenta y clic</p>
            <label class="fila">Compases de cuenta <select name="cuenta"><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="4">4</option></select></label>
            <label class="si"><input type="checkbox" name="clic"> Clic durante toda la canción (con auriculares)</label>
            <label class="si"><input type="checkbox" name="luz"> Luz que late al tempo</label>
            <label class="si"><input type="checkbox" name="desplazar"> Bajar la letra sola al acabar la cuenta (si la canción tiene duración)</label>
            <label class="fila">Volumen del clic <input type="range" name="vol" min="0.1" max="1" step="0.05"></label>
            <button type="button" class="boton probar-clic">Probar el clic</button>
          </div>
          <div class="perilla">
            <p class="etiqueta">Pantalla</p>
            <label class="si"><input type="radio" name="tema" value="noche"> Noche: letras claras sobre negro</label>
            <label class="si"><input type="radio" name="tema" value="dia"> Día: negro sobre blanco, para tocar al sol</label>
            <label class="fila">Tamaño de la letra <input type="range" name="letra" min="0.6" max="3" step="0.05"></label>
          </div>
        </div>
        <h3 class="sub">Tu pedal</h3>
        <p class="nota">Los pedales Bluetooth para pasar páginas funcionan como un teclado: empareja el pedal con el móvil o el ordenador y ya está. Por defecto, Avanzar = Av Pág, → o ↓ y Volver = Re Pág, ← o ↑. Si el tuyo manda otras teclas, enséñaselas aquí.</p>
        <div class="pedal">
          <div class="pedal-prueba" aria-live="polite"><span class="etiqueta">Pisa el pedal</span><b class="ultima" translate="no">—</b><span class="hace"></span></div>
          <ul class="acciones">${ACCIONES.map(([id, t]) => `<li><span>${t}</span><span class="teclas-a" translate="no" data-a="${id}"></span><button type="button" class="boton ensenar" data-a="${id}">Enseñar</button></li>`).join('')}</ul>
          <div class="fila-botones">
            <button type="button" class="enlace olvidar">Volver a las teclas de siempre</button>
            <button type="button" class="boton midi">Usar un pedal MIDI</button>
          </div>
          <p class="nota midi-estado"></p>
        </div>`;
      const f = n => caja.querySelector(`[name="${n}"]`);
      caja.querySelectorAll('[name="modo"]').forEach(r => { r.checked = r.value === AJ.modo; });
      caja.querySelectorAll('[name="tema"]').forEach(r => { r.checked = r.value === AJ.tema; });
      f('tocar').checked = AJ.tocar; f('clic').checked = AJ.clic; f('luz').checked = AJ.luz; f('desplazar').checked = AJ.desplazar;
      f('cuenta').value = String(AJ.cuenta); f('vol').value = AJ.vol; f('letra').value = AJ.letra;
      caja.querySelector('.ajustes-e').addEventListener('input', e => {
        const t = e.target;
        if (t.type === 'radio') AJ[t.name] = t.value;
        else if (t.type === 'checkbox') AJ[t.name] = t.checked;
        else if (t.name === 'cuenta') AJ.cuenta = Number(t.value);
        else if (t.name) AJ[t.name] = Number(t.value);
        guardarAj();
      });
      caja.querySelector('.probar-clic').onclick = () => Clic.empezar({ bpm: 100, porCompas: 4, compases: 1, continuo: false });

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
