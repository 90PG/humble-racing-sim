import {test} from 'node:test';
import {createRoamNav} from '../src/js/world/road-network/roam-nav.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fitBridgeApproaches} from '../src/js/world/road-network/bridge-profiles.mjs';

const read=name=>fs.readFileSync(new URL('../src/js/world/'+name+'.js',import.meta.url),'utf8');
const nation=read('road-network/061-japan');
const {addNationJunction,oneWaySplitIds}=vm.runInNewContext(
  nation.slice(nation.indexOf('function addNationJunction'),nation.indexOf('function cityLandIndex'))+
  '\n({addNationJunction,oneWaySplitIds})');

const city=read('road-network/061-city');
const {Vector3,Quaternion}=new Function("window",read("../../vendor/three")+";return window.THREE")({});
const dropCode=read('road-network/059-openworld-track').match(/function cityShoulderDrop.*}/)[0];
const intersections=vm.runInNewContext(dropCode+'\n'+read('road-network/061-junctions')+'\ncityIntersectionPatches',{
  T:{Vector3},CITY_SHOULDER_WIDTH:1.1,CITY_SHOULDER_DROP:.018,
  clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),lerp:(a,b,t)=>a+(b-a)*t,cityRoadHeight:s=>s.p.y
});

const junctionGrades=vm.runInNewContext(
  city.slice(city.indexOf('function cityJunctionGrades('),city.indexOf('function cityPlanDivision('))+
  '\ncityJunctionGrades',{
    clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),lerp:(a,b,t)=>a+(b-a)*t,
    smooth:t=>t*t*(3-2*t),cityOuterHalfWidth:r=>r.w/2+1.1
  });

function crossing(count,angle,flags={},tail=null,local=null){
  const samples=[],roads=[],nodes=[];
  for(let j=0;j<count;j++){
    const a=angle+j*Math.PI/2,dx=Math.cos(a),dz=Math.sin(a);
    const start=samples.length;
    nodes.push(start);
    roads.push({datum:!local,rank:4,w:6.8,structure:0,_start:start,_end:start+5});
    for(let i=0;i<=5;i++)samples.push({road:j,w:6.8,grade:{},length:i*5,
      p:new Vector3(87+dx*i*5,9,123+dz*i*5),t:new Vector3(dx,0,dz),r:new Vector3(dz,0,-dx)});
  }
  Object.assign(roads[1],flags);
  if(local){
    const positions=samples.flatMap(s=>[s.p.x,s.p.y+s.road*.1,s.p.z,s.length]);
    const grades=junctionGrades(positions,samples.map(s=>s.road),roads,
      local.disconnected?new Map():new Map([[123,nodes]]),true,local.dem);
    for(const [i,s] of samples.entries()){
      s.grade=grades.get(i);
      s.p.y=positions[4*i+1];
    }
    if(local.disconnected)return intersections(samples,roads,new Map()).patches;
  }
  if(tail){
    samples[0].grade.plane={priority:true};
    samples[1].section=tail;
    samples[2].section={inner:1,taper:.5};
  }
  return intersections(samples,roads,new Map(nodes.map(i=>[i,nodes]))).patches;
}

test('rotating a connected T or X retains a single upward-facing road and kerb surface',()=>{
  for(const n of [3,4])for(const angle of [0,.43,1.61,3.87]){
    const patches=crossing(n,angle),all=new Set(patches.values());
    assert.equal(all.size,1);
    const p=patches.get(0);
    assert.equal(p.owner,0);
    assert.equal(p.kerbUV.length*3,p.shoulder.length*2);
    for(const g of [p.asphalt,p.shoulder])for(let i=0;i<g.length;i+=9){
      const u=g[i+3]-g[i],v=g[i+5]-g[i+2],x=g[i+6]-g[i],z=g[i+8]-g[i+2];
      assert.ok(u*z-v*x<0);
    }
  }
});

test('a bridge, tunnel or unsurveyed road cannot be merged into a ground junction',()=>{
  for(const f of [{structure:1},{structure:-1},{datum:false}])assert.equal(crossing(4,.5,f).size,0);
});

test('only connected local streets in the loaded DEM share a junction plane',()=>{
  const dem={x:87,z:123,keys:['tile']};
  const patches=crossing(3,.43,{},null,{dem});
  assert.ok(patches.has(0));
  assert.equal(patches.get(0),patches.get(6));
  assert.equal(patches.get(0),patches.get(12));
  for(const flags of [{structure:1},{structure:-1},{datum:true},{rank:2},{passage:true}]){
    assert.equal(crossing(3,.43,flags,null,{dem}).size,0);
  }
  for(const local of [{dem,disconnected:true},{dem:{...dem,keys:[]}},{dem:{...dem,x:2300}}]){
    assert.equal(crossing(3,.43,{},null,local).size,0);
  }
});

test('a side street cannot form a step across an unsurveyed highway split at a real junction',()=>{
  const build=(survey=false,turn=false)=>{
    const roads=[],owners=[],p=[],group=[];
    for(const [rank,dx,dz,slope] of [[1,-1,0,-.12],[1,turn?0:1,turn?-1:0,.12],[6,0,-1,.1],[6,0,1,-.1]]){
      const start=owners.length;
      group.push(start);
      roads.push({_start:start,_end:start+10,structure:0,rank,w:rank===1?11:6.8,datum:survey&&!start});
      for(let d=0;d<=50;d+=5){
        owners.push(roads.length-1);
        p.push(dx*d,400+slope*d,dz*d,d);
      }
    }
    const grades=junctionGrades(p,owners,roads,new Map([[9,group]]),true);
    return {grades,y:group.map(i=>p[4*(i+1)+1])};
  };
  assert.deepEqual(build().y,[399.4,400.6,400,400]);
  assert.equal(build(true).grades.size,0);
  assert.equal(build(false,true).grades.size,0);
});

