// ========== 全国连续世界引擎（日本/新西兰同构）：干线底图常驻 + ≤4 分区全细节包窗口换驻 ==========
// 与 061-city（北京/惠灵顿单城）同一套图结构与消费方：track/ROAM_ROADS/cityApi 全局、citySamples/
// cityNearest/cityGroundHeight/cityNavPath 原样跑。本文件是「国家无关」的换驻引擎 + 国家注册表：
//   * fetch 裸 .gz（CITY_WEB_PACKS 映射或 maps/ 相对路径）+ IndexedDB 缓存三态；
//   * 干线（maps/<prefix>-trunk.gz：全国主干路网+区界+place+1800m 兜底地形）入口时按需拉取；
//   * 窗口=玩家/导航路线周边 ≤4 分区包（<15km 预取、>30km 且不在路线上卸载），换驻=后台分帧建图
//     （采样循环切块跑，旧图继续跑到 commit 为止）→ 原子换 track → streamDispose 重建周边块 →
//     导航按 poi 对象重新锚定（与 Forza 式 reroute 同一入口）；
//   * 分层地形：分区包 180m 格 → 全国 900m（maps/<prefix>-dem-900.gz）→ 干线内嵌 1800m，格边过渡；
//     三级共用全国基线（生成管线固定=世界原点海面绝对高程），高度跨包一致；
//   * track 空间索引按驻留路网 bbox 建（全国 bounds 会撑出亿级格，绝不能拿 map.bounds 建）。
// 投影 aeqd 球面（逐国注册表），511 卫星影像用同一组闭式正逆算（按国家中心参数化）。
const JAPAN_TRUNK_STEP=29;          // 干线采样步长（全国 rank≤2 走 29m；预算超了调大这里）
const JAPAN_PREFETCH=15000;         // 距区界 <15km 预取
const JAPAN_DROP=30000;             // >30km 且不在导航路线上 → 卸载（决策里以「不在 want 集」表达）
const JAPAN_WINDOW_MAX=4;           // 峰值驻留分区包数
const JAPAN_ROW_BUDGET=1200000;     // 驻留包行数上限（v80 只按玩家 20km 窗口解码建图，整包行数不再直接进图）
const JAPAN_TERRAIN_BLEND=1500;     // 细/粗地形格边缘过渡带宽
// —— 玩家周边建图窗口（v80）——
// 包内分块（RCPK v2，8km 块）后只解玩家 20km 窗口附近的块：4 県驻留窗实测 7.24M 采样/859MB 堆
// → 约 1.5M 采样/1/5 堆。车离上次窗口中心 >9km 后台重建（窗口前缘始终 ≥11km）；导航/大地图远
// 目的地在新西兰优先使用独立的干线路网，完整驻留图用于兜底。
const JAPAN_BUILD_R=20000;          // 建图窗口半径（正方形半边长）
const JAPAN_BLD_R=9000;             // 窗口渲染分层：rank≥5 支路/建筑的 mesh 半径（数据全保留，见 mergedMap）
const JAPAN_REBUILD_DIST=9000;      // 车离上次建图中心 >9km → 重建

// 城市高精度图层可挂到某个全国分区上。城市数据以独立 UTM 原点存储，
// 全国道路与地形统一使用分国 AEQD 坐标，因此只在入口时转换一次路网，地形查询用稀疏逆投影网格。
function nationUtmToGeo(easting,northing,zone,south=true){
  const a=6378137,f=1/298.257223563,e2=f*(2-f),ep2=e2/(1-e2),k0=.9996;
  const e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2));
  const m=(northing-(south?10000000:0))/k0,mu=m/(a*(1-e2/4-3*e2*e2/64-5*e2*e2*e2/256));
  const p1=mu+(3*e1/2-27*e1*e1*e1/32)*Math.sin(2*mu)
    +(21*e1*e1/16-55*e1*e1*e1*e1/32)*Math.sin(4*mu)
    +(151*e1*e1*e1/96)*Math.sin(6*mu)+(1097*e1*e1*e1*e1/512)*Math.sin(8*mu);
  const sp=Math.sin(p1),cp=Math.cos(p1),tp=Math.tan(p1),n1=a/Math.sqrt(1-e2*sp*sp);
  const t1=tp*tp,c1=ep2*cp*cp,r1=a*(1-e2)/Math.pow(1-e2*sp*sp,1.5),d=(easting-500000)/(n1*k0);
  const lat=p1-(n1*tp/r1)*(d*d/2-(5+3*t1+10*c1-4*c1*c1-9*ep2)*d**4/24
    +(61+90*t1+298*c1+45*t1*t1-252*ep2-3*c1*c1)*d**6/720);
  const lon=(zone*6-183)*Math.PI/180
    +(d-(1+2*t1+c1)*d**3/6+(5-2*c1+28*t1-3*c1*c1+8*ep2+24*t1*t1)*d**5/120)/cp;
  return[lon*180/Math.PI,lat*180/Math.PI];
}
function nationGeoToUtm(lon,lat,zone,south=true,meridian=zone*6-183){
  const a=6378137,f=1/298.257223563,e2=f*(2-f),ep2=e2/(1-e2),k0=.9996;
  const p=lat*Math.PI/180,l=(lon-meridian)*Math.PI/180,sp=Math.sin(p),cp=Math.cos(p),tp=Math.tan(p);
  const n=a/Math.sqrt(1-e2*sp*sp),t=tp*tp,c=ep2*cp*cp,A=cp*l;
  const m=a*((1-e2/4-3*e2*e2/64-5*e2*e2*e2/256)*p
    -(3*e2/8+3*e2*e2/32+45*e2*e2*e2/1024)*Math.sin(2*p)
    +(15*e2*e2/256+45*e2*e2*e2/1024)*Math.sin(4*p)
    -(35*e2*e2*e2/3072)*Math.sin(6*p));
  const easting=500000+k0*n*(A+(1-t+c)*A**3/6+(5-18*t+t*t+72*c-58*ep2)*A**5/120);
  const northing=(south?10000000:0)+k0*(m+n*tp*(A*A/2+(5-t+9*c+4*c*c)*A**4/24
    +(61-58*t+t*t+600*c-330*ep2)*A**6/720));
  return[easting,northing];
}
function nationGeoToAeqd(lon,lat,aeqd){
  const d=Math.PI/180,p=lat*d,p0=aeqd.lat0*d,dl=(lon-aeqd.lon0)*d;
  const s0=Math.sin(p0),c0=Math.cos(p0),sp=Math.sin(p),cp=Math.cos(p),cosc=s0*sp+c0*cp*Math.cos(dl);
  const c=Math.acos(clamp(cosc,-1,1));
  if(c<1e-9)return[0,0];
  const k=c/Math.sin(c),R=aeqd.R||6378137;
  return[R*k*cp*Math.sin(dl),R*k*(c0*sp-s0*cp*Math.cos(dl))];
}
function nationAeqdToGeo(easting,northing,aeqd){
  const d=Math.PI/180,R=aeqd.R||6378137,range=Math.hypot(easting,northing);
  if(range<1e-9)return[aeqd.lon0,aeqd.lat0];
  const c=range/R,sa=Math.sin(c),ca=Math.cos(c),sinA=easting/range,cosA=northing/range,p0=aeqd.lat0*d,l0=aeqd.lon0*d;
  const p=Math.asin(clamp(Math.sin(p0)*ca+Math.cos(p0)*sa*cosA,-1,1));
  const lon=l0+Math.atan2(sinA*sa*Math.cos(p0),ca-Math.sin(p0)*Math.sin(p));
  return[lon/d,p/d];
}
const JAPAN_DECODE_KEEP=26000;      // 已解码块离新中心 >26km 驱逐（再开回来走 IndexedDB 重取）。
                                    // 60km 时代 Osaka 全府 120 块≈300MB 常驻解码堆；26km≈窗口 20km+余量，
                                    // 配合 evictFar 在每次 9km 换心时兜走（夜跑实测堆稳定在 ~1GB 级）
const JAPAN_PACK_KEEP=45000;        // 驻留包 bbox 距车上限（未被导航 pin 的包不再强留 4 个）

// RCPK 二进制包解码（tools/pack_codec.py 的镜像；无 RCPK 魔数时按旧 JSON 包解析，双格式共存）
// v1 布局：'RCPK'|ver|3B保留|u32 metaLen|metaJSON|u32 elevCount|i16[]|道路列式|建筑列式
// v2 布局（v80）：头部同 v1 + 8km 空间块流 + 末尾块表（u32 tableOff|'BLKT'）；表项 40B：
//   i32 x0,z0,x1,z1（块足迹=块内元素 bbox 并集）| u32 rOff,rBytes,bOff,bBytes | u32 nRoads,nBlds
// 块内每条路只出现一次、不复制；「路穿过查询框 ⇒ 所在块足迹必相交 ⇒ 块必被选中」保证窗口完整。
function nationDecodeRoads(u,p0){
  return nationRoadSteps(u,p0).next().value;
}
function* nationRoadSteps(u,p0,due){
  let p=p0;
  const rv=()=>{let s=0,sh=0,b;do{b=u[p++];s+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);return (s%2)?-((s+1)/2):s/2};
  const ruv=()=>{let s=0,sh=0,b;do{b=u[p++];s+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);return s};
  const n=ruv(),roads=new Array(n);
  let px=0,pz=0,py=0,lastKey=0,lastWay=0;
  for(let r=0;r<n;r++){
    if(!(r%128)&&due?.())yield;
    lastWay+=rv();
    const width=ruv()/10;
    const flags=u[p++],lanes=u[p++],nameIdx=ruv(),nV=ruv();
    const pts=new Array(nV*4);
    for(let v=0;v<nV;v++){
      px+=rv();pz+=rv();py+=rv();
      const kv=ruv();let key=0;
      if(kv){const s=kv-1;const d=(s%2)?-((s+1)/2):s/2;lastKey+=d;key=lastKey;}
      const o=v*4;pts[o]=px;pts[o+1]=pz;pts[o+2]=py/10;pts[o+3]=key;
    }
    roads[r]=[lastWay,nameIdx,width,(flags&3)-1,(flags>>3)&15,(flags>>2)&1,lanes,pts];
  }
  return {roads,p};
}
function nationDecodeBuildings(u,p0){
  return nationBuildingSteps(u,p0).next().value;
}
function* nationBuildingSteps(u,p0,due){
  let p=p0;
  const rv=()=>{let s=0,sh=0,b;do{b=u[p++];s+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);return (s%2)?-((s+1)/2):s/2};
  const ruv=()=>{let s=0,sh=0,b;do{b=u[p++];s+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);return s};
  const nb=ruv(),buildings=new Array(nb);
  let bx=0,bz=0;
  for(let i=0;i<nb;i++){
    if(!(i%512)&&due?.())yield;
    bx+=rv();bz+=rv();
    const w=ruv(),d=ruv(),h=ruv(),ang=u[p++]/256*2*Math.PI;
    buildings[i]=[bx,bz,w,d,h,ang];
  }
  return {buildings,p};
}
function nationReadTable(dv,u){
  const tOff=dv.getUint32(u.length-8,true);
  const n=dv.getUint32(tOff,true);
  const table=new Array(n);
  for(let i=0;i<n;i++){
    const o=tOff+4+i*40;
    table[i]={b:[dv.getInt32(o,true),dv.getInt32(o+4,true),dv.getInt32(o+8,true),dv.getInt32(o+12,true)],
      rOff:dv.getUint32(o+16,true),bOff:dv.getUint32(o+24,true),
      nR:dv.getUint32(o+32,true),nB:dv.getUint32(o+36,true)};
  }
  return table;
}
function nationDecodePack(buffer){
  return nationPackSteps(buffer).next().value;
}
function* nationPackSteps(buffer,due){
  const u=new Uint8Array(buffer);
  if(u.length<8||u[0]!==0x52||u[1]!==0x43||u[2]!==0x50||u[3]!==0x4b)
    return JSON.parse(new TextDecoder().decode(u));
  const dv=new DataView(buffer);
  let p=8;
  const metaLen=dv.getUint32(p,true);p+=4;
  const meta=JSON.parse(new TextDecoder().decode(u.subarray(p,p+metaLen)));p+=metaLen;
  const elevCount=dv.getUint32(p,true);p+=4;
  let elev=null;
  if(elevCount){elev=new Int16Array(buffer.slice(p,p+elevCount*2));p+=elevCount*2;}
  let roads=[],buildings=[];
  if(u[4]===2){
    for(const e of nationReadTable(dv,u)){
      roads=roads.concat(nationDecodeRoads(u,e.rOff).roads);
      buildings=buildings.concat(nationDecodeBuildings(u,e.bOff).buildings);
    }
  }else{
    const r=yield* nationRoadSteps(u,p,due);
    const b=yield* nationBuildingSteps(u,r.p,due);
    roads=r.roads;buildings=b.buildings;
  }
  const pack=Object.assign({},meta,{roads,buildings});
  if(elev)pack._elev16=elev;
  return pack;
}

// v2 只读头部+块表（道路按需解码）；v1/JSON 整包读出并标 _full
function nationPackLoad(buffer){
  return nationLoadSteps(buffer).next().value;
}
function* nationLoadSteps(buffer,due){
  const u=new Uint8Array(buffer);
  if(u.length<8||u[0]!==0x52||u[1]!==0x43||u[2]!==0x50||u[3]!==0x4b){
    const pack=JSON.parse(new TextDecoder().decode(u));pack._full=true;return pack;
  }
  if(u[4]!==2){const pack=yield* nationPackSteps(buffer,due);pack._full=true;return pack;}
  const dv=new DataView(buffer);
  let p=8;
  const metaLen=dv.getUint32(p,true);p+=4;
  const meta=JSON.parse(new TextDecoder().decode(u.subarray(p,p+metaLen)));p+=metaLen;
  const elevCount=dv.getUint32(p,true);p+=4;
  let elev=null;
  if(elevCount){elev=new Int16Array(buffer.slice(p,p+elevCount*2));p+=elevCount*2;}
  const pack=Object.assign({},meta,{roads:[],buildings:[],_blocks:new Map(),_info:{u,table:nationReadTable(dv,u)}});
  if(elev)pack._elev16=elev;
  return pack;
}
// 拆分包（jp-<id>-N.gz，公开站单文件 ≤25MB 上限产物）按序合并成逻辑上一県：
// 块表条目拼接，每条目带 e.u 指回自己所属文件的字节缓冲（nationDecodeBlocks 取 e.u||pack._info.u）；
// _blocks 键=合并表索引，decodeWindow 扫合并表天然成立。各片头部（meta/elev）逐字节同源，elev 取首片。
function nationPackMerge(base,next){
  if(!base._info||!next._info)throw new Error('拆分合并仅支持 v2 容器');
  for(const e of next._info.table)base._info.table.push(Object.assign({u:next._info.u},e));
  return base;
}
// 零分配扫描 RCPK v2/v1 包路名代表坐标（每条长干道按 ~25 km 间隔留锚点，供全国/全区跨窗口搜索使用）。
// 首次搜索按需建表并缓存到 pack._roadSearchIndex：全国干线 ~45 ms 一次，之后每次检索 <1 ms。
function nationPackRoadIndex(pack,withShRefs=false){
  if(!pack||!Array.isArray(pack.names))return [];
  if(pack._roadSearchIndex)return pack._roadSearchIndex;
  const generic=/^(?:road|ramp|道路|匝道)$/i;
  const byName=new Map();
  const minSpan2=25000*25000;
  const addPoint=(label,x,z)=>{
    if(!label||generic.test(label))return;
    let pts=byName.get(label);
    if(!pts){byName.set(label,[x,z]);return}
    for(let i=0;i<pts.length;i+=2){
      const dx=pts[i]-x,dz=pts[i+1]-z;
      if(dx*dx+dz*dz<minSpan2)return;
    }
    if(pts.length<128)pts.push(x,z);
  };
  const shMap=withShRefs&&typeof NZ_SH_REFS!=='undefined'?NZ_SH_REFS:null;
  const names=pack.names;
  if(pack._info?.table){
    for(const e of pack._info.table){
      const u=e.u||pack._info.u;
      let p=e.rOff,n=0,sh=0,b;
      do{b=u[p++];n+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);
      let px=0,pz=0,lastWay=0;
      for(let r=0;r<n;r++){
        let s=0;sh=0;do{b=u[p++];s+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);
        lastWay+=(s%2)?-((s+1)/2):s/2;
        while(u[p++]&128){} // width
        p+=2; // flags, lanes
        let ni=0;sh=0;do{b=u[p++];ni+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);
        let nV=0;sh=0;do{b=u[p++];nV+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);
        let firstX=0,firstZ=0;
        for(let v=0;v<nV;v++){
          s=0;sh=0;do{b=u[p++];s+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);
          px+=(s%2)?-((s+1)/2):s/2;
          s=0;sh=0;do{b=u[p++];s+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);
          pz+=(s%2)?-((s+1)/2):s/2;
          while(u[p++]&128){} // py
          while(u[p++]&128){} // kv
          if(v===0){firstX=px;firstZ=pz}
        }
        if(nV>0){
          const label=names[ni]?.trim();
          if(label)addPoint(label,firstX,firstZ);
          if(shMap){const ref=shMap.get(lastWay);if(ref)addPoint('SH '+ref,firstX,firstZ)}
        }
      }
    }
  }else if(Array.isArray(pack.roads)){
    for(const row of pack.roads){
      const pts=row[7];
      if(!pts||pts.length<2)continue;
      const x=pts[0],z=pts[1],label=names[row[1]]?.trim();
      if(label)addPoint(label,x,z);
      if(shMap){const ref=shMap.get(row[0]);if(ref)addPoint('SH '+ref,x,z)}
    }
  }
  const out=[];
  for(const [label,pts] of byName)out.push({label,pts});
  pack._roadSearchIndex=out;
  return out;
}
// NZAD v1 门牌地址包解码（tools/build-nz-addresses.py 镜像）：
// 启动只读头部元数据，不把两百万门牌全部展开成对象；搜索命中具体街道时按需解码该街 varint 块（<0.1ms）。
const _addrDecoder=typeof TextDecoder!=='undefined'?new TextDecoder():null;
function nationDecodeAddrPack(buffer){
  const u=new Uint8Array(buffer);
  if(u.length<12||u[0]!==0x4e||u[1]!==0x5a||u[2]!==0x41||u[3]!==0x44)return null;
  const dv=new DataView(buffer,u.byteOffset,u.byteLength);
  const ver=dv.getUint32(4,true);
  if(ver!==1)return null;
  const metaLen=dv.getUint32(8,true);
  const meta=JSON.parse(_addrDecoder.decode(u.subarray(12,12+metaLen)));
  return {
    v:1,region:meta.region||'',suburbs:meta.suburbs||[],streets:meta.streets||[],
    u,bodyStart:12+metaLen,_streetCache:new Map(),
  };
}
function nationReadAddrStreet(pack,streetRow){
  if(!pack||!streetRow)return [];
  const off=streetRow[2],count=streetRow[3];
  const cached=pack._streetCache.get(off);
  if(cached)return cached;
  const u=pack.u,out=new Array(count);
  let p=pack.bodyStart+off,px=0,pz=0,pn=0;
  const ruv=()=>{let s=0,sh=0,b;do{b=u[p++];s+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);return s};
  const unzig=s=>(s%2)?-((s+1)/2):(s/2);
  for(let i=0;i<count;i++){
    const tag=ruv();
    let num=-1,suf='',hn='';
    if((tag&1)===0){
      pn+=unzig(Math.floor(tag/2));
      num=pn;hn=String(pn);
    }else if((tag&2)===0){
      pn+=unzig(Math.floor(tag/4));
      const len=ruv();
      suf=_addrDecoder.decode(u.subarray(p,p+len));p+=len;
      num=pn;hn=pn+suf;
    }else{
      const len=ruv();
      hn=_addrDecoder.decode(u.subarray(p,p+len));p+=len;
      suf=hn;
    }
    px+=unzig(ruv());pz+=unzig(ruv());
    out[i]={hn,num,suf,x:px,z:pz};
  }
  if(pack._streetCache.size>256)pack._streetCache.clear();
  pack._streetCache.set(off,out);
  return out;
}
function nationDecodeBlocks(pack,idxs,bldR,bldCx,bldCz){
  // bldR 有值时：块包围盒完全在建筑渲染圈（JAPAN_BLD_R）外的只解码道路——圈外建筑永远不会被
  // keepBld 建成网格（mergedMap 过滤），解码出来纯粹是堆负担（大阪核心 20km 窗 ~200 万行小数组，
  // 是主 GC 700ms 全堆扫描时长的主要构成）。道路保留：路网样点/导航/A* 依赖整个建图窗
  const {table}=pack._info;
  for(const i of idxs){
    const e=table[i],u=e.u||pack._info.u;
    const skipBld=bldR!=null&&(e.b[2]<bldCx-bldR||e.b[0]>bldCx+bldR||e.b[3]<bldCz-bldR||e.b[1]>bldCz+bldR);
    let block=pack._blocks.get(i);
    if(!block){
      block={roads:nationDecodeRoads(u,e.rOff).roads,buildings:[],bounds:e.b,buildingsReady:false};
      pack._blocks.set(i,block);
    }
    // 道路窗口比建筑窗口大。移动时只补解新进入内圈的建筑，空街区也只解一次。
    if(!skipBld&&!block.buildingsReady){
      block.buildings=nationDecodeBuildings(u,e.bOff).buildings;
      block.buildingsReady=true;
    }
  }
}

// —— SKPV v1 着色层包解码（tools/pack_codec.py encode_skin / verify.js readSkinPack 同帧对齐）——
// v1 只读头部+块表：面 [palette, 外环, 内环…]（整米 flat xz）、线 [type, width(0.5m), flat xz]；
// y 一概不存，渲染时 N.terrain 采样贴地。窗口块按需解码进 _blocks。
function nationSkinLoad(buffer){
  const u=new Uint8Array(buffer);
  if(u.length<12||u[0]!==0x53||u[1]!==0x4b||u[2]!==0x50||u[3]!==0x56)throw new Error('skin 包魔数不符');
  const dv=new DataView(buffer);
  const metaLen=dv.getUint32(8,true);
  const meta=JSON.parse(new TextDecoder().decode(u.subarray(12,12+metaLen)));
  const tOff=dv.getUint32(buffer.byteLength-8,true),n=dv.getUint32(tOff,true);
  const table=[];
  for(let i=0;i<n;i++){
    const o=tOff+4+i*40;
    table.push({b:[dv.getInt32(o,true),dv.getInt32(o+4,true),dv.getInt32(o+8,true),dv.getInt32(o+12,true)],
      fOff:dv.getUint32(o+16,true),lOff:dv.getUint32(o+24,true)});
  }
  return Object.assign({},meta,{faces:[],lines:[],_blocks:new Map(),_info:{u,table}});
}
function nationSkinDecodeBlocks(skin,idxs){
  const {table}=skin._info;
  for(const i of idxs){
    const e=table[i],u=e.u||skin._info.u;
    skin._blocks.set(i,{faces:nationSkinFaces(u,e.fOff),lines:nationSkinLines(u,e.lOff),bounds:e.b});
  }
}
function nationSkinFaces(u,p0){
  let p=p0,px=0,pz=0;const out=[];
  const uv=()=>{let s=0,sh=0,b;do{b=u[p++];s+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);return s};
  const sv=()=>{const s=uv();return (s%2)?-((s+1)/2):s/2};
  for(let f=0,nF=uv();f<nF;f++){
    const pid=u[p++],rings=u[p++],face=[pid];
    for(let g=0;g<rings;g++){
      const nV=uv(),flat=new Array(nV*2);
      for(let v=0;v<nV;v++){px+=sv();pz+=sv();flat[v*2]=px;flat[v*2+1]=pz}
      face.push(flat);
    }
    out.push(face);
  }
  return out;
}
function nationSkinLines(u,p0){
  let p=p0,px=0,pz=0;const out=[];
  const uv=()=>{let s=0,sh=0,b;do{b=u[p++];s+=(b&127)*Math.pow(2,sh);sh+=7}while(b&128);return s};
  const sv=()=>{const s=uv();return (s%2)?-((s+1)/2):s/2};
  for(let f=0,nL=uv();f<nL;f++){
    const typ=u[p++],width=u[p++],nV=uv(),flat=new Array(nV*2);
    for(let v=0;v<nV;v++){px+=sv();pz+=sv();flat[v*2]=px;flat[v*2+1]=pz}
    out.push([typ,width,flat]);
  }
  return out;
}


function nationInt16(b64){
  if(Array.isArray(b64))b64=b64.join(''); // 工具端 encode_field 分块（12000 字符/块）输出
  const bin=atob(b64),buf=new ArrayBuffer(bin.length),out=new Uint8Array(buf);
  for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
  return new Int16Array(buf);
}

