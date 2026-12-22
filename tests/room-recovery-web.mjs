import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,drive} from './fixtures/road-room.mjs';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

await roomPages(async({open})=>{
  const pages=await Promise.all(['A','A'].map(id=>openDriver(open,id,{car:'c6z06'})));
  const [h,b]=pages;
  await roadStart(pages,null,{traffic:'normal'});
  const state=p=>p.evaluate(()=>{
    const w=game.roadWorld;
    return {tick:w?.clock.tick,reset:w?.me.revision,stalled:!!w?.stalled,base:w?.streams?.base(2)??w?.reader?.base,
      predict:w?.predict.tick,head:net.hostAway,waiting:net.recovering,connected:net.ws?.readyState===1,
      players:w?.players.map(p=>p.id),pedals:w?.players[1]?.controls,errors:net.err};
  });
  const snapshots=[];
  async function snap(phase){
    const sides=await Promise.all(pages.map(state));
    snapshots.push({phase,sides});
    report('recovery',snapshots);
    console.log(phase,sides.map(s=>[s.tick,s.stalled,s.base,s.connected]));
    return sides;
  }
  await h.evaluate(drive,{steps:30});
  await b.waitForFunction(()=>game.roadWorld.lastTick===30);
  const [,initial]=await snap('before');
  await b.evaluate(drive,{steps:4,input:{throttle:1}});
  await h.waitForFunction(()=>net.ctlIn.get(2)?.thr===1);
  await delay(1500);
  const frozen=(await state(b)).predict;
  await b.evaluate(drive,{steps:15,input:{throttle:1}});
  const [,stall]=await snap('stalled');
  assert.equal(stall.stalled,true);
  assert.equal(stall.predict,frozen);
  assert.equal(stall.connected,true);
  await h.waitForFunction(()=>net.ctlIn.get(2)?.menu);
  await h.evaluate(drive,{steps:6});
  await b.waitForFunction(()=>game.roadWorld.lastTick===36);
  await b.evaluate(drive,{steps:4});
  const [,resumed]=await snap('unstalled');
  assert.ok(!resumed.stalled&&resumed.base>initial.base);
  for(const [page,other,role] of [[b,h,'guest'],[h,b,'host']]){
    await page.evaluate(()=>{
      window.ticketBefore=net.ticket;
      const connect=netConnect;
      window.reconnectAt=Date.now()+5000;
      netConnect=(fn,reconnect)=>{
        if(reconnect&&Date.now()<window.reconnectAt)return netRetry();
        return connect(fn,reconnect);
      };
      net.ws.close(4001);
    });
    await other.waitForFunction(()=>net.members.some(p=>p.away));
    const old=await state(other);
    await other.evaluate(drive,{steps:60,input:{throttle:1}});
    const waiting=await snap(role+' away');
    if(role==='host'){
      assert.ok(waiting[1].head);
      assert.equal(waiting[1].tick,old.tick);
    }else{
      assert.ok(!waiting[0].pedals.throttle&&waiting[0].pedals.brake>0);
    }
    await page.waitForFunction(()=>net.ticket&&net.ticket!==window.ticketBefore&&!net.recovering,null,{timeout:14000});
    await other.waitForFunction(()=>net.members.every(p=>!p.away));
    const running=await h.evaluate(drive,{steps:9});
    await b.waitForFunction(t=>game.roadWorld.lastTick===t,running.tick);
    await b.evaluate(drive,{steps:3});
    const [host,guest]=await snap(role+' resumed');
    assert.equal(host.tick,guest.tick);
    assert.equal(guest.stalled,false);
    assert.deepEqual(host.players,[1,2]);
    assert.deepEqual(guest.players,[1,2]);
    assert.equal(host.base,guest.base);
    assert.equal(host.reset,1);
    assert.equal(guest.reset,1);
  }
  assert.ok(await h.evaluate(()=>typeof game.input.release==='function'),'preflight road disconnect build');
  const transfer=await b.evaluate(()=>net.roomV2.handover===1);
  const before=await state(b);
  await h.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false})));
  if(transfer){
    await b.waitForFunction(()=>net.role==='host'&&net.roomV2?.hostTerm===2&&game.roadWorld?.host);
    const after=await state(b);
    assert.deepEqual(after.players,[2]);
    assert.ok(!after.errors&&after.tick>=before.tick);
    const driver=await b.evaluate(drive,{steps:30});
    assert.ok(driver.tick>after.tick);
    await snap('host page passed to last driver');
    return;
  }
  await b.waitForFunction(()=>!net.on);
  const lost=await b.evaluate(()=>({lost:net.err===t('net.worldLost'),state:game.race.state}));
  assert.deepEqual(lost,{lost:true,state:'title'});
  assert.equal(await b.evaluate(()=>game.roadWorld===null&&game.traffic===null),true);
  assert.ok(await b.locator('#quick-net').isVisible());
  await snap('host lost page');
},{road:true});
