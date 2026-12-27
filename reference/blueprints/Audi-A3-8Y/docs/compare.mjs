// Capture stock paint, detachable spoiler and the game's own rolling gear.
import {readFileSync,writeFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../../src/js/presentation/three-renderer/car-object.mjs';
const src=readFileSync(new URL('../../../../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',src+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain,applySpec}=game.simulation;
const {makeCar}=createCarObject({
  game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,part)=>part==='rim'?CAR_SHAPES[id].rimColor:
    part==='roof'?(CAR_SHAPES[id].roofColor??CAR_SPECS[id].accentColor):CAR_SPECS[id].paintColor,
  contactShadow:()=>new T.Texture()
});
const cars={};
for(const id of ['a3','s3','rs3']){
  applySpec(id);
  const {shell,wheelsGroup,paint,roof}=makeCar(id,true).models[id];
  const car=new T.Group();
  car.add(shell,wheelsGroup);
  car.updateMatrixWorld(true);
  const groups=cars[id]={};
  car.traverseVisible(o=>{
    if(!o.isMesh)return;
    const {index,attributes:{position}}=o.geometry;
    const color=[paint,roof].includes(o.material)?'91b1cb':o.material.color.getHexString();
    const points=groups[color]??=[],p=new T.Vector3();
    for(let i=0;i<(index?.count??position.count);i++){
      p.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(o.matrixWorld);
      points.push(...p.toArray().map(x=>Math.round(x*1000)));
    }
  });
}
writeFileSync(new URL('geometry.js',import.meta.url),'const cars='+JSON.stringify(cars));
