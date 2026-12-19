import test from 'node:test';
import assert from 'node:assert/strict';
import {districtIndex,departureLoad} from '../src/js/world/road-network/traffic-demand.mjs';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';
import {roomAddresses} from '../src/js/world/road-network/traffic-trips.mjs';
import {lanePath,nearby,roadFixture,player} from './fixtures/traffic-world.mjs';

test('road density uses metres, direction and class, independent of survey sample resolution',()=>{
  for(const step of [2,10]){
    const n=500/step;
    const tr=roadFixture({n,step,more:Array.from({length:12},(_,i)=>[i+2,10+i*35,0,n])});
    const index=districtIndex(tr);
    assert.equal(index({x:240,z:220},4),'urban');
    assert.equal(index({x:2400,z:220},6),'rural');
    assert.equal(index({x:1222,z:2400},1),'rural');
  }
  assert.ok(departureLoad('urban',8)>departureLoad('urban',13));
  assert.ok(departureLoad('suburban',23)<departureLoad('rural',13));
  assert.ok(departureLoad('urban',8,.8)<departureLoad('urban',8));
  assert.ok(Math.abs(departureLoad('rural',23.9999)-departureLoad('rural',0))<.01);
});
function run(count,hour=8){
  const feed=roomAddresses(5);
  feed.register(5,'wellington',Array.from({length:470},(_,i)=>({x:0,z:10*i+10,street:'Test'})));
  let n=74;
  const flow=createTraffic({role:'host',round:5,track:roadFixture(),lanePath,nearby,ready:()=>true,
    addresses:feed.consume,random:()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)});
  const players=Array.from({length:count},(_,i)=>player(i,800,2000));
  for(let i=0;i<120;i++)flow.tickPlayers(1/60,i/60,players,'auto',{hour});
  return {stats:flow.demand.snapshot(),pop:flow.population.map(c=>[c.tripId,c.type,c.origin,c.profileId])};
}
test('overlapping seats do not duplicate demand, missing routes and cooldowns are separate from detail capacity',()=>{
  const one=run(1);
  assert.deepEqual(run(2),one);
  assert.ok(one.pop.length>run(1,23).pop.length);
  const s=one.stats.rural;
  assert.equal(s.sent,one.pop.length);
  assert.equal(s.requests,s.sent+Object.values(s.rejected).reduce((a,b)=>a+b,0));
  assert.equal(Object.values(s.types).reduce((a,b)=>a+b,0),s.sent);
});
