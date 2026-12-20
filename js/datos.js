/*
 * datos.js — Directo: el repertorio y los conciertos (nivel 3). Todo se queda en el aparato.
 *
 * window.Directo:
 *   canciones                 Map id → canción (IndexedDB 'musica-directo', almacén 'canciones')
 *   lista(orden)              canciones ordenadas ('titulo' | 'artista' | 'reciente')
 *   guardar(c), borrar(id), nueva(datos)
 *   conciertos                [{id, nombre, fecha, canciones:[ids]}] (ajustes 'conciertos')
 *   guardarConciertos()
 *   exportar(soloConcierto?)  -> Blob JSON (copia de seguridad o un concierto con sus canciones)
 *   importar(files)           -> {canciones, conciertos, idsConciertos} añadidos (JSON de Directo, ChordPro .cho/.chopro/.pro, .txt)
 *   duracion(ids)             segundos sumados (las que tienen duración)
 * Canción: {id, titulo, artista, tonica (0-11 o null), menor, bpm, compas, capo, semitonos, formas,
 *           duracion (s), notas, cifrado, creada, cambiada}
 * Eventos (Musica.on): 'canciones', 'conciertos'.
 */
window.Directo = (function () {
  'use strict';
  const M = window.Musica;
  const D = { canciones: new Map(), conciertos: M.ajustes.get('conciertos', []) };

  D.id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  D.nueva = function (o) {
    return Object.assign({ id: D.id(), titulo: '', artista: '', tonica: null, menor: false, bpm: null, compas: '4/4',
      capo: 0, semitonos: 0, formas: false, duracion: null, notas: '', cifrado: '', creada: Date.now(), cambiada: Date.now() }, o || {});
  };

  D.listo = M.db.todos('canciones').then(t => {
    (t || []).forEach(c => D.canciones.set(c.id, c));
    M.emitir('canciones');
  }).catch(e => { console.error(e); M.aviso('Este navegador no deja guardar el repertorio.'); });

  D.guardar = function (c) {
    c.cambiada = Date.now();
    D.canciones.set(c.id, c);
    M.emitir('canciones', c);
    return M.db.guardar('canciones', c);
  };
  D.borrar = function (id) {
    D.canciones.delete(id);
    let cambia = false;
    D.conciertos.forEach(k => { const n = k.canciones.length; k.canciones = k.canciones.filter(x => x !== id); if (n !== k.canciones.length) cambia = true; });
    if (cambia) D.guardarConciertos();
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
  D.guardarConciertos = function () { M.ajustes.set('conciertos', D.conciertos); M.emitir('conciertos'); };
  D.duracion = ids => ids.reduce((s, id) => { const c = D.canciones.get(id); return s + (c && c.duracion ? c.duracion : 0); }, 0);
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
  // el audio vinculado de Practica es de este aparato: no viaja en archivos ni enlaces
  const sinAudio = c => { const o = Object.assign({}, c); delete o.practica; delete o.practicaNombre; return o; };
  D.paquete = function (concierto, cancion) {
    const d = D.paquete1(concierto, cancion);
    d.canciones = (d.canciones || []).map(sinAudio);
    return d;
  };
  D.paquete1 = function (concierto, cancion) {
    const datos = { app: 'directo', version: 1, fecha: new Date().toISOString() };
    if (cancion) { datos.canciones = [cancion]; return datos; }
    if (concierto) {
      datos.conciertos = [concierto];
      datos.canciones = concierto.canciones.map(id => D.canciones.get(id)).filter(Boolean);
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
      else if (k === 'artist' || k === 'subtitle' || k === 'st' || k === 'composer') { if (!c.artista) c.artista = v; quitar.push(i); }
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

  D.importar = async function (files) {
    let nc = 0, nk = 0;
    const idsK = [];
    for (const f of files) {
      const txt = await f.text();
      let j = null;
      if (/\.json$/i.test(f.name) || /^\s*\{\s*"/.test(txt)) { try { j = JSON.parse(txt); } catch (e) { j = null; } }
      if (j && (j.canciones || j.conciertos)) {
        (j.canciones || []).forEach(c => {
          if (!c || !c.id) return;
          const v = D.canciones.get(c.id);
          if (!v || (c.cambiada || 0) > (v.cambiada || 0)) { D.canciones.set(c.id, Object.assign(D.nueva(), c)); M.db.guardar('canciones', D.canciones.get(c.id)); nc++; }
        });
        (j.conciertos || []).forEach(k => {
          if (!k || !k.id) return;
          const i = D.conciertos.findIndex(x => x.id === k.id);
          if (i >= 0) D.conciertos[i] = k; else D.conciertos.push(k);
          idsK.push(k.id); nk++;
        });
      } else {
        const c = deChordPro(txt, f.name);
        if (c.titulo || c.cifrado) { D.canciones.set(c.id, c); await M.db.guardar('canciones', c); nc++; }
      }
    }
    if (nk) D.guardarConciertos();
    M.emitir('canciones');
    return { canciones: nc, conciertos: nk, idsConciertos: idsK };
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
    const E = window.Enlaces;
    const t = E && E.leerAncla ? E.leerAncla('d') : null;
    if (!t) return;
    let j = null;
    try { j = await E.desempaquetar(t); } catch (e) {}
    if (!j || j.app !== 'directo' || !(j.canciones || j.conciertos)) { M.aviso('Este enlace está incompleto o roto.'); return; }
    const r = await D.importar([new File([JSON.stringify(j)], 'enlace.json', { type: 'application/json' })]);
    M.aviso(`Importadas: ${r.canciones} canciones y ${r.conciertos} conciertos`, 4000);
    const k = (j.conciertos || [])[0], c = (j.canciones || [])[0];
    if (k && D.verConcierto) D.verConcierto(k.id);
    else if (c && D.abrirCancion) D.abrirCancion(c.id);
  });

  D.esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return D;
})();
