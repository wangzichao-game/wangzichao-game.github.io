/* Shared behaviour for every page: video pop-up, image viewer, hero loop, visit stats, analytics events. */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function track(cat, act, label) {
    try { if (window._hmt) window._hmt.push(['_trackEvent', cat, act, label || '']); } catch (e) { /* optional */ }
  }

  /* overlay helpers */
  var lastFocus = null;
  function openOv(ov) { lastFocus = document.activeElement; ov.hidden = false; document.body.style.overflow = 'hidden'; var x = $('.x', ov); if (x) x.focus(); }
  function closeOv(ov) {
    ov.hidden = true; document.body.style.overflow = '';
    $$('video', ov).forEach(function (v) { v.pause(); v.removeAttribute('src'); v.load(); });
    if (lastFocus) lastFocus.focus();
  }

  /* video pop-up: <a data-video="m/x.mp4" data-poster="m/x.jpg"> */
  var vov = document.createElement('div');
  vov.className = 'ov'; vov.hidden = true; vov.setAttribute('role', 'dialog'); vov.setAttribute('aria-modal', 'true'); vov.setAttribute('aria-label', '播放视频');
  vov.innerHTML = '<button type="button" class="x">关闭 ✕</button><video controls playsinline preload="auto"></video>';
  document.body.appendChild(vov);
  var vEl = $('video', vov);
  $$('[data-video]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      vEl.poster = a.getAttribute('data-poster') || '';
      vEl.src = a.getAttribute('data-video');
      openOv(vov);
      var p = vEl.play(); if (p && p.catch) p.catch(function () {});
      track('视频', '播放', a.getAttribute('data-video'));
    });
  });
  $('.x', vov).addEventListener('click', function () { closeOv(vov); });
  vov.addEventListener('click', function (e) { if (e.target === vov) closeOv(vov); });

  /* image viewer: links with data-lb inside the same [data-lb-group] become a set;
     in the long documents every picture marked data-zoom opens too, with the other pictures of its branch */
  var lov = document.createElement('div');
  lov.className = 'ov'; lov.hidden = true; lov.setAttribute('role', 'dialog'); lov.setAttribute('aria-modal', 'true'); lov.setAttribute('aria-label', '查看大图');
  lov.innerHTML = '<button type="button" class="x">关闭 ✕</button><button type="button" class="nv p" aria-label="上一张">‹</button><figure><img alt=""><figcaption></figcaption></figure><button type="button" class="nv n" aria-label="下一张">›</button>';
  document.body.appendChild(lov);
  var set = [], idx = 0;
  function show(i) {
    idx = (i + set.length) % set.length;
    var a = set[idx], isImg = a.tagName === 'IMG', im = isImg ? a : $('img', a), big = $('figure img', lov);
    var fig = isImg ? a.closest('figure') : null, fc = fig ? $('figcaption', fig) : null;
    big.src = isImg ? (a.currentSrc || a.src) : a.getAttribute('href');
    big.alt = im ? im.alt : '';
    big.className = fig && fig.classList.contains('pix') ? 'pix' : '';
    $('figcaption', lov).textContent = isImg ? (fc ? fc.textContent : a.alt) : (a.getAttribute('data-cap') || (im ? im.alt : ''));
    $('.nv.p', lov).hidden = $('.nv.n', lov).hidden = set.length < 2;
  }
  document.addEventListener('click', function (e) {
    var img = e.target.closest('img[data-zoom]');
    if (!img || img.closest('summary')) return;
    e.preventDefault();
    var g = img.closest('.br-body') || img.closest('.art-wall, .idea-body, .fold-inner, .doc') || document.body;
    set = $$('img[data-zoom]', g).filter(function (x) { return x.offsetParent !== null; });
    if (set.indexOf(img) < 0) set = [img];
    show(set.indexOf(img));
    openOv(lov);
  });
  $$('a[data-lb]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var g = a.closest('[data-lb-group]');
      set = g ? $$('a[data-lb]', g) : [a];
      show(set.indexOf(a));
      openOv(lov);
    });
  });
  $('.x', lov).addEventListener('click', function () { closeOv(lov); });
  $('.nv.p', lov).addEventListener('click', function () { show(idx - 1); });
  $('.nv.n', lov).addEventListener('click', function () { show(idx + 1); });
  lov.addEventListener('click', function (e) { if (e.target === lov || e.target.tagName === 'FIGURE') closeOv(lov); });
  document.addEventListener('keydown', function (e) {
    if (!lov.hidden) {
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'ArrowRight') show(idx + 1);
    }
    if (e.key === 'Escape') { if (!lov.hidden) closeOv(lov); if (!vov.hidden) closeOv(vov); }
  });

  /* hero loop: muted background video; still picture when the visitor prefers less motion */
  var hv = $('.hero video');
  if (hv) {
    if (reduced) { hv.removeAttribute('autoplay'); hv.pause(); }
    else if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { var p = hv.play(); if (p && p.catch) p.catch(function () {}); } else hv.pause(); });
      }).observe(hv);
    }
  }

  /* hero menu: works like a game's title menu (hover or arrow keys move the cursor) */
  var menu = $('.menu');
  if (menu) {
    var items = $$('a', menu);
    var mark = function (a) { items.forEach(function (x) { x.classList.toggle('on', x === a); }); };
    items.forEach(function (a) {
      a.addEventListener('mouseenter', function () { mark(a); });
      a.addEventListener('focus', function () { mark(a); });
    });
    menu.addEventListener('keydown', function (e) {
      var i = items.indexOf(document.activeElement);
      if (i < 0 || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      e.preventDefault();
      items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
    });
  }

  /* a link to #log (or to anything inside closed details) opens it, and every fold around it */
  var hashEl = function () {
    if (!location.hash || location.hash.length < 2) return null;
    try { return document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { return null; }
  };
  var openTarget = function () {
    var el = hashEl();
    if (!el) return;
    var d = el.matches('details') ? el : (el.querySelector('details.log') || el.closest('details'));
    for (; d; d = d.parentElement ? d.parentElement.closest('details') : null) d.open = true;
  };
  openTarget(); window.addEventListener('hashchange', openTarget);

  /* arriving from a link like hunting.html#d4: jump straight to the target (no smooth scroll, which some
     browsers never finish on load), and again once the page has loaded, unless the visitor has scrolled */
  var moved = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) {
    window.addEventListener(ev, function () { moved = true; }, { passive: true, once: true });
  });
  var arrive = function () {
    var el = hashEl();
    if (moved || !el) return;
    var h = document.documentElement, sb = h.style.scrollBehavior;
    h.style.scrollBehavior = 'auto'; el.scrollIntoView(); h.style.scrollBehavior = sb;
  };
  arrive(); window.addEventListener('load', arrive);

  /* home page: the HUD numbers count up the first time they come into view */
  var hud = $('.hud');
  if (hud && !reduced && 'IntersectionObserver' in window && hud.getBoundingClientRect().top > window.innerHeight) {
    var nums = $$('b', hud).map(function (b) {
      var node = b.firstChild, txt = node && node.nodeValue ? node.nodeValue.trim() : '';
      return { node: node, to: parseFloat(txt), dec: (txt.split('.')[1] || '').length };
    }).filter(function (x) { return x.node && !isNaN(x.to); });
    nums.forEach(function (x) { x.node.nodeValue = (0).toFixed(x.dec); });
    var hio = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      hio.disconnect();
      var t0 = performance.now();
      (function tick(t) {
        var p = Math.min(1, Math.max(0, (t - t0) / 900)), e = 1 - Math.pow(1 - p, 3);
        nums.forEach(function (x) { x.node.nodeValue = (x.to * e).toFixed(x.dec); });
        if (p < 1) requestAnimationFrame(tick);
      })(t0);
    }, { threshold: 0.6 });
    hio.observe(hud);
  }

  /* 最后一次庆典 card: 辉煌度 and 灾厄指数 are one meter, so they rise together */
  var cel = $('.art-cel'), rows = cel ? $$('.m', cel) : [];
  if (cel && !reduced && rows.length === 2) {
    var anim = 0;
    var setBars = function (v) {         // 灾厄指数 follows a beat behind, then catches up
      var a = Math.round(v * 100), b = Math.round(Math.min(1, Math.max(0, (v - 0.08) / 0.92)) * 100);
      $('i', rows[0]).style.setProperty('--w', a + '%'); $('b', rows[0]).textContent = a + '%';
      $('i', rows[1]).style.setProperty('--w', b + '%'); $('b', rows[1]).textContent = b + '%';
    };
    var fill = function () {
      cancelAnimationFrame(anim);
      var t0 = performance.now();
      (function tick(t) {
        var p = Math.min(1, Math.max(0, (t - t0) / 1600));
        setBars(1 - Math.pow(1 - p, 2));
        if (p < 1) anim = requestAnimationFrame(tick);
      })(t0);
    };
    (cel.closest('a') || cel).addEventListener('mouseenter', fill);
    if ('IntersectionObserver' in window && cel.getBoundingClientRect().top > window.innerHeight) {
      setBars(0);
      var cio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { cio.disconnect(); fill(); } }, { threshold: 0.6 });
      cio.observe(cel);
    }
  }

  /* analytics events */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-track]');
    if (t) track('点击', t.getAttribute('data-track'), location.pathname.split('/').pop() || 'index.html');
  });

  /* visit stats card, only shown at #wzc-stats */
  var st = document.createElement('aside');
  st.className = 'vstats'; st.hidden = true; st.setAttribute('aria-label', '浏览统计');
  st.innerHTML = '<p class="vs-h">作品集浏览统计<small>只有知道这个地址的人能看到这张卡片</small></p>' +
    '<p class="vs-n"><span><b id="busuanzi_value_site_pv">…</b><small>次浏览</small></span><span><b id="busuanzi_value_site_uv">…</b><small>位访客</small></span></p>' +
    '<p class="vs-f">从网站上线起累计，所有页面合计 · 你自己打开也会计入 · 数字由免费服务「不蒜子」提供，偶尔会加载不出来</p>';
  document.body.appendChild(st);
  function stats() { st.hidden = location.hash !== '#wzc-stats'; }
  stats(); window.addEventListener('hashchange', stats);
  if (!wzcLocal()) {
    var bz = document.createElement('script');
    bz.async = true; bz.src = 'https://busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js';
    document.body.appendChild(bz);
  }
})();

