"""Build the front-lamp boundary check sheet from the local source files."""
from pathlib import Path

import fitz
from PIL import Image, ImageDraw, ImageFont, ImageOps

root = Path(__file__).resolve().parents[1]
font_path = Path('/System/Library/Fonts/Supplemental/Arial Unicode.ttf')


def font(size):
    return ImageFont.truetype(str(font_path), size)


def find_path(page, bounds):
    drawings = page.get_drawings()
    return min(drawings, key=lambda d: sum(abs(a-b) for a, b in zip(
        (d['rect'].x0, d['rect'].y0, d['rect'].x1, d['rect'].y1), bounds)))


def draw_path(draw, path, color, crop, scale, width):
    left, top = crop

    def xy(point):
        return ((point.x-185)*12-left)*scale, ((point.y-574)*12-top)*scale

    for item in path['items']:
        if item[0] == 'c':
            a, b, c, end = item[1:]
            points = []
            for i in range(61):
                t = i/60
                u = 1-t
                p = fitz.Point(
                    u**3*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t**3*end.x,
                    u**3*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t**3*end.y)
                points.append(xy(p))
            draw.line(points, fill=color, width=width, joint='curve')
        elif item[0] == 'l':
            draw.line([xy(item[1]), xy(item[2])], fill=color, width=width)


def card(board, x, title, subtitle, image):
    y, w, h = 100, 540, 360
    d = ImageDraw.Draw(board)
    d.rounded_rectangle((x, y, x+w, y+h), radius=14, fill='#ffffff', outline='#c6d3df', width=2)
    d.text((x+20, y+15), title, font=font(25), fill='#17334f')
    d.text((x+20, y+49), subtitle, font=font(17), fill='#526d86')
    box = (x+16, y+82, x+w-16, y+h-16)
    fitted = ImageOps.contain(image, (box[2]-box[0], box[3]-box[1]), Image.Resampling.LANCZOS)
    px = box[0]+(box[2]-box[0]-fitted.width)//2
    py = box[1]+(box[3]-box[1]-fitted.height)//2
    board.paste(fitted, (px, py))


board = Image.new('RGB', (1800, 650), '#f1f5f8')
d = ImageDraw.Draw(board)
d.rectangle((0, 0, 1800, 78), fill='#132841')
d.text((42, 17), 'VA 前灯｜外灯罩边界复核', font=font(32), fill='#ffffff')
d.text((1755, 25), '2014 日本版 WRX STI Type S', font=font(20), fill='#d6e3ef', anchor='ra')

# Photo crop includes the clear cover, the projector, and the inner LED elements.
photo = Image.open(root/'photos/launch-front.jpeg').convert('RGB').crop((500, 145, 685, 260))
card(board, 40, '蓝色实车 / 浅色灯罩', '灯罩覆盖投影器与 LED 组件', photo)

# Front-view source crop. Blue marks the enclosing clear-lens contour. Orange
# marks an internal lamp outline used only to locate the components.
page = fitz.open(root/'docs/201408_wrx_sti.pdf')[-2]
outer = find_path(page, (245.97, 602.31, 257.04, 607.69))
inner = find_path(page, (249.68, 603.12, 256.18, 607.39))
crop = (675, 330, 875, 420)
scale = 2.44
line_art = Image.open(root/'front.png').convert('RGB').crop(crop).resize(
    (round((crop[2]-crop[0])*scale), round((crop[3]-crop[1])*scale)), Image.Resampling.LANCZOS)
ld = ImageDraw.Draw(line_art)
draw_path(ld, inner, '#d4773d', crop[:2], scale, 5)
draw_path(ld, outer, '#1476c8', crop[:2], scale, 6)
card(board, 630, '正视线稿 / 外圈蓝、内部橙', '蓝线勾灯罩外缘，橙线标出内部组件', line_art)

# Use the assembled game projection so this panel matches runtime geometry.
front = Image.open(root/'checks/model-front.png').convert('RGB').crop((220, 290, 890, 560))
card(board, 1220, '游戏模型 / 单色纯白灯面', '上沿已移到灯罩外圈', front)

d.rectangle((40, 480, 1760, 610), fill='#e4edf4')
d.text((62, 500), '核对结果', font=font(21), fill='#17334f')
d.text((62, 538), '蓝色线沿灯罩最外闭合边界，包住内部投影器和 LED。橙色线标出内部组件位置。',
       font=font(22), fill='#274660')
d.text((62, 574), '模型前灯保持连续纯白面；尾灯保持纯红面，并沿后翼子板转角接到车侧。',
       font=font(22), fill='#274660')
d.text((1755, 627), '线稿：2014 Type S 原厂手册  /  实车：日本发布照片',
       font=font(15), fill='#60778d', anchor='ra')

board.save(root/'checks/lamp-boundary-review.png')
