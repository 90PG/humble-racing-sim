import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameContext,CAR_SHAPES,defaultSetup} from '../src/js/application/runtime.mjs';
import {resolveSettings,settingsForSave} from '../src/js/application/settings.mjs';

const close=(a,b,label,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<tolerance,label+' '+a+' vs '+b);

test('all tyre packages and half-inch rims are physically bounded and reversible',()=>{
  const game=new GameContext();
  const {CAR_SPECS,SPEC_BASE,wheelSets,rimChoices,applySpec,setupSig,tyreWidthMm}=game.simulation;
  let count=0;
  for(const [id,sp] of Object.entries(CAR_SPECS)){
    const g=game.settings.setup[id],sets=wheelSets(sp);
    const stock=sets[0],shape=CAR_SHAPES[id],width=Math.max(...shape.body.map(v=>v[1]))*2;
    assert.ok(new Set(sets.map(s=>s.rimStep)).size>1,id+' diameter options');
    const codes=new Set();
    applySpec(id);
    const key=setupSig(id);
    for(const s of sets){
      const k=[s.rimStep,s.wF,s.wR].join('/');
      assert.ok(!codes.has(k),id+' duplicate '+k);
      codes.add(k);
      for(const rimF of rimChoices(s.axles[0]))for(const rimR of rimChoices(s.axles[1])){
        count++;
        Object.assign(g,{rimF,rimR,rimStep:s.rimStep,wF:s.wF,wR:s.wR});
        applySpec(id);
        const {axles,ratioError}=sp.wheelFit;
        assert.ok(ratioError<=(sp.drive==='awd'?.005:.015));
        for(const [i,w] of axles.entries()){
          const base=stock.axles[i],label=id+' '+w.size;
          assert.equal(tyreWidthMm(id,i?'R':'F'),w.mm,label);
          close(w.rimWidth,[rimF,rimR][i]*.0254,label);
          close(w.halfTrack*2,sp.axleTracks[i],label);
          close(w.rimRadius*2,w.inches*.0254,label);
          assert.ok(w.rimWidth<w.width&&w.rimRadius<w.radius,label);
          assert.ok(w.width+2*w.halfTrack<=Math.max(width,base.width+2*base.halfTrack)+1e-8,label);
          if(w.aspect!=null)close(w.radius,w.inches*.0127+w.mm*w.aspect/1e5,label);
          assert.ok(Math.abs(w.radius/base.radius-1)<=.02,label);
          close(w.rolling/SPEC_BASE[id].wheelR,w.radius/base.radius,label);
          assert.ok(w.inertia>0&&Number.isFinite(w.inertia));
          if(w.inches>base.inches)assert.ok(w.radius-w.rimRadius<base.radius-base.rimRadius,label);
        }
        if(!sp.wheelFit.stock)assert.notEqual(setupSig(id),key);
        const first=sp.wheelFit;
        applySpec(id);
        assert.deepEqual(sp.wheelFit,first);
      }
    }
    Object.assign(g,defaultSetup());
    applySpec(id);
    assert.equal(sp.wheelR,SPEC_BASE[id].wheelR);
    assert.equal(setupSig(id),key);
    assert.equal(sp.wheelFit.stock,true);
  }
  assert.ok(count>500);
});

