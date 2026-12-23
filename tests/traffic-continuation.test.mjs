import test from 'node:test';
import assert from 'node:assert/strict';
import {lanePath,nearby,roadFixture,player} from './fixtures/traffic-world.mjs';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';
import {trafficPose} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

// Two real resident trips in adjacent lanes on a one-way street. The
// continuation has to join the occupied lane. Reversing the IDs exercises
// both directions using the regular lane selection and steering code.
for(const id of [3,4])for(const event of ['continue','rebind','takeover'])test(
  'a continued trip waits for its new lane, resident '+id+' '+event,()=>{
  const track=roadFixture({oneway:true});
  const create=track=>createTraffic({role:'host',resident:true,track,random:()=>.5,nearby,lanePath,
    ready:()=>true,massOf:()=>1200});
  let flow=create(track),frame=0;
  const step=z=>flow.tickPlayers(1/60,++frame/60,[player(1,0,z)],'busy',{hour:8});
  const row={id,tripId:1,type:'fit08',way:1,x:0,z:302,yaw:0,speed:0,purpose:'home',rid:id,
    ahead:[{index:51,way:1,x:0,z:440}]};
  flow.receiveResidents([row,{...row,id:7-id,rid:7-id,z:280,
    ahead:[{index:54,way:1,x:0,z:690,terminal:true}]}],1);
  step(0);
  let car=flow.cars.find(c=>c.residentId===id),adjacent=flow.cars.find(c=>c.residentId===7-id);
  assert.ok(car?.path&&adjacent?.path);
  const [request]=flow.residentRequests();
  flow.receiveResidents([],2,[{...request,ahead:[{index:64,way:1,x:0,z:680,terminal:true}]}]);
  car.at=car.path.length-.2;car.speed=0;trafficPose(car);
  adjacent.at=car.z-adjacent.path.points[0].z;adjacent.speed=0;trafficPose(adjacent);
  const start={x:car.x,z:car.z};
  assert.equal(Math.abs(car.x-adjacent.x),3.5);
  assert.ok(!footprintContact(car,adjacent));
  const masks=adjacent.edge.lane===0?[7,0]:[0,7];
  track.streets.traffic.lanes=()=>masks;
  for(let i=0;i<600;i++){
    if(i===1&&event!=='continue'){
      const next=roadFixture({oneway:true,prefix:5});
      next.streets.traffic.lanes=()=>masks;
      if(event==='rebind')flow.rebind(next);
      else{
        const save=JSON.parse(JSON.stringify(flow.saveHandover()));
        flow=create(next);
        assert.equal(flow.restoreHandover(save,frame/60),2);
        car=flow.cars.find(c=>c.residentId===id);
        adjacent=flow.cars.find(c=>c.residentId===7-id);
      }
      assert.equal(car.x,start.x);
      assert.equal(car.z,start.z);
    }
    const {x,z}=car;
    step(335);
    assert.ok(flow.cars.includes(car)&&flow.cars.includes(adjacent),'both trips remain visible');
    assert.ok(Math.hypot(car.x-x,car.z-z)<.25,'continuation must not teleport');
    assert.ok(!footprintContact(car,adjacent,.035),'occupied lane');
    if(i===0){
      assert.equal(car.x,start.x);
      assert.equal(car.z,start.z);
      assert.equal(car.leaderId,adjacent.id);
      assert.equal(car.reason,'yield');
    }
  }
  assert.equal(car.anchorIndex,64);
  assert.ok(car.z>start.z+25&&car.z<adjacent.z);
  assert.ok(Math.abs(car.x-adjacent.x)<.01,'the merge must finish');
});
