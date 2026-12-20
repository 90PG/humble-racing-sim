// Extract the actual three.js assemblies in mm, including the stock wheel sets.
import vm from 'node:vm';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp} from '../../../../src/js/application/runtime.mjs';

const read=name=>readFileSync(new URL('../../../../src/'+name+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,factoryWheel,resetPowertrain}=game.simulation;
const renderer=name=>read('js/presentation/three-renderer/'+name);
const makeCar=vm.runInNewContext(renderer('300-car-body').split('function contactShadow(')[0]+
  renderer('311-mountain-bike')+renderer('320-car-object')+'\nmakeCar',{
    T,game,settings:game.settings,clamp,lerp,CAR_ORDER,CAR_SHAPES,CAR_SPECS,factoryWheel,resetPowertrain,
    carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()
  });
const car=makeCar('wrxsti');
const out=process.argv[2];
// Optional garage view: swap, none, street or gt. Default to stock.
const style=process.argv[3]??'factory';
game.settings.appearance={};
mkdirSync(out,{recursive:true});
for(const id of ['wrxsti','wrx']){
  if(!car.models[id])continue;
  const fit=CAR_SHAPES[id].wingFit,wing=style==='swap'?fit.swap:style;
  if(!fit.styles.includes(wing))throw new Error('Unknown VA wing: '+style);
  game.settings.appearance[id]={wing};
  car.setType(id);
  const {shell,wheelsGroup,paint,roof,rim}=car.models[id],parts={};
  const p=new T.Vector3();
  function collect(group,isWheel){
    group.updateWorldMatrix(true,true);
    group.traverseVisible(node=>{
      if(!node.isMesh)return;
      const mat=node.material,geo=node.geometry;
      const name=isWheel?(mat===rim?'rim':'wheel'+mat.color.getHexString()):
        mat===paint?'paint':mat===roof?'roof':mat===car.tail?'tail':
        mat===shell.userData.headlamps.head?'head':mat.roughness===.19?'glass':
        node.name==='Mirror glass'?'mirror':node.name==='Mirror housings'?'housing':
        'detail'+mat.color.getHexString();
      const faces=parts[name]??=[];
      const positions=geo.getAttribute('position'),index=geo.getIndex();
      for(let i=0;i<(index?.count??positions.count);i+=3){
        faces.push([0,1,2].map(j=>p.fromBufferAttribute(positions,index?index.getX(i+j):i+j)
          .applyMatrix4(node.matrixWorld).toArray().map(v=>Math.round(v*1e6)/1e3)));
      }
    });
  }
  collect(shell,false);
  const count=Object.values(parts).reduce((n,v)=>n+v.length,0);
  collect(wheelsGroup,true);
  console.log(id,count,'body triangles',Object.fromEntries(Object.entries(parts).map(([key,a])=>[key,a.length])));
  writeFileSync(join(out,id+'.json'),JSON.stringify(parts));
}
