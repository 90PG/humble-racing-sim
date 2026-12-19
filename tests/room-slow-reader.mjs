// Run separately from the short suite. A local TCP proxy stops consuming
// one driver's stream. The other two continue sending and receiving input.
import {createServer,connect} from 'node:net';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {localRelay,road} from './fixtures/room-relay.mjs';
import {roadPublisher,roadReader} from '../src/js/infrastructure/network/road-codec.mjs';
import {roadDriversFrame} from '../src/js/application/driver/road-world.mjs';

test('a stopped TCP reader coalesces updates without stalling two other drivers',{timeout:60000},async t=>{
  const open=await localRelay(t,{RELAY_ROAD_CAPACITY:'4'});
  const h=await open();
  let incoming;
  const proxy=createServer(client=>{
    incoming=connect({host:'127.0.0.1',port:Number(new URL(h.url).port)});
    client.pipe(incoming).pipe(client);
    client.on('error',()=>incoming.destroy());
    incoming.on('error',()=>client.destroy());
    t.after(()=>{incoming.destroy();client.destroy()});
  });
  proxy.listen(0,'127.0.0.1');
  t.after(()=>proxy.close());
  await once(proxy,'listening');
  const {code}=await h.ask({...road,t:'create',capacity:4},'created');
  const slow=await open(proxy.address().port);
  const clients=[h,slow,await open(),await open()];
  for(const [i,p] of clients.entries()){
    if(i>0)assert.equal((await p.ask({...road,t:'join',code},'joined')).id,i+1);
  }
  const build=road.build,version=4;
  for(const p of clients)p.send({t:'ready',ready:true,build,version});
  await h.get('members',m=>m.list.length===4&&m.list.every(s=>s.ready));
  const {round}=await h.ask({t:'prepare',version},'prepare');
  for(const p of clients)p.send({t:'loaded',build,round,version});
  await Promise.all(clients.map(p=>p.get('start')));

  const traffic=roadPublisher(round),reader=roadReader(round),events=[];
  const rows=Array.from({length:64},(_,i)=>({id:i+1,tripId:'sample/'+i,type:'e90',style:1,halfLength:2,
    halfWidth:.9,x:i*5,y:1,z:2,yaw:0,speed:5}));
  let received=0,rejected=0;
  slow.ws.onmessage=e=>{
    if(typeof e.data==='string'||new Uint8Array(e.data)[1]===3)return;
    const packet=reader.accept(e.data);
    if(!packet){rejected++;return}
    events.push(...packet.events);
    received++;
  };
  function publish(tick,events=[]){
    const [frame]=traffic.publish({tick,rows,environment:{version:1},events});
    const bytes=new Uint8Array(frame.byteLength+3);
    bytes.set([2,7,2]);bytes.set(new Uint8Array(frame),3);
    h.send(bytes);
  }
  const drivers=clients.map((_,i)=>({id:i+1,car:{position:{x:i*15,y:1,z:2},yaw:0,speed:0}}));
  publish(0);
  for(let i=0;i<100&&reader.base!==1;i++)await delay(10);
  assert.equal(reader.base,1);
  incoming.pause();
  const elapsed=[];
  let tick=0;
  const behind=clients.slice(2);
  // Supply extra absolute frames only to the paused socket until its OS
  // receive buffer fills. Normal controls and player frames use the real relay.
  for(let cycle=0;cycle<180;cycle++){
    const start=performance.now();
    for(let n=0;n<15;n++)publish(++tick,n===0&&cycle%30===0?[{type:'crossing',tick,id:1}]:[]);
    for(const [i,p] of behind.entries()){
      const input=new Uint8Array(16),v=new DataView(input.buffer);
      input[0]=2;input[1]=i+10;
      v.setUint32(6,round);v.setUint16(10,cycle);
      p.send(input);
    }
    await Promise.all(behind.map(async(_,i)=>{
      const {bytes}=await h.get('bytes',m=>m.bytes[0]===i+3);
      assert.equal(bytes[2],i+10);
      drivers[i+2].seq=new DataView(Uint8Array.from(bytes).buffer).getUint16(11);
      assert.equal(drivers[i+2].seq,cycle);
    }));
    h.send(new Uint8Array(roadDriversFrame({tick,round},drivers)));
    await Promise.all(behind.map(async(p,i)=>{
      const {bytes}=await p.get('bytes');
      const view=new DataView(Uint8Array.from(bytes).buffer);
      assert.equal(bytes[1],3);
      assert.equal(view.getUint32(6),tick);
      assert.equal(view.getUint16(13+38*(i+2)),cycle);
    }));
    elapsed.push(performance.now()-start);
    await delay(Math.max(0,100-elapsed.at(-1)));
  }
  assert.equal(reader.tick,0);
  incoming.resume();
  for(let i=0;i<500&&reader.tick!==tick;i++)await delay(10);
  console.log({sent:tick+1,received,rejected,events:events.length,tick:reader.tick,
    normalAckP95:elapsed.sort((a,b)=>a-b)[Math.ceil(elapsed.length*.95)-1]});
  assert.equal(reader.tick,tick);
  assert.equal(rejected,0);
  assert.equal(reader.sample().length,64);
  assert.ok(received<tick+1,'TCP buffer did not reach backpressure');
  assert.deepEqual(events.map(e=>e.tick),[1,451,901,1351,1801,2251]);
  assert.ok(clients.every(c=>c.ws.readyState===1));
});
