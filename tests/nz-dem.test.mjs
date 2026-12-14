import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BLOCK,MISSING,blockAt,demBlocks,gridPoint} from '../src/js/world/terrain/nz-dem-grid.mjs';
import {demSurface,nzDemWindow} from '../src/js/world/terrain/nz-dem-window.mjs';
import {nzBackdropGrid,nzViewRange} from '../src/js/world/streaming/nz-backdrop.mjs';

const index=JSON.parse(readFileSync(new URL('../src/data/nz-dem-index.json',import.meta.url)));
test('NZTopo50 uses the correct short border blocks, including negative offsets',()=>{
  for(const [e,n,sheet,key] of [[1369790,5127451,'BY15',41],[1202176,5031037,'CB08',23],
    [1398168,5124674,'BY17',42],[1868871,5717807,'BG36',16]]){
    const b=blockAt(...gridPoint(e,n));
    assert.equal(b.sheet,sheet);assert.equal(b.index,key);
    assert.ok(index[sheet].tiles[key][0]);
  }
  assert.equal(blockAt(-1,-1).width,440);
  assert.equal(blockAt(-1,-1).height,404);
  assert.deepEqual(demBlocks(0,0,32).map(b=>b.key),['BP30-53','BP31-48','BQ30-5','BQ31-0']);
  const tiles=Object.values(index).flatMap(s=>Object.values(s.tiles));
  assert.ok(tiles.length>12000&&tiles.some(([lidar,contour])=>!lidar&&contour));
  for(const ranges of tiles)for(const r of ranges)if(r)assert.ok(r[0]>0&&r[1]>0);
});
const project=(x,z)=>[1732000+x,5442000-z];
const ramp=block=>{
  const arr=new Int16Array(BLOCK*BLOCK).fill(MISSING);
  for(let j=0;j<block.height;j++)for(let i=0;i<block.width;i++)
    arr[j*BLOCK+i]=block.u+i+2*(block.v+j);
  return arr;
};
test('bilinear footprint crosses both Topo50 boundaries without a step or half-pixel shift',()=>{
  const blocks=demBlocks(0,0,3300).map(b=>({...b,data:ramp(b)}));
  const s=demSurface(0,0,project,blocks);
  for(const x of [-200,-4,-.001,0,.001,4,126])for(const z of [-75,-4,0,4,100])
    assert.ok(Math.abs(s.sample(x,z,20)-(1000+(x/8+2*z/8-1.5)/10))<1e-8);
  assert.equal(s.sample(3200,0,20),20);
  const hole=demSurface(0,0,project,blocks.filter(b=>b.key!=='BQ31-0'));
  assert.equal(hole.sample(40,40,20),20);
  assert.ok(hole.sample(-50,40,20)>20&&hole.sample(-50,40,20)<1000);
  assert.ok(hole.sample(-220,40,20)>990);
});
test('a late window remains detached and simultaneous callers share the same load',async()=>{
  let start,reads=0;
  const delayed=new Promise(done=>{start=done});
  const loader=nzDemWindow({'BQ31':{tiles:{0:true,2:true}}},project,async b=>{
    reads++;
    if(b.index===0)await delayed;
    return new Int16Array(BLOCK*BLOCK).fill(10*b.index);
  });
  const first=loader.prepare(1000,1000),duplicate=loader.prepare(1005,1000);
  const next=await loader.prepare(9700,1000);
  assert.equal(next.sample(9700,1000,0),1002);
  start();
  assert.equal((await first).sample(1000,1000,0),1000);
  await duplicate;
  assert.equal(next.sample(9700,1000,0),1002);
  assert.equal(reads,2);
  assert.equal(loader.moved(next,9800,1000),false);
  assert.equal(loader.moved(next,11200,1000),true);
});
test('all terrain rings face up and leave only the outer boundary open',()=>{
  for(const low of [true,false]){
    const g=nzBackdropGrid(160,low),p=g.positions,edges=new Map();
    assert.equal(g.centralCount,g.cells.size*g.div*g.div*6);
    assert.equal(g.cells.size,256);
    assert.ok(p.length/3<65535);
    assert.ok(g.rings.at(-1).radius>=25000);
    for(let i=0;i<g.indices.length;i+=3){
      const a=g.indices[i],b=g.indices[i+1],c=g.indices[i+2];
      const x=k=>p[3*k],z=k=>p[3*k+2];
      assert.ok((z(b)-z(a))*(x(c)-x(a))-(x(b)-x(a))*(z(c)-z(a))>0);
      for(const [u,v] of [[a,b],[b,c],[c,a]]){
        const key=Math.min(u,v)*65536+Math.max(u,v);
        edges.set(key,(edges.get(key)||0)+1);
      }
    }
    for(const [key,n] of edges){
      if(n===2)continue;
      assert.equal(n,1);
      const a=Math.floor(key/65536),b=key%65536;
      assert.ok([0,2].some(k=>Math.abs(p[a*3+k])===25600&&p[a*3+k]===p[b*3+k]));
    }
  }
});
test('clear country gets a longer horizon than urban or enclosed terrain within each budget',()=>{
  for(const q of ['high','medium','low']){
    const open=nzViewRange(0,1500,8,q),town=nzViewRange(800,30000,8,q);
    assert.ok(open>town*2);
    assert.ok(nzViewRange(0,1500,2,q)<open);
    assert.ok(open<25000);
  }
  assert.ok(nzViewRange(0,1000,8,'low')<nzViewRange(0,1000,8,'high'));
});
