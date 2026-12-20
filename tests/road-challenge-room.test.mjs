import test from 'node:test';
import assert from 'node:assert/strict';
import {localRelay,road} from './fixtures/room-relay.mjs';

async function roadRoomWithTwoDrivers(t){
  const open=await localRelay(t,{RELAY_ROAD_CAPACITY:'4'}),h=await open();
  const created=await h.ask({...road,t:'create',capacity:4},'created');
  const b=await open();
  const joined=await b.ask({...road,t:'join',code:created.code},'joined');
  const build=road.build;
  h.send({t:'ready',version:joined.version,build,ready:true});
  const ready=await h.get('members',m=>m.list.length===2&&m.list.find(p=>p.id===1)?.ready);
  b.send({t:'ready',version:ready.version,build,ready:true});
  const both=await h.get('members',m=>m.list.length===2&&m.list.every(p=>p.ready));
  const preparing=await h.ask({t:'prepare',version:both.version},'prepare');
  await b.get('prepare',m=>m.round===preparing.round);
  h.send({t:'loaded',round:preparing.round,version:preparing.version,build});
  b.send({t:'loaded',round:preparing.round,version:preparing.version,build});
  await h.get('start',m=>m.round===preparing.round);
  await b.get('start',m=>m.round===preparing.round);
  return {open,h,b,code:created.code,round:preparing.round,build};
}

test('host starts the preset and active challenge is present in a late room snapshot',async t=>{
  const {open,h,b,code,round,build}=await roadRoomWithTwoDrivers(t);
  assert.equal((await b.ask({t:'roadChallenge',round,action:'start',id:'harbour-sprint',tick:0},'err')).reason,'host');
  assert.equal((await h.ask({t:'roadChallenge',round,action:'start',id:'unknown',tick:0},'err')).reason,'config');
  assert.equal((await h.ask({t:'roadChallenge',round,action:'start',id:'harbour-sprint',tick:-1},'err')).reason,'config');

  const started=await h.ask({t:'roadChallenge',round,action:'start',id:'harbour-sprint',tick:0},'roadChallengeState');
  await b.get('roadChallengeState',m=>m.challenge?.phase==='active');
  assert.equal(started.challenge.id,'harbour-sprint');
  assert.deepEqual(started.challenge.participants.map(p=>[p.id,p.ai]),[[1,false],[2,false],['ai-1',true]]);

  const late=await open();
  const guest=await late.ask({...road,t:'join',code},'joined');
  assert.equal(guest.pending,true);
  assert.equal(guest.room.challenge.phase,'active');
  assert.equal(guest.room.challenge.round,round);
  assert.equal((await late.ask({t:'roadChallenge',round,action:'join'},'err')).reason,'state');

  late.send({t:'roadReady',round,build,tick:12,base:1});
  await h.get('roadReady',m=>m.id===guest.id);
  await h.ask({t:'roadAdmit',round,id:guest.id},'members');
  await late.get('members',m=>m.list.some(p=>p.id===guest.id&&p.loaded));
  const waiting=await late.ask({t:'roadChallenge',round,action:'join'},'roadChallengeState');
  assert.deepEqual(waiting.challenge.waiting,[guest.id]);
  await h.get('roadChallengeState',m=>m.challenge?.waiting.includes(guest.id));
});

test('host timing records only configured human and racing AI participants',async t=>{
  const {h,b,round}=await roadRoomWithTwoDrivers(t);
  await h.ask({t:'roadChallenge',round,action:'start',id:'harbour-sprint',tick:0},'roadChallengeState');
  await b.get('roadChallengeState');

  assert.equal((await b.ask({t:'roadChallenge',round,action:'participant-start',id:2},'err')).reason,'host');
  await h.ask({t:'roadChallenge',round,action:'participant-start',id:1},'roadChallengeState');
  for(const elapsed of [2,4,6,8,10,12]) await h.ask({t:'roadChallenge',round,action:'tick',elapsed},'roadChallengeState');
  let state=await h.ask({t:'roadChallenge',round,action:'participant-finish',id:1},'roadChallengeState');
  assert.deepEqual(state.challenge.results,[{id:1,ai:false,time:12}]);

  await h.ask({t:'roadChallenge',round,action:'participant-start',id:2},'roadChallengeState');
  for(const elapsed of [14,16,18,19]) await h.ask({t:'roadChallenge',round,action:'tick',elapsed},'roadChallengeState');
  state=await h.ask({t:'roadChallenge',round,action:'participant-finish',id:2},'roadChallengeState');
  assert.deepEqual(state.challenge.results.map(row=>[row.id,row.ai,row.time]),[[1,false,12],[2,false,7]]);

  state=await h.ask({t:'roadChallenge',round,action:'participant-start',id:'ai-1'},'roadChallengeState');
  assert.equal(state.challenge.participants.find(row=>row.ai).startedAt,19);
  for(const elapsed of [21,22]) await h.ask({t:'roadChallenge',round,action:'tick',elapsed},'roadChallengeState');
  state=await h.ask({t:'roadChallenge',round,action:'participant-finish',id:'ai-1'},'roadChallengeState');
  assert.deepEqual(state.challenge.results.map(row=>[row.id,row.ai,row.time]),[
    [1,false,12],[2,false,7],['ai-1',true,3]
  ]);
  assert.equal(state.challenge.phase,'finished');
  assert.equal(state.challenge.finishReason,'all-finished');
  assert.equal((await h.ask({t:'roadChallenge',round,action:'participant-finish',id:1},'err')).reason,'state');
});

test('challenge rejects stale rounds, invalid clock jumps and duplicate or post-finish actions',async t=>{
  const {h,round}=await roadRoomWithTwoDrivers(t);
  assert.equal((await h.ask({t:'roadChallenge',round:round-1,action:'start',id:'harbour-sprint',tick:0},'err')).reason,'round');
  await h.ask({t:'roadChallenge',round,action:'start',id:'harbour-sprint',tick:0},'roadChallengeState');
  assert.equal((await h.ask({t:'roadChallenge',round,action:'tick',elapsed:3},'err')).reason,'config');
  await h.ask({t:'roadChallenge',round,action:'participant-start',id:1},'roadChallengeState');
  assert.equal((await h.ask({t:'roadChallenge',round,action:'participant-start',id:1},'err')).reason,'state');
  await h.ask({t:'roadChallenge',round,action:'finish',reason:'timeout'},'roadChallengeState');
  assert.equal((await h.ask({t:'roadChallenge',round,action:'tick',elapsed:1},'err')).reason,'state');
  assert.equal((await h.ask({t:'roadChallenge',round,action:'finish',reason:'timeout'},'err')).reason,'state');
});
