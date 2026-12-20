import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficPose} from '../src/js/world/road-network/traffic-route.mjs';

function longRoute(id,x){
  const road={id,rank:3},edges=[],points=[];
  let reads=0;
  for(let i=0;i<1024;i++){
    const from=i+id*2000,start=i*10;
    const edge={road,dir:1,limit:50,from,to:from+1,start,get end(){reads++;return start+10}};
    edges.push(edge);
    points.push({x,y:0,z:start,at:start,edge,cap:10});
  }
  const car={id,at:9900,pace:1,speed:0,still:0,waited:0,halfLength:2.25,halfWidth:.9,
    path:{edges,points,signs:[],changes:[],nodes:[],length:points.at(-1).at}};
  trafficPose(car);
  return {car,reads:()=>reads};
}
test('look-ahead and shared exits skip completed segments even on long trips',()=>{
  const a=longRoute(1,0),b=longRoute(2,5);
  Object.assign(b.car.path.edges[992],{from:2992,to:2993});
  advanceTraffic([a.car,b.car],[],{},0,1/60);
  assert.equal(b.car.reason,'yield');
  assert.equal(a.car.reason,'');
  assert.ok(a.reads()+b.reads()<100,'segment end reads '+(a.reads()+b.reads()));
});
test('a closure at the exact end of a segment is still in range, including after reversing',()=>{
  const {car}=longRoute(1,0);
  const closed={reports:{segments:new Map([[2989,{closed:true}]])}};
  for(const delta of [0,.01,0,-.01]){
    car.at=9900+delta;
    trafficPose(car);
    advanceTraffic([car],[],closed,0,1/60);
    assert.equal(car.reason,delta>0?'':'closure');
  }
});
