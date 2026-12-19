import {roomPages,report,create,joinRoom,configure,readyAll,action} from './fixtures/room-pages.mjs';
import assert from 'node:assert/strict';
const road=process.env.ROAD==='1';
await roomPages(async({open})=>{
  const h=await open(road?{}:{stage:'bayin'});
  const code=await create(h,road?'nz-wellington':'goldenport');
  const b=await open(road?{}:{stage:'bayin',lang:'en'},{viewport:{width:390,height:844},hasTouch:true});
  await joinRoom(b,code);
  await configure(h,road?{meeting:'carterton',traffic:'normal'}:{ai:6,laps:4});
  await configure(h,{weather:'rain',time:'dusk'});
  await b.waitForFunction(()=>net.config.time==='dusk');
  assert.equal(await b.locator('[data-room-field]:enabled').count(),0);
  assert.equal(await b.locator('[data-room-field="ai"]').count(),road?0:1);
  await readyAll([h,b]);
  await b.selectOption('#net-car',await b.evaluate(()=>settings.car==='s2000'?'c6z06':'s2000'));
  await h.waitForFunction(()=>net.members.every(p=>!p.ready));
  await readyAll([h,b]);
  await b.evaluate(()=>{window.originalWarm=game.prewarmer?.warm;if(game.prewarmer)game.prewarmer.warm=()=>new Promise(()=>{})});
  if(!road){
    await action(h,'start');
    await h.waitForFunction(()=>net.state==='loading');
    await action(h,'cancel');
    await b.waitForFunction(()=>net.state==='lobby'&&!net.preparing);
    assert.ok(await b.evaluate(()=>!game.rivals&&!net.pl&&!net.fleetReady));
  }
  const both=await Promise.all([h,b].map(p=>p.evaluate(()=>({role:net.role,version:net.version,config:net.config,
    width:document.querySelector('#quick-net').clientWidth,overflow:document.querySelector('#quick-net').scrollWidth,
    mode:net.roomV2.mode,seats:net.members.length,stage:net.roomV2.stage,ws:net.ws.url}))));
  assert.deepEqual(both[0].config,both[1].config);
  assert.equal(both[0].version,both[1].version);
  for(const d of both)assert.ok(d.width>=d.overflow-1);
  report('lobby',both);
  console.log(both);
  await action(h,'kick');
  await b.waitForFunction(()=>!net.on&&!net.role);
  await action(h,'leave');
  await h.waitForFunction(()=>!net.on);
},{road});
