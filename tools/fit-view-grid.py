#!/usr/bin/env python3
"""三视图取点辅助工具:给参考图叠坐标网格,便于读像素坐标。
用法: python3 fit-view-grid.py <image> <out.png> [x0 y0 x1 y1 [step]]
可选裁剪框,网格按原图坐标系标注。"""
import sys
from PIL import Image, ImageDraw


def main():
    src, out = sys.argv[1], sys.argv[2]
    im = Image.open(src).convert('RGB')
    x0 = y0 = 0
    x1, y1 = im.size
    step = 100
    args = sys.argv[3:]
    if len(args) >= 4:
        x0, y0, x1, y1 = map(int, args[:4])
    if len(args) == 5:
        step = int(args[4])
    crop = im.crop((x0, y0, x1, y1))
    d = ImageDraw.Draw(crop)
    w, h = crop.size
    for gx in range((x0 // step + 1) * step, x1, step):
        px = gx - x0
        d.line([(px, 0), (px, h)], fill=(255, 120, 120), width=1)
        d.text((px + 2, 2), str(gx), fill=(200, 0, 0))
    for gy in range((y0 // step + 1) * step, y1, step):
        py = gy - y0
        d.line([(0, py), (w, py)], fill=(120, 160, 255), width=1)
        d.text((2, py + 2), str(gy), fill=(0, 60, 220))
    # 细网格
    fine = max(10, step // 5)
    for gx in range((x0 // fine + 1) * fine, x1, fine):
        px = gx - x0
        d.line([(px, 0), (px, h)], fill=(255, 210, 210), width=1)
    for gy in range((y0 // fine + 1) * fine, y1, fine):
        py = gy - y0
        d.line([(0, py), (w, py)], fill=(215, 230, 255), width=1)
    if max(crop.size) > 1400:
        crop.thumbnail((1400, 1400))
    crop.save(out)
    print(out, crop.size)


if __name__ == '__main__':
    main()
