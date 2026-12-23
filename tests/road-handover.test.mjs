import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {localRelay,road} from './fixtures/room-relay.mjs';

async function setup(t,count=3,sharedOpen){
  const open=sharedOpen??await localRelay(t,{RELAY_ROAD_CAPACITY:'4',RELAY_RESUME_MS:'120'});
  const peers=[];
  const host=await open();
  const created=await host.ask({...road,t:'create',handover:1,capacity:4},'created');
  peers.push({client:host,...created});
  for(let i=1;i<count;i++){
    const client=await open();
    peers.push({client,...await client.ask({...road,t:'join',code:created.code},'joined')});
  }
  const members=await host.get('members',m=>m.list.length===count);
  const version=members.version;
  for(const p of peers)p.client.send({t:'ready',version,build:road.build,ready:true});
  await host.get('members',m=>m.list.length===count&&m.list.every(p=>p.ready));
  const {round}=await host.ask({t:'prepare',version},'prepare');
  for(const p of peers)p.client.send({t:'loaded',version,round,build:road.build});
  await Promise.all(peers.map(p=>p.client.get('start')));
  return {open,peers,round,code:created.code};
}

test('active host departure transfers ownership in order and last departure removes room',async t=>{
  const {open,peers:[a,b,c],round,code}=await setup(t);
  a.client.send({t:'leave'});
  const changed=await b.client.get('hostChanged');
  assert.equal(changed.hostId,b.id);
  assert.equal(changed.previousHost,a.id);
  assert.equal(changed.hostTerm,2);
  assert.equal(changed.standbyId,c.id);
  assert.equal(changed.round,round);
  assert.equal(changed.state,'racing');
  assert.equal(changed.room.hostId,b.id);
  assert.ok(changed.list.some(p=>p.id===b.id&&p.host));
  await c.client.get('members',m=>m.list.some(p=>p.id===b.id&&p.host));
  b.client.send({t:'leave'});
  const next=await c.client.get('hostChanged',m=>m.hostTerm>changed.hostTerm);
  assert.equal(next.hostId,c.id);
  assert.equal(next.hostTerm,3);
  assert.equal(next.standbyId,0);
  c.client.send({t:'leave'});
  const outsider=await open();
  assert.equal((await outsider.ask({t:'inspect',code},'err')).reason,'missing');
});

test('voluntary leave sends the final snapshot before election even inside the throttle period',async t=>{
  const {peers:[a,b,c],round}=await setup(t);
  const frame={t:'hostSave',round,hostTerm:1,to:b.id,data:{v:1,tick:120}};
  a.client.send(frame);
  await b.client.get('hostSave',m=>m.data.tick===120);
  a.client.send({...frame,t:'leave',data:{v:1,tick:121}});
  const last=await b.client.get('hostSave',m=>m.data.tick===121);
  assert.equal(last.hostTerm,1);
  const next=await b.client.get('hostChanged');
  assert.equal(next.hostId,b.id);
  await c.client.get('hostChanged');
  assert.equal(c.client.messages.some(m=>m.t==='hostSave'),false);
});

test('host gets a reserved reconnect window, then old ticket cannot revive authority',async t=>{
  const {open,peers:[a,b],round,code}=await setup(t,2);
  a.client.ws.close(4000);
  await b.client.get('members',m=>m.list.some(p=>p.id===a.id&&p.away));
  assert.equal(b.client.messages.some(m=>m.t==='hostChanged'),false);
  const changed=await b.client.get('hostChanged');
  assert.equal(changed.hostId,b.id);
  assert.equal(changed.previousHost,a.id);
  assert.equal(changed.round,round);
  const old=await open();
  await old.ask({...road,t:'resume',code,id:a.id,ticket:a.ticket},'resumeDenied');
});

test('hostSave goes only to the current standby and rejects guest authority',async t=>{
  const {peers:[a,b,c],round}=await setup(t);
  const save={t:'hostSave',round,hostTerm:1,to:b.id,data:{tick:42,cars:[1,2]}};
  assert.equal((await c.client.ask(save,'err')).reason,'host');
  assert.equal((await a.client.ask({...save,hostTerm:2},'err')).reason,'stale');
  // A crossed membership update can change the standby mid-flight. An
  // outdated destination is ignored and never receives a private frame.
  a.client.send({...save,to:c.id});
  a.client.send(save);
  assert.deepEqual(await b.client.get('hostSave'),save);
  await new Promise(resolve=>setTimeout(resolve,50));
  assert.equal(c.client.messages.some(m=>m.t==='hostSave'),false);
});

