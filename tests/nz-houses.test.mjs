import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {nzSurveyIndex,nzSurveyWindow} from '../src/js/world/streaming/nz-survey.mjs';
import {nzParcelSpace,nzHouseBeds,nzHouseDatum} from '../src/js/world/nz-parcels.mjs';
import {nzGroundMask} from '../src/js/presentation/three-renderer/nz-ground.mjs';
import {nzHouseBatch,nzHouseDetail,roofPlanes} from '../src/js/world/nz-houses.mjs';
import {nzBuildings} from '../src/js/world/nz-buildings.mjs';
import {nzRoadPaint} from '../src/js/world/road-network/nz-road-paint.mjs';
import {nzRailIndex,nzRailTile} from '../src/js/world/streaming/nz-rail.mjs';
import {junctionSurface} from '../src/js/world/road-network/junction-surface.mjs';

const read=name=>fs.readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
const home={x:159.8,z:-.5,id:'w1.0',ring:[-7,-5,-7,5,7,5,7,-5],axis:[1,0],
  ground:10,eave:3,ridge:5,shape:'gabled',levels:1,front:[0,1],setback:9};
const near='nz-survey-1024-1023',far='nz-survey-1030-1024',profile='nz-width-1024-1023';
function pack(block,overrides={}){
  return {block,format:'NZRS1',houses:[home],...overrides};
}

test('one home across cells, two base pack geometries and no registration of invalid heights',()=>{
  const generic=[88,20,9,14],other=pack(far,{other:[generic],houses:[home,{...home,id:'bad',ridge:1}]});
  const index=nzSurveyIndex([pack(near,{credits:[['Urban 2025','Council'],['Urban 2025','Council']]}),other]);
  assert.deepEqual(index.credits,[['Urban 2025','Council']]);
  assert.equal(index.size,1);
  assert.equal(index.tiles(0,-1)[0],home);
  assert.equal(index.tiles(1,-1).length,0);
  assert.equal(index.match(160,0,8.6),home);
  assert.equal(index.match(159.8,-.5,8.5),home);
  assert.equal(index.match(88,20,8),false);
  assert.equal(index.match(150,5,8),null);
  assert.ok(index.lots(162,1).some(l=>l.home===home));
  assert.equal(nzSurveyWindow({'nz-trunk':true},()=>assert.fail()),null);
});

test('an adjacent core can refine an existing wing but cannot duplicate or demote a home',()=>{
  const row=[home.x,home.z,10,14,home.ring,false,home.id];
  const extra=[174,0,9,14,[-4,-6,-4,6,4,6,4,0,1,0,1,-6],true,'w2.0'];
  const base=pack(near,{other:[extra]});
  const ref=pack(far,{houses:[],other:[row,[...extra.slice(0,5),false,'w2.0']]});
  for(const packs of [[base,ref],[ref,base]]){
    const idx=nzSurveyIndex(packs);
    assert.equal(idx.lookup(160,0,8.6).home,home);
    assert.equal(idx.lots(160,0).length,2);
    const q=idx.lookup(174,0,8.4);
    assert.equal(q.preserve,true);
    assert.equal(q.home,false);
    assert.deepEqual(q.ring,extra[4]);
    assert.deepEqual(idx.tiles(1,0),[]);
  }
});

test('a shared driveway retains both frontages and has a single paving owner',()=>{
  const source=read('js/world/road-network/061-city');
  const triangle=new Function(source.slice(source.indexOf('function cityEdgeSeparates'),
    source.indexOf('function cityStripHitsBox'))+';return cityTriangleHitsBox;')();
  const space=nzParcelSpace(triangle,()=>4);
  const a={...home,x:150,z:0,drive:[7,5,10,10,10,29]};
  const b={...home,x:170,z:0,id:'w2.0',drive:[-7,5,-10,10,-10,29]};
  for(const homes of [[a,b],[b,a]]){
    const idx=nzSurveyIndex([pack(near,{houses:homes})]);
    const check=(owner,pave=true)=>space.obstacle(idx,owner,160,23,{x:0,y:1},.4,1.22,pave);
    assert.equal(check(a),null);
    assert.equal(check(b),'driveway');
    assert.equal(check(a,false),'driveway');
    assert.equal(check(b,false),'driveway');
  }
});