// —— 全国连续世界工厂：cfg={key,index,aeqd:{lat0,lon0},label,trail:{fixSeed,…}(fixSeed 是各区/赛道发车卡的种子锚),sceneOf,landmarkModel} ——
function alignOneWaySplits(positions,roadOf,roads,junctions){
  const plans=[];
  const point=i=>{const k=i*4;return{x:positions[k],z:positions[k+2],y:positions[k+1],d:positions[k+3]}};
  const atDistance=(road,distance)=>{
    const start=point(road._start),target=start.d+distance;
    let lo=road._start,hi=road._end;
    while(lo<hi){const mid=(lo+hi)>>1;if(point(mid).d<target)lo=mid+1;else hi=mid}
    const b=point(lo),a=point(Math.max(road._start,lo-1));
    const f=clamp((target-a.d)/Math.max(b.d-a.d,1e-6),0,1);
    return{x:lerp(a.x,b.x,f),z:lerp(a.z,b.z,f),y:lerp(a.y,b.y,f)};
  };
  for(const group of junctions.values()){
    const incoming=new Map(),outgoing=new Map();
    for(const sample of group){
      const ri=roadOf[sample],road=roads[ri];
      if(road.oneway!==1)continue;
      if(sample===road._end&&sample>road._start)incoming.set(ri,sample);
      if(sample===road._start&&sample<road._end)outgoing.set(ri,sample);
    }
    if(incoming.size!==1||outgoing.size<2||outgoing.size>3)continue;
    const [inRoadIndex,inSample]=incoming.entries().next().value;
    const parent=roads[inRoadIndex],join=point(inSample),before=point(inSample-1);
    const dx=join.x-before.x,dz=join.z-before.z,span=Math.hypot(dx,dz);
    if(span<.5)continue;
    const tx=dx/span,tz=dz/span,rightX=tz,rightZ=-tx;
    const branches=[];
    let valid=true,totalWidth=0,totalLanes=0;
    for(const [ri] of outgoing){
      const road=roads[ri],start=point(road._start),next=point(road._start+1);
      const bx=next.x-start.x,bz=next.z-start.z,branchSpan=Math.hypot(bx,bz);
      if(road.structure!==parent.structure||Math.abs(start.y-join.y)>1.2||branchSpan<.5||
         (bx*tx+bz*tz)/branchSpan<.82){valid=false;break}
      const sample=atDistance(road,12);
      branches.push({ri,road,lateral:(sample.x-join.x)*rightX+(sample.z-join.z)*rightZ});
      totalWidth+=road.w;totalLanes+=road.lanes;
    }
    if(!valid||totalWidth<parent.w*.8||totalWidth>parent.w*1.25||
       totalLanes<parent.lanes-.25||totalLanes>parent.lanes+.25)continue;
    branches.sort((a,b)=>a.lateral-b.lateral);
    if(branches[1].lateral-branches[0].lateral<.5)continue;

    const maxDistance=Math.min(512,...branches.map(branch=>point(branch.road._end).d-point(branch.road._start).d));
    if(maxDistance<32)continue;
    const cumulative=[0];
    for(let i=1;i<branches.length;i++)
      cumulative[i]=cumulative[i-1]+(branches[i-1].road.w+branches[i].road.w)*.5+.25;
    const offsets=branches.map(()=>[]);
    let settled=0,blendLength=0;
    for(let d=0;d<=maxDistance;d+=4){
      const centers=branches.map(branch=>atDistance(branch.road,d));
      const blocks=[];
      for(let i=0;i<branches.length;i++){
        const lateral=(centers[i].x-join.x)*rightX+(centers[i].z-join.z)*rightZ;
        blocks.push({first:i,last:i,weight:branches[i].road.w,mean:lateral-cumulative[i]});
        while(blocks.length>1&&blocks[blocks.length-2].mean>blocks[blocks.length-1].mean){
          const b=blocks.pop(),a=blocks.pop(),weight=a.weight+b.weight;
          blocks.push({first:a.first,last:b.last,weight,mean:(a.mean*a.weight+b.mean*b.weight)/weight});
        }
      }
      const adjusted=new Array(branches.length);
      for(const block of blocks)for(let i=block.first;i<=block.last;i++)adjusted[i]=block.mean+cumulative[i];
      let maxOffset=0;
      for(let i=0;i<branches.length;i++){
        const natural=(centers[i].x-join.x)*rightX+(centers[i].z-join.z)*rightZ;
        const offset=adjusted[i]-natural;
        offsets[i].push(offset);maxOffset=Math.max(maxOffset,Math.abs(offset));
      }
      if(maxOffset<.025)settled+=4;else settled=0;
      if(settled>=12){blendLength=d;break}
      blendLength=d;
    }
    if(settled<12)continue;
    for(let i=0;i<branches.length;i++)plans.push({join,rightX,rightZ,blendLength,road:branches[i].road,offsets:offsets[i]});
  }
  for(const plan of plans){
    const {road,rightX,rightZ,blendLength,offsets}=plan;
    const startDistance=point(road._start).d;
    for(let i=road._start;i<=road._end;i++){
      const distance=point(i).d-startDistance;
      if(distance>blendLength)break;
      const f=distance/4,lo=Math.floor(f),hi=Math.min(offsets.length-1,lo+1);
      const correction=lerp(offsets[lo]||0,offsets[hi]||0,f-lo);
      const k=i*4;positions[k]+=rightX*correction;positions[k+2]+=rightZ*correction;
    }
  }
  return plans;
}

// RCPK 的路口编号来自各自导入时的局部索引。相同编号在不同位置要分组，
// 相同位置但编号不同也不能互连。常见情形保留数字键，避免全量导航分配大量字符串。
function addNationJunction(junctions,positions,key,i){
  let group=junctions.get(key);
  if(group){
    const a=group[0]*4,b=i*4;
    if(positions[a]!==positions[b]||positions[a+2]!==positions[b+2]){
      key=key+'@'+positions[b]+','+positions[b+2];
      group=junctions.get(key);
    }
  }
  if(group)group.push(i);
  else junctions.set(key,[i]);
}
function oneWaySplitIds(rows){
  const nodes=new Map(),splits=new Set();
  for(const row of rows){
    const [id,,width,structure,,oneway,lanes,points]=row;
    if(oneway!==1||points.length<8||points[3]===points[points.length-1])continue;
    for(const [k,role] of [[0,'out'],[points.length-4,'in']]){
      if(!points[k+3])continue;
      const node=points[k+3]+'@'+points[k]+','+points[k+1];
      let group=nodes.get(node);
      if(!group){group={in:[],out:[]};nodes.set(node,group)}
      group[role].push({id,lanes,width,structure});
    }
  }
  for(const group of nodes.values()){
    if(group.in.length!==1||group.out.length<2||group.out.length>3)continue;
    const incoming=group.in[0];
    const outgoingLanes=group.out.reduce((sum,road)=>sum+road.lanes,0);
    const outgoingWidth=group.out.reduce((sum,road)=>sum+road.width,0);
    if(group.out.some(road=>road.structure!==incoming.structure)||
       Math.abs(outgoingLanes-incoming.lanes)>.25||
       outgoingWidth<incoming.width*.8||outgoingWidth>incoming.width*1.25)continue;
    splits.add(incoming.id);
    for(const road of group.out)splits.add(road.id);
  }
  return splits;
}

// SKPV 陆面直接栅格化到地形顶点。粗索引只存面引用，内环按奇偶规则留空。
function cityLandIndex(faces,palette){
  const bins=new Map(),span=TILE*4;
  for(const f of faces){
    const p=f[1];if(!p||p.length<6||!palette[f[0]])continue;
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(let i=0;i<p.length;i+=2){
      left=Math.min(left,p[i]);right=Math.max(right,p[i]);
      top=Math.min(top,p[i+1]);bottom=Math.max(bottom,p[i+1]);
    }
    const item={f,rings:f.slice(1),left,right,top,bottom};
    for(let i=Math.floor(left/span);i<=Math.floor(right/span);i++)
      for(let j=Math.floor(top/span);j<=Math.floor(bottom/span);j++){
        const key=tileKey(i,j);
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push(item);
      }
  }
  const water=palette.findIndex(p=>p.k==='water');
  return {bins,span,water,colors:palette.map(p=>new T.Color(p.c))};
}
function cityLandRank(land,id){return id===land.water?3:id>=11&&id<=13?1:2}
function cityLandInfoAt(land,x,z){
  if(!land)return {id:-1,edge:Infinity};
  const items=land.bins.get(tileKey(Math.floor(x/land.span),Math.floor(z/land.span)));
  let id=-1,rank=-1,edge=Infinity;
  for(const {f,rings,left,right,top,bottom} of items||[]){
    if(x<left||x>=right||z<top||z>=bottom)continue;
    const clearance=RallyRuntime.polygonClearance(x,z,rings);
    if(clearance>0)continue;
    const next=cityLandRank(land,f[0]);
    if(next>rank||next===rank&&f[0]<id){id=f[0];rank=next;edge=-clearance}
  }
  return {id,edge};
}
// 与瓦片栅格相同的奇偶填充，保留岛屿和内环。河流中心线没有可靠岸线，不作落水依据。
function cityWaterAt(land,x,z){
  if(!land||land.water<0)return false;
  const items=land.bins.get(tileKey(Math.floor(x/land.span),Math.floor(z/land.span)));
  if(!items)return false;
  for(const {f,left,right,top,bottom} of items){
    if(f[0]!==land.water||x<left||x>=right||z<top||z>=bottom)continue;
    let inside=false;
    for(let k=1;k<f.length;k++){
      const ring=f[k];
      for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
        const a=ring[i+1],b=ring[j+1];
        if((a>z)!==(b>z)&&x<ring[i]+(ring[j]-ring[i])*(z-a)/(b-a))inside=!inside;
      }
    }
    if(inside)return true;
  }
  return false;
}
function cityLandGrid(land,x0,z0,div){
  const step=TILE/div,size=div+1,grid=new Uint8Array(size*size).fill(255),cuts=[];
  // 边界顶点也取所属分区，使相邻瓦片对同一位置给出相同分类。
  const items=new Set();
  for(const x of [x0,x0+TILE])for(const z of [z0,z0+TILE]){
    const list=land.bins.get(tileKey(Math.floor(x/land.span),Math.floor(z/land.span)));
    if(list)for(const item of list)if(item.right>=x0&&item.left<=x0+TILE&&item.bottom>=z0&&item.top<=z0+TILE)items.add(item);
  }
  // 大范围住宅/商业底色让位于细分类，水域最高。
  const rank=id=>cityLandRank(land,id);
  for(const {f,top,bottom} of items){
    for(let row=Math.max(0,Math.ceil((top-z0)/step));row<=div&&z0+row*step<bottom;row++){
      const z=z0+row*step;cuts.length=0;
      for(let k=1;k<f.length;k++){
        const ring=f[k];
        for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
          const a=ring[i+1],b=ring[j+1];
          if((a>z)!==(b>z))cuts.push(ring[i]+(ring[j]-ring[i])*(z-a)/(b-a));
        }
      }
      cuts.sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i+=2){
        const end=Math.min(size,Math.ceil((cuts[i]-x0)/step));
        for(let col=Math.max(0,Math.ceil((cuts[i-1]-x0)/step));col<end;col++){
          const v=row*size+col,old=grid[v];
          if(old===255||rank(f[0])>rank(old)||rank(f[0])===rank(old)&&f[0]<old)grid[v]=f[0];
        }
      }
    }
  }
  return grid;
}

