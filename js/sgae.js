/*
 * sgae.js — Directo: hoja de las obras tocadas en un concierto, para la entidad de autores (en España, SGAE) (nivel 3).
 * No es el formulario oficial ni envía nada: junta los datos que pide (título, compositor, arreglador, veces y
 * duración) para copiarlos en el trámite. Comprobado el 21-12-2026: los socios lo notifican en la Sede Electrónica
 * de SGAE, en «Notificaciones»; el formulario en papel da un mes desde el concierto.
 *
 * D.apuntarTocada(idConcierto, idCancion, inicio)   lo llama el escenario al dejar una canción que ha sonado
 * D.hojas.sgae(concierto)                           abre la hoja
 * D.sgaeDias(concierto)                             días que quedan para notificarlo, o null si no toca avisar
 * Ajustes (solo de este aparato): 'tocado' {idConcierto: {'2026-12-21': {idCancion: veces}}}, 'interprete', 'notificados' [ids]
 */
(function () {
  'use strict';
  const M = window.Musica, D = window.Directo, H = D.hojas, tr = H.tr, esc = D.esc;
  const WEB = 'https://www.sgae.es/autores-editores/notifica-tus-conciertos/';

  const dia = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  D.apuntarTocada = function (idK, idC, inicio) {
    const t = M.ajustes.get('tocado', {}), f = dia(new Date(inicio));   // el día en que empezó: pasada la medianoche sigue siendo el mismo concierto
    const k = t[idK] = t[idK] || {};
    k[f] = k[f] || {};
    k[f][idC] = (k[f][idC] || 0) + 1;
    Object.keys(k).sort().slice(0, -6).forEach(x => { if (x !== (D.conciertos.find(c => c.id === idK) || {}).fecha) delete k[x]; });   // ensayos viejos
    M.ajustes.set('tocado', t);
  };
  // lo tocado el día del concierto; si no lo hay, null (los ensayos de otros días no cuentan)
  function tocado(k) {
    const t = (M.ajustes.get('tocado', {})[k.id] || {})[k.fecha];
    return t && Object.keys(t).some(id => D.canciones.has(id)) ? t : null;
  }

  const notificados = () => M.ajustes.get('notificados', []);
  D.sgaeDias = function (k) {
    if (!/^(es|ca|eu|gl)$/.test((window.I18N && I18N.lang) || 'es')) return null;
    if (!/^\d{4}-\d\d-\d\d$/.test(k.fecha || '') || !tocado(k) || notificados().includes(k.id)) return null;
    const [a, m, d] = k.fecha.split('-').map(Number), hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    if (new Date(a, m - 1, d) >= hoy) return null;
    const fin = new Date(a, m, Math.min(d, new Date(a, m + 1, 0).getDate()));
    const q = Math.round((fin - hoy) / 864e5);
    return q >= 0 ? q : null;
  };

  H.sgae = function (k) {
    const real = tocado(k);
    // orden del concierto y, detrás, lo que se tocó fuera de la lista
    const plan = [...new Set(D.soloCanciones(D.items(k, 'canciones').concat(D.items(k, 'bises'))))];
    const ids = plan.concat(real ? Object.keys(real).filter(id => !plan.includes(id) && D.canciones.has(id)) : []);
    const filas = ids.map(id => ({ c: D.canciones.get(id), si: real ? !!real[id] : true, veces: (real && real[id]) || 1 }));
    const buenas = () => filas.filter(f => f.si);
    const datos = () => ({ interprete: M.ajustes.get('interprete', ''), sala: k.sala || '', ciudad: k.ciudad || '', fecha: H.fecha(k.fecha) });
    const COL = ['Título', 'Compositor', 'Arreglador', 'Veces', 'Duración'];
    const celdas = f => [f.c.titulo, f.c.compositor || '', f.c.arreglador || '', f.veces, D.mmss(f.c.duracion)];
    const CAB = [['Intérprete', 'interprete'], ['Sala', 'sala'], ['Ciudad', 'ciudad'], ['Fecha', 'fecha']];

    Hoja.abrir({
      titulo: tr('Obras tocadas (SGAE)'),
      nota: tr('Para tu entidad de autores (en España, SGAE). Revisa lo que has tocado y quién lo compuso. Directo no envía nada.'),
      formatos: [{ id: 'obras', html() {
        const d = datos();
        return `<h1>${esc(k.nombre || '')}</h1><p>${CAB.map(([t, x]) => `<b>${esc(tr(t))}:</b> ${esc(d[x])}`).join('<br>')}</p>
          <table><thead><tr><th></th>${COL.map(x => `<th>${esc(tr(x))}</th>`).join('')}</tr></thead><tbody>${
          buenas().map((f, i) => `<tr><td>${i + 1}</td>${celdas(f).map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      } }],
      texto() {
        const d = datos();
        return [k.nombre].concat(CAB.map(([t, x]) => tr(t) + ': ' + d[x]), '', COL.map(tr).join('\t'), buenas().map(f => celdas(f).join('\t'))).join('\n');
      },
      archivo: { nombre: 'obras-' + (k.fecha || 'concierto') + '.csv', tipo: 'text/csv;charset=utf-8',
        datos() { const d = datos(); return Hoja.csv([[k.nombre]].concat(CAB.map(([t, x]) => [tr(t), d[x]]), [[]], [COL.map(tr)], buenas().map(celdas))); } },
      extra(caja, pintar) {
        const P = window.PanelKit;
        const ayuda = P.el('p', 'pk-nota', tr('Los socios de SGAE lo notifican en su Sede Electrónica, en el apartado Notificaciones. El formulario en papel da un mes desde el concierto.') + ' ');
        const a = P.el('a', '', tr('Cómo notificarlo a SGAE')); a.href = WEB; a.target = '_blank'; a.rel = 'noopener'; ayuda.append(a);
        const div = P.el('div', 'sg');
        div.innerHTML = `<div class="sg-datos">
            <label>${esc(tr('Intérprete'))}<input data-d="interprete" autocomplete="off"></label>
            <label>${esc(tr('Sala'))}<input data-d="sala" autocomplete="off"></label>
            <label>${esc(tr('Ciudad'))}<input data-d="ciudad" autocomplete="off"></label></div>
          <p class="pk-nota">${esc(tr(real ? 'Sale marcado lo que has tocado en escena ese día.' : 'No consta que lo hayas tocado en escena ese día: sale la lista entera.'))}</p>
          <ul class="sg-lista">${filas.map((f, i) => `<li data-i="${i}">
            <label class="sg-si"><input type="checkbox" data-f="si"${f.si ? ' checked' : ''}><b translate="no">${esc(f.c.titulo)}</b></label>
            <label class="sg-v">${esc(tr('Veces'))}<input type="number" min="1" max="99" inputmode="numeric" data-f="veces" value="${f.veces}"></label>
            <label>${esc(tr('Compositor'))}<input data-c="compositor" autocomplete="off" value="${esc(f.c.compositor)}"></label>
            <label>${esc(tr('Arreglador'))}<input data-c="arreglador" autocomplete="off" value="${esc(f.c.arreglador)}"></label></li>`).join('')}</ul>
          <label class="hoja-op"><input type="checkbox" class="sg-hecho"${notificados().includes(k.id) ? ' checked' : ''}><span>${esc(tr('Ya está notificado'))}</span></label>`;
        div.querySelectorAll('[data-d]').forEach(i => { i.value = datos()[i.dataset.d]; });
        let t = 0;
        div.addEventListener('input', e => {
          const x = e.target, li = x.closest('li'), f = li && filas[Number(li.dataset.i)];
          if (x.dataset.d === 'interprete') M.ajustes.set('interprete', x.value);
          else if (x.dataset.d) { k[x.dataset.d] = x.value; D.guardarConciertos(); }
          else if (x.dataset.f === 'si') f.si = x.checked;
          else if (x.dataset.f) f.veces = Math.max(1, parseInt(x.value, 10) || 1);
          else if (x.classList.contains('sg-hecho')) {
            M.ajustes.set('notificados', notificados().filter(y => y !== k.id).concat(x.checked ? k.id : [])); M.emitir('conciertos');
          }
          clearTimeout(t); t = setTimeout(pintar, 250);
        });
        div.addEventListener('change', e => {        // al salir del campo: guarda la canción
          const x = e.target; if (!x.dataset.c) return;
          const c = filas[Number(x.closest('li').dataset.i)].c;
          c[x.dataset.c] = x.value.trim(); D.guardar(c); pintar();
        });
        caja.append(ayuda, div);
      }
    });
  };
})();
