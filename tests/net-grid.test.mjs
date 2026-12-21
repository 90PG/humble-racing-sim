import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {clamp,qMul,qYawA,wrapA} from '../src/js/simulation/index.mjs';
import {localRelay,circuit} from './fixtures/room-relay.mjs';
const source=readFileSync('src/js/infrastructure/network/466-netplay.js','utf8');
function client(){
  const game={race:{state:'racing'},rivals:{list:[]}};
  const ctx=vm.createContext({game,performance,demo:{on:false},settings:{esc:2,tc:2,abs:true},clamp,qMul,qYawA,wrapA,Uint8Array,DataView});
  vm.runInContext(source+'\nthis.api={net,netBinHost,netCorrect,netMsg,netGuestInput,netBin,netMenuPause};',ctx);
  const api=ctx.api;
  Object.assign(api.net,{on:true,role:'host',state:'racing',id:1,members:[{id:1},{id:2},{id:3},{id:4}]});
  return {game,...api};
}
test('real relay prefix binds each driving input to its own seat, including third and fourth',async t=>{
  const open=await localRelay(t),host=await open();
  const {code}=await host.ask({t:'create',stage:'goldenport'},'created');
  const c=client();
  for(let id=2;id<=4;id++){
    const g=await open();
    assert.equal((await g.ask({t:'join',code},'joined')).id,id);
    g.send(Uint8Array.from([2,10*id,15*id,-20*id,0,id]));
    c.netBinHost(Uint8Array.from((await host.get('bytes')).bytes));
    const input=c.net.ctlIn.get(id);
    assert.ok(input,'missing seat '+id);
    assert.equal(input.thr,10*id/255);
    assert.equal(input.brk,15*id/255);
    assert.equal(input.steer,-20*id/127);
    assert.equal(input.reset,id);
  }
  assert.equal(c.net.ctlIn.size,3);
  const before=JSON.stringify([...c.net.ctlIn]);
  for(const frame of [[2,3,9,0,0,0,0],[4,2,9,0],[4,2,9,0,0,0,0,2],[9,2,9,0,0,0,0]]){
    c.netBinHost(Uint8Array.from(frame));
  }
  assert.equal(JSON.stringify([...c.net.ctlIn]),before);
});
test('large position correction also restores heading, elevation and speed before the next prediction',()=>{
  const {game,netCorrect}=client();
  const car=game.car={position:{x:10,y:3,z:-2},yaw:Math.PI,speed:22,root:{position:{}},
    rb:{p:[10,3.55,-2],v:[0,0,-22],q:qYawA(Math.PI),w:[0,2,0]}};
  netCorrect(0,0,0,5,1/60,1);
  assert.deepEqual(car.position,{x:0,y:1,z:0});
  assert.equal(car.yaw,0);
  assert.ok(Math.abs(car.rb.p[1]-1.55)<.001);
  assert.ok(Math.abs(car.rb.q[1])<.001);
  assert.equal(car.rb.v[2],5);
  assert.equal(car.speed,5);
});

test('race v2 rejects old rounds and preserves analog steering, reverse and menu brake intent',async t=>{
  const open=await localRelay(t),host=await open(),guest=await open();
  const {code}=await host.ask({...circuit,t:'create'},'created');
  const {id}=await guest.ask({...circuit,t:'join',code},'joined');
  for(const p of [host,guest])p.send({t:'ready',version:2,build:circuit.build,ready:true});
  await host.get('members',m=>m.list.length===2&&m.list.every(p=>p.ready));
  const prep=await host.ask({t:'prepare',version:2},'prepare');
  for(const p of [host,guest])p.send({t:'loaded',version:2,round:prep.round,build:circuit.build});
  const start=await guest.get('start');
  const h=client(),b=client();
  for(const user of [h,b]){
    user.net.roomV2=start.room;user.net.pl=start;user.game.race.time=1;
  }
  b.net.id=id;b.net.role='guest';b.net.ws=guest.ws;
  b.game.input={state:{steer:-.2,brake:.6,digitalSteer:false,reverseRequest:true,throttle:0}};
  b.netGuestInput(1/60);
  const first=Uint8Array.from((await host.get('bytes')).bytes);
  assert.equal(first[0],id);
  assert.ok(first.length>7);
  h.netBinHost(first);
  const pk=h.net.ctlIn.get(id);
  assert.equal(pk.digitalSteer,false);
  assert.equal(pk.reverseRequest,true);
  b.netMenuPause(true);
  const paused=Uint8Array.from((await host.get('bytes')).bytes);
  h.netBinHost(paused);
  assert.equal(h.net.ctlIn.get(id).reverseRequest,false);
  assert.ok(h.net.ctlIn.get(id).brk>.3);
  h.netBinHost(first);
  assert.equal(h.net.ctlIn.get(id).reverseRequest,false,'duplicate/old packet');
  h.net.pl={...start,round:2};h.net.ctlIn.clear();
  h.netBinHost(first);
  assert.equal(h.net.ctlIn.size,0);
  guest.send(Uint8Array.from([2,255,0,0,0,1]));
  await host.ask({t:'inspect',code},'inspection');
  assert.equal(host.messages.filter(m=>m.t==='bytes').length,0);
});

test('an online driver cannot leave the circuit through the stage picker or change car mid-grid',async()=>{
  const src=readFileSync('src/js/world/track/120-stage.js','utf8');
  const garage=readFileSync('src/js/presentation/hud/540-car-ui.js','utf8');
  const game={stageDef:{id:'goldenport'},race:{state:'paused',round:1,message(){},markCarChanged(){},start(){}}};
  const ctx=vm.createContext({game,settings:{car:'s2000'},CAR_ORDER:['e90'],CAR_SPECS:{e90:{}},
    net:{roomV2:{mode:'race'},role:'guest',state:'racing',on:true},STAGES:[{id:'other'}],t:k=>k,
    loadStage:()=>game.stageDef.id='other',demoPlanWarm(){},saveSettings(){},syncSettings(){},refreshGhost(){},netSync(){}});
  vm.runInContext(src.slice(0,src.indexOf('// 湖泊随机'))+garage.slice(garage.indexOf('function selectCar('),garage.indexOf('function selectCamera'))+
    '\nthis.api={switchRaceStage,selectCar}',ctx);
  await ctx.api.switchRaceStage(0);
  ctx.api.selectCar('e90');
  assert.equal(game.stageDef.id,'goldenport');
  assert.equal(ctx.settings.car,'s2000');
});

test('small corrections on the highway keep the guest speedometer and tyre slip in step with the body',()=>{
  const {game,netCorrect}=client();
  game.roadWorld={};
  const car=game.car={spec:{},position:{x:0,y:0,z:8},yaw:0,speed:27.7,root:{position:{}},
    wheels:Array.from({length:4},()=>({rolling:.32})),wheelOmega:[85,85,88,88],
    rb:{p:[0,.55,8],v:[0,0,27.7],q:qYawA(0),w:[0,0,0]}};
  const slip=car.wheelOmega.map(w=>w*.32-car.speed);
  for(let i=0;i<30;i++)netCorrect(0,8,0,36,1/60,0);
  assert.ok(car.speed>35&&car.speed<=36);
  assert.ok(Math.abs(car.speed-car.rb.v[2])<.001);
  assert.ok(car.wheelOmega.every((w,i)=>Math.abs(w*.32-car.speed-slip[i])<.001));
});