test('a measured U-shaped hip reaches the ridge without roofing over the inner court',()=>{
  const ring=[-8,-7,-8,7,-4,7,-4,-3,4,-3,4,7,8,7,8,-7];
  const points=[];
  for(let i=0;i<ring.length;i+=2)points.push(new T.Vector2(ring[i],ring[i+1]));
  const batch=nzHouseBatch(T,0,-160,()=>.5);
  const survey={...home,ring,shape:'hipped',ridge:5.1};
  assert.ok(batch.add({x:home.x,z:home.z,points,area:144,h:5,y:10,bottom:9,
    road:null,room:()=>false,ground:()=>10,clear:()=>false,survey}));
  const g=batch.geometry(),p=g.attributes.position,r=g.userData.houses[0];
  let area=0,peak=0;
  for(let j=0;j<g.index.count;j+=3){
    const [a,b,c]=g.index.array.slice(j,j+3);
    if(a<r.roofStart)continue;
    const dx=i=>p.getX(i)-p.getX(a),dz=i=>p.getZ(i)-p.getZ(a);
    area+=Math.abs(dx(b)*dz(c)-dz(b)*dx(c))*.5;
    peak=Math.max(peak,p.getY(a),p.getY(b),p.getY(c));
    const x=(p.getX(a)+p.getX(b)+p.getX(c))/3-home.x;
    const z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3-160-home.z;
    assert.ok(Math.abs(x)>=3.9999||z<=-2.9999);
  }
  assert.ok(Math.abs(peak-15.1)<.0001);
  assert.ok(Math.abs(area-144)<.0001);
});

test('perimeter elevations use the same datum and taper to the protected road on both tiles',()=>{
  const slope={...home,site:[-2,-2,1,1],relief:3};
  const idx=nzSurveyIndex([pack(near,{houses:[slope]})]);
  const tile=()=>nzHouseBeds(idx,()=>10.3,()=>false);
  const a=tile(),b=tile();
  for(let z=-7;z<=6;z+=.1){
    assert.equal(a(160,z,9),b(160,z,9));
    assert.equal(a(160,z,8,.99),8);
  }
  assert.ok(Math.abs(a(home.x-7,0,6)-7.91)<1e-6);
  assert.ok(Math.abs(b(home.x+7,0,12)-10.045)<1e-6);
  assert.equal(a(home.x-11,0,14),14);
});

function block(x,z,width,depth,top,tilt=0){
  const wall=new T.Color(0x888888),w=width/2,d=depth/2;
  return {x,z,top,y:0,bottom:0,wall,tint:wall,seed:.5,
    points:[[-w,-d-tilt],[-w,d],[w,d],[w,-d+tilt]].map(([u,v])=>new T.Vector2(u,v))};
}

// Inspect the triangles that will actually be uploaded, including all
// geometry replaced in an already visible, neighbouring tile.
function buildingAreas(meshes){
  let roof=0,wall=0,front=0;
  for(const g of meshes){
    const p=g.attributes.position,attr=g.attributes.facade;
    assert.equal(attr.array.byteLength,4*p.count);
    if(p.count)assert.equal(attr.getX(0),32768);
    assert.ok(p.array.every(Number.isFinite));
    for(let j=0;j<g.index.count;j+=3){
      const [a,b,c]=Array.from(g.index.array.slice(j,j+3),i=>new T.Vector3().fromBufferAttribute(p,i));
      const triangle=new T.Triangle(a,b,c);
      if(attr.getY(g.index.array[j])===0)roof+=triangle.getArea();
      else{
        wall+=triangle.getArea();
        if(Math.max(a.z,b.z,c.z)<.1&&Math.max(a.x,b.x,c.x)-Math.min(a.x,b.x,c.x)>.00001)front+=triangle.getArea();
      }
    }
  }
  return {roof,wall,front};
}

test('a quantised podium and tower show one facade across tiles in either loading order',()=>{
  for(const order of [[0,1],[1,0]]){
    const world=nzBuildings(T),meshes=[],detach=[];
    const rows=[block(157,9,22,18,9),block(162,6,10,12,27,.035)];
    for(const k of order)detach[k]=world.attach(k*160,0,[rows[k]],g=>meshes[k]=g);
    const {front,roof}=buildingAreas(meshes);
    // 22×9 podium, 10×18 exposed upper wall, no second window grid.
    assert.ok(Math.abs(front-378)<.02,'doubled facade '+front);
    assert.ok(Math.abs(roof-(396+.0875))<.001,'wrong roof union '+roof);
    detach[1]();
    assert.deepEqual(buildingAreas([meshes[0]]),{wall:720,roof:396,front:198});
    detach[0]();
  }
});

