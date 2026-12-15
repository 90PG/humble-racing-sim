import test from 'node:test';
import assert from 'node:assert/strict';
import {fineName,localTerrain,SIZE,VOID} from '../src/js/world/terrain/nz-fine-terrain.mjs';
import {fitNzRoadGrades} from '../src/js/world/road-network/nz-road-grades.mjs';
import {pavementContact} from '../src/js/world/terrain/pavement-contact.mjs';

function block(i,j,value){
  const bytes=new ArrayBuffer(16+SIZE*SIZE*2),head=new DataView(bytes);
  head.setUint32(0,0x4e5a4631);head.setInt32(4,i,true);head.setInt32(8,j,true);
  head.setUint32(12,SIZE,true);
  new Int16Array(bytes,16).fill(value);
  return bytes;
}
const base={prepare:async()=>({sample:()=>91,keys:['base']})};
test('native terrain crosses block edges and fades to the coarse grid outside installed coverage',async()=>{
  const manifest={[fineName(-1,-1)]:'a',[fineName(0,-1)]:'b',[fineName(100,100)]:'far'};
  const calls=[];
  const loader=localTerrain(base,manifest,async url=>{
    calls.push(url);
    return block(url==='a'?-1:0,-1,-9000);
  });
  const window=await loader.prepare(0,-250);
  for(const x of [-512,-.5,0,.5,512])assert.equal(window.sample(x,-240,0),100);
  assert.equal(window.sample(528,-240,0),95.5);
  assert.equal(window.sample(544,-240,0),91);
  assert.equal((await loader.prepare(5000,0)).sample(0,-240),91);
  assert.equal(window.sample(0,-240),100);
  assert.deepEqual(calls,['a','b']);
});

test('independent updates blend through a shared boundary and concurrent requests share each read',async()=>{
  const first=fineName(-1,0),second=fineName(0,0);
  const calls=[];
  const loader=localTerrain(base,{[first]:'left',[second]:'right'},async url=>{
    calls.push(url);
    return url==='left'?block(-1,0,-9000):block(0,0,-8900);
  });
  const [a,b]=await Promise.all([loader.prepare(0,100),loader.prepare(-100,100)]);
  assert.deepEqual(calls,['left','right']);
  assert.deepEqual(a.keys,b.keys);
  assert.equal(a.sample(-32,100),100);
  assert.equal(a.sample(0,100),105);
  assert.equal(a.sample(32,100),110);
  for(let x=-32;x<=32;x+=.25){
    assert.ok(Math.abs(a.sample(x,100)-b.sample(x+.25,100))<.2);
  }
});

test('native DEM voids never become pits',async()=>{
  const bytes=block(0,0,-9000);
  new Int16Array(bytes,16)[128*SIZE+128]=VOID;
  const surface=await localTerrain(base,{[fineName(0,0)]:'test'},async()=>bytes).prepare(0,0);
  assert.equal(surface.sample(96,96),91);
  for(let k=90;k<140;k+=.25)assert.ok(surface.sample(k,96)>=91&&surface.sample(k,96)<=100);
});

// Measured stations from the screenshot location on Mangarere Road.
test('an untagged rural gully is supported without moving a measured road or a continuous climb',()=>{
  const d=[0,5.1,10.2,15.3,19.54,23.78,29.69,35.6,41.5,46.11,50.72,58.34,65.96];
  const eight=[360.91,361.14,361.21,361.18,358.39,354.34,349.76,352.72,357.78,357.65,359.09,358.69,358.61];
  const fine=[359.4,359.3,359.58,359.99,358.82,354.61,346.37,350.53,359.02,359.04,359.13,359.45,359.66];
  const profile=(y,extra={})=>{
    const positions=Float64Array.from(d.flatMap((x,k)=>[x,y[k],0,x]));
    const road={_start:0,_end:d.length-1,rank:5,structure:0,...extra};
    fitNzRoadGrades(positions,new Uint32Array(d.length),[road],new Map());
    return d.map((x,i)=>positions[4*i+1]);
  };
  for(const h of [eight,fine]){
    const y=profile(h);
    assert.ok(y[6]>358&&y[6]<361);
    assert.equal(y.at(-1),h.at(-1));
    assert.equal(y[0],h[0]);
    assert.deepEqual(profile(h,{datum:true}),h);
    assert.deepEqual(profile(h,{structure:-1}),h);
  }
  const slope=d.map(x=>100+x*.30);
  assert.deepEqual(profile(slope),slope);
});

test('replacing a terrain window discards cached tyre contact sections at the same position',()=>{
  const car={speed:30,position:{x:100,z:100},yaw:0,rb:{}};
  const raw=h=>()=>({h,nx:0,ny:1,nz:0});
  assert.ok(Math.abs(pavementContact(car,raw(100),{})(100,100).h-100)<1e-6);
  assert.ok(Math.abs(pavementContact(car,raw(99.72),{})(100,100).h-99.72)<1e-6);
});