test('an at-grade one-way ramp joins surface arms only with room before the bridge',()=>{
  function ramp(flags={},bridge=false){
    const roads=[1,3,3].map((rank,i)=>({rank,w:7,structure:0,oneway:1,_start:i*3,_end:i*3+2}));
    Object.assign(roads[0],flags);
    const positions=[-14,10,0,0, -7,10,0,7, 0,10,0,14,
      0,10,0,0, 6,10.3,3,Math.hypot(6,3), 12,bridge?12:10.6,6,Math.hypot(12,6),
      0,10,0,0, 6,10.1,-3,Math.hypot(6,3), 12,10.2,-6,Math.hypot(12,6)];
    const owners=[0,0,0,1,1,1,2,2,2],junctions=new Map([[11,[2,3,6]]]);
    if(bridge){
      roads.push({structure:1,rank:3,_start:9,_end:10});
      positions.push(12,12,6,0,16,12,8,4.47);
      owners.push(3,3);
      junctions.set(12,[5,9]);
    }
    const grades=junctionGrades(positions,owners,roads,junctions,true,{x:0,z:0,keys:['local']});
    return {grades,positions};
  }
  const {grades,positions}=ramp();
  assert.ok(grades.get(2).plane.local);
  assert.equal(grades.get(2).plane,grades.get(3).plane);
  assert.equal(grades.get(2).plane,grades.get(6).plane);
  assert.equal(positions[17],10);
  for(const flags of [{rank:0},{oneway:0},{datum:true},{fixedProfile:true},{structure:1},{structure:-1},{passage:true}]){
    assert.equal(ramp(flags).grades.size,0);
  }
  const short=ramp({},true);
  assert.equal(short.grades.size,0);
  assert.equal(short.positions[17],10.3);
  assert.equal(short.positions[21],12);
});

test('the surveyed through grade continues across a sloping side street in either direction',()=>{
  for(const slope of [-.174,.174]){
    const roads=[
      {datum:true,structure:0,rank:4,w:6.8,_start:0,_end:12},
      {datum:true,structure:0,rank:6,w:6.8,_start:13,_end:19}
    ];
    const P=[],owners=[];
    for(let x=-12;x<=12;x+=2){
      P.push(x,54+slope*x,0,x+12);
      owners.push(0);
    }
    for(let d=0;d<=15;d+=2.5){
      P.push(.6*d,54+Math.sign(slope)*.21*d,.8*d,d);
      owners.push(1);
    }
    const grades=junctionGrades(P,owners,roads,new Map([[1,[6,13]]]),true);
    const plane=grades.get(6).plane;
    assert.ok(plane.priority);
    // The first station is inside the through carriageway. Its height
    // follows the main road even when the side street climbs away from it.
    assert.ok(Math.abs(P[4*14+1]-(54+1.5*slope))<.001);
    assert.ok(Math.abs(plane.priority.gx-slope)<.001);
    assert.ok(Math.abs(plane.gx)<=.06);
  }
});

test('a returning fork clears the through strip without absorbing the parallel hillside',()=>{
  for(const reverse of [false,true]){
    const roads=[],samples=[];
    function arm(points){
      const start=samples.length,road=roads.length;
      if(reverse)points.reverse();
      let length=0;
      for(const [j,[x,z,y]] of points.entries()){
        const [ax,az]=points[Math.max(0,j-1)],[bx,bz]=points[Math.min(points.length-1,j+1)];
        const t=new Vector3(bx-ax,0,bz-az).normalize();
        length+=Math.hypot(x-ax,z-az);
        samples.push({road,w:6.8,grade:{plane:{priority:true}},length,
          p:new Vector3(x,y,z),t,r:new Vector3(t.z,0,-t.x)});
      }
      roads.push({id:road,datum:true,structure:0,_start:start,_end:samples.length-1});
      return i=>start+(reverse?points.length-1-i:i);
    }
    const main=arm(Array.from({length:13},(_,i)=>[(i-6)*5,0,(i-6)*.35]));
    const spur=arm([[0,0,0],[0,4.8,0],[-3,6.5,0],[-8,6.96,.1],[-13,7.2,.4],
      [-18,7.6,.8],[-23,8.6,1.1],[-28,12,1.4]]);
    const nodes=[main(6),spur(0)],groups=new Map(nodes.map(i=>[i,nodes]));
    const {patches,verges}=intersections(samples,roads,groups);
    const segment=i=>Math.min(spur(i),spur(i+1));
    assert.ok(patches.has(segment(2)));
    assert.equal(patches.has(segment(4)),false);
    assert.ok(verges.get(2*spur(3)+Number(reverse))<.2);
    assert.ok(!verges.has(2*spur(3)+Number(!reverse)));
    assert.ok(verges.get(2*main(4)+Number(reverse))<.2);
  }
});

test('complex junctions meet a free slip-lane tail without absorbing the splitter',()=>{
  const free={inner:1,taper:1};
  const patch=crossing(3,.42,{},free);
  assert.equal(patch.get(0)?.complex,true);
  assert.equal(patch.get(0),patch.get(6));
  assert.ok(!patch.has(1));
  for(const lock of [{tx:0},{y:0},{taper:.98},{inner:0}]){
    const locked=crossing(3,.42,{},{...free,...lock});
    assert.ok(locked.has(6)&&!locked.has(0));
  }
});

