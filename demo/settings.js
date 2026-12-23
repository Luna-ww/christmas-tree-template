'use strict';

// 由 tools/make_demo_page.py 从 src/settings.js 生成：只把 portrait 和 photos 打开了。

// 所有可调项都在这里。改完保存，刷新页面即可看到效果。
// 比例值 1 代表原版；密度填 0 可以单独关掉某一组粒子。
const SETTINGS = {
  seed: 372324,                // 固定随机种子，拖动进度时树枝不会重新排列
  turns: 4.77,                 // 金线从树底到树顶的圈数
  rotation: 0.211,             // 成树后绕竖轴自转，单位为弧度/秒。填 0 停转
  scale: 1,                    // 树、星芒和倒影统一缩放
  streams: 1,                  // 沿螺旋吸入的三股粒子，建议 0～1.5
  dust: 1,                     // 生长前沿的两层银雾
  gold: 1,                     // 树底向外盘旋的金粉
  reflection: true,            // 水面倒影、涟漪与落水飞溅
  ornaments: true,             // 挂件和吊线

  // 以下设置只影响预览和外围装饰。选用纯树模式时隐藏视频、雪、烟花和文字。
  background: true,
  orientation: 'auto',         // 'auto' 按窗口判断，'wide' 为横版，'tall' 为竖版
  snow: true,
  fireworks: true,
  greeting: true,              // 手写 Merry Christmas 与下一行中文
  // 第一个「：」之前、16 字以内的内容会单独占一行当称呼；改这句就是换留言。
  message: '致又长一岁的你：愿你走得再远，都有人为你留灯',

  // 小人和照片需要先用 tools 里的脚本生成数据，见 README 第 2 节。
  // 生成了就把下面两项改回 true；没有数据却开着，画面里不会出现任何东西。
  portrait: true,             // 星尘聚成的 Q 版形象，数据在 src/portrait-data.js
  portraitStart: 11.2,         // 开始聚拢的成片秒数
  portraitSpan: 4.2,           // 聚拢用时
  photos: true,               // 挂在树上的拍立得，数据在 src/photos.js

  glow: 1,                     // 成树后树身背后的呼吸光晕，填 0 关闭
  maxEdge: 1920,               // 预览画布的长边上限，较慢的设备可改为 1280
  fps: 30,                     // 最高预览帧率，切到后台会自动暂停
  autoplay: true               // 首次打开播放一遍，停在片尾
};
