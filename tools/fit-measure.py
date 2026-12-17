#!/usr/bin/env python3
"""三视图测量:侧视轮廓 + 轮心定位 + 正视宽度剖面。
用法: python3 fit-measure.py <image> <sideX0> <sideX1> <frontX0> <frontX1> [--ymax Y] [--thresh N]
侧视/正视区域按原图坐标给出;--ymax 限制分析高度(避开尺寸标注线)。"""
import sys
import numpy as np
from PIL import Image


def runs(mask):
    """一维布尔数组中的连续段 [(start,end_exclusive),...]"""
    d = np.diff(np.concatenate([[0], mask.astype(int), [0]]))
    return list(zip(np.flatnonzero(d == 1), np.flatnonzero(d == -1)))


def main():
    args = sys.argv[1:]
    path = args[0]
    sx0, sx1, fx0, fx1 = map(int, args[1:5])
    ymax = 10**9
    if '--ymax' in args:
        ymax = int(args[args.index('--ymax') + 1])
    thresh = 128
    if '--thresh' in args:
        thresh = int(args[args.index('--thresh') + 1])
    a = np.asarray(Image.open(path).convert('L')) < thresh

    # ---------- 侧视 ----------
    side = a[:ymax, sx0:sx1]
    h, w = side.shape
    top = np.full(w, -1)
    bot = np.full(w, -1)
    for c in range(w):
        col = np.flatnonzero(side[:, c])
        if len(col):
            top[c] = col[0]
            bot[c] = col[-1]
    xs = np.flatnonzero(top >= 0)
    # 地面:底部像素众数(排除孤立的标注)
    vals, counts = np.unique(bot[bot >= 0], return_counts=True)
    ground = int(vals[np.argmax(counts)])
    # 轮胎侧壁:地面上方 6..40px 的暗段,每个轮胎贡献左右两段
    bands = np.zeros(w, bool)
    for dy in range(6, 40):
        bands |= a[ground - dy, sx0:sx0 + w]
    wheels = []
    for s, e in runs(bands):
        if 8 < e - s < 300:
            wheels.append(((s + e) / 2 + sx0, (e - s) / 2))
    # 合并近邻段(同一轮胎的左右侧壁)
    merged = []
    for cx, r in wheels:
        if merged and cx - merged[-1][0] < 400:
            pcx, pr = merged[-1]
            merged[-1] = ((pcx * pr + cx * r) / (pr + r), (pr + r) / 2)
        else:
            merged.append((cx, r))
    wheels = merged
    print(f'== side view x∈[{sx0},{sx1}) ymax={ymax}')
    print(f'ink columns {xs[0]+sx0}..{xs[-1]+sx0}, ground y={ground}')
    print(f'tyre bands: ' + ', '.join(f'cx={cx:.0f} halfw={r:.0f}' for cx, r in wheels))
    if len(wheels) >= 2:
        wb = wheels[-1][0] - wheels[0][0]
        print(f'pixel wheelbase = {wb:.1f}')
    valid = np.flatnonzero(top >= 0)
    peak = valid[np.argmin(top[valid])]
    print('roof peak:', int(peak + sx0), int(top.min()))
    print('-- silhouette every 25px (x, top, bot) --')
    for c in range(0, w, 25):
        if top[c] >= 0:
            print(f'{c+sx0:5d} {top[c]:5d} {bot[c]:5d}')

    # ---------- 正视 ----------
    if fx1 > fx0:
        front = a[:ymax, fx0:fx1]
        fh, fw = front.shape
        print(f'== front view x∈[{fx0},{fx1})')
        left = np.full(fh, -1)
        right = np.full(fh, -1)
        for r in range(fh):
            row = np.flatnonzero(front[r, :])
            if len(row):
                left[r] = row[0]
                right[r] = row[-1]
        ys = np.flatnonzero(left >= 0)
        print(f'ink rows {ys[0]}..{ys[-1]}')
        print('-- width profile every 20px (y, left, right, half) --')
        for r in range(0, fh, 20):
            if left[r] >= 0:
                print(f'{r:5d} {r-ys[0]:5d} {left[r]+fx0:5d} {right[r]+fx0:5d} {(right[r]-left[r])/2:.0f}')


if __name__ == '__main__':
    main()