test('equal footprints and party walls have one external shell, including after unloading',()=>{
  const world=nzBuildings(T),g=[];
  const add=(i,x)=>world.attach(160*i,0,[block(x,5,10,10,9)],mesh=>g[i]=mesh);
  const left=add(0,155),right=add(1,165);
  assert.deepEqual(buildingAreas(g),{roof:200,wall:540,front:180});
  left();
  assert.deepEqual(buildingAreas([g[1]]),{roof:100,wall:360,front:90});
  const copy=add(0,165);
  assert.deepEqual(buildingAreas(g),{roof:100,wall:360,front:90});
  copy();
  assert.deepEqual(buildingAreas([g[1]]),{roof:100,wall:360,front:90});
  right();
});

test('teleports supersede old survey reads, reuse loaded blocks and drop remote references',async()=>{
  let finish;
  const old=new Promise(resolve=>{finish=resolve});
  const reads=[];
  const window=nzSurveyWindow({[near]:1,[far]:1,[profile]:1},async k=>{
    reads.push(k);
    if(k===near)return old;
    if(k===profile)return pack(k,{widths:{16:[[4,0,5.4]]}});
    return pack(k,{houses:[{...home,id:'w3.0',x:9728,z:100}]});
  });
  const stale=window.load(150,0);
  await window.load(9700,0);
  finish(pack(near));
  await stale;
  assert.equal(window.index.tiles(60,0)[0].id,'w3.0');
  assert.equal(window.moved(9550,0),false);
  await window.load(9900,0);
  assert.deepEqual(reads,[near,far]);
  await window.load(150,0,()=>false);
  assert.equal(window.index.tiles(60,0).length,1);
  assert.deepEqual((await window.widths(0,0)).get(16),[[4,0,5.4]]);
  await window.load(60000,60000);
  assert.equal(window.index,null);
});

test('roof envelope and entrance clearance apply to gable, hip, flat and shed models',()=>{
  const points=[];
  for(let i=0;i<home.ring.length;i+=2)points.push(new T.Vector2(home.ring[i],home.ring[i+1]));
  for(const shape of ['gabled','hipped','skillion','flat']){
    const survey={...home,shape,ridge:shape==='flat'?3:5,wall:'weatherboard',joinery:'sash',porch:'verandah'};
    const args={x:home.x,z:home.z,points,area:140,h:5,y:10,bottom:8,road:{x:0,y:1},
      sample:()=>assert.fail(),room:()=>false,ground:()=>10.13,clear:()=>false,survey};
    const batch=nzHouseBatch(T,0,-160,()=>.5);
    assert.equal(batch.add(args),true);
    const mesh=batch.geometry(),record=mesh.userData.houses[0];
    mesh.computeBoundingBox();
    const box=mesh.boundingBox;
    assert.ok(Math.abs(box.max.y-10-survey.ridge)<.0001);
    assert.ok(Math.abs(box.min.y-8)<.0001);
    assert.ok(box.max.x<=home.x+7.001&&box.max.z<=home.z+165.001);
    assert.ok(record.entry&&record.front.y>.99);
    assert.equal(record.steps,false);
    assert.ok(mesh.attributes.position.array.every(Number.isFinite));
    assert.equal(mesh.attributes.house.count,mesh.attributes.position.count);
    assert.ok(batch.add({...args,survey:null,h:15})===false);
    assert.equal(batch.add({...args,survey:null,h:4.5,land:11}),false);
    assert.equal(batch.add({...args,survey:null,h:4.5,land:1,sample:()=>null}),true);
  }
});