function makeNationWorld(cfg){
  // 真实赛道（src/data/nation-tracks.js，OSM 主环按 aeqd 同帧变换的世界坐标）：注入 mergedMap
  // 变成普通路行——贴 Esri 影像的真实位置赛道，可漫游可传送；缺席（base 站）时零开销
  const TRACKS=(typeof NATION_TRACKS!=='undefined'&&NATION_TRACKS&&NATION_TRACKS[cfg.key])||[];
  const park=cfg.key==='nz'&&typeof NZ_MAKARA!=='undefined'?RallyRuntime.makaraTrails(NZ_MAKARA):null;
  const N={cfg,park,
    key:cfg.key,api:null,world:null,track:null,currentBuilt:null,
    trunk:null,dem900:null,
    packs:new Map(),            // id → 解析后的分区包（v2 只有块表，道路按窗口解码进 _blocks）
    skins:new Map(),            // id → SKPV 着色层包（面/水/铁路；旧県无 skin 包缺席）
    skinGroup:null,             // 着色层 mesh 组（stageGroup 子组，换窗重建）
    resident:[],                // 当前驻留分区 id 序（=当前图对应的包）
    windowSeq:0,buildCenter:null,builtSig:'', // 建图窗口序号/中心；签名=resident+窗口序号
    forceFull:false,wasNav:false,navGoal:null, // 导航全量驻留标记；导航结束后下一次 tick 回窗口模式
    unavailable:false,ready:false,building:false,version:0,
    trunkP:null,failed:new Map(),_inflightP:new Map(),tickT:0,
    trackLinks:null,            // 赛道→路网联络线（首见时解析，齐了冻结；null=本图无赛道）
    cityOverlays:[],            // 按配置挂接到大区上的高精度城市图层
  };
  for(const api of Object.values(CITY_API))if(api.nationOverlay?.nation===cfg.key)
    N.cityOverlays.push({api,config:api.nationOverlay,data:null});

  function cityToNation(overlay,x,z){
    const {utm}=overlay.config;
    const [lon,lat]=nationUtmToGeo(utm.easting+x,utm.northing-z,utm.zone,utm.south!==false);
    const [east,north]=nationGeoToAeqd(lon,lat,cfg.aeqd);
    return{x:east,z:-north};
  }
  // Project the city's departure points even before its streaming window is loaded.
  function cityPoi(o,mark){
    const target=cityToNation(o,mark.x,mark.z);
    const drive=cityToNation(o,mark.driveX??mark.x,mark.driveZ??mark.z);
    return {...mark,...target,driveX:drive.x,driveZ:drive.z,region:o.config.region};
  }
  N.cityEntries=()=>N.cityOverlays.flatMap(o=>(o.api.landmarks||[]).map(m=>cityPoi(o,m)));
  function nationToCity(overlay,x,z){
    const [lon,lat]=nationAeqdToGeo(x,-z,cfg.aeqd);
    const [east,north]=nationGeoToUtm(lon,lat,overlay.config.utm.zone,overlay.config.utm.south!==false);
    return{x:east-overlay.config.utm.easting,z:overlay.config.utm.northing-north};
  }
  function transformedRing(ring,overlay){
    const points=Array.isArray(ring[0])?ring.flat():ring;
    const out=[];
    for(let i=0;i+1<points.length;i+=2){
      const p=cityToNation(overlay,points[i],points[i+1]);out.push(p.x,p.z);
    }
    return out;
  }
  function overlayFrame(overlay,x,z){
    const p=cityToNation(overlay,x,z),east=cityToNation(overlay,x+1,z),south=cityToNation(overlay,x,z+1);
    return{p,ex:{x:east.x-p.x,z:east.z-p.z},ez:{x:south.x-p.x,z:south.z-p.z}};
  }
  function overlayYaw(overlay,x,z,yaw){
    const frame=overlayFrame(overlay,x,z),sx=Math.sin(yaw),cz=Math.cos(yaw);
    return Math.atan2(frame.ex.x*sx+frame.ez.x*cz,frame.ex.z*sx+frame.ez.z*cz);
  }
  function nationOverlayGrid(overlay,bounds){
    const step=2000,x0=Math.floor(bounds[0]/step)*step,z0=Math.floor(bounds[1]/step)*step;
    const nx=Math.ceil((bounds[2]-x0)/step)+1,nz=Math.ceil((bounds[3]-z0)/step)+1;
    const localX=new Float64Array(nx*nz),localZ=new Float64Array(nx*nz);
    for(let row=0;row<nz;row++)for(let col=0;col<nx;col++){
      const p=nationToCity(overlay,x0+col*step,z0+row*step),i=row*nx+col;
      localX[i]=p.x;localZ[i]=p.z;
    }
    return{
      x0,z0,nx,nz,step,localX,localZ,
      sample(x,z){
        const gx=(x-x0)/step,gz=(z-z0)/step;
        if(gx<0||gz<0||gx>=nx-1||gz>=nz-1)return null;
        const ix=Math.floor(gx),iz=Math.floor(gz),fx=gx-ix,fz=gz-iz,i=iz*nx+ix;
        return{
          x:lerp(lerp(localX[i],localX[i+1],fx),lerp(localX[i+nx],localX[i+nx+1],fx),fz),
          z:lerp(lerp(localZ[i],localZ[i+1],fx),lerp(localZ[i+nx],localZ[i+nx+1],fx),fz),
        };
      },
    };
  }
  function overlayMask(rings){
    const rayStep=300,edgeStep=1000,rayRows=new Map(),edgeCells=new Map();
    let edgeId=0;
    for(const ring of rings)for(let i=0;i+3<ring.length;i+=2){
      const edge={id:edgeId++,x1:ring[i],z1:ring[i+1],x2:ring[i+2],z2:ring[i+3]};
      const minRow=Math.floor(Math.min(edge.z1,edge.z2)/rayStep),maxRow=Math.floor(Math.max(edge.z1,edge.z2)/rayStep);
      for(let row=minRow;row<=maxRow;row++){
        if(!rayRows.has(row))rayRows.set(row,[]);
        rayRows.get(row).push(edge);
      }
      const minX=Math.floor(Math.min(edge.x1,edge.x2)/edgeStep),maxX=Math.floor(Math.max(edge.x1,edge.x2)/edgeStep);
      const minZ=Math.floor(Math.min(edge.z1,edge.z2)/edgeStep),maxZ=Math.floor(Math.max(edge.z1,edge.z2)/edgeStep);
      for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){
        const key=x+','+z;
        if(!edgeCells.has(key))edgeCells.set(key,[]);
        edgeCells.get(key).push(edge);
      }
    }
    return{
      contains(x,z){
        let inside=false;
        for(const edge of rayRows.get(Math.floor(z/rayStep))||[]){
          if((edge.z1>z)!==(edge.z2>z)
            &&x<(edge.x2-edge.x1)*(z-edge.z1)/(edge.z2-edge.z1)+edge.x1)inside=!inside;
        }
        return inside;
      },
      distance(x,z,maxDistance=JAPAN_TERRAIN_BLEND){
        let best=maxDistance*maxDistance;
        const cx=Math.floor(x/edgeStep),cz=Math.floor(z/edgeStep),seen=new Set();
        for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)
          for(const edge of edgeCells.get((cx+dx)+','+(cz+dz))||[]){
            if(seen.has(edge.id))continue;
            seen.add(edge.id);
            const vx=edge.x2-edge.x1,vz=edge.z2-edge.z1,len=vx*vx+vz*vz;
            const t=len>0?clamp(((x-edge.x1)*vx+(z-edge.z1)*vz)/len,0,1):0;
            const qx=edge.x1+vx*t,qz=edge.z1+vz*t;
            best=Math.min(best,(x-qx)**2+(z-qz)**2);
          }
        return Math.sqrt(best);
      },
    };
  }
  function buildCityOverlay(overlay){
    const api=overlay.api,map=api.map;
    if(!map||!Array.isArray(map.roads))throw new Error(api.label+'高精度道路包不可用');
    overlay.stepByWay=new Map();
    const data={id:api.id,names:map.names,roads:[],buildings:[],districts:[],places:[],pois:[],areas:[]};
    const b=map.bounds||api.bounds,corners=[cityToNation(overlay,b[0],b[1]),cityToNation(overlay,b[2],b[1]),
      cityToNation(overlay,b[0],b[3]),cityToNation(overlay,b[2],b[3])];
    const coverageRings=(api.districts||[]).flatMap(d=>d[2]||[]);
    data.rings=(coverageRings.length?coverageRings:map.limits||[]).map(r=>transformedRing(r,overlay)).filter(r=>r.length>=6);
    let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
    for(const p of corners){x0=Math.min(x0,p.x);z0=Math.min(z0,p.z);x1=Math.max(x1,p.x);z1=Math.max(z1,p.z)}
    for(const ring of data.rings)for(let i=0;i+1<ring.length;i+=2){
      x0=Math.min(x0,ring[i]);z0=Math.min(z0,ring[i+1]);x1=Math.max(x1,ring[i]);z1=Math.max(z1,ring[i+1]);
    }
    data.bounds=[x0,z0,x1,z1];
    // 行政区只裁路网。坐标转换格必须完整覆盖 DEM 的羽化带，否则在行政区外
    // 仍有有效高程时就会突然落回全国粗格。
    data.elevationBounds=api.elevWin();
    const gridBounds=data.bounds.slice();
    if(data.elevationBounds){
      const [a,b,c,d]=data.elevationBounds;
      for(const x of [a,c])for(const z of [b,d]){
        const p=cityToNation(overlay,x,z);
        gridBounds[0]=Math.min(gridBounds[0],p.x-2000);
        gridBounds[1]=Math.min(gridBounds[1],p.z-2000);
        gridBounds[2]=Math.max(gridBounds[2],p.x+2000);
        gridBounds[3]=Math.max(gridBounds[3],p.z+2000);
      }
    }
    data.grid=nationOverlayGrid(overlay,gridBounds);
    data.mask=overlayMask(data.rings);
    data.terrainOffset=overlay.config.elevationOffset||0;
    const custom=api.landmarks?.slice()||[];
    if(overlay.config.shops)custom.push(...overlay.config.shops);
    if(overlay.config.campus)custom.push(overlay.config.campus);
    data.customLandmarks=custom.map(mark=>{
      const p=cityToNation(overlay,mark.x,mark.z);
      const blocks=mark.blocks?.map(([x,z])=>{
        const q=cityToNation(overlay,x,z);
        return [q.x,q.z];
      });
      return {overlay,name:mark.n,mark,mask:{...mark,x:p.x,z:p.z,blocks}};
    });
    for(const row of buildCityRoadRows(overlay)){
      const points=row[7],flat=[];
      for(let i=0;i+3<points.length;i+=4){
        flat.push(points[i],points[i+1],points[i+2],points[i+3]);
      }
      if(flat.length>=8)data.roads.push([row[0],row[1],row[2],row[3],row[4],row[5],row[6],flat]);
      const local=nationToCity(overlay,flat[0],flat[1]);
      overlay.stepByWay.set(row[0],api.dense(local.x,local.z)?CITY_STEP:19);
    }
    for(const block of map.buildings||[]){
      const [x,z,w,h,height,angle]=block;
      if(custom.some(mark=>cityLandmarkReplaces(mark,x,z,w,h)))continue;
      const {p,ex,ez}=overlayFrame(overlay,x,z),c=Math.cos(angle),s=Math.sin(angle);
      if(!data.mask.contains(p.x,p.z))continue;
      const wx=ex.x*c-ez.x*s,wz=ex.z*c-ez.z*s,dx=ex.x*s+ez.x*c,dz=ex.z*s+ez.z*c;
      data.buildings.push([p.x,p.z,w*Math.hypot(wx,wz),h*Math.hypot(dx,dz),height,Math.atan2(-wz,wx)]);
    }
    for(const place of map.places||[]){
      const p=cityToNation(overlay,place[1],place[2]);data.places.push([place[0],p.x,p.z,...place.slice(3)]);
    }
    for(const poi of map.pois||[]){
      const mark=poi[4];if(!mark)continue;
      const p=cityToNation(overlay,mark[0],mark[1]);
      data.pois.push([poi[3]||String(poi[0]),p.x,p.z,mark[2],mark[3],mark[4],null,mark[6]]);
    }
    for(const district of api.districts||map.districts||[]){
      if(!Array.isArray(district[2])){data.districts.push(district);continue}
      const rings=district[2].map(r=>transformedRing(r,overlay));
      const bounds=district[1];
      const corners=[cityToNation(overlay,bounds[0],bounds[1]),cityToNation(overlay,bounds[2],bounds[3])];
      data.districts.push([district[0],[Math.min(corners[0].x,corners[1].x),Math.min(corners[0].z,corners[1].z),
        Math.max(corners[0].x,corners[1].x),Math.max(corners[0].z,corners[1].z)],rings,...district.slice(3)]);
    }
    for(const poi of api.world?.pois||[]){
      // A pin belongs on the building. The separate approach is used by
      // navigation and the departure picker, even for a remote car park.
      const p=cityPoi(overlay,poi);
      data.places.push([poi.n,p.x,p.z,poi.district?1:0,null,p.driveX,p.driveZ]);
    }
    for(const area of api.world?.areas||[]){
      const p=cityToNation(overlay,area.x,area.z);
      data.areas.push({n:area.n,x:p.x,z:p.z});
    }
    return data;
  }
  function buildCityRoadRows(overlay){
    const api=overlay.api,source=api.map.roads,roads=[],junctions=new Map();
    if(api.map.roadElevation==='datum'){
      return source.map(row=>{
        const points=row[7].slice();
        for(let k=0;k<points.length;k+=4){
          const p=cityToNation(overlay,points[k],points[k+1]);
          points[k]=p.x;points[k+1]=p.z;
        }
        return [...row.slice(0,7),points];
      });
    }
    let size=source.reduce((sum,row)=>sum+row[7].length/4,0);
    const positions=new Float64Array(size*4),levels=new Int16Array(size),roadOf=new Uint32Array(size),grounds=new Float32Array(size),keys=new Uint32Array(size);
    let cursor=0;
    for(const row of source){
      const [id,name,w,structure,rank,oneway,lanes,points]=row,start=cursor;
      const rd={id,label:api.map.names[name],w,structure,rank,oneway,lanes,_ri:roads.length,_start:start,_end:start+points.length/4-1,anchors:[],elev:structure>0};
      roads.push(rd);
      let distance=0;
      for(let k=0;k<points.length;k+=4){
        if(k){distance+=Math.hypot(points[k]-points[k-4],points[k+1]-points[k-3])}
        const base=cursor*4,x=points[k],z=points[k+1],ground=api.terrain(x,z);
        positions[base]=x;positions[base+1]=ground+points[k+2];positions[base+2]=z;positions[base+3]=distance;
        grounds[cursor]=ground;levels[cursor]=Math.round(points[k+2]*100);roadOf[cursor]=rd._ri;
        const key=points[k+3];
        keys[cursor]=key;
        if(key){if(!junctions.has(key))junctions.set(key,[]);junctions.get(key).push(cursor);rd.anchors.push(cursor)}
        cursor++;
      }
    }
    for(const rd of roads)cityBridgeProfile(positions,levels,rd);
    cityProfileSmooth(positions,levels,roads);
    const grades=cityJunctionGrades(positions,roadOf,roads,junctions);
    cityProfileSmooth(positions,levels,roads,grades);
    return source.map((row,ri)=>{
      const rd=roads[ri],points=[];
      for(let i=rd._start;i<=rd._end;i++){
        const p=i*4,local=cityToNation(overlay,positions[p],positions[p+2]);
        points.push(local.x,local.z,positions[p+1]-grounds[i],keys[i]);
      }
      return[row[0],row[1],row[2],row[3],row[4],row[5],row[6],points];
    });
  }
  // 包文件名走注册表 filePrefix（jp-*/nz-*），不是国家 key——否则 japan-trunk.gz 404，进入门静默回退
  // 缓存版本戳：IndexedDB 按 URL 存 gz 原字节（feichi-nation-maps）。包换代而 URL 不变时浏览器会
  // 继续用旧包（v73 关东版干线 6.6MB 顶替 v74 全国版 19MB → map.bounds 变关东、跨県出生判出界）。
  // 版本取「干线 packBytes + 索引全部区包 packBytes 之和」——任何包重新生成都会换缓存键。
  const PACK_REV=(()=>{
    const total=(cfg.index||[]).reduce((n,p)=>n+(p.packBytes||0),0);
    return ((cfg.trunk&&cfg.trunk.packBytes)||0)+'-'+total;
  })();
  const URL=id=>{
    const u=(window.CITY_WEB_PACKS||{})[cfg.prefix+'-'+id]||`maps/${cfg.prefix}-${id}.gz`;
    const versioned=url=>url.includes('?v=')?url:url+(url.includes('?')?'&':'?')+'r='+PACK_REV;
    return Array.isArray(u)?u.map(versioned):versioned(u);
  };

  function int16Grid(grid,dataKey,src){
    let data=src._elev16||(src[dataKey]?nationInt16(src[dataKey]):null);
    if(!data)return null;
    // 格值是「相对基线」的 int16 差分（工具端 encode_field），baseline 在 grid[5]——读高程必须加回
    const [gx0,gz0,step,nx,nz,baseline,scale=1]=grid;
    if(data.length!==nx*nz||!(scale>0))return null;
    // NZ coarse grids include anomalous values down to -988 m. Replace
    // invalid corners before interpolation so a void cannot drag down a road.
    if(N.key==='nz'&&step>=180&&Number.isFinite(baseline)){
      const cutoff=(-5-baseline)*scale;
      if(data.some(v=>v<cutoff)){
        data=data.slice();
        for(let k=0;k<data.length;k++)if(data[k]<cutoff)data[k]=-baseline*scale;
      }
    }
    return (x,z)=>{
      const gx=(x-gx0)/step,gz=(z-gz0)/step;
      if(gx<0||gz<0||gx>=nx-1||gz>=nz-1)return NaN;
      const ix=Math.floor(gx),iz=Math.floor(gz),f=gx-ix,g=gz-iz,i=iz*nx+ix,H=data;
      return (baseline||0)+lerp(lerp(H[i],H[i+1],f),lerp(H[i+nx],H[i+nx+1],f),g)/scale;
    };
  }

  // 先解析覆盖范围最广的底图，再由粗到细混合。格缘只向下一层退让，
  // 避免在两个相邻区域的重叠区因下载顺序不同而切换高程。
  function nationTerrainBase(x,z,detail,source=N){
    let height=NaN;
    for(const layer of source._coarse||[]){
      height=layer(x,z);
      if(Number.isFinite(height))break;
    }
    let applied=false;
    function applyDetail(){
      if(!Number.isFinite(height))height=0;
      const pilot=detail.corridor?.(x,z);
      if(pilot)height=lerp(height,pilot.h,smooth(clamp(pilot.edge/120,0,1)));
      if(detail.dem)height=(detail.dem.overview||detail.dem.sample)(x,z,height);
      applied=true;
    }
    for(const fn of source._fine||[]){
      // The pilot tiles also contain upsampled coarse cells. Neither they
      // nor the 8 m layer may displace finer local or absolute surveys.
      if(detail&&!applied&&fn.step<=12)applyDetail();
      const h=fn(x,z);
      if(!Number.isFinite(h))continue;
      const t=clamp(fn.edgeDist(x,z)/(fn.blend||JAPAN_TERRAIN_BLEND),0,1);
      height=Number.isFinite(height)?lerp(height,h,smooth(t)):h;
    }
    if(detail&&!applied)applyDetail();
    return Number.isFinite(height)?height:0;
  }
  const tunnelData=N.key==='nz'&&typeof NZ_PORTAL_SURVEY!=='undefined'?NZ_PORTAL_SURVEY:null;
  const hillProfiles=N.key==='nz'&&typeof NZ_HILL_PROFILES!=='undefined'?NZ_HILL_PROFILES:null;
  const landmarkTerrain=N.key==='nz'&&typeof NZ_LANDMARK_DEM!=='undefined'?
    RallyRuntime.nzLandmarkTerrain(NZ_LANDMARK_DEM):null;
  let survey=tunnelData&&RallyRuntime.portalSurvey(tunnelData);
  N.terrain=(x,z,detail=N.detail,source=N)=>{
    let height=nationTerrainBase(x,z,detail,source);
    for(const overlay of source.cityOverlays){
      if(!overlay.data||!source.resident.includes(overlay.config.region))continue;
      const d=overlay.data,local=d.grid.sample(x,z);
      if(!local)continue;
      const absolute=!!overlay.config.absoluteElevation;
      let edge;
      if(absolute){
        // 在原始 UTM 网格内判断覆盖，不能把旋转后包围盒外角钳到边缘值。
        const w=d.elevationBounds;
        if(!w)continue;
        edge=Math.min(local.x-w[0],w[2]-local.x,local.z-w[1],w[3]-local.z);
        if(edge<=0)continue;
      }else{
        if(!d.mask.contains(x,z))continue;
        edge=d.mask.distance(x,z);
      }
      let h=overlay.api.terrain(local.x,local.z,absolute)+d.terrainOffset;
      if(!Number.isFinite(h))continue;
      // Outside the surveyed districts the rectangular Wellington DEM uses
      // older regional infill. Keep it as the fallback for holes in the 8 m
      // window and feather the change at the actual district boundary.
      if(absolute&&detail?.dem){
        const recent=(detail.dem.overview||detail.dem.sample)(x,z,h);
        if(recent!==h&&!d.mask.contains(x,z))
          h=lerp(h,recent,smooth(d.mask.distance(x,z,160)/160));
      }
      height=lerp(height,h,smooth(clamp(edge/JAPAN_TERRAIN_BLEND,0,1)));
      break;
    }
    // Regional 10 m and Wellington 12 m grids should not mask native
    // bare earth. Retain surveyed gorges, foundations and portals.
    if(detail?.dem?.nativeSample){
      const scenic=source._fine?.some(layer=>layer.step<=2.5&&layer.edgeDist(x,z)>=0);
      if(!scenic)height=detail.dem.nativeSample(x,z,height);
    }
    if(N.key==='nz'&&typeof nzppGrade==='function')height=nzppGrade(x,z,height);
    if(landmarkTerrain)height=landmarkTerrain.terrain(x,z,height);
    if(park)height=park.dem.height(x,z,height);
    return survey?survey.terrain(x,z,height):height;
  };
  N.activeCityOverlays=()=>N.cityOverlays.filter(o=>o.data&&N.resident.includes(o.config.region));
  async function prepareCityOverlays(){
    for(const overlay of N.cityOverlays){
      try{
        if(!overlay.api.map){
          if(!overlay.api.mapText)await overlay.api.prepare();
          decodeCityMap(overlay.api);
        }
        overlay.data=buildCityOverlay(overlay);
      }catch(error){
        overlay.data=null;
        console.warn(overlay.api.label+'高精度图层不可用，继续使用全国地图',error);
      }
    }
  }
  N.prepareCityOverlays=prepareCityOverlays;

  function refreshLayers(source=N){
    const coarse=[];
    if(source.dem900?.dem900Grid)coarse.push(int16Grid(source.dem900.dem900Grid,'dem900Data',source.dem900));
    if(source.trunk?.demGrid)coarse.push(int16Grid(source.trunk.demGrid,'demData',source.trunk));
    source._coarse=coarse.filter(Boolean);
    const fine=[];
    for(const id of source.resident){
      const pack=source.packs.get(id);
      if(!pack?.elevGrid)continue;
      const local=source.key==='nz'&&typeof NZ_SCENIC_DEM!=='undefined'?(NZ_SCENIC_DEM[id]||[]):[];
      for(const layer of [pack,pack.survey,...local]){
        if(!layer?.elevGrid)continue;
        if(layer!==pack&&!layer._elev16)layer._elev16=nationInt16(layer.elevData);
        const fn=int16Grid(layer.elevGrid,'elevData',layer);
        if(!fn)continue;
        const [gx0,gz0,step,nx,nz]=layer.elevGrid;
        fn.edgeDist=(x,z)=>Math.min(x-gx0,gx0+(nx-1)*step-x,z-gz0,gz0+(nz-1)*step-z);
        fn.step=step;fn.id=id;fn.blend=layer.blend;
        fine.push(fn);
      }
    }
    source._fine=fine.sort((a,b)=>b.step-a.step||a.id.localeCompare(b.id));
    for(const overlay of source.cityOverlays)if(overlay.data){
      if(overlay.config.absoluteElevation)continue; // 城市格海平面绝对高程（LiDAR）：以自身高度落地，锚到 DSM 虚高粗格会把整城抬 10~20m
      const p=cityToNation(overlay,0,0);
      overlay.data.terrainOffset=nationTerrainBase(p.x,p.z,null,source)-overlay.api.terrain(0,0);
    }
  }

  // 联络线解析：赛道环 → 最近既有路 junction 节点（key≠0，环 bbox 外 1.5km 内）直线焊上，
  // 让导航图连通（否则赛道是孤岛，寻路必失败）。凑齐全部即冻结（路网静态）；某赛道周边此刻
  // 没有已解码路网（车还远离那片）就返回部分结果，下次窗口重建再补。
  function resolveTrackLinks(roads){
    if(N.trackLinks)return N.trackLinks;
    const out=TRACKS.map(()=>null);
    const boxes=TRACKS.map(t=>{
      let bx0=Infinity,bz0=Infinity,bx1=-Infinity,bz1=-Infinity;
      for(const p of t.loop){bx0=Math.min(bx0,p[0]);bz0=Math.min(bz0,p[1]);bx1=Math.max(bx1,p[0]);bz1=Math.max(bz1,p[1])}
      return [bx0,bz0,bx1,bz1];
    });
    const R=1500,best=TRACKS.map(()=>({d:Infinity,v:null,k:0}));
    for(const r of roads){
      const pts=r[7];
      for(let i=0;i<pts.length;i+=4){
        const k=pts[i+3];if(!k)continue;
        const x=pts[i],z=pts[i+1];
        for(let ix=0;ix<TRACKS.length;ix++){
          const b=boxes[ix];
          if(x<b[0]-R||x>b[2]+R||z<b[1]-R||z>b[3]+R)continue;
          let dm=Infinity;
          for(const p of TRACKS[ix].loop){const dx=p[0]-x,dz=p[1]-z,d=dx*dx+dz*dz;if(d<dm)dm=d}
          if(dm<best[ix].d)best[ix]={d:dm,v:[x,z],k};
        }
      }
    }
    for(let ix=0;ix<TRACKS.length;ix++){
      const b=best[ix];
      if(!b.v)continue;
      const t=TRACKS[ix];let av=null,ad=Infinity;
      for(const p of t.loop){const dx=p[0]-b.v[0],dz=p[1]-b.v[1],d=dx*dx+dz*dz;if(d<ad){ad=d;av=p}}
      out[ix]=[av[0],av[1],b.v[0],b.v[1],b.k];
    }
    if(out.every(Boolean))N.trackLinks=out; // null=还有赛道没凑齐联络线（重建再试）
    return out;
  }

  // 驻留合并视图：pack 行优先（way id 去重掉干线副本——同一 OSM way 的完整收录），names 拼接偏移。
  // v80 两种口径：
  //   full=false：只取车周 JAPAN_BUILD_R 窗口内的路/建筑（v2 包按块解码，进入本函数的数据本来就只有窗口附近；
  //     这里再按顶点精确裁一刀，保证 track 规模只跟窗口走）
  //   full=true ：导航/远目的地用全量驻留（干线仍按驻留窗并集外 80km 切片，避免全国 800 万采样进图）
  const TRUNK_SLICE=80000;
  function packRoads(p){ // v2 按已解码块取，v1/JSON 整包
    if(!p._blocks)return p.roads||[];
    const out=[];
    for(const b of p._blocks.values())for(const r of b.roads)out.push(r);
    return out;
  }
  function packBuildings(p){
    if(!p._blocks)return p.buildings||[];
    const out=[];
    for(const b of p._blocks.values())for(const r of b.buildings)out.push(r);
    return out;
  }
  function clipRoadByOverlay(row,overlays,keepInside){
    if(!overlays.length)return keepInside?[]:[row];
    const pts=row[7],parts=[],inside=(x,z)=>overlays.some(o=>o.data.mask.contains(x,z)),wanted=(x,z)=>inside(x,z)===keepInside;
    let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
    for(let i=0;i<pts.length;i+=4){x0=Math.min(x0,pts[i]);z0=Math.min(z0,pts[i+1]);x1=Math.max(x1,pts[i]);z1=Math.max(z1,pts[i+1])}
    if(overlays.every(o=>x1<o.data.bounds[0]||x0>o.data.bounds[2]||z1<o.data.bounds[1]||z0>o.data.bounds[3]))return keepInside?[]:[row];
    let run=[];
    const add=(x,z,y,key)=>{const last=run.length-4;if(last<0||Math.abs(run[last]-x)>1e-5||Math.abs(run[last+1]-z)>1e-5)run.push(x,z,y,key)};
    const flush=()=>{if(run.length>=8)parts.push([row[0],row[1],row[2],row[3],row[4],row[5],row[6],run]);run=[]};
    for(let i=0;i+4<pts.length;i+=4){
      const ax=pts[i],az=pts[i+1],ay=pts[i+2],ak=pts[i+3],bx=pts[i+4],bz=pts[i+5],by=pts[i+6],bk=pts[i+7];
      const steps=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/6));
      let f0=0,x=ax,z=az,y=ay,w0=wanted(x,z);
      if(i===0&&w0)add(x,z,y,ak);
      for(let q=1;q<=steps;q++){
        const f1=q/steps,nx=lerp(ax,bx,f1),nz=lerp(az,bz,f1),ny=lerp(ay,by,f1),w1=wanted(nx,nz);
        if(w0===w1){if(w1)add(nx,nz,ny,q===steps?bk:0)}
        else{
          let lo=f0,hi=f1;
          for(let n=0;n<12;n++){
            const mid=(lo+hi)*.5,mx=lerp(ax,bx,mid),mz=lerp(az,bz,mid);
            if(wanted(mx,mz)===w0)lo=mid;else hi=mid;
          }
          const f=(lo+hi)*.5,cx=lerp(ax,bx,f),cz=lerp(az,bz,f),cy=lerp(ay,by,f);
          if(w0){add(cx,cz,cy,0);flush()}else add(cx,cz,cy,0);
          if(w1)add(nx,nz,ny,q===steps?bk:0);
        }
        f0=f1;x=nx;z=nz;y=ny;w0=w1;
      }
    }
    flush();return parts;
  }
  function clipRoadOutsideOverlays(row,overlays){return clipRoadByOverlay(row,overlays,false)}
  // 两套包的路口编号各自生成。接缝只接同一条 OSM 道路的边界端点，
  // 避免把并行车道、匝道或不同高度的道路误连。
  function stitchOverlayRoads(roads,overlayRows,overlays,outsideWays,seams,datumRows,terrain){
    if(!overlayRows.size)return;
    const outsideByWay=new Map();
    const nearBoundary=(points,i,layers,tolerance)=>layers.some(
      overlay=>overlay.data.mask.distance(points[i],points[i+1],tolerance)<tolerance);
    for(const row of roads){
      if(overlayRows.has(row)||!outsideWays.has(row[0]))continue;
      const points=row[7],ends=outsideByWay.get(row[0])||[];
      const count=ends.length;
      for(const i of [0,points.length-4]){
        if(!nearBoundary(points,i,overlays,.02))continue;
        ends.push({row,start:i===0});
      }
      if(ends.length>count){outsideByWay.set(row[0],ends);row[7]=points.slice()}
    }
    const next=new Map(),previous=new Set(),groundRows=new Set();
    let nextKey=2000000000;
    for(const [row,overlay] of overlayRows){
      const candidates=outsideByWay.get(row[0]),points=row[7];
      if(!candidates)continue;
      for(const i of [0,points.length-4]){
        if(!nearBoundary(points,i,[overlay],8))continue;
        let best=null,score=Infinity;
        const a=i===0?4:i-4,ax=points[a]-points[i],az=points[a+1]-points[i+1];
        for(const end of candidates){
          if(end.used||row[3]!==end.row[3])continue;
          const other=end.row[7],j=end.start?0:other.length-4,dir=end.start?4:-4;
          if(points[i+3]&&other[j+3])continue;
          // 两条简化折线沿边界斜穿时，切点沿道路方向可以相差多个采样间距。
          // 向全国折线内部投影，只能裁掉无路口的重叠前缀，不跨越另一处边界。
          let along=0;
          for(let k=j;k+dir>=0&&k+dir<other.length&&along<=JAPAN_TRUNK_STEP;k+=dir){
            if(k!==j&&(other[k+3]||other[j+3]))break;
            const b=k+dir,bx=other[b]-other[k],bz=other[b+1]-other[k+1],len=Math.hypot(bx,bz);
            if(!len)continue;
            const dx=points[i]-other[k],dz=points[i+1]-other[k+1];
            const t=clamp((dx*bx+dz*bz)/(len*len),0,1);
            const gap=Math.hypot(dx-t*bx,dz-t*bz),travel=along+t*len;
            along+=len;
            if(ax*bx+az*bz>=-.65*Math.hypot(ax,az)*len)break;
            if(travel>JAPAN_TRUNK_STEP||gap>=(travel>0?Math.min(3,row[2]*.5):8))continue;
            // An OSM way crossing the boundary retains its identity and
            // structure. Compare offsets only if both came from offset packs.
            if(!datumRows.has(row)&&Math.abs(points[i+2]-lerp(other[k+2],other[b+2],t))>2)continue;
            if(other[j+3]&&travel>0)continue;
            if((1-t)*len<.25)continue;
            const cost=gap+travel*.08;
            if(cost<score){score=cost;best={end,k}}
          }
        }
        if(!best)continue;
        const {end,k}=best,other=end.row[7];
        // Convert the outside fragment once. An inside way can cross the
        // boundary repeatedly, and must stay in the same datum at both ends.
        if(datumRows.has(row)&&!datumRows.has(end.row)){
          // A terrain-derived absolute height is still replaceable outside
          // the city. Preserve authored approach offsets and structures.
          let ground=end.row[3]===0;
          for(let j=0;j<other.length;j+=4){
            if(other[j+2]!==0)ground=false;
            other[j+2]+=terrain(other[j],other[j+1]);
          }
          if(ground)groundRows.add(end.row);
          datumRows.add(end.row);
        }
        end.used=true;
        if(end.start)other.splice(0,k);else other.length=k+4;
        const j=end.start?0:other.length-4,key=points[i+3]||other[j+3]||nextKey++;
        // A deck cut at the shoreline can terminate outside the overlay.
        // Its unconnected end has no pier-height control in the national pack.
        if(row[3]===1&&datumRows.has(row)&&!other[3]&&!other.at(-1)){
          for(let p=2;p<other.length;p+=4)other[p]=points[i+2];
        }
        // 有路口编号的一侧保留原位，另一侧吸附到同一位置和高度。
        if(other[j+3])for(let k=0;k<3;k++)points[i+k]=other[j+k];
        else for(let k=0;k<3;k++)other[j+k]=points[i+k];
        points[i+3]=other[j+3]=key;
        // 同向同截面的同一 OSM way 在采样前恢复成一条折线。桥梁限高、隧道纵坡、
        // 切向、路肩和 UV 都只算一次。真实路口保留节点编号和独立路段。
        if(key>=2000000000&&key<nextKey&&(i===0)!==end.start&&
          row[2]===end.row[2]&&row[4]===end.row[4]&&row[5]===end.row[5]&&row[6]===end.row[6]){
          const left=i===0?end.row:row,right=i===0?row:end.row;
          next.set(left,right);previous.add(right);
          // Direction along the merged way towards the national fragment.
          seams.set(key,groundRows.has(end.row)?(right===end.row?1:-1):0);
        }
      }
    }
    if(!next.size)return;
    // 从链头合并。闭环没有链头，保留原先的共享路口连接。
    const consumed=new Set();
    for(const head of next.keys()){
      if(previous.has(head))continue;
      const path=head[7];
      for(let tail=next.get(head);tail;tail=next.get(tail)){
        const points=tail[7];
        for(let i=4;i<points.length;i++)path.push(points[i]);
        consumed.add(tail);
      }
    }
    let count=0;
    for(const row of roads)if(!consumed.has(row))roads[count++]=row;
    roads.length=count;
  }
  function mergedMap(full,cx,cz,terrain=N.terrain){
    return mergeSteps(full,cx,cz,terrain).next().value;
  }
  function* mergeSteps(full,cx,cz,terrain,due,physics=null){
    const source=physics||N,trunk=source.trunk,packs=source.resident.map(id=>source.packs.get(id)).filter(Boolean);
    const overlays=physics?source.cityOverlays.filter(o=>o.data):N.activeCityOverlays();
    const datumRows=new Set();
    const R=physics?.radius??JAPAN_BUILD_R,buildingRadius=physics?.reach??JAPAN_BLD_R;
    let keepRoad;
    const remote=full&&N.key==='nz'&&N.navGoal;
    if(full&&!remote){
      let bx0=Infinity,bz0=Infinity,bx1=-Infinity,bz1=-Infinity;
      for(const p of packs){
        const b=p.bounds;if(!b)continue;
        bx0=Math.min(bx0,b[0]);bz0=Math.min(bz0,b[1]);
        bx1=Math.max(bx1,b[2]);bz1=Math.max(bz1,b[3]);
      }
      const sliced=Number.isFinite(bx0),S=TRUNK_SLICE;
      keepRoad=pts=>{
        if(!sliced)return true;
        for(let i=0;i<pts.length;i+=4){
          const x=pts[i],z=pts[i+1];
          if(x>=bx0-S&&x<=bx1+S&&z>=bz0-S&&z<=bz1+S)return true;
        }
        return false;
      };
    }else{
      // 窗口渲染分层（数据仍在包里全保留）：rank≤4 干道吃满 20km 窗；rank≥5 支路与建筑
      // 只 mesh 到建图中心 BLD_R=9km 圈（v80 渲染语义，但中心跟随车辆窗口而非固定県厅）——
      // 全量東京 20km 窗 = 270 万栋（岡山全域 3.2 倍），不分会把首进建图拖到分钟级
      keepRoad=(pts,rank)=>{
        if(remote&&Math.abs(pts[0]-remote[0])<=JAPAN_BLD_R&&Math.abs(pts[1]-remote[1])<=JAPAN_BLD_R)return true;
        if(!physics&&rank>=5)return Math.abs(pts[0]-cx)<=JAPAN_BLD_R&&Math.abs(pts[1]-cz)<=JAPAN_BLD_R;
        for(let i=0;i<pts.length;i+=4)
          if(Math.abs(pts[i]-cx)<=R&&Math.abs(pts[i+1]-cz)<=R)return true;
        return false;
      };
    }
    const keepBld=full&&!remote?null:(b=>Math.abs(b[0]-cx)<=buildingRadius&&Math.abs(b[1]-cz)<=buildingRadius);
    const trunkRoads=packRoads(trunk),packRoadsById=packs.map(packRoads);
    const packWays=new Set();
    for(const list of packRoadsById)for(const r of list)packWays.add(r[0]);
    const trunkWays=overlays.length||remote?new Set(trunkRoads.map(r=>r[0])):null;
    // Each export numbers junctions independently. Match nodes only on a
    // shared OSM way, then translate every incident regional street.
    const joinRegions=remote||N.key==='nz'&&packs.length>1;
    const trunkById=joinRegions&&new Map(trunkRoads.map(r=>[r[0],r[7]]));
    function regionalKeys(list){
      const keys=new Map();
      for(const [id,,,,,,,pts] of list){
        const base=trunkById.get(id);
        if(!base)continue;
        let j=0;
        for(let i=0;i<pts.length;i+=4){
          if(!pts[i+3])continue;
          for(let k=j;k<base.length;k+=4){
            if(!base[k+3]||base[k]!==pts[i]||base[k+1]!==pts[i+1])continue;
            keys.set(pts[i+3],base[k+3]);
            j=k+4;break;
          }
        }
      }
      return keys;
    }
    const roads=[],names=[...trunk.names],seen=new Set(),overlayPois=[],overlayLandmarks=[],overlayDistricts=[],blds=[],overlayRows=new Map(),outsideWays=new Set();
    for(const overlay of overlays){
      const d=overlay.data,off=names.length,source=N.cityOverlays.indexOf(overlay);
      for(const name of d.names||[])names.push(name);
      for(const r of d.roads){
        if(due?.())yield;
        if(physics&&!keepRoad(r[7],r[4]))continue;
        // 高清导入器已给边界留出短缓冲。只有两侧都有同一 way 时才需要分割。
        // 高清独有的下水坡道和服务道路保留源端点，不能在海岸线处人为截短。
        const shared=packWays.has(r[0])||trunkWays.has(r[0]);
        const pieces=shared?clipRoadByOverlay(r,[overlay],true):
          d.mask.contains(r[7][0],r[7][1])||clipRoadByOverlay(r,[overlay],true).length?[r]:[];
        for(const piece of pieces){
          if(!(remote&&trunkWays.has(r[0]))&&!keepRoad(piece[7],piece[4]))continue;
          const row=[piece[0],piece[1]+off,piece[2],piece[3],piece[4],piece[5],piece[6],piece[7].slice()];
          for(let i=3;i<row[7].length;i+=4){
            const key=row[7][i];
            if(key)row[7][i]=-(key*N.cityOverlays.length+source);
          }
          if(overlay.api.map.roadElevation==='datum')datumRows.add(row);
          const override=overlay.api.map.roadOverrides?.get(row[0]);
          if(override)row.manualOverride=override;
          if(shared){outsideWays.add(row[0]);overlayRows.set(row,overlay)}
          roads.push(row);
        }
      }
      for(const b of d.buildings||[])if(!keepBld||keepBld(b))blds.push(b);
      overlayPois.push(...(d.pois||[]));
      if(d.customLandmarks?.length)overlayLandmarks.push(...d.customLandmarks);
      overlayDistricts.push(...d.districts);
    }
    for(const r0 of trunkRoads){
      if(due?.())yield;
      if(packWays.has(r0[0]))continue;
      for(const r of clipRoadOutsideOverlays(r0,overlays)){
        if(!remote&&!keepRoad(r[7],r[4]))continue;
        seen.add(r[0]);roads.push(outsideWays.has(r[0])?r.slice():r);
      }
    }
    for(const [pi,p] of packs.entries()){
      const list=packRoadsById[pi];let off=-1;
      const keys=joinRegions&&regionalKeys(list);
      for(const r0 of list){
        if(due?.())yield;
        if(seen.has(r0[0])||physics&&!keepRoad(r0[7],r0[4]))continue;
        const fragments=clipRoadOutsideOverlays(r0,overlays).filter(r=>remote&&trunkWays.has(r[0])||keepRoad(r[7],r[4]));
        if(!fragments.length)continue;
        seen.add(r0[0]);
        if(off<0){off=names.length;for(const n of p.names)names.push(n)}
        for(const r of fragments){
          const pts=joinRegions?r[7].slice():r[7];
          if(joinRegions)for(let i=3;i<pts.length;i+=4){
            if(pts[i])pts[i]=keys.get(pts[i])??(pi+1)*1e10+pts[i];
          }
          // A regional export omits a junction when the next way lies outside it.
          const base=joinRegions&&trunkById.get(r[0]);
          if(base)for(const i of [0,pts.length-4]){
            const j=i===0?0:base.length-4;
            if(!pts[i+3]&&pts[i]===base[j]&&pts[i+1]===base[j+1])pts[i+3]=base[j+3];
          }
          roads.push([r[0],r[1]+off,r[2],r[3],r[4],r[5],r[6],pts]);
        }
      }
      for(const b of packBuildings(p)){
        if(due?.())yield;
        if((!keepBld||keepBld(b))&&!overlays.some(o=>o.data.mask.contains(b[0],b[1])))blds.push(b);
      }
    }
    const seams=new Map();
    // Apply the OSM fallback to the working rows only. Keep the cached
    // regional and trunk packs, measured widths and explicit lane counts.
    if(N.key==='nz'&&typeof NZ_SH35_TWO_LANE!=='undefined')for(let i=0;i<roads.length;i++){
      if((i&511)===0&&due?.())yield;
      const row=roads[i];
      if(row[6]!==3||row[5]||datumRows.has(row)||!NZ_SH35_TWO_LANE.has(row[0]))continue;
      const lane=row[4]===1?3.55:3.25;
      if(Math.abs(row[2]-(lane*3+.35))>.051)continue;
      const corrected=roads[i]=row.slice();
      corrected[2]=row[4]===1?7.4:6.8;
      corrected[6]=2;
    }
    stitchOverlayRoads(roads,overlayRows,overlays,outsideWays,seams,datumRows,terrain);
    if(N.key==='nz'&&typeof NZ_SCENIC_ACCESS!=='undefined')for(const site of NZ_SCENIC_ACCESS){
      RallyRuntime.joinScenicAccess(site,roads,names,datumRows,terrain);
    }
    // 真实赛道注入：主环（贴地 y=0，末端回起点闭合）+ 到最近既有路 junction 节点的联络线。
    // 环不进 keepRoad 窗口裁剪——每环几百样本恒定在场，大地图全程可见/可传送；
    // 联络线借 junction key 与路网焊成连通图（导航可达）。way id 用 11e10/12e10 段避开 OSM id。
    let trackPlaces=null;
    if(!physics&&TRACKS.length){
      const links=resolveTrackLinks(roads);
      for(const [ix,t] of TRACKS.entries()){
        const ni=names.length;names.push(t.name);
        const flat=[],link=links&&links[ix],closure=2100000000+ix*2;
        const [fx,fz]=t.loop[0],joint=link&&link[0]===fx&&link[1]===fz?closure:closure+1;
        for(const [x,z] of t.loop)flat.push(x,z,0,x===fx&&z===fz?closure:link&&x===link[0]&&z===link[1]?joint:0);
        flat.push(fx,fz,0,closure);
        roads.push([11000000000+ix,ni,t.width,0,3,0,4,flat]);
        if(link){
          const ln=names.length;names.push(t.short+'联络线');
          roads.push([12000000000+ix,ln,8,0,3,0,2,[link[0],link[1],0,joint,link[2],link[3],0,link[4]]]);
        }
        (trackPlaces||(trackPlaces=[])).push([t.short,...t.start,false,N.key==='nz'?t.id:null]);
      }
    }
    const stepByWay=new Map();
    for(const overlay of overlays)for(const [id,step] of overlay.stepByWay||[])stepByWay.set(id,step);
    // A profile can lock a road without changing the units of its source vertices.
    const profileRows=new Set();
    const measuredRoadProfiles=Object.assign({},trunk.measuredRoadProfiles,...packs.map(p=>p.measuredRoadProfiles));
    if(tunnelData?.profiles){
      Object.assign(measuredRoadProfiles,tunnelData.profiles);
      for(const row of roads){
        const profile=tunnelData.profiles[row[0]];
        if(profile&&(row[3]===0||row[3]===1&&profile.every(p=>p?.[3]===1)))profileRows.add(row);
      }
    }
    for(const pack of packs){
      if(!pack.survey)continue;
      const profiles=pack.survey.profiles;
      Object.assign(measuredRoadProfiles,profiles);
      for(const row of roads)if(profiles[row[0]])profileRows.add(row);
    }
    return {roads,names,seams,datumRows,profileRows,details:packs.map(p=>p.detail).filter(Boolean),limits:trunk.limits,bounds:trunk.bounds,stepByWay,measuredRoadProfiles,overlayMasks:overlays.map(o=>o.data.mask),overlayPois,overlayLandmarks,
      buildings:blds,
      districts:overlayDistricts.concat(packs.flatMap(p=>p.districts||[]),trunk.districts),
      pois:overlayPois.concat(packs.flatMap(p=>p.pois||[])),
      places:trackPlaces?trackPlaces.concat(overlays.flatMap(o=>o.data.places),packs.flatMap(p=>p.places||[])):
        overlays.flatMap(o=>o.data.places).concat(packs.flatMap(p=>p.places||[]))};
    // 注：窗口内一条路都没有（出生点/索引坐标与包内路网不在一起，如仓库里 nelson 的旧索引）时，
    // 调用方 refresh 会退回全量驻留；buildTrack 另有空图守卫，避免 spatial 索引拿到 Infinity 边界。
  }

  // bbox 框外距离（框内=0）——窗口决策/城区接近判断共用的量尺
  function boundsDistance(b,x,z){
    const [x0,z0,x1,z1]=b;
    return Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1));
  }
  // NZ 各区源包按窗口裁切，有大量重复道路。用实际区界决定归属和预取，
  // 外接矩形只用于快速排除远区，不能把海峡对岸或矩形角落当成本区。
  function prefDistance(pref,x,z){
    const d=boundsDistance(pref.bounds,x,z);
    return N.key==='nz'&&d<=JAPAN_PACK_KEEP&&pref.outline?.length?
      RallyRuntime.regionDistance(pref.outline,x,z):d;
  }

  function desired(x,z,entryRegion){
    const want=[];
    // 瘦身站：缺包県不进目标集合——否则驻留永远追不上 want，tick 每秒强制重建（闪烁+烧 CPU）
    const P=window.CITY_WEB_PACKS;
    const loadable=j=>!P||(j.packs||[j.id]).every(f=>!!P[cfg.prefix+'-'+f]);
    const push=(id,d,pinned)=>{
      const w=want.find(w=>w.id===id);
      if(w){if(pinned)w.pinned=true}
      else want.push({id,d,pinned:!!pinned});
    };
    if(entryRegion)push(entryRegion,-1,true);
    // NZ 进建图窗再取相邻分区，出卸载圈才释放，避免沿边界行车时反复换包。
    for(const pref of cfg.index){
      if(!loadable(pref))continue;
      const d=prefDistance(pref,x,z);
      const reach=N.key==='nz'?(N.resident.includes(pref.id)?JAPAN_DROP:JAPAN_BUILD_R):JAPAN_PACK_KEEP;
      if(d<=reach)push(pref.id,d,false);
    }
    // 车所在 dense 框（県厅 7km 圈）的県 pin 死——bbox 距离并列时 spawn 県可能排在别県后面，被预算挤出去就进不了图
    for(const pref of cfg.index)
      if(loadable(pref)&&pref.dense&&x>=pref.dense[0]&&x<=pref.dense[2]&&z>=pref.dense[1]&&z<=pref.dense[3])push(pref.id,0,true);
    // 导航远目的地（navEnsure 期间）：目的地所在県 pin 死，否则全量驻留里也没有目的地的路
    if(N.navGoal){
      const [gx,gz,region]=N.navGoal;
      for(const pref of cfg.index){
        if(!loadable(pref))continue;
        if(region?pref.id===region:prefDistance(pref,gx,gz)===0){push(pref.id,0,true);break}
      }
    }
    if(!N.navGoal&&!nav.continuation&&nav.active&&nav.route&&game.track?.nation===N.key){
      const S=game.track.samples,route=nav.route;
      for(let k=nav.ptr;k<route.length;k+=120){
        const p=S[route[k]].p;
        for(const pref of cfg.index)
          if(loadable(pref)&&prefDistance(pref,p.x,p.z)<JAPAN_PREFETCH)push(pref.id,prefDistance(pref,x,z),true);
      }
      const goal=S[route[route.length-1]].p;
      for(const pref of cfg.index)
        if(prefDistance(pref,goal.x,goal.z)===0)push(pref.id,prefDistance(pref,x,z),true);
    }
    // 导航目的地所在区永远在场（reroute 需要它）；其余按距车远近截到窗口上限，
    // 再按路网行数预算封顶（関東 4 県 180 万行也不再直接进图——v80 按块只解 20km 窗口）
    want.sort((a,b)=>(b.pinned-a.pinned)||(a.d-b.d));
    const prefById=id=>cfg.index.find(p=>p.id===id);
    const picked=[];
    let budget=JAPAN_ROW_BUDGET;
    for(const w of want.slice(0,JAPAN_WINDOW_MAX)){
      if(picked.includes(w.id))continue;
      const rows=(prefById(w.id)||{}).roads||0;
      if(picked.length&&budget-rows<0)continue; // 装不下跳过（后头可能有更小的），pin 的在队首不会被挤
      picked.push(w.id);budget-=rows;
    }
    return picked.sort();
  }

  // 后台分帧建图：makeCityTrack 的分帧克隆（产出与 makeCityTrack 完全同形）；
  // citySamples/citySpatialIndex 等机制函数直接复用 061。
  // 分帧让渡：RAF 为主，setTimeout(0) 兜底——IAB/后台标签会把 RAF 冻住（页面 visible 但合成器不出帧），
  // 没有兜底时后台加载/换驻永远停在 building:true；50ms 级兜底会把 12ms 预算拖成 20% 占空比（建图 5 倍慢）
  const yieldFrame=()=>new Promise(r=>{let done=false;const go=()=>{if(!done){done=true;r()}};requestAnimationFrame(go);setTimeout(go,0)});
  // 高清包的纵断面已平滑，全国包保存的是相对 DEM 的原始偏移。
  // 先合并重叠过渡区，再按弧长重采样，真实路口和道路端点是固定控制点。
  function blendOverlayGrades(roads,positions,junctions,{seams,roadProfiles,measuredRoadProfiles}){
    if(!seams.size)return;
    const cuts=new Map();
    for(const [key,side] of seams)for(const i of junctions.get(key)||[])cuts.set(i,side);
    const P=positions,height=i=>P[4*i+1];
    for(const rd of roads){
      if(rd.structure!==0||!rd.anchors.some(i=>cuts.has(i)))continue;
      const profile=roadProfiles?.get(rd.id);
      if(profile&&rd.datum&&!rd.passage&&!rd.scenic&&!measuredRoadProfiles?.[rd.id]&&!hillProfiles?.[rd.id])
        RallyRuntime.applyStitchedProfile(profile,rd,P,cuts);
      // The national projection is rounded to Float32 before rendering.
      // Short boundary fragments need the actual run of those vertices.
      const runAt=new Float64Array(rd._end-rd._start+1),d=i=>runAt[i-rd._start];
      for(let i=rd._start+1;i<=rd._end;i++){
        runAt[i-rd._start]=d(i-1)+Math.hypot(P[i*4]-P[i*4-4],P[i*4+2]-P[i*4-2]);
      }
      let start=rd._start;
      const spans=[];
      for(const end of [...rd.anchors,rd._end]){
        if(cuts.has(end))continue;
        if(end>start)spans.push([start,end]);
        start=end;
      }
      for(const [a,b] of spans){
        const joins=rd.anchors.filter(i=>i>a&&i<b&&cuts.has(i));
        if(!joins.length)continue;
        const distance=i=>{
          let min=Infinity;
          for(const k of joins)min=Math.min(min,Math.abs(d(k)-d(i)));
          return min;
        };
        const values=new Float64Array(b-a+1);
        for(let i=a;i<=b;i++){
          const delta=distance(i);
          values[i-a]=height(i);
          if(i===a||i===b||delta>=48)continue;
          let sum=0,weight=0;
          // 距离权重避免边界附近的短残段被当成多个独立测量值。
          let lo=i;
          while(lo>a&&d(i)-d(lo-1)<=30)lo--;
          for(let j=lo;j<=b&&d(j)-d(i)<=30;j++){
            const w=(d(Math.min(j+1,b))-d(Math.max(j-1,a)))*Math.exp(-.5*((d(j)-d(i))/10)**2);
            sum+=w*height(j);weight+=w;
          }
          const t=1-smooth(clamp((delta-18)/30,0,1));
          if(weight)values[i-a]=lerp(height(i),sum/weight,t);
        }
        // 仅约束过渡带。固定端点的实测平均坡度给出可行下限。
        for(let i=a+1;i<b;){
          if(distance(i)>=48){i++;continue}
          const l=i-1;
          while(i<b&&distance(i)<48)i++;
          const r=i,run=d(r)-d(l);
          if(run<=0)continue;
          const limit=Math.max(rd.rank<=2?.09:.16,Math.abs(height(r)-height(l))/run);
          for(let j=l+1;j<r;j++){
            const prev=values[j-1-a],rise=limit*(d(j)-d(j-1)),remaining=limit*(d(r)-d(j));
            const y=clamp(values[j-a],Math.max(prev-rise,height(r)-remaining),Math.min(prev+rise,height(r)+remaining));
            values[j-a]=y;
            // 纵坡找平不改变原始桥隧层级，避免把路堤误标成高架。
            P[4*j+1]=y;
          }
        }
      }
    }
  }
  // Each iterator owns its unfinished arrays. Only publish the completed
  // track. Inactive tabs still progress via the normal frame fallback.
  async function mapWork(make,live,arriving=false){
    let deadline;
    const work=make(()=>performance.now()>=deadline);
    while(!live||live()){
      // Live background rebuilds compete with input, streaming and drawing.
      // Keep the larger slice during transfers, when the old view is frozen.
      deadline=performance.now()+(!live?12:arriving?2.5:1);
      const part=work.next();
      if(part.done)return part.value;
      if(live)await new Promise(done=>RallyRuntime.scheduleFrame(done,arriving?4:45));
      else await yieldFrame();
    }
    work.return();
  }
  function buildTrack(map,detail=N.detail,live=null,arriving=false){
    return mapWork(due=>trackSteps(map,detail,due),live,arriving);
  }
  function* trackSteps(map,detail,due){
    const terrain=map.physicsTerrain||((x,z)=>N.terrain(x,z,detail));
    const roads=[],junctions=new Map();
    let width=0,length=0,size=0;
    // Twin bores at the Rinkai Tunnel share a narrow central divider.
    const rinkaiBore=id=>id===31706455||id===24059955||id===150870039;
    // From the eastern portal outwards, every 20 m along each OSM alignment.
    // Tokyo LP 09LD5901. The ramp lip uses the adjacent exposed pavement
    // where the airborne returns include the structure above the roadway.
    const rinkaiApproach={
      817912288:[-6.1,-5.5,-4.7,-3.9,-3.1,-2.4,-1.6,-.8],
      96782116:[-6.1,-5.3,-4.5,-3.8,-3.3,-3,-2.8,-2.7],
      826174060:[-6.1,-5.5,-4.7,-3.9,-3.1,-2.3,-1.5,-.8,.1],
      96782554:[-6.1,-5.3,-4.5,-3.8,-3.3,-3,-2.8,-2.8]
    };
    const clearanceByWay=N.key==='japan'&&typeof JAPAN_BRIDGE_CLEARANCE!=='undefined'?JAPAN_BRIDGE_CLEARANCE:{};
    const splitWays=N.key==='japan'?oneWaySplitIds(map.roads):new Set();
    // 阪神11号出入桥段：四层主线沿三层道路并行。维持整跨高差，
    // 在两端相连的道路上过渡。按共享节点坐标定位以兼容窗口裁切。
    const osakaDeckApproaches=N.key==='japan'?{
      1076735474:[-183785,198915],838848874:[-183785,198915],
      1245760341:[-183538,199095]
    }:{};
    const focus=map.profileCenter||detail?.dem;
    const segmentStep=(id,rank,structure,points,k)=>{
      if(hillProfiles?.[id])return 2.5;
      // Keep the driving grid equally fine on side streets and highways,
      // including long segments whose endpoints straddle the window.
      const dem=detail?.dem;
      if(N.key==='nz'&&focus&&Math.min(points[k-4],points[k])<=focus.x+1800&&
         Math.max(points[k-4],points[k])>=focus.x-1800&&Math.min(points[k-3],points[k+1])<=focus.z+1800&&
         Math.max(points[k-3],points[k+1])>=focus.z-1800)return 2.5;
      if(N.key==='nz'&&structure===-1)return 6;
      if(splitWays.has(id))return 4;
      if(N.key==='japan'&&rinkaiApproach[id])return 5;
      if(N.key==='japan'&&rinkaiBore(id)&&Math.max(points[k-2],points[k+2])>-CITY_TUNNEL_COVER)return 2.5;
      if(clearanceByWay[id]||osakaDeckApproaches[id])return 4;
      if(map.measuredRoadProfiles?.[id])return 6;
      if(dem?.keys.length&&Math.abs(points[k]-dem.x)<2350&&Math.abs(points[k+1]-dem.z)<2350)return 8;
      const dense=map.stepByWay?.get(id),inside=dense!=null&&map.overlayMasks?.some(mask=>mask.contains((points[k-4]+points[k])*.5,(points[k-3]+points[k+1])*.5));
      if(inside)return structure!==0||points[k-1]||points[k+3]?Math.min(6,dense):dense;
      return rank<=2?JAPAN_TRUNK_STEP:19;
    };
    for(const row of map.roads){
      const [id,name,w,structure,rank,oneway,lanes,points]=row;
      const rd={id,label:map.names[name],w,structure,rank,oneway,lanes,
        _ri:roads.length,_start:size,_end:0,anchors:[],scn:{},elev:structure>0,ring:0};
      if(map.datumRows?.has(row)||map.profileRows?.has(row))rd.datum=rd.fixedProfile=true;
      if(row.scenic)rd.scenic=true;
      if(N.key==='nz')applyNzRoadTags(rd);
      if(row.manualOverride)registerRoadOverride(roads,rd,row.manualOverride);
      if(rd.mappedTunnel&&tunnelData?.inclines?.[id])
        rd.incline=Math.max(rd.incline||0,tunnelData.inclines[id]);
      if(N.key==='nz'&&!rd.manualProfile&&rd.structure>=0&&!rd.roundabout&&!rd.passage){
        const bundled=typeof NZ_ROAD_WIDTHS!=='undefined'&&NZ_ROAD_WIDTHS[id];
        const measured=map.widths?.get(id);
        const observations=measured&&bundled?measured.concat(bundled.filter(([x,z])=>
          !measured.some(p=>Math.abs(p[0]-x)<1&&Math.abs(p[1]-z)<1))):measured||bundled;
        if(observations){
          rd.widthProfile=observations;
          for(const point of observations)width=Math.max(width,point[2]);
        }
      }
      // 全国口径统一 19m 采样（061-city 的 CITY_STEP=9m 是单城 CBD 口径）；干线 rank≤2 走 29m
      rd.step=map.stepByWay?.get(id)??(rank<=2?JAPAN_TRUNK_STEP:19);
      size++;
      let x0=points[0],x1=x0,z0=points[1],z1=z0;
      for(let k=4;k<points.length;k+=4){
        x0=Math.min(x0,points[k]);x1=Math.max(x1,points[k]);z0=Math.min(z0,points[k+1]);z1=Math.max(z1,points[k+1]);
        const step=segmentStep(id,rank,rd.structure,points,k);
        if(N.key==='nz'&&step===2.5)rd.denseTerrain=true;
        size+=Math.max(1,Math.ceil(Math.hypot(points[k]-points[k-4],points[k+1]-points[k-3])/step));
      }
      rd._end=size-1;rd.bounds=[x0,z0,x1,z1];
      if(N.key==='japan'&&rinkaiBore(id))rd.linedBore=true;
      roads.push(rd);
      width=Math.max(width,w);
      if(due())yield;
    }
    if(!roads.length)throw new Error('地图窗口内没有道路'); // 空图会让 spatial 索引拿到 Infinity 边界（RangeError）
    const lift=cityPavementLift(N.key);
    const positions=new Float32Array(size*4),roadOf=new Uint32Array(size),levels=new Int16Array(size);
    const bbox=[Infinity,Infinity,-Infinity,-Infinity];
    let i=0;
    for(const rd of roads){
      const row=map.roads[rd._ri],points=row[7];
      const absolute=map.datumRows?.has(row);
      // layer 只表示相对顺序。未实测的普通桥按沿线最高地形估算，
      // 引道、分支和相邻桥段统一在 fitBridgeApproaches 中处理。
      if(!rd.datum&&rd.structure===1&&rd.rank>=1){
        let gMax=-1e9;
        for(let k=0;k<points.length;k+=4)gMax=Math.max(gMax,terrain(points[k],points[k+1]));
        rd.gRef=gMax;
      }
      // Airborne lidar sees the Namboku viaduct over these two approaches.
      // Keep their surveyed connections to the lower bridge and fade back
      // to the source grade where the lower carriageway is occluded.
      const lowerBridgeJoin=N.key==='japan'&&(rd.id===150870024?5346961:rd.id===150870032?5347073:0);
      const measured=lowerBridgeJoin||rd.manualProfile?null:map.measuredRoadProfiles?.[rd.id];
      const bridgeEnd=!lowerBridgeJoin?-1:points[3]===lowerBridgeJoin?0:
        points[points.length-1]===lowerBridgeJoin?points.length-4:-1;
      const bridgeHeight=rd.id===150870024?7.08:7.06;
      if(measured||bridgeEnd>=0||osakaDeckApproaches[rd.id])rd.fixedProfile=true;
      // At the edge of a survey the profile can be only a fade back to
      // bare earth. Distinguish this from a deck with a full-weight control.
      if(N.key==='nz'&&rd.structure===1&&measured?.length&&measured.every(p=>!p||p[3]<.9999))
        rd.blendedDeck=true;
      let distance=0;
      // 注入赛道行（11e10/12e10 段，全国分布）不进全局 bbox：spatial 索引格网和 natBounds 恒等
      // 窗口口径——否则格网被赛道撑成跨日全域（22MB→1.1GB 级）。赛道样点只在窗口落在赛道上时
      // 需要可查（传送/发车卡的窗口中心就是赛道，天然在 sb 内），远处 OOB 格写入是安全空操作
      if(rd.id<11000000000||rd.id>=12000000000){
        bbox[0]=Math.min(bbox[0],points[0]);bbox[1]=Math.min(bbox[1],points[1]);
        bbox[2]=Math.max(bbox[2],points[0]);bbox[3]=Math.max(bbox[3],points[1]);
      }
      function append(x,y,z,d,key){
        const base=i*4;
        const ground=terrain(x,z);
        // Supplementary profiles blend from the pack's relative heights.
        // City overlays already carry absolute heights in the road vertices.
        let elevation=absolute?y:rd.passage?ground:ground+y;
        if(measured){
          let nearest=Infinity,height=0,weight=0;
          // Match by position so clipped road fragments retain the source profile.
          for(let j=1;j<measured.length;j++){
            const a=measured[j-1],b=measured[j];
            if(!a||!b)continue;
            const dx=b[0]-a[0],dz=b[1]-a[1];
            const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
            const distance=(x-a[0]-dx*t)**2+(z-a[1]-dz*t)**2;
            if(distance>=nearest)continue;
            nearest=distance;height=lerp(a[2],b[2],t);weight=lerp(a[3],b[3],t);
          }
          if(nearest<4)elevation=lerp(elevation,height,weight);
          if(N.key==='nz'&&rd.datum&&rd.structure>=0&&nearest<4&&weight<1){
            rd.rimHeights??=new Float32Array(rd._end-rd._start+1).fill(NaN);
            rd.rimHeights[i-rd._start]=height+lift;
          }
          if(N.key==='nz'&&rd.rank<=2&&rd.structure===0){
            rd.surveyed??=new Uint8Array(rd._end-rd._start+1);
            rd.surveyed[i-rd._start]=Number(nearest<4&&weight>=.9999);
          }
        }
        if(rd.mappedTunnel&&survey&&!rd.datum&&(d===0||i===rd._end)){
          elevation=survey.approach(x,z)?.height??elevation;
        }
        if(bridgeEnd>=0){
          const fromJoin=Math.hypot(x-points[bridgeEnd],z-points[bridgeEnd+1]);
          elevation=lerp(bridgeHeight,elevation,smooth(fromJoin/80));
        }
        if(clearanceByWay[rd.id]||osakaDeckApproaches[rd.id]){
          const join=osakaDeckApproaches[rd.id];
          let clearanceLift=join?6.3*(1-smooth(Math.hypot(x-join[0],z-join[1])/145)):0;
          if(N.key==='japan'&&rd.id===913388258)clearanceLift=6.3;
          for(const [cx,cz,rise,radius] of clearanceByWay[rd.id]||[]){
            const distance=Math.hypot(x-cx,z-cz);
            // Full correction across the deck footprint. Blend back before any junction.
            clearanceLift=Math.max(clearanceLift,rise*(1-smooth((distance-5)/(radius-5))));
          }
          elevation+=clearanceLift;
        }
        positions[base]=x;positions[base+1]=elevation+lift;
        positions[base+2]=z;positions[base+3]=d;
        roadOf[i]=rd._ri;levels[i]=cityRoadLevel(rd,elevation,ground);
        rd.manualProfile?.stations.push(x,y+lift,z,d,cityRoadLevel(rd,y,ground));
        if(key){
          addNationJunction(junctions,positions,key,i);
          rd.anchors.push(i);
        }
        i++;
      }
      append(points[0],points[2],points[1],0,points[3]);
      for(let k=4;k<points.length;k+=4){
        const ax=points[k-4],az=points[k-3],ay=points[k-2],x=points[k],z=points[k+1],y=points[k+2];
        const span=Math.hypot(x-ax,z-az),steps=Math.max(1,Math.ceil(span/segmentStep(rd.id,rd.rank,rd.structure,points,k)));
        for(let j=1;j<=steps;j++){
          const f=j/steps;
          append(lerp(ax,x,f),lerp(ay,y,f),lerp(az,z,f),distance+span*f,j===steps?points[k+3]:0);
        }
        distance+=span;
      }
      if(i!==rd._end+1)throw new Error('Road sample count mismatch '+rd.id);
      length+=distance;
      if(due())yield;
    }
    const junctionBySample=new Map();
    for(const group of junctions.values()){
      if(due())yield;
      if(group.length<2)continue;
      for(const j of group)junctionBySample.set(j,group);
    }
    // These two short covered ways cross under the Aomi road. The importer
    // tapers inside their portals, leaving insufficient headroom at the crossing.
    if(N.key==='japan'){
      const approaches=new Map();
      for(const rd of roads){
        if(rd.id!==96782530&&rd.id!==96782544)continue;
        rd.coveredUnderpass=true;
        for(let k=rd._start;k<=rd._end;k++){
          const base=k*4,ground=terrain(positions[base],positions[base+2]);
          positions[base+1]=ground-5.5+lift;
          levels[k]=-550;
        }
        for(const k of [rd._start,rd._end]){
          const group=junctionBySample.get(k);
          for(const j of group||[])if(roadOf[j]!==rd._ri)approaches.set(j,positions[k*4+1]);
        }
      }
      for(const [end,portalHeight] of approaches){
        const rd=roads[roadOf[end]],at=positions[end*4+3];
        if(rd.structure!==0)continue;
        const delta=portalHeight-positions[end*4+1];
        for(let k=rd._start;k<=rd._end;k++){
          const distance=Math.abs(positions[k*4+3]-at);
          if(distance>=90)continue;
          const correction=delta*(1-smooth(distance/90));
          positions[k*4+1]+=correction;
          levels[k]+=Math.round(correction*100);
        }
      }
    }
    // The GSI orthophoto places both portal faces at the mapped endpoints.
    // Retain cover over the shipping channel. Only the eastern road surface
    // is surveyed here. The buried alignment and western ramp are estimated.
    if(N.key==='japan')for(const rd of roads){
      const profile=rinkaiApproach[rd.id];
      const west=rd.id===1122300833||rd.id===1122300835;
      if(!rd.linedBore&&!profile&&!west)continue;
      const last=positions[rd._end*4+3];
      const fromStart=positions[rd._start*4]<positions[rd._end*4];
      if(profile||west)rd.openApproach=true;
      for(let k=rd._start;k<=rd._end;k++){
        const j=k*4,x=positions[j],z=positions[j+2],ground=terrain(x,z);
        let y=positions[j+1]-lift;
        if(rd.linedBore){
          const eastWeight=1-smooth(Math.hypot(x-207882,z-98458)/180);
          y=lerp(ground-5.5,-6.1,eastWeight);
        }else{
          const d=fromStart?positions[j+3]:last-positions[j+3];
          if(profile){
            const f=Math.min(d/20,profile.length-1),a=Math.floor(f);
            const measured=lerp(profile[a],profile[Math.min(a+1,profile.length-1)],f-a);
            y=lerp(measured,y,smooth((d-20*(profile.length-1))/70));
          }else y-=5.5*(1-smooth((last-d)/last));
        }
        positions[j+1]=y+lift;
        levels[k]=Math.round((y-ground)*100);
      }
    }
    if(map.seams?.size)blendOverlayGrades(roads,positions,junctions,map);
    if(map.roadProfiles?.size)
      yield* RallyRuntime.applyRoadProfiles(map.roadProfiles,positions,levels,roadOf,roads,junctionBySample,due);
    if(hillProfiles)RallyRuntime.applyHillProfiles(hillProfiles,positions,levels,roadOf,roads,junctionBySample);
    const sb=[bbox[0]-4000,bbox[1]-4000,bbox[2]+4000,bbox[3]+4000];
    const widths=yield* cityWidthSteps(positions,roadOf,roads,junctions,due,N.key==='nz');
    const splitPlans=N.key==='japan'?alignOneWaySplits(positions,roadOf,roads,junctions):[];
    for(const {road,blendLength} of splitPlans)if(widths){
      const start=positions[road._start*4+3];
      for(let i=road._start;i<=road._end;i++){
        if(positions[i*4+3]-start>=blendLength+44)break;
        widths.influence[i]=0;
      }
    }
    if(roads.manualProfiles)restoreRoadOverrides(roads,positions,levels,junctionBySample,widths);
    const spatial=yield* citySpatialSteps(positions,sb,roadOf,due);
    if(due())yield;
    cityFitStructures(positions,levels,roadOf,roads,junctionBySample,spatial,survey,lift,N.key==='nz');
    if(due())yield;
    const localDem=N.key==='nz'?detail?.dem:null;
    const grades=localDem||map.roadProfiles?.size||map.datumRows?.size||map.profileRows?.size||roads.some(r=>r.roundabout)?
      yield* cityGradeSteps(positions,roadOf,roads,junctions,true,localDem,due):null;
    if(N.key==='nz')yield* RallyRuntime.reconcileNzGrades(positions,roadOf,roads,junctionBySample,levels,due);
    // Keep the original survey stations for maps without the NZ alignment
    // layer. Existing crossing profiles reference their exact coordinates.
    const samples=yield* citySampleSteps(positions,roadOf,levels,roads,junctionBySample,grades,widths,N.key==='nz'?spatial:null,due);
    const count=size-1;
    const blocks=new Map();
    for(const block of map.buildings){
      if(due())yield;
      const key=tileKey(Math.floor(block[0]/TILE),Math.floor(block[1]/TILE));
      if(!blocks.has(key))blocks.set(key,[]);
      blocks.get(key).push(block);
    }
    const tr={samples,count,park,long:true,roam:true,cityMap:true,nation:N.key,cityId:N.key,mapVersion:N.version,details:map.details,loop:false,width,
      onJunction:(patch,x,y,z)=>cityIntersectionHeight(patch,x,z,-Infinity,y+1.3,true)>=y-1.3,
      chunks:Math.ceil(count/LONG_CHUNK),checkpoints:[],finish:count,length,natBounds:sb,blocks,survey:N.survey,rails:N.rails,streets:N.streets,fuel:N.fuel,
      nearest:cityNearest,surface:roamSampleSurface,roamJunctions:[],junctionBySample,
      roads,positions,roadOf,spatial,curveMargin:N.key==='nz'?RallyRuntime.ROAD_CURVE_MARGIN:0};
    // Register before building either the player scene or a headless room.
    const garages=[];
    for(const {mark,mask,overlay} of map.overlayLandmarks||[]){
      if(!mark?.parkingContact)continue;
      const yaw=overlayYaw(overlay,mark.x,mark.z,0)+mark.yaw*Math.PI/180;
      garages.push(mark.parkingContact(mask,yaw,mark.datumY));
    }
    if(garages.length===1)tr.parkingDeck=garages[0];
    else if(garages.length>1)tr.parkingDeck={
      obstacles:garages.flatMap(g=>g.obstacles),
      near(x,z,pad){return garages.some(g=>g.near(x,z,pad))},
      height(x,z,ref){
        for(const g of garages)if(g.near(x,z)){
          const h=g.height(x,z,ref);
          if(h!==-Infinity)return h;
        }
        return -Infinity;
      },
      cameraDistance(anchor,offset,length,radius){
        for(const g of garages)length=Math.min(length,g.cameraDistance(anchor,offset,length,radius));
        return length;
      }
    };
    tr.startIndex=0;
    return {map,track:tr,detail};
  }

  // A late terrain window can move an alpine road by many metres. Match
  // the same way at the same horizontal position, even under an overpass.
  function roadAnchor(way,findSupport=false){
    const {x,y,z}=game.car.position;
    let best=null,under=null;
    for(const i of citySamplesNear(x,z,40,[])){
      const rd=ROAM_ROADS[game.track.roadOf[i]];
      if(rd.id!==way&&!findSupport)continue;
      roadFoot(i,x,z);
      // A sparse station on a slip road can win the nearest-point query
      // even when only the adjacent through lane is under the car.
      if(findSupport&&footD<=footWidth&&Math.abs(footY-y)<.45&&(!under||footD<under.distance))
        under={way:rd.id,index:i,distance:footD,y:footY};
      if(rd.id!==way||footD>footWidth+2||best&&footD>=best.distance)continue;
      best={way,index:i,distance:footD,y:footY};
    }
    return best||under;
  }
  // Express a rolling vehicle in the local pavement frame. The same way
  // can have a different grade as well as a different height in a new DEM.
  function pavementFrame(){
    const car=game.car,rb=car.rb;
    if(!rb||!stream||!rb.travel.some(v=>v>0))return;
    const {x,y,z}=car.position;
    const raw=(a,b,ref=car.refY??y)=>({h:contactHeight(a,b,car.trackIndex,ref),nx:0,ny:1,nz:0});
    const sample=RallyRuntime.pavementContact(car,raw,game.track);
    const h=sample(x,z).h;
    if(Math.abs(h-y)>.45)return;
    const dx=(sample(x+1,z).h-sample(x-1,z).h)/2;
    const dz=(sample(x,z+1).h-sample(x,z-1).h)/2;
    if(!(Math.hypot(dx,dz)<.32))return;
    return {height:h-y,normal:new T.Vector3(-dx,1,-dz).normalize()};
  }
  function alignPavement(previous,current){
    if(!previous||!current)return;
    const car=game.car,rb=car.rb;
    const dy=current.height-previous.height;
    if(Math.abs(dy)>.4)return;
    // Rotate the full velocity so its magnitude, slip and normal component
    // survive. Do not zero vertical speed or pull airborne cars to the road.
    const change=new T.Quaternion().setFromUnitVectors(previous.normal,current.normal);
    new T.Quaternion().fromArray(rb.q).premultiply(change).normalize().toArray(rb.q);
    new T.Vector3().fromArray(rb.v).applyQuaternion(change).toArray(rb.v);
    rb.p[1]+=dy;
    car.position.y+=dy;
    if(Number.isFinite(car.refY))car.refY+=dy;
    game.camera.position.y+=dy;
  }
  function windowFeatures(map){
    const landmarks=map.pois.map(([n,x,z,rx,rz,h,,kind])=>({n,x,z,rx,rz,h,kind}));
    if(cfg.extraLandmarks){
      const have=new Set(landmarks.map(m=>nzNormName(m.n)));
      // A localised model can have a different name from its OSM point.
      // Match coincident features only, keeping neighbouring buildings.
      for(const m of cfg.extraLandmarks()){
        const [x,z]=m.pack||[m.x,m.z];
        const same=landmarks.findIndex(p=>p.x===x&&p.z===z&&p.kind===m.kind);
        if(same>=0)landmarks[same]=m;
        else if(!have.has(nzNormName(m.n)))landmarks.push(m);
      }
    }
    return {map,landmarks,districts:map.districts,
      buildingMasks:landmarks.concat(map.overlayLandmarks.map(item=>item.mask))};
  }
  // 提交：track/ROAM_ROADS/cityApi 换到新图；nav 按 poi 对象重锚（对象找新索引再 reroute）
  function commit(built,st,activate=true,next=null){
    N.currentBuilt=built;
    N.track=built.track;
    // 预载其他地区时保留当前路线，直到 loadStage 确认切换。
    if(!activate||game.stageDef?.nation!==N.key)return;
    const changing=!game.roadWorld&&N.key==='nz'&&!st&&!transfer&&game.car&&game.track?.nation==='nz'&&N.detail!==built.detail;
    const hintedWay=changing&&ROAM_ROADS[game.track.roadOf[game.car.trackIndex]]?.id;
    const before=changing&&roadAnchor(hintedWay,true);
    const oldWay=before?.way??hintedWay;
    const previousFrame=before&&before.distance<4&&pavementFrame();
    const oldHeight=changing&&(before?.y??N.terrain(game.car.position.x,game.car.position.z));
    N.detail=built.detail;
    const prevPoi=nav.active?N.world.pois[nav.poi]:null;
    Object.assign(N.api,built.features??windowFeatures(built.map));
    N.world.pois=[
      ...N.api.landmarks,
      ...built.map.places.map(([n,x,z,district,circuit,driveX,driveZ])=>({n,x,z,district:!!district,circuit,
        ...(N.key==='nz'&&Number.isFinite(driveX)&&Number.isFinite(driveZ)?{driveX,driveZ}:{})})),
      ...built.map.districts.filter(d=>d[3]).map(([n,,,[ax,az]])=>({n,x:ax,z:az,district:true})),
    ];
    game.track=built.track;ROAM_ROADS=built.track.roads;cityApi=N.api;
    // The initial batch of tiles is synchronous, including after a teleport.
    if(next){
      disposeSkin();
      N.skinGroup=next.skin;
      if(next.skin)game.stageGroup.add(next.skin);
    }else if(N.buildCenter&&game.stageGroup){
      try{buildSkin(...N.buildCenter)}catch(e){console.warn('着色层构建失败',e)}
    }
    // startIndex 必须始终在场：行驶中换驻（st 为空）按车当前位置就近锚——232-stream-backdrop 直接
    // 下标读它、480 救车 reset 走它；cityNearest 找不到路（-1，如车在海面）落 0 兜底。
    // v80 窗口重建更频繁（每 ~9km），车的 trackIndex 也必须跟着重锚：旧图下标在新图里可能落到
    // 另一条路/越界，updateCar 的 surface 会读 ROAM_ROADS[s.road].w 抛 undefined。
    let si=-1;
    if(st){
      const [x,z]=st.nat.start;
      const road=st.circuitTrack&&ROAM_ROADS.find(r=>r.id===st.nat.road);
      if(road){
        let nearest=Infinity;
        for(let i=road._start;i<=road._end;i++){
          const p=game.track.samples[i].p,d=(p.x-x)**2+(p.z-z)**2;
          if(d<nearest){nearest=d;si=i}
        }
      }else if(st.nation==='nz'&&(st.landmarkEntry||params.get('stage')===st.id&&params.has('at'))){
        si=nzStartNearLandmark(x,z,st.landmarkEntry,N.api.landmarks);
        const apron=typeof nzppPose==='function'&&nzppPose(x,z);
        if(apron)game.track.startPose=apron;
        const pin=park?.nearest(x,z,st.trailEntry?6:2.5,null,st.trailEntry);
        if(pin&&(!st.landmarkEntry||st.trailEntry)){
          game.track.startPose=park.pose(pin);
          si=cityNearest(pin.x,pin.z).index;
        }
      }else si=citySpawnNear(x,z).index;
      if(st.randomRegionEntry){
        const inside=p=>RallyRuntime.regionDistance(st.nat.outline,p.x,p.z)===0;
        if(si<0||!inside(game.track.samples[si].p)){
          // A neighbouring region may own the nearest arterial.
          let best=Infinity;
          si=-1;
          for(const road of ROAM_ROADS){
            for(let i=road._start;i<=road._end;i++){
              const p=game.track.samples[i].p,d=(p.x-x)**2+(p.z-z)**2;
              if(d<best&&inside(p)){best=d;si=i}
            }
          }
          if(si<0)throw new Error('No road in '+st.nat.id);
        }
      }
    }else if(game.car){
      const after=before&&roadAnchor(oldWay);
      const near=after||cityNearest(game.car.position.x,game.car.position.z);
      si=near.index;
      if(si>=0){game.car.trackIndex=si;game.car.distance=near.distance}
      if(changing&&(!before||after)){
        const dy=(after?.y??N.terrain(game.car.position.x,game.car.position.z))-oldHeight;
        if(Number.isFinite(dy)&&Math.abs(dy)>.01){
          game.car.position.y+=dy;
          if(game.car.rb)game.car.rb.p[1]+=dy;
          if(Number.isFinite(game.car.refY))game.car.refY+=dy;
          game.camera.position.y+=dy;
        }
      }
    }
    // Reproducible QA starts. These query flags keep regression routes in source
    // so rebuilding the local preview cannot silently move the test elsewhere.
    if(st?.id==='japan-osaka'&&params.has('crossing')){
      const road=ROAM_ROADS.find(r=>r.id===151798504);
      if(road)si=Math.max(road._start,road._end-3);
    }
    if(st?.id==='japan-tokyo'&&params.has('koto')){
      const road=ROAM_ROADS.find(r=>r.id===150870024);
      if(road)si=road._start+2;
    }
    game.track.startIndex=si>=0?si:0;
    if(game.stageDef?.nation===N.key&&game.car){ // 运行中换驻：卸块重建 + 导航重锚 + 小地图/总览骨架重烘焙（进段路径由 loadStage 自己卸块）
      if(st)streamDispose();
      else{
        N.api.buildLandmarks();
        streamRetrack(next);
        if(previousFrame&&ROAM_ROADS[game.track.roadOf[game.car.trackIndex]]?.id===oldWay)
          alignPavement(previousFrame,pavementFrame());
      }
      if(typeof drawMap==='function'){drawMap=buildMap();drawOverview=buildOverview()}
      if(next?.plan&&nav.active&&nav.route===next.previous&&!nav.expanding){
        const pi=prevPoi?N.world.pois.findIndex(p=>p.n===prevPoi.n&&p.x===prevPoi.x&&p.z===prevPoi.z):-1;
        navApplyRoute(next.plan.route,nav.goal,pi,next.plan.continuation,next.plan.data);
      }else if(nav.continuation||nav.expanding&&nav.active){
        // The old lane indices expired with the previous driving window.
        // A newer destination request will plan from the newly published track.
        const goal=nav.goal;
        navDropRoute();
        if(!nav.expanding){
          const pi=prevPoi?N.world.pois.findIndex(p=>p.n===prevPoi.n&&p.x===prevPoi.x&&p.z===prevPoi.z):-1;
          navSetTarget(goal.x,goal.z,goal.n,false,pi,goal.y,-1,goal.region);
        }
      }else if(prevPoi){
        const ni=N.world.pois.findIndex(p=>p.n===prevPoi.n&&Math.abs(p.x-prevPoi.x)<1&&Math.abs(p.z-prevPoi.z)<1);
        if(ni>=0){nav.poi=ni;navSetPOI(ni,true)}else navClear(); // retry=true：换图重锚不再触发全量扩张（防循环）
      }
      else if(nav.active&&nav.goal){ // 任意点导航（060 navSetTarget，nav.poi=-1）：按 goal 坐标在新图上重规划
        navSetTarget(nav.goal.x,nav.goal.z,nav.goal.n,true,-1,nav.goal.y);
      }
    }
  }

  // —— 窗口解码（v2 包）：只解足迹与车周建图窗口相交的块；全量模式解全部块 ——
  function residentPacks(){return N.resident.map(id=>N.packs.get(id)).filter(Boolean)}
  function residentSkins(){return N.resident.map(id=>N.skins.get(id)).filter(Boolean)}
  function decodeWindow(x,z){
    const R=JAPAN_BUILD_R;
    for(const p of [N.trunk].concat(residentPacks())){
      if(!p||!p._info)continue;
      const t=p._info.table,fresh=[];
      for(let i=0;i<t.length;i++){
        if(p._blocks.get(i)?.buildingsReady)continue;
        const b=t[i].b;
        if(b[2]<x-R||b[0]>x+R||b[3]<z-R||b[1]>z+R)continue;
        fresh.push(i);
      }
      if(fresh.length)nationDecodeBlocks(p,fresh,JAPAN_BLD_R,x,z);
    }
    for(const p of residentSkins()){
      if(!p||!p._info)continue;
      const t=p._info.table,fresh=[];
      for(let i=0;i<t.length;i++){
        if(p._blocks.has(i))continue;
        const b=t[i].b;
        if(b[2]<x-R||b[0]>x+R||b[3]<z-R||b[1]>z+R)continue;
        fresh.push(i);
      }
      if(fresh.length)nationSkinDecodeBlocks(p,fresh);
    }
  }
  // Decode local block references into a private view. Rendering can evict
  // any entry in its own _blocks map without invalidating this view.
  function physicsPack(pack,x,z,radius,skin=false){
    if(!pack?._info)return pack;
    const copy={...pack,_blocks:new Map()},fresh=[];
    for(const [i,{b}] of pack._info.table.entries()){
      if(b[2]<x-radius||b[0]>x+radius||b[3]<z-radius||b[1]>z+radius)continue;
      const block=pack._blocks.get(i);
      if(block&&(skin||block.buildingsReady))copy._blocks.set(i,block);
      else fresh.push(i);
    }
    if(skin)nationSkinDecodeBlocks(copy,fresh);
    else nationDecodeBlocks(copy,fresh);
    return copy;
  }
  let physicsOverlay;
  N.physicsWindow=async function(plan,current=()=>true){
    const {x,z,radius}=plan;
    if(N.key!=='nz')throw Error('Road physics requires New Zealand');
    await ensureCore();
    if(!current())return;
    // Native DEM readers cancel older requests on a display pan. Each
    // physics grid therefore has its own reader over the shared file cache.
    const grid=RallyRuntime.nzSurveyWindow(window.CITY_WEB_PACKS,
      name=>readNationGzip(URL(name.slice(3)),'survey'),TILE);
    const profiles=window.NZ_PROFILE_TILES?.length>0?RallyRuntime.profileWindow(
      window.NZ_PROFILE_TILES,url=>readNationGzip(url,'arrayBuffer')):null;
    const demJob=window.NZ_DEM8&&typeof nzRoadTerrain!=='undefined'?
      nzRoadTerrain(window.NZ_DEM8,projectNz).then(reader=>reader.prepare(x,z)):null;
    const region='wellington';
    const close=N.cityOverlays.filter(o=>o.config.region===region&&boundsDistance(overlayNationBounds(o),x,z)<OVERLAY_PREPARE_D);
    if(close.some(o=>!o.data))physicsOverlay??=prepareCityOverlays().finally(()=>{physicsOverlay=null});
    const [dem,widths,roadProfiles,corridor]=await Promise.all([
      demJob,grid?.widths(x,z),profiles&&profiles(x,z,radius+1000),window.CORRIDOR_prepare?.(x,z),
      grid?.load(x,z,current),ensurePacks([region]),physicsOverlay
    ]);
    if(!current())return;
    const raw=N.packs.get(region);
    if(!raw||close.some(o=>!o.data))throw Error('Wellington road data unavailable');
    const source={...plan,key:N.key,dem900:N.dem900,cityOverlays:close,resident:[region],
      packs:new Map([[region,physicsPack(raw,x,z,radius)]]),trunk:physicsPack(N.trunk,x,z,radius)};
    refreshLayers(source);
    const detail={dem,corridor:corridor||window.CORRIDOR_snapshot?.()};
    const terrain=(a,b)=>N.terrain(a,b,detail,source);
    const map=await mapWork(due=>mergeSteps(false,x,z,terrain,due,source),current);
    if(!current())return;
    if(!map?.roads.length)throw Error('No drivable streets in physics window');
    Object.assign(map,{widths,roadProfiles,physicsTerrain:terrain});
    if(roadProfiles?.size)map.profileCenter={x,z};
    const built=await buildTrack(map,detail,current);
    if(!current())return;
    const track=built.track;
    const api={id:N.key,terrain,buildingMasks:windowFeatures(map).buildingMasks};
    const skin=physicsPack(N.skins.get(region),x,z,plan.reach,true);
    if(skin?.palette){
      const faces=[];
      for(const block of skin._blocks.values())faces.push(...block.faces);
      track.land=cityLandIndex(faces,skin.palette);
    }
    track.survey=grid;
    track.fuel=N.fuel;
    track.physicsTerrain=api;
    track.nearest=(a,b,hint,y)=>cityNearest(a,b,hint,y,track);
    track.surface=(i,d)=>roamSampleSurface(i,d,track);
    track.samplesNear=(a,b,r,out=[])=>citySamplesNear(a,b,r,out,track);
    track.contactHeight=(a,b,i,y)=>contactHeight(a,b,i,y,track);
    track.contactNormal=(a,b,i,y,out={})=>contactNormal(a,b,i,y,out,track);
    track.obstacleGrid=RallyRuntime.roadStaticGrid((a,b,half)=>roadPhysicsObstacles(track,api,a,b,half),COLLISION_CELL);
    track.mapVersion=plan.id;
    track.physicsWindow=plan;
    if(track.streets?.near){
      const signals=function*(due){
        const reach=plan.reach+50;
        for(let ix=Math.floor((x-reach)/TILE);ix<=Math.floor((x+reach)/TILE);ix++){
          for(let iz=Math.floor((z-reach)/TILE);iz<=Math.floor((z+reach)/TILE);iz++){
            if(due())yield;
            const heads=roadSignalSites({ix,iz},track.streets,track,api)
              .filter(s=>!s.sign&&!s.walk&&Math.abs(cityGroundHeight(s.x,s.z,null,track,api)-s.y)<4);
            if(heads.length)RallyRuntime.nzAttachStops(track,heads);
          }
        }
      };
      await mapWork(signals,current);
      if(!current())return;
    }
    // Terrain layers retain their own arrays. Do not pin decoded road and
    // building blocks in addition to the compact sample and obstacle indices.
    source.packs.clear();source.trunk=null;
    return track;
  };
  N.createRoadWindows=()=>RallyRuntime.createRoadWindows({load:N.physicsWindow,
    release:track=>track.obstacleGrid.clear()});

  // Keep local scenery, destination streets and connecting highways only.
  function decodeRoute(x,z){
    evictFar(x,z);
    decodeWindow(x,z);
    const [gx,gz]=N.navGoal;
    for(const p of [N.trunk,...residentPacks()]){
      if(!p._info)continue;
      const pad=p===N.trunk?TRUNK_SLICE:JAPAN_BLD_R;
      const x0=(p===N.trunk?Math.min(x,gx):gx)-pad,x1=(p===N.trunk?Math.max(x,gx):gx)+pad;
      const z0=(p===N.trunk?Math.min(z,gz):gz)-pad,z1=(p===N.trunk?Math.max(z,gz):gz)+pad;
      const fresh=[];
      for(const [i,{b}] of p._info.table.entries()){
        if(!p._blocks.has(i)&&b[2]>=x0&&b[0]<=x1&&b[3]>=z0&&b[1]<=z1)fresh.push(i);
      }
      nationDecodeBlocks(p,fresh,JAPAN_BLD_R,x,z);
    }
  }
  function decodeAll(){
    for(const p of [N.trunk].concat(residentPacks())){
      if(!p||!p._info)continue;
      const fresh=[];
      for(let i=0;i<p._info.table.length;i++)if(!p._blocks.get(i)?.buildingsReady)fresh.push(i);
      if(fresh.length)nationDecodeBlocks(p,fresh);
    }
    for(const p of residentSkins()){
      if(!p||!p._info)continue;
      const fresh=[];
      for(let i=0;i<p._info.table.length;i++)if(!p._blocks.has(i))fresh.push(i);
      if(fresh.length)nationSkinDecodeBlocks(p,fresh);
    }
  }
  function evictFar(x,z){
    const keep=JAPAN_DECODE_KEEP*JAPAN_DECODE_KEEP;
    // Inactive packs can stay cached beyond the decoded window.
    for(const p of [N.trunk,...N.packs.values(),...N.skins.values()]){
      if(!p?._blocks)continue;
      for(const [i,b] of p._blocks){
        const bb=b.bounds;
        const dx=Math.max(bb[0]-x,0,x-bb[2]),dz=Math.max(bb[1]-z,0,z-bb[3]);
        if(dx*dx+dz*dz>keep)p._blocks.delete(i);
      }
    }
  }

  // 地表和内陆水面随地形瓦片加载。海面与铁路独立绘制。
  function disposeSkin(){
    if(!N.skinGroup)return;
    N.skinGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()});
    game.stageGroup.remove(N.skinGroup);
    N.skinGroup=null;
  }
  function mergeSkinGeos(list){
    if(!list.length)return null;
    let vTot=0,iTot=0;
    for(const g of list){vTot+=g.attributes.position.count;iTot+=g.index.count}
    const pos=new Float32Array(vTot*3),idx=new Uint32Array(iTot);
    let vo=0,io=0;
    for(const g of list){
      pos.set(g.attributes.position.array,vo*3);
      for(let k=0;k<g.index.count;k++)idx[io+k]=g.index.getX(k)+vo;
      io+=g.index.count;vo+=g.attributes.position.count;
      g.dispose();
    }
    const out=new T.BufferGeometry();
    out.setAttribute('position',new T.BufferAttribute(pos,3));
    out.setIndex(new T.BufferAttribute(idx,1));
    out.computeVertexNormals();
    return out;
  }
  function buildSkin(cx,cz){
    disposeSkin();
    N.skinGroup=prepareSkin(game.track,cx,cz);
    if(N.skinGroup)game.stageGroup.add(N.skinGroup);
  }
  function prepareSkin(track,cx,cz){
    track.land=null;
    const skins=residentSkins().filter(p=>p&&p._info);
    // 精细包可独立提供海岸和地面轨道，不能以是否有 SKPV 决定是否绘制。
    const details=(track.details||[]).filter(d=>Math.max(Math.abs(cx-d.origin[0]),Math.abs(cz-d.origin[1]))<JAPAN_BUILD_R+d.radius+450);
    if(landmarkTerrain)for(const s of landmarkTerrain.coasts){
      if(Math.max(Math.abs(cx-s.x),Math.abs(cz-s.z))<JAPAN_BUILD_R+4000)details.push({sea:s.sea,rails:[]});
    }
    if(!skins.length&&!details.length)return;
    const R=JAPAN_BUILD_R;
    const faces=[],lines=[];let palette=null;
    for(const p of skins){
      const t=p._info.table;
      for(let i=0;i<t.length;i++){
        if(!p._blocks.has(i))continue;
        const b=t[i].b;
        if(b[2]<cx-R||b[0]>cx+R||b[3]<cz-R||b[1]>cz+R)continue;
        faces.push(...p._blocks.get(i).faces);
        lines.push(...p._blocks.get(i).lines);
      }
      palette=p.palette;
    }
    if(palette){
      track.land=cityLandIndex(faces,palette);
      track.land.channels=RallyRuntime.channelIndex(lines,TILE,tileKey);
    }
    const group=new T.Group();
    const railGeos=[];
    // 旧 SKPV 不区分地下轨道。精细区只画原始 OSM 标为地面的铁路。
    const surfaceRails=[];
    for(const d of details){
      if(d.sea.length)group.add(citySea(d));
      if(!N.rails)for(const flat of d.rails)surfaceRails.push([2,6,flat]);
    }
    if(N.rails)return group;
    for(const [typ,,flat] of lines.concat(surfaceRails)){
      if(!typ)continue;
      const w=1.48;
      const arr=[],idxArr=[];
      for(let i=0;i+3<flat.length;i+=2){
        const x0=flat[i],z0=flat[i+1],x1=flat[i+2],z1=flat[i+3];
        const inside=details.some(d=>Math.max(Math.abs((x0+x1)*.5-d.origin[0]),Math.abs((z0+z1)*.5-d.origin[1]))<d.radius);
        if(inside!==(typ===2))continue;
        const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz);
        if(len<.5)continue;
        const px=-dz/len*w,pz=dx/len*w;
        const h0=N.terrain(x0,z0),h1=N.terrain(x1,z1);
        const offset=.15;
        const y0=(Number.isFinite(h0)?h0:0)+offset,y1=(Number.isFinite(h1)?h1:0)+offset;
        const b=arr.length/3;
        arr.push(x0-px,y0,z0-pz, x0+px,y0,z0+pz, x1-px,y1,z1-pz, x1+px,y1,z1+pz);
        idxArr.push(b,b+1,b+2, b+1,b+3,b+2);
      }
      if(idxArr.length){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.BufferAttribute(new Float32Array(arr),3));
        g.setIndex(new T.BufferAttribute(new Uint32Array(idxArr),1));
        g.computeVertexNormals();
        railGeos.push(g);
      }
    }
    const railMerged=mergeSkinGeos(railGeos);
    if(railMerged)group.add(new T.Mesh(railMerged,new T.MeshLambertMaterial({color:0x4a4d50,side:T.DoubleSide})));
    // SKPV stations 只有名称和定位点，可能在地下或道路中心。地面站房由建筑层提供。
    return group;
  }

  async function rebuild(st,activate,current,accept){
    // 驻留窗可能在建图途中变化（连切赛段/行驶换驻）：旧 build 完成时 resident 已不是它那套包，
    // commit 出来的图会与 resident/出生県对不上（HUD「已到地图边界」、图是上一个県）。
    // 串行化 + 签名复核：等旧 build → 与新 resident/窗口序号比对 → 不一致就再建，直到对齐。
    while(true){
      while(N.building)await N.building.catch(()=>{});
      if(!current())return;
      const sig=N.resident.join()+'#'+N.windowSeq;
      if(N.builtSig===sig)return;
      N.building=(async()=>{
        const full=!!(nav.active&&!nav.continuation||N.forceFull);
        const c=N.buildCenter||[0,0];
        const detail=N.nextDetail;
        if(N.key==='nz'&&window.NZ_PROFILE_TILES?.length)
          N.profileWindow??=RallyRuntime.profileWindow(window.NZ_PROFILE_TILES,url=>readNationGzip(url,'arrayBuffer'));
        const profiles=N.profileWindow?.(c[0],c[1],JAPAN_REBUILD_DIST+2000);
        const terrain=(x,z)=>N.terrain(x,z,detail);
        const valid=()=>current()&&sig===N.resident.join()+'#'+N.windowSeq;
        // A room seat already has a separate physics window at the new
        // position. Build the display there in slices while the room runs.
        // The departing stream is paused only for this seat. Use its time
        // between paints without increasing the CPU budget of any slice.
        const arriving=!!(transfer?.roadSeat&&game.roadWorld?.me?.transferring);
        const moving=!transfer||arriving;
        const live=N.key==='nz'&&activate&&!st&&moving&&game.track?.nation==='nz'&&game.race?.state==='racing'?valid:null;
        let map=await mapWork(due=>mergeSteps(full,c[0],c[1],terrain,due),live,arriving);
        if(!valid())return;
        if(!full&&!map.roads.length){ // 窗口内无路（出生点/索引坐标异常）→ 全量驻留兜底，至少把驻留包都建出来
          decodeAll();
          map=await mapWork(due=>mergeSteps(true,c[0],c[1],terrain,due),live,arriving);
          if(!valid())return;
        }
        if(N.survey)map.widths=await N.survey.widths(...c);
        if(profiles){
          map.roadProfiles=await profiles;
          if(map.roadProfiles.size)map.profileCenter={x:c[0],z:c[1]};
        }
        if(!valid())return;
        const built=await buildTrack(map,detail,live,arriving);
        if(!valid())return;
        if(accept&&!accept(built.track))throw new Error('目标附近没有可用道路');
        let next;
        if(live&&stream&&game.stageGroup){
          await mapWork(due=>nzShSignSteps(built.track,due),live,arriving);
          if(!valid())return;
          const active=stream,skin=prepareSkin(built.track,...c);
          const sameStream=()=>valid()&&active===stream;
          built.features=windowFeatures(map);
          const api=Object.assign(Object.create(N.api),built.features,{terrain});
          // Build the overlay against the pending roads and DEM before its
          // first tile. Publish those same meshes with their terrain cuts.
          if(map.overlayLandmarks?.length)api.prepareOverlays=()=>{
            built.overlayRoot=new T.Group();
            api.buildCityOverlays(built.overlayRoot,map,terrain);
          };
          try{
            next=await prepareStreamWindow(built.track,api,sameStream,async pending=>{
              const goal=nav.goal,previous=nav.route;
              if(!nav.active||!goal||!previous||nav.expanding)return;
              const stillValid=()=>sameStream()&&nav.goal===goal&&nav.route===previous&&!nav.expanding;
              const plan=nav.continuation?
                await N.navPlan(goal.x,goal.z,goal.y,goal.region,stillValid,pending):
                await localWindowRoute(pending,goal,stillValid);
              if(!plan||!stillValid())return;
              await new Promise(done=>RallyRuntime.scheduleFrame(done,45));
              if(!stillValid())return;
              withStreamWindow(pending,()=>{
                const route=roamExpandPath(plan.path);
                pending.plan={route,data:navRouteData(route),continuation:plan.continuation};
                pending.previous=previous;
              });
            },arriving);
          }finally{
            if(!next||!sameStream()){
              if(next)retireWindow(active,next);
              skin?.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
            }
          }
          if(!next||!sameStream())return;
          next.skin=skin;
        }
        N.version++;
        built.track.mapVersion=N.version;
        commit(built,st,activate,next);
        N.builtSig=sig;
        N.builtGoal=N.navGoal;
      })();
      try{await N.building}finally{N.building=false}
      if(!current()||N.builtSig===N.resident.join()+'#'+N.windowSeq)return;
    }
  }

  // 分区包补齐：同一包可能被「入口 eager 批」「后台补包批」「tick 换驻批」并发请求——
  // _inflightP 登记在途 Promise，后到的批次直接 await 同一 Promise，绝不双下载。
  // 进入地图时显示进度。邻区预取（包括读本地缓存）不代表车辆已经跨区。
  const transferOwners=new WeakMap();
  function ensurePacks(ids,onProgress,manualCurrent=null){
    // 后台预取失败后退避，手动传送在网络恢复后可以立即重试。
    const list=ids.filter(id=>!N.packs.has(id)&&(manualCurrent||!(N.failed.get(id)>Date.now())));
    const jobs=[];
    for(const id of list){
      let job=N._inflightP.get(id);
      // 重选同一地区时，不再等待上一笔已取消传送的请求。
      const owner=transferOwners.get(job);
      if(manualCurrent&&owner&&!owner())job=null;
      if(!job){
        const pref=cfg.index.find(p=>p.id===id);
        if(onProgress)onProgress(t('jpn.packLoading',{name:trName(pref?.name||id)}));
        job=(async()=>{
          try{
            // pref.packs：拆分包 stem 列表（如 ['tokyo-1','tokyo-2']）——按序拉取后合并成逻辑一県
            const files=(pref&&pref.packs)||[id];
            const buffers=await Promise.all(files.map(f=>nationFetchPack(URL(f))));
            // V1 packs contain the entire region in two delta streams.
            // Keep their running coordinates private until both finish.
            // Several requests may share this download across a window swap.
            const load=buffer=>N.key==='nz'&&game.race?.state==='racing'?
              mapWork(due=>nationLoadSteps(buffer,due),()=>true):nationPackLoad(buffer);
            const pack=await load(buffers[0]);
            for(let i=1;i<buffers.length;i++)nationPackMerge(pack,await load(buffers[i]));
            // 拆分包可单独发布高程，避免在每个路网分片重复存储。
            const demId='dem-'+id;
            if(window.CITY_WEB_PACKS?.[cfg.prefix+'-'+demId]){
              try{
                const terrain=await load(await nationFetchPack(URL(demId)));
                if(terrain.id!==id||!int16Grid(terrain.elevGrid,'elevData',terrain))throw new Error('地形包与区域不匹配');
                pack.terrainSource=terrain.source;
                pack.elevGrid=terrain.elevGrid;
                pack._elev16=terrain._elev16;
              }catch(e){console.warn('区域高程不可用，保留原地图层',id,e)}
            }
            const detailId='detail-'+id;
            if(!window.CITY_WEB_PACKS||window.CITY_WEB_PACKS[cfg.prefix+'-'+detailId]){
              try{pack.detail=await readNationGzip(URL(detailId),'survey')}
              catch(e){console.warn('无法加载城市轮廓，沿用区域建筑',id,e)}
            }
            if(N._inflightP.get(id)!==job)return;
            N.failed.delete(id);
            N.packs.set(id,pack);
            // SKPV 着色层随分区包一起拉：旧県无 skin 包 → 404 静默缺席（不阻塞路网包）
            if(!window.CITY_WEB_PACKS||window.CITY_WEB_PACKS[cfg.prefix+'-skin-'+id]){
              try{N.skins.set(id,nationSkinLoad(await nationFetchPack(URL('skin-'+id))))}
              catch(e){N.skins.delete(id)}
            }
          }catch(error){
            if(N._inflightP.get(id)!==job||manualCurrent&&!manualCurrent())return;
            N.failed.set(id,Date.now()+60000);
            console.warn('分区包拉取失败',id,error);
            if(game.race&&pref)game.race.message(t('jpn.packFail',{name:trName(pref.name)}),2.5);
            return error;
          }finally{if(N._inflightP.get(id)===job)N._inflightP.delete(id)}
        })();
        if(manualCurrent)transferOwners.set(job,manualCurrent);
        N._inflightP.set(id,job);
      }
      jobs.push(job);
    }
    return Promise.all(jobs);
  }

  // —— 城市高清层按需门控（10MB 级，不能进图就无条件拉）——
  // api.bounds 四角用 cityToNation 转全国坐标（只需 config.utm，纯数学，不备层数据也能算距离）；
  // 距城区 <OVERLAY_PREPARE_D 才拉层。点奥克兰进图不再下载惠灵顿三件套，开到城区附近 tick 自动补。
  function overlayNationBounds(o){
    if(o._nbounds)return o._nbounds;
    const b=o.api.bounds,c=[cityToNation(o,b[0],b[1]),cityToNation(o,b[2],b[1]),
      cityToNation(o,b[0],b[3]),cityToNation(o,b[2],b[3])];
    return o._nbounds=[Math.min(c[0].x,c[1].x,c[2].x,c[3].x),Math.min(c[0].z,c[1].z,c[2].z,c[3].z),
      Math.max(c[0].x,c[1].x,c[2].x,c[3].x),Math.max(c[0].z,c[1].z,c[2].z,c[3].z)];
  }
  const OVERLAY_PREPARE_D=15000;
  function overlayWanted(x,z){
    return N.cityOverlays.find(o=>!o.data&&boundsDistance(overlayNationBounds(o),x,z)<OVERLAY_PREPARE_D);
  }
  // 窗口刷新：desired≠resident 或车离窗口中心 >JAPAN_REBUILD_DIST → 拉包/按块解码/后台建图；
  // 旧图继续跑直到 commit。force：赛段进入/传送/导航扩张等必须换图。
  // opts.eager='near'（仅入口门 ensureStage 用）：只等建图窗（JAPAN_BUILD_R）内贡献道路的区包，
  // 其余 desired 包后台补齐——「点开哪个区就先下哪个区」；邻区包到齐后 force 重建一次并入。
  // opts.onProgress：boot 进度串回调；行车中的补包走 toast。
  let requestId=0,transfer=null;
  // NZTM2000 uses the Transverse Mercator scale of UTM, with its own
  // central meridian (173 E) and false easting (1,600,000 m).
  function projectNz(x,z){
    const [lon,lat]=nationAeqdToGeo(x,-z,cfg.aeqd);
    const [e,n]=nationGeoToUtm(lon,lat,0,true,173);
    return [e+1100000,n];
  }
  function startDem(x,z){
    if(N.key!=='nz'||!window.NZ_DEM8||typeof nzRoadTerrain==='undefined')return;
    if(N.demJob&&Math.hypot(x-N.demJob.x,z-N.demJob.z)<1000)return N.demJob;
    // An abandoned trip may warm the cache but must never swap the active map.
    if(N.demJob)N.demJob=null;
    if(N.demLoader&&!N.demLoader.moved(N.demAttempt||N.nextDetail?.dem,x,z))return;
    if(N.demRetry>Date.now())return;
    const job=N.demJob={x,z};
    N.demPromise??=nzRoadTerrain(window.NZ_DEM8,projectNz);
    job.ready=N.demPromise.then(loader=>{
      N.demLoader=loader;
      return loader.prepare(x,z,N.nextDetail?.dem);
    }).then(surface=>{
      if(N.demJob!==job)return;
      // A failed retry has no new geometry. Keep the last usable surface
      // while waiting for the network instead of rebuilding empty windows.
      const previous=N.nextDetail?.dem;
      if(previous&&(!surface.keys.length||N.demLoader.unchanged?.(previous,surface))){
        N.demAttempt=surface;
        N.demJob=null;
        return;
      }
      job.surface=surface;
    }).catch(e=>{
      if(N.demJob!==job)return;
      console.warn('NZ 高程暂不可用',e);
      N.demPromise=null;N.demJob=null;N.demRetry=Date.now()+60000;
    });
    return job;
  }
  N.refresh=async function(x,z,st,force,opts){
    if(!N.trunk)return;
    // 显式地图请求优先于行驶预取。下载可以完成，旧任务不能再接管当前地图。
    if(opts?.current||opts?.entryRegion)requestId++;
    else if(transfer?.current())return;
    const id=requestId,current=()=>id===requestId&&(!opts?.current||opts.current());
    const onProgress=opts&&opts.onProgress;
    const demJob=startDem(x,z);
    const initialCorridor=N.key==='nz'&&opts?.entryRegion&&window.CORRIDOR_prepare?.(x,z);
    if(N.key==='nz'&&N.survey===undefined){
      N.survey=RallyRuntime.nzSurveyWindow(window.CITY_WEB_PACKS,
        name=>readNationGzip(URL(name.slice(3)),'survey'),TILE);
    }
    if(N.key==='nz'&&N.rails===undefined&&window.CITY_WEB_PACKS?.['nz-rail']){
      N.loadingRails??=readNationGzip(URL('rail'),'text')
        .then(text=>RallyRuntime.nzRailIndex(JSON.parse(text),TILE))
        .catch(error=>{console.warn('轨道包读取失败，沿用基础地图',error);return null});
    }
    if(N.key==='nz'&&N.streets===undefined&&window.CITY_WEB_PACKS?.['nz-streets']){
      N.loadingStreets??=readNationGzip(URL('streets'),'text')
        .then(text=>RallyRuntime.nzStreetIndex(JSON.parse(text),TILE))
        .catch(error=>{console.warn('街道设施包加载失败，暂用城区已有标注',error);return null});
    }
    if(N.key==='nz'&&N.fuel===undefined&&window.CITY_WEB_PACKS?.['nz-fuel']){
      N.loadingFuel??=readNationGzip(URL('fuel'),'text')
        .then(text=>RallyRuntime.nzFuelIndex(JSON.parse(text),TILE))
        .catch(error=>{console.warn('加油站形态包读取失败，沿用普通建筑轮廓',error);return null});
    }
    const trailJob=N.park?.contains(x,z,1200)&&N.park.dem.prepare(RallyRuntime.loadHeightGrid);
    if(N.survey?.moved(x,z)||N.loadingRails||N.loadingStreets||N.loadingFuel||trailJob){
      const [,rails,streets,fuel]=await Promise.all([
        N.survey?.moved(x,z)&&N.survey.load(x,z,current),N.loadingRails,N.loadingStreets,N.loadingFuel,trailJob,
      ]);
      if(!current())return;
      if(N.loadingRails){N.rails=rails;N.loadingRails=null}
      if(N.loadingStreets){N.streets=streets;N.loadingStreets=null}
      if(N.loadingFuel){N.fuel=fuel;N.loadingFuel=null;if(N.fuel&&game.track&&game.track.nation==='nz'&&!game.track.fuel)game.track.fuel=N.fuel;}
    }
    // 城市高清层：贴近城区才拉。本次刚备好（ovFresh）则跳过下方两个早退，强制走重建——
    // 路面 y 与地形都在建图时从 N.terrain 采样，层到货必须重建才能生效
    const ov=overlayWanted(x,z);
    const ovFresh=!!ov;
    if(ov){
      const label=N.cityOverlays.map(o=>trName(o.api.label)).join(' / ');
      if(onProgress)onProgress(t('jpn.hdLoading',{name:label}));
      else if(game.race)game.race.message(t('jpn.hdDownloading',{name:label}),3);
      await prepareCityOverlays();
      if(!current())return;
    }
    const ids=desired(x,z,opts?.entryRegion);
    const same=ids.join()===N.resident.join();
    const far=!N.buildCenter||Math.hypot(x-N.buildCenter[0],z-N.buildCenter[1])>JAPAN_REBUILD_DIST;
    if(!force&&same&&!far&&!ovFresh&&!demJob?.surface&&!opts?.corridor)return;
    if(!same){
      let nearIds=ids;
      const rest=[];
      if(opts&&opts.eager==='near'&&!nav.active&&!N.forceFull){
        // 建图窗（20km）外包围盒内的区包才贡献出生窗口内的道路——只等这些；更远的包纯预取，后台补
        nearIds=ids.filter(id=>{const p=cfg.index.find(q=>q.id===id);return p&&prefDistance(p,x,z)<JAPAN_BUILD_R});
        for(const id of ids)if(!nearIds.includes(id))rest.push(id);
        if(!nearIds.length)nearIds=[ids[0]];
      }
      if(opts?.onStep){
        let ready=0;
        opts.onStep(0,nearIds.length);
        const failures=await Promise.all(nearIds.map(async region=>{
          const [error]=await ensurePacks([region],onProgress,current);
          if(current()&&N.packs.has(region))opts.onStep(++ready,nearIds.length);
          return error;
        }));
        if(!current())return;
        // 缺少目的地路网时保留原驻留窗，邻区预取失败不阻塞可用的落点。
        const missing=nearIds.findIndex(id=>{
          if(N.packs.has(id))return false;
          const pref=cfg.index.find(p=>p.id===id);
          return pref&&prefDistance(pref,x,z)===0;
        });
        if(missing>=0){
          if(failures[missing]?.name==='AbortError')throw new Error(t('bigmap.err.timeout'));
          const pref=cfg.index.find(p=>p.id===nearIds[missing]);
          throw new Error(t('jpn.packFail',{name:trName(pref.name)}));
        }
      }else await ensurePacks(nearIds,onProgress);
      if(!current())return;
      const have=nearIds.filter(id=>N.packs.has(id)).sort();
      if(opts?.entryRegion&&!have.includes(opts.entryRegion))throw new Error(cfg.label+'地图未能加载');
      if(have.join()!==N.resident.join()){N.resident=have;refreshLayers()}
      if(rest.length)ensurePacks(rest).then(()=>{
        // 后台补包到齐：并入驻留并重建一次（旧图跑到 commit 为止；正在建图/导航时交给既有流程）
        if(N.building||!N.ready||nav.active||game.stageDef?.nation!==N.key)return;
        const cx=game.car?game.car.position.x:x,cz=game.car?game.car.position.z:z;
        N.refresh(cx,cz,null,true).catch(()=>{});
      }).catch(()=>{});
      // 驻留窗外且距车 >30km 的包驱逐：再进该区走 IndexedDB/HTTP 缓存重取（在途下载的不驱逐）
      for(const id of [...N.packs.keys()]){
        if(N.resident.includes(id)||N._inflightP.has(id))continue;
        const pref=cfg.index.find(p=>p.id===id);
        if(pref&&prefDistance(pref,x,z)>JAPAN_DROP){N.packs.delete(id);N.skins.delete(id)}
      }
    }
    if(opts?.entryRegion)onProgress?.(t('pause.build'));
    // A slow remote sheet must not block entry. The normal tick publishes
    // late arrivals together with a newly built road profile.
    if(demJob&&!demJob.surface&&(opts?.entryRegion||opts?.current)){
      await Promise.race([demJob.ready,new Promise(done=>setTimeout(done,opts?.entryRegion?9000:3500))]);
      if(!current())return;
    }
    const dem=demJob&&N.demJob===demJob&&demJob.surface;
    if(dem){N.demJob=null;N.demAttempt=null}
    const corridor=opts?.corridor||(initialCorridor&&await initialCorridor);
    if(!current())return;
    const changed=!!(dem||corridor);
    if(changed)N.nextDetail={dem:dem||N.nextDetail?.dem,corridor:corridor||N.nextDetail?.corridor};
    // 同驻留包 + 同中心 + 签名已是最新：窗已就位（重复进场/传回同点），不再全量重建——
    // force 只保证「落地时窗是目标窗」；40 万样点全量 buildTrack 重来一遍纯属浪费
    if(!changed&&same&&!far&&!ovFresh&&N.builtGoal===N.navGoal&&N.builtSig===N.resident.join()+'#'+N.windowSeq)return;
    // 只有 navEnsure 远窗（forceFull）才全量解码；普通导航与漫游同走 20km 窗口解码+驱逐。
    // 此前导航态也 decodeAll：整个驻留県全部解码驻堆（大阪 293 万栋≈1.2GB+），evictFar 永不
    // 执行——夜跑实测堆 20 分钟 1.4→4GB，GC 疯跑把 M5 Pro 拖到 17fps；渲染侧其实只有 65 万三角形
    const full=!!N.forceFull;
    opts?.onStep?.('build');
    N.buildCenter=[x,z];
    if(full&&N.key==='nz'&&N.navGoal)decodeRoute(x,z);
    else if(full)decodeAll();
    else{N.navGoal=null;evictFar(x,z);decodeWindow(x,z)}
    N.windowSeq++;
    await rebuild(st,!opts?.entryRegion,current,opts?.accept);
  };

  // 移动/传送后的周期检查（race.update 每 ~1s 调一次）
  N.tick=function(){
    if(!N.ready||N.building||nav.expanding||!game.track||game.track.nation!==N.key)return;
    const x=game.car.position.x,z=game.car.position.z;
    if(N.survey?.moved(x,z)&&!transfer&&!N.loadingSurvey){
      const id=requestId;
      N.loadingSurvey=N.survey.load(x,z,()=>requestId===id)
        .catch(e=>console.warn('住宅图块换驻失败',e)).finally(()=>{N.loadingSurvey=null});
    }
    if(N.key==='nz'&&!transfer){
      const surface=startDem(x,z)?.surface;
      // Roads normally rebuild after 9 km. Detail starts fading at 2.4 km,
      // so prepare the paired terrain and roads while the car is moving.
      const corridor=window.CORRIDOR_tick?.(x,z)&&window.CORRIDOR_snapshot();
      if(surface||corridor){
        N.refresh(x,z,null,true,{corridor}).catch(e=>console.warn('高程窗口重建失败',e));
        return;
      }
    }
    if(nav.active&&!nav.continuation){
      N.wasNav=true;
      if(N.key!=='nz')N.forceFull=false;
      const want=desired(x,z);
      const moved=N.navGoal&&N.buildCenter&&Math.hypot(x-N.buildCenter[0],z-N.buildCenter[1])>JAPAN_REBUILD_DIST;
      if(moved||want.join()!==N.resident.join()||overlayWanted(x,z))N.refresh(x,z).catch(e=>console.warn('窗口换驻失败',e));
      return;
    }
    if(N.wasNav||(N.forceFull&&!nav.expanding)){ // 导航结束/失败：全量驻留图换回 20km 窗口图
      N.wasNav=false;N.forceFull=false;N.navGoal=null;
      N.refresh(x,z,null,true).catch(e=>console.warn('窗口换驻失败',e));
      return;
    }
    const want=desired(x,z);
    // A short local leg can reach a real trunk junction before the usual
    // 9 km refresh. Prepare its successor while there is still braking room.
    if(nav.active&&nav.continuation&&nav.cum.at(-1)-(nav.pilot?.at??nav.cum[nav.ptr])<2600&&
       N.buildCenter&&Math.hypot(x-N.buildCenter[0],z-N.buildCenter[1])>1000){
      N.refresh(x,z,null,true).catch(e=>console.warn('导航窗口更新失败',e));
      return;
    }
    const far=!N.buildCenter||Math.hypot(x-N.buildCenter[0],z-N.buildCenter[1])>JAPAN_REBUILD_DIST;
    // 驻留不变也要看城市层：开近城区（<15km）时触发 refresh 拉层并重建，城区路网/地形切高清
    if(want.join()===N.resident.join()&&!far&&!overlayWanted(x,z))return;
    N.refresh(x,z).catch(e=>console.warn('窗口换驻失败',e));
  };

  // 干线/全国地形拉取（入口门 + boot 后台预热共用）。干线是 v2 分块包：这里只读头部+块表，
  // 道路等窗口刷新时按块解码（全国 4.9M 顶点整包解出来就是 220MB 堆，v79 首载 OOM 的主因之一）
  function ensureCore(){
    if(N.trunkP)return N.trunkP;
    N.trunkP=(async()=>{
      // 干线拆片（公开站单文件 ≤25MB 上限产物）：cfg.trunk.packs 列出各片 stem，按序拉取合并；
      // 单文件干线 packs 缺省时行为不变
      const tFiles=(cfg.trunk&&cfg.trunk.packs)||['trunk'];
      const [tBuffers,ground]=await Promise.all([
        Promise.all(tFiles.map(f=>nationFetchPack(URL(f)))),
        tunnelData?.groundUrl?window.gzCachedText(tunnelData.groundUrl):null
      ]);
      if(ground)survey=RallyRuntime.portalSurvey({...tunnelData,grids:JSON.parse(ground)});
      N.trunk=nationPackLoad(tBuffers[0]);
      for(let i=1;i<tBuffers.length;i++)nationPackMerge(N.trunk,nationPackLoad(tBuffers[i]));
      try{N.dem900=nationDecodePack(await nationFetchPack(URL('dem-900')))}
      catch(e){console.warn('全国 900m 地形缺（兜底退化到干线内嵌格）',e)}
      // 城市高清层不再随核心预载（10MB 级）：N.refresh 按距城区 <15km 门控按需拉取，
      // 点其他区进图不再下载惠灵顿三件套
      N.ready=true;
      N.api.bounds=N.trunk.bounds;
      N.api.preview=N.trunk.preview||[];
      refreshLayers();
    })().catch(e=>{N.trunkP=null;throw e});
    return N.trunkP;
  }

  // 赛段进入门（900-boot / startHomeRace / ?stage= / nextStage 共用）：干线+发车分区包就绪
  // eager:'near'：只等建图窗内区包——点开哪个区就先下哪个区，45km 窗内其余邻区包后台补
  N.ensureStage=async function(st,onProgress){
    await ensureCore();
    if(onProgress)onProgress(t('hud.stage.loading',{name:trName(st.nat.name||cfg.label)}));
    const sx=st.nat.start[0],sz=st.nat.start[1];
    // 出生県必须真的驻留（包解码失败时 ensurePacks 只记 failed，refresh 会拿别的県甚至空图凑数，
    // 旧 track 非空就会蒙混进段）——按「dense 框命中」定位出生県（与 desired 的 pin 同口径：
    // 只有出生県的 7km 框含 origin，不受 nav 预取/bbox 重叠影响），失败就明确报错
    // 区域卡的 region 是场景分组，赛道卡的 region 才是所属地图包 ID。
    let spawn=st.circuitTrack?st.nat.region:st.nat.id;
    // The share link can point into a neighbouring region covered by
    // overlapping source packs. Pin the region containing the coordinate,
    // otherwise the near-window filter can drop the requested menu region.
    if(N.key==='nz'&&!st.circuitTrack&&params.get('stage')===st.id&&params.has('at')){
      let distance=Infinity;
      for(const region of cfg.index){
        const d=prefDistance(region,sx,sz);
        if(d<distance||d===distance&&region.id===st.nat.id){spawn=region.id;distance=d}
      }
    }
    if(!spawn)for(const p of cfg.index)
      if(p.dense&&sx>=p.dense[0]&&sx<=p.dense[2]&&sz>=p.dense[1]&&sz<=p.dense[3]){spawn=p.id;break}
    if(!spawn){let best=Infinity;for(const p of cfg.index){const d=prefDistance(p,sx,sz);if(d<best){best=d;spawn=p.id}}}
    if(spawn)N.failed.delete(spawn); // 手动选地图时允许立即重试该区包
    await N.refresh(sx,sz,null,true,{eager:'near',onProgress,entryRegion:spawn});
    if(!N.track||!spawn||!N.resident.includes(spawn))throw new Error(cfg.label+'地图未能加载');
    return N.track;
  };

  // 大地图点路传送（本世界 track 时 511 走这里）：先换驻到目标周边，落地时路已就绪
  // A room can only switch the local display to a position already chosen
  // by the simulation. entryRegion is for preloading and never publishes a
  // track, while the single player teleport also changes the race session.
  N.roadDisplay=async function(point,active){
    const {x,z,y}=point,stage=game.stageDef;
    const current=()=>transfer===job&&stage===game.stageDef&&active();
    const job=transfer={current,roadSeat:true};
    try{
      if(!N.buildCenter||game.track!==N.track||Math.hypot(x-N.buildCenter[0],z-N.buildCenter[1])>800){
        const accept=tr=>citySamplesNear(x,z,90,[],tr).length>0;
        await N.refresh(x,z,null,true,{current,accept});
        if(!current())return;
        if(N.track!==game.track&&N.currentBuilt&&accept(N.track))commit(N.currentBuilt,null);
      }
      if(!current())return;
      const near=game.track.nearest(x,z,-1,y);
      if(near.distance>50)throw Error('road-display');
      return near.index;
    }finally{if(transfer===job)transfer=null}
  };
  N.teleport=async function(x,z,y=null,active=()=>true,onStep,arrival=null){
    const stage=game.stageDef,initialWindow=N.windowSeq;
    const reach=arrival?.maxDistance??800;
    const pin=arrival?.trail&&park?.nearest(x,z,5,y,arrival.trail);
    if(arrival?.trail&&!pin)return false;
    const current=()=>transfer===job&&game.stageDef===stage&&active();
    const job={current};
    transfer=job;
    let landed=false;
    try{
      const accept=track=>{
        if(pin&&track.park===park)return true;
        const p=track.positions;
        return citySamplesNear(x,z,reach,[],track).some(i=>(p[4*i]-x)**2+(p[4*i+2]-z)**2<=reach**2);
      };
      await N.refresh(x,z,null,true,{current,accept,onStep});
      if(!current()||game.stageDef?.nation!==N.key)return false;
      if(!N.track)throw new Error('目标周边地图未能加载');
      onStep?.('land');
      const hit=cityNearest(x,z,-1,y);
      const apron=N.key==='nz'&&typeof nzppPose==='function'&&nzppPose(x,z);
      if(N.key==='nz'&&Number.isFinite(arrival?.worksYaw)){
        arrival={...arrival,pose:{point:new T.Vector3(x,cityGroundHeight(x,z),z),yaw:arrival.worksYaw}};
      }
      if(apron)arrival={...arrival,pose:apron};
      // cityNearest 无路时返回救车用的起点索引，不能用作传送落点。
      if(pin)landed=game.race.teleportTo(Math.max(0,hit.index),{...arrival,pose:park.pose(pin)});
      else if(hit.index>=0&&hit.distance<=reach)landed=game.race.teleportTo(hit.index,arrival);
      return landed;
    }finally{
      if(transfer===job){
        transfer=null;
        if(!landed&&game.stageDef===stage&&N.windowSeq!==initialWindow){
          N.refresh(game.car.position.x,game.car.position.z,null,true).catch(e=>console.warn('恢复原地图失败',e));
        }
      }
    }
  };

  // Keep distant navigation independent of rendering and of the resident
  // pack list. A road-only graph is shared by re-plans and window changes.
  let highways,streetWindow;
  const connections=new WeakMap();
  function routeRows(pack,x,z,radius){
    if(!pack._info)return pack.roads;
    const rows=[];
    for(const e of pack._info.table){
      if(radius&&boundsDistance(e.b,x,z)>radius*1.42)continue;
      for(const r of nationDecodeRoads(e.u||pack._info.u,e.rOff).roads)rows.push(r);
    }
    return rows;
  }
  const routeElevation=(x,z)=>{
    for(const layer of N._coarse){
      const height=layer(x,z);
      if(Number.isFinite(height))return height;
    }
    return 0;
  };
  async function destinationStreets(id,x,z,radius,current){
    if(streetWindow?.id===id&&streetWindow.radius>=radius&&
       Math.hypot(streetWindow.x-x,streetWindow.z-z)<=streetWindow.radius*.5)return streetWindow;
    const parts=N.previewParts(id,x,z,radius);
    let packs;
    try{packs=await Promise.all(parts.map(part=>N.previewPack(part,current)))}
    catch(error){
      if(!current())return;
      if(!parts[0]?.url)throw error;
      console.warn('导航分块加载失败，改用区域路网',error);
      packs=[await N.previewPack(id,current)];
    }
    if(!current()||packs.some(pack=>!pack))return;
    const rows=[],names=[];
    for(const pack of packs){
      const offset=names.length;
      for(const name of pack.names)names.push(name);
      for(const row of routeRows(pack,x,z,radius)){
        const p=row[7];
        for(let k=0;k<p.length;k+=4)if(Math.abs(p[k]-x)<=radius&&Math.abs(p[k+1]-z)<=radius){
          const copy=offset?row.slice():row;
          if(offset)copy[1]+=offset;
          rows.push(copy);
          break;
        }
      }
    }
    if(typeof NZ_SCENIC_ACCESS!=='undefined')for(const site of NZ_SCENIC_ACCESS){
      RallyRuntime.joinScenicAccess(site,rows,names,new Set(),routeElevation);
    }
    const track=RallyRuntime.routeGraph(rows,names,routeElevation,applyNzRoadTags);
    streetWindow={id,x,z,radius,track,links:RallyRuntime.routeLinks(track,highways,true)};
    return streetWindow;
  }
  // Sample indices are local to each window. Carry the occupied way into
  // the replacement graph so a denser parallel ramp cannot steal the start.
  function windowRouteStart(pending){
    const {car,track}=game,{x,y,z}=car.position;
    // At a merge, both ribbons may cover the car. Prefer the route we
    // are already following. cityNearest checks width, height and ends.
    const index=nav.route?.[nav.ptr]??car.trackIndex;
    const way=track.roads[track.roadOf[index]]?.id;
    return withStreamWindow(pending,()=>{
      const anchor=way!=null?roadAnchor(way):null;
      return cityNearest(x,z,anchor?.index??-1,y);
    });
  }
  async function localWindowRoute(pending,goal,current){
    const from=windowRouteStart(pending);
    const to=withStreamWindow(pending,()=>cityNearest(goal.x,goal.z,-1,goal.y));
    if(from.index<0||to.index<0||to.distance>1500)return;
    const layers=[{track:pending.track}];
    const paths=await mapWork(due=>cityNavSteps(from.index,to.index,null,layers,due),current);
    if(paths?.[0].length>1)return {path:paths[0],continuation:null};
  }
  async function planAcrossPacks(hit,streets,current,pending){
    const track=pending?.track||game.track,pos=game.car.position;
    const from=pending?windowRouteStart(pending):cityNearest(pos.x,pos.z,-1,pos.y);
    let links=connections.get(track);
    if(!links){
      // On a rural through road the only forward link can be less than
      // 11.5 km away. Excluding it sent the driver back to the last town.
      const [cx,cz]=N.buildCenter;
      links=RallyRuntime.routeLinks(track,highways,false,
        (a,b)=>Math.hypot(a-cx,b-cz)>5000);
      connections.set(track,links);
    }
    const layers=[{track,links},{track:highways,links:streets?.links}];
    if(streets)layers.push({track:streets.track});
    const active=()=>current()&&(pending||game.track===track);
    const paths=await mapWork(due=>cityNavSteps(from.index,hit.index,null,layers,due),game.race?.state==='racing'?active:null);
    if(!current()||(!pending&&game.track!==track)||!paths||paths[0].length<2)return;
    return {track,path:paths[0],continuation:RallyRuntime.routeContinuation(layers,paths,hit)};
  }
  if(N.key==='nz')N.navPlan=async function(x,z,y,region,current,pending=null){
    if(!N.trunk||N.forceFull||!N.buildCenter||Math.hypot(x-N.buildCenter[0],z-N.buildCenter[1])<JAPAN_BUILD_R)return;
    highways??=RallyRuntime.routeGraph(routeRows(N.trunk),N.trunk.names,routeElevation,applyNzRoadTags);
    const direct=RallyRuntime.routeDestination(highways,x,z,y);
    if(direct&&direct.distance<=1){
      const plan=await planAcrossPacks(direct,null,current,pending);
      if(!current())return;
      if(plan)return plan;
    }
    const id=region||cfg.index.find(p=>prefDistance(p,x,z)===0)?.id;
    if(!id)return;
    // City centres normally reach a highway in a few blocks. Expand only
    // when a rural address or a disconnected street needs the wider area.
    for(const radius of window.NZ_ROUTE_TILES?.[id]?[3000,JAPAN_BLD_R]:[JAPAN_BLD_R]){
      const streets=await destinationStreets(id,x,z,radius,current);
      if(!current()||!streets)return;
      const hit=RallyRuntime.routeDestination(streets.track,x,z,y);
      if(!hit||hit.distance>1500)continue;
      const plan=await planAcrossPacks(hit,streets,current,pending);
      if(!current())return;
      if(plan)return plan;
    }
  };

  // Road-room challenges need a route for a world-owned NPC without moving
  // the local driver's car or borrowing its navigation target. Use the same
  // resident NZ trunk graph and the same region-safe A* edges as map routing.
  if(N.key==='nz')N.challengeRoute=async function(start,finish,current=()=>true){
    await ensureCore();
    if(!current()||!N.trunk)return null;
    highways??=RallyRuntime.routeGraph(routeRows(N.trunk),N.trunk.names,routeElevation,applyNzRoadTags);
    const regionAt=(x,z)=>cfg.index.find(row=>prefDistance(row,x,z)===0)?.id;
    const startId=regionAt(start.x,start.z),finishId=regionAt(finish.x,finish.z);
    const [fromPack,toPack]=await Promise.all([
      startId&&destinationStreets(startId,start.x,start.z,9000,current),
      finishId&&destinationStreets(finishId,finish.x,finish.z,9000,current),
    ]);
    if(!current()||!fromPack||!toPack)return null;
    const from=RallyRuntime.routeDestination(fromPack.track,start.x,start.z,start.y);
    const hit=RallyRuntime.routeDestination(toPack.track,finish.x,finish.z,finish.y);
    if(!from||!hit||from.distance>1500||hit.distance>1500)return null;
    const tracks=fromPack.track===toPack.track?[fromPack.track]:[fromPack.track,highways,toPack.track];
    const layers=fromPack.track===toPack.track?[{track:fromPack.track}]:[
      {track:fromPack.track,links:RallyRuntime.routeLinks(fromPack.track,highways,false)},
      {track:highways,links:RallyRuntime.routeLinks(toPack.track,highways,true)},
      {track:toPack.track},
    ];
    const paths=await mapWork(due=>cityNavSteps(from.index,hit.index,null,layers,due),current);
    if(!current()||!paths?.[0]||paths[0].length<2)return null;
    const route=[];
    for(let layer=0;layer<paths.length;layer++){
      const graph=tracks[layer];
      for(const i of paths[layer]){
        const p=graph.positions,k=i*4,last=route.at(-1);
        if(!last||Math.hypot(last.x-p[k],last.z-p[k+2])>.05)
          route.push({x:p[k],y:p[k+1],z:p[k+2]});
      }
    }
    route[0]={...start};route.push({...finish});
    return route;
  };

  // Fallback for destinations without a continuous path on the trunk graph.
  // 导航期间保持全量驻留（寻路/reroute 需要连通图）；导航结束由 tick 自动换回窗口图。
  N.navEnsure=async function(gx,gz,region,current){
    N.navGoal=[gx,gz,region];
    N.forceFull=true;
    await N.refresh(game.car.position.x,game.car.position.z,null,true,{current});
    return true;
  };
  N.navCancel=function(){
    N.forceFull=false;N.navGoal=null;
    if(N.buildCenter&&game.car)N.refresh(game.car.position.x,game.car.position.z,null,true).catch(()=>{});
  };

  // 注册：api/world 与 buildLandmarks（通用着色盒塔模型，東京/惠灵顿手作模型不在其列）
  N.api={
    id:N.key,label:cfg.label,rings:null,landmarkTerrain,
    bounds:[0,0,1,1],preview:[],districts:[],landmarks:[],map:null,mapVersion:0,
    world:null,start:[0,0],
    // Independently simplified trunk rings leave gaps across roads such as
    // SH5. Check the detailed region, or its outline for a distant map pick.
    insideRegion(x,z){
      if(N.key!=='nz')return false;
      for(const region of cfg.index){
        if(boundsDistance(region.bounds,x,z)>0)continue;
        const limits=N.packs.get(region.id)?.limits;
        if(limits?.length){
          if(cityInLimits(limits,x,z))return true;
        }else if(region.outline?.length&&RallyRuntime.regionDistance(region.outline,x,z)===0)return true;
      }
      return false;
    },
    get terrainCredit(){
      if(N.key==='japan'&&N.packs.get('tokyo')?.terrainSource==='GSI dem z12'&&N.resident.includes('tokyo'))
        return ['東京 · 出典 国土地理院 地理院タイル DEM · 全国 Copernicus GLO-90','https://maps.gsi.go.jp/development/ichiran.html'];
      if(N.key==='nz'&&(N.activeCityOverlays().length||N.resident.some(id=>N.packs.get(id)?.survey||
        (typeof NZ_SCENIC_DEM!=='undefined'&&NZ_SCENIC_DEM[id]))||N.detail||window.NZ_DEM8))
        return ['地形与桥面 · Toitū Te Whenua LINZ LiDAR / Contour DEM CC BY 4.0 · Copernicus GLO-90','https://www.linz.govt.nz/data/linz-data-service'];
      return ['地形 · Copernicus GLO-90 · © DLR/AirbusDS provided under Copernicus','https://spacedata.copernicus.eu/'];
    },
    prepare(){return ensureCore()},
    terrain:(x,z)=>N.terrain(x,z),
    buildLandmarks(){
      N.landmarkRoot?.removeFromParent();
      const root=N.landmarkRoot=new T.Group();
      game.stageGroup.add(root);
      const masks=N.currentBuilt.map.overlayLandmarks.map(item=>item.mask);
      for(const mark of N.api.landmarks){
        if(mark.streamBridge||masks.some(m=>cityLandmarkReplaces(m,mark.x,mark.z)))continue;
        const material=asset('mat:'+N.key+'-landmarks',()=>new T.MeshStandardMaterial({
          vertexColors:true,side:T.DoubleSide,roughness:.78,metalness:.1}));
        if(mark.model==='nzpp'){nzppInstall(root,material);continue}
        const level=mark.baseElevation??N.terrain(mark.x,mark.z);
        const geometry=asset('geo:'+N.key+':'+mark.n+':'+mark.x,()=>{
          const parts=[];
          const add=(geo,color,x=0,y=0,z=0)=>{parts.push([geo,color,xform(x,y,z)])};
          const box=(x,y,z,w,h,d,color)=>add(new T.BoxGeometry(w,h,d),color,x,y,z);
          cfg.landmarkModel(mark,add,box);
          if(!mark.port)landmarkTerrain?.support(parts,mark.x,mark.z,level);
          const merged=mergeGeo(parts);
          for(const [part] of parts)part.dispose();
          return merged;
        });
        const mesh=new T.Mesh(geometry,material);
        mesh.name=mark.n;
        mesh.position.set(mark.x,level,mark.z);
        mesh.castShadow=mesh.receiveShadow=true;
        root.add(mesh);
      }
      const built=N.currentBuilt;
      if(built.overlayRoot){
        for(const child of [...built.overlayRoot.children])root.add(child);
        delete built.overlayRoot;
      }else N.api.buildCityOverlays(root,built.map,N.terrain);
    },
    buildCityOverlays(root,map,terrain){
      const lotBeds=game.track.lotBeds=[];
      const cityOverlays=new Set((map.overlayLandmarks||[]).map(item=>item.overlay));
      for(const overlay of cityOverlays){
        overlay.api.buildLandmarks({
          root,campus:overlay.config.campus,shops:overlay.config.shops,displayModels:game.car?.models,
          landmarkTerrain,lotBeds,
          yardSurface(x,z,vertex){
            // cityGroundHeight cuts the terrain below the pavement. Restore
            // the driving surface at the crossover, fading into the verge.
            const ground=cityGroundHeight(x,z);
            let height=ground;
            for(const [road,foot] of cityGroundFeet){
              if(foot.deck||road.structure||foot.offset>=1)continue;
              if(vertex)vertex.fixed=true;
              height=Math.max(height,lerp(foot.height,ground,smooth(Math.max(0,foot.offset))));
            }
            return height;
          },
          toWorld:(x,z)=>{const p=cityToNation(overlay,x,z);return{x:p.x,z:p.z,yaw:overlayYaw(overlay,x,z,0)}},
          terrain,
        });
      }
    },
  };
  N.world={lakes:[],landmarks:N.api.landmarks,feats:[],regions:[],pois:[]};
  N.api.world=N.world;

  // makeTrack 的本世界分支：ensure 已就绪（currentBuilt 在场）→ attach 发车
  N.attach=function(st){
    if(!N.currentBuilt)throw new Error(cfg.label+'地图尚未就绪（应先走 nationEnsureStage）');
    commit(N.currentBuilt,st);
    return game.track;
  };

  // 发车卡：全国世界没有抽象的「一国縦断」入口卡——入口全是具体地点（県厅城市 / 真实赛道），
  // 每区一张同世界出生点卡（STAGES 尾部追加，索引只增不动）。
  // 瘦身站（公开站只带東京等）按已装包逐県过滤：pref.packs 拆片全在或单文件在才算 shipped，
  // 缺席県自动隐藏（与国家级 nationShipped 同一门法）；赛道卡随其所在県。
  const packShipped=id=>{
    const P=window.CITY_WEB_PACKS||{};
    const j=cfg.index.find(x=>x.id===id);
    if(!j)return false;
    return (j.packs||[id]).every(f=>!!P[cfg.prefix+'-'+f]);
  };
  N.mapRegions=()=>cfg.index.filter(p=>packShipped(p.id));
  N.previewDistance=prefDistance;
  // A preview and a route request can refer to the same remote region.
  // Share decoding without tying the job to either caller's cancellation.
  const previewJobs=new Map(),recentTiles=new Map();
  N.previewParts=(id,x,z,r)=>{
    const tiles=N.key==='nz'&&window.NZ_ROUTE_TILES?.[id];
    if(!tiles||N.packs.has(id)||N._inflightP.has(id))return [id];
    return tiles.filter(({b})=>b[0]<=x+r&&b[2]>=x-r&&b[1]<=z+r&&b[3]>=z-r);
  };
  async function readPreview(id){
    if(id.url)return nationPackLoad(await nationFetchPack(id.url));
    const files=cfg.index.find(p=>p.id===id).packs||[id];
    let pack;
    for(const file of files){
      const buffer=await nationFetchPack(URL(file));
      const u=new Uint8Array(buffer);
      if(u[0]===82&&u[4]===1){
        const dv=new DataView(buffer),end=12+dv.getUint32(8,true);
        const {names}=JSON.parse(new TextDecoder().decode(u.subarray(12,end)));
        return {names,roads:nationDecodeRoads(u,end+4+2*dv.getUint32(end,true)).roads};
      }
      const next=nationPackLoad(buffer);
      pack=pack?nationPackMerge(pack,next):next;
    }
    return pack;
  }
  N.previewPack=async(id,current)=>{
    if(N._inflightP.has(id)){
      const error=await N._inflightP.get(id);
      if(error)throw error; // 共享请求已重试过，预览不能再启动同一轮下载。
    }
    if(!current())return null;
    if(N.packs.has(id))return N.packs.get(id);
    if(recentTiles.has(id))return recentTiles.get(id);
    let job=previewJobs.get(id);
    if(!job){
      job=readPreview(id).finally(()=>previewJobs.delete(id));
      previewJobs.set(id,job);
    }
    const pack=await job;
    if(!current())return null;
    if(id.url){
      recentTiles.set(id,pack);
      if(recentTiles.size>12)recentTiles.delete(recentTiles.keys().next().value);
    }
    return pack;
  };
  // 全国精确门牌号按需懒加载（目前仅新西兰提供 nz-addr-index.gz + 16 区 nz-addr-<region>.gz；首屏 0 流量）。
  N.addrIndex=undefined;
  N.addrPacks=new Map();
  const inflightAddr=new Map();
  N.hasAddr=()=>N.key==='nz'&&(!window.CITY_WEB_PACKS||!!window.CITY_WEB_PACKS[cfg.prefix+'-addr-index']);
  N.loadAddrIndex=async()=>{
    if(!N.hasAddr())return null;
    if(N.addrIndex!==undefined)return N.addrIndex;
    if(inflightAddr.has('index'))return inflightAddr.get('index');
    const p=(async()=>{
      try{
        const buf=await nationFetchPack(URL('addr-index'));
        const data=JSON.parse(_addrDecoder.decode(new Uint8Array(buf)));
        N.addrIndex=data&&Array.isArray(data.streets)?data:null;
      }catch(e){N.addrIndex=null}
      finally{inflightAddr.delete('index')}
      return N.addrIndex;
    })();
    inflightAddr.set('index',p);
    return p;
  };
  N.loadAddrPack=async id=>{
    if(!id||!N.hasAddr())return null;
    if(window.CITY_WEB_PACKS&&!window.CITY_WEB_PACKS[cfg.prefix+'-addr-'+id])return null;
    if(N.addrPacks.has(id))return N.addrPacks.get(id);
    if(inflightAddr.has(id))return inflightAddr.get(id);
    const p=(async()=>{
      try{
        const buf=await nationFetchPack(URL('addr-'+id));
        const pack=nationDecodeAddrPack(buf);
        if(pack)N.addrPacks.set(id,pack);
        return pack;
      }catch(e){return null}
      finally{inflightAddr.delete(id)}
    })();
    inflightAddr.set(id,p);
    return p;
  };
  const NAT_LAYOUT_KEYS={'历史布局':'nat.layout.historic','National 布局':'nat.layout.national','国际赛道':'nat.layout.intl','大奖赛布局':'nat.layout.gp','GT 布局':'nat.layout.gt'};
  N.cards=function(){
    const cards=[];
    if(!cfg.index.length)return cards;
    for(const [ix,j] of cfg.index.entries()){
      const overlay=CITY_API[j.id]?.nationOverlay,fused=overlay?.nation===N.key;
      if(CITY_API[j.id]&&!fused)continue;
      if(!packShipped(j.id))continue;
      const name=fused?t('nat.fused.name'):trName(j.name)+t('nat.wholeSuffix');
      const coverage=fused?t('nat.fused.coverage')
        :t('nat.coverage',{name:trName(j.name),capital:trName(j.capital)});
      cards.push({id:N.key+'-'+j.id,nat:j,nation:N.key,tag:'FR',name,scene:fused?t('nat.fused.scene'):trName(j.name)+t('nat.sceneSuffix'),
        sub:fused?t('nat.fused.sub'):trName(j.capital)+t('nat.subSuffix'),intro:name+t('nat.introSuffix'),
        roam:true,cityMap:true,nation:N.key,fixSeed:cfg.trail.fixSeed+1+ix,sample:fused?t('nat.sampleFused'):'19m',
        premise:coverage+t('nat.premiseSuffix'),
        power:1.04,dust:0xb5b3a8,view:560,width:14,
        surfaces:[],baseSurf:'tarmac',roadTex:'tarmac',road:{tarmac:0x565b60},
        ...(cfg.sceneOf(j)||{}),
        base:(x,z)=>N.terrain(x,z),terrain:{dirt:0x777674,grass:0x777b70,grassHi:0x898d7d},mtn:{count:0},
        scn:{trees:0,rocks:0,grass:0,crowd:0,edge:null,props:[]}});
    }
    // 真实赛道卡：出生点取 NATION_TRACKS 中的主环直道位置。
    // circuitTrack 标记给 530 缩略图取景赛道环本身（而非国土框）
    for(const [ix,tk] of TRACKS.entries()){
      const b=tk.region?cfg.index.find(j=>j.id===tk.region):cfg.index.find(j=>{const bb=j.bounds;return bb&&tk.start[0]>=bb[0]&&tk.start[0]<=bb[2]&&tk.start[1]>=bb[1]&&tk.start[1]<=bb[3]})||cfg.index[0];
      if(!b||!packShipped(b.id))continue;
      cards.push({id:N.key+'-circuit-'+tk.id,nat:{id:tk.id,name:tk.name,start:tk.start,region:b.id,
        road:11000000000+ix,linkRoad:12000000000+ix},nation:N.key,tag:'FR',circuitTrack:true,
        name:trName(tk.short),scene:trName(tk.name),sub:trName(b.name)+' · '+t(NAT_LAYOUT_KEYS[tk.layout]||'nat.layout.circuit'),intro:trName(tk.name)+' · '+t('nat.freeRoam'),
        roam:true,cityMap:true,nation:N.key,fixSeed:cfg.trail.fixSeed+200+ix,sample:'19m',
        premise:trName(tk.name)+'（'+trName(b.name)+'）'+t('nat.circuitPremise'),
        power:1.04,dust:0xb5b3a8,view:560,width:14,
        surfaces:[],baseSurf:'tarmac',roadTex:'tarmac',road:{tarmac:0x565b60},
        ...(cfg.sceneOf(b)||{}),
        base:(x,z)=>N.terrain(x,z),terrain:{dirt:0x777674,grass:0x777b70,grassHi:0x898d7d},mtn:{count:0},
        scn:{trees:0,rocks:0,grass:0,crowd:0,edge:null,props:[]}});
    }
    return cards;
  };
  // 语言切换时原位重刷已入 STAGES 的全国卡文案——卡字段是构建时用 t() 烘出来的，没有目录键可查
  N.refreshTexts=function(){
    const byId=new Map(N.cards().map(c=>[c.id,c]));
    for(const st of STAGES){
      const c=byId.get(st.id);
      if(!c)continue;
      for(const k of ['name','scene','sub','intro','premise','sample'])if(c[k]!=null)st[k]=c[k];
    }
  };
  return N;
}

