"""Assemble AP1 inspection plates from render.mjs, with optional real-time video."""

import argparse
import json
import os
import subprocess
from collections import Counter
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from checks import (
    DATA,
    LAMPS,
    REVISIONS,
    ROOT,
    assembled,
    exhaust_drawing,
    exhaust_rims,
    lens,
    outline,
    overlap,
    project,
)

PAPER, PANEL, INK, NOTE = "#f6f8fa", "#e1e5ed", "#172332", "#506276"
ACCENTS = ("#854a28", "#135944")
NAMES = ("更新前", "更新后")
AA = Image.Resampling.LANCZOS


@lru_cache
def font(size):
    return ImageFont.truetype(
        os.environ.get("AP1_FONT", "/System/Library/Fonts/Hiragino Sans GB.ttc"), size
    )


def label(image, x, y, content, size=20, color=INK, anchor="la"):
    ImageDraw.Draw(image).text((x, y), content, font=font(size), fill=color, anchor=anchor)


def sheet(width, height, title, caption):
    page = Image.new("RGB", (width, height), PAPER)
    label(page, 28, 17, "S2000 AP1    /    " + title, 30)
    label(page, width - 28, 27, caption, 18, NOTE, "ra")
    return page


def place(page, im, x, y, w, h, background=PANEL):
    if background:
        page.paste(background, (x, y, x + w, y + h))
    im = im.convert("RGBA")
    im = im.resize((w, h), AA)
    page.paste(im, (x, y), im)


def overlay(drawing, model, amount=0.52):
    paper = Image.new("RGBA", drawing.size, "white")
    paper.alpha_composite(drawing.convert("RGBA"))
    fg = model.convert("RGBA")
    assert fg.size == (paper.width * 2, paper.height * 2)
    fg.putalpha(fg.getchannel("A").point(lambda v: v * amount))
    return Image.alpha_composite(paper.resize(fg.size, AA), fg)


def car_views(frames, dest):
    page = sheet(1480, 848, "车身与灯位", "前斜 45°    /    后斜 137°     ·     相同材质、机位与光照")
    for i, version in enumerate(REVISIONS):
        x = 28 + i * 720
        label(
            page,
            x,
            73,
            f"{NAMES[i]}    ·    {sum(map(len, assembled(frames, version).values()))} 面",
            23,
            ACCENTS[i],
        )
        for j, pose in enumerate(["front3", "rear3"]):
            im = Image.open(frames / f"{version}-{pose}.png")
            place(page, im, x, 117 + j * 358, 704, 344)
    page.save(dest / "model-comparison.png")
    page = sheet(1480, 1245, "三种车顶状态", "可见三角面    ·    不计车轮与驾驶员")
    counts = json.loads((frames / "roofs.json").read_text())
    for i, (name, pose) in enumerate(
        [("开篷", "open"), ("软顶合篷", "cloth"), ("可拆硬顶 DHT", "dht")]
    ):
        y = 74 + i * 383
        label(page, 28, y, f"{name}    ·    {counts[pose]} 面", 22)
        for j, side in enumerate(["front", "back"]):
            im = Image.open(frames / f"after-{pose}-{side}.png")
            place(page, im, 28 + j * 720, y + 43, 704, 331)
    page.save(dest / "model-roofs.png")


def family(frames, dest):
    counts = json.loads((frames / "roofs.json").read_text())
    page = sheet(
        1944, 1000, "与 MX-5 NC 系列对照", "同角度    ·    同比例    ·    可见三角面不计车轮与驾驶员"
    )
    labels = [("", "S2000 AP1"), ("nc1-", "MX-5 NC1"), ("nc2-", "MX-5 NC2"), ("nc-", "MX-5 NC3")]
    for i, (prefix, title) in enumerate(labels):
        x = 28 + 475 * i
        label(page, x, 82, title, 25, ACCENTS[1] if not i else INK)
        for j, (state, caption, angle) in enumerate(
            [("open", "开篷", "front"), ("cloth", "软顶合篷", "back"), ("dht", "可拆硬顶", "back")]
        ):
            key = prefix + state
            im = Image.open(frames / f"after-{key}-{angle}.png")
            y = 135 + j * 287
            place(page, im, x, y, 462, 217)
            label(
                page,
                x + 2,
                y + 229,
                f"{caption}     ·     {counts[key]} 面",
                21,
                ACCENTS[1] if not i else NOTE,
            )
    page.save(dest / "model-nc.png")