test('distance switches retain the measured walls, roof and sealed fascia in one draw range',()=>{
  const batch=nzHouseBatch(T,0,-160,()=>.5);
  const points=[];
  for(let i=0;i<home.ring.length;i+=2)points.push(new T.Vector2(home.ring[i],home.ring[i+1]));
  const args={x:home.x,z:home.z,points,area:140,h:5,y:10,bottom:8,road:{x:0,y:1},
    room:()=>true,ground:()=>9.6,clear:()=>true,survey:{...home,wall:'weatherboard',porch:'verandah'}};
  assert.ok(batch.add(args));
  const g=batch.geometry(),mesh=new T.Mesh(g),p=g.attributes.position;
  assert.ok(g.attributes.house.array instanceof Int16Array);
  assert.ok(g.attributes.plinth.array instanceof Int16Array);
  assert.ok(g.userData.houses[0].steps);
  mesh.position.set(0,0,-160);
  nzHouseDetail(mesh,160);
  const {nearCount,farStart}=g.userData;
  const near={start:0,count:nearCount},far={start:farStart,count:g.index.count-farStart};
  assert.ok(far.count<near.count);
  const cam=x=>({position:{x:160+x,z:-40}});
  mesh.onBeforeRender(null,null,cam(190));
  assert.deepEqual(g.drawRange,near);
  mesh.onBeforeShadow(null,mesh,cam(210));
  assert.deepEqual(g.drawRange,far);
  mesh.onBeforeRender(null,null,cam(190));
  assert.deepEqual(g.drawRange,far);
  const visible=g.index.array.subarray(farStart);
  const heights=Array.from(visible,i=>p.getY(i));
  assert.equal(Math.max(...heights),15);
  assert.equal(Math.min(...heights),8);
  assert.ok(visible.every(i=>Math.abs(p.getX(i)-home.x)<7.001&&Math.abs(p.getZ(i)-159.5)<5.001));
  // Every wall is capped. Each gable splits into two sloping panels.
  const caps=visible.subarray(nearCount-farStart);
  assert.equal(caps.length,6*6);
  for(let i=0;i<caps.length;i+=6){
    for(const [a,b] of [[caps[i],caps[i+5]],[caps[i+1],caps[i+2]]]){
      assert.equal(p.getX(a),p.getX(b));
      assert.equal(p.getZ(a),p.getZ(b));
      assert.ok(Math.abs(p.getY(b)-p.getY(a)-.16)<.00001);
    }
  }
  mesh.onBeforeRender(null,null,cam(165));
  assert.deepEqual(g.drawRange,near);
  mesh.onBeforeRender(null,null,cam(500));
  assert.deepEqual(g.drawRange,far);
  mesh.onBeforeRender(null,null,{...cam(500),isOrthographicCamera:true});
  assert.deepEqual(g.drawRange,near);
});

test('house platform follows the terrain datum but never cuts a path or a landmark',()=>{
  const index=nzSurveyIndex([pack(near,{walks:[[.8,154,1,162,1]]})]);
  assert.equal(nzHouseDatum(home,()=>10.23),10);
  assert.equal(nzHouseDatum(home,()=>32),32);
  assert.equal(nzHouseDatum({...home,ground:null},()=>32),32);
  const bed=nzHouseBeds(index,()=>10.2,()=>false);
  assert.equal(bed(158,1,12),12);
  assert.equal(bed(158,-1,12),10.045);
  assert.equal(bed(158,-1,7),7);
  assert.equal(nzHouseBeds(index,()=>10.2,()=>true)(158,-1,12),12);
});

test('final curved junction, shoulder, path and neighbouring lot constrain optional props',()=>{
  const source=read('js/world/road-network/061-city');
  const triangle=new Function(source.slice(source.indexOf('function cityEdgeSeparates'),
    source.indexOf('function cityStripHitsBox'))+';return cityTriangleHitsBox;')();
  const space=nzParcelSpace(triangle,()=>4.5);
  const index=nzSurveyIndex([pack(near,{walks:[[.75,155,9,162,9]]})]);
  const patch={center:{x:150,z:12},asphalt:[0,0,0,10,0,0,10,0,5],shoulder:[0,0,0,10,0,-1,10,0,0]};
  space.road({patch},{});
  space.road({patch},{});
  const blocked=(x,z,owner=home)=>space.obstacle(index,owner,x,z,{x:1,y:0},.5,.4);
  assert.equal(blocked(159,13),'road');
  assert.equal(blocked(159,11.2),'road');
  assert.equal(blocked(159,9.25),'walk');
  assert.equal(blocked(159,6),null);
  assert.equal(blocked(159,1,{}),'building');
  const check=(walks=[])=>space.footprint(nzSurveyIndex([pack(near,{walks})]),home);
  assert.equal(check([[.75,152.24,5.06,152.24,8]]),null); // rounded path end
  assert.equal(check([[.75,152.8,5.24,152.8,8]]),'walk');
  assert.equal(check([[.75,159,-8,159,9]]),'walk');
  assert.equal(check([[.75,159,-3,159,1]]),'walk');
  space.road({patch:{center:{x:160,z:4.52},asphalt:[-3,0,0,3,0,0,0,0,1],shoulder:[]}},{});
  assert.equal(check(),null); // a 2 cm gap is not an intersection
  space.road({patch:{center:{x:160,z:0},asphalt:[-1,0,0,1,0,0,0,0,1],shoulder:[]}},{});
  assert.equal(check(),'road');
});

