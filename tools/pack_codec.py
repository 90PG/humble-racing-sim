"""地图包二进制容器 RCPK v1/v2（日本/新西兰全国包与单城包共用）。

包内 JSON 里的坐标本来就是整米（x/z）、0.1m（y）的量化整数，JSON+gzip 的体积大头是
十进制文本与重复键名；列式 varint 把每条路压成「增量坐标 + 位打包头」，实测 ÷1.8～2.0。

布局 v1（全部小端）：
    'RCPK' | u8 ver=1 | 3B 保留
    u32 metaLen | meta JSON（除 roads/buildings/elevData 外的全部字段）
    u32 elevCount | elevCount×int16（相对基线差分，grid[5] 为基线；无地形则 0）
    roads:   uv nRoads, 每行 [sv wayIdΔ, uv width×10, u8 flags, u8 lanes, uv nameIdx, uv nV,
                              每顶点 sv Δx, sv Δz, sv Δy(0.1m), uv keyDeltaOrZero]
             flags = (structure+1)&3 | oneway<<2 | min(rank,15)<<3
             key：0=无 key；否则 zigzag(与上一个非零 key 的差分)+1
    buildings: uv nB, 每行 [sv Δx, sv Δz, uv w, uv d, uv h, u8 angle]

布局 v2（空间分块；干线/県包部署用，运行时只解玩家周边的块）：
    'RCPK' | u8 ver=2 | 3B 保留 | u32 metaLen | meta | u32 elevCount | int16[]
    block[0..n-1]:  uv nRoads, 道路流（状态归零）; uv nB, 建筑流（状态归零）
    table: u32 nBlocks, 每块 40B:
           i32 x0,z0,x1,z1  块足迹（该块道路/建筑 bbox 并集；查询框只和足迹相交）
           u32 rOff,rBytes,bOff,bBytes  块道路/建筑字节段绝对偏移与长度
           u32 nRoads,nBuildings
    末尾 8B: u32 tableOff | 'BLKT'

    每条路/建筑只进一个块（按 bbox 中心/点所在格），**不复制**；块足迹=块内所有元素 bbox 并集，
    所以「路几何穿过查询框 ⇒ 那条路所在块的足迹必然与查询框相交 ⇒ 该块必被选中」——局部解码
    仍然完整，跨块道路不会被切掉。块边长默认 12km（footprint 会略外扩）。
"""

import base64
import gzip
import json
import struct

MAGIC = b"RCPK"
VERSION = 1
VERSION_SECTOR = 2
TABLE_MAGIC = b"BLKT"
BLOCK_SIZE = 12000

# SKPV v1：着色层独立容器（OSM 土地面/水系/铁路，与 RCPK 主包分离演进，互不阻塞）。
# 布局（全部小端，镜像 RCPK v2 纪律）：
#   'SKPV' | u8 ver=1 | 3B 保留
#   u32 metaLen | meta JSON（palette/names/stations/bounds 等全部小字段；坐标整米）
#   block[0..n-1]:  uv nFaces, 面流（每面 [u8 palette, u8 nRings, 每 (1+holes) 环: uv nV, sv Δx, sv Δz…，
#                   首环=外环、其余=内环；坐标状态归零]）; uv nLines, 线流（每线 [u8 type, u8 width(0.5m 步进),
#                   uv nV, sv Δx, sv Δz…]）
#   table: u32 nBlocks, 每块 40B:
#          i32 x0,z0,x1,z1  块足迹（成员 bbox 并集；面按外环 bbox 中心入块、线按几何 bbox 中心入块，
#          「几何穿过查询框 ⇒ 所在块足迹必与查询框相交」与 RCPK v2 同一保证）
#          u32 fOff,fBytes,lOff,lBytes | u32 nFaces,nLines
#   末尾 8B: u32 tableOff | 'SKTB'
# y 一概不存：渲染时按 N.terrain 采样贴地（面 +0.25 抬升、水面 -0.35、线 +0.15）。
SKPV_MAGIC = b"SKPV"
SKPV_VERSION = 1
SKPV_TABLE_MAGIC = b"SKTB"
SKPV_BLOCK = 12000


