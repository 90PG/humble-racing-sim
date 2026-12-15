import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nzBackdropGrid} from '../src/js/world/streaming/nz-backdrop.mjs';

const read=file=>readFileSync(new URL('../src/js/world/streaming/'+file+'.js',import.meta.url),'utf8');
const backdrop=read('232-stream-backdrop'),manager=read('230-stream-manager'),tile=read('212-stream-tile');

test('narrow forks share drawn faces with the road bed and leave merged junctions and decks alone',()=>{
  const samples=[];
  for(let road=0;road<2;road++)for(let j=0;j<6;j++){
    samples.push({road,p:{x:j*2,y:20,z:j*road*2},w:4,r:{x:0,z:1}});
  }
  const roads=[{_start:0,_end:5,structure:0},{_start:6,_end:11,structure:0}];
  const group=[6,0];
  const track={samples,roads,nation:'nz',junctionBySample:new Map(group.map(k=>[k,group])),spatial:{maxSpan:2},width:4};
  const deck=read('210-stream-road-deck');
  const bedFaces=[];
  const {fork,build}=new Function('game','bedFaces',[
    'const ROAM_ROADS=game.track.roads,TILE=160,cityRoadHeight=s=>s.p.y;',
    'const citySamplesNear=()=>[0,6],cityOuterHalfWidth=()=>2,cityShoulderDrop=()=>0;',
    'const tileWorkerAvailable=()=>false,RallyRuntime={nzRoadBed:()=>({edge(){},face(...p){bedFaces.push(p)},finish(){}})};',
    deck.slice(0,deck.indexOf('function* buildRoadChunk')),
    tile.slice(tile.indexOf('function* cityBedMeshSteps('),tile.indexOf('function tileHeightAt(')),
    'return {fork:cityForkPavement,build:cityBedMeshSteps}'
  ].join('\n'))({track},bedFaces);
  const drawn=[];
  fork(0,(_,a,b,c,d)=>drawn.push([...a,...c,...b],[...b,...c,...d]));
  assert.equal(drawn.length,8,'stop before the island is 10 m wide');
  assert.ok(build({x0:0,z0:0}).next().done);
  assert.deepEqual(bedFaces.slice(0,drawn.length),drawn);
  const forbid=()=>assert.fail('duplicate or invalid pavement');
  fork(6,forbid);
  for(const [target,key] of [[samples[0],'patch'],[samples[6],'boundary'],[samples[2],'deck'],
                             [roads[1],'datum'],[roads[0],'structure'],[samples[0],'roundabout']]){
    const before=target[key];
    target[key]=true;
    fork(0,forbid);
    target[key]=before;
  }
});

test('a visible terrain tile masks its backdrop until eviction, even during decoration',()=>{
  const grid=nzBackdropGrid(160,true);
  const index={array:grid.indices.slice()};
  const stream={terrainGrid:grid,farBaseIndex:grid.indices,farCoverageDirty:true,
    far:{position:{x:0,z:0},geometry:{index}},tiles:new Map(),chunks:new Map(),view:400,wantTiles:new Set()};
  const {sync,sweep,height,key}=new Function('stream',[
    'const TILE=160,game={track:{nation:"nz"}},syncCitySkyline=()=>{},fitNzBackdropEdges=()=>{},tileUnload=()=>{};',
    tile.slice(tile.indexOf('const tileKey='),tile.indexOf('function tileFine(')),
    tile.slice(tile.indexOf('function tileHeightAt('),tile.indexOf('function tileUnload(')),
    manager.slice(manager.indexOf('function streamSweep('),manager.indexOf('function streamTick(')),
    backdrop.slice(backdrop.indexOf('function syncCityBackdropCoverage('),backdrop.indexOf('function fitNzBackdropEdges(')),
    'return {key:tileKey,sync:syncCityBackdropCoverage,sweep:streamSweep,height:tileHeightAt};'
  ].join('\n'))(stream);
  const item={ix:-1,iz:0,job:{}},start=grid.cells.get(-100),original=grid.indices.slice(start,start+96);
  stream.tiles.set(key(-1,0),item);
  sync(stream);
  assert.equal(height(-12,15),null);
  assert.deepEqual(index.array.slice(start,start+96),original);
  item.partial={ix:-1,iz:0,x0:-160,z0:0,h:new Float32Array(4).fill(12),div:1,cell:160};
  stream.farCoverageDirty=true;
  sync(stream);
  assert.equal(height(-12,15),12);
  assert.equal(new Set(index.array.slice(start,start+96)).size,1);
  assert.equal(index.array[start-1],grid.indices[start-1]);
  assert.equal(index.array[start+96],grid.indices[start+96]);
  sweep(stream,1000,1000);
  assert.ok(!stream.tiles.size&&stream.farCoverageDirty);
  sync(stream);
  assert.deepEqual(index.array,grid.indices);
});
