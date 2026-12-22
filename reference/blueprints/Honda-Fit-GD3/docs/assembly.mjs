// Compare the final rendered vertices in game coordinates against the Blender export.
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
const {CAR_SPECS,resetPowertrain,rimDesigns,wheelFace,applySpec,wheelChange,wheelSets}=game.simulation;
const face=id=>rimDesigns[wheelFace(CAR_SPECS[id],game.settings.setup[id].rimStyle)];
const {makeCar}=createCarObject({
  game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,part)=>part==='rim'?(face(id).color??CAR_SHAPES[id].rimColor):CAR_SPECS[id].paintColor,
  contactShadow:()=>new T.Texture()
});
const out=process.argv[2];
mkdirSync(out,{recursive:true});
for(const id of ['fit01','fit08','fit14','fit20']){
  applySpec(id);
  const car=makeCar(id,true);
  const {shell,wheelsGroup,paint,roof,rim}=car.models[id];
  const mesh=CAR_SHAPES[id].mesh;
  const remaining=new Set(Object.keys(mesh).filter(k=>k!=='xyz'&&k!=='glassNormals'));
  const p=new T.Vector3();
  let errorMm=0,count=0;
  shell.updateWorldMatrix(true,true);
  shell.traverseVisible(node=>{
    if(!node.isMesh)return;
    // Frame and mirrors share the paint material. Match by the whole ordered
    // vertex stream, allowing for float32 rounding during assembly.
    const positions=node.geometry.getAttribute('position'),matches=[];
    assert.equal(node.geometry.index,null);
    count+=positions.count/3;
    for(const key of remaining){
      if(mesh[key].length!==positions.count)continue;
      let delta=0;
      for(const [j,i] of mesh[key].entries()){
        p.fromBufferAttribute(positions,j).applyMatrix4(node.matrixWorld).multiplyScalar(1000);
        for(let k=0;k<3;k++)delta=Math.max(delta,Math.abs(p.getComponent(k)-mesh.xyz[3*i+k]));
        if(delta>.001)break;
      }
      if(delta<=.001)matches.push({key,delta});
    }
    assert.equal(matches.length,1,id+' unexpected geometry '+node.name);
    remaining.delete(matches[0].key);
    errorMm=Math.max(errorMm,matches[0].delta);
  });
  assert.equal(remaining.size,0,'missing groups: '+[...remaining]);
  assert.ok(count<=500,id+' body budget exceeded');
  console.log(id,count,'triangles, max error (mm)',errorMm);
  function save(){
    const assembled=new T.Group(),sp=CAR_SPECS[id],{letter,oemName}=face(id);
    assembled.add(shell.clone(),wheelsGroup.clone());
    // Object3D.toJSON serializes local matrices without updating the pivots.
    assembled.updateMatrixWorld(true);
    for(const pivot of assembled.children[1].children){
      const centre=new T.Vector3().setFromMatrixPosition(pivot.matrix);
      const axle=sp.wheelFit.axles[centre.z>0?0:1];
      assert.ok(Math.abs(Math.abs(centre.z)*2-sp.wheelbase)<1e-5);
      assert.ok(Math.abs(centre.y-axle.radius)<1e-5&&Math.abs(Math.abs(centre.x)-axle.halfTrack)<1e-5);
    }
    const {inches,j,size}=sp.wheelFit.axles[0];
    writeFileSync(join(out,id+(letter==='A'?'-scene':'-standard')+'.json'),JSON.stringify({
      model:assembled.toJSON(),paint:paint.uuid,roof:roof.uuid,rim:rim.uuid,count,
      wheel:{letter,oemName,inches,j,size}
    }));
  }
  save();
  if(id==='fit01'||id==='fit20'){
    const sp=CAR_SPECS[id],setup=game.settings.setup[id];
    const smaller=wheelChange(sp,setup,'rimStep',-1);
    Object.assign(setup,{rimStyle:25,setIdx:wheelSets(sp,false).indexOf(smaller)});
    applySpec(id);
    car.syncWheels(id);
    save();
  }
}
