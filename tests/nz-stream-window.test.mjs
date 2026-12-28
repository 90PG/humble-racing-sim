import {test} from 'node:test';
import {createRoamNav} from '../src/js/world/road-network/roam-nav.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {routeGraph} from '../src/js/world/road-network/route-graph.mjs';
import {playerRoadCost} from '../src/js/world/road-network/player-route.mjs';
import {routeTime} from '../src/js/world/road-network/route-time.mjs';
import {nzRoadBed} from '../src/js/world/terrain/nz-road-bed.mjs';
import {waterMask} from '../src/js/world/terrain/water-surface.mjs';

const read=file=>readFileSync(new URL('../src/js/'+file,import.meta.url),'utf8');
const city=read('world/road-network/061-city.js');
const nation=read('world/road-network/061-japan.js');
const manager=read('world/streaming/230-stream-manager.js');
const streamTile=read('world/streaming/212-stream-tile.js');
function section(source,from,to){
  const i=source.indexOf(from),j=source.indexOf(to,i);
  assert.ok(i>=0&&j>i,from);
  return source.slice(i,j);
}

test('resuming road indexing and route search preserves every sample and link',()=>{
  const rows=Array.from({length:120},(_,i)=>[i,0,7,0,2,0,2,[10*i,0,0,i+1,10*i+10,0,0,i+2]]);
  const track=routeGraph(rows,['SH1'],()=>0);
  const ctx={game:{track},settings:{traffic:'off'},RallyRuntime:{playerRoadCost},CITY_CELL:50};
  const {cityNavSteps,cityNavPath,citySpatialSteps,citySpatialIndex}=vm.runInNewContext(
    section(city,'function cityNavPath(','// Three batched strokes')+
    section(city,'function citySpatialIndex(','function citySamplesNear(')+
    '({cityNavSteps,cityNavPath,citySpatialSteps,citySpatialIndex})',ctx);
  function drain(work){
    let n=0;
    for(;;){
      const step=work.next();
      if(step.done){assert.ok(n>=2);return step.value}
      n++;
    }
  }
  const inputs=[track.positions,[0,0,1200,50],track.roadOf];
  assert.deepEqual(drain(citySpatialSteps(...inputs,()=>true)),citySpatialIndex(...inputs));
  const end=track.positions.length/4-1;
  const path=cityNavPath(0,end);
  assert.ok(path.length>=120);
  const work=cityNavSteps(0,end,null,null,()=>true);
  assert.equal(work.next().done,false);
  ctx.game.track=null;
  assert.deepEqual(drain(work),path);
});

test('a V1 region keeps signed deltas and elevation across road and building slices',()=>{
  const {nationPackLoad,nationLoadSteps}=vm.runInNewContext(
    section(nation,'function nationDecodeRoads(','function nationPackMerge(')+
    '({nationPackLoad,nationLoadSteps})',{TextDecoder});
  // A small V1 header, one elevation and enough rows to pause both streams.
  const bytes=[82,67,80,75,1,0,0,0,2,0,0,0,123,125,1,0,0,0,10,0];
  const put=n=>{while(n>=128){bytes.push(n%128+128);n=Math.floor(n/128)}bytes.push(n)};
  put(320);
  for(let i=0;i<320;i++)bytes.push(2,70,1,2,0,1,2,3,4,3);
  put(1050);
  for(let i=0;i<1050;i++)bytes.push(3,2,4,5,6,0);
  const buf=new Uint8Array(bytes).buffer;
  const expected=nationPackLoad(buf),steps=nationLoadSteps(buf,()=>true);
  let result,pauses=0;
  while(!(result=steps.next()).done)pauses++;
  assert.ok(pauses>=6);
  assert.deepEqual(result.value,expected);
  assert.deepEqual(Array.from(expected.roads.at(-1)[7]),[320,-640,64,320]);
  assert.deepEqual(Array.from(expected.buildings.at(-1)),[-2100,1050,4,5,6,0]);
  assert.equal(expected._elev16[0],10);
});

