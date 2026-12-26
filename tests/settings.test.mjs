import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveSettings,CAR_RENAME,settingsForSave,CAR_ORDER} from '../src/js/application/settings.mjs';
import {readSettings,writeSettings} from '../src/js/infrastructure/storage/settings.mjs';

class Store extends Map {
  get length(){ return this.size }
  key(i){ return [...this.keys()][i] }
  getItem(k){ return this.get(k)??null }
  setItem(k,v){ this.set(k,v) }
  removeItem(k){ this.delete(k) }
}
const options={stageCount:30};
test('universal wings keep their original width and require a deck',()=>{
  const appearance={e90:{wing:'originSnake'},gt86:{wing:'originEagle'},nc:{wing:'aprGtc200'},nb1:{wing:'originM6'}};
  const saved=resolveSettings({appearance:{...appearance,ep3:{wing:'originM6'},nb8:{wing:'aprGtc200'},gr86:{wing:'originSnake'}}},options);
  assert.deepEqual(saved.appearance,appearance);
});
test('rear wings are per-car cosmetics with a sparse, model-checked save',()=>{
  const store=new Store(),stock=resolveSettings({},options);
  assert.deepEqual(stock.appearance,{});
  const saved=resolveSettings({appearance:{
    gt86:{wing:'none'},gr86:{wing:'street'},gtir:{wing:'gt'},a3rally:{wing:'none'},
    e90:{wing:'none'},tour01:{wing:'factory'},gt:{wing:'gt'},mtb:{wing:'gt'},
    nc:{wing:1},nd:{wing:'unknown'},unknown:{wing:'street'}
  }},options);
  assert.deepEqual(saved.appearance,{gt86:{wing:'none'},gr86:{wing:'street'},a3rally:{wing:'none'},c6z06:{wing:'gt'}});
  assert.deepEqual(saved.setup,stock.setup);
  assert.deepEqual(saved.upgrades,stock.upgrades);
  assert.ok(writeSettings(store,saved));
  assert.deepEqual(resolveSettings(readSettings(store),options),saved);
});

test('new settings survive multiple saves including tire 1 and stage 6',()=>{
  const store=new Store();
  const first=resolveSettings(null,options);
  first.stage=6;
  first.setup.c6z06.tire=1;
  first.tc=0;
  let current=first;
  for(let i=0;i<4;i++){
    assert.ok(writeSettings(store,current));
    current=resolveSettings(readSettings(store),options);
    assert.deepEqual(current,first);
  }
});

test('legacy settings migrate once without changing source or losing non-default tires',()=>{
  const old={car:'gt',stage:6,setup:{gt:{tire:1},sti:{tire:3}},upgrades:{gt:{p:9}}};
  const current=resolveSettings(old,options);
  assert.equal(current.stage,17);
  assert.equal(current.car,'c6z06');
  assert.equal(current.setup.c6z06.tire,-1);
  assert.equal(current.setup.wrxsti.tire,3);
  assert.equal(current.upgrades.c6z06.p,3);
  assert.deepEqual(resolveSettings(current,options),current);
  assert.equal(old.setup.gt.tire,1);
  assert.equal(resolveSettings({stage:9},options).stage,8);
});

test('record migration preserves existing scores and the rally family',()=>{
  const store=new Store();
  writeSettings(store,{car:'gt'});
  store.set('feichi3.rally.pb.x.42.gt','11');
  store.set('feichi3.v2.rally.pb.x.42.gt','12');
  store.set('feichi3.v2.rally.pb.x.42.c6z06','10');
  readSettings(store,CAR_RENAME);
  assert.equal(store.get('feichi3.rally.pb.x.42.c6z06'),'11');
  assert.equal(store.get('feichi3.v2.rally.pb.x.42.c6z06'),'10');
  assert.equal(store.get('feichi3.v2.rally.pb.x.42.gt'),'12');
});

