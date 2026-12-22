// Offline integration check using the actual NZ road packs and Wellington HD overlay.
const fs=require('fs'),zlib=require('zlib'),assert=require('assert/strict');
const read=p=>require('../build').offlineSource('src/'+p+'.js').text;
const world=name=>read('js/world/'+name);
const nation=world('road-network/061-japan');
const code=[
  'const window={},WELLINGTON_LANDMARKS=[],buildWellingtonLandmarks=()=>{},clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));',
  read('vendor/three'),world('streaming/212-stream-tile'),world('streaming/210-stream-road-deck'),'const TILE=160;','const T=window.THREE,LONG_CHUNK=100,requestAnimationFrame=setImmediate,game={};',
  ...['nz-sh-refs','nz-road-tags','nz-road-widths','nz-hill-profiles','wellington','wellington-districts','wellington-terrain','wellington-terrain-fine'].map(n=>read('data/'+n)),
  process.argv.includes('--survey-portals')?'':read('data/nz-portal-survey'),
  world('road-network/059-openworld-track'),world('road-network/061-junctions'),world('road-network/061-city'),world('road-network/061-wellington'),
  world('terrain/130-ground'),read('data/nz-huka'),read('data/nz-scenic-dem'),
  fs.existsSync('src/data/nz-landmark-dem.js')?read('data/nz-landmark-dem'):'',
  'const FINE_CELL=2.5,samplesNear=citySamplesNear;',
  'const settings={traffic:0},stream=null;',
  nation.slice(0,nation.indexOf('  return N;')),
  `N.landmarkGround=(track,detail,x,z,cell,radius)=>{
    game.track=track;ROAM_ROADS=track.roads;
    cityApi={...N.api,terrain:(a,b)=>N.terrain(a,b,detail)};
    const div=10,x0=Math.floor(x/cell-5)*cell,z0=Math.floor(z/cell-5)*cell;
    const h=new Float32Array(121);
    let clearance=Infinity;
    for(let i=0;i<h.length;i++){
      const a=x0+i%11*cell,b=z0+Math.floor(i/11)*cell,vertex={water:false};
      h[i]=cityGroundVertex(a,b,vertex);
      if(Math.hypot(a-x,b-z)<radius+cell)clearance=Math.min(clearance,vertex.roadDistance);
    }
    const height=(u,v)=>tileSurfaceHeight({x0,z0,cell,div,h},u,v);
    const actual=height(x,z);
    let low=actual,high=actual;
    for(let i=0;i<128;i++){
      const angle=i*Math.PI/64,y=height(x+radius*Math.cos(angle),z+radius*Math.sin(angle));
      low=Math.min(low,y);high=Math.max(high,y);
    }
    return {low,high,actual,clearance:Number.isFinite(clearance)?clearance:null};
  };`,
  'return Object.assign(N,{game,citySamplesNear,cityRoadHeight,cityOuterHalfWidth,cityShoulderDrop,layeredRoadHeight,cityIntersectionHeight,desired,prefDistance,projectNz,mergedMap,refreshLayers,buildTrack,buildCityOverlay,cityToNation,decodeRoute,nationPackLoad,near(t,x,z){game.track=t;ROAM_ROADS=t.roads;return cityNearest(x,z)},route(t,a,b){game.track=t;ROAM_ROADS=t.roads;return cityNavPath(a,b)}});}',
  'const nav={};',['--grades','--bridges','--landmarks'].some(arg=>process.argv.includes(arg))?read('data/nz'):'const NZ_INDEX=[];',
  'return {api:Object.assign(CITY_API.wellington,{gzip:WELLINGTON_MAP_GZIP}),N:makeNationWorld({key:"nz",index:NZ_INDEX,aeqd:{lat0:-41.5,lon0:172.8}}),nationDecodePack,nationAeqdToGeo};'
].join('\n');
const {api,N,nationDecodePack,nationAeqdToGeo}=new Function('RallyRuntime',code)(require('../src/js/application/runtime.mjs'));
function load(id){
  return nationDecodePack(Uint8Array.from(zlib.gunzipSync(fs.readFileSync('maps/nz-'+id+'.gz'))).buffer);
}
api.map=JSON.parse(zlib.gunzipSync(Buffer.from([api.gzip].flat().join(''),'base64')));
N.trunk=load('trunk');N.resident=['wellington'];N.packs.set('wellington',load('wellington'));
const overlay=N.cityOverlays[0];
overlay.data=N.buildCityOverlay(overlay);N.refreshLayers();
const {rings,mask}=overlay.data;
for(const r of rings)assert.equal(Math.hypot(r[0]-r.at(-2),r[1]-r.at(-1)),0);
const sourceIds=new Set([...N.trunk.roads,...N.packs.get('wellington').roads].map(r=>r[0]));
function inspect(map){
  const joins=[],unmatched=[];
  for(const [ri,r] of map.roads.entries()){
    const p=r[7];
    for(let i=0;i<p.length;i+=4){
      const k=p[i+3];
      if(k>=2e9&&k<2.1e9){
        assert(i>0&&i<p.length-4,'separate fragments '+r[0]);
        joins.push({ri,x:p[i],z:p[i+1],id:r[0]});
      }else if((i===0||i===p.length-4)&&!k&&mask.distance(p[i],p[i+1],.02)<.02)unmatched.push(r[0]);
    }
  }
  for(const id of unmatched)assert(!sourceIds.has(id),'missing connection '+id);
  return {joins,unmatched};
}
function checkWellingtonProfiles(track){
  const roads=new Map(track.roads.map(r=>[r.id,r])),P=track.positions,S=track.samples;
  const inspectWay=(id,maxSlope)=>{
    const rd=roads.get(id);
    assert(rd?.datum,'surveyed way '+id);
    for(let k=rd._start+1;k<=rd._end;k++){
      const a=4*k,b=a-4,run=Math.hypot(P[a]-P[b],P[a+2]-P[b+2]);
      assert(Math.abs(P[a+1]-P[b+1])<=maxSlope*run+.002,'grade '+id);
    }
    return rd;
  };
  function at(id,x,z){
    const p=N.cityToNation(overlay,x,z),rd=roads.get(id);
    let nearest=Infinity,height;
    for(let k=rd._start;k<rd._end;k++){
      const a=S[k].p,b=S[k+1].p,dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
      const distance=Math.hypot(a.x+dx*t-p.x,a.z+dz*t-p.z);
      if(distance<nearest){nearest=distance;height=a.y+(b.y-a.y)*t}
    }
    assert(nearest<1,'location '+id);
    return height;
  }
  const quay=inspectWay(208547582,.01);
  // The NZVD2016 pack records the pavement itself, including at the quay.
  const profile=api.map.roads.find(row=>row[0]===quay.id)[7].filter((_,i)=>i%4===2);
  assert.deepEqual(profile,[1.44,1.44,1.43]);
  for(let k=quay._start;k<=quay._end;k++)assert(S[k].p.y>=Math.min(...profile)-.001&&
    S[k].p.y<=Math.max(...profile)+.001,'Jervois Quay datum');
  inspectWay(156110099,.04);
  inspectWay(160567679,.075);
  inspectWay(76185419,.04);
  assert(Math.abs(at(156110099,747.4,-2135.1)-4.1)<.45);
  for(const [id,x,z] of [[5184076,673.49,-2390.58],[121865181,679.12,-2397.32]]){
    const gap=at(id,x,z)-at(76185419,x,z)-1.3;
    assert(gap>=4.75&&gap<6.5,'posted clearance '+id+' '+gap);
  }
  const bridge=inspectWay(121865181,.091),approach=inspectWay(5184075,.07);
  for(const r of [bridge,roads.get(160567679)]){
    for(let k=r._start;k<=r._end;k++)assert(S[k].deck,'lost bridge deck '+r.id);
  }
  const approachEnd=S[approach._end],bridgeStart=S[bridge._start];
  assert(Math.abs(approachEnd.w-bridgeStart.w)<.001&&approachEnd.t.dot(bridgeStart.t)>.99999);
  assert.equal(approachEnd.lanes,2);
  assert(S[approach._end-8].w<4);
  for(let i=approach._end-7;i<=approach._end;i++){
    const a=S[i-1],b=S[i];
    assert(b.w>=a.w-.001&&b.w-a.w<.2*b.p.distanceTo(a.p),'abrupt bridge taper');
  }
  function sharedEdge(rd,dir,length){
    const vertices=[];
    for(let i=dir===1?rd._start:rd._end;S[i]?.section?.y!=null;i+=dir){
      const s=S[i],q=s.section;
      assert.equal(q.shoulder,0);
      vertices.push(s.p.clone().addScaledVector(s.r,s.w*.5*q.inner));
    }
    assert(vertices.length>=2&&vertices[0].distanceTo(vertices.at(-1))>=length,'shared length '+rd.id);
    return vertices;
  }
  for(const [a,b,dir,span] of [[121062284,121062289,1,48],[685791547,156110099,-1,48]]){
    const l=sharedEdge(inspectWay(a,.091),dir,span),r=sharedEdge(inspectWay(b,.091),dir,span);
    // Both edges must be the same polyline even with additional survey samples.
    for(const [first,second] of [[l,r],[r,l]])for(const v of first){
      const distance=Math.min(...second.slice(1).map((q,j)=>{
        const d=q.clone().sub(second[j]);
        const t=Math.max(0,Math.min(1,v.clone().sub(second[j]).dot(d)/d.lengthSq()));
        return d.multiplyScalar(t).add(second[j]).distanceTo(v);
      }));
      assert(distance<.002,'split edge '+a+' '+distance);
    }
  }
  const left=inspectWay(967221220,.015),right=inspectWay(967221221,.015);
  const A=S[left._start],B=S[right._end],main=S[roads.get(188317118)._start];
  assert.equal(A.lanes,2);assert.equal(B.lanes,2);assert.equal(main.lanes,5);
  assert(A.w<7&&B.w<7);
  assert(Math.abs(A.p.distanceTo(B.p)+(A.w+B.w)/2-main.w)<.03);
  assert(A.t.dot(B.t)<-.9999);
  assert(track.junctionBySample.get(left._start).includes(right._end));
  let forks=0;
  for(const [i,group] of track.junctionBySample){
    if(i!==group[0]||group.length!==3||!group.every(k=>S[k].section))continue;
    const parts=group.map(k=>S[k]).filter(s=>s.section.inner);
    if(parts.length!==2)continue;
    const [a,b]=parts,parent=group.map(k=>S[k]).find(s=>!s.section.inner);
    for(const s of parts){
      const offset=Math.abs(s.p.clone().sub(parent.p).dot(parent.r));
      assert(Math.abs(offset+(s.w-parent.w)*.5)<.035,'outer edge '+track.roads[s.road].id);
    }
    assert(a.p.distanceTo(b.p)+.03>=(a.w+b.w)/2,'overlap at '+track.roads[a.road].id);
    assert(Math.abs(a.t.dot(b.t))>.9999,'skew fork '+track.roads[a.road].id);
    forks++;
  }
  assert(forks>100);
  let sections=0;
  for(const r of track.roads){
    if(!r.datum)continue;
    for(let k=r._start;k<r._end;k++){
      const a=S[k],b=S[k+1];
      if(!a.section&&!b.section)continue;
      for(const side of [-1,1]){
        const delta=b.p.clone().addScaledVector(b.r,side*b.w*.5).sub(a.p).addScaledVector(a.r,-side*a.w*.5);
        assert(delta.dot(a.t)>-.01&&delta.dot(b.t)>-.01,'folded road edge '+r.id);
      }
      sections++;
    }
  }
  console.log({sections});
  const mountain=N.cityToNation(overlay,36013,-20665);
  assert(Math.abs(N.terrain(mountain.x,mountain.z)-399)<12,'Upper Hutt terrain');
  assert(Math.abs(at(117527037,36012.3,-20678.2)-390)<2,'SH2 road surface');
  return forks;
}
function checkTransmissionGully(track){
  const x=181736,z=-53226,S=track.samples;
  const roads=track.roads.filter(r=>r.rank===0&&r.label?.includes('Transmission Gully')&&
    r.bounds[1]<-52000);
  const crossing=[];
  let bridges=0,maxGrade=0;
  for(const r of roads){
    assert(r.datum,'unmeasured motorway '+r.id);
    if(r.structure===1)bridges++;
    for(let k=r._start;k<=r._end;k++){
      assert.equal(S[k].deck,r.structure===1,'bridge classification '+r.id);
      const p=S[k].p;
      for(const j of track.junctionBySample.get(k)||[])
        assert(Math.abs(p.y-S[j].p.y)<.04,'motorway connection '+r.id);
      if(k===r._start)continue;
      const q=S[k-1].p;
      const grade=Math.abs(p.y-q.y)/Math.hypot(p.x-q.x,p.z-q.z);
      assert(grade<.09,'motorway grade '+r.id+' '+grade);
      maxGrade=Math.max(maxGrade,grade);
      if((p.z>z)!==(q.z>z))crossing.push(p.y+(q.y-p.y)*(z-p.z)/(q.z-p.z));
    }
  }
  assert.equal(bridges,6);
  assert.equal(crossing.length,2);
  assert(crossing.every(y=>Math.abs(y-169.6)<.5));
  assert(Math.abs(crossing[0]-crossing[1])<.5);
  // Even a late streaming window must leave the native survey intact.
  const detail={dem:{sample:()=>111}};
  assert(!mask.contains(x,z));
  assert(Math.abs(N.terrain(x,z,detail)-169.7)<.15);
  assert.equal(N.terrain(x+600,z,detail),111);
  assert.equal(N.terrain(x+600,z,{dem:{sample:(_x,_z,h)=>h}}),N.terrain(x+600,z));
  const city=N.cityToNation(overlay,0,0);
  assert(Math.abs(N.terrain(city.x,city.z,detail)-N.terrain(city.x,city.z))<1e-6);
  console.log({transmissionGully:crossing,bridges,maxGrade});
}
function checkJunctionSurfaces(track,region){
  const patches=new Set(),S=track.samples;
  let probes=0,segments=0,triangles=0;
  function contains(g,x,z){
    for(let i=0;i<g.length;i+=9){
      const ax=g[i],az=g[i+2],bx=g[i+3],bz=g[i+5],cx=g[i+6],cz=g[i+8];
      if((x-ax)*(bz-az)-(z-az)*(bx-ax)>=-1e-6&&
         (x-bx)*(cz-bz)-(z-bz)*(cx-bx)>=-1e-6&&
         (x-cx)*(az-cz)-(z-cz)*(ax-cx)>=-1e-6)return true;
    }
    return false;
  }
  for(const road of track.roads){
    if(!road.datum)continue;
    for(let i=road._start;i<road._end;i++){
      const a=S[i],patch=a.patch;
      if(!patch)continue;
      const b=S[i+1];
      assert.equal(road.structure,0);
      assert.equal(S[patch.owner].patch,patch);
      patches.add(patch);
      segments++;
      for(const side of [-1,1]){
        const u=a.p.clone().addScaledVector(a.r,side*(a.w*.5-.03)).sub(patch.center);
        const v=b.p.clone().addScaledVector(b.r,side*(b.w*.5-.03)).sub(patch.center);
        for(let n=1;n<12;n++){
          const point=u.clone().lerp(v,n/12);
          assert(contains(patch.asphalt,point.x,point.z),'lane clipped at '+road.id+' sample '+i);
          probes++;
        }
      }
    }
  }
  for(const p of patches){
    for(const g of [p.asphalt,p.shoulder])for(let i=0;i<g.length;i+=9){
      const x=g[i+3]-g[i],y=g[i+4]-g[i+1],z=g[i+5]-g[i+2];
      const u=g[i+6]-g[i],v=g[i+7]-g[i+1],w=g[i+8]-g[i+2];
      const det=x*w-z*u;
      assert(det<0,'folded intersection '+p.owner);
      if(g===p.asphalt)assert(Math.hypot(y*w-z*v,x*v-y*u)<=-.301*det,'grade '+p.owner);
      triangles++;
    }
    assert.equal(p.kerbUV.length*3,p.shoulder.length*2);
  }
  assert(patches.size>500);
  console.log({region,patches:patches.size,segments,probes,triangles});
}

