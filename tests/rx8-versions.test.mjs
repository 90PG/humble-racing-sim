import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAR_ORDER,CAR_SHAPES,GameContext} from '../src/js/application/runtime.mjs';
import {vehicles} from '../src/js/simulation/vehicle-dynamics/vehicle-records.mjs';
import {trafficValues,trafficModel} from '../src/js/world/road-network/traffic.mjs';
import {createCarUi} from '../src/js/presentation/hud/car-ui.mjs';
import {setLang} from '../src/js/infrastructure/i18n/index.mjs';

const sim=new GameContext().simulation;
const {specPeaks,gearboxLabel,rotaryLabel}=createCarUi(sim);
// Year, transmission, output, mass, wheel size and body tooling.
const trims={
  rx8base:    [2003,'5MT',210,1310,16,'rx8'],
  rx8e:       [2003,'4AT',210,1330,16,'rx8'],
  rx8:        [2003,'6MT',250,1310,18,'rx8'],
  rx8ms:      [2004,'6MT',250,1340,18,'rx8ms'],
  rx8e06:     [2006,'6AT',215,1340,16,'rx8'],
  rx840mt:    [2007,'6MT',250,1310,18,'rx8'],
  rx840at:    [2007,'6AT',215,1350,18,'rx8'],
  rx8base08:  [2008,'5MT',215,1340,17,'rx8s08'],
  rx8e08:     [2008,'6AT',215,1360,17,'rx8s08'],
  rx8s08:     [2008,'6MT',235,1350,18,'rx8s08'],
  rx8rs:      [2008,'6MT',235,1350,19,'rx8rs'],
  rx8spirit:  [2011,'6MT',235,1350,19,'rx8rs'],
  rx8spiritat:[2011,'6AT',215,1370,18,'rx8s08']
};
const ratings={
  210:[154,7200,222,5000,7500,4], 215:[158,7450,216,5500,7500,6],
  250:[184,8500,216,5500,9000,6], 235:[173,8200,216,5500,9000,6]
};
const transmissions={
  '4AT':[[2.785,1.545,1,.694],2.272,4.3],
  '6AT':[[3.538,2.06,1.404,1,.713,.582],3.168,4.3],
  '5MT':[[3.483,2.015,1.391,1,.806],3.288,4.3],
  '6MT':[[3.76,2.269,1.539,1.187,1,.843],3.564,4.444],
  '5MT08':[[3.483,2.015,1.391,1,.806],3.288,4.444],
  '6MT08':[[3.815,2.26,1.536,1.177,1,.787],3.603,4.777]
};
const ids=Object.keys(trims);
test('SE3P four- and six-port engines reach their rated peaks with the correct gearbox and tachometer',()=>{
  assert.deepEqual(CAR_ORDER.filter(id=>vehicles[id].family?.key==='rx8'),ids);
  for(const [id,[year,box,ps,mass]] of Object.entries(trims)){
    const sp=sim.CAR_SPECS[id],{family,engineLab,instruments}=vehicles[id];
    const [pKw,pR,tQ,tR,redline,ports]=ratings[ps];
    assert.deepEqual([family.year,family.gearbox,family.market],[year,box,'jp'],id);
    assert.deepEqual([sp.rotors,sp.drive,sp.mass,sp.redline],[2,'rwd',mass,redline],id);
    assert.deepEqual([engineLab.code,engineLab.litres,engineLab.intakePorts],['13B-MSP RENESIS',1.308,ports],id);
    assert.deepEqual([instruments.layout,instruments.tach],['rotary',redline===9000?10:9],id);
    assert.deepEqual(specPeaks(sp),{ps,pKw,pR,tQ,tR},id);
    // A linearly interpolated torque curve can peak in power between its knots.
    let peak=0,rated;
    for(let rpm=sp.idleRpm;rpm<=redline;rpm++){
      const output=sim.engineTorque(rpm,sp)*rpm;
      if(output>peak){peak=output;rated=rpm}
    }
    assert.equal(rated,pR,id);
    const [ratios,reverse,final]=transmissions[box+(box.endsWith('MT')&&year>=2008?'08':'')];
    assert.deepEqual(sp.gears,ratios,id);
    assert.equal(sp.final,final,id);
    assert.ok(Math.abs(sim.totalGearRatio(sp,-1)-reverse*final)<1e-6,id);
    ratios.forEach((ratio,i)=>assert.equal(sim.totalGearRatio(sp,i+1),ratio*final,id));
  }
});

test('SE3P spec labels distinguish the two generations of automatic and the two manual gearboxes',()=>{
  for(const lang of ['en','zh']){
    setLang(lang);
    for(const [id,[,,ps]] of Object.entries(trims)){
      const sp=sim.CAR_SPECS[id],gear=vehicles[id].family.gearbox;
      const kind=gear.endsWith('AT')?(lang==='zh'?' 速自动':'-speed automatic'):(lang==='zh'?' 速手动':'-speed manual');
      assert.ok(gearboxLabel(sp,sp.final).startsWith(gear[0]+kind),id);
      const engine=rotaryLabel(sp);
      assert.ok(engine.includes('13B-MSP RENESIS')&&engine.includes('654 cm³ × 2'),id);
      assert.ok(engine.includes(ratings[ps][5]+(lang==='zh'?' 个进气口':' intake ports')),id);
    }
  }
});

