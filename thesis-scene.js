// Thesis page animation: how the bicycle simulator experiment worked.
// Left panel (SVG): a participant pedals a stationary bicycle on a trainer in the lab, wearing a VR headset.
// Right panel (canvas): what she sees in the headset, a first-person ride along a four-lane Indian road
// (left-hand traffic) with mixed traffic. The controls switch between the 8 treatments:
// road layout (no lane / bicycle lane) x traffic volume (2,000 / 4,000 veh/h) x traffic speed (40 / 80 km/h).
(function () {
  'use strict';
  var riderSvg = document.getElementById('sim-rider');
  var canvas = document.getElementById('sim-view');
  if (!riderSvg || !canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var NS = 'http://www.w3.org/2000/svg';

  var state = { lane: 1, volume: 1, speed: 0 };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var playing = !reduceMotion;
  var visible = true;
  var VC = 5.1;          // cyclist speed in the virtual world, m/s (about 18 km/h)
  var CRANK_RATE = 6.1;  // pedalling, rad/s (about 58 rpm)
  var t = 0, dist = 0, crank = 0.4, laneT = 1;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function seeded(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var x = Math.imul(seed ^ seed >>> 15, 1 | seed);
      x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
      return ((x ^ x >>> 14) >>> 0) / 4294967296;
    };
  }
  function hash(n, s) { var x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
  var rand = seeded(2026);
  function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
    c = c.map(function (v) { return Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt); });
    return 'rgb(' + c.join(',') + ')';
  }

  var C = {
    skin: '#9b6a4c', skinFar: '#7c5239', skinShade: '#76503a', top: '#1f7a86', topFar: '#175f69',
    legs: '#2b3150', legsFar: '#1c2038', shoe: '#f2f2ee', shoeFar: '#c9c9c3', hair: '#1e1714',
    frame: '#c0392b', metal: '#bfc4c8', dark: '#2a2a2a'
  };

  // =====================================================================
  // Part 1: the lab (side view)
  // =====================================================================
  riderSvg.insertAdjacentHTML('afterbegin',
    '<defs>' +
    '<linearGradient id="lab-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1f2"/><stop offset="1" stop-color="#d9dfe2"/></linearGradient>' +
    '<linearGradient id="lab-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c2c8cb"/><stop offset="1" stop-color="#a7aeb2"/></linearGradient>' +
    '<radialGradient id="lab-light" cx=".55" cy=".2" r=".65"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="lab-shirt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#155a63"/><stop offset="1" stop-color="#2a909c"/></linearGradient>' +
    '<linearGradient id="lab-visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f6"/><stop offset="1" stop-color="#c6cacd"/></linearGradient>' +
    '<linearGradient id="lab-unit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#40464b"/><stop offset="1" stop-color="#1d2124"/></linearGradient>' +
    '</defs>');
  el('rect', { x: 0, y: 0, width: 400, height: 360, fill: 'url(#lab-wall)' }, riderSvg);
  el('rect', { x: 0, y: 0, width: 400, height: 360, fill: 'url(#lab-light)' }, riderSvg);
  el('rect', { x: 0, y: 250, width: 400, height: 7, fill: '#c9cfd2' }, riderSvg);
  el('rect', { x: 0, y: 257, width: 400, height: 103, fill: 'url(#lab-floor)' }, riderSvg);
  [272, 292, 322].forEach(function (y) { el('line', { x1: 0, y1: y, x2: 400, y2: y, stroke: 'rgba(0,0,0,.06)', 'stroke-width': 1 }, riderSvg); });
  // VR tracking base station on a tripod
  el('path', { d: 'M352 128 L342 296 M352 128 L362 296 M352 128 L352 300', stroke: '#4a5055', 'stroke-width': 2, fill: 'none' }, riderSvg);
  el('rect', { x: 343, y: 112, width: 18, height: 16, rx: 3, fill: '#24282b' }, riderSvg);
  el('circle', { cx: 343, cy: 120, r: 3, fill: '#5d7f9a' }, riderSvg);
  // Rubber mat
  el('path', { d: 'M36 300 L338 300 L352 318 L22 318 Z', fill: '#2a2e32' }, riderSvg);
  el('path', { d: 'M36 300 L338 300 L339.6 302 L34.4 302 Z', fill: 'rgba(255,255,255,.1)' }, riderSvg);

  var rig = el('g', { transform: 'translate(118 300) scale(1.5)' }, riderSvg);
  el('ellipse', { cx: 40, cy: 0.5, rx: 88, ry: 3.5, fill: 'rgba(0,0,0,.35)' }, rig);

  // Wheel-on trainer holding the rear axle, with a roller and resistance unit
  el('path', { d: 'M0 -35 L-26 0 M0 -35 L20 0', stroke: '#3a3f44', 'stroke-width': 3.4, 'stroke-linecap': 'round', fill: 'none' }, rig);
  el('rect', { x: -33, y: -2.2, width: 14, height: 3, rx: 1.5, fill: '#151719' }, rig);
  el('rect', { x: 13, y: -2.2, width: 14, height: 3, rx: 1.5, fill: '#151719' }, rig);
  el('path', { d: 'M-14 -17 L-27 -9', stroke: '#3a3f44', 'stroke-width': 3, 'stroke-linecap': 'round' }, rig);
  el('rect', { x: -51, y: -19, width: 21, height: 19, rx: 4, fill: 'url(#lab-unit)' }, rig);
  el('rect', { x: -51, y: -11, width: 21, height: 2.4, fill: '#e8692b' }, rig);
  el('path', { d: 'M-47 -16 h13 M-47 -14 h13', stroke: 'rgba(255,255,255,.15)', 'stroke-width': 0.8 }, rig);
  el('circle', { cx: -25.8, cy: -9.4, r: 4.2, fill: '#9aa0a5', stroke: '#555', 'stroke-width': 0.8 }, rig);
  // Riser block under the front wheel
  el('path', { d: 'M82 0 L118 0 L114 -6 Q100 -2.5 86 -6 Z', fill: '#25292c' }, rig);

  var bk = el('g', { transform: 'translate(0 -3)' }, rig);
  function line(parent, color, width) { return el('line', { stroke: color, 'stroke-width': width, 'stroke-linecap': 'round' }, parent); }
  function setLine(l, a, b) {
    l.setAttribute('x1', a.x.toFixed(2)); l.setAttribute('y1', a.y.toFixed(2));
    l.setAttribute('x2', b.x.toFixed(2)); l.setAttribute('y2', b.y.toFixed(2));
  }

  // Far-side limbs, behind the bicycle
  var farArmU = line(bk, C.topFar, 7.5), farArmL = line(bk, C.skinFar, 6);
  var farThigh = line(bk, C.legsFar, 12.5), farShin = line(bk, C.legsFar, 9.5), farShoe = line(bk, C.shoeFar, 6.5);
  var farCrank = line(bk, '#8f959a', 3.5), farPedal = el('rect', { width: 10, height: 3, fill: '#333' }, bk);

  function makeWheel(cx) {
    var g = el('g', null, bk);
    el('circle', { cx: cx, cy: -32, r: 30, fill: 'none', stroke: '#1d1d1d', 'stroke-width': 5 }, g);
    el('circle', { cx: cx, cy: -32, r: 27.2, fill: 'none', stroke: '#b9bec2', 'stroke-width': 1.8 }, g);
    var spokes = el('g', { stroke: '#c9cdd0', 'stroke-width': 0.7, opacity: 0.55 }, g);
    for (var i = 0; i < 24; i++) {
      var a = i / 24 * Math.PI * 2;
      el('line', { x1: cx, y1: -32, x2: (cx + Math.cos(a) * 27).toFixed(2), y2: (-32 + Math.sin(a) * 27).toFixed(2) }, spokes);
    }
    var marker = el('g', null, g);
    el('rect', { x: cx + 22, y: -33.5, width: 5, height: 3, rx: 1, fill: '#f2b705' }, marker);
    el('circle', { cx: cx, cy: -32, r: 3.2, fill: '#9aa0a5' }, g);
    return { spokes: spokes, marker: marker };
  }
  var rearWheel = makeWheel(0);
  makeWheel(100); // front wheel rests on the riser and does not turn

  // Chainring and chain are on the far side, so they show faintly through the frame
  var ring = el('g', { opacity: 0.7 }, bk);
  el('circle', { cx: 38, cy: -27, r: 11, fill: 'none', stroke: '#6d7378', 'stroke-width': 1.6, 'stroke-dasharray': '1.3 1.2' }, ring);
  el('circle', { cx: 38, cy: -27, r: 9.6, fill: 'none', stroke: '#6d7378', 'stroke-width': 2.2 }, ring);
  el('path', { d: 'M0 -36.5 L38 -38 M0 -27.6 L38 -16', stroke: '#555b60', 'stroke-width': 1.5, opacity: 0.7 }, bk);

  var frame = el('g', { stroke: C.frame, fill: 'none', 'stroke-linecap': 'round' }, bk);
  el('path', { d: 'M0 -32 L38 -27', 'stroke-width': 3.4 }, frame);
  el('path', { d: 'M0 -32 L26 -74', 'stroke-width': 3.2 }, frame);
  el('path', { d: 'M38 -27 L25 -82', 'stroke-width': 4.8 }, frame);
  el('path', { d: 'M86 -66 L38 -27', 'stroke-width': 5.2 }, frame);
  el('path', { d: 'M26 -77 L84 -81', 'stroke-width': 4.6 }, frame);
  el('path', { d: 'M84 -84 L88 -64', 'stroke-width': 6.5 }, frame);
  el('path', { d: 'M88 -64 Q97 -50 100 -32', stroke: '#2a2a2a', 'stroke-width': 3.6, fill: 'none' }, bk);
  el('path', { d: 'M25 -82 L24 -89', stroke: C.metal, 'stroke-width': 3.5 }, bk);
  el('path', { d: 'M13 -90.5 Q24 -94.5 35 -92 L34 -88.5 Q23 -88.5 14 -88Z', fill: '#222' }, bk);

  // Rider
  var hips = el('ellipse', { cx: 22, cy: -92, rx: 11, ry: 8, fill: C.legs }, bk);
  var upper = el('g', null, bk);
  el('path', { d: 'M15 -99.6 C13 -115 28 -134 36 -138 C42 -142 50 -139 52 -133 C56 -124 46 -112 42 -104 C38 -97 35 -92 32 -91 Z', fill: 'url(#lab-shirt)' }, upper);
  el('path', { d: 'M15.5 -98 C22 -95 28 -92 32 -91', stroke: 'rgba(0,0,0,.18)', 'stroke-width': 1.2, fill: 'none' }, upper);
  setLine(line(upper, C.skin, 7), { x: 45, y: -136 }, { x: 49.5, y: -146 });
  el('path', { d: 'M41 -155 C33 -160 28 -178 24 -205 L20 -340', stroke: '#1b1d1f', 'stroke-width': 1.8, fill: 'none' }, upper);
  el('circle', { cx: 40.5, cy: -158.5, r: 5.2, fill: C.hair }, upper);
  el('circle', { cx: 50.5, cy: -154.5, r: 10.8, fill: C.hair }, upper);
  el('circle', { cx: 53.2, cy: -152.4, r: 9.2, fill: C.skin }, upper);
  el('circle', { cx: 44, cy: -157.2, r: 1.9, fill: '#c8322b' }, upper);
  el('path', { d: 'M57 -159.5 Q49 -170 40.5 -159', stroke: '#2b3035', 'stroke-width': 2.4, fill: 'none' }, upper);
  el('path', { d: 'M55 -155.5 L41.5 -155', stroke: '#2b3035', 'stroke-width': 3.2, 'stroke-linecap': 'round' }, upper);
  el('rect', { x: 53, y: -162, width: 14.5, height: 12, rx: 3.8, fill: 'url(#lab-visor)' }, upper);
  el('rect', { x: 64.2, y: -160.6, width: 4.6, height: 9.6, rx: 2, fill: '#26292c' }, upper);
  el('circle', { cx: 66.5, cy: -158.3, r: 0.7, fill: '#0e0f10' }, upper);
  el('circle', { cx: 66.5, cy: -152.9, r: 0.7, fill: '#0e0f10' }, upper);
  el('path', { d: 'M55 -161.2 L63 -161.2', stroke: 'rgba(255,255,255,.8)', 'stroke-width': 0.7 }, upper);
  el('path', { d: 'M62.4 -149.6 L64 -147 L61.8 -146.4', stroke: C.skinShade, 'stroke-width': 1, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, upper);
  el('path', { d: 'M61 -143.8 Q60 -143.2 58.6 -143.5', stroke: '#6e4532', 'stroke-width': 0.9, fill: 'none', 'stroke-linecap': 'round' }, upper);
  el('path', { d: 'M46.5 -146 Q52 -141.5 58 -142.6', stroke: 'rgba(0,0,0,.12)', 'stroke-width': 1.2, fill: 'none' }, upper);

  var nearThigh = line(bk, C.legs, 13), nearShin = line(bk, C.legs, 10), nearShoe = line(bk, C.shoe, 7);
  var nearSole = line(bk, '#9a9a94', 2);
  var nearCrank = line(bk, C.metal, 4), nearPedal = el('rect', { width: 11, height: 3.4, rx: 1, fill: '#2c2c2c' }, bk);
  el('path', { d: 'M84 -84 L85 -91 Q83 -95 76 -95', stroke: C.dark, 'stroke-width': 3.2, fill: 'none', 'stroke-linecap': 'round' }, bk);
  var armU = line(bk, C.top, 8), armL = line(bk, C.skin, 6.2);
  var hand = el('circle', { r: 3.6, fill: C.skin }, bk);

  function ik(h, p, a, b, sign) {
    var dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy), maxD = a + b - 0.4;
    if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
    var ang = Math.atan2(dy, dx);
    var A = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
    var k = ang - sign * A;
    return { j: { x: h.x + a * Math.cos(k), y: h.y + a * Math.sin(k) }, end: { x: h.x + dx, y: h.y + dy } };
  }
  var BB = { x: 38, y: -27 }, CRANK = 16;
  function leg(theta, hip, thigh, shin, shoe, crankEl, pedal, sole) {
    var P = { x: BB.x + CRANK * Math.cos(theta), y: BB.y + CRANK * Math.sin(theta) };
    var ankle = { x: P.x - 5 - 1.5 * Math.cos(theta + 0.6), y: P.y - 8 };
    var r = ik(hip, ankle, 40, 39, 1);
    setLine(thigh, hip, r.j); setLine(shin, r.j, r.end);
    var heel = { x: r.end.x - 2, y: r.end.y + 3.5 }, toe = { x: P.x + 8.5, y: P.y };
    setLine(shoe, heel, toe);
    if (sole) setLine(sole, { x: heel.x, y: heel.y + 3 }, { x: toe.x, y: toe.y + 3 });
    setLine(crankEl, BB, P);
    pedal.setAttribute('x', (P.x - 5.5).toFixed(2)); pedal.setAttribute('y', (P.y - 1.5).toFixed(2));
  }
  function arm(sh, grip, up, low, handEl) {
    var r = ik(sh, grip, 28, 27, -1);
    setLine(up, sh, r.j); setLine(low, r.j, r.end);
    if (handEl) { handEl.setAttribute('cx', r.end.x.toFixed(2)); handEl.setAttribute('cy', r.end.y.toFixed(2)); }
  }
  function renderRider() {
    var bob = Math.sin(crank * 2) * 0.5;
    var hip = { x: 24, y: -95 + bob }, sh = { x: 44, y: -134 + bob * 0.8 };
    hips.setAttribute('cy', (-92 + bob).toFixed(2));
    upper.setAttribute('transform', 'translate(0 ' + (bob * 0.8).toFixed(2) + ')');
    leg(crank + Math.PI, { x: hip.x - 1, y: hip.y }, farThigh, farShin, farShoe, farCrank, farPedal, null);
    leg(crank, hip, nearThigh, nearShin, nearShoe, nearCrank, nearPedal, nearSole);
    arm({ x: sh.x - 2, y: sh.y + 1 }, { x: 74, y: -95 }, farArmU, farArmL, null);
    arm(sh, { x: 76, y: -95 }, armU, armL, hand);
    var deg = (dist / 0.34 * 180 / Math.PI) % 360;
    rearWheel.spokes.setAttribute('transform', 'rotate(' + deg.toFixed(1) + ' 0 -32)');
    rearWheel.marker.setAttribute('transform', 'rotate(' + deg.toFixed(1) + ' 0 -32)');
    ring.setAttribute('transform', 'rotate(' + (crank * 180 / Math.PI % 360).toFixed(1) + ' 38 -27)');
  }

  // =====================================================================
  // Part 2: what she sees in the headset (first-person road view)
  // =====================================================================
  var V = { W: 1, H: 1, f: 1, cx: 0, hz: 0 };
  var cam = { x: 0, y: 1.45 };
  var Z0 = 1.0, ZF = 230;
  var SKY = [], CLOUDS = [];
  (function () {
    var r = seeded(99), x = -0.02;
    while (x < 1.02) { var w = 0.015 + r() * 0.045; SKY.push([x, w, 0.012 + r() * 0.05, r() < 0.5]); x += w + r() * 0.01; }
    for (var i = 0; i < 5; i++) CLOUDS.push([r(), 0.08 + r() * 0.3, 0.05 + r() * 0.08]);
  })();

  function resize() {
    var r = canvas.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (w !== canvas.width) canvas.width = w;
    if (h !== canvas.height) canvas.height = h;
    V.W = w; V.H = h; V.f = Math.max(w * 0.6, h * 0.8); V.cx = w / 2; V.hz = h * 0.43;
    drawView();
  }

  function P(x, y, z) { var s = V.f / z; return [V.cx + (x - cam.x) * s, V.hz + (cam.y - y) * s]; }
  function poly(pts, fill) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function ground(x1, x2, y, z1, z2, fill) {
    if (z1 < Z0) z1 = Z0; if (z2 > ZF) z2 = ZF; if (z2 <= z1) return;
    poly([P(x1, y, z1), P(x2, y, z1), P(x2, y, z2), P(x1, y, z2)], fill);
  }
  function wall(x, y1, y2, z1, z2, fill) {
    if (z1 < Z0) z1 = Z0; if (z2 > ZF) z2 = ZF; if (z2 <= z1) return;
    poly([P(x, y1, z1), P(x, y2, z1), P(x, y2, z2), P(x, y1, z2)], fill);
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function circle(x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = fill; ctx.fill(); }

  // Road cross-section, measured sideways from the cyclist (metres). The bicycle lane eases in and out.
  function layout() {
    var kerbL = -(0.55 + 0.15 * laneT), bl = 2 * laneT, e = kerbL + bl;
    return {
      kerbL: kerbL, bl: bl, e: e, lineN: e + 3.5, medL: e + 7, medR: e + 7.8, lineF: e + 11.3, kerbR: e + 14.8,
      footL: kerbL - 3.2, footR: e + 18, lanes: [e + 2.05, e + 5.25, e + 9.55, e + 13.05]
    };
  }

  // ---------- Vehicles (dimensions in metres) ----------
  var TYPES = {
    car: { w: 1.7, h: 1.5, len: 3.9, k: [0.95, 1.08], axles: [0.75, 3.1], colors: ['#c8322b', '#f1f1ee', '#a7afb5', '#2f5f93', '#3b3f44', '#d9d2c3', '#7b1f2a'] },
    sedan: { w: 1.75, h: 1.47, len: 4.4, k: [0.95, 1.08], axles: [0.85, 3.5], colors: ['#f1f1ee', '#a7afb5', '#3b3f44', '#1f3d63', '#8c2a2a'] },
    auto: { w: 1.35, h: 1.75, len: 2.7, k: [0.78, 0.88], axles: [0.5, 2.25], colors: ['#1f7a48'] },
    bus: { w: 2.55, h: 3.2, len: 11, k: [0.85, 0.95], axles: [2.2, 8.6], colors: ['#2f6ea5', '#b23a2f', '#2b7a59'] },
    truck: { w: 2.45, h: 3.1, len: 7.5, k: [0.84, 0.94], axles: [1.2, 2.4, 6.4], colors: ['#3d6fb6', '#c0392b', '#2e8b57', '#d68910'] },
    bike: { w: 0.72, h: 1.7, len: 2.0, k: [0.98, 1.12], axles: [0.35, 1.65], colors: ['#c8322b', '#222326', '#2f5f93', '#d9dcde'] }
  };
  var SHIRTS = ['#d9d4c7', '#3a6ea5', '#8e3b46', '#e8e4da', '#4e6b3a'];
  var MIX_KERB = [['bike', 0.3], ['auto', 0.18], ['car', 0.28], ['sedan', 0.1], ['bus', 0.08], ['truck', 0.06]];
  var MIX_FAST = [['bike', 0.2], ['auto', 0.08], ['car', 0.36], ['sedan', 0.18], ['bus', 0.08], ['truck', 0.1]];
  var LANES = [
    { dir: 1, q: 0.5, mix: MIX_KERB, list: [], timer: 0.5 },
    { dir: 1, q: 0.48, mix: MIX_FAST, list: [], timer: 1.2 },
    { dir: -1, q: 0.45, mix: MIX_FAST, list: [], timer: 0.3 },
    { dir: -1, q: 0.42, mix: MIX_KERB, list: [], timer: 0.8 }
  ];
  function baseSpeed() { return state.speed ? 80 / 3.6 : 40 / 3.6; }
  function pickType(mix) {
    var r = rand(), acc = 0;
    for (var i = 0; i < mix.length; i++) { acc += mix[i][1]; if (r <= acc) return mix[i][0]; }
    return mix[0][0];
  }
  function spawnRate(lane) {
    var v = baseSpeed(), q = lane.q * (state.volume ? 2 : 1);
    return q * (lane.dir > 0 ? 1 - VC / v : 1 + VC / v);
  }
  function trySpawn(i) {
    var lane = LANES[i], type = pickType(lane.mix), d = TYPES[type], gap = 3;
    var last = lane.list[lane.list.length - 1], z;
    if (lane.dir > 0) { z = -d.len - 4; if (last && last.z < z + d.len + gap) return false; }
    else { z = ZF + 10; if (last && last.z + last.d.len > z - gap) return false; }
    var k = d.k[0] + rand() * (d.k[1] - d.k[0]), color = pick(d.colors);
    var off = type === 'bike' ? (i === 0 ? -0.3 + rand() * 0.7 : rand() * 1.4 - 0.7) : rand() * 0.4 - 0.2;
    lane.list.push({ type: type, d: d, z: z, k: k, v: baseSpeed() * k, color: color, side: shade(color, -0.25), off: off, phase: rand() * 6.28, shirt: pick(SHIRTS) });
    return true;
  }
  function stepTraffic(dt) {
    var vb = baseSpeed();
    LANES.forEach(function (lane, i) {
      lane.timer -= dt;
      if (lane.timer <= 0) lane.timer = trySpawn(i) ? Math.max(0.35, -Math.log(1 - rand()) / spawnRate(lane)) : 0.2;
      for (var j = 0; j < lane.list.length; j++) {
        var v = lane.list[j], a = lane.list[j - 1], lim;
        v.v += (vb * v.k - v.v) * Math.min(1, dt * 1.2);
        v.z += (lane.dir > 0 ? v.v - VC : -v.v - VC) * dt;
        if (a && lane.dir > 0) { lim = a.z - v.d.len - 3; if (v.z > lim) { v.z = lim; v.v = Math.min(v.v, a.v); } }
        if (a && lane.dir < 0) { lim = a.z + a.d.len + 3; if (v.z < lim) { v.z = lim; v.v = Math.min(v.v, a.v); } }
      }
      while (lane.list.length) {
        var f = lane.list[0];
        if (lane.dir > 0 ? f.z > ZF + 30 : f.z + f.d.len < -6) lane.list.shift(); else break;
      }
    });
  }

  // ---------- Vehicle faces, drawn in metres from the bottom-left corner ----------
  function tyres(w, tw, th) { ctx.fillStyle = '#151515'; ctx.fillRect(0.08, -th, tw, th); ctx.fillRect(w - 0.08 - tw, -th, tw, th); }
  function plate(cx, y, pw, col) {
    ctx.fillStyle = col; ctx.fillRect(cx - pw / 2, y, pw, pw * 0.24);
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(cx - pw * 0.36, y + pw * 0.09, pw * 0.72, pw * 0.06);
  }
  function carBody(v, w, h) {
    tyres(w, 0.3, 0.36);
    ctx.fillStyle = v.color; rr(0, -0.98, w, 0.66, 0.14); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.1, -0.95); ctx.lineTo(0.28, -h + 0.07); ctx.quadraticCurveTo(w / 2, -h - 0.03, w - 0.28, -h + 0.07); ctx.lineTo(w - 0.1, -0.95); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(0, -0.47, w, 0.15);
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(0.06, -0.98, w - 0.12, 0.025);
  }
  function glass(w, h, inset, col) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(inset, -1.0); ctx.lineTo(inset + 0.13, -h + 0.13);
    ctx.quadraticCurveTo(w / 2, -h + 0.06, w - inset - 0.13, -h + 0.13); ctx.lineTo(w - inset, -1.0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.beginPath(); ctx.moveTo(inset + 0.22, -1.02); ctx.lineTo(inset + 0.32, -h + 0.15);
    ctx.lineTo(inset + 0.5, -h + 0.15); ctx.lineTo(inset + 0.44, -1.02); ctx.closePath(); ctx.fill();
  }
  var REAR = {
    car: function (v, w, h) {
      carBody(v, w, h); glass(w, h, 0.24, '#26323c');
      ctx.fillStyle = '#c0262c'; rr(0.03, -0.92, 0.32, 0.16, 0.04); ctx.fill(); rr(w - 0.35, -0.92, 0.32, 0.16, 0.04); ctx.fill();
      plate(w / 2, -0.7, 0.5, '#f4f4ef');
    },
    auto: function (v, w, h) {
      tyres(w, 0.22, 0.3);
      ctx.fillStyle = '#1f7a48'; rr(0, -1.02, w, 0.74, 0.12); ctx.fill();
      ctx.fillStyle = '#f0c419'; ctx.fillRect(0, -0.78, w, 0.07);
      ctx.beginPath(); ctx.moveTo(0.02, -1.0); ctx.lineTo(0.02, -1.52); ctx.quadraticCurveTo(0.04, -h, 0.3, -h); ctx.lineTo(w - 0.3, -h);
      ctx.quadraticCurveTo(w - 0.04, -h, w - 0.02, -1.52); ctx.lineTo(w - 0.02, -1.0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1d1d1d'; ctx.fillRect(0.02, -1.06, w - 0.04, 0.06);
      ctx.fillStyle = '#2a2c2e'; rr(0.16, -1.52, w - 0.32, 0.4, 0.06); ctx.fill();
      circle(0.45, -1.3, 0.09, '#3c2c22'); circle(0.9, -1.32, 0.09, '#2d211b');
      ctx.fillStyle = '#c0262c'; ctx.fillRect(0.06, -0.66, 0.12, 0.1); ctx.fillRect(w - 0.18, -0.66, 0.12, 0.1);
      plate(w / 2, -0.52, 0.44, '#f2c230');
    },
    bus: function (v, w, h) {
      tyres(w, 0.55, 0.5);
      ctx.fillStyle = v.color; rr(0, -h, w, h - 0.32, 0.12); ctx.fill();
      ctx.fillStyle = '#26323b'; rr(0.15, -h + 0.25, w - 0.3, 0.85, 0.08); ctx.fill();
      ctx.fillStyle = '#111'; ctx.fillRect(w / 2 - 0.5, -h + 0.07, 1.0, 0.15);
      ctx.fillStyle = '#f39c12'; ctx.fillRect(w / 2 - 0.45, -h + 0.1, 0.9, 0.08);
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(0, -1.55, w, 0.12);
      ctx.fillStyle = 'rgba(0,0,0,.22)'; for (var y = -1.25; y < -0.8; y += 0.09) ctx.fillRect(0.6, y, w - 1.2, 0.035);
      ctx.fillStyle = '#c0262c'; rr(0.06, -1.3, 0.15, 0.55, 0.04); ctx.fill(); rr(w - 0.21, -1.3, 0.15, 0.55, 0.04); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, -0.52, w, 0.18);
      plate(w / 2, -0.7, 0.5, '#f2c230');
    },
    truck: function (v, w, h) {
      tyres(w, 0.6, 0.5);
      ctx.fillStyle = '#2a2a2a'; ctx.fillRect(0.1, -0.78, w - 0.2, 0.26);
      ctx.fillStyle = v.color; rr(0, -h, w, h - 0.75, 0.06); ctx.fill();
      ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 0.08; ctx.strokeRect(0.12, -h + 0.12, w - 0.24, h - 1.0);
      ctx.fillStyle = '#f7f1e1'; ctx.fillRect(0.3, -h + 0.45, w - 0.6, 0.95);
      circle(0.5, -h + 0.62, 0.08, '#2e8b57'); circle(w - 0.5, -h + 0.62, 0.08, '#2e8b57');
      ctx.fillStyle = '#c0262c'; rr(0.08, -0.98, 0.3, 0.14, 0.03); ctx.fill(); rr(w - 0.38, -0.98, 0.3, 0.14, 0.03); ctx.fill();
      plate(w / 2, -1.02, 0.56, '#f2c230');
      ctx.fillStyle = '#161616'; ctx.fillRect(0.12, -0.5, 0.5, 0.42); ctx.fillRect(w - 0.62, -0.5, 0.5, 0.42);
    },
    bike: function (v, w) {
      ctx.fillStyle = '#151515'; rr(w / 2 - 0.07, -0.55, 0.14, 0.55, 0.06); ctx.fill();
      ctx.fillStyle = '#2b3142'; rr(0.04, -1.02, 0.17, 0.5, 0.07); ctx.fill(); rr(w - 0.21, -1.02, 0.17, 0.5, 0.07); ctx.fill();
      ctx.fillStyle = v.color; rr(w / 2 - 0.14, -0.86, 0.28, 0.26, 0.05); ctx.fill();
      ctx.fillStyle = '#c0262c'; ctx.fillRect(w / 2 - 0.08, -0.84, 0.16, 0.06);
      plate(w / 2, -0.7, 0.2, '#f4f4ef');
      ctx.fillStyle = v.shirt; rr(0.1, -1.5, w - 0.2, 0.58, 0.13); ctx.fill();
      circle(w / 2, -1.6, 0.15, '#1e1e1e'); circle(w / 2 - 0.05, -1.66, 0.04, 'rgba(255,255,255,.25)');
    }
  };
  REAR.sedan = REAR.car;
  var FRONT = {
    car: function (v, w, h) {
      carBody(v, w, h); glass(w, h, 0.2, '#2d3b46');
      ctx.fillStyle = '#f7f3df'; rr(0.06, -0.88, 0.36, 0.14, 0.05); ctx.fill(); rr(w - 0.42, -0.88, 0.36, 0.14, 0.05); ctx.fill();
      ctx.fillStyle = '#23272a'; rr(w / 2 - 0.36, -0.82, 0.72, 0.15, 0.05); ctx.fill();
      plate(w / 2, -0.62, 0.46, '#f4f4ef');
    },
    auto: function (v, w, h) {
      ctx.fillStyle = '#151515'; ctx.fillRect(w / 2 - 0.1, -0.32, 0.2, 0.32);
      ctx.fillStyle = '#1f7a48'; ctx.beginPath(); ctx.moveTo(0.2, -0.3); ctx.lineTo(0.08, -1.02); ctx.lineTo(w - 0.08, -1.02); ctx.lineTo(w - 0.2, -0.3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f0c419'; ctx.beginPath(); ctx.moveTo(0.02, -1.0); ctx.lineTo(0.02, -1.52); ctx.quadraticCurveTo(0.04, -h, 0.3, -h);
      ctx.lineTo(w - 0.3, -h); ctx.quadraticCurveTo(w - 0.04, -h, w - 0.02, -1.52); ctx.lineTo(w - 0.02, -1.0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1d1d1d'; ctx.fillRect(0.02, -1.06, w - 0.04, 0.06);
      ctx.fillStyle = '#2d3a44'; rr(0.12, -1.56, w - 0.24, 0.48, 0.05); ctx.fill();
      circle(w / 2, -1.34, 0.1, '#5a3d2b'); ctx.fillStyle = '#c9b98b'; rr(w / 2 - 0.16, -1.24, 0.32, 0.18, 0.05); ctx.fill();
      circle(w / 2, -0.62, 0.08, '#f7f3df');
    },
    bus: function (v, w, h) {
      tyres(w, 0.55, 0.5);
      ctx.fillStyle = v.color; rr(0, -h, w, h - 0.32, 0.12); ctx.fill();
      ctx.fillStyle = '#2b3944'; rr(0.08, -h + 0.38, w - 0.16, 1.55, 0.08); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(0.3, -h + 0.42, 0.25, 1.45);
      ctx.fillStyle = '#111'; ctx.fillRect(0.2, -h + 0.08, w - 0.4, 0.24);
      ctx.fillStyle = '#f39c12'; ctx.fillRect(0.3, -h + 0.13, w - 0.6, 0.12);
      ctx.fillStyle = '#f7f3df'; rr(0.12, -0.8, 0.42, 0.16, 0.05); ctx.fill(); rr(w - 0.54, -0.8, 0.42, 0.16, 0.05); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, -0.52, w, 0.18);
      plate(w / 2, -0.72, 0.5, '#f2c230');
    },
    truck: function (v, w, h) {
      tyres(w, 0.45, 0.5);
      ctx.fillStyle = '#e59b34'; rr(0.05, -h + 0.3, w - 0.1, h - 0.85, 0.1); ctx.fill();
      ctx.fillStyle = '#c0392b'; ctx.fillRect(0.05, -h + 0.3, w - 0.1, 0.18);
      ctx.fillStyle = '#2b3944'; rr(0.15, -h + 0.55, w - 0.3, 0.85, 0.06); ctx.fill();
      ctx.fillStyle = '#2b2f33'; rr(w / 2 - 0.55, -1.35, 1.1, 0.5, 0.05); ctx.fill();
      ctx.fillStyle = '#f7f3df'; rr(0.15, -0.95, 0.38, 0.16, 0.05); ctx.fill(); rr(w - 0.53, -0.95, 0.38, 0.16, 0.05); ctx.fill();
      ctx.fillStyle = '#9a9a9a'; ctx.fillRect(0.05, -0.68, w - 0.1, 0.14);
      plate(w / 2, -0.82, 0.5, '#f2c230');
    },
    bike: function (v, w) {
      ctx.fillStyle = '#151515'; rr(w / 2 - 0.07, -0.55, 0.14, 0.55, 0.06); ctx.fill();
      ctx.fillStyle = '#2b3142'; rr(0.06, -1.0, 0.16, 0.48, 0.07); ctx.fill(); rr(w - 0.22, -1.0, 0.16, 0.48, 0.07); ctx.fill();
      ctx.fillStyle = v.shirt; rr(0.1, -1.5, w - 0.2, 0.58, 0.13); ctx.fill();
      ctx.fillStyle = v.color; rr(w / 2 - 0.15, -1.08, 0.3, 0.24, 0.06); ctx.fill();
      circle(w / 2, -0.96, 0.07, '#f7f3df');
      ctx.strokeStyle = '#222'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(0.0, -1.14); ctx.lineTo(w, -1.14); ctx.stroke();
      circle(w / 2, -1.6, 0.15, '#1e1e1e'); ctx.fillStyle = '#3d4d5a'; rr(w / 2 - 0.1, -1.66, 0.2, 0.09, 0.03); ctx.fill();
    }
  };
  FRONT.sedan = FRONT.car;

  function drawVehicle(v, li, L) {
    var d = v.d, dir = LANES[li].dir;
    var xc = L.lanes[li] + v.off + Math.sin(t * 0.8 + v.phase) * 0.12;
    var xl = xc - d.w / 2, xr = xc + d.w / 2, zn = v.z, zf = v.z + d.len;
    if (zf < Z0 || zn > ZF) return;
    ground(xl - 0.15, xr + 0.15, 0.01, zn - 0.2, zf + 0.3, 'rgba(0,0,0,.25)');
    if (xl > cam.x + 0.2) {
      var zs = Math.max(zn, Z0), type = v.type;
      if (type === 'car' || type === 'sedan') {
        wall(xl, 0.25, 0.95, zs, zf, v.side);
        wall(xl + 0.12, 0.95, d.h - 0.06, Math.max(zn + 0.7, Z0), zf - 1.0, '#2a3640');
        wall(xl + 0.12, d.h - 0.06, d.h, Math.max(zn + 0.7, Z0), zf - 1.0, v.side);
      } else if (type === 'bike') {
        wall(xl + 0.3, 0.3, 0.9, zs, zf, v.side);
      } else if (type === 'auto') {
        wall(xl, 0.25, 1.0, zs, zf, '#18603a');
        wall(xl + 0.05, 1.0, d.h, zs, zf - 0.4, '#d1a814');
        wall(xl + 0.06, 1.05, 1.55, Math.max(zn + 0.4, Z0), zf - 0.9, '#2a2c2e');
      } else {
        wall(xl, 0.35, d.h, zs, zf, v.side);
        if (type === 'bus') wall(xl, 1.9, 2.9, Math.max(zn + 0.4, Z0), zf - 0.4, '#25313a');
        if (type === 'truck') wall(xl, 1.2, 1.4, zs, zf, '#f2c230');
      }
      d.axles.forEach(function (a) {
        var za = zn + a;
        if (za < Z0 + 0.3 || za > ZF) return;
        var c = P(xl, 0.33, za), ry = 0.34 * V.f / za, rx = ry * Math.min(0.6, Math.max(0.12, (xl - cam.x) / za));
        ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.ellipse(c[0], c[1], rx, ry, 0, 0, 6.2832); ctx.fill();
        ctx.fillStyle = '#8d9499'; ctx.beginPath(); ctx.ellipse(c[0], c[1], rx * 0.55, ry * 0.55, 0, 0, 6.2832); ctx.fill();
      });
    }
    if (zn >= Z0) {
      var a = P(xl, 0, zn), s = V.f / zn;
      ctx.save(); ctx.translate(a[0], a[1]); ctx.scale(s, s);
      (dir > 0 ? REAR : FRONT)[v.type](v, d.w, d.h);
      ctx.restore();
      if (v.type === 'truck' && dir > 0 && s * 0.17 > 6) {
        ctx.fillStyle = '#b8332c'; ctx.font = 'bold ' + (0.17 * s).toFixed(1) + 'px Arial, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('HORN OK PLEASE', a[0] + d.w / 2 * s, a[1] + (-d.h + 0.92) * s);
      }
    }
  }

  // ---------- Roadside ----------
  var WALLS = ['#e6d6b3', '#d8c2a3', '#c7d4cd', '#e2c6b4', '#d2d7de', '#eee3cd', '#cbb99f', '#dcc9d6', '#f0e6d8'];
  var SHOPS = ['#b8392f', '#2f78b4', '#d4892a', '#1e8a74', '#6a4c93'];
  var SL = 13;
  function building(k, side) {
    if (hash(k, side + 1) < 0.1) return null;
    return {
      h: 6.4 + Math.floor(hash(k, side + 11) * 6) * 3.2,
      wall: WALLS[Math.floor(hash(k, side + 21) * WALLS.length)],
      shop: hash(k, side + 31) < 0.75 ? SHOPS[Math.floor(hash(k, side + 41) * SHOPS.length)] : null,
      tank: hash(k, side + 51) < 0.5,
      depth: 8 + hash(k, side + 61) * 6
    };
  }
  function drawBuildings(side, L, zMin, zMax) {
    var x = side ? L.footR + 0.3 : L.footL - 0.3, out = side ? 1 : -1;
    var k0 = Math.floor((dist + Z0) / SL) - 1, k1 = Math.floor((dist + ZF) / SL);
    for (var k = k1; k >= k0; k--) {
      var b = building(k, side); if (!b) continue;
      var z1 = k * SL - dist, z2 = z1 + SL - 0.5;
      if (z2 < Z0 || z1 < zMin || z1 >= zMax) continue;
      if (z1 > Z0) poly([P(x, 0, z1), P(x + out * b.depth, 0, z1), P(x + out * b.depth, b.h, z1), P(x, b.h, z1)], shade(b.wall, -0.2));
      wall(x, 0, b.h, z1, z2, b.wall);
      wall(x, b.h, b.h + 0.45, z1, z2, shade(b.wall, -0.12));
      if (b.tank) wall(x + out * 1.6, b.h, b.h + 1.3, z1 + 2, z1 + 3.4, '#2a2d2f');
      if (z1 > 140) continue;
      for (var fy = 3.6; fy + 2 < b.h; fy += 3.2) {
        wall(x, fy + 0.55, fy + 2.1, z1 + 1, z2 - 1, 'rgba(46,62,74,.55)');
        wall(x, fy + 0.3, fy + 0.45, z1 + 0.5, z2 - 0.5, 'rgba(255,255,255,.4)');
      }
      if (b.shop) {
        wall(x, 2.75, 3.45, z1 + 0.3, z2 - 0.3, b.shop);
        wall(x, 0, 2.6, z1 + 0.8, z2 - 0.8, '#8e9397');
      }
    }
  }
  function drawTree(x, z, size, seed) {
    var p = P(x, 0.15, z), s = V.f / z * size;
    ctx.fillStyle = '#5e4c3c'; ctx.fillRect(p[0] - 0.16 * s, p[1] - 3 * s, 0.32 * s, 3 * s);
    var blobs = [[0, 4.6, 2.3], [-1.5, 4.0, 1.7], [1.6, 4.1, 1.8], [-0.4, 5.7, 1.6], [0.9, 5.4, 1.5]];
    var greens = ['#4d7a3c', '#5f8b4a', '#6c9856', '#557f43'];
    for (var i = 0; i < blobs.length; i++) circle(p[0] + blobs[i][0] * s, p[1] - blobs[i][1] * s, blobs[i][2] * s, greens[(Math.floor(seed * 7) + i) % 4]);
    circle(p[0] + 0.6 * s, p[1] - 5.6 * s, 0.9 * s, 'rgba(255,255,255,.1)');
  }
  function drawLamp(x, z) {
    var s = V.f / z, b = P(x, 0.25, z), tp = P(x, 9, z), a1 = P(x - 1.9, 9.3, z), a2 = P(x + 1.9, 9.3, z);
    ctx.strokeStyle = '#6c7378'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, 0.16 * s);
    ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(tp[0], tp[1]); ctx.moveTo(tp[0], tp[1]); ctx.lineTo(a1[0], a1[1]); ctx.moveTo(tp[0], tp[1]); ctx.lineTo(a2[0], a2[1]); ctx.stroke();
    ctx.fillStyle = '#3f464b'; ctx.fillRect(a1[0] - 0.3 * s, a1[1] - 0.05 * s, 0.6 * s, 0.2 * s); ctx.fillRect(a2[0] - 0.3 * s, a2[1] - 0.05 * s, 0.6 * s, 0.2 * s);
  }
  function paintedWall(x, h, near, far) {
    var k0 = Math.floor(dist + Z0), k1 = Math.floor(dist + near);
    for (var k = k1; k >= k0; k--) wall(x, 0, h, k - dist, k + 1 - dist, (k & 1) ? '#f2b705' : '#1d1f20');
    wall(x, 0, h, near, far, '#77703f');
  }
  function dashes(x, w, len, period) {
    var k0 = Math.ceil((dist + Z0 - len) / period), k1 = Math.floor((dist + 160) / period);
    for (var k = k0; k <= k1; k++) { var z = k * period - dist; ground(x - w / 2, x + w / 2, 0.01, z, z + len, 'rgba(244,244,239,.9)'); }
  }

  // ---------- Full frame ----------
  function drawView() {
    var W = V.W, H = V.H;
    if (W < 4) return;
    cam.x = Math.sin(crank) * 0.03;
    cam.y = 1.45 + Math.sin(crank * 2) * 0.012;
    var L = layout();

    var sky = ctx.createLinearGradient(0, 0, 0, V.hz);
    sky.addColorStop(0, '#86b5d8'); sky.addColorStop(1, '#d8e7ee');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, V.hz + 2);
    CLOUDS.forEach(function (c) {
      var cx = c[0] * W, cy = c[1] * V.hz, r = c[2] * W;
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.28, 0, 0, 6.2832); ctx.ellipse(cx - r * 0.35, cy - r * 0.14, r * 0.45, r * 0.3, 0, 0, 6.2832); ctx.fill();
    });
    SKY.forEach(function (b) { ctx.fillStyle = b[3] ? '#b4c4ce' : '#c0cdd5'; ctx.fillRect(b[0] * W, V.hz - b[2] * H, b[1] * W, b[2] * H + 1); });
    ctx.fillStyle = '#9b978a'; ctx.fillRect(0, V.hz, W, H - V.hz);

    ground(L.footL - 60, L.footL, 0.15, Z0, ZF, '#b3a48a');
    ground(L.footR, L.footR + 60, 0.15, Z0, ZF, '#b3a48a');
    ground(L.footL, L.kerbL, 0.15, Z0, ZF, '#bcae9a');
    ground(L.kerbR, L.footR, 0.15, Z0, ZF, '#bcae9a');
    ground(L.kerbL, L.kerbR, 0, Z0, ZF, '#4c5257');
    if (L.bl > 0.02) {
      ground(L.kerbL, L.e, 0.004, Z0, ZF, '#2f7d55');
      ground(L.e - 0.08, L.e + 0.08, 0.01, Z0, ZF, 'rgba(244,244,239,' + Math.min(1, laneT * 1.5).toFixed(2) + ')');
    }
    dashes(L.lineN, 0.12, 3, 7.5);
    dashes(L.lineF, 0.12, 3, 7.5);
    ground(L.kerbR - 0.35, L.kerbR - 0.23, 0.01, Z0, ZF, 'rgba(244,244,239,.85)');
    ground(L.medL - 0.3, L.medL - 0.18, 0.01, Z0, ZF, 'rgba(242,183,5,.85)');

    if (laneT > 0.3) {
      var xs = L.kerbL + L.bl / 2, b0 = Math.ceil((dist + 3) / 18), b1 = Math.floor((dist + 70) / 18);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (laneT - 0.3) * 2) * 0.9;
      for (var bi = b0; bi <= b1; bi++) {
        var z = bi * 18 - dist, p = P(xs, 0, z), s = V.f / z;
        ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(s * laneT, s * cam.y / z);
        ctx.strokeStyle = '#f4f4ef'; ctx.lineWidth = 0.1; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.arc(-0.55, 0, 0.33, 0, 6.2832); ctx.moveTo(0.88, 0); ctx.arc(0.55, 0, 0.33, 0, 6.2832);
        ctx.moveTo(-0.55, 0); ctx.lineTo(-0.1, -0.6); ctx.lineTo(0.4, -0.6); ctx.lineTo(0.55, 0);
        ctx.moveTo(-0.1, -0.6); ctx.lineTo(0, 0); ctx.lineTo(0.4, -0.6);
        ctx.moveTo(-0.2, -0.76); ctx.lineTo(0.04, -0.76); ctx.moveTo(0.3, -0.82); ctx.lineTo(0.45, -0.6);
        ctx.stroke(); ctx.restore();
      }
      ctx.restore();
    }

    paintedWall(L.kerbL, 0.15, 60, ZF);
    paintedWall(L.kerbR, 0.15, 60, ZF);
    paintedWall(L.medL, 0.25, 60, ZF);
    ground(L.medL, L.medR, 0.25, Z0, ZF, '#b5b2a6');
    ground(L.medL + 0.15, L.medR - 0.15, 0.26, Z0, ZF, '#6d8f4c');

    // Far scenery first, then a light haze over it, then everything nearby
    var FOG = 80;
    drawBuildings(0, L, FOG, 1e9);
    drawBuildings(1, L, FOG, 1e9);

    // Trees, street lights and vehicles, painted far to near
    var objs = [], k;
    for (k = Math.floor((dist + Z0) / 11); k <= Math.floor((dist + 160) / 11); k++) {
      if (hash(k, 5) < 0.25) continue;
      objs.push([k * 11 + hash(k, 6) * 4 - dist, 0, L.kerbL - 1.3, 0.85 + hash(k, 7) * 0.35, hash(k, 8)]);
    }
    for (k = Math.floor((dist + Z0) / 13); k <= Math.floor((dist + 160) / 13); k++) {
      if (hash(k, 15) < 0.35) continue;
      objs.push([k * 13 + hash(k, 16) * 4 - dist, 0, L.kerbR + 1.5, 0.85 + hash(k, 17) * 0.35, hash(k, 18)]);
    }
    for (k = Math.floor((dist + Z0) / 32); k <= Math.floor((dist + 180) / 32); k++) {
      objs.push([k * 32 + 6 - dist, 1, (L.medL + L.medR) / 2]);
    }
    LANES.forEach(function (lane, li) {
      lane.list.forEach(function (v) { objs.push([Math.max(v.z, Z0), 2, v, li]); });
    });
    objs.sort(function (a, b) { return b[0] - a[0]; });
    function drawObj(o) {
      if (o[1] === 2) { drawVehicle(o[2], o[3], L); return; }
      if (o[0] < Z0 + 0.5 || o[0] > ZF) return;
      if (o[1] === 0) drawTree(o[2], o[0], o[3], o[4]); else drawLamp(o[2], o[0]);
    }
    objs.forEach(function (o) { if (o[0] >= FOG) drawObj(o); });

    var haze = ctx.createLinearGradient(0, V.hz - H * 0.1, 0, V.hz + H * 0.04);
    haze.addColorStop(0, 'rgba(214,228,234,0)'); haze.addColorStop(0.7, 'rgba(214,228,234,.55)'); haze.addColorStop(1, 'rgba(214,228,234,0)');
    ctx.fillStyle = haze; ctx.fillRect(0, V.hz - H * 0.1, W, H * 0.14);

    drawBuildings(0, L, -1e9, FOG);
    drawBuildings(1, L, -1e9, FOG);
    objs.forEach(function (o) { if (o[0] < FOG) drawObj(o); });

    drawBars(W, H);

    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.hypot(W, H) * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.38)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  // The rider's own handlebar and hands at the bottom of the view
  function drawBars(W, H) {
    var u = Math.min(W, H * 1.45);
    ctx.save();
    ctx.translate(W / 2, H + u * 0.03);
    ctx.rotate(Math.sin(crank) * 0.004 + Math.sin(t * 0.5) * 0.003);
    ctx.fillStyle = '#26292c'; rr(-u * 0.022, -u * 0.19, u * 0.044, u * 0.22, u * 0.01); ctx.fill();
    ctx.strokeStyle = '#222528'; ctx.lineCap = 'round'; ctx.lineWidth = u * 0.026;
    ctx.beginPath(); ctx.moveTo(-u * 0.43, -u * 0.08); ctx.quadraticCurveTo(0, -u * 0.22, u * 0.43, -u * 0.08); ctx.stroke();
    circle(u * 0.12, -u * 0.165, u * 0.018, '#c5cacd');
    [-1, 1].forEach(function (sd) {
      ctx.strokeStyle = C.skin; ctx.lineWidth = u * 0.075;
      ctx.beginPath(); ctx.moveTo(sd * u * 0.62, u * 0.12); ctx.lineTo(sd * u * 0.41, -u * 0.06); ctx.stroke();
      ctx.fillStyle = '#8f6046'; ctx.beginPath(); ctx.ellipse(sd * u * 0.395, -u * 0.088, u * 0.058, u * 0.042, sd * -0.25, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = u * 0.004;
      for (var i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(sd * u * (0.395 + i * 0.022), -u * 0.12); ctx.lineTo(sd * u * (0.39 + i * 0.022), -u * 0.062); ctx.stroke(); }
    });
    ctx.restore();
  }

  // =====================================================================
  // Animation and controls
  // =====================================================================
  function step(dt) {
    t += dt;
    dist += VC * dt;
    crank += CRANK_RATE * dt;
    laneT += (state.lane - laneT) * Math.min(1, dt * 2.2);
    if (Math.abs(state.lane - laneT) < 0.002) laneT = state.lane;
    stepTraffic(dt);
  }
  function render() { renderRider(); drawView(); }

  var raf = 0, last = 0;
  function tick(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    step(dt);
    render();
    raf = requestAnimationFrame(tick);
  }
  function start() { if (!raf && playing && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  var playBtn = document.querySelector('.scene-play');
  var readout = document.querySelector('.scene-readout');
  function updatePlay() {
    if (!playBtn) return;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(!playing));
  }
  if (playBtn) playBtn.addEventListener('click', function () {
    playing = !playing; updatePlay();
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
        if (!playing) { laneT = state.lane; for (var i = 0; i < 60; i++) stepTraffic(0.1); render(); }
      });
    });
  });

  laneT = state.lane;
  for (var i = 0; i < 600; i++) step(0.1);   // let traffic build up before the first frame
  updateReadout();
  updatePlay();
  renderRider();
  resize();
  if ('ResizeObserver' in window) { var ro = new ResizeObserver(resize); ro.observe(canvas); }
  else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; if (visible) start(); else stop(); });
    io.observe(canvas);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  start();
})();
