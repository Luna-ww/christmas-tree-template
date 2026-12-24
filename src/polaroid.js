'use strict';

// 拍立得照片挂在树的外缘，随树一起自转。图片以 data URL 内嵌，file:// 双击也能当纹理用。
const CARD_W = 76, CARD_H = 96, STRING = 16, SLOPE = .37, CARD_LIMIT = 12;
const cards = [];
let viewerOpen = false, viewing = 0, resumeAfter = false;

const polaroid = program(pre + `
layout(location = 0) in vec2 corner;
uniform vec3 anchor;
uniform vec3 right;
uniform vec3 down;
uniform vec4 card;   // 宽、高、吊线长、摆动相位
out vec2 uv; out vec2 local; out float fade;
void main() {
  float w = card.x, span = (card.z + card.y) / w;
  local = vec2(corner.x, (corner.y - .5) * span);
  uv = vec2(local.x + .5, (local.y + span) / (card.y / w));
  vec2 q = rot(.05 * sin(T * .9 + card.w) + .035 * sin(live * 1.6 + card.w * 2.3)) * local;
  // 片尾停稳后照片仍然轻轻上下浮动。
  vec3 base = anchor + vec3(0., 5. * sin(live * 1.1 + card.w), 0.);
  vec3 p = orbit(base + right * (q.x * w) - down * (q.y * w));
  vec3 a = orbit(base);
  float appear = s(0., .9, T - birth(anchor.y) - .2);
  // 转到树背面时淡出，避免盖住前面的枝叶。
  fade = s(-.1, .3, a.z / max(length(a.xz), 1.)) * appear;
  p.y += (1. - appear) * 14.;
  gl_Position = proj(p);
  if (fade < .004) gl_Position = vec4(4., 4., 4., 1.);
}`, fshead + `
in vec2 uv; in vec2 local; in float fade;
uniform vec4 card; uniform vec4 inner; uniform sampler2D photo, caption;
vec3 tone(vec3 c) {return pow((c + .028) / 1.032, vec3(2.)) / 1.62; }
void main() {
  vec3 c; float a;
  if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
    vec2 q = (uv - inner.xy) / (inner.zw - inner.xy);
    if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) c = tone(texture(photo, q).rgb);
    else {
      c = tone(vec3(.94, .92, .87) * (.9 + .1 * uv.y));
      // 照片下方留白处写时间和地点。
      vec2 k = (uv - vec2(.07, .03)) / vec2(.86, .15);
      if (k.x > 0. && k.x < 1. && k.y > 0. && k.y < 1.) c = mix(c, tone(vec3(.2, .15, .12)), texture(caption, k).a);
    }
    a = 1.;
  } else {
    a = s(.03, .01, abs(local.x));
    c = tone(vec3(.72, .62, .45));
  }
  color = vec4(c * a, a) * fade;
}`);

const cardQuad = geom(polaroid, [-.5, -.5, .5, -.5, -.5, .5, .5, .5], [2], gl.TRIANGLE_STRIP);
const frame = document.getElementById('frame');
const CAPTION_FONT = '"Kaiti SC","STKaiti","KaiTi","Songti SC","SimSun",serif';

// 卡片下沿的说明文字，宽度不够时自动缩小字号。
function captionTile(text) {
  const tile = document.createElement('canvas');
  tile.width = 512;
  tile.height = 112;
  const ctx = tile.getContext('2d');
  const size = 82;
  ctx.font = size + 'px ' + CAPTION_FONT;
  const wide = ctx.measureText(text).width;
  if (wide > 492) ctx.font = Math.floor(size * 492 / wide) + 'px ' + CAPTION_FONT;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 58);
  return tile;
}

function addCard(name, src, when = '', where = '') {
  const mime = /^data:image\/(\w+)/.exec(src);
  // 放大后显示完整的日期和地点，卡片上用更短的写法。
  const label = when ? when + (where ? ' · ' + where : '') : name;
  const tag = when ? when.replace(/年|月/g, '.').replace(/日$/, '') + (where ? ' ' + where : '') : name;
  const card = {name, src, label, when, where, ext: mime ? (mime[1] === 'jpeg' ? 'jpg' : mime[1]) : 'jpg',
    tex: texture(), caption: texture(), ready: false, inner: [.07, .2, .93, .93], phase: cards.length * 1.7};
  upload(card.caption, captionTile(tag));
  const box = document.createElement('button');
  box.type = 'button';
  box.className = 'card';
  box.hidden = true;
  box.title = label;
  box.setAttribute('aria-label', '查看照片：' + label);
  box.onclick = () => openViewer(cards.indexOf(card));
  frame.appendChild(box);
  card.box = box;
  const img = new Image();
  // 云端照片是跨域地址，不声明匿名来源的话，浏览器会拒绝把它交给 WebGL 当纹理。
  if (!/^(data|blob):/.test(src)) img.crossOrigin = 'anonymous';
  img.onload = () => {
    upload(card.tex, img);
    // 照片按原比例完整放进卡片，不裁切。
    const aw = .86, ah = .73, pa = img.naturalWidth / img.naturalHeight;
    const pw = pa >= aw * CARD_W / (ah * CARD_H) ? aw : ah * pa * CARD_H / CARD_W,
      ph = pa >= aw * CARD_W / (ah * CARD_H) ? aw * CARD_W / (pa * CARD_H) : ah;
    card.inner = [.07 + (aw - pw) / 2, .2 + (ah - ph) / 2, .07 + (aw + pw) / 2, .2 + (ah + ph) / 2];
    card.ready = true;
    layoutCards();
    if (window.FirPlayer) FirPlayer.redraw();
  };
  img.src = src;
  cards.push(card);
  layoutCards();
  return card;
}

