/*
 * curva.js — Directo: ¿la banda corre o se frena? (nivel 3). El tempo a lo largo de una grabación del ensayo, por canción.
 * D.curva es un botón para la lista de grabaciones ({texto, si(m), abrir(m, caja, {oir})}, ver grabacion.js). Mide pulso.js.
 */
(function () {
  'use strict';
  const D = window.Directo, G = window.Grabacion;
  if (!G || !window.Pulso || !Pulso.curva) return;
  const tr = s => (window.I18N ? I18N.t(s) : s);
  const CLARO = 0.12, MIN = 16, NOTA = 3;                 // pulso que se puede seguir; segundos de canción; BPM a partir de los que se avisa
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const mediana = l => { const o = l.slice().sort((a, b) => a - b); return o.length % 2 ? o[o.length >> 1] : (o[o.length / 2 - 1] + o[o.length / 2]) / 2; };
  const num = v => (typeof v === 'number' && isFinite(v) ? v : null);

  // qué se tocó en cada trozo; las grabaciones viejas y los vídeos son un trozo solo
  function tramos(m, dur) {
    const d = m.datos || {}, l = (Array.isArray(d.tramos) ? d.tramos : []).filter(x => x && num(x.t) != null);
    if (!l.length) { const c = d.ensayo && D.canciones.get(d.ensayo); return [{ a: 0, b: dur, titulo: c ? c.titulo : m.nombre, bpm: c && c.bpm || null }]; }
    return l.map((x, i) => ({ a: x.t, b: l[i + 1] ? l[i + 1].t : dur, titulo: String(x.titulo || ''), bpm: num(x.bpm), id: x.id })).filter(x => x.id && x.b - x.a >= MIN);
  }

  // los puntos sin pulso claro no cuentan (pausas, hablar, final)
  function resumen(ps) {
    const l = ps.filter(p => p.claro >= CLARO);
    if (l.length < 4) return null;
    const n = Math.min(4, Math.floor(l.length / 2)), ini = mediana(l.slice(0, n).map(p => p.bpm)), fin = mediana(l.slice(-n).map(p => p.bpm));
    // dónde cambia más en unos 10 segundos seguidos
    let salto = null;
    for (let i = 0; i + 5 < l.length; i++) { const d = l[i + 5].bpm - l[i].bpm; if (l[i + 5].t - l[i].t < 14 && (!salto || Math.abs(d) > Math.abs(salto.d))) salto = { d, t: l[i].t }; }
    return { ini: Math.round(ini), fin: Math.round(fin), dif: Math.round(fin) - Math.round(ini), salto: salto && Math.abs(salto.d) >= NOTA ? salto : null };
  }

  function grafica(ps, x, oir) {
    const W = 340, H = 180, L = 32, R = 38, T = 10, B = 24, l = ps.filter(p => p.claro >= CLARO), v = l.map(p => p.bpm).concat(x.bpm || []);
    const medio = (Math.min(...v) + Math.max(...v)) / 2, alto = Math.max(12, (Math.max(...v) - Math.min(...v)) * 1.3), y0 = medio - alto / 2, y1 = medio + alto / 2;      // mínimo 12 BPM de alto: que un temblor no parezca una carrera
    const X = t => L + (t - x.a) / (x.b - x.a) * (W - L - R), Y = b => T + (y1 - b) / (y1 - y0) * (H - T - B), f = n => n.toFixed(1);
    let d = '', antes = null;
    ps.forEach(p => { if (p.claro < CLARO) { antes = null; return; } d += (antes ? 'L' : 'M') + f(X(p.t)) + ' ' + f(Y(p.bpm)); antes = p; });
    const paso = [2, 5, 10, 20, 50].find(s => alto / s <= 5) || 50, marcas = []; for (let b = Math.ceil(y0 / paso) * paso; b <= y1; b += paso) marcas.push(b);
    const largo = x.b - x.a, pt = [10, 15, 30, 60, 120, 300].find(s => largo / s <= 5) || 600, ts = []; for (let t = 0; t <= largo; t += pt) ts.push(t);
    const u = l[l.length - 1], caja = document.createElement('div');
    caja.className = 'cu-g'; caja.dir = 'ltr';
    caja.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" translate="no">
      ${marcas.map(b => `<line class="cu-r" x1="${L}" x2="${W - R}" y1="${f(Y(b))}" y2="${f(Y(b))}"/><text x="${L - 8}" y="${f(Y(b) + 5)}" text-anchor="end">${b}</text>`).join('')}
      ${ts.map(t => `<text x="${f(X(x.a + t))}" y="${H - 6}" text-anchor="middle">${mmss(x.a + t)}</text>`).join('')}
      ${x.bpm ? `<line class="cu-ref" x1="${L}" x2="${W - R}" y1="${f(Y(x.bpm))}" y2="${f(Y(x.bpm))}"/>` : ''}
      <path class="cu-l" d="${d}"/><circle class="cu-p" cx="${f(X(u.t))}" cy="${f(Y(u.bpm))}" r="5"/><text class="cu-u" x="${f(X(u.t) + 8)}" y="${f(Y(u.bpm) + 5)}">${Math.round(u.bpm)}</text>
      <g class="cu-c" visibility="hidden"><line y1="${T}" y2="${H - B}"/><circle r="5"/></g></svg>
      <p class="cu-v"><span class="cu-t" translate="no"></span> <button type="button" class="cu-oir" hidden></button></p>`;
    caja.querySelector('svg').setAttribute('aria-label', `${tr('Tempo')}: ${x.titulo}`);
    const svg = caja.querySelector('svg'), c = caja.querySelector('.cu-c'), b = caja.querySelector('.cu-oir');
    let i = l.length - 1;
    const ver = k => {
      i = Math.max(0, Math.min(l.length - 1, k)); const p = l[i];
      c.setAttribute('visibility', 'visible'); c.setAttribute('transform', `translate(${f(X(p.t))} 0)`); c.querySelector('circle').setAttribute('cy', f(Y(p.bpm)));
      caja.querySelector('.cu-t').textContent = `${mmss(p.t)} · ${Math.round(p.bpm)} BPM`;
      b.hidden = false; b.textContent = '▶ ' + tr('Escuchar desde aquí');
    };
    const mover = e => { const r = svg.getBoundingClientRect(), t = x.a + ((e.clientX - r.left) / r.width * W - L) / (W - L - R) * (x.b - x.a); let m = 0; l.forEach((p, k) => { if (Math.abs(p.t - t) < Math.abs(l[m].t - t)) m = k; }); ver(m); };
    svg.addEventListener('pointermove', mover); svg.addEventListener('pointerdown', mover);
    svg.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); ver(i + k); } });
    b.onclick = () => oir(Math.max(0, l[i].t - 4));           // un poco antes, para oír el cambio
    return caja;
  }

  async function abrir(m, caja, o) {
    caja.innerHTML = '<p class="gr-nota" role="status">Midiendo el tempo…</p>';
    try {
      const t = await G.biblioteca.cargar(m.id); if (!t) throw new Error('sin audio');
      const dur = t.pcm.length / t.sr, l = tramos(m, dur), out = [];
      for (const x of l) {
        const pcm = t.pcm.subarray(Math.floor(x.a * t.sr), Math.floor(x.b * t.sr));
        const ps = await Pulso.curva({ sampleRate: t.sr, numberOfChannels: 1, length: pcm.length, duration: pcm.length / t.sr, getChannelData: () => pcm }, { cerca: x.bpm });
        out.push([x, (ps || []).map(p => Object.assign(p, { t: p.t + x.a }))]);
      }
      if (!caja.isConnected) return;
      caja.textContent = '';
      if (!out.length) caja.innerHTML = '<p class="gr-nota">Es muy corta para medir el tempo: hacen falta unos 16 segundos de canción.</p>';
      out.forEach(([x, ps]) => {
        const s = document.createElement('section'), r = resumen(ps); s.className = 'cu';
        s.innerHTML = '<h4 translate="no"></h4><p class="cu-f"></p>'; s.querySelector('h4').textContent = x.titulo;
        const fr = s.querySelector('.cu-f');
        if (!r) fr.textContent = 'No se oye un pulso claro en esta parte.';
        else {
          fr.innerHTML = `<b>${Math.abs(r.dif) < NOTA ? `Os mantenéis: de ${r.ini} a ${r.fin} BPM.` : r.dif > 0 ? `Corréis: empezáis a ${r.ini} y acabáis a ${r.fin} BPM.` : `Os frenáis: empezáis a ${r.ini} y acabáis a ${r.fin} BPM.`}</b>`
            + (r.salto ? ` <span>${r.salto.d > 0 ? 'Donde más se acelera:' : 'Donde más se frena:'}</span> <span translate="no">${mmss(r.salto.t)}</span>` : '')
            + (x.bpm ? `<small class="cu-k"><i></i> <span>${`Tempo de la canción: ${Math.round(x.bpm)} BPM`}</span></small>` : '');
          s.appendChild(grafica(ps, x, o.oir));
        }
        caja.appendChild(s);
      });
    } catch (e) { console.warn('curva:', e); caja.innerHTML = '<p class="gr-nota">No se ha podido medir el tempo.</p>'; }
  }

  D.curva = { get texto() { return '📈 ' + tr('¿Corremos?'); }, si: m => !!m.datos && m.datos.app === 'directo', abrir };
  D.curva.resumen = resumen;
})();
