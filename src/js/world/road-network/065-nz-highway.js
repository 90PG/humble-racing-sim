// —— 新西兰路侧系统（065-nz-highway）——
// 061-city buildCityBlocks 的 NZ 双色屋顶调色板 + 全国世界的路侧家具：
//   * SH 国道盾牌牌：窗口 commit 按弧长每 2.2km 立一面（行进方向左侧），瓦片构建时按 bbox 过滤
//   * 限速牌：SH 干线每 2.6km 按方向读取交通规则；无标注路段不虚构牌面
//   * 线形诱导标（chevron）+ 护拦：rank≤1 急弯（40m 内转向 ≥18°）外侧
//   * 农庄栅栏：乡野瓦片的 3–5 级道路两侧，木桩 + 单横杆
//   * 电力杆：更疏的乡野，单侧 55m 一杆 + 跨线
// 数据坑：包 label 只存 name——城市干线（北岸高速等）name 不含 SH 号，ref 在 OSM 是独立标签；
// tools/gen-nz-sh-refs.py 产出 src/data/nz-sh-refs.js（way id→SH 号）运行时兜底。
// 渲染坑：InstancedMesh 几何在原点，three r180 视锥剔除按原点包围球把整批剔没——全部 frustumCulled=false。
// 弃置层：牌/桩/杆/护栏落点先进 onRoadSurface 检查（落进任意路面含 .6m 余量就弃）——肩点只按
// 本路半宽外推，路口穿越/平行双幅/中央分隔带的更宽路面会把它吞进路中央（实测 Buckle/Cable St）。

const NZ_SH_SIGN_SPACING=2200,NZ_SPEED_SIGN_SPACING=2600;
const nzShTexCache=new Map();

// —— NZ 住宅调色板（061-city 双色屋顶引用；weatherboard 墙 + 波纹钢屋顶是 NZ 识别色）——
const NZ_WALL_PALETTE=['#f2efe4','#eceade','#e3e1d6','#e6dcc3','#dcd7c9','#efe8d2','#d9d2c0','#f0ece0','#e8e2d2','#e0d8c8'].map(c=>new T.Color(c));
const NZ_ROOF_PALETTE=['#6b7076','#474c52','#8a4034','#3f6f4f','#2f3438','#a3542f','#3e6e74','#5e5d58','#7a3d30','#4a4f55','#8f949a','#33513c'].map(c=>new T.Color(c));
const NZ_ROOF_STEEL=new T.Color('#6f747a');

