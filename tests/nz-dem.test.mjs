import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BLOCK,MISSING,blockAt,demBlocks,gridPoint,demRevision} from '../src/js/world/terrain/nz-dem-grid.mjs';
import {overlayRegions} from '../src/js/world/terrain/nz-dem-source.mjs';
import {nativeHeight} from '../tools/nz-dem-1m.mjs';
import {newerSheet} from '../tools/nz-dem-regions.mjs';
import {demSurface,nzDemWindow} from '../src/js/world/terrain/nz-dem-window.mjs';
import {nzBackdropGrid,nzViewRange} from '../src/js/world/streaming/nz-backdrop.mjs';

const index=JSON.parse(readFileSync(new URL('../src/data/nz-dem-index.json',import.meta.url)));
test('regional DEM selection compares the flight end year on the same Topo10 tile',()=>{
  const sources={one:['district_2020-2022','district_2024'],two:['district_2019-2021']};
  assert.equal(newerSheet('one','district_2022-2024',sources),false);
  assert.equal(newerSheet('one','district_2024-2025',sources),true);
  assert.equal(newerSheet('two','district_2022',sources),true);
  assert.equal(newerSheet('missing','district_2015',sources),true);
  const completed=new Map([['district_2020-2022',Date.parse('2025-02-05')],['district_2025',Date.parse('2025-01-08')]]);
  assert.equal(newerSheet('one','district_2025',sources,completed),false);
});
test('only overlapping updates invalidate an 8 m block and only valid pixels win',async()=>{
  const block=blockAt(515,513);
  const region={key:'dem',etag:'first',x:0,y:0,ranges:[null,null,null,[1,2]]};
  const source={etags:['base','contour'],updates:[region,{...region,etag:'second'},
    {...region,etag:'elsewhere',x:1200}]};
  assert.deepEqual(JSON.parse(demRevision(block.index,source)),['base','contour','first','second']);
  assert.deepEqual(JSON.parse(demRevision(5,source)),source.etags);
  const data=new Int16Array(BLOCK**2).fill(5),mask=new Uint8Array(BLOCK**2);
  await overlayRegions(block,source,data,async(url,range,etag)=>{
    assert.deepEqual(range,[1,2]);
    const pixels=new Int16Array(BLOCK**2).fill(etag==='first'?11:12);
    if(etag==='second')pixels[1]=MISSING;
    pixels[2]=MISSING;
    return pixels;
  },mask);
  assert.deepEqual([...data.slice(0,3)],[12,11,5]);
  assert.deepEqual([...mask.slice(0,3)],[4,3,0]);
  assert.equal(data[87+387*BLOCK],12);
  assert.equal(data[88],5);
  assert.equal(data[388*BLOCK],5);
});
test('native samples prefer recent regional observations and fill masked pixels from the mosaic',()=>{
  const source=(pixels,mask)=>({west:110,north:200,width:4,height:1,columns:1,
    tiles:new Map([[0,{pixels:[pixels],mask}]])});
  const layers=[source([3,4,5,6]),source([7,8,9,10],[1,1,0,0]),source([11,-9999,13,14],[1,1,1,0])];
  assert.deepEqual([110,111,112,113].map(e=>nativeHeight(layers,e,200)),[11,8,13,6]);
  assert.ok(Number.isNaN(nativeHeight(layers,109,200)));
});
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
test('missed DEM blocks retry on their own deadline without downloading successful neighbours again',async()=>{
  const reads=[],fail=new Set([1]);
  let time=0;
  const loader=nzDemWindow({BQ31:{tiles:{0:true,1:true}}},project,block=>{
    reads.push(block.index);
    if(fail.has(block.index))throw Error('test outage');
    return new Int16Array(BLOCK**2).fill(50);
  },()=>time);
  const first=await loader.prepare(3900,1500);
  assert.deepEqual(first.keys,['BQ31-0']);
  assert.equal(first.sample(4180,1500,12),12);
  assert.equal(loader.moved(first,3900,1500),false);
  time=35000;
  const moved=await loader.prepare(5300,1500);
  assert.equal(reads.length,2);
  time=60001;
  assert.equal(loader.moved(moved,5300,1500),true);
  fail.clear();
  const complete=await loader.prepare(5300,1500);
  assert.equal(complete.sample(4180,1500,12),1005);
  assert.equal(complete.retryAt,Infinity);
  assert.deepEqual(reads,[0,1,1]);
});

test('moving between DEM windows publishes fresh terrain while driving and discards abandoned requests',async()=>{
  const code=readFileSync(new URL('../src/js/world/road-network/061-japan.js',import.meta.url),'utf8');
  const game={track:{nation:'nz'},car:{position:{x:0,z:0},speed:30}};
  const loads=[];
  const loader={moved:(prev,x)=>!prev||Math.abs(x-prev.x)>1250,
    prepare:x=>new Promise(done=>loads.push(keys=>done({x,z:0,keys})))};
  const makeWorld=new Function('game','window','nzRoadTerrain','CITY_API','nav',
    'const JAPAN_REBUILD_DIST=9000,JAPAN_ROW_BUDGET=100000,JAPAN_WINDOW_MAX=4;\n'+
    code.slice(code.indexOf('function makeNationWorld('),code.indexOf('\n}',code.indexOf('  return N;'))+2)+'\nreturn makeNationWorld;');
  const n=makeWorld(game,{NZ_DEM8:{}},async()=>loader,{},{})({index:[],key:'nz'});
  n.ready=true;
  n.demLoader=loader;
  n.buildCenter=[0,0];
  const prior=n.detail=n.nextDetail={dem:{x:0,z:0,keys:['first']}};
  const rebuilt=[];
  n.refresh=async(x,z,st,force)=>rebuilt.push({x,force,keys:n.demJob.surface.keys});
  const travel=async x=>{
    game.car.position.x=x;
    n.tick();
    await Promise.resolve();
    return n.demJob;
  };
  assert.equal(await travel(1000),undefined);
  const old=await travel(1300),fresh=await travel(3000);
  loads[0](['stale']);
  await old.ready;
  await travel(3040);
  assert.equal(n.nextDetail,prior);
  assert.deepEqual(rebuilt,[]);
  loads[1](['second']);
  await fresh.ready;
  await travel(3070);
  assert.deepEqual(rebuilt,[{x:3070,force:true,keys:['second']}]);
  const offline=await travel(5000);
  loads[2]([]);
  await offline.ready;
  await travel(5010);
  assert.equal(n.nextDetail,prior);
  assert.equal(loads.length,3);
  assert.equal(rebuilt.length,1);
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
