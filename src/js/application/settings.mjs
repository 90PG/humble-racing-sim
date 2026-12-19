import {assistLevel, SETUP_FIELDS, defaultSetup, UPGRADE_MAXES, defaultUpgrades} from '../simulation/vehicle-dynamics/config.mjs';
import {clamp} from '../simulation/math.mjs';
import {t} from '../infrastructure/i18n/index.mjs';

export const CAR_ORDER=['c6z06','f458italia','f458speciale','a3rally','e90','m3g80','x6mf96','taycan','broncoraptor','wrxsti','ek9','s2000','na8','gryaris','gr86','f45tourer','sedan05','pickup15','van20','hiace200','campervan','bus','logtruck','stocktruck','milktruck','containertruck','fv2653','fp1640','tractor','sv650','gsxr750','vstrom650','mt03','monkey125','mc22','hybrid12','liftback10','city13','zc31s','utility16','gt93','tour01','sport95','saloon03',
  'e60535d','cl7','r53','e46330ci','e46330cd','e82135i','nb1','nb8','nc1','nc','nd','gti7','golf7r',
  'prado14','dc5','eg6','evo3','e87120i','r1','cf450sr','zx820rr','gtir','fit01','fit08','fit14','fit20','mtb','e90323'];
export const ASSIST_KEYS=['esc','tc','abs'];
export const CAR_COLOR_PARTS=['paint','roof','rim','helmet','suit'];
export const CAR_COLOR_RE=/^#[0-9a-f]{6}$/i;
export const CAR_RENAME={'gt':'c6z06','f458':'f458speciale','rally':'a3rally','i6':'e90','m3':'m3g80','ev':'taycan','offroad':'broncoraptor','sti':'wrxsti','compactTourer':'f45tourer'};
const choices = {
  quality:['low','medium','high'], drive:['auto','manual'], weather:['live','auto','dry','cloudy','wet','rain'],
  daylight:['live','auto','day','dusk','night','dawn','cycle'], raceOpp:[0,3,5,7], raceLaps:[1,2,3,5],
  raceSkill:['rookie','amateur','pro'], car:CAR_ORDER, lang:['auto','zh','en'],
  traffic:['live','auto','off','light','normal','busy'], dashboard:['universal','personal'],
};

function defaults(touch){
  return {
    quality:touch?'low':'high', lang:'auto', volume:.7, fov:68, muted:true, stage:0, car:CAR_ORDER[0],
    drive:'auto', dashboard:'universal', weather:'auto', daylight:'auto', esc:2, tc:2, abs:true, motoAid:false, wear:false,
    autoGas:touch, autoTour:false, touchSteer:1, aiKeys:true, raceOpp:0, raceLaps:3, traffic:'auto',
    environmentV1:true,
    raceSkill:'amateur', netName:t('net.defaultName'), setup:{}, carColor:{}, driverVisible:{}, upgrades:{},
    stageV2:true, assistV2:true, tireOemV2:true,
  };
}

function migrate(saved){
  const s = {...saved};
  if(!s.environmentV1){
    if(s.daylight==='day')s.daylight='auto';
    if(s.traffic==='normal')s.traffic='auto';
  }
  if(typeof s.car==='string' && Object.hasOwn(CAR_RENAME,s.car)) s.car = CAR_RENAME[s.car];
  for(const key of ['setup','upgrades','carColor']){
    const values = s[key] = {...s[key]};
    for(const [old,id] of Object.entries(CAR_RENAME)) values[id] ??= values[old];
  }
  // 旧东京移除后，原序号 6 回落到北京，后续赛道前移一位。
  if(!s.stageV2 && Number.isInteger(s.stage)){
    if(s.stage===6) s.stage=17;
    else if(s.stage>6) s.stage--;
  }
  s.esc ??= s.dsc;
  s.tc ??= s.asc;
  if(!s.assistV2) s.esc=s.tc=2;
  return s;
}

export function resolveSettings(saved,{touch=false,stageCount,params=new URLSearchParams()}={}){
  const d = defaults(touch);
  const s = migrate(saved);
  for(const [key,allowed] of Object.entries(choices)){
    if(allowed.includes(s[key])) d[key]=s[key];
  }
  for(const key of ['muted','wear','autoGas','autoTour','aiKeys','motoAid']){
    if(typeof s[key]==='boolean') d[key]=s[key];
  }
  for(const key of ASSIST_KEYS){
    if(typeof s[key]==='boolean') d[key]=s[key];
    else if(Number.isFinite(s[key])) d[key]=assistLevel(s[key]);
  }
  if(Number.isFinite(s.volume)) d.volume=clamp(s.volume,0,1);
  if(Number.isFinite(s.fov)) d.fov=clamp(s.fov,58,85);
  if(Number.isFinite(s.touchSteer)) d.touchSteer=clamp(s.touchSteer,.8,1.2);
  if(Number.isInteger(s.stage) && s.stage>=0 && s.stage<stageCount) d.stage=s.stage;
  if(typeof s.netName==='string') d.netName=s.netName.replace(/\s+/g,' ').trim().slice(0,12)||d.netName;

  for(const id of CAR_ORDER){
    const setup = d.setup[id]=defaultSetup();
    const upgrades = d.upgrades[id]=defaultUpgrades();
    for(const [key,[min,max]] of Object.entries(SETUP_FIELDS)){
      const value=s.setup[id]?.[key];
      if(!Number.isFinite(value))continue;
      if(['tire','wF','wR','rimStep','rimStyle'].includes(key)&&!Number.isInteger(value))continue;
      if(key==='rimStyle'&&(value<min||value>max))continue;
      if((key==='rimF'||key==='rimR')&&!Number.isInteger(value*2))continue;
      setup[key]=clamp(value,min,max);
    }
    // 旧默认值 1 与漏写版本标记的手选 1 无法区分，保留其余明确的选择。
    if(!s.tireOemV2 && setup.tire===1) setup.tire=-1;
    for(const [key,max] of Object.entries(UPGRADE_MAXES)){
      const value=s.upgrades[id]?.[key];
      if(Number.isFinite(value)) upgrades[key]=clamp(Math.round(value),0,max);
    }
    if(s.driverVisible?.[id]===false)d.driverVisible[id]=false;
    for(const part of CAR_COLOR_PARTS){
      const hex=s.carColor[id]?.[part];
      if(typeof hex==='string' && CAR_COLOR_RE.test(hex)) (d.carColor[id]??={})[part]=hex.toLowerCase();
    }
  }
  if(params.has('autodrive')) d.drive='auto';
  if(params.has('manual')) d.drive='manual';
  for(const key of ['quality','car','drive','weather','lang','traffic']){
    const value=params.get(key==='quality'?'q':key);
    if(choices[key].includes(value)) d[key]=value;
  }
  return d;
}

// A lesson temporarily substitutes a stock car. Persist the player's garage
// even if another setting is saved before the lesson ends.
export function settingsForSave(settings,originalCar,stock){
  if(!originalCar&&!stock)return settings;
  const saved={...settings,car:originalCar??settings.car};
  if(stock)saved.upgrades={...settings.upgrades,[stock.type]:stock.upg};
  if(stock?.setup)saved.setup={...settings.setup,[stock.type]:stock.setup};
  return saved;
}
