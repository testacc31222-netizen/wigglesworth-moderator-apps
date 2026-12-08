/* Additive visual-polish observer.
 *
 * This file never changes text, handlers, IDs, hidden state, or inline styles
 * owned by app.js / signin.js / staff-profiles.js. It only adds marker classes
 * that public/polish.css animates, and observes a few read-only state changes.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  if (root.classList.contains('polish-ready')) return;
  root.classList.add('polish-ready');

  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (reduced) {
    root.classList.add('polish-reduced');
    return;
  }

  var REVEAL = [
    '.section', '.section-head', '.section-header', '.panel', '.card',
    '.faq-item', '.role-row', '.team-card', '.team-featured',
    '.submission', '.ticket-row', '.arow', '.app', '.stat', '.stat-card',
    '.feature-card', '.form-section', '.dashboard-card', '.showcase-card',
    '.contact-card', '.announce', '.rule-card', '.info-card',
    '.portal-section-heading', '.portal-feature-labels > div', '.portal-process-strip > div',
    '.portal-status-copy', '.portal-status-form', '.community-note', '.showcase-film',
    '.team-section header', '.campaign-ending > div', '.journey-config'
  ].join(',');

  var COUNTERS = '#cdD,#cdH,#cdM,#cdS,#stat0,#subCount,#ticketCount,#reportCount,.role-count';

  var seenReveal = new WeakSet();
  var seenFaq = new WeakSet();
  var seenCounter = new WeakSet();
  var seenModal = new WeakSet();
  var io = null;
  var scheduled = false;

  try {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('ww-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -4% 0px' });
  } catch (_) { io = null; }

  function shouldSkip(el) {
    if (!el || !el.classList) return true;
    if (el.closest('#loader')) return true;
    if (el.closest('#editor') && document.body.classList.contains('design-on')) return true;
    return false;
  }

  function watchReveals(scope) {
    if (!io) return;
    var nodes = scope.querySelectorAll ? scope.querySelectorAll(REVEAL) : [];
    Array.prototype.forEach.call(nodes, function (el) {
      if (seenReveal.has(el) || shouldSkip(el)) return;
      seenReveal.add(el);
      el.classList.add('ww-reveal');
      io.observe(el);
    });
  }

  function popCounter(el) {
    el.classList.remove('ww-count-pop');
    // Force a reflow so repeated changes restart the animation.
    void el.offsetWidth;
    el.classList.add('ww-count-pop');
    window.setTimeout(function () { el.classList.remove('ww-count-pop'); }, 620);
  }

  function watchCounters(scope) {
    var nodes = scope.querySelectorAll ? scope.querySelectorAll(COUNTERS) : [];
    Array.prototype.forEach.call(nodes, function (el) {
      if (seenCounter.has(el) || shouldSkip(el)) return;
      seenCounter.add(el);
      var mo = new MutationObserver(function () { popCounter(el); });
      mo.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  function watchFaq(scope) {
    var nodes = scope.querySelectorAll ? scope.querySelectorAll('details.faq-item') : [];
    Array.prototype.forEach.call(nodes, function (d) {
      if (seenFaq.has(d)) return;
      seenFaq.add(d);
      d.addEventListener('toggle', function () {
        var cls = d.open ? 'ww-faq-opening' : 'ww-faq-closing';
        d.classList.remove('ww-faq-opening', 'ww-faq-closing');
        void d.offsetWidth;
        d.classList.add(cls);
        window.setTimeout(function () { d.classList.remove(cls); }, 460);
      });
    });
  }

  // The code modal's display is owned by app.js. Watch it read-only and
  // animate only the inner .dlg — never touch style.display itself.
  function watchModals(scope) {
    var nodes = scope.querySelectorAll ? scope.querySelectorAll('#codeModal, dialog') : [];
    Array.prototype.forEach.call(nodes, function (host) {
      if (seenModal.has(host)) return;
      seenModal.add(host);
      var dlg = host.classList && host.classList.contains('dlg') ? host : host.querySelector('.dlg');
      if (!dlg) return;
      var sync = function () {
        var open = host.tagName === 'DIALOG'
          ? host.hasAttribute('open')
          : /flex/i.test(host.style.display || '');
        dlg.classList.toggle('ww-modal-open', !!open);
      };
      sync();
      var mo = new MutationObserver(sync);
      mo.observe(host, { attributes: true, attributeFilter: ['style', 'open'] });
    });
  }

  function scan(scope) {
    watchReveals(scope);
    watchCounters(scope);
    watchFaq(scope);
    watchModals(scope);
  }

  function scheduleScan() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () {
      scheduled = false;
      scan(document);
    });
  }

  scan(document);

  // Only observe structural/class state. characterData is handled by the
  // narrowly scoped counter observers above, never globally.
  var mo = new MutationObserver(scheduleScan);
  mo.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'hidden', 'open', 'aria-current', 'aria-selected', 'style']
  });

  // Re-scan once the app's own boot chain has finished.
  window.addEventListener('load', scheduleScan);
})();
