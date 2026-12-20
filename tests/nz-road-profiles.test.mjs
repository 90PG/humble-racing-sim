import test from 'node:test';
import assert from 'node:assert/strict';
import {planCells,observeCell,reassemble,sampleKey,checkpoint,restore,cellRevision} from '../tools/nz-road-samples.mjs';
import {fitWay,encodeProfileTile,overview} from '../tools/nz-road-profiles.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import proj4 from 'proj4';
import {blockAt,gridPoint,demRevision} from '../src/js/world/terrain/nz-dem-grid.mjs';
import {decodeProfileTile,profileWindow,applyRoadProfiles,applyStitchedProfile} from '../src/js/world/road-network/nz-profile-tiles.mjs';
import {profileHeight} from '../src/js/world/road-network/nz-hill-profiles.mjs';

const stats=()=>({native:0,overview:0});
const road=(id,p,rank=5)=>[id,0,6.4,0,rank,0,2,p];
const example=road(4500000123,[-30,-10,0,1,120,0,0,2,205,60,0,0,410,62,0,3]);

test('overview fallback interpolates across two compressed source blocks',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'profile-overview-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const e=1732000+512*8,n=5442000-20*8;
  const [x,y]=proj4('+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +units=m',
    '+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m',[e,n]);
  const index={};
  for(const direction of [-1,1]){
    const b=blockAt(...gridPoint(e+direction,n));
    const sheet=index[b.sheet]??={etags:['new','contour'],tiles:{}};
    sheet.tiles[b.index]=true;
    const file=path.join(dir,b.key+'.gz');
    fs.writeFileSync(file,gzipSync(new Int16Array(512*512).fill(-9900+direction*10)));
    fs.writeFileSync(file+'.rev',demRevision(b.index,sheet));
  }
  assert.ok(Math.abs(overview(index,dir)(x,-y)-10)<.0001);
});

test('only intersecting DEM sources invalidate an observation cell',()=>{
  const {cells:[cell]}=planCells([example]);
  const index={},keys=new Set();
  const proxy=new Proxy(index,{get(o,k){keys.add(k);return o[k]}});
  const a=cellRevision(cell,proxy);
  index.faraway={etags:['other']};
  assert.equal(a,cellRevision(cell,index));
  index[[...keys][0]]={etags:['new']};
  assert.notEqual(a,cellRevision(cell,index));
});

test('a stalled optional layer cannot block driving',async()=>{
  const get=profileWindow([{b:[0,0,1,1],url:'slow'}],()=>new Promise(()=>{}),Date.now,10);
  assert.equal((await get(0,0,10)).size,0);
});

test('different cell sizes and reverse completion order produce the same pavement',async()=>{
  async function survey(size){
    const {ways:[way],cells}=planCells([example],size);
    const source=async windows=>(e,n)=>{
      assert.ok(windows.some(([x,y,r])=>Math.hypot(e-x,n-y)<=r+.001));
      return 120+(e-1580000)*.02+(n-5400000)*.01;
    };
    for(const cell of cells.reverse()){
      const key=sampleKey(cell,'r1');
      const result=await observeCell(cell,source);
      const gz=checkpoint(key,result);
      assert.throws(()=>restore(gz,sampleKey(cell,'r2'),cell.count));
      assert.throws(()=>restore(gz.subarray(0,-3),key,cell.count));
      reassemble(cell,restore(gz,key,cell.count));
    }
    assert.equal(cells.reduce((n,c)=>n+c.count,0),way.n+1);
    return fitWay(way,()=>assert.fail('unexpected fallback'),stats());
  }
  const a=await survey(75),b=await survey(3072);
  assert.ok(a?.length>100);
  assert.deepEqual(a,b);
});

test('missing DEM uses the overview only for long gaps and never manufactures a zero-height road',()=>{
  const {ways:[w]}=planCells([road(15,[0,0,0,1,180,0,0,2])]);
  w.samples=new Float64Array(181).fill(45);
  w.samples.fill(NaN,40,48);
  const p=fitWay(w,()=>assert.fail('tiny gap'),stats());
  assert.ok(p.slice(6).every(h=>h===45000));
  w.samples.fill(NaN);
  assert.equal(fitWay(w,()=>undefined,stats()),undefined);
  const count=stats(),r=fitWay(w,(x,z)=>50+x*.02,count);
  assert.equal(count.native,0);assert.equal(count.overview,181);
  assert.equal(r.at(-1),53600);
});

