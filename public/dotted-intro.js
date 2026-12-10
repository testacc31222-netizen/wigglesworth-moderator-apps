/* Dotted/particle render of the Wigglesworth monkey for the Gilla-style intro.
   Samples the transparent character PNG, then draws a blue->white dot ramp
   (dark areas become small dim dots, bright areas become larger pale dots).
   Static render (no animation loop); redraws on resize. */
(function () {
  var section = document.querySelector('.gilla-intro');
  var canvas = section && section.querySelector('.gilla-canvas');
  if (!section || !canvas) return;

  var SRC = canvas.getAttribute('data-source') || '/loader-monkey.png';
  var SAMPLE = 240;
  var sample = null;

  var STOPS = [
    [0.0, [22, 36, 58]],
    [0.3, [24, 84, 180]],
    [0.62, [74, 150, 232]],
    [1.0, [240, 245, 250]]
  ];

  function ramp(t) {
    for (var i = 0; i < STOPS.length - 1; i++) {
      var a = STOPS[i], b = STOPS[i + 1];
      if (t >= a[0] && t <= b[0]) {
        var f = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0;
        return [
          Math.round(a[1][0] + (b[1][0] - a[1][0]) * f),
          Math.round(a[1][1] + (b[1][1] - a[1][1]) * f),
          Math.round(a[1][2] + (b[1][2] - a[1][2]) * f)
        ];
      }
    }
    return STOPS[STOPS.length - 1][1];
  }

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildSample(img) {
    var off = document.createElement('canvas');
    off.width = SAMPLE; off.height = SAMPLE;
    var octx = off.getContext('2d', { willReadFrequently: true });
    octx.clearRect(0, 0, SAMPLE, SAMPLE);
    octx.drawImage(img, 0, 0, SAMPLE, SAMPLE);
    var data;
    try { data = octx.getImageData(0, 0, SAMPLE, SAMPLE).data; }
    catch (e) { return null; }
    var lum = new Float32Array(SAMPLE * SAMPLE);
    var inside = new Uint8Array(SAMPLE * SAMPLE);
    var x0 = SAMPLE, y0 = SAMPLE, x1 = -1, y1 = -1;
    for (var y = 0; y < SAMPLE; y++) {
      for (var x = 0; x < SAMPLE; x++) {
        var i = y * SAMPLE + x, p = i * 4;
        var a = data[p + 3];
        lum[i] = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
        if (a > 40) {
          inside[i] = 1;
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    return { lum: lum, inside: inside, x0: x0, y0: y0, x1: x1, y1: y1 };
  }

  function draw() {
    if (!sample) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    var cw = section.clientWidth, ch = section.clientHeight;
    if (!cw || !ch) return;
    var W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    var bw = sample.x1 - sample.x0 + 1, bh = sample.y1 - sample.y0 + 1;
    var cell = Math.min((H * 1.12) / bh, (W * 1.6) / bw);
    var targetW = cell * bw, targetH = cell * bh;
    /* Face centre sits ~85% across the source bbox — anchor it to stage centre. */
    var ox = W * 0.5 - targetW * 0.85;
    var oy = targetH >= H ? -(targetH - H) * 0.3 : (H - targetH - H * 0.04);
    var cell = targetW / bw;
    var rnd = mulberry32(42);

    for (var y = sample.y0; y <= sample.y1; y++) {
      for (var x = sample.x0; x <= sample.x1; x++) {
        var i = y * SAMPLE + x;
        if (!sample.inside[i]) continue;
        var Lb = Math.sqrt(sample.lum[i]);
        var r = Math.max(0.6 * dpr, cell * (0.16 + 0.44 * Lb));
        var cx = ox + (x - sample.x0 + 0.5) * cell + (rnd() - 0.5) * 0.36 * cell;
        var cy = oy + (y - sample.y0 + 0.5) * cell + (rnd() - 0.5) * 0.36 * cell;
        var col = Lb < 0.08 ? [40, 58, 84] : ramp(Math.min(1, Lb * 1.15));
        ctx.globalAlpha = Lb < 0.08 ? 0.55 : (0.6 + 0.4 * Lb);
        ctx.fillStyle = 'rgb(' + col[0] + ',' + col[1] + ',' + col[2] + ')';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    section.classList.add('gilla-ready');
    canvas.classList.add('is-drawn');
  }

  var img = new Image();
  img.onload = function () {
    sample = buildSample(img);
    draw();
  };
  img.src = SRC;

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(draw, 160);
  }, { passive: true });
})();
