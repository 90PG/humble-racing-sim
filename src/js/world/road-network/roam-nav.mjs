// ========== 自由漫游：导航（路网寻路 · 目的地 · 转向提示） ==========
// 大地图（511）点地标 / 导航面板选目的地 → 在城市路网上跑 cityNavPath（061 的 A*），得到一串样点。
// 166 把它铺成地面导航带（贴车道中心、与行车线同一套画法——漫游里的“最佳线路”就是它）；
// 510 在小地图 / 总览 / 大地图上把路线高亮，520 的 HUD 报剩余距离与下一个转弯。
// 纯数据与图算法，不碰 THREE（地面带的网格在 166 建）。跑图时玩家偏离路线会自动重算（Forza 式 reroute）。
// 自 060-roam-nav.js 迁移为 ESM：页面态与跨层函数经 deps 惰性注入——
// 061 的城市图 API（cityNearest/cityNavPath/cityDistrictAt）、110/130 的样点查询（samplesNear/
// nearestRaw/groundHeight）、061-japan 的地址包读取、058 的 ROAM/ROAM_ROADS 注册表、NATIONS、
// NZ_SH_REFS 与 166 的导航带网格（navBuildRibbon/navRemoveRibbon）。部分台架不装载这些块，
// 依赖 getter 未求值不解引用。i18n 来自 infrastructure 层。

import {clamp,wrapA} from "../../simulation/math.mjs";
import {routeTime} from "./route-time.mjs";