test('a superseded map stops at its next slice and closes the iterator',async()=>{
  let current=true,closed=false,steps=0;
  const mapWork=vm.runInNewContext(section(nation,'async function mapWork(','function buildTrack(')+'mapWork',{
    performance:{now:()=>0},RallyRuntime:{scheduleFrame(resume){current=false;resume()}}
  });
  const result=await mapWork(function*(){
    try{steps++;yield;steps++;return 1}finally{closed=true}
  },()=>current);
  assert.equal(result,undefined);
  assert.equal(steps,1);
  assert.equal(closed,true);
});

test('a road-room arrival prepares a complete scene before publishing and discards a superseded one',async()=>{
  for(const cancel of [false,true]){
    const calls=[];
    let active=true;
    const old={nation:'nz'},fresh={nation:'nz',nearest:()=>({index:7,distance:0})};
    const N={key:'nz',resident:['wellington'],windowSeq:2,version:1,api:{},track:old};
    const game={track:old,stageDef:{nation:'nz'},roadWorld:{me:{transferring:{}}},stageGroup:{},race:{state:'racing'}};
    const ctx={N,game,window:{},nav:{active:false},stream:{},citySamplesNear:()=>[7],
      mapWork:async (make,live)=>{calls.push(live?'sliced':'blocking');return {roads:[{}]}},
      buildTrack:async map=>({map,track:fresh}),prepareSkin:()=>null,windowFeatures:()=>({}),
      prepareStreamWindow:async(track,api,current)=>{
        assert.equal(game.track,old);
        assert.equal(track,fresh);
        assert.equal(current(),true);
        calls.push('prepare');
        if(cancel)active=false;
        return {ready:true};
      },
      retireWindow:()=>calls.push('retire'),
      commit(built,st,activate,next){
        calls.push(next?.ready?'prepared':'synchronous');
        N.track=game.track=built.track;
      }};
    vm.runInNewContext('let transfer=null;'+
      section(nation,'async function rebuild(','function ensurePacks(')+
      'N.refresh=async(x,z,st,force,opts)=>{N.buildCenter=[x,z];await rebuild(st,true,opts.current,opts.accept)};'+
      section(nation,'N.roadDisplay=async function','N.teleport=async function'),ctx);
    const index=await N.roadDisplay({x:200,z:10,y:0},()=>active);
    assert.deepEqual(calls,['sliced','sliced','prepare',cancel?'retire':'prepared']);
    assert.equal(index,cancel?undefined:7);
    assert.equal(game.track,cancel?old:fresh);
    assert.equal(N.version,cancel?1:2);
  }
});

function setup(){
  class Group{
    children=new Set();
    add(...items){items.forEach(m=>this.children.add(m))}
    remove(...items){items.forEach(m=>this.children.delete(m))}
  }
  const old={roads:[]},track={roads:[]},api={},disposed=[];
  const stream={root:new Group(),tileRoot:new Group(),chunkRoot:new Group(),tiles:new Map([[7,{id:'tile'}]]),
    chunks:new Map([[2,{ctx:{id:'chunk'}}]]),jobs:[{}],obstacleCells:new Map(),pendingFar:{}};
  stream.root.add(stream.tileRoot,stream.chunkRoot);
  const ctx={stream,game:{track:old,car:{position:{x:160,z:160}}},ROAM_ROADS:old.roads,cityApi:{},
    T:{Group},TILE:320,LONG_CHUNK:32,tileKey:(x,z)=>x+','+z,performance:{now:()=>1},
    nzRefreshHarbourBridge(){},samplesNear:()=>[],chunkCtx:k=>({k,group:new Group()}),
    *buildChunk(){yield},*buildTile(ix,iz){yield;return {ix,iz,h:[1]}},
    tileUnload(t,discard){assert.ok(discard);disposed.push(t.id||'unpublished')},
    chunkUnload(c){disposed.push(c.id||'unpublished')},
    RallyRuntime:{scheduleFrame(resume){
      assert.equal(ctx.stream,stream);
      assert.equal(ctx.game.track,old);
      assert.equal(ctx.ROAM_ROADS,old.roads);
      assert.notEqual(ctx.cityApi,api);
      queueMicrotask(resume);
    }}};
  vm.runInNewContext(manager,ctx);
  ctx.cityLocalChunks=()=>[0];
  return {ctx,stream,old,track,api,disposed};
}

