// Animated street scene for the thesis page.
// A woman wearing a VR headset cycles along a four-lane Indian city road while mixed traffic passes.
// The controls switch between the 8 treatments of the experiment:
// road layout (no lane / bicycle lane) x traffic volume (2,000 / 4,000 veh/h) x traffic speed (40 / 80 km/h).
// Everything is drawn facing right, then mirrored so traffic keeps to the left, as in India.
(function () {
  'use strict';
  var svg = document.getElementById('street-scene');
  if (!svg) return;

  var NS = 'http://www.w3.org/2000/svg';
  var W = 1200;
  var PX = 95;           // pixels per metre at the cyclist's distance from the viewer
  var SLOW = 0.45;       // slow motion so passing traffic is easy to follow
  var VC = 5.1;          // cyclist speed, m/s (about 18 km/h)
  var R_WHEEL = 32;      // bicycle wheel radius in px
  var CYC_X = 400;       // rear-wheel contact point (before mirroring)
  var LANE_PX = 26;      // drawn depth of the 2 m bicycle lane

  var state = { lane: 1, volume: 1, speed: 0 };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var playing = !reduceMotion;
  var visible = true;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function seeded(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function pick(arr, r) { return arr[Math.floor(r() * arr.length)]; }
  function mod(a, n) { return ((a % n) + n) % n; }

  // ---------- Shared drawings: gradients and vehicles (units: decimetres, facing right) ----------
  var arch = function (cx, r, y) { return 'M' + (cx - r) + ' ' + y + ' A' + r + ' ' + r + ' 0 0 1 ' + (cx + r) + ' ' + y + 'Z'; };
  var wheel = function (cx, cy, r) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#1b1b1b"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.57).toFixed(2) + '" fill="#a9b0b5"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.18).toFixed(2) + '" fill="#6b7277"/>';
  };
  var busPillars = '';
  for (var bp = 12.8; bp < 100; bp += 9.8) busPillars += 'M' + bp.toFixed(1) + ' -28v10';

  var defs =
    '<defs>' +
    '<linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93bfdc"/><stop offset=".72" stop-color="#d5e5ec"/><stop offset="1" stop-color="#edf1ea"/></linearGradient>' +
    '<radialGradient id="sc-sun"><stop offset="0" stop-color="#fffbe8"/><stop offset=".3" stop-color="#fff4cc" stop-opacity=".9"/><stop offset="1" stop-color="#fff4cc" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="sc-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8f0f2" stop-opacity="0"/><stop offset="1" stop-color="#e8f0f2" stop-opacity=".6"/></linearGradient>' +
    '<linearGradient id="sc-asphalt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c6368"/><stop offset="1" stop-color="#3c4247"/></linearGradient>' +

    // Hatchback, 3.8 m
    '<g id="v-car">' +
    '<ellipse cx="19" cy="0" rx="20" ry="1.1" fill="rgba(0,0,0,.25)"/>' +
    '<path fill="currentColor" d="M0.6 -3.4 L0.8 -8.4 Q1.1 -12.4 4.1 -13.6 L19.4 -14.2 Q22.4 -14 26.2 -10.3 L33.2 -8.9 Q36.9 -8.2 37.5 -5.6 L37.6 -3.4 Q37.5 -2.3 36.3 -2.3 L1.7 -2.3 Q0.6 -2.3 0.6 -3.4Z"/>' +
    '<path fill="rgba(0,0,0,.2)" d="M0.65 -4.6 L37.55 -4.6 L37.6 -3.4 Q37.5 -2.3 36.3 -2.3 L1.7 -2.3 Q0.6 -2.3 0.6 -3.4Z"/>' +
    '<path d="M4.5 -13.4 L19.2 -13.95" stroke="rgba(255,255,255,.45)" stroke-width=".35" fill="none"/>' +
    '<path d="M1 -8.3 L33 -8.8" stroke="rgba(0,0,0,.18)" stroke-width=".3" fill="none"/>' +
    '<path fill="#27343e" d="M2.3 -8.8 Q2.7 -11.8 4.9 -12.6 L19.1 -13.05 Q21.5 -12.9 24.5 -9.7Z"/>' +
    '<path fill="rgba(255,255,255,.16)" d="M15 -12.95 L18.6 -13.02 L16.2 -9.4 L14.6 -9.35Z"/>' +
    '<path d="M13 -13 L13 -8.9" stroke="currentColor" stroke-width=".9"/>' +
    '<path d="M13 -8.9 L13.2 -3 M24.5 -9.7 L24.7 -3.4" stroke="rgba(0,0,0,.28)" stroke-width=".22" fill="none"/>' +
    '<rect x="15.2" y="-7.7" width="1.7" height=".45" rx=".2" fill="rgba(0,0,0,.4)"/><rect x="4.6" y="-7.6" width="1.7" height=".45" rx=".2" fill="rgba(0,0,0,.4)"/>' +
    '<path d="M35.6 -8 Q37.2 -7.6 37.45 -6.1 L35.3 -6.3Z" fill="#fff6cf"/>' +
    '<rect x=".7" y="-8.3" width="1" height="2.4" rx=".3" fill="#c0262c"/>' +
    '<path d="M24.2 -10.2 L25.4 -10.6 L25.6 -9.6 L24.4 -9.5Z" fill="#222"/>' +
    '<path fill="#141414" d="' + arch(7.4, 3.8, -2.3) + arch(30.6, 3.8, -2.3) + '"/>' +
    wheel(7.4, -3.1, 3.05) + wheel(30.6, -3.1, 3.05) +
    '</g>' +

    // Sedan, 4.4 m
    '<g id="v-sedan">' +
    '<ellipse cx="22" cy="0" rx="23" ry="1.1" fill="rgba(0,0,0,.25)"/>' +
    '<path fill="currentColor" d="M0.6 -3.4 L0.6 -7.4 Q0.8 -8.5 2.2 -8.7 L8.6 -9 Q11.4 -12.9 14.6 -13.7 L25.6 -13.9 Q28.2 -13.5 31.8 -9.7 L40.4 -8.7 Q43.4 -8.1 43.8 -5.6 L43.8 -3.4 Q43.7 -2.3 42.6 -2.3 L1.7 -2.3 Q0.6 -2.3 0.6 -3.4Z"/>' +
    '<path fill="rgba(0,0,0,.2)" d="M0.62 -4.6 L43.8 -4.6 L43.8 -3.4 Q43.7 -2.3 42.6 -2.3 L1.7 -2.3 Q0.6 -2.3 0.6 -3.4Z"/>' +
    '<path d="M14.8 -13.5 L25.4 -13.7" stroke="rgba(255,255,255,.45)" stroke-width=".35" fill="none"/>' +
    '<path fill="#27343e" d="M9.9 -9.05 Q12.3 -12.4 14.9 -13 L25.3 -13.1 Q27.6 -12.8 30.2 -9.75Z"/>' +
    '<path fill="rgba(255,255,255,.15)" d="M21.6 -13.05 L24.6 -13.08 L22.4 -9.6 L21 -9.55Z"/>' +
    '<path d="M20.2 -13.1 L20.2 -9.3" stroke="currentColor" stroke-width=".9"/>' +
    '<path d="M20.2 -9.3 L20.4 -3 M30.2 -9.75 L30.5 -3.4" stroke="rgba(0,0,0,.28)" stroke-width=".22" fill="none"/>' +
    '<rect x="22.2" y="-7.8" width="1.7" height=".45" rx=".2" fill="rgba(0,0,0,.4)"/><rect x="12.4" y="-7.8" width="1.7" height=".45" rx=".2" fill="rgba(0,0,0,.4)"/>' +
    '<path d="M41.8 -8.2 Q43.4 -7.8 43.7 -6.3 L41.5 -6.4Z" fill="#fff6cf"/>' +
    '<rect x=".65" y="-8.1" width="1" height="2.2" rx=".3" fill="#c0262c"/>' +
    '<path d="M30.4 -10.2 L31.6 -10.6 L31.8 -9.6 L30.6 -9.5Z" fill="#222"/>' +
    '<path fill="#141414" d="' + arch(8.8, 3.8, -2.3) + arch(36.2, 3.8, -2.3) + '"/>' +
    wheel(8.8, -3.1, 3.05) + wheel(36.2, -3.1, 3.05) +
    '</g>' +

    // Auto-rickshaw, 2.7 m
    '<g id="v-auto">' +
    '<ellipse cx="13.5" cy="0" rx="14" ry=".9" fill="rgba(0,0,0,.25)"/>' +
    '<path fill="#f0c419" d="M0.4 -9.6 L0.4 -14.8 Q0.8 -17.6 4.2 -17.8 L18.6 -17.8 Q21.6 -17.6 22.3 -15 L23.6 -9.6Z"/>' +
    '<path fill="#25292b" d="M5.4 -10 L5.4 -14.8 L18.7 -14.8 Q20.3 -14.6 21 -12.8 L21.8 -10Z"/>' +
    '<circle cx="18.4" cy="-13.5" r="1.1" fill="#5a3d2b"/><path d="M17.9 -12.4 L17.2 -10.2" stroke="#c9b98b" stroke-width="1.8" stroke-linecap="round"/>' +
    '<circle cx="9.4" cy="-13.2" r="1.1" fill="#3c2c22"/><path d="M9.4 -12.1 L9.4 -10.2" stroke="#7d4a8a" stroke-width="1.9" stroke-linecap="round"/>' +
    '<rect x=".4" y="-15.4" width="22.1" height=".55" fill="#1d1d1d"/>' +
    '<path fill="#1f7a48" d="M0.3 -2.6 L0.3 -9.9 L20.3 -9.9 Q24.7 -9.6 26.7 -5.6 L26.9 -3.3 Q26.8 -2.5 25.8 -2.5Z"/>' +
    '<path fill="#f0c419" d="M0.3 -7.3 L22.3 -7.3 L22.9 -6.5 L0.3 -6.5Z"/>' +
    '<path d="M22.3 -15 L23.6 -9.9" stroke="#2b2b2b" stroke-width=".45"/>' +
    '<circle cx="26.1" cy="-7.4" r=".75" fill="#fff6cf"/>' +
    '<rect x=".3" y="-5.6" width=".8" height="1.4" fill="#c0262c"/>' +
    '<path fill="#141414" d="' + arch(4.6, 2.7, -2.5) + arch(23.2, 2.7, -2.5) + '"/>' +
    wheel(4.6, -2.2, 2.2) + wheel(23.2, -2.2, 2.2) +
    '</g>' +

    // City bus, 11 m
    '<g id="v-bus">' +
    '<ellipse cx="55" cy="0" rx="56" ry="1.3" fill="rgba(0,0,0,.25)"/>' +
    '<path fill="currentColor" d="M0.6 -4 L0.6 -29.4 Q0.6 -31.4 2.6 -31.4 L105.6 -31.4 Q109.2 -31.2 109.6 -27 L109.8 -4 Q109.8 -2.6 108.4 -2.6 L2 -2.6 Q0.6 -2.6 0.6 -4Z"/>' +
    '<rect x=".6" y="-9" width="109.2" height="6.4" fill="rgba(0,0,0,.18)"/>' +
    '<rect x=".6" y="-13.2" width="109.2" height="1.6" fill="rgba(255,255,255,.8)"/>' +
    '<rect x="3" y="-28" width="98" height="10" rx=".8" fill="#26323b"/>' +
    '<path d="' + busPillars + '" stroke="currentColor" stroke-width=".9"/>' +
    '<path d="M5 -27.5 L10 -27.5 L6 -18.5 L3.5 -18.5Z M53 -27.5 L57 -27.5 L54 -18.5 L51.5 -18.5Z" fill="rgba(255,255,255,.1)"/>' +
    '<path d="M103 -29.8 L108.6 -29.8 Q109.4 -29 109.4 -26 L109.4 -17 L103 -17Z" fill="#26323b"/>' +
    '<rect x="103.4" y="-31" width="5.8" height="1.8" fill="#111"/><rect x="104" y="-30.6" width="4" height=".9" fill="#f39c12"/>' +
    '<rect x="94" y="-17.5" width="7" height="14.5" fill="#26323b"/><rect x="44" y="-17.5" width="7" height="14.5" fill="#26323b"/>' +
    '<path d="M97.5 -17.5v14.5 M47.5 -17.5v14.5" stroke="rgba(255,255,255,.25)" stroke-width=".3"/>' +
    '<rect x="108.3" y="-8.5" width="1.4" height="2" fill="#fff6cf"/><rect x=".6" y="-10" width="1" height="3" fill="#c0262c"/>' +
    '<path fill="#141414" d="' + arch(20, 5.6, -2.6) + arch(88, 5.6, -2.6) + '"/>' +
    wheel(20, -4.8, 4.8) + wheel(88, -4.8, 4.8) +
    '</g>' +

    // Goods truck, 7.2 m
    '<g id="v-truck">' +
    '<ellipse cx="36" cy="0" rx="37" ry="1.2" fill="rgba(0,0,0,.25)"/>' +
    '<path fill="currentColor" d="M0.6 -6 L0.6 -28 Q0.6 -29 1.6 -29 L50 -29 L50 -6Z"/>' +
    '<rect x=".6" y="-29" width="49.4" height="1.6" fill="rgba(0,0,0,.25)"/>' +
    '<path d="M8 -27.4v21 M16 -27.4v21 M24 -27.4v21 M32 -27.4v21 M40 -27.4v21" stroke="rgba(0,0,0,.15)" stroke-width=".4"/>' +
    '<rect x=".6" y="-12" width="49.4" height="2" fill="#f2c230"/>' +
    '<rect x="0" y="-7.5" width="71" height="2.5" fill="#2a2a2a"/>' +
    '<path fill="#e59b34" d="M51 -6 L51 -22.5 Q51 -24.5 53 -24.5 L64 -24.5 Q66 -24.4 67.4 -21 L70.6 -14 L71.2 -6Z"/>' +
    '<path fill="#26323b" d="M60 -23 L64 -23 Q65.3 -22.9 66.4 -20.4 L68.6 -15 L60 -15Z"/>' +
    '<path d="M58.6 -23.5 L58.6 -7" stroke="rgba(0,0,0,.25)" stroke-width=".3"/>' +
    '<rect x="69" y="-8" width="2.5" height="2.4" fill="#9a9a9a"/><circle cx="70.2" cy="-11" r=".8" fill="#fff6cf"/>' +
    wheel(11, -4.2, 4.2) + wheel(20, -4.2, 4.2) + wheel(61, -4.2, 4.2) +
    '</g>' +

    // Two-wheeler with rider, 2 m
    '<g id="v-bike">' +
    '<ellipse cx="10" cy="0" rx="10.5" ry=".8" fill="rgba(0,0,0,.25)"/>' +
    wheel(3.2, -3, 3) + wheel(16.6, -3, 3) +
    '<path fill="currentColor" d="M2 -5.6 Q4 -7.4 8.4 -8.2 L13.6 -8.4 Q15 -8.2 15.6 -7 L13 -5.4 L7 -5.2Z"/>' +
    '<path fill="#1e1e1e" d="M3.4 -7.2 Q5 -8.6 9.4 -8.9 L9.6 -8.2 Q6 -7.8 3.8 -6.6Z"/>' +
    '<rect x="7.4" y="-6" width="4.6" height="2.8" rx=".6" fill="#55595c"/>' +
    '<path d="M4 -3.8 L10.4 -4.2" stroke="#a6a9ab" stroke-width=".8" stroke-linecap="round"/>' +
    '<path d="M14.8 -9.2 L16.6 -3" stroke="#6b6f72" stroke-width=".7"/>' +
    '<path d="M14.2 -10.2 L15.6 -9.4" stroke="#1e1e1e" stroke-width=".7" stroke-linecap="round"/>' +
    '<circle cx="15.9" cy="-8.9" r=".7" fill="#fff6cf"/>' +
    '<path d="M7.6 -9.4 L11.6 -8.6 L11.2 -5" stroke="#2b3142" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<path d="M7.4 -9.6 L9.6 -15" stroke="#d9d4c7" stroke-width="2.8" stroke-linecap="round"/>' +
    '<path d="M9.8 -14.2 L12.6 -11.4 L14.4 -10.2" stroke="#d9d4c7" stroke-width="1" fill="none" stroke-linecap="round"/>' +
    '<circle cx="10.3" cy="-16.6" r="1.6" fill="#1e1e1e"/><path d="M11.3 -17.3 L11.9 -16" stroke="#7d8c98" stroke-width=".6"/>' +
    '</g>' +

    // Painted bicycle symbol for the bicycle lane
    '<g id="lane-symbol" fill="none" stroke="#f4f4ef" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="0" cy="0" r="11"/><circle cx="40" cy="0" r="11"/><path d="M0 0 L14 -18 L32 -18 L40 0 M14 -18 L20 0 L32 -18 M12 -24 L18 -24 M30 -24 L34 -18"/>' +
    '</g>' +
    '</defs>';
  svg.insertAdjacentHTML('afterbegin', defs);

  // Mirror the drawing so the cyclist rides on the left of the road, as in India.
  var world = el('g', { transform: 'translate(' + W + ' 0) scale(-1 1)' }, svg);

  // ---------- Scenery helpers ----------
  function makeTile(parent, width, factor, build) {
    var g = el('g', null, parent);
    var a = el('g', null, g);
    build(a, width);
    var b = a.cloneNode(true);
    b.setAttribute('transform', 'translate(' + width + ' 0)');
    g.appendChild(b);
    return { g: g, width: width, f: factor };
  }
  function tree(g, x, base, s, r) {
    var greens = ['#5f8b4a', '#4f7a3e', '#6c9856', '#577f45'];
    el('rect', { x: x - 2.6 * s, y: base - 36 * s, width: 5.2 * s, height: 36 * s, fill: '#6b5a49' }, g);
    var blobs = [[0, -54, 26], [-19, -43, 20], [19, -44, 21], [-7, -70, 18], [12, -64, 17]];
    blobs.forEach(function (bl) {
      el('circle', { cx: x + bl[0] * s, cy: base + bl[1] * s, r: bl[2] * s, fill: pick(greens, r) }, g);
    });
    el('circle', { cx: x + 8 * s, cy: base - 66 * s, r: 9 * s, fill: 'rgba(255,255,255,.12)' }, g);
  }
  function lamp(g, x, base) {
    el('rect', { x: x - 1.6, y: base - 118, width: 3.2, height: 118, fill: '#6f777c' }, g);
    el('path', { d: 'M' + x + ' ' + (base - 116) + ' q1 -7 16 -7', stroke: '#6f777c', 'stroke-width': 2.4, fill: 'none' }, g);
    el('rect', { x: x + 12, y: base - 126, width: 11, height: 4, rx: 2, fill: '#4b5256' }, g);
  }

  var tiles = [];
  var rnd = seeded(7);

  // Sky, sun and clouds
  el('rect', { x: -10, y: 0, width: W + 20, height: 230, fill: 'url(#sc-sky)' }, world);
  el('circle', { cx: 960, cy: 74, r: 70, fill: 'url(#sc-sun)' }, world);
  tiles.push(makeTile(world, 2400, 0.03, function (g, w) {
    for (var i = 0; i < 5; i++) {
      var cx = 120 + i * (w / 5) + rnd() * 200, cy = 34 + rnd() * 70, s = 0.7 + rnd() * 0.7;
      var c = el('g', { fill: '#ffffff', opacity: 0.75 }, g);
      el('ellipse', { cx: cx, cy: cy, rx: 46 * s, ry: 12 * s }, c);
      el('ellipse', { cx: cx - 16 * s, cy: cy - 8 * s, rx: 22 * s, ry: 14 * s }, c);
      el('ellipse', { cx: cx + 14 * s, cy: cy - 10 * s, rx: 26 * s, ry: 17 * s }, c);
    }
  }));

  // Distant skyline
  tiles.push(makeTile(world, 1800, 0.1, function (g, w) {
    var x = 0;
    while (x < w) {
      var bw = Math.min(50 + rnd() * 90, w - x), bh = 50 + rnd() * 115;
      el('rect', { x: x, y: 204 - bh, width: bw, height: bh, fill: rnd() < 0.5 ? '#b2c2cc' : '#bdcad3' }, g);
      if (rnd() < 0.25) el('rect', { x: x + bw / 2, y: 204 - bh - 18, width: 2, height: 18, fill: '#b2c2cc' }, g);
      x += bw + rnd() * 18;
    }
  }));
  el('rect', { x: -10, y: 90, width: W + 20, height: 120, fill: 'url(#sc-haze)' }, world);

  // Street-front buildings with shops and rooftop water tanks
  tiles.push(makeTile(world, 1600, 0.22, function (g, w) {
    var walls = ['#e6d6b3', '#d8c2a3', '#c7d4cd', '#e2c6b4', '#d2d7de', '#eee3cd', '#cbb99f', '#dcc9d6'];
    var shops = ['#b8392f', '#2f78b4', '#d4892a', '#1e8a74', '#6a4c93'];
    var x = 0, base = 207;
    while (x < w - 10) {
      if (rnd() < 0.14) { var gw = Math.min(34 + rnd() * 36, w - x); tree(g, x + gw / 2, base, 0.85 + rnd() * 0.3, rnd); x += gw; continue; }
      var bw = 70 + rnd() * 100;
      if (w - x - bw < 40) bw = w - x;
      var bh = 74 + rnd() * 106, top = base - bh, wall = pick(walls, rnd);
      el('rect', { x: x, y: top, width: bw, height: bh, fill: wall }, g);
      el('rect', { x: x - 2, y: top - 4, width: bw + 4, height: 4, fill: wall }, g);
      el('rect', { x: x - 2, y: top - 4, width: bw + 4, height: 4, fill: 'rgba(0,0,0,.12)' }, g);
      el('rect', { x: x + bw - 6, y: top, width: 6, height: bh, fill: 'rgba(0,0,0,.07)' }, g);
      var floors = Math.floor((bh - 34) / 24);
      for (var fl = 0; fl < floors; fl++) {
        var wy = top + 10 + fl * 24;
        for (var wx = x + 10; wx < x + bw - 16; wx += 20) {
          el('rect', { x: wx, y: wy, width: 10, height: 12, fill: 'rgba(46,62,74,.55)' }, g);
        }
        el('rect', { x: x + 6, y: wy + 14, width: bw - 12, height: 2, fill: 'rgba(255,255,255,.35)' }, g);
      }
      if (rnd() < 0.75 && bw > 40) {
        el('rect', { x: x + 4, y: base - 21, width: bw - 8, height: 7, fill: pick(shops, rnd) }, g);
        el('rect', { x: x + 9, y: base - 14, width: bw - 18, height: 14, fill: '#8e9397' }, g);
        el('path', { d: 'M' + (x + 9) + ' ' + (base - 10) + 'h' + (bw - 18) + 'M' + (x + 9) + ' ' + (base - 6) + 'h' + (bw - 18), stroke: 'rgba(0,0,0,.18)', 'stroke-width': 1 }, g);
      }
      if (rnd() < 0.55 && bw > 40) {
        var tx = x + 10 + rnd() * (bw - 32);
        el('rect', { x: tx, y: top - 18, width: 15, height: 13, rx: 3, fill: '#2a2d2f' }, g);
        el('rect', { x: tx + 2, y: top - 6, width: 11, height: 2, fill: '#55595c' }, g);
      }
      x += bw + (rnd() < 0.3 ? 4 : 0);
    }
  }));

  // Far footpath with trees and street lights
  el('rect', { x: -10, y: 206, width: W + 20, height: 12, fill: '#b5a896' }, world);
  var farKerb = el('line', { x1: -20, y1: 217, x2: W + 20, y2: 217, stroke: '#f2b705', 'stroke-width': 2.5, 'stroke-dasharray': '12 12' }, world);
  tiles.push(makeTile(world, 1500, 0.38, function (g, w) {
    var x = 40;
    while (x < w - 60) {
      var r = rnd();
      if (r < 0.62) tree(g, x, 213, 1.05 + rnd() * 0.35, rnd);
      else if (r < 0.9) lamp(g, x, 213);
      x += 120 + rnd() * 120;
    }
  }));

  // Road surface and markings
  var asphalt = el('rect', { x: -10, y: 218, width: W + 20, height: 120, fill: 'url(#sc-asphalt)' }, world);
  el('line', { x1: -20, y1: 219.5, x2: W + 20, y2: 219.5, stroke: 'rgba(255,255,255,.75)', 'stroke-width': 1.5 }, world);
  var dashFar = el('line', { x1: -20, y1: 241, x2: W + 20, y2: 241, stroke: 'rgba(255,255,255,.8)', 'stroke-width': 2, 'stroke-dasharray': '30 42' }, world);
  var dashNear = el('line', { x1: -20, y1: 303, x2: W + 20, y2: 303, stroke: 'rgba(255,255,255,.85)', 'stroke-width': 2.6, 'stroke-dasharray': '46 60' }, world);
  el('line', { x1: -20, y1: 338.5, x2: W + 20, y2: 338.5, stroke: '#f4f4ef', 'stroke-width': 3 }, world);
  var bikeLane = el('rect', { x: -10, y: 340, width: W + 20, height: 0, fill: '#2f7d55' }, world);
  var laneSymbols = el('g', { opacity: 0 }, world);
  var laneSymTile = { g: el('g', null, laneSymbols), width: 860, f: 1 };
  [0, 860, 1720].forEach(function (x) { el('use', { href: '#lane-symbol', transform: 'translate(' + (x + 120) + ' 0)' }, laneSymTile.g); });

  // Median with black-and-yellow painted face
  el('rect', { x: -10, y: 264, width: W + 20, height: 4, fill: '#b7b5ab' }, world);
  el('rect', { x: -10, y: 268, width: W + 20, height: 5, fill: '#1d1f20' }, world);
  var medianPaint = el('line', { x1: -20, y1: 270.5, x2: W + 20, y2: 270.5, stroke: '#f2b705', 'stroke-width': 5, 'stroke-dasharray': '18 18' }, world);

  // ---------- Traffic ----------
  var TYPES = {
    car: { len: 38, k: [0.95, 1.08], colors: ['#c8322b', '#f1f1ee', '#a7afb5', '#2f5f93', '#3b3f44', '#d9d2c3', '#7b1f2a'] },
    sedan: { len: 44, k: [0.95, 1.08], colors: ['#f1f1ee', '#a7afb5', '#3b3f44', '#1f3d63', '#8c2a2a'] },
    auto: { len: 27, k: [0.78, 0.88] },
    bus: { len: 110, k: [0.85, 0.95], colors: ['#2f6ea5', '#b23a2f', '#2b7a59'] },
    truck: { len: 72, k: [0.84, 0.94], colors: ['#3d6fb6', '#c0392b', '#2e8b57', '#d68910'] },
    bike: { len: 20, k: [0.98, 1.12], colors: ['#c8322b', '#222326', '#2f5f93', '#d9dcde'] }
  };
  var MIX_KERB = [['bike', 0.3], ['auto', 0.18], ['car', 0.28], ['sedan', 0.1], ['bus', 0.08], ['truck', 0.06]];
  var MIX_FAST = [['bike', 0.2], ['auto', 0.08], ['car', 0.36], ['sedan', 0.18], ['bus', 0.08], ['truck', 0.1]];
  var LANES = [
    { name: 'F2', dir: -1, f: 0.5, y: 235, q: 0.42, mix: MIX_FAST },
    { name: 'F1', dir: -1, f: 0.56, y: 259, q: 0.45, mix: MIX_KERB },
    { name: 'N2', dir: 1, f: 0.7, y: 296, q: 0.48, mix: MIX_FAST },
    { name: 'N1', dir: 1, f: 0.82, y: 323, q: 0.5, mix: MIX_KERB }
  ];
  var trafficRnd = seeded(2026);
  LANES.forEach(function (lane) {
    lane.g = el('g', null, world);
    lane.list = [];
    lane.timer = trafficRnd() * 2;
  });

  function baseSpeed() { return state.speed ? 80 / 3.6 : 40 / 3.6; }
  function pickType(mix) {
    var r = trafficRnd(), acc = 0;
    for (var i = 0; i < mix.length; i++) { acc += mix[i][1]; if (r <= acc) return mix[i][0]; }
    return mix[0][0];
  }
  function spawnRate(lane) {
    var v = baseSpeed();
    var q = lane.q * (state.volume ? 2 : 1);
    return q * (lane.dir > 0 ? 1 - VC / v : 1 + VC / v);
  }
  function trySpawn(lane) {
    var type = pickType(lane.mix), def = TYPES[type];
    var s = PX / 10 * lane.f, lenPx = def.len * s, gap = 1.6 * PX * lane.f;
    var last = lane.list[lane.list.length - 1];
    var x;
    if (lane.dir > 0) {
      x = -lenPx - 10;
      if (last && last.x < gap) return false;
    } else {
      x = W + 10;
      if (last && last.x + last.lenPx > W - gap) return false;
    }
    var k = def.k[0] + trafficRnd() * (def.k[1] - def.k[0]);
    var g = el('g', null, lane.g);
    if (def.colors) g.style.color = pick(def.colors, trafficRnd);
    el('use', { href: '#v-' + type }, g);
    lane.list.push({ g: g, x: x, lenPx: lenPx, s: s, k: k, v: baseSpeed() * k, phase: trafficRnd() * 6.28, gap: gap });
    return true;
  }
  function stepTraffic(dt, t) {
    var vb = baseSpeed();
    LANES.forEach(function (lane) {
      lane.timer -= dt;
      if (lane.timer <= 0) {
        lane.timer = trySpawn(lane) ? Math.max(0.3, -Math.log(1 - trafficRnd()) / spawnRate(lane)) : 0.15;
      }
      for (var i = 0; i < lane.list.length; i++) {
        var v = lane.list[i];
        v.v += (vb * v.k - v.v) * Math.min(1, dt * 1.2);
        var rel = lane.dir > 0 ? v.v - VC : -(v.v + VC);
        v.x += rel * SLOW * PX * lane.f * dt;
        var ahead = lane.list[i - 1];
        if (ahead) {
          if (lane.dir > 0 && v.x > ahead.x - v.lenPx - v.gap) { v.x = ahead.x - v.lenPx - v.gap; v.v = Math.min(v.v, ahead.v); }
          if (lane.dir < 0 && v.x < ahead.x + ahead.lenPx + v.gap) { v.x = ahead.x + ahead.lenPx + v.gap; v.v = Math.min(v.v, ahead.v); }
        }
      }
      while (lane.list.length) {
        var f = lane.list[0];
        var gone = lane.dir > 0 ? f.x > W + 60 : f.x + f.lenPx < -60;
        if (!gone) break;
        lane.g.removeChild(f.g);
        lane.list.shift();
      }
    });
  }
  function renderTraffic(t) {
    LANES.forEach(function (lane) {
      lane.list.forEach(function (v) {
        var y = lane.y + Math.sin(t * 0.9 + v.phase) * 0.9 * lane.f;
        var tr = lane.dir > 0
          ? 'translate(' + v.x.toFixed(1) + ' ' + y.toFixed(2) + ') scale(' + v.s.toFixed(3) + ')'
          : 'translate(' + (v.x + v.lenPx).toFixed(1) + ' ' + y.toFixed(2) + ') scale(' + (-v.s).toFixed(3) + ' ' + v.s.toFixed(3) + ')';
        v.g.setAttribute('transform', tr);
      });
    });
  }

  // ---------- The cyclist ----------
  var C = {
    skin: '#9b6a4c', skinFar: '#7c5239', top: '#1f7a86', topFar: '#175f69',
    legs: '#2b3150', legsFar: '#1c2038', shoe: '#f2f2ee', shoeFar: '#c9c9c3',
    hair: '#1e1714', frame: '#b83a3a', metal: '#bfc4c8', dark: '#2a2a2a'
  };
  var cyc = el('g', null, world);
  el('ellipse', { cx: 50, cy: 1, rx: 66, ry: 4, fill: 'rgba(0,0,0,.28)' }, cyc);

  function line(parent, color, width) {
    return el('line', { stroke: color, 'stroke-width': width, 'stroke-linecap': 'round' }, parent);
  }
  function setLine(l, a, b) {
    l.setAttribute('x1', a.x.toFixed(2)); l.setAttribute('y1', a.y.toFixed(2));
    l.setAttribute('x2', b.x.toFixed(2)); l.setAttribute('y2', b.y.toFixed(2));
  }

  // Far-side limbs (behind the bicycle)
  var farArmU = line(cyc, C.topFar, 7.5), farArmL = line(cyc, C.skinFar, 6);
  var farThigh = line(cyc, C.legsFar, 12), farShin = line(cyc, C.legsFar, 9.5), farShoe = line(cyc, C.shoeFar, 6.5);
  var farCrank = line(cyc, '#8f959a', 3.5), farPedal = el('rect', { width: 10, height: 3, fill: '#333' }, cyc);

  // Wheels with turning spokes
  function makeWheel(cx) {
    var g = el('g', null, cyc);
    el('circle', { cx: cx, cy: -32, r: 30, fill: 'none', stroke: '#1d1d1d', 'stroke-width': 5 }, g);
    el('circle', { cx: cx, cy: -32, r: 27.2, fill: 'none', stroke: '#b9bec2', 'stroke-width': 1.6 }, g);
    var spokes = el('g', { stroke: '#c9cdd0', 'stroke-width': 0.7 }, g);
    for (var i = 0; i < 18; i++) {
      var a = i / 18 * Math.PI * 2;
      el('line', { x1: cx, y1: -32, x2: (cx + Math.cos(a) * 27).toFixed(2), y2: (-32 + Math.sin(a) * 27).toFixed(2) }, spokes);
    }
    el('circle', { cx: cx + 26.8, cy: -32, r: 1.4, fill: '#f2b705' }, spokes);
    el('circle', { cx: cx, cy: -32, r: 3, fill: '#9aa0a5' }, g);
    return spokes;
  }
  var rearSpokes = makeWheel(0), frontSpokes = makeWheel(100);

  // Chainring and chain sit on the far (right-hand) side, so they show through the frame
  var ring = el('g', { opacity: 0.75 }, cyc);
  el('circle', { cx: 38, cy: -27, r: 11, fill: 'none', stroke: '#6d7378', 'stroke-width': 1.6, 'stroke-dasharray': '1.3 1.2' }, ring);
  el('circle', { cx: 38, cy: -27, r: 9.6, fill: 'none', stroke: '#6d7378', 'stroke-width': 2.2 }, ring);
  el('path', { d: 'M0 -36.5 L38 -38 M0 -27.6 L38 -16', stroke: '#555b60', 'stroke-width': 1.5, opacity: 0.75 }, cyc);
  el('circle', { cx: 0, cy: -32, r: 4.6, fill: 'none', stroke: '#6d7378', 'stroke-width': 1.6, opacity: 0.75 }, cyc);

  // Mudguards, rear carrier and a step-through frame
  el('path', { d: 'M-35.9 -35.1 A36 36 0 0 1 31.2 -50', fill: 'none', stroke: '#3a3d40', 'stroke-width': 3 }, cyc);
  el('path', { d: 'M68.8 -50 A36 36 0 0 1 135.4 -38.3', fill: 'none', stroke: '#3a3d40', 'stroke-width': 3 }, cyc);
  el('circle', { cx: -34, cy: -42, r: 2, fill: '#d33' }, cyc);
  el('path', { d: 'M-14 -52 L27 -58 M-8 -52 L0 -33 M8 -54 L2 -33', stroke: '#55595c', 'stroke-width': 2.2, fill: 'none', 'stroke-linecap': 'round' }, cyc);
  var frame = el('g', { stroke: C.frame, fill: 'none', 'stroke-linecap': 'round' }, cyc);
  el('path', { d: 'M0 -32 L38 -27', 'stroke-width': 3.4 }, frame);
  el('path', { d: 'M0 -32 L28 -70', 'stroke-width': 3.2 }, frame);
  el('path', { d: 'M38 -27 L26 -80', 'stroke-width': 4.6 }, frame);
  el('path', { d: 'M88 -63 L38 -27', 'stroke-width': 5 }, frame);
  el('path', { d: 'M85 -72 Q58 -58 30.5 -54', 'stroke-width': 4.6 }, frame);
  el('path', { d: 'M84 -80 L88 -62', 'stroke-width': 6.5 }, frame);
  el('path', { d: 'M88 -63 Q97 -50 100 -32', 'stroke-width': 3.6 }, frame);
  el('path', { d: 'M26 -80 L25 -88', stroke: C.metal, 'stroke-width': 3.5, fill: 'none' }, cyc);
  el('path', { d: 'M13 -89.5 Q24 -93.5 35 -91 L34 -87.5 Q23 -87.5 14 -87Z', fill: '#222' }, cyc);

  // Rider: hips, torso, near leg, crank, arms, head
  var hips = el('ellipse', { rx: 11, ry: 8, fill: C.legs }, cyc);
  var torso = line(cyc, C.top, 19);
  var nearThigh = line(cyc, C.legs, 13), nearShin = line(cyc, C.legs, 10), nearShoe = line(cyc, C.shoe, 7);
  var nearSole = line(cyc, '#9a9a94', 2);
  var nearCrank = line(cyc, C.metal, 4), nearPedal = el('rect', { width: 11, height: 3.4, rx: 1, fill: '#2c2c2c' }, cyc);
  el('path', { d: 'M84 -78 L85 -90 Q83 -95 75 -95', stroke: C.dark, 'stroke-width': 3.2, fill: 'none', 'stroke-linecap': 'round' }, cyc);
  el('circle', { cx: 82, cy: -91, r: 2.2, fill: C.metal }, cyc);
  var armU = line(cyc, C.top, 8), armL = line(cyc, C.skin, 6.2);
  var hand = el('circle', { r: 3.6, fill: C.skin }, cyc);

  var head = el('g', null, cyc);
  var neck = line(head, C.skin, 7);
  var pony = el('g', null, head);
  el('path', { d: 'M42 -157 Q31 -153 30 -139 Q35 -146 43 -149Z', fill: C.hair }, pony);
  el('circle', { cx: 50.5, cy: -154.5, r: 10.8, fill: C.hair }, head);
  el('circle', { cx: 53.2, cy: -152.4, r: 9.2, fill: C.skin }, head);
  el('circle', { cx: 41.5, cy: -153.5, r: 1.8, fill: '#c8322b' }, head);
  // VR headset with straps
  el('path', { d: 'M56 -158 Q49 -167.5 41.5 -158.5', stroke: '#2b3035', 'stroke-width': 2.2, fill: 'none' }, head);
  el('path', { d: 'M55 -155.5 L41 -155', stroke: '#2b3035', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, head);
  el('rect', { x: 54, y: -160.5, width: 12.5, height: 10, rx: 3, fill: '#2b3035' }, head);
  el('rect', { x: 62.6, y: -159.4, width: 4, height: 7.8, rx: 1.6, fill: '#4b555c' }, head);
  el('path', { d: 'M56 -159.8 L64 -159.8', stroke: 'rgba(255,255,255,.35)', 'stroke-width': 0.8 }, head);
  el('path', { d: 'M60.4 -148.2 Q61.6 -147.6 60.6 -146.6', stroke: '#6e4532', 'stroke-width': 0.9, fill: 'none', 'stroke-linecap': 'round' }, head);

  function ik(h, p, a, b, sign) {
    var dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy), maxD = a + b - 0.4;
    if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
    var ang = Math.atan2(dy, dx);
    var A = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
    var k = ang - sign * A;
    return { j: { x: h.x + a * Math.cos(k), y: h.y + a * Math.sin(k) }, end: { x: h.x + dx, y: h.y + dy } };
  }
  var BB = { x: 38, y: -27 }, CRANK = 16;
  function leg(theta, hip, thigh, shin, shoe, crank, pedal, sole) {
    var P = { x: BB.x + CRANK * Math.cos(theta), y: BB.y + CRANK * Math.sin(theta) };
    var ankle = { x: P.x - 5 - 1.5 * Math.cos(theta + 0.6), y: P.y - 8 };
    var r = ik(hip, ankle, 40, 39, 1);
    setLine(thigh, hip, r.j); setLine(shin, r.j, r.end);
    var heel = { x: r.end.x - 2, y: r.end.y + 3.5 }, toe = { x: P.x + 8.5, y: P.y };
    setLine(shoe, heel, toe);
    if (sole) setLine(sole, { x: heel.x, y: heel.y + 3 }, { x: toe.x, y: toe.y + 3 });
    setLine(crank, BB, P);
    pedal.setAttribute('x', (P.x - 5.5).toFixed(2)); pedal.setAttribute('y', (P.y - 1.5).toFixed(2));
  }
  function arm(sh, grip, upper, lower, handEl) {
    var r = ik(sh, grip, 28, 27, -1);
    setLine(upper, sh, r.j); setLine(lower, r.j, r.end);
    if (handEl) { handEl.setAttribute('cx', r.end.x.toFixed(2)); handEl.setAttribute('cy', r.end.y.toFixed(2)); }
  }

  // ---------- Near side: kerb, footpath and verge (moves down when the bicycle lane appears) ----------
  var near = el('g', null, world);
  el('rect', { x: -10, y: 339, width: W + 20, height: 3, fill: '#d6d4cb' }, near);
  el('rect', { x: -10, y: 342, width: W + 20, height: 7, fill: '#1d1f20' }, near);
  var kerbPaint = el('line', { x1: -40, y1: 345.5, x2: W + 40, y2: 345.5, stroke: '#f2b705', 'stroke-width': 7, 'stroke-dasharray': '30 30' }, near);
  el('rect', { x: -10, y: 349, width: W + 20, height: 44, fill: '#bda995' }, near);
  el('line', { x1: -20, y1: 371, x2: W + 20, y2: 371, stroke: 'rgba(90,70,50,.28)', 'stroke-width': 1 }, near);
  var paveA = el('line', { x1: -40, y1: 360, x2: W + 40, y2: 360, stroke: 'rgba(90,70,50,.28)', 'stroke-width': 22, 'stroke-dasharray': '1.4 30' }, near);
  var paveB = el('line', { x1: -40, y1: 382, x2: W + 40, y2: 382, stroke: 'rgba(90,70,50,.28)', 'stroke-width': 22, 'stroke-dasharray': '1.4 30' }, near);
  el('rect', { x: -10, y: 393, width: W + 20, height: 130, fill: '#7b9a54' }, near);
  el('rect', { x: -10, y: 393, width: W + 20, height: 4, fill: 'rgba(0,0,0,.12)' }, near);
  tiles.push(makeTile(near, 1400, 1.18, function (g, w) {
    for (var x = 20; x < w; x += 60 + rnd() * 90) {
      var y = 404 + rnd() * 60, s = 0.6 + rnd() * 0.9;
      if (rnd() < 0.35) el('ellipse', { cx: x, cy: y, rx: 30 * s, ry: 13 * s, fill: '#5f7f3e' }, g);
      el('path', { d: 'M' + x + ' ' + y + ' l3 -9 l2 9 l3 -7 l2 7', stroke: '#5c7a3a', 'stroke-width': 1.5, fill: 'none' }, g);
    }
  }));

  // ---------- Animation ----------
  var t = 0, dist = 0, crank = 0.4, wheelAng = 0;
  var laneT = state.lane;   // 0..1, animated
  var WHEEL_RATE = VC * SLOW * PX / R_WHEEL;
  var CRANK_RATE = 2.76;

  function setDash(lineEl, period, f) {
    lineEl.setAttribute('stroke-dashoffset', mod(dist * PX * f, period).toFixed(1));
  }
  function render() {
    var BL = LANE_PX * laneT;
    asphalt.setAttribute('height', (120 + BL).toFixed(2));
    bikeLane.setAttribute('height', Math.max(0, BL - 2).toFixed(2));
    laneSymbols.setAttribute('opacity', Math.max(0, laneT * 1.4 - 0.4).toFixed(2));
    laneSymbols.setAttribute('transform', 'translate(0 ' + (340 + BL / 2).toFixed(2) + ') scale(1 ' + (0.28 * laneT + 0.001).toFixed(3) + ')');
    laneSymTile.g.setAttribute('transform', 'translate(' + (-mod(dist * PX, laneSymTile.width)).toFixed(1) + ' 0)');
    near.setAttribute('transform', 'translate(0 ' + BL.toFixed(2) + ')');

    tiles.forEach(function (tl) {
      tl.g.setAttribute('transform', 'translate(' + (-mod(dist * PX * tl.f, tl.width)).toFixed(1) + ' 0)');
    });
    setDash(farKerb, 24, 0.4);
    setDash(dashFar, 72, 0.53);
    setDash(medianPaint, 36, 0.63);
    setDash(dashNear, 106, 0.76);
    setDash(kerbPaint, 60, 1);
    setDash(paveA, 31.4, 1.06);
    paveB.setAttribute('stroke-dashoffset', mod(dist * PX * 1.06 + 15.7, 31.4).toFixed(1));

    renderTraffic(t);

    // Cyclist: rides closer to the kerb without a lane, inside the lane when there is one
    var groundY = 338 + BL - 8 - 2 * laneT;
    cyc.setAttribute('transform', 'translate(' + CYC_X + ' ' + groundY.toFixed(2) + ')');
    var bob = Math.sin(crank * 2) * 0.6;
    var hip = { x: 24, y: -95 + bob }, sh = { x: 44, y: -134 + bob * 0.8 };
    hips.setAttribute('cx', 22); hips.setAttribute('cy', (-92 + bob).toFixed(2));
    setLine(torso, hip, sh);
    leg(crank + Math.PI, { x: hip.x - 1, y: hip.y }, farThigh, farShin, farShoe, farCrank, farPedal, null);
    leg(crank, hip, nearThigh, nearShin, nearShoe, nearCrank, nearPedal, nearSole);
    arm({ x: sh.x - 2, y: sh.y + 1 }, { x: 73, y: -95 }, farArmU, farArmL, null);
    arm(sh, { x: 75, y: -95 }, armU, armL, hand);
    setLine(neck, { x: 45, y: -136 + bob * 0.8 }, { x: 49.5, y: -146 + bob * 0.8 });
    head.setAttribute('transform', 'translate(0 ' + (bob * 0.8).toFixed(2) + ')');
    pony.setAttribute('transform', 'rotate(' + (5 + Math.sin(t * 3.1) * 7).toFixed(2) + ' 42 -153)');
    var deg = (wheelAng * 180 / Math.PI) % 360;
    rearSpokes.setAttribute('transform', 'rotate(' + deg.toFixed(1) + ' 0 -32)');
    frontSpokes.setAttribute('transform', 'rotate(' + deg.toFixed(1) + ' 100 -32)');
    ring.setAttribute('transform', 'rotate(' + (crank * 180 / Math.PI % 360).toFixed(1) + ' 38 -27)');
  }

  function step(dt) {
    t += dt;
    dist += VC * SLOW * dt;
    crank += CRANK_RATE * dt;
    wheelAng += WHEEL_RATE * dt;
    laneT += (state.lane - laneT) * Math.min(1, dt * 2.5);
    if (Math.abs(state.lane - laneT) < 0.002) laneT = state.lane;
    stepTraffic(dt, t);
  }

  // Let traffic build up before the first frame
  for (var i = 0; i < 500; i++) step(0.05);
  render();

  var last = 0, raf = 0;
  function tick(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    step(dt);
    render();
    raf = requestAnimationFrame(tick);
  }
  function start() { if (!raf && playing && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  // ---------- Controls ----------
  var playBtn = document.querySelector('.scene-play');
  var readout = document.querySelector('.scene-readout');
  function updatePlay() {
    if (!playBtn) return;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(!playing));
  }
  if (playBtn) playBtn.addEventListener('click', function () {
    playing = !playing;
    updatePlay();
    if (playing) start(); else stop();
  });

  var WORDS = {
    lane: ['no bicycle lane', 'bicycle lane'],
    volume: ['low volume (2,000 vehicles per hour)', 'high volume (4,000 vehicles per hour)'],
    speed: ['low speed (40 km/h)', 'high speed (80 km/h)']
  };
  function updateReadout() {
    if (!readout) return;
    var n = 1 + 4 * state.lane + 2 * state.volume + state.speed;
    readout.textContent = '';
    var strong = document.createElement('strong');
    strong.textContent = 'Treatment T' + n + ' of 8:';
    readout.appendChild(strong);
    readout.appendChild(document.createTextNode(' ' + WORDS.lane[state.lane] + ', ' + WORDS.volume[state.volume] + ', ' + WORDS.speed[state.speed]));
  }
  ['lane', 'volume', 'speed'].forEach(function (name) {
    document.querySelectorAll('input[name="' + name + '"]').forEach(function (input) {
      if (input.checked) state[name] = Number(input.value);
      input.addEventListener('change', function () {
        state[name] = Number(input.value);
        updateReadout();
        if (!playing) {
          laneT = state.lane;
          for (var i = 0; i < 40; i++) stepTraffic(0.05, t);
          render();
        }
      });
    });
  });
  laneT = state.lane;
  updateReadout();
  updatePlay();
  render();

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start(); else stop();
    });
    io.observe(svg);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  start();
})();