async function checkAuckland(){
  const pack=load('auckland');
  assert(pack.survey?.elevGrid[2]===10);
  assert(Object.keys(pack.survey.profiles).length>8000);
  N.resident=['auckland'];
  N.packs.set('auckland',pack);
  N.refreshLayers();
  const {track}=await N.buildTrack(N.mergedMap(false,173558,-517959));
  const S=track.samples,road=id=>track.roads.find(r=>r.id===id);
  const outer=road(77452184),centre=road(623894433);
  assert(outer.datum&&centre.datum&&outer.structure===1);
  assert(Math.abs(S[outer._end].p.y-44.14)<.3);
  assert(Math.abs(S[centre._end].p.y-44.4)<.35);
  const tunnel=road(114361176);
  assert(tunnel.datum&&tunnel.structure===-1&&tunnel.boreEnds);
  assert(Math.abs(S[road(1090895533)._start].p.y-11.14)<.4);
  for(const [i,group] of track.junctionBySample){
    if(i!==group[0]||group.some(k=>!track.roads[S[k].road].datum||S[k].section))continue;
    for(const k of group)assert(Math.abs(S[i].p.y-S[k].p.y)<.03,'survey join '+track.roads[S[k].road].id);
  }
  checkJunctionSurfaces(track,'Auckland');
}

