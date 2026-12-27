// 城市地图引擎（061-beijing 泛化）：北京/东京共用同一套解压-建块-寻路-绘图逻辑，
// 城市差异全部在 makeCityApi 的配置里（数据常量引用、发车点、中心细化区、环路护栏、地标）。
// The generated extracts use metre coordinates: east = +X, south = +Z.
const CITY_STEP=9;
const CITY_CELL=128;
const CITY_SHOULDER_WIDTH=1.1,CITY_SHOULDER_DROP=.018;
// NZ survey elevations already describe the finished driving surface.
// Other maps still use the legacy road slab above their terrain datum.
const cityPavementLift=id=>id==='nz'||id==='wellington'?0:.16;
const CITY_VERGE_WIDTH=3,CITY_VERGE_BLEND=10;
const CITY_TUNNEL_CLEARANCE=4.4,CITY_TUNNEL_COVER=4.85;
function makeCityApi(cfg){
  const api={id:cfg.id,label:cfg.label,world:cfg.world,start:cfg.start,dense:cfg.dense,
    rings:cfg.rings||null,bounds:cfg.bounds,preview:cfg.preview,districts:cfg.districts,
    nationOverlay:cfg.nationOverlay||null,
    landmarks:cfg.landmarks,buildLandmarks:cfg.buildLandmarks,terrainCredit:cfg.terrainCredit||null,
    map:null};
  let elevation=null,fineElev=null;
  // 地形窗 [x0,z0,x1,z1]（惰性读 cfg.elevGrid：单文件版构造即可用，网页版 prepare 回填后可用）。
  // 惠灵顿 cityInside 用它放宽漫游边界——见 cityInside 注释
  api.elevWin=()=>{const g=cfg.elevGrid;return g?[g[0],g[1],g[0]+g[2]*(g[3]-1),g[1]+g[2]*(g[4]-1)]:null};
  // 网页版三件套（terrain/fine/map）统一走 window.gzCachedText（061-japan 的 jidb，IndexedDB）：
  // 与区包同一库、URL 由 build 注入 ?v= 版本参——重访零下载。旧构建无此全局时退回直连流式解压。
  const gzText=async url=>{
    if(window.gzCachedText)return window.gzCachedText(url);
    const res=await fetch(url);
    if(!res.ok)throw new Error('拉取失败 '+res.status+' '+url);
    return await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).text();
  };
  // 记忆化：boot（非全国赛段）与 prepareCityOverlays（全国世界城市层门控）都会调 prepare，
  // prepareP 保证三件套只拉一次；失败清空允许重试
  const readMap=async()=>{
    if(cfg.mapUrl)return gzText(cfg.mapUrl);
    const binary=atob(cfg.gzip),packed=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)packed[i]=binary.charCodeAt(i);
    return new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  };
  api.prepare=()=>{
    if(api.prepareP)return api.prepareP;
    // 三个包相互独立。全部成功才提交，过期请求不会把旧地形混入下一次重试。
    api.prepareP=Promise.all([
      readMap(),
      !cfg.elevData&&cfg.terrainUrl?gzText(cfg.terrainUrl).then(JSON.parse):null,
      !cfg.elevFineData&&cfg.elevFineUrl?gzText(cfg.elevFineUrl).then(JSON.parse):null
    ]).then(([map,terrain,fine])=>{
      if(terrain){cfg.elevGrid=terrain.g;cfg.elevData=terrain.b}
      if(fine){cfg.elevFineGrid=fine.g;cfg.elevFineData=fine.b}
      api.mapText=map;
    }).catch(error=>{api.prepareP=null;throw error});
    return api.prepareP;
  };
  // Surveyed Wellington roads use NZVD2016. Decode the same datum for terrain
  // and the HUD, including the different baselines of the two DEM grids.
  api.terrain=(x,z,absolute=api.map?.verticalDatum==='NZVD2016')=>{
    if(!elevation){
      const bytes=atob(cfg.elevData),buffer=new ArrayBuffer(bytes.length);
      const out=new Uint8Array(buffer);
      for(let i=0;i<bytes.length;i++)out[i]=bytes.charCodeAt(i);
      elevation=new Int16Array(buffer);
    }
    const [x0,z0,step,nx,nz]=cfg.elevGrid,cK=1/(cfg.elevGrid[6]||1);
    const gx=clamp((x-x0)/step,0,nx-1),gz=clamp((z-z0)/step,0,nz-1);
    const ix=Math.min(nx-2,Math.floor(gx)),iz=Math.min(nz-2,Math.floor(gz));
    const i=iz*nx+ix,f=gx-ix,g=gz-iz,H=elevation;
    const coarse=lerp(lerp(H[i],H[i+1],f),lerp(H[i+nx],H[i+nx+1],f),g)*cK+(absolute?cfg.elevGrid[5]||0:0);
    // 卫星版（HD 构建）细网格：城区 12 m LiDAR 网格优先，边界 80 m 线性混合回粗网格
    if(!cfg.elevFineGrid)return coarse;
    if(!fineElev){
      const bytes=atob(cfg.elevFineData),buffer=new ArrayBuffer(bytes.length);
      const out=new Uint8Array(buffer);
      for(let j=0;j<bytes.length;j++)out[j]=bytes.charCodeAt(j);
      fineElev=new Int16Array(buffer);
    }
    const [fx,fz,fstep,fnx,fnz]=cfg.elevFineGrid,fm=80,fK=1/(cfg.elevFineGrid[6]||1);
    if(x<fx-fm||x>fx+(fnx-1)*fstep+fm||z<fz-fm||z>fz+(fnz-1)*fstep+fm)return coarse;
    const gx2=clamp((x-fx)/fstep,0,fnx-1),gz2=clamp((z-fz)/fstep,0,fnz-1);
    const ix2=Math.min(fnx-2,Math.floor(gx2)),iz2=Math.min(fnz-2,Math.floor(gz2));
    const j=iz2*fnx+ix2,f2=gx2-ix2,g2=gz2-iz2,F=fineElev;
    const fine=lerp(lerp(F[j],F[j+1],f2),lerp(F[j+fnx],F[j+fnx+1],f2),g2)*fK+(absolute?cfg.elevFineGrid[5]||0:0);
    // 边缘混合带：距细网格边 <80 m 时按距离权重回粗网格，避免格缝台阶
    const edge=Math.min(x-fx,(fx+(fnx-1)*fstep)-x,z-fz,(fz+(fnz-1)*fstep)-z)/fm;
    return edge>=1?fine:lerp(coarse,fine,smooth(clamp(edge,0,1)));
  };
  return api;
}
const CITY_API={};
let cityApi=null;
const cityGroundTmp=[],cityGroundFeet=new Map();

// 卫星版路面找平（Wellington HD）：12 m LiDAR 网格混入路侧地物（路缘、矮墙、树木、车辆回波），
// 让贴地路面的纵断带着 12–24 m 波长的假起伏（Adelaide Rd 实测相邻 12 m 格 |Δ| 均值 0.65 m，
// Jervois Quay ±0.1 m）——现实道路的纵断是工程找平过的。沿每条路的贴地连续段（level=0）做
// 弧长高斯平滑（σ=15 m，3σ 截断核按有效质量归一）：常坡原样保留，真实竖曲线（R≥200 m）几乎不动，
// 量化台阶与路侧污染全灭。桥（structure>0，桥台间已直线内插）与隧道（structure=-1，走地下高程）不碰；
// 岔口平面（cityJunctionGrades）在找平后的高度场上拟合，不再把噪声拟进平面。
function cityProfileSmooth(P,levels,roads,skip=null){
  const src=P.slice(); // 读副本写原表：原位级联会把窗口内的高程拖向均值，段尾坡度被削平
  for(const rd of roads){
    if(rd.structure!==0)continue;
    let a=-1;
    for(let k=rd._start;k<=rd._end+1;k++){
      // skip（岔口平面样点，二次找平传入）：平面区的高度由 cityJunctionGrades 负责——
      // 既不参与平滑，也不被窗口拖拽（否则岔口后的爬坡会被平面区拉出 0.5 m 深的「拖拽谷」）
      const ground=k<=rd._end&&levels[k]===0&&!(skip&&skip.has(k));
      if(ground&&a<0)a=k;
      if(!ground&&a>=0){
        const b=k-1,span=b-a+1;
        if(span>3){
          const edge=Math.min(4,span>>2); // 段端渐出：端点保持原高，向内 4 样点过渡到找平值——段尾坡度不被截断核削平
          for(let m=a;m<=b;m++){
            const d0=src[m*4+3];let sy=0,sw=0;
            for(let n=a;n<=b;n++){
              const dt=src[n*4+3]-d0;
              if(dt>48||dt<-48)continue;
              const w=Math.exp(-.5*(dt/15)**2);
              sy+=w*src[n*4+1];sw+=w;
            }
            const r=Math.min(m-a,b-m);
            P[m*4+1]=lerp(src[m*4+1],sy/sw,r<edge?smooth(r/edge):1);
          }
        }
        a=-1;
      }
    }
  }
}

// Use shared nodes as vertical control points. The importer gives each way
// meeting at a bridge junction the same offset, including untagged approaches.
function cityBridgeProfile(positions,levels,road){
  if(road.structure<0)return;
  const {_start:start,_end:end,elev,anchors}=road;
  let nextAnchor=0,startOfSpan=start;
  for(let i=start;i<=end;i++){
    const shared=anchors[nextAnchor]===i;
    if(shared)nextAnchor++;
    if(i!==end&&!shared&&(elev||levels[i]>0))continue;
    const a=startOfSpan*4,b=i*4,run=positions[b+3]-positions[a+3];
    for(let k=startOfSpan+1;k<i;k++){
      const p=k*4,ground=positions[p+1]-levels[k]*.01;
      const height=lerp(positions[a+1],positions[b+1],(positions[p+3]-positions[a+3])/(run||1));
      positions[p+1]=Math.max(ground,height);
      levels[k]=Math.round((positions[p+1]-ground)*100);
    }
    startOfSpan=i;
  }
}

// Disagreement between a hillside's coarse DEM and a surveyed surface street
// describes a road cut or embankment. Only mapped structures have another level.
function cityRoadLevel(road,y,ground){
  if(road.datum&&road.structure===0)return 0;
  // Stored as int16 centimetres. Deep alpine cover must stay negative.
  return Math.min(32767,Math.max(-32768,Math.round((y-ground)*100)));
}

// The pack encodes building passages and bored roads with the same sign.
// A DEM sees the roof, and may smooth it away completely on a short crossing.
function applyNzRoadTags(rd){
  if(rd.structure===-1){
    if(typeof NZ_BUILDING_PASSAGES!=='undefined'&&NZ_BUILDING_PASSAGES.has(rd.id)){
      rd.passage=true;
      rd.structure=0;
    }else{
      rd.mappedTunnel=true;
      if(typeof NZ_TUNNEL_INCLINES!=='undefined')rd.incline=NZ_TUNNEL_INCLINES[rd.id];
      const height=typeof NZ_TUNNEL_HEIGHTS!=='undefined'&&NZ_TUNNEL_HEIGHTS[rd.id];
      if(height){
        const [metres,physical]=height;
        rd.clearance=physical?metres:metres+.25;
      }
    }
  }
  if(typeof NZ_ROUNDABOUTS!=='undefined'&&NZ_ROUNDABOUTS.has(rd.id))rd.roundabout=true;
}

function decodeCityMap(api){
  const map=JSON.parse(api.mapText);
  if(api.id==='wellington'&&map.roadElevation==='datum'){
    // Keep protected survey rows out of all ordinary import passes.
    map.roadOverrides=wellingtonAirportRoads(map.roads);
    const ordinary=map.roads.filter(row=>!map.roadOverrides.has(row[0]));
    wellingtonMotorwayDecks(ordinary);
  }
  api.map=map;
  api.mapText=null;
}

// Explicit site profiles are authoritative in both city and national tracks.
// Capture only opted-in stations, before survey fitting or DEM smoothing.
function registerRoadOverride(roads,rd,spec){
  const profile={spec,stations:[]};
  rd.manualProfile=profile;
  (roads.manualProfiles??=[]).push(rd);
  restoreRoadOverrideTags(rd);
}
function restoreRoadOverrideTags(rd){
  const {structure,w,lanes}=rd.manualProfile.spec;
  Object.assign(rd,{structure,w,lanes,elev:structure===1,datum:true,fixedProfile:true,
    mappedTunnel:false,passage:false,roundabout:false,widthProfile:null,
    boreEnds:null,boreApproach:null,groundApproach:false});
}
function restoreRoadOverrides(roads,positions,levels,junctions,widths,grades){
  if(!roads.manualProfiles)return;
  for(const rd of roads.manualProfiles){
    restoreRoadOverrideTags(rd);
    const {stations}=rd.manualProfile;
    for(let k=0;k<stations.length;k+=5){
      const i=rd._start+k/5,b=i*4;
      positions[b]=stations[k];positions[b+1]=stations[k+1];
      positions[b+2]=stations[k+2];positions[b+3]=stations[k+3];
      levels[i]=stations[k+4];
      widths?.sections?.delete(i);
      if(widths?.influence)widths.influence[i]=0;
      grades?.delete(i);
      // Only a real shared node inherits the tie-in, never a crossing below.
      const group=junctions.get(i);
      if(group)for(const j of group){
        positions[j*4]=positions[b];positions[j*4+1]=positions[b+1];positions[j*4+2]=positions[b+2];
      }
    }
  }
}

function makeCityTrack(api){
  // 只复用同一座城市的已建 track（repeat 进图免重建）；跨城市（北京↔东京↔惠灵顿）必须重建，
  // 否则 road网/cityApi/startIndex 还是旧城，HUD 标题与 ROAM 却换了城——「标题换了图没换」。
  if(game.track?.cityMap&&game.track.cityId===api.id){ROAM_ROADS=game.track.roads;return}
  if(!api.map)decodeCityMap(api);
  cityApi=api;
  const roads=[],junctions=new Map(),wellington=api.id==='wellington';
  const datumRoads=api.map.roadElevation==='datum';
  const lift=cityPavementLift(api.id);
  const legacyWellington=wellington&&!datumRoads;
  const sampleCount=(span,step,points,k,bridge)=>Math.max(1,Math.ceil(span/
    (wellington&&(bridge||points[k-1]||points[k+3])?Math.min(6,step):step)));
  let width=0,length=0,size=0;
  for(const row of api.map.roads){
    const [id,name,w,structure,rank,oneway,lanes,points]=row;
    const rd={id,label:api.map.names[name],w,structure,rank,oneway,lanes,
      _ri:roads.length,_start:size,_end:0,anchors:[],scn:{},elev:structure>0,datum:wellington&&datumRoads,groundApproach:legacyWellington&&structure===0};
    if(wellington)applyNzRoadTags(rd);
    const override=api.map.roadOverrides?.get(id);
    if(override)registerRoadOverride(roads,rd,override);
    rd.ring=oneway&&rank<=1?api.rings?.get(id)||0:0;
    const step=rd.step=api.dense(points[0],points[1])?CITY_STEP:19;
    size++;
    let x0=points[0],x1=x0,z0=points[1],z1=z0;
    for(let k=4;k<points.length;k+=4){
      x0=Math.min(x0,points[k]);x1=Math.max(x1,points[k]);z0=Math.min(z0,points[k+1]);z1=Math.max(z1,points[k+1]);
      size+=sampleCount(Math.hypot(points[k]-points[k-4],points[k+1]-points[k-3]),step,points,k,rd.elev||rd.mappedTunnel);
    }
    rd._end=size-1;rd.bounds=[x0,z0,x1,z1];
    roads.push(rd);
    width=Math.max(width,w);
  }

  // Keep citywide coordinates in numeric buffers. Only roads around the car are
  // converted to the Vector3 samples expected by the renderer and contact code.
  const positions=new Float32Array(size*4),roadOf=new Uint32Array(size),levels=new Int16Array(size);
  for(const rd of roads){
    const points=api.map.roads[rd._ri][7];
    // 已给绝对标高的路网直接使用源纵断面。
    if(!datumRoads&&rd.structure===1&&rd.rank>=1){
      let gMax=-1e9;
      for(let k=0;k<points.length;k+=4)gMax=Math.max(gMax,api.terrain(points[k],points[k+1]));
      rd.gRef=gMax;
    }
    let i=rd._start,distance=0;
    function append(x,y,z,d,key){
      const base=i*4,ground=api.terrain(x,z);
      const elev=datumRoads?y:rd.passage?ground:ground+y;
      positions[base]=x;positions[base+1]=elev+lift;
      positions[base+2]=z;positions[base+3]=d;
      roadOf[i]=rd._ri;levels[i]=cityRoadLevel(rd,elev,ground);
      rd.manualProfile?.stations.push(x,y+lift,z,d,cityRoadLevel(rd,y,ground));
      if(key){
        if(!junctions.has(key))junctions.set(key,[]);
        junctions.get(key).push(i);
        rd.anchors.push(i);
      }
      i++;
    }
    append(points[0],points[2],points[1],0,points[3]);
    for(let k=4;k<points.length;k+=4){
      const ax=points[k-4],az=points[k-3],ay=points[k-2],x=points[k],z=points[k+1],y=points[k+2];
      const span=Math.hypot(x-ax,z-az),steps=sampleCount(span,rd.step,points,k,rd.elev||rd.mappedTunnel);
      for(let j=1;j<=steps;j++){
        const f=j/steps;
        append(lerp(ax,x,f),lerp(ay,y,f),lerp(az,z,f),distance+span*f,j===steps?points[k+3]:0);
      }
      distance+=span;
    }
    if(legacyWellington)cityBridgeProfile(positions,levels,rd);
    length+=distance;
  }
  if(legacyWellington)cityProfileSmooth(positions,levels,roads);
  const junctionBySample=new Map();
  for(const group of junctions.values()){
    if(group.length<2)continue;
    for(const i of group)junctionBySample.set(i,group);
  }
  const widths=cityJunctionWidths(positions,roadOf,roads,junctions);
  restoreRoadOverrides(roads,positions,levels,junctionBySample,widths);
  const spatial=citySpatialIndex(positions,api.map.bounds,roadOf);
  cityFitStructures(positions,levels,roadOf,roads,junctionBySample,spatial,null,lift);
  const grades=wellington?cityJunctionGrades(positions,roadOf,roads,junctions):null;
  if(legacyWellington)cityProfileSmooth(positions,levels,roads,grades);
  const samples=citySamples(positions,roadOf,levels,roads,junctionBySample,grades,widths,wellington?spatial:null);
  const count=size-1;
  ROAM_ROADS=roads;
  game.track={samples,count,long:true,roam:true,cityMap:true,cityId:api.id,loop:false,width,curveMargin:RallyRuntime.ROAD_CURVE_MARGIN,
    chunks:Math.ceil(count/LONG_CHUNK),checkpoints:[],finish:count,length,
    nearest:cityNearest,surface:roamSampleSurface,roamJunctions:[],junctionBySample,
    roads,positions,spatial,curveMargin:wellington?RallyRuntime.ROAD_CURVE_MARGIN:0};
  game.track.startIndex=cityNearest(...api.start).index;
  const blocks=new Map();
  for(const block of api.map.buildings){
    const key=tileKey(Math.floor(block[0]/TILE),Math.floor(block[1]/TILE));
    if(!blocks.has(key))blocks.set(key,[]);
    blocks.get(key).push(block);
  }
  game.track.blocks=blocks;
}