def drawings(frames, dest):
    page = sheet(1422, 932, "开篷四视图", "线稿与游戏网格叠合    ·    各图等比投影")
    for i, version in enumerate(REVISIONS):
        x = 28 + i * 691
        label(page, x, 72, NAMES[i], 23, ACCENTS[i])
        page.paste("white", (x, 114, x + 675, 904))
        for view, dx, y in [("side", 0, 121), ("top", 0, 347), ("front", 6, 671), ("rear", 344, 671)]:
            bg = Image.open(ROOT / f"{view}.png")
            im = overlay(bg, Image.open(frames / f"{version}-{view}.png"))
            place(page, im, x + dx, y, *bg.size)
    page.save(dest / "model-overlay.png")


def photographs(frames, dest):
    page = sheet(
        1352, 1236, "实车照片复核", "CarSensor    ·    1999 年日规    ·    轮辋、轮心与接地点标定透视"
    )
    detail = sheet(
        1352, 958, "灯罩外轮廓", "实线为游戏灯面投影    ·    百分比为近侧灯面与照片描边的面积交并比"
    )
    for j, (end, key) in enumerate(LAMPS.items()):
        x = 28 + j * 656
        photo = Image.open(ROOT / f"photos/{end}-three-quarter.jpg").convert("RGB")
        crop = [(60, 237, 220, 333), (416, 203, 576, 299)][j]
        label(page, x, 73, ("车头", "车尾")[j] + "    /    原图", 21)
        region = (0, 73, 640, 405)
        page.paste(photo.crop(region), (x, 113))
        for i, version in enumerate(REVISIONS):
            model = Image.open(frames / f"{version}-{end[0]}.png")
            im = overlay(photo, model, 0.50).resize(photo.size, AA)
            y = 458 + i * 380
            label(page, x, y, NAMES[i] + "    ·    叠图", 21, ACCENTS[i])
            page.paste(im.crop(region), (x, y + 38))
            tris = lens(assembled(frames, version), key)
            roi = photo.crop(crop).resize((1280, 768), AA)
            for a, b in outline(tris):
                xy = project(DATA["camera"][end], [a, b]) - crop[:2]
                ImageDraw.Draw(roi).line(
                    (xy * 8).ravel().tolist(), fill=("#ffad34", "#29e7f1")[i], width=6
                )
            y = 71 + i * 438
            label(
                detail,
                x,
                y,
                f"{NAMES[i]}    /    {('头灯', '尾灯')[j]}     {100 * overlap(end, tris):.1f} %",
                21,
                ACCENTS[i],
            )
            # Same crop, no independent alignment of either revision.
            place(detail, roi, x, y + 36, 640, 384)
    page.save(dest / "model-photos.png")
    detail.save(dest / "model-lamps.png")


def lighting(frames, dest):
    page = sheet(1480, 1234, "翼子板与灯角", "上下分别为红色车漆和侧光下的银色车漆")
    for i, version in enumerate(REVISIONS):
        x = 28 + i * 720
        label(page, x, 72, NAMES[i], 23, ACCENTS[i])
        for k, (view, crop) in enumerate(
            [
                ("front3", (309, 391, 1013, 656)),
                ("rear3", (708, 365, 1412, 630)),
                ("sweep45-2", (329, 391, 1033, 656)),
                ("sweep137-0", (688, 374, 1392, 639)),
            ]
        ):
            im = Image.open(frames / f"{version}-{view}.png").crop(crop)
            place(page, im, x, 115 + 277 * k, *im.size)
    page.save(dest / "model-light.png")


def folding(frames, dest):
    page = sheet(1348, 1030, "电动软顶", "Honda 日本型录    ·    1999 年    /    第 24 页")
    seq = Image.open(ROOT / "photos/1999-jp-roof.png").crop((2, 110, 805, 231))
    place(page, seq, 28, 82, 1292, 195)
    for i, (step, desc) in enumerate([(0, "合篷"), (13, "前横梁翻起"), (17, "向后收拢")]):
        x = 28 + i * 435
        label(page, x, 294, f"{step / 4:.2f} s    /    " + desc, 21)
        im = Image.open(frames / f"after-step{step}.png").crop((0, 56, 966, 524))
        place(page, im, x, 335, 422, 204)
        view = Image.open(frames / f"after-step{step}-rear.png").crop((46, 123, 1172, 720))
        place(page, view, x, 550, 422, 224)
    bg = Image.open(ROOT / "source-ap1-2000.gif").crop((0, 0, 455, 195))
    im = overlay(bg, Image.open(frames / "after-cloth-side.png"))
    place(page, im, 28, 792, 490, 210)
    label(page, 551, 814, "闭合侧视    /    前期尺寸图", 23)
    label(page, 551, 871, "轴距 2400 mm，合篷车高 1285 mm。", 20, NOTE)
    label(page, 551, 910, "两侧车窗先下降，0.5 秒后篷架开始转动，6 秒收起。", 20, NOTE)
    label(page, 551, 949, "以型录三个姿态校正翻折方向，中间姿态为运动近似。", 20, NOTE)
    page.save(dest / "model-folding.png")


