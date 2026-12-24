'use strict';

// 只在网址带 ?debug 时出现：把关键状态写在屏幕上，用来排查打不开的浏览器。
// 正常打开时这里什么都不做，也不影响画面。
(() => {
  if (!/[?&]debug\b/.test(location.search)) return;
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;margin:0;padding:8px 10px;max-width:92vw;' +
    'white-space:pre-wrap;word-break:break-all;font:11px/1.5 ui-monospace,Menlo,Consolas,monospace;' +
    'color:#9fe8b0;background:#000b;border:1px solid #9fe8b055;border-radius:6px;pointer-events:none';
  document.body.appendChild(box);
  const canvas = document.getElementById('tree');
  const plate = document.getElementById('plate');
  let lost = false;
  canvas.addEventListener('webglcontextlost', () => { lost = true; });
  const show = () => {
    let gl = null;
    try { gl = canvas.getContext('webgl2'); } catch (e) {}
    const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const p = window.FirPlayer;
    box.textContent = [
      'UA ' + navigator.userAgent,
      'WebGL2 ' + (gl ? 'ok' : 'MISSING') + (info ? ' / ' + gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''),
      'context lost ' + lost,
      'canvas ' + canvas.width + 'x' + canvas.height + ' css ' + canvas.clientWidth + 'x' + canvas.clientHeight,
      'hidden ' + document.hidden + ' dpr ' + devicePixelRatio,
      'player ' + (p ? 'ready' : 'MISSING') + ' time ' + (p ? p.time.toFixed(2) : '-') + '/' +
        (p ? p.duration : '-') + ' playing ' + (p ? p.playing : '-'),
      'video rs ' + plate.readyState + ' paused ' + plate.paused + ' t ' + plate.currentTime.toFixed(2) +
        ' err ' + (plate.error ? plate.error.code : '-') + ' net ' + plate.networkState,
      'cloud ' + (window.TreeCloud && TreeCloud.enabled ? 'on' : 'off')
    ].join('\n');
    requestAnimationFrame(show);
  };
  show();
})();
