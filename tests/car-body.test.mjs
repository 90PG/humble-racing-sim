import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../src/js/application/runtime.mjs';
import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../src/js/presentation/three-renderer/car-object.mjs';
const three=readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',three+';return window.THREE')({});
bindThree(T);

function buildCar(){
  const game=new GameContext();
  game.scene=new T.Scene();
  const {CAR_SPECS,resetPowertrain,applySpec}=game.simulation;
  applySpec('crv');
  const {makeCar}=createCarObject({
    game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:(id,part)=>part==='rim'?CAR_SHAPES[id].rimColor:CAR_SPECS[id].paintColor,
    contactShadow:()=>new T.Texture(),
  });
  return makeCar('crv',false);
}

test('each registered vehicle contributes exactly one shell to the body',()=>{
  const car=buildCar();
  const shells=Object.values(car.models).map(model=>model.shell);
  assert.equal(shells.length,CAR_ORDER.length);
  assert.equal(new Set(shells).size,shells.length);
  assert.equal(car.body.children.length,shells.length);
  for(const id of CAR_ORDER){
    assert.equal(car.models[id].shell.parent,car.body,id);
  }
  for(const id of ['crv','s2000','fit20','crv']){
    car.setType(id);
    const model=car.models[id];
    assert.deepEqual(car.body.children.filter(obj=>obj.visible),[model.shell]);
    assert.equal(car.headlamps,model.shell.userData.headlamps);
    assert.ok(model.wheelsGroup.visible);
  }
});

test('CR-V and AP1 retain the complete body and factory wheel centres',()=>{
  const car=buildCar();
  for(const [id,faces,halfBase,frontTrack,rearTrack,frontRadius,rearRadius] of [
    ['crv',516,1.31,1.565,1.565,.36215,.36215],
    ['s2000',666,1.2,1.47,1.51,.31595,.3157]
  ]){
    const {shell,driver,wheels}=car.models[id];
    let tris=0;
    for(const part of shell.children){
      if(part===driver?.group)continue;
      part.traverse(obj=>{
        if(obj.isMesh)tris+=(obj.geometry.index??obj.geometry.attributes.position).count/3;
      });
    }
    assert.equal(tris,faces,id);
    assert.equal(wheels.length,4);
    for(const w of wheels){
      const {x,y,z}=w.pivot.position;
      assert.ok(Math.abs(2*Math.abs(x)-(w.front?frontTrack:rearTrack))<1e-6,id);
      assert.ok(Math.abs(z-(w.front?halfBase:-halfBase))<1e-6,id);
      assert.ok(Math.abs(y-(w.front?frontRadius:rearRadius))<1e-6,id);
    }
  }
});
