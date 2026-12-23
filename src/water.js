'use strict';

// 只从树的实时发光层采样。横向扰动产生碎波，三次取样将倒影拉开。
const composite = program(quad, fshead + `
in vec2 uv;
uniform sampler2D magic;
uniform bool enableWater;
vec3 reflection(vec2 v, float water, float dy, float w) {
  float amp = 5.+abs(dy)*.25;
  float speed = score*1.27;
  vec2 st = vec2(v.x*.055, v.y*.95);
  float n = fbm(st+vec2(7., -speed))-.5;
  float j = noise2(st*vec2(1.3, .5)-vec2(speed, 4.))-.5;
  float m = noise2(st*vec2(.23, .7)+vec2(2., speed))-.5;
  vec2 origin = vec2(v.x, water-dy*1.32);
  vec2 delta = vec2((n*2.+m)*amp, (j*.93+m)*amp*2.);
  vec3 refl = vec3(0.);
  for (int i = -1; i<=1; i++) {
    vec2 u = origin+delta+vec2(float(i)*amp*.21, float(i)*amp*.43);
    refl+=texture(magic, u*vec2(1./w, .001)+vec2(.5, 0.)).rgb;
  }
  float stripe = pow(.45+n*.74+.25*noise2(st*2.+speed), 2.);
  return min(vec3(1.6), refl*.34)*(.32+stripe*1.53)*1.51*exp(dy*.005);
}

float ring(vec2 p, float age, float ratio) {
  if (age<0.||age>4.)return 0.;
  float d = length(p*vec2(1., ratio));
  float r = age*350./(1.+age*.62);
  float dr = d-r;
  float fac = s(0., .16, age)*exp(-age*.84);
  return fac*(exp(-abs(dr)*.22)+.30*exp(-abs(dr+27.)*.17)+.19*exp(-abs(dr+59.)*.14)+.09*exp(-abs(dr)*.012));
}

void main() {
  vec4 object = texture(magic, uv);
  if (!enableWater) {color = vec4(object.rgb, clamp(object.a, 0., 1.)); return; }
  float w = 1000.*res.x/res.y;
  vec2 v = (uv-.5)*vec2(w, 1000.)+vec2(0., 500.);
  float water = cam.y;
  float dy = v.y-water;
  vec3 c = vec3(0.);
  vec2 p = (v-cam.xy)/cam.z;
  float flash = exp(-abs(score-1.215)*10.7)*2.+exp(-abs(T-9.)*3.3)+gold(0.)*.21;
  if (dy<0.) c+=reflection(v, water, dy, w)*s(0., -8., dy);

  float rings = ring(p, (score-1.215)*1.93, 5.2)+ring(p, T-11.55, 5.7)*.65;
  if (T<5.) {
    vec2 delta = p-vec2(-296.*mix(1., .5, s(.79, .60, res.x/res.y)), 0.);
    float hit = exp(-abs(T-.95)*6.2);
    float early = ring(delta*1.25, T-.95, 5.1);
    c+=vec3(.517, .795, 1.06)*early*(.54+noise2(p*vec2(.14, .72)));
    c+=vec3(1., .68, .321)*exp(-sq(delta.x/85.)-sq(delta.y/13.))*hit;
  }

  float floorLight = exp(-sq(p.x/164.)-sq(p.y/18.))*(.037+flash*.75+.065*s(3., 4., T));
  c+=vec3(1.1, .54, .2)*rings*(.52+noise2(p*vec2(.11, .99)));
  c+=mix(vec3(.45, .69, 1.), vec3(1., .57, .26), gold(0.))*floorLight;
  c+=vec3(.26, .19, .14)*exp(-sq(p.x/135.)-sq(p.y/65.))*flash;
  c *= 1. - .85 * object.a;
  color = vec4(c+object.rgb, clamp(object.a, 0., 1.));
}`);
// 七级柔光与最终色调映射
const down = program(quad, fshead + `
in vec2 uv;
uniform sampler2D src;
void main() {
  vec2 d = .79/vec2(textureSize(src, 0));
  vec3 c = texture(src, uv).rgb*4.;
  c+=texture(src, uv+d).rgb+texture(src, uv-d).rgb+texture(src, uv+d*vec2(1, -1)).rgb+texture(src, uv-d*vec2(1, -1)).rgb;
  color = vec4(min(c*.125, vec3(9.)), 0.);
}`);
const up = program(quad, fshead + `
in vec2 uv; uniform sampler2D src;
void main() {
  vec2 d = .66/vec2(textureSize(src, 0));
  vec3 c = texture(src, uv+d).rgb+texture(src, uv-d).rgb+texture(src, uv+d*vec2(1, -1)).rgb+texture(src, uv-d*vec2(1, -1)).rgb;
  color = vec4(c*.215, 0.);
}`);
const film = program(quad, fshead + `
in vec2 uv;
uniform sampler2D src, glow;
vec3 roll(vec3 x) {
  vec3 a = max(x-.49, vec3(0.));
  return min(x, vec3(.49))+.515*(1.-1./(1.+a*1.94));
}

void main() {
  vec3 c = texture(src, uv).rgb;
  vec3 bloom = texture(glow, uv).rgb;
  c = c*.92+bloom*.163;
  float lum = dot(c, vec3(.23, .62, .15));
  c+=.065*max(0., lum-1.1);
  c*=1.-.40*dot(uv-.5, uv-.5);
  c = sqrt(max(roll(c), vec3(0.)));
  c = max(vec3(0.), (c-.028)*1.032);
  // 限制暗处的抖动，防止导出的透明边角带灰。
  float strength = s(.004, .033, max(c.r, max(c.g, c.b)));
  float grain = fract(52.982*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))-.5;
  c = max(vec3(0.), (c+grain*.008)*strength);
  // 以亮度和针叶覆盖率构造预乘透明度，保证金色高光的边缘不发黑。
  float shape = clamp(texture(src, uv).a, 0., 1.);
  float peak = max(c.r, max(c.g, c.b));
  float alpha = max(peak, shape*.78);
  color = vec4(max(c, vec3(0.)), alpha);
}`);
