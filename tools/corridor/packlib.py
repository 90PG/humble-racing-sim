"""RCPK 全国包解码（Python 移植自 061-japan.js nationDecodeRoads）。无模块级副作用。"""
import gzip, struct, json

def rv(u, p):
    s = 0; sh = 0
    while True:
        b = u[p]; p += 1
        s += (b & 127) << sh; sh += 7
        if not (b & 128): break
    return s, p

def zz(s): return -((s + 1) // 2) if s % 2 else s // 2

def decode_roads(u, p):
    n, p = rv(u, p)
    roads = []
    px = pz = py = 0; lastWay = 0
    for _ in range(n):
        d, p = rv(u, p); lastWay += zz(d)
        width, p = rv(u, p)
        flags = u[p]; p += 1
        lanes = u[p]; p += 1
        nameIdx, p = rv(u, p)    # meta.names 下标
        nV, p = rv(u, p)
        pts = []
        for _ in range(nV):
            dx, p = rv(u, p); px += zz(dx)
            dz, p = rv(u, p); pz += zz(dz)
            dy, p = rv(u, p); py += zz(dy)
            _, p = rv(u, p)      # junction key
            pts.append((px, pz, py))
        roads.append((lastWay, width / 10, (flags >> 3) & 15, lanes, pts, nameIdx))
    return roads, p

def load_pack(path, with_elev=True):
    """返回 (meta, roads, elev) 。elev 为 Int16 差分序列（elevGrid[5]=baseline）。"""
    u = gzip.open(path, 'rb').read()
    if not (len(u) > 8 and u[:4] == b'RCPK'):
        return json.loads(u.decode('utf-8')), [], None
    p = 8
    metaLen = struct.unpack_from('<I', u, p)[0]; p += 4
    meta = json.loads(u[p:p + metaLen]); p += metaLen
    elevCount = struct.unpack_from('<I', u, p)[0]; p += 4
    elev = None
    if with_elev and elevCount:
        elev = struct.unpack_from('<%dh' % elevCount, u, p)
    p += elevCount * 2
    roads = []
    if u[4] == 2:
        tOff = struct.unpack_from('<I', u, len(u) - 8)[0]
        n = struct.unpack_from('<I', u, tOff)[0]
        for i in range(n):
            rOff = struct.unpack_from('<I', u, tOff + 4 + i * 40 + 16)[0]
            r, _ = decode_roads(u, rOff)
            roads.extend(r)
    else:
        roads, _ = decode_roads(u, p)
    return meta, roads, elev
