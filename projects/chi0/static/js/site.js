(function () {
  'use strict';

  // ------------------------------------------------------------------ shared
  const C = {
    chi: '#f58231', chiDeep: '#b4520a', chiMid: '#f8a566', chiLight: '#fbc9a0',
    uma: '#2a6fc4', umaS: '#4f8fd6', umaOld: '#7f9cc0', esen: '#173f78',
    gray: '#8a8880', grayText: '#6b6a66', ink: '#14130f', grid: '#ece9e2', purple: '#7047ad',
  };
  const DARK = document.documentElement.getAttribute('data-theme') !== 'light';
  if (DARK) Object.assign(C, { ink: '#e8ebf0', grid: '#262d3a', grayText: '#a9b2bf', esen: '#6b86d6', bg: '#151a23', chiText: '#ff9a52', axisLine: '#3a4352', minorGrid: '#1d2430', beige: '#2a2418' });
  else Object.assign(C, { bg: '#fff', chiText: '#b4520a', axisLine: '#bdbab2', minorGrid: '#f4f2ed', beige: '#f3ede1' });
  const NARROW = window.innerWidth < 700;
  const FONT = { family: "'Noto Sans', sans-serif", size: 13, color: C.ink };
  const CFG = { responsive: true, displaylogo: false, modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d'] };
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const loadJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ': ' + r.status); return r.json(); });
  const chiLabel = 'χ₀';

  function axis(title, extra) {
    return Object.assign({ title: { text: title, standoff: 8 }, gridcolor: C.grid, gridwidth: 1, griddash: 'dot',
      linecolor: C.axisLine, mirror: true, automargin: true, ticks: 'outside', zeroline: false }, extra || {});
  }
  const LOGX = { dtick: 1, minor: { ticks: 'outside', showgrid: true, gridcolor: C.minorGrid, griddash: 'dot' }, tickformat: '~g', exponentformat: 'power' };
  const T125 = { tickmode: 'array', tickvals: [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000], tickformat: '~g', minor: { ticks: '', showgrid: false } };
  function baseLayout(extra) {
    const out = Object.assign({ font: FONT, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', margin: { l: 70, r: 20, t: 20, b: 55 },
      hoverlabel: { font: FONT }, legend: { bgcolor: 'rgba(0,0,0,0)' } }, extra || {});
    if (NARROW) {
      out.font = Object.assign({}, FONT, { size: 11 });
      out.margin = Object.assign({}, out.margin, { l: Math.min(out.margin.l || 60, 56), r: Math.min(out.margin.r || 10, 10) });
      out.legend = Object.assign({}, out.legend, { font: { size: 10 } });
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
      { full: 'UMA-S 1.2.1', fast: 'nitro', E: 42.4, F: 7.24, ms32: 41.31, msF: 12.29, c: C.umaS },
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
        T.push({ x: [nsday(u.ms32), nsday(u.msF)], y: [u[k], u[k]], mode: 'lines+markers', showlegend: false, line: { color: u.c, width: 1.5 },
          marker: { symbol: 'square', size: [10, 0], color: C.bg, line: { color: u.c, width: 2 } },
          hovertemplate: '<b>' + u.full + ' (fp32)</b><br>%{x:.2f} ns/day<br>%{y:.3g} ' + unit + '<extra></extra>' });
        T.push({ x: [nsday(u.msF)], y: [u[k]], mode: NARROW ? 'markers' : 'markers+text', name: u.full + ' (' + u.fast + ')', text: ['  ' + u.full], textposition: 'middle right', textfont: { color: u.c },
          marker: { symbol: 'square', size: 10, color: u.c, line: { color: u.c, width: 2 } },
          hovertemplate: '<b>' + u.full + '</b><br>%{x:.2f} ns/day<br>%{y:.3g} ' + unit + '<extra></extra>' });
      });
      T.push({ x: chi.map(m => nsday(m.msF)), y: chi.map(m => m[k]), mode: 'lines', name: chiLabel + ' frontier (bf16)', line: { color: C.chi, width: 2.5, dash: 'dot' }, hoverinfo: 'skip', showlegend: false });
      chi.forEach(m => {
        T.push({ x: [nsday(m.ms32), nsday(m.msF)], y: [m[k], m[k]], mode: 'lines+markers', showlegend: false, line: { color: C.chi, width: 1.8 },
          marker: { symbol: 'circle', size: [10, 0], color: C.bg, line: { color: C.chi, width: 2.5 } },
          hovertemplate: '<b>' + m.full + ' (fp32)</b><br>%{x:.2f} ns/day<br>%{y:.3g} ' + unit + '<extra></extra>' });
        T.push({ x: [nsday(m.msF)], y: [m[k]], mode: NARROW ? 'markers' : 'markers+text', name: m.full, text: [m.n], textposition: 'middle right', textfont: { size: 15, color: C.chiText },
          marker: { symbol: 'circle', size: 13, color: C.chi, line: { color: C.chi, width: 2.5 } },
          hovertemplate: '<b>' + m.full + '</b><br>%{x:.2f} ns/day<br>%{y:.3g} ' + unit + '<extra></extra>' });
      });
      T.push({ x: [null], y: [null], mode: 'markers', name: 'Open marker: fp32', marker: { symbol: 'circle', size: 10, color: C.bg, line: { color: C.grayText, width: 2 } }, hoverinfo: 'skip' });
      T.push({ x: [null], y: [null], mode: 'markers', name: 'Filled marker: bf16 / Nitro', marker: { symbol: 'circle', size: 10, color: C.grayText }, hoverinfo: 'skip' });
      const L = baseLayout({
        margin: NARROW ? { l: 48, r: 6, t: 6, b: 48 } : { l: 70, r: 15, t: 10, b: 60 },
        xaxis: axis(NARROW ? 'MD speed (ns/day)' : 'MD speed, 1,000 atoms, 1 fs (ns/day)', xs() === 'log' ? Object.assign({ type: 'log' }, LOGX, T125) : { type: 'linear' }),
        yaxis: axis((k === 'E' ? (NARROW ? 'Energy MAE (meV)' : 'Total-energy MAE (meV / system)') : (NARROW ? 'Force MAE (meV/Å)' : 'Force MAE (meV / Å)')), ys() === 'log' ? Object.assign({ type: 'log' }, LOGX, T125) : { type: 'linear' }),
        legend: NARROW ? { orientation: 'h', y: -0.14, x: 0, yanchor: 'top', entrywidth: 160, entrywidthmode: 'pixels', font: { size: 10 } } : { orientation: 'h', y: -0.2, x: 0 },
        annotations: [
          { xref: 'paper', yref: 'paper', axref: 'paper', ayref: 'paper', x: 0.975, y: 0.04, ax: 0.875, ay: 0.17, showarrow: true, arrowhead: 2, arrowsize: 1.4, arrowwidth: 4, arrowcolor: C.chi, text: '' },
          { xref: 'paper', yref: 'paper', x: 0.86, y: 0.17, xanchor: 'right', yanchor: 'bottom', showarrow: false, text: NARROW ? '' : '<b>Better</b>', font: { size: NARROW ? 13 : 17, color: C.chi } }],
      });
      Plotly.react('pareto-plot', T, L, CFG);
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
    const cnt = {};
    models.forEach(m => {
      if (m.chi) {
        const size = m.name.split(' ')[1], fp = m.name.includes('fp32');
        m.color = CHI[size]; m.symbol = fp ? 'circle-open' : 'circle'; m.dash = fp ? 'dash' : 'solid'; m.label = m.name.replace('chi0', chiLabel); m.order = -1;
      } else {
        const fi = Math.max(0, FAM.findIndex(f => f.m(m.name))); const f = FAM[fi]; m.fam = f.n; m.color = f.c;
        const i = cnt[f.n] = (cnt[f.n] ?? -1) + 1; m.symbol = SYMS[i % SYMS.length]; m.dash = DASH[i % DASH.length]; m.label = m.name === 'UMA-S nitro' ? 'UMA-S nitro (bf16)' : m.name; m.order = fi;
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
        xaxis2: axis('', Object.assign({ type: 'log', domain: [0, 1], anchor: 'y2', matches: 'x', showticklabels: false }, LOGX)),
        yaxis: axis(memlab, Object.assign({ type: 'log', domain: [0, 0.42], anchor: 'x' }, LOGX)),
        yaxis2: axis(ylab, Object.assign({ type: 'log', domain: [0.58, 1], anchor: 'x2' }, LOGX)),
        legend: NARROW ? { orientation: 'h', x: 0, y: -0.1, yanchor: 'top', font: { size: 10 }, tracegroupgap: 2 } : { x: 1.01, y: 1, xanchor: 'left', font: { size: 12 }, tracegroupgap: 2 },
        annotations: [
          { xref: 'paper', yref: 'paper', x: 0, y: 1.035, showarrow: false, xanchor: 'left', font: { size: 14 }, text: '<b>Speed</b> — ' + (sys === 'cu' ? 'Cu fcc crystal (periodic)' : 'Water droplet (non-periodic)') },
          { xref: 'paper', yref: 'paper', x: 0, y: 0.465, showarrow: false, xanchor: 'left', font: { size: 14 }, text: '<b>Memory</b>' }],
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

  // ------------------------------------------------------------------ Droplet visualisation
  (function droplet() {
    const cv = $('#drop'), ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    function resize() {
      dpr = window.devicePixelRatio || 1; const r = cv.getBoundingClientRect();
      W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr;
    }
    window.addEventListener('resize', resize); resize();
    // seeded RNG
    let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283185 * rnd());

    // whole droplet: points in unit ball
    const NB = 16000, ball = new Float32Array(NB * 3);
    for (let i = 0; i < NB; i++) {
      let x, y, z; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
      ball[3 * i] = x; ball[3 * i + 1] = y; ball[3 * i + 2] = z;
    }
    // patch of liquid water below a flat surface (z = 0 up), 6 x 6 x 2.6 nm
    const cell = Math.pow(1 / 33.4, 1 / 3), LX = 6, LZ = 2.6, atoms = [];
    function randOrient() { // rotation as 3 orthonormal vectors
      const a = [gauss(), gauss(), gauss()]; let n = Math.hypot(...a); a.forEach((_, i) => a[i] /= n);
      let b = [gauss(), gauss(), gauss()]; const d = b[0] * a[0] + b[1] * a[1] + b[2] * a[2]; b = b.map((v, i) => v - d * a[i]); n = Math.hypot(...b); b = b.map(v => v / n);
      return [a, b];
    }
    for (let ix = 0; ix < LX / cell; ix++) for (let iy = 0; iy < LX / cell; iy++) for (let iz = 0; iz < LZ / cell; iz++) {
      const z0 = -(iz + 0.5) * cell + (rnd() - 0.5) * 0.12; if (iz === 0 && rnd() < 0.22) continue; // rough surface
      const cx = (ix + 0.5) * cell - LX / 2 + (rnd() - 0.5) * 0.12, cy = (iy + 0.5) * cell - LX / 2 + (rnd() - 0.5) * 0.12;
      const [a, b] = randOrient(), th = 104.5 / 2 * Math.PI / 180, d = 0.0957;
      // bisector = a, in-plane perpendicular = b
      const h = s => [cx + d * (Math.cos(th) * a[0] + s * Math.sin(th) * b[0]), cy + d * (Math.cos(th) * a[1] + s * Math.sin(th) * b[1]), z0 + d * (Math.cos(th) * a[2] + s * Math.sin(th) * b[2])];
      const O = [cx, cy, z0], H1 = h(1), H2 = h(-1);
      atoms.push({ p: O, t: 0 }, { p: H1, t: 1, o: O }, { p: H2, t: 1, o: O });
    }

    const view = { yaw: 0.6, pitch: 0.35, mode: 0 };
    const MODES = [
      { scale: 0.46, cap: '1,000,000,000 atoms · 333 million H₂O · diameter ≈ 267 nm', bar: ['267 nm', 267] },
      { scale: 120, cap: 'A 1.8 nm slice through the surface: liquid water against vacuum', bar: ['1 nm', 1] },
      { scale: 300, cap: 'Individual H₂O molecules at the surface (a 0.9 nm slice)', bar: ['0.5 nm', 0.5] },
    ];
    let drag = null, spin = true;
    $('#drop-spin').addEventListener('change', e => { spin = e.target.checked; });
    seg('drop-zoom', v => {
      view.mode = +v; view.pitch = view.mode === 0 ? 0.35 : 0.12; view.yaw = view.mode === 0 ? 0.6 : 0.25;
      updateCaption();
    });
    function updateCaption() {
      const m = MODES[view.mode]; $('#drop-cap').textContent = m.cap;
      const px = (m.scale * (view.mode === 0 ? Math.min(W, H) / 2 : 1)) * m.bar[1];
      $('#drop-bar').innerHTML = '<i style="width:' + Math.round(px) + 'px"></i>' + m.bar[0];
    }
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointerup', () => { drag = null; });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      view.yaw += (e.clientX - drag.x) * 0.008; view.pitch += (e.clientY - drag.y) * 0.008;
      if (view.mode === 0) view.pitch = Math.max(-1.5, Math.min(1.5, view.pitch)); else { view.pitch = Math.max(-0.1, Math.min(0.6, view.pitch)); view.yaw = Math.max(-0.7, Math.min(0.7, view.yaw)); }
      drag = { x: e.clientX, y: e.clientY };
    });

    function project(x, y, z) {
      const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
      // patch modes: z is "up"; swap so surface normal points up on screen
      let X = x, Y = y, Z = z;
      if (view.mode > 0) { X = x; Y = z; Z = -y; }
      const x1 = X * cy + Z * sy, z1 = -X * sy + Z * cy;
      const y2 = Y * cp - z1 * sp, z2 = Y * sp + z1 * cp;
      return [x1, y2, z2];
    }
    let last = performance.now();
    function frame(t) {
      const dtm = Math.min(50, t - last); last = t;
      if (spin && !drag) { if (view.mode === 0) view.yaw += dtm * 0.00035; else view.yaw = 0.3 * Math.sin(t * 0.0005); }
      if (W === 0) resize();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const m = MODES[view.mode];
      if (view.mode === 0) {
        const R = Math.min(W, H) * 0.5 * m.scale * 1.9, cx = W / 2, cy = H / 2;
        // soft rim
        const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.03);
        g.addColorStop(0, 'rgba(60,110,180,0.15)'); g.addColorStop(0.92, 'rgba(80,140,220,0.22)'); g.addColorStop(1, 'rgba(120,180,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.03, 0, 6.2832); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < NB; i++) {
          const p = project(ball[3 * i], ball[3 * i + 1], ball[3 * i + 2]);
          const depth = (p[2] + 1) / 2; // 0 back .. 1 front
          const a = 0.08 + 0.5 * depth * depth;
          ctx.fillStyle = 'rgba(' + (110 + 90 * depth | 0) + ',' + (170 + 70 * depth | 0) + ',255,' + a.toFixed(3) + ')';
          ctx.fillRect(cx + p[0] * R, cy - p[1] * R, 1.6, 1.6);
        }
        ctx.globalCompositeOperation = 'source-over';
        // tiny "zoom" marker
        ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.stroke();
        $('#drop-bar').innerHTML = '<i style="width:' + Math.round(R * 2) + 'px"></i>267 nm';
      } else {
        const S = m.scale, cx = W / 2, cy = H * (view.mode === 1 ? 0.22 : 0.16);
        
        const list = [];
        for (let i = 0; i < atoms.length; i++) {
          const a = atoms[i];
          if (view.mode === 1 && Math.abs(a.p[1]) > 0.9) continue;
          if (view.mode === 2 && (Math.abs(a.p[0]) > 1.15 || Math.abs(a.p[1]) > 0.45 || a.p[2] < -1.2)) continue;
          const p = project(a.p[0], a.p[1], a.p[2]); list.push([p, a]);
        }
        list.sort((u, v) => u[0][2] - v[0][2]);
        const rO = (view.mode === 1 ? 0.1 : 0.07) * S, rH = (view.mode === 1 ? 0.055 : 0.04) * S;
        for (const [p, a] of list) {
          const sx = cx + p[0] * S, sy = cy - p[1] * S;
          const dep = Math.max(0, Math.min(1, (p[2] + 3) / 6));
          if (a.t === 1 && view.mode === 2) { // bond
            const q = project(a.o[0], a.o[1], a.o[2]); ctx.strokeStyle = 'rgba(220,220,230,.7)'; ctx.lineWidth = 0.012 * S;
            ctx.beginPath(); ctx.moveTo(cx + q[0] * S, cy - q[1] * S); ctx.lineTo(sx, sy); ctx.stroke();
          }
          const r = a.t === 0 ? rO : rH, b = 0.55 + 0.45 * dep;
          ctx.fillStyle = a.t === 0 ? 'rgb(' + (255 * b | 0) + ',' + (90 * b | 0) + ',' + (74 * b | 0) + ')' : 'rgb(' + (242 * b | 0) + ',' + (242 * b | 0) + ',' + (245 * b | 0) + ')';
          ctx.beginPath(); ctx.arc(sx, sy, Math.max(0.8, r), 0, 6.2832); ctx.fill();
        }
        // vacuum label
        ctx.fillStyle = 'rgba(200,215,235,.6)'; ctx.font = '12px Noto Sans, sans-serif'; ctx.fillText('vacuum', 14, 24);
      }
      requestAnimationFrame(frame);
    }
    const zq = new URLSearchParams(location.search).get('zoom');
    if (zq) { const b = $('#drop-zoom button[data-v="' + zq + '"]'); if (b) b.click(); }
    updateCaption();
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
    $('#den-drift').addEventListener('change', draw);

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
      const set = setSeg(), view = viewSeg(), hide = $('#den-drift').checked, T = [], stats = [];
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
