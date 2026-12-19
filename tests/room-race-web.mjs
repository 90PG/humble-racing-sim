import {roomPages,report,create,joinRoom,configure,readyAll,action} from './fixtures/room-pages.mjs';
import assert from 'node:assert/strict';

const all=(group,f,arg)=>Promise.all(group.map(p=>p.evaluate(f,arg)));
const wait=(group,f,arg)=>Promise.all(group.map(p=>p.waitForFunction(f,arg,{timeout:150000})));
const grid=()=>({
  id:net.id,round:net.pl.round,version:net.version,weather:weatherMode(),light:lightMode(),wet:weather.wet,rain:weather.rain,
  seed:net.pl.seed,grid:net.pl.slots.map(({slot,id,type,ai})=>{
    const car=id===net.id?game.car:game.rivals.list.find(r=>r.peer===id).car;
    return {slot,id,type,ai,actual:car.gridSlot,spec:car.type,x:car.position.x,z:car.position.z};
  }),ws:net.ws.url
});
function step(n){
  for(let i=0;i<n&&!game.race.finalRows;i++)window.runRaceStep(1/60);
  const c=game.car;
  return {state:game.race.state,t:game.race.time,laps:game.race.lap,speed:c.speed,
    position:[c.position.x,c.position.z],id:net.id,resets:game.race.resets,
    recovery:net.recovering,done:game.race.finalRows?.length,inputs:[...net.ctlIn.keys()],active:game.rivals.list.filter(r=>!r.disconnected).length};
}
async function start(group,round,weather){
  await readyAll(group);
  await action(group[0],'start');
  await wait(group,r=>net.pl?.round===r&&net.fleetReady&&game.race.state==='countdown',round);
  const grids=await all(group,grid);
  report('grid-'+round,grids);
  for(const g of grids){
    assert.equal(g.grid.length,8);
    assert.equal(g.weather,weather);
    assert.ok(g.grid.every(s=>s.type===s.spec&&s.slot===s.actual));
    assert.deepEqual(g.grid,grids[0].grid);
    assert.equal(g.seed,grids[0].seed);
    assert.equal(g.grid.filter(s=>!s.ai).length,group.length);
  }
  console.log('Confirmed grid',round,group.length,weather);
  return grids;
}

await roomPages(async({open,relay})=>{
  const users=[];
  for(const [i,car] of ['c6z06','s2000','e90','c6z06'].entries()){
    const p=await open({car,stage:'goldenport',drive:'auto',weather:'dry',light:'day'},{viewport:{width:800,height:540}});
    // Keep the browser and WebSockets live. Pump the actual race update at a
    // fixed 60 Hz in small groups so SwiftShader cannot change the run length.
    await p.evaluate(i=>{
      settings.netName='Racer '+(i+1);
      const render=game.post.render.bind(game.post);
      let frames=0;
      game.post.render=(...args)=>{if(!(frames++%24))render(...args)};
      window.runRaceStep=game.race.update.bind(game.race);
      game.race.update=()=>false;
    },i);
    users.push(p);
  }
  const [host,b,c,d]=users,group=users.slice(0,3);
  const code=await create(host,'goldenport');
  await configure(host,{laps:1,ai:6,time:'dusk',weather:'rain'});
  for(const p of [b,c])await joinRoom(p,code);
  const count=async n=>{
    await host.waitForFunction(n=>net.members.length===n,n);
    const text=await host.innerText('#net-grid-count');
    assert.deepEqual(text.match(/\d+/g).map(Number),[n,8-n]);
    console.log(text);
  };
  await count(3);
  await joinRoom(d,code);
  await count(4);
  await action(d,'leave');
  await count(3);
  const first=await start(group,1,'rain');
  assert.equal(first[0].light,'dusk');
  assert.ok(first[0].wet>.5&&first[0].rain>.4);
  await all(group,step,14);
  await all(group,step,4);
  await host.waitForFunction(()=>net.ctlIn.has(2)&&net.ctlIn.has(3));
  await host.evaluate(()=>game.race.pause());
  await wait([b,c],()=>net.hostPaused);
  const frozen=await all(group,step,0);
  assert.deepEqual(await all(group,step,120),frozen);
  await d.evaluate(code=>netJoin(code),code);
  await d.waitForFunction(()=>!!net.err&&!net.role);
  await host.evaluate(()=>netRoomCommand('roomConfig',{config:{weather:'dry'}}));
  await host.waitForFunction(()=>net.err&&net.config.weather==='rain');
  await b.evaluate(()=>{setWeatherMode('dry');changeLight('day')});
  assert.ok((await all(group,()=>weatherMode()==='rain'&&lightMode()==='dusk')).every(Boolean));
  await host.evaluate(()=>game.race.resume());
  await wait([b,c],()=>!net.hostPaused);
  console.log('Pause, weather, late join verified');
  const log=[];
  const stride=Number(process.env.STRIDE||3);
  // Stay below the existing relay's per-second traffic budget even on fast CPUs.
  for(let t=0;t<420*60;t+=stride){
    const next=performance.now()+stride*1000/60/4;
    const current=await all(group,step,stride);
    if(current.some(r=>r.recovery))throw Error('unexpected reconnect in steady race');
    if(current.some(r=>!r.position.every(Number.isFinite)||!Number.isFinite(r.speed)))throw Error('Non-finite car');
    if(t%300<stride){
      log.push(current);
      report('samples',log);
      console.log('Sim',current.map(r=>[r.t.toFixed(1),r.laps,r.speed.toFixed(1),r.resets]).join(' | '));
    }
    if(current[0].done)break;
    if(performance.now()<next)await new Promise(resolve=>setTimeout(resolve,next-performance.now()));
  }
  await wait(group,()=>game.race.state==='finished'&&net.state==='lobby'&&!!game.race.finalRows);
  const finish=await all(group,()=>({id:net.id,rows:game.race.finalRows,t:game.race.time,round:net.pl.round,
    rubber:[...game.track.rubber].filter(x=>x>0).length,
    physical:game.rivals.list.map(r=>[r.peer,r.laps,r.settled,r.finishTime])}));
  report('finish',finish);
  assert.equal(finish[0].rows.length,8);
  assert.equal(new Set(finish[0].rows.map(r=>r.id)).size,8);
  for(const row of finish)assert.deepEqual(row.rows,finish[0].rows);
  assert.ok(finish[0].rows.every(r=>Number.isFinite(r.fin)&&r.fin<=finish[0].t));
  assert.ok(finish[0].physical.every(([,laps,settled])=>laps===1&&!settled),'All eight cars must actually cross the line');
  assert.ok(finish.every(r=>Math.abs(r.t-finish[0].t)<.2),'race clocks stay in step');
  console.log('Same results on all clients',finish[0].rows.map(r=>[r.id,r.fin]));
  for(const p of group)await p.locator('#finish-screen [data-action="restart"]').click();
  await joinRoom(d,code);
  await configure(host,{time:'day',weather:'dry'});
  const second=await start(users,2,'dry');
  assert.equal(second[0].wet,0);
  await all(users,step,30);
  await host.waitForFunction(()=>net.ctlIn.size===3);
  const end=await all(users,step,5);
  assert.ok(end.every(r=>r.state==='racing'&&r.active===7&&!r.done));
  assert.ok(second.every(g=>g.ws===relay));
  report('race',{first,second,finish,frozen,end});
  console.log('Second race started, no stale results or extra cars');
  await host.evaluate(()=>netLeave());
  await wait(users,()=>!net.on);
});