test('the material mask joins neighbouring cores and respects the south-facing Z axis',()=>{
  const make=(i,n)=>{
    const data=Buffer.alloc(6400);
    data[Math.floor(i/4)]=n<<(2*(i%4));
    return [0,0,data.toString('base64')];
  };
  const idx=nzSurveyIndex([pack(near,{cover:[make(0,1),make(159*160+159,2)],walks:[[.8,20,13,30,13]]})]);
  const {data,pixels}=nzGroundMask(idx,0,0);
  assert.equal(pixels,160);
  assert.equal(data[0],255);
  assert.equal(data.at(-3),255);
  assert.ok(data[(160*13+25)*4+2]>150);
  assert.equal(nzGroundMask(idx,5,5),null);
});

test('paint clips to the actual banked pavement and never crosses a parallel way at another level',()=>{
  const index=nzSurveyIndex([pack(near,{paint:[[35,91,20,0,-10,2,20,2]],clear:[[44,10,30,90,30]]})]);
  const paint=nzRoadPaint(index),face=[0,7,0,0,7.5,10,10,8,0];
  assert.equal(index.surveyed(44,39,30),true);
  assert.equal(index.surveyed(44,40,36),false);
  paint.face(face,0,1,2,80);
  assert.equal(paint.pos.length,0);
  paint.face(face,0,1,2,new Set([35]),true);
  assert.ok(paint.junctionFaces>=1);
  for(let i=0;i<paint.pos.length;i+=3){
    const [x,y,z]=paint.pos.slice(i,i+3);
    assert.ok(x>=0&&z>=0&&x+z<=10.000001&&Math.abs(z-2)<.10001);
    assert.ok(Math.abs(y-(7+x*.1+z*.05+.006))<1e-6);
  }
});

test('railway bridge has a continuous approach, one owner and clearance above the final road',()=>{
  const idx=nzRailIndex({format:'NZRL1',lines:[[41,1,1067,0,148,9,172,9],[50,-1,1067,0,15,15,25,15]]},160);
  const env={terrain:()=>40,crossing:x=>Math.abs(x-160)<3?42:-Infinity,elevation:()=>[43,43.1,95]};
  for(const i of [0,1]){
    const data=nzRailTile(idx,{ix:i,iz:0,x0:i*160,z0:0},env);
    assert.ok(data.pos.every(Number.isFinite));
    assert.equal(data.profiles.length,1);
    const [[id,[start,end,measured]]]=data.profiles;
    assert.equal(id,41);
    assert.ok(measured&&start>47&&end>47);
    assert.ok(Math.abs(end-start-.1)<1e-7);
  }
  assert.equal(nzRailTile(idx,{ix:2,iz:0,x0:320,z0:0},env),null);
});