function nzCanvas(w,h){
  const cv=document.createElement('canvas');
  cv.width=w;cv.height=h;
  return [cv,cv.getContext('2d')];
}
function nzShieldTexture(num){
  const key='sh'+num;
  let tex=nzShTexCache.get(key);
  if(tex)return tex;
  const [cv,g]=nzCanvas(192,128);
  g.beginPath();
  const r=26;
  g.moveTo(r+10,10);g.lineTo(182-r,10);g.quadraticCurveTo(182,10,182,10+r);
  g.lineTo(182,128-r-18);g.quadraticCurveTo(182,110,96,118);
  g.quadraticCurveTo(10,110,10,128-r-18);g.lineTo(10,10+r);
  g.quadraticCurveTo(10,10,10+r,10);
  g.closePath();
  g.fillStyle='#f4f4ef';g.fill();
  g.lineWidth=9;g.strokeStyle='#15181a';g.stroke();
  g.fillStyle='#15181a';
  g.font='bold 58px "Helvetica Neue",Arial,sans-serif';
  g.textAlign='center';g.textBaseline='middle';
  g.fillText('SH'+(num.length>1?'':' ')+num,96,58);
  tex=new T.CanvasTexture(cv);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  nzShTexCache.set(key,tex);
  return tex;
}
function nzSpeedTexture(num){ // 限速圆牌：白底红环黑字
  const key='sp'+num;
  let tex=nzShTexCache.get(key);
  if(tex)return tex;
  const [cv,g]=nzCanvas(160,160);
  g.beginPath();g.arc(80,80,70,0,Math.PI*2);
  g.fillStyle='#f4f4ef';g.fill();
  g.lineWidth=20;g.strokeStyle='#b3352b';g.stroke();
  g.fillStyle='#15181a';
  g.font='bold '+(num.length>2?52:64)+'px "Helvetica Neue",Arial,sans-serif';
  g.textAlign='center';g.textBaseline='middle';
  g.fillText(num,80,84);
  const t=new T.CanvasTexture(cv);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  nzShTexCache.set(key,t);
  return t;
}
function nzChevronTexture(dir){ // 线形诱导标：黄底黑箭头（dir=弯道转向，司机视角）
  const key='cv'+dir;
  let tex=nzShTexCache.get(key);
  if(tex)return tex;
  const [cv,g]=nzCanvas(160,120);
  g.fillStyle='#e8bd2c';g.fillRect(0,0,160,120);
  g.strokeStyle='#15181a';g.lineWidth=6;g.strokeRect(3,3,154,114);
  g.fillStyle='#15181a';
  const arrow=(x0)=>{ // 两个大箭头
    g.beginPath();
    if(dir==='R'){
      g.moveTo(x0,20);g.lineTo(x0+34,60);g.lineTo(x0,100);g.lineTo(x0+14,100);g.lineTo(x0+48,60);g.lineTo(x0+14,20);
    }else{
      g.moveTo(x0+48,20);g.lineTo(x0+14,60);g.lineTo(x0+48,100);g.lineTo(x0+34,100);g.lineTo(x0,60);g.lineTo(x0+34,20);
    }
    g.closePath();g.fill();
  };
  arrow(dir==='R'?18:88);
  arrow(dir==='R'?78:28);
  const t=new T.CanvasTexture(cv);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  nzShTexCache.set(key,t);
  return t;
}

// 杆件 yaw 约定：杆长轴=局部 X，rotation.y=θ 时局部 X→世界 (cosθ,-sinθ)。要沿 (dx,dz) 放杆必须
// yaw=atan2(-dz,dx)；实测 atan2(dx,dz) 会把杆转成垂直于路——栅栏横杆/护栏/跨线全躺进路面。
const nzBarYaw=(dx,dz)=>Math.atan2(-dz,dx);

