// Thesis page: plays the Unity simulator recording for the selected treatment and shows
// that treatment's mean results from the thesis (Tables 5.6-5.8, 50 participants each).
// Treatments: T = 1 + 4 x lane + 2 x volume + speed (T1-T4 no lane, T5-T8 bicycle lane).
(function () {
  'use strict';
  var video = document.getElementById('sim-video');
  if (!video) return;

  var RESULTS = {
    1: { safety: 4.20, kerb: 0.552, speed: 5.010 },
    2: { safety: 3.24, kerb: 0.565, speed: 4.985 },
    3: { safety: 2.98, kerb: 0.545, speed: 5.085 },
    4: { safety: 1.78, kerb: 0.564, speed: 5.080 },
    5: { safety: 4.80, kerb: 0.711, speed: 5.282 },
    6: { safety: 4.38, kerb: 0.727, speed: 5.198 },
    7: { safety: 4.36, kerb: 0.726, speed: 5.229 },
    8: { safety: 3.62, kerb: 0.714, speed: 5.114 }
  };
  var WORDS = {
    lane: ['No lane', 'Bicycle lane'],
    volume: ['2,000 veh/h', '4,000 veh/h'],
    speed: ['40 km/h', '80 km/h']
  };
  var state = { lane: 1, volume: 1, speed: 0 };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var playing = !reduceMotion;
  var current = 0;

  var $ = function (id) { return document.getElementById(id); };
  var playBtn = document.querySelector('.scene-play');
  var readout = document.querySelector('.scene-readout');
  var hudHead = document.querySelector('.hud-head');
  var hudBody = $('hud-body');

  function treatment() { return 1 + 4 * state.lane + 2 * state.volume + state.speed; }

  function safetyColour(v) {
    var hue = Math.round((v - 1) / 4 * 125);       // red at 1, green at 5
    return 'hsl(' + hue + ', 62%, 48%)';
  }

  function update() {
    var n = treatment(), r = RESULTS[n];
    if (n !== current) {
      current = n;
      video.poster = 'media/sim-T' + n + '.jpg';
      video.src = 'media/sim-T' + n + '.mp4';
      video.load();
      if (playing) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
    }
    $('hud-t').textContent = 'T' + n;
    $('m-safety').textContent = r.safety.toFixed(2);
    var bar = $('m-safety-bar');
    bar.style.width = ((r.safety - 1) / 4 * 100).toFixed(1) + '%';
    bar.style.backgroundColor = safetyColour(r.safety);
    $('m-kerb').textContent = r.kerb.toFixed(2) + ' m';
    $('m-speed').textContent = r.speed.toFixed(2) + ' m/s (' + (r.speed * 3.6).toFixed(1) + ' km/h)';

    if (readout) {
      readout.textContent = '';
      var strong = document.createElement('strong');
      strong.textContent = 'T' + n + ':';
      readout.appendChild(strong);
      readout.appendChild(document.createTextNode(' ' + WORDS.lane[state.lane] + ', ' + WORDS.volume[state.volume] + ', ' + WORDS.speed[state.speed]));
    }
  }

  ['lane', 'volume', 'speed'].forEach(function (name) {
    document.querySelectorAll('input[name="' + name + '"]').forEach(function (input) {
      if (input.checked) state[name] = Number(input.value);
      input.addEventListener('change', function () { state[name] = Number(input.value); update(); });
    });
  });

  function setPlaying(on) {
    playing = on;
    if (playBtn) { playBtn.textContent = on ? 'Pause' : 'Play'; playBtn.setAttribute('aria-pressed', String(!on)); }
    if (on) { var p = video.play(); if (p && p.catch) p.catch(function () {}); } else video.pause();
  }
  if (playBtn) playBtn.addEventListener('click', function () { setPlaying(!playing); });

  if (hudHead && hudBody) hudHead.addEventListener('click', function () {
    var open = hudHead.getAttribute('aria-expanded') !== 'true';
    hudHead.setAttribute('aria-expanded', String(open));
    hudBody.hidden = !open;
  });

  // Pause the video while it is scrolled out of view
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      if (!playing) return;
      if (entries[0].isIntersecting) { var p = video.play(); if (p && p.catch) p.catch(function () {}); } else video.pause();
    });
    io.observe(video);
  }

  if (!playing) { video.removeAttribute('autoplay'); video.pause(); }
  current = 7; // the clip named in the HTML
  update();
  setPlaying(playing);
})();
