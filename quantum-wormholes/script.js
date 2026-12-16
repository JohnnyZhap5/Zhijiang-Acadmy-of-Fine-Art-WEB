/* 量子虫洞 · 原生 rAF 动画引擎
   替换原先的 GSAP 3.3.1 CDN 依赖：CDN 不可达时 SVG 会保持 visibility:hidden 导致整页空白。
   保留原设计语言：透视网格、发光环入口、gooey 能量团、镜像倒影。 */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var TWO_PI = Math.PI * 2;
  var CX = 400, CY = 274;
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var $ = function (s) { return document.querySelector(s); };

  var svg = $('#mainSVG');
  var scene = $('#scene');
  var gridLayer = $('#gridLayer');
  var gridBoxes = Array.prototype.slice.call(document.querySelectorAll('.gridBox'));
  var portal = $('#portal');
  var portalRing = $('#portalRing');
  var blobContainer = $('#container');
  var starsLayer = $('#stars');
  var vortexLayer = $('#vortexLayer');

  if (!svg || !blobContainer) return;

  /* 整体放大并略微下移，让主体在宽屏上更饱满，同时与导航栏留出呼吸空间 */
  scene.setAttribute('transform', 'translate(400 300) scale(1.14) translate(-400 -300) translate(0 30)');

  function make(tag, attrs, parent) {
    var el = document.createElementNS(NS, tag);
    for (var k in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, k)) el.setAttribute(k, attrs[k]);
    }
    parent.appendChild(el);
    return el;
  }

  /* ---------- 静态星点 ---------- */
  var stars = [];
  for (var i = 0; i < 90; i++) {
    var sx = rand(0, 800), sy = rand(0, 600), sr = rand(0.3, 1.0);
    var so = rand(0.08, 0.4);
    var node = make('circle', {
      cx: sx, cy: sy, r: sr, fill: '#cfe0ff', opacity: so
    }, starsLayer);
    stars.push({ el: node, base: so, phase: rand(0, TWO_PI), speed: rand(0.5, 1.6) });
  }

  /* ---------- 吸积盘粒子：由外向内螺旋收缩 ---------- */
  var PALETTE = ['#a8ecff', '#8fa8ff', '#c6a4ff', '#e6f4ff'];
  var vortex = [];
  for (var v = 0; v < 72; v++) {
    var pd = rand(80, 600);
    var pn = make('circle', {
      cx: CX, cy: CY,
      r: rand(0.8, 2.3),
      fill: PALETTE[v % PALETTE.length],
      opacity: 0.5
    }, vortexLayer);
    vortex.push({
      el: pn,
      a: rand(0, TWO_PI),
      dist: pd,
      speed: rand(42, 120),
      bright: rand(0.35, 0.95)
    });
  }

  /* ---------- gooey 能量团：从环口螺旋上升、逐渐扩散 ---------- */
  var blobs = [];
  var BLOB_COUNT = 42;
  for (var b = 0; b < BLOB_COUNT; b++) {
    var cn = make('circle', { cx: CX, cy: CY, r: 12 }, blobContainer);
    blobs.push({
      el: cn,
      phase: b / BLOB_COUNT + rand(-0.01, 0.01),
      speed: rand(0.055, 0.115),
      arm: rand(0, TWO_PI),
      twist: rand(2.2, 4.2),
      size: rand(10, 20),
      wob: rand(0, TWO_PI),
      wobSpeed: rand(0.6, 1.6)
    });
  }

  var gridBase = [50, 24, 0];
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function frame(time) {
    /* 星点柔和呼吸，不做高频闪烁 */
    for (var s = 0; s < stars.length; s++) {
      var st = stars[s];
      st.el.setAttribute('opacity', (st.base * (0.75 + 0.25 * Math.sin(time * st.speed + st.phase))).toFixed(3));
    }

    /* 吸积盘 */
    for (var j = 0; j < vortex.length; j++) {
      var p = vortex[j];
      p.dist -= p.speed * (1 + 90 / (p.dist + 60)) * 0.016;
      p.a += (0.35 + 260 / (p.dist + 80)) * 0.016;
      if (p.dist < 52) { p.dist = rand(420, 620); p.a = rand(0, TWO_PI); }
      var px = CX + Math.cos(p.a) * p.dist;
      var py = CY + Math.sin(p.a) * p.dist * 0.3;
      p.el.setAttribute('cx', px.toFixed(1));
      p.el.setAttribute('cy', py.toFixed(1));
      p.el.setAttribute('opacity', (p.bright * (0.28 + 0.72 * (1 - p.dist / 620))).toFixed(3));
    }

    /* 能量团涡旋 */
    for (var k = 0; k < blobs.length; k++) {
      var q = blobs[k];
      var t = (q.phase + time * q.speed) % 1;
      if (t < 0) t += 1;
      var ang = q.arm + t * q.twist * TWO_PI + time * 0.35;
      var spread = 10 + Math.pow(t, 1.35) * 88;
      var x = CX + Math.cos(ang) * spread + Math.sin(time * q.wobSpeed + q.wob) * 5;
      var y = CY - t * 155 + Math.sin(ang) * spread * 0.14;
      var r = q.size * (1.05 - 0.45 * t);
      q.el.setAttribute('cx', x.toFixed(1));
      q.el.setAttribute('cy', y.toFixed(1));
      q.el.setAttribute('r', r.toFixed(1));
    }

    /* 网格层缓慢浮动 + 层间错动，替代原先 61ms 的随机 opacity 频闪 */
    gridLayer.setAttribute('transform', 'translate(0 ' + (Math.sin(time * 0.55) * 4).toFixed(2) + ')');
    for (var g = 0; g < gridBoxes.length; g++) {
      gridBoxes[g].setAttribute('y', (gridBase[g] + Math.sin(time * 0.8 + g * 1.3) * 3).toFixed(2));
    }

    /* 环口呼吸 */
    var scale = 1 + 0.035 * Math.sin(time * 1.05);
    portal.setAttribute('transform', 'translate(400 274) scale(' + scale.toFixed(4) + ') translate(-400 -274)');
    portalRing.setAttribute('stroke-width', (15 + 2 * Math.sin(time * 1.05 + 0.7)).toFixed(2));
  }

  if (reduced) {
    /* 尊重系统减弱动效设置：只渲染静止的一帧 */
    frame(0);
    return;
  }

  var start = null, elapsed = 0, rafId = null;

  function tick(now) {
    if (start === null) start = now;
    var dt = Math.min((now - start) / 1000, 0.05);
    start = now;
    if (!document.hidden) {
      elapsed += dt;
      frame(elapsed);
    }
    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);

  document.addEventListener('visibilitychange', function () {
    /* 回到前台时重置计时基准，避免时间跳变 */
    if (!document.hidden) start = null;
  });
})();