test('profile files preserve negative heights, long ids and second differences',()=>{
  const p=new Int32Array([-800,2,-788,2,0,1200,-520,-380,190,500]);
  const a=encodeProfileTile([[4500000123,p],[15,p]]);
  assert.deepEqual(decodeProfileTile(a).get(4500000123),p);
  assert.throws(()=>decodeProfileTile(a.subarray(0,-1)));
  assert.throws(()=>decodeProfileTile(Buffer.concat([a,Buffer.from([0])])));
  assert.equal(profileHeight(p,1),.5);
});

test('a late tile cannot replace a teleport destination and failed loads can recover',async()=>{
  let resolveA,now=0,loads=0;
  const bytes=id=>encodeProfileTile([[id,[0,0,4,0,0,400,3000,3250]]]);
  const load=profileWindow([{b:[0,0,4,10],url:'a'},{b:[100,0,110,1],url:'b'}],async url=>{
    loads++;
    if(url==='a')return new Promise(resolve=>{resolveA=resolve});
    if(!now)throw Error('offline');
    return bytes(2);
  },()=>now);
  const delayed=load(0,0,10);
  const first=await load(100,0,10);
  assert.equal(first.size,0);
  now=40000;
  assert.ok((await load(100,0,10)).has(2));
  resolveA(bytes(1));assert.ok((await delayed).has(1));
  assert.ok((await load(105,0,10)).has(2));
  assert.equal(loads,3);
});

test('a reversed local road meets the main road at the node without dragging a crossing bridge',()=>{
  const roads=[
    {id:4,rank:1,_start:0,_end:2,anchors:[1]},
    {id:5,rank:6,_start:3,_end:5,anchors:[3]},
    {id:6,rank:1,_start:6,_end:7,anchors:[],structure:1},
    {id:7,rank:3,_start:8,_end:9,anchors:[],datum:true}
  ].map(r=>({structure:0,...r}));
  const owner=[0,0,0,1,1,1,2,2,3,3],levels=new Int16Array(owner.length);
  const P=Float32Array.of(0,2,0,0, 4,2,0,4, 8,2,0,8,
    4,5,0,0, 4,5,4,4, 4,5,8,8, 4,18,-4,0, 4,18,4,8, 0,5,0,0, 8,5,0,8);
  const profiles=new Map([[4,[0,0,8,0,0,800,9000,9100,9200]],
    [5,[4,8,4,0,0,800,9250,9200,9150]],[6,[4,-4,4,4,1,800,0,0,0]],[7,[0,0,8,0,0,800,0,0,0]]]);
  const group=[1,3],joins=new Map(group.map(i=>[i,group]));
  for(const _ of applyRoadProfiles(profiles,P,levels,owner,roads,joins)){}
  assert.equal(P[5],P[13]);assert.ok(Math.abs(P[5]-9.1)<1e-5);
  assert.ok(P[21]>P[17]&&P[17]>P[13]);
  assert.equal(P[25],18);assert.equal(P[33],5);
});

test('a reversed stitched way only replaces national ground and pins corrections at each city cut',()=>{
  const road={id:1,rank:4,datum:true,fixedProfile:true,structure:0,_start:0,_end:12,anchors:[0,2,4,5,6,8,10,12]};
  const P=Float32Array.from(Array.from({length:13},(_,i)=>[4*i,60+i,0,4*i]).flat().concat([48,19,0,0,52,19,0,4]));
  const cuts=new Map([[2,-1],[4,1],[6,-1],[8,0],[10,1]]);
  const p=[48,0,0,0,0,4800,18000,12000];
  const initial=P.slice();
  applyStitchedProfile([49,0,...p.slice(2)],road,P,cuts);
  assert.deepEqual(P,initial,'unmatched endpoint');
  applyStitchedProfile(p,road,P,cuts);
  assert.deepEqual([...road.profileAnchors],[0,5,12]);
  const heights=()=>Array.from({length:13},(_,i)=>P[i*4+1]);
  assert.deepEqual(heights(),[12,12.5,62,63,64,14.5,66,67,68,69,70,17.5,18]);
  const fixed={id:2,rank:2,datum:true,structure:0,_start:13,_end:14,anchors:[13]};
  const owner=[...Array(13).fill(0),1,1],group=[12,13];
  for(const _ of applyRoadProfiles(new Map([[1,p]]),P,new Int16Array(15),owner,[road,fixed],
      new Map(group.map(k=>[k,group])))){}
  assert.equal(P[49],19);
  assert.ok(P[45]>17.5&&P[45]<18.5);
  assert.deepEqual(heights().slice(0,11),[12,12.5,62,63,64,14.5,66,67,68,69,70]);
});

