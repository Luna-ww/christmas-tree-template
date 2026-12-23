'use strict';

// 页面只有三层：背景视频、透明画布前景，以及播放时的跳过按钮和播完后的两个入口。
(() => {
  const byId = id => document.getElementById(id);
  const player = byId('player');
  const frame = byId('frame');
  const plate = byId('plate');
  const skip = byId('skip');
  const hints = byId('hints');
  const note = byId('notice');
  const hasVideo = !!(plate.dataset.wide && plate.dataset.tall);
  let pure = !hasVideo || !SETTINGS.background;
  let tall = false;
  let playing = false;
  let seconds = 0;
  let live = 0;   // 播完之后的空闲秒数，驱动闪烁、浮动和闪粉
  let origin = 0;
  let last = 0;
  let nextDraw = 0;
  let request = 0;
  const interval = 1000 / clamp(SETTINGS.fps, 1, 60);

  // 长边上限控制显存占用。输出按 16 的倍数取整，保持准确的 16:9 或 9:16。
  function fit() {
    tall = SETTINGS.orientation === 'auto' ? innerHeight > innerWidth : SETTINGS.orientation === 'tall';
    const unit = Math.min(player.clientWidth / (tall ? 9 : 16), player.clientHeight / (tall ? 16 : 9));
    frame.style.width = unit * (tall ? 9 : 16) + 'px';
    frame.style.height = unit * (tall ? 16 : 9) + 'px';
    // 保留足够的采样密度，避免小屏上一个像素的亮点叠加成白雾。
    const edge = clamp(SETTINGS.maxEdge, 960, 3840);
    const n = Math.floor(Math.min(edge / 16, Math.max(80, unit * (window.devicePixelRatio || 1))));
    resize(n * (tall ? 9 : 16), n * (tall ? 16 : 9));
    if (!pure) {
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

  function tick(now) {
    const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
    last = now;
    const idle = !playing && seconds >= DURATION;
    if (idle) live += dt;
    if (now >= nextDraw - 1) {
      nextDraw = now + interval - Math.min(interval / 2, Math.max(0, now - nextDraw));
      if (playing) {
        // 显示背景时以实际解码时钟为准，防止卡顿造成漂移。
        const t = pure ? (now - origin) / 1000 : plate.currentTime;
        seconds = clamp(t, 0, DURATION);
        if (seconds >= DURATION || (!pure && plate.ended)) finish();
        else draw();
      } else if (idle) {
        draw();
      }
    }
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
    if (!pure && plate.readyState >= 1) plate.currentTime = Math.min(seconds, DURATION - 1/60);
    draw();
    controls();
  }

  function finish() {
    seconds = DURATION;
    live = 0;
    playing = false;
    if (!pure) {
      plate.pause();
      if (plate.readyState >= 1) plate.currentTime = DURATION - 1/60;
    }
    draw();
    controls();
  }

  function start() {
    if (playing || document.hidden) return;
    if (seconds >= DURATION) setTime(0);
    playing = true;
    if (!pure) {
      plate.play().catch(err => {
        if (err.name === 'NotAllowedError') pause();
      });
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
    if (!pure) plate.currentTime = Math.min(seconds, DURATION - 1/60);
  });
  plate.addEventListener('ended', () => { if (!pure && playing) finish(); });
  plate.addEventListener('error', () => {
    if (pure) return;
    pure = true;
    plate.hidden = true;
    note.textContent = '背景暂时不可用，已切换到纯树模式。';
    note.hidden = false;
    setTimeout(() => { note.hidden = true; }, 2800);
  });
  let resizeRequest;
  window.addEventListener('resize', () => {
    clearTimeout(resizeRequest);
    resizeRequest = setTimeout(fit, 110);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else draw();
  });
  canvas.addEventListener('webglcontextlost', () => {
    pause();
    note.textContent = '图形上下文已丢失，请关闭占用显存的页面后刷新。';
    note.hidden = false;
  });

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
  plate.hidden = pure;
  fit();
  controls();
  request = requestAnimationFrame(tick);
  if (SETTINGS.autoplay && !matchMedia('(prefers-reduced-motion: reduce)').matches) start();
  else setTime(8.35);
})();