// Every approach shares the through road's plane inside the junction box (deck
// overlaps stay flush), then fades back to its own smoothed centerline over an
// adaptive blend: the fade length grows with the plane-vs-centerline mismatch at
// the zone edge, so absorbing a height difference never adds more than ~3%
// grade. 固定 10 m 渐出在坡道城市把跨越路拽出 ±1 m 的台阶（Adelaide Rd 起点
// 实测被拉低 1.3 m）；失配 1.4 m 时混合带拉到 ~47 m，吸收坡度降到 3%。
function cityJunctionGrades(P,roadOf,roads,junctions,datumOnly=false,dem=null){
  return cityGradeSteps(P,roadOf,roads,junctions,datumOnly,dem).next().value;
}
function* cityGradeSteps(P,roadOf,roads,junctions,datumOnly,dem,due){
  function highwayJunction(group){
    if(group.length>4)return false;
    let arms=0,sides=0,tx=0,tz=0;
    for(const k of group){
      const r=roads[roadOf[k]];
      if(r.structure!==0||r.datum||r.fixedProfile||r.surveyed||r.passage||r.roundabout||r.scenic)return false;
      if(r.rank>=4){
        if(k!==r._start&&k!==r._end)return false;
        sides++;
        continue;
      }
      if(r.rank!==1&&r.rank!==2)return false;
      for(let j=k-1;j<=k+1;j+=2){
        if(j<r._start||j>r._end)continue;
        const dx=P[j*4]-P[k*4],dz=P[j*4+2]-P[k*4+2],span=Math.hypot(dx,dz);
        if(span<.1||++arms>2)return false;
        if(arms===2&&(tx*dx+tz*dz)>-.9*span)return false;
        tx=dx/span;tz=dz/span;
      }
    }
    return arms===2&&sides>=1&&sides<=2;
  }
  const grades=new Map(),structureEnds=new Set(),pinned=new Set(),splits=new Set(),highwayPlanes=new Set();
  for(const group of junctions.values()){
    if(due?.())yield;
    if(group.length>1)for(const i of group)pinned.add(i);
    if(group.some(i=>roads[roadOf[i]].structure!==0)){
      for(const i of group)structureEnds.add(i);
    }
  }
  for(const group of junctions.values()){
    if(due?.())yield;
    if(group.length<2||structureEnds.has(group[0]))continue;
    // The local 8 m surface can change height within a single intersection.
    // Join ordinary at-grade arms on the same plane inside the dense window.
    // The survey already ties the side arm to the mainline. Trim the
    // overlapping strips even when only the mainline has a fixed profile.
    const hill=group.some(k=>roads[roadOf[k]].hillProfile);
    let local=hill&&group.some(k=>!roads[roadOf[k]].datum)||
      group.every(k=>roads[roadOf[k]].roadProfile||roads[roadOf[k]].profileAnchors?.has(k))&&
        group.some(k=>roads[roadOf[k]].denseTerrain),split=false;
    // A side road can climb a metre inside the highway footprint. The
    // through road may be a single way or two aligned arms at a shared
    // node. Only fit actual junctions, including in the coarse DEM.
    const highwayPlane=datumOnly&&highwayJunction(group);
    if(datumOnly&&!local&&!group.every(k=>roads[roadOf[k]].datum)&&!group.some(k=>roads[roadOf[k]].roundabout||roads[roadOf[k]].scenic)){
      const at=4*group[0];
      if(!highwayPlane&&(!dem?.keys?.length||(P[at]-dem.x)**2+(P[at+2]-dem.z)**2>2200**2))continue;
      // Interchange ramps can meet a surface street several nodes before
      // the actual bridge. Only weld explicit, connected one-way arms.
      split=group.length>=3&&group.some(k=>roads[roadOf[k]].rank<3)&&
        group.some(k=>roads[roadOf[k]]._start===k)&&group.some(k=>roads[roadOf[k]]._end===k)&&group.every(k=>{
          const r=roads[roadOf[k]];
          return r.oneway&&r.rank>=1&&r.rank<=3&&!r.fixedProfile&&(k===r._start||k===r._end);
        });
      let arms=0;
      for(const k of group){
        const r=roads[roadOf[k]];
        if(r.datum||(!split&&!highwayPlane&&r.rank<3)||r.passage){arms=0;break}
        arms+=Number(k>r._start)+Number(k<r._end);
      }
      if(arms<3)continue;
      local=true;
    }
    const through=group.reduce((best,i)=>{
      const a=roads[roadOf[best]],b=roads[roadOf[i]];
      if(hill&&!!a.hillProfile!==!!b.hillProfile)return b.hillProfile?i:best;
      const atEnd=(road,k)=>k===road._start||k===road._end;
      return b.rank<a.rank||b.rank===a.rank&&atEnd(a,best)&&!atEnd(b,i)?i:best;
    });
    const rd=roads[roadOf[through]],i=through*4;
    // Measure over a road-width run. A very short OSM stub is a poor
    // estimate of grade across the whole intersection.
    let a=i,b=i;
    while(a>rd._start*4&&P[i+3]-P[a+3]<8)a-=4;
    while(b<rd._end*4&&P[b+3]-P[i+3]<8)b+=4;
    const dx=P[b]-P[a],dz=P[b+2]-P[a+2],run=Math.hypot(dx,dz);
    if(run<.1)continue;
    const limit=hill ? .16 : (rd.datum||split) ? .06 : highwayPlane ? .14 : .25;
    const measured=(P[b+1]-P[a+1])/run;
    const slope=clamp(measured,-limit,limit);
    const radius=Math.max(...group.map(k=>cityOuterHalfWidth(roads[roadOf[k]])))+3;
    const plane={x:P[i],y:P[i+1],z:P[i+2],gx:slope*dx/run,gz:slope*dz/run,local};
    if(highwayPlane)highwayPlanes.add(plane);
    if(split)splits.add(plane);
    const planeAt=k=>plane.y+plane.gx*(P[k*4]-plane.x)+plane.gz*(P[k*4+2]-plane.z);
    // A sloping driveway may already be a metre above the arterial at
    // its second station. Its centreline cannot control the opposite lane.
    // Require a continuous, surveyed main carriageway at the shared node.
    if(datumOnly&&rd.datum&&!rd.roundabout&&through>rd._start&&through<rd._end&&
        group.length===2&&group.every(k=>k===through||roads[roadOf[k]].rank>rd.rank)){
      const side=group.find(k=>k!==through),link=roads[roadOf[side]];
      const dir=side===link._start?1:side===link._end?-1:0;
      if(dir&&link.datum&&!link.roundabout&&link.w<=rd.w+.25){
        const tx=dx/run,tz=dz/run,half=rd.w*.5;
        // A surveyed centreline keeps its longitudinal grade. The crossfall
        // limit for adjoining strips would flatten a steep through street
        // and force the mesh to recover the lost height at the two ends.
        const grade=clamp(measured,-.25,.25),gx=grade*tx,gz=grade*tz;
        const throughAt=k=>plane.y+gx*(P[4*k]-plane.x)+gz*(P[4*k+2]-plane.z);
        for(let k=side+dir;k>=link._start&&k<=link._end;k+=dir){
          const x=P[k*4]-plane.x,z=P[k*4+2]-plane.z;
          if(Math.hypot(x,z)>half+9)break;
          const along=x*tx+z*tz,lateral=z*tx-x*tz;
          if(Math.abs(lateral)<.45*Math.hypot(x,z))continue;
          const mismatch=Math.abs(P[4*k+1]-throughAt(k));
          if(mismatch>.12+.12*Math.max(0,Math.abs(lateral)-half)){
            plane.priority={tx,tz,half,gx,gz,side:Math.sign(lateral),
              span:Math.min(12,Math.max(half+2,Math.abs(along)+link.w+1))};
            // A short steep arm may reach the first untrimmed station
            // before there is room to reconnect. Extend the correction
            // onto that arm only, stopping at the next graph node.
            let previous=P[4*side+1],last=side;
            const adjusted=[];
            for(let j=side+dir;j>=link._start&&j<=link._end;j+=dir){
              if(pinned.has(j))break;
              const length=Math.abs(P[j*4+3]-P[side*4+3]);
              if(length>42)break;
              const across=Math.abs((P[4*j+2]-plane.z)*tx-(P[4*j]-plane.x)*tz);
              const old=P[j*4+1],reference=throughAt(j),ramp=Math.max(0,across-half);
              const cap=Math.abs(P[j*4+3]-P[last*4+3])*.255;
              const goal=length<half+5?reference+clamp(old-reference,-ramp*.216,ramp*.216):old;
              const next=clamp(goal,previous-cap,previous+cap);
              if(Math.abs(next-old)>1.35)break;
              adjusted.push([j,next]);
              if(length>=half+3&&Math.abs(next-old)<.002||j===link._start||j===link._end){
                for(const [station,height] of adjusted)P[station*4+1]=height;
                break;
              }
              last=j;previous=next;
            }
            break;
          }
        }
      }
    }
    for(const at of group){
      const road=roads[roadOf[at]],distance=P[at*4+3];
      // A plane from the adjacent junction must not move one copy of
      // a shared control on a sparsely sampled, distant road.
      const stopAtJoin=highwayPlane||road.roadProfile||road.profileAnchors?.has(at);
      let kLo=at,kHi=at;
      const reach=highwayPlane?42:12;
      while(kLo>road._start&&distance-P[kLo*4+3]<radius+reach){
        if(stopAtJoin&&kLo!==at&&pinned.has(kLo))break;
        kLo--;
      }
      while(kHi<road._end&&P[kHi*4+3]-distance<radius+reach){
        if(stopAtJoin&&kHi!==at&&pinned.has(kHi))break;
        kHi++;
      }
      // 每路一个 blend 常数：取渐出端（zone 边缘外样点）平面与找平中线失配最大处，
      // 混合带=失配/3%——权重沿路单调，不会因逐样点变带长而产生新波浪
      let miss=0;
      for(const k of [kLo,kHi]){
        if(Math.abs(P[k*4+3]-distance)>radius)miss=Math.max(miss,Math.abs(planeAt(k)-P[k*4+1]));
      }
      const blend=clamp(miss/.03,10,50);
      for(let k=kLo;k<=kHi;k++){
        if(stopAtJoin&&k!==at&&pinned.has(k))continue;
        const length=stopAtJoin?Math.max(1,Math.min(blend,Math.abs(P[(k<at?kLo:kHi)*4+3]-distance)-radius)):blend;
        apply(k,Math.abs(P[k*4+3]-distance),length);
      }
    }
    function apply(k,distance,blend){
      if(structureEnds.has(k)||distance>=(grades.get(k)?.distance??Infinity))return;
      grades.set(k,{plane,distance,weight:1-smooth(Math.max(distance-radius,0)/blend)});
    }
  }
  // Don't transfer an approach's elevation change to the last few
  // metres before a fixed bridge end or an adjacent junction.
  if(splits.size||highwayPlanes.size){
    const projected=k=>{
      const i=k*4,y=P[i+1],g=grades.get(k);
      if(!g||roads[roadOf[k]].datum)return y;
      const p=g.plane;
      return lerp(y,p.y+p.gx*(P[i]-p.x)+p.gz*(P[i+2]-p.z),g.weight);
    };
    const unsafe=new Set();
    for(const [k,{plane}] of grades){
      const r=roads[roadOf[k]],i=k*4,y=projected(k);
      // A side street must not steepen an already fitted main road.
      if(!splits.has(plane)&&!(highwayPlanes.has(plane)&&r.rank<=2))continue;
      for(const j of [k-1,k+1]){
        if(j<r._start||j>r._end)continue;
        const a=j*4,span=Math.hypot(P[a]-P[i],P[a+2]-P[i+2]);
        const cap=Math.max(.17*span,Math.abs(P[i+1]-P[a+1]))+.0001;
        if(Math.abs(y-projected(j))>cap)unsafe.add(plane);
        const other=grades.get(j)?.plane;
        if(other!==plane&&splits.has(other)&&Math.abs(y-P[a+1])>cap)unsafe.add(plane);
      }
    }
    if(unsafe.size)for(const [k,g] of grades)if(unsafe.has(g.plane))grades.delete(k);
  }
  // Two close intersection planes can leave a single steep step between
  // them. Scale the correction over the entire free span together. Keep
  // both graph nodes and the original slope on steeper surveyed streets.
  const change=k=>{
    const g=grades.get(k);
    if(!g||!g.distance)return 0;
    const p=g.plane,i=k*4;
    return g.weight*(p.y+p.gx*(P[i]-p.x)+p.gz*(P[i+2]-p.z)-P[i+1]);
  };
  for(const [k,g] of grades){
    const r=roads[roadOf[k]];
    if(!r.roadProfile||r.datum||!g.distance||k>r._start&&grades.get(k-1)?.distance)continue;
    const max=r.rank===0?.105:r.rank<=2?.17:r.rank<=4?.20:.26;
    let last=k,scale=1;
    while(last<r._end&&grades.get(last+1)?.distance)last++;
    for(let j=Math.max(k,r._start+1);j<=Math.min(last+1,r._end);j++){
      const i=4*j,old=P[i+1]-P[i-3],extra=change(j)-change(j-1);
      const cap=Math.max(Math.abs(old),max*(P[i+3]-P[i-1]));
      if(Math.abs(old+extra)>cap)scale=Math.min(scale,(cap-Math.sign(extra)*old)/Math.abs(extra));
    }
    if(scale<1)for(let j=k;j<=last;j++)grades.get(j).weight*=scale;
  }
  for(const [k,{plane,weight}] of grades){
    if(due?.())yield;
    // Crossfall still applies at the edges. Never extrapolate a junction
    // plane onto a surveyed centerline or switch it to a neighbouring plane.
    if(roads[roadOf[k]].datum)continue;
    const i=k*4;
    P[i+1]=lerp(P[i+1],plane.y+plane.gx*(P[i]-plane.x)+plane.gz*(P[i+2]-plane.z),weight);
  }
  return grades;
}