// Follow the exposed road away from a through portal. Do not follow an
// arbitrary fork or sample the top of a bridge on the way out.
function surveyApproach(track,k){
  const S=track.samples,p=S[k].p,path=[[p.x,p.z]],bore=track.roads[S[k].road];
  let prev=S[k===bore._start?k+1:k-1].p;
  let run=0;
  const seen=new Set();
  while(run<55&&!seen.has(k)){
    seen.add(k);
    const group=track.junctionBySample.get(k);
    const choices=[];
    const start=S[k].p,forward=start.clone().sub(prev).normalize();
    for(const i of group||[]){
      const road=track.roads[S[i].road];
      if(i===k||road.structure!==0||road.passage)continue;
      for(const dir of [-1,1]){
        if(i+dir<road._start||i+dir>road._end)continue;
        const dot=S[i+dir].p.clone().sub(start).normalize().dot(forward);
        if(dot>.4)choices.push({i,dir,road,score:dot+(road.label===bore.label?.15:0)});
      }
    }
    choices.sort((a,b)=>b.score-a.score);
    if(!choices.length||choices[1]&&choices[0].score-choices[1].score<.2)break;
    const {i,dir,road}=choices[0];
    for(k=i+dir;k>=road._start&&k<=road._end;k+=dir){
      const {x,z}=S[k].p;
      prev=S[k-dir].p;
      run+=Math.hypot(x-path.at(-1)[0],z-path.at(-1)[1]);
      path.push([x,z]);
      if(run>=55||track.junctionBySample.has(k))break;
    }
  }
  return path;
}

// Rebuild the actual road around each suspect terrain sample, including
// detailed DEM interpolation, city overlays and structure fitting.
function localDem(x,z){
  const {demSurface}=require('../src/js/world/terrain/nz-dem-window.mjs');
  const {demBlocks,gridPoint}=require('../src/js/world/terrain/nz-dem-grid.mjs');
  const blocks=demBlocks(...gridPoint(...N.projectNz(x,z)),3350).flatMap(b=>{
    const file='maps/nz-dem8/'+b.key+'.gz';
    return fs.existsSync(file)?[{...b,data:new Int16Array(Uint8Array.from(zlib.gunzipSync(fs.readFileSync(file))).buffer)}]:[];
  });
  assert(blocks.length,'missing offline DEM '+[x,z]);
  return {dem:demSurface(x,z,N.projectNz,blocks)};
}

function loadRegions(key){
  N.resident=key.split(',').filter(Boolean);
  for(const id of N.packs.keys())if(!N.resident.includes(id))N.packs.delete(id);
  for(const id of N.resident)if(!N.packs.has(id))N.packs.set(id,load(id));
  N.refreshLayers();
}

// Exercise the same optional, spatially limited profile window as a drive.
// Keep installations without a profile pack usable for base-map audits.
let loadPavement;
async function attachPavement(map,x,z){
  if(!loadPavement){
    const {readManifest,out}=require('../tools/nz-road-profile-files.mjs');
    const index=readManifest();
    if(!index)return;
    const {profileWindow}=require('../src/js/world/road-network/nz-profile-tiles.mjs');
    const tiles=Object.values(index.regions).flatMap(r=>r.chunks.map(({b,hash})=>({b,url:hash})));
    loadPavement=profileWindow(tiles,hash=>{
      assert.match(hash,/^[a-f0-9]{64}$/);
      return zlib.gunzipSync(fs.readFileSync(out+'/'+hash+'.gz'));
    });
  }
  map.roadProfiles=await loadPavement(x,z,11000);
  if(map.roadProfiles.size)map.profileCenter={x,z};
}

// The same way crosses the Wellington boundary six times before reaching
// the two one-way approaches to SH59. Exercise both ends of the drive.
async function checkPaekakariki(){
  for(const [x,z] of [[179831,-53039],[180847,-54664]]){
    for(const detail of [null,localDem(x,z)]){
      const map=N.mergedMap(false,x,z,(a,b)=>N.terrain(a,b,detail));
      map.roads=map.roads.filter(r=>r[0]===212624033||r[0]===969132885||
        r[7].some((v,i,p)=>i%4===0&&Math.hypot(v-180847,p[i+1]+54664)<250));
      map.buildings=[];
      await attachPavement(map,x,z);
      assert(map.roadProfiles?.has(212624033),'requires the national NZP1 pavement tiles');
      const {track:t}=await N.buildTrack(map,detail);
      const S=t.samples,hill=t.roads.find(r=>r.id===212624033);
      assert(hill.datum&&hill.profileAnchors?.has(hill._end));
      for(const i of hill.profileAnchors)for(const j of t.junctionBySample.get(i)||[])
        assert(Math.abs(S[i].p.y-S[j].p.y)<.001,'height mismatch at '+i);
      let peak=0;
      for(let i=hill._start+1;i<=hill._end;i++){
        const a=S[i-1].p,b=S[i].p;
        peak=Math.max(peak,Math.abs(a.y-b.y)/Math.hypot(a.x-b.x,a.z-b.z));
      }
      assert(peak<.16,'hill grade '+peak);
      const y=S[hill._end].p.y,patch=S[hill._end-1].patch;
      assert(Math.abs(y-9.90)<.05,'SH59 fork height '+y);
      assert(patch?.roadIds.has(998264199),'missing common SH59 junction');
      let probes=0;
      for(const id of [561636811,561636812]){
        const road=t.roads.find(r=>r.id===id);
        for(let i=road._start;i<road._end;i++){
          const a=S[i],b=S[i+1],run=Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z);
          assert(Math.abs(a.p.y-b.p.y)<.201*run+.001,'approach grade '+id);
          if(a.patch!==patch)continue;
          for(const offset of [-.75,.75]){
            const p=a.p.clone().lerp(b.p,.5).addScaledVector(a.r,offset);
            const h=N.cityIntersectionHeight(patch,p.x,p.z,-Infinity,Infinity,true);
            assert(Math.abs(h-p.y)<.6,'missing or displaced asphalt '+id+' at '+i);
            probes++;
          }
        }
      }
      assert(probes>20);
      console.log({x,z,overview:!!detail,peak,y,probes});
    }
  }
}

function localRoads(x,z,radius,detail){
  const map=N.mergedMap(false,x,z,(a,b)=>N.terrain(a,b,detail));
  // Preserve whole ways with their approaches and original junction keys.
  map.roads=map.roads.filter(r=>{
    const q=r[7];
    for(let i=0;i<q.length;i+=4)if(Math.abs(q[i]-x)<radius&&Math.abs(q[i+1]-z)<radius)return true;
    return false;
  });
  map.buildings=[];
  return map;
}

async function localTrack(x,z,radius){
  const detail=localDem(x,z),map=localRoads(x,z,radius,detail);
  await attachPavement(map,x,z);
  return N.buildTrack(map,detail);
}

// The two carriageways of Ruahine Street used to give the same wheel
// different answers just beyond the patch. Exercise both the open height
// query and the reference-height cap used by a vehicle on the eastern arm.
function checkRuahine(track){
  const road=track.roads.find(r=>r.id===41378433);
  assert(road&&road.label==='Ruahine Street');
  N.near(track,166425,-19045);
  const steps=[];
  for(const ref of [null,24.28]){
    let peak=0;
    for(const x of [166417,166418,166419]){
      let last;
      for(let j=-60;j<=40;j++){
        const z=-19049+j/20;
        const y=N.layeredRoadHeight(x,z,road._start,ref,track,-Infinity,false);
        assert(Number.isFinite(y),'no Ruahine pavement at '+[x,z,ref]);
        if(last!=null)peak=Math.max(peak,Math.abs(y-last));
        last=y;
      }
    }
    steps.push(peak);
  }
  console.log({ruahineMaxStep:steps});
  assert(Math.max(...steps)<.016,'Ruahine wheel height changes too quickly');
}

async function ruahineWindows(){
  N.dem900=load('dem-900');
  const x=166425,z=-19045;
  for(const dense of [false,true]){
    const map=localRoads(x,z,2500,null);
    if(dense)map.profileCenter={x,z};
    const {track}=await N.buildTrack(map);
    checkRuahine(track);
  }
}

