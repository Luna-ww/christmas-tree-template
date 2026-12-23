#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""把 Q 版头像抠成带透明通道的图，写成 src/portrait-image.js。

用法：
    python tools/portrait_image.py <输入图片> <portrait-data.js> <输出 js> [采样列数=150] [最长边=800]

适用「白底 / 纯色底原图」，交给程序自动抠图。手里已经是抠好的透明底 PNG 时，
改用 tools/portrait_alpha.py，它会保留你已有的精细抠图。

抠图方式和裁切范围与 tools/portrait_points.py 完全一致，所以清晰图层能无缝替换点云。
采样列数要和生成点云时用的一致（默认 150），脚本会核对裁切结果是否与点云数据吻合。
"""
import base64
import io
import re
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage


def read_meta(path):
    text = open(path, encoding='utf-8').read()
    cols = int(re.search(r'PORTRAIT_COLS\s*=\s*(\d+)', text).group(1))
    aspect = float(re.search(r'PORTRAIT_ASPECT\s*=\s*([\d.]+)', text).group(1))
    return cols, aspect


def cut(src, cols):
    im = Image.open(src).convert('RGB')
    w, h = im.size
    a = np.asarray(im).astype(np.float32)

    # 背景基准色取四边，纸纹有轻微起伏，容差给宽一点。
    rim = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3),
                          a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    bg = rim.mean(0)
    near = np.sqrt(((a - bg) ** 2).sum(-1)) < 26

    lab, _ = ndimage.label(near)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ~np.isin(lab, list(border))

    rows = round(cols * h / w)
    cover = np.asarray(Image.fromarray((fg * 255).astype(np.uint8))
                       .resize((cols, rows), Image.BOX)).astype(np.float32) / 255
    cells = [(r, c) for r in range(rows) for c in range(cols) if cover[r, c] >= 0.12]
    r0, r1 = min(r for r, _ in cells), max(r for r, _ in cells)
    c0, c1 = min(c for _, c in cells), max(c for _, c in cells)
    box = (int(round(c0 * w / cols)), int(round(r0 * h / rows)),
           int(round((c1 + 1) * w / cols)), int(round((r1 + 1) * h / rows)))
    return im, fg, box, (r1 - r0 + 1) / (c1 - c0 + 1), c1 - c0 + 1


def build(src, cols, edge):
    raw = Image.open(src)
    if raw.mode in ('RGBA', 'LA', 'PA') or 'transparency' in raw.info:
        if (np.asarray(raw.convert('RGBA'))[..., 3] < 250).any():
            raise SystemExit('这张图已经带透明通道了。改用 tools/portrait_alpha.py，'
                             '它会直接沿用你已有的抠图，不再做泛洪。')
    im, fg, box, aspect, cw = cut(src, cols)
    alpha = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    out = im.convert('RGBA')
    out.putalpha(alpha)
    out = out.crop(box)
    w, h = out.size
    k = edge / max(w, h)
    return out.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS), aspect, cw


def write_js(img, path):
    buf = io.BytesIO()
    img.save(buf, 'PNG', optimize=True)
    data = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()
    with open(path, 'w', encoding='utf-8') as f:
        f.write("'use strict';\n\n// 由 tools/portrait_image.py 生成，请勿手改。\n")
        f.write("const PORTRAIT_IMAGE = '%s';\n" % data)
    return len(buf.getvalue())


if __name__ == '__main__':
    src, meta, dst = sys.argv[1], sys.argv[2], sys.argv[3]
    cols = int(sys.argv[4]) if len(sys.argv) > 4 else 150
    edge = int(sys.argv[5]) if len(sys.argv) > 5 else 800
    stored_cols, aspect = read_meta(meta)
    img, got, cw = build(src, cols, edge)
    if abs(got - aspect) > 0.002 or cw != stored_cols:
        raise SystemExit('裁切范围与 %s 不一致（%d 列、%.4f，对 %d 列、%.4f），请确认采样列数。'
                         % (meta, cw, got, stored_cols, aspect))
    size = write_js(img, dst)
    print('%dx%d，%d KB，长宽比 %.3f，写入 %s' % (img.width, img.height, size // 1024, got, dst))
