/*
 * cambios.js — Directo: ver qué cambia antes de aceptar lo que manda la banda (nivel 3). Lo usa D.importar (datos.js).
 *
 * D.cambios.cancion(a, b)              -> [HTML]  en qué se diferencian dos versiones de una canción
 * D.cambios.concierto(a, b, nombre)    -> [HTML]  lo mismo con un concierto; nombre(id) da el título de una canción
 * D.cambios.revisar([{titulo, filas, no}]) -> Promise: null si se deja todo como está, o [bool] con lo que se acepta. no: sale sin marcar
 */
(function () {
  'use strict';
  const D = window.Directo, A = window.Acordes, esc = D.esc;
  const CAMPOS = { titulo: 'Título', artista: 'Artista o grupo', bpm: 'Tempo (BPM)', compas: 'Compás', ritmo: 'Compás para el escenario', capo: 'Cejilla', semitonos: 'Transportar', formas: 'Ver las formas con cejilla',
    duracion: 'Duración', notas: 'Notas para el escenario', compositor: 'Compositor', arreglador: 'Arreglador', afinacion: 'Afinación', estado: 'Cómo va' };
  const K_CAMPOS = { nombre: 'Nombre', fecha: 'Fecha', sala: 'Sala', ciudad: 'Ciudad', direccion: 'Dirección', prueba: 'Prueba de sonido', salida: 'Salida a escena', tiempo: 'Tiempo pactado (min)', material: 'Material que llevar' };
  const vacio = x => x == null || x === '' || x === false;
  const txt = x => (vacio(x) ? '—' : `<span translate="no">${esc(x)}</span>`);
  const fila = (t, a, b) => `<b>${t}</b>: <span class="ca-a">${a}</span> <span aria-hidden="true">→</span> <span class="ca-b">${b}</span>`;
  const mas = (t, x) => `<b>${t}</b>: <span translate="no">${esc(x)}</span>`;
  const lineas = x => String(x || '').split('\n').map(y => y.trimEnd()).filter(y => y.trim());

  // la tira común más larga de dos listas: lo que no está en ella se ha movido, quitado o añadido
  function comun(a, b) {
    const n = a.length, m = b.length, T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    const A1 = new Set(), B1 = new Set();
    for (let i = 0, j = 0; i < n && j < m;) if (a[i] === b[j]) { A1.add(i++); B1.add(j++); } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++;
    return [A1, B1];
  }
  function letra(a, b, titulo) {
    const x = lineas(a).slice(0, 400), y = lineas(b).slice(0, 400), [X, Y] = comun(x, y);
    const fuera = x.filter((l, i) => !X.has(i)), dentro = y.filter((l, i) => !Y.has(i)), MAX = 5;
    const l = [...fuera.slice(0, MAX).map(t => `<del translate="no">${esc(t)}</del>`), ...dentro.slice(0, MAX).map(t => `<ins translate="no">${esc(t)}</ins>`)];
    const resto = Math.max(0, fuera.length - MAX) + Math.max(0, dentro.length - MAX);
    return `<b>${titulo || 'Letra y acordes'}</b><span class="ca-letra">${l.join('')}${resto ? `<small>Y ${resto} líneas más</small>` : ''}</span>`;
  }

  function cancion(a, b) {
    const out = [], tono = c => (c.tonica == null ? '—' : A.tono(c.tonica, c.menor));
    if (tono(a) !== tono(b)) out.push(fila('Tono', tono(a), tono(b)));
    const ver = { duracion: D.mmss, afinacion: x => D.afinacion(x)[1], ritmo: r => r && r.nombre + ' · ' + r.marcaje, semitonos: x => x && (x > 0 ? '+' : '') + x };
    Object.keys(CAMPOS).forEach(f => {
      if ((vacio(a[f]) || a[f] === 0) && (vacio(b[f]) || b[f] === 0) || JSON.stringify(a[f]) === JSON.stringify(b[f])) return;
      if (f === 'estado' || f === 'afinacion') { const n = x => (f === 'estado' ? (D.ensayo.ESTADOS.find(e => e[0] === x) || [0, '—'])[1] : ver.afinacion(x)); out.push(fila(CAMPOS[f], n(a[f]), n(b[f]))); }
      else if (f === 'formas') out.push(fila(CAMPOS[f], a[f] ? 'Sí' : 'No', b[f] ? 'Sí' : 'No'));
      else out.push(fila(CAMPOS[f], txt(ver[f] ? ver[f](a[f]) : a[f]), txt(ver[f] ? ver[f](b[f]) : b[f])));
    });
    const mp = c => (c.mapa || []).map(x => `${x.n} ${x.c}` + (x.bpm ? ` · ${x.bpm} BPM` : '') + (x.fin ? ` → ${x.fin}` : '') + (x.ritmo ? ' · ' + x.ritmo.nombre : x.compas ? ' · ' + x.compas : '') + (x.semi ? ` · ${x.semi > 0 ? '+' : ''}${x.semi}` : '')).join('\n');
    if (JSON.stringify(a.mapa || null) !== JSON.stringify(b.mapa || null)) out.push(letra(mp(a), mp(b), 'Mapa de la canción'));
    const p = D.ensayo.pendientes(a), q = D.ensayo.pendientes(b);
    q.filter(x => !p.includes(x)).forEach(x => out.push(mas('Nuevo pendiente', x)));
    p.filter(x => !q.includes(x)).forEach(x => out.push(mas('Pendiente resuelto', x)));
    if (String(a.cifrado || '') !== String(b.cifrado || '')) out.push(letra(a.cifrado, b.cifrado));
    return out;
  }

  function concierto(a, b, nombre) {
    const out = [], GR = { canciones: '', bises: 'Bises', reservas: 'Reservas' };
    Object.keys(K_CAMPOS).forEach(f => { if (!(vacio(a[f]) && vacio(b[f])) && a[f] !== b[f]) out.push(fila(K_CAMPOS[f], txt(a[f]), txt(b[f]))); });
    const de = k => Object.keys(GR).flatMap(g => (k[g] || []).map((id, i) => ({ id, g, n: i + 1 })));
    const x = de(a), y = de(b), claves = l => { const n = {}; return l.map(o => (n[o.id] = (n[o.id] || 0) + 1) + ' ' + o.id); };
    const cx = claves(x), cy = claves(y), titulo = (k, id) => { const p = k.pausas && k.pausas[id]; return p ? p.texto || '…' : nombre(id); };
    const sitio = o => (GR[o.g] ? `<span>${GR[o.g]}</span> ` : '') + `<span translate="no">${o.n}</span>`;
    cx.forEach((c, i) => { if (!cy.includes(c)) out.push(mas('Se quita', titulo(a, x[i].id))); });
    cy.forEach((c, i) => { if (!cx.includes(c)) out.push(mas('Se añade', titulo(b, y[i].id)) + ` <small>${sitio(y[i])}</small>`); });
    // solo las que se mueven de verdad: las demás cambian de número porque otra se ha ido o ha entrado
    const ax = cx.filter(c => cy.includes(c)), by = cy.filter(c => cx.includes(c)), [quietas] = comun(ax, by);
    const g = (l, c, o) => o[l.indexOf(c)];
    ax.forEach((c, i) => {
      const p = g(cx, c, x), q = g(cy, c, y);
      if (!quietas.has(i) || p.g !== q.g) out.push(`<b>Cambia de sitio</b>: <span translate="no">${esc(titulo(b, p.id))}</span> <small>${sitio(p)} → ${sitio(q)}</small>`);
    });
    Object.keys(b.pausas || {}).forEach(id => { const p = (a.pausas || {})[id], q = b.pausas[id]; if (p && (p.texto !== q.texto || p.seg !== q.seg)) out.push(fila('Pausa', txt(p.texto + (p.seg ? ' ' + D.mmss(p.seg) : '')), txt(q.texto + (q.seg ? ' ' + D.mmss(q.seg) : '')))); });
    if (JSON.stringify(a.rider || null) !== JSON.stringify(b.rider || null)) out.push('<b>Rider y plano</b>');
    return out;
  }

  function revisar(l) {
    return new Promise(ok => {
      const d = D.ensayo.ventana('ca-hoja', window.I18N ? I18N.t('Cambios que te llegan') : 'Cambios que te llegan'), c = d.querySelector('.en-c');
      let r = null;
      d.querySelector('.en-x').remove();
      c.innerHTML = `<p class="nota">Desmarca lo que no quieras. Lo que has cambiado tú y nadie más ha tocado se queda como está.</p>
        ${l.map((x, i) => `<section class="ca-uno"><label class="si"><input type="checkbox" ${x.no ? '' : 'checked'} data-i="${i}"><b translate="no">${esc(x.titulo)}</b></label><ul>${x.filas.map(f => `<li>${f}</li>`).join('')}</ul></section>`).join('')}
        <div class="fila-botones ca-pie"><button type="button" class="boton primario ca-si">Aceptar lo marcado</button><button type="button" class="boton ca-no">Dejarlo como está</button></div>`;
      c.querySelector('.ca-si').onclick = () => { r = [...c.querySelectorAll('[data-i]')].map(i => i.checked); d.close(); };
      c.querySelector('.ca-no').onclick = () => d.close();
      d.addEventListener('close', () => ok(r));
    });
  }

  D.cambios = { cancion, concierto, revisar };
})();
