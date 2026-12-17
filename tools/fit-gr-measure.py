#!/usr/bin/env python3
"""GR 官方外形图(HOME)测量:输出以轮心/地面为原点、毫米为单位的轮廓数据。"""
import numpy as np
from PIL import Image

PATH = 'reference/fit-real/fit-gr-official-home.gif'
a = np.asarray(Image.open(PATH).convert('L')) < 100
H, W = a.shape

SB = 2530.0          # 轴距 mm(图上标注)
FW, RW = 1485, 1475  # 轮距
HEIGHT = 1540.0      # 全高
TIRE_D = 609.9       # 185/55R16 外径 mm

side_x0, side_x1 = 1919, 5280
front_x0, front_x1 = 0, 1684
top_x0, top_x1 = 5591, 8685

# ---- 侧视 ----
sub = a[:, side_x0:side_x1]
top = np.full(side_x1 - side_x0, -1)
bot = np.full(side_x1 - side_x0, -1)
for c in range(side_x1 - side_x0):
    col = np.flatnonzero(sub[:, c])
    if len(col):
        top[c] = col[0]
        bot[c] = col[-1]
# 地面:底边最长暗行
rows = np.bincount(bot[bot >= 0])
ground_y = int(np.argmax(rows))
axle_px = (2744.5 + 4463.5) / 2 - side_x0  # 相对侧视区
front_axle_px = 2744.5 - side_x0
rear_axle_px = 4463.5 - side_x0
scale = (rear_axle_px - front_axle_px) / SB  # px per mm
ground_mm = 0.0
wheel_r_px = TIRE_D / 2 * scale
print(f'scale={scale:.5f} px/mm  ground_y={ground_y} wheelR_px={wheel_r_px:.1f}')
axle_y = ground_y - wheel_r_px
print(f'axle center y_px={axle_y:.1f}')

def to_mm(px_col, px_y):
    """返回 [z(前轴前方为正), y(地面为0)] 单位 mm"""
    return ((px_col - front_axle_px) / scale, (ground_y - px_y) / scale)

print('--- 侧视轮廓(每25px): z_mm, y_mm ---')
for c in range(0, side_x1 - side_x0, 25):
    if top[c] >= 0:
        z, y = to_mm(c, top[c])
        print(f'z={z:7.1f} y={y:7.1f}   (x={c+side_x0})')

# ---- 正视 ----
fsub = a[:, front_x0:front_x1]
rows_i = np.flatnonzero(fsub.sum(axis=1))
print(f'--- 正视 y 范围 {rows_i[0]}..{rows_i[-1]} ---')
widths = []
for r in range(rows_i[0], rows_i[-1], 20):
    row = np.flatnonzero(fsub[r, :])
    if len(row):
        z_y = (ground_y - r) / scale
        half = (row[-1] - row[0]) / 2 / scale
        cx = (row[-1] + row[0]) / 2
        widths.append((z_y, half))
        print(f'y_mm={z_y:7.1f} half={half:6.1f} centre_px={cx:.0f}')

# ---- 俯视 ----
tsub = a[:, top_x0:top_x1]
print('--- 俯视: 每行宽度 → 沿车长分布 ---')
trows = np.flatnonzero(tsub.sum(axis=1))
tcols = np.flatnonzero(tsub.sum(axis=0))
print(f'top bbox y {trows[0]}..{trows[-1]} x {top_x0+tcols[0]}..{top_x0+tcols[-1]}')
