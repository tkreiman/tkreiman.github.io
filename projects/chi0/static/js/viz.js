(function () {
  'use strict';
  const { C, DARK, CFG, axis, baseLayout, seg, loadJSON, fail, $, $$, mae } = window.CHI;
  const TAU = Math.PI * 2, chiLabel = 'χ₀';
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = x => { x = cl(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const INK = '#34332f';

  // ------------------------------------------------------------ helpers
  // run a canvas animation only while it is on screen
  function animate(cv, draw) {
    const ctx = cv.getContext('2d'); let W = 0, H = 0, vis = false, t0 = performance.now(), raf = 0;
    const api = { restart() { t0 = performance.now(); }, W: () => W, H: () => H };
    function size() {
      const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; if (!r.width) return;
      W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d);
    }
    function loop(now) {
      if (!vis) return;
      if (!W) size();
      const d = window.devicePixelRatio || 1; ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
      draw(ctx, W, H, (now - t0) / 1000, api); raf = requestAnimationFrame(loop);
    }
    new ResizeObserver(size).observe(cv);
    new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !vis) { vis = true; raf = requestAnimationFrame(loop); } else if (!v) { vis = false; cancelAnimationFrame(raf); } }, { rootMargin: '80px' }).observe(cv);
    return api;
  }
  // one-shot callback when an element scrolls into view
  function reveal(el, cb, th) {
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); cb(); } }, { threshold: th || 0.3 });
    io.observe(el);
  }
  // call build(f) for f from 0 to 1 over ms (for progressive plot drawing)
  function progressive(ms, build) {
    const t0 = performance.now();
    (function step(now) { const f = cl((now - t0) / ms); build(f); if (f < 1) requestAnimationFrame(step); })(t0);
  }
  const disc = (c, x, y, r, col, st) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill(); c.lineWidth = 1; c.strokeStyle = st || 'rgba(0,0,0,.4)'; c.stroke(); };
  const seglin = (c, x1, y1, x2, y2, col, w, dash) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = col || '#8a8880'; c.lineWidth = w || 2; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]); };
  const txt = (c, s, x, y, o) => { o = o || {}; c.font = (o.bold ? '600 ' : '') + (o.size || 17) + 'px Noto Sans, sans-serif'; c.fillStyle = o.col || INK; c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'alphabetic'; c.fillText(s, x, y); };
  const EL = { C: '#6a6862', O: '#e0483a', H: DARK ? '#0a0a0b' : '#f6f6f4',  /* canvases are CSS-inverted in dark mode, so draw H near-black to show white */ N: '#3a64d8', M: '#b8b4a8', S: '#e8c040', X: '#f58231' };
  const rad = { C: 8, O: 8.5, H: 5, N: 8, M: 10, S: 9, X: 8 };
  // draw a list of 3D atoms [x,y,z,el] + bonds [i,j], projected, depth sorted
  function mol(c, atoms, bonds, cx, cy, s, k) {
    const P = atoms.map(a => [cx + s * (a[0] + 0.3 * a[2]), cy - s * (a[1] * 0.9 - 0.2 * a[2]), a[2], a[3]]);
    bonds.forEach(b => seglin(c, P[b[0]][0], P[b[0]][1], P[b[1]][0], P[b[1]][1], '#8a8880', 2.4));
    P.slice().sort((u, v) => u[2] - v[2]).forEach(p => disc(c, p[0], p[1], (rad[p[3]] || 8) * (k || 1), EL[p[3]]));
    return P;
  }

  // ------------------------------------------------------------ cards with animated bars
  function buildCards(gridId, tasks, models) {
    const grid = $('#' + gridId);
    tasks.forEach(t => {
      const card = document.createElement('div'); card.className = 'tcard';
      const vals = models.map(m => t.v[m.k]);
      const present = vals.filter(v => v != null), mx = Math.max(...present), best = Math.min(...present);
      card.innerHTML = '<canvas></canvas><div class="tb"><h4>' + t.title + '</h4><div class="sb">' + t.sub + '</div>' +
        models.map((m, i) => vals[i] == null ? '' :
          '<div' + (m.closed ? ' data-tip="OrbMol-v4 is a closed-source model"' : '') + ' class="brow' + (m.closed ? ' closed' : '') + (m.chi ? ' chi' : '') + (vals[i] === best ? ' best' : '') + (m.gap ? ' gap' : '') + '"><span class="nm"' + (m.closed ? ' title="closed-source"' : '') + '>' + m.n + (m.closed ? '*' : '') + '</span><span class="trk"><i style="--w:' + (100 * vals[i] / mx).toFixed(1) + '%;background:' + m.c + '55;border-color:' + m.c + '"></i></span><span class="vl">' + (t.fmt ? t.fmt(vals[i]) : (vals[i] >= 100 ? vals[i].toFixed(0) : vals[i].toFixed(vals[i] < 10 ? 2 : 1))) + '</span></div>').join('') + '</div>';
      grid.appendChild(card);
      animate($('canvas', card), t.anim);
      reveal(card, () => card.classList.add('rev'), 0.35);
    });
  }

  // ------------------------------------------------------------ OMol25 leaderboard
  (function omol() {
    const M = [
      { k: 'chi', n: chiLabel + ' Teacher', c: '#b4520a', chi: 1 }, { k: 'chiL', n: chiLabel + ' L', c: '#d9691a', chi: 1 }, { k: 'chiM', n: chiLabel + ' M', c: '#f58231', chi: 1 }, { k: 'chiS', n: chiLabel + ' S', c: '#fdb27a', chi: 1 }, { k: 'umam', n: 'UMA-M-1.1', c: '#2a6fc4' }, { k: 'umas', n: 'UMA-S-1.2', c: '#7cb0e8' },
      { k: 'esen', n: 'eSEN-md-d', c: '#173f78', gap: 1 }, { k: 'allsc', n: 'AllScAIP-md-d', c: '#d1443f' }, { k: 'gem', n: 'GemNet-OC', c: '#76B900' },
      { k: 'pet', n: 'PET-OMol-L', c: '#7047ad' }, { k: 'mace', n: 'MACE-POLAR-L', c: '#c2c1bb' }, { k: 'orb', n: 'OrbMol-v4', c: '#4a4944', closed: 1 },
    ];
    // energy MAE [meV]; order: conformers, protonation, ligand strain, IE/EA, spin gap, distance scaling, ligand pocket
    const R = {
      chi: [3.078, 9.18, 3.777, 102.5, 137.7, 13.4, 15.8], chiL: [4.959, 13.26, 4.511, 116.0, 156.2, 17.4, 22.4], chiM: [7.118, 17.50, 6.276, 147.1, 192.4, 21.8, 40.5], chiS: [8.770, 25.31, 8.234, 181.7, 241.8, 29.1, 82.3], orb: [3.33, 7.01, 3.97, 147.7, 192.5, 6.86, 14.66], umam: [2.53, 18.46, 2.96, 136.39, 335.06, 138.09, 76.78], umas: [3.74, 18.91, 4.36, 176.94, 246.57, 32.17, 66.60],
      esen: [3.57, 14.99, 3.11, 145.78, 303.88, 109.77, 64.25], allsc: [4.98, 16.10, 4.15, 143.04, 350.83, 10.08, 29.50], gem: [12.05, 31.64, 8.38, 177.46, 373.83, 77.07, 19.37],
      pet: [3.98, 20.51, 3.53, 177.75, 220.04, 263.85, 186.67], mace: [9.23, 29.05, 9.11, 318.84, 446.62, 17.91, 163.67],
    };
    const val = i => Object.fromEntries(M.map(m => [m.k, R[m.k][i]]));
    const T = [
      { i: 6, title: 'Ligand pocket', sub: 'Interaction energy of a ligand bound in a protein pocket.', anim: aPocket },
      { i: 4, title: 'Spin gap', sub: 'Energy difference between spin states of the same molecule.', anim: aSpin },
      { i: 5, title: 'Distance scaling', sub: 'Energy change as two molecules separate: a test of long-range physics.', anim: aDist },
      { i: 1, title: 'Protonation', sub: 'Energy change when a molecule gains a proton.', anim: aProton },
      { i: 0, title: 'Conformers', sub: 'Relative energy of different 3D shapes of one molecule.', anim: aConf },
      { i: 2, title: 'Ligand strain', sub: 'Energy cost of distorting a ligand into its bound shape.', anim: aStrain },
      { i: 3, title: 'Ionization energy & electron affinity', sub: 'Energy to remove or add one electron.', anim: aIE },
    ].map(t => Object.assign(t, { v: val(t.i) }));

    // summary: average rank over the seven tasks (1 = best on a task)
    const rank = M.map(m => R[m.k].reduce((sum, v, i) => sum + 1 + M.filter(o => R[o.k][i] < v).length, 0) / 7);
    const gap = M.map((m, i) => ({ m, g: rank[i] })).sort((a, b) => a.g - b.g);
    const mx = M.length;
    const sc = $('#omol-avg');
    sc.innerHTML = '<h4>Overall: average rank across all seven tasks (1 = best)</h4>' + gap.map((o, i) =>
      '<div' + (o.m.closed ? ' data-tip="OrbMol-v4 is a closed-source model"' : '') + ' class="brow' + (o.m.closed ? ' closed' : '') + (o.m.chi ? ' chi' : '') + (i === 0 ? ' best' : '') + '"><span class="nm"' + (o.m.closed ? ' title="closed-source"' : '') + '>' + o.m.n + (o.m.closed ? '*' : '') + '</span><span class="trk"><i style="--w:' + (100 * o.g / mx).toFixed(1) + '%;background:' + o.m.c + '55;border-color:' + o.m.c + '"></i></span><span class="vl">' + o.g.toFixed(1) + '</span></div>').join('');
    sc.classList.add('tcard'); sc.style.display = 'block';
    reveal(sc, () => sc.classList.add('rev'), 0.3);
    buildCards('omol-grid', T, M);

    // ---- task animations
    function aConf(c, W, H, t) {
      const phi = Math.PI * (0.5 + 0.5 * Math.sin(t * 1.1)), cx = W * 0.4, cy = H * 0.55, s = Math.min(W * 0.14, H * 0.3);
      const A = [[-1.8, .8, 0, 'C'], [-.9, 0, 0, 'C'], [.3, 0, 0, 'C'], [1.2, .8 * Math.cos(phi), .8 * Math.sin(phi), 'O'], [1.9, .8 * Math.cos(phi) + .5 * Math.cos(phi + .7), .8 * Math.sin(phi) + .5 * Math.sin(phi + .7), 'H'], [-2.3, .2, .6, 'H'], [.7, -.8, -.4, 'H']];
      mol(c, A, [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [2, 6]], cx, cy, s);
      const e = 0.5 + 0.5 * Math.cos(3 * phi - 0.3), x = W * 0.86;
      seglin(c, x, H * 0.85, x, H * 0.15, '#cfcbc0', 6); seglin(c, x, H * 0.85, x, lerp(H * 0.85, H * 0.15, e), C.chi, 6);
      txt(c, 'ΔE', x, H * 0.1, { align: 'center', size: 17 }); 
    }
    function aProton(c, W, H, t) {
      const u = (t % 5) / 5, s = ease(cl((u - .1) / .35)) * (u < .6 ? 1 : 1 - ease(cl((u - .7) / .25)));
      const cx = W * 0.4, cy = H * 0.62, S = Math.min(W * 0.12, 34);
      mol(c, [[-1, 0, 0, 'C'], [0, .3, 0, 'N'], [1, 0, 0, 'C'], [0, 1, 0, 'H']], [[0, 1], [1, 2], [1, 3]], cx, cy, S, 1).forEach(() => 0);
      const hx = lerp(W * 0.8, cx, s), hy = lerp(H * 0.2, cy - S * 1.35, s) + Math.sin(s * Math.PI) * -14;
      disc(c, hx, hy, 7, '#cfe0ff', '#3a64d8'); txt(c, '+', hx, hy + 4, { align: 'center', size: 17, bold: 1, col: '#3a64d8' });
      
    }
    function aStrain(c, W, H, t) {
      const f = 0.5 + 0.5 * Math.sin(t * 1.2), cx = W * 0.5, cy = H * 0.5, R = Math.min(H * 0.34, 38);
      const pts = [...Array(6)].map((_, i) => { const a = i * TAU / 6 + 0.3; return [cx + R * (1 + 0.45 * f) * Math.cos(a), cy + R * (1 - 0.3 * f) * Math.sin(a)]; });
      c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.strokeStyle = '#8a8880'; c.lineWidth = 2.4; c.stroke();
      pts.forEach(p => disc(c, p[0], p[1], 7, EL.C));
      c.globalAlpha = 0.25 + 0.75 * f; disc(c, cx, cy, 10, EL.M); pts.forEach(p => seglin(c, cx, cy, p[0], p[1], 'rgba(120,110,90,.5)', 1.2, [3, 3])); c.globalAlpha = 1;
      
    }
    function aIE(c, W, H, t) {
      const u = (t % 6) / 6, cx = W * 0.5, cy = H * 0.48, ph = u < .5 ? 'ie' : 'ea';
      disc(c, cx, cy, 9, '#6a6862'); [24, 38].forEach(r => { c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.strokeStyle = '#d6d2c6'; c.lineWidth = 1; c.stroke(); });
      for (let i = 0; i < 3; i++) {
        let a = t * 2.2 + i * 2.1, r = i < 2 ? 24 : 38, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a), al = 1;
        if (i === 2 && ph === 'ie') { const s = ease(cl((u - .08) / .35)); x = lerp(x, W * 0.92, s); y = lerp(y, H * 0.2, s); al = 1 - ease(cl((u - .3) / .18)); }
        if (i === 2 && ph === 'ea') { const s = ease(cl((u - .55) / .3)); const x0 = W * 0.08, y0 = H * 0.2; x = lerp(x0, x, s); y = lerp(y0, y, s); al = ease(cl((u - .5) / .1)); }
        c.globalAlpha = al; disc(c, x, y, 5, '#8fb4ff', '#3a64d8'); c.globalAlpha = 1;
      }
      
    }
    function aSpin(c, W, H, t) {
      const u = (t % 4) / 4, f = ease(cl((u - .1) / .4)) * (u < .6 ? 1 : 1 - ease(cl((u - .7) / .25)));  // 0 = triplet, 1 = singlet
      const cx = W * 0.4, lo = H * 0.7, hi = H * 0.28;
      const arrow = (x, yb, d, col) => { const y1 = yb - 26 * d, s = d >= 0 ? 1 : -1; seglin(c, x, yb, x, y1, col, 2.8); c.beginPath(); c.moveTo(x, y1 - 2 * s); c.lineTo(x - 5, y1 + 7 * s); c.lineTo(x + 5, y1 + 7 * s); c.closePath(); c.fillStyle = col; c.fill(); };
      seglin(c, cx - 30, lo, cx + 30, lo, '#8a8880', 2);
      c.globalAlpha = 0.35 + 0.65 * (1 - f); seglin(c, cx - 30, hi, cx + 30, hi, '#8a8880', 2); c.globalAlpha = 1;
      arrow(cx - 10, lo - 2, 1, C.chiDeep);
      arrow(lerp(cx, cx + 10, f), lerp(hi, lo, f) - 2 + (f > .5 ? 0 : 0), Math.cos(f * Math.PI), '#3a64d8');
      seglin(c, W * 0.78, lo, W * 0.78, hi, '#b8b4a8', 1.2, [3, 3]); txt(c, 'ΔE', W * 0.84, (lo + hi) / 2 + 4, { size: 17, bold: 1, col: C.chiDeep });
      
    }
    function aDist(c, W, H, t) {
      const r = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.9)), S = Math.min(W * 0.1, 30), cy = H * 0.5;
      const xa = W * 0.5 - r * W * 0.38, xb = W * 0.5 + r * W * 0.38;
      for (let k = 1; k <= 3; k++) { c.beginPath(); c.arc(xa, cy, k * W * 0.13, -0.9, 0.9); c.strokeStyle = 'rgba(245,130,49,' + (0.35 / k) + ')'; c.lineWidth = 1.5; c.stroke(); }
      mol(c, [[-.5, -.4, 0, 'O'], [.5, -.4, 0, 'H'], [-1.5, -.4, 0, 'H']].map(a => [a[0] * .55, a[1] * .8, a[2], a[3]]), [[0, 1], [0, 2]], xa, cy, S);
      mol(c, [[0, 0, 0, 'C'], [.9, .5, 0, 'O'], [-.9, .5, 0, 'O']].map(a => [a[0] * .8, a[1] * .8, a[2], a[3]]), [[0, 1], [0, 2]], xb, cy, S);
      seglin(c, xa + 16, H * 0.82, xb - 16, H * 0.82, '#8a8880', 1.2, [3, 3]); txt(c, 'r', W * 0.5, H * 0.78, { align: 'center', size: 17, bold: 1 });
    }
    function aPocket(c, W, H, t) {
      const u = (t % 5) / 5, s = ease(cl(u / .45)) * (u < .7 ? 1 : 1 - ease(cl((u - .75) / .25))), px = W * 0.66, py = H * 0.5;
      for (let i = 0; i < 9; i++) { const a = 0.55 * Math.PI + i * (1.9 * Math.PI) / 8 - 0.05; disc(c, px + 0.5 * W * 0.22 * Math.cos(a + Math.PI) * -1 + 8, py + 34 * Math.sin(a), 9, '#cfcbc0'); }
      const lx = lerp(W * 0.12, px - 6, s), ly = py + Math.sin(t * 5) * 1.5 * (1 - s);
      if (s > .95) { const g = c.createRadialGradient(lx, ly, 2, lx, ly, 34); g.addColorStop(0, 'rgba(245,130,49,.5)'); g.addColorStop(1, 'rgba(245,130,49,0)'); c.fillStyle = g; c.fillRect(lx - 34, ly - 34, 68, 68); }
      mol(c, [[-.6, .3, 0, 'C'], [.4, .4, 0, 'N'], [.1, -.6, 0, 'O']].map(a => [a[0] * .8, a[1] * .8, a[2], a[3]]), [[0, 1], [0, 2]], lx, ly, 28);
      
    }
    window.__anim = { aConf, aProton, aStrain, aIE, aSpin, aDist, aPocket };
  })();

  // ------------------------------------------------------------ MatCalc r2SCAN
  loadJSON('./data/extra.json').then(function (X) {
    const O = ['#fbc9a0', '#f8a566', '#f58231', '#b4520a'];
    const M = [
      { k: 'chi0 S', n: chiLabel + ' S', c: O[0], chi: 1 }, { k: 'chi0 M', n: chiLabel + ' M', c: O[1], chi: 1 }, { k: 'chi0 L', n: chiLabel + ' L', c: O[2], chi: 1 }, { k: 'chi0 Teacher', n: chiLabel + ' Teacher', c: O[3], chi: 1 },
      { k: 'UMA-S-1.2.1 FT r2SCAN', n: 'UMA-S-1.2.1 FT', c: '#4f8fd6', gap: 1 }, { k: 'MACE-MatPES-r2SCAN', n: 'MACE-MatPES', c: '#85847e' },
      { k: 'TensorNet-MatPES-r2SCAN', n: 'TensorNet', c: '#b5b4ae' }, { k: 'QET-MatPES-r2SCAN', n: 'QET', c: '#9a9992' },
    ];
    const val = p => Object.fromEntries(M.map(m => [m.k, X.matcalc[m.k][p]]));
    const g = v => v.toPrecision(3);
    const lat = (n, m) => { const A = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) A.push([i, j]); return A; };
    const T = [
      { p: 'Eg', title: 'Formation energy', sub: 'Energy released when elements combine into the crystal (meV/atom).', anim: aForm },
      { p: 'dg', title: 'Fingerprint distance', sub: 'How far the relaxed structure drifts from the DFT one (mean structural distance).', anim: aFinger },
      { p: 'cp', title: 'Heat capacity', sub: 'Energy needed to warm the crystal: how atoms vibrate (J/mol-atom/K).', anim: aHeat },
      { p: 'kk', title: 'Lattice conductivity', sub: 'How well vibrations carry heat (log₁₀ W/m/K).', anim: aKappa },
      { p: 'ar', title: 'Adsorption energy', sub: 'How strongly a molecule binds to a surface (eV).', anim: aAds },
    ].map(t => Object.assign(t, { v: val(t.p), fmt: g }));
    buildCards('mat-grid', T, M);
    // ---- experiment tab (median absolute error vs experiment)
    const valE = p => Object.fromEntries(M.map(m => [m.k, X.matcalc_expt[m.k][p]]));
    const TE = [
      { p: 'dHf', title: 'Formation enthalpy', sub: 'Heat released forming the crystal from its elements (meV/atom).', anim: aForm },
      { p: 'a', title: 'Lattice parameter', sub: 'Spacing between atoms in the crystal (Å).', anim: aLatt },
      { p: 'Ke', title: 'Bulk modulus', sub: 'Resistance to being squeezed (GPa).', anim: aBulk },
      { p: 'Ge', title: 'Shear modulus', sub: 'Resistance to being sheared (GPa).', anim: aShear },
      { p: 'aVe', title: 'Thermal expansion', sub: 'How much the crystal swells when heated (ppm/K).', anim: aExp },
      { p: 'KTe', title: 'Isothermal bulk modulus', sub: 'Squeeze resistance at fixed temperature (GPa).', anim: aBulk },
      { p: 'gam', title: 'Grüneisen parameter', sub: 'How vibration frequencies change with volume.', anim: aGru },
      { p: 'kape', title: 'Thermal conductivity', sub: 'How well the crystal carries heat (log₁₀ W/m/K).', anim: aKappa },
    ].map(t => Object.assign(t, { v: valE(t.p), fmt: g }));
    buildCards('mat-grid2', TE, M);
    function lattDraw(c, W, H, sxf, shear, heat, t, vib) {
      const sx = W * 0.12 * sxf, cx = W * 0.5, cy = H * 0.5;
      for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
        const jx = vib * Math.sin(t * 9 + i * 2 + j * 3), jy = vib * Math.cos(t * 8 + i * 3 - j);
        const x = cx + i * sx + shear * j * sx + jx, y = cy + j * sx * 0.9 + jy;
        disc(c, x, y, 9, heat ? '#f0a27a' : ((i + j) % 2 ? '#7aa7e8' : '#f0a27a'));
      }
    }
    function arrow(c, x1, y1, x2, y2, col, w) {
      const a = Math.atan2(y2 - y1, x2 - x1), h = 7; seglin(c, x1, y1, x2, y2, col, w || 2.5);
      c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - h * Math.cos(a - 0.45), y2 - h * Math.sin(a - 0.45)); c.lineTo(x2 - h * Math.cos(a + 0.45), y2 - h * Math.sin(a + 0.45)); c.closePath(); c.fillStyle = col; c.fill();
    }
    function aLatt(c, W, H, t) {
      const f = 1 + 0.2 * Math.sin(t * 1.6), sx = W * 0.12 * f, cx = W * 0.5, y = H * 0.5 + sx * 0.45; lattDraw(c, W, H, f, 0, 0, t, 0);
      arrow(c, cx + sx / 2 - 2, y, cx + sx - 10, y, C.chi, 2); arrow(c, cx + sx / 2 + 2, y, cx + 10, y, C.chi, 2); txt(c, 'a', cx + sx / 2, y - 5, { align: 'center', size: 15, bold: 1, col: C.chi });
    }
    function aBulk(c, W, H, t) {
      // uniform squeeze: a box closes in on the lattice from all sides, arrows sit outside the box
      const p = 0.5 + 0.5 * Math.sin(t * 1.6), f = 0.78 * (1 - 0.2 * p), sx = W * 0.12 * f, cx = W * 0.5, cy = H * 0.5;
      const hw = 2 * sx + 17, hh = 0.9 * sx + 17;
      lattDraw(c, W, H, f, 0, 0, t, 0);
      c.beginPath(); c.roundRect(cx - hw, cy - hh, 2 * hw, 2 * hh, 6); c.strokeStyle = C.chi; c.lineWidth = 2.5; c.stroke();
      const l = 16;
      arrow(c, cx - hw - l, cy, cx - hw - 2, cy, C.chi, 3); arrow(c, cx + hw + l, cy, cx + hw + 2, cy, C.chi, 3);
      arrow(c, cx, cy - hh - l * 0.8, cx, cy - hh - 2, C.chi, 3); arrow(c, cx, cy + hh + l * 0.8, cx, cy + hh + 2, C.chi, 3);
    }
    function aShear(c, W, H, t) {
      const sh = 0.8 * Math.sin(t * 1.5); lattDraw(c, W, H, 1, sh, 0, t, 0);
      const d = 26 * Math.sin(t * 1.5), ty = H * 0.04, by = H * 0.96;
      seglin(c, W * 0.1, ty, W * 0.9, ty, C.chi, 4); arrow(c, W * 0.5, ty + 9, W * 0.5 + d, ty + 9, C.chi, 2.5);
      seglin(c, W * 0.1, by, W * 0.9, by, '#b8b4a8', 4);
    }
    function aExp(c, W, H, t) { const h = 0.5 + 0.5 * Math.sin(t * 1.2); lattDraw(c, W, H, 0.9 + 0.2 * h, 0, 1, t, 1 + 3 * h); }
    function aGru(c, W, H, t) { const f = 1 - 0.14 * (0.5 + 0.5 * Math.sin(t * 1.4)); lattDraw(c, W, H, f, 0, 0, t, 2.5 * (1 / f)); }

    function aForm(c, W, H, t) {
      const u = (t % 5) / 5, s = ease(cl((u - .1) / .5)), A = lat(5, 3), sx = W * 0.12, ox = W * 0.5 - 2 * sx, oy = H * 0.5 - sx;
      A.forEach((a, k) => {
        const r1 = Math.sin(k * 12.9898) * 43758.5453, r2 = Math.sin(k * 78.233) * 12345.6789, jx = (r1 - Math.floor(r1)) * W, jy = (r2 - Math.floor(r2)) * H * 0.9 + H * 0.02;
        const x = lerp(jx + 8 * Math.sin(t * 2 + k), ox + a[0] * sx, s), y = lerp(jy + 8 * Math.cos(t * 2.3 + k), oy + a[1] * sx, s);
        if (s > .9) seglin(c, x, y, ox + a[0] * sx + sx, y, 'rgba(0,0,0,0)');
        disc(c, x, y, 9, (a[0] + a[1]) % 2 ? '#7aa7e8' : '#f0a27a');
      });
      if (s > .95) { c.fillStyle = 'rgba(245,130,49,' + 0.12 * Math.sin(Math.min(1, (u - .6) * 4) * Math.PI) + ')'; c.fillRect(0, 0, W, H); }
      
    }
    function aFinger(c, W, H, t) {
      const A = lat(5, 3), sx = W * 0.12, ox = W * 0.5 - 2 * sx, oy = H * 0.5 - sx, d = 6 + 6 * Math.sin(t * 1.3);
      A.forEach((a, k) => {
        const x = ox + a[0] * sx, y = oy + a[1] * sx, dx = d * Math.sin(k * 1.7 + t * .4), dy = d * Math.cos(k * 2.3 + t * .3);
        seglin(c, x, y, x + dx, y + dy, C.chi, 1.5); disc(c, x, y, 7, '#cfcbc0'); c.beginPath(); c.arc(x + dx, y + dy, 7, 0, TAU); c.strokeStyle = C.chiDeep; c.lineWidth = 2; c.stroke();
      });
      
    }
    function aHeat(c, W, H, t) {
      const T0 = 0.5 + 0.5 * Math.sin(t * 0.8), A = lat(5, 3), sx = W * 0.11, ox = W * 0.46 - 2 * sx, oy = H * 0.5 - sx, amp = 1.5 + 9 * T0;
      A.forEach((a, k) => disc(c, ox + a[0] * sx + amp * Math.sin(t * 9 + k * 1.9), oy + a[1] * sx + amp * Math.cos(t * 8 + k * 2.7), 8, '#' + ['e8a08a', 'e0846a'][0]));
      const x = W * 0.9; seglin(c, x, H * 0.85, x, H * 0.15, '#dcd8cc', 8); seglin(c, x, H * 0.85, x, lerp(H * 0.85, H * 0.15, T0), T0 > .5 ? '#d44a2a' : '#5a82d6', 8);
      txt(c, 'T', x, H * 0.1, { align: 'center', size: 17 });
    }
    function aKappa(c, W, H, t) {
      const n = 14, y = H * 0.5, x0 = W * 0.08, dx = (W * 0.84) / (n - 1), pos = ((t * 0.35) % 1.4 - 0.2) * n;
      const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(230,90,60,.25)'); g.addColorStop(1, 'rgba(90,130,230,.25)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let r = -1; r <= 1; r++) for (let i = 0; i < n; i++) {
        const env = Math.exp(-Math.pow((i - pos) / 2.2, 2)), a = 11 * env * Math.sin(i * 1.6 - t * 12);
        disc(c, x0 + i * dx, y + r * H * 0.2 + a * (r === 0 ? 1 : .6), 5.5, '#c9c5ba');
      }
      txt(c, 'hot', 10, H * 0.12, { size: 17, col: '#c4452a' }); txt(c, 'cold', W - 10, H * 0.12, { size: 17, col: '#3a64d8', align: 'right' }); 
    }
    function aAds(c, W, H, t) {
      const u = (t % 5) / 5, s = ease(cl(u / .4)), back = u > .75 ? ease(cl((u - .75) / .25)) : 0, ys = H * 0.72;
      for (let i = 0; i < 8; i++) disc(c, W * (0.1 + i * 0.115), ys, 9, '#c4c0b4');
      const y = lerp(H * 0.12, ys - 22, s * (1 - back)), x = W * 0.5 + Math.sin(t * 3) * 3 * (1 - s);
      if (s > .9 && back === 0) { const gg = c.createRadialGradient(x, y, 2, x, y, 36); gg.addColorStop(0, 'rgba(245,130,49,.45)'); gg.addColorStop(1, 'rgba(245,130,49,0)'); c.fillStyle = gg; c.fillRect(x - 36, y - 36, 72, 72); }
      mol(c, [[0, 0, 0, 'C'], [0, .9, 0, 'O']], [[0, 1]], x, y + 8, 22);
      
    }
  }).catch(e => console.warn('extra.json', e));


  // ------------------------------------------------------------ training MFU
  (function mfu() {
    const card = $('#mfu'), U = '#4f8fd6', G = (t, rows) => ({ t, rows });
    const groups = [
      G('Training', [[chiLabel + ' (direct forces)', 35, C.chi, 1], [chiLabel + ' (gradient forces)', 32, C.chi, 1], ['UMA-S-1.2.1 (gradient forces)', 0.7, U, 0]]),
      G('Inference (gradient forces)', [[chiLabel, 39, C.chi, 1], [chiLabel + ' (high precision)', 17, C.chi, 1], ['UMA-S-1.2.1 (Nitro, 12/16/26)', 7.1, U, 0], ['UMA-S-1.2.1 (high precision)', 1.9, U, 0]]),
    ];
    $('.mfu-bars', card).innerHTML = groups.map(g => '<div class="mfu-g">' + g.t + '</div>' + g.rows.map(r => '<div class="brow' + (r[3] ? ' chi' : '') + '"><span class="nm">' + r[0] + '</span><span class="trk"><i style="--w:' + (100 * r[1] / 45).toFixed(1) + '%;background:' + r[2] + '55;border-color:' + r[2] + '"></i></span><span class="vl">' + r[1] + ' %</span></div>').join('')).join('');
    reveal(card, () => card.classList.add('rev'), 0.4);
  })();

  // ------------------------------------------------------------ link buttons (placeholders)
  (function links() {
    ['paper', 'code', 'weights'].forEach(k => $('#lnk-' + k).addEventListener('click', e => { if (e.currentTarget.getAttribute('href') === '#') e.preventDefault(); }));   // placeholder links do nothing until a real URL is set
    $$('a.plink').forEach(a => a.addEventListener('click', e => { if (a.getAttribute('href') === '#') e.preventDefault(); }));   // in-text paper link: set its href when the paper is up
    const BIB = () => $('#bib-text').textContent;
    const b = $('#lnk-cite');
    b.addEventListener('click', () => {
      const done = () => { const t = b.innerHTML; b.innerHTML = '&#10003; Copied!'; setTimeout(() => { b.innerHTML = t; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(BIB()).then(done, done); else done();
    });
    const bc = $('#bib-copy');
    bc.addEventListener('click', () => {
      const done = () => { const t = bc.innerHTML; bc.innerHTML = '&#10003; Copied!'; setTimeout(() => { bc.innerHTML = t; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(BIB()).then(done, done); else done();
    });
  })();

  const fit = (refW, draw) => (c, W, H, t, api) => { if (W >= refW) return draw(c, W, H, t, api); const k = W / refW; c.save(); c.scale(k, k); draw(c, refW, H / k, t, api); c.restore(); };
  window.__viz = { fit, animate, reveal, progressive, disc, seglin, txt, mol, EL, ease, lerp, cl, TAU };
})();