test('a short Queen Street way boundary inside a wide intersection keeps a single pavement',()=>{
  function build(structure){
    const roads=[],samples=[],groups=new Map();
    function arm(dx,dz,from,to,level=0){
      const first=samples.length,road=roads.length;
      for(let d=from;d<=to;d+=4){
        samples.push({road,w:16.6,grade:{plane:{}},length:d-from,
          p:new Vector3(dx*d,65.8-Math.max(0,d-8)*.08,dz*d),
          t:new Vector3(dx,0,dz),r:new Vector3(dz,0,-dx)});
      }
      roads.push({id:road,datum:true,structure:level,_start:first,_end:samples.length-1});
      return first;
    }
    const inner=arm(0,1,0,8),outer=arm(0,1,8,36,structure);
    const middle=[inner,arm(1,0,0,32),arm(0,-1,0,32),arm(-1,0,0,32)];
    for(const group of [middle,[inner+2,outer]])for(const i of group)groups.set(i,group);
    const {patches}=intersections(samples,roads,groups);
    return {patch:patches.get(inner),approach:patches.get(outer),beyond:patches.get(outer+5)};
  }
  const {patch,approach,beyond}=build(0);
  assert.ok(patch?.complex);
  assert.equal(approach,patch);
  assert.equal(beyond,undefined);
  for(const level of [1,-1])assert.equal(build(level).approach,undefined);
});

test('a gradual extra lane preserves the two incoming lanes and a shared edge',()=>{
  for(const turns of [false,true]){
    const points=[],roads=[],owners=[];
    for(const [side,lanes,w] of [[0,2,6.8],[-1,1,3.6],[1,2,6.8]]){
      const start=owners.length;
      for(let d=0;d<=(side?60:10);d+=5){
        points.push(side*.07*d+(turns&&side<0&&d>10?d:0),7,side?d:d-10,d);
        owners.push(roads.length);
      }
      roads.push({lanes,w,rank:2,oneway:true,datum:true,structure:0,_start:start,_end:owners.length-1,anchors:[start,owners.length-1]});
    }
    const a=roads[1]._start,b=roads[2]._start,p=new Float32Array(points);
    const widths=junctionWidths(p,owners,roads,new Map([[99,[a-1,a,b]]]));
    if(turns){assert.ok(!widths?.sections.has(a));continue}
    for(const i of [a,b]){
      assert.equal(widths.sections.get(i).width,3.4);
      assert.equal(widths.sections.get(i).lanes,1);
    }
    assert.equal(widths.sections.get(b+8).lanes,2);
    assert.ok(Math.abs(p[b*4]-p[a*4]-3.4)<.001);
  }
});
const junctionWidths=vm.runInNewContext(
  city.slice(city.indexOf('function cityPlanDivision'),city.indexOf('function cityRoadHeight'))+
  '\ncityJunctionWidths',{
    CITY_SHOULDER_WIDTH:1.1,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),
    smooth:t=>t*t*(3-2*t),lerp:(a,b,t)=>a+(b-a)*t
  });

function forkFixture({oneway=true,reverse=false,sideStreet=false,intermediate=false,structure=0,gap=0,nz=false,ramp}={}){
  const roads=[],points=[],owners=[];
  const add=(w,lanes,oneway,list)=>{
    const rd={w,lanes,oneway,datum:true,rank:2,structure:0,_start:owners.length};
    let d=0;
    for(const [i,[x,z]] of list.entries()){
      if(i)d+=Math.hypot(x-list[i-1][0],z-list[i-1][1]);
      owners.push(roads.length);
      points.push(x,5,z,d);
    }
    rd._end=owners.length-1;
    rd.anchors=[rd._start,rd._end];
    roads.push(rd);
  };
  add(oneway?10:13,oneway?3:4,oneway,[[0,-6],[0,0]]);
  add(3.5,1,true,[[0,0],[-1.5,6],[-3.25,12],[-1.5,18],[0,24]]);
  const wide=[[0,0],[1,6],[1.75,12],[1,18],[0,24]];
  if(sideStreet)wide[1]=[6,0];
  add(6.5,2,true,oneway?wide:wide.reverse());
  add(oneway?10:13,oneway?3:4,oneway,[[0,24],[0,30]]);
  if(intermediate)roads[1].anchors.splice(1,0,4);
  const nodes=[[1,[1,2,oneway?7:11]],[2,[6,oneway?11:7,12]]];
  if(sideStreet)nodes.pop();
  roads[0].structure=structure;
  if(ramp){
    for(const r of roads){r.datum=false;r.rank=1}
    Object.assign(roads[1],ramp);
  }
  const p=new Float32Array(points);
  p[5]+=gap;
  const widths=junctionWidths(p,owners,roads,new Map(reverse?nodes.reverse():nodes),nz);
  return {p,sections:widths?.sections};
}

test('a split and a merge reserve flush outer edges for unequal one-way lanes',()=>{
  const {p,sections}=forkFixture();
  for(const [a,b] of [[2,7],[6,11]]){
    assert.equal(p[4*a]-sections.get(a).width/2,-5);
    assert.equal(p[4*b]+sections.get(b).width/2,5);
    assert.equal(p[4*b]-p[4*a],5);
    assert.equal(sections.get(a).shoulder,0);
    assert.equal(sections.get(b).shoulder,0);
  }
});

test('bridge abutments divide only at flush joints and never across a tunnel',()=>{
  const flush=forkFixture({structure:1});
  assert.equal(flush.sections.get(2).width,3.5);
  assert.equal(flush.sections.get(7).width,6.5);
  assert.equal(flush.p[28]-flush.p[8],5);
  for(const opts of [{structure:1,gap:4},{structure:-1}]){
    const {p,sections}=forkFixture(opts);
    assert.equal(p[8],0);
    assert.equal(p[28],0);
    assert.ok(!sections?.has(1));
  }
});