// Keep the common OSM navigation node. Each branch gets only its share of
// the parent cross-section, with its own centre, tangent and inner shoulder.
function cityPlanDivision(P,arms,plans,continuations,driveways,nz){
  // A divided one-way bridge can continue into two surface ramps.
  // Keep their OSM node for navigation and divide only the visible lanes.
  const ramp=nz&&arms.length===3&&arms.filter(a=>a.rd.structure===1).length===1&&
    arms.every(({rd:r})=>!r.datum&&r.oneway&&r.rank===1&&!r.fixedProfile&&!r.passage&&!r.surveyed);
  if(arms.length!==3||arms.some(a=>(!ramp&&!a.rd.datum)||a.rd.structure<0||
     Math.abs(P[4*a.i+1]-P[4*arms[0].i+1])>.01||
     a.i!==a.rd._start&&a.i!==a.rd._end))return false;
  const parent=arms.find(a=>!a.rd.oneway)||arms.find(a=>arms.every(b=>a===b||b.dir!==a.dir));
  if(!parent||ramp&&(parent.rd.structure!==1||parent.rd.lanes<3))return false;
  const branches=arms.filter(a=>a!==parent);
  if(branches[0].rd===branches[1].rd||branches.some(a=>!a.rd.oneway||a.rd===parent.rd||
      a.dx*parent.dx+a.dz*parent.dz>-.80))return false;
  if(ramp&&!branches.some(a=>a.rd.lanes===1))return false;
  const parallel=branches[0].dir===branches[1].dir;
  if(!parallel&&parent.rd.oneway)return false;
  // A short way can lack a one-way tag. Infer the pavement layout only
  // when the far end continues in that direction. Never change routing.
  if(parallel&&!parent.rd.oneway){
    const farEnd=parent.dir>0?parent.rd._end:parent.rd._start;
    if(!continuations.has(farEnd)||branches[0].dir!==-parent.dir)return false;
  }
  const lanes=branches[0].rd.lanes+branches[1].rd.lanes,total=branches[0].rd.w+branches[1].rd.w;
  // A shallow motorway exit can add one deceleration lane.
  // The Terrace: northbound keeps one lane while the two southbound
  // lanes converge to one. Give each direction half the undivided road.
  const terrace=nz&&!parallel&&parent.rd.id===106850264&&parent.rd.lanes===2&&
    branches.some(a=>a.rd.id===1160162789&&a.rd.lanes===1)&&
    branches.some(a=>a.rd.id===1160162790&&a.rd.lanes===2);
  const gain=terrace||parallel&&parent.rd.oneway&&parent.rd.lanes>=2&&lanes===parent.rd.lanes+1&&
    branches.some(a=>a.rd.lanes===1)&&arms.every(a=>!a.rd.structure&&a.rd.rank<=5)&&
    branches.every(a=>a.dx*parent.dx+a.dz*parent.dz<-.94);
  if(!gain&&(parent.rd.lanes<lanes||parent.rd.lanes>lanes+(parallel?0:1)||
     parent.rd.w<total*.8||parent.rd.w>total*1.4))return false;
  const tx=-parent.dx,tz=-parent.dz,rx=tz,rz=-tx,x=P[4*parent.i],z=P[4*parent.i+2];
  const dist=(a,k)=>Math.abs(P[4*k+3]-P[4*a.i+3]);
  const lateral=k=>(P[4*k]-x)*rx+(P[4*k+2]-z)*rz;
  for(const a of branches){
    a.stop=a.dir===1?a.rd._end:a.rd._start;
    // A driveway inside a one-way split is a tap on its host lane. It
    // cannot separate the two running lanes. Carry its endpoint with the
    // continuous pavement and stop at the next through junction instead.
    for(const k of a.rd.anchors)if((k-a.i)*a.dir>0&&dist(a,k)<dist(a,a.stop)&&
      !(parallel&&driveways.has(k)))a.stop=k;
    // A deceleration lane needs a straight run before the next turn.
    // Do not pull an already tight slip road across its own inside kerb.
    if(gain){
      if(dist(a,a.stop)<28)return false;
      for(let k=a.i;k!==a.stop&&dist(a,k)<28;k+=a.dir){
        const u=4*k,v=4*(k+a.dir),dx=P[v]-P[u],dz=P[v+2]-P[u+2];
        if(dx*tx+dz*tz<.86*Math.hypot(dx,dz))return false;
      }
    }
    let probe=a.i;
    while(probe!==a.stop&&dist(a,probe)<18)probe+=a.dir;
    a.side=lateral(probe);
  }
  // Even when a short stub cannot be offset, never widen either branch
  // to the width of both carriageways.
  if(branches.some(a=>dist(a,a.stop)<10)||Math.abs(branches[0].side-branches[1].side)<.4)return true;
  branches.sort((a,b)=>a.side-b.side);
  const median=parallel?0:clamp(parent.rd.w-total,0,3.5);
  plans.push({parent,branches,median,total,tx,tz,rx,rz,dist,lateral,gain});
  return true;
}

function cityDivideLanes(P,plans,sections){
  // Both ends can be forks. Plan from the original survey and stop before
  // any intervening anchor or a transition coming from the opposite end.
  const starts=new Set();
  for(const plan of plans)for(const a of plan.branches)starts.add(a.i);
  for(const {parent,branches,median,total,tx,tz,rx,rz,dist,lateral,gain} of plans){
    const together=branches[0].dir===branches[1].dir;
    const span=Math.min(together?85:48,...branches.map(a=>dist(a,a.stop)*(starts.has(a.stop)?.5:1)));
    const shared=a=>a.rd.lanes-(gain&&a.rd.lanes>1?1:0);
    const width=(a,t)=>lerp(gain?parent.rd.w*shared(a)/parent.rd.lanes:a.rd.w*(parent.rd.w-median)/total,a.rd.w,t);
    sections.set(parent.i,{tx:-tx*parent.dir,tz:-tz*parent.dir,width:parent.rd.w});
    for(const [index,a] of branches.entries()){
      const sign=index===0?-1:1,b=branches[1-index];
      let next=b.i+b.dir;
      for(let k=a.i;k!==a.stop;k+=a.dir){
        const d=dist(a,k);
        if(d>=span)break;
        while(next!==b.stop&&dist(b,next)<d)next+=b.dir;
        const prev=next-b.dir;
        const f=clamp((d-dist(b,prev))/Math.max(.01,dist(b,next)-dist(b,prev)),0,1);
        const other=lerp(lateral(prev),lateral(next),f),natural=lateral(k);
        const t=smooth(Math.min(1,d/(gain?Math.min(span,38):span))),w=width(a,t),mate=width(b,t);
        const separation=sign*(natural-other),half=(w+mate)*.5;
        const gap=Math.max(median*(1-t),separation-half);
        // Preserve the full lane width until the surveyed lines separate.
        // Do not fade the correction out while asphalt still overlaps.
        const shift=sign*(half+gap-separation)*(mate+gap)/(w+mate+2*gap);
        const section={width:w,lanes:gain?lerp(shared(a),a.rd.lanes,t):null,inner:-sign*a.dir,shoulder:Math.min(CITY_SHOULDER_WIDTH,gap*.5),
          taper:smooth(Math.min(1,d/Math.min(span,20))),
          tx:d===0?tx*a.dir:null,tz:d===0?tz*a.dir:null,
          x:P[4*k]+rx*shift,z:P[4*k+2]+rz*shift};
        // Number the lanes from the left in travel direction. The branch
        // whose inside edge is on its left follows the other branch.
        if(!d&&together&&parent.rd.oneway&&!gain){
          section.parent=parent.i;
          section.laneBase=section.inner>0?b.rd.lanes:0;
        }
        sections.set(k,section);
      }
    }
    if(together||median<.01)citySharedPavement(P,branches,sections,tx,tz,dist);
  }
}

// A pair of shallow branches may share pavement for tens of metres.
// Use a common cross-section while their elevations and stations agree.
// Keep bridge clearance controls and unrelated crossing levels untouched.
function citySharedPavement(P,[a,b],sections,tx,tz,dist){
  if(a.rd.structure||b.rd.structure)return;
  const points=[];
  let i=a.i,j=b.i;
  while(i!==a.stop&&j!==b.stop){
    const A=sections.get(i),B=sections.get(j);
    if(!A||!B||A.shoulder||B.shoulder)break;
    const da=dist(a,i),db=dist(b,j);
    // Match by distance. Matching sample indices compresses the last
    // segment when one branch has an extra survey vertex.
    if(da<db&&dist(a,i+a.dir)-db<db-da){i+=a.dir;continue}
    if(db<da&&dist(b,j+b.dir)-da<da-db){j+=b.dir;continue}
    if(Math.abs(P[4*i+1]-P[4*j+1])>.29+.06*Math.abs(da-db))break;
    const x=(A.x+B.x)*.5,z=(A.z+B.z)*.5,y=(P[4*i+1]+P[4*j+1])*.5;
    points.push({i,j,A,B,x,z,y});
    i+=a.dir;j+=b.dir;
  }
  for(const [n,p] of points.entries()){
    let ux=tx,uz=tz;
    if(n){
      const prev=points[n-1],next=points[n+1]||p;
      const dx=next.x-prev.x,dz=next.z-prev.z,run=Math.hypot(dx,dz);
      if(run<.1)break;
      ux=dx/run;uz=dz/run;
    }
    const {A,B,x,z,y}=p,half=(A.width+B.width)*.25;
    A.x=x-uz*half;A.z=z+ux*half;B.x=x+uz*half;B.z=z-ux*half;
    A.tx=ux*a.dir;A.tz=uz*a.dir;B.tx=ux*b.dir;B.tz=uz*b.dir;
    A.y=B.y=y;
    // An unmatched intermediate sample lies on the common edge, too.
    if(!n)continue;
    const prev=points[n-1];
    for(const [arm,lo,hi] of [[a,prev.i,p.i],[b,prev.j,p.j]]){
      const L=sections.get(lo),H=sections.get(hi);
      for(let k=lo+arm.dir;k!==hi;k+=arm.dir){
        const s=sections.get(k),f=(dist(arm,k)-dist(arm,lo))/(dist(arm,hi)-dist(arm,lo));
        s.width=lerp(L.width,H.width,f);
        s.y=lerp(L.y,H.y,f);
        const vx=lerp(L.tx,H.tx,f),vz=lerp(L.tz,H.tz,f),length=Math.hypot(vx,vz)||1;
        s.tx=vx/length;s.tz=vz/length;
        const edgeX=v=>v.x+v.tz*v.inner*v.width*.5,edgeZ=v=>v.z-v.tx*v.inner*v.width*.5;
        s.x=lerp(edgeX(L),edgeX(H),f)-s.tz*s.inner*s.width*.5;
        s.z=lerp(edgeZ(L),edgeZ(H),f)+s.tx*s.inner*s.width*.5;
      }
    }
  }
  // A new common elevation must not be absorbed over one short interval.
  // Fade it along each free approach, ending before the next pinned node.
  const last=points.at(-1);
  if(!last||last.A.y==null)return;
  for(const [arm,k] of [[a,last.i],[b,last.j]]){
    const delta=last.y-P[4*k+1];
    if(Math.abs(delta)<.001)continue;
    const run=Math.min(16,dist(arm,arm.stop)-dist(arm,k));
    for(let i=k+arm.dir;i!==arm.stop;i+=arm.dir){
      const s=sections.get(i),d=dist(arm,i)-dist(arm,k);
      if(!s||s.y!=null||d>=run)break;
      s.correction=delta*(1-smooth(d/run));
    }
  }
}

// 普通变宽先按切线配对连续方向，再把较窄一侧渐变到较宽一侧的断面。

function cityJunctionWidths(P,roadOf,roads,junctions,nz=false){
  return cityWidthSteps(P,roadOf,roads,junctions,null,nz).next().value;
}
function* cityWidthSteps(P,roadOf,roads,junctions,due,nz=false){
  const joins=[],divisions=[],sections=new Map(),continuations=new Set(),driveways=new Map(),links=new Map();
  for(const group of junctions.values()){
    if(due?.())yield;
    if(group.length!==2)continue;
    const [i,j]=group,a=roads[roadOf[i]],b=roads[roadOf[j]];
    if(a.datum&&b.datum&&!a.structure&&!b.structure){
      if(i!==a._start&&i!==a._end&&b.rank>=7&&(j===b._start||j===b._end))driveways.set(i,j);
      if(j!==b._start&&j!==b._end&&a.rank>=7&&(i===a._start||i===a._end))driveways.set(j,i);
    }
    if(!a.datum||!b.datum||a.lanes!==b.lanes||!!a.oneway===!!b.oneway||
       a.structure<0||b.structure<0||Math.abs(P[4*i+1]-P[4*j+1])>.01)continue;
    if(i===a._start&&j===b._end||j===b._start&&i===a._end)continuations.add(a.oneway?j:i);
  }
  for(const group of junctions.values()){
    if(due?.())yield;
    if(group.length<2)continue;
    // The entering road does not widen the circulating carriageway.
    if(group.some(i=>roads[roadOf[i]].roundabout))continue;
    const arms=[];
    for(const i of group){
      const rd=roads[roadOf[i]];
      for(const dir of [-1,1]){
        const j=i+dir;
        if(j<rd._start||j>rd._end)continue;
        const dx=P[j*4]-P[i*4],dz=P[j*4+2]-P[i*4+2],d=Math.hypot(dx,dz);
        if(d<.5)continue;
        arms.push({i,rd,dir,dx:dx/d,dz:dz/d});
      }
    }
    if(arms.length<2||cityPlanDivision(P,arms,divisions,continuations,driveways,nz))continue;
    const pairs=[];
    for(let a=0;a<arms.length;a++)for(let b=a+1;b<arms.length;b++){
      const A=arms[a],B=arms[b];
      const alignment=A.dx*B.dx+A.dz*B.dz;
      if(alignment>-.72)continue; // 只配接近直行的 arms；分叉口仍保留自己的路宽
      pairs.push({a,b,score:1+alignment+(A.rd===B.rd?-.25:0)+Math.abs(A.rd.rank-B.rd.rank)*.025
        +(A.rd.label===B.rd.label?0:.01)});
    }
    pairs.sort((a,b)=>a.score-b.score);
    const used=new Set();
    for(const pair of pairs){
      if(used.has(pair.a)||used.has(pair.b))continue;
      used.add(pair.a);used.add(pair.b);
      const A=arms[pair.a],B=arms[pair.b];
      // 同一条 way 在真实交叉口直行：它占住配对，避免误把对向支路当成主路延续。
      if(A.rd===B.rd)continue;
      const gap=Math.abs(P[A.i*4+1]-P[B.i*4+1]);
      if(gap>1.2)continue;
      if(A.rd.structure!==B.rd.structure){
        if(!A.rd.datum||!B.rd.datum||A.rd.structure<0||B.rd.structure<0||gap>.01||
           arms.length!==2||A.rd.oneway&&B.rd.oneway&&A.dir===B.dir)continue;
      }
      // A lane transition often spans multiple short OSM ways. Only pass
      // its profile through a true degree-two continuation, never a fork.
      if(arms.length===2&&A.rd.datum&&B.rd.datum&&gap<.03&&
         A.rd.structure===0&&B.rd.structure===0&&
         Math.hypot(P[4*A.i]-P[4*B.i],P[4*A.i+2]-P[4*B.i+2])<.03){
        links.set(A.i,B);links.set(B.i,A);
      }
      if(Math.abs(A.rd.w-B.rd.w)<.2&&Math.abs(A.rd.lanes-B.rd.lanes)<.1)continue;
      const radius=clamp(24+Math.abs(A.rd.w-B.rd.w)*1.5,24,42);
      joins.push({A,B,width:Math.max(A.rd.w,B.rd.w),lanes:Math.max(A.rd.lanes,B.rd.lanes),radius});
    }
  }
  if(!joins.length&&!divisions.length)return null;
  if(divisions.length)cityDivideLanes(P,divisions,sections);
  const influence=new Float32Array(roadOf.length),widthMean=new Float32Array(roadOf.length),laneMean=new Float32Array(roadOf.length);
  for(const {A,B,width,lanes,radius} of joins){
    for(let arm of [A,B]){
      let distance=0;
      const seen=new Set();
      while(arm&&distance<radius&&!seen.has(arm.i)){
        seen.add(arm.i);
        const rd=arm.rd,anchor=arm.i,d0=P[anchor*4+3],end=arm.dir>0?rd._end:rd._start;
        for(let k=anchor;;k+=arm.dir){
          const d=distance+Math.abs(P[k*4+3]-d0);
          if(d>=radius)break;
          const weight=1-smooth(d/radius);
          const w=lerp(rd.w,width,weight),n=lerp(rd.lanes,lanes,weight);
          // The widest overlapping taper wins, even on a very short link.
          // Equal weights on both sides of a join must give one cross-section.
          if(w>widthMean[k]){
            influence[k]=1;widthMean[k]=w;laneMean[k]=n;
          }
          if(k===end)break;
        }
        distance+=Math.abs(P[end*4+3]-d0);
        arm=links.get(end);
      }
    }
  }
  for(const [i,other] of links){
    const j=other.i;
    if(i>j||!influence[i]&&!influence[j])continue;
    const a=roads[roadOf[i]],b=other.rd;
    widthMean[i]=widthMean[j]=Math.max(widthMean[i],widthMean[j],a.w,b.w);
    laneMean[i]=laneMean[j]=Math.max(laneMean[i],laneMean[j],a.lanes,b.lanes);
    influence[i]=influence[j]=1;
  }
  for(const [k,s] of sections){
    // Keep the inner edge fixed when the other end of a short branch
    // needs a wider approach. Add the extra pavement on the outside.
    influence[k]*=s.taper||0;
    if(s.x==null)continue;
    const extra=(widthMean[k]-s.width)*influence[k];
    if(s.y!=null){
      s.x-=s.tz*s.inner*extra*.5;
      s.z+=s.tx*s.inner*extra*.5;
      P[4*k+1]=s.y;
    }else if(s.correction)P[4*k+1]+=s.correction;
    s.width+=extra;
    P[4*k]=s.x;P[4*k+2]=s.z;
  }
  // Carry the driveway endpoint with its host lane. Other junctions
  // remain hard stops for the division, including any through street.
  for(const [k,j] of driveways){
    if(!sections.has(k)||sections.has(j))continue;
    P[4*j]=P[4*k];P[4*j+1]=P[4*k+1];P[4*j+2]=P[4*k+2];
  }
  return {influence,widthMean,laneMean,sections};
}

function cityRoadHeight(sample,x,z){
  const grade=sample.grade;
  const dx=x-sample.p.x,dz=z-sample.p.z;
  let height=sample.p.y+(grade?grade.weight*(grade.plane.gx*dx+grade.plane.gz*dz):0);
  if(sample.boundary){
    const change=sample.boundary.offsets.get(sample.index);
    if(change)height+=lerp(change[0],change[1],clamp(.5+(dx*sample.r.x+dz*sample.r.z)/sample.w,0,1));
  }
  return height;
}