test('tyre changes update gearing, steering clearance and per-axle contacts, styling leaves performance unchanged',()=>{
  const game=new GameContext(),sim=game.simulation;
  const id='e90',s=game.settings.setup[id],spec=sim.CAR_SPECS[id];
  sim.applySpec(id);
  const {wheelR}=spec;
  const set=sim.wheelChange(spec,s,'rimStep',1);
  assert.equal(set.axles[0].size,'225/35 R19');
  assert.equal(set.axles[1].size,'255/30 R19');
  s.rimStep=1;
  sim.applySpec(id);
  const sig=sim.setupSig(id),before=structuredClone(spec);
  s.rimStyle=5;
  sim.applySpec(id);
  assert.equal(sim.setupSig(id),sig);
  assert.deepEqual(spec,before);
  const [f,r]=spec.wheelFit.axles;
  assert.notEqual(f.rolling,r.rolling);
  close(spec.wheelR,wheelR*635.6/635.7,'driven radius');
  assert.ok(f.inertia>1&&r.inertia>1);
  const car=sim.planCar(spec),wheels=sim.vehicleWheels(spec,()=> 'tarmac');
  car.speed=18;car.gear=3;
  car.wheelOmega=wheels.map(w=>18/(w.front?f:r).rolling);
  close(sim.drivenWheelRpm(car),18*60/(2*Math.PI*r.rolling),'engine carrier');
  const rb=sim.ensureRb(car);
  close(rb.p[1],spec.cgHeight+f.delta*spec.wdF+r.delta*(1-spec.wdF),'body height');
  for(let i=0;i<120;i++){
    sim.stepVehicleMotion(car,{throttle:.1,brake:0,steer:0},wheels,'tarmac',1/120,{manual:true,abs:true,esc:2,tc:2});
    assert.ok(Number.isFinite(car.speed+car.yawRate+car.wheelspin));
    assert.ok(Math.abs(car.lateral)<.1);
  }
  assert.ok(car.speed>14);
  for(const [i,v] of car.wheelOmega.entries())close(v*spec.wheelFit.axles[i>>1].rolling,car.speed,'rolling speed',.45);
});

test('saved wheel selections and paint survive loading and lessons, invalid combinations fall back',()=>{
  const options={stageCount:1},d=resolveSettings({},options);
  Object.assign(d.setup.e90,{wF:1,wR:1,rimStep:1,rimF:8.5,rimR:9.5,rimStyle:4});
  d.carColor.e90={rim:'#345678'};
  const saved=settingsForSave({...d,setup:{...d.setup,e90:defaultSetup()}},'e90',
    {type:'e90',setup:d.setup.e90,upg:d.upgrades.e90});
  const loaded=resolveSettings(JSON.parse(JSON.stringify(saved)),options);
  assert.deepEqual(loaded.setup.e90,d.setup.e90);
  assert.equal(loaded.carColor.e90.rim,'#345678');
  const g=new GameContext({settings:loaded}),sim=g.simulation;
  sim.applySpec('e90');
  assert.deepEqual(sim.CAR_SPECS.e90.wheelFit.axles.map(w=>w.j),[8.5,9.5]);
  Object.assign(loaded.setup.e90,{rimStep:3,wF:3,wR:-3,rimF:13,rimR:2});
  sim.applySpec('e90');
  assert.equal(sim.CAR_SPECS.e90.wheelFit.stock,true);
  const bad=resolveSettings({setup:{e90:{rimStep:1.1,rimF:4.2,rimStyle:1.1,wF:.4}}},options);
  assert.deepEqual(bad.setup.e90,defaultSetup());
  const old=resolveSettings({setup:{e90:{wF:1,wR:1}}},options);
  const legacy=new GameContext({settings:old});
  legacy.simulation.applySpec('e90');
  assert.equal(legacy.simulation.CAR_SPECS.e90.wheelFit.axles[1].size,'265/35 R18');
});

test('large brake kits fit the stock wheel and reject undersized barrels on either axle',()=>{
  const game=new GameContext(),sim=game.simulation;
  for(const [id,sp] of Object.entries(sim.CAR_SPECS)){
    const setup=game.settings.setup[id],upgrade=game.settings.upgrades[id];
    const all=sim.wheelSets(sp,false),large=sim.wheelSets(sp,true);
    assert.equal(large[0],all[0]);
    upgrade.b=2;
    for(const set of all){
      const {rimStep,wF,wR}=set;
      Object.assign(setup,{rimStep,wF,wR});
      sim.applySpec(id);
      assert.equal(sim.wheelSets(sp),large);
      assert.equal(sp.wheelFit.stock,!large.includes(set)||set===all[0]);
      for(const [i,axle] of sp.wheelFit.axles.entries()){
        assert.ok(axle.brakeGap>=.003-1e-9,id);
        assert.ok(axle.discRadius>=sim.factoryWheel(sp,i).discRadius,id);
      }
    }
    if(id==='e90'){
      assert.ok(all.some(s=>s.rimStep===-1));
      assert.ok(!large.some(s=>s.rimStep===-1));
    }
  }
});
