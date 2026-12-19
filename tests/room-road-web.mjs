import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,drive} from './fixtures/road-room.mjs';
import {point} from './fixtures/road-page.mjs';
import assert from 'node:assert/strict';

const pairs=(process.env.PAIRS||'AD,DA,AG,GA,EH,HE').split(',');
await roomPages(async({open})=>{
  for(const pair of pairs){
    const ids=Array.from(pair);
    const [h,b]=await Promise.all(ids.map((id,i)=>openDriver(open,id,{car:i?'s2000':'c6z06'})));
    await roadStart([h,b],ids,{traffic:'off'});
    const start=await h.evaluate(drive,{steps:0});
    report(pair+'-start',start);
    assert.equal(start.windows.count,2);
    assert.equal(start.grid,false);
    assert.equal(start.traffic,0);
    for(const [i,p] of start.players.entries()){
      const ref=point(ids[i]).position;
      assert.ok(Math.hypot(p.x-ref.x,p.z-ref.z)<241);
      assert.ok(p.landing.every(Number.isFinite));
      assert.ok(Math.abs(p.y-p.height)<.4);
    }
    await b.waitForFunction(()=>game.roadWorld.lastTick>=0);
    await b.evaluate(()=>{settings.tc=0;settings.abs=false});
    await h.evaluate(()=>{settings.tc=3;settings.abs=true});
    const brake={brake:.9},turn={throttle:.75,steer:.42};
    await b.evaluate(drive,{steps:3,input:brake});
    await h.waitForFunction(()=>net.ctlIn.get(2)?.brk>.8);
    const first=await h.evaluate(drive,{steps:60,input:turn});
    report(pair+'-first',first);
    const [a,c]=first.players;
    assert.ok(a.speed>.5&&Math.abs(a.steer)>.01);
    assert.ok(Math.abs(c.speed)<.5&&Math.abs(c.steer)<.01);
    assert.equal(a.assists.tc,3);
    assert.equal(c.assists.tc,0);
    assert.equal(c.assists.abs,false);
    await b.evaluate(()=>game.race.resetCar());
    await b.evaluate(drive,{steps:4,input:{throttle:1}});
    await h.waitForFunction(()=>net.ctlIn.get(2)?.reset===1);
    await h.evaluate(()=>game.race.pause());
    const edge=await h.evaluate(drive,{steps:1,input:turn});
    assert.equal(edge.players[1].revision,c.revision+1);
    // While the local map remains open, the guest keeps sending pedals.
    await b.evaluate(drive,{steps:4,input:{throttle:1}});
    await h.waitForFunction(seq=>net.ctlIn.get(2)?.seq>seq,edge.players[1].seq);
    const paused=await h.evaluate(drive,{steps:59,input:turn});
    report(pair+'-map',paused);
    assert.equal(paused.state,'paused');
    assert.equal(paused.players[0].controls.throttle,0);
    assert.equal(paused.players[0].revision,a.revision);
    assert.equal(paused.players[1].revision,c.revision+1);
    assert.ok(paused.players[1].speed>.5);
    await b.waitForFunction(t=>game.roadWorld.lastTick>=t,paused.tick);
    const received=await b.evaluate(drive,{steps:1});
    assert.equal(received.hostPaused,false);
    assert.equal(received.players[1].revision,paused.players[1].revision);
    assert.equal(received.grid,false);
    assert.equal(received.finish,null);
    assert.equal(received.lap,1);
    assert.equal(received.windows.count,1);
    await h.evaluate(()=>{
      game.race.resume();
      const p=game.roadWorld.players[1];
      p.boundary={inspect:()=>({state:'return',pose:p.s.pose})};
    });
    const boundary=await h.evaluate(drive,{steps:1});
    assert.equal(boundary.players[1].revision,paused.players[1].revision+1);
    assert.equal(boundary.players[0].revision,a.revision);
    report(pair,{start,first,paused,received,boundary});
    console.log(pair,paused.tick,'speed',a.speed.toFixed(2),paused.players[1].speed.toFixed(2),'windows',start.windows.references);
    await b.evaluate(()=>netLeave());
    await h.evaluate(()=>netLeave());
    await Promise.all([h.close(),b.close()]);
  }
},{road:true});
