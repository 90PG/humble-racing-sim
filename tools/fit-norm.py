#!/usr/bin/env python3
"""按轮距比例 + 目录尺寸归一化提取侧视轮廓。
用法: python3 fit-norm.py <image> <thresh> <axleF> <axleR> <wheelbase> <y0> <y1>
输出以毫米为单位的 z(前轴起,车头为正)/y(地面为0) 轮廓,以及前后悬/车顶原始读数。"""
import sys

import numpy as np
from PIL import Image

path = sys.argv[1]
thresh = int(sys.argv[2])
axleF, axleR, wb = int(sys.argv[3]), int(sys.argv[4]), float(sys.argv[5])
y0, y1 = int(sys.argv[6]), int(sys.argv[7])
x0 = int(sys.argv[8]) if len(sys.argv) > 8 else 0
x1 = int(sys.argv[9]) if len(sys.argv) > 9 else a.shape[1]
a = np.asarray(Image.open(path).convert('L')) < thresh
scale = abs(axleR - axleF) / wb
print(f'scale={scale:.5f} px/mm x∈[{x0},{x1})')

top = {}
bot = {}
for c in range(x0, min(x1, a.shape[1])):
    col = np.flatnonzero(a[y0:y1, c])
    if len(col):
        top[c] = col[0] + y0
        bot[c] = col[-1] + y0
xs = sorted(top)
print('ink x extent:', xs[0], '..', xs[-1])
nose, tail = xs[0], xs[-1]
mid = (axleF + axleR) // 2
ground = int(np.bincount([bot[c] for c in xs]).argmax())
if '--ground' in sys.argv:
    ground = int(sys.argv[sys.argv.index('--ground') + 1])
print(f'nose={nose} tail={tail} ground={ground}')
print(f'front overhang px={axleF-nose} ({(axleF-nose)/scale:.0f}mm) rear px={tail-axleR} ({(tail-axleR)/scale:.0f}mm)')
print('profile (z_car=mm forward of front axle, y=mm above ground):')
for c in range(nose, tail + 1, max(4, int(scale * 25))):
    z = (axleF - c) / scale  # 车头为正
    y = (ground - top[c]) / scale
    b = (ground - bot[c]) / scale
    print(f'{z:7.0f} {y:6.1f} {b:6.1f}')
