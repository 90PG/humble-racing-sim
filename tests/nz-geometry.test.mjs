import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fitTunnelProfiles} from '../src/js/world/road-network/tunnel-profiles.mjs';
import {clipTunnelFace,tunnelEnvelope} from '../src/js/world/road-network/tunnel-clearance.mjs';
import {junctionSurface,junctionSurfaceSteps} from '../src/js/world/road-network/junction-surface.mjs';
import {pavementWidth} from '../src/js/world/road-network/road-alignment.mjs';
import {portalSurvey} from '../src/js/world/terrain/portal-survey.mjs';
import {regionDistance} from '../src/js/world/streaming/region-distance.mjs';

test('region streaming uses real outlines across bays and concave boundaries',()=>{
  const islands=[[0,0,10,0,10,2,2,2,2,10,0,10,0,0],[20,0,20,10,30,10,30,0]];
  assert.equal(regionDistance(islands,8,8),6);
  assert.equal(regionDistance(islands,25,5),0);
  assert.equal(regionDistance(islands,0,0),0);
  assert.equal(regionDistance(islands,33,14),5);
  const index=fs.readFileSync(new URL('../src/data/nz.js',import.meta.url),'utf8');
  const regions=JSON.parse(index.match(/const NZ_INDEX=(.*);/)[1]);
  for(const p of regions)assert.ok(regionDistance(p.outline,...p.start)<1000,p.id);
  for(const point of [[165299,-21880],[159749,-22774],[160220,-25112]]){
    const near=regions.filter(p=>regionDistance(p.outline,...point)<=20000);
    assert.deepEqual(near.map(p=>p.id),['wellington']);
  }
});

test('NZ free roam covers both lanes of SH5 across the Waikato–Bay of Plenty seam',()=>{
  const read=file=>fs.readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
  const nation=read('js/world/road-network/061-japan.js');
  const {world,inside}=new Function('window','RallyRuntime',[
    read('data/nz.js'),read('js/world/road-network/061-city.js'),
    nation.slice(0,nation.indexOf('function nationLandmarkModel(')),
    'const world=makeNationWorld({key:"nz",index:NZ_INDEX});',
    'cityApi=world.api;return {world,inside:cityInside};'
  ].join('\n'))({},{regionDistance});
  function metadata(id){
    const bytes=gunzipSync(fs.readFileSync(new URL('../maps/nz-'+id+'.gz',import.meta.url)));
    return JSON.parse(bytes.subarray(12,12+bytes.readUInt32LE(8)));
  }
  world.api.map=metadata('trunk');
  // A map pick must work before the neighbouring road pack has loaded.
  assert.ok(inside(300239,-292886));
  for(const id of ['waikato','bay-of-plenty'])world.packs.set(id,metadata(id));
  for(const [x,z] of [[299741,-293784],[299751.28,-293769.41],[299754,-293761],
    [300028,-293268],[300484,-292448],[301071,-291385],[301213,-291137]]){
    for(const offset of [-1.85,0,1.85])
      assert.ok(inside(x+.874*offset,z-.486*offset),'SH5 at '+[x,z,offset]);
  }
  // Farther north the menu outline also misses a bend on SH5.
  assert.ok(inside(304529,-359248));
  assert.equal(inside(440000,-500000),false,'ocean inside the regional bounding box');
  assert.equal(inside(999999,0),false,'outside the world');
});

const three=fs.readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',three+';return window.THREE')({});
const station=(x,z,y=0)=>({p:{x,y,z},r:{x:1,z:0}});

test('survey windows share the national projection and taper to the original elevation',()=>{
  const x=-118400,z=500224,side=9,step=16;
  const values=Int16Array.from({length:side**2},(_,i)=>1000+10*(i%side+Math.floor(i/side)));
  const grid=Buffer.from(values.buffer).toString('base64');
  const data={side,step,grids:[[x,z,grid,null]],portals:[[x,z,101.2,.04]]};
  const sample=portalSurvey(data);
  assert.deepEqual(sample.approach(x,z),{height:101.2,slope:.04});
  assert.equal(sample.approach(x,z+1),undefined);
  assert.equal(sample.terrain(x,z,50),108);
  assert.equal(sample.terrain(x-8,z-4,50),107.25);
  assert.equal(sample.terrain(x+64,z,50),50);
  assert.equal(sample.terrain(x,z-5000,50),50);
  assert.ok(sample.terrain(x+52,z,50)>50&&sample.terrain(x+52,z,50)<70);
  const mask=Buffer.alloc(side**2,0).toString('base64');
  assert.equal(portalSurvey({...data,grids:[[x,z,grid,mask]]}).terrain(x,z,48),48);
  assert.equal(portalSurvey({...data,grids:[[x,z,grid,mask],...data.grids]}).terrain(x,z,48),108);
});

