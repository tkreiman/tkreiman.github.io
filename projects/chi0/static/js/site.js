(function () {
  'use strict';

  // ------------------------------------------------------------------ shared
  const C = {
    chi: '#f58231', chiDeep: '#b4520a', chiMid: '#f8a566', chiLight: '#fbc9a0',
    uma: '#2a6fc4', umaS: '#4f8fd6', umaOld: '#7f9cc0', esen: '#173f78',
    gray: '#8a8880', grayText: '#3f3e3a', ink: '#14130f', grid: '#ece9e2', purple: '#7047ad',
  };
  const DARK = document.documentElement.getAttribute('data-theme') !== 'light';
  if (DARK) Object.assign(C, { ink: '#e8ebf0', grid: '#262d3a', grayText: '#c6cedb', esen: '#6b86d6', bg: '#151a23', chiText: '#ff9a52', axisLine: '#3a4352', minorGrid: '#1d2430', beige: '#2a2418' });
  else Object.assign(C, { bg: '#fff', chiText: '#b4520a', axisLine: '#bdbab2', minorGrid: '#f4f2ed', beige: '#f3ede1' });
  const NARROW = window.innerWidth < 700;
  const FONT = { family: "'Noto Sans', sans-serif", size: 17, color: C.ink };
  const CFG = { responsive: true, displaylogo: false, displayModeBar: false, scrollZoom: false, doubleClick: false };
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const loadJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ': ' + r.status); return r.json(); });
  const chiLabel = 'χ₀';

  function axis(title, extra) {
    return Object.assign({ title: { text: title, standoff: 8 }, gridcolor: C.grid, gridwidth: 1, griddash: 'dot',
      linecolor: C.axisLine, mirror: true, automargin: true, ticks: 'outside', zeroline: false, fixedrange: true }, extra || {});
  }
  const LOGX = { dtick: 1, minor: { ticks: 'outside', showgrid: true, gridcolor: C.minorGrid, griddash: 'dot' }, tickformat: '~g', exponentformat: 'power' };
  const T125 = { tickmode: 'array', tickvals: [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000], tickformat: '~g', minor: { ticks: '', showgrid: false } };
  function baseLayout(extra) {
    const out = Object.assign({ dragmode: false, font: FONT, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', margin: { l: 70, r: 20, t: 20, b: 55 },
      hoverlabel: { font: FONT }, legend: { bgcolor: 'rgba(0,0,0,0)' } }, extra || {});
    if (NARROW) {
      out.font = Object.assign({}, FONT, { size: 14 });
      out.margin = Object.assign({}, out.margin, { l: Math.min(out.margin.l || 60, 56), r: Math.min(out.margin.r || 10, 10) });
      out.legend = Object.assign({}, out.legend, { font: { size: 14 } });
    }
    return out;
  }
  // segmented-button helper: returns getter, calls cb on change
  function seg(id, cb) {
    const el = $('#' + id); let val = ($('button.on', el) || el.firstElementChild).dataset.v;
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $$('button', el).forEach(x => x.classList.toggle('on', x === b));
      val = b.dataset.v; cb(val);
    });
    return () => val;
  }
  function fail(id, err) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '<p style="padding:2rem;color:#b00">Could not load data (' + err + '). If you opened this file directly from disk, serve the folder over http, e.g. <code>python3 -m http.server</code>.</p>';
  }
  const mae = a => a.reduce((s, x) => s + Math.abs(x), 0) / a.length;
  (function () {
    const b = document.getElementById('themeBtn'); if (!b) return;
    b.textContent = DARK ? '☀ Light' : '☾ Dark';
    b.addEventListener('click', () => { try { localStorage.setItem('chi0-theme', DARK ? 'light' : 'dark'); } catch (e) {} location.reload(); });
  })();
  window.CHI = { C, DARK, NARROW, CFG, FONT, axis, baseLayout, seg, loadJSON, fail, $, $$, mae, LOGX, T125 };

  // ------------------------------------------------------------------ Pareto
  (function pareto() {
    const KCAL = 0.0230605, nsday = ms => 86.4 / ms;
    // E meV, F meV/A, fp32 ms, fast ms
    const chi = [
      { n: 'T', full: 'χ₀ Teacher (1.7B)', E: 22.09, F: 4.95, ms32: 22.02, msF: 11.53 },
      { n: 'L', full: 'χ₀ L (414M)', E: 29.26, F: 6.61, ms32: 8.91, msF: 5.25 },
      { n: 'M', full: 'χ₀ M (162M)', E: 42.06, F: 8.58, ms32: 4.30, msF: 2.43 },
      { n: 'S', full: 'χ₀ S (79M)', E: 61.51, F: 11.25, ms32: 2.85, msF: 1.69 },
    ];
    const uma = [
      { full: 'UMA-S 1.2.1', fast: 'nitro, 12/16/26', E: 42.4, F: 7.24, ms32: 41.31, msF: 12.29, c: C.umaS },
      { full: 'UMA-M 1.1', fast: 'multigpu', single: true, E: 48.84, F: 5.966, ms32: 328.85, msF: 121.65, c: C.esen },
    ];
    const dpa = [['Nano', 8.02, 0.776, 8.41], ['Mini', 4.97, 0.502, 10.27], ['Neo', 2.91, 0.332, 14.73],
      ['Air', 1.47, 0.190, 26.57], ['Plus', 1.20, 0.146, 51.51], ['Pro', 0.92, 0.117, 158.61]]
      .map(d => ({ full: 'DPA4-' + d[0], E: d[1] / KCAL, F: d[2] / KCAL, ms: d[3] }));
    const others = [
      { full: 'PET-OMol-L', E: 82.42, F: 7.055, ms: 110.47, sym: 'triangle-up', c: C.purple },
      { full: 'MACE-POLAR-1-L', E: 135.2, F: 9.445, ms: 161.61, sym: 'circle', c: '#9a9992' },
    ];

    const metric = seg('par-metric', draw), xs = () => 'linear', ys = () => 'log';
    function draw() {
      const k = metric(), unit = k === 'E' ? 'meV' : 'meV/Å';
      const T = [];
      // DPA4 line
      T.push({ x: dpa.map(d => nsday(d.ms)), y: dpa.map(d => d[k]), mode: 'lines+markers+text', name: 'DPA4 (Nano → Pro)',
        text: dpa.map((d, i) => i === 0 && !NARROW ? 'DPA4' : ''), textposition: 'top left', textfont: { color: C.grayText },
        line: { color: '#b8b6b0', width: 1.5 }, marker: { symbol: 'diamond', size: 9, color: '#b8b6b0', line: { color: C.bg, width: 1 } },
        customdata: dpa.map(d => d.full), hovertemplate: '<b>%{customdata}</b><br>%{x:.2f} ns/day<br>%{y:.3g} ' + unit + '<extra></extra>' });
      others.forEach(o => T.push({ x: [nsday(o.ms)], y: [o[k]], mode: NARROW ? 'markers' : 'markers+text', name: o.full, text: ['  ' + o.full], textposition: 'middle right', textfont: { color: C.grayText },
        marker: { symbol: o.sym, size: 10, color: o.c, line: { color: C.bg, width: 1 } }, hovertemplate: '<b>' + o.full + '</b><br>%{x:.2f} ns/day<br>%{y:.3g} ' + unit + '<extra></extra>' }));
      uma.forEach(u => {
        if (u.single) {   // UMA-M: single-GPU (fp32) point only
          T.push({ x: [nsday(u.ms32)], y: [u[k]], mode: NARROW ? 'markers' : 'markers+text', name: u.full, text: ['  ' + u.full], textposition: 'middle right', textfont: { color: u.c },
            marker: { symbol: 'square', size: 10, color: u.c, line: { color: u.c, width: 2 } }, hovertemplate: '<b>' + u.full + '</b><br>%{x:.2f} ns/day<br>%{y:.3g} ' + unit + '<extra></extra>' });
          return;
        }
        T.push({ x: [nsday(u.msF)], y: [u[k]], mode: NARROW ? 'markers' : 'markers+text', name: u.full + ' (' + u.fast + ')', text: ['  ' + u.full], textposition: 'middle right', textfont: { color: u.c },
          marker: { symbol: 'square', size: 10, color: u.c, line: { color: u.c, width: 2 } },
          hovertemplate: '<b>' + u.full + '</b><br>%{x:.2f} ns/day<br>%{y:.3g} ' + unit + '<extra></extra>' });
      });
      T.push({ x: chi.map(m => nsday(m.msF)), y: chi.map(m => m[k]), mode: 'lines', name: chiLabel + ' frontier (bf16)', line: { color: C.chi, width: 2.5, dash: 'dot' }, hoverinfo: 'skip', showlegend: false });
      chi.forEach(m => {
        T.push({ x: [nsday(m.msF)], y: [m[k]], mode: NARROW ? 'markers' : 'markers+text', name: m.full, text: [m.n === 'T' ? 'Teacher' : m.n], textposition: 'bottom right', textfont: { size: 17, color: C.chiText },
          marker: { symbol: 'circle', size: 13, color: C.chi, line: { color: C.chi, width: 2.5 } },
          hovertemplate: '<b>' + m.full + '</b><br>%{x:.2f} ns/day<br>%{y:.3g} ' + unit + '<extra></extra>' });
      });
      const pel = $('#pareto-plot'), pm = NARROW ? { l: 48, r: 6, t: 6, b: 48 } : { l: 70, r: 15, t: 10, b: 60 };
      const pw = Math.max(200, pel.clientWidth - pm.l - pm.r), ph = Math.max(200, pel.clientHeight - pm.t - pm.b), ang = Math.atan2(0.13 * ph, 0.10 * pw) * 180 / Math.PI;   // slope of the arrow on screen
      const L = baseLayout({
        margin: NARROW ? { l: 48, r: 6, t: 6, b: 48 } : { l: 70, r: 15, t: 10, b: 60 },
        xaxis: axis(NARROW ? 'MD speed (ns/day)' : 'MD speed, 1,000 atoms, 1 fs (ns/day)', xs() === 'log' ? Object.assign({ type: 'log' }, LOGX, T125) : { type: 'linear' }),
        yaxis: axis((k === 'E' ? (NARROW ? 'Energy MAE (meV)' : 'Total-energy MAE (meV / system)') : (NARROW ? 'Force MAE (meV/Å)' : 'Force MAE (meV / Å)')), ys() === 'log' ? Object.assign({ type: 'log' }, LOGX, T125) : { type: 'linear' }),
        legend: NARROW ? { orientation: 'h', y: -0.14, x: 0, yanchor: 'top', entrywidth: 160, entrywidthmode: 'pixels', font: { size: 14 } } : { orientation: 'h', y: -0.2, x: 0 },
        annotations: [
          { xref: 'paper', yref: 'paper', axref: 'paper', ayref: 'paper', x: 0.975, y: 0.04, ax: 0.895, ay: 0.144, showarrow: true, arrowhead: 2, arrowsize: 1.2, arrowwidth: 3, arrowcolor: '#8a8880', text: '' },
          { xref: 'paper', yref: 'paper', x: 0.927 + 8 / pw, y: 0.102 + 16 / ph, xanchor: 'center', yanchor: 'middle', textangle: ang, showarrow: false, text: NARROW ? '' : '<b>Better</b>', font: { size: NARROW ? 13 : 17, color: '#8a8880' } }],
      });
      Plotly.react('pareto-plot', T, L, CFG).then(() => {   // re-measure the real plot area so the label is exactly parallel to the arrow
        const z = pel._fullLayout && pel._fullLayout._size; if (!z || NARROW) return;
        Plotly.relayout(pel, { 'annotations[1].textangle': Math.atan2(0.13 * z.h, 0.10 * z.w) * 180 / Math.PI, 'annotations[1].x': 0.927 + 8 / z.w, 'annotations[1].y': 0.102 + 16 / z.h });
      });
    }
    draw();
  })();

  // ------------------------------------------------------------------ Speed / memory
  loadJSON('./data/speed.json').then(function (D) {
    const FAM = [
      { n: 'SO3LR', c: '#76B900', m: s => s.startsWith('SO3LR') }, { n: 'UMA', c: C.uma, m: s => s.startsWith('UMA') },
      { n: 'MACE', c: '#8a8880', m: s => s.startsWith('MACE') }, { n: 'SevenNet', c: '#1baf7a', m: s => s.startsWith('SevenNet') },
      { n: 'DPA4', c: '#e87ba4', m: s => s.startsWith('DPA4') }, { n: 'PET-OMol', c: C.purple, m: s => s.startsWith('PET') },
      { n: 'OrbMol', c: '#6250d6', m: s => s.startsWith('Orb') },
    ];
    const SYMS = ['circle', 'square', 'diamond', 'triangle-up', 'triangle-down', 'x', 'star', 'cross'];
    const DASH = ['solid', 'dash', 'dot', 'dashdot', 'longdash', 'longdashdot', 'solid', 'dash'];
    const CHI = { Teacher: C.chiDeep, L: C.chi, M: C.chiMid, S: '#f3b27f' };

    const by = new Map();
    D.rows.forEach(r => { const k = r.m; if (!by.has(k)) by.set(k, { name: k, chi: r.f === 'chi0', s: { cu: [], water: [] } }); by.get(k).s[r.s].push(r); });
    // MACE: keep only MACE-POLAR-1 L
    const models = [...by.values()].filter(m => !m.name.startsWith('MACE') || m.name === 'MACE-POLAR-1 L');
    models.forEach(m => { m.s.cu.sort((a, b) => a.n - b.n); m.s.water.sort((a, b) => a.n - b.n); });
    const nice = n => n.replace('chi0', chiLabel).replace(' (bf16)', '').replace(/ fp32$/, ' high precision').replace(' (fp32)', ' (high precision)').replace(/ tf32$/, '').replace('nitro', 'Nitro (12/16/26)');
    const cnt = {};
    models.forEach(m => {
      if (m.chi) {
        const size = m.name.split(' ')[1], fp = m.name.includes('fp32');
        m.color = CHI[size]; m.symbol = fp ? 'circle-open' : 'circle'; m.dash = fp ? 'dash' : 'solid'; m.label = nice(m.name); m.order = -1;
      } else {
        const fi = Math.max(0, FAM.findIndex(f => f.m(m.name))); const f = FAM[fi]; m.fam = f.n; m.color = f.c;
        const i = cnt[f.n] = (cnt[f.n] ?? -1) + 1; m.symbol = SYMS[i % SYMS.length]; m.dash = DASH[i % DASH.length]; m.label = nice(m.name); m.order = fi;
      }
    });
    models.sort((a, b) => (a.order - b.order) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    // chi0 order: Teacher, L, M, S; bf16 before fp32
    const rank = n => ['Teacher', 'L', 'M', 'S'].indexOf(n.split(' ')[1]) * 2 + (n.includes('fp32') ? 1 : 0);
    models.sort((a, b) => a.chi && b.chi ? rank(a.name) - rank(b.name) : 0);

    const KEY = new Set(['chi0 Teacher (bf16)', 'chi0 L (bf16)', 'chi0 M (bf16)', 'chi0 S (bf16)', 'UMA-S nitro', 'MACE-POLAR-1 L']);
    let vis = new Set(models.filter(m => KEY.has(m.name)).map(m => m.name));
    const st = { sys: 'water', metric: 'ns', mem: 'gb' };
    const sysSeg = () => 'water';
    const metSeg = seg('sp-metric', v => { st.metric = v; $('#dt-group').style.display = v === 'ns' ? '' : 'none'; draw(); });
    const memSeg = () => 'gb';
    $('#sp-dt').addEventListener('input', draw);
    $('#sp-core').onclick = () => { vis = new Set(models.filter(m => KEY.has(m.name)).map(m => m.name)); draw(); };
    $('#sp-all').onclick = () => { vis = new Set(models.map(m => m.name)); draw(); };
    $('#sp-chi').onclick = () => { vis = new Set(models.filter(m => m.chi).map(m => m.name)); draw(); };

    function draw() {
      const metric = metSeg(), sys = sysSeg(), memMode = memSeg();
      const dt = Math.max(0.01, parseFloat($('#sp-dt').value) || 1);
      const f = { ns: r => 86.4 * dt / r.ms, ms: r => r.ms, us: r => r.ms * 1000 / r.n };
      const ylab = { ns: 'Simulated time (ns / day, dt = ' + dt + ' fs)', ms: 'Time per step (ms)', us: 'Time per atom-step (µs)' }[metric];
      const memf = memMode === 'gb' ? r => r.gb : r => r.gb * 1e6 / r.n;
      const memlab = memMode === 'gb' ? 'Peak GPU memory (GB)' : 'Peak memory (MB per 1,000 atoms)';
      const T = [];
      models.forEach(m => {
        const rows = m.s[sys]; if (!rows.length) return;
        const v = vis.has(m.name) ? true : 'legendonly';
        const lw = m.chi ? 3 : 1.6, ms = m.chi ? 8 : 6;
        const mk = { symbol: m.symbol, size: ms, color: m.color, line: { color: m.color, width: m.chi ? 2 : 1 } };
        const common = { mode: 'lines+markers', name: m.label, legendgroup: m.name, visible: v, line: { color: m.color, width: lw, dash: m.dash }, marker: mk };
        T.push(Object.assign({ x: rows.map(r => r.n), y: rows.map(f[metric]), xaxis: 'x2', yaxis: 'y2', showlegend: true,
          hovertemplate: '<b>' + m.label + '</b><br>%{x:,} atoms<br>%{y:.4g}<extra></extra>' }, common));
        T.push(Object.assign({ x: rows.map(r => r.n), y: rows.map(memf), xaxis: 'x', yaxis: 'y', showlegend: false,
          hovertemplate: '<b>' + m.label + '</b><br>%{x:,} atoms<br>%{y:.4g}<extra></extra>' }, common));
      });
      const L = baseLayout({
        height: NARROW ? 1250 : 760, margin: { l: 75, r: 10, t: 30, b: NARROW ? 420 : 55 },
        xaxis: axis('Number of atoms', Object.assign({ type: 'log', domain: [0, 1], anchor: 'y' }, LOGX, { tickformat: '~s' })),
        xaxis2: axis('Number of atoms', Object.assign({ type: 'log', domain: [0, 1], anchor: 'y2', matches: 'x' }, LOGX, { tickformat: '~s' })),
        yaxis: axis(memlab, Object.assign({ type: 'log', domain: [0, 0.4], anchor: 'x' }, LOGX)),
        yaxis2: axis(ylab, Object.assign({ type: 'log', domain: [0.6, 1], anchor: 'x2' }, LOGX)),
        legend: NARROW ? { orientation: 'h', x: 0, y: -0.1, yanchor: 'top', font: { size: 14 }, tracegroupgap: 2 } : { x: 1.01, y: 1, xanchor: 'left', font: { size: 17 }, tracegroupgap: 2 },
        annotations: [
          { xref: 'paper', yref: 'paper', x: 0, y: 1.035, showarrow: false, xanchor: 'left', font: { size: 17 }, text: '<b>Speed</b> — ' + (sys === 'cu' ? 'Cu fcc crystal (periodic)' : 'Water droplet (non-periodic)') },
          { xref: 'paper', yref: 'paper', x: 0, y: 0.5, showarrow: false, xanchor: 'left', font: { size: 17 }, text: '<b>Memory</b>' }],
      });
      Plotly.react('speed-plot', T, L, CFG);
    }
    draw();
    const gd = $('#speed-plot');
    gd.on('plotly_legendclick', d => {
      const g = d.data[d.curveNumber].legendgroup; vis.has(g) ? vis.delete(g) : vis.add(g); draw(); return false;
    });
    gd.on('plotly_legenddoubleclick', d => {
      const g = d.data[d.curveNumber].legendgroup; vis = (vis.size === 1 && vis.has(g)) ? new Set(models.map(m => m.name)) : new Set([g]); draw(); return false;
    });

  }).catch(e => fail('speed-plot', e));

  // ------------------------------------------------------------------ Droplet visualisation: one molecule -> 1B atoms -> Mycoplasma for scale
  (function droplet() {
    const cv = $('#drop'), ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    function resize() {
      dpr = window.devicePixelRatio || 1; const r = cv.getBoundingClientRect();
      W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr;
    }
    window.addEventListener('resize', resize); resize();
    let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283185 * rnd());
    const RHO = 33.4, K = 4 * Math.PI * RHO / 3, R_DROP = 133.5, N_ATOMS = 1e9;   // molecules / nm^3; droplet radius (nm)
    const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

    // unit-ball point cloud for the big droplet
    const NB = 16000, ball = new Float32Array(NB * 3);
    for (let i = 0; i < NB; i++) {
      let x, y, z; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
      ball[3 * i] = x; ball[3 * i + 1] = y; ball[3 * i + 2] = z;
    }
    // molecular lattice (jittered, sorted centre-out so the ball grows shell by shell)
    const cell = Math.pow(1 / RHO, 1 / 3), NL = 30000, mols = [];
    const th = 104.5 / 2 * Math.PI / 180, dOH = 0.0957;
    for (let ix = -22; ix <= 22; ix++) for (let iy = -22; iy <= 22; iy++) for (let iz = -22; iz <= 22; iz++) {
      const x = ix * cell + (rnd() - 0.5) * 0.1, y = iy * cell + (rnd() - 0.5) * 0.1, z = iz * cell + (rnd() - 0.5) * 0.1, r = Math.hypot(x, y, z);
      if (r > 7) continue;
      let a, b;
      if (!ix && !iy && !iz) { a = [0, 1, 0]; b = [1, 0, 0]; } else {
        a = [gauss(), gauss(), gauss()]; let n = Math.hypot(...a); a = a.map(v => v / n);
        b = [gauss(), gauss(), gauss()]; const d = b[0] * a[0] + b[1] * a[1] + b[2] * a[2]; b = b.map((v, i) => v - d * a[i]); n = Math.hypot(...b); b = b.map(v => v / n);
      }
      const h = sg => [dOH * (Math.cos(th) * a[0] + sg * Math.sin(th) * b[0]), dOH * (Math.cos(th) * a[1] + sg * Math.sin(th) * b[1]), dOH * (Math.cos(th) * a[2] + sg * Math.sin(th) * b[2])];
      mols.push({ p: [x, y, z], h1: h(1), h2: h(-1), r: ix || iy || iz ? r : -1 });
    }
    mols.sort((u, v) => u.r - v.r); mols.length = Math.min(NL, mols.length);

    const view = { yaw: 0, pitch: 0 }; let drag = null, vis = false, t0 = null;
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointerup', () => { drag = null; });
    cv.addEventListener('pointermove', e => { if (!drag) return; view.yaw += (e.clientX - drag.x) * 0.008; view.pitch = clamp(view.pitch + (e.clientY - drag.y) * 0.008, -1.4, 1.4); drag = { x: e.clientX, y: e.clientY }; });
    new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !vis) t0 = null; vis = v; }, { threshold: 0.3 }).observe(cv);

    const T_HOLD0 = 0.6, T_ZOOM = 6.5, T_PAN = 1, T_IN = 2.2, T_HOLD1 = 6.5, T_OUT = 0.8, T_LOOP = T_HOLD0 + T_ZOOM + T_PAN + T_IN + T_HOLD1 + T_OUT;
    const nice = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200];
    const fmtLen = L => L < 1 ? (L * 10) + ' Å' : L + ' nm';
    const countEl = $('#drop-count'), capEl = $('#drop-cap'), barEl = $('#drop-bar'), frameEl = document.querySelector('.dropframe');
    let lastBar = '', lastCap = ''; const FORCE = new URLSearchParams(location.search).get('t');

    function project(x, y, z) {
      const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
      const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    }
    // Mycoplasma: whole-cell 3D model (Maritan et al., CC BY 4.0), a ~290 nm sphere
    const cellImg = new Image(); cellImg.src = './static/img/mycoplasma.webp';
    function bacterium(cx, cy, D, t, alpha) {   // D = diameter in px
      if (!cellImg.complete || !cellImg.naturalWidth) return;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(cx, cy + 3 * Math.sin(t * 1.3)); ctx.rotate(0.04 * Math.sin(t * 0.7));
      ctx.shadowColor = 'rgba(150,235,205,.35)'; ctx.shadowBlur = 18;
      ctx.drawImage(cellImg, -D / 2, -D / 2, D, D);
      ctx.restore();
    }

    function frame(now) {
      requestAnimationFrame(frame);
      if (!vis && FORCE === null) return;
      if (W === 0) resize(); if (t0 === null) t0 = now;
      const t = FORCE !== null ? +FORCE : ((now - t0) / 1000) % T_LOOP, tm = FORCE !== null ? +FORCE : (now - t0) / 1000;
      // timeline
      const sZoom = sm((t - T_HOLD0) / T_ZOOM), tp = t - T_HOLD0 - T_ZOOM, pan = sm(tp / T_PAN), tin = t - T_HOLD0 - T_ZOOM - T_PAN, inn = sm(tin / T_IN);
      const fade = t > T_LOOP - T_OUT ? 1 - (t - (T_LOOP - T_OUT)) / T_OUT : 1;
      const narrow = W < 520, Rfit = Math.min(H * 0.36, W * (narrow ? 0.2 : 0.22)), ppn1 = Rfit / R_DROP;
      // the ball's on-screen radius grows with the atom count; the count is exactly what the ball holds at the scale-bar scale
      // drawn geometry: the ball grows with the atom count, then the camera pulls back a little (zf)
      const NM_END = N_ATOMS / 3, LN = Math.log(NM_END);
      const geo = z => { const sg = clamp(z / 0.88, 0, 1), n = Math.exp(lerp(0, LN, sg)), rr = Math.cbrt(n / K); return { sg, n, rr, ppn: Rfit * (0.45 + 0.55 * sg) / rr * (1 - 0.14 * sm((z - 0.88) / 0.12)) }; };
      const G = geo(sZoom), sRead = G.sg, Nm = G.n, r = G.rr, ppn = G.ppn, zf = 1 - 0.14 * sm((sZoom - 0.88) / 0.12);
      // counter + scale bar: run 3 atoms -> 1B and stop for good once the water leaves the red-oxygen (ball-and-stick) style
      let sSw = 1; for (let z = 0; z <= 1; z += 0.004) if (0.1 * geo(z).ppn < 2.4) { sSw = z; break; }
      const sR = clamp(sZoom / sSw, 0, 1), Nread = Math.exp(lerp(0, LN, sR));
      const ppnRead = Rfit * (0.45 + 0.55 * sR) / Math.cbrt(Nread / K);
      const atomsN = sR >= 1 ? N_ATOMS : Math.max(3, Math.round(Nread * 3));
      if (!drag) { const spin = clamp((Nm - 1) / 150, 0, 1); view.yaw += (spin * 0.0035) * (1); view.pitch = lerp(view.pitch, 0.3 * spin, 0.05); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalAlpha = fade;
      const cx = lerp(W / 2, W * (narrow ? 0.25 : 0.28), pan), cy = H / 2, rpx = r * ppn;
      // ---- the water
      const nShow = Math.floor(Math.min(Nm, NL));
      const latA = Nm <= NL ? 1 : clamp(1 - (Nm - NL) / (NL * 0.6), 0, 1), cloudA = Nm <= NL ? 0 : clamp((Nm - NL) / (NL * 0.6), 0, 1);
      if (latA > 0) {
        const rO = 0.1 * ppn, disc = rO >= 2.4, list = [];
        for (let i = 0; i < nShow; i++) { const m = mols[i], p = project(m.p[0], m.p[1], m.p[2]); list.push([p, m]); }
        if (disc) list.sort((u, v) => u[0][2] - v[0][2]);
        ctx.globalAlpha = fade * latA;
        if (disc) {
          for (const [p, m] of list) {
            const sx = cx + p[0] * ppn, sy = cy - p[1] * ppn, dep = clamp((p[2] / Math.max(r, 0.3) + 1) / 2, 0, 1), b = 0.55 + 0.45 * dep;
            [m.h1, m.h2].forEach(h => {
              const hp = project(m.p[0] + h[0], m.p[1] + h[1], m.p[2] + h[2]), hx = cx + hp[0] * ppn, hy = cy - hp[1] * ppn;
              ctx.strokeStyle = 'rgba(220,220,230,.7)'; ctx.lineWidth = Math.max(1, 0.012 * ppn); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
              ctx.fillStyle = 'rgb(' + (242 * b | 0) + ',' + (242 * b | 0) + ',' + (245 * b | 0) + ')'; ctx.beginPath(); ctx.arc(hx, hy, Math.max(1, 0.055 * ppn), 0, 6.2832); ctx.fill();
            });
            ctx.fillStyle = 'rgb(' + (255 * b | 0) + ',' + (90 * b | 0) + ',' + (74 * b | 0) + ')'; ctx.beginPath(); ctx.arc(sx, sy, rO, 0, 6.2832); ctx.fill();
          }
        } else {
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(140,195,255,' + clamp(0.75 * 5000 / Math.max(nShow, 1), 0.14, 0.75).toFixed(2) + ')';
          const sz = clamp(0.25 * ppn, 1.4, 3);
          for (const [p] of list) ctx.fillRect(cx + p[0] * ppn - sz / 2, cy - p[1] * ppn - sz / 2, sz, sz);
          ctx.globalCompositeOperation = 'source-over';
        }
      }
      if (cloudA > 0 || sRead >= 1) {
        ctx.globalAlpha = fade * Math.max(cloudA, sRead >= 1 ? 1 : 0);
        const g = ctx.createRadialGradient(cx, cy, rpx * 0.2, cx, cy, rpx * 1.03);
        g.addColorStop(0, 'rgba(60,110,180,0.15)'); g.addColorStop(0.92, 'rgba(80,140,220,0.22)'); g.addColorStop(1, 'rgba(120,180,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rpx * 1.03, 0, 6.2832); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < NB; i++) {
          const p = project(ball[3 * i], ball[3 * i + 1], ball[3 * i + 2]), depth = (p[2] + 1) / 2, a = 0.08 + 0.5 * depth * depth;
          ctx.fillStyle = 'rgba(' + (110 + 90 * depth | 0) + ',' + (170 + 70 * depth | 0) + ',255,' + a.toFixed(3) + ')';
          ctx.fillRect(cx + p[0] * rpx, cy - p[1] * rpx, 1.6, 1.6);
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, rpx, 0, 6.2832); ctx.stroke();
      }
      // ---- Mycoplasma slides in from the right (0.3 um across, same scale as the droplet)
      if (inn > 0) {
        const D = 290 * ppn1 * zf, bx = lerp(W + D * 0.9, W * (narrow ? 0.74 : 0.72), inn), by = cy - 10;
        ctx.globalAlpha = fade; bacterium(bx, by, D, tm, 1);
        ctx.globalAlpha = fade * clamp((inn - 0.6) / 0.4, 0, 1); ctx.textAlign = 'center';
        const lines = [['Mycoplasma Bacterium', narrow ? 16 : 19, '600', '#e8f6ee'], ['≈ 0.3 µm across', narrow ? 14 : 17, '400', 'rgba(232,246,238,.85)']];
        if (narrow) lines.push(['Image by Martina Maritan,', 11, '400', 'rgba(232,246,238,.65)'], ['Scripps Research (CC BY 4.0)', 11, '400', 'rgba(232,246,238,.65)']);
        else lines.push(['Image by Martina Maritan, Scripps Research (CC BY 4.0)', 13, '400', 'rgba(232,246,238,.6)']);
        let ly = by + 0.5 * D + (narrow ? 20 : 24);
        lines.forEach(([txt, fs, wt, col]) => {
          ctx.font = wt + ' ' + fs + 'px Noto Sans, sans-serif'; const tw = ctx.measureText(txt).width, lx = clamp(bx, tw / 2 + 6, W - tw / 2 - 6);
          ctx.fillStyle = col; ctx.fillText(txt, lx, ly); ly += fs + (narrow ? 4 : 7);
        });
      }
      ctx.globalAlpha = 1;
      // ---- overlays: counter, caption, scale bar
      countEl.textContent = atomsN.toLocaleString('en-US') + (atomsN === 1 ? ' atom' : ' atoms');
      const full = sRead >= 1;
      const cap = sR >= 1 ? '1,000,000,000 atoms · 333 million H₂O · diameter ≈ 267 nm' : (Nm < 2 ? 'A single water molecule, H₂O' : 'Liquid water, zooming out');
      if (cap !== lastCap) { capEl.textContent = cap; lastCap = cap; }
      frameEl.style.opacity = full && inn < 0.01 && t < T_LOOP - T_OUT ? 1 : 0;
      let L = nice[0]; nice.forEach(v => { if (v * ppnRead <= 150) L = v; });
      const bar = '<i style="width:' + Math.round(L * ppnRead) + 'px"></i>' + fmtLen(L);
      if (bar !== lastBar) { barEl.innerHTML = bar; lastBar = bar; }
    }
    requestAnimationFrame(frame);
  })();

  // ------------------------------------------------------------------ Densities
  loadJSON('./data/density.json').then(function (D) {
    const STY = {
      'chi0 Teacher + D4': { c: C.chiDeep, s: 'circle', open: false }, 'chi0 Teacher (VV10)': { c: C.chiDeep, s: 'circle', open: true },
      'chi0 S student + D4': { c: C.chi, s: 'square', open: false }, 'chi0 M student + D4': { c: C.chiMid, s: 'diamond', open: false },
      'chi0 L student + D4': { c: '#e2a06a', s: 'pentagon', open: false },
      'UMA-S-1.2.1 + D4': { c: C.uma, s: 'triangle-up', open: false }, 'UMA-S-1.2.1 (VV10)': { c: C.uma, s: 'triangle-up', open: true },
    };
    const label = n => n.replace('chi0', chiLabel);
    const DEFAULT = new Set(['chi0 Teacher + D4', 'chi0 S student + D4', 'UMA-S-1.2.1 + D4']);
    let on = new Set(DEFAULT);
    const setSeg = seg('den-set', () => { on = new Set(DEFAULT); buildBoxes(); draw(); });
    const viewSeg = seg('den-view', draw);

    function buildBoxes() {
      const box = $('#den-models'); box.innerHTML = '';
      Object.keys(D[setSeg()]).forEach(n => {
        const s = STY[n]; const l = document.createElement('label'); l.className = 'chk';
        l.innerHTML = '<input type="checkbox"' + (on.has(n) ? ' checked' : '') + '><span class="sw" style="background:' + (s.open ? C.bg : s.c) + ';border:2px solid ' + s.c + '"></span>' + label(n);
        l.querySelector('input').addEventListener('change', e => { e.target.checked ? on.add(n) : on.delete(n); draw(); });
        box.appendChild(l);
      });
    }
    function draw() {
      const set = setSeg(), view = viewSeg(), hide = false, T = [], stats = [];
      let lo = Infinity, hi = -Infinity;
      Object.entries(D[set]).forEach(([n, rows]) => {
        const r = rows.filter(x => !(hide && x.dr));
        r.forEach(x => { lo = Math.min(lo, x.exp); hi = Math.max(hi, x.exp); });
        stats.push({ n, mae: mae(r.map(x => x.v - x.exp)), mape: 100 * mae(r.map(x => (x.v - x.exp) / x.exp)), within: r.filter(x => Math.abs(x.v / x.exp - 1) <= 0.05).length, N: r.length });
      });
      lo *= 0.9; hi *= 1.06;
      if (view === 'parity') {
        T.push({ x: [lo, hi, hi, lo], y: [lo * 0.95, hi * 0.95, hi * 1.05, lo * 1.05].map((v, i) => i === 0 ? lo * 0.95 : v), fill: 'toself', fillcolor: 'rgba(120,120,110,.10)', line: { width: 0 }, hoverinfo: 'skip', showlegend: false });
        T[0].x = [lo, hi, hi, lo]; T[0].y = [lo * 0.95, hi * 0.95, hi * 1.05, lo * 1.05];
        T.push({ x: [lo, hi], y: [lo, hi], mode: 'lines', line: { color: C.ink, width: 1, dash: 'dash' }, name: 'y = x', hoverinfo: 'skip', showlegend: false });
      } else {
        T.push({ x: [lo, hi, hi, lo], y: [-5, -5, 5, 5], fill: 'toself', fillcolor: 'rgba(120,120,110,.10)', line: { width: 0 }, hoverinfo: 'skip', showlegend: false });
        T.push({ x: [lo, hi], y: [0, 0], mode: 'lines', line: { color: C.ink, width: 1, dash: 'dash' }, hoverinfo: 'skip', showlegend: false });
      }
      Object.entries(D[set]).forEach(([n, rows]) => {
        if (!on.has(n)) return; const s = STY[n], r = rows.filter(x => !(hide && x.dr)), st = stats.find(q => q.n === n);
        T.push({ x: r.map(x => x.exp), y: r.map(x => view === 'parity' ? x.v : 100 * (x.v / x.exp - 1)), mode: 'markers', name: label(n) + ' · MAE ' + st.mae.toFixed(3),
          text: r.map(x => x.sys + (x.dr ? ' (drifting)' : '')),
          marker: { symbol: s.s, size: 9, color: s.open ? 'rgba(255,255,255,0.4)' : s.c, opacity: .85, line: { color: s.c, width: s.open ? 2 : 1 } },
          hovertemplate: '<b>%{text}</b><br>exp %{x:.3f}<br>' + (view === 'parity' ? 'sim %{y:.3f} g/cm³' : 'error %{y:.1f} %') + '<extra>' + label(n) + '</extra>' });
      });
      Plotly.react('den-plot', T, baseLayout({
        xaxis: axis('Experimental density (g/cm³)', { range: [lo, hi] }),
        yaxis: view === 'parity' ? axis('Simulated density (g/cm³)', { range: [lo, hi], scaleanchor: 'x', scaleratio: 1 }) : axis('Density error (%)'),
        legend: { orientation: 'h', y: -0.2 }, margin: { l: 70, r: 15, t: 10, b: 60 } }), CFG);
      $('#den-table').innerHTML = '<tr><th>Model</th><th>MAE</th><th>MAPE</th><th>within 5 %</th></tr>' + stats.map(s =>
        '<tr' + (on.has(s.n) ? '' : ' style="opacity:.5"') + '><td' + (s.n.startsWith('chi0') ? ' class="chi"' : '') + '>' + label(s.n) + '</td><td>' + s.mae.toFixed(3) + '</td><td>' + s.mape.toFixed(1) + ' %</td><td>' + s.within + '/' + s.N + '</td></tr>').join('');
    }
    buildBoxes(); draw();
    $('#den-plot').on('plotly_click', ev => {
      const p = ev.points[0]; if (!p || p.text == null) return;
      document.dispatchEvent(new CustomEvent('densitypick', { detail: { set: setSeg(), sys: p.text.replace(' (drifting)', ''), model: p.data.name.split(' · ')[0] } }));
    });
  }).catch(e => fail('den-plot', e));
})();
