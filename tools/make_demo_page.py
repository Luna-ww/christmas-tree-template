#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""由根目录的 index.html 和 src/settings.js 生成 demo/ 下的预览页。

用法：
    python tools/make_demo_page.py

生成两个文件：
    demo/index.html   共享 ../src 的代码和 ../assets 的底片，数据换成 demo/ 里的
    demo/settings.js  由 src/settings.js 复制而来，只把 portrait 和 photos 打开

为什么单独放一份：根目录保持「空模板」状态（没有人物和照片），谁 clone 下来都不会
误把演示素材当成自己的送出去；demo/ 里的页面则完整展示人物 + 拍立得的效果。
改过根目录的 index.html 或 src/settings.js 之后，重新跑一遍本脚本即可。
"""
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEMO = os.path.join(ROOT, 'demo')

# 根目录 → demo/ 的路径改写。前四个是换成 demo 自己的数据，其余指向上一级。
DATA_SWAP = {
    'src="src/settings.js"': 'src="settings.js"',
    'src="src/photos.js"': 'src="photos.js"',
    'src="src/portrait-data.js"': 'src="portrait-data.js"',
    'src="src/portrait-image.js"': 'src="portrait-image.js"',
}


def make_index():
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    for old, new in DATA_SWAP.items():
        if old not in html:
            raise SystemExit('index.html 里找不到 %s，脚本与页面结构对不上，请手工核对。' % old)
        html = html.replace(old, new)
    html = html.replace('href="player.css"', 'href="../player.css"')
    html = html.replace('href="assets/', 'href="../assets/')
    html = html.replace('data-wide="assets/', 'data-wide="../assets/')
    html = html.replace('data-tall="assets/', 'data-tall="../assets/')
    html = html.replace('src="src/', 'src="../src/')
    html = html.replace('<title>星落成树 · 粒子圣诞树</title>',
                        '<title>星落成树 · 演示预览</title>')
    # 标注来源，方便后来的人知道这份页面是生成的，不要直接改。
    html = html.replace('<head>',
                        '<head>\n  <!-- 由 tools/make_demo_page.py 生成，请勿手改；改根目录的 index.html 后重新生成。 -->',
                        1)
    with open(os.path.join(DEMO, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
    return len(html)


def make_settings():
    text = open(os.path.join(ROOT, 'src', 'settings.js'), encoding='utf-8').read()
    for key in ('portrait', 'photos'):
        new, n = re.subn(r'\b%s:\s*false' % key, '%s: true' % key, text)
        if n != 1:
            raise SystemExit('src/settings.js 里 %s 的开关不是 false，脚本无法自动打开它。' % key)
        text = new
    text = text.replace("'use strict';",
                        "'use strict';\n\n// 由 tools/make_demo_page.py 从 src/settings.js 生成：只把 portrait 和 photos 打开了。",
                        1)
    with open(os.path.join(DEMO, 'settings.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
    return len(text)


if __name__ == '__main__':
    os.makedirs(DEMO, exist_ok=True)
    print('demo/index.html  %d 字节' % make_index())
    print('demo/settings.js %d 字节' % make_settings())
