import {observeQueues} from './fixtures/queue-monitor.mjs';
import {installTrafficScenes} from './fixtures/traffic-scene.mjs';
import {pressureBudget} from './fixtures/pressure-report.mjs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {roomPages,report} from './fixtures/room-pages.mjs';
import {point} from './fixtures/road-page.mjs';
import {openDriver,roadStart,onAll} from './fixtures/road-room.mjs';

const group=process.env.GROUP||'cluster';
const duration=Number(process.env.SECONDS_RUN||1200);
// Vary traffic and occupancy independently on the same route. The suite
// still requires the four-seat auto cluster even if a control runs faster.
const seats=Number(process.env.PRESSURE_SEATS||4);
const trafficMode=process.env.PRESSURE_TRAFFIC||'auto';
const comparison=['weak','cluster'].includes(group);
assert.ok(seats===4||comparison&&seats===2);
assert.ok(trafficMode==='auto'||comparison&&trafficMode==='light');
const spread=['spread','reunion','reset'].includes(group);
const ids=spread?['A','D','G',group==='spread'?'H':'E']:Array(seats).fill('A');
const anchors=names=>names.map(id=>({id,...point(id).observedRuntimeRoad.position,way:point(id).observedRuntimeRoad.way}));

// An empty area can legitimately stay on the opening baseline for several
// seconds. Watch the original publication, before the first simulation step.
function observePublications(){
  const start=startRoadTraffic;
  startRoadTraffic=(w,message)=>{
    start(w,message);
    if(!w.host)return;
    const m=window.pressureHistory={identityHistory:[],identitySignature:null,seatHistory:[]};
    // Record the expected set before encoding. A global subset check would
    // accept a completely empty client or a car sent to the wrong window.
    const send=w.streams.send.bind(w.streams),last=new Map();
    w.streams.send=packet=>{
      const {tick,rows,peers,events=[],target}=packet;
      if(m.identitySignature===null){
        const ids=rows.map(c=>c.tripId).sort();
        m.identityHistory.push([tick,ids]);
        m.identitySignature=ids.join('\0');
      }
      const important=new Set(events.map(e=>e.id));
      for(const {id,position,away} of peers){
        if(away||target!=null&&target!==id)continue;
        const ids=rows.filter(c=>c.body||c.busLine||important.has(c.id)||
          (c.x-position.x)**2+(c.z-position.z)**2<=600**2).map(c=>c.tripId).sort();
        const key=ids.join('\0');
        if(last.get(id)!==key){
          m.seatHistory.push([tick,id,ids]);
          last.set(id,key);
        }
      }
      return send(packet);
    };
  };
}