test('SE3P standard, sport, anniversary and final edition equipment follows the specific trim',()=>{
  assert.equal(new Set(ids.map(id=>CAR_SHAPES[id].mesh.xyz)).size,4);
  for(const [id,[year,gear,,,rim,body]] of Object.entries(trims)){
    const sp=sim.CAR_SPECS[id],{mesh}=CAR_SHAPES[id];
    assert.equal(mesh.xyz,CAR_SHAPES[body].mesh.xyz,id);
    assert.equal(sp.bodyLength,year>=2008?4.47:4.435,id);
    assert.equal(sp.wheelbase,2.7,id);
    assert.deepEqual(sp.axleTracks,rim===19?[1.505,1.51]:rim===17?[1.5,1.5]:[1.5,1.505],id);
    for(const axle of [0,1]){
      const wheel=sim.factoryWheel(sp,axle);
      assert.deepEqual([wheel.mm,wheel.aspect,wheel.inches,wheel.j],[225,({16:55,17:50,18:45,19:40})[rim],rim,rim<18?7.5:8],id);
      assert.equal(wheel.brakeInfo.diameter,axle?302:rim>=18?323:303,id);
      assert.equal(wheel.brakeSpec.color===0xc92d2b,year===2011,id);
    }
    assert.equal(!!mesh.fog?.length,id!=='rx8ms'&&(gear==='6MT'||year===2007||year===2011),id);
    assert.equal((mesh.wing?.length??0)/3,body==='rx8ms'?68:body==='rx8rs'?52:0,id);
    assert.equal(vehicles[id].wing.styles.includes('none'),!!mesh.wing,id);
    assert.equal(mesh.tail.length/3,year>=2008?24:16,id);
    const colors=vehicles[id].paint.options;
    assert.equal(colors.filter(p=>p.press).length,1,id);
    if(year===2003)assert.equal(colors.at(-1).id,'snowflake');
    if(year===2007)assert.deepEqual(colors.map(c=>c.id),['marble-white']);
    if(year===2011)assert.deepEqual(colors.map(c=>c.id),['aluminum','sparkling-black','crystal-white']);
  }
  assert.equal(CAR_SHAPES.rx8spirit.rimColor,0xb28b52);
  assert.equal(CAR_SHAPES.rx8spiritat.rimColor,0x626871);
  assert.ok(sim.CAR_SPECS.rx8rs.suspK>sim.CAR_SPECS.rx8s08.suspK);
  assert.ok(sim.CAR_SPECS.rx840at.suspK>sim.CAR_SPECS.rx8e06.suspK);
  assert.ok(sim.CAR_SPECS.rx8ms.pedalRate>sim.CAR_SPECS.rx8.pedalRate);
});

test('RX-8 tuning stays on the saved trim and the traffic family retains its original weight',()=>{
  const {settings,simulation:s}=new GameContext();
  const snapshot=structuredClone(ids.map(id=>[settings.setup[id],settings.upgrades[id]]));
  settings.setup.rx8.wF=1;
  settings.upgrades.rx8.b=2;
  s.applySpec('rx8');
  assert.notEqual(s.tyreWidthMm('rx8','F'),225);
  for(const [i,id] of ids.entries()){
    if(id==='rx8')continue;
    assert.deepEqual([settings.setup[id],settings.upgrades[id]],snapshot[i],id);
    assert.equal(s.tyreWidthMm(id,'F'),225,id);
  }
  assert.ok(Math.abs(ids.reduce((sum,id)=>sum+1/trafficValues[id],0)-1/46)<1e-12);
  const total=Object.values(trafficValues).reduce((a,b)=>a+1/b,0);
  let cursor=0;
  for(const [id,value] of Object.entries(trafficValues)){
    if(trims[id])assert.equal(trafficModel((cursor+.5/value)/total).type,id);
    cursor+=1/value;
  }
});

test('each RX-8 uses the 13B-MSP bank and the correct operating range in the audio profiles',()=>{
  const json=file=>JSON.parse(readFileSync(new URL('../'+file+'.json',import.meta.url),'utf8'));
  const generated='tools/ek9-sound-lab/generated/';
  const bank=json('src/audio/revforge-banks'),fleet=json(generated+'revforge-fleet');
  const catalogs=['engine-catalog','structure-catalog','detail-catalog'].map(name=>json(generated+name));
  for(const id of ids){
    assert.equal(bank.vehicles[id],'13B-MSP',id);
    const {redline,maxRpm}=sim.CAR_SPECS[id];
    const engine=fleet.find(v=>v.id===id);
    assert.deepEqual([engine.engine,engine.rotors,engine.litres,engine.redline,engine.maxRpm],
      ['13B-MSP',2,1.308,redline,maxRpm],id);
    for(const catalog of catalogs)assert.equal(catalog.vehicles[id].engine,'13B-MSP',id);
  }
});