test('a coarse bridge approach follows its measured banks and preserves a fixed deck',()=>{
  for(const [fixedProfile,span] of [[false,16],[false,279],[true,16]]){
    const profiles=new Map([[1,[0,0,8,0,0,800,9200,9000,8800]],[3,[8+span,0,16+span,0,0,800,8700,8600,8500]]]);
    const roads=[
      {id:1,_start:0,_end:1,anchors:[1]},
      {id:2,_start:2,_end:4,anchors:[2,4],structure:1,gRef:42,fixedProfile},
      {id:3,_start:5,_end:6,anchors:[5]}
    ].map(r=>({rank:5,structure:0,...r}));
    const P=Float32Array.of(0,42,0,0, 8,44,0,8, 8,44,0,0, 8+span/2,44,0,span/2,
      8+span,44,0,span, 8+span,44,0,0, 16+span,42,0,8);
    const owner=[0,0,1,1,1,2,2],levels=Int16Array.of(0,200,200,200,200,200,0);
    const joins=new Map([[1,2],[4,5]].flatMap(g=>g.map(k=>[k,g])));
    for(const _ of applyRoadProfiles(profiles,P,levels,owner,roads,joins)){}
    assert.equal(P[5],P[9]);assert.equal(P[17],P[21]);
    assert.ok(Math.abs(P[13]-(fixedProfile?44:10.75))<.001);
    assert.ok(Math.abs(roads[1].gRef-(fixedProfile?42:8.8))<.001);
    assert.equal(levels[3],200);
  }
});

test('levelling a junction never moves the other end of a short profiled street off its shared node',()=>{
  const source=fs.readFileSync(new URL('../src/js/world/road-network/061-city.js',import.meta.url),'utf8');
  const start=source.indexOf('function cityJunctionGrades(');
  const level=new Function('clamp','smooth','lerp','cityOuterHalfWidth',
    source.slice(start,source.indexOf('// Keep the common OSM navigation node',start))+'return cityJunctionGrades;')(
    (x,a,b)=>Math.max(a,Math.min(b,x)),x=>Math.min(1,x)**2*(3-2*Math.min(1,x)),
    (a,b,t)=>a+t*(b-a),r=>r.w*.5+1);
  // The through road intersects a 5 m uphill link at the boundary of
  // the dense window. At its far end both streets are sparsely sampled.
  const roads=[[0,2,3,true],[3,5,5,false],[6,7,5,false]].map(([_start,_end,rank,denseTerrain])=>
    ({_start,_end,rank,denseTerrain,w:6,structure:0,roadProfile:true}));
  const P=Float32Array.of(0,20,-12,0, 0,20,0,12, 0,20,12,24,
    0,20,0,0, 2.5,20.4,0,2.5, 5,20.8,0,5, 5,20.8,0,0, 22,21,0,17);
  const joins=new Map([[1,[1,3]],[2,[5,6]]]);
  level(P,[0,0,0,1,1,1,2,2],roads,joins,true);
  assert.ok(P[4*4+1]>20&&P[4*4+1]<20.4);
  assert.ok(P[4*5+1]-P[4*4+1]<=2.5*.26+.0001);
  assert.equal(P[4*5+1],P[4*6+1]);
  assert.ok(Math.abs(P[4*5+1]-20.8)<1e-5);
});
