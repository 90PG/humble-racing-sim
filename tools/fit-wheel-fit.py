#!/usr/bin/env python3
"""在给定邻域内拟合圆(轮胎外缘/轮辋内缘)。
用法: python3 fit-wheel-fit.py <image> <cx> <cy> <rmin> <rmax> [halfbox]"""
import sys
import numpy as np
from PIL import Image


def fit_circle(a, cx, cy, rmin, rmax, halfbox=260):
    h, w = a.shape
    x0, x1 = max(0, cx - halfbox), min(w, cx + halfbox)
    y0, y1 = max(0, cy - halfbox), min(h, cy + halfbox)
    sub = a[y0:y1, x0:x1]
    ys, xs = np.nonzero(sub)
    ys = ys + y0
    xs = xs + x0
    best = None
    for ccx in range(cx - 12, cx + 13, 2):
        for ccy in range(cy - 12, cy + 13, 2):
            r = np.hypot(xs - ccx, ys - ccy)
            m = (r > rmin) & (r < rmax)
            if m.sum() < 50:
                continue
            band = r[m]
            # 半径直方图峰值 → 圆弧本身的半径;再取峰值带的径向散布打分
            hist, edges = np.histogram(band, bins=np.arange(rmin, rmax + 1, 2))
            k = int(np.argmax(hist))
            r0 = (edges[k] + edges[k + 1]) / 2
            near = band[np.abs(band - r0) < 4]
            score = near.std() / np.sqrt(len(near))
            if best is None or score < best[0]:
                best = (score, ccx, ccy, r0, m.sum())
    return best


def main():
    path = sys.argv[1]
    cx, cy, rmin, rmax = map(int, sys.argv[2:6])
    halfbox = int(sys.argv[6]) if len(sys.argv) > 6 else 260
    a = np.asarray(Image.open(path).convert('L')) < 128
    score, ccx, ccy, r, n = fit_circle(a, cx, cy, rmin, rmax, halfbox)
    print(f'center=({ccx},{ccy}) r={r:.1f} std={score:.2f} pts={n}')


if __name__ == '__main__':
    main()