// —— 通用地标模型：按 pois 的 kind/height 生成着色盒塔（kind 来自导入器选择器）——
function nationLandmarkModel(mark,add,box){
  const h=mark.h||20,c=mark.kind;
  const palette={castle:[0xf2f0e6,0x3a3f4a],tower:[0xd94f2e,0xf2e6c9],stadium:[0x9aa3ad,0x6b7681],
    station:[0xb9bdb6,0x8a9096],temple:[0x7a5b3e,0x3f2d1e],attraction:[0xe8e2d4,0xb0a68e],
    cathedral:[0xd8d4cc,0x6f6a62],high:[0x8fa3b8,0x6c8095],ruins:[0x9b9484,0x7c756a]};
  const [body,roof]=palette[c]||palette.attraction;
  const w=Math.max(mark.rx*2,10),d=Math.max(mark.rz*2,10);
  if(c==='castle'){ // 天守：白壁两段 + 乌顶
    box(0,h*.3,0,w,h*.34,d,body);box(0,h*.62,0,w*.72,h*.2,d*.72,body);box(0,h*.85,0,w*.45,h*.16,d*.45,roof);
  }else if(c==='tower'){ // 塔身三段收分 + 顶冠
    box(0,h*.24,0,w*.55,h*.36,d*.55,body);box(0,h*.55,0,w*.4,h*.3,d*.4,body);box(0,h*.76,0,w*.26,h*.14,d*.26,roof);
  }else if(c==='stadium'){ // 碗形看台两环
    box(0,h*.25,0,w,h*.5,d,body);box(0,h*.66,0,w*.62,h*.3,d*.62,roof);
  }else{
    box(0,h*.32,0,w,h*.5,d,body);box(0,h*.72,0,w*.7,h*.28,d*.7,roof);
  }
}

