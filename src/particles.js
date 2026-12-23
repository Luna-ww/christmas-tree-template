'use strict';

// 组 0～2 沿不同螺旋向内汇聚，组 3～5 从水面向外散成金环。
const tracers = program(pre + `
layout(location = 0) in vec4 samplePoint; // offset, phase, energy, size
layout(location = 1) in vec4 variation;
out vec3 tint;
out float glint;
out vec3 exposure;
void main() {
  float u = samplePoint.x, phase = samplePoint.y, fuel = samplePoint.z;
  float diameter = samplePoint.w;
  float passId = variation.w;
  vec3 scatter = variation.xyz;
  float r = phase*TAU;
  float opacity = 0.;
  vec2 travel = vec2(0.);
  float sparkle = .5+.5*sin(5.4*T+409.*phase+28.*fuel);
  float format = s(1.36, .53, res.x/res.y);
  vec3 gold = vec3(1.55, .814, .236), ice = vec3(.55, .95, 1.62);
  vec3 p = vec3(0.);
  if (passId<2.5) {
    // Every crystal has a launch time. The advancing front draws new material
    // from the surface, lifts it by a full orbit and deposits it at a branch.
    float arm = passId;
    float age = T-3.;
    float launch = 1.27+u*7.34;
    float thread = 1.-s(.07, .245, phase);
    float life = 1.83+.14*arm+.067*scatter.z*(1.-thread*.93);
    float v = (T-launch)/life;
    if (v>0.&&v<1.045&&T<9.47) {
      float h = progress();
      float height = 674.*h+41.;
      float w = sat(v);
      float ease = 1.-w;
      float rise = w*(.69+.31*w);
      float arc = sin(PI*w);
      float spin = 1.36*age+.27*sin(age*1.58);
      float bend = arm<.5?0.:(arm<1.5?2.69+.21*age:-.46+.29*cos(age*.93));
      float rotation = (7.23+1.64*h)*(w-.135*w*ease)-1.30;
      float angle = spin+bend+rotation+.23*sin(5.2*w+age*.92+arm);
      float distance0 = (arm<.5?584.:arm<1.5?506.:621.)*(1.-.41*format);
      float radius = mix(distance0, (1.-h)*229.+8., w*(.70+.30*w));
      radius+=arc*(32.*cos(w*7.1+age*1.37+arm*3.)+16.*sin(w*13.+age+arm));
      radius*=.23+.77*s(-.07, 1.17, age);
      float layer = (arm<.5?1.:arm<1.5?.53:1.29);
      float up = mix(21., height-18., rise)+arc*(24.+height*.049)*layer;
      up+=arc*(12.+7.*h)*sin(angle*1.31+age*.56);
      float width = (10.+13.*ease)*(1.+.395*sin(angle*2.+1.87*age));
      float fiber = (phase-.5)*12.5;
      float helix = w*10.+arm*3.+fiber+age*1.49;
      float free = s(.56, .98, phase);
      float blur = width*(.43+free*1.93)*(1.-thread*.81);
      radius+=scatter.x*blur+sin(helix)*width*.48;
      up+=scatter.y*blur*.85+cos(helix)*width*.51+free*s(.33, .93, w)*(7.+33.*scatter.x);
      angle+=(.041*scatter.z+.013*scatter.x)*(1.-.86*thread);
      p = orbit(vec3(radius*cos(angle), max(up, 1.), radius*sin(angle)));
      // Integrate a short exposure along the local orbit tangent, leaving
      // the widely scattered ice pinpoints sharp. Preserve foreshortening.
      vec3 velocity = vec3(-p.z, 0., p.x)*(1.45+(7.23+1.64*h)/life)
      -vec3(p.x, 0., p.z)*(distance0-(1.-h)*229.)/(max(15., radius)*life);
      velocity.y = height*(.63+.71*w)/life+rise*117.+arc*19.;
      travel = (screen(p+velocity*.0056)-screen(p))*(.24+.76*thread)*(1.-s(.81, .96, fuel));
      float front = s(-.27, .53, p.z/max(1., radius));
      float outside = s(.76, 1.12, radius/(261.*sat((719.-up)/681.)+24.));
      float occlusion = mix(.13+.87*front, .46+.54*front, outside);
      float pulse = pow(.5+.5*cos(14.*w-5.64*age+3.1*arm), 5.);
      float comet = exp(-sq((fract(w-.453*age+arm*.278)-.5)*12.));
      opacity = s(.01, .192, w)*s(1.044, .797, v)*s(.02, .68, age)*s(9.46, 8.57, T);
      opacity*=occlusion*(.68+1.36*pulse)*(.62+.38*arc)*(1.-.39*free);
      vec3 moon = mix(vec3(.17, .568, 1.37), vec3(.92, 1.18, 1.42), .43+.53*fuel);
      tint = arm>1.5?mix(vec3(1.4, .57, .12), vec3(1.41, 1.16, .69), fuel):mix(moon, vec3(1.44, 1.13, .74), s(.82, .99, fuel));
      diameter*=.87+.32*front+.21*pulse;
      if (arm>1.5)opacity*=.71;
      opacity*=(.86+.64*thread+2.18*comet*thread)*(1.-.23*format);
      diameter*=1.+.43*thread*comet;
    }
  } else {
    // Keep moving throughout the extra 1.25 seconds. The expansion slows
    // smoothly at full radius while the azimuth continues to advance.
    float time = T-11.44;
    float waveTime = time-1.25*s(.54, 3.73, time);
    float dt = waveTime-u*.61-.09*scatter.y;
    if (dt>0.&&dt<4.89) {
      float age = dt/(2.89+1.54*fuel);
      float turn = r+.38*sin(2.*r)+.78*time/(1.+time*.33);
      float gust = .5+.5*sin(3.*r+time*.65);
      float drag = dt/(1.+.643*dt);
      float radius = 36.+drag*(411.+257.*fuel+scatter.x*63.)*(1.-format*.39);
      float skim = .27+.5*gust;
      float rise = max(0., dt-skim);
      float starlit = s(.885, .995, fuel);
      float y = 6.+(68.+155.*fuel+scatter.y*46.)*dt*exp(-dt*1.72);
      y+=starlit*(65.+72.*scatter.y+36.*sin(5.*turn))*s(.28, 1.33, dt);
      y+=rise*(78.+fuel*97.+scatter.z*39.)*s(.0, 1.32, rise);
      y+=21.*sin(4.*turn+time*1.21)*s(0., .67, dt);
      p = vec3(radius*cos(turn), y, radius*sin(turn)*.72);
      p.x+=(51.+55.*gust)*sin(rise*1.85+r*3.5)*s(.21, 1.89, dt);
      p.z+=82.*sin(rise*2.1+r*2.31)*s(.31, 1.73, dt);
      opacity = s(0., .36, dt)*s(.98, .27, age)*s(-2., 31., y)*s(-38., 5., screen(p).y-cam.y);
      opacity*=(.392+.61*gust)*(.7+.28*s(-.8, .69, sin(turn)))*(1.+.89*starlit)*(.98-.22*format);
      tint = mix(vec3(1.51, .588, .113), vec3(1.58, 1.05, .425), fuel);
      tint = mix(tint, vec3(.23, 1.11, 1.14), s(.23, .78, age)*(.43+.57*fuel)*s(14.33, 15.95, T));
      diameter*=.79+.45*s(-280., 430., p.z)+.28*age+.182*starlit;
    }
    if (passId>3.5) {
      // Two elliptical currents of different depth. Light gathers into
      // patches on the inner edge, with a broken crown of sparks above it.
      float band = passId-4.;
      float a = waveTime-.21*band-.16*u-.042*scatter.z;
      float life = max(0., a);
      float dispersed = s(1.5, 3.32, life);
      float q = s(.01, 1.52, life);
      float az = r+time*(1.26-.29*band)+.48*life+.185*sin(2.*r+.5*time);
      float turn = az+q*.18*sin(az*2.+band*.81+.3*time);
      float profile = s(.23, .98, u);
      float spread = (.275+profile*1.83+dispersed*3.21);
      float lift = 73.+73.*band+32.*sin(2.*turn+.8*time+band*1.6);
      float radius = (41.+(388.+123.*band)*(1.-exp(-1.56*life)))*(1.-.407*format);
      radius+=(22.*sin(3.*turn+time*.71)+18.*cos(turn-band)+13.*scatter.x*spread)*q;
      radius+=dispersed*(106.+75.*scatter.x);
      float y = 7.+q*(lift+scatter.y*13.*spread+12.*cos(3.*turn+time));
      y+=dispersed*(116.+114.*fuel+129.*scatter.y);
      p = vec3(radius*cos(turn), y, radius*sin(turn)*.79);
      travel = (screen(p+vec3(-p.z/.79, 23., p.x*.79)*.006)-screen(p))*.81*(1.-s(.65, .95, fuel));
      float crest = pow(.5+.5*sin(3.*turn-2.17*time+1.90*band), 3.);
      float front = .27+.73*s(-.9, .54, sin(turn));
      opacity = s(.04, .86, life)*s(3.29, 1.07, life)*s(2., 32., y)*s(-31., 4., screen(p).y-cam.y);
      opacity*=front*(.188+crest*.90)*(.84-.37*profile)*(1.-.24*format)*(.87+.4*fuel);
      tint = mix(vec3(1.45, .49, .077), vec3(1.59, 1.27, .785), crest*.67+.31*fuel);
      diameter*=.84+.33*crest+.12*front;
    }
  }
  glint = s(.942, .994, fuel);
  opacity*=s(2.054, 2.24, score); float scale = diameter*cam.z*zoom()*perspective(p);
  gl_Position = proj(p);
  if (opacity<.002)gl_Position = vec4(4., 4., 4., 1.);
  float spot = max(1.12, scale*(1.+glint*2.8));
  travel.y = -travel.y;
  float extent = min(4.8, length(travel)*zoom()/spot);
  exposure = vec3(length(travel)>.001?normalize(travel):vec2(1., 0.), extent);
  gl_PointSize = spot*(1.+extent);
  tint*=opacity*min(1., scale)*(.27+.54*fuel+.76*pow(sparkle, 5.))*(1.+glint*1.4);
}`, fshead + `
in vec3 tint;
in float glint;
in vec3 exposure;
void main() {
  vec2 p = (gl_PointCoord*2.-1.);
  p = abs(vec2(dot(p, exposure.xy), (p.y*exposure.x-p.x*exposure.y)*(1.+exposure.z)));
  float r = length(p);
  float dotCore = exp(-r*r*(3.24+42.*glint));
  float rays = glint*exp(-min(p.x, p.y)*26.-r*3.25);
  color = vec4(tint*(dotCore+rays)*max(0., 1.-r*r)/(1.+.67*exposure.z), 0.);
}`);