test('an NZ one-way bridge divides its three lanes between the through road and exit',()=>{
  const base={nz:true,structure:1,ramp:{}};
  const {p,sections}=forkFixture(base);
  assert.equal(p[28]-p[8],5);
  assert.equal(sections.get(2).width,3.5);
  assert.equal(sections.get(7).width,6.5);
  assert.equal(sections.get(2).parent,1);
  assert.equal(sections.get(7).parent,1);
  for(const opts of [{nz:false},{gap:.5},{structure:0},{oneway:false},
    {ramp:{fixedProfile:true}},{ramp:{datum:true}},{ramp:{passage:true}},{ramp:{rank:2}}]){
    const {p,sections}=forkFixture({...base,...opts});
    assert.equal(p[8],0);
    assert.equal(p[28],0);
    assert.ok(!sections?.has(1));
  }
});

test('a long shallow fork with unequal sampling has one continuous shared edge',()=>{
  const positions=[],owners=[],roads=[];
  for(const [w,step,side] of [[6.8,5,0],[3.6,4,-1],[3.6,6,1]]){
    const start=owners.length,end=side?60:5;
    for(let d=0;d<=end;d+=step){
      const z=side?d:d-end;
      positions.push(side*z*.03,9-.06*z,z,d);
      owners.push(roads.length);
    }
    roads.push({w,oneway:true,lanes:side?1:2,datum:true,structure:side?0:1,
      _start:start,_end:owners.length-1,anchors:[start,owners.length-1]});
  }
  const p=new Float32Array(positions);
  const {sections}=junctionWidths(p,owners,roads,new Map([[1,[1,2,roads[2]._start]]]));
  for(const rd of roads.slice(1)){
    for(let i=rd._start;i<rd._end-1;i++){
      const s=sections.get(i);
      assert.equal(s.shoulder,0);
      assert.ok(Math.abs(s.x+s.inner*s.tz*s.width/2)<.025,'edge '+i);
      assert.ok(Math.abs(p[4*i+1]-(9-.06*p[4*i+2]))<.01,'grade '+i);
      assert.ok(p[4*i+6]>p[4*i+2],'monotonic station '+i);
    }
  }
});

test('opposing carriageways leave the centre turn lane between their inside edges',()=>{
  const {p,sections}=forkFixture({oneway:false});
  assert.equal(p[8]-sections.get(2).width/2,-6.5);
  assert.equal(p[44]+sections.get(11).width/2,6.5);
  assert.equal(p[44]-p[8]-5,3);
  assert.equal(sections.get(2).tz,-sections.get(11).tz);
});

test('short neighbouring forks are order independent and leave shared anchors in place',()=>{
  const {p}=forkFixture();
  assert.deepEqual(p,forkFixture({reverse:true}).p);
  const anchored=forkFixture({intermediate:true});
  assert.equal(anchored.p[16],-3.25);
  assert.ok(!anchored.sections.has(4));
  const street=forkFixture({sideStreet:true});
  assert.equal(street.p[8],0);
  assert.equal(street.p[28],0);
  assert.ok(!street.sections?.size);
});

test('national road windows separate repeated local keys without joining stacked crossings',()=>{
  const junctions=new Map(),P=new Float32Array(7*4);
  const samples=[
    [1,208973,81750],[1,187009,90425],[1,208973,81750],[1,187009,90425],
    [2,187009,90425],[1,187010,90425],[2,187009,90425]
  ];
  samples.forEach(([key,x,z],i)=>{
    P.set([x,i*3,z,0],4*i);
    addNationJunction(junctions,P,key,i);
  });
  assert.deepEqual(Array.from(junctions.values(),g=>[...g]),[[0,2],[1,3],[4,6],[5]]);
});

test('one-way branch detection uses the same location and source key',()=>{
  const road=(id,n,x,z,incoming)=>[id,0,n*3,0,3,1,n,incoming?
    [x-10,z,0,0,x,z,0,12]:[x,z,0,12,x+10,z+id,0,0]];
  const rows=[road(1,2,50,0,true),road(2,1,50,0),road(3,1,50,0)];
  assert.deepEqual([...oneWaySplitIds([...rows,road(4,1,5000,0)])],[1,2,3]);
  assert.equal(oneWaySplitIds([rows[0],rows[1],road(3,1,5000,0)]).size,0);
});

function twoLanes(points){
  const city=read('road-network/061-city'),ground=read('terrain/130-ground');
  const raw=read('road-network/059-openworld-track');
  const samples=points.map(([x,y,z],i)=>({p:{x,y,z},r:{x:1,z:0},w:7.4,road:i>>1}));
  const track={cityMap:true,long:true,roam:true,width:7.4,samples,count:3,
    positions:new Float32Array(points.flatMap(p=>[...p,0]))};
  const ctx={game:{track},stream:{},tileHeightAt:()=>4,
    ROAM_ROADS:[{_start:0,_end:1},{_start:2,_end:3}]};
  vm.runInNewContext([
    city.match(/const CITY_CELL=.*;/)[0],city.match(/const CITY_SHOULDER_WIDTH=.*;/)[0],
    raw.slice(raw.indexOf('function nextInRoad'),raw.indexOf('function sampleW')),
    city.slice(city.indexOf('function citySpatialIndex'),city.indexOf('const cityNearestTmp')),
    'const samplesNear=citySamplesNear;',
    ground.slice(ground.indexOf('function triH'),ground.indexOf('function contactNormal'))
  ].join('\n'),ctx);
  track.spatial=ctx.citySpatialIndex(track.positions,[-60,-60,60,60],new Uint32Array([0,0,1,1]));
  return ctx;
}