// —— 场景预设：日本 9 地域 ——
const JAPAN_SCENE={
  hokkaido:{fog:[0xccd6dd,.00057],weather:{rain:.15,temp:6,fog:.24}, // 北国冷冽：低日角、雪云感
    sky:{low:[.85,.89,.92],high:[.25,.44,.68],sun:[.4,.5,-.5],cloud:.5},sun:{pos:[95,105,-70],color:0xfff4e4,intensity:3.6}},
  tohoku:{fog:[0xcbd4da,.00055],weather:{rain:.24,temp:12,fog:.2},
    sky:{low:[.84,.88,.9],high:[.27,.46,.7],sun:[.42,.58,-.4],cloud:.46},sun:{pos:[92,130,-62],color:0xfff3e0,intensity:4}},
  kanto:{fog:[0xcbd3db,.00053],weather:{rain:.22,temp:18,fog:.2},
    sky:{low:[.84,.87,.85],high:[.26,.46,.7],sun:[.42,.6,-.3],cloud:.42},sun:{pos:[95,140,-60],color:0xfff2da,intensity:4.1}},
  chubu:{fog:[0xccd4d8,.00054],weather:{rain:.2,temp:16,fog:.18},
    sky:{low:[.85,.88,.89],high:[.28,.47,.71],sun:[.44,.62,-.32],cloud:.4},sun:{pos:[92,138,-58],color:0xfff3dd,intensity:4.1}},
  kansai:{fog:[0xccd3cf,.00052],weather:{rain:.18,temp:19,fog:.16},
    sky:{low:[.86,.89,.88],high:[.29,.49,.72],sun:[.44,.64,-.3],cloud:.36},sun:{pos:[94,142,-58],color:0xfff4da,intensity:4.2}},
  chugoku:{fog:[0xccd5d4,.00053],weather:{rain:.2,temp:17,fog:.18}, // 濑户内：安静的海光
    sky:{low:[.86,.9,.91],high:[.3,.5,.73],sun:[.46,.66,-.26],cloud:.34},sun:{pos:[96,144,-52],color:0xfff5dd,intensity:4.2}},
  shikoku:{fog:[0xccd5cf,.00052],weather:{rain:.19,temp:19,fog:.16},
    sky:{low:[.86,.9,.89],high:[.3,.5,.72],sun:[.45,.65,-.28],cloud:.36},sun:{pos:[95,143,-54],color:0xfff4db,intensity:4.2}},
  kyushu:{fog:[0xccd4d2,.00052],weather:{rain:.24,temp:22,fog:.15},
    sky:{low:[.87,.9,.89],high:[.3,.51,.73],sun:[.45,.66,-.26],cloud:.38},sun:{pos:[94,146,-50],color:0xfff5d8,intensity:4.3}},
  okinawa:{fog:[0xc9dadd,.00046],weather:{rain:.2,temp:27,fog:.1}, // 亚热带高日照：深蓝海色
    sky:{low:[.88,.93,.95],high:[.24,.5,.8],sun:[.42,.72,-.2],cloud:.3},sun:{pos:[96,158,-38],color:0xfff7e0,intensity:4.5}},
};

