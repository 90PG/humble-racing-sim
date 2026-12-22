import test from 'node:test';
import assert from 'node:assert/strict';
import {createTripFeed} from '../src/js/application/driver/trip-feed.mjs';

function fixture(){
  let time=0,seq=0;
  const timers=new Map(),workers=[],received=[];
  function schedule(fn,delay){const id=++seq;timers.set(id,{fn,at:time+delay});return id}
  function cancel(id){timers.delete(id)}
  function advance(ms){
    const end=time+ms;
    while(true){
      const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if(!next||next[1].at>end)break;
      time=next[1].at;timers.delete(next[0]);next[1].fn();
    }
    time=end;
  }
  const feed=createTripFeed('/trips',{timeout:100,now:()=>time,schedule,cancel,open(url){
    const worker={url,messages:[],terminated:false,
      postMessage(m){this.messages.push(m)},terminate(){this.terminated=true},
      reply(id,value={rows:[{id:1}],extensions:[],counters:{count:1}}){this.onmessage?.({data:{id,value}})},
      error(){this.onerror?.({message:'broken',preventDefault(){}})}};
    workers.push(worker);return worker;
  }});
  const flow={residentRequests:()=>[7],receiveResidents:(...args)=>received.push(args)};
  const req={centres:[{x:1,z:2}],utc:1234,version:1,seconds:5,flow,valid:()=>true};
  return {feed,workers,received,req,advance,timers};
}
test('deduplicates in-flight requests and ignores old replies',()=>{
  const f=fixture();
  assert.equal(f.feed.sample(f.req),true);
  assert.equal(f.feed.sample(f.req),false);
  const w=f.workers[0];
  assert.equal(w.url,'/trips/worker.js');
  assert.deepEqual(w.messages[0].extensions,[7]);
  w.reply(999);
  assert.equal(f.received.length,0);
  w.reply(1);
  assert.equal(f.received.length,1);
  assert.equal(f.timers.size,0);
  assert.equal(f.feed.sample({...f.req,seconds:6}),true);
  w.reply(1);
  assert.equal(f.received.length,1);
  w.reply(2);
  assert.equal(f.received[1][1],6);
  assert.equal(f.feed.stats.accepted,2);
});
test('rejects stale simulation epochs and time periods',()=>{
  const f=fixture();
  let epoch=1,seconds=5;
  const valid=(v,s)=>v===epoch&&s===seconds;
  f.feed.sample({...f.req,valid});epoch=2;
  f.workers[0].reply(1);
  f.feed.sample({...f.req,version:2,valid});seconds=8;
  f.workers[0].reply(2);
  assert.equal(f.feed.stats.stale,2);
  assert.equal(f.received.length,0);
  f.feed.sample({...f.req,version:2,seconds:8,valid});
  f.workers[0].reply(3);
  assert.equal(f.received[0][1],8);
});
test('close cancels timers, terminates worker and ignores callbacks',()=>{
  const f=fixture();f.feed.sample(f.req);
  const w=f.workers[0];
  f.feed.close();f.feed.close();w.reply(1);w.error();f.advance(10000);
  assert.equal(w.terminated,true);
  assert.equal(f.timers.size,0);
  assert.equal(f.feed.sample(f.req),false);
  assert.equal(f.feed.stats.failed,0);
  assert.equal(f.received.length,0);
});
test('timeout, backoff, malformed response and worker errors recover',()=>{
  const f=fixture();f.feed.sample(f.req);
  const old=f.workers[0];
  f.advance(100);
  assert.equal(old.terminated,true);
  assert.equal(f.feed.stats.failed,1);
  assert.equal(f.feed.sample(f.req),false);
  f.advance(500);
  assert.equal(f.feed.sample(f.req),true);
  old.reply(1);old.error();
  f.workers[1].reply(2,{rows:null});
  assert.equal(f.feed.stats.failed,2);
  f.advance(1000);
  f.feed.sample(f.req);f.workers[2].error();
  assert.equal(f.feed.stats.failed,3);
  f.advance(2000);
  f.feed.sample(f.req);f.workers[3].reply(4);
  assert.equal(f.feed.stats.accepted,1);
  assert.equal(f.feed.stats.error,'');
  assert.equal(f.received.length,1);
  f.feed.sample(f.req);f.workers[3].error();
  f.advance(500);
  assert.equal(f.feed.sample(f.req),true);
});
test('invalid requests do not start work',()=>{
  const f=fixture();
  assert.equal(f.feed.sample({...f.req,centres:[]}),false);
  assert.equal(f.feed.sample({...f.req,utc:NaN}),false);
  assert.equal(f.workers.length,0);
});
test('opening or posting failures enter retry backoff',()=>{
  let time=0,attempts=0,terminated=0;
  const feed=createTripFeed('/trips',{now:()=>time,schedule:()=>1,cancel(){},
    open(){if(++attempts===1)throw Error('open failed');
      return {postMessage(){throw Error('clone failed')},terminate(){terminated++}}}});
  const req={centres:[{}],utc:1,seconds:1,version:1,flow:{residentRequests:()=>[]},valid:()=>true};
  assert.equal(feed.sample(req),true);
  assert.equal(feed.stats.failed,1);
  assert.equal(feed.sample(req),false);
  time=500;
  assert.equal(feed.sample(req),true);
  assert.equal(feed.stats.failed,2);
  assert.equal(terminated,1);
  feed.close();
});
