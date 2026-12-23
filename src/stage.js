'use strict';

// 只渲染透明前景。山、水和天空在画布下面，不占用树的纹理单元。
// 每一帧只依赖传入秒数，暂停、倒放、逐帧检查与顺播走同一条路径。
// 树长成后身后的一圈暖光，随空闲时钟缓慢呼吸。
const halo = program(quad, fshead + `
in vec2 uv;
void main() {
  float w = 1000.*res.x/res.y;
  vec2 v = (uv-.5)*vec2(w, 1000.)+vec2(0., 500.);
  vec2 d = (v-vec2(cam.x, cam.y+380.*cam.z))/(vec2(250., 400.)*cam.z);
  float breathe = .55+.45*sin(live*1.15);
  color = vec4(vec3(1., .7, .32)*exp(-dot(d, d)*1.6)*s(4.6, 7.5, score)*(.012+.02*breathe)*${Number(SETTINGS.glow || 0).toFixed(2)}, 0.);
}`);

function renderTree(seconds, { pure = false, greeting = SETTINGS.greeting, live = 0 } = {}) {
  const score = clamp(seconds, 0, DURATION);
  const T = storyTime(score) + live;
  const camera = stageCamera(W / H, score);
  useTex(7, noise);
  for (const {p, u} of programs) {
    gl.useProgram(p);
    if (u.score) gl.uniform1f(u.score, score + live);
    if (u.T) gl.uniform1f(u.T, p === flower.p ? score + live : T);
    if (u.live) gl.uniform1f(u.live, live);
    if (u.cam) gl.uniform4fv(u.cam, camera);
    if (u.res) gl.uniform2f(u.res, W, H);
    if (u.winding) gl.uniform1f(u.winding, SETTINGS.turns);
    if (u.f) gl.uniform1f(u.f, 2180);
    if (u.noiseMap) gl.uniform1i(u.noiseMap, 7);
    if (u.enableWater) gl.uniform1i(u.enableWater, SETTINGS.reflection ? 1 : 0);
  }

  // 树针与挂球以透明度遮挡，霜花、流星、金环以加法累积。
  gl.clearColor(0, 0, 0, 0);
  bind(fx);
  gl.clear(gl.COLOR_BUFFER_BIT);
  if (SETTINGS.glow && score >= 4.6) {
    add();
    pass(halo);
  }
  if (score >= 2.054) {
    over();
    drawTree();
    add();
    drawLace();
    drawSparks();
    if (SETTINGS.ornaments) {
      over();
      drawBells();
    }
  }
  add();
  if (SETTINGS.reflection) {
    if (T >= 3) lakeStars();
    if ((T > .95 && T < 2.93) || (T > 3 && T < 4.9)) splash();
  }
  if (score >= 2.054) rootLight();
  drawRibbon();
  if (score >= 2.054 && T < 18.2) drawMagic();
  if (score >= 2.054 && T < 9.5) drawDrift();
  pass(star);
  if (T > 9 && T < 13) crown();
  if (SETTINGS.photos) {
    over();
    drawCards(score);
  }
  if (SETTINGS.portrait) {
    over();
    drawFigure(score);
  }

  // 倒影取自这一帧的发光粒子。随后加雪花、烟花和手写字，避免它们落在水里。
  off();
  bind(scene);
  pass(composite, { magic: fx.tex });
  if (!pure) {
    add();
    if (SETTINGS.fireworks) celebrate(score + live);
    if (SETTINGS.snow) { snow(); defocus(); }
    if (greeting) writeGreeting(T);
    off();
  }

  // 缩小再逐层叠回，在亮点周围形成柔和的光晕。
  for (let i = 0; i < blooms.length; i++) {
    bind(blooms[i]);
    pass(down, { src: (i ? blooms[i - 1] : scene).tex });
  }
  add();
  for (let i = blooms.length - 1; i > 0; i--) {
    bind(blooms[i - 1]);
    pass(up, { src: blooms[i].tex });
  }
  off();
  bind(null);
  pass(film, { src: scene.tex, glow: blooms[0].tex });
}