test('portal heights meet the adjoining approach, preserve measured profiles and follow reversed ways',()=>{
  for(const direction of [-1,1])for(const datum of [true,false])for(const lift of [0,undefined]){
    const roads=[{_start:0,_end:2,anchors:[0,2],rank:3,w:5,structure:-1,mappedTunnel:true,datum},
                 {_start:3,_end:5,anchors:[3],rank:3,w:5,structure:0}];
    const P=new Float64Array([0,51,0,0, 0,51,20,20, 0,51,40,40, 0,51,0,0, 0,51,-30,30, 0,51,-60,60]);
    for(let i=0;i<6;i++)P[4*i+2]*=direction;
    const joins=new Map([[0,[0,3]],[3,[0,3]]]);
    fitTunnelProfiles(P,new Int16Array(6),[0,0,0,1,1,1],roads,joins,(_,out)=>{out.length=0},4.85,.6,
      {approach:(x,z)=>z===0?{height:49.84,slope:0}:undefined},lift);
    const portal=datum?51:49.84+(lift??.16);
    assert.equal(P[1],portal);
    assert.equal(P[13],P[1]);
    assert.equal(P[5],(portal+51)/2);
    if(datum)assert.equal(P[17],51);
    else assert.ok(P[17]>portal&&P[17]<P[5]);
    assert.equal(P[21],51);
  }
});

test('the measured grade continues outside a steep gallery without changing the rest of the highway',()=>{
  const roads=[
    {_start:0,_end:1,w:7.4,structure:-1,rank:1,incline:.16,mappedTunnel:true,anchors:[0,1]},
    {_start:2,_end:5,w:7.4,structure:0,rank:1}
  ];
  const P=new Float64Array([0,100,0,0, 0,103.2,20,20, 0,100,0,0, 0,96.8,-20,20,
    0,93.6,-40,40, 0,90.4,-60,60]);
  const joins=new Map([[0,[0,2]],[2,[0,2]]]);
  fitTunnelProfiles(P,new Int16Array(6),[0,0,1,1,1,1],roads,joins,(_,out)=>{out.length=0},4.85,.6,
    {approach:(x,z)=>z===0?{height:99.84,slope:-.16}:undefined});
  assert.equal(P[1],100);
  assert.equal(P[5],103.2);
  assert.equal(P[13],96.8);
  assert.equal(roads[1].incline,undefined);
});

test('a fork beyond a short portal connector stays on the approach level',()=>{
  const roads=[
    {_start:0,_end:1,w:7.4,structure:-1,rank:1,mappedTunnel:true,anchors:[0,1]},
    {_start:2,_end:3,w:7.4,structure:0,rank:1},
    {_start:4,_end:5,w:3.6,structure:0,rank:1},
    {_start:6,_end:7,w:3.6,structure:0,rank:1},
  ];
  const P=new Float64Array([0,18,0,0, 0,18,5,5, 0,18,0,0, 1,18,-1,1.4142,
      1,18,-1,0, 3,18,-9,8.2462, 1,18,-1,0, -2,18,-8,7.6158]);
  const joins=new Map();
  for(const group of [[0,2],[3,4,6]])for(const k of group)joins.set(k,group);
  fitTunnelProfiles(P,new Int16Array(8),[0,0,1,1,2,2,3,3],roads,joins,
    (_,out)=>{out.splice(0,out.length,2,4,6)},4.85,.6);
  for(let i=1;i<P.length;i+=4)assert.equal(P[i],18);
});