// Parallel bores and opposite one-way carriageways share the available
// space between their paved edges. Do not shrink the travel lanes.
function* cityStructureVerges(positions,spatial,roads,owners,widths,due){
  const track={positions,spatial},P=positions,near=[],verges=new Map();
  const bins=spatial.boreSpans=new Map();
  const divided=r=>r.datum&&r.oneway&&!r.roundabout&&r.structure===0;
  const width=(k,r)=>widths?.sections.get(k)?.width??
    (widths?.influence[k]?lerp(r.w,widths.widthMean[k],widths.influence[k]):r.w);
  function cap(k,side,width){
    const key=k*2+(side>0?1:0);
    verges.set(key,Math.min(width,verges.get(key)??CITY_SHOULDER_WIDTH));
  }
  for(const r of roads){
    if(!r.boreEnds&&!r.boreApproach&&!divided(r))continue;
    for(let k=r._start;k<=r._end;k++){
      if(due?.())yield;
      const tunnel=r.boreEnds||r.boreApproach?.has(k)||r.boreApproach?.has(k-1);
      if(!tunnel&&!divided(r))continue;
      const i=4*k,x=P[i],z=P[i+2],a=k===r._start?i:i-4,b=k===r._end?i:i+4;
      if(k<r._end&&(r.boreEnds||r.boreApproach?.has(k))){
        const key=(Math.floor(z/CITY_CELL)-spatial.z0)*spatial.nx+Math.floor(x/CITY_CELL)-spatial.x0;
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push({i:k,road:r});
      }
      const dx=P[b]-P[a],dz=P[b+2]-P[a+2],len=Math.hypot(dx,dz);
      if(len<.01)continue;
      for(const j of citySamplesNear(x,z,spatial.maxSpan+r.w*.5+28,near,track)){
        const other=roads[owners[j]];
        if(r===other||j>=other._end||other.structure>0)continue;
        const m=j*4,ex=P[m+4]-P[m],ez=P[m+6]-P[m+2],run=Math.hypot(ex,ez);
        if(run<.01)continue;
        const split=widths?.sections.has(k)||widths?.sections.has(j)||widths?.sections.has(j+1);
        if(Math.abs(ex*dx+ez*dz)<(tunnel ? .8 : split ? .75 : .86)*len*run)continue;
        if(!tunnel&&(!other.datum||other.structure!==0||other.roundabout))continue;
        const t=((x-P[m])*ex+(z-P[m+2])*ez)/(run*run);
        if(t<0||t>1)continue;
        const rise=Math.abs(lerp(P[m+1],P[m+5],t)-P[i+1]);
        if(rise>(tunnel?CITY_TUNNEL_COVER:split?1.25:.8))continue;
        const u=P[m]+ex*t-x,v=P[m+2]+ez*t-z,dist=Math.hypot(u,v);
        const first=width(k,r),second=lerp(width(j,other),width(j+1,other),t);
        if(dist<.5*Math.max(first,second))continue;
        const gap=dist-(first+second)*.5;
        // Do not use up the whole median with two shoulders, especially
        // where a slip lane climbs away from the adjacent carriageway.
        const bank=tunnel ? .12 : Math.max(.12,Math.min(1.8,rise*2.5));
        if(gap>=2*CITY_SHOULDER_WIDTH+bank)continue;
        const room=Math.max(0,(gap-bank)*.5);
        cap(k,u*dz-v*dx,room);
        cap(j,v*ex-u*ez,room);
        cap(j+1,v*ex-u*ez,room);
      }
    }
  }
  for(const [i,s] of widths?.sections||[]){
    if(!s.inner)continue;
    const cap=verges.get(i*2+(s.inner>0?1:0));
    if(cap!=null)s.shoulder=Math.min(s.shoulder,cap);
  }
  return verges;
}

function citySamples(positions,roadOf,levels,roads,junctions,grades=null,widths=null,spatial=null){
  return citySampleSteps(positions,roadOf,levels,roads,junctions,grades,widths,spatial).next().value;
}
function* citySampleSteps(positions,roadOf,levels,roads,junctions,grades,widths,spatial,due){
  // Final common boundary before physics, intersections and rendering.
  if(roads.manualProfiles)restoreRoadOverrides(roads,positions,levels,junctions,widths,grades);
  const portalWidths=new Map();
  // Keep the same bounded FIFO for sample objects. During a junction
  // rebuild millions of indexed reads revisit a small set of stations.
  // Slot zero denotes a miss and a reused slot evicts exactly one index.
  const cache=new Array(26000),order=new Uint32Array(cache.length);
  const slots=new Uint16Array(roadOf.length);
  let cursor=0;
  const transition=24;
  function approach(i,dir,remaining,bore){
    const r=roads[roadOf[i]];
    if(r.manualProfile||r.structure!==0)return;
    const start=positions[4*i+3];
    const taper=(k,d)=>{
      if(!bore||d<=0)return;
      const weight=smooth(d/transition);
      if(weight>(portalWidths.get(k)?.weight||0))portalWidths.set(k,{bore,weight});
    };
    taper(i,remaining);
    for(let k=i;k+dir>=r._start&&k+dir<=r._end;k+=dir){
      (r.boreApproach??=new Set()).add(Math.min(k,k+dir));
      const j=k+dir,left=remaining-Math.abs(positions[4*j+3]-start);
      if(left<=0)return;
      const group=junctions.get(j);
      if(!group||group.length===2&&group.every(n=>roads[roadOf[n]].structure===0))taper(j,left);
      if(!group)continue;
      if(group.length===2&&left<remaining&&(j===r._start||j===r._end)){
        const other=group[0]===j?group[1]:group[0],next=roads[roadOf[other]];
        if(next!==r)approach(other,other===next._start?1:-1,left,bore);
      }
      return;
    }
  }
  for(const rd of roads){
    if(!rd.mappedTunnel)continue;
    // A through way may be split at a label, speed or lane change. An
    // empty array still denotes a lined section between two other bores.
    rd.boreEnds=[rd._start,rd._end].filter(k=>!junctions.get(k)?.some(j=>
      j!==k&&roads[roadOf[j]].mappedTunnel&&Math.abs(positions[j*4+1]-positions[k*4+1])<.6));
    for(const k of rd.boreEnds)for(const j of junctions.get(k)||[]){
      if(k===j||Math.abs(positions[4*j+1]-positions[4*k+1])>.6)continue;
      const link=roads[roadOf[j]];
      // Only a two-arm continuation inherits the tunnel cross-section.
      // A side street at a portal still needs its full junction footprint.
      const target=junctions.get(k).length===2&&(j===link._start||j===link._end)?rd:null;
      if(j<link._end)approach(j,1,transition,target);
      if(j>link._start)approach(j,-1,transition,target);
    }
  }
  const verges=spatial?yield* cityStructureVerges(positions,spatial,roads,roadOf,widths,due):null;
  const tangent=i=>{
    const rd=roads[roadOf[i]],j=4*i;
    let a=j,b=j;
    // Quantisation can place two distinct OSM nodes on the same point.
    // Look past duplicates so the incident strip has a nonzero normal.
    while(a>rd._start*4&&positions[a]===positions[j]&&positions[a+2]===positions[j+2])a-=4;
    while(b<rd._end*4&&positions[b]===positions[j]&&positions[b+2]===positions[j+2])b+=4;
    if(positions[a]===positions[b]&&positions[a+2]===positions[b+2])b=j;
    return new T.Vector3(positions[b]-positions[a],0,positions[b+2]-positions[a+2]).normalize();
  };
  let intersections=null,ready=false;
  const vergeAt=k=>{
    const a=verges?.get(k),b=intersections?.verges.get(k);
    return a==null?b:b==null?a:Math.min(a,b);
  };
  function between(b){
    if(!b||b.index!==this.index+1||b.road!==this.road)return null;
    if(this.inner===undefined)this.inner=RallyRuntime.roadSections(this,b);
    return this.inner;
  }
  const samples=new Proxy({length:roadOf.length},{
    get(target,key){
      if(key==='length')return target.length;
      if(typeof key!=='string')return undefined;
      const i=+key;
      if(!Number.isInteger(i)||i<0||i>=target.length)return undefined;
      if(slots[i])return cache[slots[i]-1];
      const base=i*4,road=roadOf[i],rd=roads[road],t=tangent(i);
      const group=junctions.get(i),section=widths?.sections?.get(i);
      let grade=section?.y!=null?null:grades?.get(i);
      if(section?.tx!=null)t.set(section.tx,0,section.tz);
      else if(group?.length>=2){
        let next=null,alignment=.85;
        for(const j of group){
          if(j===i||roads[roadOf[j]]===rd)continue;
          const other=roads[roadOf[j]];
          const gap=Math.abs(positions[j*4+1]-positions[base+1]);
          if(gap>1.2)continue;
          if(other.structure!==rd.structure){
            if(gap>.01)continue;
            if(other.structure<0||rd.structure<0){
              // Aligned, surveyed portals need the exact same transverse
              // edge on both sides. Never align unrelated crossing roads.
              if(!(rd.mappedTunnel||other.mappedTunnel||rd.datum&&other.datum)||group.length!==2||
                 i!==rd._start&&i!==rd._end||j!==other._start&&j!==other._end||
                 Math.max(rd.structure,other.structure)!==0)continue;
            }
          }
          const candidate=tangent(j),dot=t.dot(candidate),a=Math.abs(dot);
          // A sharp bend right at a portal still has a shared transverse
          // edge. Compare the two outward tangents, including reversed ways.
          if(group.length===2&&(rd.mappedTunnel||other.mappedTunnel)&&
             (i===rd._start||i===rd._end)&&(j===other._start||j===other._end)&&
             dot*((i===rd._start)===(j===other._start)?1:-1)<-.1)alignment=.1;
          if(a>alignment){alignment=a;next=dot<0?candidate.negate():candidate}
        }
        if(next){
          t.add(next).normalize();
          // A way boundary is one physical cross-section. A fading
          // plane on just one side must not tilt half of the seam.
          if(spatial&&!section&&group.length===2&&!rd.structure&&(i===rd._start||i===rd._end)){
            const j=i===group[0]?group[1]:group[0],other=roads[roadOf[j]];
            if(!other.structure&&!widths?.sections?.has(j)&&(j===other._start||j===other._end)){
              const a=grades?.get(group[0]),b=grades?.get(group[1]);
              grade=b&&(!a||b.distance<a.distance)?b:a;
            }
          }
        }
      }
      const blend=widths?.influence[i]||0;
      // Keep sub-centimetre precision at a shared edge in large national coordinates.
      const sample={p:new T.Vector3(section?.x??positions[base],positions[base+1],section?.z??positions[base+2]),
        t,r:new T.Vector3(t.z,0,-t.x),road,roundabout:rd.roundabout,
        w:section?.width??(blend?lerp(rd.w,widths.widthMean[i],blend):rd.w),section,
        lanes:section?.lanes??(blend?lerp(rd.lanes,widths.laneMean[i],blend):rd.lanes),
        patch:intersections?.patches.get(i),leftVerge:vergeAt(2*i),rightVerge:vergeAt(2*i+1),
        grade,surf:'tarmac',length:positions[base+3],
        // A surveyed deck ends at its mapped abutment. The height threshold
        // only distinguishes estimated bridge approaches from real spans.
        deck:rd.datum?rd.structure===1:!rd.mappedTunnel&&levels[i]>250&&!rd.groundApproach,level:levels[i]*.01,cut:0};
      const portal=portalWidths.get(i);
      if(!rd.manualProfile&&portal&&!section){
        sample.w=lerp(sample.w,portal.bore.w,portal.weight);
        sample.lanes=lerp(sample.lanes,portal.bore.lanes,portal.weight);
      }else if(rd.widthProfile&&(!sample.deck||rd.structure===1)&&!group&&!section&&!sample.grade&&!sample.patch&&!blend){
        const profile=RallyRuntime.pavementWidth(rd.widthProfile,sample.p.x,sample.p.z,sample.w);
        if(profile){
          sample.w=profile.width;
          if(!sample.deck)sample.verge=lerp(CITY_SHOULDER_WIDTH,.3,profile.weight);
          if(sample.w<4.6)sample.lanes=1;
        }
      }
      // 路口裁剪结束后再细分。保护共享横断面、分合流、结构出入口与固定的连接点。
      if(ready&&spatial){
        sample.index=i;
        const {patches,verges}=intersections;
        const before=i>rd._start?patches.get(i-1):null;
        if(!before&&sample.patch?.complex||before?.complex&&!sample.patch)sample.boundary=sample.patch||before;
        // A connected way (including a bridge abutment) may own the
        // first strip beyond this cut. It needs the same endpoint offsets.
        if(group?.length===2&&!sample.patch&&!before&&(i===rd._start||i===rd._end)){
          const j=group[0]===i?group[1]:group[0],other=roads[roadOf[j]];
          const patch=j===other._start?patches.get(j):j===other._end?patches.get(j-1):null;
          if(patch?.complex&&Math.abs(positions[4*j+1]-sample.p.y)<.01)sample.boundary=patch;
        }
        if(!rd.structure&&!sample.deck&&!rd.openApproach&&!rd.ring){
          sample.between=between;
          // Preserve both ends of the first free strip. Moving the next
          // station after trimming can fold it back across the cut.
          if(!rd.manualProfile&&i>rd._start&&i<rd._end&&!group&&!section&&!sample.grade&&!sample.patch&&!before&&
             !junctions.has(i-1)&&!junctions.has(i+1)&&!patches.has(i+1)&&
             (i<rd._start+2||!patches.has(i-2))&&!verges.has(2*i)&&!verges.has(2*i+1)){
            RallyRuntime.fitRoadStation(sample,positions,i,rd.denseTerrain?rd:null);
          }
        }
      }
      // Last writer for both junction construction and lazy cache refills.
      if(rd.manualProfile){
        const {spec,stations}=rd.manualProfile,k=(i-rd._start)*5;
        sample.p.set(positions[base],positions[base+1],positions[base+2]);
        sample.w=spec.w;sample.lanes=spec.lanes;
        sample.deck=spec.structure===1;sample.level=stations[k+4]*.01;
        sample.grade=null;
      }
      if(cache[cursor])slots[order[cursor]]=0;
      order[cursor]=i;
      slots[i]=cursor+1;
      cache[cursor]=sample;
      cursor=(cursor+1)%cache.length;
      return sample;
    }
  });
  if(spatial||grades&&roads.some(r=>r.datum||r.roundabout)){
    intersections=yield* cityIntersectionSteps(samples,roads,junctions,due,!!spatial);
    cache.fill(null);
    slots.fill(0);
    cursor=0;
  }
  ready=true;
  return samples;
}

function citySpatialIndex(positions,bounds,roadOf){
  return citySpatialSteps(positions,bounds,roadOf).next().value;
}
function* citySpatialSteps(positions,bounds,roadOf,due){
  const x0=Math.floor(bounds[0]/CITY_CELL)-3,z0=Math.floor(bounds[1]/CITY_CELL)-3;
  const nx=Math.floor(bounds[2]/CITY_CELL)-x0+4,nz=Math.floor(bounds[3]/CITY_CELL)-z0+4;
  const starts=new Uint32Array(nx*nz+1),entries=new Uint32Array(positions.length/4);
  const cell=i=>(Math.floor(positions[i+2]/CITY_CELL)-z0)*nx+Math.floor(positions[i]/CITY_CELL)-x0;
  // 接触检测从起点取整段三角形。记录同路相邻点的最大轴向跨度，排除跨路跳变。
  let maxSpan=0;
  for(let i=0;i<positions.length;i+=4){
    if(!(i%4096)&&due?.())yield;
    starts[cell(i)+1]++;
    if(i&&roadOf&&roadOf[i/4]===roadOf[i/4-1])
      maxSpan=Math.max(maxSpan,Math.abs(positions[i]-positions[i-4]),Math.abs(positions[i+2]-positions[i-2]));
  }
  for(let i=1;i<starts.length;i++){
    if(!(i%16384)&&due?.())yield;
    starts[i]+=starts[i-1];
  }
  const next=starts.slice();
  for(let i=0;i<positions.length;i+=4){
    if(!(i%4096)&&due?.())yield;
    entries[next[cell(i)]++]=i/4;
  }
  return {x0,z0,nx,nz,starts,entries,maxSpan};
}

function citySamplesNear(x,z,radius,out,track=game.track){
  const {x0,z0,nx,nz,starts,entries}=track.spatial,P=track.positions;
  const r=radius||SAMPLE_CELL;
  const left=Math.max(0,Math.floor((x-r)/CITY_CELL)-x0),right=Math.min(nx-1,Math.floor((x+r)/CITY_CELL)-x0);
  const top=Math.max(0,Math.floor((z-r)/CITY_CELL)-z0),bottom=Math.min(nz-1,Math.floor((z+r)/CITY_CELL)-z0);
  out.length=0;
  for(let row=top;row<=bottom;row++){
    for(let col=left;col<=right;col++){
      const k=row*nx+col;
      for(let p=starts[k];p<starts[k+1];p++){
        const i=entries[p],j=i*4;
        if(Math.abs(P[j]-x)<=r&&Math.abs(P[j+2]-z)<=r)out.push(i);
      }
    }
  }
  return out;
}

function cityFitStructures(positions,levels,roadOf,roads,junctionBySample,spatial,survey,lift,nz=false){
  const track={positions,spatial};
  const nearby=(i,out)=>{
    const a=i*4,x=(positions[a]+positions[a+4])*.5,z=(positions[a+2]+positions[a+6])*.5;
    const radius=spatial.maxSpan+Math.max(Math.abs(x-positions[a]),Math.abs(z-positions[a+2]));
    citySamplesNear(x,z,radius,out,track);
  };
  RallyRuntime.fitBridgeApproaches(positions,levels,roadOf,roads,junctionBySample,nearby,lift);
  if(roads.some(r=>r.mappedTunnel)){
    RallyRuntime.fitTunnelProfiles(positions,levels,roadOf,roads,junctionBySample,nearby,CITY_TUNNEL_COVER,DECK_THICK,survey,lift);
  }
  if(nz)RallyRuntime.fitNzRoadGrades(positions,roadOf,roads,junctionBySample,nearby,levels);
}

