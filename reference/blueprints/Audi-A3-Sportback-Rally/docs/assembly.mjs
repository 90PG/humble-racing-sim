// Capture stock paint, detachable spoiler and the game's own rolling gear.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../../src/js/presentation/three-renderer/car-object.mjs';
const src=readFileSync(new URL('../../../../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',src+';return window.THREE')({});
bindThree(T);
const game=new GameContext(),id='a3rally';
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain,applySpec}=game.simulation;
const {makeCar}=createCarObject({
  game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,part)=>part==='rim'?CAR_SHAPES[id].rimColor:
    part==='roof'?(CAR_SHAPES[id].roofColor??CAR_SPECS[id].accentColor):CAR_SPECS[id].paintColor,
  contactShadow:()=>new T.Texture()
});
applySpec(id);
const model=makeCar(id,true).models[id];
const {shell,wheelsGroup,rim,paint,roof}=model;
const car=new T.Group();
car.add(shell,wheelsGroup);
car.updateMatrixWorld(true);
const data={},p=new T.Vector3(),mesh=CAR_SHAPES[id].mesh;
let total=0;
car.traverseVisible(o=>{
  if(!o.isMesh)return;
  const {index,attributes:{position}}=o.geometry;
  const points=[];
  for(let i=0;i<(index?.count??position.count);i++){
    p.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(o.matrixWorld).multiplyScalar(1000);
    points.push(p.toArray().map(x=>+x.toFixed(4)));
  }
  let key=o.material===rim?'rim':o.material===paint?'paint':o.material===roof?'roof':'wheel'+o.material.color.getHexString();
  if(o.parent===shell){
    total+=points.length/3;
    if(mesh){
      const matched=Object.keys(mesh).filter(k=>k!=='xyz'&&mesh[k].length===points.length&&
        mesh[k].every((j,i)=>points[i].every((v,d)=>Math.abs(v-mesh.xyz[j*3+d])<.001)));
      assert.equal(matched.length,1,'unexpected '+o.name);
      key=matched[0];
    }
  }
  const tris=data[key]??=[];
  for(let i=0;i<points.length;i+=3)tris.push(points.slice(i,i+3));
});
if(mesh){
  assert.ok(total<=640);
  for(const k of Object.keys(mesh))if(!['xyz','glassNormals'].includes(k))assert.equal(data[k].length*3,mesh[k].length,k);
}
console.log(total,Object.fromEntries(Object.entries(data).map(([k,v])=>[k,v.length])));
writeFileSync(process.argv[2],JSON.stringify(data));
writeFileSync(process.argv[2]+'.scene',JSON.stringify(car.toJSON()));
