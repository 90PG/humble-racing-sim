import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameContext} from '../src/js/application/runtime.mjs';
import {CAR_SHAPES} from '../src/js/simulation/vehicle-dynamics/body-shapes.mjs';
import banks from '../src/audio/revforge-banks.json' with {type:'json'};

test('8Y road trims retain their powertrains and leave the rally kit on the film car',()=>{
  const sim=new GameContext().simulation;
  for(const [id,drive,cyl,kw,nm] of [['a3','fwd',4,110,250],['s3','awd',4,245,420],['rs3','awd',5,294,500]]){
    const sp=sim.CAR_SPECS[id],shape=CAR_SHAPES[id];
    assert.deepEqual([sp.drive,sp.cyl],[drive,cyl]);
    assert.equal(Math.max(...sp.torqueCurve.map(p=>p[1])),nm);
    assert.equal(Math.round(Math.max(...sp.torqueCurve.map(([rpm,t])=>rpm*t/9549))),kw);
    assert.ok(!shape.trimChart&&!shape.mesh.wing&&!shape.mesh.scoop);
    assert.ok(banks.engines[banks.vehicles[id]].clips.length);
    for(const [index,axle] of ['front','rear'].entries())
      assert.equal(sim.factoryWheel(sp,index).discRadius,sp.brakes[axle].diameter/2000);
  }
  assert.ok(CAR_SHAPES.a3rally.mesh.wing.length&&CAR_SHAPES.a3rally.trimChart);
});

test('8Y stock dimensions and rear light geometry remain independent of the rally car',()=>{
  const {CAR_SPECS}=new GameContext().simulation;
  const tails=new Set([CAR_SHAPES.a3rally.mesh.tail]);
  for(const [id,l,w,h,b,f,r] of [
    ['a3',4352,1816,1441,2635,1554,1525],
    ['s3',4354,1816,1431,2631,1549,1518],
    ['rs3',4381,1851,1430,2631,1592,1524]
  ]){
    const shape=CAR_SHAPES[id],sp=CAR_SPECS[id],{mesh}=shape;
    tails.add(mesh.tail);
    const xs=mesh.paint.map(j=>mesh.xyz[j*3]),zs=mesh.paint.map(j=>mesh.xyz[j*3+2]);
    assert.deepEqual([Math.max(...zs)-Math.min(...zs),Math.max(...xs)-Math.min(...xs)],[l,w]);
    assert.equal(Math.max(...mesh.roof.map(j=>mesh.xyz[j*3+1]))+sp.rideLift*1000,h);
    assert.deepEqual([sp.wheelbase,...sp.axleTracks].map(m=>Math.round(m*1000)),[b,f,r]);
  }
  assert.equal(tails.size,4);
});
