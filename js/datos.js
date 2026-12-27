/*
 * datos.js — Directo: el repertorio y los conciertos (nivel 3). Todo se queda en el aparato.
 *
 * window.Directo:
 *   canciones                 Map id → canción (IndexedDB 'musica-directo', almacén 'canciones')
 *   lista(orden)              canciones ordenadas ('titulo' | 'artista' | 'reciente')
 *   guardar(c), borrar(id), nueva(datos)
 *   conciertos                [{id, nombre, fecha, canciones:[ids], bises:[ids], reservas:[ids], pausas:{'p:…': {texto, seg}},
 *                             sala, ciudad, direccion, prueba, salida, tiempo (min), material, rider (datos de v1/utilidades/rider.js), privado:{contacto, pago, listo, rider}}]
 *                             (ajustes 'conciertos'). En las listas de ids, 'p:…' es una pausa o un aviso, no una canción.
 *   plano(k) / ponerPlano(k, l)  las tres listas en una sola, con '#bises' y '#reservas' de separadores
 *   guardarConciertos()
 *   exportar(soloConcierto?)  -> Blob JSON (copia de seguridad o un concierto con sus canciones)
 *   importar(files, {sinPreguntar}) -> {canciones, conciertos, idsConciertos, cancelado} añadidos; si cambia algo tuyo, antes lo enseña (cambios.js) (JSON de Directo, ChordPro .cho/.chopro/.pro, .txt)
 *   duracion(ids)             segundos sumados (las que tienen duración)
 * Canción: {id, titulo, artista, tonica (0-11 o null), menor, bpm, compas, capo, semitonos, formas,
 *           duracion (s), notas, cifrado, compositor, arreglador, afinacion, creada, cambiada}
 *           estado ('nueva' | 'marcha' | 'lista' | ''), pendientes (uno por línea): ensayo.js. ritmo (de compases.js: el
 *           marcaje de un metrónomo que suena de clic en el escenario), mapa (partes de la canción: mapa.js). No están en D.nueva: si faltan, es que
 *           quien la manda tiene una versión de la app que no los conoce, y no borran los tuyos.
 *   Solo de este aparato (no viajan al compartir): mio {notas, capo, semitonos, etiquetas: [textos], midi: {p: programa 1-128, c: canal, b: banco o null}} (lo propio de cada músico),
 *   recibida (la última versión compartida, para mezclar), anterior (tu versión si otra la sustituyó),  practica…, base (true: ese audio de Practica se lanza en el escenario; su clic, en pista.js), vista ('letra' si no quiere ver la partitura en escena)
 *   etiquetas(c)              las etiquetas de una canción; sin c, todas las que hay, sin repetir y por orden
 *   ver(c)                    la canción tal como la toca este músico: con su cejilla y su transporte encima
 *   Sus partituras y fotos están aparte (partituras.js de musica-comun), con el id idHojas(c); conHojas(c): si tiene.
 *   Un concierto que vuelve se mezcla con el tuyo (fundirConcierto): cambiada, linaje (viaja) y versiones (se queda en el aparato).
 * Eventos (Musica.on): 'canciones', 'conciertos'.
 */