// 片尾停下时正面应该正好摆开，所以角度按成片结束时的自转量反推。
function layoutCards() {
  const n = cards.length, end = swingYaw(DURATION), spread = clamp(n * .42, 1., 2.5);
  cards.forEach((card, i) => {
    const a = PI / 2 + (n > 1 ? ((i + .5) / n - .5) * spread : 0) - end;
    const y = 150 + 400 * ((i * .618034) % 1);
    const rad = 242 * clamp((716 - y) / 658) + 18, d = sqrt(1 + SLOPE * SLOPE);
    card.anchor = [rad * cos(a), y, rad * sin(a)];
    card.right = [-sin(a), 0, cos(a)];
    // 顺着树冠的斜面往外倾，照片才不会插进下层的枝叶里。
    card.down = [cos(a) * SLOPE / d, -1 / d, sin(a) * SLOPE / d];
  });
}

function drawCards(score) {
  if (!cards.length) return;
  gl.useProgram(polaroid.p);
  gl.uniform1i(polaroid.u.photo, 0);
  gl.uniform1i(polaroid.u.caption, 1);
  // 从远到近画，互相遮挡时近的压住远的。
  const yaw = swingYaw(score), c = cos(yaw), b = sin(yaw);
  const order = cards.filter(card => card.ready).sort((p, q) =>
    b * p.anchor[0] + c * p.anchor[2] - b * q.anchor[0] - c * q.anchor[2]);
  for (const card of order) {
    useTex(0, card.tex);
    useTex(1, card.caption);
    gl.uniform3fv(polaroid.u.anchor, card.anchor);
    gl.uniform3fv(polaroid.u.right, card.right);
    gl.uniform3fv(polaroid.u.down, card.down);
    gl.uniform4f(polaroid.u.card, CARD_W, CARD_H, STRING, card.phase);
    gl.uniform4fv(polaroid.u.inner, card.inner);
    cardQuad();
  }
}

// 与着色器同一套投影，用来把可点击的热区摆到照片上。
function toScreen(p, cam) {
  const c = cos(cam[3]), b = sin(cam[3]);
  const x = c * p[0] - b * p[2], z = b * p[0] + c * p[2], k = 2180 / (2180 - z);
  return [(cam[0] + x * k * cam[2]) * H * .001 + .5 * W,
    (cam[1] + ((p[1] - 278) * k + 278) * cam[2]) * .001 * H];
}

function updateCards(seconds, live = 0) {
  if (!cards.length) return;
  const cam = stageCamera(W / H, seconds), T = storyTime(seconds);
  const fw = frame.clientWidth, fh = frame.clientHeight;
  // 被成形的人物挡住的照片不给热区，避免点到看不见的卡片。
  const fb = figureBox(seconds);
  const hide = fb ? [(fb[0] - fb[2] * .44) * H * .001 + .5 * W, (fb[0] + fb[2] * .44) * H * .001 + .5 * W,
    (fb[1] - fb[2] * PORTRAIT_ASPECT * .46) * .001 * H, (fb[1] + fb[2] * PORTRAIT_ASPECT * .46) * .001 * H] : null;
  for (const card of cards) {
    const box = card.box;
    if (!card.ready) continue;
    const c = cos(cam[3]), b = sin(cam[3]);
    const ox = c * card.anchor[0] - b * card.anchor[2], oz = b * card.anchor[0] + c * card.anchor[2];
    const appear = smooth(0, .9, T - (3.52 + 5.54 * clamp((card.anchor[1] - 36) / 687)) - .2);
    if (smooth(-.1, .3, oz / max(sqrt(ox * ox + oz * oz), 1)) * appear < .3) {
      box.hidden = true;
      continue;
    }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const bob = 5 * sin(live * 1.1 + card.phase);
    for (const [u, v] of [[-.5, STRING], [.5, STRING], [.5, STRING + CARD_H], [-.5, STRING + CARD_H]]) {
      const p = [0, 1, 2].map(k => card.anchor[k] + (k === 1 ? bob : 0) + card.right[k] * u * CARD_W + card.down[k] * v);
      const [sx, sy] = toScreen(p, cam);
      x0 = min(x0, sx); x1 = max(x1, sx); y0 = min(y0, sy); y1 = max(y1, sy);
    }
    if (hide && x0 < hide[1] && x1 > hide[0] && y0 < hide[3] && y1 > hide[2]) {
      box.hidden = true;
      continue;
    }
    box.hidden = false;
    box.style.left = x0 / W * fw + 'px';
    box.style.top = (H - y1) / H * fh + 'px';
    box.style.width = (x1 - x0) / W * fw + 'px';
    box.style.height = (y1 - y0) / H * fh + 'px';
  }
}