function makeTracers() {
  const data = [];
  const counts = [18900, 14700, 6800, 15800, 9400, 7800];
  for (let k = 0; k < counts.length; k++) {
    let n = Math.round(counts[k] * clamp(k < 3 ? SETTINGS.streams : SETTINGS.gold, 0, 3));
    for (let i = 0; i < n; i++) {
      let weight = r();
      data.push(r(), r(), weight, .96 + 2.82 * pow(r(), 2.31), normal(), normal(), normal(), k);
    }
  }
  return geom(tracers, data, [4, 4]);
}

const drawMagic = makeTracers();
// 生长前沿留两层较散的银雾。不同的起点、抵达时间和焦散减轻硬切边。
const entrain = program(pre + `
layout(location = 0) in vec4 mote;
layout(location = 1) in vec4 drift;
out vec3 radiance;
out float focus;
void main() {
  float h = mote.x, az = mote.y*TAU, rnd = mote.z, w = mote.w;
  float envelope = drift.w;
  float meet = 3.68+5.486*h+drift.y*.227;
  float duration = mix(1.13, 1.87, envelope)+.49*rnd+.29*drift.x;
  float u = 1.+(T-meet)/duration;
  radiance = vec3(0.); focus = 0.;
  gl_PointSize = 1.; gl_Position = vec4(4., 4., 4., 1.);
  if (u<=0.||u>=1.06||T<3.12||T>9.5)return;
  float close = s(.04, 1., u);
  float free = 1.-close;
  float side = s(1.31, .56, res.x/res.y);
  float root = (253.*pow(1.-h, 1.03)+8.)*(.49+.48*sqrt(w));
  float a = az+turns(h)*.12-(1.-u*u)*(1.68+.85*rnd+.61*drift.z);
  float eddy = sin(3.*a+8.4*h+1.33*T);
  float wing = sin(PI*sat(u));
  float width = (122.+envelope*244.)*(1.-.48*side)*(.703+.49*rnd+.694*drift.x);
  float radius = root+free*(width+27.*eddy)+wing*(55.*drift.z+27.);
  float tilt = free*(42.*cos(a*2.-.69*T)+95.*drift.y+26.*eddy);
  float y = 43.+h*668.+tilt-39.*wing+free*13.;
  if (envelope>.5)y-=free*(101.+120.*rnd)+wing*27.;
  vec3 p = vec3(radius*cos(a), y, radius*sin(a));
  // A broad halo narrows over the whole settling interval.
  float loft = free*.8+.35*wing;
  p+=loft*vec3(59.*drift.z+34.*sin(.94*T+az), 19.*drift.x, 48.*drift.y);
  p.y+=wing*(24.*drift.z+22.*sin(az*2.3+T*.8+drift.x));
  p = orbit(p);
  float progressHeight = 41.+674.*progress();
  float above = y-progressHeight;
  float density = s(2.054, 2.24, score)*s(0., .431, u)*s(1.052, .84, u)*s(3.13, 3.98, T)*s(9.45, 8.73, T);
  density*=s(-9., 45., y)*s(827., 738., y);
  density*=exp(-sq(max(0., above-28.)/(75.+32.*rnd)));
  float occlusion = s(-.41, .52, p.z/max(length(p.xz), 1.));
  density*=mix(.22+.78*occlusion, .74+.26*occlusion, s(-58., 32., above));
  float twinkle = .5+.5*cos(4.91*T+rnd*384.+drift.x*12.);
  float bright = pow(w, 4.);
  focus = envelope*.34+.33*free+.17*(1.-occlusion);
  float diam = (1.0+2.14*bright+envelope*(.38+1.12*rnd))*(1.+.64*focus);
  float size = diam*zoom()*perspective(p)*cam.z;
  vec3 ice = mix(vec3(.134, .492, 1.22), vec3(.91, 1.12, 1.36), .24+.76*rnd);
  vec3 tint = mix(ice, vec3(1.52, .86, .37), .83*s(.918, .998, rnd));
  float power = (.16+.44*bright+pow(twinkle, 5.)*(.22+.53*w));
  radiance = tint*density*power*(.588-.172*envelope)*min(1., size);
  gl_Position = proj(p); gl_PointSize = max(1., size);
}`, fshead + `
in vec3 radiance;
in float focus;
void main() {
  vec2 p = gl_PointCoord*2.-1.;
  float q = dot(p, p);
  float shape = mix(exp(-q*2.64), exp(-q*4.48), focus)*max(0., 1.-q);
  color = vec4(radiance*shape, 0.);
}`);

function makeDrift() {
  let points = [];
  for (let layer = 0; layer < 2; layer++) {
    const n = Math.round((layer ? 17000 : 81000) * clamp(SETTINGS.dust, 0, 3));
    for (let i = 0; i < n; i++) points.push(r(), r(), r(), r(), normal(), normal(), normal(), layer);
  }
  return geom(entrain, points, [4, 4]);
}

const drawDrift = makeDrift();
