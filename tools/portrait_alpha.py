#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""把已经抠好的透明底 PNG 写成 src/portrait-image.js，不再做自动抠图。

用法：
    python tools/portrait_alpha.py <透明底PNG> <portrait-data.js> <输出 js> [最长边=1200] [余量=0.006]

和 tools/portrait_image.py 的区别：
  - portrait_image.py 走「白底原图 + 泛洪抠图」，裁切框由原图算出，必须和点云同图同列数；
  - 本脚本直接用透明通道的最小外接框，再按 portrait-data.js 里的 PORTRAIT_ASPECT
    用透明像素补齐宽高比（只补不裁），所以不会切到人物，也不会把图拉伸。

什么时候用：手里已经有精细抠图（自己抠的，或 AI 抠好的），比自动抠图干净。
需要先生成点云时，用 tools/portrait_points.py 指向同一张透明底 PNG 即可，
脚本检测到透明通道会改用 alpha 当蒙版。
"""
import base64
import io
import re
import sys

from PIL import Image


def read_aspect(path):
    text = open(path, encoding='utf-8').read()
    m = re.search(r'PORTRAIT_ASPECT\s*=\s*([\d.]+)', text)
    if not m:
        raise SystemExit('在 %s 里找不到 PORTRAIT_ASPECT，请先运行 tools/portrait_points.py 生成点云。' % path)
    return float(m.group(1))


def bbox_of(img, thresh=8):
    """透明通道里不透明度大于 thresh 的最小外接框，返回 (左, 上, 右, 下)。"""
    mask = img.getchannel('A').point(lambda v: 255 if v > thresh else 0)
    return mask.getbbox()


def pad_to_aspect(img, aspect):
    """只补透明边，把宽高比（高/宽）调到 aspect，绝不裁掉内容。"""
    w, h = img.size
    target_h = round(w * aspect)
    if target_h >= h:
        canvas = Image.new('RGBA', (w, target_h), (0, 0, 0, 0))
        canvas.alpha_composite(img, (0, (target_h - h) // 2))
        return canvas
    target_w = round(h / aspect)
    canvas = Image.new('RGBA', (target_w, h), (0, 0, 0, 0))
    canvas.alpha_composite(img, ((target_w - w) // 2, 0))
    return canvas


def build(src, aspect, edge, margin):
    im = Image.open(src).convert('RGBA')
    box = bbox_of(im)
    if box is None:
        raise SystemExit('这张图的透明通道是全透明的，检查是不是拿错了文件。')
    # 四周留一点余量，让轮廓自然淡出，而不是在边缘被一刀切断。
    m = max(6, int(margin * max(box[2] - box[0], box[3] - box[1])))
    box = (max(0, box[0] - m), max(0, box[1] - m),
           min(im.width, box[2] + m), min(im.height, box[3] + m))
    out = im.crop(box)
    w, h = out.size
    own = h / w
    k = edge / max(w, h)
    out = out.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    return pad_to_aspect(out, aspect), own


def write_js(img, path):
    buf = io.BytesIO()
    img.save(buf, 'PNG', optimize=True)
    data = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()
    with open(path, 'w', encoding='utf-8') as f:
        f.write("'use strict';\n\n// 由 tools/portrait_alpha.py 生成，请勿手改。\n")
        f.write("const PORTRAIT_IMAGE = '%s';\n" % data)
    return len(buf.getvalue())


if __name__ == '__main__':
    if len(sys.argv) < 4:
        raise SystemExit(__doc__)
    src, meta, dst = sys.argv[1], sys.argv[2], sys.argv[3]
    edge = int(sys.argv[4]) if len(sys.argv) > 4 else 1200
    margin = float(sys.argv[5]) if len(sys.argv) > 5 else 0.006
    aspect = read_aspect(meta)
    img, own = build(src, aspect, edge, margin)
    if abs(own - aspect) / aspect > 0.03:
        print('提示：这张图自身宽高比 %.4f 与点云的 %.4f 相差超过 3%%，'
              '如果不是同一张人物的图，星尘聚拢和清晰图层会对不上。' % (own, aspect))
    size = write_js(img, dst)
    print('%dx%d，%d KB，长宽比 %.5f（点云 %.5f），写入 %s'
          % (img.width, img.height, size // 1024, img.height / img.width, aspect, dst))