test('only the current standby can confirm the pending snapshot once',async t=>{
  const {peers:[a,b,c],round}=await setup(t);
  const save={t:'hostSave',round,hostTerm:1,to:b.id,data:{v:1,tick:42,seq:7}};
  const ack={t:'hostSaved',round,hostTerm:1,seq:7};
  a.client.send(save);
  assert.deepEqual(await b.client.get('hostSave'),save);
  c.client.send(ack);
  b.client.send({...ack,seq:8});
  b.client.send({...ack,hostTerm:2});
  b.client.send({...ack,round:round+1});
  await new Promise(resolve=>setTimeout(resolve,50));
  assert.equal(a.client.messages.some(m=>m.t==='hostSaved'),false);
  b.client.send(ack);
  assert.deepEqual(await a.client.get('hostSaved'),{...ack,id:b.id});
  b.client.send(ack);
  c.client.send(ack);
  await new Promise(resolve=>setTimeout(resolve,50));
  for(const p of [a,b,c])assert.equal(p.client.messages.some(m=>m.t==='hostSaved'),false);
  assert.equal(c.client.messages.some(m=>m.t==='hostSave'),false);
});

test('host resumes within the reserved window without changing term',async t=>{
  const {open,peers:[a,b],code}=await setup(t,2);
  a.client.ws.close(4000);
  await b.client.get('members',m=>m.list.some(p=>p.id===a.id&&p.away));
  const replacement=await open();
  const resumed=await replacement.ask({...road,t:'resume',code,id:a.id,ticket:a.ticket},'resumed');
  assert.equal(resumed.room.hostId,a.id);
  assert.equal(resumed.room.hostTerm,1);
  assert.notEqual(resumed.ticket,a.ticket);
  assert.equal(b.client.messages.some(m=>m.t==='hostChanged'),false);
});

test('offline standby is skipped for the next online loaded driver',async t=>{
  const {peers:[a,b,c]}=await setup(t);
  b.client.ws.close(4000);
  await a.client.get('members',m=>m.list.some(p=>p.id===b.id&&p.away));
  a.client.send({t:'leave'});
  const changed=await c.client.get('hostChanged');
  assert.equal(changed.hostId,c.id);
  assert.equal(changed.previousHost,a.id);
});

test('a loaded guest can resume and become host after all connections drop',async t=>{
  const {open,peers:[a,b],code}=await setup(t,2);
  b.client.ws.close(4000);
  await a.client.get('members',m=>m.list.some(p=>p.id===b.id&&p.away));
  a.client.send({t:'leave'});
  const resumed=await open();
  await resumed.ask({...road,t:'resume',code,id:b.id,ticket:b.ticket},'resumed');
  const changed=await resumed.get('hostChanged');
  assert.equal(changed.hostId,b.id);
  assert.equal(changed.previousHost,a.id);
});

test('paused road state and weather authority survive handover',async t=>{
  const {peers:[a,b],round}=await setup(t,2);
  await a.client.ask({t:'hostPause',round,paused:true},'hostPause');
  a.client.send({t:'leave'});
  const changed=await b.client.get('hostChanged');
  assert.equal(changed.paused,true);
  const env=await b.client.ask({t:'environment',round,version:changed.version,config:{weather:'rain'},tick:1},'environment');
  assert.equal(env.config.weather,'rain');
  await b.client.ask({t:'hostPause',round,paused:false},'hostPause',m=>!m.paused);
});

test('lobby host departure promotes the next player',async t=>{
  const open=await localRelay(t),a=await open(),b=await open();
  const created=await a.ask({...road,t:'create',handover:1},'created');
  const joined=await b.ask({...road,t:'join',code:created.code},'joined');
  a.send({t:'leave'});
  const changed=await b.get('hostChanged');
  assert.equal(changed.hostId,joined.id);
  assert.equal(changed.state,'lobby');
});