test('contact reaches the far end of a 29 m elevated segment and respects the lower layer',()=>{
  const points=[[0,24,0],[0,24,29],[0,5,0],[0,5,29]];
  const ctx=twoLanes(points),samples=ctx.game.track.samples;
  for(let i=0;i<=58;i++){
    const z=i/2;
    assert.ok(Math.abs(ctx.contactHeight(0,z,0,24)-24)<.001,'upper '+z);
    assert.ok(Math.abs(ctx.contactHeight(0,z,2,5)-5)<.001,'lower '+z);
    assert.ok(ctx.contactHeight(4.6,z,0,24)>23.97,'shoulder '+z);
    assert.equal(ctx.contactHeight(5,z,0,24),4);
  }
  // Keep the crossfall of a full shoulder even in the final centimetres
  // of a triangular gore. Zero width must coincide with the asphalt.
  for(const w of [0,.01,.04,.5,1.1]){
    samples[0].rightVerge=samples[1].rightVerge=w;
    const edge=ctx.contactHeight(3.7+w,14,0,24);
    assert.ok(Math.abs(edge-24+.018*w/1.1)<1e-6);
  }
});

test('a map handoff recovers the occupied lane and preserves speed relative to the new grade',()=>{
  const points=[[5.5,2,76.5],[1.6,3.7,76.54],[.1,3.7,83]];
  const rb={p:[0,76.967,0],v:[84,1.26,0],q:[0,0,0,1],travel:[.045,.046,.05,.048]};
  const car={rb,position:{x:0,y:76.517,z:0},refY:76.517,trackIndex:0};
  const ctx={T:{Vector3,Quaternion},stream:{},game:{car,track:{roadOf:[0,1,2]},camera:{position:{y:78}}},
    ROAM_ROADS:[{id:1},{id:2},{id:3}],citySamplesNear:()=>[0,1,2],
    roadFoot:i=>{[ctx.footD,ctx.footWidth,ctx.footY]=points[i]},
    RallyRuntime:{pavementContact:(_,sample)=>sample},contactHeight:x=>76.54+.015*x};
  const code=nation.slice(nation.indexOf('function roadAnchor('),nation.indexOf('function windowFeatures('));
  const {roadAnchor,pavementFrame,alignPavement}=vm.runInNewContext(code+'\n({roadAnchor,pavementFrame,alignPavement})',ctx);
  assert.equal(roadAnchor(1),null);
  assert.equal(roadAnchor(1,true).way,2);
  const old=pavementFrame(),speed=Math.hypot(...rb.v);
  car.trackIndex=1;
  car.position.y-=3;car.refY-=3;rb.p[1]-=3;
  ctx.contactHeight=x=>73.49-.002*x;
  alignPavement(old,pavementFrame());
  assert.ok(Math.abs(Math.hypot(...rb.v)-speed)<1e-8);
  assert.ok(Math.abs(rb.v[1]/rb.v[0]+.002)<1e-8);
  assert.ok(Math.abs(car.position.y-73.467)<1e-8);
  assert.ok(Math.abs(rb.p[1]-car.position.y-.45)<1e-8);
  assert.equal(car.refY,car.position.y);
  rb.travel.fill(0);
  assert.equal(pavementFrame(),undefined);
});

test('unsurveyed motorway keeps the occupied lane until the car leaves its footprint',()=>{
  const points=[[0,10,0],[0,10,10],[3,10.22,0],[3,10.22,10]];
  const samples=points.map(([x,y,z],i)=>({p:{x,y,z},t:{x:0,z:1},w:i<2?7.4:3.9,road:i>>1}));
  const roads=[0,2].map(i=>({_start:i,_end:i+1,structure:0,rank:0}));
  const positions=points.flatMap(p=>[...p,0]);
  const ctx={game:{track:{nation:'nz',samples,positions,roads}},
    citySamplesNear:()=>[0,1,2,3],clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),lerp:(a,b,t)=>a+(b-a)*t,
    roadFoot:()=>{},footD:Infinity};
  const nearest=vm.runInNewContext(city.slice(city.indexOf('const cityNearestTmp='),city.indexOf('const cityWaterTmp='))+'\ncityNearest',ctx);
  assert.equal(nearest(2.1,3,0,10).sample.road,0);
  assert.equal(nearest(4,3,0,10).sample.road,1);
  assert.equal(nearest(2.1,11,1,10).sample.road,1);
  assert.equal(nearest(2.1,3,0,10.6).sample.road,1);
});

test('replanning across NZ windows keeps the occupied way when a parallel ramp has a closer station',()=>{
  const points=[[0,10,0],[0,10,10],[5.5,10,4],[5.5,10,8]];
  const samples=points.map(([x,y,z],i)=>({p:{x,y,z},w:i<2?7.4:3.9,road:i>>1,t:{x:0,z:1}}));
  const roads=[0,2].map((i,j)=>({id:71+j,_start:i,_end:i+1,rank:0,structure:0}));
  const next={nation:'nz',positions:points.flatMap(p=>[...p,0]),samples,roads,roadOf:[0,0,1,1]};
  const current={roads:[{id:71},{id:72}],roadOf:[0,0,0,1]},position={x:1.85,y:10,z:4};
  const game={track:current,car:{position,trackIndex:3}};
  const ctx={game,nav:{route:[2],ptr:0},citySamplesNear:()=>[0,1,2,3],ROAM_ROADS:roads,
    withStreamWindow(pending,fn){
      game.track=pending.track;
      try{return fn()}finally{game.track=current}
    },
    roadFoot(i){
      ctx.footD=Math.abs(position.x-samples[i].p.x);
      ctx.footWidth=samples[i].w/2;
      ctx.footY=10;
    },
    clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),lerp:(a,b,t)=>a+(b-a)*t};
  const start=vm.runInNewContext([
    city.slice(city.indexOf('const cityNearestTmp='),city.indexOf('const cityWaterTmp=')),
    nation.slice(nation.indexOf('function roadAnchor('),nation.indexOf('function pavementFrame(')),
    nation.slice(nation.indexOf('function windowRouteStart('),nation.indexOf('async function localWindowRoute(')),
    'windowRouteStart'
  ].join('\n'),ctx);
  const routeWay=()=>roads[start({track:next}).sample.road].id;
  assert.equal(routeWay(),71);
  assert.equal(game.track,current);
  position.x=4.1;
  assert.equal(routeWay(),72);
  position.x=1.85;
  current.roads[0].id=90;
  assert.equal(routeWay(),72);
});