/* opened on this computer (preview or the text tool): don't count it as a visit */
function wzcLocal() {
  return location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
}

var _hmt = _hmt || [];
(function () {
  if (wzcLocal()) return;
  var hm = document.createElement('script');
  hm.src = 'https://hm.baidu.com/hm.js?8cc29e6a3864e6bde2a52a34e14c07fd';
  var s = document.getElementsByTagName('script')[0];
  s.parentNode.insertBefore(hm, s);
})();

/* v3: the second-level menu, the reading bar, the current section in the menu, highlights that sweep in */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  root.classList.add('js');
  /* the profile card boots with CSS; if a browser holds animations back, show it anyway */
  setTimeout(function () { root.classList.add('booted'); }, 2600);
  var head = $('.nav');
  if (!head) return;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* menu: 作品 / 拆解与方案 open a panel under the bar; without JS the plain link still works */
  var openBtn = null, timer = 0;
  function close() {
    if (!openBtn) return;
    openBtn.setAttribute('aria-expanded', 'false');
    var m = document.getElementById(openBtn.getAttribute('data-menu'));
    if (m) m.hidden = true;
    openBtn = null;
  }
  function open(btn) {
    if (openBtn === btn) return;
    close();
    var m = document.getElementById(btn.getAttribute('data-menu'));
    if (!m) return;
    m.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    openBtn = btn;
  }
  $$('.nav .mt[data-menu]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      if (openBtn === btn) close(); else open(btn);
    });
    if (fine) {
      btn.addEventListener('mouseenter', function () { clearTimeout(timer); timer = setTimeout(function () { open(btn); }, 120); });
      btn.addEventListener('mouseleave', function () { clearTimeout(timer); });
    }
  });
  if (fine) {
    head.addEventListener('mouseleave', function () { clearTimeout(timer); timer = setTimeout(close, 260); });
    head.addEventListener('mouseenter', function () { if (openBtn) clearTimeout(timer); });
  }
  document.addEventListener('click', function (e) {
    if (!openBtn) return;
    if (!e.target.closest('.nav') || e.target.closest('.mega a')) close();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && openBtn) { var b = openBtn; close(); b.focus(); }
  });

  /* document pages: on a narrow screen, scroll the switcher so the current document is in view */
  var dn = $('.dn-list'), dnCur = dn && $('a[aria-current]', dn);
  if (dnCur && dn.scrollWidth > dn.clientWidth) {
    dn.scrollLeft += dnCur.getBoundingClientRect().left - dn.getBoundingClientRect().left - (dn.clientWidth - dnCur.offsetWidth) / 2;
  }

  /* reading bar, and which home section is on screen */
  var secs = $$('.nav nav a[href^="#"]').map(function (a) {
    var id = a.getAttribute('href').slice(1);
    var ids = id === 'breakdowns' ? ['breakdowns', 'plans'] : [id];
    return { a: a, els: ids.map(function (x) { return document.getElementById(x); }).filter(Boolean) };
  }).filter(function (s) { return s.els.length; });
  var ticking = false;
  function onScroll() {
    ticking = false;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    head.style.setProperty('--p', max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)).toFixed(4) : 0);
    var line = window.innerHeight * 0.35, cur = null;
    secs.forEach(function (s) {
      s.els.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) cur = s;
      });
    });
    secs.forEach(function (s) { s.a.classList.toggle('on', s === cur); });
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* key sentences: the highlighter sweeps in once they are on screen */
  var marks = $$('main mark');
  if (!reduced && 'IntersectionObserver' in window && marks.length) {
    marks.forEach(function (m) { m.classList.add('sw'); });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('lit'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -12% 0px' });
    marks.forEach(function (m) { io.observe(m); });
  }
})();