test('the clearance volume covers both traffic edges when a tight inner verge folds back',()=>{
  const a=station(0,0),b=station(0,1.2);
  a.r={x:Math.cos(.26),z:Math.sin(.26)};
  b.r={x:Math.cos(.26),z:-Math.sin(.26)};
  const cut=tunnelEnvelope(a,b,3,3,4.4,0,0);
  for(const s of [a,b])for(const side of [-1.8,0,1.8]){
    const at=[s.r.x*side,1,s.p.z+s.r.z*side];
    assert.ok(cut.planes.every(d=>d(at)>=-1e-9));
  }
});

test('pavement measurements interpolate locally, taper at coverage edges and ignore invalid widths',()=>{
  const observations=[[10,0,4],[14,0,5],[14,0,NaN],[10,0,0],[8,0,19],[80,0,8]];
  const profile=x=>pavementWidth(observations,x,0,6.8);
  assert.deepEqual(profile(12),{width:4.5,weight:1});
  assert.ok(profile(30).width>profile(12).width);
  assert.ok(profile(45).weight<.01&&profile(45).width>6.77);
  assert.equal(profile(46),null);
  assert.equal(pavementWidth([],0,0,6.8),null);
  assert.deepEqual(pavementWidth(observations.toReversed(),12,0,6.8),profile(12));
});

test('an approach touching a portal leaves the entire lintel and ceiling indexed',()=>{
  for(const [x,z,angle] of [[0,0,0],[168127.1875,-28360.251953125,.73],[-428000,591000,-2.31]]){
    const r={x:Math.cos(angle),z:-Math.sin(angle)};
    const point=(side,y,along)=>[x+r.x*side-r.z*along,132+y,z+r.z*side+r.x*along];
    const end=along=>{
      const [x,y,z]=point(0,.02*along,along);
      return {p:{x,y,z},r};
    };
    const cut=tunnelEnvelope(end(-6),end(0),2.13,2.13,4.4,0,0);
    // The approach ends on the lintel plane. The first roof panel shares
    // its lower edge, and both must survive without creating sliver faces.
    const pos=[...point(-4.15,4.4,0),...point(4.15,4.4,0),
      ...point(-4.15,4.76,0),...point(4.15,4.76,0),...point(-3,4.5,5)];
    const idx=[],extra=[];
    for(const tri of [[0,1,2],[1,3,2],[0,1,4]]){
      assert.equal(clipTunnelFace([cut],pos,idx,extra,...tri),false);
    }
    assert.deepEqual(idx,[0,1,2,1,3,2,0,1,4]);
    assert.deepEqual(extra,[]);
    // A millimetre inside the same volume is a real obstruction.
    const inset=[...point(-1,4.4,-.001),...point(1,4.4,-.001),...point(0,4.45,-.001)];
    const removed=[];
    assert.equal(clipTunnelFace([cut],inset,removed,inset,0,1,2),true);
    assert.deepEqual(removed,[]);
  }
});

test('a sloping tunnel removes only the obstructing portion of a retaining wall',()=>{
  const cut=tunnelEnvelope(station(0,0,10),station(0,12,11),3,3,4.4,0,0);
  const pos=[-7,8,6,7,8,6,-7,20,6,7,20,6],idx=[];
  for(const [a,b,c] of [[0,1,2],[1,2,3]])assert.ok(clipTunnelFace([cut],pos,idx,pos,a,b,c));
  function blocked(x,y){
    const ray=new T.Ray(new T.Vector3(x,y,0),new T.Vector3(0,0,1));
    for(let i=0;i<idx.length;i+=3){
      const triangle=idx.slice(i,i+3).map(j=>new T.Vector3().fromArray(pos,j*3));
      if(ray.intersectTriangle(...triangle,false,new T.Vector3()))return true;
    }
    return false;
  }
  for(const x of [-2.98,0,2.98])for(const h of [10.5,13,14.9])assert.equal(blocked(x,h),false);
  for(const [x,y] of [[0,9],[0,15.2],[-3.1,11],[3.1,11]])assert.ok(blocked(x,y));
  assert.equal(tunnelEnvelope(station(1,2),station(1,2),2,2,4,0,0),null);
});

