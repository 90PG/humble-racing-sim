import test from 'node:test';
import assert from 'node:assert/strict';
import {GameContext} from '../src/js/application/runtime.mjs';

test('NCEC soft-top RS uses Japanese 6MT ratios and crankshaft output across all three revisions',()=>{
  const {CAR_SPECS,engineTorque,totalGearRatio}=new GameContext().simulation;
  for(const [id,sixth,rated,redline] of [['nc1',.832,6700,7000],['nc2',.787,7000,7500],['nc',.787,7000,7500]]){
    const sp=CAR_SPECS[id];
    assert.deepEqual(sp.gears,[3.815,2.260,1.640,1.177,1,sixth],id);
    assert.equal(totalGearRatio(sp,6),sixth*4.1,id);
    assert.equal(sp.reverseRatio,3.603*4.1,id);
    assert.equal(sp.redline,redline,id);
    // Mazda Technical Review No.24, Fig.6. Later revisions use this as a low/mid-range estimate.
    for(const [rpm,expected] of [[1000,130],[1500,155],[2500,173],[3000,174],[4000,185],[6000,183]]){
      assert.ok(Math.abs(engineTorque(rpm,sp)-expected)<=2,id+' at '+rpm);
    }
    let ps=0,nm=0,powerRpm,torqueRpm;
    for(let rpm=sp.idleRpm;rpm<=sp.maxRpm;rpm++){
      const torque=engineTorque(rpm,sp);
      const power=torque*rpm*Math.PI/(30*735.49875);
      if(rpm>=2500&&rpm<=rated)assert.ok(torque>=189*.90,id+' at '+rpm);
      if(power>ps){ps=power;powerRpm=rpm;}
      if(torque>nm){nm=torque;torqueRpm=rpm;}
    }
    assert.deepEqual([Math.round(ps*100)/100,powerRpm,nm,torqueRpm],[170,rated,189,5000],id);
  }
});
