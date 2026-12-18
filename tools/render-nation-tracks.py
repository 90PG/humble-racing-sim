"""Render extracted nation-tracks loops over live Esri World Imagery tiles for visual validation.

把 src/data/nation-tracks.js 里每条环画在 Esri 卫星瓦片拼图上（z16），肉眼验收两件事：
① 主环形状/位置正确（没有拼错岔道、没漏段）；② 世界坐标与影像像素对齐（这就是运行时的效果）。
产出 .map-cache/nation-tracks/<id>.png。瓦片按 Esri 服务条款在线拉取，只作本地验证。

用法：.map-cache/venv/bin/python tools/render-nation-tracks.py [id ...]
"""
import io
import json
import math
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw
from pyproj import Transformer

ROOT = Path(__file__).resolve().parent.parent
PROJ = {"japan": ("+proj=aeqd +lat_0=36.5 +lon_0=137.5 +R=6378137 +units=m", (137.5, 36.5)),
        "nz": ("+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m", (172.8, -41.5))}
TILE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
Z = 16
TILE = 256


def merc_px(inv, lonlat):
    """世界坐标 → z16 全球像素坐标。"""
    lon, lat = inv.transform(lonlat[0], -lonlat[1])  # 世界 z 南正 → 北正
    n = TILE * (1 << Z)
    px = (lon + 180) / 360 * n
    py = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return px, py


def main():
    only = set(sys.argv[1:])
    text = (ROOT / "src" / "data" / "nation-tracks.js").read_text(encoding="utf-8")
    body = text[text.index("const NATION_TRACKS=") + len("const NATION_TRACKS="):].rstrip().rstrip(";")
    tracks = json.loads(body)
    out_dir = ROOT / ".map-cache" / "nation-tracks"
    out_dir.mkdir(parents=True, exist_ok=True)

    for world, items in tracks.items():
        proj, origin = PROJ[world]
        fwd = Transformer.from_crs(4326, proj, always_xy=True)
        inv = Transformer.from_crs(proj, 4326, always_xy=True)
        for t in items:
            if only and t["id"] not in only:
                continue
            loop = t["loop"]
            pxs = [merc_px(inv, p) for p in loop]
            x0, x1 = min(p[0] for p in pxs), max(p[0] for p in pxs)
            y0, y1 = min(p[1] for p in pxs), max(p[1] for p in pxs)
            pad = 220
            x0, y0, x1, y1 = int(x0 - pad), int(y0 - pad), int(x1 + pad), int(y1 + pad)
            tx0, tx1 = x0 // TILE, x1 // TILE
            ty0, ty1 = y0 // TILE, y1 // TILE
            W, H = (tx1 - tx0 + 1) * TILE, (ty1 - ty0 + 1) * TILE
            canvas = Image.new("RGB", (W, H), (40, 44, 40))
            n_miss = 0
            for tx in range(tx0, tx1 + 1):
                for ty in range(ty0, ty1 + 1):
                    url = TILE_URL.format(z=Z, y=ty, x=tx)
                    try:
                        with urllib.request.urlopen(url, timeout=20) as r:
                            tile = Image.open(io.BytesIO(r.read())).convert("RGB")
                        canvas.paste(tile, ((tx - tx0) * TILE, (ty - ty0) * TILE))
                    except Exception:
                        n_miss += 1
            dr = ImageDraw.Draw(canvas)
            pts = [(px - tx0 * TILE, py - ty0 * TILE) for px, py in pxs]
            pts.append(pts[0])
            dr.line(pts, fill=(255, 40, 40), width=4)
            s_px, s_py = merc_px(inv, t["start"])
            dr.ellipse([s_px - tx0 * TILE - 9, s_py - ty0 * TILE - 9, s_px - tx0 * TILE + 9, s_py - ty0 * TILE + 9],
                       fill=(40, 255, 80), outline=(255, 255, 255), width=2)
            dst = out_dir / f"{t['id']}.png"
            canvas.save(dst)
            print(f"{t['id']}: {dst.name} {canvas.size[0]}x{canvas.size[1]} 瓦片缺失 {n_miss}")


if __name__ == "__main__":
    main()