const viewer = document.getElementById('viewer'),
  viewerImg = document.getElementById('viewerImg'),
  viewerName = document.getElementById('viewerName'),
  viewerSave = document.getElementById('viewerSave'),
  pick = document.getElementById('pick'),
  note = document.getElementById('notice');

// 跨域地址上的 download 属性会被浏览器忽略，所以先把字节取回来换成同源地址。
let saveUrl = null;
function showCard(i) {
  viewing = (i + cards.length) % cards.length;
  const card = cards[viewing];
  viewerImg.src = card.src;
  viewerImg.alt = card.label;
  // 日期和地点分两行写，中间不再用间隔点。
  viewerName.textContent = card.when ? card.when + (card.where ? '\n' + card.where : '') : card.name;
  viewerSave.href = card.src;
  viewerSave.download = card.name + '.' + card.ext;
  if (saveUrl) { URL.revokeObjectURL(saveUrl); saveUrl = null; }
  if (/^(data|blob):/.test(card.src)) return;
  const mine = viewing;
  fetch(card.src).then(res => res.blob()).then(blob => {
    if (viewing !== mine) return;          // 期间已经翻到别的照片了
    saveUrl = URL.createObjectURL(blob);
    viewerSave.href = saveUrl;
  }).catch(() => {});                      // 取不回来就保持原地址，点开看也行
}

function openViewer(i) {
  resumeAfter = window.FirPlayer.playing;
  FirPlayer.pause();
  showCard(i);
  viewerOpen = true;
  viewer.hidden = false;
}

function closeViewer() {
  viewerOpen = false;
  viewer.hidden = true;
  viewerImg.removeAttribute('src');
  if (resumeAfter) FirPlayer.play();
}

document.getElementById('viewerClose').onclick = closeViewer;
document.getElementById('viewerPrev').onclick = () => showCard(viewing - 1);
document.getElementById('viewerNext').onclick = () => showCard(viewing + 1);
viewer.addEventListener('click', e => { if (e.target === viewer) closeViewer(); });
window.addEventListener('keydown', e => {
  if (!viewerOpen) return;
  if (e.code === 'Escape') closeViewer();
  else if (e.code === 'ArrowLeft') showCard(viewing - 1);
  else if (e.code === 'ArrowRight') showCard(viewing + 1);
  else return;
  e.preventDefault();
});

// 底部提示条：ms 传 0 表示一直显示到下一次 flash。
function flash(text, ms = 2800) {
  note.textContent = text;
  note.hidden = false;
  clearTimeout(flash.timer);
  if (ms) flash.timer = setTimeout(() => { note.hidden = true; }, ms);
}

// 本地挂一张：只在本次打开期间有效，刷新后回到内嵌的那几张。
function hangLocal(file, name) {
  const reader = new FileReader();
  reader.onload = () => addCard(name, reader.result);
  reader.readAsDataURL(file);
}

document.getElementById('upload').onclick = () => pick.click();
pick.onchange = async () => {
  const files = Array.from(pick.files || []);
  pick.value = '';
  for (const file of files) {
    if (cards.length >= CARD_LIMIT) { flash('树上最多挂 ' + CARD_LIMIT + ' 张照片。'); break; }
    const name = file.name.replace(/\.[^.]+$/, '');
    if (!(window.TreeCloud && TreeCloud.enabled)) { hangLocal(file, name); continue; }
    flash('正在上传到云端…', 0);
    try {
      const { src } = await TreeCloud.publish(file, name);
      addCard(name, src);
      flash('已上传，打开这个网址的人都能看到。');
    } catch (err) {
      console.warn(err);
      hangLocal(file, name);
      flash('云端上传失败，这张只在本次打开时可见。');
    }
  }
};

for (const card of PHOTO_CARDS) addCard(card.name, card.src, card.when, card.where);

// 云端同步：进来先拉一次，之后每 30 秒补一次别人新挂的照片。
if (window.TreeCloud && TreeCloud.enabled) {
  const seen = new Set();
  let warned = false;
  const stamp = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  };
  const pull = async () => {
    let rows;
    try {
      rows = await TreeCloud.list();
      warned = false;
    } catch (err) {
      console.warn(err);
      if (!warned) { warned = true; flash('云端照片暂时读不出来，稍后会自动重试。', 4000); }
      return;
    }
    for (const row of rows) {
      if (seen.has(row.path) || cards.length >= CARD_LIMIT) continue;
      seen.add(row.path);
      const caption = row.caption || '云端照片';
      addCard(caption, TreeCloud.publicUrl(row.path), stamp(row.created_at), caption);
    }
  };
  // 等播放器初始化完再拉：player.js 收尾时会把提示条收起来，太早弹的提示会被它盖掉。
  const wait = () => (window.FirPlayer ? setTimeout(pull, 300) : setTimeout(wait, 100));
  wait();
  setInterval(() => { if (!document.hidden) pull(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
}
