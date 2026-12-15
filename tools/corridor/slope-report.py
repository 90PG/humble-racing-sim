"""第 1 步 · 全国主干走廊坡度清单。

数据源（零新增下载）：
  * 路网：maps/nz-*.gz 的 cls0-2（motorway/trunk/primary），way id 全局去重；
  * 高程：路网 py 不内嵌（全 0），改沿路采样 —— 各区包 meta.elevGrid 内嵌 180m 格优先，
    maps/nz-dem-900.gz（meta.dem900Grid + meta.dem900Data base64 Int16）兜底；
  * 60m 步进重采样 → 250m 滑窗坡度 → 连续超标段合并。
判定口径：T1 = 持续 >6% 且 ≥2km（12m 走廊）；T2 = 持续 >4% 且 ≥4km 且未被 T1 覆盖（30m 升级）。
输出：tools/corridor/slope-report.json + tools/nz-slope-report.md。
"""
import gzip, struct, json, math, sys, os, base64
sys.path.insert(0, os.path.dirname(__file__))
from packlib import load_pack
from collections import defaultdict

G_T1, L_T1 = 0.06, 2000.0        # 走廊级口径：持续 >6% 且串联后 ≥2km
L_T1_SEG = 1000.0                # 单 way 门槛（SH 翻山常被切成 1-2km 短 way，跨 way 串联补足）
G_T2, L_T2 = 0.04, 4000.0
L_T2_SEG = 2000.0
WIN, STEP, SAMPLE = 250.0, 100.0, 60.0

class Grid:
    __slots__ = ('x0','z0','step','nx','nz','base','E')
    def __init__(self, grid, data):
        self.x0, self.z0, self.step, self.nx, self.nz, self.base = grid[:6]
        self.E = data
    def sample(self, x, z):
        gx = (x - self.x0)/self.step; gz = (z - self.z0)/self.step
        ix = int(gx); iz = int(gz)
        if gx < 0 or gz < 0 or ix >= self.nx-1 or iz >= self.nz-1: return None
        f = gx-ix; g = gz-iz
        E = self.E; i = iz*self.nx+ix
        return (self.base + E[i]*(1-f)*(1-g) + E[i+1]*f*(1-g)
                + E[i+self.nx]*(1-f)*g + E[i+self.nx+1]*f*g)