export function createRoamNav(deps){
// i18n（t/foldSearchChars/nameAliases/trName）同为 010 解构的全局，经 deps 注入。
let nav={active:false,poi:-1,goal:null,route:null,graph:null,mesh:null,ptr:0,offT:0,hud:{dest:'',left:'',turn:''}};
// 结点序列展开成样点序列（同路逐样点走；闭环绕回；路口直接跳到对面路的样点）
function roamExpandPath(path){
  const {samples:S,roadOf}=deps.game.track,out=[path[0]];
  const road=i=>roadOf?roadOf[i]:S[i].road;
  for(let k=1;k<path.length;k++){
    const a=path[k-1],b=path[k];
    if(road(a)===road(b)){
      const rd=deps.ROAM_ROADS[road(a)];
      if(deps.game.track.cityMap&&deps.game.track.junctionBySample.get(a)?.includes(b))out.push(b);
      else if(rd.loop&&Math.min(a,b)===rd._start&&Math.max(a,b)===rd._end)out.push(b);
      else if(b>a)for(let i=a+1;i<=b;i++)out.push(i);
      else for(let i=a-1;i>=b;i--)out.push(i);
    }else out.push(b);
  }
  // A departure penalty can send the route to the next node and straight
  // back over the same samples. Turn in place instead of following a U-turn
  // whose radius is half a lane, smaller than the vehicle's turning circle.
  const again=out.indexOf(out[0],1);
  if(again>0&&again+1<out.length&&again%2===0){
    let i=1;
    while(i<again/2&&out[i]===out[again-i])i++;
    if(i===again/2)out.splice(0,again);
  }
  return out;
}
function roamLaneOffset(s,r){
  const w=s.w??r.w??0,lanes=s.lanes??r.lanes??(r.oneway?1:2);
  if(w<4.6||lanes<=1)return 0;
  const outer=Math.min(w*.5-1.25,w*.5*(1-1/lanes));
  return s.lane?Math.max(-outer,outer-s.lane*w/lanes):outer;
}
// +Z 朝南，沿路线的左法向是 (dz,-dx)。玩家导航与 NPC 路权分开，偏移统一按实际行进方向计算。
function roamLanePath(route,S,roads,cityId,uphill=false){
  const side=cityId==='beijing'?-1:1;
  const n=route.length,points=[],dist=new Float64Array(n),offset=new Float32Array(n);
  for(let i=0;i<n;i++){
    const s=S[route[i]],r=roads[s.road];
    // 车道从行驶方向的左侧起算。单车道、窄巷居中。
    offset[i]=roamLaneOffset(s,r);
    if(i){
      const a=S[route[i-1]].p;
      dist[i]=dist[i-1]+Math.hypot(s.p.x-a.x,s.p.z-a.z);
    }
  }
  // Player routes normally follow the leftmost lane. At a fork,
  // follow the matching parent lane, easing back over the next 55 m.
  if(cityId==='nz'&&S[route[0]]?.lane==null)for(let i=0;i<n;i++){
    const section=S[route[i]].section;
    if(!section?.laneBase)continue;
    const dir=route[i+1]===section.parent?1:route[i-1]===section.parent?-1:0;
    if(!dir)continue;
    const start=i+dir,parent=S[section.parent];
    for(let j=start;j>=0&&j<n&&S[route[j]].road===parent.road;j+=dir){
      const distance=Math.abs(dist[j]-dist[start]);
      if(distance>=65)break;
      const t=Math.max(0,(distance-10)/55),s=S[route[j]];
      const lane=section.laneBase*(1-t*t*(3-2*t));
      offset[j]=Math.min(offset[j],roamLaneOffset({w:s.w,lanes:s.lanes,lane},roads[s.road]));
    }
  }
  // 按米取前后参考点，跨路口重复节点也能得到相同的切向和车道过渡。
  function at(d,j){
    const a=S[route[j-1]].p,b=S[route[j]].p;
    const f=(d-dist[j-1])/(dist[j]-dist[j-1]||1);
    return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,o:offset[j-1]+(offset[j]-offset[j-1])*f};
  }
  const end=dist[n-1];
  let lo=1,hi=1;
  for(let i=0;i<n;i++){
    const p=S[route[i]].p,d=dist[i],radius=Math.min(6,d,end-d);
    const start=Math.max(0,d-6),stop=Math.min(end,d+6);
    while(lo<n-1&&dist[lo]<start)lo++;
    while(hi<n-1&&dist[hi]<stop)hi++;
    const a=at(start,lo),b=at(stop,hi);
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    const span=stop-start,f=span?(d-start)/span:0;
    const blend=radius/12;
    let lateral=a.o+(b.o-a.o)*f;
    // NPC lane offsets can jump at a shared node. Averaging just the
    // endpoints moves the car half a lane sideways six metres too early.
    if(S[route[i]].lane!=null&&span>.01&&lo<hi&&a.o!==b.o){
      let area=0,prev=start,value=a.o;
      for(let j=lo;j<hi;j++){
        area+=(dist[j]-prev)*(value+offset[j]);
        prev=dist[j];value=offset[j];
      }
      lateral=(area+(stop-prev)*(value+b.o))/(2*span);
    }
    const scale=side*lateral/Math.max(len,radius,.001);
    points.push({x:p.x+(a.x+dx*f-p.x)*blend+dz*scale,
                 z:p.z+(a.z+dz*f-p.z)*blend-dx*scale,y:p.y});
  }
  if(cityId==='nz')roamJoinCarriageways(route,S,offset,dist,points);
  if(uphill)roamTightCorners(route,S,roads,dist,points);
  return points;
}
// A separated carriageway can join a wider way one lane away from its
// centreline. Connect the lane ends when they already coincide in space.
function roamJoinCarriageways(route,S,offset,dist,points){
  for(let i=1;i+2<route.length;i++){
    const gap=dist[i+1]-dist[i];
    const a=S[route[i]],b=S[route[i+1]];
    if(gap<.4||gap>4.01&&a.section?.parent==null&&b.section?.parent==null)continue;
    if(a.road===b.road||Math.abs(a.p.y-b.p.y)>1.3)continue;
    const prev=S[route[i-1]],next=S[route[i+2]];
    if(prev.road!==a.road||b.road!==next.road)continue;
    const u=dist[i]-dist[i-1],v=dist[i+2]-dist[i+1];
    if(u<.01||v<.01)continue;
    const ax=(a.p.x-prev.p.x)/u,az=(a.p.z-prev.p.z)/u;
    const bx=(next.p.x-b.p.x)/v,bz=(next.p.z-b.p.z)/v;
    if(ax*bx+az*bz<.8)continue;
    const x=a.p.x+az*offset[i],z=a.p.z-ax*offset[i];
    const dx=b.p.x+bz*offset[i+1]-x,dz=b.p.z-bx*offset[i+1]-z;
    if(Math.hypot(dx,dz)>Math.min(1.35,gap*.65))continue;
    points[i].x=points[i+1].x=x+dx*.5;
    points[i].z=points[i+1].z=z+dz*.5;
    // The six-metre tangent window affected neighbouring points too.
    for(const dir of [-1,1]){
      const start=dir<0?i:i+1;
      let end=start;
      while(end+dir>=0&&end+dir<route.length&&Math.abs(dist[end]-dist[start])<6&&
        S[route[end+dir]].road===S[route[start]].road)end+=dir;
      const span=dist[end]-dist[start];
      if(Math.abs(span)<.01)continue;
      for(let j=start+dir;j!==end;j+=dir){
        const f=(dist[j]-dist[start])/span;
        points[j].x=points[start].x+(points[end].x-points[start].x)*f;
        points[j].z=points[start].z+(points[end].z-points[start].z)*f;
      }
    }
  }
}
// A fixed inside offset can fold a tight turn back on itself. Taper it
// in the original road frame so duplicated graph nodes remain coincident.
function roamTightCorners(route,S,roads,dist,points){
  const weight=new Float32Array(route.length);
  for(let i=1;i+1<route.length;i++){
    if(dist[i]-dist[i-1]<.01)continue;
    let j=i+1;
    while(j<route.length&&dist[j]-dist[i]<.01)j++;
    if(j===route.length)break;
    const a=S[route[i-1]].p,b=S[route[i]].p,c=S[route[j]].p;
    const u=dist[i]-dist[i-1],v=dist[j]-dist[i];
    const incoming=S[route[i-1]],exit=S[route[j]];
    const cross=((c.x-b.x)*(b.z-a.z)-(c.z-b.z)*(b.x-a.x))/(u*v);
    const dot=((c.x-b.x)*(b.x-a.x)+(c.z-b.z)*(b.z-a.z))/(u*v);
    const single=exit.w<4.6||exit.lanes===1;
    const hairpin=dot<-.46&&cross>0;
    if(!hairpin&&(cross<.7||c.y-b.y<.14*v&&(!single||b.y-a.y<.14*u)))continue;
    if(incoming.w<5.85||roads[incoming.road].lanes!==2||
       [incoming,exit].some(s=>s.deck||s.section||roads[s.road].structure||roads[s.road].roundabout))continue;
    const ratio=single?1:hairpin?.72:.32;
    let first=i;
    while(first>0&&dist[i]-dist[first-1]<18)first--;
    for(let k=first;k<route.length&&dist[k]-dist[i]<18;k++){
      const w=ratio*Math.min(1,(18-Math.abs(dist[k]-dist[i]))/10);
      weight[k]=Math.max(weight[k],w);
    }
  }
  for(let i=0;i<points.length;i++){
    if(!weight[i])continue;
    const s=S[route[i]],r=roads[s.road],p=points[i];
    if(r.structure||r.roundabout||s.section||s.deck)continue;
    p.x+=(s.p.x-p.x)*weight[i];p.z+=(s.p.z-p.z)*weight[i];
  }
}
function roamRouteTurns(route,cum,points){
  const {samples:S,roadOf}=deps.game.track,turns=[];let last=-1e9;
  const road=i=>roadOf?roadOf[i]:S[i].road;
  for(let k=3;k<route.length-3;k++){
    const a=points[k-3],b=points[k],c=points[k+3];
    const hdA=Math.atan2(b.x-a.x,b.z-a.z),hdB=Math.atan2(c.x-b.x,c.z-b.z);
    let d=hdB-hdA;d=((d+Math.PI*3)%(Math.PI*2))-Math.PI;
    const junc=road(route[k])!==road(route[k+1]);
    if(!(junc&&Math.abs(d)>.35)&&Math.abs(d)<.55)continue;
    if(cum[k]-last<40)continue;
    last=cum[k];
    turns.push({k:k,cum:cum[k],dir:d>0?1:-1,u:Math.abs(d)>2.4,rd:road(route[Math.min(k+6,route.length-1)])});
  }
  return turns;
}
// 高度感知的最近路样点（deps.nearestRaw 不看 y：车在桥下会被吸到头顶的首都高桥面上——导航就会规划一条上天桥的路线）。
// 先在小半径里找，找不到再扩环；同一环里按「水平距 + 高度差×4」打分（与 nearestSample 同口径）
function navNearest(x,z,y){
  if(deps.game.track.cityMap)return deps.cityNearest(x,z,-1,y);
  const S=deps.game.track.samples,tmp=nav.tmp||(nav.tmp=[]);
  for(let ring=0;ring<14;ring++){
    const r=48+ring*72;
    const list=deps.samplesNear(x,z,r,tmp);
    if(!list.length)continue;
    let best=-1,bd=1e18;
    for(let m=0;m<list.length;m++){const i=list[m],p=S[i].p,d=(p.x-x)**2+(p.z-z)**2,sc=y==null?d:d+((p.y-y)*4)**2;
      if(sc<bd){bd=sc;best=i}}
    if(best>=0)return{index:best,distance:Math.sqrt(Math.min(bd,1e18)),sample:S[best]};
  }
  return deps.nearestRaw(x,z,1);
}
// —— 设定 / 清除目的地 ——
function navSetPOI(pi,retry){
  if(!deps.game.track||!deps.game.track.roam)return;
  const poi=deps.ROAM.pois[pi];if(!poi)return;
  navSetTarget(poi.driveX??poi.x,poi.driveZ??poi.z,poi.n,retry,pi);
}
function navRoadLabel(index){
  const name=deps.ROAM_ROADS[deps.game.track.samples[index].road]?.label;
  return name==='Ramp'?deps.t('nav.unnamedRamp'):!name||name==='Road'?deps.t('nav.unnamedRoad'):name;
}
const navRoadSuffixes={
  st:'street',rd:'road',ave:'avenue',av:'avenue',hwy:'highway',dr:'drive',ln:'lane',
  pl:'place',cres:'crescent',tce:'terrace',pde:'parade',ct:'court',sq:'square',
  gr:'grove',cl:'close',esp:'esplanade',mt:'mount',
};
const navGenericRoadWords=new Set(['street','road','avenue','highway','drive','lane','place','crescent','terrace','parade','court','square','grove','close','esplanade','way','motorway','state']);
function navNormalizeWords(value){
  const folded=typeof deps.foldSearchChars==='function'?deps.foldSearchChars(String(value||'')):String(value||'');
  return folded.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim()
    .replace(/\bsh(?=\s*\d)/g,'state highway')
    .replace(/\b(st|rd|ave|av|hwy|dr|ln|pl|cres|tce|pde|ct|sq|gr|cl|esp|mt)\b/g,word=>navRoadSuffixes[word]);
}
function navRoadSearchKey(value){
  return navNormalizeWords(value).replaceAll(' ','');
}
function navSearchTokens(value){
  const w=navNormalizeWords(value);
  return w?w.split(' '):[];
}
function navSearchKeys(values){
  const keys=new Set();
  for(const raw of values){
    if(!raw)continue;
    const aliases=typeof deps.nameAliases==='function'?deps.nameAliases(raw):[raw];
    for(const name of aliases){
      const key=navRoadSearchKey(name);
      if(key)keys.add(key);
    }
  }
  return [...keys];
}
function navSearchTokenSets(values){
  const sets=[],seen=new Set();
  for(const raw of values){
    if(!raw)continue;
    const aliases=typeof deps.nameAliases==='function'?deps.nameAliases(raw):[raw];
    for(const name of aliases){
      const toks=navSearchTokens(name);
      if(!toks.length)continue;
      const sig=toks.join(' ');
      if(!seen.has(sig)){seen.add(sig);sets.push(toks)}
    }
  }
  return sets;
}
function navEditDist(a,b,maxDist){
  const m=a.length,n=b.length;
  if(Math.abs(m-n)>maxDist)return maxDist+1;
  if(a===b)return 0;
  let prev2=null,prev=new Array(n+1),curr=new Array(n+1);
  for(let j=0;j<=n;j++)prev[j]=j;
  for(let i=1;i<=m;i++){
    curr[0]=i;
    let rowMin=i;
    const ai=a.charCodeAt(i-1);
    for(let j=1;j<=n;j++){
      const cost=ai===b.charCodeAt(j-1)?0:1;
      let v=Math.min(prev[j]+1,curr[j-1]+1,prev[j-1]+cost);
      if(i>1&&j>1&&ai===b.charCodeAt(j-2)&&a.charCodeAt(i-2)===b.charCodeAt(j-1)){
        v=Math.min(v,prev2[j-2]+1);
      }
      curr[j]=v;
      if(v<rowMin)rowMin=v;
    }
    if(rowMin>maxDist)return maxDist+1;
    prev2=prev;prev=curr;curr=new Array(n+1);
  }
  return prev[n];
}
function navTokenMatch(qTok,tTok){
  if(tTok===qTok)return 0;
  if(tTok.startsWith(qTok))return 1;
  if(qTok.length>=2&&tTok.includes(qTok))return 2;
  if(qTok.length>=4&&tTok.length>=4){
    const maxD=qTok.length>=6&&tTok.length>=6&&qTok[0]===tTok[0]?2:1;
    const d=navEditDist(qTok,tTok,maxD);
    if(d<=maxD)return d===1?5:6;
  }
  return 9;
}
function navFuzzyKeyRank(qKey,key,tokens){
  if(!qKey||!key)return 9;
  // 1. 首字母缩写（如 lq -> Lambton Quay, cp -> Courtenay Place）
  if(tokens&&tokens.length>=2&&qKey.length>=2&&qKey.length<=tokens.length){
    let acro='';
    for(const w of tokens)acro+=w[0];
    if(acro.startsWith(qKey))return 4;
  }
  // 2. 有序跳字子序列（如 lquay -> Lambton Quay, qtown -> Queenstown；长度越贴近得分越高）
  if(qKey.length>=3&&qKey.length<key.length&&qKey[0]===key[0]&&qKey.length*3>=key.length){
    let qi=0;
    for(let ki=0;ki<key.length&&qi<qKey.length;ki++)if(key.charCodeAt(ki)===qKey.charCodeAt(qi))qi++;
    if(qi===qKey.length)return 4+(key.length-qKey.length)/(key.length+1);
  }
  // 3. 拼写容错（全串 Damerau-Levenshtein）
  if(qKey.length>=4&&key.length>=4){
    const maxD=qKey.length>=6&&key.length>=6&&qKey[0]===key[0]?2:1;
    const d=navEditDist(qKey,key,maxD);
    if(d<=maxD)return d===1?5:6;
  }
  return 9;
}
function navMatchTokensScore(queryTokens,nameTokenSets,areaTokens){
  if(!queryTokens||!queryTokens.length)return 9;
  let best=9;
  const checkAgainst=nameToks=>{
    if(queryTokens.length===1){
      const q=queryTokens[0];
      if(q.length<4)return 9;
      let b=9;
      for(const tTok of nameToks){
        const r=navTokenMatch(q,tTok);
        if(r<b)b=r;
      }
      return b>=5&&nameToks.length>1?b+0.5:b;
    }
    let nameHits=0,fuzzyCount=0,worst=0;
    for(const q of queryTokens){
      let rName=9;
      for(const tTok of nameToks){
        const r=navTokenMatch(q,tTok);
        if(r<rName)rName=r;
        if(rName===0)break;
      }
      let rArea=9;
      if(rName>1&&areaTokens&&areaTokens.length){
        for(const aTok of areaTokens){
          const r=navTokenMatch(q,aTok);
          if(r<rArea)rArea=r;
          if(rArea===0)break;
        }
      }
      const r=Math.min(rName,rArea);
      if(r>=9)return 9;
      if(rName<=rArea&&rName<9)nameHits++;
      if(r>=5)fuzzyCount++;
      if(r>worst)worst=r;
    }
    if(!nameHits||fuzzyCount>1)return 9;
    return worst>=5?worst:3;
  };
  for(const toks of nameTokenSets||[]){
    const r=checkAgainst(toks);
    if(r<best)best=r;
    if(best<=3)break;
  }
  return best;
}
const navRoadSearchIndex=new WeakMap();
const navPlaceSearchIndex=new WeakMap();
function navRoadCandidate(road,x,z,minDistance2=0,skip=-1){
  const P=deps.game.track.positions;
  let index=-1,distance2=Infinity;
  for(let i=road._start;i<=road._end;i++){
    if(i===skip)continue;
    const p=P?null:deps.game.track.samples[i].p;
    const dx=(P?P[i*4]:p.x)-x,dz=(P?P[i*4+2]:p.z)-z;
    const d=dx*dx+dz*dz;
    if(d<minDistance2||d>=distance2)continue;
    index=i;distance2=d;
  }
  return {index,distance2,label:road.label};
}
function navRoadIndexForTrack(){
  let names=navRoadSearchIndex.get(deps.game.track);
  if(names)return names;
  names=new Map();
  const shMap=deps.game.track.nation==='nz'&&typeof deps.NZ_SH_REFS!=='undefined'?deps.NZ_SH_REFS:null;
  const generic=/^(?:road|ramp|道路|匝道)$/i;
  const add=(key,road,fallback,tokSource)=>{
    if(!key)return;
    let bucket=names.get(key);
    if(!bucket){
      bucket=[];
      bucket._tokens=navSearchTokens(tokSource||fallback||road.label||'');
      names.set(key,bucket);
    }
    bucket.push(fallback?{road,fallback}:road);
  };
  for(const road of deps.ROAM_ROADS||[]){
    if(road.scn?.rail)continue;
    const label=road.label?.trim();
    const named=label&&!generic.test(label);
    if(named)add(navRoadSearchKey(label),road,null,label);
    if(shMap){
      const ref=shMap.get(road.id);
      if(ref){
        const refLabel='SH '+ref,refKey=navRoadSearchKey(refLabel);
        if(!named||refKey!==navRoadSearchKey(label))add(refKey,road,named?null:refLabel,refLabel);
      }
    }
  }
  navRoadSearchIndex.set(deps.game.track,names);
  return names;
}
function navMatchRoadRank(roadKey,roadTokens,queryKey,queryTokens,areaTokens){
  // Prefix and typo matching must preserve the full highway number.
  const ref=/^(?:statehighway|sh)(\d+)$/.exec(queryKey);
  if(ref&&!roadKey.match(/\d+/g)?.includes(ref[1]))return 9;
  const idx=roadKey.indexOf(queryKey);
  if(idx>=0)return roadKey===queryKey?0:idx===0?1:2;
  let best=9;
  if(queryTokens.length){
    const tokRank=navMatchTokensScore(queryTokens,[roadTokens],areaTokens);
    if(tokRank<best)best=tokRank;
  }
  if(best>4){
    const fz=navFuzzyKeyRank(queryKey,roadKey,roadTokens);
    if(fz<best)best=fz;
  }
  return best;
}
function navSearchRoads(query,limit=12){
  const key=navRoadSearchKey(query);
  if(!key||!deps.game.track?.roam)return [];
  const qTokens=navSearchTokens(query);
  const names=navRoadIndexForTrack();
  const results=[],{x,z}=deps.game.car.position;
  for(const [name,roads] of names){
    const rank=navMatchRoadRank(name,roads._tokens||[],key,qTokens,null);
    if(rank>=9)continue;
    let best=null;
    for(const entry of roads){
      const road=entry.road||entry;
      if(road.bounds){
        const [x0,z0,x1,z1]=road.bounds;
        if(Math.max(x0-x,0,x-x1)**2+Math.max(z0-z,0,z-z1)**2>=(best?.distance2??Infinity))continue;
      }
      const candidate=navRoadCandidate(road,x,z);
      if(entry.fallback)candidate.label=entry.fallback;
      if(candidate.distance2<(best?.distance2??Infinity))best=candidate;
    }
    if(best)results.push({...best,key:name,rank});
  }
  results.sort((a,b)=>a.rank-b.rank||a.distance2-b.distance2);
  const dedup=[],seenIdx=new Set();
  for(const item of results){
    if(seenIdx.has(item.index))continue;
    seenIdx.add(item.index);
    dedup.push(item);
    if(dedup.length>=limit)break;
  }
  return dedup;
}
function navSearchRoadTarget(index,label){
  const {x,y,z}=deps.game.car.position,from=navNearest(x,z,y).index;
  if(deps.cityNavPath(from,index)?.length>1)return index;
  // A name can cover several carriageways, including one-way or detached sections.
  const roads=navRoadIndexForTrack().get(navRoadSearchKey(label));
  if(!roads)return -1;
  const minDistance2=index===from?100**2:0;
  const alternatives=roads.map(entry=>navRoadCandidate(entry.road||entry,x,z,minDistance2,from))
    .filter(candidate=>candidate.index>=0&&candidate.index!==index)
    .sort((a,b)=>a.distance2-b.distance2);
  if(!alternatives.length&&from===index)return from;
  for(const candidate of alternatives.slice(0,8)){
    if(deps.cityNavPath(from,candidate.index)?.length>1)return candidate.index;
  }
  return -1;
}
function navSearchNationArea(NW,x,z){
  if(!NW?.cfg?.index)return null;
  let best=null,bd=Infinity;
  for(const pref of NW.cfg.index){
    const b=pref.bounds;
    if(!b)continue;
    const d=Math.hypot(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-z,0,z-b[3]));
    if(d<bd){bd=d;best=pref}
    if(d===0)break;
  }
  return best;
}
function navSearchAreaLabel(x,z,NW,regionId){
  if(deps.game.track.cityMap&&typeof deps.cityDistrictAt==='function'){
    const hit=deps.cityDistrictAt(x,z);
    if(hit)return hit;
  }
  if(NW?.cfg?.index){
    const byId=regionId?NW.cfg.index.find(p=>p.id===regionId):null;
    if(byId)return byId.name;
    const pref=navSearchNationArea(NW,x,z);
    if(pref)return pref.name;
  }
  return '';
}
function navRegionTokens(pref){
  if(!pref)return [];
  const out=new Set();
  for(const set of navSearchTokenSets([pref.name,pref.id,pref.capital]))for(const w of set)out.add(w);
  return [...out];
}
function navBuildPlaceIndex(){
  const cached=navPlaceSearchIndex.get(deps.game.track);
  if(cached)return cached;
  const items=[],seen=new Map();
  const NW=deps.game.track.nation&&typeof deps.NATIONS!=='undefined'?deps.NATIONS[deps.game.track.nation]:null;
  const addPlace=(entry,dedupeRadius=2500)=>{
    const label=entry.label?.trim();
    if(!label||!Number.isFinite(entry.x)||!Number.isFinite(entry.z))return;
    const rawNames=[label,...(entry.extraNames||[])];
    const keys=navSearchKeys(rawNames);
    if(!keys.length)return;
    const tokenSets=navSearchTokenSets(rawNames);
    const aliasKeys=entry.aliases?.length?navSearchKeys(entry.aliases).filter(k=>!keys.includes(k)):[];
    const aliasTokenSets=entry.aliases?.length?navSearchTokenSets(entry.aliases):[];
    let region=entry.region||null,area=entry.area||'';
    let pref=null;
    if(NW?.cfg?.index){
      pref=region?NW.cfg.index.find(p=>p.id===region):navSearchNationArea(NW,entry.x,entry.z);
      if(pref&&!region)region=pref.id;
      if(pref&&!area&&pref.name!==label)area=pref.name;
    }
    const areaTokSet=new Set();
    for(const set of navSearchTokenSets([area,pref?.name,pref?.capital,region]))for(const w of set)areaTokSet.add(w);
    const areaTokens=[...areaTokSet];
    const primaryKey=keys[0],r2=dedupeRadius*dedupeRadius;
    const bucket=seen.get(primaryKey);
    if(bucket){
      for(const prev of bucket){
        const dx=prev.x-entry.x,dz=prev.z-entry.z;
        if(dx*dx+dz*dz<=r2){
          for(const k of keys)if(!prev.keys.includes(k))prev.keys.push(k);
          for(const k of aliasKeys)if(!prev.keys.includes(k)&&!prev.aliasKeys.includes(k))prev.aliasKeys.push(k);
          for(const s of tokenSets)if(!prev.tokenSets.some(p=>p.join(' ')===s.join(' ')))prev.tokenSets.push(s);
          for(const s of aliasTokenSets)if(!prev.aliasTokenSets.some(p=>p.join(' ')===s.join(' ')))prev.aliasTokenSets.push(s);
          for(const w of areaTokens)if(!prev.areaTokens.includes(w))prev.areaTokens.push(w);
          if(prev.poiIndex<0&&entry.poiIndex>=0)prev.poiIndex=entry.poiIndex;
          if(!prev.region&&region)prev.region=region;
          if(!prev.area&&area)prev.area=area;
          return;
        }
      }
    }
    const item={
      kind:entry.kind,label,keys,aliasKeys,tokenSets,aliasTokenSets,areaTokens,
      x:entry.x,z:entry.z,poiIndex:entry.poiIndex??-1,region,
      area,zoomWidth:entry.zoomWidth||2200,
    };
    items.push(item);
    if(bucket)bucket.push(item);else seen.set(primaryKey,[item]);
  };
  // 1. 赛道（全国世界所有真实赛道 + 当前 deps.ROAM.pois 赛道）
  const tracks=NW&&typeof deps.NATION_TRACKS!=='undefined'&&deps.NATION_TRACKS?.[NW.key]||[];
  for(const tk of tracks){
    if(!tk.start)continue;
    const pref=tk.region?NW.cfg.index.find(p=>p.id===tk.region):navSearchNationArea(NW,tk.start[0],tk.start[1]);
    const poiIndex=(deps.ROAM?.pois||[]).findIndex(p=>p.circuit===tk.id||p.n===tk.short);
    addPlace({kind:'circuit',label:tk.name||tk.short,extraNames:[tk.short,tk.id],x:tk.start[0],z:tk.start[1],
      poiIndex,region:pref?.id||tk.region||null,area:pref?.name||'',zoomWidth:2400},4000);
  }
  // 2. 当前世界地标与地点（deps.ROAM.pois）
  if(deps.ROAM?.pois){
    deps.ROAM.pois.forEach((p,i)=>{
      const x=p.driveX??p.x,z=p.driveZ??p.z;
      const kind=p.circuit?'circuit':p.kind==='station'?'station':p.district?'district':'landmark';
      addPlace({kind,label:p.n,aliases:typeof p.aliases==='string'?[p.aliases]:[],x,z,poiIndex:i,zoomWidth:kind==='district'?6000:2200},kind==='district'?4000:1800);
    });
  }
  // 3. 全国一级行政区 / 県 / 大区（未加载区域也可直接搜索）
  if(NW?.cfg?.index){
    for(const pref of NW.cfg.index){
      const [sx,sz]=pref.start||[(pref.bounds[0]+pref.bounds[2])/2,(pref.bounds[1]+pref.bounds[3])/2];
      addPlace({kind:'region',label:pref.name,extraNames:[pref.id],aliases:[pref.capital],
        x:sx,z:sz,region:pref.id,area:pref.capital||'',zoomWidth:14000},6000);
    }
  }
  // 4. 全国城市 / 城镇（N.trunk.places：日本 817 城 / 新西兰 20 城，常驻内存）
  if(NW?.trunk?.places){
    for(const pl of NW.trunk.places){
      const pref=navSearchNationArea(NW,pl[1],pl[2]);
      addPlace({kind:'city',label:pl[0],x:pl[1],z:pl[2],region:pref?.id||null,
        area:pref&&pref.name!==pl[0]?pref.name:'',zoomWidth:7000},4000);
    }
  }
  // 5. 城区 / 郊区 / 街道区划（单城完整区划、高清叠加层郊区、当前包 districts）
  if(deps.ROAM?.areas){
    for(const area of deps.ROAM.areas){
      addPlace({kind:'district',label:area.n,x:area.x,z:area.z,zoomWidth:5000},2500);
    }
  }
  if(NW?.activeCityOverlays){
    for(const ov of NW.activeCityOverlays()){
      for(const area of ov.data?.areas||[]){
        addPlace({kind:'district',label:area.n,x:area.x,z:area.z,region:ov.config.region,zoomWidth:4500},2500);
      }
    }
  }
  if(deps.game.track.cityMap&&typeof deps.cityApi!=='undefined'&&deps.cityApi?.districts){
    for(const d of deps.cityApi.districts){
      const anchor=d[3];
      const b=d[1];
      const x=anchor?anchor[0]:b?(b[0]+b[2])/2:NaN;
      const z=anchor?anchor[1]:b?(b[1]+b[3])/2:NaN;
      addPlace({kind:'district',label:d[0],x,z,zoomWidth:6000},4000);
    }
  }
  // 6. 车站（驻留 SKPV 着色层包中的车站清单）
  if(NW?.skins){
    for(const [regionId,skin] of NW.skins){
      const pref=NW.cfg.index.find(p=>p.id===regionId);
      for(const st of skin?.stations||[]){
        addPlace({kind:'station',label:st[0],x:st[1],z:st[2],region:regionId,
          area:pref?.name||'',zoomWidth:1800},600);
      }
    }
  }
  const entry={items,packRoads:null};
  navPlaceSearchIndex.set(deps.game.track,entry);
  return entry;
}
function navPackRoadEntries(NW){
  if(!NW||typeof deps.nationPackRoadIndex!=='function')return [];
  const withSh=NW.key==='nz',out=[];
  const seen=new Map();
  const addPack=(pack,kind,regionId)=>{
    for(const entry of deps.nationPackRoadIndex(pack,withSh)){
      const key=navRoadSearchKey(entry.label);
      if(!key)continue;
      const prev=seen.get(key);
      if(prev){
        if(prev.kind==='highway'&&kind==='road'){prev.kind='road';prev.region=regionId}
        for(let i=0;i<entry.pts.length;i+=2)if(prev.pts.length<160)prev.pts.push(entry.pts[i],entry.pts[i+1]);
        continue;
      }
      const item={kind,label:entry.label,key,tokens:navSearchTokens(entry.label),pts:entry.pts.slice(),region:regionId||null};
      seen.set(key,item);
      out.push(item);
    }
  };
  for(const id of NW.resident||[]){
    const pack=NW.packs?.get(id);
    if(pack)addPack(pack,'road',id);
  }
  if(NW.trunk)addPack(NW.trunk,'highway',null);
  return out;
}
function navMatchRank(keys,aliasKeys,queryKey,queryTokens,tokenSets,aliasTokenSets,areaTokens){
  let best=9;
  for(const k of keys){
    const idx=k.indexOf(queryKey);
    if(idx<0)continue;
    const rank=k===queryKey?0:idx===0?1:2;
    if(rank<best)best=rank;
    if(best===0)return 0;
  }
  if(best<9)return best;
  for(const k of aliasKeys){
    const idx=k.indexOf(queryKey);
    if(idx<0)continue;
    const rank=k===queryKey?1:idx===0?2:3;
    if(rank<best)best=rank;
  }
  if(best<9)return best;
  if(queryTokens&&queryTokens.length){
    const tokRank=navMatchTokensScore(queryTokens,tokenSets,areaTokens);
    if(tokRank<best)best=tokRank;
    if(best>3&&aliasTokenSets?.length){
      const aRank=navMatchTokensScore(queryTokens,aliasTokenSets,areaTokens);
      if(aRank<9&&aRank+1<best)best=aRank+1;
    }
  }
  if(best>4){
    for(let i=0;i<keys.length;i++){
      const fz=navFuzzyKeyRank(queryKey,keys[i],tokenSets?.[i]);
      if(fz<best)best=fz;
    }
  }
  if(best>4&&aliasKeys?.length){
    for(let i=0;i<aliasKeys.length;i++){
      const fz=navFuzzyKeyRank(queryKey,aliasKeys[i],aliasTokenSets?.[i]);
      if(fz<9&&fz+1<best)best=fz+1;
    }
  }
  return best;
}
function navQueryRegionHint(NW,queryTokens){
  if(!NW?.cfg?.index||queryTokens.length<2)return null;
  for(const pref of NW.cfg.index){
    const rToks=navRegionTokens(pref);
    const matched=[];
    for(let i=0;i<queryTokens.length;i++){
      const q=queryTokens[i];
      if(rToks.some(tTok=>tTok===q||(q.length>=4&&navTokenMatch(q,tTok)<=5)))matched.push(i);
    }
    if(matched.length&&matched.length<queryTokens.length){
      const rest=queryTokens.filter((_,i)=>!matched.includes(i));
      return {pref,rest,restKey:rest.join('')};
    }
  }
  return null;
}
function navSearchPlaces(query,limit=12){
  const key=navRoadSearchKey(query);
  if(!key||!deps.game.track?.roam)return [];
  const qTokens=navSearchTokens(query);
  const {x,z}=deps.game.car.position;
  const NW=deps.game.track.nation&&typeof deps.NATIONS!=='undefined'?deps.NATIONS[deps.game.track.nation]:null;
  const store=navBuildPlaceIndex();
  const results=[];
  for(const item of store.items){
    const rank=navMatchRank(item.keys,item.aliasKeys,key,qTokens,item.tokenSets,item.aliasTokenSets,item.areaTokens);
    if(rank>=9)continue;
    const dx=item.x-x,dz=item.z-z;
    results.push({
      kind:item.kind,label:item.label,x:item.x,z:item.z,distance2:dx*dx+dz*dz,
      index:-1,poiIndex:item.poiIndex,region:item.region,area:item.area,
      zoomWidth:item.zoomWidth,rank,group:0,
    });
  }
  const regionHint=navQueryRegionHint(NW,qTokens);
  const loadedRoadKeys=new Set();
  for(const road of navSearchRoads(query,limit*2)){
    const p=deps.game.track.samples[road.index].p;
    loadedRoadKeys.add(road.key);
    results.push({
      kind:'road',label:road.label,x:p.x,z:p.z,distance2:road.distance2,
      index:road.index,poiIndex:-1,region:null,area:'',zoomWidth:2000,
      rank:road.rank,group:road.rank>=4?1:0,
    });
  }
  if(NW){
    if(!store.packRoads)store.packRoads=navPackRoadEntries(NW);
    for(const road of store.packRoads){
      let rank=navMatchRoadRank(road.key,road.tokens,key,qTokens,null);
      let preferPref=null;
      if(rank>=9&&regionHint){
        const r2=navMatchRoadRank(road.key,road.tokens,regionHint.restKey,regionHint.rest,null);
        if(r2<9){rank=Math.max(3,r2);preferPref=regionHint.pref}
      }
      if(rank>=9)continue;
      if(!preferPref&&loadedRoadKeys.has(road.key))continue;
      let bx=road.pts[0],bz=road.pts[1],bd=Infinity,inPref=false;
      const pb=preferPref?.bounds;
      for(let i=0;i<road.pts.length;i+=2){
        const px=road.pts[i],pz=road.pts[i+1];
        const hit=pb&&px>=pb[0]&&px<=pb[2]&&pz>=pb[1]&&pz<=pb[3];
        const dx=px-x,dz=pz-z,d=dx*dx+dz*dz;
        if(hit&&!inPref){inPref=true;bd=d;bx=px;bz=pz}
        else if((hit||!inPref)&&d<bd){bd=d;bx=px;bz=pz}
      }
      if(preferPref&&!inPref)continue;
      results.push({
        kind:road.kind,label:road.label,x:bx,z:bz,distance2:bd,
        index:-1,poiIndex:-1,region:preferPref?.id||road.region,area:preferPref?.name||'',zoomWidth:2400,
        rank,group:road.kind==='highway'||rank>=4?1:0,
      });
    }
  }
  results.sort((a,b)=>a.rank-b.rank||a.group-b.group||a.distance2-b.distance2);
  const top=results.slice(0,limit);
  for(const item of top){
    if(!item.area)item.area=navSearchAreaLabel(item.x,item.z,NW,item.region);
    if(item.area&&navRoadSearchKey(item.area)===navRoadSearchKey(item.label))item.area='';
  }
  return top;
}
// —— 新西兰全国门牌号解析与按需异步搜索（依赖 maps/nz-addr-index.gz + nz-addr-<region>.gz） ——
function navParseAddressQuery(raw){
  const text=String(raw||'').trim();
  if(!text||text.length>120)return null;
  const cleaned=text.replace(/[,;]+/g,' ').replace(/\s+/g,' ').trim();
  // 排除纯高速编号查询（如 "SH 1", "SH1", "State Highway 1", "Highway 16"）
  if(/^(?:sh|state\s+highway|highway|hwy|motorway|route)\s*\d+[a-z]?$/i.test(cleaned))return null;
  let unit='',numStr='',suf='',rawNum='',streetPart='';
  // 格式 1：前置门牌 — "169 Willis St", "169A Willis St", "1/169 Willis St", "Unit 2 45 Cuba St"
  let m=/^(?:(?:unit|flat|apt|apartment|suite|shop|level)\s+([0-9]+[a-z]?)\s*[\/\s-]\s*)?(?:([0-9]+[a-z]?)\s*\/\s*)?(\d{1,6})([a-z])?(?:-\d{1,6}[a-z]?)?\s+(.+)$/i.exec(cleaned);
  if(m){
    unit=(m[1]||m[2]||'').toUpperCase();
    numStr=m[3];suf=(m[4]||'').toUpperCase();
    rawNum=(unit?unit+'/':'')+numStr+suf;
    streetPart=m[5].trim();
  }else{
    // 格式 2：后置门牌 — "Willis St 169", "Willis Street 169A", "Willis St 169\u53f7"
    m=/^(.+?)\s+(?:([0-9]+[a-z]?)\s*\/\s*)?(\d{1,6})([a-z])?(?:-\d{1,6}[a-z]?)?\u53f7?$/i.exec(cleaned);
    if(!m)return null;
    const head=m[1].trim();
    if(/(?:^|\s)(?:sh|state\s+highway|highway|hwy|motorway|route)$/i.test(head))return null;
    unit=(m[2]||'').toUpperCase();
    numStr=m[3];suf=(m[4]||'').toUpperCase();
    rawNum=(unit?unit+'/':'')+numStr+suf;
    streetPart=head;
  }
  const num=Number(numStr);
  if(!Number.isFinite(num)||num<=0||num>999999)return null;
  if(!/\p{L}/u.test(streetPart))return null;
  const streetTokens=navSearchTokens(streetPart);
  if(!streetTokens.length)return null;
  return {rawNum,num,suf,unit,streetPart,streetTokens,streetKey:streetTokens.join('')};
}
function navPrepareAddrIndex(rawIndex,NW){
  if(!rawIndex||!Array.isArray(rawIndex.streets))return null;
  if(rawIndex._prepared)return rawIndex._prepared;
  const regions=rawIndex.regions||[];
  const suburbs=rawIndex.suburbs||[];
  const regionNames=regions.map(id=>NW?.cfg?.index?.find(p=>p.id===id)?.name||id);
  const regionTokens=regions.map(id=>navRegionTokens(NW?.cfg?.index?.find(p=>p.id===id)||{id,name:id}));
  const suburbTokens=suburbs.map(s=>navSearchTokens(s));
  const suburbAgg=new Map();
  const streets=new Array(rawIndex.streets.length);
  for(let i=0;i<rawIndex.streets.length;i++){
    const row=rawIndex.streets[i];
    const name=row[0],tokens=navSearchTokens(name),refs=row[1];
    streets[i]={name,key:tokens.join(''),tokens,refs};
    for(let j=0;j<refs.length;j+=4){
      const rIdx=refs[j],sIdx=refs[j+1];
      if(!suburbs[sIdx])continue;
      const k=rIdx*65536+sIdx;
      let acc=suburbAgg.get(k);
      if(!acc){acc={rIdx,sIdx,sx:0,sz:0,n:0};suburbAgg.set(k,acc)}
      acc.sx+=refs[j+2]*100;acc.sz+=refs[j+3]*100;acc.n++;
    }
  }
  const suburbEntries=[];
  for(const acc of suburbAgg.values()){
    const name=suburbs[acc.sIdx];
    const keys=navSearchKeys([name]);
    if(!keys.length)continue;
    suburbEntries.push({
      name,keys,tokenSets:navSearchTokenSets([name]),
      regionId:regions[acc.rIdx],regionName:regionNames[acc.rIdx],
      regionTokens:regionTokens[acc.rIdx],
      x:Math.round(acc.sx/acc.n),z:Math.round(acc.sz/acc.n),count:acc.n,
    });
  }
  const prep={regions,regionNames,regionTokens,suburbs,suburbTokens,suburbEntries,streets};
  rawIndex._prepared=prep;
  return prep;
}
function navAddrPackStreetMap(pack){
  if(pack._streetMap)return pack._streetMap;
  const map=new Map();
  for(const row of pack.streets||[]){
    const name=row[0];
    let list=map.get(name);
    if(!list){list=[];map.set(name,list)}
    list.push(row);
  }
  pack._streetMap=map;
  return map;
}
function navMatchAddrStreets(prep,streetTokens,carX,carZ,maxCandidates=20){
  if(!prep||!streetTokens.length)return [];
  const qKey=streetTokens.join('');
  const primaryTok=streetTokens.find(w=>!navGenericRoadWords.has(w))||streetTokens[0];
  const runPass=allowFuzzy=>{
    const hits=[];
    for(let i=0;i<prep.streets.length;i++){
      const st=prep.streets[i];
      let streetRank=9,unmatched=null;
      const idx=st.key.indexOf(qKey);
      if(idx>=0){
        streetRank=st.key===qKey?0:idx===0?1:2;
      }else if(streetTokens.length>=2){
        let nameHits=0,substantialHit=false,worst=0,fuzzyUsed=0;
        const leftover=[];
        for(const q of streetTokens){
          let r=9;
          for(const tTok of st.tokens){
            if(tTok===q){r=0;break}
            if(tTok.startsWith(q)){if(1<r)r=1}
            else if(q.length>=2&&tTok.includes(q)){if(2<r)r=2}
            else if(allowFuzzy&&q.length>=4&&tTok.length>=4&&Math.abs(q.length-tTok.length)<=2
              &&(q[0]===tTok[0]||q[1]===tTok[0]||q[0]===tTok[1])){
              const maxD=q.length>=6&&tTok.length>=6&&q[0]===tTok[0]?2:1;
              const d=navEditDist(q,tTok,maxD);
              if(d<=maxD){const fr=d===1?5:6;if(fr<r)r=fr}
            }
          }
          if(r<9){
            nameHits++;
            if(!navGenericRoadWords.has(q))substantialHit=true;
            if(r>=5)fuzzyUsed++;
            if(r>worst)worst=r;
          }else{
            leftover.push(q);
          }
        }
        if(nameHits&&(substantialHit||nameHits>=st.tokens.length)&&fuzzyUsed<=1){
          if(!leftover.length){
            streetRank=worst>=5?worst:worst===0?1:2;
          }else{
            streetRank=worst>=5?worst:2;
            unmatched=leftover;
          }
        }
      }else if(allowFuzzy&&primaryTok.length>=4){
        for(const tTok of st.tokens){
          if(tTok.length<4||Math.abs(primaryTok.length-tTok.length)>2)continue;
          if(primaryTok[0]!==tTok[0]&&primaryTok[1]!==tTok[0]&&primaryTok[0]!==tTok[1])continue;
          const maxD=primaryTok.length>=6&&tTok.length>=6&&primaryTok[0]===tTok[0]?2:1;
          const d=navEditDist(primaryTok,tTok,maxD);
          if(d<=maxD){
            const fr=d===1?5:6;
            if(fr<streetRank)streetRank=fr;
            if(streetRank===5)break;
          }
        }
      }
      if(streetRank>=9)continue;
      const refs=st.refs;
      for(let j=0;j<refs.length;j+=4){
        const rIdx=refs[j],sIdx=refs[j+1],rx=refs[j+2]*100,rz=refs[j+3]*100;
        let areaBonus=0,suburbMatched=false;
        if(unmatched){
          const sToks=prep.suburbTokens[sIdx]||[],rToks=prep.regionTokens[rIdx]||[];
          let ok=true;
          for(const u of unmatched){
            const hitSub=sToks.some(w=>navTokenMatch(u,w)<=(allowFuzzy?5:2));
            const hitReg=rToks.some(w=>navTokenMatch(u,w)<=(allowFuzzy?5:2));
            if(!hitSub&&!hitReg){ok=false;break}
            if(hitSub&&!hitReg)suburbMatched=true;
          }
          if(!ok)continue;
          areaBonus=suburbMatched?-2:-1; // 显式郊区/大区消歧命中优先
        }
        const dx=rx-carX,dz=rz-carZ;
        hits.push({
          street:st.name,regionId:prep.regions[rIdx],regionName:prep.regionNames[rIdx],
          suburb:prep.suburbs[sIdx]||'',suburbMatched,x:rx,z:rz,distance2:dx*dx+dz*dz,
          rank:streetRank,areaBonus,
        });
      }
    }
    hits.sort((a,b)=>a.rank-b.rank||a.areaBonus-b.areaBonus||a.distance2-b.distance2);
    return hits.slice(0,maxCandidates);
  };
  const exactHits=runPass(false);
  if(exactHits.length)return exactHits;
  return runPass(true);
}
function navMatchHouseNumbers(points,parsed,limit=6){
  if(!points?.length||!parsed)return [];
  const rawU=parsed.rawNum.toUpperCase();
  const numStr=String(parsed.num);
  const hits=[];
  const effNumOf=pt=>{
    if(pt.suf&&pt.suf[0]==='/'){
      const m=/^\/(\d+)/.exec(pt.suf);
      if(m)return Number(m[1]);
    }
    return pt.num;
  };
  for(const pt of points){
    const hnU=pt.hn.toUpperCase();
    const effNum=effNumOf(pt);
    const isUnit=pt.suf&&pt.suf[0]==='/';
    if(hnU===rawU){
      hits.push({pt,hnRank:0,diff:0});
    }else if(parsed.unit&&hnU.endsWith('/'+numStr+parsed.suf)&&hnU.startsWith(parsed.unit)){
      hits.push({pt,hnRank:1,diff:0});
    }else if(effNum===parsed.num){
      // 同主号不同分支/单元（如搜 169 命中 169A、1/169；搜 169A 若无精确则命中 169）
      hits.push({pt,hnRank:1,diff:isUnit?2:pt.suf?1:0});
    }else if(!parsed.unit&&!parsed.suf&&!isUnit&&pt.hn.startsWith(numStr)){
      const diff=Math.abs((effNum>=0?effNum:parsed.num)-parsed.num);
      hits.push({pt,hnRank:diff<=50?2:3,diff});
    }
  }
  if(!hits.some(h=>h.hnRank<=1)){
    // 没命中精确主号时，加入同街道最接近的相邻门牌（最多 2 条，号差 ≤ 40）
    let near=[];
    for(const pt of points){
      const effNum=effNumOf(pt);
      if(effNum<0)continue;
      const diff=Math.abs(effNum-parsed.num);
      if(diff>0&&diff<=40)near.push({pt,hnRank:diff<=10?2:3,diff:diff+(pt.suf&&pt.suf[0]==='/'?0.5:0)});
    }
    near.sort((a,b)=>a.diff-b.diff);
    for(const n of near.slice(0,2))if(!hits.some(h=>h.pt===n.pt))hits.push(n);
  }
  hits.sort((a,b)=>a.hnRank-b.hnRank||a.diff-b.diff||a.pt.hn.length-b.pt.hn.length);
  return hits.slice(0,limit);
}
async function navSearchAddressesAsync(query,limit=12){
  if(!deps.game.track?.roam||!deps.game.track.nation||typeof deps.NATIONS==='undefined')return [];
  const NW=deps.NATIONS[deps.game.track.nation];
  if(!NW?.hasAddr?.()||typeof NW.loadAddrIndex!=='function')return [];
  const parsed=navParseAddressQuery(query);
  const qTokens=navSearchTokens(query);
  if(!parsed&&!qTokens.length)return [];
  const rawIndex=await NW.loadAddrIndex();
  const prep=navPrepareAddrIndex(rawIndex,NW);
  if(!prep)return [];
  const {x,z}=deps.game.car.position;
  if(!parsed){
    // 纯文字查询：复用全国街道索引补充未加载大区的城镇/郊区（数千个 suburb/town）和普通小街（不下载任何大区门牌包）
    const out=[],qKey=qTokens.join('');
    for(const sub of prep.suburbEntries||[]){
      const rank=navMatchRank(sub.keys,[],qKey,qTokens,sub.tokenSets,null,sub.regionTokens);
      if(rank>=9)continue;
      const dx=sub.x-x,dz=sub.z-z;
      out.push({
        kind:'district',label:sub.name,x:sub.x,z:sub.z,distance2:dx*dx+dz*dz,
        index:-1,poiIndex:-1,region:sub.regionId,
        area:sub.regionName&&sub.regionName!==sub.name?sub.regionName:'',
        zoomWidth:4200,rank,group:0,
      });
    }
    const streets=navMatchAddrStreets(prep,qTokens,x,z,limit);
    for(const s of streets){
      out.push({
        kind:'road',label:s.street,x:s.x,z:s.z,distance2:s.distance2,
        index:-1,poiIndex:-1,region:s.regionId,area:s.suburb||s.regionName,
        zoomWidth:1600,rank:s.rank,group:s.rank>=4?1:0,
      });
    }
    out.sort((a,b)=>a.rank-b.rank||a.group-b.group||a.distance2-b.distance2);
    return out.slice(0,limit);
  }
  const candidates=navMatchAddrStreets(prep,parsed.streetTokens,x,z,16);
  if(!candidates.length)return [];
  // 最多并发拉取前 3 个涉及大区的精确门牌包（均走 IndexedDB 缓存）
  const regionIds=[];
  for(const c of candidates){
    if(!regionIds.includes(c.regionId))regionIds.push(c.regionId);
    if(regionIds.length>=3)break;
  }
  await Promise.all(regionIds.map(id=>NW.loadAddrPack(id)));
  const out=[],seen=new Set();
  for(const c of candidates){
    const pack=NW.addrPacks?.get(c.regionId);
    if(!pack||typeof deps.nationReadAddrStreet!=='function')continue;
    const rows=navAddrPackStreetMap(pack).get(c.street);
    if(!rows)continue;
    for(const row of rows){
      const rowSuburb=pack.suburbs[row[1]]||'';
      // 仅当用户显式用郊区词消歧时才限定郊区；否则同大区同街道的全部郊区段都参与精确门牌查找
      if(c.suburbMatched&&c.suburb&&rowSuburb&&rowSuburb!==c.suburb)continue;
      const pts=deps.nationReadAddrStreet(pack,row);
      const matched=navMatchHouseNumbers(pts,parsed,4);
      for(const {pt,hnRank,diff} of matched){
        const label=pt.hn+' '+c.street;
        const sig=label+'@'+c.regionId+'@'+rowSuburb;
        if(seen.has(sig))continue;
        seen.add(sig);
        const dx=pt.x-x,dz=pt.z-z;
        out.push({
          kind:'address',label,x:pt.x,z:pt.z,distance2:dx*dx+dz*dz,
          index:-1,poiIndex:-1,region:c.regionId,
          area:rowSuburb&&rowSuburb!==c.regionName?rowSuburb+', '+c.regionName:c.regionName,
          zoomWidth:420,rank:c.rank+hnRank*2,addrDiff:diff,group:-1,
        });
      }
    }
  }
  out.sort((a,b)=>a.rank-b.rank||(a.addrDiff||0)-(b.addrDiff||0)||a.distance2-b.distance2);
  return out.slice(0,limit);
}
function navShouldSearchAsync(query,syncResults){
  if(!deps.game.track?.roam||!deps.game.track.nation||typeof deps.NATIONS==='undefined')return false;
  const NW=deps.NATIONS[deps.game.track.nation];
  if(!NW?.hasAddr?.())return false;
  if(navParseAddressQuery(query))return true;
  // 非门牌查询：如果同步结果较少或没有精确/前缀命中，再查全国街道索引补充未加载小街
  if(!syncResults?.length)return true;
  if(syncResults[0].rank>1)return true;
  return syncResults.length<4&&navSearchTokens(query).length>=2;
}
async function navSearchPlacesAsync(query,limit=12){
  const syncResults=navSearchPlaces(query,limit);
  if(!navShouldSearchAsync(query,syncResults))return syncResults;
  const addrResults=await navSearchAddressesAsync(query,limit);
  if(!addrResults.length)return syncResults;
  const merged=[],seen=new Set();
  const pushItem=item=>{
    const sig=item.kind+'|'+navRoadSearchKey(item.label)+'|'+(item.region||'');
    if(seen.has(sig))return;
    seen.add(sig);
    merged.push(item);
  };
  const isAddr=!!navParseAddressQuery(query);
  if(isAddr){
    for(const a of addrResults)pushItem(a);
    for(const s of syncResults)pushItem(s);
  }else{
    const all=[...syncResults,...addrResults];
    all.sort((a,b)=>a.rank-b.rank||a.group-b.group||a.distance2-b.distance2);
    for(const it of all)pushItem(it);
  }
  return merged.slice(0,limit);
}
// 任意点导航（大地图弹窗「导航」按钮，511）：目的地是点击坐标而非地标下标。goal 记下请求坐标与
// 展示名——reroute（navUpdate）、换图重锚（061 commit）、HUD/到达文案都从 nav.goal 取，不再依赖
// deps.ROAM.pois 下标（nav.poi 保持 -1，面板/地图的地标高亮自然不亮）。
function navSetTarget(x,z,label,retry,poiIdx,targetY=null,targetIndex=-1,targetRegion=null){
  if(!deps.game.track||!deps.game.track.roam||!Number.isFinite(x)||!Number.isFinite(z))return;
  nav.ride=null;
  if(!retry&&nav.expanding)cancelPendingNavigation();
  const from=navNearest(deps.game.car.position.x,deps.game.car.position.z,deps.game.car.position.y);
  let py=targetY;
  if(py==null){try{const g=deps.groundHeight(x,z);if(Number.isFinite(g))py=g}catch(e){}}
  const to=targetIndex>=0?{index:targetIndex,distance:0}:navNearest(x,z,py);
  const circuit=deps.game.track.nation==='nz'&&deps.ROAM.pois[poiIdx]?.circuit;
  const approach=circuit&&STAGES.find(st=>st.id==='nz-circuit-'+circuit)?.nat;
  const missingLink=approach&&!deps.ROAM_ROADS.some(road=>road.id===approach.linkRoad);
  // Outside the driving window the nearest local sample can be many km
  // from the destination. Plan across packs before expanding the world.
  if(!retry&&deps.game.track.nation&&(to.distance>1500||missingLink)){
    const NW=deps.NATIONS[deps.game.track.nation];
    if(NW&&NW.navEnsure){
      const round=deps.game.race?.round,stage=deps.game.stageDef;
      const pending=nav.expanding={world:NW};
      const current=()=>nav.expanding===pending&&deps.game.race?.round===round&&stage===deps.game.stageDef;
      if(deps.game.race)deps.game.race.message(deps.t(NW.navPlan?'nav.planning':'nav.loadingArea'),4);
      const poi=deps.ROAM.pois[poiIdx];
      const region=targetRegion||approach?.region;
      return (async()=>{
        if(NW.navPlan&&!missingLink){
          let plan,track;
          do{
            track=deps.game.track;
            plan=await NW.navPlan(x,z,targetY,region,current);
          }while(current()&&deps.game.track!==track);
          if(!current())return;
          if(plan&&plan.track===deps.game.track){
            const name=label||plan.continuation.label||deps.t('nav.unnamedRoad');
            nav.detourAt=null;
            navApplyRoute(roamExpandPath(plan.path),{x,z,n:name,y:targetY,region},poiIdx,plan.continuation);
            nav.expanding=null;
            return;
          }
        }
        await NW.navEnsure(x,z,region,current);
        if(!current())return;
        const index=poi?deps.ROAM.pois.findIndex(p=>p.n===poi.n&&p.x===poi.x&&p.z===poi.z):-1;
        nav.expanding=null;
        try{navSetTarget(x,z,label,true,index,targetY,-1,targetRegion)}
        catch(error){nav.expanding=pending;throw error}
      })().catch(error=>{
        if(!current())return;
        console.warn('Navigation failed',error);
        cancelPendingNavigation();
        deps.game.race?.message(deps.t('nav.cannotReach'),2);
      }).finally(()=>{if(nav.expanding===pending)cancelPendingNavigation()});
    }
  }
  // deps.cityNearest falls back to the spawn index when there is no road.
  const path=retry&&deps.game.track.nation&&(to.distance>1500||missingLink)?null:deps.cityNavPath(from.index,to.index);
  if(!path||path.length<2){
    if(retry&&deps.game.track.nation&&deps.NATIONS[deps.game.track.nation]?.navCancel)deps.NATIONS[deps.game.track.nation].navCancel();
    if(deps.game.race)deps.game.race.message(path?.length===1&&targetIndex>=0?deps.t('nav.alreadyThere'):deps.t('nav.cannotReach2'),2);return
  }
  nav.detourAt=null;
  navApplyRoute(roamExpandPath(path),{x,z,n:label||navRoadLabel(to.index),y:targetY},poiIdx);
}
function navRouteData(route){
  const S=deps.game.track.samples,cum=new Float64Array(route.length);
  const points=roamLanePath(route,S,deps.ROAM_ROADS,deps.game.track.cityId,deps.game.track.nation==='nz');
  const hd=new Float32Array(route.length);
  for(let k=1;k<route.length;k++){
    const dx=points[k].x-points[k-1].x,dz=points[k].z-points[k-1].z;
    const step=Math.hypot(dx,dz);
    cum[k]=cum[k-1]+step;
    hd[k]=step>.001?Math.atan2(dx,dz):hd[k-1];
  }
  let first=1;
  while(first<route.length-1&&cum[first]<.001)first++;
  for(let i=0;i<first;i++)hd[i]=hd[first];
  const roadOf=deps.game.track.roadOf;
  return {points,cum,hd,turns:roamRouteTurns(route,cum,points),
    roads:[...new Set(route.map(i=>roadOf?roadOf[i]:S[i].road))]};
}
// A replacement leg can begin on a slip lane, run back to the last
// junction and rejoin the same pavement in the direction of travel.
// Only break close ties while moving forward. At rest and on separate
// levels the nearest station still decides.
function navStationDistance(i,p,heading){
  const q=nav.points[i],dy=deps.game.track.nation==='nz'?q.y-p.y:0;
  const d=(q.x-p.x)**2+(q.z-p.z)**2+dy*dy*4;
  return heading!=null&&d<25&&Math.cos(nav.hd[i]-heading)<-.6?d+16:d;
}
function navApplyRoute(route,goal,poiIdx,continuation=null,prepared=null){
  const {points,cum,hd,turns,roads}=prepared??navRouteData(route);
  nav.pilot=null;nav.route=route;nav.points=points;nav.cum=cum;nav.hd=hd;nav.turns=turns;
  nav.poi=poiIdx==null?-1:poiIdx;nav.goal=goal;nav.active=true;nav.ptr=0;nav.offT=0;
  // Only real local indices go to the pilot, traffic, surface and ribbon.
  // The full map and remaining distance include the connected roads ahead.
  nav.continuation=continuation;
  nav.mapPoints=continuation?points.concat(continuation.points):points;
  nav.total=cum.at(-1)+(continuation?.distance||0);
  nav.roads=roads;
  if((prepared||continuation)&&deps.game.car?.position&&deps.game.track.nation==='nz'){
    // The car can move while a replacement route is being computed.
    const p=deps.game.car.position;
    const heading=deps.game.car.speed>4?deps.game.car.yaw:null;
    const reach=200+2*Math.hypot(p.x-points[0].x,p.z-points[0].z);
    let best=Infinity;
    for(let i=0;i<points.length&&cum[i]<reach;i++){
      const d=navStationDistance(i,p,heading);
      if(d<best){best=d;nav.ptr=i}
    }
  }
  nav.timing=routeTime(nav,deps.game.track,deps.game.car,nav.timing);
  nav.hudT=0;
  navRefreshHud(0);
  deps.navBuildRibbon();
  if(deps.game.race)deps.game.race.message(deps.t('nav.set',{name:goal.n,km:(nav.eta.metres/1000).toFixed(1),eta:nav.hud.eta}),3);
}