// Test the finished pavement, including the Wellington boundary, short
// side streets on Seaview Road and both one-way decks near Featherston.
async function auditHillProfiles(){
  const profiles=new Function(read('data/nz-hill-profiles')+';return NZ_HILL_PROFILES;')();
  const remaining=new Set(Object.keys(profiles).map(Number));
  for(const [id,x,z] of [['wellington',203967,-39986],['auckland',149345,-503930]]){
    loadRegions(id);
    const detail=localDem(x,z);
    const build=async surface=>{
      const m=N.mergedMap(false,x,z,(a,b)=>N.terrain(a,b,surface));
      const nodes=new Set();
      for(const r of m.roads)if(profiles[r[0]]){
        for(let i=3;i<r[7].length;i+=4)if(r[7][i])nodes.add(r[7][i]);
      }
      m.roads=m.roads.filter(r=>profiles[r[0]]||r[7].some((v,i)=>i%4===3&&nodes.has(v)));
      m.buildings=[];
      await attachPavement(m,x,z);
      return (await N.buildTrack(m,surface)).track;
    };
    const cold=await build(null),t=await build(detail);
    let stations=0,joins=0;
    const observations=[];
    for(const r of t.roads){
      if(!profiles[r.id])continue;
      assert(remaining.delete(r.id),'duplicate way '+r.id);
      const old=cold.roads.find(s=>s.id===r.id);
      assert(r.datum&&r.fixedProfile&&old.datum&&old.fixedProfile,'survey missing '+r.id);
      assert.equal(r._end-r._start,old._end-old._start);
      const p=t.positions,at=i=>p[4*i+3],height=i=>t.samples[i].p.y;
      for(let i=r._start;i<=r._end;i++){
        stations++;
        assert.equal(height(i),cold.samples[old._start+i-r._start].p.y,'terrain swap '+r.id);
        for(const j of t.junctionBySample.get(i)||[])if(i!==j){
          assert(Math.abs(height(i)-height(j))<.005,'step '+r.id+' / '+t.roads[t.roadOf[j]].id);
          joins++;
        }
        if(i===r._start)continue;
        const run=at(i)-at(i-1);
        assert(run<=2.501&&Math.abs(height(i)-height(i-1))<.17*run+.001,'grade '+r.id);
      }
      if(r.structure)continue;
      let i=r._start+1;
      function y(s){
        while(i<r._end&&at(i)<s)i++;
        return height(i-1)+(height(i)-height(i-1))*(s-at(i-1))/(at(i)-at(i-1));
      }
      const h=[];
      for(let s=0;s<=at(r._end);s+=2)h.push(y(s));
      for(let k=5;k<h.length-5;k++){
        const rise=h[k]-(h[k-5]+h[k+5])/2;
        observations.push(Math.abs(rise));
        if(r.id===884561612&&k===101)assert(Math.abs(h[k]-256.8)<.25,'SH2 cutting');
        if(r.id===255832967&&k===303)assert(Math.abs(rise)<.06,'false Piha crest');
        if(r.id===136848730&&k===1066)assert(rise>.14&&rise<.23,'measured Piha crest');
      }
    }
    observations.sort((a,b)=>a-b);
    const p95=observations[Math.floor(.95*observations.length)];
    assert(p95<(id==='wellington'?.065:.10)&&observations.at(-1)<.25,'short waves '+id);
    console.log({id,stations,joins,p95,peak:observations.at(-1)});
  }
  assert.deepEqual([...remaining],[],'unmatched hill profiles');
}

async function auditBridgeDecks(){
  // Ground slopes omit structures. Rebuild each tagged deck with the same
  // neighbouring packs, survey controls and 8 m terrain as a local drive.
  const root='.map-cache/road-dem/',sites=new Map(),results=[];
  const regions=new Function(read('data/nz')+';return NZ_INDEX;')();
  for(const {id} of regions){
    for(const [way,,,structure,rank,,,p] of load(id).roads){
      if(structure!==1||sites.has(way))continue;
      const k=4*Math.floor(p.length/8);
      sites.set(way,{way,x:p[k],z:p[k+1],rank});
    }
  }
  const pending=new Map(sites);
  const groups=Map.groupBy([...sites.values()],p=>N.desired(p.x,p.z).join(','));
  let windows=0;
  for(const [key,group] of groups){
    loadRegions(key);
    for(const {x,z,way} of group){
      if(!pending.has(way))continue;
      const {track:t}=await localTrack(x,z,2800),S=t.samples;
      windows++;
      for(const r of t.roads){
        const p=pending.get(r.id);
        if(r.structure!==1||!p||Math.hypot(p.x-x,p.z-z)>1600)continue;
        let grade=0,jump=0,location,length=0;
        for(let i=r._start;i<=r._end;i++){
          const a=S[i].p;
          assert([a.x,a.y,a.z].every(Number.isFinite),'invalid deck '+r.id);
          for(const k of t.junctionBySample.get(i)||[])jump=Math.max(jump,Math.abs(a.y-S[k].p.y));
          if(i===r._end)continue;
          const b=S[i+1].p,d=Math.hypot(a.x-b.x,a.z-b.z);
          if(d<.25)continue;
          length+=d;
          const g=Math.abs(a.y-b.y)/d;
          if(g>grade){
            grade=g;
            location=[a.x,a.z,a.y,b.x,b.z,b.y].map(v=>+v.toFixed(3));
          }
        }
        if(!length)continue;
        const steep=grade>(p.rank===0?.11:.18);
        results.push({...p,label:r.label,length:+length.toFixed(2),grade:+grade.toFixed(5),
          jump:+jump.toFixed(4),steep,location:steep?location:undefined,
          fixed:!!(r.fixedProfile||r.datum)&&!r.blendedDeck,blended:!!r.blendedDeck,estimated:!!r.estimatedGrade});
        pending.delete(r.id);
      }
    }
    console.log('Bridge windows',key,windows,results.length,pending.size);
  }
  const totals={candidateWays:sites.size,windows,checked:results.length,
    steep:results.filter(r=>r.steep).length,fixedSteep:results.filter(r=>r.steep&&r.fixed).length,
    jumps:results.filter(r=>r.jump>.05).length,estimated:results.filter(r=>r.estimated).length};
  results.sort((a,b)=>b.grade-a.grade);
  const file=root+'bridge-grades.json';
  fs.mkdirSync(root,{recursive:true});
  fs.writeFileSync(file,JSON.stringify({...totals,unmatched:[...pending.values()],results},null,2)+'\n');
  console.log({...totals,unmatched:pending.size,file});
  if(totals.steep)console.warn('Review steep spans, including survey controls, in '+file);
  if(process.argv.includes('--strict')&&(!results.length||pending.size||totals.jumps))
    throw Error('Inspect missing bridges or discontinuities in '+file);
}

async function auditLandmarks(){
  const data=new Function(read('data/nz-landmark-dem')+';return NZ_LANDMARK_DEM;')();
  const marks=new Function(world('062-nz-landmarks')+';return NZ_EXTRA_LANDMARKS;')();
  const groups=Map.groupBy(data,p=>N.desired(p.x,p.z).join(','));
  const results=[];
  for(const [key,sites] of groups){
    loadRegions(key);
    for(const {n,x,z,step,pad} of sites){
      const detail=localDem(x,z);
      const map=N.mergedMap(false,x,z,(a,b)=>N.terrain(a,b,detail));
      map.roads=map.roads.filter(r=>{
        const q=r[7];
        for(let i=0;i<q.length;i+=4)if(Math.abs(q[i]-x)<2000&&Math.abs(q[i+1]-z)<2000)return true;
        return false;
      });
      map.buildings=[];
      const {track}=await N.buildTrack(map,detail);
      const mark=marks.find(m=>m.n===n);
      const {driveX=x,driveZ=z}=mark||{};
      const access=N.near(track,driveX,driveZ);
      const level=N.terrain(x,z,detail);
      const check=N.landmarkGround(track,detail,x,z,step,pad?pad[0]-step*Math.SQRT2:3);
      const row={n,x,z,level,access:access.distance,way:track.roads[access.sample.road].id,...check};
      assert([level,row.actual,row.low,row.high].every(Number.isFinite),n);
      if(pad){
        assert(access.distance<5,n+' parking');
        assert(Math.max(level-row.low,row.high-level)<.01,n+' foundation');
      }
      results.push(row);
      console.log(n,level.toFixed(2),check.actual.toFixed(2),check.low.toFixed(2),check.high.toFixed(2),check.clearance);
    }
  }
  fs.mkdirSync('.map-cache/nz-landmarks',{recursive:true});
  fs.writeFileSync('.map-cache/nz-landmarks/ground.json',JSON.stringify(results,null,2));
  console.log('Checked',results.length,'landmark grids');
}

