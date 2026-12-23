'use strict';

// 英文由贝塞尔路径描边，中文单独栅格化成纹理。文字在成树后显示。
const MESSAGE_FONT = '"Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';
const MESSAGE_PX = 3;          // 留言纹理每个字样坐标单位的像素数
const MESSAGE_SIZE = 26;       // 字号
const NO_HEAD = '，。！？：；、）》」』”’…';   // 这些标点不能落在行首
// 横竖屏各排一次。竖屏把行宽放到接近屏宽、行距收紧，留言才不会压到树顶的星。
const MESSAGE_WIDE = {width: 612, lead: 40, top: 72};
const MESSAGE_TALL = {width: 874, lead: 35, top: 70};

function wrapMessage(text, ctx, maxWidth) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const ch of Array.from(para)) {
      if (line && !NO_HEAD.includes(ch) && ctx.measureText(line + ch).width > maxWidth) {
        lines.push(line);
        line = '';
      }
      line += ch;
    }
    lines.push(line);
  }
  return lines;
}

// 称呼单独占一行，其余正文自动换行，并让各行长度尽量接近。
function messageLines(words, width) {
  const text = String(words).trim();
  const colon = text.indexOf('：');
  const head = colon > 0 && colon < 16 ? text.slice(0, colon + 1) : '';
  const body = head ? text.slice(colon + 1) : text;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = MESSAGE_SIZE * MESSAGE_PX + 'px ' + MESSAGE_FONT;
  const full = width * MESSAGE_PX;
  const count = wrapMessage(body, probe, full).length;
  let w = full;
  while (w > 240 && wrapMessage(body, probe, w - 12).length === count) w -= 12;
  return (head ? [head] : []).concat(wrapMessage(body, probe, w));
}

function inscription(spec) {
  const rows = messageLines(SETTINGS.message, spec.width);
  const tile = document.createElement('canvas');
  tile.width = spec.width * MESSAGE_PX;
  tile.height = Math.max(1, rows.length) * spec.lead * MESSAGE_PX;
  const ctx = tile.getContext('2d');
  ctx.font = MESSAGE_SIZE * MESSAGE_PX + 'px ' + MESSAGE_FONT;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  rows.forEach((line, i) => ctx.fillText(line, tile.width * .5, (i + .5) * spec.lead * MESSAGE_PX));
  const tex = texture();
  upload(tex, tile);
  return {tex, width: spec.width, height: rows.length * spec.lead, top: spec.top};
}
const messageBlocks = {wide: inscription(MESSAGE_WIDE), tall: inscription(MESSAGE_TALL)};
const letterCommon = `
uniform vec4 box;
vec2 place(vec2 p) {return vec2(box.x+p.x*box.z, box.y-p.y*box.z); }
`;
const script = program(pre + letterCommon + `
layout(location = 0) in vec4 points;
layout(location = 1) in vec2 info;
out float progressW; out float across; out float sizePen;
void main() {
  progressW = info.y;
  float px = zoom()*box.z;
  float width = info.x*px;
  gl_Position = clip(place(points.xy+points.zw*(info.x+.85/px)));

  across = gl_VertexID%2==0?-1.:1.;
  sizePen = width;
}`, fshead + `
in float progressW; in float across; in float sizePen; uniform vec4 box;
void main() {
  float dist = abs(across)*(sizePen+.85)-sizePen;
  float v = s(.69, -.68, dist);
  float shine = exp(-abs(progressW-box.w)*38.);
  float a = s(progressW-.002, progressW+.0001, box.w)*v;
  vec3 gild = vec3(1.48, .899, .37)+vec3(1.6, 1.26, .78)*shine;
  color = vec4(gild*a, 0.);
}`);
const subtitle = program(quad, fshead + letterCommon + `
in vec2 uv;
uniform sampler2D words;
uniform vec3 block;   // 宽、高、顶端离字样基线的距离
void main() {
  vec2 xy = (gl_FragCoord.xy-vec2(res.x*.5, 0.))/zoom();
  vec2 q = (xy-place(vec2(0., block.z+block.y*.5)))/(block.xy*box.z)+.5;
  if (any(greaterThan(abs(q-.5), vec2(.5))))discard;
  // 从左到右、从上到下逐行点亮。
  float light = s(22.46, 23.63, T-q.x*.72-(1.-q.y)*1.1);
  float a = texture(words, q).a;
  color = vec4(vec3(1.13, 1.01, .84)*light*a, 0.);
}`);
const nib = program(pre + letterCommon + `
layout(location = 0) in vec4 data;
layout(location = 1) in vec4 attrs;
out vec3 tint;
void main() {
  float delta = box.w-data.z;
  float ran = attrs.z;
  float dt = sat(delta*5.);
  float sp = data.w;
  vec2 p = data.xy+vec2(attrs.x*dt, attrs.y*dt+dt*dt*32.)*sp;
  gl_Position = clip(place(p));
  float size = attrs.w;
  float fade = s(0., .001, delta)*exp(-delta*27.)*s(1.15, .995, box.w);
  if (delta<0.||delta>.19)gl_Position = vec4(4., 4., 4., 1.);
  gl_PointSize = max(1., zoom()*box.z*size);
  tint = vec3(1.8, 1.13, .49)*fade*(.4+ran*.7);
}`, fshead + `
in vec3 tint;
void main() {
  vec2 p = gl_PointCoord*2.-1.;
  float d = dot(p, p);
  color = vec4(tint*max(0., 1.-d), 0.);
}`);
const scriptLight = program(quad, fshead + letterCommon + `
uniform vec3 tip;
void main() {
  vec2 p = (gl_FragCoord.xy/zoom()-vec2(500.*res.x/res.y, 0.)-place(tip.xy));
  float r = length(p);
  float flare = exp(-abs(p.x)*1.43-abs(p.y)*.076)+exp(-abs(p.y)*1.24-abs(p.x)*.061);
  vec3 c = vec3(2.3, 1.33, .53)*(flare+3.3*exp(-r*.37)+.32*exp(-r*.053))*tip.z;
  color = vec4(c, 0.);
}`);