// —— 场景预设：新西兰（北侧温和青绿 / 南侧阿尔卑斯冷冽强日照西雨）——
const NZ_SCENE={
  'north-island':{fog:[0xccd8d2,.00052],weather:{rain:.26,temp:16,fog:.18},
    sky:{low:[.85,.9,.9],high:[.28,.48,.72],sun:[.42,.62,.3],cloud:.44},sun:{pos:[80,132,50],color:0xfff3e0,intensity:4}},
  'south-island':{fog:[0xccd6da,.00055],weather:{rain:.22,temp:11,fog:.2}, // 南阿尔卑斯：冷冽通透、西雨东晴
    sky:{low:[.85,.9,.93],high:[.25,.47,.74],sun:[.4,.6,.36],cloud:.4},sun:{pos:[78,124,52],color:0xfff4e2,intensity:4.2}},
};

// —— 国家注册：日本/新西兰（索引在场才注册；站点构建可裁掉一国索引——分站部署按口味各带一国）——
const NATIONS={};
if(typeof JAPAN_INDEX!=='undefined'&&JAPAN_INDEX)
  NATIONS.japan=makeNationWorld({
    key:'japan',prefix:'jp',index:JAPAN_INDEX,aeqd:JAPAN_AEQ,label:'日本全国',
    trunk:JAPAN_TRUNK,
    trail:{fixSeed:4499}, // 发车卡种子锚（縦断入口卡已退役——入口=具体地点）
    sceneOf:j=>JAPAN_SCENE[j.region]||JAPAN_SCENE.kanto,
    landmarkModel:nationLandmarkModel,
  });
