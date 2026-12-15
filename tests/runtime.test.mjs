import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameContext,RaceSession,simulationEnvironment,playerPlanner} from '../src/js/application/runtime.mjs';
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
  assert.equal(g.simulation.planAssistOf().esc,1);
  assert.equal(g.simulation.upgradeOf('c6z06').p,2);
  assert.ok(g.simulation.planKey('c6z06',g.simulation.planCar(g.simulation.CAR_SPECS.c6z06)).startsWith('5.4.'));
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