async function auditRoadGrades(){
  const root='.map-cache/road-dem/';
  const {slopes}=JSON.parse(fs.readFileSync(root+'road-coverage.json'));
  const remaining=new Set(slopes),results=[];
  let windows=0;
  N.resident=[];
  const regions=new Function(read('data/nz')+';return NZ_INDEX;')();
  const groups=Map.groupBy(slopes,p=>N.desired(p.x,p.z).join(','));
  for(const [key,candidates] of groups){
    loadRegions(key);
    const local=regions.filter(r=>N.resident.includes(r.id));
    for(const p of candidates){
      if(!remaining.has(p))continue;
      const {x,z}=p;
      const {track:t}=await localTrack(x,z,3400);
      windows++;
      for(const q of candidates){
        if(!remaining.has(q)||Math.hypot(q.x-x,q.z-z)>1650)continue;
        let grade=-1,jump=0,datum=false,estimated=false;
        for(const r of t.roads)if(r.id===q.way){
          for(let i=r._start+1;i<=r._end;i++){
            const a=t.samples[i-1].p,b=t.samples[i].p;
            if(Math.hypot(b.x-q.x,b.z-q.z)>400)continue;
            const d=Math.hypot(b.x-a.x,b.z-a.z);
            if(d<.25)continue;
            grade=Math.max(grade,Math.abs(a.y-b.y)/d);
            for(const k of t.junctionBySample.get(i)||[])jump=Math.max(jump,Math.abs(t.samples[k].p.y-b.y));
            datum||=!!r.datum;
            estimated||=!!r.estimatedGrade;
          }
        }
        if(grade<0)continue;
        remaining.delete(q);
        const region=local.find(r=>!N.prefDistance(r,q.x,q.z))?.id||key;
        results.push({...q,region,datum,estimated,roadGrade:+grade.toFixed(5),jump:+jump.toFixed(3)});
      }
    }
    console.log(key,windows,results.length,remaining.size);
  }
  results.sort((a,b)=>b.roadGrade-a.roadGrade);
  const flagged=results.filter(r=>r.roadGrade>(r.rank===0?.11:.18)||r.jump>.05);
  fs.writeFileSync(root+'road-grades.json',JSON.stringify({windows,checked:results.length,
    flagged:flagged.length,unmatched:[...remaining],results},null,2)+'\n');
  console.log({checked:results.length,flagged:flagged.length,unmatched:remaining.size});
  if(process.argv.includes('--strict')&&(remaining.size||flagged.length))
    throw Error('Inspect steep roads or discontinuities in '+root+'road-grades.json');
}

async function scanNation(){
  const stats=[],issues=[];
  const junctions=process.argv.includes('--scan-junctions');
  const file=process.argv[process.argv.indexOf(junctions?'--scan-junctions':'--scan-nz')+1];
  assert(file&&!file.startsWith('--'),'specify the output JSON file after the scan flag');
  const regions=require('../tools/nz-regions.json').prefectures;
  const region=process.argv.indexOf('--region');
  let all=region<0?regions:regions.filter(r=>r.id===process.argv[region+1]);
  assert(all.length,'unknown NZ region');
  if(junctions&&process.argv.includes('--dense')){
    const index=new Function(read('data/nz')+';return NZ_INDEX;')();
    const from=process.argv.indexOf('--from');
    const baseline=from<0?null:JSON.parse(fs.readFileSync(process.argv[from+1],'utf8'));
    const windows=require('./nz-junction-scan').junctionWindows(index,baseline);
    const ids=new Set(all.map(r=>r.id));
    all=windows.filter(w=>ids.has(w.id));
    assert(all.length,'no junction windows selected');
  }
  N.dem900=load('dem-900');
  let resident;
  for(const {id,center} of all){
    if(resident!==id){
      resident=id;
      N.resident=[id];N.packs.clear();
      N.packs.set(id,load(id));N.refreshLayers();
    }
    const map=center?localRoads(...center,2000,null):N.mergedMap(true,0,0);
    if(center)map.profileCenter={x:center[0],z:center[1]};
    const {track:t}=await N.buildTrack(map);
    if(process.argv.includes('--nav-layers'))console.log(id,'navigation layer pairs',checkNavLayers(t));
    const local=new Set(N.packs.get(id).roads.map(row=>row[0])),P=t.positions;
    if(junctions){
      const scan=require('./nz-junction-scan').scanJunctions(t,N,r=>{
        if(!center)return local.has(r.id)||map.datumRows.has(map.roads[r._ri]);
        // Audit the interior, leaving a buffer for intersecting ways.
        for(let i=r._start;i<=r._end;i++)
          if(Math.max(Math.abs(P[4*i]-center[0]),Math.abs(P[4*i+2]-center[1]))<1500)return true;
        return false;
      });
      stats.push({id,center,...scan.stats});console.log(JSON.stringify(stats.at(-1)));
      for(const issue of scan.issues)issues.push({id,center,...issue});
      fs.writeFileSync(file,JSON.stringify({stats,issues}));
      continue;
    }
    const s={id,roads:0,segments:0,steep:0,jumps:0,gaps:0};
    for(const r of t.roads){
      if(!local.has(r.id)&&!map.datumRows.has(map.roads[r._ri]))continue;
      s.roads++;
      for(let i=r._start;i<=r._end;i++){
        const a=i*4,x=P[a],y=P[a+1],z=P[a+2];
        assert(Number.isFinite(x+y+z));
        function record(type,value,j){
          s[type]++;
          issues.push([id,type,value,r.id,r.label,r.rank,r.structure,!!r.datum,x,y,z,t.roads[t.roadOf[j]].id,P[j*4+1]]);
        }
        if(i>r._start){
          s.segments++;
          const d=Math.hypot(x-P[a-4],z-P[a-2]),h=Math.abs(y-P[a-3]);
          if(h>Math.max(.05,(r.rank===0?.20:r.rank<=2?.27:.4)*d))record('steep',h/Math.max(.001,d),i-1);
        }
        const group=t.junctionBySample.get(i);
        if(group)for(const j of group)if(j>i){
          const gap=Math.hypot(x-P[j*4],z-P[j*4+2]),jump=Math.abs(y-P[j*4+1]);
          if(gap>.5){
            // Opposite branches can have a median. Check whether the
            // parent pavement connects them through this same graph node.
            const clearance=(a,b)=>Math.hypot(P[4*a]-P[4*b],P[4*a+2]-P[4*b+2])-
              (t.samples[a].w+t.samples[b].w)/2;
            const space=clearance(i,j);
            if(space>.1&&!group.some(k=>clearance(i,k)<=.1&&clearance(j,k)<=.1))
              record('gaps',space,j);
          }
          if(jump>.05)record('jumps',jump,j);
        }
      }
    }
    stats.push(s);console.log(JSON.stringify(s));
    fs.writeFileSync(file,JSON.stringify({stats,issues}));
  }
  if(process.argv.includes('--strict'))assert.equal(issues.length,0,'see '+file+' for road surface issues');
}

// Stress the global recovery search with real, closely stacked stations.
// The route is synthetic: put both candidates outside the local pointer
// window and vary their indices to exercise every previous stride offset.
function checkNavLayers(track){
  const {createRoamNav}=require('../src/js/world/road-network/roam-nav.mjs');
  const car={speed:0},api=createRoamNav({game:{car,track}}),{nav}=api;
  const route=Array.from({length:400},(_,i)=>i);
  const far={x:1e8,y:0,z:1e8},points=route.map(()=>far);
  Object.assign(nav,{points,route,cum:route,total:399,hd:route.map(()=>0),active:true});
  const P=track.positions,near=[];
  const pos=i=>({x:P[4*i],y:P[4*i+1],z:P[4*i+2]});
  let pairs=0;
  for(const rd of track.roads){
    if(!rd.structure)continue;
    for(let i=rd._start;i<=rd._end;i++){
      const a=pos(i);
      for(const j of N.citySamplesNear(a.x,a.z,6,near,track)){
        if(track.roads[track.roadOf[j]].structure)continue;
        const b=pos(j);
        if(Math.abs(a.y-b.y)<4||Math.hypot(a.x-b.x,a.z-b.z)>6)continue;
        const u=250+pairs%5,v=312+pairs%5;
        points[u]=a;points[v]=b;
        for(const k of [u,v]){
          car.position=points[k];nav.ptr=0;nav.hudT=0;
          api.navUpdate(1/60);
          assert.equal(nav.ptr,k,'wrong deck near '+a.x+','+a.z);
        }
        points[u]=points[v]=far;
        pairs++;
      }
    }
  }
  return pairs;
}