test('only a transferring road seat can use the gap between frames to finish its destination',async()=>{
  for(const arriving of [false,true]){
    const {ctx,old,track,stream}=setup();
    const delays=[];
    let time=0;
    const N={key:'nz',resident:['wellington'],windowSeq:2,version:1,api:{},track:old};
    old.nation=track.nation='nz';
    Object.assign(ctx.game,{race:{state:'racing'},stageGroup:{},roadWorld:{me:{transferring:arriving}}});
    Object.assign(ctx,{N,window:{},nav:{active:false},transfer:arriving?{roadSeat:true}:null,
      prepareSkin:()=>null,windowFeatures:()=>({}),performance:{now:()=>time},
      *mergeSteps(){yield;return {roads:[{}]}},
      *trackSteps(map,detail,due){
        assert.ok(!due());
        time+=2.6;
        assert.ok(due(),'a slice must still yield after its CPU budget');
        yield;
        assert.ok(!due());
        return {map,track};
      },
      *nzShSignSteps(){yield},
      commit(built,st,activate,next){
        assert.ok(next.chunks.get(0).done&&next.tiles.get('0,0').h);
        assert.equal(built.track,track);
      }});
    ctx.RallyRuntime.scheduleFrame=(run,delay)=>{
      assert.equal(ctx.stream,stream);
      assert.equal(ctx.game.track,old);
      delays.push(delay);
      queueMicrotask(run);
    };
    vm.runInNewContext(section(nation,'async function mapWork(','function* trackSteps(')+
      section(nation,'async function rebuild(','function ensurePacks('),ctx);
    await ctx.rebuild(null,true,()=>true);
    assert.ok(delays.length>=6);
    assert.ok(delays.every(ms=>arriving?ms>0&&ms<1000/120:ms===45),delays.join());
  }
});

test('a transferring seat warms two tiles at once and keeps both workers out of a busy loop',async()=>{
  for(const cancel of [false,true]){
    const {ctx,old,track,api,stream,disposed}=setup();
    let slice=0,active=true;
    const work=[];
    ctx.game.car.position.x=319;
    ctx.cityLocalChunks=()=>[];
    ctx.RallyRuntime.scheduleFrame=run=>{
      assert.equal(ctx.stream,stream);
      assert.equal(ctx.game.track,old);
      if(++slice===2&&cancel)active=false;
      queueMicrotask(run);
    };
    ctx.buildTile=function*(ix,iz){
      work.push([ix,slice]);
      yield 'worker';
      work.push([ix,slice]);
      return {ix,iz,h:[1],meshes:[]};
    };
    const result=await ctx.prepareStreamWindow(track,api,()=>active,null,true);
    assert.deepEqual(work,cancel?[[0,1],[1,1]]:[[0,1],[1,1],[0,2],[1,2]]);
    if(cancel){
      assert.equal(result,undefined);
      ctx.releaseRetired(stream,Infinity);
      assert.equal(disposed.length,2);
    }else{
      assert.ok(result.tiles.get('0,0').h&&result.tiles.get('1,0').h);
    }
  }
});

test('a road-room transfer never drains the old scene at the new position, then resumes on arrival',()=>{
  const {ctx,stream,old}=setup();
  Object.assign(old,{nation:'nz',cityMap:true});
  const car=ctx.game.car;
  ctx.game.roadWorld={me:{car,transferring:car.position}};
  Object.assign(stream,{pcx:12500,pcz:12500,budget:6,wx:12500,wz:12500});
  const built=[];
  ctx.streamBuildNow=(s,x,z)=>built.push([x,z]);
  ctx.streamWants=ctx.streamSweep=ctx.streamQueue=ctx.streamRunJobs=ctx.syncCityBackdropCoverage=()=>{};
  ctx.demo={line:false};
  ctx.streamTick();
  assert.deepEqual(built,[],'built a distant destination against the departing road map');
  assert.equal(stream.pcx,12500);
  ctx.game.roadWorld.me.transferring=null;
  ctx.streamTick();
  assert.deepEqual(built,[[160,160]]);
  ctx.game.roadWorld=null;
  car.position.x+=200;
  ctx.streamTick();
  assert.deepEqual(built,[[160,160],[360,160]]);
});

