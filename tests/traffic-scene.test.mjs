import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installTrafficScenes,restoreTrafficScene} from './fixtures/traffic-scene.mjs';

function fixture(){
  const road={id:1,rank:3},edge={from:0,to:1,road,dir:1,lane:0,start:0,end:40,origin:{x:0,z:0},length:40,fx:0,fz:1,limit:50};
  const sign={at:20,h:{stop:true}},node={id:7,at:20,width:3,point:{x:0,y:0,z:20},edge,sign};
  const path={edges:[edge],points:[{x:0,y:0,z:0,at:0,cap:7,edge},{x:0,y:0,z:40,at:40,cap:0,edge}],nodes:[node],signs:[sign],changes:[],length:40};
  const a={id:1,path,edge,x:0,y:0,z:10,at:10,ptr:0,speed:0,gap:Infinity,pace:1};
  const b={...a,id:2,z:20,at:20,path:{...path}};
  a.nodeSpace={path,lane:b.path,car:b,start:10,stop:21,until:30,phase:'forward',elapsed:.2};
  b.linkWait={path:b.path,node,at:21};
  return {cars:[a,b],players:[{id:-2,seat:1,x:5,y:0,z:6,speed:0,fx:0,fz:1,halfLength:2,halfWidth:1,crossing:{id:7,exit:9}}],
    track:{roads:Object.assign([],{9:road}),signalStops:new Map([[1,[{controller:0,axes:2,phase:1,fx:0,fz:1,sx:0,sz:25}]]]),reports:{segments:new Map([[0,{closed:true}]])}},tick:600};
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
    assert.equal(cars[1].linkWait.node,cars[1].path.nodes[0]);
    assert.equal(cars[0].edge.road,cars[1].edge.road);
    assert.equal(track.roads[9],cars[0].edge.road);
    assert.deepEqual(players,input.players);
    assert.deepEqual([...track.signalStops], [...input.track.signalStops]);
    assert.deepEqual([...track.reports.segments], [...input.track.reports.segments]);
    assert.notEqual(cars[0].path,input.cars[0].path);
  }finally{delete globalThis.window}
});
