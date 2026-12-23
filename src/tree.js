'use strict';

// 树本体。makeTree 从树干、13 层轮生枝条一路细分到针叶和枝端挂饰。
const frost = program(pre + `
layout(location = 0) in vec3 xyz;
layout(location = 1) in vec4 attr; // tip light, size, seed, green
out vec4 col;
void main() {
  float rand = attr.z;
  float q = branchAge(xyz, rand);
  if (q<-.46) {gl_Position = vec4(4., 4., 4., 1.); gl_PointSize = 1.; col = vec4(0.); return; }
  float arrive = s(-.404, .46, q);
  float dissolve = 1.-arrive;
  vec3 p = xyz;
  if (q<.46) {
    float k = sq(dissolve);
    float fleck = fract(137.643*rand);
    float drift = sin(236.87*rand+attr.w*16.);
    p.xz = rot(-k*(1.43+.45*rand+.25*drift))*p.xz*(1.+dissolve*(.088+.225*fleck));
    p.y+=dissolve*(14.+47.*drift+13.*sin(6.8*T+fleck*32.));
    arrive*=.58+.42*arrive;
  }
  p = orbit(p);
  float h = sat(p.y/720.);
  float z = p.z/max(length(p.xz), 1.);
  float depth = .06+.75*s(-.44, .82, z);
  float outer = length(p.xz)/(242.*sat((716.-p.y)/658.)+8.);
  float lit = attr.x*(.23+.77*s(.62, 1.04, outer));
  float a = gold(p.y);
  float pulse = wave(p.y);
  float flicker = pow(max(0., sin(T*(1.4+rand*2.2)+rand*341.)), 8.);
  float glare = .64+.34*rand+(.7+3.6*s(.88, .99, rand))*flicker;
  vec3 dark = mix(vec3(.003, .011, .046), vec3(.001, .060, .073), attr.w);
  vec3 cold = mix(vec3(.098, .41, 1.), vec3(.75, 1., 1.38), sat(lit*1.4+attr.w*.18));
  vec3 glow = mix(dark, cold, lit);
  glow = mix(glow, vec3(1.5, 1.24, .85)*(.1+.9*lit), a*.13*s(.62, 1., rand));
  glow*=depth*glare*(.81+1.13*pulse+.64*exp(-abs(q)*2.))*(.23+.77*s(.6, 1., outer));
  glow+=vec3(1., .62, .33)*pulse*.24;
  float sz = attr.y*zoom()*cam.z*perspective(p);
  gl_PointSize = max(1.12, sz);
  float alpha = s(2.054, 2.21, score)*( .48+.48*rand)*arrive*min(1., sz)*s(-1.1, -.22, z);
  col = vec4(glow*alpha, alpha);
  gl_Position = proj(p);
}`, fshead + `
in vec4 col;
void main() {
  vec2 p = gl_PointCoord-.5;
  float a = max(0., 1.-dot(p, p)*4.);
  color = col*a;
}`);
// 挂球、五角星与细吊线
const jewelry = program(pre + `
layout(location = 0) in vec3 xyz;
layout(location = 1) in vec4 attr; // type, diameter, seed, shade
out vec4 info; out vec3 tint;
void main() {
  float q = T-birth(xyz.y);
  vec3 p = orbit(xyz);
  float z = p.z/max(length(p.xz), 1.);
  float a = gold(p.y);
  float value = s(-.14, .22, z)*s(-.11, .51, q);
  float t = attr.x;
  value*=a;
  float swing = sin(attr.z*249.+T*.89)*.45;
  p.x+=attr.y*swing*.12;
  float d = attr.y*cam.z*zoom()*perspective(p);
  gl_PointSize = max(1., d*value);
  gl_Position = proj(p);
  if (value<.001)gl_Position = vec4(4., 4., 4., 1.);
  info = vec4(t, attr.z, attr.w, value);
  tint = vec3(.78+.22*z, wave(xyz.y), swing);
}`, fshead + `
in vec4 info; in vec3 tint;
float highlight(vec2 p, float x, float y, float power) {
  vec2 d = p-vec2(x, y); return exp(-dot(d, d)*power);
}

void main() {
  vec2 p = gl_PointCoord*2.-1.;
  float kind = info.x; float seed = info.y; float sh = info.z;
  if (kind<.5) {
    color = vec4(vec3(.73, .39, .13), .68)*info.w; return;
  }
  p = rot(tint.z*.24)*p;
  float d = length(p);
  if (kind<1.5) {
    if (d>1.)discard;
    vec3 c = mix(vec3(.25, .57, 1.3), vec3(1.5, .7, .14), gold(400.));
    color = vec4(c*(.53+2.*(1.-d)), 1.)*info.w; return;
  }
  if (kind<2.5) {
    if (d>1.)discard;
    float z = sqrt(1.-d*d);
    vec3 n = vec3(p, z);
    float rim = pow(1.-z, 2.);
    vec3 b = sh<.46?vec3(1.05, .011, .019):sh<.84?vec3(1.1, .44, .059):vec3(.54, .73, .95);
    float h = -n.y*n.z*2.;
    float phi = atan(n.z*n.x*2., n.z*n.z*2.-1.)+.52*T+seed*12.;
    float bands = .8*exp(-sq(h*6.-3.))+.6*exp(-sq(h*13.+6.))+.5*max(0., cos(phi*3.-4.));
    vec3 c = b*(.039+.18*max(.0, -p.y)+.07*rim+.23*bands+.41*pow(max(.0, p.y), 3.));
    c+=.13*vec3(.5, .68, 1.)*pow(max(0., -p.y), 3.);
    c+=vec3(1., .69, .32)*(.55+rim)*(.44*highlight(p, .51, -.21, 10.)+rim*.55);
    c+=(vec3(.85, .94, 1.2)*2.8*highlight(p, -.36, -.49, 52.)+vec3(2., 1.6, .8)*highlight(p, .34, -.61, 109.));
    c+=.65*vec3(.76, .91, 1.2)*highlight(p, -.44, .68, 56.);
    vec2 coord = vec2(phi*2.7, h*5.);
    float sp = exp(-dot(fract(coord)-.5, fract(coord)-.5)*25.);
    c+=vec3(1.6, .89, .43)*sp*s(.69, .93, noise2(floor(coord)))*z;
    if (seed>.72)c+=vec3(1., .66, .27)*s(.05, .021, abs(p.y+.16*z+.061*sin(phi*5.)))*.8;
    c+=.4*tint.y*b;
    color = vec4(c*tint.x, 1.)*info.w; return;
  }
  float a = atan(p.x, -p.y)+PI*2.;
  float k = cos(mod(a, TAU/5.)-PI/5.);
  float v = mod(a, TAU/5.)-PI/5.;
  float len = .383/(cos(v)-.72654*abs(sin(v)));
  if (d>len)discard;
  float light = .5+.46*sin(floor(a*5./PI)*2.91+seed*81.+T);
  vec3 c = vec3(1.5, .76, .17)*(.49+light*1.45)+vec3(.7, .64, .32)*s(.56, 0., d);
  color = vec4(c, 1.)*info.w;
}`);
// 枝上的灯芯和星芒
const sparks = program(pre + `
layout(location = 0) in vec3 xyz;
layout(location = 1) in vec4 a; // diameter, seed, warm %, type
out vec3 col; out float motif;
void main() {
  vec3 p = orbit(xyz);
  float z = p.z/max(length(p.xz), 1.);
  float rand = a.y;
  float q = branchAge(xyz, rand);
  float g = gold(p.y);
  float shine = s(2.054, 2.20, score)*s(-.27, .46, q+rand*.108)*s(-.43, .24, z);
  float w = min(1., a.z)*g;
  vec3 c = mix(mix(vec3(.22, .72, 1.65), vec3(.91, 1.26, 1.6), rand), mix(vec3(1.3, .41, .087), vec3(1.55, 1.02, .39), rand), w);
  float blink = .5+.5*cos(T*(1.95+rand*1.71)+1200.*rand);
  float flick = 1.+.52*sin(p.z*.1+p.y*.06+T*2.+17.*rand)+2.1*pow(blink, 9.);
  float pop = wave(p.y);
  motif = a.w;
  float strength = (motif>1.5?.009:motif>.5?.86:1.22)*(.40+rand*.61);
  float outer = length(p.xz)/(238.*sat((718.-p.y)/654.)+11.);
  strength*=.12+.88*s(.56, 1.03, outer);
  if (a.z<1.01)strength*=.59+.24*g;
  else strength*=.92;
  if (rand<.47)strength*=.21;
  if (a.z>1.01) shine*=.025+.975*g;
  col = c*strength*shine*(flick+pop*2.3);
  float d = a.x*cam.z*perspective(p)*zoom();
  gl_PointSize = max(1., d*(.84+.22*flick));
  if (shine<.01)gl_Position = vec4(4., 4., 4., 1.); else gl_Position = proj(p);
}`, fshead + `
in vec3 col;
in float motif;
void main() {
  vec2 p = gl_PointCoord*2.-1.;
  float r = length(p);
  float a = exp(-r*r*4.3)*max(1.-r, 0.);
  if (motif>.5&&motif<1.5) {
    p = abs(p);
    a = (exp(-min(p.x, p.y)*77.)*.62+exp(-r*9.)*2.2)*sq(max(0., 1.-r));
  }
  color = vec4(col*a, 0.);
}`);
// 枝头积霜，沿枝梢分叉
const rime = program(pre + `
layout(location = 0) in vec3 xyz;
layout(location = 1) in vec4 info;
out vec3 col;
void main() {
  vec3 p = orbit(xyz);
  float q = branchAge(xyz, info.z);
  float appear = s(2.054, 2.20, score)*s(-.355, .415, q+.052*info.z);
  float depth = s(-.75, .5, p.z/max(length(p.xz), 1.));
  float a = 1.-appear;
  float frostGrain = fract(123.66*info.z);
  float flick = sin(91.357*info.z+info.w);
  p.xz = rot(-sq(a)*(1.22+.48*info.z+.3*flick))*p.xz*(1.+a*(.148+.138*frostGrain));
  p.y+=a*(15.+flick*33.+19.*sin(info.w+3.7*T)+18.*(frostGrain-.5));
  appear*=.61+.39*appear;
  float melt = fract(info.z*1.481+.264*T+info.w*.152);
  float lift = s(.71, .97, info.z)*s(.28, 1.38, q);
  float sweep = lift*s(.0, .8, melt);
  p.xz = rot(sweep*.51)*p.xz*(1.+.27*sweep);
  p.y+=sweep*(41.+42.*sin(12.*info.w+info.z*31.));
  p.x+=sweep*(36.*sin(T*.83+info.z*57.)+31.);
  appear*=mix(1., s(.0, .1, melt)*s(.98, .45, melt), lift);
  float sz = info.y*zoom()*cam.z*perspective(p);
  gl_PointSize = max(sz, 1.);
  gl_Position = proj(p);
  if (appear<.001)gl_Position = vec4(4., 4., 4., 1.);
  float temperature = gold(p.y);
  vec3 tint = mix(vec3(.076, .43, .92), vec3(.71, .92, 1.45), info.z);
  tint = mix(tint, vec3(1.45, .79, .34), temperature*sq(info.z)*.41);
  float blink = .5+.5*sin(T*1.79+info.w+info.z*41.);
  float wavelet = wave(p.y);
  float breeze = pow(.5+.5*sin(.049*p.y+.008*p.x-T*2.3+info.w*.31), 8.);
  float fac = .48+.63*pow(blink, 4.)+wavelet*.56+.48*exp(-abs(q-1.))+.38*breeze;
  col = tint*info.x*appear*fac*(.19+.81*depth)*min(1., sz)*1.31;
}`, fshead + `
in vec3 col;
void main() {
  vec2 p = gl_PointCoord*2.-1.;
  color = vec4(col*max(0., 1.-dot(p, p)), 0.);
}`);
// 固定种子只建模一次。每帧的生长、显隐和自转都在上面的顶点着色器中完成。
function makeTree() {
  const needles = [],
    orn = [],
    fire = [],
    lace = [];

  function flare(x, y, z, d, w, kind = 0) {
    let rnd = r();
    fire.push(x, y, z, d, rnd, w, 0);
    if (d > 4.2) fire.push(x, y, z, d * 5.4, rnd, w, 2);
    if (kind) fire.push(x, y, z, d * 5.8, rnd, w, 1);
  }

  function hang(x, y, z, scale) {
    let star = r() < .235;
    let d = range(9, 20) * scale * (star ? 1.32 : 1),
      len = range(6, 23) * scale;
    let shade = r(),
      id = r();
    for (let l = .4; l < len; l += .95) orn.push(x, y - l, z, 0, .98, id, 0);
    orn.push(x, y - len, z, 1, d * .21, id, 0);
    orn.push(x, y - len - d * .48, z, star ? 3 : 2, d, id, shade);
    if (star) flare(x, y - len - d * .48, z, 5, 1.06, 1);
  }
  // Core pins in the stem and the short spire.
  for (let i = 0; i < 5500; i++) {
    let y = 40 + r() * 655,
      rr = range(1, 10) * clamp((708 - y) * .056),
      a = r() * tau;
    needles.push(rr * cos(a), y, rr * sin(a), r() * .16, range(1, 3.1), r(), .54);
    if (r() < .072) flare(rr * cos(a), y, rr * sin(a), range(1, 3.7), .95);
  }
  for (let l = 0; l < 13; l++) {
    let base = 79 + l * 50.3;
    let mass = 1 - l / 13;
    let radius = 240 * pow(mass, 1.105) + 4;
    let n = Math.round(5 + mass * 12);
    let offset = l * 2.4 + .35;
    for (let j = 0; j < n; j++) {
      let a = offset + (j + range(-.25, .25)) * tau / n;
      let c = cos(a),
        b = sin(a);
      let y0 = base + range(-6, 6);
      let len = radius * range(.94, 1.063);
      let spread = range(.63, 1.05);
      let thick = pow(mass, .51) * .68 + .32;
      let slope = range(92, 131) * thick;
      let twist = normal() * 22 * thick;
      let section = r();
      const xyz = (d, v, h) => [d * c - b * v, y0 + h, d * b + c * v];
      let count = Math.floor(14 + mass * 26);
      for (let k = 0; k < count; k++) {
        let t = .18 + .82 * k / count;
        let D = len * t;
        let H = slope * (1 - t) * (1.14 - t * .21) + 12 * pow(t, 7.) * thick;
        let side = k % 2 ? 1 : -1;
        let wid = thick * (8 + 65 * pow(1. - t, .73)) * spread;
        let L = wid * range(.77, 1.5),
          angle = range(.67, 1.52);
        let dx = L * cos(angle),
          dz = L * sin(angle) * side;
        let up = thick * range(-8, 14) + t * 6,
          roll = range(-12, 3) * thick;
        let start = twist * sin(t * PI);
        let ct = 6 + Math.floor(L * .22);
        let value = range(.53, 1.24);
        for (let m = 0; m < ct; m++) {
          let u = m / ct;
          let shoot = range(6, 21) * thick * (1.13 - .45 * u);
          let turn = angle * side + range(-1.04, 1.04);
          let end = range(-10, 14) * thick;
          let h = H + up * u + sin(u * PI) * roll;
          let rad = D + dx * u;
          let sideShift = start + dz * u;
          let tip = clamp(.29 * t + .53 * u + .23 * end / 14.);
          let branches = 6 + Math.floor(shoot * .41);
          for (let i = 0; i < branches; i++) {
            let v = i / branches;
            let ad = shoot * v;
            let px = rad + ad * cos(turn) + normal() * 3.5;
            let py = h + v * end + normal() * 5;
            let pz = sideShift + ad * sin(turn) + normal() * 4;
            let lum = pow(clamp(.07 + tip * .42 + .32 * v + .26 * r()), 3) * value;
            let pos = xyz(px, pz, py);
            let size = range(1.15, 3.0) * (.92 + v * .11);
            needles.push(...pos, lum, size, r(), section);
            if (i === branches - 1 && r() < .31) flare(...pos, range(1.2, 4.2), r() < .56 ? .09 : 1.0, r() <
              .025);
          }
        }
        let pt = xyz(D + dx, start + dz, H + up);
        if (t > .67 && r() < .25) flare(...pt, range(3.7, 8.9), 1.12, r() < .18);
        if (t > .62 && r() < .019 && l < 13) hang(...pt, .66 * thick + .18);
      }
      let tip = xyz(len, 0, 12 * thick);
      flare(...tip, range(4.5, 9), 1.04, r() < .31);
      if ((l < 11 && r() < .82) || (l >= 11 && j % 2 === 1)) hang(...tip, thick);
      let lv = range(.57, 1.33);
      for (let u = 0; u < 17; u++) {
        let m = .61 + u * .022;
        let spread = (1.15 - m) * range(34, 70) * thick;
        let side = u % 2 ? -1 : 1;
        let h0 = slope * (1. - m) * (1.22 - .18 * m) + 10 * pow(m, 7) * thick;
        let turn = range(.19, 1.41) * side;
        let incline = range(-.25, .6);
        let phase = r() * 6.28;
        let cx = twist * sin(m * PI);
        for (let i = 0; i < 21; i++) {
          let f = i / 21;
          let ad = f * spread;
          let rd = ad * cos(turn) + len * m + normal() * 1.9;
          let dz = ad * sin(turn) + cx + normal() * 1.6;
          let yy = h0 + ad * incline + 5 * f * f + normal() * 2.4;
          let br = lv * (.11 + 1.27 * f * f) * pow(m, 2.7);
          lace.push(...xyz(rd, dz, yy), br, range(.9, 2.45), r(), phase);
          if (i % 3 === 2 && f < .86) {
            let dx = turn + (i % 2 ? 1 : -1) * .76;
            for (let k = 0; k < 5; k++) {
              let l = k * 1.57 * thick;
              lace.push(...xyz(rd + l * cos(dx), dz + l * sin(dx), yy + l * .45), br * .71, range(.81, 2.),
              r(), phase);
            }
          }
        }
      }
    }
  }
  return [geom(frost, needles, [3, 4]), geom(jewelry, orn, [3, 4]), geom(sparks, fire, [3, 4]), geom(rime,
    lace, [3, 4])];
}

const [drawTree, drawBells, drawSparks, drawLace] = makeTree();