function observe({group,index}){
  const w=game.roadWorld;
  const standby={frames:0,bytes:0,largest:0,acknowledged:0,shared:0};
  const m=window.metrics={up:0,down:0,queue:0,steps:[],frames:[],ack:[],draw:[],cost:[],contacts:[],peaks:0,
    events:new Set(),collisions:0,crossings:0,swaps:0,air:0,waiting:0,peakSpeed:0,input:new Map(),controls:0,
    crossingTicks:[]};
  if(w.host){
    Object.assign(m,window.pressureHistory);
    if(m.identityHistory[0]?.[0]!==0||w.streams.stats().some(({id})=>
      !m.seatHistory.some(([tick,seat])=>tick===0&&id===seat)))
      throw Error('Missing opening traffic observation');
  }
  function connect(){
    const ws=net.ws;
    if(!ws||m.socket===ws)return;
    m.socket=ws;
    const send=ws.send.bind(ws),receive=ws.onmessage;
    const size=msg=>msg.byteLength??new TextEncoder().encode(msg).length;
    const lag=group==='weak'&&index===1?125:0;
    const late=fn=>{if(lag)setTimeout(()=>{if(ws.readyState===1)fn()},lag);else fn()};
    ws.send=msg=>{
      m.up+=size(msg);
      if(!w.host&&typeof msg==='string'&&JSON.parse(msg).t==='hostSaved'){
        standby.acknowledged++;
        if(w.standby?.data.base!=null)standby.shared++;
      }
      m.queue=Math.max(m.queue,ws.bufferedAmount);
      if(!w.host&&msg.byteLength===16){
        const view=new DataView(msg.buffer??msg);
        m.input.set(view.getUint16(10),performance.now());
        if(m.input.size>200)m.input.delete(m.input.keys().next().value);
      }
      if(typeof msg==='string')send(msg);else late(()=>send(msg));
    };
    ws.onmessage=e=>{
      const bytes=size(e.data);
      m.down+=bytes;
      if(typeof e.data==='string'){
        if(!w.host&&JSON.parse(e.data).t==='hostSave'){
          standby.frames++;standby.bytes+=bytes;
          standby.largest=Math.max(standby.largest,bytes);
        }
        return receive(e);
      }
      late(()=>{
        const seq=w.me.ack;
        receive(e);
        if(w.me.ack!==seq&&m.input.has(w.me.ack)){
          m.ack.push(performance.now()-m.input.get(w.me.ack));
          m.input.delete(w.me.ack);
        }
      });
    };
  }
  connect();
  let previous;
  let lastDraw;
  const slowDraws=[];
  const longTasks=globalThis.PerformanceObserver?.supportedEntryTypes.includes('longtask')?[]:null;
  const collect=entries=>{
    for(const {startTime,duration} of entries){
      const start=performance.timeOrigin+startTime;
      longTasks.push([start,start+duration]);
    }
  };
  if(longTasks){
    m.observer=new PerformanceObserver(list=>collect(list.getEntries()));
    m.observer.observe({type:'longtask'});
  }
  window.onRoadDraw=(t,cost)=>{
    if(lastDraw!=null){
      m.draw.push(t-lastDraw);
      // Each page has a different performance origin. Use the same wall
      // clock for matching long intervals across these local contexts.
      if(t-lastDraw>100)slowDraws.push([performance.timeOrigin+lastDraw,performance.timeOrigin+t]);
    }
    lastDraw=t;
    m.cost.push(cost);
  };
  function render(t){
    if(previous!=null)m.frames.push(t-previous);
    previous=t;
    if(game.roadWorld===w)requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
  const controls=game.input.state;
  // Use the host simulation clock. A stalled network reader must not
  // count as a stopped driver, and following a queue is not a cycle.
  m.waitCycle={seconds:0};
  function measureQueue(tick,cars){
    const {peak,longest,samples,unobserved,active}=window.observeQueue(tick,cars);
    m.waitCycle=peak;
    m.activeWaits=active;
    m.unobserved=unobserved;
    m.stop=longest;
    for(const {ids,age} of samples){
      const pair=cars.filter(c=>ids.includes(c.id));
      const near=cars.filter(c=>pair.some(b=>Math.hypot(c.x-b.x,c.z-b.z)<28));
      const trace=near.map(c=>{
        const {id,type,x,y,z,at,fx,fz,speed,halfWidth,halfLength,rearLength,trailer,still,reason,leaderId,gap,controlGap}=c;
        return {id,type,x,y,z,at,fx,fz,speed,halfWidth,halfLength,rearLength,trailer,still,reason,leaderId,gap,controlGap,
          road:c.edge?.road.label,remaining:c.path?.length-at,
          nodes:c.path?.nodes.filter(n=>Math.abs(n.at-at)<35).map(n=>({
            id:n.id,d:n.at-at,width:n.width,turn:n.turn,fx:n.fx,fz:n.fz,offset:n.offset,point:[n.point.x,n.point.z],
            way:n.edge.road.id,dir:n.edge.dir,lane:n.edge.lane})),
          points:c.path?.points.filter(p=>p.at>at-25&&p.at<at+45).map(p=>[p.x,p.y,p.z,p.at,p.edge.road.id,p.edge.from,p.edge.to])};
      });
      const players=w.players.map(row=>{
        const c=row.car,{x,y,z}=c.position,seat=row.seat??row.id;
        return {seat,id:-1-seat,crossing:row.crossing,x,y,z,trailer:c.trailer,
          rearLength:c.spec?.rig&&(c.spec.rig.length-c.spec.rig.front-c.spec.rig.hitch),turning:c.roamTurning,
          fx:Math.sin(c.yaw),fz:Math.cos(c.yaw),speed:c.speed,
          halfLength:(c.spec?.bodyLength||4.6)*.5,halfWidth:(c.spec?.tw||1.6)*.5+.15};
      });
      const scene=window.captureTrafficScene({tick,cars:near,players,track:game.traffic.track});
      (m.incidents??=[]).push({tick,age,ids,trace,scene});
    }
  }
  const frameTime=RallyRuntime.createRoadFrameTime();
  let last=performance.now(),remainder=0;
  m.timer=setInterval(()=>{
    if(game.roadWorld!==w){clearInterval(m.timer);return}
    connect();
    const now=performance.now();
    // Keep the production frame limit and measure each fixed step separately.
    const host=w.host&&net.fleetReady&&!net.recovering&&!net.hostAway&&!net.hostPaused;
    remainder+=frameTime(host?w.clock:null,(now-last)/1000)*60;
    last=now;
    const n=Math.min(3,Math.floor(remainder));
    remainder-=n;
    for(let j=0;j<n;j++){
      const time=w.clock.tick/60,s=time%60;
      // Seat 2 leads the queue at A. The lead car brakes first, the third
      // steers into the gap and the last two brake too late.
      const place=[1,0,2,3][index];
      const rolling=group==='cluster'&&time<10&&s>.35+place*.33&&s<2.1+place*.92;
      const pedal=group==='weak'&&s>1&&s<1.8&&time<365;
      const steer=rolling&&index===2&&s>2&&s<3.2?(s<2.6?.19:-.19):0;
      Object.assign(controls,{throttle:rolling?.62:pedal?.22:0,brake:rolling||pedal?0:1,
        handbrake:!(rolling||pedal),steer,reverseRequest:false});
      if(rolling||pedal)m.controls++;
      const a=performance.now();
      runRoadStep(1/60);
      m.steps.push(performance.now()-a);
      if(w.host){
        const traffic=game.traffic;
        m.entries=window.observeEntries(w.clock.tick,traffic.cars,RallyRuntime.footprintContact);
        const identities=traffic.cars.map(c=>c.tripId).sort();
        const signature=identities.join('\0');
        if(signature!==m.identitySignature){
          m.identityHistory.push([w.clock.tick,identities]);
          m.identitySignature=signature;
        }
        if(w.clock.tick%60===0)measureQueue(w.clock.tick,traffic.cars);
        m.peaks=Math.max(m.peaks,traffic.cars.length);
        if(traffic.cars.length>64)throw Error('capacity');
        for(const p of w.players){
          const c=p.car;
          m.peakSpeed=Math.max(m.peakSpeed,Math.abs(c.speed));
          if(c.roadBoundary?.state==='waiting')m.waiting++;
          if(!p.transferring&&w.clock.tick%6===0&&p.track){
            const {x,y,z}=c.position;
            const dy=y-p.track.contactHeight(x,z,p.index,c.refY);
            if(!Number.isFinite(dy)||Math.abs(dy)>1.5)m.air++;
          }
        }
      }
    }
  },12);
  const seen=new WeakSet();
  window.pressureRead=(final=false)=>{
    const began=performance.now();
    if(m.observer){
      collect(m.observer.takeRecords());
      if(final)m.observer.disconnect();
    }
    const flow=game.traffic;
    const ids=(w.host?flow.cars:w.reader.sample()).map(c=>c.tripId);
    if(new Set(ids).size!==ids.length)throw Error('duplicate trip');
    for(const event of w.events){
      if(seen.has(event))continue;
      seen.add(event);
      if(event.type==='collision'||event.type==='driver-contact'){
        if(m.events.has(event.eventId))throw Error('duplicate contact');
        m.events.add(event.eventId);
        m.collisions++;
        m.contacts.push(event.seats?[event.tick,'drivers',...event.seats]:[event.tick,event.otherKind,event.otherId,event.id]);
      }else if(event.type==='crossing'){
        m.crossings++;
        if(w.host)m.crossingTicks.push(event.tick);
      }
    }
    const {up,down,queue,air,peakSpeed,waiting,controls,peaks,collisions,crossings}=m;
    const stats={tick:w.clock.tick,trafficTick:w.host?w.clock.tick:w.reader.tick,role:net.role,up,down,queue,air,peakSpeed,waiting,controls,peaks,collisions,crossings,
      ...(w.host?{identityHistory:m.identityHistory.splice(0),seatHistory:m.seatHistory.splice(0),
        entries:m.entries,crossingTicks:m.crossingTicks.splice(0)}:{standby:{...standby}}),
      waitCycle:m.waitCycle,activeWaits:m.activeWaits,unobserved:m.unobserved,stop:m.stop,cycles:m.incidents?.splice(0),
      pending:w.windows.stats(),heap:performance.memory?.usedJSHeapSize,ids:ids.sort(),people:w.players.length,
      socket:net.ws?.readyState,stalled:!!w.stalled,base:w.streams?.stats()??w.reader.base,
      detailStats:flow.demand?.snapshot().detail,contacts:m.contacts.splice(0),
      draw:m.draw.splice(0),cost:m.cost.splice(0),slowDraws:slowDraws.splice(0),longTasks:longTasks?.splice(0),
      blocked:flow.cars.filter(c=>c.reason).map(c=>[c.id,c.reason,c.leaderId]),
      cars:w.players.map(p=>[p.id,p.revision,p.car.position.x,p.car.position.z]),
      step:m.steps.splice(0),frame:m.frames.splice(0),ack:m.ack.splice(0),
      count:flow.population.length,detail:flow.cars.length,arrivals:w.arrivals.size,
      version:w.clock.environmentVersion,transferring:!!w.me.transferring};
    m.up=m.down=m.queue=0;
    stats.sampleSpan=[performance.timeOrigin+began,performance.timeOrigin+performance.now()];
    return stats;
  };
}

const drawEvery=Number(process.env.DRAW_EVERY||1);
const series=['step','frame','draw','cost','ack','up','down'];
function metrics(values,limit){
  if(!values.length)return null;
  let over=0,longest=0,streak=0;
  for(const n of values){
    if(n>limit){over+=n;streak+=n;longest=Math.max(longest,streak)}
    else streak=0;
  }
  const sorted=values.slice().sort((a,b)=>a-b);
  return {count:values.length,mean:values.reduce((a,b)=>a+b,0)/values.length,
    p95:sorted[Math.ceil(.95*sorted.length)-1],max:sorted.at(-1),
    ...(limit?{limit,overMs:over,longestMs:longest,pauses100:sorted.filter(n=>n>100).length}:{})};
}
function summarize(samples,elapsed){
  return samples.map(({up,down,span,...data},index)=>{
    const calc=(rows,limit)=>({
      ...metrics(rows),limit,overSeconds:rows.reduce((t,v,i)=>t+(v>limit?span[i]:0),0),
      average:rows.reduce((s,n,i)=>s+n*span[i],0)/elapsed});
    return {...Object.fromEntries(Object.entries(data).map(([k,v])=>[k,metrics(v,k==='step'?12:k==='ack'?null:33)])),
      up:calc(up,index?30000:100000),down:calc(down,30000)};
  });
}
async function gather(h,points){
  return h.evaluate(async anchors=>{
    const w=game.roadWorld;
    if(w.arrivals.size)throw Error('unfinished transfer');
    for(const [i,p] of w.players.entries()){
      const member=net.members.find(m=>m.id===p.id);
      w.arrivals.set(p.id,{seat:-p.id,anchor:anchors[i],member,p,next:w.clock.tick+i*30});
    }
    await updateRoadWindows(w);
  },anchors(points));
}
async function outage(page){
  await page.evaluate(()=>{
    const connect=netConnect;
    window.ticketBefore=net.ticket;
    window.dropTime=performance.now();
    netConnect=(fn,reconnect)=>{
      if(reconnect&&performance.now()-window.dropTime<5000)return netRetry();
      return connect(fn,reconnect);
    };
    net.ws.close(4001);
  });
}
async function rejectExtra(h,relay,code){
  const reason=await h.evaluate(({relay,code})=>new Promise((resolve,reject)=>{
    const ws=new WebSocket(relay);
    ws.onopen=()=>ws.send(JSON.stringify({...netDescriptor('nz-wellington','road'),t:'join',code,canResume:true,car:'e90'}));
    ws.onmessage=e=>{ws.close();resolve(JSON.parse(e.data).reason)};
    ws.onerror=()=>reject(Error('extra connection'));
  }),{relay,code});
  assert.equal(reason,'full');
  return reason;
}

assert.ok(['cluster','spread','reunion','weak','reset'].includes(group));
assert.ok(duration>0&&Number.isInteger(drawEvery)&&drawEvery>0);
await roomPages(async({open,relay,browser})=>{
  const pages=[];
  for(const id of ids)pages.push(await openDriver(open,id,{car:'c6z06'},drawEvery));
  const h=pages[0],d=pages[Math.min(2,seats-1)];
  if(seats===2&&process.env.ROOM_STAGE==='1'){
    // The public launch script always permits up to four. Ask for a smaller
    // room through the protocol, so the control uses the very same server.
    await h.evaluate(()=>{
      const send=netSend;
      netSend=msg=>send(msg.t==='create'?{...msg,capacity:2}:msg);
    });
  }
  if(process.env.SEED){
    const seed=Number(process.env.SEED);
    assert.ok(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff);
    // Override the fixture's copy of the start message on every page.
    // No public client can select a network seed.
    await onAll(pages,seed=>{
      const start=openRoadWorld;
      openRoadWorld=message=>start({...message,seed});
    },seed);
  }
  const config=group==='spread'?{traffic:'busy',time:'night',weather:'rain'}:{traffic:trafficMode,time:'morning'};
  await h.evaluate(observePublications);
  const code=await roadStart(pages,ids,config);
  assert.equal(await h.evaluate(()=>net.roomV2.capacity),seats);
  const fifth=await rejectExtra(h,relay,code);
  await h.evaluate(()=>game.traffic.addressesLoaded);
  const input=await h.evaluate(()=>({seed:game.roadWorld.room,round:game.roadWorld.clock.round,build:net.roomV2.build,
    climate:net.config,stage:game.stageDef.id}));
  const trace=[],transfers=[],samples=ids.map(()=>Object.fromEntries([...series,'span'].map(k=>[k,[]])));
  const interval=duration>=1200?3:1;
  const totalRounds=duration>=1200?10:1;
  const gap=duration/(totalRounds*2+1);
  const renderer=await h.evaluate(()=>{
    const gl=game.renderer.getContext();
    return gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  });
  const header={group,seats,ids,duration,drawEvery,interval,browser:browser.version(),renderer,input,fifth};
  const resets=[],expected=ids.map(()=>1);
  const resetCount=duration>=1200?80:seats;
  if(group==='reset')header.resets=resets;
  console.log('Pressure',header);
  let dropped,recovered,destination;
  await h.evaluate(observeQueues);
  await h.evaluate(installTrafficScenes);
  const start=Date.now();
  await Promise.all(pages.map((page,index)=>page.evaluate(observe,{group,index})));
  let previous=0,nextLog=0;
  while(previous<duration){
    await delay(1000*interval);
    const rows=await onAll(pages,()=>window.pressureRead());
    const elapsed=(Date.now()-start)/1000;
    for(const [i,row] of rows.entries()){
      const store=samples[i],span=elapsed-previous;
      store.span.push(span);
      for(const k of series){
        if(k==='up'||k==='down'){store[k].push(row[k]/span);continue}
        store[k].push(...row[k]);delete row[k];
      }
      assert.equal(row.people,seats);
      assert.equal(row.air,0,JSON.stringify(row.cars));
      assert.ok(row.detail<=64);
      if(group!=='weak'||pages[i]!==d)assert.equal(row.socket,1);
    }
    const host=rows[0];
    trace.push({elapsed,rows});
    if(group==='reset'){
      const last=resets.at(-1);
      const ready=rows.every(r=>r.cars.every(([id,revision])=>revision===expected[id-1]));
      if(last&&!last.end){
        if(ready)last.end=elapsed;
        else assert.ok(elapsed-last.start<15,'missing reset for seat '+last.seat);
      }else assert.ok(ready,'unrequested reset');
      if(ready&&resets.length<resetCount&&elapsed>=duration*(resets.length+1)/(resetCount+1)){
        const index=resets.length%seats;
        await pages[index].evaluate(()=>game.race.resetCar());
        expected[index]++;
        resets.push({seat:index+1,start:elapsed});
      }
    }
    if(group==='weak'){
      if(!dropped&&elapsed>=Math.min(60,duration*.2)){
        dropped=elapsed;
        await outage(d);
      }else if(dropped&&!recovered){
        recovered=await d.evaluate(()=>net.ticket&&net.ticket!==window.ticketBefore&&!net.recovering&&
          !game.roadWorld.stalled&&!game.roadWorld.reader.needsBase?performance.now()-window.dropTime:null);
        if(recovered)console.log('Rejoined after',recovered,'ms');
      }
    }
    if(group==='reunion'){
      if(destination&&!host.arrivals&&rows.every(r=>!r.transferring&&!r.pending.pending)){
        const points=anchors(destination);
        const arrived=host.cars.every(([,rev,x,z],i)=>Math.hypot(x-points[i].x,z-points[i].z)<150&&
          rows.every(r=>r.cars[i][1]===rev));
        if(arrived&&new Set(destination).size===host.pending.resident){
          Object.assign(transfers.at(-1),{end:elapsed,resident:host.pending.resident});
          console.log('Transfer',transfers.length,transfers.at(-1));
          destination=null;
        }
      }
      if(!destination&&transfers.length<totalRounds*2&&elapsed>=(transfers.length+1)*gap){
        destination=transfers.length%2?ids:ids.map(()=>'C');
        transfers.push({start:elapsed,destination});
        await gather(h,destination);
      }
    }
    if(elapsed>=nextLog||elapsed>=duration){
      const perf=summarize(samples,elapsed);
      console.log(group,Math.floor(elapsed),'s',host.tick,'ticks',host.peaks,'peak',host.pending.resident,
        'windows, step p95',perf[0].step?.p95,'draw p95',perf.map(p=>p.draw?.p95),'heap MB',rows.map(r=>Math.round(r.heap/1e6)));
      report('pressure',{...header,elapsed,transfers,dropped,recovered,perf,trace});
      nextLog+=duration>=1200?60:5;
    }
    previous=elapsed;
  }
  // Compare identical publication ticks after draining any delayed packets.
  await h.evaluate(()=>{
    clearInterval(metrics.timer);
    const w=game.roadWorld;
    sendRoadDrivers(w);
    publishRoadTraffic(w,true);
  });
  const bases=await h.evaluate(()=>game.roadWorld.streams.stats());
  await Promise.all(pages.slice(1).map((p,i)=>p.waitForFunction(base=>game.roadWorld.reader.base===base,
    bases.find(b=>b.id===i+2).base,{timeout:15000})));
  const final=await onAll(pages,()=>{clearInterval(metrics.timer);return window.pressureRead(true)});
  for(const row of final)for(const k of ['step','frame','ack','draw','cost'])delete row[k];
  const perf=summarize(samples,previous),rate=trace.at(-1).rows[0].tick/previous;
  const budget=pressureBudget(rate,perf,drawEvery);
  report('pressure',{...header,elapsed:previous,dropped,recovered,transfers,perf,budget,trace,final});
  console.log('Final',budget,final.map(r=>[r.tick,r.detail,r.collisions,r.crossings]),'ack',perf.map(p=>p.ack?.p95));
  assert.equal(bases.length,seats-1);
  assert.ok(final[0].peaks>0);
  assert.ok(final[0].entries?.checked>0&&final[0].entries.overlaps===0,JSON.stringify(final[0].entries));
  assert.equal(final[0].entries.rebuildOverlaps,0,JSON.stringify(final[0].entries.firstRebuild));
  assert.ok(final[0].waitCycle.seconds<60,JSON.stringify(final[0].waitCycle));
  assert.ok(final.every(r=>r.tick===final[0].tick&&!r.stalled&&r.people===seats));
  if(group==='reset'){
    assert.equal(resets.filter(r=>r.end).length,resetCount);
    for(const row of final)assert.deepEqual(row.cars.map(c=>c[1]),expected);
  }
  for(const guest of perf.slice(1))assert.ok(guest.ack?.count>0);
  if(group==='weak'){
    assert.ok(recovered>=5000&&recovered<15000);
    assert.ok(perf[1].ack.p95>=240);
  }
  if(group==='reunion'){
    assert.equal(transfers.filter(t=>t.end).length,2*totalRounds);
    assert.equal(final[0].pending.resident,4);
  }
  if(group==='cluster'){
    assert.ok(final[0].peakSpeed>3);
    const pairs=i=>trace.flatMap(t=>t.rows[i].contacts).concat(final[i].contacts);
    // The late braking seats are absent in a two-seat comparison.
    if(seats===4)assert.ok(pairs(0).some(pair=>pair[1]==='drivers'),'missing driver contact');
    for(let i=1;i<seats;i++)assert.deepEqual(pairs(i),pairs(0));
    for(const r of final.slice(1)){
      assert.deepEqual(r.ids,final[0].ids);
      assert.equal(r.collisions,final[0].collisions);
      assert.equal(r.crossings,final[0].crossings);
    }
  }
},{road:true,env:{RELAY_ROAD_CAPACITY:String(seats)}});