const cityNearestTmp=[];
function cityNearest(x,z,hint=-1,y=null,track=game.track){
  const P=track.positions;
  let best=Infinity,index=-1,distance=Infinity;
  for(const r of [45,90,180,360,750,1500,3200,7200,16000]){
    for(const i of citySamplesNear(x,z,r,cityNearestTmp,track)){
      const j=i*4,d=(P[j]-x)**2+(P[j+2]-z)**2;
      const score=y==null?d:d+((P[j+1]-y)*4)**2;
      if(score<best){best=score;index=i;distance=d}
    }
    if(best<=r*r)break;
  }
  if(index<0)index=track.startIndex??0;
  // A side street can have a nearer centre than the outer lane of a wide
  // road. Keep the driven strip only while a local projection lies on it.
  const S=track.samples,previous=hint>=0?S[hint]:null;
  if(previous&&previous.road!==S[index].road&&y!=null){
    const rd=track.roads[previous.road];
    if(rd.datum||track.nation==='nz'&&rd.rank<=2&&rd.structure===0&&!rd.boreApproach){
      let closest=Infinity,match=-1;
      for(let k=Math.max(hint-2,rd._start);k<Math.min(hint+2,rd._end);k++){
        const a=S[k],b=S[k+1],dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
        const run=dx*dx+dz*dz;
        if(run<.01)continue;
        // The outside of a bend spans two segments. Use the same cross
        // sections as the rendered road, including the fan at the vertex.
        if((x-a.p.x)*a.t.x+(z-a.p.z)*a.t.z<-.01||
           (x-b.p.x)*b.t.x+(z-b.p.z)*b.t.z>.01)continue;
        const t=clamp(((x-a.p.x)*dx+(z-a.p.z)*dz)/run,0,1);
        if(Math.abs(y-lerp(a.p.y,b.p.y,t))>.5)continue;
        const d=Math.hypot(x-a.p.x-dx*t,z-a.p.z-dz*t);
        if(d>lerp(a.w,b.w,t)*.5||d>=closest)continue;
        closest=d;match=t<.5?k:k+1;
      }
      if(match>=0)return {index:match,distance:closest,sample:S[match],p:S[match].p};
    }
  }
  const sample=S[index];
  let roadDistance=Math.sqrt(distance);
  if(Number.isFinite(roadDistance)){
    roadFoot(index,x,z,track);
    if(Number.isFinite(footD))roadDistance=footD;
  }
  return {index,distance:roadDistance,sample,p:sample.p};
}

// 只检查已确认的水域。允许车辆经过跨水道路、路肩和下穿隧道。
const cityWaterTmp=[];
function cityCarInWater(car,track=game.track){
  const {x,z}=car.position,land=track.land;
  if(!cityWaterAt(land,x,z))return false;
  const y=car.refY??car.position.y;
  const trail=track.park?.nearest(x,z,2,y);
  if(trail?.s.deck&&Math.abs(trail.y-y)<1.5&&trail.distance<trail.trail.width*.5+.2)return false;
  const reach=track.spatial.maxSpan+track.width*.5+CITY_SHOULDER_WIDTH+1;
  for(const i of citySamplesNear(x,z,reach,cityWaterTmp,track)){
    roadFoot(i,x,z,track);
    if(footD<=footWidth+1&&Math.abs(footY-y)<1.6)return false;
  }
  // 岸线经过米级简化，近岸不足一辆车宽的误差不触发复位。
  return cityWaterAt(land,x-1.5,z)&&cityWaterAt(land,x+1.5,z)&&
    cityWaterAt(land,x,z-1.5)&&cityWaterAt(land,x,z+1.5);
}
function cityGroundHeight(x,z,tileVertex=null,track=game.track,api=cityApi){
  const base=api.terrain(x,z),feet=cityGroundFeet;
  let wellington=api.id==='wellington';
  const water=tileVertex?tileVertex.water:cityWaterAt(track.land,x,z);
  feet.clear();
  for(const i of citySamplesNear(x,z,39,cityGroundTmp,track)){
    const s=track.samples[i];
    roadFoot(i,x,z,track);
    const offset=footD-footWidth;
    if(offset>=CITY_VERGE_WIDTH+CITY_VERGE_BLEND)continue;
    const road=(track.roads||ROAM_ROADS)[s.road],previous=feet.get(road);
    if(road.datum||road.roadProfile)wellington=true;
    // Use the closest projection on each road. Farther samples on the same
    // downhill bend must not lower the verge beside this cross-section.
    if(previous&&previous.offset<=offset)continue;
    if(water&&road.structure===1)continue;
    const foot=previous||{};
    foot.offset=offset;foot.height=footY;foot.x=footX;foot.z=footZ;foot.deck=!!s.deck;
    if(!previous)feet.set(road,foot);
  }
  // A 2.5 m terrain triangle can span the pavement boundary. Carry the cut
  // past the shoulder so its interpolated interior stays below the road.
  const pad=wellington||track.nation==='japan'?Math.SQRT2*FINE_CELL:0;
  let underpassBed=Infinity,pavement=Infinity,bedLimit=Infinity,error=0,weight=0,closest=Infinity,cut=0,portal=0,bedTop1=-Infinity,bedTop2=-Infinity;
  let boreRoof=-Infinity;
  let bankWeight=0,bankHeight=0;
  for(const [road,foot] of feet){
    const {offset,height,deck}=foot,underRoad=offset<=0;
    // Decide once at the closest projection, so a distant low abutment
    // cannot fill the open space below the span.
    if(deck&&height-DECK_THICK-api.terrain(foot.x,foot.z)>=2.2)continue;
    if(road.structure===-1){
      // A DEM samples the hill above a real portal. Classify the approach
      // and roof by distance into the mapped bore, even at a deep entrance.
      if(road.boreEnds){
        if(offset<=Math.SQRT2*FINE_CELL+.25){
          const lip=road.boreEnds.find(k=>{
            const p=track.samples[k].p;
            return Math.hypot(foot.x-p.x,foot.z-p.z)<FINE_CELL*.75;
          });
          if(lip!=null){
            portal|=32;
            underpassBed=Math.min(underpassBed,height-.32);
          }else{
            portal|=64;
            boreRoof=Math.max(boreRoof,height+(road.clearance??CITY_TUNNEL_CLEARANCE)+.25);
          }
        }
        continue;
      }
      const depth=api.terrain(foot.x,foot.z)-height;
      if(road.linedBore){
        const distance=Math.min(Math.hypot(foot.x-207882,foot.z-98458),Math.hypot(foot.x-206461,foot.z-99816));
        if(offset<pad+1){
          if(distance>14){portal|=16;continue}
          portal|=8;
        }
        if(distance>14)continue;
      }
      if(road.coveredUnderpass||road.linedBore){
        // Excavate the tube even below the crossing road. The separate roof
        // and crossing pavement provide its upper surface.
        const blend=smooth((offset-FINE_CELL*Math.SQRT2)/4);
        underpassBed=Math.min(underpassBed,lerp(height-.4,Math.max(base,height),blend));
      }else if(depth<CITY_TUNNEL_COVER){
        cut=Math.min(cut,(height-.29-base)*(1-smooth(offset/7)));
        if(underRoad)portal|=1;
      }else if(underRoad)portal|=2;
      continue;
    }
    if(road.openApproach&&height<base){
      const blend=smooth((offset-pad)/4);
      underpassBed=Math.min(underpassBed,lerp(height-.35,base,blend));
    }
    const clearance=.033-.025*smooth((offset+.4)/1.2);
    const bed=height-CITY_SHOULDER_DROP-clearance;
    if(!deck&&underRoad)pavement=Math.min(pavement,bed);
    // A terrain vertex can be under the high road AND belong to a triangle
    // crossing the low one. Apply both constraints, even inside the high bed.
    // A low bridge keeps its own slab and never raises the lower carriageway.
    if((road.datum||road.roadProfile)&&!deck){
      // On a split-level embankment, switching to the nearer upper road
      // in a single grid cell creates a sawtooth cliff. Limit the bank's
      // rise outside the lower shoulder and fade out at the search edge.
      const run=Math.max(0,offset-pad),extent=CITY_VERGE_WIDTH+CITY_VERGE_BLEND-pad;
      bedLimit=Math.min(bedLimit,bed+run/(1-(run/extent)**3));
      const support=(1-smooth(run/extent))/(.25+run*run);
      bankWeight+=support;
      bankHeight+=support*bed;
    }else if(road.datum&&offset<pad)bedLimit=Math.min(bedLimit,bed);
    else if(!deck&&!underRoad&&offset<pad)bedLimit=Math.min(bedLimit,lerp(bed,Math.max(bed,base),smooth(offset/pad)));
    if(!deck&&bed>bedTop1){bedTop2=bedTop1;bedTop1=bed}else if(!deck&&bed>bedTop2)bedTop2=bed;
    const influence=1-smooth((offset-CITY_VERGE_WIDTH)/CITY_VERGE_BLEND);
    if(influence>weight||influence===weight&&offset<closest){
      error=bed-base;
      weight=influence;
      closest=offset;
    }
  }
  if(tileVertex){
    tileVertex.portal=(portal&120)|(pavement<Infinity?4:portal);
    tileVertex.roadDistance=closest;
    tileVertex.clearLot=closest>1.1&&underpassBed===Infinity&&boreRoof===-Infinity;
  }
  if(boreRoof>-Infinity){
    // A nearby approach's rounded road bed ends at the tunnel mouth.
    // Preserve the independent road or the hillside on top.
    if(pavement>=boreRoof-.4)return Math.min(pavement,Math.max(base,boreRoof));
    if(pavement>boreRoof-2)return pavement;
    return Math.max(base,boreRoof);
  }
  if(pavement<Infinity)return Math.min(pavement,underpassBed,bedLimit);
  if(water)return Math.min(base-.85,underpassBed,base+cut);
  // 岔口楔形填底：两条非隧道路的路面床都够得着且高差 <1.5m（同一路面平面）时，verge 覆盖不到的
  // 楔形中点不再跌回原始 DEM——分叉草岛从「下沉土坑」变成贴着路床的平岛（坡地路面床差大，不受影响）
  const wedgeFloor=bedTop2>-Infinity&&bedTop1-bedTop2<1.5?bedTop2-.3:-Infinity;
  if(bankWeight&&bedTop2>-Infinity&&bedTop1-bedTop2>=1.5)error=bankHeight/bankWeight-base;
  const graded=Math.min(Math.max(base+error*weight,wedgeFloor),bedLimit);
  return Math.min(underpassBed,cut<0?Math.min(graded,base+cut):graded);
}

function cityMergeOpening(i,x,y,z,track=game.track){
  const s=track.samples[i],road=(track.roads||ROAM_ROADS)[s.road];
  for(const at of road.anchors){
    if(Math.abs(at-i)>12)continue;
    const group=track.junctionBySample.get(at);
    if(!group)continue;
    for(const other of group){
      const link=(track.roads||ROAM_ROADS)[track.samples[other].road];
      if(link===road)continue;
      // 同向延续的桥头不需要侧向开口，保留最末一段护栏。
      const deckJoint=road.datum&&link.datum&&road.structure===1&&link.structure===1&&group.length===2;
      if((road.overWater||deckJoint)&&(at===road._start||at===road._end)&&(other===link._start||other===link._end)){
        const a=track.samples[at],b=track.samples[other];
        if(Math.abs(a.t.dot(b.t))>.96)continue;
      }
      const end=Math.min(link._end,other+12);
      for(let j=Math.max(link._start,other-12);j<end;j++){
        const a=track.samples[j],b=track.samples[j+1],dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
        const t=clamp(((x-a.p.x)*dx+(z-a.p.z)*dz)/(dx*dx+dz*dz||1),0,1);
        if(Math.abs(lerp(a.p.y,b.p.y,t)-y)>=1.1)continue;
        const width=lerp(a.w,b.w,t);
        if((a.p.x+t*dx-x)**2+(a.p.z+t*dz-z)**2<(width*.5+1.05)**2)return true;
      }
    }
  }
  return false;
}

// 分离轴测试。先用建筑两轴排除，再检查道路三角形的三条边。
function cityEdgeSeparates(ax,az,bx,bz,cx,cz,w,d){
  const nx=bz-az,nz=ax-bx,r=Math.abs(nx)*w+Math.abs(nz)*d;
  const edge=ax*nx+az*nz;
  if(Math.abs(edge)<=r)return false;
  const third=cx*nx+cz*nz;
  return edge>0?third>r:third< -r;
}
function cityTriangleHitsBox(ax,az,bx,bz,cx,cz,w,d){
  return !(Math.min(ax,bx,cx)>w||Math.max(ax,bx,cx)< -w||
    Math.min(az,bz,cz)>d||Math.max(az,bz,cz)< -d||
    cityEdgeSeparates(ax,az,bx,bz,cx,cz,w,d)||
    cityEdgeSeparates(bx,bz,cx,cz,ax,az,w,d)||
    cityEdgeSeparates(cx,cz,ax,az,bx,bz,w,d));
}
function cityStripHitsBox(a,b,x,z,c,s,w,d,pavedOnly=false){
  const inner=a.between?.(b);
  if(inner){
    let last=a;
    for(const point of inner){
      if(cityStripHitsBox(last,point,x,z,c,s,w,d,pavedOnly))return true;
      last=point;
    }
    return cityStripHitsBox(last,b,x,z,c,s,w,d,pavedOnly);
  }
  const ax=(a.p.x-x)*c-(a.p.z-z)*s,az=(a.p.x-x)*s+(a.p.z-z)*c;
  const bx=(b.p.x-x)*c-(b.p.z-z)*s,bz=(b.p.x-x)*s+(b.p.z-z)*c;
  const aw=pavedOnly?a.w*.5:cityOuterHalfWidth(a),bw=pavedOnly?b.w*.5:cityOuterHalfWidth(b);
  const u=(a.r.x*c-a.r.z*s)*aw,v=(a.r.x*s+a.r.z*c)*aw;
  const m=(b.r.x*c-b.r.z*s)*bw,n=(b.r.x*s+b.r.z*c)*bw;
  return cityTriangleHitsBox(ax-u,az-v,bx-m,bz-n,ax+u,az+v,w,d)||
    cityTriangleHitsBox(ax+u,az+v,bx-m,bz-n,bx+m,bz+n,w,d);
}

// 非 NZ 盒体与轮廓立面：按实际边长估算开间和楼层，远景按像素覆盖率淡出窗格。
// NZ 公共建筑使用 RallyRuntime.nzBlockMaterial 的多层纹理立面。
function cityBlockMaterial(outline=false){
  const mat=new T.MeshStandardMaterial({roughness:.79,vertexColors:outline,flatShading:outline});
  mat.customProgramCacheKey=()=>outline?'osm-outline':'city-box';
  mat.onBeforeCompile=shader=>{
    const vary='uniform float night; varying vec2 vStyle; varying vec3 vBlockTint; varying vec3 vBays;\n';
    shader.uniforms.night=cityLight.night;
    if(outline){
      shader.vertexShader=vary+'attribute vec3 facade;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vBays=vec3(uv,facade.z); vStyle=facade.xy; vBlockTint=color.rgb;');
    }else shader.vertexShader=vary+'attribute vec3 roofTint; attribute float wallHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 sizeM=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      float spanM=abs(normal.x)>.5?sizeM.z:sizeM.x;
      vec2 bays=max(vec2(1.),floor(vec2(spanM,wallHeight)/vec2(3.5,3.2)+.5));
      vBays=vec3(uv.x*bays.x,(1.-(1.-uv.y)*sizeM.y/wallHeight)*bays.y,normal.y);
      vBlockTint=roofTint;
      vStyle=vec2(fract(dot(modelMatrix[3].xz+instanceMatrix[3].xz,vec2(.037,.053))),bays.y);
    `);
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 footprint=fwidth(vBays.xy);
      if(vBays.z>.5){
        diffuseColor.rgb=vBlockTint;
      }else if(abs(vBays.z)<.5){
        float detail=1.-smoothstep(.13,.48,max(footprint.x,footprint.y));
        vec2 local=fract(vBays.xy);
        float style=vStyle.x;
        float office=step(5.,vStyle.y)*step(.29,style);
        float lobby=1.-step(1.,vBays.y);
        vec2 pane=abs(local-vec2(.5,.55));
        vec2 extent=mix(vec2(.30,.255),vec2(.456,.37),office);
        extent=mix(extent,vec2(.43,.39),lobby);
        vec2 aa=max(footprint*.55,vec2(.008));
        vec2 mask=1.-smoothstep(extent-aa,extent+aa,pane);
        float glass=mask.x*mask.y;
        float mullion=1.-smoothstep(.009,.02+aa.x,pane.x);
        float beam=1.-smoothstep(.01,.07+aa.y,local.y);
        float cap=smoothstep(vStyle.y-.16,vStyle.y-.11,vBays.y);
        float strip=smoothstep(.80,.84,vBays.y)*(1.-smoothstep(.95,1.,vBays.y));
        vec3 wall=diffuseColor.rgb*(1.-.31*beam-.46*lobby);
        vec3 tint=mix(vec3(.055,.103,.16),vec3(.135,.255,.32),style);
        vec3 glassColor=tint*(.48+.68*smoothstep(0.,6.,vBays.y)+.35*local.y);
        glassColor*=1.-.54*mullion;
        float mixGlass=mix(office*.57+.21,glass,detail);
        vec3 facade=mix(wall,glassColor,mixGlass);
        facade=mix(facade,vBlockTint*.63,cap);
        facade=mix(facade,mix(vec3(.08,.14,.18),vec3(.54,.20,.07),step(.66,style)),strip*detail);
        if(vBays.y<0.)facade=mix(vec3(.2,.18,.15),wall,.3);
        diffuseColor.rgb=facade*(.47+.53*smoothstep(0.,.7,vBays.y));
        if(night>0.){
        float room=fract(sin(dot(floor(vBays.xy),vec2(19.31,79.17))+style*211.)*4358.);
        float lit=smoothstep(.64-.23*lobby,.66-.23*lobby,room);
        vec3 lamp=mix(vec3(1.7,.91,.36),vec3(.69,1.03,1.19),step(.86,room));
        totalEmissiveRadiance+=night*lamp*mixGlass*step(0.,vBays.y)*(.025+lit*(1.-.69*mullion)*detail);
        }
      }
    `);
  };
  return mat;
}
// Use the graded ground under the entire facade, including neighbouring
// tiles that may still be in the streaming queue. Keep the roof at y + h.
function cityFoundation(tile,x,z,points,home=null,sampler=null){
  const sample=sampler||((x,z)=>tileSurfaceHeight(tile,x,z)??tileHeightAt(x,z)??cityGroundHeight(x,z));
  const y=sample(x,z);
  let bottom=y,high=y;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],dx=b.x-a.x,dz=b.y-a.y;
    const n=Math.ceil(Math.hypot(dx,dz)/(home?.slope ? .4 : home ? .65 : FINE_CELL));
    for(let j=0;j<n;j++){
      const ground=sample(x+a.x+dx*j/n,z+a.y+dz*j/n);
      bottom=Math.min(bottom,ground);high=Math.max(high,ground);
    }
  }
  // A hill may meet a split-level wall on its upper floor. Do not
  // translate the entire roof up by the peak-to-peak terrain relief.
  if(home){
    const datum=RallyRuntime.nzHouseDatum(home,cityApi.terrain);
    const base=Math.max(datum,high-Math.max(.12,home.eave-2.2));
    return {y:base,bottom:Math.min(base,bottom)-.45};
  }
  return {y,bottom:bottom-.35};
}
// A hand-built model owns the matching source building in both the coarse
// and detailed layers. Their independently quantised centres may differ by
// about a metre. A centre list is more selective than a landmark-wide box.
function cityLandmarkReplaces(m,x,z,w=0,d=0){
  if(m.streamBridge)return false;
  if(m.blocks)return m.blocks.some(([bx,bz])=>Math.abs(x-bx)<1.6&&Math.abs(z-bz)<1.6);
  return Math.abs(x-m.x)<m.rx+w*.25&&Math.abs(z-m.z)<m.rz+d*.25;
}
function cityBuildingReplaced(x,z,w,d,track=game.track,api=cityApi){
  if(track.tsukubaFootprint?.(x,z))return true;
  if(track.nation==='nz'&&typeof NZ_SCENIC_ACCESS!=='undefined'&&NZ_SCENIC_ACCESS.some(({lot:[l,a,r,b]})=>
    x>l&&x<r&&z>a&&z<b))return true;
  return (api.buildingMasks||api.landmarks).some(m=>cityLandmarkReplaces(m,x,z,w,d));
}
// Foundations extend to the lowest corner of a block. Even when the
// building centre is on the hillside, its downhill wall can seal a portal.
function cityFacadeClearance(i,a,b,track=game.track){
  const r=(track.roads||ROAM_ROADS)[a.road];
  if(r.boreEnds)return Math.max(a.p.y,b.p.y)+(r.clearance??CITY_TUNNEL_CLEARANCE)+.12;
  if(!r.boreApproach?.has(i)&&a.level<=-.9&&b.level<=-.9)return -Infinity;
  return Infinity;
}
function* cityHouseSpace(tile){
  const space=RallyRuntime.nzParcelSpace(cityTriangleHitsBox,cityOuterHalfWidth);
  const reach=TILE*.5+game.track.spatial.maxSpan+95;
  for(const i of citySamplesNear(tile.x0+TILE*.5,tile.z0+TILE*.5,reach,[])){
    const j=nextInRoad(i);
    if(j<0)continue;
    const a=game.track.samples[i],b=game.track.samples[j];
    if(cityFacadeClearance(i,a,b)===-Infinity)continue;
    // Parcel setbacks reach beyond the ground mesh's preloaded junctions.
    if(a.patch?.prepare&&stream.deadline!==Infinity){
      if(performance.now()>=stream.deadline)yield;
      while(!a.patch.prepare(stream.deadline))yield;
    }
    space.road(a,b);
  }
  return space;
}

