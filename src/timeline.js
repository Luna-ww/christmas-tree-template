'use strict';

// 成片时间以秒计。第二列是原动画内部的时间坐标，调节前一列可改变各段节奏。
// 单调三次插值让两个落点、成树和散环之间连续变速。镜头和转速单独按成片计时。
const tau = 2 * Math.PI,
  {
    sin,
    cos,
    pow,
    sqrt,
    exp,
    abs,
    min,
    max,
    PI
  } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x));

function smooth(a, b, x) {
  let t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t)
}

const lerp = (a, b, t) => a + (b - a) * t;
// [成片秒数, 动画时间]
const beatMap = [
  [0, 0], [.375, .95], [1.215, 3], [1.62, 3.202], [1.918, 3.346], [2.02, 3.407], [2.060, 3.46],
  [2.36, 4.052], [2.86, 5.106], [3.26, 6.016], [3.86, 7.495], [4.38, 8.716],
  [4.59, 9.011], [4.98, 9.805], [5.59, 11.56], [6.065, 12.837],
  [6.38, 13.64], [6.59, 14.133], [7.09, 15.22], [7.595, 16.298],
  [8.096, 17.17], [8.590, 17.67], [9.59, 18.65], [10.59, 20.104],
  [11.59, 21.481], [12.59, 22.738], [13.60, 24.16], [14.59, 25.29],
  [16.59, 27.33], [18.60, 29.34]];

function storyTime(x) {
  const m = beatMap,
    n = m.length - 1;
  const rate = i => {
    let a = m[i],
      b = m[i + 1];
    return (b[1] - a[1]) / (b[0] - a[0])
  };
  const slope = i => i === 0 ? rate(0) : i === n ? rate(n - 1) : 2 / (1 / rate(i) + 1 / rate(i - 1));
  let j = 0;
  while (j < n - 1 && m[j + 1][0] < x) ++j;
  let [a, u] = m[j], [b, v] = m[j + 1], d = b - a, t = clamp((x - a) / d);
  return lerp(u, v, t * t * (3. - 2. * t)) + t * (1. - t) * d * ((1. - t) * slope(j) - t * slope(j + 1));
}

const DURATION = beatMap[beatMap.length - 1][0];

// 前 0.525 秒平滑起转，此后匀速。前三个相机参数不参与旋转。
function swingYaw(seconds) {
  const x = Math.max(0, seconds - 2.06),
    r = .525,
    u = Math.min(1, x / r);
  return SETTINGS.rotation * (x >= r ? x - r * .5 : r * u * u * u * (1 - .5 * u));
}

function stageCamera(ratio, seconds) {
  const tall = ratio < 1.31;
  return [tall ? 0 : 65 * min(1, ratio / 1.7), tall ? 207 : 189, (tall ? min(.79, ratio / .71) : 1) * .912 *
    SETTINGS.scale, swingYaw(seconds)];
}