/* v5: motion instead of signposts. The top bar over the opening video, the scroll out of the opening,
   the cursor moving the camera a little, content coming in as it scrolls into view, a light for each
   area of the home page, and a light on the edge of the card under the cursor. */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var head = $('.nav');
  var hero = $('.p-home .hero');
  var heroH = hero ? hero.offsetHeight : 0;

  /* the full opening plays once per visit; coming back to the home page gets a quicker one */
  if (hero) { try { sessionStorage.setItem('wzc-intro', '1'); } catch (e) { /* private mode */ } }

  /* light for each area */
  var Z = {
    works: ['rgba(255, 74, 92, .13)', 'rgba(95, 216, 239, .05)'],
    'w-ue': ['rgba(63, 208, 191, .12)', 'rgba(155, 232, 222, .045)'],
    'w-sl': ['rgba(244, 180, 94, .12)', 'rgba(255, 217, 163, .05)'],
    breakdowns: ['rgba(95, 216, 239, .10)', 'rgba(255, 74, 92, .045)'],
    plans: ['rgba(233, 164, 59, .11)', 'rgba(255, 74, 92, .06)'],
    about: ['rgba(95, 216, 239, .08)', 'rgba(233, 164, 59, .045)']
  };
  var P = { 'p-hv': Z.works, 'p-ue': Z['w-ue'], 'p-sl': Z['w-sl'], 'p-about': Z.about };
  var pageKey = Object.keys(P).filter(function (k) { return document.body.classList.contains(k); })[0];
  var amb = null, zones = [], zone = null;
  if (hero || pageKey) {
    amb = document.createElement('div');
    amb.className = 'amb';
    amb.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(amb, document.body.firstChild);
    if (hero) {
      zones = [{ el: hero, c: null }].concat(['works', 'w-ue', 'w-sl', 'breakdowns', 'plans', 'about'].map(function (id) {
        return { el: document.getElementById(id), c: Z[id] };
      }).filter(function (z) { return z.el; }));
    } else {
      amb.style.setProperty('--amb', P[pageKey][0]);
      amb.style.setProperty('--amb2', P[pageKey][1]);
    }
  }
  function light() {
    if (!zones.length) return;
    var line = window.innerHeight * 0.5, pick = zones[0];
    zones.forEach(function (z) { if (z.el.getBoundingClientRect().top <= line) pick = z; });
    if (pick === zone) return;
    zone = pick;
    amb.style.setProperty('--amb', pick.c ? pick.c[0] : 'rgba(0, 0, 0, 0)');
    amb.style.setProperty('--amb2', pick.c ? pick.c[1] : 'rgba(0, 0, 0, 0)');
  }

  /* top bar clear over the video until you scroll; scrolling carries you out of the opening */
  var hs = -1;
  function frame() {
    var y = window.scrollY || window.pageYOffset || 0;
    if (head) head.classList.toggle('solid', y > 24);
    if (hero && !reduced) {
      var v = Math.min(1, Math.max(0, y / (heroH || 1)));
      if (Math.abs(v - hs) > 0.0005) { hs = v; hero.style.setProperty('--hs', v.toFixed(4)); }
    }
    light();
  }
  var queued = false;
  window.addEventListener('scroll', function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; frame(); });
  }, { passive: true });
  window.addEventListener('resize', function () { heroH = hero ? hero.offsetHeight : 0; frame(); });
  frame();

  /* the cursor moves the camera a little, like a game's title screen */
  if (hero && fine && !reduced) {
    var tx = 0, ty = 0, px = 0, py = 0, running = false;
    var step = function () {
      px += (tx - px) * 0.07; py += (ty - py) * 0.07;
      hero.style.setProperty('--px', px.toFixed(4));
      hero.style.setProperty('--py', py.toFixed(4));
      if (Math.abs(tx - px) > 0.002 || Math.abs(ty - py) > 0.002) requestAnimationFrame(step);
      else running = false;
    };
    var go = function () { if (!running) { running = true; requestAnimationFrame(step); } };
    hero.addEventListener('pointermove', function (e) {
      tx = e.clientX / window.innerWidth * 2 - 1;
      ty = e.clientY / window.innerHeight * 2 - 1;
      go();
    });
    hero.addEventListener('pointerleave', function () { tx = 0; ty = 0; go(); });
  }

  /* content comes in as it scrolls into view; things that arrive together come in one after another */
  if (!reduced && 'IntersectionObserver' in window) {
    var sel = ['.hud .s', '.sec-h', '.path li', '.show', '.bks .bk', '.bk.feat', '.minis-h', '.mini', '.me-main > *', '.me-side > *',
      '.facts', '.step', '.lv', '.dec', '.frame', '.gallery > a', '.box', '.next a', 'details.log', '.vids > *', '.way', '.also'];
    var els = $$(sel.join(',')).filter(function (el) { return !el.closest('.doc, .mega, .hero, .ph'); });
    els = els.filter(function (el) { return !els.some(function (o) { return o !== el && o.contains(el); }); });
    els.forEach(function (el) { el.classList.add('rv'); });
    var io = new IntersectionObserver(function (es) {
      var batch = es.filter(function (en) { return en.isIntersecting; }).map(function (en) { return en.target; });
      batch.sort(function (a, b) { return a.compareDocumentPosition(b) & 2 ? 1 : -1; });
      batch.forEach(function (el, i) {
        var gap = el.matches('.path li') ? 0.16 : 0.08;
        el.style.setProperty('--d', Math.min(i * gap, 0.48).toFixed(2) + 's');
        el.classList.add('in');
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* a light on the edge of the card under the cursor */
  if (fine) {
    var gsel = '.bk, .mini, .path a, .next a, .mg-item, .show', gEl = null, gx = 0, gy = 0, gq = false;
    document.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest(gsel) : null;
      if (!el) return;
      gEl = el; gx = e.clientX; gy = e.clientY;
      if (gq) return;
      gq = true;
      requestAnimationFrame(function () {
        gq = false;
        var body = $('.body, .show-body', gEl);
        [gEl, body].forEach(function (x) {
          if (!x) return;
          var r = x.getBoundingClientRect();
          x.style.setProperty('--mx', Math.round(gx - r.left) + 'px');
          x.style.setProperty('--my', Math.round(gy - r.top) + 'px');
        });
      });
    }, { passive: true });
  }
})();

/* v7 (2026-12-16): videos get a big play button until they start; a clip with
   no sound says so on the button, so nobody thinks the sound is broken */
(function () {
  [].forEach.call(document.querySelectorAll('video[controls]'), function (v) {
    if (v.closest('.hero, .ov') || v.autoplay) return;
    var w = document.createElement('span');
    w.className = 'vwrap';
    v.parentNode.insertBefore(w, v);
    w.appendChild(v);
    var silent = v.hasAttribute('muted') || v.hasAttribute('data-silent');
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'vplay';
    b.setAttribute('aria-label', silent ? '播放（无声动画）' : '播放视频');
    b.innerHTML = '<i aria-hidden="true"></i><span>' + (silent ? '播放 · 无声' : '播放 · 有声') + '</span>';
    w.appendChild(b);
    b.addEventListener('click', function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); });
    v.addEventListener('play', function () { w.classList.add('started'); });
  });
})();

