import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSimulation,defaultSetup,defaultUpgrades,SURFACE_DEFAULTS,qRot} from '../src/js/simulation/index.mjs';
import {trafficBodyContacts} from '../src/js/simulation/collision-system/traffic-body.mjs';

function crash(speed,z=0,type='broncoraptor',chain=false,tuned=false){
  const settings={setup:{[type]:defaultSetup()},upgrades:{[type]:defaultUpgrades()}};
  const sim=createSimulation({settings,track:{},SURFACE_PARAMS:SURFACE_DEFAULTS});
  if(tuned){
    // 换直径不同的目录轮组（b=2 大制动件下须从 large 目录选，setIdx 指向 standard 稳定序）+ 自由胎宽步进
    const large=sim.wheelSets(sim.CAR_SPECS[type],true),set=large.find(s=>s.ratios.some(r=>Math.abs(r-1)>1e-9));
    Object.assign(settings.setup[type],{rimStep:set?.rimStep??0,setIdx:set?sim.wheelSets(sim.CAR_SPECS[type],false).indexOf(set):0,wF:1,wR:1,tire:4,psi:21});
    Object.assign(settings.upgrades[type],{w:2,b:2,s:3});
    sim.applySpec(type);
    assert.notEqual(sim.CAR_SPECS[type].wheelR,sim.SPEC_BASE[type].wheelR);
  }
  const player={spec:sim.CAR_SPECS.taycan,position:{x:-3,y:0,z},yaw:Math.PI/2,speed};
  sim.ensureRb(player);
  const first={id:1,x:0,y:0,z:0,type,speed:0,yaw:0,edge:{from:0}};
  const second={...first,id:2,x:4},bridge={...first,id:3,y:6};
  const events=[];
  const step=trafficBodyContacts(player,chain?[first,second,bridge]:[first,bridge],sim,(b,sampleWheels)=>({
    wheels:sampleWheels(b.spec,()=> 'tarmac'),surface:'tarmac',
    controls:{throttle:0,brake:.2,steer:0},assists:{abs:true}
  }),event=>events.push(event));
  step();
  assert.ok(first.body);
  assert.equal(first.body.spec,sim.SPEC_BASE[type]);
  player.position.x=-100;
  let up=1;
  for(let i=0;i<600;i++){
    step();
    up=Math.min(up,qRot(first.body.rb.q,[0,1,0])[1]);
    assert.ok(Number.isFinite(first.x+first.y+first.z+first.speed));
  }
  assert.equal(bridge.body,undefined);
  return {up,first,second,events};
}

test('traffic contact observation identifies the contacted entity and excludes other road layers',()=>{
  const {events}=crash(8);
  assert.ok(events.length>0);
  assert.ok(events.every(event=>event.type==='collision'&&event.id===1));
});

test('low-speed contact slides without flipping, severe SUV side impact reaches roof',()=>{
  const light=crash(8);
  assert.ok(light.up>.95&&light.first.x>.5);
  assert.ok(crash(75).up<-.9);
});

test('off-centre impact spins a saloon and a secondary collision transfers momentum',()=>{
  assert.ok(Math.abs(crash(20,1.4,'sedan05').first.yaw)>1);
  assert.ok(crash(25,0,'sedan05',true).second.x>4.1);
});

for(const id of ['r53','r56','f56','r53jcw','r56jcw','f56jcw','city13','zc31s','zc32s','zc33s','r35','rx8base','rx8e','rx8','rx8ms','rx8e06','rx840mt','rx840at','rx8base08','rx8e08','rx8s08','rx8rs','rx8spirit','rx8spiritat','e90','sq7','x7g07','fl5','ef8','ef9','dc2r96','dc2','db8r96','db8','gc8wrx','gc8sti','gc8r'])test(id+' player tuning does not transfer to traffic mass, tyres or crash dynamics',()=>{
  const stock=crash(16,.6,id),tuned=crash(16,.6,id,false,true);
  assert.deepEqual(tuned.first.body.rb,stock.first.body.rb);
  assert.deepEqual(tuned.first.body.tyreState,stock.first.body.tyreState);
});
