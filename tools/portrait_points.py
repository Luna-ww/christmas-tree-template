#!/usr/bin/env python
"""把一张 Q 版头像转成点云，写成 src/portrait-data.js。

用法：
    python tools/portrait_points.py <输入图片> <输出 js> [列数] [预览图]

两种输入都支持：
    - 白底 / 纯色底原图：背景剔除用「从边界泛洪」，只有和画面边缘连通的近白像素才算背景，
      人物身上的白色（衣服、眼镜反光）被线稿隔开，不会被误删。
    - 已经抠好的透明底 PNG：检测到透明通道后直接用 alpha 当蒙版，不做泛洪。
      注意透明区转成 RGB 后通常是纯黑，和黑色线稿连在一起，泛洪会把线稿一起删掉，
      所以这条路线必须走 alpha。
"""
import sys

import numpy as np
from PIL import Image, ImageDraw

try:
    from scipy import ndimage
except ImportError:      # 只有白底原图那条路线需要 scipy，透明底图路线用不到
    ndimage = None


def build(src, cols):
    raw = Image.open(src)
    im = raw.convert('RGB')
    w, h = im.size
    a = np.asarray(im).astype(np.float32)

    # 带透明通道且确实有透明区域：直接用 alpha 当前景蒙版。
    fg = None
    if raw.mode in ('RGBA', 'LA', 'PA') or 'transparency' in raw.info:
        alpha = np.asarray(raw.convert('RGBA'))[..., 3]
        if (alpha < 250).any():
            fg = alpha > 8
            print('检测到透明通道，改用 alpha 作为前景蒙版（不做泛洪抠图）。')

    if fg is None:
        if ndimage is None:
            raise SystemExit('白底原图这条路线需要 scipy：pip install scipy')
        # 背景基准色取四边，纸纹有轻微起伏，容差给宽一点。
        rim = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3),
                              a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
        bg = rim.mean(0)
        near = np.sqrt(((a - bg) ** 2).sum(-1)) < 26

        lab, _ = ndimage.label(near)
        border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
        fg = ~np.isin(lab, list(border))

    rows = round(cols * h / w)
    keep = fg.astype(np.float32)
    # 前景色按占比加权，避免边缘网格混进纸白。
    weighted = Image.fromarray(np.clip(a * keep[..., None], 0, 255).astype(np.uint8))
    cover = np.asarray(Image.fromarray((keep * 255).astype(np.uint8))
                       .resize((cols, rows), Image.BOX)).astype(np.float32) / 255
    sumc = np.asarray(weighted.resize((cols, rows), Image.BOX)).astype(np.float32)
    rgb = sumc / np.maximum(cover[..., None], 1e-6)

    aspect = h / w
    rng = np.random.default_rng(20261225)
    cells = [(r, c) for r in range(rows) for c in range(cols) if cover[r, c] >= 0.12]
    # 裁掉四周的空白，让形象正好填满目标框，脚底可以贴住水面。
    r0, r1 = min(r for r, _ in cells), max(r for r, _ in cells)
    c0, c1 = min(c for _, c in cells), max(c for _, c in cells)
    ch, cw = r1 - r0 + 1, c1 - c0 + 1
    aspect = ch / cw
    pts = []
    for r, c in cells:
        x = (c - c0 + 0.5) / cw - 0.5
        y = (0.5 - (r - r0 + 0.5) / ch) * aspect
        pts.append([x, y, *(rgb[r, c] / 255), min(1., cover[r, c] * 1.25),
                    rng.random(), rng.random()])
    return np.asarray(pts, np.float32), aspect, cw


def preview(pts, aspect, cols, path, width=420):
    """按屏幕上的实际观感出图：点距等于目标宽度除以采样列数。"""
    w = width
    h = int(w * aspect)
    im = Image.new('RGB', (w, h), (6, 12, 23))
    d = ImageDraw.Draw(im, 'RGBA')
    rad = w / cols * 0.62
    for x, y, r, g, b, al, _, _ in pts:
        px = w / 2 + x * w
        py = h / 2 - y * w
        d.ellipse([px - rad, py - rad, px + rad, py + rad],
                  fill=(int(r * 255), int(g * 255), int(b * 255), int(al * 255)))
    im = im.resize((w * 2, h * 2), Image.NEAREST)
    im.save(path)


def write_js(pts, aspect, cols, path):
    flat = ','.join(f'{v:.4f}' for v in pts.reshape(-1))
    with open(path, 'w', encoding='utf-8') as f:
        f.write("'use strict';\n\n")
        f.write('// 由 tools/portrait_points.py 生成，请勿手改。\n')
        f.write(f'const PORTRAIT_COLS = {cols};\n')
        f.write(f'const PORTRAIT_ASPECT = {aspect:.5f};\n')
        f.write(f'const PORTRAIT_POINTS = new Float32Array([{flat}]);\n')
    return len(pts)


if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    cols = int(sys.argv[3]) if len(sys.argv) > 3 else 150
    pts, aspect, cols = build(src, cols)
    n = write_js(pts, aspect, cols, dst)
    print(f'{n} 个点，长宽比 {aspect:.3f}，写入 {dst}')
    if len(sys.argv) > 4:
        preview(pts, aspect, cols, sys.argv[4])
        print('预览：', sys.argv[4])