// —— 牌位锚点（每 commit 换驻重建一次；窗口内 SH 干线几十公里 → 几十面）——
function nzShSigns(track){
  return nzShSignSteps(track).next().value;
}
function* nzShSignSteps(track,due){
  if(track.nzShSigns)return track.nzShSigns;
  const signs=[],P=track.positions;
  const refNum=rd=>{
    const m=/^(?:State Highway|SH)\s*(\d{1,2})/i.exec(rd.label||'');
    if(m)return m[1];
    if(typeof NZ_SH_REFS!=='undefined'&&NZ_SH_REFS){const n=NZ_SH_REFS.get(rd.id);if(n)return n}
    return null;
  };
  for(const rd of track.roads){
    if(rd.rank>2||rd.boreEnds)continue;
    const shNum=refNum(rd);
    const a0=P[rd._start*4+3],last=rd._end;
    let nextSh=NZ_SH_SIGN_SPACING,nextSp=NZ_SPEED_SIGN_SPACING*.5,lastApex=null;
    for(let i=rd._start;i<=last;i++){
      if(due?.())yield;
      const s=track.samples[i];
      if(!s)break;
      const arc=P[i*4+3]-a0;
      const q=track.samples[Math.min(i+2,last)]||s,p=s.p;
      const dx=q.p.x-p.x,dz=q.p.z-p.z,L=Math.hypot(dx,dz);
      const face=(x,z)=>({x,z,yaw:L>1?Math.atan2(-dx,-dz):0}); // 板面朝来车
      const put=(mk,x,z,side)=>{ // side=+1 左路肩 / -1 右路肩（z 南正，行进方向左法线=(dz,-dx)/L）
        const sgn=side||1;
        const ox=dz/L*sgn,oz=-dx/L*sgn;
        const dir=mk.kind==='speed'?sgn:1;
        if(L>1)signs.push({...mk,x:x+ox*(s.w*.5+2.6),z:z+oz*(s.w*.5+2.6),yaw:Math.atan2(-dx*dir,-dz*dir),w:s.w});
      };
      if(shNum&&arc>=nextSh){nextSh=arc+NZ_SH_SIGN_SPACING;const f=face(p.x,p.z);put({kind:'shield',num:shNum},f.x,f.z)}
      if(arc>=nextSp){
        nextSp=arc+NZ_SPEED_SIGN_SPACING;
        for(const dir of rd.oneway?[1]:[1,-1]){
          const num=track.streets?.traffic?.limit(rd.id,dir);
          if(num>0)put({kind:'speed',num},p.x,p.z,dir);
        }
      }
      if(rd.rank<=1&&L>1&&i>=rd._start+4&&i<=last-4){ // 急弯：40m 内转向 ≥18°
        const pa=track.samples[i-4].p,pb=track.samples[Math.min(i+4,last)].p;
        const a1x=p.x-pa.x,a1z=p.z-pa.z,a2x=pb.x-p.x,a2z=pb.z-p.z;
        const l1=Math.hypot(a1x,a1z)||1,l2=Math.hypot(a2x,a2z)||1;
        const dot=(a1x*a2x+a1z*a2z)/(l1*l2);
        if(dot<.95){
          const cross=a1x*a2z-a1z*a2x; // >0：右弯（弯心在右）→ 外侧在左
          if(!lastApex||Math.hypot(p.x-lastApex.x,p.z-lastApex.z)>100){
            lastApex={x:p.x,z:p.z};
            const f=face(p.x,p.z);
            const out=cross>0?1:-1; // 诱导标与护拦都立在弯道外侧
            put({kind:'chev',dir:cross>0?'R':'L'},f.x,f.z,out); // 箭头指向弯道转向
            signs.push({kind:'rail',x:p.x,z:p.z,yaw:f.yaw,w:s.w,side:out,i});
          }
        }
      }
    }
  }
  track.nzShSigns=signs;
  return signs;
}

// —— 牌面几何/高度表（kind → [宽,高,安装中心高]）——
const NZ_PLATE_GEO={
  shield:[2.2,1.47,3.45],
  speed:[1.15,1.15,2.85],
  chev:[1.05,.78,1.75],
};

