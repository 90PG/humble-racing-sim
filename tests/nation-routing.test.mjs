import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {routeGraph,routeLinks,routeDestination,routeContinuation} from '../src/js/world/road-network/route-graph.mjs';
import {playerRoadCost} from '../src/js/world/road-network/player-route.mjs';

const source=readFileSync(new URL('../src/js/world/road-network/061-city.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('function cityNavPath('),source.indexOf('// Three batched strokes'));
const row=(id,points,structure=0)=>[id,0,7,structure,2,0,2,points.flat()];
const graph=(...rows)=>routeGraph(rows,['Road'],()=>0);
function route(layers,from,to,traffic='off'){
  const track=layers[0].track;
  const search=vm.runInNewContext(code+'\ncityNavPath',{
    game:{track},settings:{traffic},RallyRuntime:{playerRoadCost},ROAM_ROADS:track.roads
  });
  return search(from,to,null,layers);
}

test('only matching ways can transfer from projected survey endpoints to integer trunk vertices',()=>{
  const local=graph(row(4,[[.3,.3,0,30],[10.45,.5,0,31]]));
  const trunk=graph(row(4,[[0,0,0,1],[10,0,0,2]]));
  assert.deepEqual([...routeLinks(local,trunk)],[[0,0],[1,1]]);
  assert.deepEqual([...routeLinks(local,trunk,false,x=>x>5)],[[1,1]]);
  assert.equal(routeLinks(local,graph(row(5,[[0,0,0,30],[10,0,0,31]]))).size,0);
  assert.equal(routeLinks(local,graph(row(4,[[0,0,0,30],[10,0,0,31]],1))).size,0);
  assert.equal(routeLinks(local,graph(row(4,[[0,2,0,30],[10,2,0,31]]))).size,0);
});

test('the route keeps bends and ends at the selected point partway along a street',()=>{
  const local=graph(row(4,[[0,0,0,20],[10,0,0,21]]));
  const trunk=graph(row(4,[[0,0,0,1],[10,0,0,2]]),
    row(7,[[10,0,0,2],[16,8,0,0],[22,0,0,3]]));
  const streets=graph(row(7,[[10,0,0,20],[16,8,0,0],[22,0,0,21]]),
    row(8,[[22,0,0,21],[22,100,0,22]]));
  const layers=[{track:local,links:routeLinks(local,trunk,false,x=>x>5)},
    {track:trunk,links:routeLinks(streets,trunk,true)},{track:streets}];
  for(const z of [15,50,65,100]){
    const dest=routeDestination(streets,23,z);
    assert.equal(dest.distance,1);
    const paths=route(layers,0,dest.index);
    assert.deepEqual(Array.from(paths[0]),[0,1]);
    const result=routeContinuation(layers,paths,dest);
    assert.deepEqual(result.points,[{x:10,z:0},{x:16,z:8},{x:22,z:0},{x:22,z}]);
    assert.equal(result.distance,20+z);
    assert.ok(Number.isFinite(result.seconds)&&result.seconds>0);
    assert.equal(result.way,8);
  }
  local.reports={segments:new Map([[0,{closed:true}]])};
  assert.equal(route(layers,0,3,'live'),null);
});

test('distant roads respect junction coordinates, deck heights and direction of travel',()=>{
  for(const [x,y] of [[11,0],[10,4]]){
    const t=graph(row(1,[[0,0,0,1],[10,0,0,2]]),row(2,[[x,0,y,2],[20,0,y,3]]));
    assert.equal(route([{track:t}],0,3),null);
  }
  const t=graph(row(1,[[0,0,0,1],[10,0,0,2]]),row(2,[[0,0,4,3],[10,0,4,4]],1));
  assert.equal(routeDestination(t,5,0,4).road.id,2);
  assert.equal(routeDestination(t,5,0,0).road.id,1);
  const dest=routeDestination(t,2,0);
  const tail=routeContinuation([{}, {track:t}],[[],[1,0]],dest);
  assert.equal(tail.distance,8);
  assert.deepEqual(tail.points,[{x:10,z:0},{x:2,z:0}]);
});
