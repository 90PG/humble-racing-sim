import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart} from './fixtures/road-room.mjs';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';

// Queue real relay payloads by simulation tick so rendering load does not
// change the loss pattern. Control messages retain reliable delivery.
await roomPages(async({open})=>{
  const ids=['A',process.env.ROAD_SPEED?'G':'D'];
  const pages=await Promise.all(ids.map(id=>openDriver(open,id,{car:'c6z06'})));
  const [h,b]=pages;
  await roadStart(pages,ids,{traffic:'off'});
  await b.waitForFunction(()=>game.roadWorld.lastTick>=0);
  for(const page of pages)await page.evaluate(faster=>{
    const receive=net.ws.onmessage;
    const lag=window.testLag={now:0,rtt:40,frames:0,loss:0,queue:[],tick:0};
    net.ws.onmessage=e=>{
      const n=lag.frames++;
      if(typeof e.data==='string')return receive(e);
      const v=new DataView(e.data);
      if(!game.roadWorld.host&&v.getUint8(1)!==3)return receive(e);
      const time=game.roadWorld.host?lag.now:v.getUint32(6);
      lag.tick=Math.max(lag.tick,time);
      if(n%100===49){lag.loss++;return}
      lag.queue.push({at:time+Math.max(0,Math.round((lag.rtt/2+Math.sin(n*13.5)*15)*.06)),e});
    };
    window.lagStep=()=>{
      const w=game.roadWorld;
      const data=[];
      for(let i=0;i<3;i++){
        lag.now++;
        while(lag.queue.length&&lag.queue[0].at<=lag.now)receive(lag.queue.shift().e);
        const brake=w.host||lag.now%360>=(faster?125:150);
        Object.assign(game.input.state,{throttle:brake?0:faster?.82:.21,brake:brake?.48:0,handbrake:w.host,steer:0});
        runRoadStep(1/60);
        const p=w.players[1],c=p.car;
        data.push({t:lag.now,x:c.position.x,z:c.position.z,v:c.speed,seq:p.seq,off:c.offroad,revision:p.revision,
          n:lag.frames,loss:lag.loss,stalled:!!w.stalled});
      }
      return data;
    };
  },!!process.env.ROAD_SPEED);
  const metrics=[];
  for(const rtt of [40,120,250]){
    await Promise.all(pages.map(p=>p.evaluate(n=>testLag.rtt=n,rtt)));
    const samples=[];
    if(process.env.ROAD_SPEED)await b.evaluate(()=>{net.resetSeq++});
    for(let j=0;j<180;j++){
      const [host,guest]=await Promise.all(pages.map(p=>p.evaluate(()=>lagStep())));
      for(const [i,row] of host.entries()){
        const b=guest[i];
        assert.equal(row.t,b.t);
        samples.push({host:row,guest:b,err:Math.hypot(b.x-row.x,b.z-row.z)});
      }
      await delay(12);
    }
    const errors=samples.slice(30).map(r=>r.err).sort((a,b)=>a-b);
    const row={rtt,count:samples.length,p95:errors[Math.floor(errors.length*.95)],max:errors.at(-1),
      speed:Math.max(...samples.map(r=>r.host.v)),last:samples.at(-1)};
    report('latency-'+rtt,samples);
    metrics.push(row);
    report('latency',metrics);
    console.log('RTT ms',rtt,'P95',row.p95,'max',row.max,'speed',row.speed);
    assert.ok(!samples.some(s=>s.guest.stalled||!process.env.ROAD_SPEED&&s.host.revision!==1));
  }
  assert.ok(metrics[1].p95<=1);
  assert.ok(metrics[2].last.host.loss&&metrics[2].last.guest.loss);
},{road:true});