class Writer:
    def __init__(self, cap=1 << 20):
        self.b = bytearray()

    def u8(self, v):
        self.b.append(v & 0xFF)

    def u32(self, v):
        self.b += struct.pack("<I", v)

    def uv(self, v):
        b = self.b
        v = int(v)
        while v > 0x7F:
            b.append((v & 0x7F) | 0x80)
            v >>= 7
        b.append(v)

    def sv(self, v):
        v = int(v)
        self.uv(v * 2 if v >= 0 else -v * 2 - 1)

    def raw(self, data):
        self.b += data


def _elev_bytes(data):
    chunks = data.get("elevData")
    if not chunks:
        return b"", 0
    if isinstance(chunks, str):
        chunks = [chunks]
    if isinstance(chunks[0], (int, float)):
        # decode_pack 回读形态（int16 值列表）→ 直接打包，供 terrain 二次改写
        import array
        arr = array.array("h", [int(v) for v in chunks])
        return arr.tobytes(), len(arr)
    raw = base64.b64decode("".join(chunks))
    return raw, len(raw) // 2


def _write_roads(w, roads):
    """全部道路流（v1 与 v2 块同构；块内状态从 0 起）。"""
    w.uv(len(roads))
    px = pz = py = last_key = last_way = 0
    for row in roads:
        way, name_idx, width, structure, rank, oneway, lanes, pts = row
        w.sv(way - last_way)
        last_way = way
        w.uv(round(width * 10))
        w.u8(((structure + 1) & 3) | ((1 if oneway else 0) << 2) | (min(rank, 15) << 3))
        w.u8(min(lanes, 255))
        w.uv(name_idx)
        w.uv(len(pts) // 4)
        for k in range(0, len(pts), 4):
            x, z, y, key = pts[k], pts[k + 1], pts[k + 2], pts[k + 3]
            # RCPK stores whole metres. Quantize the absolute coordinates
            # before differencing, so fractional steps cannot accumulate drift.
            x, z = round(x), round(z)
            yi = int(round(y * 10))
            w.sv(x - px)
            w.sv(z - pz)
            w.sv(yi - py)
            px, pz, py = x, z, yi
            if key:
                d = key - last_key
                w.uv((d * 2 if d >= 0 else -d * 2 - 1) + 1)
                last_key = key
            else:
                w.uv(0)


def _write_buildings(w, buildings):
    w.uv(len(buildings))
    bx = bz = 0
    for b in buildings:
        x, z, bw, bd, bh, ang = b
        x, z = round(x), round(z)
        w.sv(x - bx)
        w.sv(z - bz)
        bx, bz = x, z
        w.uv(bw)
        w.uv(bd)
        w.uv(max(0, bh))
        w.u8(int(round(ang / (2 * 3.141592653589793) * 256)) % 256)


def _road_bbox(pts):
    xs, zs = pts[0::4], pts[1::4]
    return min(xs), min(zs), max(xs), max(zs)


def _group_blocks(roads, buildings, block):
    """按元素中心/点落格；块足迹=块内 bbox 并集（长路撑出的外扩也写进足迹，保证选中完整）。"""
    rb = {}
    for row in roads:
        x0, z0, x1, z1 = _road_bbox(row[7])
        key = (int((x0 + x1) // (2 * block)), int((z0 + z1) // (2 * block)))
        e = rb.get(key)
        if e is None:
            rb[key] = e = {"roads": [], "blds": [],
                           "bb": [x0, z0, x1, z1]}
        e["roads"].append(row)
        bb = e["bb"]
        if x0 < bb[0]: bb[0] = x0
        if z0 < bb[1]: bb[1] = z0
        if x1 > bb[2]: bb[2] = x1
        if z1 > bb[3]: bb[3] = z1
    for b in buildings:
        x, z = b[0], b[1]
        key = (int(x // block), int(z // block))
        e = rb.get(key)
        if e is None:
            rb[key] = e = {"roads": [], "blds": [], "bb": [x, z, x, z]}
        e["blds"].append(b)
        bb = e["bb"]
        if x < bb[0]: bb[0] = x
        if z < bb[1]: bb[1] = z
        if x > bb[2]: bb[2] = x
        if z > bb[3]: bb[3] = z
    return rb


def encode_pack(data, block=0):
    """dict（road rows 已是 serialize_rows 的扁平形态）→ RCPK 字节串（未压缩）。

    block>0 时输出 v2 空间分块容器（默认 12km 块）；0 保持 v1。
    """
    meta = {k: v for k, v in data.items() if k not in ("roads", "buildings", "elevData")}
    meta_bytes = json.dumps(meta, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    elev_raw, elev_count = _elev_bytes(data)
    w = Writer(1 << 20)
    w.raw(MAGIC)
    w.u8(VERSION_SECTOR if block > 0 else VERSION)
    w.raw(b"\0\0\0")
    w.u32(len(meta_bytes))
    w.raw(meta_bytes)
    w.u32(elev_count)
    w.raw(elev_raw)

    if block <= 0:
        _write_roads(w, data.get("roads") or [])
        _write_buildings(w, data.get("buildings") or [])
        return bytes(w.b)

    groups = _group_blocks(data.get("roads") or [], data.get("buildings") or [], block)
    entries = []
    for key in sorted(groups):
        g = groups[key]
        bw = Writer(1 << 16)
        _write_roads(bw, g["roads"])
        road_off = len(w.b)
        w.raw(bw.b)
        bb = Writer(1 << 12)
        _write_buildings(bb, g["blds"])
        bld_off = len(w.b)
        w.raw(bb.b)
        entries.append((g["bb"], road_off, len(bw.b), bld_off, len(bb.b),
                        len(g["roads"]), len(g["blds"])))
    table_off = len(w.b)
    w.u32(len(entries))
    for (bb, ro, rn, bo, bn, nr, nb) in entries:
        w.b += struct.pack("<iiiiIIIIII", *map(round, bb), ro, rn, bo, bn, nr, nb)
    w.u32(table_off)
    w.raw(TABLE_MAGIC)
    return bytes(w.b)


def pack_gz(data, level=9, block=0):
    return gzip.compress(encode_pack(data, block), level, mtime=0)


def pack_size(data, block=0):
    return len(pack_gz(data, block))


def write_pack(path, data, block=0):
    path.parent.mkdir(parents=True, exist_ok=True)
    blob = pack_gz(data, 9, block)
    path.write_bytes(blob)
    return len(blob)


def _road_decoder(blob, p):
    def rv():
        nonlocal p
        shift = value = 0
        while True:
            b = blob[p]
            p += 1
            value |= (b & 0x7F) << shift
            if not b & 0x80:
                break
            shift += 7
        return -((value + 1) // 2) if value & 1 else value // 2

    def ruv():
        nonlocal p
        shift = value = 0
        while True:
            b = blob[p]
            p += 1
            value |= (b & 0x7F) << shift
            if not b & 0x80:
                break
            shift += 7
        return value

    n = ruv()
    roads = []
    px = pz = py = last_key = last_way = 0
    for _ in range(n):
        last_way += rv()
        width = ruv() / 10
        flags = blob[p]
        p += 1
        lanes = blob[p]
        p += 1
        name_idx = ruv()
        nv = ruv()
        pts = []
        for _ in range(nv):
            px += rv()
            pz += rv()
            py += rv()
            kv = ruv()
            key = 0
            if kv:
                s = kv - 1
                d = -((s + 1) // 2) if s & 1 else s // 2
                last_key += d
                key = last_key
            pts += [px, pz, py / 10, key]
        roads.append([last_way, name_idx, width, (flags & 3) - 1, (flags >> 3) & 15, (flags >> 2) & 1, lanes, pts])
    return roads, p


def _building_decoder(blob, p):
    def rv():
        nonlocal p
        shift = value = 0
        while True:
            b = blob[p]
            p += 1
            value |= (b & 0x7F) << shift
            if not b & 0x80:
                break
            shift += 7
        return -((value + 1) // 2) if value & 1 else value // 2

    def ruv():
        nonlocal p
        shift = value = 0
        while True:
            b = blob[p]
            p += 1
            value |= (b & 0x7F) << shift
            if not b & 0x80:
                break
            shift += 7
        return value

    nb = ruv()
    buildings = []
    bx = bz = 0
    for _ in range(nb):
        bx += rv()
        bz += rv()
        bw, bd, bh = ruv(), ruv(), ruv()
        ang = blob[p] / 256 * 2 * 3.141592653589793
        p += 1
        buildings.append([bx, bz, bw, bd, bh, ang])
    return buildings, p


def read_sectors(blob):
    """v2 表头 + 块表（不解道路/建筑）。v1 返回 None。"""
    if blob[:4] != MAGIC or blob[4] != VERSION_SECTOR:
        return None
    p = 8
    meta_len = struct.unpack_from("<I", blob, p)[0]
    p += 4
    meta = json.loads(blob[p:p + meta_len])
    p += meta_len
    elev_count = struct.unpack_from("<I", blob, p)[0]
    p += 4
    elev = list(struct.unpack_from("<%dh" % elev_count, blob, p)) if elev_count else None
    p += elev_count * 2
    table_off = struct.unpack_from("<I", blob, len(blob) - 8)[0]
    assert blob[len(blob) - 4:] == TABLE_MAGIC
    n = struct.unpack_from("<I", blob, table_off)[0]
    table = []
    o = table_off + 4
    for _ in range(n):
        x0, z0, x1, z1, ro, rn, bo, bn, nr, nb = struct.unpack_from("<iiiiIIIIII", blob, o)
        table.append({"bounds": [x0, z0, x1, z1], "rOff": ro, "rBytes": rn,
                      "bOff": bo, "bBytes": bn, "roads": nr, "buildings": nb})
        o += 40
    return {"meta": meta, "elev": elev, "table": table, "elevStart": p}


def decode_pack(blob, query=None, sectors=None):
    """测试/工具用解码器（与 061-japan.js nationDecodePack 逐字段对齐）。

    query=(x0,z0,x1,z1) 时只解足迹与查询框相交的块（v2；v1 全量）。
    """
    assert blob[:4] == MAGIC
    if blob[4] == VERSION_SECTOR:
        info = sectors or read_sectors(blob)
        assert info is not None
        roads, buildings = [], []
        for e in info["table"]:
            if query is not None:
                b = e["bounds"]
                if b[2] < query[0] or b[0] > query[2] or b[3] < query[1] or b[1] > query[3]:
                    continue
            r, _ = _road_decoder(blob, e["rOff"])
            blds, _ = _building_decoder(blob, e["bOff"])
            roads += r
            buildings += blds
        out = dict(info["meta"])
        out["roads"] = roads
        out["buildings"] = buildings
        if info["elev"] is not None:
            out["elevData"] = info["elev"]
        return out

    p = 8
    meta_len = struct.unpack_from("<I", blob, p)[0]
    p += 4
    meta = json.loads(blob[p:p + meta_len])
    p += meta_len
    elev_count = struct.unpack_from("<I", blob, p)[0]
    p += 4
    elev = list(struct.unpack_from("<%dh" % elev_count, blob, p)) if elev_count else None
    p += elev_count * 2
    roads, p = _road_decoder(blob, p)
    buildings, p = _building_decoder(blob, p)
    out = dict(meta)
    out["roads"] = roads
    out["buildings"] = buildings
    if elev is not None:
        out["elevData"] = elev
    return out


# —— v2 容器级拆分（公开站单文件上限用）：每片=完整合法 v2 包，内容零丢失零复制 ——

def _read_header(blob):
    """头部（魔数+meta+elev 段）原样字节与 elev 段结束偏移。meta 不重序列化，逐字节同源。"""
    if blob[:4] != MAGIC or blob[4] != VERSION_SECTOR:
        raise ValueError("split 只支持 v2 容器")
    meta_len = struct.unpack_from("<I", blob, 8)[0]
    p = 12 + meta_len
    elev_count = struct.unpack_from("<I", blob, p)[0]
    return blob[:p + 4 + elev_count * 2]


def split_pack(src, max_gz_bytes):
    """把 >max_gz_bytes 的 v2 包按块表拆成若干 ≤max_gz_bytes 的完整包（gzip 后实测为准）。

    每片自带完整头部+块表（meta 逐字节同源），块负载原样搬移、偏移按片内绝对值重写；
    「每条路/建筑只进一个块」保证 Σ片 == 原包。返回 [(suffix, gz_bytes), ...]，suffix 从 -1 起。
    """
    blob = gzip.decompress(src)
    header = _read_header(blob)
    info = read_sectors(blob)
    table = info["table"]
    table_payloads = [(e, (blob[e["rOff"]:e["rOff"] + e["rBytes"]],
                           blob[e["bOff"]:e["bOff"] + e["bBytes"]])) for e in table]

    def build(groups):
        out = []
        for group in groups:
            w = bytearray(header)
            entries = []
            for e, (rb, bb) in group:
                ro = len(w)
                w += rb
                bo = len(w)
                w += bb
                entries.append((e["bounds"], ro, len(rb), bo, len(bb), e["roads"], e["buildings"]))
            table_off = len(w)
            w += struct.pack("<I", len(entries))
            for (bb, ro, rn, bo, bn, nr, nb) in entries:
                w += struct.pack("<iiiiIIIIII", bb[0], bb[1], bb[2], bb[3], ro, rn, bo, bn, nr, nb)
            w += struct.pack("<I", table_off)
            w += TABLE_MAGIC
            out.append(bytes(w))
        return out

    k = max(2, -(-len(src) // max_gz_bytes))  # gz 尺寸估片数；负载按未压缩切，压完实测超限再加片
    while True:
        budget = sum(len(rb) + len(bb) for _, (rb, bb) in table_payloads) / k * 1.05
        groups, cur, used = [], [], 0
        for tp in table_payloads:
            e, (rb, bb) = tp
            sz = len(rb) + len(bb)
            if cur and used + sz > budget:
                groups.append(cur)
                cur, used = [], 0
            cur.append(tp)
            used += sz
        if cur:
            groups.append(cur)
        if len(groups) > k:  # 单块就超预算的兜底：按实际组数重跑
            k = len(groups)
            continue
        gz = [gzip.compress(b, 9, mtime=0) for b in build(groups)]
        if all(len(g) <= max_gz_bytes for g in gz):
            return [(f"-{i + 1}", g) for i, g in enumerate(gz)]
        k += 1


def split_pack_file(src_path, out_stem, max_gz_bytes):
    """split_pack 落盘版：<out_stem>-N.gz。返回 [(path, bytes), ...]。"""
    import pathlib
    out_stem = pathlib.Path(out_stem)
    out_stem.parent.mkdir(parents=True, exist_ok=True)
    result = []
    for suffix, g in split_pack(pathlib.Path(src_path).read_bytes(), max_gz_bytes):
        p = out_stem.with_name(out_stem.name + suffix + ".gz")
        p.write_bytes(g)
        result.append((p, len(g)))
    return result


def reblock(src, block=12000):
    """v1 整包 → v2 分块容器（内容零变化：行结构同构，量化 round-trip 精确）。

    运行时 v2 県包按窗口解块（JAPAN_BUILD_R），稠密県（埼玉 420 万栋）不再全量常驻；
    也是 split_pack 的前置——拆分只支持 v2。已是 v2 原样返回。
    """
    blob = gzip.decompress(src)
    if blob[:4] == MAGIC and blob[4] == VERSION_SECTOR:
        return src
    data = decode_pack(blob)
    return gzip.compress(encode_pack(data, block), 9, mtime=0)


def reblock_file(src_path, block=12000):
    """reblock 落盘版：原路径原子覆盖（tmp+rename）。返回 (path, gz_bytes)。"""
    import os
    import pathlib
    src_path = pathlib.Path(src_path)
    gz = reblock(src_path.read_bytes(), block)
    tmp = src_path.with_suffix(".tmp")
    tmp.write_bytes(gz)
    os.replace(tmp, src_path)
    return src_path, gz


if __name__ == "__main__":
    import sys
    args = sys.argv[1:]
    if args and args[0] == "reblock":
        for f in args[1:]:
            p, gz = reblock_file(f)
            print(f"{p}: {len(gz) / 1048576:.1f} MB (v2)")
    elif args and args[0] == "split":
        stem = args[2].removesuffix(".gz")
        max_mb = int(args[3]) * 1024 * 1024 if len(args) > 3 else 24 * 1024 * 1024
        for p, n in split_pack_file(args[1], stem, max_mb):
            print(f"{p}: {n / 1048576:.1f} MB")
    else:
        print("用法: pack_codec.py reblock <包.gz...> | split <包.gz> <输出stem> [单片上限MB]")


# —— SKPV 着色层容器（编码 + 解码；JS 侧 nationSkinDecode 与 verify.js 同帧对齐）——

def _group_skin(faces, lines, block):
    """面按外环 bbox 中心、线按几何 bbox 中心入块；块足迹=成员 bbox 并集。"""
    groups = {}

    def slot(gx, gz):
        return groups.setdefault((gx, gz), {"faces": [], "lines": []})

    for f in faces:
        ring = f[1]
        xs, zs = ring[0::2], ring[1::2]
        x0, z0, x1, z1 = min(xs), min(zs), max(xs), max(zs)
        gx, gz = int((x0 + x1) // (2 * block)), int((z0 + z1) // (2 * block))
        slot(gx, gz)["faces"].append((f, (x0, z0, x1, z1)))
    for line in lines:
        flat = line[2]
        xs, zs = flat[0::2], flat[1::2]
        x0, z0, x1, z1 = min(xs), min(zs), max(xs), max(zs)
        gx, gz = int((x0 + x1) // (2 * block)), int((z0 + z1) // (2 * block))
        slot(gx, gz)["lines"].append((line, (x0, z0, x1, z1)))
    return groups


def encode_skin(data, block=SKPV_BLOCK):
    w = Writer()
    w.raw(SKPV_MAGIC)
    w.u8(SKPV_VERSION)
    w.raw(b"\0\0\0")
    meta = {k: v for k, v in data.items() if k not in ("faces", "lines")}
    meta_json = json.dumps(meta, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").encode("utf-8")
    w.u32(len(meta_json))
    w.raw(meta_json)
    base = len(w.b)  # 流段绝对偏移基线（表内记录文件内绝对偏移，与解码器一致）
    body = bytearray()
    table = []
    groups = _group_skin(data.get("faces") or [], data.get("lines") or [], block)
    for gx, gz in sorted(groups):
        g = groups[(gx, gz)]
        fw, lw = Writer(), Writer()
        fw.uv(len(g["faces"]))
        px = pz = 0
        for f, _bbox in g["faces"]:
            pid, rings = f[0], f[1:]
            fw.u8(pid)
            fw.u8(len(rings))
            for ring in rings:
                fw.uv(len(ring) // 2)
                for i in range(0, len(ring), 2):
                    x, z = int(ring[i]), int(ring[i + 1])
                    fw.sv(x - px)
                    fw.sv(z - pz)
                    px, pz = x, z
        lw.uv(len(g["lines"]))
        px = pz = 0
        for line, _bbox in g["lines"]:
            typ, width, flat = line[0], line[1], line[2]
            lw.u8(typ)
            lw.u8(width)
            lw.uv(len(flat) // 2)
            for i in range(0, len(flat), 2):
                x, z = int(flat[i]), int(flat[i + 1])
                lw.sv(x - px)
                lw.sv(z - pz)
                px, pz = x, z
        bx0 = min([b[0] for _, b in g["faces"]] + [b[0] for _, b in g["lines"]])
        bz0 = min([b[1] for _, b in g["faces"]] + [b[1] for _, b in g["lines"]])
        bx1 = max([b[2] for _, b in g["faces"]] + [b[2] for _, b in g["lines"]])
        bz1 = max([b[3] for _, b in g["faces"]] + [b[3] for _, b in g["lines"]])
        f_off = base + len(body)
        body += fw.b
        l_off = base + len(body)
        body += lw.b
        table.append(struct.pack("<iiiiIIIIII", int(bx0), int(bz0), int(bx1), int(bz1),
                                 f_off, len(fw.b), l_off, len(lw.b), len(g["faces"]), len(g["lines"])))
    w.raw(body)
    table_off = len(w.b)
    w.u32(len(table))
    for entry in table:
        w.raw(entry)
    w.u32(table_off)
    w.raw(SKPV_TABLE_MAGIC)
    return bytes(w.b)


def skin_pack_gz(data, block=SKPV_BLOCK):
    return gzip.compress(encode_skin(data, block), 9, mtime=0)


class _SkinVarints:
    """SKPV 流内 varint 读取（与 _road_decoder 的 rv/ruv 同 zigzag 口径）。"""

    def __init__(self, blob, p, end=None):
        self.blob, self.p, self.end = blob, p, end

    def uv(self):
        shift = value = 0
        while True:
            b = self.blob[self.p]
            self.p += 1
            value |= (b & 0x7F) << shift
            if not b & 0x80:
                break
            shift += 7
        return value

    def sv(self):
        v = self.uv()
        return -((v + 1) // 2) if v & 1 else v // 2


def _skin_face_decoder(blob, p):
    v = _SkinVarints(blob, p)
    faces = []
    px = pz = 0
    for _ in range(v.uv()):
        pid = blob[v.p]
        v.p += 1
        n_rings = blob[v.p]
        v.p += 1
        rings = []
        for _ in range(n_rings):
            flat = []
            for _ in range(v.uv()):
                px += v.sv()
                pz += v.sv()
                flat += [px, pz]
            rings.append(flat)
        faces.append([pid] + rings)
    return faces, v.p


def _skin_line_decoder(blob, p):
    v = _SkinVarints(blob, p)
    lines = []
    px = pz = 0
    for _ in range(v.uv()):
        typ = blob[v.p]
        v.p += 1
        width = blob[v.p]
        v.p += 1
        flat = []
        for _ in range(v.uv()):
            px += v.sv()
            pz += v.sv()
            flat += [px, pz]
        lines.append([typ, width, flat])
    return lines, v.p


def read_skin_sectors(blob):
    """SKPV 表头 + 块表（不解流）。非 SKPV 返回 None。"""
    if blob[:4] != SKPV_MAGIC or blob[4] != SKPV_VERSION:
        return None
    p = 8
    meta_len = struct.unpack_from("<I", blob, p)[0]
    p += 4
    meta = json.loads(blob[p:p + meta_len])
    p += meta_len
    table_off = struct.unpack_from("<I", blob, len(blob) - 8)[0]
    assert blob[len(blob) - 4:] == SKPV_TABLE_MAGIC
    n = struct.unpack_from("<I", blob, table_off)[0]
    table = []
    o = table_off + 4
    for _ in range(n):
        x0, z0, x1, z1, fo, fb, lo, lb, nf, nl = struct.unpack_from("<iiiiIIIIII", blob, o)
        table.append({"bounds": [x0, z0, x1, z1], "fOff": fo, "fBytes": fb,
                      "lOff": lo, "lBytes": lb, "faces": nf, "lines": nl})
        o += 40
    return {"meta": meta, "table": table}


def decode_skin(blob, query=None, sectors=None):
    """SKPV 测试/工具解码（JS nationSkinDecode 同字段对齐）。query=(x0,z0,x1,z1) 只解相交块。"""
    assert blob[:4] == SKPV_MAGIC
    info = sectors or read_skin_sectors(blob)
    faces, lines = [], []
    for e in info["table"]:
        if query is not None:
            b = e["bounds"]
            if b[2] < query[0] or b[0] > query[2] or b[3] < query[1] or b[1] > query[3]:
                continue
        faces += _skin_face_decoder(blob, e["fOff"])[0]
        lines += _skin_line_decoder(blob, e["lOff"])[0]
    out = dict(info["meta"])
    out["faces"] = faces
    out["lines"] = lines
    return out
