(function () {
  'use strict';
  const { C, DARK, CFG, axis, baseLayout, loadJSON, fail, $, $$, mae } = window.CHI;
  const HW = DARK ? '#0a0a0b' : '#f6f6f4';  // hydrogen: inverted by the dark-mode canvas filter
  const { fit, animate, reveal, disc, seglin, txt, mol, EL, ease, lerp, cl, TAU } = window.__viz;
  const chiLabel = 'χ₀';
  const growBars = (id, ys, axisKey) => window.__viz.progressive(1000, f => {
    const e = ease(f); Plotly.restyle(id, { [axisKey || 'y']: ys.map(v => v.map(x => x * e)) }, ys.map((_, i) => i));
  });

  // ------------------------------------------------------------ 1B water: peak positions and heights
  loadJSON('./data/rdf.json').then(function (D) {
    const ex = D.expt, sg = D.depths;
    function ext(r, g, lo, hi, kind) {
      let bi = -1;
      for (let i = 1; i < r.length - 1; i++) { if (r[i] < lo || r[i] > hi) continue; if (bi < 0 || (kind === 'max' ? g[i] > g[bi] : g[i] < g[bi])) bi = i; }
      const y0 = g[bi - 1], y1 = g[bi], y2 = g[bi + 1], den = y0 - 2 * y1 + y2, dx = den !== 0 ? 0.5 * (y0 - y2) / den : 0, h = r[bi + 1] - r[bi];
      return { r: r[bi] + dx * h, g: y1 - 0.25 * (y0 - y2) * dx };
    }
    const feat = (r, oo, oh, hh) => [ext(r, oo, 2.4, 3.2, 'max'), ext(r, oo, 3.1, 3.9, 'min'), ext(r, oo, 4.0, 5.0, 'max'), ext(r, oh, 1.5, 2.3, 'max'), ext(r, hh, 2.1, 2.7, 'max')];
    const E = feat(ex.r_A, ex.gOO, ex.gOH, ex.gHH), S = feat(sg.r_A, sg.gOO_depth0, sg.gOH_depth0, sg.gHH_depth0);
    const names = ['O–O<br>1st peak', 'O–O<br>1st minimum', 'O–O<br>2nd peak', 'O–H<br>H-bond peak', 'H–H<br>1st peak'];
    function mk(id, key, ylab, rng) {
      const ev = E.map(o => o[key]), sv = S.map(o => o[key]), z = ev.map(() => 0);
      const tr = (name, y, col, line) => ({ type: 'bar', name, x: names, y: z, text: y.map(v => v.toFixed(2)), textposition: 'outside', cliponaxis: false, marker: { color: col, line: { color: line, width: 2 } }, hovertemplate: name + '<br>%{x}: %{text}<extra></extra>' });
      Plotly.react(id, [tr('Experiment (Soper 2013)', ev, '#cfcdc6', '#6b6a66'), tr(chiLabel + ', 1B-atom droplet', sv, C.chi + 'cc', C.chiDeep)],
        baseLayout({ barmode: 'group', bargap: .25, yaxis: axis(ylab, { range: rng }), xaxis: { tickfont: { size: 17 }, automargin: true }, legend: { orientation: 'h', y: 1.12 }, margin: { l: 60, r: 10, t: 30, b: 50 } }), CFG);
      reveal($('#' + id), () => growBars(id, [ev, sv]), 0.4);
    }
    mk('peak-pos', 'r', 'Position (Å)', [0, 5.6]);
    mk('peak-hgt', 'g', 'Height of g(r)', [0, 2.9]);
  }).catch(e => fail('peak-pos', e));

  // ------------------------------------------------------------ density simulation: a real chi0 NPT trajectory (dibromomethane)
  Promise.all([loadJSON('./data/dibromomethane.json'), fetch('./data/dibromomethane_frames.u16').then(r => r.arrayBuffer())]).then(function ([M, buf]) {
    const rd = $('#sim-read'), cv = $('#sim'), Q = new Uint16Array(buf), N = M.n, NF = M.nframes, FPS = 30, HOLD = 3.5, T_PLAY = NF / FPS, T_CYC = T_PLAY + HOLD;
    const RAD = { C: 0.62, H: 0.3, Br: 0.85 }, COL = { C: '#8a8d94', H: '#f4f6fa', Br: '#b5483a' };
    const view = { yaw: 0.6, pitch: 0.35 }; let drag = null;
    cv.style.cursor = 'grab'; cv.style.touchAction = 'pan-y';
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
    cv.addEventListener('pointerup', () => { drag = null; cv.style.cursor = 'grab'; });
    cv.addEventListener('pointermove', e => { if (!drag) return; view.yaw += (e.clientX - drag.x) * 0.008; view.pitch = cl(view.pitch + (e.clientY - drag.y) * 0.008, -1.3, 1.3); drag = { x: e.clientX, y: e.clientY }; });
    // density over the whole 1 ns NPT run (1 ps block means), smoothed with a ~14 ps running mean
    const TT = M.thermo_t, TEND = M.t_end, SHOWN = (NF - 1) * M.dt;   // SHOWN = length of the molecule movie (ps)
    const SR = M.thermo_rho.map((_, i, A) => { const a = Math.max(0, i - 7), b = Math.min(A.length - 1, i + 7); let q = 0; for (let k = a; k <= b; k++) q += A[k]; return q / (b - a + 1); });
    const lo = Math.min(Math.min(...SR), M.rho_exp) - 0.02, hi = Math.max(Math.max(...SR), M.rho_exp) + 0.02;
    function draw(c, W, H, t) {
      const SIMT = new URLSearchParams(location.search).get('simt'), tl = SIMT !== null ? +SIMT : t % T_CYC, ff = Math.min(NF - 1.001, tl * FPS), f0 = Math.floor(ff), a = ff - f0, tShow = TEND * cl(tl / T_PLAY);   // the density curve is drawn over the full run while the movie plays its first 24 ps
      const L = M.L[f0] + (M.L[f0 + 1] - M.L[f0]) * a;
      view.yaw += drag ? 0 : 0.004;
      const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch), R = M.range;
      const sm = W <= 521, S = H * (sm ? 0.5 : 0.62) / L, bx = W * 0.3, by = H * 0.5 - 4;
      const proj = (x, y, z) => { const x1 = x * cy + z * sy, z1 = -x * sy + z * cy, y1 = y * cp - z1 * sp, z2 = y * sp + z1 * cp, f = 1 / (1 - z2 / (4 * L)); return [bx + x1 * S * f, by + y1 * S * f, z2, f]; };
      const idx = new Array(N), Z = new Float32Array(N), X = new Float32Array(N), Y = new Float32Array(N), F = new Float32Array(N), jump = 0.3 * 65535;
      for (let i = 0; i < N; i++) {
        const o0 = (f0 * N + i) * 3, o1 = o0 + N * 3, v = [0, 1, 2].map(k => { const q0 = Q[o0 + k], q1 = Q[o1 + k]; return Math.abs(q1 - q0) > jump ? (a < 0.5 ? q0 : q1) : q0 + (q1 - q0) * a; });
        const p = proj((v[0] / 65535 - 0.5) * R, -(v[1] / 65535 - 0.5) * R, (v[2] / 65535 - 0.5) * R);
        X[i] = p[0]; Y[i] = p[1]; Z[i] = p[2]; F[i] = p[3]; idx[i] = i;
      }
      const h = L / 2, V = [[-h, -h, -h], [h, -h, -h], [h, h, -h], [-h, h, -h], [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]].map(v => proj(v[0], v[1], v[2]));
      [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(e => seglin(c, V[e[0]][0], V[e[0]][1], V[e[1]][0], V[e[1]][1], 'rgba(180,200,230,.55)', 1.5));
      idx.sort((p, q) => Z[p] - Z[q]); c.lineCap = 'round';
      for (const b of M.bonds) { if (Math.hypot(X[b[0]] - X[b[1]], Y[b[0]] - Y[b[1]]) > 4 * S) continue; seglin(c, X[b[0]], Y[b[0]], X[b[1]], Y[b[1]], 'rgba(200,210,225,.55)', Math.max(1, 0.1 * S)); }
      for (const i of idx) { const e = M.species[i], dep = 0.72 + 0.28 * cl((Z[i] / (L * 0.7) + 1) / 2); c.globalAlpha = dep; disc(c, X[i], Y[i], RAD[e] * S * F[i] * 0.95, COL[e], 'rgba(0,0,0,.35)'); }
      c.globalAlpha = 1;
      // density trace over the played window
      const gx = W * (sm ? 0.62 : 0.64), gw = W * (sm ? 0.34 : 0.32), gy = H * 0.3, gh = H * 0.46, fs = sm ? 13 : 17;
      const Y2 = v => gy + gh - (v - lo) / (hi - lo) * gh, X2 = u => gx + u / TEND * gw;
      seglin(c, gx, gy, gx, gy + gh, '#6b7a90', 1); seglin(c, gx, gy + gh, gx + gw, gy + gh, '#6b7a90', 1);
      c.fillStyle = 'rgba(255,167,99,.16)'; c.fillRect(gx, gy, X2(SHOWN) - gx, gh);   // the part of the run shown in the movie
      seglin(c, gx, Y2(M.rho_exp), gx + gw, Y2(M.rho_exp), '#dfe7f3', 1.3, [5, 4]);
      txt(c, sm ? 'g/cm³' : 'density (g/cm³)', gx - (sm ? 6 : 0), gy - 12, { size: fs, col: '#aebbd0' });
      // ticks: real density values (g/cm³) and NPT time since the end of the 5 ps NVT stage (ps)
      for (let v = Math.ceil(lo / 0.02) * 0.02; v <= hi; v += 0.02) { const y = Y2(v); seglin(c, gx - 4, y, gx, y, '#6b7a90', 1); txt(c, v.toFixed(2), gx - 8, y + fs * 0.35, { size: fs, col: '#aebbd0', align: 'right' }); }
      [0, 500, 1000].forEach(u => { const x = X2(Math.min(u, TEND)); seglin(c, x, gy + gh, x, gy + gh + 4, '#6b7a90', 1); txt(c, String(u), x, gy + gh + fs + 6, { size: fs, col: '#aebbd0', align: u === 0 ? 'left' : u === 1000 ? 'right' : 'center' }); });
      txt(c, 'NPT time (ps)', gx + gw / 2, gy + gh + 2 * fs + 12, { size: fs, col: '#aebbd0', align: 'center' });
      txt(c, 'experiment', gx + gw, gy - 12, { size: fs, col: '#dfe7f3', align: 'right' });
      c.beginPath(); TT.forEach((u, i) => { const x = X2(u), y = Y2(SR[i]); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.strokeStyle = 'rgba(160,185,220,.45)'; c.lineWidth = 2; c.stroke();
      c.beginPath(); let st = false, last = null; TT.forEach((u, i) => { if (u > tShow) return; const x = X2(u), y = Y2(SR[i]); st ? c.lineTo(x, y) : c.moveTo(x, y); st = true; last = [x, y]; }); c.strokeStyle = C.chi; c.lineWidth = 3; c.stroke();
      if (last) disc(c, last[0], last[1], 5.5, C.chi, '#fff');
      // final prediction, only at the end of the run
      const fin = tl > T_PLAY - 0.2;
      rd.style.opacity = fin ? 1 : 0; rd.style.transition = 'opacity .5s';
      rd.innerHTML = chiLabel + ': <b>' + M.rho_window.toFixed(3) + '</b> g/cm³<br>Experiment: <b style="color:#dfe7f3">' + M.rho_exp.toFixed(3) + '</b> g/cm³';
      rd.style.top = '10px'; rd.style.right = '16px';
    }
    animate(cv, fit(520, draw));
  }).catch(e => console.warn('density sim', e));

  // ------------------------------------------------------------ pseudo-solvation animation
  (function solv() {
    const cv = $('#solv-cv'); let api;
    const waters = [...Array(6)].map((_, i) => ({ x: [.12, .34, .58, .8, .22, .68][i], y: [.18, .3, .16, .32, .5, .52][i], ph: i * 1.7 }));
    function tile(c, x0, y0, w, h, t, o) {
      c.save(); c.globalAlpha = o.al;
      c.fillStyle = '#fff'; c.strokeStyle = o.hl ? C.chi : '#cfcbc0'; c.lineWidth = o.hl ? 3 : 1.5; c.beginPath(); c.roundRect(x0, y0, w, h, 10); c.fill(); c.stroke();
      c.beginPath(); c.roundRect(x0, y0, w, h, 10); c.clip();
      if (o.water) { c.fillStyle = 'rgba(110,160,235,.13)'; c.fillRect(x0, y0, w, h * 0.78); }
      const ys = y0 + h * 0.8, n = 6, dx = w / n;
      for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) disc(c, x0 + dx * (i + 0.5 + (r ? 0.5 : 0)) - (r ? 0 : 0), ys + r * 15 - 0, 9, r ? '#c9c5b9' : '#b8b4a8');
      if (o.water) waters.forEach(m => {
        const x = x0 + w * m.x + 4 * Math.sin(t * 1.3 + m.ph), y = y0 + h * m.y + 4 * Math.cos(t * 1.1 + m.ph), a = t * 0.6 + m.ph;
        [-1, 1].forEach(sg => { seglin(c, x, y, x + 12 * Math.cos(a + sg * 0.9), y + 12 * Math.sin(a + sg * 0.9), '#aaa', 1.5); disc(c, x + 12 * Math.cos(a + sg * 0.9), y + 12 * Math.sin(a + sg * 0.9), 3.6, HW); });
        disc(c, x, y, 6.5, '#e0483a');
      });
      if (o.oh) { const x = x0 + w * 0.5, y = ys - 24 + 2 * Math.sin(t * 2); seglin(c, x, ys - 6, x, y, '#8a8880', 2.5); disc(c, x, y, 7.5, '#e0483a'); seglin(c, x, y, x + 8, y - 11, '#aaa', 1.5); disc(c, x + 9, y - 12, 4, HW); }
      c.restore();
    }
    let sel = 'all', pin = null, hit = null;   // 'all' | 'solv' | 'vac'
    function draw(c, W, H, t) {
      const nar = W < 400, tw = nar ? W * 0.205 : Math.min(W * 0.18, 190), th = tw * 0.82, gap = W * (nar ? 0.035 : 0.055), total = 4 * tw + 2 * gap + W * 0.04, x0 = (W - total) / 2, y0 = H * (nar ? 0.34 : 0.26);
      const xs = [x0, x0 + tw + gap * 0.7, x0 + 2 * tw + gap * 0.7 + gap * 1.6, x0 + 3 * tw + gap * 2.3 + gap * 1.6];
      hit = { vw: W, solv: [xs[0], xs[1] + tw], vac: [xs[2], xs[3] + tw] };
      const all = sel === 'all', lit = [all || sel === 'solv', all || sel === 'solv', all || sel === 'vac', all || sel === 'vac'], defs = [{ water: 1, oh: 1 }, { water: 1 }, { oh: 1 }, {}];
      const lbls = nar ? [['slab + OH', '+ water'], ['slab', '+ water'], ['slab', '+ OH'], ['slab']] : [['slab + OH + water'], ['slab + water'], ['slab + OH'], ['slab']];
      defs.forEach((d, i) => { tile(c, xs[i], y0, tw, th, t, Object.assign({ al: lit[i] ? 1 : 0.3, hl: lit[i] && !all }, d)); lbls[i].forEach((ln, j) => txt(c, ln, xs[i] + tw / 2, y0 + th + 24 + j * 20, { align: 'center', size: nar ? 16 : 17, col: INK_(lit[i]) })); });
      const op = (x, s, a) => txt(c, s, x, y0 + th / 2 + 8, { align: 'center', size: 21, bold: 1, col: a ? '#14130f' : '#bbb' });
      op((xs[0] + tw + xs[1]) / 2, '−', lit[0]); op((xs[2] + tw + xs[3]) / 2, '−', lit[2]); op((xs[1] + tw + xs[2]) / 2, '−', all);
      const br = (xa, xb, label, on, col) => { c.globalAlpha = on ? 1 : 0.35; seglin(c, xa, y0 - 12, xb, y0 - 12, col, 2.5); seglin(c, xa, y0 - 12, xa, y0 - 4, col, 2.5); seglin(c, xb, y0 - 12, xb, y0 - 4, col, 2.5); label.split('\n').forEach((ln, k, arr) => txt(c, ln, (xa + xb) / 2, y0 - 20 - (arr.length - 1 - k) * 20, { align: 'center', size: 17, bold: 1, col })); c.globalAlpha = 1; };
      br(xs[0], xs[1] + tw, (nar ? 'adsorption\nin solvent' : 'adsorption in solvent'), lit[0], sel === 'solv' ? '#3a64d8' : '#7a7870'); br(xs[2], xs[3] + tw, (nar ? 'adsorption\nin vacuum' : 'adsorption in vacuum'), lit[2], sel === 'vac' ? '#3a64d8' : '#7a7870');
      txt(c, 'Pseudo-solvation energy', W / 2, H * (nar ? 0.07 : 0.08) + 8, { align: 'center', size: 21, bold: 1, col: '#14130f' });
    }
    const INK_ = on => on ? '#52514e' : '#aaa';
    const fitN = fit(360, draw), fitW = fit(460, draw);
    api = animate(cv, (c, W, H, t, a) => (window.innerWidth < 700 ? fitN : fitW)(c, W, H, t, a));
    const grpAt = e => { if (!hit) return null; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / (r.width / hit.vw);
      return x >= hit.solv[0] - 8 && x <= hit.solv[1] + 8 ? 'solv' : x >= hit.vac[0] - 8 && x <= hit.vac[1] + 8 ? 'vac' : null; };
    cv.style.cursor = 'pointer';
    cv.addEventListener('pointermove', e => { if (pin) return; sel = grpAt(e) || 'all'; });
    cv.addEventListener('pointerleave', () => { if (!pin) sel = 'all'; });
    cv.addEventListener('click', e => { const g = grpAt(e); if (!g || g === pin) { pin = null; sel = 'all'; } else { pin = g; sel = g; } });
    // OC25 bars (animated)
    const cats = ['Solvation', 'Ads. in Solv.', 'Ads. in Vacuum'];
    const M = [
      { n: chiLabel, v: [51, 65, 51], c: C.chi, p: '' }, { n: 'eSEN-md-d', v: [54, 70, 65], c: C.esen, p: '.' }, { n: 'UMA-S-1.2.1', v: [56, 116, 104], c: C.umaS, p: '-' },
      { n: 'UMA-S-1.1 (OC25 ft)', v: [53, 147, 136], c: C.umaOld, p: '/' }, { n: 'UMA-S-1.1 (OC20 head)', v: [520, 407, 169], c: C.umaOld, p: 'x' }];
    const ys = M.map(m => [m.v[2], m.v[0], m.v[1]]);
    const T = M.map((m, i) => ({ type: 'bar', name: m.n, x: cats, y: ys[i].map(() => 0), text: ys[i].map(String), textposition: 'outside', cliponaxis: false,
      marker: { color: m.c, opacity: m.p ? .55 : .9, line: { color: m.c, width: 2 }, pattern: m.p ? { shape: m.p, fgcolor: m.c, size: 6, solidity: .35 } : undefined }, hovertemplate: '<b>' + m.n + '</b><br>%{x}: %{text} meV<extra></extra>' }));
    Plotly.react('oc25-plot', T, baseLayout({ barmode: 'group', bargap: .18, yaxis: axis('MAE (meV)', { range: [0, 600] }), xaxis: axis(''), legend: { orientation: 'h', y: -0.15 }, margin: { l: 60, r: 10, t: 10, b: 70 },
      shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: -0.5, x1: 0.5, y0: 0, y1: 1, fillcolor: C.beige, opacity: .7, line: { width: 0 }, layer: 'below' }] }), CFG);
    reveal($('#oc25-plot'), () => growBars('oc25-plot', ys), 0.4);
  })();

  // ------------------------------------------------------------ reaction barriers
  loadJSON('./data/barriers.json').then(function (D) {
    const cv = $('#rx-cv'); let cur = D.find(r => r.id === 'pd100__ct_d025'), api;
    let maxE = 1, minE = 0;
    function readout() {
      { const all = [...cur.prof.dft, ...cur.prof.chi0, ...cur.prof.uma], lo = Math.min(...all), hi = Math.max(...all); minE = lo - 0.05 * (hi - lo); maxE = hi + 0.1 * (hi - lo); }
      const r3 = v => Math.round(v * 1000) / 1000, eC = (r3(cur.chi0) - r3(cur.dft)) * 1000, eU = (r3(cur.uma) - r3(cur.dft)) * 1000, f = v => '(Error: ' + (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(0) + ' meV)';
      $('#rx-read').innerHTML = '<span>DFT <b style="color:var(--ink)">' + cur.dft.toFixed(3) + ' eV</b></span><span>' + chiLabel + ' <b>' + cur.chi0.toFixed(3) + ' eV</b> ' + f(eC) + '</span><span>UMA-S-1.2.1 <b style="color:' + C.uma + '">' + cur.uma.toFixed(3) + ' eV</b> ' + f(eU) + '</span>';
    }
    const waters = [...Array(5)].map((_, i) => ({ x: [.1, .27, .73, .9, .5][i], y: [.12, .3, .26, .1, .08][i], ph: i * 2.1 }));
    function draw(c, W, H, t) {
      const u = (t % 7) / 7, s = ease(cl(u / .6)) * (u < .82 ? 1 : 1 - ease(cl((u - .86) / .14))), sc = H * 0.5, sy = sc * 0.82;
      // scene
      c.fillStyle = 'rgba(110,160,235,.1)'; c.fillRect(0, 0, W, sy - 4);
      for (let r = 0; r < 2; r++) for (let i = 0; i < 14; i++) disc(c, W * (0.04 + (i + (r ? .5 : 0)) * 0.07), sy + 12 + r * 15, 10, r ? '#c9c5b9' : '#b8b4a8');
      waters.forEach(m => { const x = W * m.x + 5 * Math.sin(t * 1.3 + m.ph), y = sc * m.y * 2.1 + 5 * Math.cos(t * 1.1 + m.ph), a = t * 0.5 + m.ph; [-1, 1].forEach(sg => { seglin(c, x, y, x + 13 * Math.cos(a + sg * 0.9), y + 13 * Math.sin(a + sg * 0.9), '#aaa', 1.5); disc(c, x + 13 * Math.cos(a + sg * 0.9), y + 13 * Math.sin(a + sg * 0.9), 4, HW); }); disc(c, x, y, 7, '#e0483a'); });
      const hs = ease(cl((s - .2) / .7)), cxm = W * 0.42, yc = sy - 22;
      const C1 = [cxm - 18, yc], C2 = [cxm + 18, yc], O1 = [cxm - 18, yc - 24];
      const O2 = [lerp(cxm + 18, cxm + 92, hs), lerp(yc - 24, sy - 12, hs) - Math.sin(hs * Math.PI) * 24];
      [C1, C2].forEach(q => seglin(c, q[0], sy + 4, q[0], q[1], '#8a8880', 2.2));
      seglin(c, C1[0], C1[1], C2[0], C2[1], '#6a6862', 2.8); seglin(c, C1[0], C1[1], O1[0], O1[1], '#6a6862', 2.8);
      seglin(c, C2[0], C2[1], cxm + 30, yc - 15, '#aaa', 1.5); disc(c, cxm + 30, yc - 15, 4, HW);
      c.globalAlpha = 1 - hs * 0.9; seglin(c, C2[0], C2[1], O2[0], O2[1], '#6a6862', 2.8); c.globalAlpha = 1;
      disc(c, C1[0], C1[1], 8.5, '#6a6862'); disc(c, C2[0], C2[1], 8.5, '#6a6862'); disc(c, O1[0], O1[1], 8, '#e0483a'); disc(c, O2[0], O2[1], 8, '#e0483a');
      
      // profile
      const px0 = W * 0.08, px1 = W * 0.86, py0 = H - 18, py1 = sc + 18, PR = cur.prof, NP = PR.dft.length;
      const pv = (k, x) => { const f = cl(x) * (NP - 1), i = Math.min(NP - 2, Math.floor(f)); return lerp(PR[k][i], PR[k][i + 1], f - i); };
      const PX = i => lerp(px0, px1, i / (NP - 1)), PY = v => py0 - (v - minE) / (maxE - minE) * (py0 - py1);
      seglin(c, px0, py0, px1, py0, '#8a8880', 1.4); seglin(c, px0, py0, px0, py1, '#8a8880', 1.4); txt(c, 'E', px0 - 8, py1 + 8, { align: 'right', size: 17 }); txt(c, 'reaction coordinate', px1, py0 + 14, { align: 'right', size: 17 });
      const curve = (k, col, w, dash, dots) => {
        const P = PR[k].map((v, i) => [PX(i), PY(v)]); c.beginPath(); c.moveTo(P[0][0], P[0][1]);
        for (let i = 1; i < NP - 1; i++) c.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
        c.lineTo(P[NP - 1][0], P[NP - 1][1]); c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]);
        if (dots) P.forEach(q => disc(c, q[0], q[1], 3.2, col));
      };
      curve('uma', C.uma, 2, [6, 4], 1); curve('chi0', C.chi, 2.8, null, 1); curve('dft', '#14130f', 2.2, null, 1);
      const bp = (x => [lerp(px0, px1, x), PY(pv('dft', x))])(u < .82 ? ease(cl(u / .6)) : 1 - ease(cl((u - .86) / .14)));
      disc(c, bp[0], bp[1], 6.5, C.chi, '#fff');
      const lb = [['DFT', cur.dft, '#14130f'], [chiLabel, cur.chi0, C.chiDeep], ['UMA', cur.uma, C.uma]].map(([n, E, col]) => ({ n, E, col, Y: PY(E) })).sort((p, q) => p.Y - q.Y);
      let last = -1e9; lb.forEach(o => { o.ly = Math.max(o.Y, last + 24); last = o.ly; });
      lb.forEach((o, i) => { const ly = o.ly; seglin(c, lerp(px0, px1, PR.dft.indexOf(Math.max(...PR.dft)) / (NP - 1)) + 14, o.Y, px1 - 92, o.Y, o.col, 1, [2, 3]); txt(c, o.n + ' ' + o.E.toFixed(3) + ' eV', px1 + 6, ly + 4, { size: 17, col: o.col, align: 'right', bold: 1 }); });
    }
    api = animate(cv, draw); readout();
    // box plot over all 24
    const eC = D.map(r => Math.abs(r.chi0 - r.dft) * 1000), eU = D.map(r => Math.abs(r.uma - r.dft) * 1000), tx = D.map(r => r.surface + ' ' + r.rxn.replace('->', '→'));
    const wins = D.filter((r, i) => eC[i] < eU[i]).length, mC = mae(eC), mU = mae(eU);
    $('#bar-read').innerHTML = '<span>MAE ' + chiLabel + ': <b>' + mC.toFixed(1) + ' meV</b></span><span>UMA-S-1.2.1: <b style="color:' + C.uma + '">' + mU.toFixed(1) + ' meV</b></span><span>' + chiLabel + ' closer on <b>' + wins + ' / ' + D.length + '</b> paths</span>';
    const box = (y, name, col, fill, x) => ({ type: 'box', y, name, text: tx, boxpoints: 'all', jitter: 0.5, pointpos: 0, boxmean: true, fillcolor: fill, line: { color: col, width: 2 }, marker: { color: col, size: 7, opacity: .75, line: { color: C.bg, width: 1 } },
      hovertemplate: '<b>%{text}</b><br>|error| %{y:.0f} meV<extra>' + name + '</extra>' });
    reveal($('#bar-box'), () => Plotly.react('bar-box', [box(eC, chiLabel, C.chiDeep, C.chi + '55'), box(eU, 'UMA-S-1.2.1', C.uma, C.umaS + '40')],
      baseLayout({ yaxis: axis('|forward-barrier error| vs DFT (meV)', { rangemode: 'tozero' }), xaxis: { tickfont: { size: 17 } }, showlegend: false, margin: { l: 70, r: 10, t: 30, b: 40 } }), CFG), 0.3);
  }).catch(e => fail('bar-box', e));
})();