// Bound the search to a local bypass. Keep the original destination, tail
// and active route intact if removing the blocked segment disconnects it.
function navBypass(pilot){
  const {route,cum,ptr}=nav,{samples}=deps.game.track;
  const time=deps.game.race.signalTime;
  if(time<(nav.detourAt??0))return;
  nav.detourAt=time+12;
  let k=ptr;
  while(k<route.length-1&&cum[k+1]<pilot.at+4)k++;
  while(k<route.length-1&&(Math.abs(route[k+1]-route[k])!==1||
    samples[route[k]].road!==samples[route[k+1]].road))k++;
  if(k>=route.length-1)return;
  const i=route[k],j=route[k+1],road=samples[i].road;
  let join=k+1;
  while(join<route.length-1&&cum[join]<pilot.at+220)join++;
  const path=deps.cityNavPath(route[ptr],route[join],{road,lo:Math.min(i,j),hi:Math.max(i,j),budget:3600});
  if(!path||path.length<2)return;
  const local=roamExpandPath(path);
  if(local.length<2||local.length>500)return;
  const car=deps.game.car,p=car.position;
  const aim=local.map(k=>samples[k].p).find(q=>(q.x-p.x)**2+(q.z-p.z)**2>6**2);
  if(!aim)return;
  const first=samples[local[0]].p;
  const back=(aim.x-first.x)*Math.sin(car.yaw)+(aim.z-first.z)*Math.cos(car.yaw)<-1;
  if(back&&deps.game.traffic?.cars.some(c=>Math.abs(c.y-p.y)<2&&(c.x-p.x)**2+(c.z-p.z)**2<9**2))return;
  navApplyRoute(local.concat(route.slice(join+1)),nav.goal,nav.poi,nav.continuation);
  nav.detourAt=time+30;
}
function cancelPendingNavigation(){
  const pending=nav.expanding;
  nav.expanding=null;
  if(pending){
    pending.world.forceFull=false;
    pending.world.navGoal=null;
  }
}
function navDropRoute(){
  deps.navRemoveRibbon();nav.pilot=null;nav.active=false;nav.poi=-1;nav.goal=null;
  nav.points=null;nav.mapPoints=null;nav.continuation=null;nav.total=0;
  nav.route=null;nav.roads=null;nav.turns=[];nav.hud={dest:'',eta:'',turn:''};
  nav.timing=null;nav.eta=null;
}
function navClear(){nav.ride=null;cancelPendingNavigation();navDropRoute()}
function navResetTrack(){nav.graph=null;navClear()}
// 偏航重算：车离路线超过 30 m 持续 1.2 s → 从当前位置重算（Forza 式 reroute）
function navUpdate(dt){
  if(!nav.active||!nav.route||!deps.game.car)return;
  const points=nav.points,route=nav.route,p=deps.game.car.position;
  const heading=deps.game.track.nation==='nz'&&deps.game.car.speed>4?deps.game.car.yaw:null;
  let best=nav.ptr,bd=1e18;
  for(let k=Math.max(0,nav.ptr-60);k<Math.min(route.length,nav.ptr+160);k++){
    const d=navStationDistance(k,p,heading);
    if(d<bd){bd=d;best=k}
  }
  if(bd>1600){
    // Reacquiring after a reset must respect the same deck and direction
    // as normal tracking. Sparse ways can span a whole ramp in five points.
    for(let k=0;k<route.length;k++){
      const q=points[k];
      if((q.x-p.x)**2+(q.z-p.z)**2>=Math.min(bd,1600))continue;
      const d=navStationDistance(k,p,heading);
      if(d<bd){bd=d;best=k}
    }
    best=bd<1600?best:nav.ptr;
  }
  nav.ptr=best;
  if(!nav.expanding&&(nav.pilot?.stalled>5||nav.pilot?.stopTime>12)&&typeof deps.demo!=='undefined'&&deps.demo.on){
    const pilot=nav.pilot;
    navBypass(pilot);
    // A local bypass may have no exit. Re-anchor from the current lane.
    if(nav.route===route&&pilot.stopTime>30&&nav.goal){
      pilot.stopTime=0;
      const g=nav.goal;
      navSetTarget(g.x,g.z,g.n,false,nav.poi,g.y,-1,g.region);
      return;
    }
    if(nav.route!==route)return;
  }
  // 到达自动取消：路线剩余 ≤80m 且已贴近终点样点（≤100m）→ 结束导航。
  // 只看到终点的直线距离会在「目的地在河对岸、实际要绕 1km」时刚设好导航就误判，所以两个条件都要成立。
  // 走与手动取消同一条 navClear：导航带/HUD 清除；全国图（061-japan）下一次 tick 自动回落 20km 窗口图。
  const endP=points.at(-1),left=nav.total-nav.cum[best];
  const driving=typeof deps.demo!=='undefined'&&deps.demo.on;
  const arrived=driving?left<=12&&Math.hypot(endP.x-p.x,endP.z-p.z)<4&&Math.abs(endP.y-p.y)<2.2:
    left<=80&&(endP.x-p.x)**2+(endP.z-p.z)**2<=100*100;
  if(arrived&&!nav.continuation){
    const nm=nav.goal?nav.goal.n:(deps.ROAM.pois[nav.poi]||{}).n;
    if(soakApi&&soakApi.on)soakApi.arrive(nav.cum[nav.cum.length-1]/1000,nm);
    navClear();
    if(deps.game.race)deps.game.race.message(deps.t('nav.arrived',{name:nm||deps.t('nav.destination')}),2.5);
    return;
  }
  if(bd>900){
    nav.offT+=dt;
    // 自动驾驶（漫游导航跟线）不急着重算：纯跟踪控制器正在把车拉回路线，30m/1.2s 就重跑一次
    // 全城 A*（实测 650ms 主线程冻结 + 冻结期继续漂移 → 再偏航，每 ~2s 一次成死循环，GC 被巨量
    // 分配拖到 17fps）。自动挡放宽到 偏出 60m 持续 4s 才重算（真丢了才重规划）；手动挡口径不变
    const auto=typeof deps.demo!=='undefined'&&deps.demo.on&&deps.game.track&&deps.game.track.roam;
    if(!nav.expanding&&nav.offT>(auto?4:1.2)&&bd>(auto?3600:900)){const g=nav.goal;if(g)navSetTarget(g.x,g.z,g.n,false,nav.poi,g.y,-1,g.region);return}
  }
  else nav.offT=0;
  nav.hudT+=dt;
  if(nav.hudT>.24){navRefreshHud(nav.hudT);nav.hudT=0}
}
function navArrival(seconds,now=Date.now()){
  const s=Math.max(1,Math.round(seconds)),two=n=>String(n).padStart(2,'0');
  const duration=s<60?deps.t('nav.seconds',{s}):s<3600?
    deps.t('nav.minutes',{m:Math.floor(s/60),s:two(s%60)}):
    deps.t('nav.hours',{h:Math.floor(s/3600),m:two(Math.floor(s/60)%60)});
  const end=new Date(now+s*1000);
  return deps.t('nav.eta',{duration,clock:two(end.getHours())+':'+two(end.getMinutes())});
}
function navRefreshHud(dt){
  if(!nav.active||!nav.route){return}
  const S=deps.game.track.samples,route=nav.route,cum=nav.cum,nm=nav.goal?nav.goal.n:(deps.ROAM.pois[nav.poi]||{}).n;
  nav.eta=nav.timing.update(deps.game.car,dt);
  const left=nav.eta.metres;
  nav.hud.eta=navArrival(nav.eta.seconds);
  nav.hud.dest=deps.t('nav.destLeft',{name:nm||deps.t('nav.destination'),km:(left/1000).toFixed(left<950?2:1)});
  let turn=deps.t('nav.turn.straight');
  for(const tn of nav.turns){
    if(tn.cum<=cum[nav.ptr]+8)continue;
    const d=tn.cum-cum[nav.ptr],act=tn.u?deps.t('nav.turn.uturn'):tn.dir>0?deps.t('nav.turn.left'):deps.t('nav.turn.right');
    turn=(d<=18?deps.t('nav.turn.soon',{act}):deps.t('nav.turn.after',{n:Math.round(d),act}))+' · '+deps.trName(deps.ROAM_ROADS[tn.rd].label||'');
    break;
  }
  nav.hud.turn=turn;
}
// 大地图 / 面板用的目的地清单（带「当前车到那儿的直线距离」排序留给 UI）
function navPoiList(){return deps.ROAM.pois.map((p,i)=>({...p,i:i}))}

