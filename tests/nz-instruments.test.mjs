import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {vehicleField,CAR_ORDER,GameContext,resolveSettings,settingsForSave} from '../src/js/application/runtime.mjs';

const {CAR_SPECS}=new GameContext().simulation;
const hud=file=>readFileSync(new URL('../src/js/presentation/hud/'+file,import.meta.url),'utf8');
const instruments=hud('521-nz-instruments.js');
function loadInstruments(){
  return vm.runInNewContext(instruments+'\n;({faces:VEHICLE_FACES,draw:vehicleInstrumentFace})',
    {RallyRuntime:{vehicleField}});
}

test('dashboard choice survives a lesson save and falls back for old or invalid preferences',()=>{
  for(const value of [undefined,true,'custom','constructor']){
    assert.equal(resolveSettings({dashboard:value}).dashboard,'universal');
  }
  for(const dashboard of ['universal','personal']){
    const settings=resolveSettings({dashboard,car:'s2000'},{touch:true});
    const restored=resolveSettings(JSON.parse(JSON.stringify(settingsForSave(settings,'ek9'))));
    assert.equal(restored.dashboard,dashboard);
    assert.equal(restored.car,'ek9');
  }
});

test('every playable vehicle has valid full and compact scales and all three live readings',()=>{
  const {faces,draw}=loadInstruments();
  for(const id of CAR_ORDER){
    const face=faces[id],spec=CAR_SPECS[id];
    assert.ok(face,id);
    if(face.tach)assert.ok(face.tach*1000>=spec.maxRpm,id+' tach limit');
    for(const compact of [false,true]){
      const svg=draw(face,spec,compact);
      assert.doesNotMatch(svg,/NaN|Infinity|undefined/,id);
      for(const value of ['speed','rpm','gear']){
        assert.equal(svg.split('data-reading="'+value+'"').length,2,id+' '+value);
      }
    }
  }
});

test('96 and 98 spec.R clusters use amber needles and 10000 rpm / 180 km/h scales',()=>{
  const {faces,draw}=loadInstruments();
  for(const id of ['dc2r96','dc2','db8r96','db8'])for(const compact of [false,true]){
    const svg=draw(faces[id],CAR_SPECS[id],compact);
    assert.match(svg,/data-reading="tach" data-start="-119" data-sweep="238" data-max="10000"/);
    assert.match(svg,/data-reading="road" data-start="-119" data-sweep="238" data-max="180"/);
    assert.ok(svg.includes('#ffce52')&&svg.includes('#211d26'));
  }
});

test('DC5 clusters keep their market-specific ranges, bottom-zero dials and face colours at both HUD sizes',()=>{
  const {faces,draw}=loadInstruments();
  for(const [id,colour,rpm,speed] of [
    ['dc5','#d2d4de',9000,180],['dc5raunz','#dedde0',9000,260],['dc5fl','#f3ecdc',9000,180],
    ['dc5is','#e1e0de',8000,180],['dc5s','#e7e6e1',8000,180],['dc5saunz','#e7e6e1',9000,260]
  ])for(const compact of [false,true]){
    assert.equal(faces[id].layout,'twin');
    const svg=draw(faces[id],CAR_SPECS[id],compact);
    assert.match(svg,new RegExp(`data-reading="tach" data-start="-180" data-sweep="270" data-max="${rpm}"`));
    assert.match(svg,new RegExp(`data-reading="road" data-start="-180" data-sweep="270" data-max="${speed}"`));
    assert.ok(svg.includes(`>${speed}</text>`),id);
    if(id==='dc5raunz'||id==='dc5saunz'){
      const scales=Array.from(svg.matchAll(/<g class="meter-scale".*?<\/g>/g),m=>m[0]);
      const labels=Array.from(scales[1].matchAll(/>(\d+)<\/text>/g),m=>+m[1]);
      assert.deepEqual(labels,compact?[0,60,120,180,260]:[0,40,80,120,160,200,260]);
    }
    const discs=svg.match(new RegExp(`<circle [^>]*fill="${colour}" stroke="#bdd0da"`,'g'));
    assert.equal(discs?.length,compact?2:4,id);
  }
});

test('FL5 +R keeps its 8000 rpm bar and 7000 rpm red zone at both HUD sizes',()=>{
  const {faces,draw}=loadInstruments();
  for(const compact of [false,true]){
    const svg=draw(faces.fl5,CAR_SPECS.fl5,compact);
    assert.match(svg,/data-reading="rpmArc" data-max="8000"/);
    assert.match(svg,/stroke-dasharray="0 87\.5 100 0" pathLength="100"/);
    assert.match(svg,/<g class="meter-gear">.*data-reading="gear"/);
  }
});

test('ND fabric and RF models use the local speedometer and the central tach starts vertically',()=>{
  const {faces,draw}=loadInstruments();
  const ids=['nd115','nd120','nd215','nd220','nd315','nd320','nd','nd12r','nd1rf','nd2rf','nd3rf'];
  assert.equal(new Set(ids.map(id=>faces[id])).size,ids.length);
  for(const id of ids){
    assert.equal(faces[id].speed,['nd120','nd220','nd320'].includes(id)?240:200,id);
    const svg=draw(faces[id],CAR_SPECS[id]);
    assert.equal(svg.includes('data-peak-rpm="7200"'),id==='nd12r');
    assert.match(svg,/translate\(180 66\)"><g data-reading="tach" data-start="-180" data-sweep="270"/,id);
    assert.match(svg,/translate\(305 66\)"><g data-reading="road" data-start="-180"/,id);
  }
});

test('shared HUD converts reverse, neutral, electric drive and 5-digit engine speeds consistently',()=>{
  const readings=[],car={},game={car,instruments:{update(...args){readings.push(args);return true}}};
  const draw=vm.runInNewContext(hud('520-hud.js')+'\nupdateHudInstruments',
    {game,settings:{dashboard:'personal'},$:()=>null});
  for(const [id,speed,gear,shown,rpm,hot] of [
    ['mc22',-12.5,-1,'R',18375,true],['s2000',0,0,'N',900,false],
    ['taycan',30,2,'D',18000,false],['taycan',-10,-1,'R',1250,false],
    ['fv2653',25,12,'12',1630,false],
  ]){
    Object.assign(car,{spec:CAR_SPECS[id],speed,gear,rpmVal:rpm+.2});
    draw(car.spec);
    assert.deepEqual(readings.pop(),['personal',car,Math.round(Math.abs(speed)*3.6),rpm,shown,hot]);
  }
});

test('G ball shows felt load, braking moves it forward and cornering moves it outwards',()=>{
  const create=vm.runInNewContext(instruments+'\ncreateGForceDial',{RallyRuntime:{vehicleField},hudCls(){}});
  let position;
  const dial=create({querySelector:id=>({
    setAttribute(_,value){if(id==='#g-dot')position=value.match(/-?[\d.]+/g).map(Number)},
  })});
  const sample=(forward,left)=>{
    dial(forward,left,Math.hypot(forward,left));
    return position;
  };
  assert.deepEqual(sample(-1,0),[0,-28]);
  assert.deepEqual(sample(1,0),[0,28]);
  assert.deepEqual(sample(0,.5),[14,0]);
  assert.deepEqual(sample(0,-.5),[-14,0]);
  // Heavy braking into a left turn pins the ball to the rim, preserving direction.
  const [x,y]=sample(-4,3);
  assert.ok(Math.abs(Math.hypot(x,y)-42)<.1);
  assert.ok(x>0&&y<0&&Math.abs(x/y+.75)<.01);
  assert.deepEqual(sample(0,0),[0,0]);
});
