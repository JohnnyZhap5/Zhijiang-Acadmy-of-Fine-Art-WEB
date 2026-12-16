/* Flappy Cherry H5 - rebuilt with the original iOS build sprites */
(function () {
    var W = 1280, H = 720;
    var BIRD_X = 320, BIRD_W = 104, BIRD_H = 104;
    var GRAVITY = 0.42, FLAP = -7.6, MAX_FALL = 11;
    var PILLAR_W = 110, GAP = 210, SPACING = 340, SPEED = 2.7;
    var GROUND_H = 64;

    var canvas = document.getElementById('game');
    var ctx = canvas.getContext('2d');
    var imgs = {};
    var files = {
        sky: 'sky.png', skyBlue: 'sky-blue.png', ground: 'ground.png',
        pillar: 'pillar.png', btn: 'btn.png',
        bird: ['bird-1.png', 'bird-2.png', 'bird-3.png'],
        cloud: ['cloud-1.png', 'cloud-2.png', 'cloud-3.png']
    };
    var birds = [], clouds = [], pillars = [];
    var state = 'ready', score = 0, best = 0;
    var bird = { y: H / 2, vy: 0, frame: 0, anim: 0 };
    var scroll = 0, last = 0;

    // 原版 4 个 AudioClip：BGM / FlayWingsSnd / GapSound / GameOverSnd
    var snd = {
        bgm: document.getElementById('snd-bgm'),
        wing: document.getElementById('snd-wing'),
        gap: document.getElementById('snd-gap'),
        over: document.getElementById('snd-over')
    };
    var muted = false;
    snd.bgm.volume = 0.5;

    function play(a) {
        if (muted) return;
        try {
            a.currentTime = 0;
            var p = a.play();
            if (p && p.catch) p.catch(function () { });
        } catch (e) { }
    }

    function startBgm() {
        if (muted) return;
        try {
            var p = snd.bgm.play();
            if (p && p.catch) p.catch(function () { });
        } catch (e) { }
    }

    try { best = parseInt(localStorage.getItem('flappycherry-best') || '0', 10) || 0; } catch (e) { }

    function load(src) {
        return new Promise(function (res, rej) {
            var i = new Image();
            i.onload = function () { res(i); };
            i.onerror = function () { rej(new Error(src)); };
            i.src = 'h5/assets/' + src;
        });
    }

    function resize() {
        var vw = window.innerWidth, vh = window.innerHeight;
        var w = vw, h = vw * 9 / 16;
        if (h > vh) { h = vh; w = vh * 16 / 9; }
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    }

    function reset() {
        pillars = [];
        for (var i = 0; i < 3; i++) addPillar(W + 260 + i * SPACING);
        bird.y = H / 2; bird.vy = 0; bird.frame = 0; bird.anim = 0;
        scroll = 0; score = 0;
    }

    function addPillar(x) {
        var min = 170, max = H - GROUND_H - 170;
        pillars.push({ x: x, gapY: min + Math.random() * (max - min), scored: false });
    }

    function flap() {
        if (state === 'ready' || state === 'over') {
            reset(); state = 'playing'; bird.vy = FLAP;
            // 原工程 BGM 为 playOnAwake，浏览器需首次交互后才能起播
            startBgm();
        } else if (state === 'playing') bird.vy = FLAP;
        play(snd.wing);
    }

    function die() {
        state = 'over';
        try { snd.bgm.pause(); snd.bgm.currentTime = 0; } catch (e) { }
        play(snd.over);
        if (score > best) {
            best = score;
            try { localStorage.setItem('flappycherry-best', String(best)); } catch (e) { }
        }
    }

    function update(dt) {
        scroll += SPEED * dt;
        bird.anim += dt * (state === 'playing' ? 0.18 : 0.09);
        bird.frame = Math.floor(bird.anim) % 3;

        if (state !== 'over') {
            for (var j = 0; j < pillars.length; j++) pillars[j].x -= SPEED * dt;
            while (pillars.length && pillars[0].x + PILLAR_W < -20) pillars.shift();
            if (pillars[pillars.length - 1].x < W + SPACING - SPEED * dt) {
                addPillar(pillars[pillars.length - 1].x + SPACING);
            }
        }

        if (state !== 'playing') return;
        bird.vy = Math.min(bird.vy + GRAVITY * dt, MAX_FALL);
        bird.y += bird.vy * dt;

        var top = bird.y - BIRD_H / 2, bottom = bird.y + BIRD_H / 2;
        if (top < 0 || bottom > H - GROUND_H) { die(); return; }

        for (var i = 0; i < pillars.length; i++) {
            var p = pillars[i];
            if (!p.scored && p.x + PILLAR_W < BIRD_X) { p.scored = true; score++; play(snd.gap); }
            var gapTop = p.gapY - GAP / 2, gapBottom = p.gapY + GAP / 2;
            if (BIRD_X + BIRD_W / 2 > p.x && BIRD_X - BIRD_W / 2 < p.x + PILLAR_W) {
                if (top < gapTop || bottom > gapBottom) { die(); return; }
            }
        }
    }

    function drawSky() {
        ctx.drawImage(imgs.skyBlue, 0, 0, W, H);
        ctx.drawImage(imgs.sky, 0, 0, W, H);
    }

    function drawClouds() {
        for (var i = 0; i < clouds.length; i++) {
            var c = clouds[i];
            var x = ((c.x - scroll * c.speed) % (W + c.w * 2) + (W + c.w * 2)) % (W + c.w * 2) - c.w;
            ctx.globalAlpha = c.alpha;
            ctx.drawImage(c.img, x, c.y, c.w, c.h);
        }
        ctx.globalAlpha = 1;
    }

    function drawPillars() {
        for (var i = 0; i < pillars.length; i++) {
            var p = pillars[i];
            var gapTop = p.gapY - GAP / 2, gapBottom = p.gapY + GAP / 2;
            var ph = 1286 * (PILLAR_W / 269);
            ctx.drawImage(imgs.pillar, p.x, gapTop - ph, PILLAR_W, ph);
            ctx.drawImage(imgs.pillar, p.x, gapBottom, PILLAR_W, ph);
        }
    }

    var groundPattern = null;
    function drawGround() {
        if (!groundPattern) groundPattern = ctx.createPattern(imgs.ground, 'repeat');
        ctx.save();
        ctx.translate(-(scroll * 3) % 42, H - GROUND_H);
        ctx.fillStyle = groundPattern;
        ctx.fillRect(0, 0, W + 42, GROUND_H);
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.fillRect(0, H - GROUND_H, W, 3);
    }

    function drawBird() {
        var angle = Math.max(-0.42, Math.min(1.15, bird.vy / 12));
        ctx.save();
        ctx.translate(BIRD_X, bird.y);
        ctx.rotate(angle);
        ctx.drawImage(birds[bird.frame], -BIRD_W / 2, -BIRD_H / 2, BIRD_W, BIRD_H);
        ctx.restore();
    }

    function drawButton(label) {
        var bw = 320, bh = 82, bx = (W - bw) / 2, by = H - 210;
        ctx.drawImage(imgs.btn, bx, by, bw, bh);
        ctx.fillStyle = '#3b3320';
        ctx.font = '600 32px "Noto Sans SC", Arial, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, W / 2, by + bh / 2 + 1);
    }

    function drawScore(text, size, y) {
        ctx.font = '700 ' + size + 'px "Noto Sans SC", Arial, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(35,64,58,.72)';
        ctx.strokeText(text, W / 2, y);
        ctx.fillStyle = '#fff';
        ctx.fillText(text, W / 2, y);
    }

    function draw() {
        ctx.clearRect(0, 0, W, H);
        drawSky();
        drawClouds();
        drawPillars();
        drawGround();
        drawBird();
        if (state === 'playing') drawScore(String(score), 72, 110);
        if (state === 'ready') {
            drawScore('Flappy Cherry', 62, 190);
            ctx.font = '400 22px "Noto Sans SC", Arial, sans-serif';
            ctx.textAlign = 'center'; ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(35,64,58,.6)'; ctx.fillStyle = '#fff';
            ctx.strokeText('点击 / 触摸屏幕，让小鸟飞起来', W / 2, 250);
            ctx.fillText('点击 / 触摸屏幕，让小鸟飞起来', W / 2, 250);
            drawButton('开始游戏');
        }
        if (state === 'over') {
            drawScore(String(score), 96, 210);
            ctx.font = '400 24px "Noto Sans SC", Arial, sans-serif';
            ctx.textAlign = 'center'; ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(35,64,58,.6)'; ctx.fillStyle = '#fff';
            ctx.strokeText('最高纪录 ' + best, W / 2, 300);
            ctx.fillText('最高纪录 ' + best, W / 2, 300);
            drawButton('再来一次');
        }
    }

    function loop(t) {
        var dt = last ? Math.min((t - last) / 16.6667, 3) : 1;
        last = t;
        update(dt);
        draw();
        requestAnimationFrame(loop);
    }

    function init() {
        var jobs = [];
        Object.keys(files).forEach(function (k) {
            var v = files[k];
            if (Array.isArray(v)) {
                jobs.push(Promise.all(v.map(load)).then(function (arr) {
                    if (k === 'bird') birds = arr;
                    else {
                        clouds = [
                            { img: arr[0], x: 180, y: 90, w: 230, h: 157, speed: 0.18, alpha: 0.75 },
                            { img: arr[1], x: 720, y: 190, w: 300, h: 204, speed: 0.28, alpha: 0.62 },
                            { img: arr[2], x: 1080, y: 60, w: 160, h: 108, speed: 0.12, alpha: 0.7 },
                            { img: arr[1], x: 30, y: 400, w: 250, h: 170, speed: 0.22, alpha: 0.45 }
                        ];
                    }
                }));
            } else jobs.push(load(v).then(function (i) { imgs[k] = i; }));
        });
        return Promise.all(jobs);
    }

    document.getElementById('stage').addEventListener('pointerdown', function (e) { e.preventDefault(); flap(); });
    window.addEventListener('keydown', function (e) {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') { e.preventDefault(); flap(); }
    });
    window.addEventListener('resize', resize);
    document.getElementById('sound').addEventListener('click', function (e) {
        muted = !muted;
        Object.keys(snd).forEach(function (k) { snd[k].muted = muted; });
        e.currentTarget.textContent = muted ? '音效 关' : '音效 开';
        if (!muted && state === 'playing') startBgm();
    });
    document.getElementById('fullscreen').addEventListener('click', function () {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    });

    resize();
    init().then(function () {
        reset();
        document.getElementById('loading').classList.add('done');
        requestAnimationFrame(loop);
    }).catch(function (err) {
        document.getElementById('loading').textContent = '素材加载失败: ' + err.message;
    });
})();
