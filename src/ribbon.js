'use strict';

// 金线分成四条主丝、亮点、散开的微粒和短尾迹。与树顶星共享 spiral 轨迹。
const trails = program(pre + `
layout(location = 0) in vec4 data;
layout(location = 1) in vec4 detail;
out vec3 col;
void main() {
  float h = data.x;
  float lane = data.y, rand = data.z, d = data.w;
  float mode = detail.w;
  vec3 p; float alpha = 1.;
  vec3 goldDust = vec3(1.48, .48, .048);
  vec3 silver = vec3(.49, .94, 1.55);
  float age = T-birth(40.+h*674.);
  if (mode<3.) {
    float ride = max(0., T-8.7);
    if (mode>.5) {
      h = fract(h+(mode<1.5?.045:.027+.035*rand)*ride*s(0., 1.41, ride));
      age = T-birth(40.+h*674.);
    }
    float ripple = s(0., 1., age)*(.55+.45*sin(h*19.-T*1.7));
    p = spiral(h, lane)+detail.xyz;
    p.y+=5.2*sin(h*59.+lane*1.7-T*1.6)*ripple;
    p.xz*=1.+.018*sin(h*47.-T*1.77)*ripple;
    float mov = s(0., 1., age)*(.46+.54*sin(h*55.-T*2.1));
    if (mode>1.5) {
      p.y+=mov*12.+5.*sin(T*1.82+234.*rand);
      p.x+=mov*7.+5.*cos(T*2.12+142.*rand);
      p.xz = rot(.049*mov)*p.xz;
    }
    float show = s(2.054, 2.144, score)*s(-.05, .09, age);
    float sub = orbit(p).z/max(1., length(p.xz));
    alpha = show*(.09+.91*s(-.53, .16, sub));
    vec3 c = mix(goldDust, vec3(1.22, 1.13, .84), rand*.72);
    float b = .5+.5*cos(h*71.-T*2.7+lane*3.);
    float w = gold(p.y);
    float chase = exp(-sq((fract(h*3.-T*.239+.13)-.5)*9.));
    col = c*(.34+.59*b*b+.51*w+chase*1.04*w);
    if (mode>.5)alpha*=s(.0, .016, h);
    if (mode<.5)col*=.82;
    if (mode>.5&&mode<1.5)col*=3.3;
    if (mode>1.5) {
      col*=.86+.73*sin(T*1.3+145.*rand)+2.4*pow(.5+.5*cos(h*36.-T*3.5+17.*rand), 12.);
      if (rand>.9)col = col.bgr*.7; col*=.52;
    }
    col*=s(1., .87, h)*(.83+.9*exp(-abs(age)*2.));
  } else {
    float t0 = min(T, 9.);

    float delay = h*(mode<3.5?.86:1.43);
    float tuck = s(1.214, 1.48, score)*(1.-s(2.06, 2.54, score));
    delay*=1.-.657*tuck;
    float dt = delay+T-t0;
    p = flight(t0-delay);
    float spread = s(0., 1.7, dt);
    alpha = exp(-dt*(mode<3.5?3.35:2.68))*s(1.4, 0., dt)*(1.-.455*tuck);

    float inAir = s(2.996, 2.872, t0-delay);
    alpha*=exp(-7.95*max(0., score-1.247)*inAir);
    if (mode<3.5) {
      p.x+=sin(12.*delay+lane*4.1)*16.*delay;
      p.y+=sin(16.*delay+lane*2.5)*21.*delay;
      col = mix(vec3(1.6, .95, .38), silver, .43*lane+.46)*.7;
    } else {
      p+=detail.xyz*(.15+spread*1.2);
      p.y-=dt*dt*35.;
      col = mix(vec3(1.9, 1.07, .43), silver, s(.57, .88, rand))*(1.75+1.13*sin(487.*rand+T*5.));
    }
  }
  gl_Position = proj(orbit(p));
  if (alpha<.0008)gl_Position = vec4(4., 4., 4., 1.);
  float size = d*cam.z*zoom()*perspective(p);
  gl_PointSize = max(1.08, size);
  col*=alpha*min(1., size);
}`, fshead + `
in vec3 col;
void main() {
  vec2 p = gl_PointCoord*2.-1.;
  color = vec4(col*max(0., 1.-dot(p, p)), 0.);
}`);

