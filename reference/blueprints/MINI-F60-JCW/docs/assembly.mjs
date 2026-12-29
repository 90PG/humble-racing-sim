// Extract the actual three.js assemblies in mm, including the stock wheel sets.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,basename} from 'node:path';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../../src/js/presentation/three-renderer/car-object.mjs';

const read=name=>readFileSync(new URL('../../../../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain,wheelSets,wheelFace,rimStyles,rimDesigns,applySpec}=game.simulation;
const {makeCar}=createCarObject({
  game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,key)=>key==='rim'?rimDesigns[wheelFace(CAR_SPECS[id],game.settings.setup[id]?.rimStyle)].color
    :CAR_SHAPES[id][key+'Color']??CAR_SPECS[id].paintColor,
  contactShadow:()=>new T.Texture()
});
const id='f60jcw',car=makeCar(id,true);
const out=process.argv[2];
mkdirSync(out,{recursive:true});
const {shell,wheelsGroup,paint,roof,rim}=car.models[id],parts={};
const mesh=CAR_SHAPES[id].mesh;
const sourceParts=mesh?new Set(Object.keys(mesh).filter(name=>name!=='xyz'&&name!=='glassNormals')):null;
let errorMm=0;
const p=new T.Vector3();
function collect(group,isWheel){
  group.updateWorldMatrix(true,true);
  group.traverseVisible(node=>{
    if(!node.isMesh)return;
    const mat=node.material,geo=node.geometry;
    let name=isWheel?(mat===rim?'rim':'wheel'+mat.color.getHexString()):
      mat===paint?'paint':mat===roof?'roof':mat===car.tail?'tail':
      mat===shell.userData.headlamps.head?'head':mat.roughness===.19?'glass':
      node.name==='Mirror glass'?'mirror':node.name==='Mirror housings'?'housing':
      'detail'+mat.color.getHexString();
    const positions=geo.getAttribute('position'),index=geo.getIndex();
    // Several groups share a single material. Identify the original
    // groups by their full vertex sequence, allowing only float32 rounding.
    if(!isWheel&&mesh){
      const matches=[];
      for(const key of sourceParts){
        if(mesh[key].length!==positions.count)continue;
        let delta=0;
        for(const [j,i] of mesh[key].entries()){
          p.fromBufferAttribute(positions,j).applyMatrix4(node.matrixWorld).multiplyScalar(1000);
          for(let k=0;k<3;k++)delta=Math.max(delta,Math.abs(p.getComponent(k)-mesh.xyz[3*i+k]));
          if(delta>.001)break;
        }
        if(delta<=.001)matches.push({key,delta});
      }
      assert.equal(matches.length,1,'unexpected mesh or changed triangle order in '+name);
      name=matches[0].key;
      sourceParts.delete(name);
      errorMm=Math.max(errorMm,matches[0].delta);
    }
    const faces=parts[name]??=[];
    for(let i=0;i<(index?.count??positions.count);i+=3){
      faces.push([0,1,2].map(j=>p.fromBufferAttribute(positions,index?index.getX(i+j):i+j)
        .applyMatrix4(node.matrixWorld).toArray().map(v=>Math.round(v*1e6)/1e3)));
    }
  });
}
collect(shell,false);
if(mesh){
  assert.equal(sourceParts.size,0,'missing groups: '+[...sourceParts]);
  console.log('largest assembly error (mm)',errorMm);
}
const count=Object.values(parts).reduce((n,v)=>n+v.length,0);
collect(wheelsGroup,true);
console.log(id,count,'body triangles',Object.fromEntries(Object.entries(parts).map(([key,a])=>[key,a.length])));
writeFileSync(join(out,id+'.json'),JSON.stringify(parts));

// Retain the real materials, split glass normals and wheel transforms for
// the same-camera WebGL comparisons. This file stays in the work folder.
const scene=new T.Scene();
scene.add(shell,wheelsGroup);
shell.visible=wheelsGroup.visible=true;
scene.updateMatrixWorld(true);
writeFileSync(join(out,'scene.json'),JSON.stringify({
  scene:scene.toJSON(),paint:paint.uuid,roof:roof.uuid,rim:rim.uuid,wing:car.models[id].factoryWing?.uuid,
  stripes:CAR_SHAPES[id].racingStripes
}));

// A single front corner is enough to check the alloy, tyre, rotor and caliper.
// Keep the working rim picker and the catalogue on the same sizing path.
if(basename(out)!=='before'){
  const catalogue=[];
  const sp=CAR_SPECS[id],sets=wheelSets(sp,false);
  for(const [rimStyle,name] of rimStyles.entries()){
    const design=rimDesigns[wheelFace(sp,rimStyle)];
    if(!design.letter||!design.tyre||(rimStyle&&design.letter==='A'))continue;
    const setIdx=sets.findIndex(set=>set.axles.every(axle=>axle.size===design.tyre));
    assert.ok(setIdx>=0,name);
    Object.assign(game.settings.setup[id],{rimStyle,setIdx,rimStep:sets[setIdx].rimStep});
    applySpec(id);
    car.syncWheels(id);
    const corner=car.models[id].wheels.find(w=>w.front&&w.side>0).pivot.clone();
    corner.position.set(0,0,0);
    const showcase=new T.Scene();
    showcase.add(corner);
    showcase.updateMatrixWorld(true);
    const {size,j}=sp.wheelFit.axles[0];
    assert.equal(size,design.tyre);
    catalogue.push({scene:showcase.toJSON(),rim:rim.uuid,code:design.code,name:design.name,
      size,j,inches:design.inches,accessory:design.accessory});
  }
  assert.equal(catalogue.length,5);
  writeFileSync(join(out,'wheels.json'),JSON.stringify(catalogue));
}