async function checkNationalStructures(){
  const tunnels=new Map(),passages=new Set(),sites=new Map(),measured=new Set();
  const regions=new Function(read('data/nz')+';return NZ_INDEX;')();
  let portals=0,shallow=0,roundabouts=0;
  for(const {id} of require('../tools/nz-regions.json').prefectures){
    N.resident=[id];N.packs.clear();
    const pack=load(id);
    for(const key of Object.keys(pack.survey?.profiles||{}))measured.add(Number(key));
    N.packs.set(id,pack);N.refreshLayers();
    const {track:t}=await N.buildTrack(N.mergedMap(true,0,0));
    const local=new Set(pack.roads.map(row=>row[0])),S=t.samples,P=t.positions;
    const islands=new Set();
    for(const r of t.roads){
      if(!r.datum&&!local.has(r.id))continue;
      if(r.roundabout){
        for(let k=r._start;k<r._end;k++){
          const patch=S[k].patch;
          if(patch?.island){
            assert(patch.island.every(Number.isFinite),'invalid island '+r.id);
            islands.add(patch);
          }
        }
      }
      if(r.passage){
        assert(!r.boreEnds&&r.structure===0,'building passage '+r.id);
        passages.add(r.id);
      }
      if(r.structure!==-1)continue;
      assert(r.mappedTunnel&&r.boreEnds,'unclassified tunnel '+r.id);
      if(process.argv.includes('--survey-portals')&&!r.datum){
        for(const k of r.boreEnds){
          const {x,z}=S[k].p;
          if(overlay.data.mask.contains(x,z))continue;
          sites.set([x,z].join(','),{id:r.id,name:r.label,region:id,width:r.w,
            path:surveyApproach(t,k)});
        }
      }
      if(!tunnels.has(r.id)){
        const {x,z}=S[r._start].p,[lon,lat]=nationAeqdToGeo(x,-z,N.cfg.aeqd);
        const contains=({bounds:b})=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3];
        const region=regions.find(reg=>reg.id===id&&contains(reg))||regions.find(contains);
        assert(region,'no entry card for '+r.id);
        tunnels.set(r.id,{region:region.id,id:r.id,x,z,lat,lon});
        portals+=r.boreEnds.length;
        if(Array.from({length:r._end-r._start+1},(_,j)=>S[r._start+j].level).every(v=>v> -4.85))shallow++;
      }
      for(let k=r._start;k<=r._end;k++){
        const s=S[k];
        assert(!s.deck&&Number.isFinite(s.p.y),'invalid level '+r.id);
        if(k>r._start){
          const run=P[4*k+3]-P[4*k-1];
          assert(Math.abs(P[4*k+1]-P[4*k-3])<=Math.max(.12,r.incline||0)*run+.01,'steep tunnel '+r.id);
        }
        if(k!==r._start&&k!==r._end)continue;
        let through=false;
        for(const j of t.junctionBySample.get(k)||[]){
          if(k===j)continue;
          assert(Math.abs(P[4*k+1]-P[4*j+1])<.05,'disconnected entrance '+r.id);
          if(t.roads[S[j].road].mappedTunnel)through=true;
        }
        assert.equal(r.boreEnds.includes(k),!through,'internal portal '+r.id);
      }
    }
    roundabouts+=islands.size;
    console.log(id,'roundabout meshes',islands.size);
  }
  assert(tunnels.size&&shallow&&roundabouts);
  console.log({tunnels:tunnels.size,passages:passages.size,portals,shallow,roundabouts});
  if(process.argv.includes('--list-tunnels'))console.log(JSON.stringify([...tunnels.values()]));
  if(process.argv.includes('--survey-portals')){
    // Region packs overlap, so an earlier coarse duplicate may have been
    // seen before the full survey from the neighbouring region arrived.
    console.log(JSON.stringify([...sites.values()].filter(s=>!measured.has(s.id))));
  }
}

// Tinakori/Hawkestone 回归检查点（Thorndon 立交，城区 datum + 全国区包双层）。
// 历史病灶：①全国区包的桥高包络沿路网图穿过路口传染平地路——Tinakori 角被抬 +5.0、
// Hawkestone 匝道 +6.5，街网在 LiDAR 真值地形上悬空 0~5m（import-japan.py 已修：地面归零
// 门控，包级锁死）。②城区 datum 行本身是 LiDAR 拟合真值（修过地形锚定），不对 N.terrain
// 断浮空——harness 没有 8m 细格会误报。城区改锁结构关系：堑在桥下、桥面净空、坡度上限、
// 焊接不撕裂。LiDAR 真值（Wellington City 2025 1m DEM）：Tinakori 角地面 20.5、堑底 14.3、
// 桥面 21.5-22.0、Murphy 匝道 21.2→15.3 下堑。
async function checkTinakori(){
  const bad=[];
  const report={};
  // —— 包级：全国区包地面偏移归零，桥保持「端点落地 + 跨堑段抬升」拱形 ——
  const pack=load('wellington');
  const byId=new Map();
  for(const r of pack.roads)byId.set(r[0],r);
  const groundWays=[580600837,580600838,352817979,1204347680,39810138,1340404745,580600831,
    580600832,966726629,26580861,353010219,580596830,580596832,580596826,580596827];
  for(const id of groundWays){
    const r=byId.get(id);
    if(!r){bad.push('pack ground missing '+id);continue}
    const max=Math.max(...r[7].filter((_,i)=>i%4===2));
    report['pack '+id]=+max.toFixed(1);
    if(max>0.3)bad.push('pack ground offset '+id+' '+max.toFixed(2));
  }
  for(const [id,lo,hi] of [[352817965,4.5,7.2],[580600834,2.5,4.2],[1525010603,2.5,4.2],
      [106878219,2.0,4.2],[48951537,4.0,8.0]]){
    const r=byId.get(id);
    if(!r){bad.push('pack deck missing '+id);continue}
    const ys=r[7].filter((_,i)=>i%4===2);
    const max=Math.max(...ys),min=Math.min(...ys);
    report['deck '+id]=[+min.toFixed(1),+max.toFixed(1)];
    if(max<lo)bad.push('pack deck rise '+id+' '+max.toFixed(2)+'<'+lo);
    if(max>hi)bad.push('pack deck rise '+id+' '+max.toFixed(2)+'>'+hi);
  }
  // —— 城市级：并行双幅不再重叠（车道分离后中线中位距 ≥ 半宽和 −0.5）——
  const cityById=new Map();
  for(const r of api.map.roads)cityById.set(r[0],r);
  const cw=[cityById.get(78142036),cityById.get(367071139)];
  if(cw[0]&&cw[1]){
    const pa=cw[0][7],pb=cw[1][7],halfSum=(cw[0][2]+cw[1][2])/2,ds=[];
    for(let i=0;i+4<pa.length;i+=4){
      let best=Infinity;
      for(let j=0;j+4<pb.length;j+=4){
        // 点到线段的垂直距离：顶点对顶点会把错位量化成假距离
        const ax=pb[j],az=pb[j+1],dx=pb[j+4]-ax,dz=pb[j+5]-az,L=dx*dx+dz*dz;
        const t=L?Math.max(0,Math.min(1,((pa[i]-ax)*dx+(pa[i+1]-az)*dz)/L)):0;
        const d=Math.hypot(ax+dx*t-pa[i],az+dz*t-pa[i+1]);
        if(d<best)best=d;
      }
      ds.push(best);
    }
    ds.sort((x,y)=>x-y);
    const med=ds[ds.length>>1];
    report.pairSpacing=+med.toFixed(1);
    if(med<halfSum-0.5)bad.push('carriageway overlap '+med.toFixed(2)+'<'+(halfSum-0.5).toFixed(1)+' (halfSum '+halfSum.toFixed(1)+')');
  }else bad.push('city carriageway pair missing');
  // —— 隧道门户测量覆盖：城市 datum 排除泄漏已修（nz-tunnel-roads 隧道不进 measured），
  // Terrace Tunnel（17151353，bore id ≠ 剖面键）的北口 (164918,-21820) 必须进 portals，
  // 且两条洞口延续路（121864852 北 / 122890809 南）都有实测剖面 ——
  const portalSrc=fs.existsSync('src/data/nz-portal-survey.js')?fs.readFileSync('src/data/nz-portal-survey.js','utf8'):'';
  const portalJson=portalSrc.slice(portalSrc.indexOf('{'),portalSrc.lastIndexOf(';'));
  report.portalTerrace=false;
  try{
    const survey=JSON.parse(portalJson.replace(/^.*?=/,''));
    report.portalTerrace=survey.portals.some(p=>Math.abs(p[0]-164918)<2&&Math.abs(p[1]+21820)<2)
      &&!!survey.profiles['121864852']&&!!survey.profiles['122890809'];
  }catch{}
  if(!report.portalTerrace)bad.push('portal survey missing Terrace Tunnel north portal / approach profiles');
  // —— 运行时：城区 datum 结构关系 ——
  const deckIds=[352817965,580600834,1525010603,106878219,48951537,580596807,580596808,580596820,39809971];
  const checkWays=new Set([...groundWays,...deckIds]);
  const motorway=new Set([77450197,167047131,1464300511,1464300512,1464300510,1464300533]);
  const map=N.mergedMap(false,165455,-23530,(a,b)=>N.terrain(a,b));
  map.roads=map.roads.filter(r=>{
    const q=r[7];
    for(let i=0;i<q.length;i+=4)if(Math.abs(q[i]-165455)<900&&Math.abs(q[i+1]+23530)<900)return true;
    return false;
  });
  map.buildings=[];
  await attachPavement(map,165455,-23530);
  const {track:t}=await N.buildTrack(map,null),S=t.samples;
  const roads=new Map(t.roads.map(r=>[r.id,r]));
  const mw=t.roads.filter(r=>motorway.has(r.id));
  if(!mw.length)bad.push('motorway missing from window');
  const span=(r,visit)=>{
    for(let i=r._start;i<=r._end;i++){
      const a=S[i].p;
      for(const m of mw)for(let j=m._start;j<m._end;j++){
        const u=S[j].p,v=S[j+1].p,dx=v.x-u.x,dz=v.z-u.z;
        const k=Math.max(0,Math.min(1,((a.x-u.x)*dx+(a.z-u.z)*dz)/(dx*dx+dz*dz||1)));
        const d=Math.hypot(u.x+dx*k-a.x,u.z+dz*k-a.z);
        if(d<=14)visit(a.y-(u.y+(v.y-u.y)*k));
      }
    }
  };
  const clearance={};
  for(const id of deckIds){
    const r=roads.get(id);
    if(!r)continue;
    let best=-Infinity,least=Infinity;
    span(r,h=>{best=Math.max(best,h);least=Math.min(least,h)});
    if(best===-Infinity)continue;
    clearance[id]=+best.toFixed(1);
    if(best<4.5)bad.push('deck clearance '+id+' '+r.label+' '+best.toFixed(2)+'<4.5');
    if(least<1.5)bad.push('deck dip '+id+' '+r.label+' '+least.toFixed(2));
  }
  report.clearance=clearance;
  // 堑在桥下：Molesworth 桥跨中必须比它下方 60m 窗内的 SH1 高 ≥4.5m（堑不许被拟合抬平）
  const bridge=roads.get(352817965);
  if(bridge&&mw.length){
    const mid=S[bridge._start+(bridge._end-bridge._start>>1)].p.y;
    let worst=-Infinity;
    for(const m of mw)for(let i=m._start;i<=m._end;i++){
      const s=S[i].p;
      if(Math.hypot(s.x-165455,s.z+23530)<60)worst=Math.max(worst,s.y);
    }
    if(worst>-Infinity){
      report.sh1Near=+worst.toFixed(1);
      if(mid-worst<4.5)bad.push('cutting lost '+(mid-worst).toFixed(2));
    }
  }
  let weld=0,worstGroup=null;
  for(const [i,group] of t.junctionBySample){
    if(!group.some(j=>checkWays.has(roads.get(S[j].road)?.id)))continue;
    const ys=group.map(j=>S[j].p.y);
    const spread=Math.max(...ys)-Math.min(...ys);
    if(spread>weld){weld=spread;worstGroup=[S[i].p.x|0,S[i].p.z|0]}
  }
  report.weld=weld;
  if(weld>0.9)bad.push('junction tear '+weld.toFixed(2)+' @ '+worstGroup);
  for(const id of [580600837,580600838,352817979,1204347680,580596830,353010219]){
    const r=roads.get(id);
    if(!r)continue;
    for(let i=r._start+1;i<=r._end;i++){
      const a=S[i-1].p,b=S[i].p,d=Math.hypot(a.x-b.x,a.z-b.z);
      if(Math.abs(b.y-a.y)>0.16*d+.003)
        bad.push('grade '+id+' '+r.label+' '+((b.y-a.y)/d).toFixed(3)+' @ '+(a.x|0)+','+(a.z|0));
    }
  }
  const clean={...report,weld:+report.weld.toFixed(2)};
  assert(!bad.length,'tinakori checkpoint: '+bad.length+' violations\n  '+bad.slice(0,24).join('\n  '));
  console.log('tinakori ok',clean);
}