test('a Mākara deep link waits for the rider instead of building at a distant road sample',async()=>{
  const {ctx,stream,old}=setup();
  Object.assign(old,{nation:'nz',cityMap:true,park:{},startPose:{trail:0},
    samples:[{p:{x:1900,z:2000}}],startIndex:0});
  ctx.game.car=null;
  stream.jobs.length=0;
  ctx.streamBuildNow=()=>assert.fail('synchronous build during trail startup');
  ctx.streamInit();
  assert.ok(stream.parkStartPending);
  ctx.game.car={position:{x:160,z:-40}};
  stream.deadline=91;
  let slices=0,frames=0;
  ctx.RallyRuntime.scheduleFrame=done=>{frames++;queueMicrotask(done)};
  ctx.buildTile=function*(ix,iz){
    assert.ok(Number.isFinite(stream.deadline)&&stream.deadline>ctx.performance.now());
    slices++;
    yield;
    slices++;
    return {ix,iz,h:[1],meshes:[]};
  };
  const ready=ctx.streamPrepareParkStart();
  assert.equal(slices,1);
  assert.ok(stream.tiles.get('0,-1').queued);
  await ready;
  assert.equal(frames,1);
  assert.equal(slices,2);
  assert.deepEqual(stream.tiles.get('0,-1'),{ix:0,iz:-1,h:[1],meshes:[]});
  assert.equal(stream.parkStartPending,false);
  assert.equal(stream.deadline,91);
  assert.equal(stream.pcx,160);
  assert.equal(stream.pcz,-40);
});

test('a worker wait warms a neighbouring slope without delaying play or advancing the same job twice',async()=>{
  const {ctx,stream,old}=setup();
  old.nation='nz';
  old.park={contains:()=>true};
  stream.parkStartPending=true;
  stream.jobs.length=0;
  ctx.game.car.position={x:318,z:100};
  const order=[];
  ctx.buildTile=function*(ix,iz){
    order.push(ix);
    yield 'worker';
    order.push(ix);
    return {ix,iz,h:[1],meshes:[]};
  };
  const ready=ctx.streamPrepareParkStart();
  assert.deepEqual(order,[0,1]);
  await ready;
  assert.deepEqual(order,[0,1,0]);
  assert.ok(stream.tiles.get('0,0').h);
  const neighbour=stream.tiles.get('1,0');
  assert.ok(neighbour.job);
  assert.equal(ctx.queueStreamTile(stream,1,0),neighbour);
  stream.jobs.push(neighbour.job);
  stream.deadline=10;
  ctx.streamRunJobs(stream,true);
  assert.deepEqual(order,[0,1,0,1]);
  assert.ok(stream.tiles.get('1,0').h);
});

test('ordinary NZ spawns and in-game stage changes still prepare the road footprint',()=>{
  const {ctx,old,stream}=setup();
  Object.assign(old,{nation:'nz',cityMap:true,park:{},samples:[{p:{x:700,z:2000}}],startIndex:0});
  const car=ctx.game.car;
  ctx.game.car=null;
  const starts=[];
  ctx.streamBuildNow=(_,x,z)=>starts.push([x,z]);
  ctx.streamInit();
  ctx.game.car=car;
  old.startPose={trail:1};
  ctx.streamInit();
  assert.deepEqual(starts,[[700,2000],[700,2000]]);
  assert.ok(!stream.parkStartPending);
});

