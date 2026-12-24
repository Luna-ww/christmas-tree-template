# 星落成树 · 粒子圣诞树（可复用模板）

一颗星落到湖面，带起旋转的金色与冰蓝色粒子，在空中长成圣诞树。成树后树身挂着拍立得照片、树前站着一个 Q 版形象，手写英文下方是你要说的那句话。整段 18.60 秒，播完停在片尾的动态画面上：树继续自转、水面涟漪、飘雪、烟花收尾。

**这是一个「填素材就能用」的模板**：代码、素材管线、参数表都在，克隆下来换掉三样东西（一只 Q 版形象、几张照片、一句话）就能做出送给别人的那一版。

- 纯静态页面，不需要后端、不需要构建，双击 `index.html` 就能看
- 需要浏览器支持 WebGL 2（近几年的 Chrome / Edge / Safari / 手机浏览器都行）
- 上游项目：[Star-coder-77/Christmas-Tree](https://github.com/Star-coder-77/Christmas-Tree)。本仓库是在它基础上做的个人化改版，改动见文末「这一版改了什么」

## 在线预览

| 看什么 | 链接 |
| --- | --- |
| **完整效果**（Q 版形象 + 4 张拍立得 + 留言） | <https://luna-ww.github.io/christmas-tree-template/demo/> |
| 空模板（只有一棵树） | <https://luna-ww.github.io/christmas-tree-template/> |

演示用的小人和照片都是 **AI 生成的合成素材，不含任何真人**，放在 `demo/` 目录，可以随意替换或删除。

---

## 0. 三分钟看懂整个流程

```
你要准备的东西                     跑什么                            页面里出现什么
────────────────────────────────────────────────────────────────────────────────
1 张 Q 版形象                     两条 portrait 命令（二选一路线）  →  树前的小人：先是星尘，落定后变清晰
若干张合影 / 生活照（.jpg）         photo_cards.py                 →  挂在树外缘的拍立得，随树转动
一句留言                          改 settings.js 的 message       →  手写英文下方的中文，自动换行
```

三样都不是必需的，浏览器打开就能看到一棵树；`settings.js` 里 `portrait` / `photos` 默认是 `false`，生成数据后再改回 `true`。

---

## 1. 素材清单：到底要给什么

| 素材 | 何时需要 | 具体要求 | 处理命令 | 产出文件 |
| --- | --- | --- | --- | --- |
| Q 版形象 | 想要屏幕前的小人 | 1 张，两种给法都行，见下方「路线 A / 路线 B」 | 见第 2.1 节 | `src/portrait-data.js`、`src/portrait-image.js` |
| 照片 | 想要树上的拍立得 | `.jpg` 格式（png、heic 要先转），**文件名里带日期和地点**，最多 12 张 | `photo_cards.py` | `src/photos.js` |
| 留言 | 可选 | 一句中文，第一个「：」前 16 字以内会被当成称呼单独占一行 | 直接改 `settings.js` | — |
| 极光底片视频 | **不用准备** | `assets/wide.mp4`（1920×1080）、`assets/tall.mp4`（1080×1920）已在仓库里 | — | — |

### 形象素材：两条路线，二选一

| | 路线 A：交给程序抠图 | 路线 B：用已经抠好的透明底图 |
| --- | --- | --- |
| 你给什么 | 白底 / 纯色底**原图** | 已经抠好的**透明底 PNG**（自己抠的，或 AI 抠的） |
| 抠图谁做 | 脚本自动抠，不用你动手 | 沿用你已有的抠图，脚本不再处理边缘 |
| 边缘质量 | 够用，但线稿和发丝处可能留白边 | 通常更干净 |
| 硬性要求 | 人物**不能贴到画面四边**、四边不能有别的物体或阴影、背景接近纯色 | 透明区域要真的透明（不是纯白或纯黑底） |
| 依赖 | Pillow + numpy + **scipy** | Pillow + numpy（不需要 scipy） |
| 命令 | `portrait_points.py` + `portrait_image.py` | `portrait_points.py` + `portrait_alpha.py` |

两条路线**不要混用同一张图**：点云和清晰图层必须来自同一张形象、同一套裁切范围，否则星尘聚拢和落定的清晰图会对不上。

### 路线 A 的自动抠图原理（为什么有那三条硬要求）

1. 取画面四边各 6 像素的平均色当作背景基准色（所以纸张的轻微纹理也能容忍）
2. 与基准色欧氏距离小于 26 的像素标为「近似背景」
3. 只把**与画面边缘连通**的近背景区域去掉——人物身上的白色（衣服、眼镜反光）被线稿隔开，不会被误删

由此推出三条硬要求，违反了就会抠坏：**人物不能贴边**（贴边会被当成背景一起删掉）、**四边不能有别的物体或阴影**、**背景要接近纯色**（渐变背景会漏抠）。

### 路线 B 为什么不能用泛洪

透明底 PNG 转成 RGB 后，透明区域通常是纯黑；Q 版线稿也常是黑色，两者连在一起，泛洪会把线稿当成背景一起删掉。所以脚本检测到透明通道后会**改用 alpha 当蒙版**，不做泛洪。

---

## 2. 生成数据：命令清单

先装依赖（Python 3.9+）：

```bash
pip install pillow numpy scipy     # 只走路线 B 可以不装 scipy
```

### 2.1 形象（二选一）

**路线 A：白底原图，交给程序抠图**

```bash
# 1) 点云：聚拢过程中先是一团星尘
python tools/portrait_points.py 头像.png src/portrait-data.js 150 预览.png

# 2) 抠图：落定后交叉淡入的清晰图层
python tools/portrait_image.py 头像.png src/portrait-data.js src/portrait-image.js 150 800
```

**路线 B：已经抠好的透明底 PNG**

```bash
# 1) 点云（脚本会自动识别透明通道，改用 alpha 当蒙版）
python tools/portrait_points.py 透明图.png src/portrait-data.js 150 预览.png

# 2) 清晰图层（直接沿用你的抠图，只裁到最小外接框并补齐宽高比）
python tools/portrait_alpha.py 透明图.png src/portrait-data.js src/portrait-image.js 1200
```

两条路线的共同约定：

- 第 3 个参数 `150` 是采样列数，第 4 个参数（点云）是可选预览图。列数越大越细腻、文件越大，150 够用，想更清晰可以 180～200。
- **两条命令必须用同一张图、同样的列数**。路线 A 的第二条会比对裁切范围与点云是否吻合，不一致直接报错退出——这是保护，不是 bug。
- 先跑第 1 条并打开预览图看形状对不对，再去跑第 2 条，能省很多返工。
- 路线 B 的 `1200` 是清晰图层的最长边（默认 1200，比路线 A 的 800 更细）。脚本只补透明边、**绝不裁掉内容**，所以不会切到人物。

**只换清晰图层**：如果点云已经用白底原图生成过，后来拿到了更精细的抠图，可以只替换清晰图层，保留原来的点云：

```bash
python tools/portrait_alpha.py 透明图.png src/portrait-data.js src/portrait-image.js
```

脚本会按 `portrait-data.js` 里记录的宽高比补齐，所以能对上；如果两张图不是同一个人物，它会提示宽高比相差超过 3%。

### 2.2 照片

把照片放进一个目录（目录里可以混别的东西，脚本只读 `.jpg`），然后：

```bash
python tools/photo_cards.py 照片目录 src/photos.js
```

文件名决定卡片下沿写什么，两种写法都认：

```
姓名_01_2026.5.2南京.jpg      → 前缀「姓名_01_」被去掉，卡片写「2026年5月2日 · 南京」，放大后显示完整写法
2026.2.19郁孤台.jpg           → 直接解析日期和地点
```

- 日期支持 `2026.5.2`、`2026-5-2`、`2026年5月2日`，日期后面剩下的字就是地点（可以是空的）
- 带日期的按时间从早到晚排，没日期的排在最后
- 脚本会按 EXIF 自动把手机照片转正，长边压到 1280、JPEG 质量 86，避免页面过大
- **树上最多 12 张**（`polaroid.js` 的 `CARD_LIMIT`），多了会被忽略
- 照片以 base64 内嵌进 `photos.js`，所以每加一张，这个文件都会变大；12 张大约 1～2 MB，属于正常

### 2.3 打开小人、照片

生成完回到 `src/settings.js`，把这两项改回 `true`：

```js
portrait: true,   // 数据在 src/portrait-data.js
photos: true,     // 数据在 src/photos.js
```

---

## 3. 本地预览

双击 `index.html`，用 Chrome 或 Edge 打开即可，`file://` 直接能用，不需要起服务器。首次打开会自动播放一遍，右下角有「跳过」；播完左下角出现「重来」和「上传照片」。

调试时在控制台直接定位到某一帧：

```js
FirPlayer.seek(3.38)   // 长树刚开始
FirPlayer.seek(5.90)   // 金环扩散
FirPlayer.seek(18.6)   // 片尾，人物和照片都已落定
FirPlayer.pause(); FirPlayer.play()
```

---

## 4. 上线：一个一定要知道的坑

页面本身是纯静态的，任何静态托管都能放。但**如果你用的托管是「传一个 html、平台自动打包依赖」这类方式，很容易踩这个坑**：

底片视频的路径不是写在 `<video src>` 里，而是挂在 `data-wide` / `data-tall` 属性上，由 `player.js` 运行时再赋给 `src`。打包器只扫描 `src`、`href`、CSS 的 `url()`，扫不到这两个路径，于是**视频不会被一起上传**；页面加载视频失败后就静默降级成「纯树模式」——没有极光、湖面、烟花、飘雪，也没有留言，只剩一棵树，而且只在角落提示一句「背景暂时不可用」。

**本模板已经修好**：`index.html` 的 `<head>` 里有两行静态引用，专门喂给打包器：

```html
<link rel="preload" as="video" href="assets/wide.mp4" media="(orientation:landscape)">
<link rel="preload" as="video" href="assets/tall.mp4" media="(orientation:portrait)">
```

`media` 让横屏只下横版、竖屏只下竖版，不会白白多拉 15 MB。**换托管方式时，这两行务必保留。**

其他注意事项：

- 整体体积约 **33 MB**（两段底片占 30 MB）。有的平台限制单文件 20 MB 或打包 50 MB，超了就传不上去
- 首屏要等视频加载，4G 下十几秒，页面中央「正在点亮星光…」就是在等它
- 想让朋友直接点开就能看，记得把分享权限设为「互联网上获得链接的人可阅读」；默认那一档只有你自己能打开
- 直接丢 GitHub Pages / Vercel / Netlify / 对象存储都行，不需要任何后端。本仓库的在线预览就是用 GitHub Pages 发的

---

## 5. demo 目录：完整效果预览

`demo/` 是给「想先看看效果」的人准备的，线上预览的第二个链接就是它。

| 文件 | 来源 | 说明 |
| --- | --- | --- |
| `demo/素材/演示小人.png` | 手工放入 | 透明底 Q 版小人（合成素材） |
| `demo/素材/*.jpg` | 手工放入 | 4 张演示照片，文件名带日期地点 |
| `demo/portrait-data.js` | `portrait_points.py` | 点云（走的路线 B） |
| `demo/portrait-image.js` | `portrait_alpha.py` | 清晰图层 |
| `demo/photos.js` | `photo_cards.py` | 拍立得数据 |
| `demo/settings.js` | `make_demo_page.py` | 由 `src/settings.js` 复制，只把 `portrait`、`photos` 打开 |
| `demo/index.html` | `make_demo_page.py` | 共享 `../src` 的代码和 `../assets` 的底片，数据换成 `demo/` 里的 |

重新生成 demo（改了根目录的 `index.html` 或 `src/settings.js` 之后也要跑最后一条）：

```bash
python tools/photo_cards.py demo/素材 demo/photos.js
python tools/portrait_points.py demo/素材/演示小人.png demo/portrait-data.js 150
python tools/portrait_alpha.py demo/素材/演示小人.png demo/portrait-data.js demo/portrait-image.js
python tools/make_demo_page.py
```

**根目录保持空模板状态**（没有人物和照片），所以谁克隆下来都不会误把演示素材当成自己的送出去。

---

## 6. 目录结构

| 路径 | 作用 |
| --- | --- |
| `index.html` | 页面骨架，脚本按顺序加载，共用一套 WebGL 状态 |
| `player.css` | 播放器与查看器的样式 |
| `assets/wide.mp4`、`assets/tall.mp4` | 预渲染的横/竖屏静音底片，极光、山景、湖底光色都在这里面 |
| `src/settings.js` | **唯一的参数入口**：留言、旋转、圈数、粒子密度、开关 |
| `src/photos.js` | 拍立得数据（由 `photo_cards.py` 生成） |
| `src/portrait-data.js` | 人物点云（由 `portrait_points.py` 生成） |
| `src/portrait-image.js` | 人物清晰图层（由 `portrait_image.py` 或 `portrait_alpha.py` 生成） |
| `src/tree.js`、`ribbon.js`、`particles.js`、`accents.js` | 由树干到枝条、金丝、吸入粒子、水花与雪 |
| `src/water.js` | 从实时前景采样倒影、波纹、柔光 |
| `src/greeting.js`、`fireworks.js` | 手写英文与中文留言、外围烟花 |
| `src/portrait.js`、`polaroid.js` | 星尘聚成小人、树上的拍立得与点击放大 |
| `src/stage.js`、`webgl.js`、`geometry.js`、`timeline.js`、`player.js` | 绘制顺序、着色器与缓冲、投影与螺旋、时间映射、播放控制 |
| `src/debug.js` | 网址带 `?debug` 时在屏幕上显示运行状态，用来排查打不开的浏览器；平时什么都不做 |
| `tools/portrait_points.py` | 形象 → 点云；白底走泛洪抠图，透明底走 alpha |
| `tools/portrait_image.py` | 白底原图 → 清晰图层（自动抠图） |
| `tools/portrait_alpha.py` | 透明底 PNG → 清晰图层（沿用已有抠图） |
| `tools/photo_cards.py` | 照片目录 → 拍立得数据 |
| `tools/make_demo_page.py` | 生成 `demo/index.html` 与 `demo/settings.js` |
| `src/cloud-config.js`、`src/cloud.js` | 可选的云端同步，配置留空即关闭，见第 10 节 |
| `tools/cloud_schema.sql` | 云端同步的后端结构，在 Supabase SQL Editor 里跑一次 |
| `demo/` | 完整效果预览，见第 5 节 |

## 7. 参数表

改 `src/settings.js` 后刷新即可。

| 想改的效果 | 选项 | 默认值与用法 |
| --- | --- | --- |
| 树身旋转 | `rotation` | 每秒 0.211 弧度。0 停转，负值反转，金线照常沿树身生长 |
| 树的大小 | `scale` | 1 为原始构图，0.9 会缩小一成 |
| 螺旋圈数 | `turns` | 4.77 圈，树顶星和缎带沿同一路径 |
| 旋转吸入 | `streams` | 三股实粒子的数量倍率 |
| 银色浮尘 | `dust` | 两层细粒子的数量倍率，缓和生长边缘 |
| 金粉盘环 | `gold` | 树底散开的三组金粉数量倍率 |
| 水面和挂件 | `reflection`、`ornaments` | 设为 `false` 可去掉水面效果和挂件 |
| 人物和照片 | `portrait`、`photos` | 设为 `false` 可去掉 Q 版形象和拍立得 |
| 留言 | `message` | 第一个「：」前 16 字内当称呼，其余自动换行 |
| 树身光晕 | `glow` | 片尾树身背后的呼吸光晕强度，1 为默认，0 关闭 |
| 树枝变化 | `seed` | 换整数生成另一组枝条，同种子同参数可复现 |
| 预览负载 | `fps`、`maxEdge` | 默认 30 帧、长边 1920。较慢设备用 24 和 1280 |

数量倍率可设为 0。想单看清晰的吸入轨迹：`streams = 1`、`dust = 0`。

## 8. 动画时间

第 0.375 和 1.215 秒两次触水，2.06 秒开始长树，4.59 秒树顶亮起，5.59 秒金环扩散，之后保持自转，18.60 秒停。人物从 11.2 秒开始聚拢，用时 4.2 秒。

`score` 为实际秒数，`T` 为 `storyTime(score)` 得到的内部动画时间。要改某段生长速度，调整 `timeline.js` 里 `beatMap` 的中间节点（两列都必须严格递增）。树枝的初始显隐还受 `stage.js` 和各层着色器中约 2.054 秒的门限控制。

## 9. 常见问题

**打开只有一棵树，背景是黑的，角落里有一句「背景暂时不可用」**
底片视频没加载成功。本地打开时检查 `assets/` 是否完整；上线后出这行提示，基本都是第 4 节说的打包漏了 mp4。

**画面空白 / 提示无法绘制粒子**
浏览器没开图形加速或设备不支持 WebGL 2。换 Chrome / Edge 试，或在设置里打开硬件加速。页面现在会直接说明「缺少 WebGL 2」，并提示在微信里点右上角「⋯」选择「在浏览器打开」。

**在微信、小米浏览器等内置浏览器里停在开头不动，或只有背景没有树**
两类问题同源：进度原本跟着背景视频的解码时钟走，视频被拦、没下完或解码不了时动画就一直停在 0 秒；另外部分内置浏览器会把视频层盖在画布上面。现在进度只认墙上时钟、视频只做跟随，画布也显式压在视频之上，见第 11 节。仍然打不开时用 `?debug` 看运行状态。

**小人没出现**
`settings.portrait` 还是 `false`，或者 `portrait-data.js` 还是空的占位。跑完第 2.1 节两条命令并改回 `true`。

**小人一圈白边 / 头发被吃掉**
路线 A 的自动抠图局限。改用路线 B：自己或用 AI 抠一张透明底 PNG，再跑 `portrait_alpha.py`。

**把透明底图交给了 `portrait_image.py`**
脚本会直接报错并提示改用 `portrait_alpha.py`，不会写坏文件。

**人物和星尘对不上、位置错位**
点云和清晰图层不是同一张图，或列数不一致。按第 2.1 节用同一张图重跑两条命令。

**照片没出现**
`settings.photos` 为 `false`，或照片目录里没有 `.jpg`（png / heic 不会被读到），或文件名里没有可解析的日期导致排序异常（不会报错，只是排在最后）。

**改了参数没反应**
浏览器缓存。强制刷新（Ctrl+F5），或确认改的是 `src/settings.js` 而不是旧副本。

**手机上卡**
`fps` 调 24、`maxEdge` 调 1280；再不行把 `snow` 或 `fireworks` 关掉。

**上传的照片别人看不到、刷新就没了**
默认就是这样：页面是纯静态的，没有服务器。想让所有人看到，见第 10 节接一个云端后端。

**人物太高、挡住树顶**
形象高度由图片宽高比决定（`PORTRAIT_ASPECT`）。横屏时宽度固定为 340，瘦高的形象会很高；换一张更宽的形象，或把 `settings.js` 里的 `scale` 调小。

---

## 10. 云端同步（可选）：上传的照片所有人可见

默认行为：左下角「上传照片」挂上去的照片**只在本次打开期间有效**，刷新就没了，也不会传给别人——页面是纯静态的，没有任何服务器。

想让「一个人上传、所有人都能看到」，需要给它接一个共享后端。前端已经写好（`src/cloud.js`），你只要建好后端、填 `src/cloud-config.js`，代码不用改。

### 10.1 建后端（Supabase 免费版，约 5 分钟）

1. 用 GitHub 账号登录 [supabase.com](https://supabase.com)，New project，区域选 Singapore 或 Tokyo（离国内近），设一个数据库密码。
2. 左侧 SQL Editor → New query，把 `tools/cloud_schema.sql` 整段粘进去 → Run。底部应出现两行 `ok = 1`。
3. Project Settings → API，复制 **Project URL** 和 **anon public** key。

### 10.2 填配置

`src/cloud-config.js`：

```js
window.CLOUD_CONFIG = {
  url: 'https://xxxxxxxxxxxx.supabase.co',
  anonKey: 'eyJhbGci...',
  tree: '换成 20 位以上随机字符',
  table: 'photos',
  bucket: 'tree',
};
```

`tree` 是这棵树的暗号：每棵树一个，页面每次请求都会带上，后端只返回暗号对得上的照片。给多个人各做一棵树时共用一个 Supabase 项目即可，每个页面填不同的 `tree`。

`url` / `anonKey` / `tree` 任意一项留空，云端功能整个关闭，页面与默认行为完全一致。

### 10.3 行为与限制

- 打开页面时拉一次云端照片，之后每 30 秒补一次别人新挂的；切回标签页时也会补。
- 上传的照片先压到长边 1600 px、900 KB 以内再上传，卡片下沿写上传日期和文件名。
- 树上总数（内置 + 云端）最多 12 张，后端也会拦。
- 云端读不出来时页面照常显示内置照片，只提示一句「云端照片暂时读不出来」，上传退回本地。
- 云端没有删除入口，照片只能由你在 Supabase 后台删。

### 10.4 必须知道的三件事

1. **拿到网址的人都能上传**，也能看到这棵树上所有照片。暗号写在页面源码里，挡不住有网址的人。
2. **照片存在第三方服务器上**，公开可读（路径里带暗号，猜不到）。
3. **Supabase 免费项目 7 天没人访问会自动暂停**，此时云端照片读不出来（内置照片不受影响），在控制台点一下 Restore 即可恢复。

---

## 11. 兼容性：内置浏览器与排错

桌面 Chrome / Edge / Safari、手机夸克 / Chrome 都能正常播放。微信、小米浏览器这类内置浏览器有三种常见问题，都已经处理：

| 现象 | 原因 | 现在的处理 |
| --- | --- | --- |
| 停在开头不动 | 进度原本跟着视频的解码时钟走，视频被拦（自动播放限制）、没下完或解码不了时动画一直停在 0 秒 | 进度只认墙上时钟，视频只做跟随；视频报错时自动隐藏并提示，树照常播放 |
| 只有背景极光，没有树 | 部分内置浏览器把视频层盖在画布上面 | 视频、画布、照片热区、提示条显式分层，画布压在视频之上 |
| 提示缺少 WebGL 2 | 设备或内核不支持 WebGL 2，粒子画不出来 | 页面直接给出可照做的提示：换浏览器，或在微信里点右上角「⋯」选择「在浏览器打开」 |

另外，图形上下文丢失时会自动重载并降一档分辨率；帧时间持续偏高时也会降档（长边 1920 → 1280 → 960），降档记录在 `sessionStorage` 的 `tree-edge` 里。

### 11.1 打不开时用 ?debug 排查

在网址后面加 `?debug`（例如 `…/index.html?debug`），屏幕左上角会出现一块状态面板：

| 行 | 看什么 |
| --- | --- |
| `WebGL2 ok / MISSING` | MISSING 说明设备不支持，页面会给出提示 |
| `context lost` | 出现过图形上下文丢失 |
| `canvas` | 画布实际分辨率，掉到 720×1280 说明降过档 |
| `hidden` | 页面是否被判定为不可见 |
| `player ready / MISSING`、`time`、`playing` | 播放器有没有起来、进度走没走 |
| `video rs / paused / t / err` | 背景视频的加载与播放状态 |
| `cloud on / off` | 云端同步是否启用 |

把这块面板截图发出来，基本就能定位问题。

---

## 这一版改了什么

相比上游仓库：

- 新增树上的拍立得：照片内嵌进 `photos.js`，随树转动、背面淡出，点击放大、左右切换、可下载，卡片下沿写拍摄时间地点
- 新增 Q 版形象：点云聚拢 → 交叉淡入清晰图层，保留水面倒影，竖屏时约为树高一半
- 新增 `tools` 素材管线：照片卡、人物点云、人物清晰图层，并且**形象支持两条路线**——白底原图交给程序抠图，或直接使用已经抠好的透明底 PNG
- 留言排版改为中文自动换行，首个「：」前的称呼单独成行，横竖屏各排一次
- 播放器与控制重写：自动播放一遍、跳过、片尾动态循环、「重来」「上传照片」两个入口
- `index.html` 补了两行底片的静态引用（配合第 4 节的打包坑），`settings.js` 补了人物与照片相关开关
- 新增 `demo/` 完整效果预览与 GitHub Pages 在线预览
- 新增可选的云端同步：接上 Supabase 后，上传的照片所有人可见（第 10 节）；不配置时行为与之前完全一致
- 兼容性加固：进度不再依赖背景视频的时钟、视频与画布显式分层、上下文丢失自动恢复、缺 WebGL 2 时给出可操作提示，并新增 `?debug` 状态面板（第 11 节）

上游作者：Star-coder-77。本仓库仅作模板整理与个人化改版，原作者未附许可文件，如需商用请先与上游作者确认。

## 致谢

当年的圣诞树借用了很多人的深夜。愿你也做出一棵让人愿意多看几遍的树。
