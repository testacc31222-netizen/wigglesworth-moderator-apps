/* Dotted/particle render of the Wigglesworth monkey for the Gilla-style intro.
   Samples the transparent character PNG and draws dots in the image's own
   colors (orange/blue gradient preserved, brightness boosted so dark fur
   still reads). The whole stage (dots + wordmark) drifts gently toward the
   cursor, like the Gilla monkey in the reference video; at rest it is
   perfectly centered. Static dot render (seeded jitter), redrawn on resize;
   only the stage transform animates (pointer parallax). */
(function () {
  var section = document.querySelector('.gilla-intro');
  var canvas = section && section.querySelector('.gilla-canvas');
  if (!section || !canvas) return;

  var SRC = canvas.getAttribute('data-source') || '/loader-monkey.png';
  var SAMPLE = 240;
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
    octx.clearRect(0, 0, SAMPLE, SAMPLE);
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
        var i = y * SAMPLE + x, p = i * 4;
        var a = data[p + 3];
        lum[i] = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
        rgb[i * 3] = data[p]; rgb[i * 3 + 1] = data[p + 1]; rgb[i * 3 + 2] = data[p + 2];
        if (a > 40) {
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
    var cell = Math.min((H * 1.12) / bh, (W * 1.6) / bw);
    var targetW = cell * bw, targetH = cell * bh;
    /* Face centre sits ~62% across the source bbox — anchor it to stage centre. */
    var ox = W * 0.5 - targetW * 0.62;
    var oy = targetH >= H ? -(targetH - H) * 0.3 : (H - targetH - H * 0.04);
    cell = targetW / bw;
    var rnd = mulberry32(42);

    for (var y = sample.y0; y <= sample.y1; y++) {
      for (var x = sample.x0; x <= sample.x1; x++) {
        var i = y * SAMPLE + x;
        if (!sample.inside[i]) continue;
        var Lb = Math.sqrt(sample.lum[i]);
        var r = Math.max(0.6 * dpr, cell * (0.16 + 0.44 * Lb));
        var cx = ox + (x - sample.x0 + 0.5) * cell + (rnd() - 0.5) * 0.36 * cell;
        var cy = oy + (y - sample.y0 + 0.5) * cell + (rnd() - 0.5) * 0.36 * cell;
        /* Keep the image's own colors, boosted with brightness so the
           orange/blue gradient survives; near-black cells read as dim slate. */
        var col;
        if (Lb < 0.08) {
          col = [40, 58, 84];
        } else {
          var gain = 0.55 + 0.85 * Lb, o = i * 3;
          col = [
            Math.min(255, Math.round(sample.rgb[o] * gain)),
            Math.min(255, Math.round(sample.rgb[o + 1] * gain)),
            Math.min(255, Math.round(sample.rgb[o + 2] * gain))
          ];
        }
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

  /* Pointer parallax: the stage (dotted monkey + wordmark together) eases
     a few px toward the cursor and settles back to exact center at rest,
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
