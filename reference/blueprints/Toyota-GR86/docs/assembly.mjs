// Extract the actual three.js assemblies in mm, including the stock wheel sets.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp} from '../../../../src/js/application/runtime.mjs';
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
  carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()
});
const id=process.argv[3],car=makeCar(id);
const out=process.argv[2];
mkdirSync(out,{recursive:true});
const {shell,wheelsGroup,paint,roof,rim,driver}=car.models[id],parts={};
// A driver is an animated attachment. Compare only body groups to the Blender source.
if(driver)driver.group.visible=false;
const mesh=CAR_SHAPES[id].mesh;
const sourceParts=mesh?new Set(Object.keys(mesh).filter(name=>name!=='xyz'&&name!=='glassNormals')):null;
let errorMm=0;
const p=new T.Vector3();
function collect(group,isWheel){
  group.updateWorldMatrix(true,true);
  group.traverseVisible(node=>{
    if(!node.isMesh)return;
    // ND roof controllers have a separate, animated source. Their complete
    // assemblies are compared in Mazda-MX-5-ND-RF/docs/checks.mjs.
    if(CAR_SHAPES[id].ndTop&&/^(ND|RF) /.test(node.name))return;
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
          p.fromBufferAttribute(positions,j).applyMatrix4(node.matrixWorld).sub(shell.position).multiplyScalar(1000);
          for(let k=0;k<3;k++)delta=Math.max(delta,Math.abs(p.getComponent(k)-mesh.xyz[3*i+k]));
          if(delta>.001)break;
        }
        if(delta<=.001)matches.push({key,delta});
      }
      assert.equal(matches.length,1,'unexpected mesh or changed triangle order in '+name);
      name=matches[0].key;
      sourceParts.delete(name);
      errorMm=Math.max(errorMm,matches[0].delta);
      if(name==='glass'&&mesh.glassNormals){
        const normals=geo.getAttribute('normal'),panes=[];
        for(const [j,i] of mesh.glass.entries()){
          const n=p.fromBufferAttribute(normals,j);
          assert.ok(n.distanceTo(new T.Vector3(...mesh.glassNormals[i]))<1e-5,'changed glass normal');
          if(j%3===0)panes.push([]);
          panes.at(-1).push(n.toArray());
        }
        writeFileSync(join(out,id+'-glass-normals.json'),JSON.stringify(panes));
      }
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
