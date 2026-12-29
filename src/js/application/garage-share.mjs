// Public format. A major version changes meaning or units. Additive revisions
// keep the same keys. Missing fields mean "leave alone", null clears an override.
import {CAR_ORDER,CAR_RENAME,CAR_COLOR_PARTS,validCarColor,BUS_LIVERY_CHOICES,BUS_LIVERY_CUSTOM} from './settings.mjs';
import {CAR_SHAPES} from '../simulation/vehicle-dynamics/body-shapes.mjs';
import {SETUP_FIELDS,UPGRADE_MAXES} from '../simulation/vehicle-dynamics/config.mjs';

const format='feichi.garage';
export const shareLimit=32768;
export const garageCompounds=['hard','standard','soft','wet','gravel','summer','allSeason','semiSlick','economy90','sport90','allTerrain','winter','rally','slick'];
// Keep v1 explicit. Adding a local setting must never expose it by accident.
const numeric=['bias','migrate','psi','wF','wR','rimF','rimR','susp','damp','down','steer','drive',
  'toeF','toeR','camF','camR','ride','suspF','suspR','dampF','dampR','arbF','arbR'];
const tiers=['p','w','b','l','s'];
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const wheelId=set=>set.axles.map(w=>w.size).join(' | ');
const pick=(source,keys)=>Object.fromEntries(keys.map(k=>[k,source?.[k]??null]));

export function exportGarage(settings,sim,car){
  const shape=CAR_SHAPES[car],sp=sim.SPEC_BASE[car],g=settings.setup[car],a=settings.appearance?.[car];
  const paint=pick(settings.carColor?.[car],CAR_COLOR_PARTS.filter(k=>k!=='hardtop'||shape.fabricTop));
  const appearance={driver:settings.driverVisible?.[car]!==false};
  if(shape.softTop||shape.fabricTop)appearance.dht=!!a?.dht;
  if(shape.wingFit)appearance.wing=a?.wing??'factory';
  if(shape.mesh?.white||shape.mesh?.blue||shape.mesh?.vinyl||shape.trimChart?.decal)appearance.stripes=a?.stripes!==false;
  if(shape.racingStripes)appearance.racingStripe=a?.racingStripe??'none';
  if(car==='bus')appearance.livery=a?.livery??'auto';
  const revision=shape.roofPaints?2:shape.racingStripes?1:0;
  const data={format,version:1,revision,car,paint,appearance};
  if(shape.ndSlots)data.parts=pick(a?.ndParts,Object.keys(shape.ndSlots));
  if(!sp.bicycle){
    const sets=sim.wheelSets(sp);
    data.setup={...pick(g,numeric),wheels:wheelId(sets[g.setIdx]??sets[0]),
      tire:g.tire===-1?'oem':garageCompounds[g.tire],rimStyle:sim.wheelFace(sp,g.rimStyle)===sim.wheelFace(sp,0)?'factory':sim.rimStyles[g.rimStyle]};
    data.upgrades=pick(settings.upgrades[car],tiers);
    if(sp.bike){
      delete data.upgrades.l;
      for(const k of ['down','toeF','toeR','camF','camR','arbF','arbR'])delete data.setup[k];
    }
    if(sp.frontDrive==null)delete data.setup.drive;
  }
  return data;
}

function readV1(data){
  if(!record(data)||data.format!==format||typeof data.car!=='string')throw Error('invalid');
  if(data.version!==1)throw Error('version');
  const car=Object.hasOwn(CAR_RENAME,data.car)?CAR_RENAME[data.car]:data.car;
  if(!CAR_ORDER.includes(car))throw Error('model');
  return {...data,car};
}