def exhaust(frames, dest, prior):
    page = sheet(1344, 1148, "后杠与双出排气", "同机位与光照    ·    正后与后斜 126°")
    for i, source in enumerate((prior, frames)):
        x = 28 + i * 652
        label(page, x, 76, NAMES[i], 23, ACCENTS[i])
        for row, key in enumerate(("rear", "side")):
            im = Image.open(source / f"after-exhaust-{key}.png")
            place(page, im, x, 114 + row * 328, 636, 318)

    # Use a single uniform scale for each crop. Both projected outlines
    # come from the rendered car. The tips are not camera fit landmarks.
    rims = list(exhaust_rims(assembled(frames, "after")))
    for i, (title, image, crop, projection) in enumerate((
        ("正后线稿", ROOT / "rear.png", (48, 105, 260, 201), exhaust_drawing),
        ("1999 年日规实车", ROOT / "photos/rear-three-quarter.jpg", (424, 258, 636, 354),
         lambda p: project(DATA["camera"]["rear"], p)),
    )):
        x = 28 + i * 652
        label(page, x, 777, title, 21)
        background = Image.new("RGB", (212, 96), "white")
        view = Image.open(image).convert("RGBA").crop(crop)
        background.paste(view, mask=view.getchannel("A"))
        region = background.resize((1272, 576), AA)
        for rim in rims:
            points = (projection(rim) - crop[:2]) * 6
            points = list(map(tuple, points))
            ImageDraw.Draw(region).line(points + points[:1], fill=("#00748D", "#5BFFED")[i], width=4)
        place(page, region, x, 812, 636, 288)
    label(page, 28, 1113, "下排蓝绿色轮廓为游戏管口的投影。实车照片沿用轮心和车身测点标定的机位。", 18, NOTE)
    page.save(dest / "model-exhaust.png")


def cloth_corner(frames, dest, prior):
    count = json.loads((frames / "roofs.json").read_text())["cloth"]
    page = sheet(1344, 1140, "软顶后侧与后窗", f"同机位与光照    ·    当前合篷 {count} 面")
    for i, source in enumerate((prior, frames)):
        x = 28 + i * 652
        label(page, x, 76, NAMES[i], 23, ACCENTS[i])
        for row, key in enumerate(("corner", "facets", "wire")):
            im = Image.open(source / f"after-cloth-{key}.png")
            place(page, im, x, 115 + row * 328, 636, 318)
    label(page, 28, 1104, "上排为游戏原色，中排用灰色检查折面，下排为同一位置的三角网格。", 18, NOTE)
    page.save(dest / "model-cloth-corner.png")


def window(frames, dest, prior):
    page = sheet(1344, 1104, "DHT 后窗与后立柱", "同一机位与光照    ·    游戏装配网格")
    for i, source in enumerate((prior, frames)):
        x = 28 + i * 652
        label(page, x, 77, ("修改前", "修改后")[i], 23, ACCENTS[i])
        for yaw, y, h in [(78, 116, 330), (126, 456, 306), (115, 772, 307)]:
            im = Image.open(source / f"after-dht-corner{yaw}.png")
            im = im.crop((0, 0, 1490, round(1490 * h / 636)))
            place(page, im, x, y, 636, h)
    page.save(dest / "model-dht-corner.png")


