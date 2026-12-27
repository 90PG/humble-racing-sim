
// ========== Forza 式可打开大地图（511） ==========
// 总览讲骨架、驾驶图讲决策，这张图讲「规划」：整张东京北向铺开，水域 / 区域 / 地标都有名字；
// 滚轮（或双指）缩放、拖动平移；打开默认以玩家为中心、约 5 km 视幅。
// 点地标 → 直接设为导航目的地（060 寻路，166 铺地面导航带）。
// 点赛道线 → 弹确认框防误触，确认后 race.teleportTo（480：只作废本圈成绩，不加罚时；暂停态同样可传送/导航）。
// 地图和暂停操作共用 race.pause / race.resume。
// 水域轮廓与驾驶图共享。
let bigMap=null;

// Read only the roads intersecting the viewport. V1 needs a spatial index
// after decoding. V2 already has a block table, including split packs.
function mapRoadBlocks(pack){
  const blocks=[];
  if(pack._info){
    for(const entry of pack._info.table){
      blocks.push({bounds:entry.b,read:()=>nationDecodeRoads(entry.u||pack._info.u,entry.rOff).roads});
    }
  }else{
    const grid=new Map();
    for(const road of pack.roads){
      const p=road[7],key=Math.floor(p[0]/8000)+','+Math.floor(p[1]/8000);
      let block=grid.get(key);
      if(!block){
        block={bounds:[Infinity,Infinity,-Infinity,-Infinity],roads:[]};
        grid.set(key,block);blocks.push(block);
      }
      block.roads.push(road);
      const b=block.bounds;
      for(let i=0;i<p.length;i+=4){
        b[0]=Math.min(b[0],p[i]);b[1]=Math.min(b[1],p[i+1]);
        b[2]=Math.max(b[2],p[i]);b[3]=Math.max(b[3],p[i+1]);
      }
    }
  }
  for(const block of blocks)block.names=pack.names;
  return blocks;
}

