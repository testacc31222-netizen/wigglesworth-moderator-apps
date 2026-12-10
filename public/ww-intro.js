/* Wigglesworth cinematic opening controller.
   - Plays once per browser session (replay with ?intro=1, disable with ?intro=0)
   - Hard, guaranteed exit: skip button, Esc, intentional scroll, timer, CSS failsafe
   - Never traps the page: if this file fails, CSS hides the overlay after 9s
   - Dust is the only canvas work; skipped for reduced motion. */
(function () {
  var el = document.getElementById('wwIntro');
  if (!el) return;

  var root = document.documentElement;
  var skip = document.getElementById('wwSkip');
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var params = new URLSearchParams(window.location.search);
  var force = params.get('intro');
  var done = false;
  var dustRaf = 0;
  var autoTimer = 0;

  function seen() {
    try { return sessionStorage.getItem('ww_intro_seen') === '1'; } catch (e) { return false; }
  }
  function markSeen() {
    try { sessionStorage.setItem('ww_intro_seen', '1'); } catch (e) {}
  }

  /* Already seen this session (or explicitly disabled): drop the overlay and
     leave the page exactly as it was before this feature existed. */
  if (force === '0' || (seen() && force !== '1')) {
    el.parentNode && el.parentNode.removeChild(el);
    root.classList.remove('ww-intro-lock');
    return;
  }

  /* ---- dust ------------------------------------------------------------- */
  function startDust() {
    var canvas = el.querySelector('.ww-dust');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var COLORS = [[212, 158, 116], [176, 214, 240], [232, 240, 248]];
    var W = 0, H = 0, dpr = 1, parts = [], t0 = 0;

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = el.clientWidth || window.innerWidth;
      H = el.clientHeight || window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      var n = W < 640 ? 26 : W < 1100 ? 42 : 62;
      parts = [];
      for (var i = 0; i < n; i++) {
        parts.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 0.55 + Math.random() * 1.5,
          vy: -(4 + Math.random() * 13) / 60,
          a: 0.07 + Math.random() * 0.32,
          c: COLORS[i % 3],
          ph: Math.random() * 6.283,
          amp: 0.35 + Math.random() * 1.1
        });
      }
    }

    function frame(ts) {
      if (!t0) t0 = ts;
      var t = ts / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.y += p.vy;
        if (p.y < -8) { p.y = H + 8; p.x = Math.random() * W; }
        var x = p.x + Math.sin(t * 0.55 + p.ph) * p.amp * 7;
        ctx.globalAlpha = Math.max(0, p.a * (0.62 + 0.38 * Math.sin(t * 0.8 + p.ph)));
        ctx.fillStyle = 'rgb(' + p.c[0] + ',' + p.c[1] + ',' + p.c[2] + ')';
        ctx.beginPath();
        ctx.arc(x, p.y, p.r, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      dustRaf = requestAnimationFrame(frame);
    }

    size();
    window.addEventListener('resize', size, { passive: true });
    dustRaf = requestAnimationFrame(frame);
  }

  function stopDust() {
    if (dustRaf) cancelAnimationFrame(dustRaf);
    dustRaf = 0;
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopDust();
    else if (!done && !reduce && !dustRaf) startDust();
  });

  /* ---- exit ------------------------------------------------------------- */
  function dismiss() {
    if (done) return;
    done = true;
    clearTimeout(autoTimer);
    markSeen();
    stopDust();

    el.classList.add('is-out');
    el.setAttribute('aria-hidden', 'true');
    if (skip) { skip.disabled = true; skip.tabIndex = -1; }
    try { document.removeEventListener('keydown', onKey); } catch (e) {}

    /* The opening replaces the old loading curtain: finish it out of sight so
       it can never appear as a second intro, and release the page scroll. */
    var loader = document.getElementById('loader');
    try { document.body.style.overflow = ''; } catch (e) {}
    root.classList.remove('ww-intro-lock');
    try { if (typeof window.openLoader === 'function') window.openLoader(); } catch (e) {}
    if (loader) {
      loader.classList.add('open');
      loader.style.visibility = 'hidden';
      loader.style.pointerEvents = 'none';
    }
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}

    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 950);
  }

  function onKey(e) {
    if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); dismiss(); }
  }

  if (skip) {
    skip.addEventListener('click', function (e) { e.preventDefault(); dismiss(); });
  }
  document.addEventListener('keydown', onKey);

  /* Any clear intent to move into the site ends the intro immediately. */
  window.addEventListener('wheel', function () { if (!done) dismiss(); }, { passive: true, once: true });
  window.addEventListener('touchstart', function () { if (!done) dismiss(); }, { passive: true, once: true });

  if (!reduce) startDust();

  /* deterministic end of the sequence (the stage settles ~3.1s in) */
  autoTimer = setTimeout(dismiss, reduce ? 2400 : 5000);
})();
