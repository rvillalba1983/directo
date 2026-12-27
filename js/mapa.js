/*
 * mapa.js — Directo: el mapa de la canción por secciones (nivel 3). Cada parte con sus compases y, si cambian, su tempo, su compás
 * y su tono. Es de todos: c.mapa viaja con la canción (se limpia en datos.js).
 *   parte: {n: nombre, c: compases, bpm, fin: tempo al que llega poco a poco, compas: '3/4', ritmo: de compases.js, semi: semitonos}
 *   Lo que falta (null) es lo de la canción.
 *
 * D.mapa.leer(c)          -> [{n, c, ini: primer compás, bpm, fin, compas, ritmo, semi}] con todo resuelto, o null si no hay mapa
 * D.mapa.compas(ps, n)    -> {i: parte, j: compás dentro de ella, marco: para el clic}, o null si ya se ha acabado
 * D.mapa.segundos(ps, desde)  lo que dura (desde la parte «desde»)
 * D.mapa.deLetra(txt)     -> partes sacadas de los nombres de la letra («Estribillo:»)
 * D.mapa.titulos(ps, nombres) -> por parte, qué título de la letra le toca (su índice, o -1)
 * D.mapa.editor(caja, c, alCambiar)
 */
(function () {
  'use strict';
  const M = window.Musica, D = window.Directo, A = window.Acordes, esc = D.esc;
  const tr = s => (window.I18N ? I18N.t(s) : s);
  const COMPASES = ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '9/8', '12/8'], MAX = 60;

  function leer(c) {
    if (!c || !c.bpm || !Array.isArray(c.mapa) || !c.mapa.length) return null;
    let ini = 0;
    return c.mapa.map(x => {
      const p = { n: x.n, c: x.c, ini, bpm: x.bpm || c.bpm, fin: x.fin || null, compas: x.compas || c.compas, ritmo: x.ritmo || (x.compas ? null : c.ritmo || null), semi: x.semi || 0 };
      ini += x.c;
      return p;
    });
  }
  function compas(ps, n) {
    const i = ps.findIndex(p => n < p.ini + p.c); if (i < 0) return null;
    const p = ps[i], j = Math.max(0, n - p.ini);
    // el cambio gradual llega a su tempo en el último compás de la parte
    const bpm = p.fin ? p.bpm + (p.fin - p.bpm) * (p.c > 1 ? j / (p.c - 1) : 1) : p.bpm;
    return { i, j, marco: D.marco(bpm, p.compas, p.ritmo) };
  }
  function segundos(ps, desde) {
    let s = 0;
    const u = ps[ps.length - 1];
    for (let n = ps[desde || 0].ini; n < u.ini + u.c; n++) { const m = compas(ps, n).marco; s += m.p / m.t * 60 / m.bpm; }
    return s;
  }
  // compases que se ven escritos con barras («| Am | G |»); si no, 8
  function deLetra(txt) {
    const out = []; let barras = 0, x = null;
    const cerrar = () => { if (x) { if (barras) x.c = Math.min(200, barras); out.push(x); } };
    A.lineas(txt).forEach(l => {
      if (l.tipo === 'seccion') { cerrar(); x = { n: l.texto.slice(0, 40), c: 8 }; barras = 0; }
      else if (l.tipo === 'acordes' && x) barras += l.texto.slice(l.desde || 0).split('|').filter(y => y.trim()).length * (l.texto.includes('|') ? 1 : 0);
    });
    cerrar();
    return out.slice(0, MAX);
  }
  const plano = s => D.claveEtiqueta(String(s || '')).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  function titulos(ps, nombres) {
    const ns = nombres.map(plano), usados = {};
    return ps.map(p => {
      const k = plano(p.n), sitios = ns.map((x, i) => (x === k ? i : -1)).filter(i => i >= 0);
      if (!sitios.length) return -1;
      const v = usados[k] = (usados[k] || 0) + 1;
      return sitios[Math.min(v, sitios.length) - 1];           // un estribillo escrito una sola vez vale para todos
    });
  }

  function editor(caja, c, alCambiar) {
    let abierta = -1;
    caja.classList.add('mp-ed');
    const nombreR = x => (x.ritmo ? x.ritmo.nombre : x.compas || '');
    const resumen = x => [x.bpm || x.fin ? esc((x.bpm || c.bpm || '?') + (x.fin ? ' → ' + x.fin : '') + ' BPM') : '', esc(nombreR(x)), x.semi ? (x.semi > 0 ? '+' : '') + esc(x.semi) : ''].filter(Boolean).join(' · ');
    const total = () => { const ps = leer(c); return ps ? `<span>Dura</span> <b translate="no">${D.mmss(segundos(ps))}</b>` : (c.mapa || []).length ? 'Pon el tempo de la canción para usar el mapa.' : ''; };
    function pintar() {
      const l = c.mapa || [], ps = leer(c);
      caja.innerHTML = `<p class="nota">Con el mapa, el clic sigue los cambios de tempo y de compás, la letra baja a cada parte y se ve cuál viene después. El tono de cada parte solo se anuncia: los acordes se quedan como están escritos.</p>
        <ol class="mp-l">${l.map((x, i) => `<li data-i="${i}"><div class="mp-f">
          <input class="mp-n" value="${esc(x.n)}" maxlength="40" autocomplete="off" aria-label="${esc(tr('Nombre de la parte'))}" translate="no">
          <label class="mp-c"><input class="mp-cc" type="number" min="1" max="200" inputmode="numeric" value="${esc(x.c)}" aria-label="Compases"><span>compases</span></label>
          <button type="button" class="paso mp-mas" aria-expanded="${i === abierta}" aria-label="Más de esta parte">⋯</button></div>
          <p class="mp-r" dir="ltr" translate="no">${resumen(x)}</p>
          ${i === abierta ? `<div class="mp-d campos">
            <label>Tempo (BPM)<input class="mp-bpm" type="number" min="20" max="320" inputmode="numeric" value="${esc(x.bpm || '')}" placeholder="${esc(c.bpm || '')}"></label>
            <label>Llega poco a poco a<input class="mp-fin" type="number" min="20" max="320" inputmode="numeric" value="${esc(x.fin || '')}" placeholder="—"></label>
            <label>Compás<select class="mp-k"><option value="">El de la canción</option>${COMPASES.map(k => `<option translate="no" ${!x.ritmo && x.compas === k ? 'selected' : ''}>${k}</option>`).join('')}${x.ritmo ? `<option value="r" selected translate="no">${esc(x.ritmo.nombre)}</option>` : ''}<option value="metro">De los metrónomos…</option></select></label>
            <label>Tono<select class="mp-s">${Array.from({ length: 23 }, (_, k) => 11 - k).map(k => `<option value="${k}" ${k === (x.semi || 0) ? 'selected' : ''} translate="no">${c.tonica != null ? A.nombreNota(c.tonica + (c.semitonos || 0) + k) + (c.menor ? 'm' : '') + ' ' : ''}(${k > 0 ? '+' : ''}${k})</option>`).join('')}</select></label>
            <div class="fila-botones ancho"><button type="button" class="boton" data-a="sube">Subir</button><button type="button" class="boton" data-a="baja">Bajar</button><button type="button" class="boton" data-a="copia">Repetir</button><button type="button" class="boton peligro" data-a="quita">Quitar</button></div></div>` : ''}</li>`).join('')}</ol>
        <p class="mp-t" role="status">${total()}</p>
        <div class="fila-botones"><button type="button" class="boton" data-a="mas">＋ Añadir una parte</button>
          ${!l.length && deLetra(c.cifrado).length ? '<button type="button" class="boton" data-a="letra">Sacar las partes de la letra</button>' : ''}
          <button type="button" class="boton" data-a="dura" ${ps && Math.round(segundos(ps)) !== c.duracion ? '' : 'hidden'}>Usar como duración</button></div>`;
    }
    const cambio = repinta => { if (!c.mapa.length) c.mapa = null; alCambiar(); if (repinta) pintar(); };
    // al escribir no se repinta todo, o se perdería la casilla a la que acabas de pasar
    const retocar = (li, x) => { const ps = leer(c); li.querySelector('.mp-r').innerHTML = resumen(x); caja.querySelector('.mp-t').innerHTML = total(); caja.querySelector('[data-a=dura]').hidden = !ps || Math.round(segundos(ps)) === c.duracion; cambio(); };
    const num = (v, a, b) => { const n = Math.round(Number(v)); return n >= a && n <= b ? n : null; };
    caja.oninput = e => {
      e.stopPropagation();
      const li = e.target.closest('li'), x = li && c.mapa[li.dataset.i]; if (!x) return;
      if (e.target.matches('.mp-n')) { x.n = e.target.value; cambio(); }
      else if (e.target.matches('.mp-cc')) { x.c = num(e.target.value, 1, 200) || x.c; retocar(li, x); }
      else if (e.target.matches('.mp-bpm')) { x.bpm = num(e.target.value, 20, 320); retocar(li, x); }
      else if (e.target.matches('.mp-fin')) { x.fin = num(e.target.value, 20, 320); retocar(li, x); }
    };
    caja.onchange = e => {
      e.stopPropagation();
      const li = e.target.closest('li'), x = li && c.mapa[li.dataset.i], t = e.target; if (!x) return;
      if (t.matches('.mp-s')) x.semi = Number(t.value) || null;
      else if (t.matches('.mp-k')) {
        if (t.value === 'metro') { Compases.elegir({ ritmo: x.ritmo, bpm: x.bpm || c.bpm, alElegir(r) { x.ritmo = r; x.compas = null; cambio(true); } }); pintar(); return; }
        if (t.value !== 'r') { x.ritmo = null; x.compas = t.value || null; const r = t.querySelector('[value=r]'); if (r) r.remove(); }
      }
      else return;
      retocar(li, x);
    };
    caja.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      const li = b.closest('li'), i = li ? Number(li.dataset.i) : -1, a = b.dataset.a, l = c.mapa = c.mapa || [];
      if (b.classList.contains('mp-mas')) { abierta = abierta === i ? -1 : i; if (!l.length) c.mapa = null; pintar(); const y = caja.querySelectorAll('.mp-mas')[i]; if (y) y.focus(); return; }
      if (a === 'mas') { if (l.length >= MAX) return; l.push({ n: tr('Parte') + ' ' + (l.length + 1), c: 8 }); abierta = -1; }
      else if (a === 'letra') { c.mapa = deLetra(c.cifrado); M.aviso('Repasa los compases de cada parte.', 5000); }
      else if (a === 'dura') { c.duracion = Math.round(segundos(leer(c))); alCambiar(true); pintar(); return; }
      else if (a === 'sube' && i > 0) { l.splice(i - 1, 0, l.splice(i, 1)[0]); abierta = i - 1; }
      else if (a === 'baja' && i < l.length - 1) { l.splice(i + 1, 0, l.splice(i, 1)[0]); abierta = i + 1; }
      else if (a === 'copia' && l.length < MAX) { l.splice(i + 1, 0, JSON.parse(JSON.stringify(l[i]))); abierta = i + 1; }
      else if (a === 'quita') { l.splice(i, 1); abierta = -1; }
      cambio(true);
      if (a === 'mas') { const y = [...caja.querySelectorAll('.mp-n')].pop(); if (y) { y.focus(); y.select(); } }
    };
    pintar();
    return { pintar };
  }

  D.mapa = { leer, compas, segundos, deLetra, titulos, editor };
})();
