#!/usr/bin/env python3
"""通用三视图测量器:给定每个视图的边界与标定,输出毫米单位的轮廓剖面。

用法: python3 fit-views-mm.py <config.json>
config.json 结构:
{
  "image": "path",
  "thresh": 100,
  "side":   {"x0":..,"x1":..,"axleF_px":..,"axleR_px":..,"wheelbase_mm":..,
             "ground_y":..,"ymax":.., "mask": [[x0,x1],...]},
  "front":  {"x0":..,"x1":..,"ground_y":..,"scale":.., "mask": [[x0,x1],...]},
  "top":    {"x0":..,"x1":..,"axleF_px":..,"axleR_px":..,"wheelbase_mm":..,
             "centre_x":.., "zdir": "vertical"|"horizontal", "mask": [[x0,x1],...]}
}
mask 为要排除的标注区(绝对坐标矩形列表)。"""
import json
import sys

import numpy as np
from PIL import Image

cfg = json.load(open(sys.argv[1]))
a = np.asarray(Image.open(cfg['image']).convert('L')) < cfg.get('thresh', 100)


def masked(mask, x, y=0):
    if not mask:
        return False
    for m in mask:
        if m[0] <= x < m[2] and m[1] <= y < m[3]:
            return True
    return False


def runs(mask):
    d = np.diff(np.concatenate([[0], mask.astype(int), [0]]))
    return list(zip(np.flatnonzero(d == 1), np.flatnonzero(d == -1)))


# ---------- 侧视 ----------
s = cfg.get('side')
if s:
    x0, x1 = s['x0'], s['x1']
    scale = (s['axleR_px'] - s['axleF_px']) / s['wheelbase_mm']
    ground = s['ground_y']
    sub = a[:s.get('ymax', a.shape[0]), x0:x1].copy()
    for m in s.get('mask', []):
        sub[:, max(0, m[0] - x0):max(0, m[2] - x0)] = False
        if len(m) == 4:
            sub[max(0, m[1] - 0):max(0, m[3]), max(0, m[0] - x0):max(0, m[2] - x0)] = False
    top = np.full(x1 - x0, -1)
    bot = np.full(x1 - x0, -1)
    for c in range(x1 - x0):
        col = np.flatnonzero(sub[:, c])
        if len(col):
            top[c] = col[0]
            bot[c] = col[-1]
    print(f'== side scale={scale:.5f} px/mm, ground_y={ground}')
    step = s.get('step', 20)
    print('-- silhouette: z_mm(前轴起,车头为正) y_mm bot_mm --')
    for c in range(0, x1 - x0, step):
        if top[c] >= 0:
            z = (c + x0 - s['axleF_px']) / scale
            y = (ground - top[c]) / scale
            b = (ground - bot[c]) / scale if bot[c] >= 0 else -1
            print(f'z={z:7.1f} top={y:6.1f} bot={b:6.1f}')

# ---------- 正视 ----------
f = cfg.get('front')
if f:
    fx0, fx1 = f['x0'], f['x1']
    fsub = a[:, fx0:fx1].copy()
    for m in f.get('mask', []):
        fsub[max(0, m[1]):max(0, m[3]), max(0, m[0] - fx0):max(0, m[2] - fx0)] = False
    fground = f['ground_y']
    fs = f.get('scale', scale)
    print(f'== front scale={fs:.5f}')
    print('-- width profile: y_mm half_mm(left/right incl 镜子) half_body --')
    for r in range(0, a.shape[0], f.get('step', 16)):
        row = np.flatnonzero(fsub[r, :])
        if len(row) > 1:
            y = (fground - r) / fs
            lo, hi = row[0], row[-1]
            # 找车身主体:取与中心最近的连续大段
            rr = runs(fsub[r, :])
            big = [seg for seg in rr if seg[1] - seg[0] > f.get('minrun', 8)]
            body_half = ''
            if big:
                lo2 = min(seg[0] for seg in big)
                hi2 = max(seg[1] for seg in big)
                body_half = f'{(hi2 - lo2) / 2 / fs:6.1f}@{(hi2 + lo2) / 2 / fs + fx0 / fs:5.0f}'
            print(f'y={y:7.1f} outer_half={(hi - lo) / 2 / fs:6.1f} body_half={body_half}')

# ---------- 俯视 ----------
t = cfg.get('top')
if t:
    tx0, tx1 = t['x0'], t['x1']
    ty0 = t.get('y0', 0)
    ty1 = t.get('y1', a.shape[0])
    tsub = a[ty0:ty1, tx0:tx1].copy()
    for m in t.get('mask', []):
        tsub[max(0, m[1]):max(0, m[3]), max(0, m[0] - tx0):max(0, m[2] - tx0)] = False
    ts = t['scale']
    if t.get('zdir', 'horizontal') == 'vertical':
        print('== top view vertical (长边沿 y)')
        for c in range(tx0, tx1, t.get('step', 16)):
            col = np.flatnonzero(tsub[:, c - tx0])
            col = col + ty0
            if len(col) > 1:
                z = (c - t['axleF_px']) / ts
                w = (col[-1] - col[0]) / 2 / ts
                print(f'z={z:7.1f} half={w:6.1f} centre={(col[0]+col[-1])/2/ts:.0f}')
    else:
        print(f'== top scale={ts:.5f}')
        print('-- plan profile: z_mm half_mm --')
        for r in range(t.get('y0', 0), min(a.shape[0], t.get('y1', a.shape[0])), t.get('step', 16)):
            row = np.flatnonzero(tsub[r - ty0, :])
            if len(row) > 1:
                z = (r + t.get('row0', 0) - t['axleF_px']) / ts
                w = (row[-1] - row[0]) / 2 / ts
                print(f'z={z:7.1f} half={w:6.1f} centre={(row[0]+row[-1])/2/ts:.0f}')
