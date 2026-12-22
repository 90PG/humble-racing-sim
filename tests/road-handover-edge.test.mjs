import test from 'node:test';
import assert from 'node:assert/strict';
import {localRelay,road} from './fixtures/room-relay.mjs';

async function setup(t,count=2){
  const open=await localRelay(t,{RELAY_ROAD_CAPACITY:'4',RELAY_RESUME_MS:'250'});
  const h=await open(), created=await h.ask({...road,t:'create',handover:1,capacity:4},'created');
  const peers=[{client:h,...created}];
  for(let i=1;i<count;i++){
    const client=await open();
    peers.push({client,...await client.ask({...road,t:'join',code:created.code},'joined')});
  }
  const {version}=await h.get('members',m=>m.list.length===count);
  for(const p of peers)p.client.send({t:'ready',version,build:road.build,ready:true});
  await h.get('members',m=>m.list.length===count&&m.list.every(p=>p.ready));
  const {round}=await h.ask({t:'prepare',version},'prepare');
  for(const p of peers)p.client.send({t:'loaded',version,round,build:road.build});
  await Promise.all(peers.map(p=>p.client.get('start')));
  return {open,peers,round,code:created.code};
}

test('removing the last unfinished challenge participant completes the challenge',async t=>{
  const {peers:[a,b],round}=await setup(t);
  const host=a.client;
  await host.ask({t:'roadChallenge',round,action:'start',id:'harbour-sprint',tick:0},'roadChallengeState');
  for(const id of [b.id,'ai-1']){
    await host.ask({t:'roadChallenge',round,action:'participant-start',id},'roadChallengeState');
    await host.ask({t:'roadChallenge',round,action:'participant-finish',id},'roadChallengeState');
  }
  host.send({t:'leave'});
  const changed=await b.client.get('hostChanged');
  assert.equal(changed.room.challenge.phase,'finished');
  assert.equal(changed.room.challenge.finishReason,'all-finished');
});
