import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {CAR_ORDER} from '../src/js/application/settings.mjs';
import {vehicles} from '../src/js/simulation/vehicle-dynamics/vehicle-records.mjs';
import {createPowertrain} from '../src/js/simulation/vehicle-dynamics/310-car-specs.mjs';
import {trafficValues} from '../src/js/world/road-network/traffic.mjs';
import {CAR_FAMILIES} from '../src/js/presentation/hud/car-catalog.mjs';

test('each active vehicle reads its own configuration, wheels and brakes from one directory',()=>{
  const root=new URL('../reference/blueprints/',import.meta.url);
  const read=file=>JSON.parse(readFileSync(file,'utf8'));
  const ids=new Set();
  for(const dir of readdirSync(root,{withFileTypes:true})){
    if(!dir.isDirectory())continue;
    const folder=new URL(dir.name+'/',root);
    for(const name of readdirSync(folder)){
      if(!/^vehicle(?:-[a-z0-9]+)?\.json$/.test(name))continue;
      const data=read(new URL(name,folder)),{id}=data;
      assert.ok(!ids.has(id),id);
      ids.add(id);
      for(const part of ['brakes','wheels'])data[part]=read(new URL(name.replace('vehicle',part),folder));
      assert.deepEqual(vehicles[id],data,id);
      if(!data.spec.bicycle)assert.ok(trafficValues[id]>0,id);
      if(!data.spec.electric&&!data.spec.bicycle)assert.ok(data.engineLab.litres>0&&data.sound,id);
      if(data.family){
        const {key,rank,cover}=data.family;
        assert.equal(CAR_FAMILIES[key].versions[rank][0],id);
        assert.equal(CAR_FAMILIES[key].cover===id,cover);
      }
    }
  }
  assert.deepEqual([...ids].sort(),[...CAR_ORDER].sort());
});

test('R26B has four pulses per shaft revolution and a finite delay for each sound path',()=>{
  const {sound,exhaust}=vehicles['787b'];
  const pulses=sound.banks.flatMap(([angles])=>angles).sort((a,b)=>a-b);
  assert.deepEqual(pulses,[0,90,180,270,360,450,540,630]);
  assert.equal(exhaust.tips.length,1);
  assert.equal(sound.exhaust.tailpipes.length,sound.banks.length);
  assert.ok(sound.exhaust.tailpipes.every(length=>Number.isFinite(length)&&length>0));
});

test('simulation changes cannot overwrite factory gears or torque curves',()=>{
  const a=createPowertrain().CAR_SPECS.e90;
  a.gears[0]=0;
  a.torqueCurve[0][1]=0;
  const b=createPowertrain().CAR_SPECS.e90;
  assert.deepEqual(b.gears,vehicles.e90.spec.gears);
  assert.notEqual(b.gears[0],0);
  assert.notEqual(b.torqueCurve[0][1],0);
});