// OSM houses on the southern bend with a default 12 m city extrusion
// and no tagged height. Match national detail centres only.
const KELBURN_HOMES=[
  [164460.6,-21348], // 256900311
  [164460.1,-21409.4], // 257909797
  [164454,-21381.1], // 257909798
  [164454,-21396.6], // 257909801
  [164496.9,-21436.3], // 257909805
  [164467.8,-21423.9], // 259320162
  [164406.5,-21334.2], // 260231254
  [164482.5,-21420], // 292976827
  [164433.7,-21334.5], // 1010943998
];
function cityPrecinct(x,z){
  return RallyRuntime.wellingtonPrecinct(x,z,game.track.nation==='nz');
}
function cityHouse(tile,batch,grid,near,x,z,points,area,h,y,bottom,survey=null){
  if(!batch||(!survey&&cityPrecinct(x,z)))return false;
  const kelburn=!survey&&game.track.nation==='nz'&&x>164404&&x<164499&&z>-21426&&z<-21332&&
    KELBURN_HOMES.some(([u,v])=>Math.hypot(x-u,z-v)<1.6);
  if(kelburn&&(!h||h===12))h=6.1;
  if(!survey&&(h>7.5||area>485||area<42))return false;
  const land=kelburn?13:grid?.[Math.round((z-tile.z0)/tile.cell)*(tile.div+1)+Math.round((x-tile.x0)/tile.cell)];
  // Old packs have no driveway evidence. Use the closest reachable ground
  // segment, never an expressway above, below or behind a retaining wall.
  let best=42**2,road=survey?.front?{x:survey.front[0],y:survey.front[1]}:null;
  if(!survey)for(const i of near){
    const j=nextInRoad(i);
    if(j<0)continue;
    const a=game.track.samples[i],b=game.track.samples[j],r=ROAM_ROADS[a.road];
    if(r.structure||a.deck||b.deck||r.rank<2||r.roundabout||r.passage)continue;
    const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
    const t=clamp(((x-a.p.x)*dx+(z-a.p.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const u=a.p.x+t*dx-x,v=a.p.z+t*dz-z,d=Math.hypot(u,v);
    if(d*d>=best||d<.1||Math.abs(lerp(a.p.y,b.p.y,t)-y)>Math.max(2.5,d*.32))continue;
    best=d*d;road={x:u/d,y:v/d};
  }
  const ground=survey?p=>batch.grade(x+p.x,z+p.y):
    p=>tileSurfaceHeight(tile,x+p.x,z+p.y)??tileHeightAt(x+p.x,z+p.y)??cityGroundHeight(x+p.x,z+p.y);
  const clear=(p,along,hw,hd,paving=false)=>batch.space.clear(batch.index,survey,x+p.x,z+p.y,along,hw+.12,hd+.12,paving);
  const room=({p,along,out},center,width,depth,floor)=>{
    const at=(u,v)=>({x:p.x+along.x*u+out.x*v,y:p.y+along.y*u+out.y*v});
    if(!clear(at(center,depth*.5),along,width*.5,depth*.5))return false;
    if(floor!=null)for(const u of [center-width*.5,center,center+width*.5]){
      const height=ground(at(u,depth));
      if(height>floor+.1||floor-height>1.1)return false;
    }
    return true;
  };
  const sample=()=>window.IMAGERY?.ok?window.IMAGERY.sample(x,z,tile):null;
  return batch.add({x,z,points,area,h,y,bottom,land,road,room,sample,survey,clear,ground});
}

// Ownership uses the original footprint centre across both pack types.
// Emit even if the old region discarded a smaller building in a shared cell.
function* citySurveyHouses(tile,batch,grid,homes){
  const rejected=tile.houseSkips=[];
  for(const home of homes){
    if(performance.now()>stream.deadline)yield;
    const {x,z,ring,id}=home;
    if(cityBuildingReplaced(x,z)){rejected.push([id,'landmark']);continue}
    if(game.track.fuel?.replacesRing(ring,x,z)){rejected.push([id,'fuel']);continue}
    const points=[];
    const obstacle=batch.space.footprint(batch.index,home);
    if(obstacle){rejected.push([id,obstacle]);continue}
    let area=0,radius=0;
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      const dx=ring[i]-ring[j],dz=ring[i+1]-ring[j+1],length=Math.hypot(dx,dz);
      if(length<.02)continue;
      points.push(new T.Vector2(ring[i],ring[i+1]));
      radius=Math.max(radius,Math.hypot(ring[i],ring[i+1]));
      area+=ring[j]*ring[i+1]-ring[j+1]*ring[i];
    }
    if(points.length<3||Math.abs(area)<2){rejected.push([id,'ring']);continue}
    if(area>0)points.reverse();
    const {y,bottom}=cityFoundation(tile,x,z,points,home,batch.grade);
    if(cityHouse(tile,batch,grid,null,x,z,points,Math.abs(area)*.5,home.ridge,y,bottom,home))
      tileShade(tile,x,z,radius*.7,radius*.7,1,0,.32);
    else rejected.push([id,'model']);
  }
}
function* buildCityBlocks(tile,grid,beds){
  // 只有瓦片实际含建筑轮廓时才替换基础建筑。树木或路灯不能抹掉整片街区。
  const key=tileKey(tile.ix,tile.iz);
  const details=(game.track.details||[]).filter(d=>d.tiles[key]?.[0]?.length);
  const blocks=game.track.blocks.get(key);
  const nz=game.track.nation==='nz'||game.track.cityId==='wellington';
  const index=game.track.survey?.index,homes=index?.tiles(tile.ix,tile.iz);
  const houses=nz&&(details.length||blocks?.length||homes?.length)?RallyRuntime.nzHouseBatch(T,tile.x0,tile.z0,vhash):null;
  if(houses){
    houses.outlines=[];
    houses.index=index;
    houses.space=yield* cityHouseSpace(tile);
    if(homes?.length){
      houses.grade=cityLotSampler(tile,beds);
      yield* citySurveyHouses(tile,houses,grid,homes);
    }
  }
  for(const detail of details)yield* cityFootprints(tile,detail,houses,grid);
  if(blocks?.length)yield* cityBoxBuildings(tile,blocks,details,houses,grid);
  if(performance.now()>stream.deadline)yield;
  if(houses?.outlines.length){
    const tileRoot=stream.tileRoot;
    const world=stream.nzBuildings??=RallyRuntime.nzBuildings(T,submitBuildings);
    let slot;
    let mesh;
    tile.detachBuildings=world.attach(tile.x0,tile.z0,houses.outlines,geometry=>{
      if(!mesh){
        mesh=new T.Mesh(geometry,asset('mat:nz-outline',()=>RallyRuntime.nzBlockMaterial(T,cityLight.night)));
        mesh.name='NZ buildings';
        mesh.position.set(tile.x0,0,tile.z0);
        mesh.castShadow=mesh.receiveShadow=true;
        tile.meshes.push(mesh);
        slot=tile.geos.length;
        tileRoot.add(mesh);
      }else{
        mesh.geometry.dispose();
        mesh.geometry=geometry;
      }
      mesh.visible=geometry.index.count>0;
      tile.geos[slot]=geometry;
    });
  }
  if(performance.now()>stream.deadline)yield;
  const geometry=houses?.geometry();
  if(!geometry)return;
  const mat=asset('mat:nz-house',()=>RallyRuntime.nzHouseMaterial(T,cityLight.night));
  const mesh=new T.Mesh(geometry,mat);
  mesh.name='NZ houses';
  mesh.position.set(tile.x0,0,tile.z0);
  RallyRuntime.nzHouseDetail(mesh,TILE);
  mesh.castShadow=mesh.receiveShadow=true;
  tile.geos.push(geometry);tile.meshes.push(mesh);stream.tileRoot.add(mesh);
}
function buildNzFuelTile(tile){
  const fuel=game.track.fuel;
  if(!fuel)return;
  const pieces=fuel.tile(tile.ix,tile.iz);
  if(!pieces?.length)return;
  const batch=RallyRuntime.nzFuelBatch(T,tile.x0,tile.z0);
  const boxes=[];
  for(let i=tile.ix-1;i<=tile.ix+1;i++)for(let j=tile.iz-1;j<=tile.iz+1;j++){
    const key=tileKey(i,j);
    for(const b of game.track.blocks.get(key)||[])if(!fuel.replacesBox(b[0],b[1],b[2],b[3]))boxes.push(b);
    for(const d of game.track.details||[])for(const r of d.tiles[key]?.[0]||[])if(!fuel.replacesRing(r[3]))boxes.push([r[0],r[1],0,0,0,0,r[3]]);
  }
  const insideFlat=(px,pz,flat)=>{
    let inside=false;
    for(let i=0,j=flat.length-2;i<flat.length;j=i,i+=2){
      const xi=flat[i],zi=flat[i+1],xj=flat[j],zj=flat[j+1];
      if((zi>pz)!==(zj>pz)&&px<(xj-xi)*(pz-zi)/(zj-zi)+xi)inside=!inside;
    }
    return inside;
  };
  const obbOverlap=(cx,cz,hw,hd,ux,uz,bx,bz,bw,bd,bAngle)=>{
    const bx0=Math.cos(bAngle),bz0=-Math.sin(bAngle),bx1=Math.sin(bAngle),bz1=Math.cos(bAngle);
    const ax=[[ux,uz],[-uz,ux],[bx0,bz0],[bx1,bz1]];
    const dx=bx-cx,dz=bz-cz;
    for(const [ax0,az0] of ax){
      const dist=Math.abs(dx*ax0+dz*az0);
      const r1=hw*Math.abs(ux*ax0+uz*az0)+hd*Math.abs(-uz*ax0+ux*az0);
      const r2=bw*.5*Math.abs(bx0*ax0+bz0*az0)+bd*.5*Math.abs(bx1*ax0+bz1*az0);
      if(dist>r1+r2)return false;
    }
    return true;
  };
  const road=(wx,wz)=>{
    const near=samplesNear(wx,wz,95,[]);
    let best=null,bestD=Infinity;
    for(const i of near){
      const j=nextInRoad(i);
      if(j<0)continue;
      const a=game.track.samples[i],b=game.track.samples[j];
      if(a.deck||b.deck||a.level>1.6||a.level<-.8)continue;
      const vx=b.p.x-a.p.x,vz=b.p.z-a.p.z,l2=vx*vx+vz*vz;
      if(l2<1)continue;
      const t=clamp(((wx-a.p.x)*vx+(wz-a.p.z)*vz)/l2,0,1);
      const px=a.p.x+vx*t,pz=a.p.z+vz*t,d=Math.hypot(px-wx,pz-wz);
      if(d<bestD){bestD=d;const l=Math.sqrt(l2);best={x:px,z:pz,dx:vx/l,dz:vz/l,halfW:cityOuterHalfWidth(a),y:a.p.y+(b.p.y-a.p.y)*t}}
    }
    return best;
  };
  const ground=(wx,wz)=>tileSurfaceHeight(tile,wx,wz)??tileHeightAt(wx,wz)??cityGroundHeight(wx,wz);
  const clear=(cx,cz,hw,hd,ux,uz)=>{
    for(const b of boxes){
      if(Math.abs(b[0]-cx)>hw+b[2]+8||Math.abs(b[1]-cz)>hd+b[3]+8)continue;
      if(b[6]){
        const corners=[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]];
        const pts=corners.map(([u,v])=>({x:cx+u*ux+v*(-uz),z:cz+v*ux+u*uz}));
        if(pts.some(p=>insideFlat(p.x,p.z,b[6])))return false;
      }else if(obbOverlap(cx,cz,hw,hd,ux,uz,b[0],b[1],b[2],b[3],b[5]||0))return false;
    }
    // Never place a pump island or totem body on a neighbouring lane.
    const near=samplesNear(cx,cz,50,[]);
    for(const i of near){
      const j=nextInRoad(i);
      if(j<0)continue;
      const a=game.track.samples[i],bb=game.track.samples[j];
      if(a.deck||a.level>1.6)continue;
      const vx=bb.p.x-a.p.x,vz=bb.p.z-a.p.z,l2=vx*vx+vz*vz;
      if(l2<1)continue;
      const t=clamp(((cx-a.p.x)*vx+(cz-a.p.z)*vz)/l2,0,1);
      const d=Math.hypot(a.p.x+vx*t-cx,a.p.z+vz*t-cz);
      if(d<cityOuterHalfWidth(a)+Math.min(hw,2)+1.2)return false;
    }
    return true;
  };
  const env={ground,road,clear};
  for(const piece of pieces)batch.addPiece(piece,env);
  const geo=batch.geometry();
  if(geo){
    const mat=asset('mat:nz-fuel',()=>RallyRuntime.nzFuelMaterial(T,cityLight.night));
    const mesh=new T.Mesh(geo,mat);
    mesh.name='NZ fuel stations';
    mesh.position.set(tile.x0,0,tile.z0);
    mesh.castShadow=mesh.receiveShadow=true;
    tile.geos.push(geo);tile.meshes.push(mesh);stream.tileRoot.add(mesh);
  }
  if(batch.obs.length){
    tile.fuelObs={k:Symbol(),obs:batch.obs.slice(),obKeys:new Set()};
    streamAddObstacles(tile.fuelObs);
  }
}
function* cityBoxBuildings(tile,blocks,details,houses,grid){
  const fuel=game.track.fuel||null;
  if(details.some(d=>Math.max(Math.abs(tile.x0+TILE*.5-d.origin[0]),Math.abs(tile.z0+TILE*.5-d.origin[1]))+TILE*.5<d.radius))return;
  // 屋顶颜色随实例批释放，与墙共享同一份变换、阴影和剔除范围。
  let mesh,roofs,heights,cursor;
  if(!houses){
    const geo=new T.BoxGeometry(1,1,1);
    tile.geos.push(geo);
    roofs=new T.InstancedBufferAttribute(new Float32Array(blocks.length*3),3);
    geo.setAttribute('roofTint',roofs);
    heights=new T.InstancedBufferAttribute(new Float32Array(blocks.length),1);
    geo.setAttribute('wallHeight',heights);
    mesh=new T.InstancedMesh(geo,asset('mat:city-block',cityBlockMaterial),blocks.length);
    mesh.position.set(tile.x0,0,tile.z0);
    cursor=new T.Object3D();
  }
  const color=new T.Color();
  const nearby=[],slate=new T.Color(0x485363);
  let index=0;
  for(const [x,z,w,d,h,angle] of blocks){
    if(houses&&performance.now()>stream.deadline)yield;
    if(details.some(data=>Math.max(Math.abs(x-data.origin[0]),Math.abs(z-data.origin[1]))<data.radius))continue;
    if(cityBuildingReplaced(x,z,w,d))continue;
    if(fuel?.replacesBox(x,z,w,d))continue;
    const measured=houses?.index?.lookup(x,z,Math.hypot(w,d)*.5);
    if(measured?.home)continue;
    if(measured?.ring){
      cityNzNeighbour(houses,tile,grid,measured,h);
      continue;
    }
    // 在建筑局部坐标中测试整段道路，保留 35 cm 退距。道路两端可有不同宽度和朝向。
    const c=Math.cos(angle),s=Math.sin(angle),hw=w*.5,hd=d*.5;
    const nearB=samplesNear(x,z,Math.hypot(hw,hd)+30,nearby);
    let floor=-Infinity;
    for(const i of nearB){
      const j=nextInRoad(i);
      if(j<0)continue;
      const a=game.track.samples[i],b=game.track.samples[j];
      const clearance=cityFacadeClearance(i,a,b);
      if(clearance<=floor||!cityStripHitsBox(a,b,x,z,c,s,hw+.35,hd+.35))continue;
      floor=clearance;
      if(floor===Infinity)break;
    }
    if(floor===Infinity)continue;
    const corners=[[-hw,-hd],[-hw,hd],[hw,hd],[hw,-hd]].map(([u,v])=>new T.Vector2(c*u+s*v,c*v-s*u));
    const {y,bottom:base}=cityFoundation(tile,x,z,corners),bottom=Math.max(base,floor);
    if(bottom>=y+h-.1)continue;
    tileShade(tile,x,z,hw,hd,c,s,.36);
    if(houses){
      if(!measured?.preserve&&floor===-Infinity&&cityHouse(tile,houses,grid,nearB,x,z,corners,w*d,h,y,bottom))continue;
      cityNzOutline(houses,tile,x,z,corners,y,bottom,h);
      continue;
    }
    cursor.position.set(x-tile.x0,(y+h+bottom)*.5,z-tile.z0);
    cursor.rotation.y=angle;
    cursor.scale.set(w,y+h-bottom,d);
    heights.setX(index,h);
    cursor.updateMatrix();
    mesh.setMatrixAt(index,cursor.matrix);
    // 卫星版（063）：屋顶色取真实影像该点像素，体块和照片对上色；取不到走原调色板
    const roof=window.IMAGERY?.ok?window.IMAGERY.sample(x,z,tile):null;
    const tone=vhash(x,z,258),shade=vhash(x,z,261);
    color.setHSL(tone<.52?.085:.57,.08+vhash(x,z,259)*.11,.34+vhash(x,z,260)*.34);
    mesh.setColorAt(index,color.multiplyScalar(.92+shade*.16));
    if(roof)color.setRGB(roof[0],roof[1],roof[2],T.SRGBColorSpace);
    else color.lerp(slate,h>15?.32:.67);
    roofs.setXYZ(index++,color.r,color.g,color.b);
  }
  if(!mesh)return;
  if(!index){mesh.dispose();return}
  mesh.count=index;
  mesh.castShadow=mesh.receiveShadow=true;
  stream.tileRoot.add(mesh);
  tile.meshes.push(mesh);
}

function cityNavPath(from,to,avoid=null,layers=null){
  return cityNavSteps(from,to,avoid,layers).next().value;
}
function* cityNavSteps(from,to,avoid,layers,due){
  // One A* across the driving window, national roads and (when needed)
  // destination streets. Keep each graph's sample indices private to it.
  let base=0;
  const graphs=(layers||[{track:game.track}]).map(({track,links},layer)=>{
    const {positions:P,roadOf,samples}=track;
    const owner=roadOf?i=>roadOf[i]:i=>samples[i].road;
    const fast=track.nation==='nz'&&RallyRuntime.playerRoadCost(track,game.car?.spec,settings.traffic);
    const graph={track,owner,fast,P,roads:track.roads||ROAM_ROADS,links,layer,base};
    base+=P.length/4;
    return graph;
  });
  const last=graphs.at(-1),goal=last.owner(to),gx=last.P[4*to],gz=last.P[4*to+2];
  const yaw=game.car?.yaw;
  const prev=new Map(),cost=new Map([[from,0]]),queue=[];
  function relax(graph,i,j,w,g,nextGraph=graph){
    const {owner,fast,P}=graph;
    if(game.roadRegion&&!RallyRuntime.roadLinkInRegion(game.roadRegion.outline,graph.track,i,j,nextGraph.track))return;
    if(avoid&&owner(i)===avoid.road&&owner(j)===avoid.road&&
      Math.min(i,j)<=avoid.lo&&Math.max(i,j)>=avoid.hi)return;
    // Price a multi-point departure turn once. A goal behind the car
    // stays reachable when the road has no practical forward alternative.
    if(fast&&g===0&&graph===nextGraph&&owner(i)===owner(j)&&Number.isFinite(yaw)){
      const x=P[4*j]-P[4*i],z=P[4*j+2]-P[4*i+2];
      const along=x*Math.sin(yaw)+z*Math.cos(yaw);
      if(along<-.74*Math.hypot(x,z))w+=Math.min(70,game.car.spec?.topSpeed||60)*10;
    }
    const next=g+w,id=nextGraph.base+j;
    if(avoid&&next>avoid.budget)return;
    if(next>=(cost.get(id)??Infinity))return;
    cost.set(id,next);
    prev.set(id,graph.base+i);
    push(nextGraph,j,next);
  }
  function push(graph,i,g){
    const p=i*4,P=graph.P,e={graph,i,g,f:g+Math.hypot(P[p]-gx,P[p+2]-gz)};
    let k=queue.length;
    queue.push(e);
    while(k>0){
      const parent=(k-1)>>1;
      if(queue[parent].f<=e.f)break;
      queue[k]=queue[parent];
      k=parent;
    }
    queue[k]=e;
  }
  function pop(){
    const top=queue[0],tail=queue.pop();
    if(!queue.length)return top;
    let k=0;
    while(k*2+1<queue.length){
      let child=k*2+1;
      if(child+1<queue.length&&queue[child+1].f<queue[child].f)child++;
      if(queue[child].f>=tail.f)break;
      queue[k]=queue[child];
      k=child;
    }
    queue[k]=tail;
    return top;
  }
  push(graphs[0],from,0);
  let visits=0;
  while(queue.length){
    if(due?.())yield;
    if(avoid&&++visits>900)return null;
    const {graph,i,g}=pop();
    const {base,owner,roads,fast,P,links,layer}=graph;
    if(g!==cost.get(base+i))continue;
    if(graph===last&&i===to){
      const paths=graphs.map(()=>[]);
      let l=layer;
      for(let id=base+to;;id=prev.get(id)){
        while(id<graphs[l].base)l--;
        paths[l].push(id-graphs[l].base);
        if(id===from)break;
      }
      for(const path of paths)path.reverse();
      return layers?paths:paths[0];
    }
    const link=links?.get(i);
    if(link!=null)relax(graph,i,link,0,g,graphs[layer+1]);
    const road=owner(i),rd=roads[road],anchors=rd.anchors;
    let lo=0,hi=anchors.length;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(anchors[mid]<i)lo=mid+1;else hi=mid;
    }
    let before=anchors[lo-1]??rd._start;
    let after=(anchors[lo]===i?anchors[lo+1]:anchors[lo])??rd._end;
    if(graph===last&&goal===road){
      if(to<i&&to>before)before=to;
      if(to>i&&to<after)after=to;
    }
    const offset=P[i*4+3];
    if((fast||!rd.oneway)&&before<i)relax(graph,i,before,fast?fast.segment(rd,i,before):offset-P[before*4+3],g);
    if(after>i)relax(graph,i,after,fast?fast.segment(rd,i,after):P[after*4+3]-offset,g);
    const junction=graph.track.junctionBySample.get(i);
    if(junction)for(const j of junction)if(j!==i)
      relax(graph,i,j,fast?fast.crossing(i,j,rd,roads[owner(j)]):0,g);
  }
  return null;
}

