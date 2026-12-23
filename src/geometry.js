'use strict';

// 所有粒子共享投影、树轴和星芒轨迹。世界单位相当于画面高度的千分之一。
let seed = SETTINGS.seed >>> 0;

function r() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296
}

const range = (a, b) => a + (b - a) * r(),
  normal = () => r() + r() + r() - 1.5;
const pre = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 res;
uniform float T;
uniform float score;
uniform float live;   // 片尾之后的空闲秒数，只用来驱动闪烁和浮动
uniform vec4 cam;   // screen x, waterline, scale, yaw
uniform float f;
uniform float winding;
uniform sampler2D noiseMap;
const float PI = 3.14159265;
const float TAU = 6.28318531;
float sat(float x) {return clamp(x, 0., 1.); }
float sq(float x) {return x*x; }
float s(float a, float b, float x) {float u = sat((x-a)/(b-a)); return u*u*(3.-2.*u); }
float hash(float n) {return fract(sin(n*14.2671)*13874.789); }
mat2 rot(float a) {float c = cos(a), b = sin(a); return mat2(c, b, -b, c); }
float zoom() {return res.y*.001; }
float noise2(vec2 v) {return texture(noiseMap, (v+.5)/256.).x; }
float fbm(vec2 v) {return noise2(v)*.533+noise2(v*2.11)*.267+noise2(v*4.31)*.133+noise2(v*8.64)*.067; }
float progress() {return sat((T-3.46)/5.54); }
float gold(float y) {return s(8.78, 9.62, T-(1.-sat(y/715.))*2.47); }
float wave(float y) {return exp(-sq((T-9.16-(1.-sat(y/715.))*2.47)*3.)); }
float birth(float y) {return 3.52+5.54*sat((y-36.)/687.); }
float turns(float h) {return (h*winding-.12)*TAU; }

// 每个枝端用不同的相位和风偏移接入，打散水平的生长切边。
float branchAge(vec3 p, float jitter) {
  float q = T-birth(p.y);
  if (q<-.94||q>1.81)return q;
  // A tide of frost propagates around each whorl, then out to its needles.
  float phase = turns(sat((p.y-41.)/674.));
  float incidence = dot(p.xz, vec2(cos(phase), sin(phase)))/max(length(p.xz), 1.);
  float lag = .122*(1.-incidence)-.218*(jitter-.35);
  // Cohorts cross the front on separate paths. Fade their offsets back to zero.
  float draft = .076*sin(dot(p, vec3(.028, .050, .051)))+.038*cos(dot(p.xz, vec2(.118, -.021)));
  return q+(draft-lag)*s(-.94, -.55, q)*(1.-s(.79, 1.8, q));
}

// 固定轴心，所有树部件共用 cam.w 这一角度。
vec3 orbit(vec3 p) {
  p.xz = rot(cam.w)*p.xz;
  return p;
}

float perspective(vec3 p) {return f/(f-p.z); }
vec2 screen(vec3 p) {return cam.xy+(vec2(p.x, p.y-278.)*perspective(p)+vec2(0., 278.))*cam.z; }
vec4 clip(vec2 q) {return vec4(q*vec2(2.*res.y/res.x, .002*1000.)*.001-vec2(0., 1.), 0., 1.); }
vec4 proj(vec3 p) { vec4 c = clip(screen(p)); c.z = -p.z*.001; return c; }

vec3 spiral(float h, float lane) {
  float a = turns(h);
  float k = max(0., 1.-h);
  float radius = pow(k, 1.072)*281.+7.*s(1., .88, h);
  radius+=(lane*5.5+5.*sin(a*2.+.3))*s(1., .8, h);
  float dy = (sin(a*1.78+1.3)*9.+11.*sin(a*.64)+lane*(3.+4.*sin(a*1.3)))*s(0., .13, h)*s(1., .66, h);
  return vec3(radius*cos(a), 41.+h*674.+dy, radius*sin(a));
}

// 两次轻触湖面后，先沿水面盘旋，再转入上升螺旋。
vec3 flight(float t) {

  float a = sat((t-3.46)/5.54);
  if (t>=3.46) {
    vec3 p = spiral(a, 0.);
    p.y = mix(4., p.y, s(3.46, 3.627, t));
    return p;
  }
  if (t>=3.) {
    float b = (t-3.)/.46;
    float phi = turns(0.)-7.18*(1.-b);
    float r = length(spiral(0., 0.).xz)*(1.-pow(max(0., 1.-b), 3.12));
    vec3 p = vec3(r*cos(phi), 4.*b, r*sin(phi));
    p.y+=2.7*sin(2.*PI*b);
    return p;
  }
  float mobile = s(.79, .60, res.x/res.y);
  float reach = mix(1., .5, mobile);
  float left = -296.*reach;
  if (t<.95) {
    float v = (.95-t)/.95;
    return vec3(left-reach*(297.*v-46.*v*v), v*(465.-94.*v), -86.*v);
  }
  float v = (t-.95)/2.05;
  float w = sin(PI*v);
  return vec3(left*(1.-v)+reach*(203.*w-117.*sin(TAU*v)*w),
  w*(324.+34.*mobile)-24.*sin(TAU*v), w*(120.+100.*v));
}
`;
const fshead = pre + 'out vec4 color;\n';
const quad = pre + `
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  gl_Position = vec4(uv*2.-1., 0., 1.);
}`;
