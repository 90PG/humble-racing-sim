import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installTrafficScenes,restoreTrafficScene} from './fixtures/traffic-scene.mjs';

function fixture(){
  const road={id:1,rank:3},edge={from:0,to:1,road,dir:1,lane:0,start:0,end:40,origin:{x:0,z:0},length:40,fx:0,fz:1,limit:50};
  const sign={at:20,h:{stop:true}},node={id:7,at:20,width:3,point:{x:0,y:0,z:20},edge,sign};
  const path={edges:[edge],points:[{x:0,y:0,z:0,at:0,cap:7,edge},{x:0,y:0,z:40,at:40,cap:0,edge}],nodes:[node],signs:[sign],changes:[],length:40};
  const a={id:1,path,edge,x:0,y:0,z:10,at:10,ptr:0,speed:0,gap:Infinity,pace:1};
  const b={...a,id:2,z:20,at:20,path:{...path}};
  a.nodeSpace={path,lane:b.path,car:b,start:10,stop:19,until:30,phase:'reverse',elapsed:.2,giveWay:sign};
  b.linkWait={path:b.path,node,at:21};
  return {cars:[a,b],players:[{id:-2,seat:1,x:5,y:0,z:6,speed:0,fx:0,fz:1,halfLength:2,halfWidth:1,crossing:{id:7,exit:9}}],
    track:{roads:Object.assign([],{9:road}),signalStops:new Map([[1,new Set([{controller:0,axes:2,phase:1,fx:0,fz:1,sx:0,sz:25}])]]),reports:{segments:new Map([[0,{closed:true}]])}},tick:600};
}

test('queue scenes preserve routes, controls, people, Infinity and permission identities through JSON',()=>{
  globalThis.window={};
  try{
    installTrafficScenes();
    const input=fixture(),saved=window.captureTrafficScene(input);
    const {cars,players,track,tick}=restoreTrafficScene(JSON.parse(JSON.stringify(saved)));
    assert.equal(tick,600);
    assert.equal(cars[0].gap,Infinity);
    assert.equal(cars[0].path.nodes[0].edge,cars[0].path.edges[0]);
    assert.equal(cars[0].path.nodes[0].sign,cars[0].path.signs[0]);
    assert.equal(cars[0].nodeSpace.car,cars[1]);
    assert.equal(cars[0].nodeSpace.lane,cars[1].path);
    assert.equal(cars[0].nodeSpace.giveWay,cars[1].path.signs[0]);
    assert.equal(cars[1].linkWait.node,cars[1].path.nodes[0]);
    assert.equal(cars[0].edge.road,cars[1].edge.road);
    assert.equal(track.roads[9],cars[0].edge.road);
    assert.deepEqual(players,input.players);
    assert.deepEqual([...track.signalStops.get(1)], [...input.track.signalStops.get(1)]);
    const old={...saved,signals:[[1,{}]]};
    assert.throws(()=>restoreTrafficScene(old),/signal/i);
    assert.deepEqual([...track.reports.segments], [...input.track.reports.segments]);
    assert.notEqual(cars[0].path,input.cars[0].path);
  }finally{delete globalThis.window}
});

test('fixed queue replay requires physical progress or a real arrival and keeps the recording unchanged',async()=>{
  const {replayQueue}=await import('./fixtures/replay-queue.mjs');
  globalThis.window={};
  try{
    installTrafficScenes();
    const input=fixture();
    const c=input.cars[0];
    input.cars=[c];
    c.nodeSpace=null;
    Object.assign(c,{speed:2,still:0,type:'zc31s',halfLength:1.95,halfWidth:.85,
      fx:0,fz:1,yaw:0,limit:50,at:37,z:37});
    c.path.nodes=[];c.path.signs=[];
    c.path.points[1].cap=7;
    Object.assign(c.edge,{index:0});
    input.track.signalStops.clear();
    const blocked=window.captureTrafficScene(input);
    assert.equal(replayQueue({scene:blocked,ids:[1]}).cleared,false);
    input.track.reports.segments.clear();
    const scene=window.captureTrafficScene(input);
    const original=JSON.stringify(scene);
    const result=replayQueue({scene,ids:[1]});
    assert.ok(result.cleared&&result.steps<120);
    assert.equal(result.movements[0].arrived,true);
    assert.ok(result.movements[0].metres>2.6&&result.movements[0].metres<3);
    assert.equal(JSON.stringify(scene),original);
    assert.throws(()=>replayQueue({scene,ids:[77]}),/missing/i);
    assert.throws(()=>replayQueue({ids:[1]}),/scene/i);
  }finally{delete globalThis.window}
});

test('two loaded sections of one way keep distinct road objects during replay',()=>{
  globalThis.window={};
  try{
    installTrafficScenes();
    const input=fixture(),second=input.cars[1];
    const edge={...second.edge,road:{...second.edge.road,structure:1}};
    second.edge=edge;
    second.path.edges=[edge];
    second.path.nodes=second.path.nodes.map(n=>({...n,edge}));
    second.path.points=second.path.points.map(p=>({...p,edge}));
    second.linkWait.node=second.path.nodes[0];
    const {cars,track}=restoreTrafficScene(window.captureTrafficScene(input));
    assert.notEqual(cars[0].edge.road,cars[1].edge.road);
    assert.equal(cars[1].edge.road.structure,1);
    assert.equal(track.roads[9],cars[0].edge.road);
  }finally{delete globalThis.window}
});