// 护栏和路肩用同一份周边建筑密度，结果只在当前地图窗口内复用。
function nzRuralTile(track,ix,iz){
  const cache=track.ruralTiles??=new Map(),key=tileKey(ix,iz);
  if(cache.has(key))return cache.get(key);
  let count=0;
  for(let x=ix-1;x<=ix+1;x++)for(let z=iz-1;z<=iz+1;z++){
    count+=track.blocks.get(tileKey(x,z))?.length||0;
  }
  const rural=count<30;
  cache.set(key,rural);
  return rural;
}
function buildNzRoadside(tile){
  if(!game.track.nation||game.track.nation!=='nz')return;
  const signs=nzShSigns(game.track);
  const x0=tile.ix*TILE,z0=tile.iz*TILE,x1=x0+TILE,z1=z0+TILE;
  const cursor=new T.Object3D(),color=new T.Color();
  // Road cuts and embankments change the final surface by several metres.
  // The tile under construction is not registered in stream.tiles yet.
  const ground=(x,z)=>(tileSurfaceHeight(tile,x,z)??tileHeightAt(x,z)??cityGroundHeight(x,z))-.05;
  // 家具弃置层：候选点落进任意路面（含 .6m 余量）就不立——小路的肩点只按本路半宽外推，
  // 相交/并行的更宽路面（路口穿越、平行双幅、中央分隔带）会把它吞进路面里（实测 Buckle/Cable
  // St 干线路中央栽电杆）。样点半宽即渲染半宽（061 渲染 ±w/2），自己的路 .6m 余量盖不到肩点
  const chkBuf=[];
  const onRoadSurface=(x,z)=>{
    const nb=samplesNear(x,z,16,chkBuf);
    for(let j=0;j<nb.length;j++){
      const s2=game.track.samples[nb[j]];
      if((s2.p.x-x)**2+(s2.p.z-z)**2<(s2.w*.5+.6)**2)return true;
    }
    return false;
  };
  const owns=(x,z)=>x>=x0&&x<x1&&z>=z0&&z<z1;
  const openings=typeof NZ_SCENIC_ACCESS==='undefined'?[]:NZ_SCENIC_ACCESS.map(s=>s.reserve||s.opening)
    .filter(([l,t,r,b])=>l<x1+24&&r>x0-24&&t<z1+24&&b>z0-24);
  const protectedSpan=(a,b)=>openings.some(([l,t,r,d])=>
    Math.max(a.x,b.x)>=l&&Math.min(a.x,b.x)<=r&&Math.max(a.z,b.z)>=t&&Math.min(a.z,b.z)<=d);
  const inTile=signs.filter(s=>owns(s.x,s.z));
  // —— 牌：板面按纹理分组，杆合并进家具柱网 ——
  const postGeo=asset('nz-prop-post',()=>{const g=new T.CylinderGeometry(1,1,1,6);g.translate(0,.5,0);return g});
  const barGeo=asset('nz-prop-bar',()=>new T.BoxGeometry(1,1,1));
  const propMat=asset('nz-prop-mat',()=>new T.MeshStandardMaterial({color:0xffffff,roughness:.75}));
  // 先在双精度下减掉瓦片原点，再写 Float32 实例矩阵。碰撞、归属和地面采样始终用世界坐标。
  function batch(geometry,material,count){
    const mesh=new T.InstancedMesh(geometry,material,count);
    mesh.position.set(x0,0,z0);
    mesh.frustumCulled=false;
    stream.tileRoot.add(mesh);tile.meshes.push(mesh);
    return mesh;
  }
  const posts=[],bars=[];
  function span(a,b,height,th,wid,c){
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    bars.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2+height,z:(a.z+b.z)/2,
      yaw:nzBarYaw(dx,dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),len:Math.hypot(dx,dy,dz),th,wid,c});
  }
  // 两头都在路外的横杆也可能横穿支路。检查完整道路带，给不同高度的桥和隧道留通行空间。
  const blockedSpan=(a,b)=>{
    if(protectedSpan(a,b))return true;
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.2||len>24)return true;
    const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5,track=game.track;
    const reach=len*.5+track.spatial.maxSpan+track.width*.5+2;
    const lo=Math.min(a.y,b.y)-2,hi=Math.max(a.y,b.y)+2;
    for(const i of samplesNear(x,z,reach,chkBuf)){
      const u=track.samples[i],v=track.samples[i+1];
      if(!v||v.road!==u.road||Math.max(u.p.y,v.p.y)<lo||Math.min(u.p.y,v.p.y)>hi)continue;
      if(cityStripHitsBox(u,v,x,z,dx/len,-dz/len,len*.5+.12,.12))return true;
    }
    return false;
  };
  const rails=[];
  function barrier(a,b,th,wid){
    span(a,b,.62,th,wid,a.c);
    const {x,z}=bars[bars.length-1];
    rails.push({x,z,y:(a.y+b.y)*.5,r:a.r,label:'护栏',
      rail:{x:(b.x-a.x)*.5,y:(b.y-a.y)*.5,z:(b.z-a.z)*.5,height:a.h}});
  }
  const plateGroups=new Map();
  for(const s of inTile){
    if(s.kind==='rail')continue;
    const num=s.kind==='chev'?s.dir:s.num;
    const key=s.kind+':'+num;
    if(!plateGroups.has(key))plateGroups.set(key,[]);
    plateGroups.get(key).push(s);
  }
  for(const [key,rowsAll] of plateGroups){
    const rows=rowsAll.filter(s=>!onRoadSurface(s.x,s.z));
    if(!rows.length)continue;
    const kind=key.split(':')[0];
    const [pw,ph,py]=NZ_PLATE_GEO[kind];
    // 牌面用共享薄盒几何——每瓦片新建的 PlaneGeometry 会被瓦片清理干掉（实测整批不渲染）；
    // asset() 缓存 + 盒厚度顺带把牌背也画上
    const plateGeo=asset('nz-plate-geo-'+kind,()=>{const g=new T.BoxGeometry(pw,ph,.07);g.translate(0,py,0);return g});
    const tex=kind==='shield'?nzShieldTexture(key.slice(7)):kind==='speed'?nzSpeedTexture(key.slice(6)):nzChevronTexture(key.slice(5));
    const mat=asset('nz-plate-'+key,()=>new T.MeshStandardMaterial({map:tex,roughness:.5,transparent:true}));
    const mesh=batch(plateGeo,mat,rows.length);
    rows.forEach((s,i)=>{
      cursor.position.set(s.x-x0,ground(s.x,s.z),s.z-z0);
      cursor.rotation.y=s.yaw;cursor.scale.set(1,1,1);cursor.updateMatrix();
      mesh.setMatrixAt(i,cursor.matrix);
      posts.push({x:s.x,z:s.z,y:ground(s.x,s.z),yaw:s.yaw,r:.09,h:py-.25,c:0x9aa0a4});
    });
    mesh.renderOrder=2;
  }
  // —— 护拦（急弯外侧）：沿样点弧线走 4.2m 一桩。旧实现从顶点走直线弦——弯道上弦端斜插进
  // 自家/邻路路面（实测 Paterson/Dufferin/Buckle St 路中桩）；桩位逐个过弃置层，任一受阻整组不立
  for(const s of inTile){
    if(s.kind!=='rail'||s.i==null)continue;
    const base=game.track.positions[s.i*4+3];
    const chain=[{p:game.track.samples[s.i].p,w:game.track.samples[s.i].w}];
    for(let j=s.i-1;j>=0&&j>=s.i-8;j--){ // ±13m 弧长内取样点（样点属全局序列，跨界/跳点就停）
      if(base-game.track.positions[j*4+3]>13.5||game.track.samples[j].road!==game.track.samples[s.i].road)break;
      chain.unshift({p:game.track.samples[j].p,w:game.track.samples[j].w});
    }
    for(let j=s.i+1;j<game.track.samples.length&&j<=s.i+8;j++){
      if(game.track.positions[j*4+3]-base>13.5||game.track.samples[j].road!==game.track.samples[s.i].road)break;
      chain.push({p:game.track.samples[j].p,w:game.track.samples[j].w});
    }
    if(chain.length<2)continue;
    const railPts=[]; // 折线 4.2m 重采样 → 外侧偏移（side=+1 左 / -1 右）
    let acc=0,next=0;
    for(let m=0;m<chain.length-1;m++){
      const a=chain[m],b=chain[m+1];
      const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,L=Math.hypot(dx,dz);
      if(L<.01||L>18)continue;
      const ux=dx/L,uz=dz/L;
      while(next<=acc+L){
        const t=next-acc;
        railPts.push({x:a.p.x+ux*t,z:a.p.z+uz*t,ux,uz,w:a.w});
        next+=4.2;
      }
      acc+=L;
    }
    if(!railPts.length)continue;
    const railPosts=[];let blocked=false;
    for(const pt of railPts){
      const off=pt.w*.5+1.7;
      const px=pt.x+pt.uz*s.side*off,pz=pt.z-pt.ux*s.side*off;
      if(onRoadSurface(px,pz)){blocked=true;break}
      railPosts.push({x:px,z:pz,y:ground(px,pz),yaw:Math.atan2(pt.ux,pt.uz),r:.09,h:.85,c:0xb8bcc0});
    }
    if(blocked||railPosts.length<2||railPosts.some((p,i)=>i&&blockedSpan(railPosts[i-1],p)))continue;
    posts.push(...railPosts);
    for(let m=1;m<railPosts.length;m++)barrier(railPosts[m-1],railPosts[m],.14,.06);
  }
  // —— 农庄栅栏 + 电力杆（乡野瓦片）——乡野门控按 3×3 邻域建筑总数：单瓦片 <12 会把城郊
  // 公园/空地瓦片误判成牧场（惠灵顿纪念公园实测长满栅栏），城区/镇边整片跳过才合理
  const rural=nzRuralTile(game.track,tile.ix,tile.iz);
  if(rural){
    // 取每个截面的法向和宽度作为唯一桩位。立柱归桩位所在瓦片，横杆归中点所在瓦片。
    // 邻瓦片可以查询同一段，不能各自画一次，也不能把裁剪后的不连续样点接起来。
    const seenPosts=new Set(),lastPole=new Map();
    const postAt=(s,side,c)=>{
      const off=(s.w*.5+1.5)*side,x=s.p.x+s.r.x*off,z=s.p.z+s.r.z*off;
      return {x,z,y:ground(x,z),yaw:0,r:.075,h:1.15,c};
    };
    const putPost=p=>{
      if(!owns(p.x,p.z))return;
      const key=Math.round(p.x*100)+','+Math.round(p.z*100);
      if(!seenPosts.has(key)){seenPosts.add(key);posts.push(p)}
    };
    const near=samplesNear(x0+TILE*.5,z0+TILE*.5,TILE*.5+36,nzNearScratch());
    near.sort((a,b)=>a-b);
    for(const i of near){
      const sa=game.track.samples[i],rd=game.track.roads[sa.road];
      if(!rd||rd.rank<3||rd.rank>5||rd.structure!==0||i>=rd._end)continue;
      const sb=game.track.samples[i+1];
      if(!sb||sb.road!==sa.road||sa.level<-.9||sb.level<-.9||sa.deck||sb.deck)continue;
      const dx=sb.p.x-sa.p.x,dz=sb.p.z-sa.p.z,gap=Math.hypot(dx,dz);
      if(gap<2||gap>22)continue;
      const cc=rd.id%3===0?0x756956:0xa8a49a;
      for(const side of [-1,1]){
        const a=postAt(sa,side,cc),b=postAt(sb,side,cc);
        const owner=owns((a.x+b.x)*.5,(a.z+b.z)*.5);
        if(!owner&&!owns(a.x,a.z)&&!owns(b.x,b.z))continue;
        if(blockedSpan(a,b))continue;
        putPost(a);putPost(b);
        if(owner)barrier(a,b,.07,.04);
      }
      if((i-rd._start)%6!==0)continue;
      const px=sa.p.x+sa.r.x*(sa.w*.5+2.4),pz=sa.p.z+sa.r.z*(sa.w*.5+2.4);
      if(!owns(px,pz)||protectedSpan({x:px,z:pz},{x:px,z:pz})||onRoadSurface(px,pz))continue;
      const gy=ground(px,pz),pole={x:px,z:pz,y:gy};
      posts.push({...pole,yaw:0,r:.11,h:9.2,c:0x6e6250});
      bars.push({...pole,y:gy+8.6,yaw:nzBarYaw(dx,dz)+Math.PI/2,len:1.7,th:.09,wid:.09,c:0x4c4436});
      const prev=lastPole.get(sa.road);
      if(prev&&!protectedSpan(prev,pole)&&Math.hypot(px-prev.x,pz-prev.z)<80)span(prev,pole,8.6,.05,.05,0x2c2c2c);
      lastPole.set(sa.road,pole);
    }
  }
  // —— 家具柱/杆合并成两枚 InstancedMesh ——
  if(posts.length){
    const mesh=batch(postGeo,propMat,posts.length);
    posts.forEach((p,i)=>{
      cursor.position.set(p.x-x0,p.y,p.z-z0);cursor.rotation.set(0,p.yaw,0);
      cursor.scale.set(p.r,p.h,p.r);cursor.updateMatrix();
      mesh.setMatrixAt(i,cursor.matrix);
      color.setHex(p.c);mesh.setColorAt(i,color);
    });
  }
  if(bars.length){
    const mesh=batch(barGeo,propMat,bars.length);
    bars.forEach((b,i)=>{
      cursor.position.set(b.x-x0,b.y,b.z-z0);cursor.rotation.set(0,b.yaw,b.pitch||0);
      cursor.scale.set(b.len,b.th,b.wid);cursor.updateMatrix();
      mesh.setMatrixAt(i,cursor.matrix);
      color.setHex(b.c);mesh.setColorAt(i,color);
    });
  }
  // 瓦片和道路块共用碰撞网格，独立的标签让两者可以分别卸载。
  if(rails.length){
    tile.roadside={k:Symbol(),obs:rails,obKeys:new Set()};
    streamAddObstacles(tile.roadside);
  }
}

