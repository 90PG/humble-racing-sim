"""CR-V RM4 低档（真低模）车身：除车轮外全部车身部件合计 < 50 三角面。

坐标与高档一致：毫米单位，x 横向对称，y 离地高度，z 朝车头；两轴 z = ±1310 mm。
所有车身面（含玻璃、灯组、中网、下包围）均计入低档面数；车轮由游戏轮组按同一轴距/轮距/胎规生成。
"""
from pathlib import Path
import sys


class LowMesh:
    def __init__(self):
        self.xyz = []
        self.ids = {}
        self.groups = {}

    def vid(self, p):
        key = (int(round(p[0] * 20)), int(round(p[1] * 20)), int(round(p[2] * 20)))
        if key not in self.ids:
            self.ids[key] = len(self.xyz)
            self.xyz.append((key[0] / 20.0, key[1] / 20.0, key[2] / 20.0))
        return self.ids[key]

    def tri(self, g, a, b, c, hint):
        u = (b[0] - a[0], b[1] - a[1], b[2] - a[2])
        v = (c[0] - a[0], c[1] - a[1], c[2] - a[2])
        n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        if n[0] ** 2 + n[1] ** 2 + n[2] ** 2 < 1e-4:
            return
        if n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0:
            b, c = c, b
        ia, ib, ic = self.vid(a), self.vid(b), self.vid(c)
        self.groups.setdefault(g, []).extend([ia, ib, ic])

    def quad(self, g, a, b, c, d, hint):
        # Input must be cyclic perimeter order (never coordinate-sort corners, which creates bowties).
        # Choose shorter diagonal: mirror preserves diagonal lengths so left/right pick mirrored diagonals.
        def d2(p, q):
            return (p[0]-q[0])**2 + (p[1]-q[1])**2 + (p[2]-q[2])**2
        if d2(b, d) < d2(a, c):
            self.tri(g, b, c, d, hint)
            self.tri(g, b, d, a, hint)
        else:
            self.tri(g, a, b, c, hint)
            self.tri(g, a, c, d, hint)


    def quad_pair_mirror(self, g, pts_l, hint_l, hint_r):
        # Right side uses exact same-order 3D mirror of left side, identical index split (tri handles winding)
        a = pts_l
        b = [mirror(p) for p in a]
        for p in (a, b):
            self.tri(g, p[0], p[1], p[2], hint_l if p is a else hint_r)
            self.tri(g, p[0], p[2], p[3], hint_l if p is a else hint_r)

def lerp_pt(a, b, t):
    return tuple(a[k] + (b[k] - a[k]) * t for k in range(3))


def mirror(p):
    return (-p[0], p[1], p[2])


def on_plane_quad(bl, br, tl, tr, normal):
    # 返回在平面四边形 bilinear 坐标 (u, v) 处沿法线外推的函数；u 左->右，v 下->上
    def pt(u, v, lift):
        bot = lerp_pt(bl, br, u)
        top = lerp_pt(tl, tr, u)
        p = lerp_pt(bot, top, v)
        return tuple(p[k] + normal[k] * lift for k in range(3))
    return pt