function makeLetters() {
  let path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  let coords = [],
    segments = [],
    n = 0,
    penX = 0;

  function stroke(d, power = 1, x = penX) {
    path.setAttribute('d', d);
    let L = path.getTotalLength(),
      steps = Math.ceil(L / .77),
      first = n;

    function pos(i) {
      let p = path.getPointAtLength(L * clamp(i / steps));
      return [x + p.x - p.y * .535, p.y];
    }
    for (let i = 0; i <= steps; i++) {
      let a = pos(i - 1),
        b = pos(i + 1),
        pt = pos(i),
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        len = Math.hypot(dx, dy) || 1;
      let w = (.77 + 2.89 * pow(clamp((dy + .08 * dx) / len), 1.7)) * power;
      let taper = min(1, .61 + min(i, steps - i) * .061);
      coords.push([pt[0], pt[1], -dy / len, dx / len, w * taper]);
      n++;
    }
    segments.push([first, n - 1]);
  }

  function glyph(w, d) {
    stroke(d);
    penX += w
  }
  const e = () => glyph(35, 'M0 -15 C10 -20 27 -28 22 -35 C18 -42 -1 -32 0 -13 C1 7 20 3 35 -15');
  const rr = () => glyph(35, 'M0 -15 C9 -25 12 -38 7 -38 C1 -38 2 -27 22 -35 C11 -18 15 2 35 -15');
  const ss = () => glyph(34,
    'M0 -15 C9 -25 12 -33 12 -38 C8 -34 22 -17 20 -7 C17 7 -4 -1 0 -8 C4 -14 13 11 34 -15');
  // M and its opening swash
  stroke(
    'M-19 -50 C-58 -39 -53 -86 -16 -92 C-1 -96 6 -90 4 -71 C3 -51 3 -14 -6 -4 C-17 8 -43 6 -37 -9 C-33 -20 -18 -16 -20 -10'
    );
  stroke(
    'M-3 -10 C3 -31 17 -85 30 -91 C42 -96 34 -44 35 -8 C43 -37 65 -89 74 -94 C84 -98 65 -20 77 -5 C81 2 89 -1 100 -15'
    );
  penX = 100;
  e();
  rr();
  rr();
  glyph(48,
    'M0 -15 C9 -25 8 -38 5 -37 C0 -36 -1 0 10 -1 C21 0 28 -23 28 -37 C26 -1 31 42 12 50 C-8 58 -17 33 12 19 C27 11 40 -3 48 -15'
    );
  penX += 55;
  stroke('M44 -54 C79 -72 57 -111 17 -89 C-28 -63 -21 26 32 -2 C50 -12 56 -28 44 -27 C37 -26 42 -3 72 -15');
  stroke('M-14 -65 C-29 -49 -48 -71 -22 -90 C0 -107 25 -98 38 -83', .76);
  penX += 72;
  glyph(46,
    'M0 -15 C19 -41 25 -89 12 -85 C-5 -80 2 -20 1 0 C3 -19 13 -39 23 -37 C34 -35 16 -2 30 -1 C35 0 41 -8 46 -15'
    );
  rr();
  glyph(26, 'M0 -15 C5 -22 7 -33 6 -37 C4 -31 0 -1 11 -1 C16 -1 21 -8 26 -15');
  stroke('M6 -56 C6 -59 13 -60 10 -53 C7 -48 4 -51 6 -56', 1.12, penX - 26);
  ss();
  stroke('M-9 -38 C6 -47 21 -40 28 -42', .86);
  glyph(32, 'M0 -15 C11 -32 11 -63 10 -68 C8 -43 0 -1 13 0 C20 0 26 -7 32 -15');
  glyph(67,
    'M0 -15 C7 -29 3 -35 2 -36 C1 -26 1 -1 2 -1 C3 -14 10 -37 18 -37 C25 -37 21 -15 22 -1 C23 -18 33 -39 40 -37 C50 -33 39 -2 51 -1 C56 -1 60 -6 67 -15'
    );
  glyph(45, 'M0 -15 C12 -44 30 -40 26 -29 C23 -44 0 -36 1 -13 C2 10 23 -3 27 -36 C24 -10 24 17 45 -15');
  stroke(
    'M0 -15 C6 -23 14 -33 13 -39 C10 -33 27 -15 21 -5 C14 8 -4 -3 2 -9 C9 -16 27 17 69 -8 C102 -30 88 -56 74 -46 C68 -41 74 -36 79 -38'
    );
  stroke('M88 -17 C55 44 -55 21 -108 36 C-141 45 -126 59 -100 46', .73);
  const minX = coords.reduce((v, p) => min(v, p[0]), 1e4),
    maxX = coords.reduce((v, p) => max(v, p[0]), -1e4);
  let center = (minX + maxX) / 2;
  for (let p of coords) p[0] -= center;
  let ink = [],
    dust = [];
  for (let [start, end] of segments) {
    for (let j = start; j < end; j++) {
      for (let [i, k] of [[j, -1], [j, 1], [j + 1, -1], [j + 1, 1], [j + 1, -1], [j, 1]]) {
        let p = coords[i];
        ink.push(p[0], p[1], p[2] * k, p[3] * k, p[4], i / n);
      }
      if (r() < .59) {
        let [x, y] = coords[j];
        dust.push(x, y, j / n, range(.47, 1.6), normal() * 73, normal() * 91, r(), range(1.1, 4.2));
      }
    }
  }
  return {
    coords,
    ink: geom(script, ink, [4, 2], gl.TRIANGLES),
    dust: geom(nib, dust, [4, 4]),
    width: maxX - minX
  };
}

const lettering = makeLetters();

function writeGreeting(t) {
  if (t < 15.) return;
  const R = W / H,
    tall = R < 1.31;
  const w = tall ? min(520, R * 850) : min(617, R * 336);
  const idx = (t - 18.65) / 4.04;
  const box = [tall ? 0 : -min(R * 234, 454), tall ? 890 : 565, w / lettering.width, clamp(idx, -.01, 1.2)];
  for (let p of [script, subtitle, nib, scriptLight]) {
    gl.useProgram(p.p);
    gl.uniform4fv(p.u.box, box)
  }
  lettering.ink();
  if (t < 23.5 && idx > 0) {
    lettering.dust();
    gl.useProgram(scriptLight.p);
    let xy = lettering.coords[Math.floor(clamp(idx) * (lettering.coords.length - 1))];
    gl.uniform3f(scriptLight.u.tip, xy[0], xy[1], smooth(1.11, 1, idx));
    pass(scriptLight);
  }
  if (t > 22.36) {
    const block = tall ? messageBlocks.tall : messageBlocks.wide;
    gl.useProgram(subtitle.p);
    gl.uniform3f(subtitle.u.block, block.width, block.height, block.top);
    pass(subtitle, {
      words: block.tex
    });
  }
}