test('an interrupted park build releases partial meshes and leaves the tile free to retry',async()=>{
  const {ctx,stream,disposed}=setup();
  ctx.console={warn(){}};
  stream.jobs.length=0;
  stream.parkStartPending=true;
  ctx.buildTile=function*(){
    stream.tiles.get('0,0').partial={meshes:[]};
    yield;
    throw Error('decoration failed');
  };
  await ctx.streamPrepareParkStart();
  assert.deepEqual(disposed,['unpublished']);
  assert.ok(!stream.tiles.has('0,0'));
  assert.ok(!stream.parkStartPending);
});

test('a slow road-bed job can complete off-thread even if a building requested the pool first',async()=>{
  const ctx={stream:{deadline:4},Worker:class{},ROAD_BED_WORKER:'worker',RallyRuntime:{
    WorkerPool:class{
      constructor(source,limit,timeout){this.timeout=timeout}
      async run(payload){
        if(payload.elapsed>this.timeout)throw Error('worker timeout');
        return payload.result;
      }
    }
  }};
  vm.runInNewContext(section(streamTile,'let roadBedPool;','function* cityBedMeshSteps('),ctx);
  await ctx.submitBuildings({rows:[]});
  const job=ctx.tileWorkerJob({elapsed:2800,result:'mesh'});
  assert.equal(job.next().done,false);
  await Promise.resolve();
  assert.equal(job.next().value,'mesh');
});

test('preparation keeps the old scene drawable until the new terrain and road are ready',async()=>{
  const {ctx,stream,old,track,api,disposed}=setup();
  const oldRoot=stream.tileRoot;
  let routed=false;
  const next=await ctx.prepareStreamWindow(track,api,()=>true,async candidate=>{
    assert.equal(ctx.game.track,old);
    assert.equal(stream.root.children.has(oldRoot),true);
    assert.ok(candidate.tiles.get('0,0').h);
    assert.ok(candidate.chunks.get(0).done);
    // A different tile enters the required footprint during route planning.
    ctx.game.car.position.x+=320;
    routed=true;
  });
  assert.ok(routed&&next.tiles.get('1,0').h);
  assert.equal(ctx.game.track,old);
  assert.equal(stream.jobs.length,1);
  ctx.game.track=track;
  ctx.streamRetrack(next);
  assert.equal(stream.tiles,next.tiles);
  assert.equal(stream.obstacleCells,track.obstacleGrid);
  assert.equal(stream.root.children.has(oldRoot),false);
  assert.equal(stream.root.children.has(next.tileRoot),true);
  assert.equal(stream.jobs.length,0);
  assert.equal(stream.pendingFar,null);
  assert.deepEqual(disposed,[]);
  ctx.releaseRetired(stream,0);
  assert.deepEqual(disposed,['tile']);
  assert.equal(ctx.stream,stream);
  ctx.releaseRetired(stream,Infinity);
  assert.deepEqual(disposed,['tile','chunk']);
  assert.equal(stream.retired.length,0);
});

test('the road next to the car comes first even if that chunk starts on a distant way',()=>{
  const {ctx,stream}=setup();
  ctx.game.track={nation:'nz',positions:[4500,0,21,0,2,0,1,0,80,0,0,0,95,0,5,0]};
  const near={ctx:{a:0,b:2},it:{}},other={ctx:{a:2,b:4},it:{}};
  stream.chunks=new Map([[0,near],[1,other]]);
  stream.keepChunks=stream.wantChunks=new Set([0,1]);
  stream.wantTiles=new Set();
  ctx.streamQueue(stream,0,0);
  assert.equal(stream.jobs.pop(),near);
  assert.equal(near.prio,5);
});

