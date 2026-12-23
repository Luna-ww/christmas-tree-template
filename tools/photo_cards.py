# -*- coding: utf-8 -*-
"""把照片压成拍立得数据，写成 src/photos.js。

用法: python tools/photo_cards.py <照片目录> <输出.js> [最长边=1280]
读取目录下全部 .jpg。文件名形如 姓名_序号_日期地点.jpg 或 日期地点.jpg，
日期和地点会写进卡片，在网页上显示。照片按日期从早到晚排列。
"""
import base64
import glob
import io
import os
import re
import sys

from PIL import Image, ImageOps

PREFIX = re.compile(r'^.+?_\d{2}_')
DATE = re.compile(r'^(\d{4})[.\-/年](\d{1,2})[.\-/月](\d{1,2})日?\s*(.*)$')


def encode(path, edge):
    im = ImageOps.exif_transpose(Image.open(path)).convert('RGB')
    im.thumbnail((edge, edge), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=86, optimize=True)
    return buf.getvalue(), im.size


def title_of(path):
    stem = os.path.basename(path)
    return PREFIX.sub('', stem[:stem.rindex('.')])


def parse(title):
    m = DATE.match(title)
    if not m:
        return None, '', ''
    y, mo, d, where = m.groups()
    return (int(y), int(mo), int(d)), '%d年%d月%d日' % (int(y), int(mo), int(d)), where.strip()


def collect(folder):
    items = []
    for path in sorted(glob.glob(os.path.join(folder, '*.jpg'))):
        title = title_of(path)
        key, when, where = parse(title)
        # 没有日期的照片排在最后，其余按日期从早到晚。
        items.append((key is None, key or (0, 0, 0), title, path, when, where))
    return sorted(items, key=lambda it: (it[0], it[1], it[2]))


def write_js(folder, out, edge):
    items = collect(folder)
    if not items:
        sys.exit('没有找到 .jpg 照片')
    lines = ["'use strict';", '',
             '// 由 tools/photo_cards.py 生成，请勿手改。',
             'const PHOTO_CARDS = [']
    for _, _, title, path, when, where in items:
        data, size = encode(path, edge)
        print('%-12s %-10s %4dx%-4d %5.0f KB  %s' % (when or '-', where or '-', size[0], size[1],
                                                     len(data) / 1024, title))
        lines.append("  {name: '%s', when: '%s', where: '%s', src: 'data:image/jpeg;base64,%s'}," % (
            title.replace("'", "\\'"), when, where, base64.b64encode(data).decode()))
    lines.append('];')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    print('%d 张 -> %s (%.1f MB)' % (len(items), out, os.path.getsize(out) / 1048576))


if __name__ == '__main__':
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    write_js(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1280)
