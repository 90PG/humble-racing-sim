import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {GameContext,CAR_SHAPES,CAR_ORDER,clamp,lerp} from '../../../../src/js/application/runtime.mjs';
const root=new URL('../../../../',import.meta.url);
const read=name=>readFileSync(new URL('src/'+name+'.js',root),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
const game=new GameContext();game.scene=new T.Scene();
const {CAR_SPECS,factoryWheel,resetPowertrain}=game.simulation;
const renderer=name=>read('js/presentation/three-renderer/'+name);
const {makeCar}=vm.runInNewContext(renderer('300-car-body').split('function contactShadow(')[0]+renderer('311-mountain-bike')+renderer('320-car-object')+'\n({makeCar})',{T,game,settings:game.settings,clamp,lerp,CAR_ORDER,CAR_SHAPES,CAR_SPECS,factoryWheel,resetPowertrain,carColorOf:id=>CAR_SPECS[id]?.paintColor??0xffffff,contactShadow:()=>new T.Texture()});

const {shell,wheelsGroup}=makeCar('campervan',true).models.campervan;
const rows=[];
for(const part of [shell,wheelsGroup]){
 part.visible=true;
 part.updateMatrixWorld(true);
 part.traverseVisible(m=>{
  if(!m.isMesh)return;
  const g=m.geometry,p=g.attributes.position;
  if(!p||!m.material?.color)return;
  const pos=i=>new T.Vector3().fromBufferAttribute(p,g.index?g.index.getX(i):i).applyMatrix4(m.matrixWorld);
  for(let i=0;i<(g.index?.count??p.count);i+=3){
    const tri=[pos(i),pos(i+1),pos(i+2)];
    const normal=new T.Triangle(...tri).getNormal(new T.Vector3());
    const light=normal.dot(new T.Vector3(0.2,0.91,0.35))*.25+.77;
    let color=m.material.color.clone().convertLinearToSRGB().multiplyScalar(light);
    if(m.material.emissiveIntensity>.25 && m.material.emissive?.getHex())color=m.material.color.clone().convertLinearToSRGB();
    if(m.name==='Sprinter glazing')color.setHex(0x40596e);
    rows.push([tri.map(v=>v.toArray()),color.getHex()]);
  }
 })
}
process.stdout.write(JSON.stringify(rows));