test('throwing and cancelled builders restore the live bindings and discard candidate resources',async()=>{
  const {ctx,stream,old,track,api,disposed}=setup();
  const original=ctx.cityApi;
  assert.throws(()=>ctx.withStreamWindow({track,api},()=>{
    assert.equal(ctx.game.track,track);
    assert.equal(ctx.cityApi,api);
    throw Error('interrupted');
  }),/interrupted/);
  assert.equal(ctx.stream,stream);
  assert.equal(ctx.game.track,old);
  assert.equal(ctx.cityApi,original);
  assert.equal(ctx.ROAM_ROADS,old.roads);
  let current=true;
  const next=await ctx.prepareStreamWindow(track,api,()=>current,async()=>{current=false});
  assert.equal(next,undefined);
  ctx.releaseRetired(stream,Infinity);
  assert.deepEqual(disposed,['unpublished','unpublished']);
  assert.equal(stream.tiles.get(7).id,'tile');
  assert.equal(stream.chunks.get(2).ctx.id,'chunk');
});

test('worker retries steep banks with exact DEM heights and returns identical cuts and water masks',()=>{
  const worker={postMessage(value){this.result=structuredClone(value)}};
  const src=read('infrastructure/road-bed-worker.mjs');
  vm.runInNewContext(src.slice(src.indexOf('self.onmessage=')),{self:worker,nzRoadBed,waterMask});
  const run=data=>{
    worker.result=null;
    worker.onmessage({data:structuredClone(data)});
    assert.equal(worker.result.error,undefined);
    return worker.result;
  };
  const tile={x0:0,z0:0,div:8,cell:2.5,h:new Float32Array(81).fill(29.95),portals:new Uint8Array(81)};
  const edges=new Float64Array([-1,30,6,21,30,6,-1,33,10,21,33,10]);
  const faces=new Float64Array([0,30,6,20,30,6,0,30,2,20,30,6,0,30,2,20,30,2,
    0,33,10,20,33,10,0,33,14,20,33,10,0,33,14,20,33,14]);
  for(const terrain of [(x,z)=>z>=9?33:30,()=>30]){
    const local=structuredClone(tile);
    const bed=nzRoadBed({...local,terrain});
    for(let i=0;i<edges.length;i+=6)bed.edge(...edges.subarray(i,i+6));
    for(let i=0;i<faces.length;i+=9)bed.face(...faces.subarray(i,i+9));
    const sampled=new Map();
    let response=run({tile,edges,faces,sampled});
    assert.ok(response.missing.size);
    for(let i=0;i<4&&response.missing;i++){
      for(const [key,p] of response.missing)sampled.set(key,terrain(...p));
      response=run({tile,edges,faces,sampled});
    }
    assert.deepEqual(response.bed,bed.finish());
    assert.deepEqual(response.h,local.h);
  }
  const water={tile,faces:[],roads:[[4,0,6,0,6,16,4,16]],lines:[{x:-1,z:8,u:21,v:8,radius:2}]};
  const mask=run({water}).mask;
  assert.ok(mask[1].length);
  assert.deepEqual(mask,structuredClone(waterMask(tile,water.faces,water.lines,water.roads)));
});

test('imagery follows the camera and late detail falls back to the current atlas',()=>{
  const src=read('world/063-imagery.js');
  const far={ready:true,band:{npx:8192},x0:0,y0:0,cells:4,spanW:1024,K:1,horizon:{},
    ctx:{canvas:{width:1024,height:1024},getImageData:()=>({data:[20,40,80,255]})}};
  const detail={band:{npx:131072},tx:1,ty:1};
  const {priority,sample}=vm.runInNewContext(
    section(src,'function imageryPriority(','function imageryPump(')+
    section(src,'function imagerySample(','async function imageryEnsureData(')+
    '({priority:imageryPriority,sample:imagerySample})',{imageryFar:far,imageryMerc:()=>[0,0]});
  const near={tile:{},entry:detail},strip={atlas:far,entry:{band:far.band,tx:3,ty:3},d:50};
  assert.ok(priority(near,{},[0,0])<priority(strip,{},[0,0]));
  assert.ok(priority(strip,{},[.1,.1])<priority(near,{},[.1,.1]));
  const pixel=[0,0,0,0];
  const tile={imagery:{ctx:{canvas:{width:1,height:1},getImageData:()=>({data:pixel})},
    minWx:0,minWy:0,Kx:1,Ky:1,npx:1}};
  assert.deepEqual([...sample(0,0,tile)],[20,40,80].map(c=>c/255));
  pixel[3]=255;
  assert.deepEqual([...sample(0,0,tile)],[0,0,0]);
});

