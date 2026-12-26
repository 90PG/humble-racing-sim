// Measure the production makeCar() assembly in millimetres, including the
// original wheel colours, brake vertex colours and per-corner glass normals.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../../src/js/presentation/three-renderer/car-object.mjs';

const source=readFileSync(new URL('../../../../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',source+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({
  game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,key)=>key==='rim'?CAR_SHAPES[id].rimColor:CAR_SPECS[id].paintColor,
  contactShadow:()=>new T.Texture()
});
const car=makeCar('fl5',true);
const {shell,wheelsGroup,rim}=car.models.fl5;
const {xyz,glassNormals,...parts}=CAR_SHAPES.fl5.mesh;
const data={},normals=[],point=new T.Vector3(),tint=new T.Color();
let maxError=0;
function capture(group,wheels){
  group.updateWorldMatrix(true,true);
  group.traverseVisible(node=>{
    if(!node.isMesh)return;
    const {index,attributes:{position,color,normal}}=node.geometry;
    const vertices=Array.from({length:index?.count??position.count},(_,j)=>
      point.fromBufferAttribute(position,index?index.getX(j):j).applyMatrix4(node.matrixWorld)
        .multiplyScalar(1000).toArray());
    let tag;
    if(!wheels){
      // Compare the actual world transform and every vertex in triangle order.
      const matches=[];
      for(const [key,indices] of Object.entries(parts)){
        if(indices.length!==vertices.length)continue;
        let delta=0;
        for(const [j,i] of indices.entries()){
          for(let k=0;k<3;k++)delta=Math.max(delta,Math.abs(vertices[j][k]-xyz[3*i+k]));
          if(delta>.001)break;
        }
        if(delta<=.001)matches.push({key,delta});
      }
      assert.equal(matches.length,1,'unrecognised shell mesh '+node.name);
      tag=matches[0].key;
      maxError=Math.max(maxError,matches[0].delta);
      delete parts[tag];
    }
    for(let i=0;i<vertices.length;i+=3){
      if(wheels){
        const paint=node.material.vertexColors&&color
          ?tint.fromBufferAttribute(color,index?index.getX(i):i):node.material.color;
        // Rim vertex alpha selects factory paint or unpainted hardware.
        const alloy=node.material===rim;
        const masked=alloy&&color?.getW(index?index.getX(i):i)===0;
        tag=alloy&&!masked?'rim':'wheel'+paint.getHexString();
      }
      (data[tag]??=[]).push(vertices.slice(i,i+3).map(p=>p.map(x=>Math.round(x*1000)/1000)));
      if(tag==='glass')normals.push([0,1,2].map(j=>point.fromBufferAttribute(normal,i+j).toArray()));
    }
  });
}
capture(shell,false);
assert.deepEqual(Object.keys(parts),[]);
const body=Object.values(data).reduce((n,faces)=>n+faces.length,0);
capture(wheelsGroup,true);
const total=Object.values(data).reduce((n,faces)=>n+faces.length,0);
console.log({body,withoutWing:body-data.wing.length,wheels:total-body,total,maxErrorMm:maxError});
console.table(Object.fromEntries(Object.entries(data).map(([tag,tris])=>[tag,tris.length])));
const out=process.argv[2];
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'fl5.json'),JSON.stringify({parts:data,normals}));
