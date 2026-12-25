"""2012 Honda CR-V 24G 4WD (DBA-RM4, pre-facelift JDM) — Blender Python model script.

Run through workspace wrapper on macOS:
  python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 \
      -P reference/blueprints/Honda-CR-V-RM4/docs/model.py -- <output_dir>

Coordinates in source points are millimetres in game convention: x lateral (symmetric shell),
y up above ground, z forward toward front bumper. Game convention uses axles at z = ±1310 mm.
The editable Blender scene uses metres with (X, Y, Z) = (x/1000, -z/1000, y/1000) so +Z is up.
Pure geometry can also be pre-checked without Blender: python3 model.py -- /tmp/crv-out
"""
import json
import math
from pathlib import Path
import sys
if str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
import sys
from collections import defaultdict

try:
    import bpy
    import bmesh
    from mathutils import Vector
except ImportError:
    bpy = None

OVERLAY = {"grille", "accent", "chrome", "head", "tail", "fog"}
SHELL = {"paint", "frame", "roof", "glass", "trim", "housing", "mirror"}

# ---------------------------------------------------------------------------
# Basic vector & polygon helpers (pure Python)
# ---------------------------------------------------------------------------
def mirror(p):
    return (-p[0], p[1], p[2])

def vadd(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])

def vsub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])

def vscale(a, s):
    return (a[0] * s, a[1] * s, a[2] * s)

def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

def cross3(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])

def norm(a):
    l = math.sqrt(dot(a, a)) or 1.0
    return (a[0] / l, a[1] / l, a[2] / l)

def newell(pts):
    nx = ny = nz = 0.0
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        nx += (a[1] - b[1]) * (a[2] + b[2])
        ny += (a[2] - b[2]) * (a[0] + b[0])
        nz += (a[0] - b[0]) * (a[1] + b[1])
    return (nx, ny, nz)

