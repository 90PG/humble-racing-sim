import gzip, struct, json, math, sys

def rv(u,p):
    s=0; sh=0
    while True:
        b=u[p]; p+=1
        s += (b&127) << sh
        sh += 7
        if not (b&128): break
    return s,p

def zz(s):
    return -((s+1)//2) if s%2 else s//2

def decode_roads(u,p):
    n,p = rv(u,p)
    roads=[]
    px=pz=py=0; lastWay=0
    for _ in range(n):
        d,p=rv(u,p); lastWay+=zz(d)
        width,p=rv(u,p)
        flags=u[p]; p+=1
        lanes=u[p]; p+=1
        nameIdx,p=rv(u,p)
        nV,p=rv(u,p)
        pts=[]
        for _ in range(nV):
            dx,p=rv(u,p); px+=zz(dx)
            dz,p=rv(u,p); pz+=zz(dz)
            dy,p=rv(u,p); py+=zz(dy)
            kv,p=rv(u,p)
            pts.append((px,pz,py))
        cls=(flags>>3)&15
        roads.append((lastWay,width/10,cls,lanes,pts))
    return roads,p

def load_pack(path):
    raw=gzip.open(path,'rb').read()
    u=raw
    if not (len(u)>8 and u[0]==0x52 and u[1]==0x43 and u[2]==0x50 and u[3]==0x4b):
        return None,None,None
    p=8
    metaLen=struct.unpack_from('<I',u,p)[0]; p+=4
    meta=json.loads(u[p:p+metaLen]); p+=metaLen
    elevCount=struct.unpack_from('<I',u,p)[0]; p+=4
    elev=None
    if elevCount:
        elev=struct.unpack_from('<%dh'%elevCount,u,p)
        p+=elevCount*2
    roads=[]
    if u[4]==2:
        tOff=struct.unpack_from('<I',u,len(u)-8)[0]
        n=struct.unpack_from('<I',u,tOff)[0]
        for i in range(n):
            o=tOff+4+i*40
            rOff=struct.unpack_from('<I',u,o+16)[0]
            r,_=decode_roads(u,rOff)
            roads.extend(r)
    else:
        roads,_=decode_roads(u,p)
    return meta,roads,elev

import os
d='maps'
files=sorted(f for f in os.listdir(d) if f.startswith('nz-') and f.endswith('.gz') and 'part' not in f and 'dem' not in f)
best={}   # wayId -> (cls,width,lanes,len_m, npoints)
per_pack={}
for f in files:
    meta,roads,elev=load_pack(os.path.join(d,f))
    seen={}
    for way,width,cls,lanes,pts in roads:
        L=0
        for i in range(1,len(pts)):
            dx=pts[i][0]-pts[i-1][0]; dz=pts[i][1]-pts[i-1][1]
            L+=math.hypot(dx,dz)
        prev=seen.get(way)
        if prev is None or L>prev[3]:
            seen[way]=(cls,width,lanes,L,len(pts))
    per_pack[f]=seen
    print(f"{f}: roads={len(seen)}", file=sys.stderr)

# 全局去重（way id 全局唯一，取最完整的一份）
for f,seen in per_pack.items():
    for way,t in seen.items():
        prev=best.get(way)
        if prev is None or t[3]>prev[3]:
            best[way]=t

# 按 class 汇总
from collections import defaultdict
cls_stat=defaultdict(lambda:[0,0.0,0.0,0.0,0])  # count, total_len, wsum(width*len), lanes_wsum, pts
for way,(cls,width,lanes,L,npts) in best.items():
    st=cls_stat[cls]
    st[0]+=1; st[1]+=L; st[2]+=width*L; st[3]+=lanes*L; st[4]+=npts
print("\n=== 全国按 class 汇总（去重后）===")
print(f"{'cls':>4} {'条数':>8} {'总长km':>10} {'均宽m':>7} {'均车道':>7}")
tot=0
for cls in sorted(cls_stat):
    st=cls_stat[cls]
    aw=st[2]/st[1] if st[1] else 0
    al=st[3]/st[1] if st[1] else 0
    tot+=st[1]
    print(f"{cls:>4} {st[0]:>8} {st[1]/1000:>10.0f} {aw:>7.1f} {al:>7.1f}")
print(f"总计: {len(best)} 条, {tot/1000:.0f} km")