if(typeof NZ_INDEX!=='undefined'&&NZ_INDEX)
  NATIONS.nz=makeNationWorld({
    key:'nz',prefix:'nz',index:NZ_INDEX,aeqd:NZ_AEQ,label:'新西兰全国',
    trunk:NZ_TRUNK,
    trail:{fixSeed:4600},
    sceneOf:j=>NZ_SCENE[j.region]||NZ_SCENE['south-island'],
    landmarkModel:(...a)=>nzLandmarkModel(...a), // 手作地标分派（062-nz-landmarks），其余落回通用盒塔
    extraLandmarks:()=>{
      const track=typeof NATION_TRACKS!=='undefined'&&NATION_TRACKS?.nz?.find(t=>t.id==='manfeild');
      return track?NZ_EXTRA_LANDMARKS.concat(nzManfeildFacilities(track)):NZ_EXTRA_LANDMARKS;
    },       // 包 POI 榜外的真地标（天空塔等）+ 公路巨型地标物
  });

// track.nation 赛段的 stage API 解析（110 makeTrack / 120 loadStage / 530 stageThumb 共用）
function cityStageApi(st){
  return st.nation?NATIONS[st.nation].api:CITY_API[st.id];
}

// makeTrack 的 nation 分支：ensure 已就绪（currentBuilt 在场）→ attach 发车
function nationAttach(st){
  const N=NATIONS[st.nation];
  if(!N.currentBuilt)throw new Error('地图尚未就绪（应先走 nationEnsureStage）');
  N.attach(st);
  return game.track;
}