function buildRoadPreview(world,regions,redraw,report){
  const cache=new Map(),trunk=mapRoadBlocks(world.trunk);
  let timer,version=0,key='',failed=false,visible=[],roads=[];
  function update(a,b){
    const width=b.x-a.x,cx=(a.x+b.x)/2,cz=(a.z+b.z)/2;
    const ids=width>85000?[]:regions.map(region=>({id:region.id,d:world.previewDistance(region,cx,cz)}))
      .filter(r=>r.d<=width*.72).sort((a,b)=>a.d-b.d).slice(0,4)
      .flatMap(r=>world.previewParts(r.id,cx,cz,width*.5));
    const signature=ids.map(part=>part.url||part).join();
    if(signature===key)return;
    key=signature;visible=ids;failed=false;
    const id=++version,current=()=>id===version;
    clearTimeout(timer);
    for(const k of cache.keys())if(!ids.includes(k))cache.delete(k);
    report(null);
    timer=setTimeout(async()=>{
      if(cache.size<ids.length)report([t('pause.preview'),cache.size,ids.length]);
      for(const region of ids){
        if(!current())return;
        if(cache.has(region))continue;
        try{
          const pack=await world.previewPack(region,current);
          if(!current())return;
          cache.set(region,mapRoadBlocks(pack));
        }catch(error){
          if(!current())return;
          failed=true;console.warn('路网预览加载失败',region,error);
        }
        report(cache.size<ids.length&&!failed?[t('pause.preview'),cache.size,ids.length]:null);
        redraw();
      }
    },160);
  }
  return {
    stop(){version++;clearTimeout(timer);cache.clear()},
    draw(ctx,a,b,scale){
      update(a,b);
      const width=b.x-a.x;
      roads=[];
      const paths=[new Path2D(),new Path2D()];
      const seen=new Set();
      for(const blocks of [trunk,...visible.map(id=>cache.get(id))]){
        if(!blocks)continue;
        for(const block of blocks){
          const [l,t,r,d]=block.bounds;
          if(r<a.x||l>b.x||d<a.z||t>b.z){
            if(block.read)block.roads=null;
            continue;
          }
          for(const road of block.roads??=block.read()){
            const rank=road[4],p=road[7];
            if(width>50000&&rank>4||width>180000&&rank>3||seen.has(road[0]))continue;
            seen.add(road[0]);
            const path=paths[rank<4?1:0];
            path.moveTo((p[0]-a.x)*scale,(p[1]-a.z)*scale);
            for(let i=4;i<p.length;i+=4)path.lineTo((p[i]-a.x)*scale,(p[i+1]-a.z)*scale);
            roads.push({p,label:block.names?.[road[1]]});
          }
        }
      }
      paths.forEach((path,i)=>{
        ctx.strokeStyle=CITY_MAP_STYLES[i][0];ctx.lineWidth=CITY_MAP_STYLES[i][1];ctx.stroke(path);
      });
      if(failed){ctx.fillStyle='#f6c976';ctx.textAlign='left';ctx.fillText(t('pause.previewFail'),14,24)}
    },
    pick(w,radius){
      let point=null,best=radius**2;
      for(const {p,label} of roads)for(let i=4;i<p.length;i+=4){
        const x=p[i-4],z=p[i-3],dx=p[i]-x,dz=p[i+1]-z;
        const f=clamp(((w.x-x)*dx+(w.z-z)*dz)/(dx*dx+dz*dz||1),0,1);
        const px=x+f*dx,pz=z+f*dz,d=(px-w.x)**2+(pz-w.z)**2;
        if(d<best){best=d;point={x:px,z:pz,label}}
      }
      return point;
    }
  };
}
// —— 开发态卫星底图（Esri World Imagery，仅 cityMap 大地图）：把 Web Mercator 瓦片投进城市 UTM 局地坐标，
// 垫在路网线下面，肉眼比对导入路网与真实影像的几何偏差。投影用 Snyder 级数正/逆变换（与 pyproj 对质：
// 三城往返 <0.1mm）；游戏坐标 x=E−E0、z=N0−N（南正），原点与 import-*.py 完全一致。
const SAT_A=6378137,SAT_F=1/298.257223563,SAT_E2=SAT_F*(2-SAT_F),SAT_EP2=SAT_E2/(1-SAT_E2),SAT_K0=.9996;
const SAT_GEO={
  beijing:{lon:116.3975,lat:39.9087,zone:50},
  wellington:{lon:174.7762,lat:-41.2865,zone:60},
  japan:typeof JAPAN_AEQ!=='undefined'?{lon:JAPAN_AEQ.lon0,lat:JAPAN_AEQ.lat0,aeqd:{lat0:JAPAN_AEQ.lat0,lon0:JAPAN_AEQ.lon0},box:[20.2,46.1,122.3,154.8]}:null, // 与管线同帧：中心即原点，E0/N0=0（站点裁掉日本索引时缺席）；box=坐标传送的范围闸 [latMin,latMax,lonMin,lonMax]（冲縄～北海道，47 県包全域）
  nz:typeof NZ_AEQ!=='undefined'?{lon:NZ_AEQ.lon0,lat:NZ_AEQ.lat0,aeqd:{lat0:NZ_AEQ.lat0,lon0:NZ_AEQ.lon0},box:[-48.2,-33.9,165.8,179.2]}:null // 北岛+南岛+斯图尔特岛
};
function satUtmFwd(zone,lon,lat){
  const p=lat*Math.PI/180,l=(lon-(zone*6-183))*Math.PI/180;
  const N=SAT_A/Math.sqrt(1-SAT_E2*Math.sin(p)**2),T=Math.tan(p)**2,C=SAT_EP2*Math.cos(p)**2,cA=l*Math.cos(p);
  const M=SAT_A*((1-SAT_E2/4-3*SAT_E2*SAT_E2/64-5*SAT_E2**3/256)*p-(3*SAT_E2/8+3*SAT_E2*SAT_E2/32+45*SAT_E2**3/1024)*Math.sin(2*p)+(15*SAT_E2*SAT_E2/256+45*SAT_E2**3/1024)*Math.sin(4*p)-(35*SAT_E2**3/3072)*Math.sin(6*p));
  const E=SAT_K0*N*(cA+(1-T+C)*cA**3/6+(5-18*T+T*T+72*C-58*SAT_EP2)*cA**5/120)+500000;
  let Ns=SAT_K0*(M+N*Math.tan(p)*(cA*cA/2+(5-T+9*C+4*C*C)*cA**4/24+(61-58*T+T*T+600*C-330*SAT_EP2)*cA**6/720));
  if(lat<0)Ns+=1e7;
  return[E,Ns];
}
// 全日本干线/県包用球面方位等距投影（管线 aeqd lat0=36.5 lon0=137.5 R=6378137），闭式正逆算与 pyproj 精确同帧
function satAeqdFwd(lat0,lon0,lon,lat){
  const D=Math.PI/180,p0=lat0*D,l0=lon0*D,p=lat*D,l=(lon-lon0)*D;
  const sinp0=Math.sin(p0),cosp0=Math.cos(p0),sinp=Math.sin(p),cosp=Math.cos(p);
  const cosc=sinp0*sinp+cosp0*cosp*Math.cos(l);
  let c=Math.acos(Math.max(-1,Math.min(1,cosc)));
  if(c<1e-9)return[0,0];
  const sc=Math.sin(c),d=c*6378137;
  const az=Math.atan2(cosp*Math.sin(l),cosp0*sinp-sinp0*cosp*Math.cos(l)); // 自中心顺时针方位
  return[d*Math.sin(az),d*Math.cos(az)]; // (E, N)
}
function satAeqdInv(lat0,lon0,E,N){
  const d=Math.hypot(E,N);
  if(d<1e-9)return[lon0,lat0];
  const c=d/6378137,sa=Math.sin(c),ca=Math.cos(c);
  const sinA=E/d,cosA=N/d,p0=lat0*Math.PI/180,l0=lon0*Math.PI/180,sinp0=Math.sin(p0),cosp0=Math.cos(p0);
  const p=Math.asin(Math.max(-1,Math.min(1,sinp0*ca+cosp0*sa*cosA)));
  const lon=l0+Math.atan2(sinA*sa*cosp0,ca-sinp0*Math.sin(p));
  return[lon/(Math.PI/180),p/(Math.PI/180)];
}
function satUtmInv(zone,E,N,south){
  const e1=(1-Math.sqrt(1-SAT_E2))/(1+Math.sqrt(1-SAT_E2)),M=(N-(south?1e7:0))/SAT_K0;
  const mu=M/(SAT_A*(1-SAT_E2/4-3*SAT_E2*SAT_E2/64-5*SAT_E2**3/256));
  const p1=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1*e1/16-55*e1**4/32)*Math.sin(4*mu)+(151*e1**3/96)*Math.sin(6*mu)+(1097*e1**4/512)*Math.sin(8*mu);
  const N1=SAT_A/Math.sqrt(1-SAT_E2*Math.sin(p1)**2),T1=Math.tan(p1)**2,C1=SAT_EP2*Math.cos(p1)**2,R1=SAT_A*(1-SAT_E2)/Math.pow(1-SAT_E2*Math.sin(p1)**2,1.5);
  const D=(E-500000)/(N1*SAT_K0);
  const p=p1-(N1*Math.tan(p1)/R1)*(D*D/2-(5+3*T1+10*C1-4*C1*C1-9*SAT_EP2)*D**4/24+(61+90*T1+298*C1+45*T1*T1-252*SAT_EP2-3*C1**3)*D**6/720);
  const l=(D-(1+2*T1+C1)*D**3/6+(5-2*C1+28*T1-3*C1*C1+8*SAT_EP2+24*T1*T1)*D**5/120)/Math.cos(p1);
  return[l/(Math.PI/180)+(zone*6-183),p/(Math.PI/180)];
}
// —— 坐标传送输入解析与换算（页脚工具行）：吃左上角地理读数（520）的两种格式 ——
// 与 HUD 读数/卫星底图同一组闭式正逆算、同一世界帧：UTM 城市（北京/惠灵顿）世界原点=城市中心
// （调用方传正算偏移 E0/N0），全国世界（日本/新西兰）aeqd 中心即原点。两个裸数默认按「纬度, 经度」
// （Google Maps 复制格式）；带 x/z 前缀（HUD 整块复制第二行）、数值超出地理域、或当前世界没有
// 地理参考（拉力/环道 HUD 只报世界坐标）时按世界坐标。harness/bigmap-coords.js 按标记提取本段。
function coordQueryParse(text,geo){
  let s=(text||'').replace(/，/g,',').replace(/：/g,':').replace(/−/g,'-').replace(/°/g,'').trim();
  if(!s)return null;
  // 立交与隧道的平面坐标可能相同。HUD 的 Y 只用于选层，车仍落到实际路面上。
  const height=s.match(/(?:海拔|\belev|\by)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\s*(?:m|米)?/i);
  if(height)s=s.replace(height[0],' ');
  if(/海拔|\belev\b|\by\b/i.test(s))return null;
  const y=height?Number(height[1]):null;
  if(y!=null&&(!Number.isFinite(y)||Math.abs(y)>10000))return null;
  let m=s.match(/x\s*[:=]?\s*(-?\d+(?:\.\d+)?)\D+?z\s*[:=]?\s*(-?\d+(?:\.\d+)?)/i);
  let coordinates;
  if(m)coordinates={world:true,x:+m[1],z:+m[2]};
  else{
    if(/\b[xz]\b/i.test(s))return null;
    m=s.match(/(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)/);
    if(!m)return null;
    const a=+m[1],b=+m[2];
    coordinates=geo&&Math.abs(a)<=90&&Math.abs(b)<=180?{lat:a,lon:b}:{world:true,x:a,z:b};
  }
  if(y!=null)coordinates.y=y;
  return coordinates;
}
function coordXZToLatLon(g,x,z,e0=0,n0=0){ // 世界坐标→经纬度（范围检查与确认框标题用）；z 南正 → N=N0−z
  return g.aeqd?satAeqdInv(g.aeqd.lat0,g.aeqd.lon0,x,n0-z):satUtmInv(g.zone,e0+x,n0-z,g.lat<0);
}
function coordLatLonToWorld(g,lon,lat,e0=0,n0=0){ // 经纬度→世界坐标（x=E−E0，z=N0−N 南正）
  const[E,N]=g.aeqd?satAeqdFwd(g.aeqd.lat0,g.aeqd.lon0,lon,lat):satUtmFwd(g.zone,lon,lat);
  return{x:E-e0,z:n0-N};
}
function coordOutOfBox(g,lat,lon){return!!g.box&&(lat<g.box[0]||lat>g.box[1]||lon<g.box[2]||lon>g.box[3])}
let sat={on:false,cache:new Map(),geoFor:null,geo:null,E0:0,N0:0};
try{sat.on=localStorage.getItem('dev-sat')==='1'}catch(e){}
function buildBigMap(){
  if(bigMap)return bigMap;
  const wrap=$('bigmap'),cv=$('bigmap-cv'),x=cv.getContext('2d');
  const W=cv.width,H=cv.height,pad=60;
  const base=document.createElement('canvas');
  base.width=W;base.height=H;
  const bx=base.getContext('2d');
  let baseKey='',contours=[],labels=[];
  let dirty=true,drawnTrack=null,drawnRoute=null,drawnVersion=null,beaconAt=0;
  const invalidate=()=>{dirty=true};
  let preview=null,regions=[];
  const regionMenu=$('bigmap-region');
  window.addEventListener('resize',invalidate);
  // 视图状态在每次 open() 按当前 track 重算（511 只建一次，换赛段不换对象——样点一律现读全局 track）
  let minX=0,maxX=1,minZ=0,maxZ=1,fitS=1,zoom=1,offx=0,offy=0;
  const maxZoom=()=>game.track.nation?W/((game.track.park?220:1000)*fitS):game.track.cityMap?140:7;
  const fitView=()=>{
    minX=1e9;maxX=-1e9;minZ=1e9;maxZ=-1e9;
    const S=game.track.samples,n=game.track.count;
    if(game.track.cityMap)[minX,minZ,maxX,maxZ]=cityApi.bounds;
    else for(let i=0;i<=n;i++){const p=S[i].p;if(p.x<minX)minX=p.x;if(p.x>maxX)maxX=p.x;if(p.z<minZ)minZ=p.z;if(p.z>maxZ)maxZ=p.z}
    fitS=Math.min((W-2*pad)/(maxX-minX),(H-2*pad)/(maxZ-minZ));
    contours=[]; // 假东京的地形等高线随旧世界退役；城市地图直接画路网底图
    baseKey='';
  };
  // 打开大地图时，漫游/城市以玩家为中心、约 5 km 视幅——整城适配一格 90+ m/px
  // （惠灵顿 bounds 57km 跨），路和地标糊成轮廓，规划不了「附近去哪」；赛段图本身小，整图适配即最佳默认
  const homeView=()=>{
    invalidate();
    if(!game.track.roam){zoom=1;offx=offy=0;return}
    const viewWidth=game.track.nation?W:W-2*pad;
    zoom=clamp(viewWidth/(MAP_HOME_WIDTH*fitS),.6,maxZoom());
    offx=-(game.car.position.x-(minX+maxX)/2)*fitS*zoom;
    offy=-(game.car.position.z-(minZ+maxZ)/2)*fitS*zoom;
    clampView();
  };
  const w2c=p=>({x:W*.5+((p.x-(minX+maxX)/2)*fitS*zoom)+offx,y:H*.5+((p.z-(minZ+maxZ)/2)*fitS*zoom)+offy});
  const c2w=(px,py)=>({x:(minX+maxX)/2+(px-W*.5-offx)/(fitS*zoom),z:(minZ+maxZ)/2+(py-H*.5-offy)/(fitS*zoom)});
  const clampView=()=>{
    invalidate();
    const mx=game.track.cityMap?Math.max(W*.62,(maxX-minX)*fitS*zoom*.5):W*.62;
    const my=game.track.cityMap?Math.max(H*.62,(maxZ-minZ)*fitS*zoom*.5):H*.62;
    offx=clamp(offx,-mx,mx);offy=clamp(offy,-my,my);
  };
  const lineWidth=base=>base*Math.sqrt(clamp(zoom,.6,3));
  const cityOverview=()=>game.track.nation==='nz'&&W/(fitS*zoom)>=65000;
  const poiShown=poi=>!game.track.cityMap||(poi.district?zoom<12:zoom>=3||Math.hypot(poi.x,poi.z)>16000);
  const drawBase=()=>{
    const S=game.track.samples,n=game.track.count;
    if(sat.on&&game.track.cityMap)bx.clearRect(0,0,W,H); // 影像模式清空底图画布（背景与瓦片画在主画布、路网之下）
    else{bx.fillStyle=MAP_BACKGROUND;bx.fillRect(0,0,W,H)}
    bx.lineJoin='round';bx.lineCap='round';
    labels=[];
    const stroke=(path,color,w,dash=[])=>{
      bx.strokeStyle=color;bx.lineWidth=w;bx.setLineDash(dash);bx.stroke(path);bx.setLineDash([]);
    };
    const line=(path,a,b)=>{
      const p=w2c(a),q=w2c(b);path.moveTo(p.x,p.y);path.lineTo(q.x,q.y);
    };
    function roadPath(first,last,close=false){
      const path=new Path2D();
      let pen=false;
      for(let i=first;i<=last;i++){
        if(game.track.roam&&S[i].gap){pen=false;continue}
        const p=w2c(S[i].p);
        if(pen)path.lineTo(p.x,p.y);
        else path.moveTo(p.x,p.y);
        pen=true;
      }
      if(close&&pen&&!S[first].gap){const p=w2c(S[first].p);path.lineTo(p.x,p.y)}
      return path;
    }
    if(!game.track.roam){stroke(roadPath(0,n,game.track.loop),'#d8d2c0',lineWidth(3));return}
    if(game.track.cityMap){
      if(zoom<4)cityMapBoundary(bx,w2c);
      const wide=W/(fitS*zoom)>=180000;
      // Split Japanese trunk packs are too large to decode nationwide at once.
      if(preview&&(!wide||game.track.nation==='nz'))preview.draw(bx,c2w(0,0),c2w(W,H),fitS*zoom);
      if(!preview||!wide||game.track.nation!=='nz')paintCityMapRoads(bx,w2c,W,H,fitS*zoom,lineWidth(1));
      else if(nav.ride)paintMakaraMap(bx,w2c,W,H,fitS*zoom);
    }else{
      const relief=new Path2D();
      for(const [a,b] of contours)line(relief,a,b);
      stroke(relief,'#43564e',.8);
      // —— SKPV 着色层：面要素按调色板低透明度铺底（农田/森林/水面…，evenodd 挖内环），
      // 画在湖泊水彩与路网之下；数据=驻留 skin 包已解码块 ∩ 当前视图框 ——
      const skinNW=game.track.nation&&NATIONS[game.track.nation];
      const skinPacks=skinNW&&skinNW.skins?[...skinNW.skins.values()].filter(p=>p&&p._blocks&&p._blocks.size):[];
      if(skinPacks.length){
        const tl=c2w(0,0),br=c2w(W,H);
        const vx0=Math.min(tl.x,br.x),vx1=Math.max(tl.x,br.x),vz0=Math.min(tl.z,br.z),vz1=Math.max(tl.z,br.z);
        const stationPts=[];
        for(const p of skinPacks){
          const t=p._info.table;
          for(const [i,blk] of p._blocks){
            const b=t[i].b;
            if(b[2]<vx0||b[0]>vx1||b[3]<vz0||b[1]>vz1)continue;
            for(const f of blk.faces){
              const pal=p.palette[f[0]];if(!pal)continue;
              bx.beginPath();
              for(const ring of f.slice(1)){
                for(let k=0;k<ring.length;k+=2){
                  const pt=w2c({x:ring[k],z:ring[k+1]});
                  if(k===0)bx.moveTo(pt.x,pt.y);else bx.lineTo(pt.x,pt.y);
                }
                bx.closePath();
              }
              bx.globalAlpha=pal.k==='water'?.55:.38;
              bx.fillStyle=pal.c;
              bx.fill('evenodd');
              bx.globalAlpha=1;
            }
          }
          for(const [name,sx,sz] of (p.stations||[]))
            if(sx>=vx0&&sx<=vx1&&sz>=vz0&&sz<=vz1)stationPts.push([name,sx,sz]);
        }
        for(const [name,sx,sz] of stationPts){
          const pt=w2c({x:sx,z:sz});
          bx.fillStyle='#f0d24a';bx.beginPath();bx.arc(pt.x,pt.y,3.2,0,Math.PI*2);bx.fill();
          bx.strokeStyle='#121e23';bx.lineWidth=1;bx.stroke();
          if(zoom>=2.5){bx.font='600 10px sans-serif';bx.textAlign='left';bx.textBaseline='alphabetic';
            bx.fillStyle='#f0d24a';bx.fillText(name,pt.x+5,pt.y-4)}
        }
      }
      paintRoamWater(bx,w2c,fitS*zoom);
      for(const rd of ROAM_ROADS.filter(rd=>rd.scn.rail)){
        stroke(roadPath(rd._start,rd._end),'#809098',lineWidth(1.1),[5,5]);
      }
      const roads=ROAM_ROADS.filter(rd=>!rd.scn.rail).sort((a,b)=>Number(!!a.elev)-Number(!!b.elev)||a.w-b.w);
      for(const rd of roads){
        const path=roadPath(rd._start,rd._end,rd.loop),cls=roadClassAt(S[rd._start]);
        const w=lineWidth(rd.elev?3.7:rd.w>=9?2.8:1.75);
        const color=rd.elev?'#c9d9df':rd.id==='bayshore'?'#dacaaa':cls.c;
        stroke(path,'#121e23',w+1.6);
        stroke(path,color,w);
      }
    }
    for(const r of game.track.cityMap?[]:ROAM.regions){
      const p=w2c(r);
      bx.font='600 13px sans-serif';bx.textAlign='center';bx.textBaseline='middle';
      bx.fillStyle='#9eb0ab';
      if(p.x>55&&p.x<W-55&&p.y>16&&p.y<H-24)bx.fillText(trName(r.n),p.x,p.y);
    }
    if(cityOverview()){
      bx.font='bold 17px sans-serif';bx.textAlign='left';bx.textBaseline='middle';
      for(const region of regions){
        const [x,z]=region.start,p=w2c({x,z});
        if(p.x<0||p.x>W||p.y<0||p.y>H)continue;
        mapDiamond(bx,p.x,p.y,6,MAP_COLOR.target);
        const name=trName(region.capital||region.name),width=bx.measureText(name).width+14,height=26;
        for(const left of [p.x+15,p.x-width-15]){
          const top=clamp(p.y-height/2,4,H-height-30);
          if(left<4||left+width>W-4||labels.some(l=>left<l.x+l.width+3&&left+width+3>l.x&&top<l.y+height+3&&top+height+3>l.y))continue;
          bx.fillStyle='#102029';bx.fillRect(left,top,width,height);
          bx.fillStyle='#ffda91';bx.fillText(name,left+7,top+height/2);
          labels.push({region,x:left,y:top,width,height});
          break;
        }
      }
      return;
    }
    const selected=nav.active?nav.poi:-1;
    const visible=ROAM.pois.map((poi,i)=>({poi,i,p:w2c(poi)}))
      .filter(({p,poi})=>poiShown(poi)&&p.x>12&&p.x<W-12&&p.y>12&&p.y<H-30)
      .sort((a,b)=>Number(b.i===selected)-Number(a.i===selected)||Number(!!b.poi.circuit)-Number(!!a.poi.circuit));
    for(const {p,poi,i} of visible)mapDiamond(bx,p.x,p.y,i===selected||poi.circuit?5:3.5,i===selected||poi.circuit?MAP_COLOR.target:MAP_COLOR.poi);
    bx.font='600 11px sans-serif';bx.textAlign='left';bx.textBaseline='middle';
    for(const {p,poi,i} of visible){
      const name=poi.circuit?t('bigmap.poi.circuit',{n:trName(poi.n)}):trName(poi.n);
      const width=bx.measureText(name).width+12,height=18;
      const candidates=[[p.x+8,p.y-9],[p.x-width-8,p.y-9],[p.x-width/2,p.y-27],[p.x-width/2,p.y+9]];
      for(const [x,y] of candidates){
        if(x<9||x+width>W-9||y<9||y+height>H-25)continue;
        if(labels.some(l=>x<l.x+l.width+4&&x+width+4>l.x&&y<l.y+height+4&&y+height+4>l.y))continue;
        if(visible.some(v=>v.i!==i&&v.p.x>x-4&&v.p.x<x+width+4&&v.p.y>y-4&&v.p.y<y+height+4))continue;
        bx.fillStyle='#15242c';bx.fillRect(x,y,width,height);
        bx.fillStyle=i===selected||poi.circuit?MAP_COLOR.target:'#e0ebee';bx.fillText(name,x+6,y+height/2);
        labels.push({i,x,y,width,height});
        break;
      }
    }
  };
  // —— 卫星瓦片层：按视口选 Web Mercator 级数；未就绪/该级缺图的瓦片取祖先瓦片对应分块兜底 ——
  const satEnsure=(z,tx,ty)=>{
    const key=z+'/'+tx+'/'+ty;let e=sat.cache.get(key);
    if(e)return e;
    e={img:new Image(),ok:false};
    e.img.crossOrigin='anonymous'; // Esri 瓦片带 ACAO:*，保持画布不被污染（可导出/读像素做比对）
    e.img.onload=()=>{e.ok=true;if(sat.on)invalidate()};
    e.img.src=`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`;
    sat.cache.set(key,e);
    if(sat.cache.size>600){let n=0;for(const k of sat.cache.keys()){sat.cache.delete(k);if(++n>200)break}}
    return e;
  };
  const satFwd=(geo,lon,lat)=>geo.aeqd?satAeqdFwd(geo.aeqd.lat0,geo.aeqd.lon0,lon,lat):satUtmFwd(geo.zone,lon,lat);
  const satInv=(geo,E,N)=>geo.aeqd?satAeqdInv(geo.aeqd.lat0,geo.aeqd.lon0,E,N):satUtmInv(geo.zone,E,N,geo.lat<0);
  const satTileAt=(geo,z,tx,ty)=>{ // 瓦片角点经纬度 → 城市投影 → 游戏坐标（x 东正 z 南正）
    const n=1<<z,lon=(tx/n)*360-180,lat=180/Math.PI*Math.atan(Math.sinh(Math.PI*(1-2*ty/n)));
    const[E,N]=satFwd(geo,lon,lat);
    return{x:E-sat.E0,z:sat.N0-N};
  };
  const satDraw=()=>{
    if(!sat.on||!game.track.cityMap||!cityApi)return;
    if(sat.geoFor!==cityApi.id){
      const g=SAT_GEO[cityApi.id];if(!g||!g.aeqd&&!g.zone)return;
      sat.geoFor=cityApi.id;sat.geo=g;
      const[E0,N0]=satFwd(g,g.lon,g.lat);sat.E0=E0;sat.N0=N0;
    }
    const geo=sat.geo,scale=fitS*zoom;
    const z=clamp(Math.round(Math.log2(156543.03392*Math.cos(geo.lat*Math.PI/180)*scale)),8,18);
    let lo0=999,lo1=-999,la0=999,la1=-999;
    for(const[px,py]of[[0,0],[W,0],[0,H],[W,H]]){
      const w=c2w(px,py),[lo,la]=satInv(geo,sat.E0+w.x,sat.N0-w.z);
      if(lo<lo0)lo0=lo;if(lo>lo1)lo1=lo;if(la<la0)la0=la;if(la>la1)la1=la;
    }
    const n=1<<z,tyOf=la=>clamp(Math.floor((.5-Math.log((1+Math.sin(la*Math.PI/180))/(1-Math.sin(la*Math.PI/180)))/(4*Math.PI))*n),0,n-1);
    const tx0=clamp(Math.floor((lo0+180)/360*n),0,n-1),tx1=clamp(Math.floor((lo1+180)/360*n),0,n-1);
    const ty0=tyOf(la1),ty1=tyOf(la0); // 北端纬度大 → ty 小
    if((tx1-tx0+1)*(ty1-ty0+1)>48)return;
    for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++){
      let img=null,sx=0,sy=0,ss=256;
      const e=satEnsure(z,tx,ty);
      if(e.ok)img=e.img;
      else for(let k=1;k<=3&&z-k>=8;k++){ // 该级缺图/未就绪 → 祖先瓦片对应分块
        const p=satEnsure(z-k,tx>>k,ty>>k);
        if(p.ok){img=p.img;const m=1<<k;ss=256/m;sx=(tx&(m-1))*ss;sy=(ty&(m-1))*ss;break}
      }
      if(!img)continue;
      const p0=w2c(satTileAt(geo,z,tx,ty)),p1=w2c(satTileAt(geo,z,tx+1,ty)),p3=w2c(satTileAt(geo,z,tx,ty+1));
      x.save();
      x.transform((p1.x-p0.x)/256,(p1.y-p0.y)/256,(p3.x-p0.x)/256,(p3.y-p0.y)/256,p0.x,p0.y);
      x.drawImage(img,sx,sy,ss,ss,0,0,256,256);
      x.restore();
    }
  };
  let projectedRoute=null;
  const draw=()=>{
    const S=game.track.samples,n=game.track.count;
    x.clearRect(0,0,W,H);
    x.fillStyle='#202e34';x.fillRect(0,0,W,H); // 背景垫层：影像模式下路网底图是透明背景，瓦片画在其上、路网之下
    const key=[zoom,offx,offy,game.track.mapVersion,nav.active?nav.poi:-1,sat.on].join('/');
    if(key!==baseKey){
      drawBase();
      const scale=fitS*zoom;
      if(game.track.nation==='nz'&&W/scale<=30000){
        const center=c2w(W/2,H/2);
        bx.save();
        bx.setTransform(scale,0,0,scale,W/2-center.x*scale,H/2-center.z*scale);
        const visible=drawNzWorks(bx,center.x,center.z,Math.max(W,H)/2/scale,scale,4);
        bx.restore();
        if(visible){
          bx.save();
          const caption=t('bigmap.works')+' · OSM '+NZ_WORKS_DATE;
          bx.font='bold 17px sans-serif';bx.textAlign='left';bx.textBaseline='middle';
          bx.fillStyle='rgba(13,29,38,.92)';bx.fillRect(14,14,bx.measureText(caption).width+74,36);
          bx.strokeStyle='#ff993e';bx.lineWidth=4;bx.setLineDash([8,4]);
          bx.beginPath();bx.moveTo(25,32);bx.lineTo(62,32);bx.stroke();
          bx.fillStyle='#ffcc83';bx.fillText(caption,74,33);bx.restore();
        }
      }
      baseKey=key;
    }
    satDraw();
    x.drawImage(base,0,0);
    // 导航路线，目的地标记在玩家箭头上方绘制。
    if(nav&&nav.active&&nav.route){
      x.lineJoin='bevel';x.lineCap='round';
      const points=nav.mapPoints;
      if(projectedRoute?.points!==points||projectedRoute.key!==key){
        const path=new Path2D();
        let prev;
        for(let k=0;k<points.length;k++){
          const m=w2c(points[k]);
          if(!prev)path.moveTo(m.x,m.y);
          else if(k<points.length-1&&Math.abs(m.x-prev.x)+Math.abs(m.y-prev.y)<.35)continue;
          else path.lineTo(m.x,m.y);
          prev=m;
        }
        projectedRoute={points,key,path};
      }
      const pth=projectedRoute.path;
      x.strokeStyle=MAP_COLOR.roadEdge;x.lineWidth=lineWidth(7);x.stroke(pth);
      x.strokeStyle=MAP_COLOR.target;x.lineWidth=lineWidth(4.4);x.stroke(pth);
    }else projectedRoute=null;
    // 检查点 / 起点（非漫游）
    if(!game.track.roam){
      game.track.checkpoints.forEach((cp,i)=>{if(i===0)return;const m=w2c(S[Math.min(cp.index,n)].p);mapDiamond(x,m.x,m.y,i===6?7:5,i<game.race.nextCp?MAP_COLOR.passed:MAP_COLOR.target)});
      const sm=w2c(S[0].p);for(let gx=0;gx<2;gx++)for(let gy=0;gy<2;gy++){x.fillStyle=(gx+gy)%2?'#14161a':'#f2efe6';x.fillRect(sm.x-4+gx*4,sm.y-4+gy*4,4,4)}
      if(game.ghost&&game.ghost.root.visible){const m=w2c(game.ghost.root.position);mapDiamond(x,m.x,m.y,6,MAP_COLOR.ghost)}
    }
    // 本车：朝向箭头 + 视野扇。本图北朝上（画布 x=世界 x 东、y=世界 z 南），yaw=atan2(朝向x,朝向z)：
    // 0=朝南、+90°=朝东，北朝上图真值方向角（顺时针自东）=90°−yaw；素朝上形状经 rotate(θ) 落在
    // 270°+θ → rotate(π−yaw) 恰得真值。写成 yaw+π 会东西镜像（仅朝正南/正北碰巧重合）。
    // 此结论经三重实测钉死，勿凭直觉再改：①纯画布 rotate(90°) 素朝上三角指右（正角顺时针）；
    // ②把车挪出路网后对琥珀箭头做像素包络扫描；③与驾驶小地图罗盘 DOM 方位角互证（见 510）。
    // 注意小地图是「车头朝上」模式（箭头恒指上、罗盘转），与大地图北朝上的箭头方向本就不同，对照看罗盘。
    const cm=w2c(game.car.position);
    if(game.track.cityMap&&zoom<8){ // 全城视图一格几百米、箭头才十几像素：先给一圈外扩渐隐的信标，一眼锁定自己在哪
      const ph=(performance.now()%1400)/1400,r=11+17*ph;
      x.strokeStyle=`rgba(246,201,118,${.8*(1-ph)})`;x.lineWidth=2;
      x.beginPath();x.arc(cm.x,cm.y,r,0,2*Math.PI);x.stroke();
    }
    paintMapPlayer(x,cm.x,cm.y);
    if(nav.active&&nav.route){
      const d=w2c(nav.mapPoints.at(-1));
      drawMapPin(d,nav.poi<0?nav.goal?trName(nav.goal.n):null:null);
    }
    if(selection){
      const point=w2c(selection.point);
      const visible=drawMapPin(point);
      tpEl.classList.toggle('hidden',!visible);
      if(visible)positionSelection(point);
    }
    // 比例尺
    const scale=fitS*zoom,target=100/scale,decade=10**Math.floor(Math.log10(target));
    const barM=[5,2,1].map(n=>n*decade).find(n=>n<=target),barPx=barM*scale;
    x.strokeStyle='rgba(240,246,248,.85)';x.lineWidth=2;
    x.beginPath();x.moveTo(20,H-22);x.lineTo(20+barPx,H-22);x.moveTo(20,H-27);x.lineTo(20,H-17);x.moveTo(20+barPx,H-27);x.lineTo(20+barPx,H-17);x.stroke();
    x.fillStyle='rgba(240,246,248,.9)';x.font='700 11px ui-monospace,monospace';x.textAlign='left';x.textBaseline='alphabetic';
    x.fillText(barM>=1000?barM/1000+' km':barM+' m',24,H-29);
    if(game.track.nation){
      const viewKm=W/(1000*scale);
      x.textAlign='right';
      x.fillText(t('bigmap.scale.width',{n:viewKm.toFixed(viewKm<10?1:0)}),W-24,H-29);
    }
  };
  // —— 交互：拖动 / 滚轮缩放 / 双指捏合 / 单击选地标 ——
  // offsetX/Y 是 CSS 像素，画布内部坐标是 W×H：先换算（CSS 尺寸 ≠ 属性尺寸）
  const evPt=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*(W/r.width),y:(e.clientY-r.top)*(H/r.height)}};
  let drag=null;
  const pinch=new Map();
  const dragThreshold=6;
  const cancelGesture=()=>{
    const pointers=[...pinch.keys()];
    pinch.clear();drag=null;cv.classList.remove('is-dragging');
    for(const id of pointers){
      if(cv.hasPointerCapture(id))cv.releasePointerCapture(id);
    }
  };
  const hitPoi=(px,py)=>{
    const label=labels.find(l=>px>=l.x&&px<=l.x+l.width&&py>=l.y&&py<=l.y+l.height);
    if(label)return label.i;
    let best=-1,bd=18*18;
    ROAM&&ROAM.pois.forEach((p,i)=>{if(!poiShown(p))return;const m=w2c(p),d=(m.x-px)**2+(m.y-py)**2;if(d<bd){bd=d;best=i}}); // 拉力/赛道图没有 ROAM（120 置 null）——此前点击直接 TypeError，非城市图的「点赛道传送」从未生效过
    return best;
  };
  // —— 点赛道传送/导航：单击落在路网上 → 悬一枚确认框在点击处（防误触），问传送还是导航 ——
  const tpEl=$('bigmap-tp'),tpTitle=tpEl.querySelector('.tp-t'),tpSub=$('bigmap-tp-sub'),tpNav=$('bigmap-tp-nav');
  let selection=null;
  const pickSamples=[];
  function pickMakara(hit,label){
    const {x,y,z,trail}=hit;
    const types=[...new Set((trail.features||[]).map(f=>f.kind))];
    const sub=[trail.grade?'G'+trail.grade:null,t('mtb.'+trail.dir),
      trail.priority==='down'?t('mtb.priority'):null,t('mtb.section',{n:Math.round(trail.length)}),
      trail.review?t(trail.id==='985.0'?'mtb.peakEstimate':'mtb.reviewed'):types.length?t('mtb.simulated')+' · '+types.map(k=>t('mtb.'+k)).join(' / '):null,
      trail.provisional||trail.inferred?t('mtb.draft'):trail.pendingName?t('mtb.pending'):null].filter(Boolean).join(' · ');
    const point={x,y,z};
    return {point,target:point,label:label||hit.name+(trail.part?' '+trail.part:''),sub,trail:trail.id};
  }
  const pickRoad=point=>{
    // Compare distances to the road lines, since samples on adjacent parallel
    // roads can be spaced differently. Cap the tolerance when zoomed far out.
    const radius=clamp(12/(fitS*zoom),8,100);
    let best=null,distance=radius,centerDistance=Infinity;
    for(const i of samplesNear(point.x,point.z,radius+32,pickSamples)){
      const sample=game.track.samples[i];
      if(ROAM_ROADS[sample.road]?.scn?.rail)continue;
      roadFoot(i,point.x,point.z);
      const d=Math.hypot(sample.p.x-point.x,sample.p.z-point.z);
      if(footD>distance||footD===distance&&d>=centerDistance)continue;
      distance=footD;centerDistance=d;
      best={point:{x:footX,z:footZ},target:sample.p,index:i,label:navRoadLabel(i)};
    }
    const trail=fitS*zoom>=.045&&game.track.park?.nearest(point.x,point.z,Math.min(distance,Math.max(3,Math.min(32,10/(fitS*zoom)))));
    if(trail&&(!best||trail.distance<distance))return pickMakara(trail);
    return best;
  };
  const drawMapPin=(p,label)=>{
    if(p.x<0||p.x>W||p.y<0||p.y>H)return false;
    if(label){
      x.font='700 15px sans-serif';x.textAlign='left';x.textBaseline='middle';
      const width=Math.min(x.measureText(label).width,W*.5-32)+12;
      const left=p.x+12+width<=W-8?Math.max(8,p.x+12):p.x-12-width;
      const top=clamp(p.y-12,8,H-32);
      x.fillStyle='#172832';x.fillRect(left,top,width,24);
      x.fillStyle=MAP_COLOR.target;x.fillText(label,left+6,top+12,width-12);
    }
    x.beginPath();x.arc(p.x,p.y,6,0,2*Math.PI);
    x.fillStyle=MAP_COLOR.target;x.fill();
    x.strokeStyle=MAP_COLOR.roadEdge;x.lineWidth=2.5;x.stroke();
    return true;
  };
  const stage=$('bigmap-stage');
  if(typeof ResizeObserver!=='undefined'){
    const resize=new ResizeObserver(invalidate);
    for(const el of [cv,stage,tpEl])resize.observe(el);
  }
  const positionSelection=p=>{
    const r=cv.getBoundingClientRect(),bounds=stage.getBoundingClientRect();
    const width=tpEl.offsetWidth,height=tpEl.offsetHeight;
    const cx=r.left+p.x/W*r.width,cy=r.top+p.y/H*r.height;
    const above=cy-height-14;
    const y=above>=bounds.top+4?above:cy+14;
    tpEl.style.left=clamp(cx-width/2,bounds.left+4,bounds.right-width-4)+'px';
    tpEl.style.top=clamp(y,bounds.top+4,bounds.bottom-height-4)+'px';
  };
  let request=0,previewProgress=null,transferProgress=null,padTransfer=false;
  const progress=$('bigmap-progress'),bar=$('bigmap-bar');
  function showProgress(){
    const state=transferProgress||previewProgress;
    progress.classList.toggle('hidden',!state);
    if(!state)return;
    const [label,done,total]=state;
    progress.querySelector('label').textContent=label+(total?' · '+done+'/'+total:'');
    if(done){bar.max=total;bar.value=done}
    else bar.removeAttribute('value');
  }
  function cancelTransfer(){
    request++;
    transferProgress=null;
    showProgress();
  }
  let tpOpener=null;
  const tpHide=(restoreFocus=false)=>{
    tpEl.classList.add('hidden');selection=null;invalidate();
    const opener=tpOpener;tpOpener=null;
    if(restoreFocus&&opener?.isConnected)opener.focus({preventScroll:true});
  };
  const tpRide=$('bigmap-tp-mtb');
  const tpShow=pick=>{
    cancelTransfer();
    if(tpEl.classList.contains('hidden'))tpOpener=document.activeElement;
    const park=game.track.park&&ROAM?.pois[pick.poiIndex]?.model==='makarapeak';
    selection={...pick,park,track:game.track};
    const onBike=game.car.spec?.bicycle;
    if(tpRide){
      tpRide.classList.toggle('hidden',!game.race.canTeleport()||!(park||pick.trail&&!onBike));
      tpRide.textContent=t(onBike?'mtb.start':'mtb.ride');
    }
    invalidate();
    tpTitle.textContent=pick.label?trName(pick.label):(game.track.roam?t('bigmap.tp.noRoad'):t('bigmap.tp.trackSpot'));
    tpSub.textContent=park?t('mtb.enter'):pick.sub||(game.track.roam?t('bigmap.tp.roamSub'):t('bigmap.tp.raceSub'));
    $('bigmap-tp-plan')?.classList.toggle('hidden',!(onBike&&pick.trail&&game.track.roam));
    tpNav.classList.toggle('hidden',!game.track.roam||!!pick.trail); // 导航只对漫游路网有意义；赛段里只问传送
    $('bigmap-tp-yes').classList.toggle('hidden',!game.race.canTeleport());
    tpEl.classList.remove('hidden');
    positionSelection(w2c(pick.point));
    $('bigmap-tp-no').focus({preventScroll:true});
  };
  $('bigmap-tp-yes').addEventListener('click',()=>transferTo(false));
  tpRide?.addEventListener('click',()=>transferTo(true));
  async function transferTo(ride){
    let pick=selection;
    if(ride&&pick?.park){
      const entry=game.track.park.entries[0];
      const hit=game.track.park.nearest(entry.x,entry.z,5,null,entry.trail);
      if(!hit)return coordFail(t('bigmap.err.stale'));
      pick={...pick,...pickMakara(hit)};
    }
    tpHide(true);
    if(!pick)return coordFail(t('bigmap.err.stale'));
    if(!game.race.canTeleport())return coordFail(t('bigmap.err.disabled'));
    const id=++request,round=game.race.round;
    const current=()=>request===id&&game.race.round===round&&game.race.state==='paused'&&game.race.canTeleport();
    if(!game.track.nation){
      if(pick.track!==game.track||!game.race.teleportTo(pick.index))coordFail(t('bigmap.err.stale'));
      return;
    }
    const {x,y,z}=pick.target||pick.point;
    if(nav.expanding||nav.ride)navClear();
    coordFail('');
    const onStep=(step,total)=>{
      if(!current())return;
      transferProgress=typeof step==='number'?[t('pause.packs')+(total?' ('+step+'/'+total+')':''),1,3]:
        [t('pause.'+step),step==='build'?2:3,3];
      showProgress();
    };
    padTransfer=game.input.usingPad;
    onStep(0);
    // Invalidate a hung transfer before reporting failure so a late pack
    // cannot move the car after the player retries.
    const timeout=setTimeout(()=>{
      if(request!==id)return;
      cancelTransfer();
      coordFail(t('bigmap.err.timeout'));
    },60000);
    try{
      if(pick.trail&&nav.active)navClear();
      // Change vehicle only after the destination window has loaded. A
      // failed or cancelled transfer leaves the current vehicle untouched.
      const ok=await nationTeleport(x,z,y,current,onStep,pick.trail?{trail:pick.trail,stayPaused:ride}:null);
      if(ok&&ride&&current()){
        if(!game.car.spec.bicycle)selectCar('mtb');
        if(demo.on)setDriveMode(true,false);
        game.race.resume();
        game.race.message(t(isTouch?'mtb.touchHelp':'mtb.help'),4);
      }
      if(request===id&&!ok)coordFail(t(current()?'bigmap.err.noRoad':'bigmap.err.stale'));
    }catch(error){if(request===id)coordFail(t('bigmap.err.teleport',{msg:error.message}))}
    finally{
      clearTimeout(timeout);
      if(request===id){transferProgress=null;showProgress()}
    }
  }
  $('bigmap-tp-plan')?.addEventListener('click',()=>{
    const {x,z}=game.car.position;
    if(!selection?.trail||!game.car.spec?.bicycle)return;
    const ride=game.track.park.planRide(x,z,game.car.refY,selection.trail);
    if(!ride){tpSub.textContent=t('mtb.unreachable');return}
    navClear();
    nav.ride=ride;baseKey='';
    tpHide();
    coordFail(t(ride.loop?'mtb.loop':'mtb.outbound')+' · '+(ride.length/1000).toFixed(2)+' km · ↑'+Math.round(ride.up)+' m · ↓'+Math.round(ride.down)+' m');
    syncNavCancel();invalidate();
  });
  tpNav.addEventListener('click',()=>{
    const pick=selection;
    tpHide();
    if(!pick||!game.track.roam||pick.trail)return;
    const {x,y,z}=pick.target||pick.point;
    navSetTarget(x,z,trName(pick.label),false,pick.poiIndex??-1,y,pick.track===game.track&&pick.index>=0?pick.index:-1,pick.region||null);
    syncNavCancel();
  });
  $('bigmap-tp-no').addEventListener('click',()=>tpHide(true));
  // —— 取消导航（点地标导航的撤销入口，此前只藏在导航/帮助面板里，开车时不可发现）：
  // 按钮在导航激活期间常驻画布下方；再点一次已选中的目的地地标同样取消（切换语义，同低音提示）
  const navBtn=document.createElement('button');
  navBtn.id='bigmap-nav-cancel';navBtn.className='btn hidden';navBtn.textContent=t('bigmap.nav.cancel');
  navBtn.title=t('bigmap.nav.cancelTip');
  navBtn.type='button';
  $('bigmap-sat').parentNode.insertBefore(navBtn,$('bigmap-sat')); // sat 在 #bigmap-stage 列内（暂停卡才是 #bigmap 的直接子节点），按 sat 的父节点插
  const navCancelMsg=()=>{game.audio.beep(420,.12);if(game.race)game.race.message(t('bigmap.nav.canceled'),1.4)};
  const syncNavCancel=()=>navBtn.classList.toggle('hidden',!(nav.active||nav.expanding||nav.ride)||!game.track.roam);
  navBtn.addEventListener('click',()=>{if(!nav.active&&!nav.expanding&&!nav.ride)return;navClear();baseKey='';coordFail('');invalidate();syncNavCancel();navCancelMsg()});
  // —— 搜索与坐标定位统一输入（工具行）：支持搜地标/城市/区域/赛道/车站/道路，也兼容 HUD 坐标粘贴 ——
  // 输入坐标时按坐标定位；输入文字时实时弹出候选列表，回车或点击在大地图居中并弹出导航/传送确认框。
  const coordBox=$('bigmap-coordinate'),coordInput=$('bigmap-coord');
  const coordGo=$('bigmap-go'),coordMsg=$('bigmap-status'),resultsEl=$('bigmap-results');
  let searchHits=[],searchSeq=0,searchTimer=0;
  const hideSearchResults=()=>{
    clearTimeout(searchTimer);
    searchSeq++;
    searchHits=[];
    if(!resultsEl)return;
    resultsEl.replaceChildren();
    resultsEl.classList.add('hidden');
  };
  const positionResults=()=>{
    if(!resultsEl||resultsEl.classList.contains('hidden'))return;
    const ir=coordInput.getBoundingClientRect(),sb=stage.getBoundingClientRect(),wb=wrap.getBoundingClientRect();
    const width=clamp(Math.max(ir.width,260),200,Math.min(380,sb.width-12));
    resultsEl.style.width=width+'px';
    const height=resultsEl.offsetHeight||180;
    const roomAbove=ir.top-sb.top-8;
    if(roomAbove>=Math.min(height,120)){
      const top=Math.max(sb.top+4,ir.top-height-4)-wb.top;
      const left=clamp(ir.left,sb.left+4,sb.right-width-4)-wb.left;
      resultsEl.style.left=left+'px';
      resultsEl.style.top=top+'px';
    }else{
      const leftSide=ir.left-width-8>=sb.left+4?ir.left-width-8:clamp(ir.left,sb.left+4,sb.right-width-4);
      const top=clamp(ir.top,sb.top+4,sb.bottom-height-4)-wb.top;
      resultsEl.style.left=(leftSide-wb.left)+'px';
      resultsEl.style.top=top+'px';
    }
  };
  const centerOn=(wx,wz,viewWidth=2000)=>{
    const minZoom=game.track.nation==='nz'?1:.6;
    zoom=clamp(Math.max(zoom,W/(viewWidth*fitS)),minZoom,maxZoom());
    offx=-(wx-(minX+maxX)/2)*fitS*zoom;
    offy=-(wz-(minZ+maxZ)/2)*fitS*zoom;
    clampView();
  };
  const previewPlaceInternal=(item,focusNav=false)=>{
    if(!item||!game.track?.roam)return;
    hideSearchResults();
    coordFail('');
    let px=item.x,pz=item.z,index=item.index??-1,label=item.label||'';
    if(index>=0&&game.track.samples[index]){
      const target=typeof navSearchRoadTarget==='function'?navSearchRoadTarget(index,label):-1;
      if(target>=0)index=target;
      const p=game.track.samples[index].p;
      px=p.x;pz=p.z;
      if(!label)label=navRoadLabel(index);
    }else if(!game.track.nation){
      const hit=game.track.nearest(px,pz,-1);
      if(hit&&Number.isFinite(hit.distance)){
        const p=hit.p||hit.sample?.p||game.track.samples[hit.index].p;
        px=p.x;pz=p.z;index=hit.index;
      }
    }
    centerOn(px,pz,item.zoomWidth||2200);
    const point={x:px,z:pz};
    const hit=item.trail&&game.track.park?.nearest(px,pz,5,null,item.trail);
    tpShow(hit?pickMakara(hit,label):{point,target:point,index,poiIndex:item.poiIndex??-1,region:item.region||null,label});
    coordInput.blur();
    if(focusNav)(hit?$('bigmap-tp-yes'):tpNav).focus({preventScroll:true});
  };
  const renderBigMapHits=(hits,searchTrack)=>{
    searchHits=hits;
    if(!resultsEl)return;
    if(!hits.length){
      resultsEl.replaceChildren();
      resultsEl.classList.add('hidden');
      return;
    }
    resultsEl.replaceChildren();
    for(const item of hits){
      const btn=document.createElement('button');
      const head=document.createElement('span'),name=document.createElement('strong'),badge=document.createElement('em'),meta=document.createElement('span');
      btn.type='button';btn.className='btn bigmap-res-item';btn.setAttribute('role','option');
      head.className='bigmap-res-head';
      name.textContent=trName(item.label);
      badge.className='bigmap-res-kind';badge.textContent=item.trail?'MTB':t('nav.kind.'+item.kind);
      meta.className='bigmap-res-meta';
      meta.textContent=[item.area?trName(item.area):'',fmtDist(Math.sqrt(item.distance2))].filter(Boolean).join(' · ');
      head.append(name,badge);btn.append(head,meta);
      btn.addEventListener('click',()=>{
        if(game.track!==searchTrack){renderBigMapSearch();return}
        previewPlaceInternal(item,true);
      });
      resultsEl.append(btn);
    }
    resultsEl.classList.remove('hidden');
    positionResults();
  };
  const findPlaces=raw=>{
    const {x,z}=game.car.position;
    const trails=game.track.park?.search(raw,x,z)||[];
    const places=typeof navSearchPlaces==='function'?navSearchPlaces(raw,10):[];
    if(!trails.length)return places;
    const park=places.find(item=>ROAM.pois[item.poiIndex]?.model==='makarapeak');
    return [...(park?[park]:[]),...trails,...places.filter(item=>item!==park)].slice(0,10);
  };
  const renderBigMapSearch=()=>{
    if(!resultsEl)return;
    clearTimeout(searchTimer);
    const raw=coordInput.value.trim();
    if(!raw||!game.track?.roam||coordQueryParse(raw,coordGeo())){hideSearchResults();return}
    const seq=++searchSeq,searchTrack=game.track;
    const syncHits=findPlaces(raw);
    renderBigMapHits(syncHits,searchTrack);
    const needAsync=!syncHits[0]?.trail&&typeof navShouldSearchAsync==='function'&&typeof navSearchPlacesAsync==='function'&&navShouldSearchAsync(raw,syncHits);
    if(!needAsync)return;
    if(!syncHits.length)coordFail(t('navMsg.searchingAddr'));
    searchTimer=setTimeout(()=>{
      navSearchPlacesAsync(raw,10).then(asyncHits=>{
        if(seq!==searchSeq||game.track!==searchTrack||coordInput.value.trim()!==raw||wrap.classList.contains('hidden'))return;
        if(coordMsg.textContent===t('navMsg.searchingAddr'))coordFail('');
        renderBigMapHits(asyncHits,searchTrack);
      }).catch(()=>{
        if(seq!==searchSeq)return;
        if(coordMsg.textContent===t('navMsg.searchingAddr'))coordFail('');
      });
    },120);
  };
  resultsEl?.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.stopPropagation();hideSearchResults();coordInput.focus();return}
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    e.stopPropagation();e.preventDefault();
    const btns=[...resultsEl.querySelectorAll('button')];
    const idx=btns.indexOf(document.activeElement);
    if(e.key==='ArrowDown')btns[Math.min(btns.length-1,idx+1)]?.focus();
    else if(idx<=0)coordInput.focus();
    else btns[idx-1]?.focus();
  });
  wrap.addEventListener('pointerdown',e=>{
    if(resultsEl&&!resultsEl.classList.contains('hidden')&&!e.target.closest?.('#bigmap-coordinate,#bigmap-results'))hideSearchResults();
  });
  const shortcut=document.createElement('button');
  shortcut.id='stage-coord';shortcut.type='button';shortcut.textContent=t('bigmap.coord.btn');
  shortcut.style.cssText='pointer-events:auto;cursor:pointer;float:right;margin:0 0 0 6px;padding:2px 6px;border:1px solid #f6c97677;color:var(--amber);background:#0a141bcc;font:600 12px/1.4 var(--mono)';
  shortcut.classList.add('hidden');
  $('stage-label').before(shortcut);
  shortcut.addEventListener('click',()=>{
    if(!game.track?.roam||game.race?.state!=='racing'||demo.on)return;
    if(!bigMap.open())return;
    const p=game.car.position;
    coordInput.value='x '+Math.round(p.x)+' · z '+Math.round(p.z)+(game.track.cityMap?' · y '+p.y.toFixed(1):'');
    hideSearchResults();
    coordInput.focus();coordInput.select();
  });
  coordInput.addEventListener('input',e=>{cancelTransfer();tpHide();coordFail('');if(!e.isComposing)renderBigMapSearch()});
  coordInput.addEventListener('compositionend',()=>{cancelTransfer();tpHide();coordFail('');renderBigMapSearch()});
  coordInput.addEventListener('focus',()=>{if(coordInput.value.trim())renderBigMapSearch()});
  const coordFail=txt=>{if(coordMsg.textContent!==txt){coordMsg.textContent=txt;invalidate()}}; // HUD 门控写口径：值变才碰 DOM
  let coordGeoFor=Infinity,coordE0=0,coordN0=0;
  const coordGeo=()=>{ // 当前世界经纬度↔世界坐标的投影参数（与 520 HUD 读数同帧）：UTM 城市按中心正算偏移；换赛段换投影
    const id=game.track.cityMap&&cityApi?cityApi.id:null;
    if(coordGeoFor===id)return id?SAT_GEO[id]:null;
    coordGeoFor=id;coordE0=coordN0=0;
    const g=id?SAT_GEO[id]:null;
    if(g&&g.zone)[coordE0,coordN0]=satUtmFwd(g.zone,g.lon,g.lat);
    return g;
  };
  const coordDist=d=>fmtDist(d);
  const coordJump=async()=>{
    const raw=coordInput.value.trim(),g=coordGeo(),q=coordQueryParse(raw,g);
    if(!q){
      if(game.track?.roam&&raw){
        const searchTrack=game.track;
        const isAddr=typeof navParseAddressQuery==='function'&&!!navParseAddressQuery(raw);
        const hasAddrHit=isAddr&&searchHits.length&&searchHits[0].kind==='address';
        let hits=(!isAddr||hasAddrHit)&&searchHits.length?searchHits:findPlaces(raw);
        const needAsync=!hits[0]?.trail&&!hasAddrHit&&typeof navShouldSearchAsync==='function'&&typeof navSearchPlacesAsync==='function'
          &&(isAddr||navShouldSearchAsync(raw,hits));
        if(needAsync){
          const seq=++searchSeq;
          coordFail(t('navMsg.searchingAddr'));
          try{hits=await navSearchPlacesAsync(raw,10)}catch(e){}
          if(seq!==searchSeq||game.track!==searchTrack||wrap.classList.contains('hidden'))return;
        }
        if(hits.length){previewPlaceInternal(hits[0],true);return}
        hideSearchResults();
        coordFail(t('bigmap.err.notFound'));
        return;
      }
      coordFail(t('bigmap.err.parse'));
      return;
    }
    hideSearchResults();
    let lat=null,lon=null,x,z;
    if(q.world){x=q.x;z=q.z;if(g)[lon,lat]=coordXZToLatLon(g,x,z,coordE0,coordN0)} // 反算只为范围检查与确认框标题
    else{lat=q.lat;lon=q.lon;({x,z}=coordLatLonToWorld(g,lon,lat,coordE0,coordN0))}
    if(!Number.isFinite(x)||!Number.isFinite(z)||(g&&(!Number.isFinite(lat)||!Number.isFinite(lon)))){coordFail(t('bigmap.err.invalid'));return}
    if(g&&coordOutOfBox(g,lat,lon)){coordFail(t('bigmap.err.outsideNation'));return}
    if(!game.track.nation&&(x<minX-3000||x>maxX+3000||z<minZ-3000||z>maxZ+3000)){coordFail(t('bigmap.err.outside'));return}
    if(!game.race.canTeleport()){coordFail(t('bigmap.err.disabled'));return}
    coordFail('');
    const y=game.track.cityMap?q.y??null:null;
    const elevation=y==null?'':' · '+t('hud.geo.alt',{y:y.toFixed(1)});
    if(game.track.nation){ // 全国世界：目标可能在未驻留分区——样点吸附交给确认后的 N.teleport（窗口换驻后 cityNearest）
      centerOn(x,z,2000);
      const trail=game.track.park?.nearest(x,z,2.5,y);
      tpShow(trail&&(y==null||Math.abs(trail.y-y)<3)?pickMakara(trail):{point:{x,z},target:{x,z,y},label:lat.toFixed(5)+'°, '+lon.toFixed(5)+'°'+elevation});
      coordInput.blur();
      return;
    }
    const hit=game.track.nearest(x,z,-1,y),d=hit&&hit.distance,limit=game.track.cityMap?800:3000; // 城市路密吸附严、拉力/环道图小放宽
    if(!hit||!Number.isFinite(d)||d>limit){coordFail(t('bigmap.err.tooFar',{d:Number.isFinite(d)?' '+coordDist(d):''}));return}
    const p=hit.p||hit.sample?.p||game.track.samples[hit.index].p;
    centerOn(p.x,p.z,2000);
    if(d>200)coordFail(t('bigmap.err.snapped',{d:coordDist(d)}));
    tpShow({point:p,index:hit.index,label:game.track.roam?navRoadLabel(hit.index)+elevation:lat!=null?lat.toFixed(4)+'°, '+lon.toFixed(4)+'°':''});
    coordInput.blur();
  };
  const focusRegion=region=>{
    hideSearchResults();
    cancelTransfer();tpHide();coordFail('');coordInput.value='';
    if(!region){zoom=1;offx=offy=0;invalidate();return}
    const [x,z]=region.start;
    zoom=clamp(W/(MAP_HOME_WIDTH*fitS),.6,maxZoom());
    offx=((minX+maxX)/2-x)*fitS*zoom;
    offy=((minZ+maxZ)/2-z)*fitS*zoom;
    clampView();
    if(game.race.canTeleport())tpShow({point:{x,z},target:{x,z},region:region.id,label:region.capital||region.name});
  };
  regionMenu.onchange=()=>{
    focusRegion(regions.find(r=>r.id===regionMenu.value));
    if(!game.input.usingPad){regionMenu.blur();regionMenu.value=''}
  };
  coordGo.addEventListener('click',coordJump);
  coordInput.addEventListener('keydown',e=>{
    e.stopPropagation(); // 输入框里的 Esc 只失焦不落到全局暂停，Enter 只定位/选首项
    if(e.key==='Escape'){
      if(resultsEl&&!resultsEl.classList.contains('hidden'))hideSearchResults();
      else{coordInput.blur();coordFail('')}
    }
    else if(e.key==='ArrowDown'&&resultsEl&&!resultsEl.classList.contains('hidden')){
      e.preventDefault();
      resultsEl.querySelector('button')?.focus();
    }
    else if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();coordJump()}
  });
  cv.addEventListener('pointerdown',e=>{
    if(e.button!==0||!bigMap.isOpen())return;
    hideSearchResults();
    e.preventDefault();
    try{cv.setPointerCapture(e.pointerId)}catch{}
    const p=evPt(e);pinch.set(e.pointerId,p);
    if(pinch.size===1)drag={x:p.x,y:p.y,moved:false};
    else drag=null;
  });
  cv.addEventListener('pointermove',e=>{
    if(!pinch.has(e.pointerId))return;
    if(e.pointerType==='mouse'&&!(e.buttons&1)){
      cancelGesture();return;
    }
    const p=evPt(e);
    pinch.set(e.pointerId,p);
    if(pinch.size===2){ // 捏合缩放：以两指中点为中心
      const[a,b]=[...pinch.values()],d0=Math.hypot(a.x-b.x,a.y-b.y);
      if(drag&&drag.pinchD){const k=clamp(d0/drag.pinchD,.35,6);setZoom(k,drag.cx,drag.cy,false)}
      drag={pinchD:d0,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};
      return;
    }
    if(!drag||pinch.size!==1)return;
    const dx=p.x-drag.x,dy=p.y-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<dragThreshold)return;
    drag.moved=true;cv.classList.add('is-dragging');
    offx+=dx;offy+=dy;clampView();
    drag.x=p.x;drag.y=p.y;
  });
  const up=e=>{
    if(!pinch.delete(e.pointerId))return;
    const gesture=drag;
    drag=null;cv.classList.remove('is-dragging');
    if(gesture?.moved===false&&pinch.size===0&&e.type==='pointerup'){ // 单击：地标导航（漫游）/ 赛道传送（弹确认）
      selectPoint(evPt(e));
    }
  };
  function selectPoint(p,action){
      cancelTransfer();
      coordFail('');
      if(cityOverview()){
        const label=labels.find(l=>l.region&&p.x>=l.x&&p.x<=l.x+l.width&&p.y>=l.y&&p.y<=l.y+l.height);
        let region=label?.region;
        if(!region){
          let best=16;
          for(const r of regions){
            const [x,z]=r.start,m=w2c({x,z}),d=Math.hypot(m.x-p.x,m.y-p.y);
            if(d<best){region=r;best=d}
          }
        }
        if(region){focusRegion(region);return}
      }
      const pi=cityOverview()?-1:hitPoi(p.x,p.y);
      if(pi>=0&&game.track.roam){
        const poi=ROAM.pois[pi];
        // 手柄确认只选点。地标的快捷导航留给导航键和鼠标点击。
        if(action==='pick'||(poi.model==='makarapeak'&&game.track.park&&!(nav.active&&nav.poi===pi))){
          const target={x:poi.driveX??poi.x,z:poi.driveZ??poi.z};
          const index=game.track.nation?-1:game.track.nearest(target.x,target.z,-1).index;
          tpShow({point:poi,target,index,label:poi.n,poiIndex:pi,region:poi.region});
          return;
        }
        if(nav.active&&nav.poi===pi){navClear();navCancelMsg()} // 再点已选中的目的地=取消导航
        else{navSetPOI(pi);game.audio.beep(760,.12)}
        syncNavCancel();tpHide();
      }
      else{
        const w=c2w(p.x,p.y);
        if(!game.race.canTeleport()){tpHide();return}
        if(game.track.roam){
          const pick=pickRoad(w);
          if(pick&&(!game.track.cityMap||cityInside(pick.point.x,pick.point.z)))tpShow(pick);
          else if(game.track.nation){
            const point=preview?.pick(w,Math.min(5000,10/(fitS*zoom)))||w;
            if(cityInside(point.x,point.z))tpShow({point,target:point,label:point.label});
            else tpHide();
          }
          else tpHide();
          return;
        }
        const hit=game.track.nearest(w.x,w.z,-1);
        const hitR=Math.max(game.track.width*1.2,20/(fitS*zoom)); // 容差 ≥ 路宽，缩小时给到 ~20px 的点击范围
        if(hit.distance<=hitR)tpShow({point:hit.p,index:hit.index});else tpHide();
      }
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(event,up);
  const setZoom=(k,px,py,absolute)=>{
    const before=c2w(px,py);
    zoom=clamp(absolute?k:zoom*k,game.track.nation==='nz'?1:.6,maxZoom());
    if(game.track.nation==='nz'&&zoom===1){offx=offy=0;invalidate();return}
    const after=c2w(px,py);
    offx+=(after.x-before.x)*fitS*zoom;offy+=(after.z-before.z)*fitS*zoom;
    clampView();
  };
  cv.addEventListener('wheel',e=>{e.preventDefault();const p=evPt(e),pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?cv.clientHeight:1);setZoom(Math.exp(-pixels*.0016),p.x,p.y)},{passive:false});
  RallyRuntime.installPauseIcons(wrap);
  $('bigmap-home').onclick=()=>{hideSearchResults();cancelTransfer();tpHide();coordFail('');homeView()};
  $('bigmap-plus').onclick=()=>setZoom(1.5,W/2,H/2,false);
  $('bigmap-minus').onclick=()=>setZoom(1/1.5,W/2,H/2,false);
  let raf=0,canTeleport=null,lastX,lastZ,lastYaw;
  const frame=(now=performance.now())=>{
    if(wrap.classList.contains('hidden')){raf=0;return}
    if(!game.replay?.active){
      const enabled=game.race.canTeleport();
      if(enabled!==canTeleport){
        canTeleport=enabled;
        coordBox.classList.toggle('hidden',!enabled&&!game.track?.roam);
        if(selection&&!enabled&&!game.track?.roam)tpHide();
        invalidate();
      }
      const car=game.car,p=car.position,route=nav.active?nav.route:null;
      if(game.track!==drawnTrack||drawnVersion!==game.track.mapVersion){
        baseKey='';drawnTrack=game.track;drawnVersion=game.track.mapVersion;
      }
      // 仅在视图、导航或车辆变化时绘制。全城视图的定位圆环以 12 Hz 更新。
      const pulse=game.track.cityMap&&zoom<8&&now>=beaconAt;
      if(dirty||!baseKey||route!==drawnRoute||lastX!==p.x||lastZ!==p.z||lastYaw!==car.yaw||pulse){
        dirty=false;
        drawnRoute=route;
        lastX=p.x;lastZ=p.z;lastYaw=car.yaw;
        beaconAt=now+1000/12;
        draw();
        positionResults();
      }
    }
    raf=requestAnimationFrame(frame);
  };
  let padRegion=-1;
  bigMap={
    controller(dx,dy,scale,action){
      if(dx||dy){offx-=dx;offy-=dy;clampView()}
      if(scale)setZoom(Math.exp(scale),W/2,H/2,false);
      if(action==='home'){padRegion=-1;$('bigmap-home').click()}
      if(action==='pick'||action==='nav'){
        selectPoint({x:W/2,y:H/2},action);
        if(action==='nav'&&this.tpOpen()&&!tpNav.disabled&&!tpNav.classList.contains('hidden'))tpNav.click();
      }
      if(typeof action==='number'&&regions.length){
        padRegion=padRegion<0?(action>0?0:regions.length-1):(padRegion+regions.length+action)%regions.length;
        focusRegion(regions[padRegion]);
      }
    },
    open(){
      game.race?.pause();
      return this.isOpen();
    },
    showPaused(){
      if(game.race.state==='paused'&&!this.isOpen()){
        cancelGesture();
        const online=net.on&&net.state==='racing',guest=online&&net.role==='guest';
        $('pause-stage').textContent=(game.stageDef.id?tOr('stage.'+game.stageDef.id+'.name',game.stageDef.name):game.stageDef.name)+(online?(guest?t('bigmap.net.guest'):t('bigmap.net.host')):'');
        if(guest)coordFail(net.hostPaused?t('bigmap.net.hostPaused'):t('bigmap.net.running'));
        wrap.querySelector('[data-action="restart"]').classList.toggle('hidden',online);
        wrap.querySelector('[data-flyout-toggle="school"]').classList.toggle('hidden',online||!LESSONS.length);
        $('pause-exit').textContent=online?(guest?t('bigmap.exit.room'):t('bigmap.exit.dissolve')):t('bigmap.exit.menu');
        $('pause-title').textContent=game.track.roam?t('bigmap.pause.roam'):t('bigmap.pause.race');
        $('pause-resume').textContent=game.track.roam?t('bigmap.resume.roam'):t('bigmap.resume.race');
        $('bigmap-sat').classList.toggle('hidden',!game.track.cityMap);
        stage.querySelector('.bigmap-footer').scrollTop=0;
        wrap.classList.remove('hidden');
        cv.title=game.track.nation==='nz'?t('bigmap.tip.nz'):t('bigmap.tip.drag');
        for(const id of ['city-map-attribution','city-terrain-attribution'])$(id).classList.toggle('hidden',!game.track.cityMap);
        $('city-imagery-attribution').classList.toggle('hidden',!(game.track.cityMap&&(sat.on||window.WELLINGTON_HD)));
        $('makara-attribution')?.classList.toggle('hidden',!game.track.park);
        const worksNote=$('works-attribution');
        worksNote.classList.toggle('hidden',game.track.nation!=='nz');
        if(game.track.nation==='nz')worksNote.textContent=t('bigmap.worksNote',{date:NZ_WORKS_DATE});
        const terrainLink=$('city-terrain-attribution');
        if(game.track.cityMap&&cityApi?.terrainCredit){terrainLink.textContent=cityApi.terrainCredit[0];terrainLink.href=cityApi.terrainCredit[1]}
        const credits=game.track.survey?.index?.credits;
        const surveyLink=$('city-survey-attribution');
        surveyLink.classList.toggle('hidden',!credits?.length);
        if(credits?.length){
          const providers=Array.from(new Set(credits.map(row=>row[1])));
          surveyLink.textContent='LINZ · '+providers.join(' / ')+' · CC BY 4.0';
          surveyLink.title=credits.map(([title,source])=>title+' · '+source).join('\n');
        }
        const world=game.track.nation&&NATIONS[game.track.nation];
        regions=world?world.mapRegions():[];
        regionMenu.classList.toggle('hidden',!regions.length);
        if(regions.length){
          regionMenu.setAttribute('aria-label',t('pause.region'));
          regionMenu.replaceChildren(new Option(t('pause.region'),''),new Option(t('pause.country'),'*'),
            ...regions.map(r=>new Option(trName(r.name),r.id)));
          regionMenu.options[0].disabled=true;
          preview=buildRoadPreview(world,regions,()=>{baseKey='';invalidate()},state=>{
            previewProgress=state;showProgress();
          });
        }
        canTeleport=null;
        fitView();homeView();syncNavCancel();if(!raf)frame();game.audio.beep(620,.1)
      }
    },
    previewPlace(item){
      if(!item||!game.track?.roam)return;
      if(!this.open())return;
      previewPlaceInternal(item,true);
    },
    previewRoad(index){
      const sample=game.track.samples[index];
      if(!sample||!game.track.roam)return;
      this.previewPlace({kind:'road',label:navRoadLabel(index),x:sample.p.x,z:sample.p.z,index,poiIndex:-1,region:null,zoomWidth:2000});
    },
    refresh(){
      baseKey='';
      invalidate();
      if(regions.length){
        regionMenu.setAttribute('aria-label',t('pause.region'));
        regionMenu.replaceChildren(new Option(t('pause.region'),''),new Option(t('pause.country'),'*'),
          ...regions.map(r=>new Option(trName(r.name),r.id)));
        regionMenu.options[0].disabled=true;
      }
      if(resultsEl&&!resultsEl.classList.contains('hidden'))renderBigMapSearch();
      navBtn.textContent=t('bigmap.nav.cancel');
      navBtn.title=t('bigmap.nav.cancelTip');
      satSync();
    },
    hide(){
      preview?.stop();preview=null;
      previewProgress=null;cancelTransfer();
      hideSearchResults();
      if(wrap.contains(document.activeElement))document.activeElement.blur();
      cancelGesture();tpHide();coordFail('');
      coordInput.value='';
      wrap.classList.add('hidden');
      drawnTrack=drawnRoute=projectedRoute=null;
      if(raf){cancelAnimationFrame(raf);raf=0}
    },
    status(message){if(!transferProgress)coordFail(message);syncNavCancel()},
    padDisconnected(){
      if(!padTransfer||!transferProgress)return;
      cancelTransfer();
      coordFail(t('bigmap.tp.disconnected'));
    },
    get transferLabel(){return transferProgress?.[0]||''},
    tpOpen(){return !tpEl.classList.contains('hidden')},
    cancelTeleport(){cancelTransfer();tpHide(true)},
    isOpen(){return !wrap.classList.contains('hidden')}
  };
  // 开发态卫星底图开关（状态进 localStorage；非城市赛段只是不画，其余逻辑不受影响）
  const satBtn=$('bigmap-sat'),satAttr=$('city-imagery-attribution');
  const satSync=()=>{satBtn.classList.toggle('on',sat.on);satBtn.setAttribute('aria-pressed',String(sat.on));satBtn.textContent=sat.on?t('bigmap.sat.on'):t('bigmap.sat.off');satAttr.classList.toggle('hidden',!(game.track&&game.track.cityMap&&(sat.on||window.WELLINGTON_HD)))};
  satBtn.addEventListener('click',()=>{sat.on=!sat.on;try{localStorage.setItem('dev-sat',sat.on?'1':'0')}catch(e){}baseKey='';satSync();game.audio.beep(sat.on?760:420,.12)});
  satSync();
  return bigMap;
}