window.Directo = (function () {
  'use strict';
  const M = window.Musica;
  const D = { canciones: new Map(), conciertos: [] };

  // ---------- lo que llega de fuera no es de fiar ----------
  // Un enlace o un archivo puede traer cualquier cosa donde debería ir un número o un id, y eso acaba en el HTML de la
  // página. Todo lo que entra (enlace, archivo o lo ya guardado) pasa por aquí: ids sin signos raros, números que son
  // números y textos que son textos. Un campo nuevo con números o ids se añade aquí.
  const LINAJE = 12;                 // versiones de un concierto que se recuerdan, para mezclar
  const objeto = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const idLimpio = x => (typeof x === 'string' || typeof x === 'number' ? String(x).replace(/[^\w:.-]/g, '_').slice(0, 100) : '');
  const TIPO = { menor: 'si', formas: 'si', tonica: 'n', bpm: 'n', capo: 'n', semitonos: 'n', duracion: 'n', cambiada: 'n', creada: 'n', miaCambiada: 'n', compas: 'compas',
    titulo: 't', artista: 't', notas: 't', cifrado: 't', compositor: 't', arreglador: 't', afinacion: 't', estado: 'estado', pendientes: 't' };
  const numero = v => { const n = typeof v === 'number' || typeof v === 'string' && v.trim() ? Number(v) : NaN; return isFinite(n) ? n : null; };
  const texto = v => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
  function campos(o) {
    const r = Object.assign({}, o);
    Object.keys(TIPO).forEach(f => {
      if (r[f] == null) return;
      const t = TIPO[f], v = r[f];
      r[f] = t === 'n' ? numero(v) : t === 'si' ? !!v : t === 'compas' ? (/^\d{1,2}\/\d{1,2}$/.test(v) ? String(v) : '4/4') : t === 'estado' ? (['nueva', 'marcha', 'lista'].includes(v) ? v : '') : texto(v);
    });
    if (r.tonica != null) r.tonica = ((Math.round(r.tonica) % 12) + 12) % 12;
    return r;
  }
  // etiquetas: textos cortos, sin repetir (da igual mayúsculas o acentos)
  const clave = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function etiquetasLimpias(l) {
    const out = [], vistas = new Set();
    (Array.isArray(l) ? l : []).forEach(x => {
      const t = texto(x).replace(/[\s,]+/g, ' ').trim().slice(0, 30).trim();
      if (t && !vistas.has(clave(t)) && out.length < 12) { vistas.add(clave(t)); out.push(t); }
    });
    return out;
  }
  // las partes del mapa (mapa.js)
  function mapaLimpio(l) {
    const n = (v, a, b) => { const x = numero(v); return x != null && x >= a && x <= b ? Math.round(x) : null; };
    const r = (Array.isArray(l) ? l : []).filter(objeto).slice(0, 60).map(x => {
      const p = { n: texto(x.n).slice(0, 40), c: n(x.c, 1, 200) || 8 }, bpm = n(x.bpm, 20, 320), fin = n(x.fin, 20, 320), semi = n(x.semi, -11, 11), ritmo = x.ritmo && Compases.limpio(x.ritmo);
      if (bpm) p.bpm = bpm; if (fin) p.fin = fin; if (semi) p.semi = semi;
      if (ritmo) p.ritmo = ritmo; else if (/^\d{1,2}\/\d{1,2}$/.test(x.compas)) p.compas = x.compas;
      return p;
    });
    return r.length ? r : null;
  }
  function objetosLimpios(r) {
    if (r.ritmo != null) r.ritmo = Compases.limpio(r.ritmo);
    if (r.mapa != null) r.mapa = mapaLimpio(r.mapa);
  }
  function cancionLimpia(c) {
    const r = campos(c);
    r.id = idLimpio(c.id);
    objetosLimpios(r);
    ['recibida', 'anterior'].forEach(f => { if (f in r) { if (objeto(r[f])) { r[f] = campos(r[f]); objetosLimpios(r[f]); } else delete r[f]; } });
    if ('mio' in r) {
      if (!objeto(r.mio)) delete r.mio;
      else {
        r.mio = campos(r.mio);
        if ('etiquetas' in r.mio) { r.mio.etiquetas = etiquetasLimpias(r.mio.etiquetas); if (!r.mio.etiquetas.length) delete r.mio.etiquetas; }
        const m = r.mio.midi;
        if (objeto(m)) r.mio.midi = { p: numero(m.p), c: numero(m.c), b: numero(m.b) }; else delete r.mio.midi;
      }
    }
    return r;
  }
  function conciertoLimpio(k) {
    const r = Object.assign({}, k, { id: idLimpio(k.id) });
    ['canciones', 'bises', 'reservas'].forEach(g => { if (g in r) r[g] = Array.isArray(r[g]) ? r[g].map(idLimpio).filter(Boolean) : []; });
    ['nombre', 'fecha', 'sala', 'ciudad', 'direccion', 'prueba', 'salida', 'material'].forEach(f => { if (r[f] != null) r[f] = texto(r[f]); });
    if (r.tiempo != null) r.tiempo = numero(r.tiempo);
    if ('pausas' in r) {
      const p = {};
      if (objeto(r.pausas)) Object.keys(r.pausas).forEach(x => { const v = r.pausas[x]; if (objeto(v)) p[idLimpio(x)] = Object.assign({}, v, { texto: texto(v.texto), seg: numero(v.seg) || 0 }); });
      r.pausas = p;
    }
    if (r.cambiada != null) r.cambiada = numero(r.cambiada) || 0;
    if ('linaje' in r) r.linaje = Array.isArray(r.linaje) ? r.linaje.map(numero).filter(Boolean).slice(-LINAJE) : [];
    if ('versiones' in r && !objeto(r.versiones)) delete r.versiones;
    if ('rider' in r && !objeto(r.rider)) delete r.rider;            // por dentro lo limpia Plano.normal al abrirlo
    if ('privado' in r && !objeto(r.privado)) delete r.privado;
    return r;
  }
  {
    const l = M.ajustes.get('conciertos', []);
    D.conciertos = (Array.isArray(l) ? l : []).filter(k => objeto(k) && k.id).map(conciertoLimpio);
  }

  D.id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  D.nueva = function (o) {
    return Object.assign({ id: D.id(), titulo: '', artista: '', tonica: null, menor: false, bpm: null, compas: '4/4',
      capo: 0, semitonos: 0, formas: false, duracion: null, notas: '', cifrado: '', compositor: '', arreglador: '', afinacion: '', creada: Date.now(), cambiada: Date.now() }, o || {});
  };

  // Lo común a toda la banda. «cambiada» solo sube si cambia algo de esto: tocar lo propio, o abrir y cerrar la
  // ficha, no hace que tu copia pase por más nueva que la de los demás.
  const COMUNES = ['titulo', 'artista', 'tonica', 'menor', 'bpm', 'compas', 'capo', 'semitonos', 'formas', 'duracion', 'notas', 'cifrado', 'compositor', 'arreglador', 'afinacion', 'estado', 'pendientes', 'ritmo', 'mapa'];
  const NUEVOS = ['estado', 'pendientes', 'ritmo', 'mapa'];      // una versión vieja de la app no los manda: que no los borre
  const igual = (a, b) => a === b || (!!a && !!b && typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));
  // cuerdas al aire, de grave a aguda (MIDI). '' = la normal
  D.AFINACIONES = [['', 'Normal', [40, 45, 50, 55, 59, 64]], ['dropd', 'Drop D', [38, 45, 50, 55, 59, 64]], ['medio', 'Medio tono abajo', [39, 44, 49, 54, 58, 63]],
    ['tono', 'Un tono abajo', [38, 43, 48, 53, 57, 62]], ['dadgad', 'DADGAD', [38, 45, 50, 55, 57, 62]], ['opend', 'Open D', [38, 45, 50, 54, 57, 62]],
    ['openg', 'Open G', [38, 43, 50, 55, 59, 62]], ['opene', 'Open E', [40, 47, 52, 56, 59, 64]]];
  D.afinacion = id => D.AFINACIONES.find(a => a[0] === (id || '')) || D.AFINACIONES[0];
  const valor = (c, f) => (c[f] == null || c[f] === '' ? null : c[f]);
  const comunes = c => { const o = {}; COMUNES.forEach(f => { o[f] = valor(c, f); }); return o; };
  const huella = c => JSON.stringify(comunes(c));
  const huellas = new Map();
  D.ver = function (c) {
    const m = c && c.mio;
    if (!m) return c;
    const o = Object.assign({}, c);
    if (m.capo != null) o.capo = m.capo;
    if (m.semitonos != null) o.semitonos = m.semitonos;
    return o;
  };

  D.etiquetasDe = t => etiquetasLimpias(String(t || '').split(','));
  D.claveEtiqueta = clave;
  D.etiquetas = function (c) {
    if (c) return (c.mio && c.mio.etiquetas) || [];
    const m = new Map();
    D.canciones.forEach(x => D.etiquetas(x).forEach(e => { if (!m.has(clave(e))) m.set(clave(e), e); }));
    return [...m.values()].sort(cmp);
  };

  D.idHojas = c => 'directo:' + c.id;
  D.conHojas = c => Partituras.hay(D.idHojas(c));
  Partituras.listo.then(() => M.emitir('canciones'));

  D.listo = M.db.todos('canciones').then(t => {
    (t || []).forEach(v => {
      const c = cancionLimpia(v);
      // guardada antes de que hubiera limpieza, con un id que no vale: se queda con el limpio
      if (c.id !== v.id) M.db.guardar('canciones', c).then(() => M.db.borrar('canciones', v.id)).catch(e => console.warn(e));
      D.canciones.set(c.id, c); huellas.set(c.id, huella(c));
    });
    M.emitir('canciones');
  }).catch(e => { console.error(e); M.aviso('Este navegador no deja guardar el repertorio.'); });

  D.guardar = function (c) {
    const h = huella(c);
    if (huellas.get(c.id) !== h) c.cambiada = Date.now(); else c.miaCambiada = Date.now();
    huellas.set(c.id, h);
    D.canciones.set(c.id, c);
    M.emitir('canciones', c);
    return M.db.guardar('canciones', c);
  };
  D.borrar = function (id) {
    D.canciones.delete(id);
    let cambia = false;
    D.conciertos.forEach(k => LISTAS.forEach(g => {
      if (k[g] && k[g].includes(id)) { k[g] = k[g].filter(x => x !== id); cambia = true; }
    }));
    if (cambia) D.guardarConciertos();
    if (Partituras.hay(D.idHojas({ id }))) Partituras.borrar(D.idHojas({ id })).catch(e => console.warn(e));
    M.emitir('canciones');
    return M.db.borrar('canciones', id);
  };
  const cmp = (a, b) => (a || '').localeCompare(b || '', undefined, { sensitivity: 'base', numeric: true });
  D.lista = function (orden) {
    const l = [...D.canciones.values()];
    if (orden === 'artista') l.sort((a, b) => cmp(a.artista, b.artista) || cmp(a.titulo, b.titulo));
    else if (orden === 'reciente') l.sort((a, b) => (b.cambiada || 0) - (a.cambiada || 0));
    else l.sort((a, b) => cmp(a.titulo, b.titulo));
    return l;
  };
  const LISTAS = ['canciones', 'bises', 'reservas'];
  // «cambiada» de un concierto: cuándo cambió por última vez algo de lo que se comparte
  const huellaK = k => { const o = Object.assign({}, k); ['privado', 'versiones', 'linaje', 'cambiada'].forEach(f => delete o[f]); return JSON.stringify(Object.keys(o).sort().map(f => [f, o[f]])); };
  const huellasK = new Map(D.conciertos.map(k => [k.id, huellaK(k)]));
  D.guardarConciertos = function () {
    D.conciertos.forEach(k => {
      const h = huellaK(k), v = huellasK.get(k.id);
      if (v !== h) { k.cambiada = Math.max(Date.now(), (k.cambiada || 0) + 1); huellasK.set(k.id, h); }
    });
    M.ajustes.set('conciertos', D.conciertos); M.emitir('conciertos');
  };
  D.esPausa = x => /^p:/.test(x);
  D.pausa = (k, x) => (k && k.pausas && k.pausas[x]) || null;
  const vale = (k, x) => (D.esPausa(x) ? !!D.pausa(k, x) : D.canciones.has(x));
  D.items = (k, g) => (k[g] || []).filter(x => vale(k, x));                    // canciones y pausas que existen
  D.soloCanciones = l => l.filter(x => !D.esPausa(x));
  D.limpiar = k => { LISTAS.forEach(g => { k[g] = D.items(k, g); }); return k; };
  D.plano = k => [...D.items(k, 'canciones'), '#bises', ...D.items(k, 'bises'), '#reservas', ...D.items(k, 'reservas')];
  D.ponerPlano = function (k, l) {
    const b = l.indexOf('#bises'), r = l.indexOf('#reservas');
    k.canciones = l.slice(0, b); k.bises = l.slice(b + 1, r); k.reservas = l.slice(r + 1);
    const usadas = {};
    l.forEach(x => { const p = D.pausa(k, x); if (p) usadas[x] = p; });
    k.pausas = usadas;
  };
  D.duracion = (ids, k) => ids.reduce((s, id) => { const p = D.pausa(k, id), c = D.canciones.get(id); return s + (p ? p.seg || 0 : c && c.duracion ? c.duracion : 0); }, 0);
  D.mmss = function (s) {
    if (!s) return '';
    s = Math.round(s);
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
  };
  D.leerMmss = function (t) {
    t = String(t || '').trim();
    if (!t) return null;
    const p = t.split(/[:'.,]/).map(Number);
    if (p.some(isNaN)) return null;
    return p.length === 1 ? p[0] * 60 : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 3600 + p[1] * 60 + p[2];
  };

  // ---------- copia de seguridad / compartir ----------
  // Lo que viaja en un archivo o en un enlace: un concierto con sus canciones, una canción o todo
  // el audio vinculado de Practica es de este aparato: no viaja en archivos ni enlaces. Lo propio de cada músico
  // solo entra en tu copia de seguridad, no en lo que se comparte.
  const LOCALES = ['practica', 'practicaNombre', 'base', 'recibida', 'anterior', 'miaCambiada', 'vista'];
  const limpia = (c, todo) => { const o = Object.assign({}, c); LOCALES.forEach(f => delete o[f]); if (!todo) delete o.mio; return o; };
  const apuntarBase = (c, n) => { c.recibida = Object.assign(comunes(n), { cambiada: n.cambiada || 0 }); };
  D.paquete = function (concierto, cancion) {
    const d = D.paquete1(concierto, cancion);
    const todo = !concierto && !cancion;
    // lo que se manda queda apuntado: así, cuando vuelva cambiado, se sabe qué ha tocado cada uno
    if (!todo) d.canciones.forEach(c => { if (D.canciones.has(c.id)) { apuntarBase(c, c); M.db.guardar('canciones', c); } });
    d.canciones = (d.canciones || []).map(c => limpia(c, todo));
    return d;
  };
  D.paquete1 = function (concierto, cancion) {
    const datos = { app: 'directo', version: 1, fecha: new Date().toISOString() };
    if (cancion) { datos.canciones = [cancion]; return datos; }
    if (concierto) {
      apuntarVersion(concierto, concierto);
      M.ajustes.set('conciertos', D.conciertos);
      const k = Object.assign({}, concierto);
      delete k.versiones;
      delete k.privado;                                // contacto y pago no salen de este aparato al compartir
      datos.conciertos = [k];
      datos.canciones = [...new Set(LISTAS.flatMap(g => concierto[g] || []))].map(id => D.canciones.get(id)).filter(Boolean);
    } else {
      datos.conciertos = D.conciertos;
      datos.canciones = [...D.canciones.values()];
    }
    return datos;
  };
  D.exportar = function (concierto) {
    const datos = D.paquete(concierto);
    return new Blob([JSON.stringify(datos, null, 1)], { type: 'application/json' });
  };

  // ChordPro: {title: …} {artist: …} {key: …} {tempo: …} {time: …} {capo: …} {duration: …}
  function deChordPro(txt, nombre) {
    const c = D.nueva();
    const quitar = [];
    txt.replace(/\r/g, '').split('\n').forEach((l, i) => {
      const m = l.match(/^\s*\{\s*([a-z_]+)\s*:\s*(.*?)\s*\}\s*$/i);
      if (!m) return;
      const k = m[1].toLowerCase(), v = m[2];
      if (k === 'title' || k === 't') { c.titulo = v; quitar.push(i); }
      else if (k === 'artist' || k === 'subtitle' || k === 'st' || k === 'composer') { if (!c.artista) c.artista = v; if (k === 'composer') c.compositor = v; quitar.push(i); }
      else if (k === 'arranger') { c.arreglador = v; quitar.push(i); }
      else if (k === 'key') { const a = Acordes.leer(v); if (a) { c.tonica = a.raiz; c.menor = Acordes.esMenor(a.calidad); } quitar.push(i); }
      else if (k === 'tempo') { const b = parseFloat(v); if (b > 0) c.bpm = Math.round(b); quitar.push(i); }
      else if (k === 'time') { if (/^\d+\/\d+$/.test(v)) c.compas = v; quitar.push(i); }
      else if (k === 'capo') { c.capo = Math.max(0, Math.min(12, parseInt(v, 10) || 0)); quitar.push(i); }
      else if (k === 'duration') { c.duracion = D.leerMmss(v); quitar.push(i); }
    });
    c.cifrado = txt.replace(/\r/g, '').split('\n').filter((l, i) => quitar.indexOf(i) < 0).join('\n').trim();
    if (!c.titulo) {
      // sin {title}: la primera línea que no sea de acordes, o el nombre del archivo
      const pl = c.cifrado.split('\n').find(l => l.trim() && !Acordes.esLineaDeAcordes(l) && !/^\s*\{/.test(l));
      c.titulo = (nombre || '').replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim() || (pl || '').trim().slice(0, 60);
    }
    if (c.tonica == null) {
      const a = Acordes.acordesDe(c.cifrado)[0];
      if (a) { c.tonica = a.raiz; c.menor = Acordes.esMenor(a.calidad); }
    }
    return c;
  }

  // Una canción que ya tienes y llega otra vez (v = la tuya, n = la que llega). Campo a campo: lo que solo ha
  // cambiado uno se respeta; si lo han cambiado los dos gana la más nueva, y lo tuyo no se pierde: las notas, la
  // cejilla y el transporte pasan a «Solo para mí», y el resto queda en «anterior». Devuelve null si no hay nada nuevo.
  function fundir(v, n) {
    const b = v.recibida, nueva = (n.cambiada || 0) > (v.cambiada || 0);
    if (b ? (n.cambiada || 0) <= b.cambiada : !nueva) return null;
    const r = Object.assign({}, v), mio = Object.assign({}, v.mio);
    let pierdo = false;
    COMUNES.forEach(f => {
      const a = valor(v, f), z = valor(n, f);
      if (igual(a, z) || (NUEVOS.includes(f) && n[f] === undefined)) return;
      const de = b ? valor(b, f) : null, miaCambia = b ? !igual(a, de) : true, suyaCambia = b ? !igual(z, de) : true;
      if (f === 'pendientes') { r[f] = mezclarLineas((b && b[f]) || '', a || '', z || ''); return; }
      if (!suyaCambia || (miaCambia && !nueva)) return;       // se queda la mía
      r[f] = n[f] === undefined ? null : n[f];
      if (!miaCambia) return;
      if (f === 'notas') { if (a && !mio.notas) mio.notas = a; }
      else if (f === 'capo' || f === 'semitonos') { if ((b || a) && mio[f] == null) mio[f] = a || 0; }
      else if (a) pierdo = true;
    });
    if (Object.keys(mio).length) r.mio = mio;
    if (pierdo) r.anterior = Object.assign(comunes(v), { cambiada: v.cambiada || 0 });
    apuntarBase(r, n);
    r.cambiada = huella(r) === huella(n) ? n.cambiada : Math.max(v.cambiada || 0, n.cambiada || 0) + 1;
    return r;
  }
  // una cosa por línea: quedan las de los dos, menos las que alguno haya quitado
  function mezclarLineas(b, m, t) {
    const L = x => x.split('\n').map(y => y.trim()).filter(Boolean), base = L(b), mia = L(m), suya = L(t);
    return [...new Set([...mia.filter(x => suya.includes(x) || !base.includes(x)), ...suya.filter(x => !base.includes(x))])].join('\n');
  }
  // ---------- mezclar un concierto que vuelve ----------
  // Cada versión que se manda o se recibe queda apuntada: «linaje» (sus fechas) viaja con el concierto y «versiones» (cómo era)
  // se queda en el aparato. Así, al volver, se sabe de qué versión partió el otro y qué ha cambiado cada uno.
  const retrato = k => { const o = Object.assign({}, k); ['privado', 'versiones', 'linaje', 'cambiada'].forEach(f => delete o[f]); return JSON.parse(JSON.stringify(o)); };
  function apuntarVersion(k, v) {
    if (!k.cambiada) k.cambiada = Date.now();
    const c = v.cambiada || k.cambiada;
    k.linaje = [...new Set([...(v.linaje || []), ...(k.linaje || []), c])].sort((a, b) => a - b).slice(-LINAJE);
    k.versiones = Object.assign({}, k.versiones, { [c]: retrato(v) });
    Object.keys(k.versiones).forEach(x => { if (!k.linaje.includes(Number(x))) delete k.versiones[x]; });
  }
  // las listas en una sola, con las repetidas numeradas para distinguirlas
  const PARTES = ['#bises', '#reservas'];
  const seguido = k => {
    const n = {};
    return [...(k.canciones || []), '#bises', ...(k.bises || []), '#reservas', ...(k.reservas || [])].map(x => { n[x] = (n[x] || 0) + 1; return n[x] > 1 ? x + ' ' + n[x] : x; });
  };
  // b: de donde partieron los dos (null si no se sabe: entonces no se quita nada); m: la mía; t: la que llega
  function mezclarLista(b, m, t) {
    const comun = (l, o) => l.filter(x => o.includes(x));
    // manda el orden de quien lo ha cambiado; si lo han cambiado los dos, el que llega
    const mio = !!b && String(comun(b, t)) === String(comun(t, b));
    const r = (mio ? m : t).slice(), otra = mio ? t : m;
    if (b) b.forEach(x => { if (!PARTES.includes(x) && !otra.includes(x) && r.includes(x)) r.splice(r.indexOf(x), 1); });
    otra.forEach((x, i) => {
      if (r.includes(x) || (b && b.includes(x))) return;            // ya está, o la quitó el otro
      let j = i - 1;
      while (j >= 0 && !r.includes(otra[j])) j--;
      r.splice(j < 0 ? 0 : r.indexOf(otra[j]) + 1, 0, x);
    });
    return r.map(x => x.replace(/ \d+$/, ''));
  }
  // v: el tuyo; n: el que llega. Devuelve el concierto mezclado, o null si no trae nada nuevo
  function fundirConcierto(v, n) {
    if (huellaK(v) === huellaK(n)) return null;
    const vs = v.versiones || {}, igual = vs[n.cambiada];
    if (igual && huellaK(igual) === huellaK(n)) return null;         // ya la tenías: es un envío viejo
    const c = [...(n.linaje || []), n.cambiada].filter(x => vs[x]).sort((x, y) => y - x)[0], b = c ? vs[c] : null;
    const j = x => JSON.stringify(x == null || x === '' ? null : x);
    const elige = (mb, mm, mt) => (j(mt) === j(mb) || (!b && j(mt) === 'null') ? mm : mt);
    const r = Object.assign({}, v), noCampos = [...LISTAS, 'id', 'pausas', 'privado', 'versiones', 'linaje', 'cambiada'];
    new Set([...Object.keys(v), ...Object.keys(n)]).forEach(f => {
      if (noCampos.includes(f)) return;
      // sin rider puede ser que venga de una versión vieja de la app: no borra el tuyo
      const x = f === 'rider' && !n.rider ? v.rider : elige(b && b[f], v[f], n[f]);
      if (x === undefined) delete r[f]; else r[f] = x;
    });
    r.pausas = {};
    const pb = (b && b.pausas) || {}, pv = v.pausas || {}, pn = n.pausas || {};
    Object.keys(Object.assign({}, pv, pn)).forEach(x => { r.pausas[x] = !pn[x] ? pv[x] : !pv[x] ? pn[x] : elige(pb[x], pv[x], pn[x]); });
    D.ponerPlano(r, mezclarLista(b && seguido(b), seguido(v), seguido(n)));
    r.cambiada = huellaK(r) === huellaK(n) ? n.cambiada || Date.now() : Math.max(Date.now(), (n.cambiada || 0) + 1);
    apuntarVersion(r, n);
    return r;
  }
  // Volver a tu versión de antes de recibir la última (y otra vez, para deshacerlo)
  D.recuperarAnterior = function (c) {
    const a = c.anterior;
    if (!a) return;
    c.anterior = Object.assign(comunes(c), { cambiada: c.cambiada });
    COMUNES.forEach(f => { c[f] = a[f]; });
    const d = D.nueva();
    COMUNES.forEach(f => { if (c[f] == null) c[f] = d[f]; });
    return D.guardar(c);
  };
  function meter(c, base) { D.canciones.set(c.id, c); huellas.set(c.id, huella(c)); if (base) apuntarBase(c, base); return M.db.guardar('canciones', c); }

  D.importar = async function (files, o) {
    let nc = 0, nk = 0, cancelado = false;
    const idsK = [];
    for (const f of files) {
      const txt = await f.text();
      let j = null;
      if (/\.json$/i.test(f.name) || /^\s*\{\s*"/.test(txt)) { try { j = JSON.parse(txt); } catch (e) { j = null; } }
      if (j && (j.canciones || j.conciertos)) {
        // primero se mira qué trae, sin tocar nada; si cambia algo de lo tuyo, se enseña y tú decides
        const plan = [], nuevas = new Map();
        (Array.isArray(j.canciones) ? j.canciones : []).forEach(x => {
          const c = objeto(x) && cancionLimpia(x);
          if (!c || !c.id) return;
          const v = D.canciones.get(c.id);
          const n = Object.assign(D.nueva(), limpia(c, true));
          const r = v ? fundir(v, n) : n;
          nuevas.set(c.id, r || v);
          if (!r) return;
          if (v && !v.mio && n.mio) r.mio = Object.assign({}, n.mio, r.mio);
          plan.push({ titulo: v ? v.titulo : n.titulo, filas: v ? D.cambios.cancion(v, r) : [], hacer() { meter(r, v ? null : n); nc++; } });
        });
        const nombre = id => { const c = nuevas.get(id) || D.canciones.get(id); return c ? c.titulo : '…'; };
        (Array.isArray(j.conciertos) ? j.conciertos : []).forEach(x => {
          const k = objeto(x) && conciertoLimpio(x);
          if (!k || !k.id || !Array.isArray(k.canciones)) return;
          const v = D.conciertos.find(x => x.id === k.id), r = v && fundirConcierto(v, k);
          plan.push({ titulo: (v || k).nombre || '—', filas: r ? D.cambios.concierto(v, r, nombre) : [], hacer() {
            if (!v) {
              if (!k.versiones) { if (!k.cambiada) k.cambiada = Date.now(); apuntarVersion(k, k); }
              D.conciertos.push(k); huellasK.set(k.id, huellaK(k));
            } else if (r) { D.conciertos[D.conciertos.findIndex(y => y.id === k.id)] = r; huellasK.set(r.id, huellaK(r)); }
            idsK.push(k.id); nk++;
          } });
        });
        const adj = await D.completa.leer(j, new Set([...D.canciones.keys(), ...nuevas.keys()]), nombre).catch(e => { console.warn('adjuntos:', e); return []; });
        const ver = [...plan, ...adj].filter(x => x.filas.length);
        if (ver.length && !(o && o.sinPreguntar)) {
          const si = await D.cambios.revisar(ver);
          if (!si) { cancelado = true; continue; }
          ver.forEach((x, i) => { x.no = !si[i]; });
        }
        plan.forEach(x => { if (!x.no) x.hacer(); });
        for (const x of adj) if (!x.no) await Promise.resolve(x.hacer()).catch(e => { console.warn('adjunto:', e); M.aviso(e && e.name === 'QuotaExceededError' ? 'No queda sitio en este aparato.' : 'No se ha podido guardar una partitura o una base.', 6000); });
      } else {
        const c = deChordPro(txt, f.name);
        if (c.titulo || c.cifrado) { await meter(c); nc++; }
      }
    }
    if (nk) D.guardarConciertos();
    M.emitir('canciones');
    return { canciones: nc, conciertos: nk, idsConciertos: idsK, cancelado: cancelado && !nc && !nk };
  };

  D.compartir = async function (blob, nombre) {
    const f = new File([blob], nombre, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f], title: nombre }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    M.descargar(blob, nombre);
  };

  // ---------- audio de Practica (20-dic): la lista de canciones que Practica guarda en este aparato ----------
  // Se lee su IndexedDB sin crearla (si Practica nunca se abrió, no hay nada) y solo los datos ligeros, no el audio.
  D.practicaDisponible = !!(window.indexedDB && indexedDB.databases);
  D.audiosPractica = async function () {
    try {
      if (!D.practicaDisponible) return [];
      const dbs = await indexedDB.databases();
      if (!dbs.some(d => d.name === 'musica-practica')) return [];
      const db = await new Promise((ok, mal) => {
        const r = indexedDB.open('musica-practica');
        r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) {} };
        r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); r.onblocked = () => mal(new Error('bloqueada'));
      });
      if (!db.objectStoreNames.contains('canciones')) { db.close(); return []; }
      const lista = await new Promise((ok, mal) => {
        const out = [], cur = db.transaction('canciones', 'readonly').objectStore('canciones').openCursor();
        cur.onsuccess = () => { const c = cur.result; if (!c) return ok(out); const v = c.value; out.push({ id: v.id, nombre: v.nombre, dur: v.dur, bpm: v.bpm, tonica: v.tonica, usada: v.usada || 0 }); c.continue(); };
        cur.onerror = () => mal(cur.error);
      });
      db.close();
      return lista.sort((a, b) => b.usada - a.usada);
    } catch (e) { return []; }
  };

  // ---------- enlaces (20-dic): #d= con un concierto o una canción, empaquetado por Enlaces ----------
  D.enlace = async function (concierto, cancion, qr) {
    const E = window.Enlaces;
    if (!E || !E.empaquetar) return;
    const nombre = cancion ? cancion.titulo : concierto && concierto.nombre;
    if (qr && E.mostrarQR) return E.mostrarQR(E.url('directo', {}, 'd=' + await E.empaquetar(D.paquete(concierto, cancion))), nombre ? nombre + ' · Directo' : 'Directo');
    E.compartirEnlace(E.url('directo', {}, 'd=' + await E.empaquetar(D.paquete(concierto, cancion))), nombre ? nombre + ' · Directo' : 'Directo');
  };
  D.listo.then(async () => {
    // hacen falta los demás archivos de la app (cambios.js, completa.js…), que van después de este
    if (document.readyState === 'loading') await new Promise(ok => document.addEventListener('DOMContentLoaded', ok));
    const E = window.Enlaces;
    const t = E && E.leerAncla ? E.leerAncla('d') : null;
    if (!t) return;
    let j = null;
    try { j = await E.desempaquetar(t); } catch (e) {}
    if (!j || j.app !== 'directo' || !(j.canciones || j.conciertos)) { M.aviso('Este enlace está incompleto o roto.'); return; }
    const r = await D.importar([new File([JSON.stringify(j)], 'enlace.json', { type: 'application/json' })]);
    if (r.cancelado) return;
    M.aviso(`Importadas: ${r.canciones} canciones y ${r.conciertos} conciertos`, 4000);
    const c = Array.isArray(j.canciones) && j.canciones[0];
    if (r.idsConciertos.length && D.verConcierto) D.verConcierto(r.idsConciertos[0]);
    else if (c && D.abrirCancion) D.abrirCancion(idLimpio(c.id));
  });

  D.esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return D;
})();