def build_low():
    m = LowMesh()
    # 下部车身四个截面（[BL, TL, TR, BR]），车长精确 4535 mm：z = +2222 至 -2313
    s0_tl, s0_tr = (-855.0, 1045.0, -2265.0), (855.0, 1045.0, -2265.0)
    s2_tl, s2_tr = (-880.0, 1125.0, 1040.0), (880.0, 1125.0, 1040.0)
    # 使 S0_TL、S1_TL、S2_TL 共线，保证侧窗下沿与车身侧板上沿严丝合缝
    t1 = (-1310.0 - s0_tl[2]) / (s2_tl[2] - s0_tl[2])
    s1_tl, s1_tr = lerp_pt(s0_tl, s2_tl, t1), lerp_pt(s0_tr, s2_tr, t1)

    S = [
        [(-790.0, 275.0, -2313.0), s0_tl, s0_tr, (790.0, 275.0, -2313.0)],
        [(-805.0, 250.0, -1310.0), s1_tl, s1_tr, (805.0, 250.0, -1310.0)],
        [(-805.0, 250.0, 1040.0), s2_tl, s2_tr, (805.0, 250.0, 1040.0)],
        [(-805.0, 275.0, 2085.0), (-725.0, 965.0, 2222.0), (725.0, 965.0, 2222.0), (805.0, 275.0, 2085.0)],
    ]
    for i in range(3):
        a, b = S[i], S[i + 1]
        m.quad("paint", a[0], b[0], b[1], a[1], (-1, 0.05, 0))
        m.quad("paint", a[2], b[2], b[3], a[3], (1, 0.05, 0))

    # 机盖、底板和前后围封口
    m.quad("paint", S[2][1], S[3][1], S[3][2], S[2][2], (0, 1, 0.2))
    m.quad("trim", S[0][0], S[3][0], S[3][3], S[0][3], (0, -1, 0))
    m.quad("paint", S[3][0], S[3][3], S[3][2], S[3][1], (0, -0.3, 1))
    m.quad("paint", S[0][0], S[0][1], S[0][2], S[0][3], (0, 0.2, -1))

    # 座舱：后窗下沿落在侧身上沿直线上，避免侧窗底部漏缝
    tb = (-1920.0 - s0_tl[2]) / (s2_tl[2] - s0_tl[2])
    rb_l, rb_r = lerp_pt(s0_tl, s2_tl, tb), lerp_pt(s0_tr, s2_tr, tb)
    fb_l, fb_r = s2_tl, s2_tr
    rr_l, rr_r = (-595.0, 1685.0, -1190.0), (595.0, 1685.0, -1190.0)
    fr_l, fr_r = (-605.0, 1685.0, 170.0), (605.0, 1685.0, 170.0)

    m.quad("roof", rr_l, fr_l, fr_r, rr_r, (0, 1, 0))
    m.quad("glass", fb_l, fb_r, fr_r, fr_l, (0, 0.5, 1))
    m.quad("glass", rb_l, rr_l, rr_r, rb_r, (0, 0.35, -1))
    m.quad("glass", rb_l, fb_l, fr_l, rr_l, (-1, 0.1, 0))
    m.quad("glass", rb_r, rr_r, fr_r, fb_r, (1, 0.1, 0))
    m.quad("paint", s0_tl, s0_tr, rb_r, rb_l, (0, 0.2, -1))

    # 前脸贴面（前保面为平面 z = a*y + b，bilinear 点恒在面内，沿法线外推即可精确分层）
    import math
    def cross(u, v):
        return (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
    def unit(v):
        l = math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2) or 1.0
        return (v[0] / l, v[1] / l, v[2] / l)
    fn = unit(cross(tuple(S[3][3][k] - S[3][0][k] for k in range(3)), tuple(S[3][1][k] - S[3][0][k] for k in range(3))))
    if fn[2] < 0:
        fn = tuple(-x for x in fn)

    pf = on_plane_quad(S[3][0], S[3][3], S[3][1], S[3][2], fn)
    def onf_uv(uv, lift, g):
        pts = [pf(u, v, lift) for u, v in uv]
        assert len(pts) == 4
        m.quad(g, pts[0], pts[1], pts[2], pts[3], fn)

    def onf_mirror_pair(uv_l, lift, g, hint_l, hint_r):
        m.quad_pair_mirror(g, [pf(u, v, lift) for u, v in uv_l], hint_l, hint_r)

    # U 形中网、镀铬横条、左右上挑前灯、前牌照
    onf_uv([(0.19, 0.52), (0.81, 0.52), (0.73, 0.88), (0.27, 0.88)], 6.0, "grille")
    onf_uv([(0.22, 0.75), (0.78, 0.75), (0.78, 0.82), (0.22, 0.82)], 11.0, "chrome")
    onf_mirror_pair([(0.05, 0.54), (0.20, 0.56), (0.21, 0.88), (0.04, 0.94)], 8.0, "head", fn, fn)
    onf_uv([(0.41, 0.14), (0.59, 0.14), (0.59, 0.32), (0.41, 0.32)], 7.0, "grille")

    # 车尾竖向红尾灯（后保平面两侧）
    rn = unit(cross(tuple(S[0][1][k] - S[0][0][k] for k in range(3)), tuple(S[0][3][k] - S[0][0][k] for k in range(3))))
    if rn[2] > 0:
        rn = tuple(-x for x in rn)
    pr = on_plane_quad(S[0][0], S[0][3], S[0][1], S[0][2], rn)
    m.quad_pair_mirror("tail", [pr(0.05, 0.42, 10.0), pr(0.21, 0.42, 10.0), pr(0.20, 0.97, 10.0), pr(0.07, 0.97, 10.0)], (0, 0, -1), (0, 0, -1))

    groups = m.groups
    groups["frame"] = []
    groups["mirror"] = []
    total = sum(len(v) for v in groups.values()) // 3
    assert total < 50, f"low tier body triangles {total} >= 50"
    roofline = [[0.0, 1.125], [0.0, 1.045]]
    sideglass = [[-1.92, 1.075], [1.04, 1.125], [0.17, 1.685], [-1.19, 1.685]]
    print(f"low tier body triangles: {total} (limit < 50), groups:", {g: len(v) // 3 for g, v in groups.items()})
    return [list(p) for p in m.xyz], groups, total


if __name__ == "__main__":
    build_low()