test('backdrop height, origin and satellite UVs change together even on a late imagery start',()=>{
  const src=read('world/streaming/232-stream-backdrop.js');
  let now=0,ready=false,slides=0,draws=0,calls=0;
  const count=512,h=new Float32Array(count).fill(-1),uv={array:new Float32Array(count*2)};
  const position={x:0,z:0,set(x,y,z){this.x=x;this.z=z}};
  const geometry={attributes:{position:{count,getX:k=>k,getZ:k=>-k,setY:(k,y)=>h[k]=y},uv},
    index:{array:new Uint16Array(1)},computeVertexNormals(){draws++},computeBoundingSphere(){}};
  const S={far:{position,geometry},terrainGrid:{},farReady:true,farBaseIndex:[0]};
  const refresh=vm.runInNewContext(section(src,'function refreshCityBackdrop(','function syncCityBackdropCoverage(')+
    'refreshCityBackdrop',{TILE:160,performance:{now:()=>now+=2},nzSceneRange(){},updateNzRange(){},
      imageryMerc:(x,z)=>[x,z],refreshCitySkyline(){},syncCityBackdropCoverage(){},
      cityApi:{terrain(x,z){calls++;return x-z}},
      window:{IMAGERY:{ok:true,farReady:()=>ready,backdropSlide(){slides++}}}});
  refresh(S,550,25);
  assert.equal(calls,128);
  ready=true;
  for(let i=0;i<8&&!draws;i++){
    const start=calls;
    assert.equal(position.x,0);
    assert.equal(h[0],-1);
    assert.equal(slides,0);
    refresh(S,555,25);
    assert.ok(calls-start<=128);
  }
  assert.equal(draws,1);
  assert.equal(slides,1);
  assert.equal(position.x,480);
  assert.equal(S.pendingFar,null);
  for(let i=0;i<count;i++){
    assert.equal(h[i],480+2*i);
    assert.equal(uv.array[2*i],480+i);
    assert.equal(uv.array[2*i+1],i?-i:0);
  }
});

test('an intercity request spanning a track swap retries on the new graph without forcing expansion',async()=>{
  const roads=[{w:4,lanes:1,_start:0,_end:2}],samples=[0,10,20].map(x=>({road:0,p:{x,y:0,z:0}}));
  const track={roam:true,cityMap:true,cityId:'nz',nation:'nz',samples,roads,junctionBySample:new Map()};
  const replacement={...track},game={track,car:{position:{x:20,y:0,z:0}}};
  let plans=0,expansions=0;
  const nz={async navPlan(){
    const origin=game.track;
    if(++plans===1)game.track=replacement;
    return {track:origin,path:[0,2],continuation:{distance:32000,points:[]}};
  },navEnsure(){expansions++}};
  const ctx={game,window:{},RallyRuntime:{routeTime},NATIONS:{nz},ROAM:{pois:[]},ROAM_ROADS:roads,STAGES:[],
    cityNearest:x=>({index:0,distance:x>1000?Infinity:0}),navBuildRibbon(){},t:x=>x,
    lerp:(a,b,t)=>a+(b-a)*t,smooth:t=>t*t*(3-2*t)};
  const roam=createRoamNav({game,window:{},NATIONS:{nz},ROAM:{pois:[]},ROAM_ROADS:roads,
    cityNearest:ctx.cityNearest,navBuildRibbon:ctx.navBuildRibbon,t:ctx.t});
  const nav=roam.nav,navSetTarget=roam.navSetTarget;
  ctx.navSetTarget=navSetTarget;ctx.nav=nav;
  await ctx.navSetTarget(40000,0,'Auckland',false,-1,0);
  assert.equal(plans,2);
  assert.equal(expansions,0);
  assert.equal(nav.active,true);
  assert.equal(nav.ptr,2);
  assert.equal(nav.expanding,null);
});