function fit(rows){
  const P=[],levels=[],roads=[],owners=[],joins=new Map(),nodes=new Map();
  for(const {points,...rd} of rows){
    rd._start=owners.length;
    rd.anchors=[];
    for(const [x,z,h,d,key] of points){
      if(key){
        if(!nodes.has(key))nodes.set(key,[]);
        nodes.get(key).push(owners.length);
        rd.anchors.push(owners.length);
      }
      owners.push(roads.length);P.push(x,h,z,d);levels.push(0);
    }
    rd._end=owners.length-1;
    roads.push({w:4,rank:1,...rd});
  }
  for(const group of nodes.values())for(const k of group)joins.set(k,group);
  fitTunnelProfiles(P,levels,owners,roads,joins,(_,out)=>{
    out.length=0;
    for(let i=0;i<owners.length;i++)out.push(i);
  },4.85,1.3);
  return owners.map((_,k)=>P[4*k+1]);
}
const tube={structure:-1,mappedTunnel:true};
test('a mapped steep gallery retains the slope between the portals in either direction',()=>{
  for(const sign of [-1,1]){
    const points=[[0,0,20,0],[0,10,31,10],[0,20,20+sign*3.2,20]];
    const heights=fit([{...tube,incline:.16,points}]);
    assert.deepEqual(heights,[20,20+sign*1.6,20+sign*3.2]);
    const inferred=fit([{...tube,points}]);
    assert.ok(Math.abs(inferred[2]-inferred[0])<=1.501);
  }
});

test('unmeasured reversed fragments follow the two portals by accumulated length',()=>{
  const heights=fit([
    {...tube,points:[[0,0,10,0],[0,5,22,5],[0,10,14,10,1]]},
    {...tube,points:[[10,10,11,0],[5,10,9,5],[0,10,14,10,1]]}
  ]);
  assert.deepEqual(heights,[10,10.25,10.5,11,10.75,10.5]);
});
test('only independent crossings constrain heights, keeping surveyed levels and linked approaches continuous',()=>{
  const crossing=(h,structure=0)=>fit([
    {...tube,datum:true,points:[[0,0,10,0,1],[0,5,10,5],[0,10,10,10]]},
    {structure,points:[[-10,5,h,0],[10,5,h,20]]},
    {structure:0,points:[[0,0,10,0,1],[0,-50,10,50]]},
    {structure:0,points:[[6,0,9,0],[6,10,9,10]]}
  ]);
  assert.deepEqual(crossing(15),[10,10,10,15,15,10,10,9,9]);
  for(const structure of [0,1]){
    const h=crossing(13,structure);
    assert.equal(h[0],h[5]);
    assert.ok(13-h[1]>=4.85+1.3*structure-1e-6);
    assert.equal(h[6],10);
    assert.deepEqual(h.slice(3,5),[13,13]);
    assert.deepEqual(h.slice(7),[9,9]);
  }
});

test('parallel strips above a bore constrain its profile, connected approaches keep the portal',()=>{
  const p=fit([
    {...tube,datum:true,clearance:2.65,points:[[0,0,4,0,1],[0,20,4,20],[0,40,4,40]]},
    {structure:0,points:[[3,12,6,0],[3,28,6,16]]},
    {structure:0,points:[[0,0,4,0,1],[0,-20,4,20]]}
  ]);
  assert.deepEqual(p.slice(3),[6,6,4,4]);
  assert.ok(6-p[1]>=3.1-.0001);
  assert.equal(p[0],p[5]);
});

test('oblique hillside forks have one asphalt height on each shared edge',()=>{
  // Successive strips meet exactly in plan. Independent grade fits on
  // opposite sides of a cut used to open a vertical crack across the lane.
  for(const angle of [-.35,1.2,1.7]){
    const samples=[],ids=[],shared=[6,13];
    const arm=(heading,first,step,grade)=>{
      const dx=Math.cos(heading),dz=Math.sin(heading);
      for(let i=first;i<=6;i++){
        if(i<6)ids.push(samples.length);
        const d=i*step;
        samples.push({p:{x:164975+d*dx,y:54.13+grade*d,z:-22534+d*dz},r:{x:dz,z:-dx},w:6.8});
      }
    };
    arm(angle,-6,2,.17);
    arm(angle+.89,0,2.5,.20);
    const groups=new Map(shared.map(i=>[i,shared]));
    const {asphalt}=junctionSurface(ids,samples,groups,new Map(),T,1.1,.018);
    assert.ok(asphalt.length&&asphalt.every(Number.isFinite));
    const heights=new Map();
    for(let i=0;i<asphalt.length;i+=3){
      const key=asphalt[i]+','+asphalt[i+2];
      if(heights.has(key))assert.ok(Math.abs(heights.get(key)-asphalt[i+1])<.001,'step at '+key);
      heights.set(key,asphalt[i+1]);
    }
  }
});