const nzNearPool=[];
function nzNearScratch(){
  nzNearPool.length=0;
  return nzNearPool;
}

function buildNzScenicLot(tile,site){
  const {x0,z0}=tile;
  for(const [x,z,yaw,direction] of site.signs){
    if(x<x0||x>=x0+TILE||z<z0||z>=z0+TILE)continue;
    const y=tileSurfaceHeight(tile,x,z);
    const material=asset('nz-parking:'+site.name+direction,()=>{
      const [canvas,g]=nzCanvas(512,160);
      g.fillStyle='#784121';g.fillRect(0,0,512,160);
      g.strokeStyle='#fff9e6';g.lineWidth=6;g.strokeRect(7,7,498,146);
      g.fillStyle='#214e7b';g.fillRect(26,35,82,90);
      g.fillStyle='#fff9e6';g.font='bold 72px Arial';g.fillText('P',42,107);
      g.font='bold 49px Arial';g.fillText('Huka Falls',126,97,254);
      g.translate(443,80);g.scale(direction,1);
      g.lineWidth=13;g.beginPath();g.moveTo(-40,0);g.lineTo(35,0);
      g.moveTo(3,-32);g.lineTo(35,0);g.lineTo(3,32);g.stroke();
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      return new T.MeshStandardMaterial({map,roughness:.8});
    });
    const board=new T.Mesh(asset('nz-lot-sign',()=>new T.PlaneGeometry(3.2,1)),material);
    const pole=new T.Mesh(asset('nz-lot-frame',()=>mergeGeo([
      [new T.BoxGeometry(3.21,1.01,.08),0x6e706c,xform(0,2.2,-.05)],
      ...[-1.12,1.12].map(dx=>[new T.BoxGeometry(.11,3.7,.11),0x645447,xform(dx,.47,-.12)])
    ])),asset('nz-frame',()=>new T.MeshLambertMaterial({vertexColors:true})));
    board.position.set(x,y+2.2,z);pole.position.set(x,y,z);
    board.rotation.y=pole.rotation.y=yaw;
    stream.tileRoot.add(board,pole);tile.meshes.push(board,pole);
  }
  const [l,t,r,b]=site.lot;
  if(x0>=r||x0+TILE<=l||z0>=b||z0+TILE<=t)return;
  const markings=[];
  for(const [x,z,dx,dz,u,v,count] of site.bays){
    for(let i=0;i<=count;i++){
      const a=x+i*dx,c=z+i*dz;
      markings.push([0,[a,c,a+u,c+v,a+u+.04,c+v+.12,a+.04,c+.12]]);
    }
  }
  // The polygon clipper follows each terrain triangle, even across tiles.
  const paving=[[0,site.apron]];
  for(const [faces,color,rise] of [[paving,0x434953,0],[markings,0xeae7d9,.02]]){
    const p=RallyRuntime.waterSurface(tile,faces,[],[],T,cityGroundHeight);
    if(!p)continue;
    // Road-bed subdivision adds triangles inside a height-field cell.
    // Sample those final triangles where the car park meets the kerb.
    for(let i=0;i<p.length;i+=3){
      const y=tileSurfaceHeight(tile,x0+p[i],z0+p[i+2]);
      if(y!=null)p[i+1]=Math.max(p[i+1],y+.04);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(p,3));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,asset('nz-lot:'+color,()=>new T.MeshLambertMaterial({color})));
    mesh.position.set(x0,rise,z0);mesh.receiveShadow=true;
    mesh.name=rise?'Parking bays':site.name;
    stream.tileRoot.add(mesh);tile.meshes.push(mesh);tile.geos.push(geo);
  }
}