// —— 浸泡测试（2026-12-13）：城市路网质量夜跑 ——
// soakApi.start() 开跑：到达目的地自动在 1.8–9km 直线距离内随机选下一点导航；stuck/reset/
// skip/offroad 事件由 roamDrive（460）回报进 spots；每 30s 采一条轨迹点（事后能定位"夜里停在
// 哪/走的哪条路"）。全程页面内自转无人值守，随时 soakApi.status() 读统计与问题清单
function soakPick(){
  const S=deps.game.track&&deps.game.track.samples; // 世界还在建（进场过渡）时 samples 未就绪：安静退避，soakTick 3s 后重试
  if(!S||!deps.game.car)return false;
  const px=deps.game.car.position.x,pz=deps.game.car.position.z;
  for(let a=0;a<10;a++){
    const i=(Math.random()*S.length)|0,p=S[i].p;
    const d=Math.hypot(p.x-px,p.z-pz);
    if(d<1800||d>9000)continue;
    const lbl=deps.t('nav.soak',{n:(soakApi.routes||0)+1});
    navSetTarget(p.x,p.z,lbl,false,-1);
    if(nav.active&&nav.goal&&nav.goal.n===lbl){
      soakApi.picks++;
      soakApi.cur={n:soakApi.routes+1,t0:Date.now(),dest:{x:p.x,z:p.z,n:lbl},
        km:+(nav.cum[nav.cum.length-1]/1000).toFixed(2),trace:[],stuck:0,resets:0,skips:0,offroad:0};
      return true;
    }
  }
  return false;
}
function soakTick(dt){
  const SO=soakApi;
  if(!SO||!SO.on||!deps.game.car)return;
  SO.tick=(SO.tick||0)+dt;
  if(SO.tick>=30){
    SO.tick=0;
    if(SO.cur&&deps.game.track&&deps.game.track.samples){
      const S=deps.game.track.samples,rd=S[deps.game.car.trackIndex]?.road;
      SO.cur.trace.push({t:Date.now(),x:+deps.game.car.position.x.toFixed(0),z:+deps.game.car.position.z.toFixed(0),
        y:+deps.game.car.position.y.toFixed(1),v:+Math.abs(deps.game.car.speed).toFixed(1),rd:deps.ROAM_ROADS[rd]?.label||''});
      if(SO.cur.trace.length>800)SO.cur.trace.splice(0,200);
    }
  }
  if(!nav.active){ // 到站 navClear → 3s 后选下一个目的地；连选失败计 fail（下一次成功时清零）
    SO.wait=(SO.wait||0)+dt;
    if(SO.wait>3){SO.wait=0;if(soakPick())SO.fail=0;else SO.fail++}
  }else SO.wait=0;
}
const soakApi={
  on:false,routes:0,km:0,stuck:0,resets:0,skips:0,offroad:0,picks:0,fail:0,spots:[],hist:[],cur:null,t0:0,
  start(){this.on=true;this.t0=Date.now();this.wait=0;this.tick=0;
    if(!nav.active&&!soakPick()&&deps.game.race)deps.game.race.message(deps.t('nav.soak.none'),3);
    else if(deps.game.race&&nav.active)deps.game.race.message(deps.t('nav.soak.start'),3)},
  stop(){this.on=false;if(this.cur)this._close();if(deps.game.race)deps.game.race.message(deps.t('nav.soak.stop'),2)},
  log(kind){
    if(!this.on)return;
    const counter=kind==='reset'?'resets':kind==='skip'?'skips':kind;
    this[counter]=(this[counter]||0)+1;
    this.spots.push({k:kind,t:Date.now(),x:+deps.game.car.position.x.toFixed(1),z:+deps.game.car.position.z.toFixed(1),
      rd:deps.ROAM_ROADS[deps.game.track.samples[deps.game.car.trackIndex]?.road]?.label||''});
    if(this.spots.length>600)this.spots.splice(0,150);
    if(this.cur)this.cur[counter]=(this.cur[counter]||0)+1},
  // 注：每条路线明细存 hist 数组（原名 log 与 log(kind) 方法同名互相覆盖——夜跑实测 _close 抛
  // this.log.push is not a function，帧防死兜住但路线明细全丢；取数据读 soakApi.hist）
  arrive(km){this.routes++;this.km+=km;if(this.cur)this.cur.km2=km;this._close()},
  _close(){const c=this.cur;if(!c)return;this.cur=null;
    c.t1=Date.now();c.km=c.km2!=null?c.km2:c.km;delete c.km2;
    this.hist.push(c);if(this.hist.length>200)this.hist.splice(0,50)},
  status(){const now=Date.now();
    return {on:this.on,hours:+((now-this.t0)/36e5).toFixed(2),routes:this.routes,km:+this.km.toFixed(1),
      stuck:this.stuck,resets:this.resets,skips:this.skips,offroad:this.offroad,offroute:this.offroute||0,picks:this.picks,
      pickFail:this.fail,spots:this.spots.length,pos:deps.game.car?{x:+deps.game.car.position.x.toFixed(0),z:+deps.game.car.position.z.toFixed(0),
        y:+deps.game.car.position.y.toFixed(1),v:+Math.abs(deps.game.car.speed).toFixed(1),
        rd:deps.ROAM_ROADS[deps.game.track.samples[deps.game.car.trackIndex]?.road]?.label||''}:null,
      cur:this.cur?{n:this.cur.n,dest:this.cur.dest.n,km:this.cur.km,sampleN:this.cur.trace.length}:null}},
};

return {...deps,nav,soakApi,roamExpandPath,roamLaneOffset,roamLanePath,roamJoinCarriageways,roamTightCorners,roamRouteTurns,navNearest,navSetPOI,navRoadLabel,navNormalizeWords,navRoadSearchKey,navSearchTokens,navSearchKeys,navSearchTokenSets,navEditDist,navTokenMatch,navFuzzyKeyRank,navMatchTokensScore,navRoadCandidate,navRoadIndexForTrack,navMatchRoadRank,navSearchRoads,navSearchRoadTarget,navSearchNationArea,navSearchAreaLabel,navRegionTokens,navBuildPlaceIndex,navPackRoadEntries,navMatchRank,navQueryRegionHint,navSearchPlaces,navParseAddressQuery,navPrepareAddrIndex,navAddrPackStreetMap,navMatchAddrStreets,navMatchHouseNumbers,navSearchAddressesAsync,navShouldSearchAsync,navSearchPlacesAsync,navSetTarget,navRouteData,navStationDistance,navApplyRoute,navBypass,cancelPendingNavigation,navDropRoute,navClear,navResetTrack,navUpdate,navArrival,navRefreshHud,navPoiList,soakPick,soakTick};
}
