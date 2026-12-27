import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameContext,RaceSession,drivingAssists,resolveSettings,settingsForSave,simulationEnvironment,playerPlanner} from '../src/js/application/runtime.mjs';
import {createPrewarmer,measureInSlices} from '../src/js/application/prewarm.mjs';
import {ReplayTape} from '../src/js/simulation/replay.mjs';
import {calibrationRequest,measureCalibration} from '../src/js/simulation/driver-ai/calibrate.mjs';

test('two independent worlds can advance without DOM, THREE, or an application clock',()=>{
  const a=new GameContext(),b=new GameContext();
  const ca=a.simulation,cb=b.simulation;
  const id='c6z06',sp=ca.CAR_SPECS[id];
  a.settings.upgrades[id].p=2;
  ca.applySpec(id);
  assert.notEqual(ca.CAR_SPECS[id],cb.CAR_SPECS[id]);
  assert.notEqual(ca.upgradeSig(id),cb.upgradeSig(id));
  assert.notEqual(ca.obstacles,cb.obstacles);
  assert.notEqual(ca.planCaps.cache,cb.planCaps.cache);
  a.SURFACE_PARAMS.tarmac.mu=.31;
  assert.notEqual(a.SURFACE_PARAMS.tarmac.mu,b.SURFACE_PARAMS.tarmac.mu);
  const car=ca.planCar(sp),wheels=ca.vehicleWheels(sp,()=> 'tarmac');
  for(let i=0;i<60;i++)ca.stepVehicleMotion(car,{steer:0,brake:0,throttle:1,handbrake:false},wheels,'tarmac',1/60,ca.planAssistOf());
  assert.ok(car.speed>0&&car.rb.p.every(Number.isFinite));
});

test('session isolates multiplayer records, split times and finish deadlines',()=>{
  const a=new RaceSession();
  a.time=10;a.lapStart=2;a.penalty=3;
  assert.deepEqual(a.recordSplit({loop:true,checkpoints:[0,1,2]},[9]),{number:1,time:8,delta:-1,finish:false});
  a.rivals={list:[{finishTime:10}]};
  assert.equal(a.completeLap(true,null).record,false);
  assert.equal(a.raceBestLap,8);
  assert.equal(a.finishExpired(),false);
  a.time=130;
  assert.equal(a.finishExpired(),true);
  a.resetTiming(true);
  assert.equal(a.outLap,true);
  assert.equal(a.finishDeadline,null);
  assert.equal(a.rivals,null);
  assert.equal(a.lap,1);
  assert.equal(a.completeLap(false,null).record,false);
});

test('worker and sliced calibration reproduce tuned physics and assisted braking',async()=>{
  const g=new GameContext({stageDef:{power:.93,rally:true}});
  const id='c6z06',s=g.simulation,stage=g.stageDef;
  g.settings.setup[id].psi=27;
  g.settings.upgrades[id].b=1;
  g.settings.esc=2;g.settings.tc=1;
  s.applySpec(id);
  const sf=['tarmac','grass'];
  const data=structuredClone(calibrationRequest(s,stage,g.settings,id,sf));
  const entries=measureCalibration(data);
  s.planCaps(s.CAR_SPECS[id],sf);
  assert.deepEqual(entries,[...s.planCaps.cache]);
  let yields=0;
  const sliced=await measureInSlices(data,()=>true,async()=>{yields++});
  assert.ok(yields>0);
  assert.deepEqual(sliced,entries);
});

test('replay handles wraparound, chunk boundaries, resets and repeated seeks',()=>{
  const tape=new ReplayTape(2,{hz:20,seconds:13});
  const read=t=>{const result=[];tape.sample(t,(i,a,u,b,v,f)=>result.push(a[u]+(b[v]-a[u])*f));return result};
  for(let n=0;n<600;n++)tape.append(n/20,(i,a,u)=>a[u]=i+n+(n>=590?100:0));
  assert.equal(tape.length,260);
  assert.deepEqual(read(-1),[340,341]);
  assert.deepEqual(read(100),[699,700]);
  assert.deepEqual(read(29.48),[589,590]);
  const pose=read(25.575);
  assert.ok(Math.abs(pose[0]-511.5)<.001);
  read(28);
  assert.deepEqual(read(25.575),pose);
  assert.ok(tape.bytes<112000);
});

test('simulation environment follows stage and tuning changes without UI or player state',()=>{
  let seed=2,weather={temp:18};
  const g=new GameContext({getWeather:()=>weather,getSeed:()=>seed});
  const env=simulationEnvironment(g);
  assert.deepEqual(Object.keys(env.settings).sort(),['abs','aiKeys','esc','setup','tc','upgrades','wear']);
  for(const field of ['input','demo','car','race','renderer','audio','scene','camera','simulation']){
    assert.equal(field in env,false);
  }
  g.track={count:31};
  g.stageDef={rally:true,power:.8};
  g.stageIndex=4;
  seed=5;
  weather={temp:23};
  g.settings.esc=1;
  g.settings.upgrades.c6z06.p=2;
  assert.equal(env.stageSeed,5);
  assert.equal(env.stageIndex,4);
  assert.equal(env.weather.temp,23);
  assert.equal(env.track,g.track);
  assert.equal(env.stageDef,g.stageDef);
  const opts=g.simulation.planAssistOf();
  const key=g.simulation.calibrationKey(g.simulation.CAR_SPECS.c6z06);
  g.settings.esc=0;g.settings.tc=0;
  assert.deepEqual(g.simulation.planAssistOf(),opts);
  assert.equal(g.simulation.calibrationKey(g.simulation.CAR_SPECS.c6z06),key);
  assert.ok(opts.esc>0&&opts.tc>0);
  assert.equal(g.simulation.upgradeOf('c6z06').p,2);
  assert.ok(g.simulation.planKey('c6z06',g.simulation.planCar(g.simulation.CAR_SPECS.c6z06)).startsWith('5.4.'));
});