// Build a detached candidate. Never spread untrusted objects into the save.
export function previewGarage(text,settings,sim){
  if(typeof text!=='string'||text.length>shareLimit||new TextEncoder().encode(text).length>shareLimit)throw Error('invalid');
  let raw;
  try{raw=JSON.parse(text)}catch{throw Error('invalid')}
  const data=readV1(raw),id=data.car,base=sim.SPEC_BASE[id],shape=CAR_SHAPES[id];
  const before=exportGarage(settings,sim,id),warnings=[];
  const g={...settings.setup[id]},u={...settings.upgrades[id]},colors={...settings.carColor?.[id]};
  const appearance={...settings.appearance?.[id]},parts={...appearance.ndParts};
  let driver=before.appearance.driver,accepted=0;
  const sets=sim.wheelSets(base);
  function accept(group,k,v){
    if(group==='paint'){
      if(v===null)delete colors[k];
      else if(validCarColor(shape,k,v))colors[k]=v.toLowerCase();
      else return false;
    }else if(group==='parts'){
      if(v===null||v===shape.equipment[k])delete parts[k];
      else if(shape.ndSlots[k].includes(v))parts[k]=v;
      else return false;
    }else if(group==='appearance'){
      if(k==='wing'){
        if(v==='factory')delete appearance.wing;
        else if(shape.wingFit.styles.includes(v))appearance.wing=v;
        else return false;
      }else if(k==='racingStripe'){
        if(v==='none')delete appearance.racingStripe;
        else if(shape.racingStripes.choices.includes(v))appearance.racingStripe=v;
        else return false;
      }else if(k==='livery'){
        if(v==='auto')delete appearance.livery;
        else if(BUS_LIVERY_CHOICES.includes(v)||v===BUS_LIVERY_CUSTOM)appearance.livery=v;
        else return false;
      }else if(typeof v!=='boolean')return false;
      else if(k==='driver')driver=v;
      else if(v===(k==='stripes'))delete appearance[k];
      else appearance[k]=v;
    }else if(group==='upgrades'){
      if(!Number.isInteger(v)||v<0||v>UPGRADE_MAXES[k])return false;
      u[k]=v;
    }else if(k==='wheels'){
      const index=sets.findIndex(set=>wheelId(set)===v);
      if(index<0)return false;
      g.setIdx=index;g.rimStep=sets[index].rimStep;
    }else if(k==='tire'||k==='rimStyle'){
      const index=(k==='tire'?garageCompounds:sim.rimStyles).indexOf(v);
      if(index<0&&!(k==='tire'&&v==='oem'))return false;
      if(k==='rimStyle'&&index>0&&sim.wheelFace(base,index)===sim.wheelFace(base,0)){
        warnings.push('setup.rimStyle');
        g.rimStyle=0;
      }else g[k]=index;
    }else{
      const [min,max]=SETUP_FIELDS[k];
      if(!Number.isFinite(v)||v<min||v>max||(['wF','wR'].includes(k)&&!Number.isInteger(v)))return false;
      g[k]=v;
    }
    return true;
  }
  for(const [group,entries] of Object.entries(data)){
    if(['format','version','revision','car'].includes(group))continue;
    if(!Object.hasOwn(before,group)||!record(entries)){warnings.push(group);continue}
    for(const [key,value] of Object.entries(entries)){
      if(!Object.hasOwn(before[group],key)||!accept(group,key,value))warnings.push(group+'.'+key);
      else accepted++;
    }
  }
  if(!accepted)throw Error('empty');
  if(Object.keys(parts).length)appearance.ndParts=parts;
  else delete appearance.ndParts;
  if(!base.bicycle){
    // Import follows the same suspension unlocks as the garage. Allow stock
    // values so a full factory setup can also remove old fine adjustments.
    for(const k of ['ride','suspF','suspR','dampF','dampR','arbF','arbR']){
      if(u.s<(k==='ride'?1:2)&&g[k]!==SETUP_FIELDS[k][2]&&g[k]!==settings.setup[id][k]){
        warnings.push('setup.'+k);g[k]=settings.setup[id][k];
      }
    }
    // No automatic change of wheel package when a brake kit no longer fits.
    const set=sets[g.setIdx??0];
    if(u.b>=2&&!sim.wheelSets(base,true).includes(set))throw Error('brakes');
    for(const [i,k] of ['rimF','rimR'].entries()){
      if(g[k]&&!sim.rimChoices(set.axles[i]).includes(g[k])){
        warnings.push('setup.'+k);
        g[k]=settings.setup[id][k];
        if(g[k]&&!sim.rimChoices(set.axles[i]).includes(g[k]))throw Error('rims');
      }
      if(g[k]===set.axles[i].j)g[k]=0;
    }
  }
  const patch={setup:g,upgrades:u,carColor:colors,appearance,driverVisible:driver?undefined:false};
  const candidate={...settings};
  for(const [key,value] of Object.entries(patch)){
    candidate[key]={...settings[key]};
    if(value===undefined||record(value)&&!Object.keys(value).length)delete candidate[key][id];
    else candidate[key][id]=value;
  }
  const after=exportGarage(candidate,sim,id),changes=[];
  for(const [group,entries] of Object.entries(after))if(record(entries)){
    for(const [key,to] of Object.entries(entries)){
      const from=before[group][key];
      if(from!==to)changes.push({group,key,from,to});
    }
  }
  return {id,candidate,changes,warnings};
}
