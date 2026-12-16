import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativePlan,nativeTerrain} from '../src/js/world/terrain/nz-native-dem.mjs';
import {nativeDirectory,nativeBlockReader} from '../src/js/world/terrain/nz-native-source.mjs';
import {demRaster} from '../src/js/world/terrain/nz-dem-window.mjs';
import {BLOCK,MISSING} from '../src/js/world/terrain/nz-dem-grid.mjs';
import {fitRoadStation} from '../src/js/world/road-network/road-alignment.mjs';

const project=(x,z)=>[1732000+x,5442000-z];
const index={BQ31:{etags:['b']},BP31:{etags:['n']},BQ30:{etags:['w']},BP30:{etags:['nw']}};
const base={
  prepare:async(x,z)=>({x,z,keys:['overview'],sample:()=>60,retryAt:Infinity}),
  moved:(s,x,z)=>!s||Math.hypot(s.x-x,s.z-z)>1250
};
const flat=y=>new Int16Array(BLOCK*BLOCK).fill((y-1000)*10);
function native(plan){
  const {u,v,half,fade,blocks}=plan;
  const data=flat(80);
  return {...demRaster(u,v,blocks.map(b=>({...b,data})),half,fade),count:blocks.length};
}

test('native plan clips short tiles, includes regional revisions and both sides of a four-sheet corner',()=>{
  const updated={...index,BQ31:{etags:['b'],updates:[{key:'new',etag:'r',x:0,y:0}]}};
  const {blocks}=nativePlan(updated,...project(0,0));
  assert.deepEqual(new Set(blocks.map(b=>b.etag)),new Set(['w','nw','n','b','r']));
  const corner=blocks.find(b=>b.etag==='nw'&&b.tile===47*71-1);
  assert.equal(corner.u+corner.width,0);
  assert.equal(corner.v+corner.height,0);
  assert.equal(blocks.find(b=>b.overlay&&b.u===0&&b.v===512).tile,10);
  assert.equal(nativePlan({},...project(0,0)).blocks.length,0);
});

test('regional voids preserve the earlier data, missing coverage fades without mixing a sentinel',()=>{
  const original={u:0,v:0,width:BLOCK,height:BLOCK,data:flat(30)};
  const newer={...original,overlay:true,data:flat(50)};
  newer.data[4*BLOCK+4]=MISSING;
  const grid=demRaster(4,4,[original,newer],6,3);
  assert.equal(grid.pixels[6*13+6],-9700);
  assert.equal(grid.pixels[6*13+7],-9500);
  assert.equal(grid.distance[6*13+6],4);
  assert.equal(grid.distance[1],0);
});

test('late native downloads never move the published road or re-fetch a complete window',async()=>{
  let done,calls=0;
  const loader=nativeTerrain(base,index,project,plan=>new Promise(resolve=>{
    calls++;
    done=()=>resolve(native(plan));
  }),Date.now,0);
  const first=await loader.prepare(0,0);
  assert.equal(first.sample(0,0),60);
  assert.ok(!loader.moved(first,0,0));
  done();
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(loader.moved(first,0,0));
  const second=await loader.prepare(4,0);
  assert.equal(calls,1);
  assert.equal(second.sample(1,-1),80);
  assert.equal(second.sample(580,0),70);
  assert.equal(second.sample(640,0),60);
  assert.equal(first.sample(0,0),60);
  assert.equal(second.overview(0,0),60);
  assert.ok(!loader.moved(second,250,0));
  assert.ok(loader.moved(second,350,0));
});

test('missed native downloads retry independently, without marking 8 m terrain missing',async()=>{
  let now=0;
  const loader=nativeTerrain(base,index,project,plan=>now?native(plan):null,()=>now);
  const first=await loader.prepare(0,0);
  assert.equal(first.sample(0,0),60);
  assert.equal(first.retryAt,Infinity);
  assert.ok(!loader.moved(first,0,0));
  now=61000;
  assert.ok(loader.moved(first,0,0));
  const good=await loader.prepare(0,0);
  assert.equal(good.sample(-90,90),80);
  assert.ok(!loader.moved(good,0,0));
});

test('a moving car keeps native terrain during a slow handover and skips unchanged retries',async()=>{
  let release;
  const loader=nativeTerrain(base,index,project,plan=>new Promise(done=>{
    release=()=>done(native(plan));
  }),Date.now,0);
  const first=await loader.prepare(0,0);
  const offline=await loader.prepare(0,0,first);
  assert.ok(loader.unchanged(first,offline));
  release();
  await new Promise(resolve=>setImmediate(resolve));
  const current=await loader.prepare(0,0,offline);
  assert.ok(!loader.unchanged(offline,current));
  let switched=false;
  const job=loader.prepare(455,0,current).then(surface=>{switched=true;return surface});
  await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(switched,false);
  release();
  const next=await job;
  assert.equal(next.sample(455,0),80);
  assert.equal(loader.unchanged(current,next),false);
  assert.equal(loader.unchanged(next,{...next,nativeRevision:'new'}),false);
});

test('the native COG reader shares a pinned first directory and rejects an overview or a truncated table',async()=>{
  const bytes=new ArrayBuffer(16384),v=new DataView(bytes);
  v.setUint32(0,0x002a4949,true);
  v.setUint32(4,8,true);
  v.setUint16(8,7,true);
  const tags=[[256,4800],[257,7200],[259,34887],[322,512],[323,512],[324,256,150],[325,856,150]];
  tags.forEach(([tag,value,n=1],i)=>{
    const k=10+i*12;
    v.setUint16(k,tag,true);v.setUint16(k+2,4,true);
    v.setUint32(k+4,n,true);v.setUint32(k+8,value,true);
  });
  v.setUint32(256,3200,true);
  assert.equal(nativeDirectory(bytes,true).offsets[0],3200);
  assert.throws(()=>nativeDirectory(bytes,false));
  assert.throws(()=>nativeDirectory(bytes.slice(0,859),true));
  let count=0;
  const read=nativeBlockReader(async(url,range,etag)=>{
    count++;
    assert.deepEqual([url,range,etag],['test',[0,16384],'v1']);
    return bytes;
  });
  const [tile]=await Promise.all([0,1].map(tile=>read({tile,url:'test',etag:'v1',overlay:true})));
  assert.equal(count,1);
  assert.ok(tile.every(h=>h===MISSING));
});

test('dense cross sections stay in forward order through the Mangarere Road bend',()=>{
  const points=[[11.8,-8],[12.2,-6],[12.6,-4],[13,-2],[11.5,-.5],[10,1],[8.5,2.5],[7,4]];
  const P=points.flatMap(([x,z],i)=>[x,360,z,i*2]);
  const samples=points.map(([x,z],i)=>{
    const s={p:{x,z},t:{},r:{},w:6.8};
    if(i&&i<points.length-1)fitRoadStation(s,P,i,{_start:0,_end:points.length-1,anchors:[]});
    return s;
  });
  for(let i=2;i<samples.length-1;i++)for(const side of [-4.5,4.5]){
    const a=samples[i-1],b=samples[i];
    const dx=b.p.x-a.p.x+side*(b.r.x-a.r.x),dz=b.p.z-a.p.z+side*(b.r.z-a.r.z);
    assert.ok(a.t.x*dx+a.t.z*dz>0&&b.t.x*dx+b.t.z*dz>0);
  }
});
