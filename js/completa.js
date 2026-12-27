/*
 * completa.js — Directo: mandar canciones con su partitura y su base dentro (nivel 3).
 *
 * El archivo es el de siempre (datos.js) con «adjuntos» al final: una versión vieja de la app lo abre y no los ve.
 *   adjuntos: [{c: id de la canción, hojas: [{d: 'data:image/…', w, h}]} | {c, audio: 'data:audio/…', nombre, pista}]
 *
 * D.completa.tiene(ids)                 -> Promise {hojas, audios, bytesH, bytesA}
 * D.completa.mandar({concierto, cancion})   ventana para elegir qué va dentro, y compartir
 * D.completa.leer(j, valen)             -> Promise [{titulo, filas, no, hacer()}]   lo que trae un archivo, ya limpio; valen: ids de
 *                                       las canciones que se tienen o llegan con él. no: true si cambiaría algo tuyo
 */
(function () {
  'use strict';
  const M = window.Musica, D = window.Directo;
  const TOPE = 80e6, IMG = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/, AUD = /^data:((?:audio|video)\/[\w.+-]+)(?:;[\w=.,"+ -]+)*;base64,/;
  const tr = s => (window.I18N ? I18N.t(s) : s);
  const mb = n => (n < 1e5 ? '0,1' : (n / 1e6).toLocaleString(document.documentElement.lang || undefined, { maximumFractionDigits: 1 })) + ' MB';
  const url = b => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(r.error); r.readAsDataURL(b); });
  const blob = (d, tipo) => { const s = atob(d.slice(d.indexOf(',') + 1)), n = s.length, x = new Uint8Array(n); for (let i = 0; i < n; i++) x[i] = s.charCodeAt(i); return new Blob([x], { type: tipo }); };
  const hojasDe = c => (D.conHojas(c) ? Partituras.leer(D.idHojas(c)).catch(() => null) : Promise.resolve(null));
  const audioDe = c => (c.practica ? Pista.canciones.leer(c.practica).catch(() => null) : Promise.resolve(null));

  async function tiene(ids) {
    const r = { hojas: 0, audios: 0, bytesH: 0, bytesA: 0 };
    for (const id of ids) {
      const c = D.canciones.get(id); if (!c) continue;
      const h = await hojasDe(c), a = await audioDe(c);
      if (h) { r.hojas++; r.bytesH += h.paginas.reduce((s, p) => s + p.b.size, 0); }
      if (a && a.archivo) { r.audios++; r.bytesA += a.archivo.size; }
    }
    return r;
  }

  // de una en una y en trozos: sin juntar en un solo texto decenas de megas
  async function archivo(o, conHojas, conAudio) {
    const datos = D.paquete(o.concierto, o.cancion), partes = [JSON.stringify(datos).slice(0, -1), ',"adjuntos":['];
    let n = 0;
    const meter = l => { partes.push(new Blob([(n++ ? ',' : '')].concat(l))); };
    for (const x of datos.canciones) {
      const c = D.canciones.get(x.id); if (!c) continue;
      const h = conHojas && await hojasDe(c), a = conAudio && await audioDe(c);
      if (h) { const ps = []; for (const p of h.paginas) ps.push({ d: await url(p.b), w: p.w, h: p.h }); meter([JSON.stringify({ c: c.id, hojas: ps })]); }
      if (a && a.archivo) meter([JSON.stringify({ c: c.id, nombre: a.archivo.name || a.nombre, pista: a.pista || null, base: !!c.base }).slice(0, -1), ',"audio":', JSON.stringify(await url(a.archivo)), '}']);
    }
    partes.push(']}');
    return new Blob(partes, { type: 'application/json' });
  }

  async function mandar(o) {
    const ids = o.cancion ? [o.cancion.id] : [...new Set(D.soloCanciones(['canciones', 'bises', 'reservas'].flatMap(g => D.items(o.concierto, g))))];
    const t = await tiene(ids);
    if (!t.hojas && !t.audios) { M.aviso('No hay partituras ni bases que mandar: usa Compartir enlace.', 5000); return; }
    const d = D.ensayo.ventana('co-hoja', tr('Mandar con partituras y bases')), c = d.querySelector('.en-c');
    d.querySelector('.en-x').textContent = tr('Cancelar'); d.querySelector('.en-x').classList.remove('primario');
    c.innerHTML = `<p class="nota">Un solo archivo con todo dentro. Quien lo reciba lo abre en Directo con Importar.</p>
      ${t.hojas ? `<label class="si"><input type="checkbox" class="co-h" checked><span><span>Partituras y fotos</span> <small translate="no">${t.hojas} · ${mb(t.bytesH)}</small></span></label>` : ''}
      ${t.audios ? `<label class="si"><input type="checkbox" class="co-a" checked><span><span>Bases y audios</span> <small translate="no">${t.audios} · ${mb(t.bytesA)}</small></span></label>` : ''}
      <p class="nota co-aviso" role="status"></p>
      <div class="fila-botones"><button type="button" class="boton primario co-si">Preparar el archivo</button></div>`;
    const si = c.querySelector('.co-si'), marcado = s => { const x = c.querySelector(s); return !!x && x.checked; }, aviso = c.querySelector('.co-aviso');
    let hecho = null;
    const mirar = () => {
      const n = ((marcado('.co-h') ? t.bytesH : 0) + (marcado('.co-a') ? t.bytesA : 0)) * 4 / 3;
      hecho = null; si.textContent = 'Preparar el archivo'; si.disabled = !n || n > TOPE;
      aviso.textContent = n > TOPE ? `Son ${mb(n)}: demasiado para un solo archivo. Quita las bases o manda las canciones de una en una.` : n ? `Ocupará unos ${mb(n)}.` : '';
    };
    c.addEventListener('change', mirar); mirar();
    // dos toques: preparar tarda, y el menú de compartir del móvil solo se abre justo al tocar
    si.onclick = async () => {
      const nombre = 'directo-' + ((o.cancion ? o.cancion.titulo : o.concierto.nombre) || 'concierto').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') + '-completo.json';
      if (hecho) { await D.compartir(hecho, nombre); d.close(); return; }
      si.disabled = true; aviso.textContent = 'Preparando…';
      try { hecho = await archivo(o, marcado('.co-h'), marcado('.co-a')); aviso.textContent = `Listo: ${mb(hecho.size)}.`; si.textContent = 'Mandar'; }
      catch (e) { console.warn(e); aviso.textContent = 'No se ha podido preparar el archivo.'; }
      si.disabled = false; si.focus();
    };
  }

  // ---------- recibir ----------
  // dónde cae el clic de la base (pista.js), dentro de lo razonable
  function pistaLimpia(p) {
    const n = (v, a, b) => (typeof v === 'number' && v >= a && v <= b ? v : null);
    if (!p || typeof p !== 'object' || n(p.bpm, 20, 400) == null || n(p.uno, 0, 36000) == null) return null;
    return { clic: p.clic === true, bpm: p.bpm, uno: p.uno, pulsos: Math.round(n(p.pulsos, 1, 16) || 4), cuenta: Math.round(n(p.cuenta, 0, 8) || 0), fijo: typeof p.fijo === 'boolean' ? p.fijo : null };
  }
  const nombreA = s => (typeof s === 'string' ? s : 'base').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').trim().slice(0, 100) || 'base';
  async function leer(j, valen, titulo) {
    const out = [];
    for (const x of Array.isArray(j.adjuntos) ? j.adjuntos.slice(0, 400) : []) {
      if (!x || typeof x !== 'object' || typeof x.c !== 'string' || !valen.has(x.c)) continue;
      const id = x.c, v = D.canciones.get(id);
      if (Array.isArray(x.hojas)) {
        const ps = x.hojas.slice(0, 30).map(p => { const m = p && typeof p.d === 'string' && p.d.match(IMG), w = Number(p && p.w), h = Number(p && p.h); return m && w > 0 && h > 0 && w < 9000 && h < 9000 ? { b: blob(p.d, m[1]), w: Math.round(w), h: Math.round(h) } : null; }).filter(Boolean);
        if (!ps.length) continue;
        const mia = v && await hojasDe(v), peso = l => l.map(p => p.b.size).join();
        if (mia && peso(mia.paginas) === peso(ps)) continue;                // es la misma
        out.push({ titulo: titulo(id), filas: mia ? [`<b>Partitura</b>: <span>sustituye a la tuya</span> <small translate="no">${mia.paginas.length} → ${ps.length}</small>`] : [], no: !!mia,
          hacer: () => Partituras.poner(D.idHojas({ id }), ps) });
      } else if (typeof x.audio === 'string') {
        const m = x.audio.slice(0, 200).match(AUD); if (!m) continue;
        const b = blob(x.audio, m[1]), nombre = nombreA(x.nombre), mio = v && await audioDe(v);
        if (mio && mio.tam === b.size) continue;
        const f = new File([b], nombre, { type: m[1], lastModified: 0 });      // fecha fija: el mismo audio, el mismo id
        out.push({ titulo: titulo(id), filas: mio ? [`<b>Base</b>: <span translate="no">${D.esc(mio.nombre)}</span> → <span translate="no">${D.esc(nombre)}</span>`] : [], no: !!mio, async hacer() {
          const r = await Pista.canciones.anadir(f), p = pistaLimpia(x.pista), c = D.canciones.get(id);
          if (p && !r.pista) await Pista.canciones.ponerPista(r.id, p);
          if (!c) return;
          c.practica = r.id; c.practicaNombre = r.nombre; if (x.base === true) c.base = true;
          await D.guardar(c);
        } });
      }
    }
    return out;
  }

  D.completa = { tiene, mandar, leer };
})();
