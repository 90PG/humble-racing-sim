"""并行同等级车道分离（泛用规则；NZ 地面路门控内使用）。

OSM 把双向车道拆成两条 way 时，中线间距常小于两半宽之和——惠灵顿城市高速实测
仅 8.3m，而 7.4m+11.0m 的路缘各向外 9.2m，重叠 ~1m；叠加两幅路 1.5m 的真实高差，
重叠带渲染成一条可以开上去的假中隔带。现实里这里是隔离护墩，不产缝。

规则：同 rank、同 structure 的地面路对，若沿 ≥min_run 米的一致平行段内中线横向
距离 < 半宽和-tol，把两条中线沿各自远离对方的法向各推开一半缺口
（半宽和+gap-实测距）。重叠段核心内的共享节点视为真实相连（匝道口/合流），
整对跳过；两端 taper 渐出，端点共享节点永不移动——焊接面不受影响。
"""

import math
from collections import defaultdict


def separate(items, *, gap=1.4, min_run=35.0, step=10.0, tol=0.3, taper=40.0):
    """items: [{id,width,rank,ground,verts:[(x,z,key)|None]}] —— 原地改 x,z。

    verts 第三元 key 非 None = 共享节点（永不移动）；key=None = 内部点。
    返回被挪过的 way id 集合。
    """
    moved = set()
    by_rank = defaultdict(list)
    for item in items:
        if item["ground"]:
            by_rank[item["rank"]].append(item)
    for rank, group in by_rank.items():
        if len(group) < 2:
            continue
        boxes = []
        for item in group:
            xs = [v[0] for v in item["verts"]]
            zs = [v[1] for v in item["verts"]]
            boxes.append((min(xs), min(zs), max(xs), max(zs)))
        for a in range(len(group)):
            for b in range(a + 1, len(group)):
                A, B = group[a], group[b]
                ax0, az0, ax1, az1 = boxes[a]
                bx0, bz0, bx1, bz1 = boxes[b]
                if ax0 > bx1 or ax1 < bx0 or az0 > bz1 or az1 < bz0:
                    continue
                if _separate_pair(A, B, gap=gap, min_run=min_run, step=step,
                                  tol=tol, taper=taper):
                    moved.add(A["id"])
                    moved.add(B["id"])
    return moved


def _chain(verts):
    out, total = [], 0.0
    for p, q in zip(verts, verts[1:]):
        dx, dz = q[0] - p[0], q[1] - p[1]
        d = math.hypot(dx, dz)
        if d < .05:
            continue
        out.append((p[0], p[1], q[0], q[1], d, dx / d, dz / d))
        total += d
    return out, total


def _point_at(segs, s):
    for ax, az, bx, bz, d, ux, uz in segs:
        if s <= d:
            return (ax + (bx - ax) * (s / d), az + (bz - az) * (s / d), ux, uz)
        s -= d
    ax, az, bx, bz, d, ux, uz = segs[-1]
    return (bx, bz, ux, uz)


def _nearest(segs, px, pz):
    best = None
    for ax, az, bx, bz, d, ux, uz in segs:
        t = max(0.0, min(1.0, ((px - ax) * ux + (pz - az) * uz) / d)) if d else 0.0
        cx, cz = ax + (bx - ax) * t, az + (bz - az) * t
        d2 = (cx - px) ** 2 + (cz - pz) ** 2
        if best is None or d2 < best[0]:
            best = (d2, cx, cz, ux, uz)
    return best


def _station(segs, x, z):
    best, station, walked = None, 0.0, 0.0
    for ax, az, bx, bz, d, ux, uz in segs:
        t = max(0.0, min(1.0, ((x - ax) * ux + (z - az) * uz) / d)) if d else 0.0
        cx, cz = ax + (bx - ax) * t, az + (bz - az) * t
        d2 = (cx - x) ** 2 + (cz - z) ** 2
        if best is None or d2 < best:
            best = d2
            station = walked + t * d
        walked += d
    return station


def _taper(head, tail, taper):
    t = min(1.0, min(head, tail) / taper) if taper > 0 else 1.0
    return t * t * (3 - 2 * t)


def _separate_pair(A, B, *, gap, min_run, step, tol, taper):
    segA, lenA = _chain(A["verts"])
    segB, lenB = _chain(B["verts"])
    if lenA < min_run or lenB < min_run:
        return False
    half_sum = (A["width"] + B["width"]) / 2
    need = half_sum - tol
    if need <= 0:
        return False
    samples, s = [], 0.0
    while s <= lenA:
        px, pz, ux, uz = _point_at(segA, s)
        hit = _nearest(segB, px, pz)
        if hit is not None:
            _, bx, bz, tx, tz = hit
            d = math.hypot(bx - px, bz - pz)
            cross = ux * (bz - pz) - uz * (bx - px)
            samples.append((s, d, 1 if cross > 0 else -1, abs(ux * tx + uz * tz)))
        s += step
    runs, current = [], None
    for s, d, side, cos in samples:
        if d < need and cos >= .85:
            if current and current["side"] == side and s - current["end"] < step * 2.2:
                current["end"] = s
                current["ds"].append(d)
            else:
                if current:
                    runs.append(current)
                current = {"start": s, "end": s, "side": side, "ds": [d]}
        elif current:
            runs.append(current)
            current = None
    if current:
        runs.append(current)
    runs = [r for r in runs if r["end"] - r["start"] >= min_run and len(r["ds"]) >= 3]
    if not runs:
        return False
    run = max(runs, key=lambda r: r["end"] - r["start"])
    ds = sorted(run["ds"])
    delta = half_sum + gap - ds[len(ds) // 2]
    if delta <= .05:
        return False
    # 共享节点落在重叠段核心 = 两路在此真实相连（合流/匝道口），整对跳过。
    core0, core1 = run["start"] + taper, run["end"] - taper
    for verts, segs in ((A["verts"], segA), (B["verts"], segB)):
        for x, z, key in verts:
            if key is None:
                continue
            near = _station(segs, x, z)
            if near is not None and core0 - 4 <= near <= core1 + 4:
                return False
    # 分离方向直接取「A 采样点 → B 最近点」的单位向量（抗反平行法向陷阱：
    # 两条 way 方向相反时各自左/右法向会指向世界同一边）。
    sx = sz = 0.0
    for s, d, side, cos in samples:
        if run["start"] <= s <= run["end"] and d > .05:
            px, pz, _, _ = _point_at(segA, s)
            hit = _nearest(segB, px, pz)
            if hit:
                _, bx, bz, _, _ = hit
                L = math.hypot(bx - px, bz - pz) or 1.0
                sx += (bx - px) / L
                sz += (bz - pz) / L
    L = math.hypot(sx, sz) or 1.0
    sx, sz = sx / L, sz / L
    _shift(A["verts"], segA, run, delta / 2, (-sx, -sz), taper=taper)
    _shift(B["verts"], segB, run, delta / 2, (sx, sz), taper=taper)
    return True


def _shift(verts, segs, run, amount, dirvec, *, taper):
    """顶点沿 dirvec 挪 amount；重叠段核心全额，两端 taper 渐出；共享节点不动。"""
    if amount <= 0:
        return
    dirx, dirz = dirvec
    for v in verts:
        x, z, key = v[0], v[1], v[2]
        if key is not None:
            continue
        s = _station(segs, x, z)
        if s is None or s < run["start"] - taper or s > run["end"] + taper:
            continue
        w = _taper(s - run["start"], run["end"] - s, taper)
        v[0] = x + dirx * amount * w
        v[1] = z + dirz * amount * w
