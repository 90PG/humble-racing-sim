// Sample the game controller, including the folded stack, for the two
// optional animated Blender sources. No second set of bow paths to maintain.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {ndSoftTop} from '../../../../src/js/presentation/three-renderer/nd-soft-top.mjs';
const dir=process.argv[2];
if(!dir)throw new Error('Pass the Blender export directory');
const vendor=new URL('../../../../src/vendor/three.js',import.meta.url);
const T=new Function('window',readFileSync(vendor,'utf8')+';return window.THREE')({});
bindThree(T);
const cabin=new T.Group(),cloth=new T.MeshStandardMaterial(),glass=new T.MeshStandardMaterial();
const top=ndSoftTop(cabin,glass,cloth),parts={};
function sample(mesh,frame){
  const {attributes:{position:p},index}=mesh.geometry,name=mesh.name;
  if(!parts[name]){
    const seen=new Map(),ids=[];
    for(let j=0;j<p.count;j++){
      const v=new T.Vector3().fromBufferAttribute(p,j).toArray().join();
      if(!seen.has(v))seen.set(v,seen.size);
      ids.push(seen.get(v));
    }
    const mat=mesh.material===cloth?'cloth':mesh.material.transparent?'glass':'seal';
    parts[name]={ids,mat,faces:index?Array.from(index.array,i=>ids[i]):ids,poses:[]};
  }
  const {ids,poses}=parts[name];
  const vertices=[];
  for(let j=0;j<p.count;j++){
    const v=[p.getX(j),-p.getZ(j),p.getY(j)].map(x=>+x.toFixed(7));
    if(vertices[ids[j]]&&vertices[ids[j]].join()!==v.join())throw new Error(name+' split at '+frame);
    vertices[ids[j]]=v;
  }
  poses.push(vertices);
}
cabin.traverse(o=>{if(o.isMesh)sample(o,0)});
top.toggle();
top.settle();
top.toggle();
for(let i=0;i<=72;i++){
  // Capture the last instant before the stationary stack takes over.
  if(i)top.update(1/30-(i===72?1e-7:0));
  top.group.traverseVisible(o=>{if(o.isMesh)sample(o,i)});
}
for(const part of Object.values(parts))delete part.ids;
mkdirSync(dir,{recursive:true});
writeFileSync(join(dir,'nd-cloth.json'),JSON.stringify(parts));
console.log(Object.entries(parts).map(([name,p])=>[name,p.faces.length/3,p.poses.length]));