// Three batched strokes keep map pan/zoom independent of the 3D sampling density.
function cityMapPaths(project,w,h,scale){
  const paths=[new Path2D(),new Path2D(),new Path2D()];
  const regional=game.track.nation&&Math.max(w,h)/scale<180000;
  if(scale<.014&&!regional){
    for(const [rank,x,z,...rest] of cityApi.preview){
      const path=paths[rank===2?0:1],a=project({x,z});
      path.moveTo(a.x,a.y);
      for(let k=0;k<rest.length;k+=2){
        const b=project({x:rest[k],z:rest[k+1]});
        path.lineTo(b.x,b.y);
      }
    }
    return paths;
  }
  const origin=project({x:0,z:0}),left=(-origin.x-8)/scale,top=(-origin.y-8)/scale;
  const right=(w-origin.x+8)/scale,bottom=(h-origin.y+8)/scale;
  for(const rd of ROAM_ROADS){
    if(regional&&scale<.014&&rd.rank>(scale<.002?3:4))continue;
    const [x0,z0,x1,z1]=rd.bounds;
    if(x1<left||x0>right||z1<top||z0>bottom)continue;
    const points=cityApi.map.roads[rd._ri][7],path=paths[rd.structure>0?2:rd.rank<4?1:0];
    let a=project({x:points[0],z:points[1]});
    path.moveTo(a.x,a.y);
    for(let k=4;k<points.length;k+=4){
      const b=project({x:points[k],z:points[k+1]});
      if(Math.abs(b.x-a.x)+Math.abs(b.y-a.y)<.24&&k<points.length-4)continue;
      path.lineTo(b.x,b.y);
      a=b;
    }
  }
  return paths;
}

function cityMapBoundary(ctx,project){
  const path=new Path2D();
  for(const ring of cityApi.map.limits){
    for(let i=0;i<ring.length;i++){
      const p=project({x:ring[i][0],z:ring[i][1]});
      if(i===0)path.moveTo(p.x,p.y);else path.lineTo(p.x,p.y);
    }
    path.closePath();
  }
  ctx.fillStyle='#2a3b3b';
  ctx.fill(path,'evenodd');
  ctx.strokeStyle='#637b77';
  ctx.lineWidth=1;
  ctx.stroke(path);
}

function cityDistrictAt(x,z){
  for(const [name,[x0,z0,x1,z1],rings] of cityApi.districts){
    if(x<x0||x>x1||z<z0||z>z1)continue;
    let inside=false;
    for(const ring of rings){
      for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
        const ax=ring[i],az=ring[i+1],bx=ring[j],bz=ring[j+1];
        if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
      }
    }
    if(inside)return name;
  }
  return '';
}

function cityInside(x,z){
  // 惠灵顿放宽：LiDAR 地形铺满整窗（山野/海岸全是真数据可开），旧「陆地多边形」只圈 1391km²，
  // 越野漫游一撞线就被「已到地图边界」踢回（Makara 以西 7km 即旧线）——边界放宽为 DEM 窗本身
  // （4516km² 全真数据），出了窗才回最近道路
  if(cityApi.id==='wellington'&&cityApi.elevWin){
    const w=cityApi.elevWin();
    if(w)return x>w[0]-230&&x<w[2]+230&&z>w[1]-230&&z<w[3]+230;
  }
  const [x0,z0,x1,z1]=cityApi.map.bounds;
  if(x>x1+230||x<x0-230||z>z1+230||z<z0-230)return false;
  if(cityInLimits(cityApi.map.limits,x,z))return true;
  return cityApi.insideRegion?.(x,z)??false;
}

function cityInLimits(limits,x,z){
  for(const ring of limits){
    let inside=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [ax,az]=ring[i],[bx,bz]=ring[j];
      if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
    }
    if(inside)return true;
  }
  return false;
}

// Extend the opening over the first metres of each approach. Clipping a
// neighbour's lining uses the traffic lane and keeps a narrow divider.
function cityTunnelCuts(x,z,radius,exclude=-1,t=game.track){
  const cuts=[];
  const {boreSpans,x0,z0,nx,maxSpan}=t.spatial;
  if(!boreSpans?.size)return cuts;
  const reach=radius+maxSpan+t.width*.5+10;
  const type=exclude===-1?'terrain':'lining';
  // At a fork the incoming arms have different bearings. Their swept
  // widths can reach past the portal and cut a wedge out of its lintel.
  // Stop each incoming arm at this bore's plane, leaving the shared
  // terrain and neighbouring bores' cached volumes unchanged.
  const stops=new Map();
  const bore=t.roads[exclude];
  for(const k of bore?.boreEnds||[]){
    const {p,t:axis}=t.samples[k],out=k===bore._start?-1:1;
    const distance=(x,z)=>out*((x-p.x)*axis.x+(z-p.z)*axis.z);
    for(const j of t.junctionBySample.get(k)||[]){
      const s=t.samples[j],rd=t.roads[s.road];
      if(!rd.boreApproach||Math.abs(s.p.y-p.y)>.6)continue;
      for(const dir of [-1,1]){
        const i=Math.min(j,j+dir);
        if(!rd.boreApproach.has(i))continue;
        const q=t.samples[j+dir].p;
        if(distance(q.x,q.z)>0)stops.set(i,v=>distance(v[0],v[2]));
      }
    }
  }
  function build(i,r){
    const a=t.samples[i],b=t.samples[i+1],extra=exclude===-1?CITY_SHOULDER_WIDTH+.08:.18,spans=[];
    let prev=a;
    const add=(s,last)=>{
      const cut=RallyRuntime.tunnelEnvelope(prev,s,prev.w*.5+extra,s.w*.5+extra,r.clearance??CITY_TUNNEL_CLEARANCE,
        prev===a&&r.boreEnds?.includes(i)?1.5:0,last&&r.boreEnds?.includes(i+1)?1.5:0);
      if(cut)spans.push(cut);
      prev=s;
    };
    const inner=a.between?.(b);
    if(inner)for(const s of inner)add(s,false);
    add(b,true);
    return spans;
  }
  for(let row=Math.floor((z-reach)/CITY_CELL);row<=Math.floor((z+reach)/CITY_CELL);row++){
    for(let col=Math.floor((x-reach)/CITY_CELL);col<=Math.floor((x+reach)/CITY_CELL);col++){
      const cell=boreSpans.get((row-z0)*nx+col-x0);
      if(!cell)continue;
      for(const span of cell){
        if(span.road._ri===exclude)continue;
        const volumes=span[type]??=build(span.i,span.road),stop=stops.get(span.i);
        for(const cut of volumes){
          if(cut.x0>x+radius||cut.x1<x-radius||cut.z0>z+radius||cut.z1<z-radius)continue;
          cuts.push(stop?{...cut,planes:[stop,...cut.planes]}:cut);
        }
      }
    }
  }
  return cuts;
}

