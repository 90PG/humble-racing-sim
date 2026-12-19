import test from 'node:test';
import assert from 'node:assert/strict';
import {localRelay,road} from './fixtures/room-relay.mjs';
import {roadPublisher} from '../src/js/infrastructure/network/road-codec.mjs';

test('only the host may direct a frame to a member of the same room without broadcasting it',async t=>{
  const open=await localRelay(t,{RELAY_ROAD_CAPACITY:'4'}),h=await open();
  const {code}=await h.ask({...road,t:'create',capacity:4},'created');
  const guests=[];
  for(let i=0;i<3;i++){
    const g=await open();
    const {id}=await g.ask({...road,t:'join',code},'joined');
    guests.push({...g,id});
  }
  assert.equal((await (await open()).ask({...road,t:'join',code},'err')).reason,'full');
  const members=[h,...guests],version=4,build=road.build;
  for(const p of members)p.send({t:'ready',ready:true,build,version});
  await h.get('members',m=>m.list.length===4&&m.list.every(s=>s.ready));
  const {round}=await h.ask({t:'prepare',version},'prepare');
  for(const p of members)p.send({t:'loaded',build,version,round});
  await Promise.all(members.map(p=>p.get('start')));
  const [a,b,c]=guests;
  const frame=new Uint8Array(roadPublisher(round).publish({tick:1,rows:[],environment:{version:5}})[0]);
  const target=id=>Uint8Array.from([2,7,id,...frame]);
  h.send(target(b.id));
  assert.deepEqual((await b.get('bytes')).bytes,[...frame]);
  a.send(target(c.id));
  h.send(target(255));
  h.send(target(1));
  h.send(target(c.id).slice(0,-1));
  h.send(target(a.id));
  assert.deepEqual((await a.get('bytes')).bytes,[...frame]);
  h.send(target(b.id));
  await b.get('bytes');
  for(const p of members)assert.equal(p.messages.filter(m=>m.t==='bytes').length,0);
});

test('a stalled reader coalesces only absolute poses and retains ordered changes while other peers progress',async()=>{
  const {roadOutbox}=await import('../server/room.mjs');
  const a=[],b=[];
  let blocked=true,unblock;
  const slow=roadOutbox(bytes=>a.push(bytes[2]),()=>blocked,fn=>{unblock=fn});
  const normal=roadOutbox(bytes=>b.push(bytes[2]),()=>false,()=>assert.fail());
  for(const [i,kind] of [4,5,5,6,3,5,3,5,5].entries()){
    for(const q of [slow,normal])q.push(new Uint8Array([2,kind,i]));
  }
  assert.deepEqual(b,[0,1,2,3,4,5,6,7,8]);
  assert.deepEqual(a,[0,3]);
  assert.equal(slow.pending,2);
  blocked=false;unblock();
  assert.deepEqual(a,[0,3,6,8]);
  assert.equal(slow.pending,0);
});

test('independent dictionaries shed distant traffic, retain emergencies and resync only the requested seat',async()=>{
  const {roadStreams,roadReader}=await import('../src/js/infrastructure/network/road-codec.mjs');
  const wire=[];
  const streams=roadStreams(5,data=>wire.push(data));
  const peer=(id,x)=>({id,position:{x,z:0},windowVersion:id});
  const car=(id,x)=>({id,tripId:'5/'+id,type:'e90',style:1,halfLength:2,halfWidth:.9,x,y:0,z:0,yaw:0,speed:8});
  const rows=[car(1,10),car(2,1550),car(3,3500),{...car(4,5000),body:{}}];
  const input={tick:5,rows,peers:[peer(2,0),peer(3,1600),peer(4,3500)],environment:{version:1},events:[]};
  streams.send(input);
  const readers=[2,3,4].map(()=>roadReader(5));
  const consume=()=>{
    const got=[];
    for(const packet of wire.splice(0)){
      assert.deepEqual([...packet.slice(0,2)],[2,7]);
      const id=packet[2],reader=readers[id-2];
      got.push([id,reader.accept(packet.slice(3).buffer).kind]);
    }
    return got;
  };
  assert.deepEqual(consume(),[[2,'base'],[3,'base'],[4,'base']]);
  assert.deepEqual(readers.map(r=>r.sample().map(c=>c.id)),[[1,4],[2,4],[3,4]]);
  streams.send({...input,tick:10,target:3,force:true});
  assert.deepEqual(consume(),[[3,'base']]);
  assert.deepEqual(readers.map(r=>r.base),[1,2,1]);
  streams.send({...input,tick:15,peers:[peer(2,1600),peer(3,1600)]});
  consume();
  assert.deepEqual(readers[0].sample().map(c=>c.id).sort(),[2,4]);
  assert.equal(streams.size,2);
});

test('backlog tracks the last absolute frames per reader and drops obsolete traffic but preserves driver state on a new base',async()=>{
  const {roadOutbox}=await import('../server/room.mjs');
  const sent=[];
  let now=0,ready,blocked=true;
  const q=roadOutbox(bytes=>sent.push(bytes[2]),()=>blocked,fn=>{ready=fn},()=>now);
  q.push(new Uint8Array([2,5,0]));
  now=100;
  q.push(new Uint8Array([2,3,1,1]));
  now=200;
  q.push(new Uint8Array([2,5,2]));
  now=250;
  assert.equal(q.bytes,7);
  assert.equal(q.oldestMs,150);
  q.push(new Uint8Array([2,4,3]));
  assert.equal(q.pending,1);
  assert.equal(q.bytes,4);
  assert.equal(q.oldestMs,150);
  now=500;
  q.push(new Uint8Array([2,3,4]));
  blocked=false;
  ready();
  assert.deepEqual(sent,[3,4]);
  assert.equal(q.bytes,0);
  assert.equal(q.oldestMs,0);
});

test('stationary queues keep a four Hz heartbeat, immediate starts, stop edges, signals and impacts',async()=>{
  const {roadStreams,roadReader}=await import('../src/js/infrastructure/network/road-codec.mjs');
  const delivered=[],reader=roadReader(3);
  const streams=roadStreams(3,packet=>{
    const decoded=reader.accept(packet.slice(3).buffer);
    delivered.push([decoded.tick,decoded.kind,reader.sample()[0]?.speed]);
  });
  const row={id:1,tripId:'3/1',type:'sedan05',style:1,halfLength:2,halfWidth:.95,
    x:2,y:3,z:0,yaw:1,speed:0,reason:'signal',still:8,braking:true};
  const send=(tick,changes={},options={})=>{
    Object.assign(row,changes);
    streams.send({tick,rows:[row],environment:{version:1},peers:[{id:2,position:{x:0,z:0}}],...options});
  };
  send(0);
  for(let tick=5;tick<=60;tick+=5)send(tick,{still:8+tick/60});
  assert.deepEqual(delivered.map(d=>d[0]),[0,15,30,45,60]);
  send(65,{speed:.04,reason:'',braking:false});
  send(70,{speed:1});
  send(75,{speed:1.2});
  send(80,{speed:0,braking:true,reason:'yield',leaderId:-2});
  send(85,{leaderId:-3});
  send(90);
  send(95,{indicator:-1});
  send(100,{body:{pitch:0,roll:.2}});
  send(105);
  send(110);
  send(115,{body:null});
  send(120);
  send(121,{}, {events:[{id:1,type:'collision'}]});
  send(125,{}, {force:true});
  assert.deepEqual(delivered.slice(5).map(d=>d[0]),[65,70,75,80,85,90,95,100,105,110,115,120,121,125]);
  assert.equal(delivered.at(-1)[1],'base');
  assert.ok(delivered[5][2]>0);
});
