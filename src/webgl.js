'use strict';

// WebGL 2 通用的着色器、顶点缓冲与渲染目标。
const canvas = document.getElementById('tree');
const gl = canvas.getContext('webgl2', {
  alpha: true,
  premultipliedAlpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  powerPreference: 'default',
  preserveDrawingBuffer: false
});
if (!gl) throw new Error("需要启用 WebGL 2");
let HDR = Boolean(gl.getExtension('EXT_color_buffer_float'));
const unit = gl.createVertexArray();
const programs = [];
// 链接后查找实际生效的 uniform，后续由 stage.js 统一赋值。
function program(vert, frag) {
  const p = gl.createProgram();
  for (let [src, type] of [[vert, gl.VERTEX_SHADER], [frag, gl.FRAGMENT_SHADER]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) + '\n' + src
      .split('\n').map((s, i) => i + 1 + ' ' + s).join('\n'));
    gl.attachShader(p, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  let u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    let k = gl.getActiveUniform(p, i).name;
    u[k] = gl.getUniformLocation(p, k);
  }
  const v = {
    p,
    u
  };
  programs.push(v);
  return v;
}

// 每组点只上传一次。返回的闭包只负责绑定 VAO 并绘制。
function geom(p, points, sizes, mode = gl.POINTS) {
  const vao = gl.createVertexArray(),
    buf = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  let stride = sizes.reduce((a, b) => a + b, 0),
    off = 0;
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  sizes.forEach((n, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4);
    off += n
  });
  gl.bindVertexArray(null);
  const count = points.length / stride;
  return () => {
    gl.bindVertexArray(vao);
    gl.useProgram(p.p);
    gl.drawArrays(mode, 0, count)
  };
}

function texture(repeat = false) {
  let tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (let name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, repeat ? gl
    .REPEAT : gl.CLAMP_TO_EDGE);
  for (let name of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl
    .LINEAR);
  return tex;
}

const noise = texture(true),
  noiseData = Uint8Array.from({
    length: 256 * 256
  }, () => r() * 256);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noiseData);

function upload(tex, img) {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}

// 优先使用半浮点以保留亮部层次，设备不支持时回退到 8 位。
function target(w, h) {
  for (let attempt = 0; attempt < 2; attempt++) {
    let tex = texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, HDR ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, HDR ? gl.HALF_FLOAT : gl
      .UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) return {
      fb,
      tex,
      w,
      h
    };
    // 有的设备声明支持半浮点却建不出画布，删掉重来并退回 8 位。
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tex);
    if (!HDR) break;
    HDR = false;
  }
  throw new Error('Framebuffer error');
}
let W = 0,
  H = 0,
  fx, scene, blooms = [],
  targets = [];

function resize(w, h) {
  if (W === w && H === h) return;
  W = canvas.width = w;
  H = canvas.height = h;
  for (const t of targets) {
    gl.deleteTexture(t.tex);
    gl.deleteFramebuffer(t.fb)
  }
  scene = target(W, H);
  fx = target(W, H);
  blooms = Array.from({
    length: 7
  }, (_, i) => target(max(1, w >> (i + 1)), max(1, h >> (i + 1))));
  targets = [fx, scene, ...blooms];
}

function bind(t) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
  gl.viewport(0, 0, t ? t.w : W, t ? t.h : H);
}

function useTex(k, tex) {
  gl.activeTexture(gl.TEXTURE0 + k);
  gl.bindTexture(gl.TEXTURE_2D, tex)
}

function pass(p, inputs = {}) {
  gl.useProgram(p.p);
  gl.bindVertexArray(unit);
  let k = 0;
  for (let name in inputs) {
    useTex(k, inputs[name]);
    gl.uniform1i(p.u[name], k++)
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function add() {
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE)
}

function over() {
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
}

function off() {
  gl.disable(gl.BLEND)
}