test('invalid storage falls back to touch defaults and URL overrides',()=>{
  const store=new Store();
  store.set('feichi3.rally.settings.v1','{');
  assert.equal(readSettings(store),null);
  const params=new URLSearchParams('manual&drive=auto&weather=rain');
  const d=resolveSettings(readSettings(null),{touch:true,params});
  assert.equal(d.quality,'low');
  assert.equal(d.drive,'auto');
  assert.equal(d.weather,'rain');
  assert.equal(writeSettings(null,d),false);
});

test('saving during lessons keeps the selected car and upgrades without changing live physics',()=>{
  const live=resolveSettings(null,options);
  const stock={type:'na8',upg:{...live.upgrades.na8,p:3}};
  live.car='na8';
  live.volume=.25;
  const store=new Store();
  writeSettings(store,settingsForSave(live,'e90',stock));
  const restored=resolveSettings(readSettings(store),options);
  assert.equal(restored.car,'e90');
  assert.equal(restored.upgrades.na8.p,3);
  assert.equal(restored.volume,.25);
  assert.equal(live.car,'na8');
  assert.equal(live.upgrades.na8.p,0);
});

test('gamepad bindings survive saves and malformed actions fall back independently',()=>{
  const store=new Store();
  const first=resolveSettings({padBindings:{
    steer:null,camera:{type:'button',index:2},throttle:{type:'axis',index:4,sign:-1},
    reset:{type:'button',index:-1},unknown:{type:'button',index:1}
  }},options);
  assert.equal(first.padBindings.steer,null);
  assert.deepEqual(first.padBindings.camera,{type:'button',index:2});
  assert.deepEqual(first.padBindings.throttle,{type:'axis',index:4,sign:-1});
  assert.deepEqual(first.padBindings.reset,{type:'button',index:13});
  assert.equal('unknown' in first.padBindings,false);
  assert.ok(writeSettings(store,first));
  const restored=resolveSettings(readSettings(store),options);
  assert.deepEqual(restored.padBindings,first.padBindings);
  assert.deepEqual(resolveSettings({padBindings:[]},options).padBindings,resolveSettings(null,options).padBindings);
});

test('language defaults to auto, URL can force it, invalid values fall back',()=>{
  assert.equal(resolveSettings(null,options).lang,'auto');
  const d=resolveSettings(null,{...options,params:new URLSearchParams('lang=en')});
  assert.equal(d.lang,'en');
  assert.equal(resolveSettings({lang:'zh'},options).lang,'zh');
  assert.equal(resolveSettings({lang:'fr'},options).lang,'auto');
});

test('bad car and fractional tire selections cannot break startup',()=>{
  const invalid={car:{toString:null},setup:{c6z06:{tire:1.5}}};
  const d=resolveSettings(invalid,options);
  assert.equal(d.car,CAR_ORDER[0]); // 非法车型回落默认首车（顺序即车库品牌序，与字面 id 解耦）
  assert.equal(d.setup.c6z06.tire,-1);
});

test('controller profiles, curves and explicit unbinding survive reload',()=>{
  const saved=resolveSettings({padVersion:2,padBindings:{camera:null},padBike:{camera:{type:'button',index:4}},
    padPlane:{pitch:{type:'axis',index:1,sign:1}},padDeadzone:.22,padCurve:1.2,padTrigger:1.5,padStrength:.7,padManual:true},options);
  const store=new Store();
  assert.ok(writeSettings(store,saved));
  const restored=resolveSettings(readSettings(store),options);
  for(const k of ['padBindings','padBike','padPlane','padDeadzone','padCurve','padTrigger','padStrength','padManual'])
    assert.deepEqual(restored[k],saved[k]);
  assert.equal(restored.padBindings.camera,null);
});