function makeRibbon() {
  const data = [];
  for (let k of [-1.1, -.65, .54, 1.06]) {
    for (let i = 0; i < 2790; i++) {
      let h = i / 2790;
      data.push(h, k, r(), k == .54 ? 1.45 : .88, 0, 0, 0, 0);
    }
  }
  for (let i = 0; i < 415; i++) {
    let h = i / 415;
    data.push(h, 0, r(), range(2.3, 4.7) * (1. - .43 * h), 0, 0, 0, 1);
  }
  for (let i = 0; i < 8510; i++) {
    let h = r(),
      w = (1 - .51 * h) * (r() < .22 ? 31 : 9);
    data.push(h, range(-1, 1), r(), .79 + pow(r(), 3.) * 3.45, normal() * w, normal() * w, normal() * w, 2);
  }
  for (let k of [-1., -.33, .3, 1.])
    for (let i = 0; i < 1230; i++) data.push(i / 1230, k, r(), 1.65, 0, 0, 0, 3);
  for (let i = 0; i < 3400; i++) {
    const w = range(12, 98);
    data.push(r(), 0, r(), range(1, 4.2), normal() * w, normal() * w, normal() * w, 4);
  }
  return geom(trails, data, [4, 4]);
}

const drawRibbon = makeRibbon();
// 高光先沿飞行轨迹移动，到达树顶后收束成五角星。
const star = program(quad, fshead + `
in vec2 uv;
float ray(vec2 p, float len, float wid) {
  p = abs(p);
  return exp(-p.x/len-p.y/(wid*(.25+.75*exp(-p.x/len))));
}

void main() {
  vec3 pos = orbit(flight(T));
  vec2 center = screen(pos);
  vec2 p = (gl_FragCoord.xy/zoom()-vec2(500.*res.x/res.y, 0.)-center)/cam.z;
  float pop = exp(-max(0., T-9.)*2.4)*s(8.71, 9.02, T);
  float splash = exp(-abs(score-1.215)*13.8)+.79*exp(-abs(T-.95)*7.);
  float born = s(8.56, 9.06, T);
  float sparkle = .96+.095*sin(T*3.)+.035*sin(T*5.65);
  float r = length(p);
  float rad = mix(11., 42., born)*(1.+pop*.27);
  vec3 hue = vec3(1.15, .64, .20);
  float theta = (1.-born)*T*2.4+.034*sin(T);
  float a = atan(p.x, p.y)+theta+TAU*2.;
  float seg = mod(a, TAU/5.)-PI/5.;
  float edge = (cos(seg)-.72654*abs(sin(seg)))*r/(rad*.38197);
  float facet = mod(floor(a*5./PI), 2.);
  float light = sin(floor(a*5./PI)*2.743+T*.96);
  vec3 hot = vec3(1.48, 1.13, .59);
  vec3 c = vec3(0.);
  if (edge<1.) {
    c = hue*(.37+.42*facet+.27*light);
    c+=hot*(.14+.74*s(.8, .11, edge));
    c+=hot*1.32*(s(.9, .985, edge)+.64*exp(-abs(edge-.78)*66.));
    c+=hot*s(.035, 0., abs(seg))*1.37;
  }
  c+=hot*1.92*exp(-abs(1.-edge)*28.);

  float flare = (.76+pop*2.2+splash*2.7+1.58*exp(-sq((score-2.083)/.044)))*sparkle;
  float f1 = ray(p, 76., 1.26)*.69+ray(p, 158., .47)*.43+ray(p.yx, 39., .92)*.48;
  vec2 q = rot(.77+sin(T*.55)*.19)*p;
  f1+=.5*(ray(q, 26., 1.3)+ray(q.yx, 26., 1.3));
  c+=hot*flare*f1;
  c+=hue*(.45*exp(-r*.036)+.13*exp(-r*.012))*flare;
  c+=hot*(2.3*exp(-r/rad*4.)+8.*exp(-r*.29));
  c+=hue*exp(-sq((r-13.-220.*(1.-pop))/6.))*.073*pop;
  c*=1.+splash;
  color = vec4(c*mix(1.26, .78, born), 0.);
}`);