// Covered roads stay separate from the upper terrain. A simple shell makes them readable from inside.
function cityTunnelFaces(start,end,track=game.track,api=cityApi){
  const samples=track.samples,pos=[],idx=[];
  for(let i=start;i<end;i++){
    if(nextInRoad(i,track)!==i+1)continue;
    const a=samples[i],b=samples[i+1],rd=(track.roads||ROAM_ROADS)[a.road];
    if((rd.structure!==-1&&!rd.openApproach)||(!rd.linedBore&&!rd.boreEnds&&Math.min(a.level,b.level)>-.12))continue;
    const base=pos.length/3,firstFace=idx.length;
    for(const s of [a,b]){
      for(const side of [-1,1]){
        const width=Math.max(s.w*.5,cityOuterHalfWidth(s,side)-.05);
        const x=s.p.x+s.r.x*width*side,z=s.p.z+s.r.z*width*side;
        const bottom=s.p.y-.11,ceiling=s.p.y+(rd.clearance??CITY_TUNNEL_CLEARANCE);
        const top=rd.openApproach?api.terrain(x,z)-.04:rd.linedBore||rd.boreEnds||s.level<=-CITY_TUNNEL_COVER?ceiling:Math.min(ceiling,api.terrain(x,z)-.04);
        pos.push(x,bottom,z,x,Math.max(bottom,top),z);
      }
    }
    for(const side of [0,2]){
      const k=base+side;
      if(rd.openApproach){
        const x=(pos[k*3]+pos[(k+4)*3])*.5,z=(pos[k*3+2]+pos[(k+4)*3+2])*.5;
        if(cityMergeOpening(i,x,(a.p.y+b.p.y)*.5,z,track))continue;
      }
      idx.push(k,k+1,k+4,k+1,k+5,k+4);
    }
    if(rd.linedBore){
      // Close the gap between the soffit and the upper ground at an exposed
      // portal. Interior road splits share the same continuous bore.
      for(const [k,s,j] of [[i,a,0],[i+1,b,1]]){
        if(k!==rd._start&&k!==rd._end)continue;
        const nearLip=Math.min(Math.hypot(s.p.x-207882,s.p.z-98458),Math.hypot(s.p.x-206461,s.p.z-99816));
        if(nearLip>12)continue;
        const face=pos.length/3;
        for(const side of [1,3]){
          const v=(base+j*4+side)*3,x=pos[v],y=pos[v+1],z=pos[v+2];
          pos.push(x,y,z,x,Math.max(y+.35,api.terrain(x,z)),z);
        }
        idx.push(face,face+1,face+2,face+1,face+3,face+2);
      }
      // Retaining walls have a solid coping in the open cut. Keep it narrow
      // so it cannot extend over the neighbouring carriageway.
      for(const side of [-1,1]){
        const lip=pos.length/3;
        for(const [j,s] of [a,b].entries()){
          const i=(base+4*j+(side===1?3:1))*3;
          const x=pos[i],y=pos[i+1],z=pos[i+2];
          pos.push(x,y,z,x+s.r.x*.55*side,y,z+s.r.z*.55*side);
        }
        idx.push(lip,lip+1,lip+2,lip+1,lip+3,lip+2);
      }
    }
    if(rd.boreEnds){
      // Headwall and narrow wings close the hillside around the opening.
      // The inner rectangle stays completely clear for the car and camera.
      for(const [k,s] of [[i,a],[i+1,b]]){
        if(!rd.boreEnds.includes(k))continue;
        const roof=s.p.y+(rd.clearance??CITY_TUNNEL_CLEARANCE);
        // Loft the wing and lintel along the first actual cross-section.
        // A level extrusion loses headroom on a climb and cuts across bends.
        const next=s===a?b:a,depth=Math.min(.8,5/(Math.abs(a.length-b.length)||1));
        const vertex=(side,height,t=0)=>{
          const n=pos.length/3;
          pos.push(lerp(s.p.x+s.r.x*side,next.p.x+next.r.x*side,t),height+t*(next.p.y-s.p.y),
            lerp(s.p.z+s.r.z*side,next.p.z+next.r.z*side,t));
          return n;
        };
        const quad=(v,w,x,y)=>idx.push(v,w,x,w,y,x);
        // The bottom of the lintel must be the exact edge of the soffit.
        // A longer straight edge spanning both wings leaves T-junctions
        // that can open up after conversion to Float32.
        const cap=roof+.36,edges=[];
        for(const sd of [-1,1]){
          const inner=sd*Math.max(s.w*.5,cityOuterHalfWidth(s,sd)-.05),edge=inner+sd*1.15;
          const foot=vertex(inner,s.p.y-.4),corner=vertex(edge,s.p.y-.4);
          const lip=vertex(inner,roof),top=vertex(edge,cap);
          edges.push({edge,lip,top});
          if(sd<0)quad(corner,foot,top,lip);
          else quad(foot,corner,lip,top);
          quad(vertex(edge,s.p.y-.4),vertex(edge,s.p.y-.4,depth),vertex(edge,cap),vertex(edge,cap,depth));
        }
        const [left,right]=edges;
        quad(left.lip,right.lip,left.top,right.top);
        quad(vertex(left.edge,cap),vertex(right.edge,cap),vertex(left.edge,cap,depth),vertex(right.edge,cap,depth));
      }
    }
    if(rd.boreEnds||rd.linedBore||(!rd.openApproach&&Math.max(a.level,b.level)<=-CITY_TUNNEL_COVER)){
      // Keep a sharp corner at the roof. Sharing wall normals here made
      // the ceiling shade differently across every triangle diagonal.
      const roof=pos.length/3;
      for(const j of [base+1,base+3,base+5,base+7])pos.push(pos[j*3],pos[j*3+1],pos[j*3+2]);
      idx.push(roof,roof+1,roof+2,roof+1,roof+3,roof+2);
    }
    if(rd.boreEnds){
      const cuts=cityTunnelCuts(a.p.x,a.p.z,a.w+8,a.road,track);
      if(cuts.length){
        const faces=idx.splice(firstFace);
        for(let j=0;j<faces.length;j+=3)RallyRuntime.clipTunnelFace(cuts,pos,idx,pos,faces[j],faces[j+1],faces[j+2]);
      }
    }
  }
  return {pos,idx};
}
function registerTunnelFaces(ctx,pos,idx){
  // Camera, vehicle and renderer consume exactly the same portal openings.
  for(let i=0;i<idx.length;i+=3){
    const points=idx.slice(i,i+3).map(k=>pos.slice(k*3,k*3+3));
    const cross=v3Cross(v3Sub(points[1],points[0]),v3Sub(points[2],points[0]));
    const area=v3Len(cross);
    if(area<1e-5)continue;
    const normal=v3Scale(cross,1/area);
    const lo=points[0].map((v,j)=>Math.min(v,points[1][j],points[2][j]));
    const hi=points[0].map((v,j)=>Math.max(v,points[1][j],points[2][j]));
    ctx.obs.push({face:points,normal,lo,hi,label:'隧道结构'});
  }
}
function cityTunnelMaterial(){
  return asset('mat:'+cityApi.id+'-tunnel',()=>new T.MeshStandardMaterial({
    color:0x67625c,emissive:0x22201e,roughness:.95,side:T.DoubleSide
  }));
}
function buildCityTunnels(ctx){
  const {pos,idx}=cityTunnelFaces(ctx.a,ctx.b);
  if(!idx.length)return;
  registerTunnelFaces(ctx,pos,idx);
  const x0=pos[0],z0=pos[2];
  for(let i=0;i<pos.length;i+=3){pos[i]-=x0;pos[i+2]-=z0}
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,cityTunnelMaterial());
  geometry.computeBoundingBox();
  mesh.position.set(x0,0,z0);
  (ctx.cameraStructures??=[]).push(mesh);
  mesh.name=cityApi.label+'隧道衬砌';
  mesh.receiveShadow=true;
  ctx.group.add(mesh);
  ctx.geos.push(geometry);
}


function cityNzOutline(houses,tile,x,z,points,y,bottom,h){
  const seed=vhash(x,z,97);
  const wall=new T.Color(NZ_WALL_PALETTE[Math.floor(seed*NZ_WALL_PALETTE.length)]);
  const tint=new T.Color(NZ_ROOF_PALETTE[Math.floor(seed*NZ_ROOF_PALETTE.length)]);
  const sample=window.IMAGERY?.ok?window.IMAGERY.sample(x,z,tile):null;
  if(sample)tint.setRGB(...sample.slice(0,3),T.SRGBColorSpace);
  const precinct=cityPrecinct(x,z);
  let fronts;
  if(precinct){
    const reach=points.reduce((r,p)=>Math.max(r,p.length()),0)+26;
    const roads=samplesNear(x,z,reach,[]).map(i=>game.track.samples[i]).filter(s=>!s.deck&&s.w>0);
    fronts=RallyRuntime.shopFronts(x,z,points,roads);
  }
  houses.outlines.push({x,z,points,y,bottom,top:y+h,seed,wall,tint,precinct,fronts});
}

function cityOutlineEdges(points){
  return points.map((p,i)=>{
    const q=points[(i+1)%points.length],len=p.distanceTo(q)||.01;
    return {p,q,len,c:(q.x-p.x)/len,s:(p.y-q.y)/len};
  });
}

// 道路与实际外墙求交。矩形包围盒会把 L 形楼的内凹空地误当成墙。
function cityOutlineFloor(near,x,z,radius,edges,track=game.track){
  let floor=-Infinity;
  for(const i of near){
    const j=nextInRoad(i,track);
    if(j<0)continue;
    const a=track.samples[i],b=track.samples[j];
    const limit=cityFacadeClearance(i,a,b,track);
    if(limit<=floor||!cityStripHitsBox(a,b,x,z,1,0,radius,radius))continue;
    for(const {p,q,len,c,s} of edges){
      if(cityStripHitsBox(a,b,x+(p.x+q.x)*.5,z+(p.y+q.y)*.5,c,s,len*.5,.08)){floor=limit;break}
    }
    if(floor===Infinity)break;
  }
  return floor;
}

// A national box or an independently simplified HD ring can reach into
// the adjoining property. Keep its height and use, fit the original OSM
// outline, and do not create buildings solely from context references.
function cityNzNeighbour(houses,tile,grid,lot,height){
  const {x,z,ring,radius,preserve}=lot;
  if(cityBuildingReplaced(x,z))return;
  if(game.track.fuel?.replacesRing(ring,x,z))return;
  const points=[];
  for(let i=0;i<ring.length;i+=2)points.push(new T.Vector2(ring[i],ring[i+1]));
  const area=T.ShapeUtils.area(points);
  if(Math.abs(area)<1)return;
  if(area>0)points.reverse();
  const h=height||(Math.abs(area)<180?5.8:Math.abs(area)<475?9.3:14);
  const near=samplesNear(x,z,radius+32,[]);
  const floor=cityOutlineFloor(near,x,z,radius,cityOutlineEdges(points));
  if(floor===Infinity)return;
  const {y,bottom:base}=cityFoundation(tile,x,z,points,null,houses.grade),bottom=Math.max(floor,base);
  if(bottom>=y+h-.1)return;
  tileShade(tile,x,z,radius*.62,radius*.62,1,0,.32);
  if(!preserve&&floor===-Infinity&&cityHouse(tile,houses,grid,near,x,z,points,Math.abs(area),height,y,bottom))return;
  cityNzOutline(houses,tile,x,z,points,y,bottom,h);
}

// 实测轮廓只替换覆盖区内的矩形。每瓦片合并绘制，避免每栋楼占一个 draw call。
function* cityFootprints(tile,detail,houses,grid){
  const tileId=tileKey(tile.ix,tile.iz),rows=detail.tiles[tileId]?.[0];
  if(!rows?.length)return;
  const pos=[],uv=[],style=[],rgb=[],idx=[],near=[],color=new T.Color();
  const boxes=game.track.blocks.get(tileId)||[];
  for(const [x,z,tagHeight,ring] of rows){
    if(houses&&performance.now()>stream.deadline)yield;
    if(ring.length<6||cityBuildingReplaced(x,z))continue;
    if(game.track.fuel?.replacesRing(ring))continue;
    let radius=0,area=0;
    const points=[];
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      const dx=ring[i]-x,dz=ring[i+1]-z;
      points.push(new T.Vector2(dx,dz));
      radius=Math.max(radius,Math.hypot(dx,dz));
      area+=ring[j]*ring[i+1]-ring[j+1]*ring[i];
    }
    const measured=houses?.index?.lookup(x,z,radius);
    if(measured?.home)continue;
    const old=boxes.find(b=>Math.abs(x-b[0])<1.4&&Math.abs(z-b[1])<1.4);
    if(measured?.ring){
      cityNzNeighbour(houses,tile,grid,measured,tagHeight||old?.[4]||0);
      continue;
    }
    if(area>0)points.reverse();
    const edges=cityOutlineEdges(points);
    const floor=cityOutlineFloor(samplesNear(x,z,radius+32,near),x,z,radius,edges);
    if(floor===Infinity)continue;
    const seed=vhash(x,z,97),h=tagHeight||old?.[4]||(Math.abs(area)<360?5.8:Math.abs(area)<950?9.3:14);
    const {y,bottom:baseY}=cityFoundation(tile,x,z,points),top=y+h,bottom=Math.max(baseY,floor);
    if(bottom>=top-.1)continue;
    if(old)tileShade(tile,x,z,old[2]*.5,old[3]*.5,Math.cos(old[5]),Math.sin(old[5]),.32);
    if(houses&&!measured?.preserve&&floor===-Infinity&&cityHouse(tile,houses,grid,near,x,z,points,Math.abs(area)*.5,tagHeight||old?.[4]||0,y,bottom))continue;
    if(houses){
      cityNzOutline(houses,tile,x,z,points,y,bottom,h);
      continue;
    }
    const floors=Math.max(1,Math.round(h/3.35));
    const vertex=(p,height,u,v,roof)=>{
      pos.push(x-tile.x0+p.x,height,z-tile.z0+p.y);uv.push(u,v);style.push(seed,floors,roof);rgb.push(color.r,color.g,color.b);
    };
    color.setHSL(seed<.47?.085:.57,.075+seed*.07,.35+vhash(x,z,261)*.32);
    for(const {p,q,len} of edges){
      const n=pos.length/3,bays=Math.max(1,Math.round(len/3.35));
      const base=(bottom-y)*floors/h;
      vertex(p,bottom,0,base,0);vertex(q,bottom,bays,base,0);
      vertex(p,top,0,floors,0);vertex(q,top,bays,floors,0);
      idx.push(n,n+1,n+2,n+2,n+1,n+3);
    }
    const tint=window.IMAGERY?.ok?window.IMAGERY.sample(x,z,tile):null;
    if(tint)color.setRGB(...tint.slice(0,3),T.SRGBColorSpace);
    else color.lerp(new T.Color(0x465668),.61);
    const n=pos.length/3;
    for(const p of points)vertex(p,top,0,0,1);
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(points,[]))idx.push(n+a,n+c,n+b);
  }
  if(!pos.length)return;
  const g=new T.BufferGeometry();
  for(const [name,values,size] of [['position',pos,3],['color',rgb,3],['uv',uv,2],['facade',style,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(values,size));
  g.setIndex(idx);g.computeVertexNormals();
  const mesh=new T.Mesh(g,asset('mat:city-outline',()=>cityBlockMaterial(true)));
  mesh.position.set(tile.x0,0,tile.z0);
  mesh.castShadow=mesh.receiveShadow=true;
  tile.geos.push(g);tile.meshes.push(mesh);stream.tileRoot.add(mesh);
}

// Road rooms use the survey geometry directly. No meshes, tile jobs or
// visibility checks are needed to query a wall, a bridge or a tunnel.
function roadPhysicsObstacles(track,api,cx,cz,half){
  const obs=[],near=[],index=track.survey?.index,seen=new Set();
  if(track.parkingDeck?.near(cx,cz,half+40))for(const o of track.parkingDeck.obstacles){
    if(Math.abs(o.x-cx)<=half+Math.abs(o.rail.x)+4&&Math.abs(o.z-cz)<=half+Math.abs(o.rail.z)+4)obs.push(o);
  }
  const wall=(a,b,height,label,r)=>obs.push({
    x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,r,label,
    rail:{x:(b.x-a.x)/2,y:(b.y-a.y)/2,z:(b.z-a.z)/2,height}
  });
  function outline(x,z,points,height){
    const key=x+','+z;
    if(seen.has(key)||points.length<3||cityBuildingReplaced(x,z,null,null,track,api))return;
    seen.add(key);
    const radius=Math.max(...points.map(p=>p.length()));
    if(Math.max(Math.abs(x-cx),Math.abs(z-cz))>radius+half+4)return;
    const edges=cityOutlineEdges(points);
    const floor=cityOutlineFloor(citySamplesNear(x,z,radius+32,near,track),x,z,radius,edges,track);
    if(floor===Infinity)return;
    const top=api.terrain(x,z)+(height||6);
    const vertex=p=>({x:x+p.x,z:z+p.y,y:Math.max(floor,api.terrain(x+p.x,z+p.y)-1)});
    for(const {p,q,len} of edges){
      if(len<.02)continue;
      const a=vertex(p),b=vertex(q);
      if(top>Math.min(a.y,b.y))wall(a,b,top-Math.min(a.y,b.y),'建筑外墙',.1);
    }
  }
  function ring(x,z,points,h,absolute){
    const v=[];
    for(let i=0;i<points.length;i+=2)
      v.push(new T.Vector2(points[i]-(absolute?x:0),points[i+1]-(absolute?z:0)));
    outline(x,z,v,h);
  }
  const reach=half+165;
  for(let i=Math.floor((cx-reach)/TILE);i<=Math.floor((cx+reach)/TILE);i++){
    for(let j=Math.floor((cz-reach)/TILE);j<=Math.floor((cz+reach)/TILE);j++){
      const key=tileKey(i,j);
      for(const home of index?.tiles(i,j)||[]){
        if(Math.max(Math.abs(home.x-cx),Math.abs(home.z-cz))<=half+40)ring(home.x,home.z,home.ring,home.ridge,false);
      }
      const details=track.details.filter(d=>d.tiles[key]?.[0]?.length);
      for(const d of details)for(const [x,z,h,points] of d.tiles[key][0]){
        if(Math.max(Math.abs(x-cx),Math.abs(z-cz))>reach)continue;
        ring(x,z,points,h,true);
      }
      for(const [x,z,w,d,h,angle] of track.blocks.get(key)||[]){
        if(track.fuel?.replacesBox(x,z,w,d))continue;
        if(Math.max(Math.abs(x-cx),Math.abs(z-cz))>half+4+Math.hypot(w,d)/2||
           details.some(p=>Math.max(Math.abs(x-p.origin[0]),Math.abs(z-p.origin[1]))<p.radius))continue;
        const measured=index?.lookup(x,z,Math.hypot(w,d)*.5);
        if(measured?.home)continue;
        if(measured?.ring){ring(measured.x,measured.z,measured.ring,h,false);continue}
        const c=Math.cos(angle),s=Math.sin(angle);
        outline(x,z,[[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>
          new T.Vector2((c*u*w+s*v*d)/2,(c*v*d-s*u*w)/2)),h);
      }
    }
  }
  for(const i of citySamplesNear(cx,cz,half+track.spatial.maxSpan+track.width+6,[],track)){
    const s=track.samples[i],road=track.roads[s.road];
    if(i>=road._end)continue;
    if(road.structure===-1||road.openApproach){
      const {pos,idx}=cityTunnelFaces(i,i+1,track,api);
      registerTunnelFaces({obs},pos,idx);
    }
    if(!(s.deck&&track.samples[i+1].deck)&&!waterBridge(road,track))continue;
    for(const side of [-1,1]){
      const edge=k=>{
        const a=track.samples[k],width=side*(a.w*.5+.5);
        if(a.section?.inner===side&&a.section.shoulder<.75)return;
        const x=a.p.x+a.r.x*width,z=a.p.z+a.r.z*width,y=a.p.y-CITY_SHOULDER_DROP;
        if(track.parkingDeck?.height(x,z,y)>=y-.3)return;
        if(!cityMergeOpening(k,x,y,z,track))return {x,y:y+.3,z};
      };
      const a=edge(i),b=edge(i+1);
      if(a&&b&&!deckRailHitsLane(track,a,b,near))wall(a,b,.7,'护栏',.15);
    }
  }
  return obs;
}