test('manual assist preferences survive taking over from the pilot and never change its plan',()=>{
  const g=new GameContext(),s=g.simulation,sp=s.CAR_SPECS.e90,car=s.planCar(sp);
  const key=s.planKey(sp.id,car),calibration=s.calibrationKey(sp);
  for(const esc of [0,1,2,3])for(const tc of [0,1,2,3]){
    Object.assign(g.settings,{esc,tc,abs:true});
    assert.deepEqual(drivingAssists(g.settings,false),{manual:false,esc:3,tc:3,abs:true});
    assert.equal(s.planKey(sp.id,car),key);
    assert.equal(s.calibrationKey(sp),calibration);
    assert.deepEqual(drivingAssists(g.settings,true),{manual:true,esc,tc,abs:true});
  }
  g.settings.abs=false;
  assert.equal(drivingAssists(g.settings,false).abs,false);
  assert.notEqual(s.calibrationKey(sp),calibration);
});

test('driver visibility and separate helmet and suit paints round-trip by model',()=>{
  const saved=resolveSettings({driverVisible:{mt03:false,na8:false,s2000:true,mc22:'false'},
    carColor:{mt03:{helmet:'#D92626',suit:'#22D3EE',paint:'#abcdef'},na8:{suit:'blue',helmet:'#4488ff'}}});
  const reloaded=resolveSettings(JSON.parse(JSON.stringify(settingsForSave(saved))));
  assert.deepEqual(reloaded.driverVisible,{mt03:false,na8:false});
  assert.deepEqual(reloaded.carColor.mt03,{helmet:'#d92626',suit:'#22d3ee',paint:'#abcdef'});
  assert.deepEqual(reloaded.carColor.na8,{helmet:'#4488ff'});
});

test('the photo drag inversion switch stores only real booleans and survives a reload',()=>{
  assert.equal(resolveSettings({}).photoInvert,false);
  assert.equal(resolveSettings({photoInvert:'yes'}).photoInvert,false);
  const saved=resolveSettings({photoInvert:true});
  assert.equal(saved.photoInvert,true);
  assert.equal(resolveSettings(JSON.parse(JSON.stringify(settingsForSave(saved)))).photoInvert,true);
});

test('player planner follows a replacement car and keeps opponent controls separate',()=>{
  const first={},second={},other={},state={},line={},plan={};
  let current=first,received;
  const demo={plan};
  const planner=playerPlanner({
    racingLine:previous=>previous||line,
    buildDrivePlan:(spec,L,car)=>[L,car],
    planDriveCtx:(...args)=>{received=args}
  },demo,()=>current,()=>state);
  assert.deepEqual(planner.buildDrivePlan({}),[line,first]);
  assert.equal(planner.buildDrivePlan({},line,other)[1],other);
  current=second;
  planner.planDrive(.01);
  assert.equal(received[0],second);
  assert.equal(received[3],state);
  assert.deepEqual(received,[second,plan,line,state,.01,demo,demo,null]);
});

test('a cancelled or retuned calibration never populates the live cache',async()=>{
  const g=new GameContext();
  g.track={count:1,surface:()=> 'tarmac'};
  const warm=createPrewarmer(g,null);
  const cancelled=warm.warm(['c6z06']);
  warm.close();
  await cancelled;
  const stale=warm.warm(['c6z06']);
  g.settings.setup.c6z06.psi=28;
  await stale;
  assert.equal(g.simulation.planCaps.cache.size,0);
  const changed=warm.warm(['c6z06']);
  g.track={...g.track};
  await changed;
  assert.equal(g.simulation.planCaps.cache.size,0);
});

test('equal calibration keys on a replacement track cannot join a cancelled job',async()=>{
  const g=new GameContext();
  g.track={count:1,surface:()=> 'tarmac'};
  const prewarm=createPrewarmer(g,'unused',2);
  const jobs=[];
  prewarm.pool.run=()=>new Promise(resolve=>jobs.push(resolve));
  const previous=prewarm.warm(['c6z06']);
  g.track={...g.track};
  const current=prewarm.warm(['c6z06']);
  const same=prewarm.warm(['c6z06']);
  assert.equal(jobs.length,2);
  const prefix=g.simulation.calibrationKey(g.simulation.CAR_SPECS.c6z06)+'tarmac|';
  jobs[0]({entries:[[prefix+'tarmac','stale']]});
  assert.equal(await previous,false);
  assert.equal(g.simulation.planCaps.cache.size,0);
  jobs[1]({entries:[[prefix+'tarmac','current'],[prefix+'grass','current']]});
  assert.equal(await current,true);
  assert.equal(await same,true);
  assert.equal(g.simulation.planCaps.cache.get(prefix+'tarmac'),'current');
  await prewarm.warm(['c6z06']);
  assert.equal(jobs.length,2);
});
