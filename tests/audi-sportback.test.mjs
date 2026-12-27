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

test('8Y German standard wheels and Sportback campaign options use separate factory slots',()=>{
  const sim=new GameContext().simulation;
  for(const [id,standard,press,widths] of [
    ['a3','C5X','C8X',[7,7]],['s3','F30','49D',[8,8]],['rs3','5-Y','64U',[9,8]]
  ]){
    const sp=sim.CAR_SPECS[id];
    const [stock,ad]=[0,sim.rimStyles.indexOf('factoryB')].map(i=>sim.rimDesigns[sim.wheelFace(sp,i)]);
    assert.deepEqual([stock.code,ad.code],[standard,press]);
    assert.deepEqual([sp.wheels.front.rimWidthIn,sp.wheels.rear.rimWidthIn],widths);
    assert.equal(stock.inches,sp.wheels.front.rimIn);
    assert.equal(stock.color,CAR_SHAPES[id].rimColor);
    assert.ok(stock.paired&&stock.count===5);
    assert.equal(ad.inches,19);
    assert.equal(stock.machined===true,id==='s3');
    assert.equal(ad.count,id==='rs3'?10:5);
  }
});

test('8Y effective gear ratios decrease and packed loops carry the correct firing frequency',()=>{
  const sim=new GameContext().simulation;
  for(const id of ['a3','s3','rs3']){
    const sp=sim.CAR_SPECS[id];
    const ratios=sp.gears.map((_,i)=>sim.totalGearRatio(sp,i+1));
    assert.ok(ratios.every((r,i)=>r>0&&(!i||r<ratios[i-1])),id);
    assert.ok(sim.totalGearRatio(sp,-1)>0);
    const clips=banks.engines[banks.vehicles[id]].clips;
    assert.equal(clips.length,18);
    for(const [rpm,load,data] of clips){
      const samples=Float64Array.from(Buffer.from(data,'base64'),b=>{
        const x=(b>127?b-256:b)/127;
        return Math.sign(x)*Math.expm1(Math.abs(x)*Math.log(256))/255;
      });
      const peak=Math.max(...samples.map(Math.abs));
      assert.ok(peak>.001&&peak<1,id+' '+rpm);
      if(load!==1||rpm<2000)continue;
      const energy=order=>{
        let x=0,y=0;
        const freq=2*Math.PI*order*rpm/(120*banks.sampleRate);
        samples.forEach((v,i)=>{x+=v*Math.cos(freq*i);y+=v*Math.sin(freq*i)});
        return Math.hypot(x,y);
      };
      assert.ok(energy(sp.cyl)>energy(sp.cyl===4?5:4),id+' '+rpm);
    }
  }
});