async function main(){
  if(process.argv.includes('--ruahine'))return ruahineWindows();
  if(process.argv.includes('--tinakori'))return checkTinakori();
  if(process.argv.includes('--paekakariki'))return checkPaekakariki();
  if(process.argv.includes('--hills'))return auditHillProfiles();
  if(process.argv.includes('--sh35')){
    loadRegions('gisborne');
    for(const [x,z,id] of [[489805,-403749,179766299],[480465,-331502,179950482]]){
      const {track}=await localTrack(x,z,800);
      const {sample}=N.near(track,x,z),r=track.roads[sample.road];
      assert.equal(r.id,id);
      assert.equal(r.lanes,2);
      assert.equal(sample.lanes,2);
      assert.equal(sample.w,6.8);
      let min=Infinity,maxStep=0;
      for(let i=r._start;i<r._end;i++){
        const p=track.samples[i].p;
        if(Math.hypot(p.x-x,p.z-z)>45)continue;
        min=Math.min(min,p.y);
        maxStep=Math.max(maxStep,track.positions[i*4+7]-track.positions[i*4+3]);
      }
      assert(maxStep<=2.51);
      if(id===179950482)assert(min>5.7,'road must cross the drain');
      console.log({id,road:r.label,lanes:sample.lanes,width:sample.w,min,maxStep});
    }
    const way=load('gisborne').roads.find(r=>r[0]===1044391552);
    const rows=N.mergedMap(false,way[7][0],way[7][1]).roads;
    assert.equal(rows.find(row=>row[0]===way[0])[6],3,'explicit lanes=3');
    return;
  }
  if(process.argv.includes('--intercity')){
    const [x,z]=new Function(read('data/nz')+';return NZ_INDEX.find(p=>p.id==="wellington").start;')();
    const {track}=await N.buildTrack(N.mergedMap(false,x,z));
    const start=N.near(track,x,z);
    N.buildCenter=[x,z];
    N.game.car={position:start.sample.p};
    const requests=[];
    N.previewPack=async id=>{requests.push(id);return load(id)};
    for(const [gx,gz,region,label,low,high] of [
      [191185,-487308,'auckland','Great South Road',580,640],
      [174967,-515914,'auckland',null,620,675],
      [175070,-515876,'auckland',null,620,675],
      [285910,-311897,'waikato','Huka Falls Car Park',340,440],
    ]){
      const started=performance.now();
      const plan=await N.navPlan(gx,gz,null,region,()=>true);
      assert(plan,'intercity route to '+[gx,gz]);
      assert.equal(plan.track,track);
      assert.deepEqual(N.resident,['wellington']);
      assert.equal(N.packs.size,1);
      assert.equal(plan.path[0],start.index);
      const {continuation:tail,path}=plan;
      let length=0;
      for(let k=1;k<path.length;k++){
        const i=path[k-1],j=path[k];
        if(track.roadOf[i]===track.roadOf[j])length+=Math.abs(track.positions[4*i+3]-track.positions[4*j+3]);
        else assert(track.junctionBySample.get(i)?.includes(j),'local road transfer');
      }
      const last=track.samples[path.at(-1)].p,end=tail.points.at(-1);
      assert(length>9000&&length<50000,'handoff after the next window refresh');
      assert(Math.hypot(last.x-tail.points[0].x,last.z-tail.points[0].z)<8);
      assert(Math.hypot(gx-end.x,gz-end.z)<100);
      if(label)assert.equal(tail.label,label);
      const km=(length+tail.distance)/1000;
      assert(km>low&&km<high,'distance '+km);
      console.log(tail.label,km.toFixed(1)+' km',Math.round(performance.now()-started)+' ms');
      if(label==='Great South Road')assert.equal(requests.length,0);
    }
    assert.deepEqual(requests,['auckland','waikato']);
    return;
  }
  if(process.argv.includes('--homer')){
    N.resident=['southland'];
    N.packs.set('southland',load('southland'));
    N.refreshLayers();
    const {track:t}=await N.buildTrack(N.mergedMap(false,-381505,374154));
    const bore=t.roads.find(r=>r.id===24765236);
    assert.equal(bore.boreEnds.length,2);
    const east=t.samples[bore._start],west=t.samples[bore._end];
    assert(Math.abs(east.p.y-921.83)<.1&&Math.abs(west.p.y-804.42)<.1);
    for(let k=bore._start+1;k<=bore._end;k++){
      const a=t.samples[k-1],b=t.samples[k];
      const grade=(a.p.y-b.p.y)/(b.length-a.length);
      assert(grade>.094&&grade<.097,'Homer grade '+grade);
      assert(b.level<=.01,'tunnel cover wrapped at '+k);
    }
    const hit=N.near(t,-381505,374154);
    assert.equal(t.roads[hit.sample.road].id,1021888401);
    assert(Math.abs(hit.p.y-803.03)<.2&&Math.abs(hit.p.y-N.terrain(hit.p.x,hit.p.z))<.2);
    let stations=0,maxGrade=0;
    for(const road of t.roads){
      if(road.label!=='Milford Sound Highway'||!road.fixedProfile)continue;
      for(let k=road._start;k<=road._end;k++){
        const s=t.samples[k];
        for(const j of t.junctionBySample.get(k)||[])
          assert(Math.abs(t.samples[j].p.y-s.p.y)<.05,'road join '+road.id);
        if(k===road._start)continue;
        const prev=t.samples[k-1];
        const grade=Math.abs(s.p.y-prev.p.y)/(s.length-prev.length);
        maxGrade=Math.max(maxGrade,grade);stations++;
        assert(grade<.16,'approach grade '+road.id+' '+grade);
      }
    }
    assert(stations>400);
    console.log({east:east.p.y,west:west.p.y,road:hit.p.y,stations,maxGrade});
    return;
  }
  if(process.argv.includes('--castlepoint')){
    const {x,z,driveX,driveZ}=new Function(world('062-nz-landmarks')+
      ';return NZ_EXTRA_LANDMARKS.find(m=>m.model==="castlepointlighthouse")')();
    const {landmarkTerrain}=N.api;
    assert(landmarkTerrain.fine(Math.floor(x/160),Math.floor(z/160)));
    const {track}=await N.buildTrack(N.mergedMap(false,driveX,driveZ));
    const hit=N.near(track,driveX,driveZ);
    const distance=Math.hypot(x-hit.p.x,z-hit.p.z);
    assert(hit.distance<3&&distance>395&&distance<420,'Castlepoint parking access');
    assert(Math.abs(N.terrain(x,z)-31.39)<.05,'lighthouse foundation');
    assert(N.terrain(x+165,z)<0&&N.terrain(x+550,z)<0,'ocean off Castlepoint');
    assert(N.terrain(driveX,driveZ)>0&&N.terrain(driveX,driveZ)<3,'Castlepoint beach');
    console.log({way:track.roads[hit.sample.road].id,distance,ground:N.terrain(x,z),beach:N.terrain(driveX,driveZ)});
    return;
  }
  if(process.argv.includes('--tekapo')){
    N.resident=['canterbury'];
    N.packs.set('canterbury',load('canterbury'));
    N.refreshLayers();
    for(const [x,z,expected] of [[-185613,281223,712.63],[-185605,281200,715.05],[-185605,281080,707.7]]){
      const y=N.terrain(x,z);
      console.log({x,z,y});
      assert(Math.abs(y-expected)<.35,'Tekapo elevation');
    }
    const {track}=await N.buildTrack(N.mergedMap(false,-185605,281200));
    const hit=N.near(track,-185604,281235);
    assert.equal(track.roads[hit.sample.road].label,'Pioneer Drive');
    assert(Math.abs(hit.p.y-712.57)<1);
    return;
  }
  if(process.argv.includes('--huka')){
    N.resident=['waikato'];
    N.packs.set('waikato',load('waikato'));
    N.refreshLayers();
    for(const [x,z,expected] of [[286039,-312196,371],[286100,-312110,337.4],[286015,-311920,348]]){
      const y=N.terrain(x,z);
      console.log({x,z,y});
      assert(Math.abs(y-expected)<.6,'Huka elevation');
    }
    const {track}=await N.buildTrack(N.mergedMap(false,285891,-311877));
    const a=N.near(track,285891,-311945);
    for(const [x,z] of [[285910,-311897],[285992,-311968],[285956,-312032],[285972,-311959],[285934,-311979]]){
      const b=N.near(track,x,z);
      assert(b.distance<1);
      assert.equal(track.roads[b.sample.road].label,'Huka Falls Car Park');
      assert(N.route(track,a.index,b.index)?.length>1);
      assert(N.route(track,b.index,a.index)?.length>1);
    }
    for(const road of track.roads.filter(r=>r.label==='Huka Falls Car Park'))for(let k=road._start+1;k<=road._end;k++){
      const p=track.samples[k-1].p,q=track.samples[k].p;
      assert(Math.abs(q.y-p.y)<.16*Math.hypot(q.x-p.x,q.z-p.z),'steep driveway at '+k);
    }
    return;
  }
  if(process.argv.includes('--sky-tower')){
    const [x,z]=new Function(read('data/nz')+';return NZ_INDEX.find(p=>p.id==="wellington").start;')();
    const pack=id=>N.nationPackLoad(Uint8Array.from(zlib.gunzipSync(fs.readFileSync('maps/nz-'+id+'.gz'))).buffer);
    N.trunk=pack('trunk');
    N.resident=['auckland','wellington'];
    for(const id of N.resident)N.packs.set(id,pack(id));
    N.refreshLayers();
    N.navGoal=[174967,-515914,'auckland'];
    N.decodeRoute(x,z);
    const {track}=await N.buildTrack(N.mergedMap(true,x,z));
    const a=N.near(track,x,z),b=N.near(track,...N.navGoal);
    assert(b.distance<100);
    const path=N.route(track,a.index,b.index);
    assert(path?.length>1&&path.at(-1)===b.index,'Sky Tower route');
    console.log({nodes:path.length,destinationDistance:b.distance});
    return;
  }
  if(process.argv.includes('--landmarks'))return auditLandmarks();
  if(process.argv.includes('--bridges'))return auditBridgeDecks();
  if(process.argv.includes('--scan-nz')||process.argv.includes('--scan-junctions'))return scanNation();
  if(process.argv.includes('--grades'))return auditRoadGrades();
  if(process.argv.includes('--national'))return checkNationalStructures();
  const map=N.mergedMap(true,0,0),{joins,unmatched}=inspect(map);
  assert(joins.length>=18);
  // An original endpoint on the coastline is valid. A new cut in a service road is not.
  const originals=new Map();
  for(const r of overlay.data.roads){
    if(sourceIds.has(r[0]))continue;
    const p=r[7];
    if(!originals.has(r[0]))originals.set(r[0],[]);
    originals.get(r[0]).push([p[0],p[1]],[p.at(-4),p.at(-3)]);
  }
  for(const r of map.roads){
    if(!originals.has(r[0]))continue;
    for(const i of [0,r[7].length-4])assert(originals.get(r[0]).some(([x,z])=>x===r[7][i]&&z===r[7][i+1]),'clipped service way '+r[0]);
  }
  const {track}=await N.buildTrack(map);
  const forks=checkWellingtonProfiles(track);
  checkTransmissionGully(track);
  checkJunctionSurfaces(track,'Wellington');
  checkRuahine(track);
  let paths=0,grade=0;
  const windows=new Map();
  for(const a of joins){
    const r=track.roads[a.ri];
    const i=r.anchors.find(i=>Math.hypot(track.positions[4*i]-a.x,track.positions[4*i+2]-a.z)<.02);
    assert(i>r._start&&i<r._end);
    a.sample=track.samples[i];
    for(const dir of [-1,1]){
      const p=track.samples[i].p,q=track.samples[i+dir].p;
      const run=Math.hypot(p.x-q.x,p.z-q.z);
      assert(run>.01,'duplicate vertex '+a.id);
      const slope=Math.abs(q.y-p.y)/run;
      assert(slope<=(r.rank<=2?.091:.161),'steep approach '+a.id);
      grade=Math.max(grade,slope);
      if(dir<0&&r.oneway)continue;
      const path=N.route(track,i-dir,i+dir);
      assert(path&&path.includes(i),'navigation '+a.id);
      paths++;
    }
    const cx=Math.round(a.x/6000)*6000,cz=Math.round(a.z/6000)*6000;
    const key=cx+','+cz;
    windows.set(key,[cx,cz]);
  }
  let comparisons=0;
  for(const [cx,cz] of windows.values()){
    const local=N.mergedMap(false,cx,cz),near=inspect(local).joins;
    const built=await N.buildTrack(local);
    for(const join of joins){
      if(Math.hypot(join.x-cx,join.z-cz)>6000)continue;
      const match=near.find(g=>g.id===join.id&&Math.hypot(g.x-join.x,g.z-join.z)<.01);
      assert(match,'window '+join.id);
      const t=built.track,r=t.roads[match.ri];
      const k=r.anchors.find(i=>Math.hypot(t.positions[4*i]-join.x,t.positions[4*i+2]-join.z)<.02);
      const sample=t.samples[k];
      assert(sample.p.distanceTo(join.sample.p)<.001,'elevation '+join.id);
      assert(sample.r.distanceTo(join.sample.r)<.001,'heading '+join.id);
      assert.equal(sample.w,join.sample.w);
      comparisons++;
    }
  }
  const [x0,z0,x1,z1]=api.elevWin();
  let maxJump=0;
  for(let i=0;i<=100;i++){
    const x=x0+(x1-x0)*i/100,z=z0+(z1-z0)*i/100;
    for(const [u,v] of [[x,z0],[x,z1],[x0,z],[x1,z]]){
      const p=N.cityToNation(overlay,u,v);
      assert(overlay.data.grid.sample(p.x,p.z));
      const h=N.terrain(p.x,p.z);
      for(const [dx,dz] of [[.01,0],[0,.01]])maxJump=Math.max(maxJump,Math.abs(h-N.terrain(p.x+dx,p.z+dz)));
    }
  }
  assert(maxJump<.1);
  console.log({joins:joins.length,paths,windows:windows.size,comparisons,grade,maxJump,forks,sourceEndsOnBoundary:unmatched});
  await checkAuckland();
}
main().catch(e=>{console.error(e);process.exitCode=1});