test('detachable hardtop is a per-car option on NA, NB and soft-top NC roadsters',()=>{
  const input={carColor:{na8:{roof:'#272a30',hardtop:'#eeeedd'},nd:{hardtop:'#123456'}},appearance:{nc1:{dht:true,wing:'street'},nc2:{dht:false},nc:{dht:true},
    na6:{dht:true},nb8:{dht:true},nc1rht:{dht:true},nc2rht:{dht:true},nc3rht:{dht:true},nd:{dht:true}}};
  const saved=settingsForSave(resolveSettings(input,options));
  const restored=resolveSettings(saved,options);
  assert.deepEqual(restored.appearance,{na6:{dht:true},nb8:{dht:true},nc1:{dht:true,wing:'street'},nc:{dht:true}});
  assert.deepEqual(restored.carColor.na8,input.carColor.na8);
  assert.equal(restored.carColor.nd?.hardtop,undefined);
});

test('AP1 detachable roof survives save and removal independently of other roadsters',()=>{
  const state=resolveSettings({appearance:{s2000:{dht:true},nc:{dht:true}}},options);
  const reload=state=>resolveSettings(settingsForSave(state),options);
  const restored=reload(state);
  assert.deepEqual(restored.appearance.s2000,{dht:true});
  delete restored.appearance.s2000.dht;
  const after=reload(restored);
  assert.equal(after.appearance.s2000?.dht,undefined);
  assert.equal(after.appearance.nc.dht,true);
});

test('ND3 part overrides stay on compatible soft tops, only non-factory choices persist',()=>{
  const parts={front:'12r',sides:'msr',rear:'invalid',seats:'bucket',unknown:'msr'};
  const entry={ndParts:parts,wing:'r12Lip',stripes:false};
  const {appearance}=resolveSettings({appearance:{nd320:entry,nd12r:entry,nd3rf:entry,nd120:entry}},options);
  assert.deepEqual(appearance,{
    nd320:{wing:'r12Lip',ndParts:{front:'12r',sides:'msr',seats:'bucket'}},
    nd12r:{stripes:false,ndParts:{sides:'msr'}}
  });
});

test('only MSR and 12R save an optional single exhaust',()=>{
  const single={ndParts:{exhaust:'titanium'}};
  const appearance={nd:single,nd12r:single,nd315:single,nd320:single,nd3rf:single};
  assert.deepEqual(resolveSettings({appearance},options).appearance,{nd:single,nd12r:single});
  const invalid={nd:{ndParts:{exhaust:'twin'}},nd12r:{ndParts:{exhaust:'other'}}};
  assert.deepEqual(resolveSettings({appearance:invalid},options).appearance,{});
});

test('per-car speedLimiter defaults to false in blueprints, persists per car and drives only that spec',async()=>{
  assert.deepEqual(resolveSettings(null,options).speedLimiter,{});
  assert.deepEqual(resolveSettings({speedLimiter:{s2000:true,bogus:true,cl7:false,ek9:'yes'}},options).speedLimiter,{s2000:true,cl7:false});
  const store=new Store();
  assert.ok(writeSettings(store,resolveSettings({speedLimiter:{s2000:true}},options)));
  assert.deepEqual(resolveSettings(readSettings(store),options).speedLimiter,{s2000:true});

  const {GameContext}=await import('../src/js/application/runtime.mjs');
  const sim=new GameContext().simulation;
  for(const sp of Object.values(sim.CAR_SPECS))assert.equal(sp.speedLimiter,false);
  const sp=sim.CAR_SPECS.s2000,other=sim.CAR_SPECS.cl7,car={spec:sp};
  sim.resetPowertrain(car);
  for(let i=0;i<120;i++)sim.stepPowertrain(car,{throttle:1,brake:0},sp.topSpeed,1/120);
  assert.ok(sim.stepPowertrain(car,{throttle:1,brake:0},sp.topSpeed,1/120)>1,'disengaged spec keeps pulling at topSpeed');
  sp.speedLimiter=true;
  assert.ok(sim.stepPowertrain(car,{throttle:1,brake:0},sp.topSpeed+.1,1/120)<.05,'sp.speedLimiter=true applies governor at topSpeed');
  assert.equal(other.speedLimiter,false,'other cars keep their own speedLimiter');
});