def dem900_grid():
    meta, _, _ = load_pack('maps/nz-dem-900.gz')
    d = meta['dem900Data']
    if isinstance(d, list): d = ''.join(d)  # encode_field 分块（12000 字符/块）
    raw = base64.b64decode(d)
    data = struct.unpack('<%dh' % (len(raw)//2), raw)
    return Grid(meta['dem900Grid'], data)

def main():
    dem = dem900_grid()
    # Regional and trunk roads use the same AEQD frame. Prefer the regional
    # copy for its finer DEM. Check coordinates with harness/nz-road-coordinates.js.
    files = sorted(f for f in os.listdir('maps') if f.startswith('nz-') and f.endswith('.gz')
                   and 'part' not in f and 'dem' not in f and f != 'nz-trunk.gz')
    best = {}
    region_grids = {}
    for f in files:
        meta, roads, elev = load_pack('maps/' + f)
        region = meta.get('id', f[:-3])
        if meta.get('elevGrid') and elev:
            region_grids[region] = Grid(meta['elevGrid'], elev)
        for way, width, cls, lanes, pts, nameIdx in roads:
            if cls > 2: continue
            L = sum(math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]) for i in range(1, len(pts)))
            prev = best.get(way)
            if prev is None or L > prev[0]:
                best[way] = (L, pts, region, 'nation')
    # 未收录在区域包的干线使用全国地形。
    tmeta, troads, telev = load_pack('maps/nz-trunk.gz')
    trunk_grid = None
    if tmeta.get('demGrid'):
        d = tmeta['demData']
        if isinstance(d, list): d = ''.join(d)
        raw = base64.b64decode(d)
        tdata = struct.unpack('<%dh' % (len(raw)//2), raw)
        trunk_grid = Grid(tmeta['demGrid'], tdata)
    trunk_only = 0
    for way, width, cls, lanes, pts, nameIdx in troads:
        if cls > 2 or way in best: continue
        L = sum(math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]) for i in range(1, len(pts)))
        best[way] = (L, pts, 'trunk', 'trunk')
        trunk_only += 1
    dedup_region = defaultdict(float)  # 去重后的各区 cls0-2 长度（trunk 包与区域包大量重叠，不能直接累加）
    for L, pts, region, frame in best.values():
        dedup_region[region] += L

    # 高程采样：全国帧的路扫区域 180m 格，900m 全国格兜底；trunk 帧的路用 trunk 内嵌 1800m 格
    grids = list(region_grids.values())
    def sample(x, z, frame='nation'):
        if frame == 'trunk' and trunk_grid is not None:
            return trunk_grid.sample(x, z)
        for g in grids:
            if g.x0 <= x < g.x0 + g.nx*g.step and g.z0 <= z < g.z0 + g.nz*g.step:
                return g.sample(x, z)
        return dem.sample(x, z)
    print(f"cls0-2 去重 {len(best)} 条 / {sum(v[0] for v in best.values())/1000:.0f} km"
          f"（trunk-only {trunk_only} 条走 trunk 帧）", file=sys.stderr)

    t1_all, t2_all = [], []
    for way, (L, pts, region, frame) in best.items():
        n = len(pts)
        if n < 3: continue  # 长度不过滤——SH 翻山被切成 1-2km 短 way，靠跨 way 串联
        # 沿路 60m 重采样 + 高程采样
        xs=[]; zs=[]; ys=[]
        carry=0.0; px,pz=pts[0][0],pts[0][1]
        xs.append(px); zs.append(pz)
        ys.append(sample(px,pz,frame))
        for i in range(1, n):
            x2,z2=pts[i][0],pts[i][1]
            seg=math.hypot(x2-px,z2-pz)
            if seg<1e-9: continue
            steps=int((carry+seg)//SAMPLE)
            for s in range(1,steps+1):
                t=(s*SAMPLE-carry)/seg
                if t>1: t=1.0
                x=px+(x2-px)*t; z=pz+(z2-pz)*t
                xs.append(x); zs.append(z); ys.append(sample(x,z,frame))
            carry=(carry+seg)-steps*SAMPLE
            px,pz=x2,z2
        if len(ys)<4: continue
        # —— 窗口指标（顶点重采样后等距，SAMPLE 步进）——
        # 窗口坡度 g = |Δy|/dist（DEM 抹平发卡弯后偏保守）；爬升率 c = 窗口内正爬升累计/dist
        # （对坡度起伏不敏感，山路标准口径）。DEM 接缝伪峰（g>25%）视为无效样本。
        m=len(xs)
        dy=[None]*(m-1)
        for i in range(m-1):
            ya,yb=ys[i],ys[i+1]
            if ya is None or yb is None: continue
            dy[i]=yb-ya
        def window(a, b):
            dist=(b-a)*SAMPLE
            if dist < WIN*0.6: return None
            k=a
            net=0.0; up=0.0
            while k<b and k<m-1:
                d=dy[k]
                if d is None: return None
                net+=d
                if d>0: up+=d
                k+=1
            dist=(k-a)*SAMPLE
            if dist < WIN*0.6: return None
            if abs(net)/dist > 0.25: return None  # 接缝伪峰
            return abs(net)/dist, up/dist
        # 爬升率主口径：2km 窗口内正爬升累计 ≥ 阈值（c 与坡度同量纲 m/m），尽量延伸至跌破阈值
        CORR = 2000.0
        nwin = int(CORR/SAMPLE)
        t1_cover=[]
        idx=0
        while idx < m-2:
            w=window(idx, min(m-1, idx+nwin))
            if w is None: idx+=1; continue
            g,c=w
            if c>=G_T1:
                end=idx+nwin
                while end<m-1:
                    w2=window(idx, min(m-1, end+nwin))
                    if w2 is None or w2[1] < G_T1: break
                    end+=nwin
                end=min(end, m-1)
                length=end*SAMPLE-idx*SAMPLE
                w_end=window(idx, min(m-1, end))
                gs=w_end[0] if w_end else g
                t1_cover.append((idx*SAMPLE,end*SAMPLE))
                climb=round(ys[end]-ys[idx],0) if ys[end] is not None and ys[idx] is not None else None
                t1_all.append(dict(way=way,region=region,lenKm=round(length/1000,2),
                    avgG=round(gs*100,1),
                    maxG=round(max((window(j,min(m-1,j+nwin//2))[0] for j in range(idx,end)
                                    if window(j,min(m-1,j+nwin//2)) is not None), default=gs)*100,1),
                    climb=climb,
                    bbox=[min(xs[idx],xs[end-1]),min(zs[idx],zs[end-1]),
                          max(xs[idx],xs[end-1]),max(zs[idx],zs[end-1])]))
                idx=end
                continue
            idx+=1
        # T2 候选（爬升率 ≥4% 持续 ≥2km，未被本 way 的 T1 覆盖）
        idx=0
        while idx < m-2:
            w=window(idx, min(m-1, idx+nwin))
            if w is None: idx+=1; continue
            g,c=w
            if c>=G_T2:
                end=idx+nwin
                while end<m-1:
                    w2=window(idx, min(m-1, end+nwin))
                    if w2 is None or w2[1] < G_T2: break
                    end+=nwin
                end=min(end, m-1)
                length=end*SAMPLE-idx*SAMPLE
                if length>=L_T2_SEG and not any(not (end*SAMPLE<ca or idx*SAMPLE>cb) for ca,cb in t1_cover):
                    w_end=window(idx, min(m-1, end))
                    t2_all.append(dict(way=way,region=region,lenKm=round(length/1000,2),
                        avgG=round((w_end[0] if w_end else g)*100,1),maxG=round(g*100,1),
                        bbox=[min(xs[idx],xs[end-1]),min(zs[idx],zs[end-1]),
                              max(xs[idx],xs[end-1]),max(zs[idx],zs[end-1])]))
                    idx=end
                    continue
            idx+=1

    # —— 跨 way 串联：陡段端点互相 ≤500m 视为同一走廊（SH 翻山被切成短 way）——
    def cluster(segs, gap=500.0, min_total=L_T1):
        parent={}
        def find(i):
            while parent[i]!=i: parent[i]=parent[parent[i]]; i=parent[i]
            return i
        def union(i,j):
            parent[find(i)]=find(j)
        for i in range(len(segs)): parent[i]=i
        ends=[]
        for i,s in enumerate(segs):
            b=s['bbox']
            # 端点 = bbox 角落里离起点/终点最近的两个（bbox 太粗，直接用四角近似端点集）
            corners=[(b[0],b[1]),(b[0],b[3]),(b[2],b[1]),(b[2],b[3])]
            ends.append(corners)
        for i in range(len(segs)):
            for j in range(i+1,len(segs)):
                if any(math.hypot(ci[0]-cj[0],ci[1]-cj[1])<=gap for ci in ends[i] for cj in ends[j]):
                    union(i,j)
        groups={}
        for i in range(len(segs)): groups.setdefault(find(i),[]).append(i)
        out=[]
        for idxs in groups.values():
            total=sum(segs[i]['lenKm'] for i in idxs)
            if total*1000 < min_total: continue
            members=[segs[i] for i in idxs]
            xs0=min(m['bbox'][0] for m in members); zs0=min(m['bbox'][1] for m in members)
            xs1=max(m['bbox'][2] for m in members); zs1=max(m['bbox'][3] for m in members)
            ml=max(members,key=lambda m:m['lenKm'])
            out.append(dict(region=members[0]['region'],lenKm=round(total,2),
                avgG=max(m['avgG'] for m in members),maxG=max(m['maxG'] for m in members),
                ways=[m['way'] for m in members],bbox=[xs0,zs0,xs1,zs1],members=len(members)))
        return out

    corridors=cluster(t1_all)
    t2_corridors=cluster(t2_all,gap=500.0,min_total=L_T2)
    t2_corridors=[c for c in t2_corridors
                  if not any(not (c['bbox'][2]<t['bbox'][0] or c['bbox'][0]>t['bbox'][2]
                                  or c['bbox'][3]<t['bbox'][1] or c['bbox'][1]>t['bbox'][3])
                             for t in corridors)]
    corridors.sort(key=lambda s:-s['lenKm'])
    t2_corridors.sort(key=lambda s:-s['lenKm'])
    t1_km=sum(s['lenKm'] for s in corridors)
    t2_km=sum(s['lenKm'] for s in t2_corridors)
    total_km=sum(dedup_region.values())/1000
    json.dump(dict(t1=corridors,t2=t2_corridors),open('tools/corridor/slope-report.json','w'),ensure_ascii=False)
    with open('tools/nz-slope-report.md','w') as f:
        f.write("# 全国主干走廊坡度清单\n\n")
        f.write("本表按粗网格坡度筛选连续走廊，一条走廊可包含多条 OSM 道路。游戏路面复测按道路编号计数，"
                "结果见[全国验收记录](nz-map-roadmap.md)及 `.map-cache/road-dem/road-grades.json`。\n\n")
        f.write(f"数据：路网 cls0-2 去重 {total_km:.0f} km；高程=区内 180m 格（缺失处 900m 全国格）。\n")
        f.write(f"口径：单 way 持续>6% 且≥1km → 跨 way 串联（端点 ≤500m）→ 走廊总长 ≥2km 计入 T1；"
                f"T2=持续>4% 且串联 ≥4km 且未与 T1 重叠。滑窗 {WIN:.0f}m。\n\n## 结论\n\n")
        f.write(f"- **T1：{len(corridors)} 条走廊 / {t1_km:.0f} km**（占主干 {t1_km/total_km*100:.0f}%）"
                f"→ 12m 走廊净面积 ≈ {t1_km*0.3:.0f} km² → gz ≈ {t1_km*0.3*8/1000:.0f} MB\n")
        f.write(f"- T2：{len(t2_corridors)} 条 / {t2_km:.0f} km → 30m 升级 ≈ {t2_km*0.6*0.4/1000:.1f} MB\n\n")
        f.write("## T1 走廊 Top 50（按长度）\n\n| 地区 | 串联长度km | 峰坡% | way数 | bbox x0,z0,x1,z1 |\n|---|---|---|---|---|\n")
        for s in corridors[:50]:
            b=s['bbox']; f.write(f"| {s['region']} | {s['lenKm']} | {s['maxG']} | {s['members']} | {b[0]:.0f},{b[1]:.0f},{b[2]:.0f},{b[3]:.0f} |\n")
    print(f"T1: {len(corridors)} 条 {t1_km:.0f} km | T2: {len(t2_corridors)} 条 {t2_km:.0f} km")

if __name__=='__main__':
    main()
