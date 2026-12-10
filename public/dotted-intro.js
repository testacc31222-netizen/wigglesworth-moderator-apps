/* Dotted/particle render of the Wigglesworth wiggler for the Gilla-style intro.
   Samples the dark logo image, treating near-black as outside. Dots keep the
   image's own orange-left / blue-right rim light and get brighter with
   luminance, so the silhouette reads as a glowing particle body on black.
   Static dot render (seeded jitter), redrawn on resize; only the stage
   transform animates (pointer parallax, like the Gilla reference video). */
(function () {
  var section = document.querySelector('.gilla-intro');
  var canvas = section && section.querySelector('.gilla-canvas');
  if (!section || !canvas) return;

  var SRC = canvas.getAttribute('data-source') || '/wigglesworth-wiggler.png';
  var SAMPLE = 240;
  var THRESH = 16; /* max-channel cutoff: pure black background stays out */
  var sample = null;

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
    octx.fillStyle = '#000';
    octx.fillRect(0, 0, SAMPLE, SAMPLE);
    octx.drawImage(img, 0, 0, SAMPLE, SAMPLE);
    var data;
    try { data = octx.getImageData(0, 0, SAMPLE, SAMPLE).data; }
    catch (e) { return null; }
    var lum = new Float32Array(SAMPLE * SAMPLE);
    var rgb = new Uint8Array(SAMPLE * SAMPLE * 3);
    var inside = new Uint8Array(SAMPLE * SAMPLE);
    var x0 = SAMPLE, y0 = SAMPLE, x1 = -1, y1 = -1;
    for (var y = 0; y < SAMPLE; y++) {
      for (var x = 0; x < SAMPLE; x++) {
        var i = y * SAMPLE + x, p = i * 4, o = i * 3;
        var r = data[p], g = data[p + 1], b = data[p + 2];
        rgb[o] = r; rgb[o + 1] = g; rgb[o + 2] = b;
        lum[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        if (Math.max(r, g, b) > THRESH) {
          inside[i] = 1;
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    return { lum: lum, rgb: rgb, inside: inside, x0: x0, y0: y0, x1: x1, y1: y1 };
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
    var cell = Math.min((H * 1.06) / bh, (W * 1.7) / bw);
    var targetW = cell * bw, targetH = cell * bh;
    var ox = W * 0.5 - targetW * 0.5;
    var oy = targetH >= H ? -(targetH - H) * 0.32 : (H - targetH - H * 0.03);
    cell = targetW / bw;
    var rnd = mulberry32(42);

    for (var y = sample.y0; y <= sample.y1; y++) {
      for (var x = sample.x0; x <= sample.x1; x++) {
        var i = y * SAMPLE + x;
        if (!sample.inside[i]) continue;
        var Lb = Math.pow(sample.lum[i], 0.42);
        var r = Math.max(0.55 * dpr, cell * (0.14 + 0.5 * Lb));
        var cx = ox + (x - sample.x0 + 0.5) * cell + (rnd() - 0.5) * 0.4 * cell;
        var cy = oy + (y - sample.y0 + 0.5) * cell + (rnd() - 0.5) * 0.4 * cell;
        /* Own colours (orange rim left, blue rim right), brightness lifted,
           blended toward midnight slate in the dark body so it never goes muddy. */
        var gain = 0.95 + 1.35 * Lb, o = i * 3;
        var wr = 0.2 + 0.8 * Lb;
        var cr = Math.min(255, sample.rgb[o] * gain);
        var cg = Math.min(255, sample.rgb[o + 1] * gain);
        var cb = Math.min(255, sample.rgb[o + 2] * gain);
        var col = [
          Math.round(cr * wr + 26 * (1 - wr)),
          Math.round(cg * wr + 40 * (1 - wr)),
          Math.round(cb * wr + 62 * (1 - wr))
        ];
        ctx.globalAlpha = 0.68 + 0.32 * Lb;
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

  /* Pointer parallax: the stage (dotted wiggler + wordmark together) eases a
     few px toward the cursor and settles back to exact center at rest,
     mirroring the Gilla reference. Fine pointers only; off for reduced motion. */
  var stage = section.querySelector('.gilla-stage');
  var finePointer = window.matchMedia && window.matchMedia('(pointer:fine)').matches;
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (stage && finePointer && !reducedMotion) {
    var tx = 0, ty = 0, cx = 0, cy = 0, raf = null;
    function tick() {
      cx += (tx - cx) * 0.07;
      cy += (ty - cy) * 0.07;
      stage.style.transform = 'translate3d(' + cx.toFixed(2) + 'px,' + cy.toFixed(2) + 'px,0)';
      if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = null;
      }
    }
    window.addEventListener('pointermove', function (e) {
      var nx = (e.clientX / window.innerWidth) - 0.5;
      var ny = (e.clientY / window.innerHeight) - 0.5;
      tx = nx * 32;   /* ±16px */
      ty = ny * 18;   /* ±9px */
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
  }
})();