// 赛段进入门（900-boot / startHomeRace / ?stage= / nextStage 共用）
async function nationEnsureStage(st,onProgress){
  return NATIONS[st.nation].ensureStage(st,onProgress);
}

// 出生样点选择：普通就近样点可能落在孤立服务路小岛上（東京都 origin 吸进皇居周辺 rank8 小巷簇，
// 整个连通分量只有 11 条路——导航寻路必失败、开车也出不去）。rank≤4 干道是路网骨干、不会成孤岛：
// 从 100m 环起逐环找最近的干道样点（≤1.2km），找不到（起点真在荒野/数据缺干道）退回普通就近样点。
// 只用于「落生」（commit 里 st 非空）与传送无关——传送要忠实于点击位置。
// The normal regional start prefers an arterial. At an isolated attraction
// this can put the car beyond the low-quality terrain window.
function nzStartNearLandmark(x,z,selected,landmarks){
  const mark=landmarks.find(m=>m.model&&Math.hypot(m.x-x,m.z-z)<=1);
  const hit=cityNearest(mark?.driveX??x,mark?.driveZ??z);
  return selected||mark||hit.distance<=60?hit.index:citySpawnNear(x,z).index;
}

function citySpawnNear(x,z){
  const S=game.track.samples,tmp=[];
  for(let ring=0;ring<12;ring++){
    const r=100+ring*100,list=citySamplesNear(x,z,r,tmp);
    let best=-1,bd=Infinity;
    for(let k=0;k<list.length;k++){
      const i=list[k],rd=ROAM_ROADS[S[i].road];
      if(rd.rank>4)continue;
      const p=S[i].p,d=(p.x-x)**2+(p.z-z)**2;
      if(d<bd){bd=d;best=i}
    }
    if(best>=0)return{index:best,distance:Math.sqrt(bd)};
  }
  return cityNearest(x,z);
}

// 大地图点路传送（track.nation 时 511 走这里）
async function nationTeleport(x,z,y=null,current,onStep,arrival){
  return NATIONS[game.track.nation].teleport(x,z,y,current,onStep,arrival);
}

// 发车卡入册（STAGES 尾部追加，索引只增不动）——双重判定：索引注册在场 + 该国包确实在本站
// 发过（CITY_WEB_PACKS 带 jp-*/nz-* 键）。惠灵顿 HD 单文件无全国包 → 零卡（历史行为不变）；
// 网页分站各带一国包 → 各自入册
const nationShipped=k=>{const P=window.CITY_WEB_PACKS||{},pre=k==='japan'?'jp-':'nz-';return Object.keys(P).some(id=>id.startsWith(pre))};
if(NATIONS.japan&&nationShipped('japan'))STAGES.push(...NATIONS.japan.cards());
if(NATIONS.nz&&nationShipped('nz'))STAGES.push(...NATIONS.nz.cards());
if(typeof JAPAN_MENU_FALLBACK!=='undefined'&&JAPAN_MENU_FALLBACK)STAGES.push(JAPAN_MENU_FALLBACK);
// 海岸线由原始 OSM 提取。海平面固定，光斑随视角和时段变化。
function citySea(detail){
  const shapes=[];
  for(const poly of detail.sea){
    const rings=poly.map(flat=>{
      const pts=[];
      for(let i=0;i<flat.length;i+=2)pts.push(new T.Vector2(flat[i],-flat[i+1]));
      return pts;
    });
    const shape=new T.Shape(rings[0]);
    for(const hole of rings.slice(1))shape.holes.push(new T.Path(hole));
    shapes.push(shape);
  }
  const geo=new T.ShapeGeometry(shapes);
  geo.rotateX(-Math.PI/2);
  const mat=new T.MeshStandardMaterial({color:0x126b80,roughness:.26,metalness:.23,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.uniforms.tide=cityLight.clock;s.uniforms.night=cityLight.night;
    s.vertexShader='varying vec2 bay;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bay=position.xz;');
    s.fragmentShader='varying vec2 bay;uniform float tide,night;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float chop=sin(bay.y*1.82+tide*1.13+sin(bay.x*.72+tide))*.48+sin(bay.y*3.04+bay.x*.55-tide)*.38;
      float farWater=smoothstep(28.,540.,length(vViewPosition));
      diffuseColor.rgb=mix(vec3(.013,.255,.27),vec3(.018,.084,.18),farWater)*(1.+.23*chop);
      totalEmissiveRadiance+=vec3(.36,.57,.63)*smoothstep(.73,.86,chop)*(1.-farWater)*(1.-night);
    `);
  };
  const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;
  return mesh;
}