test('a mapped ring has a separate island, an open bend never gets one',()=>{
  const samples=[],ids=[],groups=new Map();
  for(let i=0;i<24;i++){
    const a=2*Math.PI*i/24;
    const s=station(13*Math.cos(a),13*Math.sin(a));
    s.r={x:Math.cos(a),z:Math.sin(a)};s.w=4;s.roundabout=true;
    samples.push(s);ids.push(i);
  }
  samples.push(samples[0]);
  groups.set(0,[0,24]);groups.set(24,[0,24]);
  const surface=indices=>junctionSurface(indices,samples,groups,new Map(),T,1.1,.018);
  const completed=surface(ids);
  const steps=junctionSurfaceSteps(ids,samples,groups,new Map(),T,1.1,.018);
  let result=steps.next(),count=0;
  while(!result.done){count++;result=steps.next()}
  assert.ok(count>1);
  assert.deepEqual(result.value,completed);
  const {island,rimCount,asphalt,shoulder,center}=completed;
  assert.ok(island?.length);
  assert.ok(rimCount>0&&rimCount*3<island.length&&rimCount%3===0);
  const down=new T.Ray(new T.Vector3(-center.x,10,-center.z),new T.Vector3(0,-1,0));
  const hit=faces=>{
    for(let i=0;i<faces.length;i+=9){
      const f=[i,i+3,i+6].map(j=>new T.Vector3().fromArray(faces,j));
      const p=down.intersectTriangle(...f,false,new T.Vector3());
      if(p)return p.y;
    }
  };
  assert.ok(hit(island)>.08);
  assert.equal(hit(asphalt),undefined);assert.equal(hit(shoulder),undefined);
  assert.equal(surface(ids.slice(0,19)).island,null);
});

test('Helston Road underpass blends the ramp survey in absolute metres even at the survey edge',()=>{
  const read=file=>fs.readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
  const nation=read('js/world/road-network/061-japan.js');
  const start=nation.indexOf('function* trackSteps(');
  const sample=new Function('map',`
    const N={key:'nz'},hillProfiles=null,JAPAN_TRUNK_STEP=29;
    const applyNzRoadTags=()=>{},cityRoadLevel=()=>0,cityPavementLift=()=>0;
    const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
    ${nation.slice(start,nation.indexOf('const junctionBySample=',start))}
    return {positions,roads};
    }
    return trackSteps(map,null,()=>false).next().value;
  `);
  const survey=new Function(read('data/nz-portal-survey.js')+';return NZ_PORTAL_SURVEY;')();
  // Same way ID, different source units. A national fragment uses offsets
  // from terrain, while Wellington vertices already include the terrain.
  const city=[225754123,0,7.4,0,0,1,2,[168130,-29085,141.2,0,168107,-29069,141.77,0,
    168095,-29057,142.04,0,168088,-29047,142.21,0]];
  const regional=[...city.slice(0,7),[168088,-29047,2.21,0,168080,-29040,2.3,0]];
  const {positions:p,roads}=sample({roads:[city,regional],names:['Ramp'],physicsTerrain:()=>140,
    datumRows:new Set([city]),profileRows:new Set([city,regional]),measuredRoadProfiles:survey.profiles});
  for(const r of roads){
    assert.ok(r.datum&&r.fixedProfile);
    for(let i=r._start;i<=r._end;i++){
      assert.ok(p[4*i+1]>141&&p[4*i+1]<142.4);
      if(i>r._start)assert.ok(Math.abs(p[4*i+1]-p[4*i-3])<.04*(p[4*i+3]-p[4*i-1]));
    }
  }
  const edge=142.21+(142.16-142.21)*.3541;
  for(const i of [roads[0]._end,roads[1]._start])assert.ok(Math.abs(p[4*i+1]-edge)<.0001);
});
