(function () {
  'use strict';
  const { C, CFG, axis, baseLayout, seg, loadJSON, fail, $ } = window.CHI;
  const { animate, reveal, progressive, disc, seglin, txt, EL, ease, lerp, cl, TAU } = window.__viz;
  const chiLabel = 'χ₀';

  loadJSON('./data/extra.json').then(function (X) {
    // ============================================================ 1. difficulty sweep (error / target) + sampling bars
    (function sweep() {
      const S = X.sweep2, order = X.mix.order, col = X.mix.color, short = g => g === 'Molecular crystals' ? 'Mol. crystals' : g;
      const LX = Math.log10(1), HX = Math.log10(14000);
      function build(f) {
        const T = [], pm = Math.min(1, f / 0.6), pe = cl((f - 0.6) / 0.3), pc = f >= 1;
        order.forEach(g => {
          const d = S.g[g], xm = Math.pow(10, lerp(LX, Math.log10(100), pm));
          const ix = d.x.map((x, i) => x <= xm ? i : -1).filter(i => i >= 0);
          T.push({ x: ix.map(i => d.x[i]), y: ix.map(i => d.y[i]), mode: 'lines', line: { color: col[g], width: 2.4 }, name: short(g), legendgroup: g,
            hovertemplate: short(g) + '<br>%{x:.0f}k steps<br>error/target %{y:.1f}<extra></extra>' });
          const xs = []; if (pe > 0) { const xe = Math.pow(10, lerp(Math.log10(100), Math.log10(d.cross), pe)); for (let i = 0; i <= 24; i++) xs.push(Math.pow(10, lerp(Math.log10(100), Math.log10(xe), i / 24))); }
          T.push({ x: xs, y: xs.map(x => d.a * Math.pow(x * 1e3, -d.b)), mode: 'lines', line: { color: col[g], width: 2.4, dash: 'dash' }, showlegend: false, legendgroup: g, hoverinfo: 'skip' });
          T.push({ x: pc ? [d.cross, d.cross] : [], y: [0.2, 1], mode: 'lines', line: { color: col[g], width: 1, dash: 'dot' }, showlegend: false, hoverinfo: 'skip' });
          T.push({ x: pc ? [d.cross] : [], y: [1], mode: 'markers', marker: { symbol: 'circle-open', size: 11, color: col[g], line: { width: 2.5 } }, showlegend: false, hovertemplate: short(g) + ' reaches the target at ~%{x:.0f}k steps<extra></extra>' });
        });
        T.push({ x: [1, 14000], y: [1, 1], mode: 'lines', line: { color: '#444', width: 1.5, dash: 'dash' }, showlegend: false, hoverinfo: 'skip' });
        T.push({ x: [100, 100], y: [0.2, 80], mode: 'lines', line: { color: '#aaa', width: 1 }, showlegend: false, hoverinfo: 'skip' });
        Plotly.react('sweep-plot', T, baseLayout({ xaxis: axis('Training steps (thousands)', { type: 'log', range: [LX, HX], tickvals: [1, 10, 100, 1000, 10000], tickformat: '~g' }),
          yaxis: axis('Error / target', { type: 'log', range: [Math.log10(0.2), Math.log10(80)], tickvals: [0.3, 1, 3, 10, 30], tickformat: '~g' }),
          showlegend: false, margin: { l: 62, r: 10, t: 10, b: 50 },
          annotations: [{ x: Math.log10(1.3), y: Math.log10(1.25), xref: 'x', yref: 'y', text: 'Target', showarrow: false, xanchor: 'left', font: { size: 12, color: '#444' } },
            ...(pe > 0.3 ? [{ x: Math.log10(300), y: Math.log10(22), xref: 'x', yref: 'y', text: 'Power-law fit', showarrow: false, xanchor: 'left', font: { size: 12, color: '#555' } }] : [])] }), CFG);
      }
      build(0.01); reveal($('#sweep-plot'), () => progressive(3400, build), 0.4);
      // sampling bars
      const box = $('.sampbox'), sh = X.mix.share, srt = order.slice().sort((a, b) => sh[b] - sh[a]), mx = sh[srt[0]];
      $('#samp-bars').innerHTML = srt.map(g => '<div class="sbar"><div style="color:' + col[g] + ';font-weight:600">' + short(g) + ' <span style="color:#14130f;font-weight:400">' + (100 * sh[g]).toFixed(1) + '%</span></div><i style="--w:' + (100 * sh[g] / mx).toFixed(1) + '%;background:' + col[g] + '44;border-color:' + col[g] + '"></i></div>').join('');
      reveal(box, () => setTimeout(() => box.classList.add('rev'), 1800), 0.3);
    })();

    // ============================================================ 2. scaling laws
    (function scaling() {
      const ramp = ['#fcd5b0', '#f9b27c', '#f58231', '#d0610f', '#8f3d05'], iso = X.iso;
      const logC = iso.map(r => Math.log10(r.C)), logN = iso.map(r => Math.log10(r.nopt));
      const n = iso.length, mx = logC.reduce((a, b) => a + b) / n, my = logN.reduce((a, b) => a + b) / n;
      const slope = logC.reduce((s, x, i) => s + (x - mx) * (logN[i] - my), 0) / logC.reduce((s, x) => s + (x - mx) ** 2, 0), icpt = my - slope * mx;
      const fitN = c => Math.pow(10, icpt + slope * Math.log10(c)), ex = X.iso_extrap['3e+22'];
      const lab = v => { const e = Math.floor(Math.log10(v)); const m = v / Math.pow(10, e); return (m === 1 ? '' : m.toFixed(0) + '×') + '10<sup>' + e + '</sup>'; };
      function build(f) {
        const k = Math.min(n, Math.ceil(f * n - 1e-9)), part = f * n - Math.floor(f * n - 1e-9) - 1 + 1;
        const T = [], U = [];
        iso.forEach((r, i) => {
          if (i >= k) return; const c = ramp[i];
          T.push({ x: r.fit.map(p => p[0]), y: r.fit.map(p => p[1]), mode: 'lines', line: { color: c, width: 2.4 }, name: lab(r.C) + ' FLOPs', legendgroup: lab(r.C), hoverinfo: 'skip' });
          T.push({ x: r.pts.map(p => p[0]), y: r.pts.map(p => p[1]), mode: 'markers', marker: { color: c, size: 7, line: { color: '#fff', width: 1 } }, showlegend: false, legendgroup: lab(r.C), hovertemplate: lab(r.C) + ' FLOPs<br>%{x:.0f}M params<br>loss %{y:.3f}<extra></extra>' });
          T.push({ x: [r.nopt], y: [r.lmin], mode: 'markers', marker: { symbol: 'circle-open', size: 12, color: '#14130f', line: { width: 2 } }, showlegend: false, hovertemplate: 'optimum: %{x:.0f}M params<extra></extra>' });
        });
        Plotly.react('iso-plot', T, baseLayout({ xaxis: axis('Parameters (millions)', { type: 'log', tickvals: [50, 100, 200, 500, 1000], tickformat: '~g', range: [Math.log10(60), Math.log10(1000)] }),
          yaxis: axis('Evaluation loss', { type: 'log', tickvals: [0.3, 0.4, 0.5, 0.7, 1.0], tickformat: '~g' }), legend: { x: 0.02, y: 0.02, yanchor: 'bottom', font: { size: 11 }, bgcolor: 'rgba(255,255,255,.85)' }, margin: { l: 60, r: 10, t: 10, b: 50 }, }), CFG);
        // N_opt vs compute
        const kk = Math.min(n, Math.ceil(f * n * 1.15 - 1e-9)), V = [];
        V.push({ x: iso.slice(0, kk).map(r => r.C), y: iso.slice(0, kk).map(r => r.nopt), mode: 'markers', name: 'row optimum', marker: { color: C.chi, size: 10, line: { color: C.chiDeep, width: 1.5 } },
          error_y: { type: 'data', symmetric: false, array: iso.slice(0, kk).map(r => r.hi - r.nopt), arrayminus: iso.slice(0, kk).map(r => r.nopt - r.lo), color: C.chiDeep, thickness: 1.5, width: 4 }, hovertemplate: '%{x:.1e} FLOPs<br>N_opt %{y:.0f}M<extra></extra>' });
        if (f > 0.8) {
          const g = Math.min(1, (f - 0.8) / 0.2), cs = [3e19, 3e19 * Math.pow(3e22 / 3e19, g)], xs = []; for (let i = 0; i <= 30; i++) xs.push(Math.pow(10, lerp(Math.log10(2e19), Math.log10(3e19) + g * (Math.log10(3e22) - Math.log10(3e19)), i / 30)));
          V.push({ x: xs, y: xs.map(fitN), mode: 'lines', name: 'power-law fit, N ∝ C^' + slope.toFixed(2), line: { color: '#14130f', width: 2, dash: 'dash' }, hoverinfo: 'skip' });
          if (g > 0.999) V.push({ x: [3e22], y: [ex.N_opt_B * 1000], mode: 'markers+text', name: '3×10²² FLOPs target', text: ['  ≈ ' + ex.N_opt_B + ' B parameters'], textposition: 'middle right', textfont: { color: C.chiDeep, size: 13 }, marker: { symbol: 'star', size: 16, color: C.chi, line: { color: C.chiDeep, width: 1.5 } }, hovertemplate: 'extrapolated N_opt ≈ %{y:.0f}M<extra></extra>' });
        }
        Plotly.react('nopt-plot', V, baseLayout({ xaxis: axis('Compute (FLOPs)', { type: 'log', range: [Math.log10(1.5e19), Math.log10(2e23)], tickmode: 'array', tickvals: [1e19, 1e20, 1e21, 1e22, 1e23], ticktext: ['10¹⁹', '10²⁰', '10²¹', '10²²', '10²³'] }), yaxis: axis('Optimal parameters (millions)', { type: 'log', range: [Math.log10(100), Math.log10(4000)], tickvals: [100, 200, 500, 1000, 2000], tickformat: '~g' }),
          legend: { x: 0.02, y: 0.98, bgcolor: 'rgba(255,255,255,.85)', font: { size: 11 } }, margin: { l: 60, r: 10, t: 10, b: 50 } }), CFG);
      }
      const run = () => progressive(3600, build); build(0.01);
      reveal($('#iso-plot'), run, 0.4); $('#sc-replay').addEventListener('click', run);
    })();

    // ============================================================ 3. learned attention
    (function attention() {
      const A = X.attn, cv = $('#at-cv'), rd = $('#at-read'), N = A.pos.length;
      const cen = A.pos.reduce((s, p) => [s[0] + p[0] / N, s[1] + p[1] / N, s[2] + p[2] / N], [0, 0, 0]);
      const P = A.pos.map(p => [p[0] - cen[0], p[1] - cen[1], p[2] - cen[2]]), ext = Math.max(...P.map(p => Math.hypot(...p)));
      const view = { yaw: 0.5, pitch: 0.35 }; let drag = null, t0 = 0, changed = performance.now(), spin = true;
      const mode = seg('at-mode', () => { changed = performance.now(); upd(); }), heads = seg('at-heads', () => { changed = performance.now(); upd(); });
      const lay = $('#at-layer'); lay.addEventListener('input', () => { $('#at-layer-v').textContent = lay.value; changed = performance.now(); upd(); });
      cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; spin = false; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointerup', () => { drag = null; });
      cv.addEventListener('pointermove', e => { if (!drag) return; view.yaw += (e.clientX - drag[0]) * 0.01; view.pitch = cl(view.pitch + (e.clientY - drag[1]) * 0.01, -1.5, 1.5); drag = [e.clientX, e.clientY]; });
      const ctr = A.center, cdist = P.map(p => Math.hypot(p[0] - P[ctr][0], p[1] - P[ctr][1], p[2] - P[ctr][2]));
      const cls = la => la >= -2 ? [3.4, .9] : la >= -6 ? [1.9, .65] : la >= -9 ? [0.9, .45] : null;
      const rc = () => mode() === 'graph' ? 6 : (heads() === 'long' ? A.cut_long : A.cut_local)[+lay.value - 1];
      function upd() {
        const L = +lay.value - 1, la = (heads() === 'long' ? A.long : A.local)[L];
        const k = mode() === 'graph' ? cdist.filter((d, j) => j !== ctr && d <= 6).length : la.filter((v, j) => j !== ctr && cls(v)).length;
        rd.innerHTML = mode() === 'graph' ? 'Fixed graph: <b>' + k + '</b> neighbours<br>cutoff 6 Å, all weighted equally' : 'Layer ' + (L + 1) + ' · ' + (heads() === 'long' ? 'long-range' : 'local') + ' heads<br>learned cutoff <b>' + rc().toFixed(1) + ' Å</b><br>' + k + ' of ' + (N - 1) + ' atoms receive attention';
        if ($('#cut-plot')._fullLayout) Plotly.relayout('cut-plot', { shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: L + 0.5, x1: L + 1.5, y0: 0, y1: 1, fillcolor: 'rgba(245,130,49,.15)', line: { width: 0 }, layer: 'below' }] });
      }
      animate(cv, (c, W, H, t) => {
        if (spin && !drag) view.yaw += 0.003;
        const cy_ = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch), S = Math.min(W, H) * 0.62 / ext, ox = W * 0.5, oy = H * 0.5;
        const pr = P.map(p => { const x1 = p[0] * cy_ + p[2] * sy, z1 = -p[0] * sy + p[2] * cy_, y2 = p[1] * cp - z1 * sp, z2 = p[1] * sp + z1 * cp; return [ox + x1 * S, oy - y2 * S, z2]; });
        const g = ease((performance.now() - changed) / 600), L = +lay.value - 1, la = (heads() === 'long' ? A.long : A.local)[L], R = rc(), cp0 = pr[ctr];
        // cutoff sphere (silhouette)
        c.beginPath(); c.arc(cp0[0], cp0[1], R * S * g, 0, TAU); c.fillStyle = 'rgba(245,130,49,.06)'; c.fill(); c.setLineDash([7, 5]); c.strokeStyle = 'rgba(245,160,90,.9)'; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
        A.bonds.forEach(b => seglin(c, pr[b[0]][0], pr[b[0]][1], pr[b[1]][0], pr[b[1]][1], 'rgba(170,180,195,.45)', 2));
        // attention / graph edges
        pr.forEach((p, j) => {
          if (j === ctr) return; let w = 0, al = 0, col = C.chi;
          if (mode() === 'graph') { if (cdist[j] <= 6) { w = 2; al = .8; col = '#8fb4ff'; } } else { const q = cls(la[j]); if (q) { w = q[0]; al = q[1]; } }
          if (w) { c.globalAlpha = al * g; c.lineCap = 'round'; seglin(c, cp0[0], cp0[1], p[0], p[1], col, w * (0.9 + 0.1 * Math.sin(t * 3 - cdist[j] * .5))); c.globalAlpha = 1; }
        });
        pr.map((p, j) => [p, j]).sort((a, b) => a[0][2] - b[0][2]).forEach(([p, j]) => {
          if (j === ctr) { disc(c, p[0], p[1], 11, C.chi, '#fff'); return; }
          const d = (p[2] + ext) / (2 * ext), el = A.z[j]; c.globalAlpha = 0.55 + 0.45 * d; disc(c, p[0], p[1], el === 1 ? 3.6 : 6.5, el === 1 ? '#e8ecf4' : el === 8 ? '#e0483a' : el === 7 ? '#5b82e8' : '#9aa3b2'); c.globalAlpha = 1;
        });
        txt(c, mode() === 'graph' ? 'graph model: edges only inside a fixed radius' : 'χ₀: every atom attends to every atom', 14, H - 14, { size: 12, col: '#cfd8e6' });
      });
      // right-hand plots
      const L20 = [...Array(20)].map((_, i) => i + 1);
      Plotly.react('cut-plot', [
        { x: L20, y: A.cut_long, mode: 'lines+markers', name: 'long-range heads', line: { color: C.chi, width: 2 }, marker: { color: C.chi, size: 7 } },
        { x: L20, y: A.cut_local, mode: 'lines+markers', name: 'local heads', line: { color: '#8a8880', width: 2 }, marker: { color: '#8a8880', size: 7 } },
        { x: [0.5, 20.5], y: [30, 30], mode: 'lines', line: { color: C.chi, dash: 'dot', width: 1 }, showlegend: false, hoverinfo: 'skip' }, { x: [0.5, 20.5], y: [6, 6], mode: 'lines', line: { color: '#8a8880', dash: 'dot', width: 1 }, showlegend: false, hoverinfo: 'skip' }],
        baseLayout({ xaxis: axis('Layer', { range: [0.5, 20.5], dtick: 2 }), yaxis: axis('Learned cutoff (Å)', { type: 'log', range: [Math.log10(2.5), Math.log10(45)], tickvals: [3, 6, 10, 30], tickformat: '~g' }), legend: { orientation: 'h', y: 1.25, font: { size: 11 } }, margin: { l: 62, r: 8, t: 22, b: 50 } }), CFG);
      const cv_ = X.attn.curves, band = (k, col, name) => [{ x: cv_[k].r.concat(cv_[k].r.slice().reverse()), y: cv_[k].hi.concat(cv_[k].lo.slice().reverse()), fill: 'toself', fillcolor: col + '33', line: { width: 0 }, hoverinfo: 'skip', showlegend: false },
        { x: cv_[k].r, y: cv_[k].med, mode: 'lines', name, line: { color: col, width: 2.4 } }];
      Plotly.react('att-plot', [...band('local', '#6b6a66', 'local heads'), ...band('long', C.chi, 'long-range heads (30 Å layers)'), { x: [1, 45], y: [1, 1], mode: 'lines', line: { color: '#b5b4ae', dash: 'dash', width: 1 }, showlegend: false, hoverinfo: 'skip' }],
        baseLayout({ xaxis: axis('Pair distance (Å)', { type: 'log', range: [Math.log10(0.9), Math.log10(40)], tickvals: [1, 2, 5, 10, 20, 30], tickformat: '~g' }), yaxis: axis('Attention × n', { type: 'log', range: [-3.1, 2.2], tickvals: [1e-3, 1e-2, 0.1, 1, 10, 100], tickformat: '~g' }),
          legend: { x: 0.02, y: 0.04, yanchor: 'bottom', font: { size: 10 }, bgcolor: 'rgba(255,255,255,.85)' }, margin: { l: 62, r: 8, t: 6, b: 45 } }), CFG);
      setTimeout(upd, 400); upd();
    })();
  }).catch(e => { console.warn('how section', e); fail('sweep-plot', e); });
})();
