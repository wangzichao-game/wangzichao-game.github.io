/* In-page player for the Godot web export. Files live in ./game/; the engine and data are gzip-compressed (served under a .wasm name) and inflated in the browser. */
(function () {
  var BASE = 'game/';
  var SIZES = { wasm: 39514754, pck: 10686220 };
  var startBtn = document.getElementById('play-start');
  if (!startBtn) return;
  var cover = document.getElementById('player-cover');
  var screen = document.getElementById('player-screen');
  var canvas = document.getElementById('game-canvas');
  var statusEl = document.getElementById('play-status');
  var progress = document.getElementById('play-progress');
  var bar = document.getElementById('play-bar');
  var fsBtn = document.getElementById('play-fs');
  var started = false;

  function say(text) { statusEl.textContent = text; }

  function fail(err) {
    console.error(err);
    progress.hidden = true;
    startBtn.hidden = false;
    startBtn.textContent = '重试';
    started = false;
    say('没能在这个浏览器里启动游戏。可以换用电脑上的 Chrome / Edge，或者在 TapTap 下载 PC 版。');
  }

  function inflate(url, type) {
    return window.__origFetch(url).then(function (r) {
      if (!r.ok) throw new Error('下载失败：' + url);
      if (typeof DecompressionStream === 'undefined') throw new Error('浏览器不支持解压');
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip')), { headers: { 'Content-Type': type } });
    });
  }

  function installFetch() {
    if (window.__origFetch) return;
    window.__origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (/game\/index\.wasm(\?|$)/.test(url)) return inflate(BASE + 'engine.gz.wasm', 'application/wasm');
      if (/game\/index\.pck(\?|$)/.test(url)) return inflate(BASE + 'pack.gz.wasm', 'application/octet-stream');
      return window.__origFetch(input, init);
    };
  }

  function fitCanvas() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    var h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (window.Engine) return resolve();
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('引擎脚本没有加载成功')); };
      document.head.appendChild(s);
    });
  }

  function start() {
    if (started) return;
    started = true;
    startBtn.hidden = true;
    progress.hidden = false;
    bar.style.width = '0%';
    say('正在下载游戏…');
    installFetch();
    fitCanvas();
    loadScript(BASE + 'index.js').then(function () {
      if (!window.Engine.isWebGLAvailable()) throw new Error('浏览器不支持 WebGL 2');
      var sizes = {};
      sizes[BASE + 'index.wasm'] = SIZES.wasm;
      sizes[BASE + 'index.pck'] = SIZES.pck;
      var engine = new window.Engine({
        executable: BASE + 'index',
        mainPack: BASE + 'index.pck',
        canvas: canvas,
        canvasResizePolicy: 0,
        args: [],
        focusCanvas: true,
        experimentalVK: false,
        ensureCrossOriginIsolationHeaders: false,
        fileSizes: sizes,
        gdextensionLibs: [],
        emscriptenPoolSize: 8,
        godotPoolSize: 4,
        onProgress: function (current, total) {
          if (total > 0) {
            var pct = Math.min(100, Math.round(current / total * 100));
            bar.style.width = pct + '%';
            say(pct < 100 ? '正在下载游戏… ' + pct + '%' : '正在启动…');
          }
        }
      });
      return engine.startGame();
    }).then(function () {
      cover.hidden = true;
      fsBtn.disabled = false;
      canvas.focus();
    }).catch(fail);
  }

  startBtn.addEventListener('click', start);
  if (window.ResizeObserver) new ResizeObserver(fitCanvas).observe(canvas);
  window.addEventListener('resize', fitCanvas);
  canvas.addEventListener('pointerdown', function () { canvas.focus(); });
  fsBtn.addEventListener('click', function () {
    try {
      var p = screen.requestFullscreen ? screen.requestFullscreen() : (screen.webkitRequestFullscreen && screen.webkitRequestFullscreen());
      if (p && p.catch) p.catch(function () {});
    } catch (e) { /* fullscreen is optional */ }
    canvas.focus();
  });
  document.addEventListener('fullscreenchange', function () { setTimeout(fitCanvas, 50); canvas.focus(); });
})();
