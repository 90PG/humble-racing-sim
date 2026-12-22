// node assembly.mjs <Blender export directory> <output directory>
// Compare every triangle in the stock game assemblies, retaining vertex order and mm units.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {GameContext,CAR_ORDER,CAR_SHAPES} from '../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../../src/js/presentation/three-renderer/car-object.mjs';

const [source,out]=process.argv.slice(2);
const code=readFileSync(new URL('../../../../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',code+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,part)=>part==='rim'?CAR_SHAPES[id].rimColor:CAR_SPECS[id].paintColor,
  contactShadow:()=>new T.Texture()});
const labels={
  'Mirror housings':'housing','Mirror glass':'mirror','Metal trim':'metal',
  'Roadster windscreen frame':'frame','Roadster windscreen lining':'lining',
  'Roadster curved windscreen':'glass','Roadster fixed quarter windows':'quarter',
  'Roadster quarter window channels':'divider'
};
mkdirSync(out,{recursive:true});
const p=new T.Vector3();
function triangles(node){
  const {index,attributes:{position}}=node.geometry;
  const points=[];
  for(let i=0;i<(index??position).count;i++){
    p.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(node.matrixWorld);
    if(i%3===0)points.push([]);
    points.at(-1).push(p.toArray().map(x=>x*1000));
  }
  return points;
}
for(const [i,id] of ['nc1','nc2','nc'].entries()){
  const file='NC'+(i+1)+'.json';
  const expected=JSON.parse(readFileSync(join(source,file),'utf8'));
  const normals=JSON.parse(readFileSync(join(source,'NC'+(i+1)+'-glass.json'),'utf8'));
  const paneNormals=new Map(normals.map(row=>[row.slice(0,3).join(),row.slice(3)]));
  const car=makeCar(id,true),{shell,paint,driver,wheels,rim}=car.models[id];
  driver.group.visible=false;
  shell.visible=true;
  const groups={};
  let worst=0,count=0;
  shell.updateWorldMatrix(true,true);
  shell.traverseVisible(node=>{
    if(!node.isMesh)return;
    const faces=triangles(node);
    const mat=node.material;
    const name=labels[node.name]??(mat===paint?'paint':mat===car.tail?'tail':
      mat===shell.userData.headlamps.head?'head':mat.color.getHex()===0x0b1016?'grille':null);
    // Game batches seat inserts with the tub, and the number plate with the grille bar.
    const names=name?[name]:node===shell.children[1]?['trim','seat']:
      expected.accent?['plate','accent']:['plate'];
    for(const part of names){
      const from=expected[part];
      assert.ok(from&&!groups[part],id+' unexpected mesh '+part);
      const actual=faces.splice(0,from.length);
      assert.equal(actual.length,from.length,id+' '+part);
      for(const [j,face] of actual.entries())for(const [k,v] of face.entries()){
        for(const [a,x] of v.entries()){
          const diff=Math.abs(x-from[j][k][a]);
          assert.ok(diff<.001,[id,part,j,k,a,x,from[j][k][a]].join(' '));
          worst=Math.max(diff,worst);
        }
      }
      if(part==='glass'){
        const g=node.geometry,n=g.attributes.normal;
        const corners=from.flat().map((v,k)=>{
          const normal=paneNormals.get(v.join());
          const j=g.index?g.index.getX(k):k;
          assert.ok(p.fromBufferAttribute(n,j).distanceTo(new T.Vector3(...normal))<1e-6,id+' glass normal '+k);
          return p.toArray();
        });
        writeFileSync(join(out,file.replace('.json','-glass.json')),JSON.stringify(corners));
      }
      groups[part]=actual;
      count+=actual.length;
    }
    assert.equal(faces.length,0,id+' surplus triangles in '+names);
  });
  assert.deepEqual(Object.keys(groups).sort(),Object.keys(expected).sort());
  assert.ok(count<=500);
  assert.equal(wheels.length,4);
  for(const wheel of wheels){
    const w=wheel.pivot;
    w.position.set(w.position.x,wheel.radius,wheel.z);
    w.rotation.set(0,0,0);
    for(const c of w.children)if(c.isGroup)c.rotation.set(0,0,0);
    w.updateWorldMatrix(true,true);
    w.traverseVisible(node=>{
      if(!node.isMesh)return;
      const name=node.material===rim?'rim':'wheel'+node.material.color.getHexString();
      (groups[name]??=[]).push(...triangles(node));
    });
  }
  const packed=JSON.stringify(groups,(_key,x)=>typeof x==='number'?+x.toFixed(5):x);
  writeFileSync(join(out,file),packed);
  console.log(id,count,'triangles, maximum error',worst.toFixed(7),'mm');
}
