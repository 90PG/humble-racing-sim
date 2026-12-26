// Export visible game triangles to the common blueprint renderer in millimetres.
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {T,makeCar} from './assembly.mjs';

const dir=process.argv[2];
if(!dir)throw new Error('Pass the directory containing views.json');
for(const [id,label] of [['nd315','canvas'],['nd3rf','model']]){
  const car=makeCar(id,true),top=car.softTop;
  const {shell,driver,wheels,paint,roof}=car.models[id];
  const colors={'212832':'trim','333942':'seat','667785':'mirror','0b1016':'grille','ffffff':'head'};
  driver.group.visible=false;
  for(const [pose,closed] of [['closed',true],['open',false]]){
    if(top.closed!==closed){top.toggle();top.settle()}
    car.root.updateMatrixWorld(true);
    const data={};
    function add(mesh,key){
      const {index,attributes:{position:p}}=mesh.geometry,rows=data[key]??=[];
      const vertex=i=>new T.Vector3().fromBufferAttribute(p,index?index.getX(i):i)
        .applyMatrix4(mesh.matrixWorld).multiplyScalar(1000).toArray().map(x=>+x.toFixed(3));
      const twoSided=mesh.material.side===T.DoubleSide&&!['glass','bar','seat'].includes(key);
      for(let i=0;i<(index?.count??p.count);i+=3){
        const tri=[vertex(i),vertex(i+1),vertex(i+2)];
        rows.push(tri);
        if(twoSided)rows.push([...tri].reverse());
      }
    }
    shell.traverseVisible(node=>{
      if(!node.isMesh)return;
      const m=node.material;
      add(node,m===paint||m===top.deckPaint?'paint':m===roof?(label==='canvas'?'frame':'paint'):
        m===car.tail||m===top.stop?'tail':m.transparent?'glass':colors[m.color.getHexString()]??'trim');
    });
    for(const wheel of wheels){
      add(wheel.rubber,'tyre');
      add(wheel.alloy,'rim');
      if(wheel.rotor)add(wheel.rotor,'rotor');
    }
    writeFileSync(join(dir,label+'-'+pose+'.json'),JSON.stringify(data));
  }
}

// Sample the actual RF animation for comparison with the saved .blend.
// Group transforms are expressed in Blender's right, aft, up coordinates.
const rf=makeCar('nd3rf',true).softTop;
const poses=[];
rf.toggle();
for(let frame=0;frame<=390;frame++){
  if(frame)rf.update(1/30);
  rf.group.updateWorldMatrix(true,true);
  const pose={};
  let link=0;
  for(const n of rf.group.children){
    const name=n.name==='RF link'?'RF links '+(++link):n.name;
    const xyz=[];
    n.traverse(o=>{
      if(!o.isMesh)return;
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
        xyz.push([v.x,-v.z,v.y].map(a=>+a.toFixed(7)));
      }
    });
    pose[name]=xyz;
  }
  poses.push([frame,pose]);
}
writeFileSync(join(dir,'ndrf-motion.json'),JSON.stringify(poses));
