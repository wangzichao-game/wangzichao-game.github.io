/* Long documents (策划案、拆解、开发日志, 关于我), brought over from the old one-page portfolio:
   smooth open and close, 全部展开 / 全部收起, a reading line whose nodes light up, the side list of branches,
   tabs, covers that settle in, the 庆典 timeline, count-ups, and links that open the folded part they point into.
   Without JS every part is plain HTML that opens with a click. */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var motion = !reduced && 'IntersectionObserver' in window && !!Element.prototype.animate;
  if (motion) root.classList.add('motion');
  var nav = $('.nav');
  var EASE = 'cubic-bezier(.2,.8,.2,1)';
  function navH() { return nav ? nav.offsetHeight : 0; }
  function jump(fn) { var b = root.style.scrollBehavior; root.style.scrollBehavior = 'auto'; fn(); root.style.scrollBehavior = b; }

  /* ---------- open / close: the content cascades in (CSS), the cards around it glide to their new places ---------- */
  var SEL = 'details.br, details.panel, details.fold-body, details.idea';
  function bodyOf(d) { var s = d.firstElementChild; return s ? s.nextElementSibling : null; }
  function flipBox(d) {
    if (d.matches('details.fold-body')) { var f = d.closest('.fold'); return f ? { box: f.parentElement, self: f } : null; }
    return { box: d.parentElement, self: d };
  }
  function flip(d, mutate) {
    var fb = flipBox(d);
    if (!motion || !fb || !fb.box) { mutate(); return; }
    var vh = window.innerHeight;
    var items = Array.prototype.slice.call(fb.box.children).filter(function (el) { return el !== fb.self || fb.box.classList.contains('folds'); });
    var first = items.map(function (el) { return el.getBoundingClientRect(); });
    mutate();
    items.forEach(function (el, i) {
      var f = first[i];
      if (f.bottom < -300 || f.top > vh + 300) return;
      var l = el.getBoundingClientRect();
      var dx = f.left - l.left, dy = f.top - l.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      if (el._flip) el._flip.cancel();
      el._flip = el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 560, easing: EASE });
    });
  }
  function setOpen(d, open, instant) {
    var b = bodyOf(d);
    if (d._anim) { d._anim.cancel(); d._anim = null; }
    if (instant || !motion || !b) { d.open = open; readLines(); return; }
    d.removeAttribute('data-quiet');
    if (open) {
      flip(d, function () { d.open = true; });
      readLines();
      return;
    }
    var sum = d.firstElementChild;
    d._anim = b.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: 180, easing: 'ease-in' });
    d._anim.onfinish = function () {
      d._anim = null;
      flip(d, function () { d.open = false; });
      /* closing a long branch from its bottom: bring its title back into view */
      if (sum.getBoundingClientRect().top < navH()) jump(function () { d.scrollIntoView({ block: 'start' }); });
      readLines();
    };
  }
  document.addEventListener('click', function (e) {
    var s = e.target.closest('summary');
    if (!s || !s.parentElement || s.parentElement.tagName !== 'DETAILS') return;
    var d = s.parentElement;
    if (!d.matches(SEL)) return;
    e.preventDefault();
    var open = !d.open;
    setOpen(d, open);
    /* which parts people open (only counted on the live site; site.js skips analytics on this computer) */
    try { if (open && window._hmt) window._hmt.push(['_trackEvent', '展开', d.className.split(' ')[0], d.id || (d.closest('[id]') || {}).id || '']); } catch (er) { /* optional */ }
    /* the three idea cards sit in one row: they open and close together */
    if (d.matches('details.idea')) $$('details.idea').forEach(function (o) { if (o !== d) setOpen(o, open, true); });
  });

  /* the line beside an open branch fills as you read, and each small section's node lights up as you pass it */
  function readLines() {
    var vh = window.innerHeight, line = vh * 0.45;
    $$('details.br[open]').forEach(function (d) {
      var b = bodyOf(d);
      if (!b) return;
      var r = b.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      var p = Math.max(0, Math.min(1, (line - r.top) / Math.max(1, r.height - 40)));
      d.style.setProperty('--p', p.toFixed(3));
      $$('.ss', b).forEach(function (ss) { ss.classList.toggle('lit', ss.getBoundingClientRect().top < line); });
    });
  }

  /* 全部展开 / 全部收起 */
  $$('.toggle-all').forEach(function (btn) {
    var scope = btn.closest('.panel-body, .fold-inner, .sec-main, section');
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      $$('details.br', scope).forEach(function (d) {
        if (open && !d.open) d.setAttribute('data-quiet', '');
        if (!open) d.removeAttribute('data-quiet');
        setOpen(d, open, true);
      });
      readLines();
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.firstElementChild.textContent = open ? '全部收起' : '全部展开';
      if (!open) {
        var top = scope.getBoundingClientRect().top;
        if (top < navH()) jump(function () { scope.scrollIntoView({ block: 'start' }); });
      }
    });
  });

  /* ---------- tabs (开发日志: 5 篇日志 / 26 个版本) ---------- */
  function selectTab(tab, focus) {
    var list = tab.closest('[role="tablist"]');
    $$('[role="tab"]', list).forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var p = document.getElementById(t.getAttribute('aria-controls'));
      if (!p) return;
      var was = p.hidden;
      p.hidden = !on;
      if (on && was && motion) { p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter'); }
    });
    if (focus) tab.focus();
    readLines();
  }
  $$('[role="tablist"]').forEach(function (list) {
    var tabs = $$('[role="tab"]', list);
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { selectTab(t); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, n = null;
        if (k === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
        if (k === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
        if (k === 'Home') n = tabs[0];
        if (k === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); selectTab(n, true); }
      });
    });
  });

  /* ---------- covers settle in, the 庆典 curve draws itself, numbers count up: once, when they come into view ---------- */
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function countIn(scope) {
    $$('.count[data-to]', scope).forEach(function (c) {
      if (c._done || !motion) return;
      c._done = true;
      var to = +c.getAttribute('data-to'), t0 = null, D = 1400;
      function step(t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3);
        c.textContent = fmt(Math.round(to * e));
        if (p < 1) requestAnimationFrame(step);
      }
      c.textContent = '0';
      requestAnimationFrame(step);
    });
  }
  var shows = $$('.doc .cover, .doc .cel-tl, .doc .branches, .doc .stats');
  if (motion) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        io.unobserve(en.target);
        countIn(en.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    shows.forEach(function (el) { io.observe(el); });
  } else {
    shows.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- the side list of branches (wide screens): mark the one being read ---------- */
  var rails = $$('.doc .rail').map(function (r) {
    return { r: r, items: $$('a[data-rail]', r).map(function (a) { return { a: a, el: document.getElementById(a.getAttribute('data-rail')) }; }) };
  });
  function spy() {
    var vh = window.innerHeight, line = vh * 0.32;
    rails.forEach(function (R) {
      var rb = R.r.getBoundingClientRect();
      if (!R.r.offsetParent || rb.bottom < 0 || rb.top > vh) return;
      var act = null;
      R.items.forEach(function (it) { if (it.el && it.el.offsetParent && it.el.getBoundingClientRect().top <= line) act = it; });
      R.items.forEach(function (it) { it.a.classList.toggle('on', it === act); });
    });
  }

  /* ---------- links into folded parts: open every fold around the target, scroll, then underline where you landed ---------- */
  function reveal(el) {
    var p = el.closest('[role="tabpanel"]');
    if (p && p.hidden) { var tab = $('[aria-controls="' + p.id + '"]'); if (tab) selectTab(tab); }
    if (el.tagName === 'DETAILS' && el.matches(SEL)) setOpen(el, true, true);
    for (var a = el.parentElement; a; a = a.parentElement) if (a.tagName === 'DETAILS' && !a.open) setOpen(a, true, true);
    if (el.classList.contains('fold')) { var fb = $('details.fold-body', el); if (fb && !fb.open) setOpen(fb, true, true); }
  }
  function arrive(el) {
    if (!motion) return;
    var h = el.matches('details') ? $('summary .ttl, summary .panel-ttl', el) : $('h1, h2, h3', el);
    if (!h) return;
    h = $('.rise-t', h) || h;
    if (!h.closest('.doc')) return;
    h.classList.remove('arr'); void h.offsetWidth; h.classList.add('arr');
    setTimeout(function () { h.classList.remove('arr'); }, 1900);
  }
  function target(hash) {
    if (!hash || hash.length < 2) return null;
    try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch (e) { return null; }
  }
  function go(hash, smooth) {
    var el = target(hash);
    if (!el) return;
    reveal(el);
    requestAnimationFrame(function () {
      if (smooth && motion) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else jump(function () { el.scrollIntoView({ block: 'start' }); });
      setTimeout(function () { arrive(el); }, smooth && motion ? 650 : 120);
    });
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var h = a.getAttribute('href');
    if (!target(h)) return;
    e.preventDefault();
    try { history.pushState(null, '', h); } catch (er) { /* file:// in some browsers */ }
    go(h, true);
  });
  window.addEventListener('hashchange', function () { go(location.hash, true); });
  if (location.hash && target(location.hash)) {
    var moved = false;
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) {
      window.addEventListener(ev, function () { moved = true; }, { passive: true, once: true });
    });
    setTimeout(function () { go(location.hash, false); }, 60);
    window.addEventListener('load', function () { if (!moved) go(location.hash, false); });
  }

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { readLines(); spy(); ticking = false; });
  }, { passive: true });
  window.addEventListener('resize', function () { readLines(); spy(); });
  readLines(); spy();

  /* ---------- printing shows everything ---------- */
  var printState = [];
  window.addEventListener('beforeprint', function () {
    printState = [];
    $$('details').forEach(function (d) { printState.push([d, d.open]); d.open = true; });
    $$('[role="tabpanel"]').forEach(function (p) { printState.push([p, p.hidden, 1]); p.hidden = false; });
    shows.forEach(function (x) { x.classList.add('in'); });
  });
  window.addEventListener('afterprint', function () {
    printState.forEach(function (s) { if (s[2]) s[0].hidden = s[1]; else s[0].open = s[1]; });
  });
})();
