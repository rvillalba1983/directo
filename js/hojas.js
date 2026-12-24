/*
 * hojas.js — Directo: la lista del concierto en papel o PDF (nivel 3, sobre v1/base/hoja.js).
 *
 * D.hojas.lista(concierto)   para el suelo (títulos lo más grandes posible) o para el técnico (tono, tempo, cejilla, notas)
 */
(function () {
  'use strict';
  const D = window.Directo, A = window.Acordes, esc = D.esc;
  const tr = s => (window.I18N && s ? I18N.t(s) : s);
  const CSS = `<style>
.hl-suelo{font-family:var(--pk-titulo);line-height:1.14;text-transform:uppercase}
.hl-suelo .hl-cab{font:400 11pt/1.3 var(--pk-letra);text-transform:none;margin-bottom:2mm}
.hl-suelo .f{display:flex;gap:.35em;align-items:baseline}
.hl-suelo .n{min-width:1.1em;opacity:.55;font-size:.6em}
.hl-suelo .t{overflow-wrap:anywhere}
.hl-suelo.dos{columns:2;column-gap:6mm}.hl-suelo .f,.hl-suelo .p,.hl-suelo .g{break-inside:avoid}
.hl-suelo .k{text-transform:none;margin-inline-start:auto;font-size:.6em;white-space:nowrap}
.hl-suelo .p{font:700 .5em/1.5 var(--pk-letra);text-transform:none;border-block:.4mm dashed #000;margin:.25em 0;padding:.1em 0}
.hl-suelo .g{font-size:.55em;border-top:.8mm solid #000;margin-top:.4em;padding-top:.15em}
.hl-tec td:not(.t):not(:last-child){white-space:nowrap}
.hl-tec .p td{background:#e4e4e4;font-weight:700}
.hl-tec .g td{border-bottom:.6mm solid #000;font-weight:700;padding-top:4mm}
.hl-tec .t{font-weight:700}.hl-tec small{display:block;font-weight:400}
</style>`;
  const texTono = c => { const d = document.createElement('i'); d.innerHTML = c.tonica == null ? '' : A.tono(c.tonica, false, c.semitonos).split('</b>')[0]; return d.textContent + (c.menor && d.textContent ? 'm' : ''); };
  // la fecha guardada (2026-12-21) en el formato de cada idioma
  const fecha = f => { if (!/^\d{4}-\d\d-\d\d$/.test(f || '')) return f || ''; const d = new Date(f + 'T12:00'); try { return d.toLocaleDateString((window.I18N && I18N.lang) || 'es', { dateStyle: 'long' }); } catch (e) { return f; } };

  // [{tipo: 'grupo'|'pausa'|'cancion', n, texto, c, seg}] en orden; sin reservas si no se piden
  function filas(k, reservas) {
    const out = [];
    let n = 0;
    D.plano(k).forEach((x, i, l) => {
      if (x[0] === '#') { n = 0; if (l[i + 1] && l[i + 1][0] !== '#') out.push({ tipo: 'grupo', id: x, texto: tr(x === '#bises' ? 'Bises' : 'Reservas') }); return; }
      const p = D.pausa(k, x);
      out.push(p ? { tipo: 'pausa', texto: p.texto, seg: p.seg } : { tipo: 'cancion', n: ++n, c: D.ver(D.canciones.get(x)) });
    });
    const r = out.findIndex(f => f.id === '#reservas');
    return reservas || r < 0 ? out : out.slice(0, r);
  }
  const cabecera = k => [k.nombre, fecha(k.fecha)].filter(Boolean).join(' · ');
  const conMin = f => f.texto + (f.seg ? ' · ' + D.mmss(f.seg) : '');

  function suelo(k, op) {
    const l = filas(k, op.reservas);
    return CSS + `<div class="hl-suelo${l.length > 26 ? ' dos' : ''}"><div class="hl-cab">${esc(cabecera(k))}</div>` + l.map(f =>
      f.tipo === 'grupo' ? `<div class="g">${esc(f.texto)}</div>`
        : f.tipo === 'pausa' ? `<div class="p">${esc(conMin(f))}</div>`
          : `<div class="f"><span class="n">${f.n}</span><span class="t">${esc(f.c.titulo)}</span>${op.tono && f.c.tonica != null ? `<span class="k">${esc(texTono(f.c))}${f.c.capo ? ' · ' + f.c.capo : ''}</span>` : ''}</div>`).join('') + '</div>';
  }
  function tecnico(k, op) {
    const col = ['', 'Canción', 'Tono', 'BPM', 'Compás', 'Cejilla', 'Duración', 'Notas'];
    const lista = D.items(k, 'canciones'), total = D.duracion(lista, k);
    return CSS + `<div class="hl-tec"><h1>${esc(k.nombre || '')}</h1><p>${esc([fecha(k.fecha), k.sala, k.ciudad, total ? D.mmss(total) : ''].filter(Boolean).join(' · '))}${[['Prueba de sonido', k.prueba], ['Salida a escena', k.salida]].filter(x => x[1]).map(x => `<br>${esc(tr(x[0]))}: ${esc(x[1])}`).join('')}</p>
      <table><thead><tr>${col.map(x => `<th>${esc(tr(x))}</th>`).join('')}</tr></thead><tbody>` + filas(k, op.reservas).map(f =>
      f.tipo === 'grupo' ? `<tr class="g"><td colspan="8">${esc(f.texto)}</td></tr>`
        : f.tipo === 'pausa' ? `<tr class="p"><td colspan="8">${esc(conMin(f))}</td></tr>`
          : `<tr><td>${f.n}</td><td class="t">${esc(f.c.titulo)}<small>${esc(f.c.artista)}</small></td><td>${esc(texTono(f.c))}</td><td>${esc(f.c.bpm || '')}</td><td>${f.c.bpm ? esc(f.c.compas) : ''}</td><td>${[esc(f.c.capo || ''), f.c.afinacion ? esc(tr(D.afinacion(f.c.afinacion)[1])) : ''].filter(Boolean).join('<br>')}</td><td>${D.mmss(f.c.duracion)}</td><td>${esc(f.c.notas)}</td></tr>`).join('') + '</tbody></table></div>';
  }
  const texto = (k, op) => [cabecera(k), ''].concat(filas(k, op.reservas).map(f =>
    f.tipo === 'grupo' ? '\n' + f.texto : f.tipo === 'pausa' ? '— ' + conMin(f) : `${f.n}. ${f.c.titulo}${op.tono && f.c.tonica != null ? ' (' + texTono(f.c) + ')' : ''}`)).join('\n');

  D.hojas = {
    filas, fecha, texTono, tr,
    lista(k) {
      Hoja.abrir({
        titulo: tr('Lista en papel'),
        formatos: [{ id: 'suelo', nombre: tr('Para el suelo'), encajar: true, html: op => suelo(k, op) }, { id: 'tecnico', nombre: tr('Para el técnico'), html: op => tecnico(k, op) }],
        opciones: [{ id: 'tono', nombre: tr('Con el tono y la cejilla'), valor: true }, { id: 'reservas', nombre: tr('Con las reservas'), valor: false }],
        texto: op => texto(k, op)
      });
    }
  };
})();
