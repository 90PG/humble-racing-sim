// Run from the repository root. Export only the ND assemblies. Bundle the
// same roof controllers and Three.js as the game for a file:// viewer.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {buildSync} from 'esbuild';
import {refitND} from '../../../../src/js/presentation/three-renderer/nd-equipment.mjs';
import {T,makeCar,CAR_SHAPES,CAR_ORDER,vendor} from './assembly.mjs';

const file=name=>new URL(name,import.meta.url);
const library=new Map(),cars={};
function intern(data){
  const serialized=JSON.stringify(data);
  if(!library.has(serialized))library.set(serialized,library.size);
  return library.get(serialized);
}
const quantize=arr=>Array.from(arr,n=>Math.round(n*1e5)/1e5);
for(const id of CAR_ORDER.filter(id=>CAR_SHAPES[id].ndTop)){
  exportCar(id);
  if(CAR_SHAPES[id].ndSlots?.exhaust)exportCar(id,true);
}
function exportCar(id,single=false){
  const car=makeCar(id,true);
  if(single)refitND(car.models[id],CAR_SHAPES[id],{exhaust:'titanium'});
  const {shell,wheelsGroup,rim,paint,roof,driver}=car.models[id];
  const exclude=[car.softTop.group,shell.getObjectByName('ND folded canvas')?.parent];
  const items=[];
  car.root.updateMatrixWorld(true);
  function visit(node,driverPart=false){
    if(!node.visible||exclude.includes(node)||node.name==='RF fixed'||node.name==='ND sill seals')return;
    if(node===driver.group)driverPart=true;
    if(node.isMesh){
      const g=node.geometry,m=node.material,{position,normal,color}=g.attributes;
      const rgb=[],c=new T.Color();
      if(color)for(let i=0;i<color.count;i++){
        c.fromBufferAttribute(color,i);
        if(m===rim)c.lerp(m.color.clone().multiply(c),color.getW(i));
        rgb.push(c.r,c.g,c.b);
      }
      const geometry=intern({xyz:quantize(position.array),n:quantize(normal.array),
        i:g.index?Array.from(g.index.array):undefined,rgb:rgb.length?quantize(rgb):undefined});
      const mat=m===paint?'paint':m===roof?'roof':m.transparent?'glass':m===car.tail?'tail':
        intern({color:color?0xffffff:m.color.getHex(),vertexColors:!!color,side:m.side,
          roughness:m.roughness,metalness:m.metalness});
      const item=[geometry,mat,quantize(node.matrixWorld.elements),driverPart];
      if(node.name==='Spirit Racing doorMark')item.push('doorMark');
      items.push(item);
    }
    for(const child of node.children)visit(child,driverPart);
  }
  visit(shell);
  visit(wheelsGroup);
  cars[single?id+'-single':id]={items,rf:CAR_SHAPES[id].ndTop==='rf',lift:shell.position.y,
    color:paint.color.getHex(),cloth:roof.color.getHex()};
}
const data=JSON.stringify({library:[...library.keys()].map(s=>JSON.parse(s)),cars});
const js=buildSync({entryPoints:[fileURLToPath(file('viewer.mjs'))],write:false,
  bundle:true,minify:true,format:'iife',target:'es2022',legalComments:'inline'}).outputFiles[0].text;
const html=readFileSync(file('viewer.html'),'utf8')
  .replace('/* three */',()=>vendor).replace('/* viewer */',()=>js)
  .replace('<!-- assets -->',()=>gzipSync(data,{level:9,mtime:0}).toString('base64'));
writeFileSync(file('../checks/model-compare.html'),html);
console.log(Object.keys(cars).length+' ND assemblies, '+Math.round(html.length/1024)+' KiB');