test('room wheels on their own NZ deck avoid the terrain search and still check portals and the lower level',()=>{
  const ctx=twoLanes([[0,24,0],[0,24,25],[0,5,0],[0,5,25]]);
  const tr=ctx.game.track;
  tr.nation='nz';
  tr.physicsTerrain={};
  // The NZ registry attaches Makara to every physics window even when
  // none of its trails are near the driver.
  tr.park={height:(x,z,h)=>x===8?4.25:h};
  ctx.ROAM_ROADS[0].structure=1;
  ctx.ROAM_ROADS[1].structure=0;
  let queries=0;
  ctx.cityGroundHeight=()=>{queries++;return 4};
  assert.equal(ctx.contactHeight(0,12,0,24),24);
  assert.equal(ctx.contactHeight(0,12,2,5),5);
  assert.equal(queries,0);
  assert.equal(ctx.contactHeight(0,12,0,5),5);
  assert.equal(ctx.contactHeight(8,12,0,24),4.25);
  assert.equal(queries,2);
  // A mapped tunnel entrance can override the upper terrain cap.
  ctx.ROAM_ROADS[0].structure=-1;
  ctx.ROAM_ROADS[0].boreEnds=[0];
  tr.samples[0].p.y=tr.samples[1].p.y=5.25;
  ctx.cityGroundHeight=()=>{queries++;return 30};
  assert.equal(ctx.contactHeight(0,12,2,5),5.25);
  assert.equal(queries,3);
});

test('overlapping NZ lanes support their own wheels until they leave the strip',()=>{
  const ctx=twoLanes([[0,10,0],[0,10,25],[6,10.45,0],[6,10.45,25]]);
  ctx.game.track.nation='nz';
  ctx.ROAM_ROADS[0].structure=0;
  ctx.tileHeightAt=()=>9.96;
  const height=(x,hint,ref)=>ctx.contactHeight(x,12,hint,ref);
  for(const structure of [0,1]){
    ctx.ROAM_ROADS[1].structure=structure;
    assert.ok(Math.abs(height(3,0,10)-10)<1e-6);
    assert.ok(Math.abs(height(3,2,10.45)-10.45)<1e-6);
    assert.ok(Math.abs(height(5,0,10)-10.45)<1e-6);
    assert.ok(Math.abs(height(3,0,14)-10.45)<1e-6);
  }
});

function profileFixture(rows,nearby,lift) {
  const p=[],ids=[],offsets=[],roads=[],groups=new Map(),bySample=new Map();
  for(const {points,...rd} of rows){
    rd._start=ids.length;
    rd.anchors=[];
    for(const [d,ground,rise,key,x=d,z=0] of points){
      if(key){
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(ids.length);
        rd.anchors.push(ids.length);
      }
      ids.push(roads.length);
      p.push(x,ground+rise+(lift??.16),z,d);
      offsets.push(Math.round(rise*100));
    }
    rd._end=ids.length-1;
    roads.push(rd);
  }
  for(const group of groups.values())for(const i of group)bySample.set(i,group);
  const positions=new Float32Array(p),levels=new Int16Array(offsets),raw=positions.slice();
  fitBridgeApproaches(positions,levels,ids,roads,bySample,nearby,lift);
  const y=i=>positions[4*i+1];
  return {positions,levels,roads,y,groups,raw};
}

test('bridge caps follow the pavement datum including zero lift',()=>{
  for(const lift of [0,.16]){
    const {y,levels}=profileFixture([
      {structure:1,rank:3,gRef:12,points:[[0,12,4],[20,12,4]]}
    ],undefined,lift);
    for(const i of [0,1]){
      assert.ok(Math.abs(y(i)-12.5-lift)<.00001);
      assert.equal(levels[i],50);
    }
  }
});

test('Edo-dori shares all four bridge ends, branch grades and contact levels',()=>{
  const {y,levels,roads,groups,raw}=profileFixture([
    {structure:1,rank:3,gRef:4.785,points:[[0,4.785,5,1],[14,4.74,5],[28,4.7,5],[42,4.693,5,2]]},
    {structure:0,rank:3,points:[[0,5,0],[10,4.91,.7],[27,4.88,2.1],[35,4.87,2.9],[44,4.84,3.6],[52,4.81,4.3],[60,4.785,5,1]]},
    {structure:0,rank:3,points:[[0,4.693,5,2],[12.2,4.68,4.1],[19.4,4.66,3.4],[33,4.63,2.3,3]]},
    {structure:0,rank:3,points:[[0,4.63,2.3,3],[15,4.65,1.1],[26,4.68,0]]},
    {structure:0,rank:3,points:[[0,4.63,2.3,3],[9,4.63,2,4]]},
    {structure:0,rank:3,points:[[0,4.63,2,4],[13,4.66,3.1],[23,4.68,3.95],[33,4.694,4.8,5]]},
    {structure:1,rank:3,gRef:4.785,points:[[0,4.694,4.8,5],[20,4.73,4.8],[40,4.785,4.8,6]]},
    {structure:0,rank:3,points:[[0,4.785,4.8,6],[15,4.84,3.47],[30,4.86,2.13],[46,4.88,.8],[56,4.89,0]]},
  ]);
  for(const group of groups.values())for(const i of group)assert.equal(y(i),y(group[0]));
  for(const rd of roads){
    for(let i=rd._start;i<=rd._end;i++){
      if(i>rd._start)assert.ok(Math.abs(y(i)-y(i-1))<=(raw[4*i+3]-raw[4*i-1])*.05+.0001);
      assert.ok(levels[i]>=0&&levels[i]<65);
    }
  }
  assert.ok(Math.abs(y(0)-5.445)<.001);
  assert.equal(y(4),raw[17]);
});

