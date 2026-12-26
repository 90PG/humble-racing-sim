#!/usr/bin/env node
// Validate resolved vehicle files rather than looking for ID strings in source code.
import {CAR_ORDER} from '../src/js/application/settings.mjs';
import {vehicles} from '../src/js/simulation/vehicle-dynamics/vehicle-records.mjs';
import {CAR_SHAPES} from '../src/js/simulation/vehicle-dynamics/body-shapes.mjs';
import {createPowertrain} from '../src/js/simulation/vehicle-dynamics/310-car-specs.mjs';
import {trafficValues} from '../src/js/world/road-network/traffic.mjs';

const {CAR_SPECS}=createPowertrain({});
const checks=[
  ['车身截面',v=>CAR_SHAPES[v.id]],
  ['动力及原型',v=>v.prototype&&CAR_SPECS[v.id]?.mass>0],
  ['制动器',v=>[v.brakes.front,v.brakes.rear].every(a=>a?.diameter>0)],
  ['轮组',v=>[v.wheels.front,v.wheels.rear].every(a=>a?.widthMm>0&&a.rimWidthIn>0)&&
    Array.isArray(v.wheels.replacements)&&v.wheels.faces.A?.count>0],
  ['原厂色',v=>v.paint?.options?.length],
  ['车型分类',v=>v.catalog?.make&&v.catalog.body&&v.catalog.group&&v.catalog.engine],
  ['仪表',v=>v.instruments?.layout],
  ['声浪及排量',v=>v.spec.bicycle||v.sound&&(v.spec.electric||v.engineLab?.litres>0)],
  ['街车权重',v=>v.spec.bicycle||trafficValues[v.id]>0],
  ['中英文车名',v=>v.en?.name&&v.zh?.name]
];
const order=new Set(CAR_ORDER);
let bad=0;
for(const id of new Set([...order,...Object.keys(vehicles)])){
  const v=vehicles[id];
  const missing=!v?['车型资料']:!order.has(id)?['车库顺序']:checks.filter(([,test])=>!test(v)).map(([name])=>name);
  if(missing.length){console.error(id,'缺少',missing.join('、'));bad++}
}
if(bad||order.size!==CAR_ORDER.length)process.exitCode=1;
else console.log('全部',order.size,'台车登记完整 ✓');
