/* 量子虫洞 · 原生 rAF 动画引擎
   替换原先的 GSAP 3.3.1 CDN 依赖：CDN 不可达时 SVG 会保持 visibility:hidden 导致整页空白。
   保留原设计语言：透视网格、发光环入口、gooey 能量团、镜像倒影。
   量子点（星点 + 吸积盘粒子）响应指针：悬停排斥、按下吸引、邻近连线与提亮。 */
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
  var linkLayer = $('#linkLayer');
  var cursorHalo = $('#cursorHalo');
  var quat = document.getElementById('quat');

  if (!svg || !blobContainer) return;

  /* 整体放大并略微下移，让主体在宽屏上更饱满，同时与导航栏留出呼吸空间 */
  var SCENE_BASE = 'translate(400 300) scale(1.14) translate(-400 -300) translate(0 30)';
  scene.setAttribute('transform', SCENE_BASE);

  function make(tag, attrs, parent) {
    var el = document.createElementNS(NS, tag);
    for (var k in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, k)) el.setAttribute(k, attrs[k]);
    }
    parent.appendChild(el);
    return el;
  }

  /* ---------- 指针交互状态 ---------- */
  var FIELD = 145;               // 力场半径（SVG 用户单位）
  var pointer = { x: CX, y: CY, active: false, down: false };
  var haloAlpha = 0, sceneParX = 0, sceneParY = 0;
  var LINK_PAIRS = 12, LINK_CHAIN = 10;
  var links = [];

  for (var L = 0; L < LINK_PAIRS + LINK_CHAIN; L++) {
    links.push(make('line', {
      x1: 0, y1: 0, x2: 0, y2: 0,
      stroke: L < LINK_PAIRS ? '#a9e2ff' : '#8f9dff',
      'stroke-width': L < LINK_PAIRS ? 0.8 : 0.6,
      opacity: 0
    }, linkLayer));
  }

  /* 用 SVG 的 CTM 逆矩阵把屏幕坐标换算成 viewBox 坐标，
     自动兼容 preserveAspectRatio="slice" 的居中裁切与响应式尺寸 */
  function toSvg(clientX, clientY) {
    var m = svg.getScreenCTM();
    if (!m) return null;
    var pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    return pt.matrixTransform(m.inverse());
  }

  function track(e) {
    var p = toSvg(e.clientX, e.clientY);
    if (!p) return;
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.active = true;
  }

  if (quat) {
    quat.addEventListener('pointermove', track, { passive: true });
    quat.addEventListener('pointerdown', function (e) { pointer.down = true; track(e); }, { passive: true });
    quat.addEventListener('pointerleave', function () { pointer.active = false; pointer.down = false; });
    quat.addEventListener('pointercancel', function () { pointer.active = false; pointer.down = false; });
  }
  window.addEventListener('pointerup', function (e) {
    pointer.down = false;
    if (e.pointerType === 'touch') pointer.active = false;
  }, { passive: true });
  window.addEventListener('blur', function () { pointer.active = false; pointer.down = false; });

  /* 返回粒子在力场中的归一化邻近度，并把弹性位移累加到 p.dx / p.dy */
  function field(p, x, y, boost) {
    var tx = 0, ty = 0, near = 0;
    if (pointer.active) {
      var ox = x - pointer.x, oy = y - pointer.y;
      var d = Math.sqrt(ox * ox + oy * oy);
      if (d < FIELD) {
        var f = 1 - d / FIELD;
        var strength = f * f * boost * (pointer.down ? -1.15 : 1);
        var inv = 1 / (d || 1);
        tx = ox * inv * strength;
        ty = oy * inv * strength;
        near = f;
      }
    }
    p.dx += (tx - p.dx) * 0.14;
    p.dy += (ty - p.dy) * 0.14;
    return near;
  }

  /* ---------- 静态星点 ---------- */
  var stars = [];
  for (var i = 0; i < 90; i++) {
    var sx = rand(0, 800), sy = rand(0, 600), sr = rand(0.3, 1.0);
    var so = rand(0.08, 0.4);
    var node = make('circle', {
      cx: sx, cy: sy, r: sr, fill: '#cfe0ff', opacity: so
    }, starsLayer);
    stars.push({
      el: node, x: sx, y: sy, r: sr, base: so,
      phase: rand(0, TWO_PI), speed: rand(0.5, 1.6), dx: 0, dy: 0
    });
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
      bright: rand(0.35, 0.95),
      dx: 0, dy: 0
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
    /* 本帧收集被指针影响的量子点，用于绘制连线 */
    var nearby = [];

    /* 星点：柔和呼吸 + 指针力场 */
    for (var s = 0; s < stars.length; s++) {
      var st = stars[s];
      var near = field(st, st.x, st.y, 52);
      var x = st.x + st.dx, y = st.y + st.dy;
      st.el.setAttribute('cx', x.toFixed(1));
      st.el.setAttribute('cy', y.toFixed(1));
      st.el.setAttribute('r', (st.r * (1 + near * 1.1)).toFixed(2));
      st.el.setAttribute('opacity',
        Math.min(1, st.base * (0.75 + 0.25 * Math.sin(time * st.speed + st.phase)) + near * 0.62).toFixed(3));
      if (near > 0.3 && nearby.length < LINK_PAIRS + LINK_CHAIN) nearby.push({ x: x, y: y, f: near });
    }

    /* 吸积盘：螺旋收缩 + 指针力场 */
    for (var j = 0; j < vortex.length; j++) {
      var p = vortex[j];
      p.dist -= p.speed * (1 + 90 / (p.dist + 60)) * 0.016;
      p.a += (0.35 + 260 / (p.dist + 80)) * 0.016;
      if (p.dist < 52) { p.dist = rand(420, 620); p.a = rand(0, TWO_PI); }
      var px = CX + Math.cos(p.a) * p.dist;
      var py = CY + Math.sin(p.a) * p.dist * 0.3;
      var pn = field(p, px, py, 38);
      var vx = px + p.dx, vy = py + p.dy;
      p.el.setAttribute('cx', vx.toFixed(1));
      p.el.setAttribute('cy', vy.toFixed(1));
      p.el.setAttribute('opacity',
        Math.min(1, p.bright * (0.28 + 0.72 * (1 - p.dist / 620)) + pn * 0.6).toFixed(3));
      if (pn > 0.3 && nearby.length < LINK_PAIRS + LINK_CHAIN) nearby.push({ x: vx, y: vy, f: pn });
    }

    /* 指针 → 粒子连线，以及相邻粒子之间的纠缠链 */
    for (var l = 0; l < links.length; l++) {
      var ln = links[l];
      if (l < LINK_PAIRS) {
        var a = nearby[l];
        if (a) {
          ln.setAttribute('x1', pointer.x.toFixed(1));
          ln.setAttribute('y1', pointer.y.toFixed(1));
          ln.setAttribute('x2', a.x.toFixed(1));
          ln.setAttribute('y2', a.y.toFixed(1));
          ln.setAttribute('opacity', (a.f * (pointer.down ? 0.62 : 0.42)).toFixed(3));
        } else {
          ln.setAttribute('opacity', 0);
        }
      } else {
        var c = l - LINK_PAIRS;
        var q1 = nearby[c], q2 = nearby[c + 1];
        if (q1 && q2) {
          ln.setAttribute('x1', q1.x.toFixed(1));
          ln.setAttribute('y1', q1.y.toFixed(1));
          ln.setAttribute('x2', q2.x.toFixed(1));
          ln.setAttribute('y2', q2.y.toFixed(1));
          ln.setAttribute('opacity', (Math.min(q1.f, q2.f) * 0.22).toFixed(3));
        } else {
          ln.setAttribute('opacity', 0);
        }
      }
    }

    /* 指针光环淡入淡出 */
    var targetHalo = pointer.active ? (pointer.down ? 0.45 : 0.26) : 0;
    haloAlpha += (targetHalo - haloAlpha) * 0.1;
    cursorHalo.setAttribute('cx', pointer.x.toFixed(1));
    cursorHalo.setAttribute('cy', pointer.y.toFixed(1));
    cursorHalo.setAttribute('r', (FIELD * (pointer.down ? 0.19 : 0.3) + Math.sin(time * 2) * 2).toFixed(1));
    cursorHalo.setAttribute('opacity', haloAlpha.toFixed(3));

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

    /* 主体轻微视差，呼应指针位置 */
    var parX = pointer.active ? (pointer.x - 400) / 400 * 7 : 0;
    var parY = pointer.active ? (pointer.y - 300) / 300 * 5 : 0;
    sceneParX += (parX - sceneParX) * 0.06;
    sceneParY += (parY - sceneParY) * 0.06;
    scene.setAttribute('transform', SCENE_BASE + ' translate(' + sceneParX.toFixed(2) + ' ' + sceneParY.toFixed(2) + ')');
  }

  if (reduced) {
    /* 尊重系统减弱动效设置：只渲染静止的一帧 */
    frame(0);
    return;
  }

  var start = null, elapsed = 0;

  function tick(now) {
    if (start === null) start = now;
    var dt = Math.min((now - start) / 1000, 0.05);
    start = now;
    if (!document.hidden) {
      elapsed += dt;
      frame(elapsed);
    }
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);

  document.addEventListener('visibilitychange', function () {
    /* 回到前台时重置计时基准，避免时间跳变 */
    if (!document.hidden) start = null;
  });
})();
