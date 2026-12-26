import {T} from './three-context.mjs';
import {carFacetGeometry,carFacets,carMeshPart} from './car-mesh-kit.mjs';
import {assembleND} from '../../simulation/vehicle-dynamics/nd-parts.mjs';

export function spiritFinish(style){
  return new T.MeshStandardMaterial({color:style==='12r'?0x484b50:0x141619,roughness:.32,metalness:.35});
}

const panels={front:'frontLip',sides:'sideSkirts',rear:'rearSkirt'};
function fitSkirt(shell,mesh,equipment,slot){
  const key=panels[slot];
  if(!mesh[key])return;
  const part=carFacets(shell,carMeshPart(mesh,key),spiritFinish(equipment[slot]));
  if(slot==='rear')part.material.roughness=.58;
  part.name=key;
  part.userData.ndSkirt=true;
}

export function fitNDParts(shell,{mesh,equipment}){
  for(const slot in panels)fitSkirt(shell,mesh,equipment,slot);
  for(const [key,color] of [['vinyl',0x383a3e],['vinylRed',0xd91a2b]]){
    if(!mesh[key])continue;
    const material=new T.MeshStandardMaterial({color,roughness:.57,polygonOffset:true,polygonOffsetFactor:-1});
    const part=carFacets(shell,carMeshPart(mesh,key),material);
    part.castShadow=false;
    part.name='Spirit Racing '+key;
    part.userData.stripe=true;
    if(key==='vinyl')part.userData.hideInHoodView=true;
  }
}

export function refitND(model,shape,overrides){
  const {shell}=model,old=model.ndEquipment??shape.equipment;
  const next={...shape.equipment,...overrides};
  const changed=Object.keys(shape.ndSlots).filter(k=>next[k]!==old[k]);
  if(!changed.length)return;
  const {mesh,equipment}=assembleND(shape.ndPackage,overrides);
  // Traffic can be baked after a garage edit. Keep the original small parts
  // and floor buffers for that bake and reuse them when restoring the car.
  const factory=model.ndFactory??={
    skirts:shell.children.filter(o=>o.userData.ndSkirt),
    geometry:new Map()
  };
  const replace=(part,key,restore)=>{
    if(!factory.geometry.has(part))factory.geometry.set(part,part.geometry);
    const original=factory.geometry.get(part);
    const geometry=restore?original:carFacetGeometry(carMeshPart(mesh,key));
    if(part.geometry!==original)part.geometry.dispose();
    part.geometry=geometry;
  };
  const stock=k=>equipment[k]===shape.equipment[k];
  if(changed.includes('seats'))replace(shell.getObjectByName('Roadster seats'),'seat',stock('seats'));
  if(changed.some(k=>panels[k]||k==='exhaust')){
    replace(shell.getObjectByName('Roadster floor'),'trim',stock('exhaust')&&Object.keys(panels).every(stock));
  }
  if(changed.includes('exhaust')){
    replace(shell.getObjectByName('Metal trim'),'metal',stock('exhaust'));
    replace(shell.getObjectByName('Roadster grille and bores'),'grille',stock('exhaust'));
  }
  for(const slot of changed){
    if(!panels[slot])continue;
    const part=shell.getObjectByName(panels[slot]);
    if(part){
      shell.remove(part);
      if(!factory.skirts.includes(part)){
        part.geometry.dispose();
        part.material.dispose();
      }
    }
    const original=factory.skirts.find(o=>o.name===panels[slot]);
    if(stock(slot)&&original)shell.add(original);
    else fitSkirt(shell,mesh,equipment,slot);
  }
  if(changed.includes('front')&&mesh.vinylRed)replace(shell.getObjectByName('Spirit Racing vinylRed'),'vinylRed',stock('front'));
  model.ndEquipment=equipment;
}