test('a sloping T junction cannot pull up the main road or overlap shoulders with asphalt',()=>{
  const samples=[];
  const shared=[3,7],groups=new Map(shared.map(i=>[i,shared]));
  const plane={x:0,y:12,z:0,gx:0,gz:0,priority:{tx:1,tz:0,half:5,side:1,span:9}};
  for(const x of [-16,-11,-6,0,6,11,16]){
    samples.push({p:{x,y:12,z:0},r:{x:0,z:-1},w:10,grade:{plane,weight:1}});
  }
  for(const z of [0,3,6,10,15]){
    samples.push({p:{x:0,y:12+z*.155,z},r:{x:1,z:0},w:4,grade:{plane,weight:1}});
  }
  const patch=junctionSurface([0,1,2,3,4,5,7,8,9,10],samples,groups,new Map(),T,1.1,.018);
  assert.ok(patch.asphalt.length&&patch.shoulder.length);
  const values=patch.asphalt;
  for(let i=0;i<values.length;i+=3){
    if(Math.abs(patch.center.x+values[i])<6&&Math.abs(values[i+2])<=4.9)
      assert.ok(Math.abs(values[i+1])<.045);
  }
  const tri=read('js/world/terrain/130-ground');
  const h=new Function(tri.slice(tri.indexOf('function triH('),tri.indexOf('function roadTri('))+';return triH;')();
  const v=patch.shoulder;
  for(let i=0;i<v.length;i+=9){
    const x=(v[i]+v[i+3]+v[i+6])/3,z=(v[i+2]+v[i+5]+v[i+8])/3;
    for(let k=0;k<values.length;k+=9)assert.equal(h(x,z,...values.slice(k,k+9)),-Infinity);
  }
});


test('gambrel roof planes form a steeper eave slope and shallower ridge slope',()=>{
  const edges=[[[-5,-4],[5,-4]],[[5,-4],[5,4]],[[5,4],[-5,4]],[[-5,4],[-5,-4]]].map(([a,b])=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),along={x:dx/len,y:dy/len};
    return {p:{x:a[0],y:a[1]},q:{x:b[0],y:b[1]},length:len,along,out:{x:-along.y,y:along.x}};
  });
  const {planes,pitch,width}=roofPlanes(edges,false,{shape:'gambrel'});
  assert.equal(planes.length,4);
  assert.ok(Math.abs(width-8)<1e-6);
  const rise=s=>pitch*Math.min(...planes.map(pl=>pl.dist({x:pl.n.x*s,y:pl.n.y*s})));
  // Sample along the cross-slope normal from one eave to the opposite eave.
  const n=planes[0].n,half=width/2;
  const hAt=d=>{const p={x:-n.x*half+n.x*d,y:-n.y*half+n.y*d};return pitch*Math.min(...planes.map(pl=>pl.dist(p)))};
  assert.ok(Math.abs(hAt(.05))<.06,'eave near zero rise');
  assert.ok(hAt(half/2)>hAt(.25),'rises toward ridge');
  const lowerSlope=(hAt(1.2)-hAt(.2))/1.0,upperSlope=(hAt(half)-hAt(half-1.0))/1.0;
  assert.ok(lowerSlope>upperSlope*1.8,`gambrel bend ${lowerSlope} vs ${upperSlope}`);
  assert.ok(Number.isFinite(rise(0)));
});

