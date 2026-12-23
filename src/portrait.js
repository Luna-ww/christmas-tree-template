'use strict';

// 星尘聚成 Q 版形象。点云由 tools/portrait_points.py 生成，清晰图层由 tools/portrait_image.py 生成。
// 点云落定后换成原图抠图，边缘和颜色都不再受点距影响；周围再绕一圈金色闪粉。
const figure = program(pre + `
layout(location = 0) in vec2 spot;   // 目标位置，以目标宽度为单位
layout(location = 1) in vec4 tint;   // 颜色与覆盖率
layout(location = 2) in vec2 rnd;
uniform vec4 box;                    // 目标中心 x、y，目标宽度，聚拢进度
uniform float settle;                // 0 只画点云，1 只画清晰图层
out vec4 col;
void main() {
  float h = rnd.x;
  float ang = fract(rnd.x*71.3+rnd.y*13.7)*TAU;
  float rad = (240.*pow(1.-h, 1.105)+4.)*sqrt(fract(rnd.y*37.9));
  vec2 from = screen(orbit(vec3(rad*cos(ang), 41.+h*674., rad*sin(ang))));
  vec2 to = box.xy+spot*box.z;
  float delay = .30*rnd.y+.22*(.5-spot.y/${PORTRAIT_ASPECT.toFixed(4)});
  float d = sat((box.w-delay)/.48);
  float e = d*d*(3.-2.*d);
  float k = 1.-e;
  vec2 p = to+rot((1.-k)*(2.6+rnd.x*1.8))*(from-to)*k;
  float size = box.z/${PORTRAIT_COLS.toFixed(1)}*1.9*(1.+.6*k);
  gl_PointSize = max(1., size*zoom()*(1.+.22*k*sin(T*2.3+rnd.y*40.)));
  gl_Position = clip(p);
  if (d<=0.) gl_Position = vec4(4., 4., 4., 1.);
  // 聚拢途中保持星尘的通透感，落定后完全不透明。
  float a = mix(tint.a, 1., smoothstep(.6, 1., e))*smoothstep(0., .12, d)*(1.-settle);
  // 抵消片尾的色调映射与泛光叠加，让成形的颜色贴近原图。
  vec3 base = pow((tint.rgb+.028)/1.032, vec3(2.))/1.62;
  col = vec4(mix(vec3(1.45, 1.05, .5), base, smoothstep(.55, 1., e))*a, a);
}`, fshead + `
in vec4 col;
void main() {
  vec2 p = gl_PointCoord*2.-1.;
  float s = smoothstep(0., .35, 1.-dot(p, p));
  color = col*s;
}`);

const portrait = geom(figure, PORTRAIT_POINTS, [2, 4, 2]);

// 原图抠图。尺寸与点云的目标框完全一致，所以两者可以无缝交接。
const cutout = program(pre + `
layout(location = 0) in vec2 corner;
uniform vec4 box;
out vec2 uv;
void main() {
  uv = corner+.5;
  gl_Position = clip(box.xy+vec2(corner.x, corner.y*${PORTRAIT_ASPECT.toFixed(4)})*box.z);
}`, fshead + `
in vec2 uv;
uniform sampler2D photo;
uniform float settle;
void main() {
  vec4 t = texture(photo, uv);
  vec3 c = pow((t.rgb+.028)/1.032, vec3(2.))/1.62;
  float a = t.a*settle;
  color = vec4(c*a, a);
}`);

const cutoutQuad = geom(cutout, [-.5, -.5, .5, -.5, -.5, .5, .5, .5], [2], gl.TRIANGLE_STRIP);
const cutoutTex = texture();
let cutoutReady = false;
if (typeof PORTRAIT_IMAGE === 'string') {
  const img = new Image();
  img.onload = () => {
    upload(cutoutTex, img);
    cutoutReady = true;
    if (window.FirPlayer) FirPlayer.redraw();
  };
  img.src = PORTRAIT_IMAGE;
}

// 绕着形象转的金粉。分前后两层画，转到身后的那半圈会被人物挡住。
const glitter = program(pre + `
layout(location = 0) in vec4 seed;   // 相位、高度、远近、大小
uniform vec4 box;
uniform float settle;
uniform float side;
out vec3 tint;
void main() {
  float ang = seed.x*TAU+live*(.5+.55*seed.z);
  float front = sin(ang);
  float radius = box.z*(.47+.2*seed.z);
  vec2 p = box.xy+vec2(cos(ang)*radius, (seed.y-.5)*box.z*${PORTRAIT_ASPECT.toFixed(4)}*.92+front*box.z*.05);
  float twinkle = .5+.5*sin(live*(2.1+2.4*seed.w)+seed.x*41.);
  float near = .5+.5*front;
  gl_PointSize = max(1., box.z*(.011+.026*seed.w)*(.65+.7*near)*zoom());
  gl_Position = clip(p);
  tint = vec3(1.5, 1.03, .43)*settle*(.25+.75*twinkle)*(.35+.65*near);
  if (side*front<0.) gl_Position = vec4(4., 4., 4., 1.);
}`, fshead + `
in vec3 tint;
void main() {
  vec2 p = gl_PointCoord*2.-1.;
  float d = dot(p, p);
  color = vec4(tint*max(0., 1.-d)*exp(-d*1.6), 0.);
}`);

// 闪粉用自己的随机序列，不占用其他粒子层的种子。
let glitterSeed = 20261225;
const glitterRandom = () => (glitterSeed = (Math.imul(glitterSeed, 1664525) + 1013904223) >>> 0) / 4294967296;
const glitterPoints = geom(glitter, Array.from({
  length: 260 * 4
}, glitterRandom), [4]);

function figureBox(score) {
  const k = (score - SETTINGS.portraitStart) / SETTINGS.portraitSpan;
  if (!SETTINGS.portrait || k <= 0) return null;
  const R = W / H, tall = R < 1.31, cam = stageCamera(R, score);
  // 竖屏时形象取树高的一半并靠右贴边，横屏保持原来的宽度。
  const w = tall ? min(650 * cam[2] * .5 / PORTRAIT_ASPECT, 500 * R * .82) : 340;
  // 脚底贴着水面，形象才能和倒影接上。
  const y = cam[1] + 3 + w * PORTRAIT_ASPECT * .5;
  return [tall ? 500 * R - 12 - w * .5 : 590, y, w, min(k, 1)];
}

function drawGlitter(box, settle, side) {
  gl.useProgram(glitter.p);
  gl.uniform4fv(glitter.u.box, box);
  gl.uniform1f(glitter.u.settle, settle);
  gl.uniform1f(glitter.u.side, side);
  glitterPoints();
}

function drawFigure(score) {
  const box = figureBox(score);
  if (!box) return;
  const settle = cutoutReady ? smooth(.84, 1., box[3]) : 0;
  if (settle > 0) {
    add();
    drawGlitter(box, settle, -1);
  }
  over();
  if (settle < 1) {
    gl.useProgram(figure.p);
    gl.uniform4fv(figure.u.box, box);
    gl.uniform1f(figure.u.settle, settle);
    portrait();
  }
  if (settle > 0) {
    gl.useProgram(cutout.p);
    gl.uniform4fv(cutout.u.box, box);
    gl.uniform1f(cutout.u.settle, settle);
    gl.uniform1i(cutout.u.photo, 0);
    useTex(0, cutoutTex);
    cutoutQuad();
  }
  if (settle > 0) {
    add();
    drawGlitter(box, settle, 1);
  }
}
