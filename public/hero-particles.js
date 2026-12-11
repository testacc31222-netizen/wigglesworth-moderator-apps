/* ==========================================================================
   Wigglesworth hero — point-cloud character
   Samples the supplied character art once, then paints it as a few thousand
   flickering, jittering particles. No libraries, no per-point state changes.
   The photo stays hidden until the first particle frame is painted (no flash
   of the plain image); it is only shown again if sampling fails/times out.
   The dots follow the pointer immediately: the follow point tracks the
   mouse with no lag, nearby dots (within PRADIUS) swell inside a visible
   soft circle and are gently nudged toward the cursor, and the whole
   cloud turns toward the mouse in pseudo-3D (per-dot depth, yaw/pitch,
   perspective) like the reference point cloud. No scattering, no glow
   spam — just the one reference circle.
   ========================================================================== */
(function () {
  var stage = document.querySelector('body.cinema-page .eye-stage');
  var canvas = stage && stage.querySelector('.hero-particles');
  var img = stage && stage.querySelector('.eye-character');
  if (!stage || !canvas || !img) return;

  var ctx = null;
  try { ctx = canvas.getContext('2d', { alpha: true, desynchronized: true }); } catch (e) {}
  if (!ctx) { stage.classList.add('no-particles'); return; }

  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var W = 0, H = 0, dpr = 1;
  var NX = null, NY = null, SZ = null, BS = null, GROUP = null;
  var DEST = 0, CX = 0, CY = 0;
  var COLORS = [];
  var count = 0, frame = 0, raf = 0, last = 0, started = false;
  var visible = true, dead = false;
  /* pointer follow (disabled under reduced motion):
     px,py = raw target; fx,fy tracked immediately (no lag);
     fStr = 0..1 influence, fades in/out quickly */
  var pointerOn = false, px = -9999, py = -9999;
  var fx = -9999, fy = -9999, fStr = 0;
  var PRADIUS = window.innerWidth < 700 ? 190 : 300;
  var PR2 = PRADIUS * PRADIUS;
  var bootTimer = 0;
  var JX = null, JY = null, SIN = null;

  /* ---------- lookup tables ------------------------------------------------ */
  SIN = new Float32Array(256);
  for (var s = 0; s < 256; s++) SIN[s] = 0.5 + 0.5 * Math.sin((s / 256) * Math.PI * 2);

  JX = new Float32Array(64);
  JY = new Float32Array(64);
  for (var j = 0; j < 64; j++) {
    JX[j] = Math.random() * 2 - 1;
    JY[j] = Math.random() * 2 - 1;
  }

  var JITTER = window.innerWidth < 700 ? 0.55 : 0.9;

  /* ---------- sample the artwork ------------------------------------------ */
  function sample() {
    var nw = img.naturalWidth || img.width;
    var nh = img.naturalHeight || img.height;
    if (!nw || !nh) return false;

    var off = document.createElement('canvas');
    off.width = nw;
    off.height = nh;
    var octx = off.getContext('2d');
    if (!octx) return false;

    try {
      octx.drawImage(img, 0, 0, nw, nh);
    } catch (e) {
      return false;
    }

    var data;
    try {
      data = octx.getImageData(0, 0, nw, nh).data;
    } catch (e) {
      return false;
    }

    var mobile = window.innerWidth < 700;
    var target = mobile ? 12000 : 26000;
    var step = Math.max(3, Math.round(Math.sqrt((nw * nh * 0.52) / target)));
    var raw = [];

    for (var y = 0; y < nh; y += step) {
      for (var x = 0; x < nw; x += step) {
        var i = (y * nw + x) * 4;
        var a = data[i + 3];
        if (a < 48) continue;
        var r = data[i], g = data[i + 1], b = data[i + 2];
        var luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma < 9) continue;

        var warm = r > b * 1.12 && r > 58;
        var band = luma > 168 ? 3 : luma > 92 ? 2 : luma > 38 ? 1 : 0;
        /* pseudo-depth: an ellipse over the figure gives the point cloud a
           front (face/chest, nz near 1) and a back (silhouette edges, nz
           slightly negative), which the painter turns/perspectives like a
           real 3D point cloud, as in the reference */
        var nnx = x / nw, nny = y / nh;
        var ex = (nnx - 0.5) / 0.36, ey = (nny - 0.42) / 0.48;
        var e2 = ex * ex + ey * ey;
        var nz = e2 < 1 ? Math.sqrt(1 - e2) : -0.3 * Math.min(1, Math.sqrt(e2) - 1);
        raw.push({
          nx: nnx,
          ny: nny,
          nz: nz,
          r: r, g: g, b: b,
          bucket: (warm ? 4 : 0) + band,
          size: 0.82 + Math.random() * 1.28
        });
      }
    }

    if (raw.length < 250) return false;

    /* keep the point count predictable without changing density unevenly */
    if (raw.length > target) {
      var keep = target / raw.length;
      var thinned = [];
      for (var k = 0; k < raw.length; k++) {
        if (Math.random() < keep) thinned.push(raw[k]);
      }
      raw = thinned;
    }

    /* average the colors per batch so we set fillStyle only 8 times a frame */
    var sum = [], n = [];
    for (var c = 0; c < 8; c++) { sum.push([0, 0, 0]); n.push(0); }
    for (var p = 0; p < raw.length; p++) {
      var q = raw[p];
      sum[q.bucket][0] += q.r;
      sum[q.bucket][1] += q.g;
      sum[q.bucket][2] += q.b;
      n[q.bucket]++;
    }

    COLORS = [];
    for (var d = 0; d < 8; d++) {
      if (!n[d]) { COLORS.push('rgba(255,255,255,0)'); continue; }
      var ar = sum[d][0] / n[d], ag = sum[d][1] / n[d], ab = sum[d][2] / n[d];
      var al = 0.299 * ar + 0.587 * ag + 0.114 * ab;
      var cr = Math.min(255, Math.round(ar * 1.18));
      var cg = Math.min(255, Math.round(ag * 1.18));
      var cb = Math.min(255, Math.round(ab * 1.18));
      /* lift the darkest fur toward the ice-blue of the reference cloud */
      if (al < 82) {
        var t = 1 - al / 82;
        cr = Math.round(cr * (1 - t * 0.22) + 96 * t);
        cg = Math.round(cg * (1 - t * 0.22) + 154 * t);
        cb = Math.round(cb * (1 - t * 0.22) + 222 * t);
      }
      COLORS.push('rgba(' + cr + ',' + cg + ',' + cb + ',0.95)');
    }

    raw.sort(function (a, b) { return a.bucket - b.bucket; });

    count = raw.length;
    NX = new Float32Array(count);
    NY = new Float32Array(count);
    SZ = new Float32Array(count);
    BS = new Float32Array(count);
    GROUP = new Uint8Array(count);
    for (var m = 0; m < count; m++) {
      GROUP[m] = raw[m].bucket;
      BS[m] = raw[m].size;
      NX[m] = raw[m].nx;
      NY[m] = raw[m].ny;
      SZ[m] = raw[m].nz;
    }
    img.__points = raw;
    return true;
  }

  /* ---------- layout ------------------------------------------------------- */
  function layout() {
    if (dead) return;
    var rect = stage.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';

    var pts = img.__points;
    if (!pts) return;

    /* screen mapping is applied per frame in paint() (it rotates/projects
       the normalized cloud in 3D), so layout only records dest/centre */
    DEST = Math.min(H * 1.09, W * 1.45);
    CX = W / 2;
    CY = H * 0.46;
  }

  /* ---------- painting ----------------------------------------------------- */
  function paint() {
    /* follow point tracks the mouse immediately (no lag); influence fades
       in/out quickly so it never feels delayed */
    if (!reduce && pointerOn) {
      fx = px; fy = py;
      fStr = Math.min(1, fStr + 0.25);
    } else if (fStr > 0.002) {
      fStr *= 0.8;
      if (fStr <= 0.002) fStr = 0;
    } else {
      fStr = 0;
    }
    /* The cloud turns toward the cursor in 3D, immediately: yaw/pitch from
       the mouse's offset from centre, projected with perspective so front
       dots (face/chest) swing further and read larger than the edges —
       the depth feel of the reference point cloud. Fades back to front
       when the mouse leaves. */
    var gx = 0, gy = 0, cosY = 1, sinY = 0, cosX = 1, sinX = 0;
    if (fStr > 0.01 && fx > -9000) {
      var nx = Math.max(-1, Math.min(1, (fx - W * 0.5) / Math.max(1, W * 0.5)));
      var ny = Math.max(-1, Math.min(1, (fy - H * 0.5) / Math.max(1, H * 0.5)));
      gx = nx * Math.min(26, W * 0.028) * fStr;
      gy = ny * Math.min(16, H * 0.022) * fStr;
      var angY = nx * 0.38 * fStr;
      var angX = -ny * 0.2 * fStr;
      cosY = Math.cos(angY); sinY = Math.sin(angY);
      cosX = Math.cos(angX); sinX = Math.sin(angX);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    /* the big circle from the reference: a soft disc of light around the
       cursor (dots inside additionally swell, below). Drawn under the
       dots; the crisp ring is stroked over them at the end */
    if (fStr > 0.01 && fx > -9000) {
      var disc = ctx.createRadialGradient(fx + gx, fy + gy, 0, fx + gx, fy + gy, PRADIUS);
      disc.addColorStop(0, 'rgba(170,212,248,' + (0.13 * fStr).toFixed(3) + ')');
      disc.addColorStop(0.7, 'rgba(140,190,235,' + (0.05 * fStr).toFixed(3) + ')');
      disc.addColorStop(1, 'rgba(140,190,235,0)');
      ctx.fillStyle = disc;
      ctx.beginPath();
      ctx.arc(fx + gx, fy + gy, PRADIUS, 0, 6.2832);
      ctx.fill();
    }

    var current = -1;
    for (var i = 0; i < count; i++) {
      var g = GROUP[i];
      if (g !== current) {
        current = g;
        ctx.fillStyle = COLORS[g] || 'rgba(255,255,255,.8)';
      }

      var tw = SIN[(i * 13 + frame * (2 + (i & 3))) & 255];
      if (tw < 0.12) continue;

      var size = BS[i] * (0.74 + 0.78 * tw);
      var jx = JX[(i + frame * 5) & 63] * JITTER;
      var jy = JY[(i * 3 + frame * 7) & 63] * JITTER;

      /* project the normalized point through the 3D turn: rotate around
         Y then X, then perspective-divide (front dots loom larger) */
      var lx = NX[i] - 0.5, ly = NY[i] - 0.5, lz = SZ[i] * 0.34;
      var rx1 = lx * cosY + lz * sinY;
      var rz1 = -lx * sinY + lz * cosY;
      var ry2 = ly * cosX - rz1 * sinX;
      var rz2 = ly * sinX + rz1 * cosX;
      var persp = reduce ? 1 : 2.2 / (2.2 - rz2);
      var x = CX + rx1 * persp * DEST + jx;
      var y = CY + ry2 * persp * DEST + jy;
      size *= persp;

      /* dots near the followed point are drawn gently toward it, and
         swell inside the circle so the disc reads in the dots too */
      if (fStr > 0.01 && fx > -9000) {
        var dx = fx - x, dy = fy - y;
        var d2 = dx * dx + dy * dy;
        if (d2 < PR2) {
          var dist = Math.sqrt(d2) || 1;
          var fall = 1 - dist / PRADIUS;
          var pull = fall * fall * 9 * fStr;
          x += (dx / dist) * pull;
          y += (dy / dist) * pull;
          size *= 1 + fall * fall * 0.85 * fStr;
        }
      }

      ctx.fillRect(x + gx, y + gy, size, size);
    }

    /* crisp edge of the circle, over the dots */
    if (fStr > 0.01 && fx > -9000) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(205,232,252,' + (0.38 * fStr).toFixed(3) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(fx + gx, fy + gy, PRADIUS, 0, 6.2832);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function show() {
    if (bootTimer) { clearTimeout(bootTimer); bootTimer = 0; }
    stage.classList.remove('no-particles');
    if (!stage.classList.contains('is-particles')) {
      stage.classList.add('is-particles');
    }
  }

  /* sampling failed / image never arrived: reveal the photo (only path
     that shows it; the common case paints particles before any photo) */
  function fallback() {
    if (started) return;
    stage.classList.remove('is-particles');
    stage.classList.add('no-particles');
  }

  function tick(ts) {
    if (dead) return;
    raf = 0;
    if (!visible || document.hidden) return;
    if (ts - last < 33) {
      raf = requestAnimationFrame(tick);
      return;
    }
    last = ts;
    frame++;
    paint();
    raf = requestAnimationFrame(tick);
  }

  function start() {
    if (dead || reduce) return;
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  /* ---------- init --------------------------------------------------------- */
  function init() {
    if (dead) { fallback(); return; }
    if (!sample()) { fallback(); return; }
    layout();
    paint();
    show();
    started = true;
    if (reduce) return; /* static single frame */
    start();
  }

  function boot() {
    if (started || dead) return;
    booted = true;
    init();
  }
  var booted = false;

  if (img.complete && (img.naturalWidth || img.width)) {
    boot();
  } else {
    img.addEventListener('load', boot, { once: true });
    img.addEventListener('error', function () { dead = true; fallback(); }, { once: true });
    /* if the image stalls, don't leave a black void forever */
    bootTimer = setTimeout(function () {
      if (!started) fallback();
    }, 5000);
  }

  /* ---------- pointer follow (immediate, gentle) -------------------------- */
  if (!reduce) {
    var setPointer = function (e) {
      var rect = stage.getBoundingClientRect();
      px = e.clientX - rect.left;
      py = e.clientY - rect.top;
      if (fx < -9000) { fx = px; fy = py; }
      pointerOn = true;
      /* no immediate paint: the rAF loop picks up px,py this frame (no lag) */
      if (started && visible && !document.hidden) start();
    };
    stage.addEventListener('pointermove', setPointer, { passive: true });
    stage.addEventListener('pointerdown', setPointer, { passive: true });
    stage.addEventListener('pointerleave', function () {
      pointerOn = false; /* fStr decays inside paint() over several frames */
      if (started && visible && !document.hidden) start();
    }, { passive: true });
    stage.addEventListener('pointercancel', function () {
      pointerOn = false;
    }, { passive: true });
  }

  /* pause whenever the character is off-screen or the tab is hidden */
  if ('IntersectionObserver' in window) {
    try {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible && !reduce) start();
        else stop();
      }, { threshold: 0 }).observe(stage);
    } catch (e) {}
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
    else if (visible && !reduce) start();
  });

  /* resize: remap the existing points (no expensive re-sample) */
  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (!started) return;
      layout();
      frame++;
      paint();
      if (!reduce && visible && !document.hidden) start();
    }, 180);
  }, { passive: true });

  /* the old cinema handler scrolls by (hero height - viewport) = 0 on a
     100svh hero, so take over the cue and go to the first real section */
  document.addEventListener('click', function (e) {
    var cue = e.target && e.target.closest ? e.target.closest('.eye-scroll') : null;
    if (!cue) return;
    var target = document.getElementById('game-world');
    if (!target) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    try {
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    } catch (err) {
      target.scrollIntoView();
    }
  }, true);
})();
