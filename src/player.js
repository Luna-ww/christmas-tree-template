'use strict';

// 页面只有三层：背景视频、透明画布前景，以及播放时的跳过按钮和播完后的两个入口。
(() => {
  // 初始化已经出错（缺 WebGL 2、着色器编译失败等）时把提示留在屏幕上，不要再往下跑。
  if (window.__treeFatal) return;
  const byId = id => document.getElementById(id);
  const player = byId('player');
  const frame = byId('frame');
  const plate = byId('plate');
  const skip = byId('skip');
  const hints = byId('hints');
  const note = byId('notice');
  const hasVideo = !!(plate.dataset.wide && plate.dataset.tall);
  // pure 是「纯树模式」：不画雪、烟花和文字。背景视频只是装饰，出问题也不影响树。
  let pure = !hasVideo || !SETTINGS.background;
  let backdrop = !pure;
  let tall = false;
  let playing = false;
  let seconds = 0;
  let live = 0;   // 播完之后的空闲秒数，驱动闪烁、浮动和闪粉
  let origin = 0;
  let last = 0;
  let nextDraw = 0;
  let request = 0;
  let nudge = 0;
  let wokeAt = -1e9;
  const interval = 1000 / clamp(SETTINGS.fps, 1, 60);
  // 帧时间持续偏高或显存吃紧时降一档分辨率（不设上限 → 1280 → 960）。
  const EDGES = [0, 1280, 960];
  let edgeStep = 0, frames = 0, gapSum = 0, startedAt = 0;
  const remember = step => {
    try { sessionStorage.setItem('tree-edge', String(step)); } catch (e) {}
  };
  try {
    edgeStep = Math.min(EDGES.length - 1, parseInt(sessionStorage.getItem('tree-edge') || '0', 10) || 0);
  } catch (e) {}

  // 长边上限控制显存占用。输出按 16 的倍数取整，保持准确的 16:9 或 9:16。
  function fit() {
    tall = SETTINGS.orientation === 'auto' ? innerHeight > innerWidth : SETTINGS.orientation === 'tall';
    const unit = Math.min(player.clientWidth / (tall ? 9 : 16), player.clientHeight / (tall ? 16 : 9));
    frame.style.width = unit * (tall ? 9 : 16) + 'px';
    frame.style.height = unit * (tall ? 16 : 9) + 'px';
    // 保留足够的采样密度，避免小屏上一个像素的亮点叠加成白雾。
    const edge = Math.min(clamp(SETTINGS.maxEdge, 960, 3840), EDGES[edgeStep] || 3840);
    const n = Math.floor(Math.min(edge / 16, Math.max(80, unit * (window.devicePixelRatio || 1))));
    try {
      resize(n * (tall ? 9 : 16), n * (tall ? 16 : 9));
    } catch (err) {
      // 显存不够就退一档再试，退到底还不行才把错误抛出去。
      if (edgeStep >= EDGES.length - 1) throw err;
      edgeStep++;
      remember(edgeStep);
      return fit();
    }
    if (backdrop) {
      const path = tall ? plate.dataset.tall : plate.dataset.wide;
      if (plate.getAttribute('src') !== path) {
        plate.src = path;
        plate.load();
      } else if (plate.readyState >= 1) {
        plate.currentTime = Math.min(seconds, DURATION - 1/60);
      }
    }
    draw();
  }

  function draw() {
    renderTree(seconds, {pure, live});
    updateCards(seconds, live);
  }

  function controls() {
    skip.hidden = !playing;
    hints.hidden = playing || seconds < DURATION;
  }

  // 视频只做跟随：进度由墙上时钟决定，视频偏了才把它的播放位置拨回来。
  function follow(now) {
    if (!backdrop || plate.readyState < 2 || plate.paused || plate.seeking) return;
    if (Math.abs(plate.currentTime - seconds) < .35 || now - nudge < 1500) return;
    nudge = now;
    plate.currentTime = Math.min(seconds, DURATION - 1/60);
  }

  // 连续 30 帧平均超过 50 毫秒就降一档，降下来之后不再升回去。
  function watchSpeed(now, gap) {
    if (!playing || gap <= 0 || gap > 500 || now - startedAt < 2000) return;
    frames++;
    gapSum += gap;
    if (frames < 30) return;
    const average = gapSum / frames;
    frames = 0;
    gapSum = 0;
    if (average > 50 && edgeStep < EDGES.length - 1) {
      edgeStep++;
      remember(edgeStep);
      fit();
    }
  }

  function tick(now) {
    const gap = last ? now - last : 0;
    const dt = Math.min(.1, gap / 1000);
    last = now;
    const idle = !playing && seconds >= DURATION;
    if (idle) live += dt;
    if (now >= nextDraw - 1) {
      nextDraw = now + interval - Math.min(interval / 2, Math.max(0, now - nextDraw));
      if (playing) {
        // 进度只认墙上时钟：视频被拦、没下完或解码不了时，动画照常往前走。
        // 单帧最多前进 0.25 秒，掉帧或切到后台时不会一下跳到片尾。
        seconds = clamp(Math.min((now - origin) / 1000, seconds + .25), 0, DURATION);
        origin = now - seconds * 1000;
        follow(now);
        if (seconds >= DURATION) finish();
        else draw();
      } else if (idle) {
        draw();
      }
    }
    watchSpeed(now, gap);
    request = requestAnimationFrame(tick);
  }

  function pause() {
    playing = false;
    plate.pause();
    controls();
  }

  function setTime(t) {
    seconds = clamp(t, 0, DURATION);
    live = 0;
    origin = performance.now() - seconds * 1000;
    if (backdrop && plate.readyState >= 1) plate.currentTime = Math.min(seconds, DURATION - 1/60);
    draw();
    controls();
  }

  function finish() {
    seconds = DURATION;
    live = 0;
    playing = false;
    if (backdrop) {
      plate.pause();
      if (plate.readyState >= 1) plate.currentTime = DURATION - 1/60;
    }
    draw();
    controls();
  }

  function start() {
    if (playing) return;
    if (seconds >= DURATION) setTime(0);
    playing = true;
    startedAt = performance.now();
    frames = 0;
    gapSum = 0;
    if (backdrop) {
      // 有的内核只认属性、不认特性，这里再声明一次；被拦也不影响进度。
      plate.muted = true;
      plate.playsInline = true;
      const p = plate.play();
      if (p && p.catch) p.catch(() => {});
    }
    origin = performance.now() - seconds * 1000;
    nextDraw = performance.now();
    controls();
  }

  byId('restart').onclick = () => {
    pause();
    setTime(0);
    start();
  };
  skip.onclick = finish;
  plate.addEventListener('loadedmetadata', () => {
    if (backdrop) plate.currentTime = Math.min(seconds, DURATION - 1/60);
  });
  plate.addEventListener('error', () => {
    if (!backdrop) return;
    backdrop = false;
    plate.hidden = true;
    note.textContent = '背景暂时不可用，圣诞树照常播放。';
    note.hidden = false;
    setTimeout(() => { note.hidden = true; }, 2800);
  });
  // 微信内置浏览器等环境会拦掉自动播放：用户第一次碰屏幕时再试一次。
  const wake = () => {
    if (!backdrop || !plate.paused) return;
    const now = performance.now();
    if (now - wokeAt < 2000) return;
    wokeAt = now;
    if (playing) {
      const p = plate.play();
      if (p && p.catch) p.catch(() => {});
    } else if (plate.readyState < 2) {
      plate.load();   // 已经停稳，只需要把最后一帧取出来
    }
  };
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(type => window.addEventListener(type, wake, {passive: true}));
  let resizeRequest;
  window.addEventListener('resize', () => {
    clearTimeout(resizeRequest);
    resizeRequest = setTimeout(fit, 110);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else {
      draw();
      // 有的内置浏览器打开时把页面当成不可见，回来时要把动画接上，而不是停在一帧上。
      if (!playing && seconds < DURATION && byId('viewer').hidden) start();
    }
  });
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();   // 允许浏览器稍后把上下文还回来
    pause();
    note.textContent = '图形上下文已丢失，正在尝试恢复…';
    note.hidden = false;
    remember(Math.min(EDGES.length - 1, edgeStep + 1));
  });
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  // 对外提供常用操作，方便把页面嵌到别处。
  window.FirPlayer = Object.freeze({
    play: start, pause,
    seek(t) { if (Number.isFinite(t)) { pause(); setTime(t); } },
    redraw: draw,
    get time() { return seconds; },
    get duration() { return DURATION; },
    get playing() { return playing; }
  });

  note.hidden = true;
  plate.hidden = !backdrop;
  fit();
  controls();
  request = requestAnimationFrame(tick);
  if (SETTINGS.autoplay && !matchMedia('(prefers-reduced-motion: reduce)').matches) start();
  else setTime(8.35);
})();