test('protected profiles and disconnected upper and lower roads are unchanged',()=>{
  const points=[[0,0,6,1],[10,0,6],[20,0,6,2]];
  const {y,raw,groups}=profileFixture([
    {structure:1,rank:2,gRef:0,points},
    {structure:0,rank:3,points:[[0,0,6,2],[0,0,6],[10,0,5],[70,0,0]]},
    {structure:1,rank:0,points:[[0,0,6,1],[10,0,7]]},
    {structure:1,rank:2,gRef:0,fixedProfile:true,points:[[0,0,10],[10,0,10]]},
    {structure:-1,rank:3,points:[[0,0,-6],[10,0,-6]]},
    {structure:0,rank:2,points:[[0,0,8],[10,0,6]]}
  ]);
  for(const group of groups.values())assert.equal(y(group[0]),y(group[1]));
  for(let i=7;i<raw.length/4;i++)assert.equal(y(i),raw[4*i+1]);
  assert.equal(y(3),y(4));
  assert.ok(y(1)>=y(0)-.501);
});

test('river polygon agrees with the tile at shorelines, holes and a tile boundary',()=>{
  const ctx={TILE:160,T:{Color:class{}}};
  vm.runInNewContext([
    read('streaming/212-stream-tile').match(/const tileKey=.*/)[0],
    nation.slice(nation.indexOf('function cityLandIndex'),nation.indexOf('function makeNationWorld'))
  ].join('\n'),ctx);
  const rect=(x,z,w,h)=>[x,z,x+w,z,x+w,z+h,x,z+h];
  const land=ctx.cityLandIndex([[1,rect(490,12,260,96),rect(610,36,62,36)]],[{k:'park'},{k:'water'}]);
  for(const x of [480,640]){
    const grid=ctx.cityLandGrid(land,x,0,16);
    for(let k=0;k<grid.length;k++)assert.equal(ctx.cityWaterAt(land,x+k%17*10,Math.floor(k/17)*10),grid[k]===1);
  }
  assert.equal(ctx.cityWaterAt(land,640,60),false);
  assert.equal(ctx.cityWaterAt(land,640,12),true);
  assert.equal(ctx.cityWaterAt(land,640,108),false);
  assert.equal(ctx.cityWaterAt(null,640,12),false);
});

test('a crossing protects a local span without lifting the rest of the road',()=>{
  function build(lower,upper=13){
    return profileFixture([
      {structure:1,rank:2,gRef:0,points:[[0,0,upper],[180,0,upper],[200,0,upper],[380,0,upper]]},
      {structure:0,rank:3,points:[[0,0,lower,0,190,-20],[40,0,lower,0,190,20]]}
    ],(i,out)=>{out.length=0;out.push(4,5)});
  }
  const {y}=build(0);
  assert.ok(Math.abs(y(1)-y(4)-6.3)<.001);
  assert.equal(y(1),y(2));
  assert.ok(y(0)<.67&&y(3)<.67);
  const above=build(19);
  assert.ok(above.y(1)<.67&&above.y(4)>19);
  const short=build(0,4.8);
  assert.ok(Math.abs(short.y(1)-short.y(4)-4.8)<.001);
});

test('a shared intersection is not an overpass',()=>{
  const {y}=profileFixture([
    {structure:1,rank:2,gRef:0,points:[[0,0,6.5],[20,0,6.5,1],[40,0,6.5]]},
    {structure:0,rank:3,points:[[0,0,0,0,20,-20],[20,0,0,1,20,0],[40,0,0,0,20,20]]}
  ],(i,out)=>{out.length=0;out.push(3,4)});
  assert.ok(y(1)<.67);
});

test('Thorndon viaduct separates opposing decks and feeds four distinct lanes',async()=>{
  const {gunzipSync}=await import('node:zlib');
  const {trafficRoute,trafficPose}=await import('../src/js/world/road-network/traffic-route.mjs');
  const packed=fs.readFileSync(new URL('../src/data/wellington.gz',import.meta.url));
  const {roads:rows}=JSON.parse(gunzipSync(Buffer.from(packed,'base64')));
  const source=read('road-network/061-wellington');
  vm.runInNewContext(source.slice(source.indexOf('function wellingtonMotorwayDecks'))+
    '\nwellingtonMotorwayDecks(rows)',{rows,smooth:x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}});
  const roads=[],samples=[],owners=[],P=[],group=[];
  for(const id of [156110106,156110102,426674670,156110101]){
    const [,,w,structure,rank,oneway,lanes,p]=rows.find(r=>r[0]===id);
    const road={id,w,structure,rank,oneway,lanes,datum:true,_start:owners.length,anchors:[]};
    let d=0;
    for(let i=0;i<p.length;i+=4){
      const len=i?Math.hypot(p[i]-p[i-4],p[i+1]-p[i-3]):0,n=Math.ceil(len/6)||1;
      for(let j=1;j<=n;j++){
        const at=k=>i?p[i+k-4]+(p[i+k]-p[i+k-4])*j/n:p[k];
        if(j===n&&p[i+3]===8631)group.push(owners.length);
        P.push(at(0),at(2),at(1),d+len*j/n);
        owners.push(roads.length);
      }
      d+=len;
    }
    road._end=owners.length-1;
    road.anchors=[road._start,road._end];
    roads.push(road);
  }
  const {sections}=junctionWidths(P,owners,roads,new Map([[8631,group]]));
  for(const [i,road] of owners.entries()){
    const section=sections.get(i);
    samples.push({road,section,w:section?.width??roads[road].w,lanes:roads[road].lanes,
      p:{x:P[4*i],y:P[4*i+1],z:P[4*i+2]}});
  }
  const [main,ramp,exit,other]=roads;
  for(const s of samples.slice(main._start,exit._end+1)){
    for(let j=other._start;j<other._end;j++){
      const a=samples[j].p,b=samples[j+1].p,u=b.x-a.x,v=b.z-a.z,x=s.p.x-a.x,z=s.p.z-a.z;
      const t=Math.max(0,Math.min(1,(u*x+v*z)/(u*u+v*v)));
      const gap=Math.hypot(x-u*t,z-v*t)-(s.w+other.w)/2;
      assert.ok(gap>1,'median clearance '+gap+' at '+s.p.x);
    }
  }
  const lanePath=createRoamNav({}).roamLanePath;
  const track={cityId:'nz',samples,roads,junctionBySample:new Map(group.map(i=>[i,group])),
    streets:{traffic:{limit:()=>80,allows:()=>true,stops:new Map()}}};
  for(const [road,choice,lane] of [[ramp,.9,0],[main,.1,1],[main,.5,2],[main,.9,3]]){
    const path=Array.from({length:22},(_,i)=>i<11?road._end-10+i:exit._start+i-11);
    const player=lanePath(path,samples,roads,'nz');
    assert.ok(Math.hypot(player[10].x-player[11].x,player[10].z-player[11].z)<.01);
    const route=trafficRoute(track,road._end-10,1,lanePath,()=>choice);
    assert.equal(route.edges.find(e=>e.road===exit)?.lane,lane);
    const k=route.edges.find(e=>e.road===exit).first;
    const a=route.points[k-1],b=route.points[k];
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.01);
    for(let d=-8;d<=8;d+=.25){
      const car={path:route,ptr:0,speed:20,at:b.at+d};
      trafficPose(car);
      assert.ok(car.fx*b.edge.fx+car.fz*b.edge.fz>.97,'heading at '+d+' lane '+lane);
    }
  }
});

