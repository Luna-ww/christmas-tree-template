'use strict';

// 独立粒子组。前两组是近、远雪花，其余是湖面、树根、落水与树顶散射。
const motes = program(pre + `
layout(location = 0) in vec4 data;
layout(location = 1) in vec4 variation;
out vec3 tint;
out float kind;
void main() {
  float a = data.x*TAU, rr = data.y, ran = data.z, rnd = data.w;
  float k = variation.w;
  float diam = variation.x;
  float w = 1000.*res.x/res.y;
  vec2 pt = vec2(0.);
  float factor = 1.;
  vec3 blue = vec3(.54, .8, 1.37);
  vec3 amber = vec3(1.43, .71, .24);
  vec3 ice = mix(blue, vec3(1.), rnd);
  kind = k;
  float gleam = .5+.5*cos((k<1.5?score*1.05:T)*(1.+3.*ran)+rnd*38.);
  if (k<1.5) {
    float speed = 26.+25.*rr+33.*k;
    float breeze = score*1.05+1.71;
    float v = mod(1100.*ran-breeze*speed, 1100.)-50.;
    float x = mod(w*data.x+breeze*(7.+rr*17.)+21.*sin(breeze*(.5+.3*rnd)+a*4.)+cam.x*(k*.24+.21), w+140.)-w*.5-70.;
    pt = vec2(x, v);
    factor = (.18+.82*gleam)*(.58+.42*s(9., 11., T));
    factor*=k>.5?.19:.72;
    tint = mix(ice, amber, .6*s(.89, 1., rr))*(.24+.55*rnd);
  } else if (k<2.5) {
    float open = s(2.99, 4.45, T);
    float spin = a+.31*T+rr*1.4;
    float radius = (rr*213.+9.)*open;
    float lift = 5.+sin(a*5.+T)*4.+pow(ran, 5.)*16.;
    vec3 p = vec3(radius*cos(spin), lift, radius*sin(spin));
    pt = screen(p);
    factor = s(3., 3.59, T)*(.16+.84*gleam)*(.065+.94*pow(rnd, 4.))*(1.-rr*.74);
    tint = mix(blue, amber, s(3., 4., T)*(.54+.46*gold(15.)));
  } else if (k<3.5) {
    float t = fract(ran+T*(.28+rr*.13));
    float rad = (5.+rr*107.)*(1.-t*.88);
    vec3 p = vec3(rad*cos(a+T+t*3.), t*(57.+60.*rnd), rad*sin(a+T+t*3.));
    pt = screen(p);
    factor = s(2.054, 2.32, score)*s(3., 4., T)*s(0., .13, t)*s(1., .31, t)*(.23+.77*gleam);
    tint = mix(ice, amber, .87*s(9., 12., T)+.11);
  } else if (k<4.5) {
    float dt = T<3.?max(T-.95, 0.):max(0., (score-1.215)*2.03);
    float speed = 175.+290.*rr;
    float d = dt*speed/(1.+.78*dt);
    float height = (302.+167.*ran)*dt-280.*dt*dt;
    vec3 p = vec3(d*cos(a), height*(1.-.72*rr)*(T<3.?1.:.48), d*sin(a));

    if (T<3.) {
      p*=.73;
      p.x-=296.*mix(1., .5, s(.79, .60, res.x/res.y));
    }
    pt = screen(p);
    tint = mix(ice, amber, s(.09, .74, rnd))*(T<3.?1.11:1.48);
    factor = s(.0, .14, dt)*s(0., 40., height)*(.12+.85*gleam)*exp(-dt*.94);
  } else {
    float dt = max(T-9., 0.);
    float u = dt*(229.+399.*rr)/(1.+.65*dt);
    float d = u*sqrt(max(0., 1.-sq(2.*rnd-1.)));
    float y = u*(2.*rnd-1.)-41.*dt*dt;
    vec3 p = vec3(cos(a)*d, y+715., d*sin(a));
    pt = screen(p);
    factor = s(0., .1, dt)*s(4., .45, dt)*(.17+.82*gleam)*(.49+ran)*.83;
    tint = mix(ice, amber, s(.23, .76, ran));

  }
  gl_PointSize = max(1.05, diam*zoom()*(.89+.24*gleam));
  gl_Position = clip(pt);
  if (factor<.003)gl_Position = vec4(4., 4., 4., 1.);
  tint*=factor*min(diam*zoom(), 1.);
}`, fshead + `
in vec3 tint;
in float kind;
void main() {
  vec2 p = gl_PointCoord*2.-1.;
  float d = dot(p, p);
  float b = exp(-d*3.)*max(0., 1.-d);
  if (kind>.5&&kind<1.5)b = .16*s(1., .1, d)+.038*exp(-sq((d-.44)*4.));
  color = vec4(tint*b, 0.);
}`);

function motesOf(type, count, small, big) {
  let v = [];
  for (let i = 0; i < count; i++) v.push(r(), r(), r(), r(), small + (big - small) * pow(r(), 2), r(), r(),
    type);
  return geom(motes, v, [4, 4]);
}

const snow = motesOf(0, 1270, 1.6, 6.6),
  defocus = motesOf(1, 79, 8, 42),
  lakeStars = motesOf(2, 4130, 1., 3.45),
  rootLight = motesOf(3, 1710, 1.1, 4.4),
  splash = motesOf(4, 1370, 1.5, 5.2),
  crown = motesOf(5, 2440, 1.7, 5.1);
// 旧版星点使用过这段随机序列，保留后续烟花与粒子的初始位置。
for (let i = 0; i < 48 * 7; i++) r();
