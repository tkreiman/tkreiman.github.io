(function () {
  'use strict';

  const DATA_URL = './mlip_speed_sweep.json';

  // Family -> categorical hue (fixed order). Variants within a family are
  // distinguished by marker symbol + line dash, so colour is never the only cue.
  const FAMILIES = [
    { name: 'SO3LR',    color: '#2a78d6', match: m => m.startsWith('SO3LR') },
    { name: 'UMA',      color: '#eb6834', match: m => m.startsWith('UMA') },
    { name: 'MACE',     color: '#1baf7a', match: m => m.startsWith('MACE') },
    { name: 'SevenNet', color: '#eda100', match: m => m.startsWith('SevenNet') },
    { name: 'DPA4',     color: '#e87ba4', match: m => m.startsWith('DPA4') },
    { name: 'PET-OMol', color: '#008300', match: m => m.startsWith('PET-OMol') },
    { name: 'OrbMol',   color: '#6250d6', match: m => m.startsWith('OrbMol') },
    { name: 'Other',    color: '#e34948', match: () => true },
  ];
  const SYMBOLS = ['circle', 'square', 'diamond', 'triangle-up', 'triangle-down', 'x', 'star', 'cross'];
  const DASHES = ['solid', 'dash', 'dot', 'dashdot', 'longdash', 'longdashdot', 'solid', 'dash'];
  const SVG_DASH = { solid: '', dash: '5,3', dot: '1.5,2.5', dashdot: '5,2,1.5,2', longdash: '8,3', longdashdot: '8,2,1.5,2' };

  const METRICS = {
    ms_per_step:      { label: 'Time per step (ms)', short: 'ms/step' },
    us_per_atom_step: { label: 'Time per atom-step (µs)', short: 'µs/atom-step' },
    atom_steps_per_s: { label: 'Throughput (atom-steps / s)', short: 'atom-steps/s' },
    ns_per_day:       { label: 'Simulated time (ns / day)', short: 'ns/day' },
  };

  const SYSTEMS = ['cu', 'water'];
  const SYSTEM_TITLES = { cu: 'Cu fcc crystal (periodic)', water: 'Water droplet (non-periodic)' };

  const state = {
    metric: 'ns_per_day',
    yscale: 'log',
    dt_fs: 1,
    visible: new Set(),
  };

  let models = [];        // [{name, family, color, symbol, dash, series: {cu:[], water:[]}}]
  let traceModel = [];    // trace index -> model name
  const plotEl = document.getElementById('plot');

  fetch(DATA_URL)
    .then(r => r.json())
    .then(init)
    .catch(err => {
      plotEl.innerHTML = '<p style="padding:2rem;color:#b00">Could not load data: ' + err + '</p>';
    });

  function init(data) {
    buildModels(data.rows);
    models.forEach(m => state.visible.add(m.name));
    buildLegend();
    buildNotes(data);
    wireControls();
    draw();
  }

  function buildModels(rows) {
    const byName = new Map();
    rows.forEach(r => {
      if (!byName.has(r.model)) byName.set(r.model, { name: r.model, series: { cu: [], water: [] } });
      const s = byName.get(r.model).series[r.system];
      if (s) s.push(r);
    });
    const list = [...byName.values()];
    list.forEach(m => {
      SYSTEMS.forEach(sys => m.series[sys].sort((a, b) => a.n_atoms - b.n_atoms));
      const fi = FAMILIES.findIndex(f => f.match(m.name));
      m.familyIndex = fi;
      m.family = FAMILIES[fi].name;
      m.color = FAMILIES[fi].color;
    });
    list.sort((a, b) => a.familyIndex - b.familyIndex || a.name.localeCompare(b.name, undefined, { numeric: true }));
    const counters = {};
    list.forEach(m => {
      const k = counters[m.family] = (counters[m.family] ?? -1) + 1;
      m.symbol = SYMBOLS[k % SYMBOLS.length];
      m.dash = DASHES[k % DASHES.length];
    });
    models = list;
  }

  // ---------- legend / selector ----------
  function swatchSVG(m) {
    const dash = SVG_DASH[m.dash] || '';
    const c = m.color, cx = 15, cy = 7, r = 4;
    let shape;
    switch (m.symbol) {
      case 'square': shape = `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="${c}"/>`; break;
      case 'diamond': shape = `<polygon points="${cx},${cy - r - 1} ${cx + r + 1},${cy} ${cx},${cy + r + 1} ${cx - r - 1},${cy}" fill="${c}"/>`; break;
      case 'triangle-up': shape = `<polygon points="${cx},${cy - r - 1} ${cx + r + 1},${cy + r} ${cx - r - 1},${cy + r}" fill="${c}"/>`; break;
      case 'triangle-down': shape = `<polygon points="${cx},${cy + r + 1} ${cx + r + 1},${cy - r} ${cx - r - 1},${cy - r}" fill="${c}"/>`; break;
      case 'x': shape = `<path d="M${cx - r},${cy - r}L${cx + r},${cy + r}M${cx + r},${cy - r}L${cx - r},${cy + r}" stroke="${c}" stroke-width="2.5"/>`; break;
      case 'cross': shape = `<path d="M${cx - r - 1},${cy}H${cx + r + 1}M${cx},${cy - r - 1}V${cy + r + 1}" stroke="${c}" stroke-width="2.5"/>`; break;
      case 'star': shape = `<polygon points="${starPoints(cx, cy, r + 1.5, (r + 1.5) * 0.45)}" fill="${c}"/>`; break;
      default: shape = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>`;
    }
    return `<svg width="30" height="14" viewBox="0 0 30 14" aria-hidden="true">
      <line x1="1" y1="${cy}" x2="29" y2="${cy}" stroke="${c}" stroke-width="2" stroke-dasharray="${dash}"/>
      ${shape}</svg>`;
  }
  function starPoints(cx, cy, R, r) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r : R;
      pts.push((cx + rad * Math.cos(a)).toFixed(2) + ',' + (cy + rad * Math.sin(a)).toFixed(2));
    }
    return pts.join(' ');
  }

  function buildLegend() {
    const root = document.getElementById('legend');
    root.innerHTML = '';
    const fams = [...new Set(models.map(m => m.family))];
    fams.forEach(fam => {
      const group = document.createElement('div');
      group.className = 'family';
      const head = document.createElement('label');
      head.className = 'family-name';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.family = fam;
      head.appendChild(cb);
      head.appendChild(document.createTextNode(fam));
      cb.addEventListener('change', () => {
        models.filter(m => m.family === fam).forEach(m => cb.checked ? state.visible.add(m.name) : state.visible.delete(m.name));
        syncLegend(); draw();
      });
      group.appendChild(head);

      models.filter(m => m.family === fam).forEach(m => {
        const item = document.createElement('div');
        item.className = 'item';
        item.dataset.model = m.name;
        item.setAttribute('role', 'checkbox');
        item.tabIndex = 0;
        item.title = 'Click to show/hide · hover to highlight';
        item.innerHTML = swatchSVG(m) + '<span>' + m.name + '</span>';
        const toggle = () => {
          state.visible.has(m.name) ? state.visible.delete(m.name) : state.visible.add(m.name);
          syncLegend(); draw();
        };
        item.addEventListener('click', toggle);
        item.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
        item.addEventListener('mouseenter', () => highlight(m.name));
        item.addEventListener('mouseleave', () => highlight(null));
        group.appendChild(item);
      });
      root.appendChild(group);
    });
    syncLegend();
  }

  function syncLegend() {
    document.querySelectorAll('#legend .item').forEach(el => {
      const on = state.visible.has(el.dataset.model);
      el.classList.toggle('off', !on);
      el.setAttribute('aria-checked', on);
    });
    document.querySelectorAll('#legend input[data-family]').forEach(cb => {
      const ms = models.filter(m => m.family === cb.dataset.family);
      const n = ms.filter(m => state.visible.has(m.name)).length;
      cb.checked = n === ms.length;
      cb.indeterminate = n > 0 && n < ms.length;
    });
  }

  function highlight(name) {
    if (!plotEl.data) return;
    const op = traceModel.map(t => (name === null || t === name) ? 1 : 0.1);
    const w = traceModel.map(t => (name !== null && t === name) ? 3.5 : 2);
    Plotly.restyle(plotEl, { opacity: op, 'line.width': w });
  }

  // ---------- notes ----------
  function buildNotes(data) {
    const ul = document.getElementById('notes-list');
    const items = [
      '<b>Hardware:</b> ' + data.hardware.replace(/,\s*pdx$/, '') + '.',
      '<b>Measurement:</b> ' + data.measurement + '.',
      '<b>Forces:</b> ' + data.forces + '.',
      ...data.caveats.map(c => c + '.'),
      'MACE-OMOL XL produces unphysical forces on Cu; its Cu timings are shown for speed reference only.',
    ];
    ul.innerHTML = items.map(s => '<li>' + s.replace(/\.\.$/, '.') + '</li>').join('');
  }

  // ---------- controls ----------
  function wireControls() {
    document.querySelectorAll('#metric-seg button').forEach(b => b.addEventListener('click', () => {
      state.metric = b.dataset.metric;
      document.getElementById('dt-group').hidden = state.metric !== 'ns_per_day';
      document.querySelectorAll('#metric-seg button').forEach(x => x.classList.toggle('active', x === b));
      draw();
    }));
    document.querySelectorAll('#yscale-seg button').forEach(b => b.addEventListener('click', () => {
      state.yscale = b.dataset.scale;
      document.querySelectorAll('#yscale-seg button').forEach(x => x.classList.toggle('active', x === b));
      draw(true);
    }));
    document.getElementById('sel-all').addEventListener('click', () => {
      models.forEach(m => state.visible.add(m.name)); syncLegend(); draw();
    });
    document.getElementById('sel-none').addEventListener('click', () => {
      state.visible.clear(); syncLegend(); draw();
    });
    const dtInput = document.getElementById('dt-input');
    dtInput.addEventListener('input', () => {
      const v = parseFloat(dtInput.value);
      if (v > 0) { state.dt_fs = v; draw(state.metric === 'ns_per_day'); }
    });
    document.getElementById('reset-zoom').addEventListener('click', () => draw(true));
  }

  // ns/day = steps per day * timestep; ms_per_step -> 86.4e6 / ms steps/day, fs -> ns is 1e-6
  const nsPerDay = p => 86.4 * state.dt_fs / p.ms_per_step;
  const metricValue = (p, key) => key === 'ns_per_day' ? nsPerDay(p) : p[key];

  // ---------- plotting ----------
  function fmt(v, digits = 3) {
    if (v === undefined || v === null) return '–';
    if (Math.abs(v) >= 1e4) return v.toLocaleString('en-US', { maximumFractionDigits: 0 });
    return Number(v.toPrecision(digits)).toString();
  }
  function shortImpl(s) {
    if (!s) return '';
    s = s.replace(/;?\s*resolved inference_settings=\{.*\}$/, '');
    if (s.length > 110) s = s.slice(0, 107) + '…';
    // wrap ~60 chars
    return s.replace(/(.{1,60})(\s|$)/g, '$1<br>').replace(/<br>$/, '');
  }

  // Panel geometry (paper coords)
  const GAP_X = 0.07, GAP_Y = 0.12;
  const COL = [[0, 0.5 - GAP_X / 2], [0.5 + GAP_X / 2, 1]];
  const ROW = [[0.5 + GAP_Y / 2, 1], [0, 0.5 - GAP_Y / 2]]; // top, bottom
  // axis ids: panel (row, col) -> index 1..4
  const AX = (row, col) => row * 2 + col + 1;
  const axName = (p, i) => (i === 1 ? p : p + i);

  let revision = 0;

  function draw(resetZoom) {
    if (resetZoom) revision++;
    const traces = [];
    traceModel = [];

    models.forEach(m => {
      const vis = state.visible.has(m.name);
      [0, 1].forEach(row => {
        SYSTEMS.forEach((sys, col) => {
          const pts = m.series[sys];
          if (!pts.length) return;
          const key = row === 0 ? state.metric : 'peak_gpu_gb';
          const i = AX(row, col);
          traces.push({
            type: 'scatter',
            mode: 'lines+markers',
            name: m.name,
            legendgroup: m.name,
            showlegend: false,
            visible: vis,
            xaxis: axName('x', i),
            yaxis: axName('y', i),
            x: pts.map(p => p.n_atoms),
            y: pts.map(p => metricValue(p, key)),
            customdata: pts.map(p => [p.ms_per_step, p.us_per_atom_step, p.atom_steps_per_s, p.peak_gpu_gb, shortImpl(p.implementation), nsPerDay(p)]),
            line: { color: m.color, width: 2, dash: m.dash },
            marker: { color: m.color, size: 8, symbol: m.symbol, line: { color: '#fcfcfb', width: 1 } },
            hovertemplate:
              '<b>' + m.name + '</b> · ' + (sys === 'cu' ? 'Cu' : 'Water') + '<br>' +
              'atoms: %{x:,}<br>' +
              'ms/step: %{customdata[0]:.4g}<br>' +
              'µs/atom-step: %{customdata[1]:.4g}<br>' +
              'atom-steps/s: %{customdata[2]:,.0f}<br>' +
              'ns/day @ ' + state.dt_fs + ' fs: %{customdata[5]:.4g}<br>' +
              'peak GPU mem: %{customdata[3]:.3g} GB<br>' +
              '<span style="font-size:10px;color:#52514e">%{customdata[4]}</span><extra></extra>',
          });
          traceModel.push(m.name);
        });
      });
    });

    const axisCommon = {
      showline: true, linecolor: '#c9c8c3', mirror: false,
      gridcolor: '#ecebe7', zeroline: false,
      ticks: 'outside', tickcolor: '#c9c8c3', ticklen: 4,
      tickfont: { size: 11, color: '#52514e' },
    };

    const layout = {
      uirevision: revision,
      paper_bgcolor: '#ffffff',
      plot_bgcolor: '#fcfcfb',
      font: { family: 'Noto Sans, sans-serif', color: '#0b0b0b' },
      margin: { l: 70, r: 20, t: 40, b: 60 },
      hovermode: 'closest',
      hoverlabel: { bgcolor: '#ffffff', bordercolor: '#c9c8c3', font: { size: 12, color: '#0b0b0b' }, align: 'left' },
      dragmode: 'zoom',
      showlegend: false,
      annotations: [],
    };

    [0, 1].forEach(row => {
      [0, 1].forEach(col => {
        const i = AX(row, col);
        const sys = SYSTEMS[col];
        layout[axName('xaxis', i)] = Object.assign({}, axisCommon, {
          domain: COL[col],
          anchor: axName('y', i),
          type: 'log',
          tickformat: '~s',
          title: { text: 'Number of atoms', font: { size: 12, color: '#52514e' } },
          matches: i === 1 ? undefined : 'x',
        });
        layout[axName('yaxis', i)] = Object.assign({}, axisCommon, {
          domain: ROW[row],
          anchor: axName('x', i),
          type: state.yscale,
          tickformat: state.yscale === 'log' ? '~s' : undefined,
          exponentformat: 'SI',
          title: { text: col === 0 ? (row === 0 ? METRICS[state.metric].label + (state.metric === 'ns_per_day' ? ', dt = ' + state.dt_fs + ' fs' : '') : 'Peak GPU memory (GB)') : '', font: { size: 12, color: '#52514e' } },
          // share y within a row so Cu vs water compare directly
          matches: col === 1 ? axName('y', AX(row, 0)) : undefined,
        });
        layout.annotations.push({
          text: '<b>' + SYSTEM_TITLES[sys] + '</b> — ' + (row === 0 ? (METRICS[state.metric].short + (state.metric === 'ns_per_day' ? ' (dt = ' + state.dt_fs + ' fs)' : '')) : 'peak memory'),
          xref: 'paper', yref: 'paper',
          x: (COL[col][0] + COL[col][1]) / 2, y: ROW[row][1],
          xanchor: 'center', yanchor: 'bottom', yshift: 6,
          showarrow: false, font: { size: 14, color: '#0b0b0b' },
        });
      });
    });

    Plotly.react(plotEl, traces, layout, {
      responsive: true,
      displaylogo: false,
      scrollZoom: false,
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'],
      toImageButtonOptions: { format: 'png', filename: 'mlip_speed', scale: 2 },
    });
  }
})();