/* v8 (2026-12-16): the number strip counts up like a result screen;
   the footer button copies the email */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var nums = [].map.call(document.querySelectorAll('.hud b'), function (b) {
    var t = b.firstChild;
    if (!t || t.nodeType !== 3) return null;
    var raw = t.nodeValue.trim(), val = parseFloat(raw);
    if (isNaN(val)) return null;
    return { node: t, val: val, dec: (raw.split('.')[1] || '').length, raw: t.nodeValue };
  }).filter(Boolean);
  if (nums.length && !reduce && 'IntersectionObserver' in window) {
    nums.forEach(function (n) { n.node.nodeValue = (0).toFixed(n.dec); });
    var run = function () {
      var t0 = performance.now(), dur = 1100;
      (function step(now) {
        var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        nums.forEach(function (n) { n.node.nodeValue = k < 1 ? (n.val * e).toFixed(n.dec) : n.raw; });
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    };
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); setTimeout(run, 250); }
    }, { threshold: .4 });
    io.observe(document.querySelector('.hud'));
  }
  [].forEach.call(document.querySelectorAll('.f-mail .copy'), function (b) {
    var label = b.textContent;
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy'), done = function () { b.textContent = '已复制'; setTimeout(function () { b.textContent = label; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, fallback); } else fallback();
      function fallback() {
        var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) {}
        document.body.removeChild(ta);
      }
    });
  });
})();