test('bridge rails reject posts and spans inside unrelated travel lanes, preserving shoulders and overpasses',()=>{
  const deck=read('streaming/210-stream-road-deck');
  const hit=vm.runInNewContext(city.slice(city.indexOf('function cityEdgeSeparates'),city.indexOf('function cityBlockMaterial'))+
    deck.slice(deck.indexOf('function deckRailHitsLane'),deck.indexOf('let deckTmp'))+'\ndeckRailHitsLane',{
      citySamplesNear:()=>[0],cityOuterHalfWidth:a=>a.w/2+1.1
    });
  const track={width:14.5,spatial:{maxSpan:12},samples:[-6,6].map(z=>({
    p:{x:0,y:11.3,z},r:{x:1,z:0},w:14.5,road:1
  }))};
  const post=(x,z,y=11.3)=>({x,y,z});
  const a=post(7.75,-5),b=post(7.75,5),inside=post(5,0);
  assert.ok(hit(track,inside,inside,[]));
  assert.ok(hit(track,post(7.35,-5),post(7.35,5),[]));
  assert.ok(!hit(track,a,b,[]));
  assert.ok(!hit(track,post(0,-5,17),post(0,5,17),[]));
  track.samples[0].between=b=>b===track.samples[1]?[{...b,p:post(1,0)}]:null;
  assert.ok(!hit(track,a,a,[])&&!hit(track,b,b,[]));
  assert.ok(hit(track,a,b,[]));
});

test('The Terrace separates opposing lanes before opening the second southbound lane',async()=>{
  const {gunzipSync}=await import('node:zlib');
  const data=JSON.parse(gunzipSync(fs.readFileSync(new URL('../src/data/wellington.gz',import.meta.url))));
  const roads=[],owners=[],points=[],group=[];
  for(const id of [106850264,1160162789,1160162790]){
    const [,,w,structure,rank,oneway,lanes,p]=data.roads.find(r=>r[0]===id);
    const start=owners.length;
    let d=0;
    for(let k=0;k<p.length;k+=4){
      if(k)d+=Math.hypot(p[k]-p[k-4],p[k+1]-p[k-3]);
      if(p[k+3]===7503)group.push(owners.length);
      points.push(p[k],p[k+2],p[k+1],d);
      owners.push(roads.length);
    }
    roads.push({id,w,structure,rank,oneway,lanes,datum:true,_start:start,_end:owners.length-1,anchors:[start,owners.length-1]});
  }
  const P=new Float64Array(points);
  const {sections}=junctionWidths(P,owners,roads,new Map([[7503,group]]),true);
  const [parent,north,south]=group;
  for(const i of [north,south]){
    const s=sections.get(i);
    assert.equal(s.width,3.4);
    assert.equal(s.lanes,1);
    assert.equal(s.inner,-1);
    assert.ok(Math.abs(s.x-s.tz*1.7-P[4*parent])<1e-6);
    assert.ok(Math.abs(s.z+s.tx*1.7-P[4*parent+2])<1e-6);
  }
  let lanes=1;
  for(let i=south;i>roads[2]._start;i--){
    const s=sections.get(i);
    assert.ok(s.lanes>=lanes&&s.lanes<=2);
    lanes=s.lanes;
  }
  assert.ok(lanes>1.95);
});

test('The Terrace solid line follows the opposing edge across a widening banked strip',async()=>{
  const {nzRoadPaint}=await import('../src/js/world/road-network/nz-road-paint.mjs');
  const paint=nzRoadPaint({});
  paint.rightEdge([0,0,0,3.4,0,0,0,1,10,6.8,2,10],0,.15);
  assert.equal(paint.pos.length,27);
  assert.equal(paint.color.length,paint.pos.length);
  for(let i=0;i<paint.pos.length;i+=3){
    const [x,y,z]=paint.pos.slice(i,i+3);
    assert.ok(x>=0&&x<=.151);
    assert.ok(Math.abs(y-.006-z/10-Math.max(0,(x/3.4+z/10-1)/2))<1e-7);
  }
});
