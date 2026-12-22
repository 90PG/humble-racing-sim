// Extract the actual three.js assemblies in mm, including the stock wheel sets.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../../src/js/presentation/three-renderer/car-object.mjs';

const read=name=>readFileSync(new URL('../../../../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({
  game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,key)=>key==='rim'?CAR_SHAPES[id].rimColor:CAR_SPECS[id].paintColor,contactShadow:()=>new T.Texture()
});
const id='sq7',car=makeCar(id,true);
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
    // Frame and mirrors share the paint material. Identify the original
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
      if(name==='glass'&&mesh.glassNormals){
        const normals=geo.getAttribute('normal');
        const vectors=mesh.glass.map((vertex,i)=>{
          const n=new T.Vector3().fromBufferAttribute(normals,i);
          assert.ok(n.distanceTo(new T.Vector3(...mesh.glassNormals[vertex]))<1e-6);
          return n.toArray();
        });
        writeFileSync(join(out,id+'-glass.json'),JSON.stringify(vectors));
      }
      sourceParts.delete(name);
      errorMm=Math.max(errorMm,matches[0].delta);
    }
    const colors=geo.getAttribute('color');
    for(let i=0;i<(index?.count??positions.count);i+=3){
      // Keep the factory rim's machined lands and the fixed rotor distinct.
      let group=name;
      if(isWheel&&colors){
        const k=index?index.getX(i):i;
        if(mat===rim){
          const bright=[0,1,2].filter(j=>{
            const v=index?index.getX(i+j):i+j;
            return colors.getW(v)===0&&colors.getX(v)>.5;
          });
          group=bright.length>=2?'cut':'titanium';
        }else group=colors.getX(k)<.055?'caliper':'rotor';
      }
      const faces=parts[group]??=[];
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
writeFileSync(join(out,id+'-paint.json'),JSON.stringify(CAR_SPECS[id].paintColor.toString(16).padStart(6,'0')));
console.log(id,count,'body triangles',Object.fromEntries(Object.entries(parts).map(([key,a])=>[key,a.length])));
writeFileSync(join(out,id+'.json'),JSON.stringify(parts));