test('NZ throttles terrain jobs under pressure and restores the current quality radius',()=>{
  const {ctx,old,stream}=setup();
  old.nation='nz';
  ctx.settings={quality:'high'};
  ctx.demo={line:false};
  const radius={value:560};
  Object.assign(stream,{pcx:160,pcz:160,wx:160,wz:160,budget:6,baseView:560,view:560,lastView:560,detailRadius:radius});
  const windows=[];
  ctx.streamWants=s=>windows.push(s.view);
  ctx.streamSweep=ctx.streamQueue=ctx.streamRunJobs=ctx.syncCityBackdropCoverage=()=>{};
  ctx.game.reduceDistance=true;
  ctx.streamTick();
  assert.equal(radius.value,476);
  assert.equal(stream.deadline,2.4);
  ctx.settings.quality='low';
  ctx.streamTick();
  assert.equal(radius.value,392*.85);
  ctx.game.reduceDistance=false;
  ctx.streamTick();
  assert.equal(stream.deadline,3.4);
  assert.equal(radius.value,392);
  assert.deepEqual(windows,[476,392*.85,392]);
});

test('NZ satellite requests back off during overload and resume after recovery',()=>{
  const src=read('world/063-imagery.js');
  const starts=[];
  const game={track:{nation:'nz'},race:{state:'racing'},reduceDistance:true};
  const imageryInflight=new Map();
  const ctx={game,imageryPhone:false,imageryInflight,imageryUploads:new Set(),imageryFar:null,
    imageryJobs:Array.from({length:20},(_,i)=>({entry:i+1})),
    imageryKey:e=>e,imageryPriority:j=>j.entry,imageryBitmaps:new Map(),
    imageryMiss:new Set(),imageryRetryAt:new Map(),performance:{now:()=>0},
    imageryDecode(e){starts.push(e);imageryInflight.set(e,true)}};
  const pump=vm.runInNewContext(section(src,'function imageryPump(','// ---------- 远景底图')+'imageryPump',ctx);
  for(let i=0;i<10;i++)pump();
  assert.deepEqual(starts,[1,2,3,4,5,6]);
  game.reduceDistance=false;
  pump();
  assert.equal(starts.length,8);
});

test('phone low quality retains a 300 metre terrain radius even during load shedding',()=>{
  const {ctx,old,stream}=setup();
  old.nation='nz';
  ctx.settings={quality:'low'};
  ctx.isPhone=true;
  ctx.demo={line:false};
  Object.assign(stream,{pcx:160,pcz:160,wx:160,wz:160,budget:6,baseView:560,view:560,lastView:560,detailRadius:{value:560}});
  ctx.streamWants=ctx.streamSweep=ctx.streamQueue=ctx.streamRunJobs=ctx.syncCityBackdropCoverage=()=>{};
  for(const busy of [false,true]){
    ctx.game.reduceDistance=busy;
    ctx.streamTick();
    assert.equal(stream.view,300);
    assert.equal(stream.detailRadius.value,300);
  }
});

test('replacement tiles see the new landmark beds before sampling terrain',async()=>{
  const {ctx,stream,old,track,api}=setup();
  let builds=0,tiles=0;
  const bed=y=>y-.25;
  api.prepareOverlays=()=>{
    assert.equal(ctx.game.track,track);
    assert.equal(ctx.cityApi,api);
    track.lotBeds=[bed];
    builds++;
  };
  ctx.buildTile=function*(ix,iz){
    assert.equal(ctx.game.track.lotBeds[0],bed);
    tiles++;
    return {ix,iz,h:[bed(116)]};
  };
  const next=await ctx.prepareStreamWindow(track,api,()=>true,null,true);
  assert.equal(builds,1);
  assert.ok(tiles>0);
  assert.equal(next.tiles.get('0,0').h[0],115.75);
  assert.equal(ctx.stream,stream);
  assert.equal(ctx.game.track,old);
  assert.equal(old.lotBeds,undefined);
});