def ear_clip(pts3):
    n = norm(newell(pts3))
    ax = max(range(3), key=lambda i: abs(n[i]))
    if ax == 0:
        proj = [(p[1], p[2]) for p in pts3]
    elif ax == 1:
        proj = [(p[0], p[2]) for p in pts3]
    else:
        proj = [(p[0], p[1]) for p in pts3]
    area2 = sum(proj[i][0] * proj[(i + 1) % len(proj)][1] - proj[(i + 1) % len(proj)][0] * proj[i][1] for i in range(len(proj)))
    ccw = area2 > 0
    def cross2(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    idx = list(range(len(pts3)))
    out = []
    guard = 0
    while len(idx) > 3 and guard < 5000:
        guard += 1
        clipped = False
        best_k, best_cost = None, None
        for k in range(len(idx)):
            i0, i1, i2 = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = proj[i0], proj[i1], proj[i2]
            cr = cross2(a, b, c)
            if (ccw and cr <= 1e-7) or (not ccw and cr >= -1e-7):
                continue
            ok = True
            for j in idx:
                if j in (i0, i1, i2):
                    continue
                p = proj[j]
                c1, c2, c3 = cross2(a, b, p), cross2(b, c, p), cross2(c, a, p)
                if (ccw and c1 >= -1e-7 and c2 >= -1e-7 and c3 >= -1e-7) or (not ccw and c1 <= 1e-7 and c2 <= 1e-7 and c3 <= 1e-7):
                    ok = False
                    break
            if ok:
                e1 = (a[0]-b[0])**2 + (a[1]-b[1])**2
                e2 = (b[0]-c[0])**2 + (b[1]-c[1])**2
                e3 = (c[0]-a[0])**2 + (c[1]-a[1])**2
                cost = max(e1, e2, e3) * 1000.0 + (e1 + e2 + e3)
                if best_cost is None or cost < best_cost:
                    best_cost, best_k = cost, (k, i0, i1, i2)
        if best_k is not None:
            k, i0, i1, i2 = best_k
            out.append((pts3[i0], pts3[i1], pts3[i2]))
            idx.pop(k)
            clipped = True
        if not clipped:
            raise RuntimeError("ear_clip stuck")
    if len(idx) == 3:
        out.append(tuple(pts3[i] for i in idx))
    return out

def on_segment_strict(p, a, b, tol=0.1):
    ab = vsub(b, a)
    l2 = dot(ab, ab)
    if l2 < 1e-9:
        return False
    t = dot(vsub(p, a), ab) / l2
    if t <= 1e-6 or t >= 1 - 1e-6:
        return False
    proj = vadd(a, vscale(ab, t))
    return dot(vsub(p, proj), vsub(p, proj)) < tol * tol

class Mesh:
    def __init__(self):
        self.xyz = []
        self.ids = {}
        self.tris = []
        self.tags = []

    def vid(self, p):
        key = (int(round(p[0] * 20)), int(round(p[1] * 20)), int(round(p[2] * 20)))
        if key not in self.ids:
            self.ids[key] = len(self.xyz)
            self.xyz.append((key[0] / 20.0, key[1] / 20.0, key[2] / 20.0))
        return self.ids[key]

    def tri(self, group, a, b, c, tag=""):
        i, j, k = self.vid(a), self.vid(b), self.vid(c)
        if len({i, j, k}) < 3:
            return
        pa, pb, pc = self.xyz[i], self.xyz[j], self.xyz[k]
        n = cross3(vsub(pb, pa), vsub(pc, pa))
        if dot(n, n) <= 1e-4:
            return
        self.tris.append((group, (i, j, k)))
        self.tags.append(tag)

    def poly(self, group, pts, tag=""):
        clean = []
        for p in pts:
            v = self.vid(p)
            if not clean or clean[-1] != v:
                clean.append(v)
        if len(clean) > 1 and clean[0] == clean[-1]:
            clean.pop()
        if len(clean) < 3:
            return
        for a, b, c in ear_clip([self.xyz[i] for i in clean]):
            self.tri(group, a, b, c, tag=tag)

    def sympoly(self, group, pts, tag=""):
        self.poly(group, pts, tag=tag)
        self.poly(group, [mirror(p) for p in reversed(pts)], tag=tag + ":m")

    def quad(self, group, a, b, c, d, tag=""):
        n1, n2 = cross3(vsub(b, a), vsub(c, a)), cross3(vsub(c, a), vsub(d, a))
        m1, m2 = cross3(vsub(c, b), vsub(d, b)), cross3(vsub(d, b), vsub(a, b))
        s1 = dot(n1, n2) / (math.sqrt(dot(n1, n1)) * math.sqrt(dot(n2, n2)) + 1e-9)
        s2 = dot(m1, m2) / (math.sqrt(dot(m1, m1)) * math.sqrt(dot(m2, m2)) + 1e-9)
        tris = [(a, b, c), (a, c, d)] if s1 >= s2 else [(b, c, d), (b, d, a)]
        for t in tris:
            self.tri(group, *t, tag=tag)

    def squad(self, group, a, b, c, d, tag=""):
        self.quad(group, a, b, c, d, tag=tag)
        self.quad(group, mirror(a), mirror(d), mirror(c), mirror(b), tag=tag + ":m")

    def bridge(self, group, A, B, tag=""):
        assert len(A) == len(B), (tag, len(A), len(B))
        for j in range(len(A) - 1):
            self.quad(group, A[j], A[j + 1], B[j + 1], B[j], tag=tag)

    def sbridge(self, group, A, B, tag=""):
        assert len(A) == len(B), (tag, len(A), len(B))
        for j in range(len(A) - 1):
            self.squad(group, A[j], A[j + 1], B[j + 1], B[j], tag=tag)

    def boundary_cycles(self, groups=SHELL):
        uses = defaultdict(int)
        for g, t in self.tris:
            if g not in groups:
                continue
            for i in range(3):
                a, b = t[i], t[(i + 1) % 3]
                uses[(min(a, b), max(a, b))] += 1
        adj = defaultdict(list)
        for (a, b), c in uses.items():
            if c == 1:
                adj[a].append(b)
                adj[b].append(a)
        used_edges = set()
        cycles = []
        for (a0, b0), c in uses.items():
            if c != 1:
                continue
            e0 = (min(a0, b0), max(a0, b0))
            if e0 in used_edges:
                continue
            start = a0
            prev, cur = None, a0
            cyc = []
            while True:
                cyc.append(cur)
                cand = [x for x in adj[cur] if (min(cur, x), max(cur, x)) not in used_edges and x != prev]
                if not cand:
                    break
                nxt = cand[0]
                used_edges.add((min(cur, nxt), max(cur, nxt)))
                prev, cur = cur, nxt
                if cur == start:
                    break
            if len(cyc) >= 3:
                cycles.append(cyc)
        return cycles

    def orient_outward(self, groups=SHELL):
        tmap = {i: list(t) for i, (g, t) in enumerate(self.tris) if g in groups}
        edge_faces = defaultdict(list)
        for i, t in tmap.items():
            for k in range(3):
                a, b = t[k], t[(k + 1) % 3]
                edge_faces[(min(a, b), max(a, b))].append((i, a, b))
        adj = defaultdict(list)
        for e, fl in edge_faces.items():
            if len(fl) != 2:
                continue
            (i, a1, b1), (j, a2, b2) = fl
            same = (a1 == a2)
            adj[i].append((j, same))
            adj[j].append((i, same))
        seen = {}
        comps = []
        for start in list(tmap.keys()):
            if start in seen:
                continue
            comp = []
            seen[start] = False
            q = [start]
            while q:
                u = q.pop()
                comp.append(u)
                for v, same in adj[u]:
                    want = seen[u] ^ same
                    if v not in seen:
                        seen[v] = want
                        q.append(v)
            comps.append(comp)
        for comp in comps:
            for i in comp:
                if seen[i]:
                    t = tmap[i]
                    self.tris[i] = (self.tris[i][0], (t[0], t[2], t[1]))
            vol = 0.0
            for i in comp:
                g, t = self.tris[i]
                a, b, c = (self.xyz[v] for v in t)
                vol += dot(a, cross3(b, c)) / 6.0
            if vol < 0:
                for i in comp:
                    t = self.tris[i][1]
                    self.tris[i] = (self.tris[i][0], (t[0], t[2], t[1]))

# ---------------------------------------------------------------------------
# Safe boundary loop capping helpers (rollback if edge counts / degrees break)
# ---------------------------------------------------------------------------
def edge_use_map(m, groups=SHELL):
    uses = defaultdict(list)
    for gi, (g, t) in enumerate(m.tris):
        if g not in groups:
            continue
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            uses[(min(a, b), max(a, b))].append(1 if a < b else -1)
    return uses

def boundary_degrees_ok(m, groups=SHELL):
    uses = edge_use_map(m, groups)
    if any(len(u) > 2 for u in uses.values()):
        return False
    adj = defaultdict(int)
    for e, u in uses.items():
        if len(u) == 1:
            adj[e[0]] += 1
            adj[e[1]] += 1
    return all(c == 2 for c in adj.values())

def try_poly(m, group, pts, tag="patch"):
    ntr = len(m.tris)
    clean = []
    for p in pts:
        v = m.vid(p)
        if not clean or clean[-1] != v:
            clean.append(v)
    if len(clean) > 1 and clean[0] == clean[-1]:
        clean.pop()
    if len(clean) < 3:
        return False
    uses0 = edge_use_map(m, SHELL)
    bverts = set()
    for e, u in uses0.items():
        if len(u) == 1:
            bverts.update(e)
    expanded = []
    for i in range(len(clean)):
        a = clean[i]
        b = clean[(i + 1) % len(clean)]
        expanded.append(a)
        pa, pb = m.xyz[a], m.xyz[b]
        mids = [v for v in bverts if v != a and v != b and on_segment_strict(m.xyz[v], pa, pb, tol=0.1)]
        mids.sort(key=lambda v: dot(vsub(m.xyz[v], pa), vsub(pb, pa)))
        expanded.extend(mids)
    if len(expanded) < 3:
        return False
    coords = [m.xyz[i] for i in expanded]
    try:
        tris = ear_clip(coords)
    except RuntimeError:
        return False
    n = norm(newell(coords))
    ax = max(range(3), key=lambda i: abs(n[i]))
    to2 = lambda p: (p[1], p[2]) if ax == 0 else (p[0], p[2]) if ax == 1 else (p[0], p[1])
    p2 = [to2(p) for p in coords]
    parea = abs(sum(p2[i][0] * p2[(i + 1) % len(p2)][1] - p2[(i + 1) % len(p2)][0] * p2[i][1] for i in range(len(p2)))) / 2
    tarea = sum(abs((to2(b)[0] - to2(a)[0]) * (to2(c)[1] - to2(a)[1]) - (to2(b)[1] - to2(a)[1]) * (to2(c)[0] - to2(a)[0])) / 2 for a, b, c in tris)
    if parea < 100 or abs(tarea - parea) > max(1.0, parea * 0.01):
        return False
    added = []
    for a, b, c in tris:
        i, j, k = m.vid(a), m.vid(b), m.vid(c)
        if len({i, j, k}) == 3:
            added.append((group, (i, j, k)))
    m.tris.extend(added)
    m.tags.extend([tag] * len(added))
    if len(m.tris) - ntr != len(added) or not boundary_degrees_ok(m, SHELL):
        del m.tris[ntr:]
        del m.tags[ntr:]
        return False
    return True

def close_loops_greedy(m):
    for _ in range(200):
        uses = edge_use_map(m, SHELL)
        adj = defaultdict(list)
        for e, u in uses.items():
            if len(u) == 1:
                adj[e[0]].append(e[1])
                adj[e[1]].append(e[0])
        if not adj:
            return True
        visited_edges = set()
        cycles = []
        for e0 in list(uses.keys()):
            if len(uses[e0]) != 1 or e0 in visited_edges:
                continue
            start = e0[0]
            prev, cur = None, start
            cyc = []
            while True:
                cyc.append(cur)
                nbs = [n for n in adj[cur] if tuple(sorted((cur, n))) not in visited_edges and n != prev]
                if not nbs:
                    break
                nxt = nbs[0]
                visited_edges.add((min(cur, nxt), max(cur, nxt)))
                prev, cur = cur, nxt
                if cur == start:
                    break
            if len(cyc) >= 3:
                cycles.append(cyc)
        cycles.sort(key=len)
        progressed = False
        for cyc in cycles:
            gname = "trim" if sum(m.xyz[i][1] for i in cyc) / len(cyc) < 420 else "paint"
            before = len(m.tris)
            if try_poly(m, gname, [m.xyz[i] for i in cyc], tag="seam_cap"):
                progressed = True
                break
            L = len(cyc)
            cands = []
            for span in range(3, min(L, 30) + 1):
                if span >= L:
                    continue
                for s in range(0, L, max(1, L // 12)):
                    sub = [cyc[(s + k) % L] for k in range(span)]
                    pts = [m.xyz[i] for i in sub]
                    chord = math.sqrt(sum((pts[-1][k] - pts[0][k]) ** 2 for k in range(3)))
                    pathlen = sum(math.sqrt(sum((pts[k + 1][j] - pts[k][j]) ** 2 for j in range(3))) for k in range(len(pts) - 1))
                    if chord < 1e-3 or chord / max(1.0, pathlen) > 0.97:
                        continue
                    cands.append((chord / max(1.0, pathlen), sub))
            cands.sort(key=lambda x: x[0])
            for _, sub in cands[:80]:
                pts = [m.xyz[i] for i in sub]
                before = len(m.tris)
                if try_poly(m, "trim" if sum(p[1] for p in pts) / len(pts) < 420 else "paint", pts, tag="seam_cap"):
                    progressed = True
                    break
            if progressed:
                break
        if not progressed:
            return False
    return False

def uses_count(m):
    u = defaultdict(int)
    for g, t in m.tris:
        if g in OVERLAY:
            continue
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            u[(min(a, b), max(a, b))] += 1
    return u

def mirror_bridge(m, group, chain, tag="mbr"):
    u = uses_count(m)
    q = [mirror(p) for p in chain]
    n = len(chain)
    for k in range(n - 1):
        for a, b in ((chain[k], chain[k + 1]), (q[k], q[k + 1])):
            e = (min(m.vid(a), m.vid(b)), max(m.vid(a), m.vid(b)))
            if u[e] != 1:
                return False
    for a, b in ((chain[0], q[0]), (chain[-1], q[-1])):
        e = (min(m.vid(a), m.vid(b)), max(m.vid(a), m.vid(b)))
        if u[e] > 1:
            return False
    n0 = len(m.tris)
    for k in range(n - 1):
        m.quad(group, chain[k], q[k], q[k + 1], chain[k + 1], tag=tag)
    if not boundary_degrees_ok(m, SHELL):
        del m.tris[n0:]
        del m.tags[n0:]
        return False
    return True

# ---------------------------------------------------------------------------
# CR-V RM4 source points and calibration (documented in ../README.md)
# ---------------------------------------------------------------------------
U_F, U_R = 345.669, 1391.612
U_MID = (U_F + U_R) / 2
S_Z = 2620.0 / (U_R - U_F)
V_G = 665.5
S_H = 1685.0 / (V_G - 10.0)
Y_L = (V_G - 234.0) * S_H

def side_z(u):
    if u <= U_F:
        return 2222.0 + (u - 33.0) * (1310.0 - 2222.0) / (U_F - 33.0)
    if u <= U_R:
        return (U_MID - u) * S_Z
    return -1310.0 + (u - U_R) * (-2313.0 + 1310.0) / (1755.0 - U_R)

def side_h(v):
    return (V_G - v) * S_H

def frame_x(y):
    return 876.0 - 0.50 * (y - Y_L)

def door_x(y, z=0.0):
    return min(910.3, 876.0 - 0.042 * (y - Y_L))

def bpt(y, z, x):
    return (x, y, z)

def spt(u, v):
    y = side_h(v)
    return (frame_x(y), y, side_z(u))

def dpt(y, z):
    return (door_x(y, z), y, z)

def cross_between(L, R, profiles):
    ts = [-1.0, -0.5, 0.0, 0.5, 1.0]
    out = []
    for t, (dy, dz) in zip(ts, profiles):
        x = L[0] + (R[0] - L[0]) * ((t + 1) / 2)
        y = L[1] + (R[1] - L[1]) * ((t + 1) / 2) + dy
        z = L[2] + (R[2] - L[2]) * ((t + 1) / 2) + dz
        out.append((x, y, z))
    out[0] = tuple(L)
    out[-1] = tuple(R)
    return out

def ray_hit_2d(o, t, pl):
    dx, dy = t[0] - o[0], t[1] - o[1]
    best = None
    for i in range(len(pl)):
        x1, y1 = pl[i]
        x2, y2 = pl[(i + 1) % len(pl)]
        ex, ey = x2 - x1, y2 - y1
        den = dx * ey - dy * ex
        if abs(den) < 1e-9:
            continue
        tt = ((x1 - o[0]) * ey - (y1 - o[1]) * ex) / den
        ss = ((x1 - o[0]) * dy - (y1 - o[1]) * dx) / den
        if tt > 0 and -1e-6 <= ss <= 1 + 1e-6 and (best is None or tt < best):
            best = tt
    return (o[0] + best * dx, o[1] + best * dy)

# ---------------------------------------------------------------------------
# Full CR-V body shell + closed mirrors + surface-mounted lamps & trim
# ---------------------------------------------------------------------------
def build_shell_and_details():
    m = Mesh()
    # Side window ring: outer F (ray-cast star pairing) & inner W on planar side pillar plane.
    W_uv = [(492, 221), (565, 182), (650, 136), (740, 88), (860, 60), (1080, 47),
            (1250, 53), (1380, 75), (1554, 125), (1460, 176), (1250, 198), (850, 214), (590, 228)]
    S_poly = [(480, 234), (474, 196), (562, 143), (665, 91), (802, 33), (965, 12), (1145, 9.4),
              (1325, 13), (1475, 22), (1555, 41), (1645, 90), (1708, 165), (1735, 234)]
    Cc = (sum(p[0] for p in W_uv) / len(W_uv), sum(p[1] for p in W_uv) / len(W_uv))
    F_uv = [ray_hit_2d(Cc, w, S_poly) for w in W_uv]
    F3 = [spt(u, v) for u, v in F_uv]
    W3 = [spt(u, v) for u, v in W_uv]
    for i in range(len(W_uv)):
        j = (i + 1) % len(W_uv)
        m.squad("frame", F3[i], F3[j], W3[j], W3[i], tag="side_frame")
    m.sympoly("glass", W3, tag="side_glass")

    # Windscreen (12 tris) and A-pillar bevels (paint)
    C_idx = [1, 2, 3, 4]
    C = [(hw, F3[i][1], F3[i][2]) for i, hw in zip(C_idx, [668, 612, 562, 532])]
    WROWS = []
    for c, bow in zip(C, [0, 8, 10, 0]):
        x, y, z = c
        WROWS.append([(-x, y, z), (0.0, y, z + bow), (x, y, z)])
    for i in range(1, len(WROWS)):
        m.bridge("glass", WROWS[i - 1], WROWS[i], tag="windscreen")
    for k in range(3):
        m.squad("paint", F3[C_idx[k]], F3[C_idx[k + 1]], C[k + 1], C[k], tag="apillar")

    # Roof + trailing spoiler lip strip (20 tris)
    def r3(ro, lift):
        xo, yo, zo = ro
        return [(-xo, yo, zo), (0.0, min(1685.65, yo + lift), zo), (xo, yo, zo)]
    R0, R1, R2, RF7 = r3(F3[4], 5.0), r3(F3[5], 2.0), r3(F3[6], 6.0), r3(F3[7], 8.0)
    m.bridge("roof", WROWS[-1], R0, tag="roof_header")
    m.bridge("roof", R0, R1, tag="roof_1")
    m.bridge("roof", R1, R2, tag="roof_2")
    m.bridge("roof", R2, RF7, tag="roof_tail")

    # Narrow rear glass (8 tris) + D-pillar paint bevels (8 tris) + upper header strip (4 tris)
    Rc = [(455.0, 1498.0, -2020.0), (472.0, 1390.0, -2125.0), (488.0, 1275.0, -2205.0)]
    def r3_rc(p):
        return [(-p[0], p[1], p[2]), (0.0, p[1] + 4.0, p[2] - 5.0), (p[0], p[1], p[2])]
    RG7, RG8, RG9 = [r3_rc(p) for p in Rc]
    m.bridge("roof", RF7, RG7, tag="rear_header_strip")
    m.bridge("glass", RG7, RG8, tag="rear_glass")
    m.bridge("glass", RG8, RG9, tag="rear_glass")
    m.sbridge("paint", [F3[7], F3[8], F3[9]], Rc, tag="dpillar_bevel")

    C0 = C[0]
    m.tri("paint", F3[0], F3[1], C0, tag="cowl_side")
    m.tri("paint", mirror(C0), mirror(F3[1]), mirror(F3[0]), tag="cowl_side")

    # Lower body side skins on door_x plane with wheel-arch notches at outer trim ring
    arch_offsets = [(-462.0, 292.0), (-448.0, 545.0), (-300.0, 762.0), (-115.0, 824.0),
                    (115.0, 824.0), (300.0, 762.0), (448.0, 545.0), (462.0, 292.0)]
    def arch_pts(zc):
        return [dpt(y, zc + dz) for dz, y in arch_offsets]
    rear_arch, front_arch = arch_pts(-1310.0), arch_pts(1310.0)
    # Explicit side bumper points (y, z, x) calibrated on top.png outer half-width curve
    front_side_list = [bpt(245.0, 1860.0, 860.0), bpt(360.0, 1940.0, 795.0), bpt(535.0, 2060.0, 640.0), bpt(720.0, 2000.0, 712.0), bpt(975.0, 1880.0, 848.0)]
    rear_side_list = [bpt(1010.0, -2160.0, 702.0), bpt(760.0, -2180.0, 725.0), bpt(520.0, -1960.0, 837.0), bpt(370.0, -1880.0, 858.0), bpt(295.0, -1780.0, 879.0)]
    side_poly = [
        F3[0], F3[12], F3[11], F3[10], F3[9],
        *rear_side_list,
        *rear_arch,
        dpt(295.0, -820.0), dpt(295.0, 820.0),
        *front_arch,
        *front_side_list,
    ]
    m.sympoly("paint", side_poly, tag="side_skin")

    # Black arch bands + inner well liners
    rear_in = [(p[0] - 18.0, p[1], p[2]) for p in rear_arch]
    front_in = [(p[0] - 18.0, p[1], p[2]) for p in front_arch]
    for A, B in [(rear_arch, rear_in), (front_arch, front_in)]:
        for i in range(len(A) - 1):
            m.squad("trim", A[i], A[i + 1], B[i + 1], B[i], tag="arch_band")
    def inner_well_chain(zc):
        coords = [(zc - 480, 232), (zc - 480, 650), (zc - 310, 860), (zc - 100, 875),
                  (zc + 100, 875), (zc + 310, 860), (zc + 480, 650), (zc + 480, 232)]
        return [(380.0, y, z) for z, y in coords]
    rear_j, front_j = inner_well_chain(-1310.0), inner_well_chain(1310.0)
    for A_in, J in [(rear_in, rear_j), (front_in, front_j)]:
        for i in range(len(A_in) - 1):
            m.squad("trim", A_in[i], A_in[i + 1], J[i + 1], J[i], tag="arch_liner")

    # Bridge inner well inner-wall boundary chains across underbody
    u = uses_count(m)
    adj = defaultdict(list)
    for e, c in u.items():
        if c == 1:
            adj[e[0]].append(e[1])
            adj[e[1]].append(e[0])
    inner_vs = [v for v in adj if 300 < m.xyz[v][0] < 450]
    visited = set()
    chains = []
    for v0 in inner_vs:
        if v0 in visited:
            continue
        comp, stack = [], [v0]
        visited.add(v0)
        while stack:
            x = stack.pop()
            comp.append(x)
            for nb in adj[x]:
                if nb in inner_vs and nb not in visited:
                    visited.add(nb)
                    stack.append(nb)
        ends = [x for x in comp if sum(1 for nb in adj[x] if nb in comp) == 1]
        if not ends:
            continue
        chain, prev, cur = [ends[0]], None, ends[0]
        while True:
            nbs = [n for n in adj[cur] if n in comp and n != prev]
            if not nbs:
                break
            nxt = nbs[0]
            chain.append(nxt)
            prev, cur = cur, nxt
        chains.append(chain)
    for ch in chains:
        assert mirror_bridge(m, "trim", [m.xyz[i] for i in ch], "innerwall_bridge")

    # Front & rear cross-section loft along exact boundary vertex pairs
    cycles = m.boundary_cycles(SHELL)
    front_c = next(c for c in cycles if m.vid(F3[0]) in c)
    rear_c = next(c for c in cycles if m.vid(F3[9]) in c)
    floor_c = next(c for c in cycles if c is not front_c and c is not rear_c)
    def find_idx(cyc, target):
        return min(range(len(cyc)), key=lambda k: sum((m.xyz[cyc[k]][j] - target[j]) ** 2 for j in range(3)))

    def pair_at(cyc, pr):
        return find_idx(cyc, (-pr[0], pr[1], pr[2])), find_idx(cyc, pr)

    pairs_front = [pair_at(front_c, F3[0])] + [pair_at(front_c, pt) for pt in reversed(front_side_list)]
    f_profiles = [
        [(0, 0), (0, 18), (0, 22), (0, 18), (0, 0)],
        [(0, 0), (0, 40), (5, 80), (0, 40), (0, 0)],
        [(0, 0), (0, 105), (0, 150), (0, 105), (0, 0)],
        [(0, 0), (0, 130), (0, 162), (0, 130), (0, 0)],
        [(0, 0), (0, 80), (0, 150), (0, 80), (0, 0)],
        [(0, 0), (0, 55), (0, 150), (0, 55), (0, 0)],
    ]
    f_rows = [cross_between(m.xyz[front_c[li]], m.xyz[front_c[ri]], prof) for (li, ri), prof in zip(pairs_front, f_profiles)]
    for A, B, g in zip(f_rows[:-1], f_rows[1:], ["paint", "paint", "paint", "paint", "trim"]):
        m.bridge(g, A, B, tag="front_band")

    pairs_rear = [pair_at(rear_c, F3[9])] + [pair_at(rear_c, pt) for pt in rear_side_list]
    r_profiles = [
        [(0, 0), (0, 0), (0, 0), (0, 0), (0, 0)],
        [(0, 0), (0, -65), (-5, -110), (0, -65), (0, 0)],
        [(0, 0), (0, -100), (0, -133), (0, -100), (0, 0)],
        [(0, 0), (0, -80), (0, -190), (0, -80), (0, 0)],
        [(0, 0), (0, -90), (0, -170), (0, -90), (0, 0)],
        [(0, 0), (0, -90), (0, -180), (0, -90), (0, 0)],
    ]
    li0, ri0 = pairs_rear[0]
    Lr = len(rear_c)
    path_fwd, cur = [], li0
    while True:
        path_fwd.append(cur)
        if cur == ri0:
            break
        cur = (cur + 1) % Lr
    path_rev, cur = [], li0
    while True:
        path_rev.append(cur)
        if cur == ri0:
            break
        cur = (cur - 1) % Lr
    arc0 = path_fwd if len(path_fwd) <= len(path_rev) else path_rev
    r_rows = [cross_between(m.xyz[rear_c[li]], m.xyz[rear_c[ri]], prof) for (li, ri), prof in zip(pairs_rear, r_profiles)]
    if len(arc0) == 5:
        r_rows[0] = [m.xyz[rear_c[i]] for i in arc0]
    for A, B, g in zip(r_rows[:-1], r_rows[1:], ["paint", "paint", "paint", "trim", "trim"]):
        m.bridge(g, A, B, tag="rear_band")

    try_poly(m, "trim", [m.xyz[i] for i in floor_c], tag="underfloor_cap")
    close_loops_greedy(m)
    for _ in range(4):
        cycs = m.boundary_cycles(SHELL)
        if not cycs:
            break
        for cyc in cycs:
            pts = [m.xyz[i] for i in cyc]
            cen = tuple(sum(p[k] for p in pts) / len(pts) for k in range(3))
            for k in range(len(pts)):
                m.tri("trim" if cen[1] < 450 else "paint", pts[k], pts[(k + 1) % len(pts)], cen, tag="fan_tail")
        m.orient_outward(SHELL)
    assert not m.boundary_cycles(SHELL), "unclosed shell boundary"

    # Closed mirror hexahedron per side (housing 10 + mirror glass 2 tris per side = 24 tris)
    def oquad(group, a, b, c, d, desired, tag):
        n = cross3(vsub(b, a), vsub(c, a))
        if dot(n, desired) < 0:
            m.quad(group, a, d, c, b, tag=tag)
        else:
            m.quad(group, a, b, c, d, tag=tag)
    for sgn in (1, -1):
        def mp(x, y, z):
            return (sgn * x, y, z)
        R = [mp(858, 1150, 575), mp(1002, 1158, 600), mp(1010, 1272, 608), mp(864, 1280, 582)]
        Fp = [mp(852, 1156, 748), mp(976, 1162, 764), mp(982, 1264, 770), mp(856, 1270, 752)]
        oquad("mirror", R[0], R[1], R[2], R[3], (sgn * 0.12, 0.0, -1.0), "mirror_glass")
        cen = tuple(sum(p[k] for p in R + Fp) / 8.0 for k in range(3))
        oquad("housing", Fp[0], Fp[1], Fp[2], Fp[3], (0.0, 0.0, 1.0), "mirror_front")
        for k in range(4):
            j = (k + 1) % 4
            quad_c = tuple((R[k][q] + R[j][q] + Fp[j][q] + Fp[k][q]) / 4.0 for q in range(3))
            oquad("housing", R[k], R[j], Fp[j], Fp[k], vsub(quad_c, cen), "mirror_side")

    m.f_rows, m.r_rows, m.F3 = f_rows, r_rows, F3
    # Explicit outward winding per glass pane so smooth normals never fold inward:
    for i, (g, t) in enumerate(m.tris):
        if g != "glass":
            continue
        pa, pb, pc = (m.xyz[v] for v in t)
        n = cross3(vsub(pb, pa), vsub(pc, pa))
        cen = tuple((pa[k] + pb[k] + pc[k]) / 3.0 for k in range(3))
        tag = m.tags[i]
        if tag == "side_glass":
            want = (1.0 if cen[0] > 0 else -1.0, 0.0, 0.0)
        elif tag == "windscreen":
            want = (0.0, 0.35, 1.0)
        else:
            want = (0.0, 0.25, -1.0)
        if dot(n, want) < 0:
            m.tris[i] = (g, (t[0], t[2], t[1]))
    return m, F3, W3, F_uv, W_uv

# ---------------------------------------------------------------------------
# Ray casting & proud surface-mounted overlays (no holes cut in closed body)
# ---------------------------------------------------------------------------
def ray_tri(orig, direction, a, b, c):
    eps = 1e-7
    e1 = vsub(b, a)
    e2 = vsub(c, a)
    h = cross3(direction, e2)
    det = dot(e1, h)
    if abs(det) < 1e-8:
        return None
    inv = 1.0 / det
    s = vsub(orig, a)
    u = inv * dot(s, h)
    if u < -1e-5 or u > 1.0 + 1e-5:
        return None
    q = cross3(s, e1)
    v = inv * dot(direction, q)
    if v < -1e-5 or u + v > 1.0 + 1e-5:
        return None
    t = inv * dot(e2, q)
    if t <= 1e-4:
        return None
    n = cross3(e1, e2)
    return t, norm(n)

def offset_planar_poly(pts, normal, lift):
    n = norm(normal)
    cen = tuple(sum(p[k] for p in pts) / len(pts) for k in range(3))
    # Project onto plane through centroid perpendicular to n -> strictly planar polygon
    flat = [vsub(p, vscale(n, dot(vsub(p, cen), n))) for p in pts]
    return [vadd(p, vscale(n, lift)) for p in flat]

def lerp_row(row, u):
    # u in [-1, 1] across 5-point row
    pos = (max(-1.0, min(1.0, u)) + 1.0) * 0.5 * (len(row) - 1)
    i = min(int(math.floor(pos)), len(row) - 2)
    f = pos - i
    a, b = row[i], row[i + 1]
    return tuple(a[k] + (b[k] - a[k]) * f for k in range(3))

def band_uv_point(rowA, rowB, u, t):
    a, b = lerp_row(rowA, u), lerp_row(rowB, u)
    return tuple(a[k] + (b[k] - a[k]) * t for k in range(3))

def band_uv_normal(rowA, rowB, u, t, hint):
    du = vsub(band_uv_point(rowA, rowB, u + 0.01, t), band_uv_point(rowA, rowB, u - 0.01, t))
    dt = vsub(band_uv_point(rowA, rowB, u, t + 0.01), band_uv_point(rowA, rowB, u, t - 0.01))
    n = cross3(dt, du)
    if dot(n, n) < 1e-6:
        n = hint
    n = norm(n)
    if dot(n, hint) < 0:
        n = vscale(n, -1.0)
    return n

def snap_to_surface(m, p_approx, hint, lift, groups):
    nrm = norm(hint)
    orig = vadd(p_approx, vscale(nrm, 1200.0))
    direction = vscale(nrm, -1.0)
    best = None
    for g, t in m.tris:
        if g not in groups:
            continue
        pts = [m.xyz[i] for i in t]
        hit = ray_tri(orig, direction, *pts)
        if hit is not None and (best is None or hit[0] < best[0]):
            best = (hit[0], hit[1], vsub(orig, vscale(nrm, hit[0])))
    if best is None:
        return vadd(p_approx, vscale(nrm, lift)), nrm
    n = best[1]
    if dot(n, nrm) < 0:
        n = vscale(n, -1.0)
    return vadd(best[2], vscale(n, lift)), n

def place_on_band(m, group, rowA, rowB, uv_pts, lift, outward_hint, commit=True, target_groups=None):
    groups = SHELL if target_groups is None else target_groups
    pts = []
    for u, t in uv_pts:
        p = band_uv_point(rowA, rowB, u, t)
        sp, _ = snap_to_surface(m, p, outward_hint, lift, groups)
        pts.append(sp)
    if not commit:
        return pts
    hint = norm(outward_hint)
    n0 = len(m.tris)
    if len(pts) == 4:
        m.quad(group, pts[0], pts[1], pts[2], pts[3], tag=group + "_band")
    else:
        uc = sum(u for u, _ in uv_pts) / len(uv_pts)
        tc = sum(t for _, t in uv_pts) / len(uv_pts)
        pc = band_uv_point(rowA, rowB, uc, tc)
        cen, _ = snap_to_surface(m, pc, hint, lift + 1.0, groups)
        for i in range(len(pts)):
            m.tri(group, pts[i], pts[(i + 1) % len(pts)], cen, tag=group + "_fan")
    for i in range(n0, len(m.tris)):
        g, t = m.tris[i]
        pa, pb, pc = (m.xyz[v] for v in t)
        if dot(cross3(vsub(pb, pa), vsub(pc, pa)), hint) < 0:
            m.tris[i] = (g, (t[0], t[2], t[1]))
    return pts

def commit_poly(m, group, ordered, hint):
    if dot(newell(ordered), hint) < 0:
        ordered = ordered[::-1]
    before = len(m.tris)
    m.poly(group, ordered, tag=group + "_overlay")
    for i in range(before, len(m.tris)):
        g, t = m.tris[i]
        pa, pb, pc = (m.xyz[v] for v in t)
        if dot(cross3(vsub(pb, pa), vsub(pc, pa)), hint) < 0:
            m.tris[i] = (g, (t[0], t[2], t[1]))

def lamp_visible(m, group, dir_sign, tri_pts_list):
    for tri in tri_pts_list:
        cen = tuple(sum(p[k] for p in tri) / 3.0 for k in range(3))
        side = 1 if cen[0] > 0 else -1
        for ang in (0.0, 35.0):
            view = norm((side * math.tan(math.radians(ang)), 0.0, dir_sign))
            origin = vadd(cen, vscale(view, 1500.0))
            ray = vscale(view, -1.0)
            best = None
            for g, t in m.tris:
                pts = [m.xyz[i] for i in t]
                hit = ray_tri(origin, ray, *pts)
                if hit is not None and (best is None or hit[0] < best[0]):
                    best = (hit[0], g)
            for ct in tri_pts_list:
                hit = ray_tri(origin, ray, *ct)
                if hit is not None and (best is None or hit[0] < best[0]):
                    best = (hit[0], group)
            if best is None or best[1] != group:
                return False
    return True

def add_outward_quad(m, group, q, hint):
    n0 = len(m.tris)
    m.quad(group, q[0], q[1], q[2], q[3], tag=group + "_q")
    for i in range(n0, len(m.tris)):
        g, t = m.tris[i]
        pa, pb, pc = (m.xyz[v] for v in t)
        if dot(cross3(vsub(pb, pa), vsub(pc, pa)), hint) < 0:
            m.tris[i] = (g, (t[0], t[2], t[1]))

def place_grid_on_surface(m, group, corners, nu, nv, lift, rear=False, target_groups=None):
    # corners in (x_mm, y_mm): (p00 left-bottom, p10 right-bottom, p11 right-top, p01 left-top)
    groups = SHELL if target_groups is None else target_groups
    z_from = -6000.0 if rear else 6000.0
    dz = 1.0 if rear else -1.0
    sign_out = -1.0 if rear else 1.0
    hint = (0.0, 0.12, -1.0) if rear else (0.0, 0.12, 1.0)
    (x00, y00), (x10, y10), (x11, y11), (x01, y01) = corners

    def interp(u, v):
        x = (1-u)*(1-v)*x00 + u*(1-v)*x10 + u*v*x11 + (1-u)*v*x01
        y = (1-u)*(1-v)*y00 + u*(1-v)*y10 + u*v*y11 + (1-u)*v*y01
        return x, y

    grid = []
    for j in range(nv + 1):
        row = []
        for i in range(nu + 1):
            x, y = interp(i / nu, j / nv)
            best = None
            for g, t in m.tris:
                if g not in groups:
                    continue
                hit = ray_tri((x, y, z_from), (0.0, 0.0, dz), *[m.xyz[v] for v in t])
                if hit is not None and (best is None or hit[0] < best[0]):
                    best = (hit[0], hit[1])
            z_base = z_from + dz * best[0] if best is not None else (-2100.0 if rear else 2050.0)
            row.append((x, y, z_base + sign_out * lift))
        grid.append(row)
    for j in range(nv):
        for i in range(nu):
            q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
            add_outward_quad(m, group, q, hint)

def front_self_clear(m, group):
    for g, t in m.tris:
        if g != group:
            continue
        pa, pb, pc = (m.xyz[v] for v in t)
        bary = [(1/3,1/3,1/3), (0.6,0.2,0.2), (0.2,0.6,0.2), (0.2,0.2,0.6), (0.5,0.4,0.1), (0.1,0.5,0.4), (0.4,0.1,0.5)]
        for w0, w1, w2 in bary:
            x = w0*pa[0] + w1*pb[0] + w2*pc[0]
            y = w0*pa[1] + w1*pb[1] + w2*pc[1]
            best = None
            for g2, t2 in m.tris:
                hit = ray_tri((x, y, 6000.0), (0.0, 0.0, -1.0), *[m.xyz[v] for v in t2])
                if hit is not None and (best is None or hit[0] < best[0]):
                    best = (hit[0], g2)
            if best is None or best[1] != group:
                return False
    return True

def rear_self_clear(m, group):
    for g, t in m.tris:
        if g != group:
            continue
        pa, pb, pc = (m.xyz[v] for v in t)
        if (pa[2] + pb[2] + pc[2]) / 3.0 > 0:
            continue
        bary = [(1/3,1/3,1/3), (0.6,0.2,0.2), (0.2,0.6,0.2), (0.2,0.2,0.6), (0.5,0.4,0.1), (0.1,0.5,0.4), (0.4,0.1,0.5)]
        for w0, w1, w2 in bary:
            x = w0*pa[0] + w1*pb[0] + w2*pc[0]
            y = w0*pa[1] + w1*pb[1] + w2*pc[1]
            best = None
            for g2, t2 in m.tris:
                hit = ray_tri((x, y, -6000.0), (0.0, 0.0, 1.0), *[m.xyz[v] for v in t2])
                if hit is not None and (best is None or hit[0] < best[0]):
                    best = (hit[0], g2)
            if best is None or best[1] != group:
                return False
    return True

def add_lamps_and_trim(m):
    # U-grille trapezoid on smooth nose band below hood lip, 4 quads = 8 tris (strict ray check)
    grille_q = ((-435.0, 966.0), (435.0, 966.0), (272.0, 722.0), (-272.0, 722.0))
    g_ok = False
    for lg in (12.0, 16.0, 22.0, 30.0):
        n0 = len(m.tris)
        place_grid_on_surface(m, "grille", grille_q, 2, 2, lg, rear=False)
        if front_self_clear(m, "grille"):
            g_ok = True
            break
        del m.tris[n0:]
        del m.tags[n0:]
    assert g_ok, "upper grille clearance"
    # Front licence plate (separate lift so small quad also passes strict check)
    p_ok = False
    for lp in (14.0, 20.0, 28.0, 38.0):
        n0 = len(m.tris)
        place_grid_on_surface(m, "grille", ((-168.0, 492.0), (168.0, 492.0), (168.0, 420.0), (-168.0, 420.0)), 1, 1, lp, rear=False)
        if front_self_clear(m, "grille"):
            p_ok = True
            break
        del m.tris[n0:]
        del m.tags[n0:]
    assert p_ok, "front plate clearance"

    # Swept headlamps inside single smooth nose band (2 quads per side = 8 tris total)
    head_q = ((452.0, 755.0), (735.0, 795.0), (725.0, 950.0), (458.0, 910.0))
    head_ok = False
    for lift in (8.0, 10.0, 14.0, 20.0):
        n0 = len(m.tris)
        for sgn in (1, -1):
            q = tuple((sgn * x, y) for x, y in head_q)
            place_grid_on_surface(m, "head", q, 2, 1, lift, rear=False)
        cand = [[m.xyz[i] for i in t] for g, t in m.tris[n0:] if g == "head"]
        if front_self_clear(m, "head") and lamp_visible(m, "head", 1.0, cand):
            head_ok = True
            break
        del m.tris[n0:]
        del m.tags[n0:]
    print("head lamps visible:", head_ok, "lift", lift)
    assert head_ok, "headlamp visibility check"

    # Chrome bar on black grille surface (2 quads = 4 tris)
    chrome_ok = False
    for lc in (3.0, 5.0, 8.0, 12.0):
        n0 = len(m.tris)
        place_grid_on_surface(m, "chrome", ((-360.0, 930.0), (360.0, 930.0), (360.0, 902.0), (-360.0, 902.0)), 2, 1, lc, rear=False, target_groups={"grille"})
        if front_self_clear(m, "chrome"):
            chrome_ok = True
            break
        del m.tris[n0:]
        del m.tags[n0:]
    assert chrome_ok, "chrome visibility check"

    # Fog lamps on bumper corners (2 tris per side = 4 tris)
    for sx in (1, -1):
        cx, cy = sx * 640.0, 492.0
        fq = ((cx - 42.0, cy - 28.0), (cx + 42.0, cy - 28.0), (cx + 38.0, cy + 28.0), (cx - 38.0, cy + 28.0))
        place_grid_on_surface(m, "fog", fq, 1, 1, 12.0, rear=False)

    # Vertical D-pillar tail lamps (1x2 grid per side = 8 tris), strict rear clearance + lamp ray check
    tail_q = ((610.0, 1020.0), (720.0, 1020.0), (595.0, 1390.0), (525.0, 1390.0))
    tail_ok = False
    for lt in (28.0, 34.0, 42.0):
        n0 = len(m.tris)
        for sgn in (1, -1):
            q = tuple((sgn * x, y) for x, y in tail_q)
            place_grid_on_surface(m, "tail", q, 1, 2, lt, rear=True)
        cand = [[m.xyz[i] for i in t] for g, t in m.tris[n0:] if g == "tail"]
        if rear_self_clear(m, "tail") and lamp_visible(m, "tail", -1.0, cand):
            tail_ok = True
            break
        del m.tris[n0:]
        del m.tags[n0:]
    print("tail lamps visible:", tail_ok, "lift", lt)
    assert tail_ok, "tail lamp visibility check"

    # Rear licence plate below rear window on single tailgate band (y between row1 ~1010 and row2 ~765)
    rp_ok = False
    for lr in (12.0, 16.0, 22.0, 30.0):
        n0 = len(m.tris)
        place_grid_on_surface(m, "grille", ((-170.0, 975.0), (170.0, 975.0), (170.0, 820.0), (-170.0, 820.0)), 1, 1, lr, rear=True)
        if rear_self_clear(m, "grille"):
            rp_ok = True
            break
        del m.tris[n0:]
        del m.tags[n0:]
    assert rp_ok, "rear plate clearance"

# ---------------------------------------------------------------------------
# Pure-Python verification (manifold, T-junctions, window area replica)
# ---------------------------------------------------------------------------
def verify_shell_python(m):
    uses = edge_use_map(m, SHELL)
    non2 = [e for e, u in uses.items() if len(u) != 2]
    bad_dir = [e for e, u in uses.items() if len(u) == 2 and sum(u) != 0]
    bverts = set()
    for e in uses:
        bverts.update(e)
    tj = 0
    for a, b in uses:
        pa, pb = m.xyz[a], m.xyz[b]
        for v in bverts:
            if v != a and v != b and on_segment_strict(m.xyz[v], pa, pb, tol=0.12):
                tj += 1
                break
    assert not non2, f"shell non-2-use edges: {len(non2)} e.g. {[m.xyz[i] for i in non2[0]] if non2 else ''}"
    assert not bad_dir, f"shell inconsistent winding: {len(bad_dir)}"
    assert tj == 0, f"T-junctions in shell: {tj}"
    vol = sum(dot(m.xyz[t[0]], cross3(m.xyz[t[1]], m.xyz[t[2]])) / 6.0 for g, t in m.tris if g in SHELL)
    assert vol > 1e9, f"unexpected small volume {vol}"

def area_zy(pts):
    return sum(pts[i][2] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][2] * pts[i][1] for i in range(len(pts))) / 2.0

def window_test_replica(m, roofline_m, sideglass_m):
    # Replicate tests/vehicle-windows.test.mjs on groups frame (paint mat) and glass.
    frame_tris = [t for g, t in m.tris if g == "frame"]
    glass_tris = [t for g, t in m.tris if g == "glass"]
    # Build glass position list in triangle order and per-vertex normals averaged by global vertex id
    sums = {}
    for t in glass_tris:
        a, b, c = (m.xyz[i] for i in t)
        n = cross3(vsub(b, a), vsub(c, a))
        for vi in t:
            sums[vi] = vadd(sums.get(vi, (0.0, 0.0, 0.0)), n)
    norms = {k: norm(v) for k, v in sums.items()}
    pos_keys = []
    for t in glass_tris:
        for vi in t:
            p = m.xyz[vi]
            n = norms[vi]
            pos_keys.append((round(p[0], 4), round(p[1], 4), round(p[2], 4), round(n[0], 5), round(n[1], 5), round(n[2], 5)))
    # Flood fill from x==0 vertices across shared keys per triangle
    connected = {pos_keys[i] for i in range(len(pos_keys)) if abs(glass_tris[i // 3][i % 3] and m.xyz[glass_tris[i // 3][i % 3]][0]) < 1e-6}
    changed = True
    while changed:
        changed = False
        for i in range(0, len(pos_keys), 3):
            keys = pos_keys[i:i + 3]
            if any(k in connected for k in keys):
                for k in keys:
                    if k not in connected:
                        connected.add(k)
                        changed = True
    for side in (-1, 1):
        covered = 0.0
        frame_signed = 0.0
        for gi, t in enumerate(glass_tris):
            pts = [m.xyz[vi] for vi in t]
            if all(side * p[0] > 0 for p in pts):
                i0 = gi * 3
                if not any(pos_keys[i0 + j] in connected for j in range(3)):
                    covered += abs(area_zy([(p[0]/1000.0, p[1]/1000.0, p[2]/1000.0) for p in pts]))
        for t in frame_tris:
            pts = [m.xyz[vi] for vi in t]
            if all(side * p[0] > 0 for p in pts):
                frame_signed += area_zy([(p[0]/1000.0, p[1]/1000.0, p[2]/1000.0) for p in pts])
        a_w = abs(sideglass_m and area_zy([(0, y, z) for z, y in sideglass_m]))
        a_roof = abs(area_zy([(0, y, z) for z, y in roofline_m]))
        assert abs(covered - a_w) < 1e-5, (side, "covered vs sideGlass", covered, a_w)
        assert abs(covered + abs(frame_signed) - a_roof) < 1e-5, (side, "covered+frame vs roofline", covered + abs(frame_signed), a_roof)
    return True

# ---------------------------------------------------------------------------
# Blender scene creation, dissolve of coplanar same-group seams and export
# ---------------------------------------------------------------------------
PALETTE = {
    "paint": "e6e7e2", "frame": "e6e7e2", "roof": "e6e7e2", "glass": "2f4558",
    "trim": "26292e", "grille": "111419", "accent": "282c32", "chrome": "dfe6ec",
    "head": "f8fbff", "tail": "d71928", "housing": "e6e7e2", "mirror": "6b7f91", "fog": "f4f8ff",
}

def write_mjs(module_path, xyz, groups_dict, roofline=None, sideglass=None, export_name="crvMesh", header_note=""):
    def arr(values, per_line):
        rows = []
        for i in range(0, len(values), per_line):
            chunk = values[i:i + per_line]
            rows.append("    " + ",".join(str(int(round(v, 3))) if abs(v - round(v)) < 1e-6 else str(round(v, 3)) for v in chunk))
        return "[\n" + ",\n".join(rows) + "\n  ]"
    glines = []
    for g, idx in groups_dict.items():
        if not idx:
            if g in ("frame", "mirror"):
                glines.append("  " + g + ":[]")
            continue
        glines.append("  " + g + ":" + arr(idx, 27))
    body_props = ",\n".join(["  xyz:" + arr([c for p in xyz for c in p], 15)] + glines)
    module = ("// Blender · reference/blueprints/Honda-CR-V-RM4/docs/model.py " + header_note + "\n"
              "// 单位 mm，车头朝 +Z，Y 向上，前后轮心位于 ±1310 mm。\n"
              f"export const {export_name}={{\n" + body_props + "\n};\n")
    if roofline is not None:
        module += "export const crvRoofline=" + json.dumps(roofline, separators=(",", ":")) + ";\n"
    if sideglass is not None:
        module += "export const crvSideGlass=" + json.dumps(sideglass, separators=(",", ":")) + ";\n"
    Path(module_path).write_text(module, encoding="utf-8")

def mesh_from_arrays(name, xyz_rows, groups_dict, palette):
    mesh = bpy.data.meshes.new(name)
    faces, mat_names = [], []
    for g, idx in groups_dict.items():
        for i in range(0, len(idx), 3):
            faces.append((idx[i], idx[i + 1], idx[i + 2]))
            mat_names.append(g)
    mesh.from_pydata([(x / 1000.0, -z / 1000.0, y / 1000.0) for x, y, z in xyz_rows], [], faces)
    mesh.update()
    groups_sorted = sorted(set(mat_names))
    for g in groups_sorted:
        mat = bpy.data.materials.new(g)
        col = palette.get(g, "cccccc")
        mat.diffuse_color = [(int(col[i:i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4)] + [1.0]
        mesh.materials.append(mat)
    remap = {g: i for i, g in enumerate(groups_sorted)}
    for poly, g in zip(mesh.polygons, mat_names):
        poly.material_index = remap[g]
        poly.use_smooth = (g == "glass")
    return mesh

def high_arrays(m):
    groups_dict = {}
    for g, t in m.tris:
        groups_dict.setdefault(g, []).extend(t)
    xyz_rows = [tuple(round(c, 3) for c in p) for p in m.xyz]
    return xyz_rows, groups_dict

def run_blender(high_xyz, high_groups, low_xyz, low_groups, out_dir):
    out_dir.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"

    refs = bpy.data.collections.new("CR-V RM4 references")
    scene.collection.children.link(refs)
    q = math.pi / 2
    views = [
        ("front", 438.5, 677.0, 803.0 / 1.82, (q, 0, 0), (0, 2.6, 0)),
        ("rear", 455.0, 687.0, 792.0 / 1.82, (q, 0, 2 * q), (0, -2.6, 0)),
        ("side", 868.64, 665.5, 1045.94 / 2.62, (q, 0, q), (-1.2, 0, 0)),
        ("top", 228.65, 112.5, 436.0 / 4.535, (0, 0, q), (0, 0, -0.04)),
    ]
    folder = Path(__file__).resolve().parents[1]
    for name, u, v, scale, angles, location in views:
        pic = bpy.data.images.load(str(folder / (name + ".png")))
        w, h = pic.size
        ref = bpy.data.objects.new(name, None)
        refs.objects.link(ref)
        ref.empty_display_type = "IMAGE"
        ref.data = pic
        ref.location = location
        ref.rotation_euler = angles
        ref.empty_image_offset = (-u / w, v / h - 1)
        ref.empty_display_size = max(w, h) / scale
        ref.empty_image_depth = "BACK"
        ref.empty_image_side = "FRONT"
        ref.show_empty_image_perspective = False

    hi_col = bpy.data.collections.new("High · smooth angular")
    lo_col = bpy.data.collections.new("Low · under 50 tris")
    scene.collection.children.link(hi_col)
    scene.collection.children.link(lo_col)
    hi_obj = bpy.data.objects.new("Honda CR-V 24G High (smooth angular)", mesh_from_arrays("CR-V High body", high_xyz, high_groups, PALETTE))
    lo_obj = bpy.data.objects.new("Honda CR-V 24G Low (<50 body tris)", mesh_from_arrays("CR-V Low body", low_xyz, low_groups, PALETTE))
    hi_col.objects.link(hi_obj)
    lo_col.objects.link(lo_obj)
    for obj, tier, tris in ((hi_obj, "high", sum(len(v) for v in high_groups.values()) // 3),
                            (lo_obj, "low", sum(len(v) for v in low_groups.values()) // 3)):
        obj["tier"] = tier
        obj["body_triangles"] = tris
        obj["wheelbase_mm"] = 2620
        obj["axle_track_mm"] = 1565
        obj["prototype"] = "Honda CR-V 24G (DBA-RM4) 2012 JDM pre-facelift, K24A 190PS 5AT AWD"
    lo_col.hide_viewport = True
    lo_obj.hide_render = True
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type == "VIEW_3D":
            view = area.spaces.active
            view.shading.color_type = "MATERIAL"
            view.region_3d.view_location = (0, 0, 0.85)
            view.region_3d.view_distance = 6.8
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    for photo in refs.objects:
        photo.data.filepath = "//../" + photo.name + ".png"
    bpy.ops.wm.save_as_mainfile(filepath=str(out_dir / "CR-V.blend"), compress=True)

def export_all(out_dir, m, low_xyz, low_groups, roofline, sideglass):
    import low_poly
    out_dir.mkdir(parents=True, exist_ok=True)
    hi_xyz, hi_groups = high_arrays(m)
    write_mjs(out_dir / "crv-mesh.mjs", hi_xyz, hi_groups, roofline, sideglass, "crvMesh", "高档 smooth-angular")
    write_mjs(out_dir / "crv-low-mesh.mjs", low_xyz, low_groups, None, None, "crvLowMesh", "低档 under-50-tris")
    hi_tris = sum(len(v) for v in hi_groups.values()) // 3
    lo_tris = sum(len(v) for v in low_groups.values()) // 3
    print(f"high body triangles: {hi_tris}, groups:", {g: len(v) // 3 for g, v in hi_groups.items()})
    print(f"low body triangles: {lo_tris} (<50)")
    assert 300 <= hi_tris <= 1200, f"high budget {hi_tris}"
    assert lo_tris < 50, f"low budget {lo_tris}"
    # Paint-group envelope checks (matches tests/vehicle-dimensions.mjs shell.children[0])
    pidx = hi_groups["paint"]
    px = [hi_xyz[i][0] for i in set(pidx)]
    py = [hi_xyz[i][1] for i in set(pidx)]
    pz = [hi_xyz[i][2] for i in set(pidx)]
    ridx = hi_groups["roof"]
    ry = [hi_xyz[i][1] for i in set(ridx)]
    print("high paint bbox mm: length", round(max(pz) - min(pz), 2), "width", round(max(px) - min(px), 2), "roof max y", round(max(ry), 2))
    if bpy is not None:
        run_blender(hi_xyz, hi_groups, low_xyz, low_groups, out_dir)

def main():
    import low_poly
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out_dir = Path(args[0]).resolve() if args else Path("/tmp/crv-out")
    m, F3, W3, F_uv, W_uv = build_shell_and_details()
    add_lamps_and_trim(m)
    m.orient_outward(SHELL - {"glass"})
    verify_shell_python(m)
    F3s = [m.xyz[m.vid(p)] for p in F3]
    W3s = [m.xyz[m.vid(p)] for p in W3]
    roofline = [[round(p[2] / 1000.0, 6), round(p[1] / 1000.0, 6)] for p in F3s]
    sideglass = [[round(p[2] / 1000.0, 6), round(p[1] / 1000.0, 6)] for p in W3s]
    window_test_replica(m, roofline, sideglass)
    low_xyz, low_groups, _ = low_poly.build_low()
    export_all(out_dir, m, low_xyz, low_groups, roofline, sideglass)

if __name__ == "__main__":
    main()