test('loading host departure returns the new host to lobby',async t=>{
  const open=await localRelay(t),a=await open(),b=await open();
  const created=await a.ask({...road,t:'create',handover:1},'created');
  const joined=await b.ask({...road,t:'join',code:created.code},'joined');
  const {version}=await a.get('members',m=>m.list.length===2);
  for(const p of [a,b])p.send({t:'ready',version,build:road.build,ready:true});
  await a.get('members',m=>m.list.length===2&&m.list.every(p=>p.ready));
  await a.ask({t:'prepare',version},'prepare');
  a.send({t:'leave'});
  const changed=await b.get('hostChanged');
  assert.equal(changed.hostId,joined.id);
  assert.equal(changed.state,'lobby');
});

test('late unloaded observer does not displace a reserved loaded driver',async t=>{
  const {open,peers:[a,b,c],code}=await setup(t,3);
  const observer=await open();
  const joined=await observer.ask({...road,t:'join',code},'joined');
  assert.equal(joined.pending,true);
  b.client.ws.close(4000);
  c.client.ws.close(4000);
  await a.client.get('members',m=>m.list.filter(p=>p.away).length===2);
  a.client.send({t:'leave'});
  const back=await open();
  await back.ask({...road,t:'resume',code,id:b.id,ticket:b.ticket},'resumed');
  const changed=await back.get('hostChanged');
  assert.equal(changed.hostId,b.id);
  assert.notEqual(changed.hostId,joined.id);
});

test('simultaneous road rooms isolate identical snapshot sequences and handovers',async t=>{
  const first=await setup(t,2);
  const second=await setup(t,2,first.open);
  const [a,b]=first.peers, [x,y]=second.peers;
  assert.notEqual(first.code,second.code);
  assert.equal(first.round,second.round);
  assert.equal(a.id,x.id);
  assert.equal(b.id,y.id);
  const ack={t:'hostSaved',round:first.round,hostTerm:1,seq:7};
  const save={t:'hostSave',round:first.round,hostTerm:1,to:b.id,data:{seq:7,tick:111}};
  a.client.send(save);
  assert.deepEqual(await b.client.get('hostSave'),save);
  // The same IDs and sequence in the other room have no pending snapshot.
  y.client.send(ack);
  assert.equal((await y.client.ask(save,'err')).reason,'host');
  assert.equal(x.client.messages.some(m=>m.t==='hostSaved'||m.t==='hostSave'),false);
  b.client.send(ack);
  assert.deepEqual(await a.client.get('hostSaved'),{...ack,id:b.id});

  a.client.send({t:'leave'});
  const changed=await b.client.get('hostChanged');
  assert.equal(changed.hostId,b.id);
  assert.equal(changed.hostTerm,2);
  const firstClosed=once(b.client.ws,'close');
  b.client.send({t:'leave'});
  await firstClosed;
  const outsider=await first.open();
  assert.equal((await outsider.ask({t:'inspect',code:first.code},'err')).reason,'missing');
  for(const p of [a,b]){
    const stale=await first.open();
    await stale.ask({...road,t:'resume',code:first.code,id:p.id,ticket:p.ticket},'resumeDenied');
  }

  // The surviving room still accepts its own snapshot and retains its host.
  const otherSave={...save,to:y.id,data:{seq:7,tick:222}};
  x.client.send(otherSave);
  assert.deepEqual(await y.client.get('hostSave'),otherSave);
  y.client.send(ack);
  assert.deepEqual(await x.client.get('hostSaved'),{...ack,id:y.id});
  assert.equal(x.client.messages.some(m=>['hostChanged','closed','hostSave'].includes(m.t)),false);
  assert.equal(y.client.messages.some(m=>['hostChanged','closed'].includes(m.t)),false);
  x.client.send({t:'leave'});
  assert.equal((await y.client.get('hostChanged')).hostId,y.id);
  const secondClosed=once(y.client.ws,'close');
  y.client.send({t:'leave'});
  await secondClosed;
  assert.equal((await outsider.ask({t:'inspect',code:second.code},'err')).reason,'missing');
});