test('diverse house components and joinery respect measured envelopes and far LOD bounds',()=>{
  const kinds=new Set(),styles=new Set();
  let surveyedBuilt=0,bboxChecks=0,dormerHouses=0,bayWindowHouses=0;
  const shapes=['gabled','hipped','gabled','hipped'];
  for(let i=0;i<140;i++){
    const w=9+(i%5)*1.7,d=8+((i*3)%5)*1.2,hShape=shapes[i%shapes.length];
    const x=(i%14)*34,z=Math.floor(i/14)*34,eaveH=2.7+(i%3)*1.3,rise=hShape==='flat'?0:1.8+(i%4)*.35;
    const ring=[[-w/2,-d/2],[-w/2,d/2],[w/2,d/2],[w/2,-d/2]].map(([px,py])=>new T.Vector2(px,py));
    const flat=i%19===0,surveyRise=flat?0:rise,surveyShape=flat?'flat':hShape;
    const survey={...home,id:`div-${i}`,x,z,eave:eaveH,ridge:eaveH+surveyRise,shape:surveyShape,levels:1,
      wall:i%2?'weatherboard':'brick',roof:i%3?'corrugated_metal':'tiles',joinery:['casement','sash','picture','aluminium'][i%4],
      porch:'canopy',axis:[1,0],setback:10,drive:i%2?[0,2,0,18]:null};
    const batch=nzHouseBatch(T,0,0,(a,b,s)=>{
      let h=Math.imul(a,374761393)^Math.imul(b,668265263)^Math.imul(s,1442695041);
      h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;
    });
    const ground=()=>10.1;
    const ok=batch.add({x,z,points:ring,area:w*d,h:eaveH+rise,y:10,bottom:9.2,road:{x:0,y:1},
      sample:()=>null,room:()=>true,ground,clear:()=>true,survey});
    assert.ok(ok);
    surveyedBuilt++;
    const g=batch.geometry();
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.equal(g.attributes.house.count,g.attributes.position.count);
    const hAttr=g.attributes.house,idx=g.index.array,posAttr=g.attributes.position;
    let dormerGlass=0,bayGlass=0;
    const wallEaveY=10+eaveH-.16;
    for(let k=0;k<g.attributes.position.count;k++){
      const kind=hAttr.getX(k);
      if(kind>=1)kinds.add(kind);
      if(kind===14){
        if(posAttr.getY(k)>wallEaveY) dormerGlass++; else bayGlass++;
      }
      if(kind===3||kind===4||kind===5){
        assert.ok(hAttr.getY(k)>1024,`wall vertex ${k} has invalid bay width ${hAttr.getY(k)}`);
        styles.add(Math.floor((hAttr.getW(k)+.5)/2048));
      }
    }
    if(dormerGlass>=4)dormerHouses++;
    if(bayGlass>=8)bayWindowHouses++;
    for(let j=0;j<idx.length;j++)assert.ok(idx[j]>=0&&idx[j]<g.attributes.position.count);
    g.computeBoundingBox();
    const bb=g.boundingBox,cx=x,cz=z,ridgeTop=10+eaveH+surveyRise;
    assert.ok(bb.max.y<=ridgeTop+.0001,`house ${i} exceeds roof envelope: ${bb.max.y} vs ${ridgeTop}`);
    assert.ok(bb.min.y>=9.2-1e-4,`house ${i} below base datum: ${bb.min.y}`);
    // With ground room permitted, porches/bay windows may project; the far LOD shell never does.
    const tight=new nzHouseBatch(T,0,0,()=>.37);
    const ring2=ring.map(p=>new T.Vector2(p.x,p.y));
    assert.ok(tight.add({x,z,points:ring2,area:w*d,h:eaveH+rise,y:10,bottom:9.2,road:{x:0,y:1},
      sample:()=>null,room:()=>false,ground,clear:()=>false,survey}));
    const g2=tight.geometry();g2.computeBoundingBox();
    const b2=g2.boundingBox;
    assert.ok(b2.max.x<=cx+w/2+.001&&b2.min.x>=cx-w/2-.001&&b2.max.z<=cz+d/2+.001&&b2.min.z>=cz-d/2-.001,`house ${i} outside footprint bounds`);
    assert.ok(b2.max.y<=ridgeTop+.0001);
    // Far LOD draw range keeps only shell and caps.
    const farStart=g.userData.farStart,p=g.attributes.position;
    let farMaxY=-Infinity;
    for(let j=farStart;j<g.index.count;j++){
      const vi=g.index.getX(j);
      farMaxY=Math.max(farMaxY,p.getY(vi));
      assert.ok(p.getX(vi)>=cx-w/2-.001&&p.getX(vi)<=cx+w/2+.001&&p.getZ(vi)>=cz-d/2-.001&&p.getZ(vi)<=cz+d/2+.001);
    }
    assert.ok(Math.abs(farMaxY-ridgeTop)<.001,`far LOD ridge ${farMaxY}`);
    bboxChecks++;

    // Non-survey fallback houses exercise extra roof profiles too.
    const bFree=nzHouseBatch(T,0,0,()=>((i*7919)%997+1)/1000);
    bFree.add({x:x+4,z:z+2,points:ring,area:w*d,h:4.8,y:10,bottom:9.6,road:{x:0,y:1},
      sample:()=>null,room:()=>false,ground,clear:()=>false,survey:null,land:13});
  }
  assert.equal(surveyedBuilt,140);
  assert.equal(bboxChecks,140);
  assert.ok(dormerHouses>=8,`expected shed dormers in sample, got ${dormerHouses}`);
  assert.ok(bayWindowHouses>=8,`expected bay windows in sample, got ${bayWindowHouses}`);
  for(const kind of [9,10,11,12,14])assert.ok(kinds.has(kind),`missing surface kind ${kind}; have ${[...kinds].sort((a,b)=>a-b)}`);
  for(const style of [0,1,2,3,4,5,6])assert.ok(styles.has(style),`missing joinery style ${style}; have ${[...styles]}`);
});
