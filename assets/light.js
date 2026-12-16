/* 《聚光灯》 page header: the old site's opening scene, a tiny version of the game's core rule.
   A fixed-size light follows the pointer; companions hidden in the dark wake up when lit, wake their neighbours
   one by one, follow the light, and stop if they stay out of it for 1.6 s. Grass sprouts where the light has been.
   Pauses off-screen; a still frame when the visitor prefers less motion. */
(function () {
  var cv = document.querySelector('.stage-canvas');
  if (!cv || !cv.getContext) return;
  var hero = cv.parentElement, ctx = cv.getContext('2d');
  if (!ctx) return;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var W = 0, H = 0, DPR = 1, R = 160;
  var balls = [], sprouts = [];
  var light = { x: 0, y: 0, tx: 0, ty: 0 }, pointerAt = 0, running = false, visible = true, last = 0, sproutClock = 0;
  var COLORS = { cream: ['#f6e7c8', '#e9cf9c'], shy: ['#9cc7e6', '#6fa3c9'], help: ['#f4b06d', '#e08a3f'] };
  var wide = function () { return W >= 860; };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function size() {
    var r = hero.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    R = Math.max(110, Math.min(200, Math.min(W, H) * 0.24));
  }
  function seed() {
    balls = [];
    var n = W < 640 ? 22 : 34;
    for (var i = 0; i < n; i++) {
      var kind = i % 9 === 0 ? 'shy' : (i % 7 === 0 ? 'help' : 'cream');
      // on wide screens keep the companions to the right, where the text is not
      var x = wide() ? rnd(W * 0.62, W - 30) : rnd(20, W - 20);
      var y = rnd(H * 0.12, H - 30);
      balls.push({ x: x, y: y, hx: x, hy: y, vx: 0, vy: 0, r: kind === 'shy' ? rnd(6.5, 8) : rnd(7, 10), kind: kind,
        awake: 0, lit: 0, lastLit: -1e9, phase: Math.random() * 6.28, ox: 0, oy: 0, pop: 0 });
    }
    balls.forEach(function (b) {
      var a = Math.random() * 6.28, d = b.kind === 'shy' ? R * rnd(0.62, 0.8) : R * Math.sqrt(Math.random()) * 0.55;
      b.ox = Math.cos(a) * d; b.oy = Math.sin(a) * d;
    });
    light.x = light.tx = wide() ? W * 0.79 : W * 0.62;
    light.y = light.ty = H * 0.52;
  }
  function autoPath(t) {
    var s = t / 1000;
    light.tx = W * (wide() ? 0.79 : 0.5) + Math.cos(s * 0.37) * W * (wide() ? 0.11 : 0.32);
    light.ty = H * (wide() ? 0.55 : 0.45) + Math.sin(s * 0.53) * H * (wide() ? 0.26 : 0.3);
  }
  function onMove(e) {
    var r = cv.getBoundingClientRect();
    light.tx = e.clientX - r.left; light.ty = e.clientY - r.top;
    pointerAt = performance.now();
  }
  hero.addEventListener('pointermove', onMove);
  hero.addEventListener('pointerdown', onMove);

  function step(t) {
    var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    if (t - pointerAt > 2600) autoPath(t);
    var k = 1 - Math.pow(0.0009, dt);
    light.x += (light.tx - light.x) * k; light.y += (light.ty - light.y) * k;
    var now = t;
    // lit and chain-wake
    balls.forEach(function (b) {
      var d = Math.hypot(b.x - light.x, b.y - light.y);
      b.lit = d < R ? 1 - d / R : 0;
      if (b.lit > 0) { if (!b.awake) b.pop = 1; b.awake = 1; b.lastLit = now; }
    });
    balls.forEach(function (b) {
      if (b.awake || b.lit) return;
      for (var i = 0; i < balls.length; i++) {
        var o = balls[i];
        if (o.awake && now - o.lastLit < 1600 && Math.hypot(o.x - b.x, o.y - b.y) < 46) { b.awake = 1; b.pop = 1; b.lastLit = now - 400; break; }
      }
    });
    balls.forEach(function (b) {
      var tx, ty, strength;
      var out = now - b.lastLit;
      if (b.awake && out < 1600) {            // following the light
        tx = light.x + b.ox; ty = light.y + b.oy; strength = 5.5;
      } else if (b.awake && out < 5200) {     // fell behind: stop and call
        tx = b.x; ty = b.y; strength = 3;
      } else {                                 // drift back home, fall asleep
        b.awake = 0; tx = b.hx; ty = b.hy; strength = 0.6;
      }
      b.vx += (tx - b.x) * strength * dt; b.vy += (ty - b.y) * strength * dt;
      b.vx *= Math.pow(0.04, dt); b.vy *= Math.pow(0.04, dt);
      b.x += b.vx * dt * 2.2; b.y += b.vy * dt * 2.2;
      b.phase += dt * (b.awake ? 9 : 2);
      b.pop = Math.max(0, b.pop - dt * 1.6);
    });
    // light leaves sprouts behind
    sproutClock += dt;
    if (sproutClock > 0.09) {
      sproutClock = 0;
      var a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * R * 0.9;
      sprouts.push({ x: light.x + Math.cos(a) * d, y: light.y + Math.sin(a) * d, born: now, h: rnd(5, 11), lean: rnd(-0.5, 0.5), flower: Math.random() < 0.12 });
      if (sprouts.length > 160) sprouts.shift();
    }
    draw(now);
  }

  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    // sprouts (under the light)
    sprouts.forEach(function (s) {
      var age = (now - s.born) / 1000, life = 9;
      if (age > life) return;
      var grow = Math.min(1, age / 1.2), fade = age > life - 2.5 ? (life - age) / 2.5 : 1;
      var lightUp = Math.max(0, 1 - Math.hypot(s.x - light.x, s.y - light.y) / (R * 1.2));
      var alpha = (0.18 + lightUp * 0.62) * fade;
      ctx.strokeStyle = 'rgba(150,190,110,' + alpha.toFixed(3) + ')';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.quadraticCurveTo(s.x + s.lean * 4, s.y - s.h * grow * 0.6, s.x + s.lean * 7, s.y - s.h * grow);
      ctx.moveTo(s.x, s.y);
      ctx.quadraticCurveTo(s.x - 3, s.y - s.h * grow * 0.4, s.x - 5, s.y - s.h * grow * 0.7);
      ctx.stroke();
      if (s.flower && grow >= 1) {
        ctx.fillStyle = 'rgba(246,210,140,' + (alpha * 1.1).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(s.x + s.lean * 7, s.y - s.h - 1, 1.8, 0, 6.28); ctx.fill();
      }
    });
    // the light
    var g = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, R * 1.35);
    g.addColorStop(0, 'rgba(255,214,150,0.30)');
    g.addColorStop(0.55, 'rgba(233,164,59,0.12)');
    g.addColorStop(1, 'rgba(233,164,59,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(light.x, light.y, R * 1.35, 0, 6.28); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,160,0.10)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(light.x, light.y, R, 0, 6.28); ctx.stroke();
    // companions
    balls.forEach(function (b) {
      var vis = b.awake ? Math.max(0.45, b.lit) : b.lit;
      if (vis < 0.02) { // a faint shimmer so the dark is not empty
        ctx.fillStyle = 'rgba(240,234,221,0.035)';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.6, 0, 6.28); ctx.fill();
        return;
      }
      var c = COLORS[b.kind], bounce = b.awake ? Math.abs(Math.sin(b.phase)) * 3 : 0;
      var squash = b.awake ? 1 + Math.sin(b.phase * 2) * 0.05 : 1;
      var x = b.x, y = b.y - bounce, rx = b.r * squash, ry = b.r / squash;
      if (b.pop > 0) {
        ctx.strokeStyle = 'rgba(255,220,160,' + (b.pop * 0.5).toFixed(3) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, b.r + (1 - b.pop) * 16, 0, 6.28); ctx.stroke();
      }
      ctx.globalAlpha = Math.min(1, vis * 1.3);
      var bg = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.4, 1, x, y, Math.max(rx, ry));
      bg.addColorStop(0, c[0]); bg.addColorStop(1, c[1]);
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.28); ctx.fill();
      if (b.kind === 'shy') { // a little leaf
        ctx.fillStyle = '#7fb069';
        ctx.beginPath(); ctx.ellipse(x + 2, y - ry - 1.5, 2.6, 1.3, -0.6, 0, 6.28); ctx.fill();
      }
      if (b.kind === 'help') { // two rings on top
        ctx.strokeStyle = '#c66f2a'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x - 2.2, y - ry - 1.2, 1.6, 0, 6.28); ctx.arc(x + 2.2, y - ry - 1.2, 1.6, 0, 6.28); ctx.stroke();
      }
      if (b.awake) { // eyes
        ctx.fillStyle = '#3a2a1a';
        var ex = (light.x - x) * 0.01, ey = (light.y - y) * 0.01;
        ex = Math.max(-1.2, Math.min(1.2, ex)); ey = Math.max(-1, Math.min(1, ey));
        ctx.beginPath(); ctx.arc(x - rx * 0.32 + ex, y - ry * 0.05 + ey, 1.1, 0, 6.28); ctx.arc(x + rx * 0.32 + ex, y - ry * 0.05 + ey, 1.1, 0, 6.28); ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
  }

  function loop(t) {
    if (!running) return;
    step(t);
    requestAnimationFrame(loop);
  }
  function start() { if (running || reduced) return; running = true; last = 0; requestAnimationFrame(loop); }
  function stop() { running = false; }

  size(); seed();
  if (reduced) {
    // a still frame: the light resting on a few awake companions
    balls.forEach(function (b) { var d = Math.hypot(b.x - light.x, b.y - light.y); if (d < R) { b.awake = 1; b.lastLit = 0; b.lit = 1 - d / R; } });
    draw(0);
  } else {
    start();
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible && !document.hidden) start(); else stop(); }, { threshold: 0 }).observe(hero);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (visible) start(); });
  var rt = null;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { var w = W, h = H; size(); if (Math.abs(w - W) > 80 || Math.abs(h - H) > 80) seed(); if (reduced) draw(0); }, 150);
  });
})();