def hardtop(frames, dest):
    page = sheet(1352, 1392, "DHT 后窗与后立柱", "HMR 实车照片    ·    青线为游戏后窗外缘及底部密封条")
    for i, (key, x0, y0) in enumerate([("3395", 338, 82), ("1579", 124, 6)]):
        x = 28 + i * 656
        width, height = DATA["roofPhotos"][key][:2]
        photo = Image.open(ROOT / f"photos/dht-{key}.jpg").convert("RGB")
        assert photo.width * height == photo.height * width
        bg = photo.resize((width * 2, height * 2), AA)
        box = (x0 * 2, y0 * 2, (x0 + 360) * 2, (y0 + 216) * 2)
        label(page, x, 76, ["实车    /    右后方", "实车    /    左后方"][i], 22)
        place(page, bg.crop(box), x, 118, 640, 384)
        # The border and the glass are separate game materials. Edges
        # shared by adjacent triangles lie inside the combined surface.
        tris = json.loads((frames / f"dht-{key}-outline.json").read_text())
        edges = Counter()
        for a, b, c in zip(tris[::3], tris[1::3], tris[2::3]):
            for p, q in [(a, b), (b, c), (c, a)]:
                edges[tuple(sorted([tuple(p), tuple(q)]))] += 1
        draw = ImageDraw.Draw(bg)
        for (a, b), count in edges.items():
            if count == 1 and min(a[2], b[2]) >= 0:
                draw.line((a[0] * 2, a[1] * 2, b[0] * 2, b[1] * 2), fill="#0c5969", width=5)
                draw.line((a[0] * 2, a[1] * 2, b[0] * 2, b[1] * 2), fill="#4bf7fa", width=3)
        label(page, x, 514, "实车与游戏网格叠图", 21, ACCENTS[1])
        place(page, bg.crop(box), x, 548, 640, 384)
        label(page, x, 946, "同机位游戏渲染", 21)
        game = Image.open(frames / f"dht-{key}.png")
        place(page, game.crop(box), x, 981, 640, 384)
    page.save(dest / "model-dht-photos.png")


def movie(frames, dest):
    # These are full game renders at fixed time steps, including the driver.
    # Use a separate opaque background for players without alpha support.
    page = Image.new("RGB", (1280, 720), PANEL)
    shade = Image.new("L", page.size)
    shadow = ImageDraw.Draw(shade)
    shadow.polygon([(141, 510), (222, 474), (935, 485), (1175, 526), (1055, 572), (268, 558)], fill=48)
    shadow.ellipse((215, 516, 460, 558), fill=80)
    shadow.ellipse((818, 539, 1067, 583), fill=80)
    page.paste("#172331", mask=shade.filter(ImageFilter.GaussianBlur(14)))
    label(page, 47, 35, "S2000 AP1    /    电动软顶", 32)
    label(page, 47, 651, "1999    Honda S2000     ·     游戏内车顶动画", 18, NOTE)
    label(page, 1233, 651, "24 fps     /     1×", 18, NOTE, "ra")
    cmd = [
        "ffmpeg",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        "1280x720",
        "-r",
        "24",
        "-i",
        "-",
        "-c:v",
        "libx264",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        str(dest / "model-folding.mp4"),
    ]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as enc:
        for n in range(289):
            img = page.copy()
            im = Image.open(frames / f"after-frame{n:03d}.png").convert("RGBA")
            assert im.size == (1280, 628)
            img.paste(im, (0, 0), im)
            action = "开篷" if n <= 144 else "合篷"
            t = n if n <= 144 else n - 144
            label(img, 1233, 42, f"{action}     {t / 24:.1f} s    /    6.0 s", 23, INK, "ra")
            dr = ImageDraw.Draw(img)
            dr.line((48, 628, 1232, 628), fill="#c4cdd9", width=4)
            dr.line((48, 628, 48 + 1184 * t / 144, 628), fill="#af392e", width=4)
            enc.stdin.write(img.tobytes())
        enc.stdin.close()
        if enc.wait() != 0:
            raise RuntimeError("Video encoding failed")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("frames", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--motion", action="store_true")
    p.add_argument("--prior-exhaust", type=Path, help="Matching rear views before adding the exhausts")
    p.add_argument("--prior-cloth", type=Path, help="Matching soft-top close-ups before remeshing")
    p.add_argument("--prior-dht", type=Path, help="Same three views of the first DHT prototype")
    args = p.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    for render in (car_views, family, drawings, photographs, lighting, folding, hardtop):
        render(args.frames, args.output)
    if args.prior_exhaust:
        exhaust(args.frames, args.output, args.prior_exhaust)
    if args.prior_cloth:
        cloth_corner(args.frames, args.output, args.prior_cloth)
    if args.prior_dht:
        window(args.frames, args.output, args.prior_dht)
    if args.motion:
        movie(args.frames, args.output)
