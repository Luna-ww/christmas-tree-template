'use strict';

// 烟花时间直接按秒计。矩阵每行依次是横坐标、高度、起始秒数、半径、色板序号。
const flower = program(pre + `
layout(location = 0) in vec4 direction;
layout(location = 1) in vec4 noise;
uniform vec4 shell;
uniform vec3 palette;
out vec3 tint;
void main() {
  float t = T-shell.z;
  float trail = direction.w;
  float a = t-trail*(.41+.37*noise.x);
  float delay = noise.w;
  float factor = 0.;
  vec2 p = shell.xy;
  float size = 2.4;
  vec3 c = palette;
  if (noise.z>1.5) {
    float dt = t+1.-trail*.51;
    p.y-=(1.-dt)*(1.-dt*.45)*(shell.y-242.);
    p.x+=shell.w*.18*(1.-dt)+trail*(noise.y-.5)*6.;
    size = 3.45-1.7*trail;
    factor = (1.-trail)*s(0., .53, dt)*s(.0, -.12, t);
  } else if (noise.z>.5) {
    p+=vec2(0.);
    size = noise.x*shell.w+.05;
    factor = s(-.04, .095, t)*exp(-max(0., t)*5.6)*noise.y;
  } else {
    vec3 v = direction.xyz;
    float age = max(0., a);
    float span = age/(1.+age*.93)*1.89;
    float d = span*shell.w;
    p+=v.xy*d;
    p.x+=sin(age*1.43+noise.x*27.)*trail*1.8;
    p.y-=shell.w*.26*age*age/(1.+.2*age);
    float flutter = .53+.47*cos(18.*a+delay*25.);
    float twinkle = mix(1., .22+.95*flutter, s(.51, 1.32, t));
    float dur = 1.48+noise.y*1.32;
    factor = s(.0, .085, a)*s(dur, .56, t)*pow(1.-trail, 1.66)*twinkle;
    factor*=.47+.88*noise.x;
    size = 1.14+1.94*noise.y+(trail<.035?1.44:0.);
    c = mix(c, vec3(1.5, 1.17, .79), .64*noise.x*(1.-trail));
    c = mix(c, vec3(1.6, .59, .14), .59*s(1., 2.43, t));
    factor*=mix(1., .28+2.1*pow(.5+.5*cos(delay*58.+a*9.), 4.), s(.16, .53, trail));
  }
  gl_PointSize = max(1., zoom()*size*clamp(shell.w/121., .68, 1.23));
  gl_Position = clip(p);
  if (factor<.003)gl_Position = vec4(4., 4., 4., 1.);
  tint = c*factor;
}`, fshead + `
in vec3 tint;
void main() {
  vec2 p = gl_PointCoord*2.-1.;
  color = vec4(tint*max(0., 1.-dot(p, p))*exp(-2.5*dot(p, p)), 0.);
}`);

function makeFireworks() {
  const v = [];
  for (let i = 0; i < 182; i++) {
    let phi = r() * tau,
      z = r() * 2. - 1.,
      speed = range(.75, 1.13) * (r() < .19 ? .63 : 1);
    let radius = sqrt(1 - z * z) * speed;
    let rnd = r(),
      tint = r();
    for (let k = 0; k < 50; k++) {
      let q = k / 50;
      v.push(cos(phi) * radius, sin(phi) * radius, z, q, rnd, tint, 0, r());
    }
  }
  for (let i = 0; i < 122; i++) v.push(0, 0, 0, i / 122, r(), r(), 2, 0);
  v.push(0, 0, 0, 0, 2, .32, 1, 0, 0, 0, 0, 0, .52, 1.35, 1, 0, 0, 0, 0, 0, .085, 7., 1, 0);
  return geom(flower, v, [4, 4]);
}

const drawFirework = makeFireworks();
const fireworks = [
  [479, 557, 8.548, 76, 0], [653, 653, 9.546, 86, 1],
  [511, 568, 11.546, 65, 2], [669, 647, 12.543, 94, 0],
  [458, 583, 14.551, 71, 1], [684, 650, 16.542, 98, 0]
 ];
const palettes = [[1.41, .56, .103], [1.45, .34, .17], [.55, .85, 1.5]];

function celebrate(t) {
  gl.useProgram(flower.p);
  let w = W / H;
  for (let [x, y, time, radius, tone] of fireworks) {
    if (t - time < -1 || t - time > 2.93) continue;
    if (w < 1.31) {
      x = (x > 535 ? -1 : 1) * w * 333;
      y = 585. + (y - 611.) * .8;
      radius *= .54
    } else x *= min(w / 1.78, 1.3);
    gl.uniform4f(flower.u.shell, x, y, time, radius);
    gl.uniform3fv(flower.u.palette, palettes[tone]);
    drawFirework();
  }
}
