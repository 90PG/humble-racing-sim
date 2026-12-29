import {assistLevel, SETUP_FIELDS, defaultSetup, UPGRADE_MAXES, defaultUpgrades} from '../simulation/vehicle-dynamics/config.mjs';
import {registeredRimStyle} from '../simulation/vehicle-dynamics/rim-styles.mjs';
import {clamp} from '../simulation/math.mjs';
import {rearWingFits} from '../simulation/vehicle-dynamics/rear-wings.mjs';
import {CAR_SHAPES} from '../simulation/vehicle-dynamics/body-shapes.mjs';
import {BUS_LIVERY_CHOICES,BUS_LIVERY_CUSTOM} from '../simulation/vehicle-dynamics/bus-liveries.mjs';
export {BUS_LIVERY_CHOICES,BUS_LIVERY_CUSTOM};
import {t} from '../infrastructure/i18n/index.mjs';
import {normalizePadBindings} from './input/control-actions.mjs';

// 车库默认顺序 = 分组（car-catalog CAR_GROUPS）→ 品牌代称序（CAR_BRAND_ORDER）→ 车系年代，
// 不按模型添加顺序。对手车队与切车循环都按本表顺次取，重排后天然同级同品牌。
export const CAR_ORDER=[
  // 赛道：德国 → 意大利 → 美国 → 日本
  'e90','m3g80','e60m5','sq7','x6mf96','saloon03','f458italia','f458speciale','c6z06','vipervx','gt93','tour01','787b','r32','sport95','r34','r35',
  // 街车：德国 → 英国 → 日本 → 美国
  'e46330ci','e46330cd','e46325i','e46330i','e46325it','e46330it','e46325ti','e46325tilci',
  'e46m3','e46330cicab','e46m3cab',
  'e82135i','e90323',
  'e90m3','e91325i','e91330i','e91335i',
  'e92325i','e92330i','e92335i','e92335d','e92m3',
  'e93325i','e93330i','e93335i','e93m3',
  'cayman98727','cayman987','r53','r53jcw','r56','r56jcw','f56','f56jcw','golf7tsi','gti7','golf7r','a3','s3','rs3','grs184','gt86','gryaris','gr86','cl7','dc2r96','dc2','db8r96','db8','dc5','dc5raunz','dc5fl','dc5is','dc5s','dc5saunz','ef8','ef9','eg6','ek9','ek9race','ek9fl','ek9flrace','ek9rx','ep3','ep3fl','fd2','fl5','s2000','fit08','fit14','na6','na8','nb1','nb8','nc1','nc2','nc','nc1rht','nc2rht','nc3rht','nd115','nd120','nd215','nd220','nd315','nd320','nd','nd12r','nd1rf','nd2rf','nd3rf',
  'rx8base','rx8e','rx8','rx8ms','rx8e06','rx840mt','rx840at','rx8base08','rx8e08','rx8s08','rx8rs','rx8spirit','rx8spiritat',
  'zc31s','zc32s','zc33s','focusrs',
  // 拉力：德国 → 日本 → 美国
  'a3rally','prado14','gtir','gc8wrx','gc8sti','gc8r','wrxsti','wrx','evo3','evo5','evo6','broncoraptor',
  // 日常：德国 → 日本
  'x7g07','e60535d','e87120i','f45tourer','f60jcw','majesta04','fit01','fit20','sedan05','utility16','crv','city13',
  // 电动/混动：德国 → 日本
  'taycan','hybrid12','nhw20','liftback10',
  // 工程商用：日本 → 意大利 → 中国
  'pickup15','van20','hiace200','containertruck','bus','fv2653','fp1640','tractor','campervan','logtruck','stocktruck','milktruck',
  // 摩托：日本 → 中国
  'monkey125','mc22','r1','mt03','sv650','gsxr750','vstrom650','cf450sr','zx820rr',
  // 山地车：新西兰
  'mtb','xtrada7'];
export const ASSIST_KEYS=['esc','tc','abs'];
export const CAR_COLOR_PARTS=['paint','roof','hardtop','rim','helmet','suit'];
export const CAR_COLOR_RE=/^#[0-9a-f]{6}$/i;
// A linked roof must keep following later body repaints, including after reload.
export function validCarColor(shape,part,value){
  return typeof value==='string'&&(CAR_COLOR_RE.test(value)||
    (part==='roof'&&!!shape?.roofPaints&&value==='body'));
}
export const CAR_RENAME={'gt':'c6z06','f458':'f458speciale','rally':'a3rally','i6':'e90','m3':'m3g80','ev':'taycan','offroad':'broncoraptor','sti':'wrxsti','compactTourer':'f45tourer'};
const choices = {
  quality:['low','medium','high'], drive:['auto','manual'], weather:['live','auto','dry','cloudy','wet','rain'],
  daylight:['live','auto','day','dusk','night','dawn','cycle','custom'], raceOpp:[0,3,5,7], raceLaps:[1,2,3,5],
  raceSkill:['rookie','amateur','pro'], car:CAR_ORDER, lang:['auto','zh','en'],
  traffic:['live','auto','off','light','normal','busy'], dashboard:['universal','personal'],
  plane:['sk172'], // 机型选择（477 飞行）：多机型时改从 AIR_SPECS 生成
};

function defaults(touch){
  return {
    quality:touch?'low':'high', lang:'auto', volume:.7, fov:68, muted:true, stage:0, car:CAR_ORDER[0],
    drive:'auto', dashboard:'universal', weather:'auto', daylight:'auto', daylightAt:null, photoInvert:false,
    esc:2, tc:2, abs:true, motoAid:false, speedLimiter:{}, wear:false, rumble:true,
    autoTour:false, touchSteer:1, aiKeys:true, raceOpp:0, raceLaps:3, traffic:'auto',
    environmentV1:true,
    raceSkill:'amateur', netName:t('net.defaultName'), setup:{}, carColor:{}, appearance:{}, driverVisible:{}, upgrades:{},
    padBindings:normalizePadBindings(),padVersion:2,padBike:null,padPlane:null,
    padDeadzone:.14,padCurve:1,padTrigger:1,padStrength:1,padManual:false,
    stageV2:true, assistV2:true, tireOemV2:true, fitWheelsV2:true,
  };
}

// Old catalogue order. Each row gives the pre-setIdx tuple (rimStep, wF, wR)
// followed by the matching index after the GD3 and GS4 moved up one inch.
const fitWheelMigration={
  fit01:[[0,0,0,1],[0,1,1,2],[1,1,1,0],[1,2,2,3],
         [0,0,1,5],[0,1,0,6],[1,1,2,4],[1,2,1,7]],
  // 195/55 R15 and 185/50 R16 fall outside the new diameter limit.
  // Use 195/60 R15 or 185/55 R16, keeping mixed 15s on the HOME pair.
  fit20:[[0,0,0,1],[0,-1,-1,2],[0,1,1,3],[1,0,0,0],
         [0,0,-1,6],[0,0,1,1],[0,-1,0,7],[0,1,0,1]]
};
function migrateFitWheels(id,setup){
  const rows=fitWheelMigration[id];
  const old=setup.setIdx==null
    ?rows.find(([step,f,r])=>step===setup.rimStep&&f===setup.wF&&r===setup.wR)
    :rows[setup.setIdx];
  if(!old)return;
  if(setup.setIdx==null)setup.wF=setup.wR=0;
  // Move stock cars to the sport package. Preserve explicit width and J changes.
  if(old===rows[0]&&!setup.wF&&!setup.wR&&!setup.rimF&&!setup.rimR){
    setup.rimStep=setup.setIdx=0;
    return;
  }
  const [step,f,r,index]=old;
  setup.setIdx=index;
  setup.rimStep=step-1;
  if(id==='fit20'&&f!==r&&index===1){
    // Retain the wider axle of the discontinued mixed 185/195 pairs.
    setup.wF=Math.min(SETUP_FIELDS.wF[1],setup.wF+f);
    setup.wR=Math.min(SETUP_FIELDS.wR[1],setup.wR+r);
  }
}

function migrate(saved){
  const s = {...saved};
  if(!s.environmentV1){
    if(s.daylight==='day')s.daylight='auto';
    if(s.traffic==='normal')s.traffic='auto';
  }
  if(typeof s.car==='string' && Object.hasOwn(CAR_RENAME,s.car)) s.car = CAR_RENAME[s.car];
  for(const key of ['setup','upgrades','carColor','appearance']){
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
  for(const key of ['muted','wear','autoTour','aiKeys','motoAid','rumble','photoInvert']){
    if(typeof s[key]==='boolean') d[key]=s[key];
  }
  for(const key of ASSIST_KEYS){
    if(typeof s[key]==='boolean') d[key]=s[key];
    else if(Number.isFinite(s[key])) d[key]=assistLevel(s[key]);
  }
  // 限速器开关按车型独立覆盖（布尔值）；未列出的车跟随各自蓝图 spec.speedLimiter
  if(s.speedLimiter&&typeof s.speedLimiter==='object'&&!Array.isArray(s.speedLimiter)){
    for(const id of CAR_ORDER)if(typeof s.speedLimiter[id]==='boolean')d.speedLimiter[id]=s.speedLimiter[id];
  }
  if(Number.isFinite(s.volume)) d.volume=clamp(s.volume,0,1);
  if(Number.isFinite(s.fov)) d.fov=clamp(s.fov,58,85);
  if(Number.isFinite(s.touchSteer)) d.touchSteer=clamp(s.touchSteer,.8,1.2);
  // "指定时刻"的 UTC 时刻（daylight='custom' 时生效）；无效或过期年份一律丢掉，回到从当前时刻起步
  if(Number.isFinite(s.daylightAt)&&Math.abs(s.daylightAt)<1e14) d.daylightAt=s.daylightAt;
  if(Number.isInteger(s.stage) && s.stage>=0 && s.stage<stageCount) d.stage=s.stage;
  if(typeof s.netName==='string') d.netName=s.netName.replace(/\s+/g,' ').trim().slice(0,12)||d.netName;
  // Upgrade old saves without taking a button already assigned by the player.
  const savedBindings={...s.padBindings};
  if(!s.padVersion&&savedBindings.reset?.index===3&&savedBindings.reset.type==='button'){
    const unused=index=>!Object.values(savedBindings).some(v=>v?.type==='button'&&v.index===index);
    if(unused(13))delete savedBindings.reset;
    for(const id of ['camera','map','photo'])if(savedBindings[id]===null)delete savedBindings[id];
    for(const [id,b] of Object.entries(d.padBindings))if(!(id in savedBindings)&&b?.type==='button'&&!unused(b.index))savedBindings[id]=null;
  }
  d.padBindings=normalizePadBindings(savedBindings);
  for(const k of ['padBike','padPlane'])if(s[k])d[k]=normalizePadBindings(s[k]);
  for(const [k,min,max] of [['padDeadzone',0,.4],['padCurve',.5,2],['padTrigger',.5,2],['padStrength',0,1]])
    if(Number.isFinite(s[k]))d[k]=clamp(s[k],min,max);
  d.padManual=s.padManual===true;

  for(const id of CAR_ORDER){
    const setup = d.setup[id]=defaultSetup();
    const upgrades = d.upgrades[id]=defaultUpgrades();
    for(const [key,[min,max]] of Object.entries(SETUP_FIELDS)){
      const value=s.setup[id]?.[key];
      if(!Number.isFinite(value))continue;
      if(['tire','wF','wR','rimStep','rimStyle'].includes(key)&&!Number.isInteger(value))continue;
      if(key==='rimStyle'&&registeredRimStyle(value)!==value)continue;
      if((key==='rimF'||key==='rimR')&&!Number.isInteger(value*2))continue;
      setup[key]=clamp(value,min,max);
    }
    // Retired factory B/C/D choices. Preserve every shared aftermarket index.
    if((id.startsWith('ek9')||id==='zc32s'||id==='zc33s')&&[25,26,27].includes(setup.rimStyle))setup.rimStyle=0;
    // SQ7 used to start at 20". Positive steps identify old 21"/22" selections.
    if(id==='sq7'&&(setup.rimStep===1||setup.rimStep===2)){
      setup.rimStep-=2;
      setup.setIdx=-setup.rimStep||0;
    }
    if(!s.fitWheelsV2&&fitWheelMigration[id])migrateFitWheels(id,setup);
    // 旧默认值 1 与漏写版本标记的手选 1 无法区分，保留其余明确的选择。
    if(!s.tireOemV2 && setup.tire===1) setup.tire=-1;
    for(const [key,max] of Object.entries(UPGRADE_MAXES)){
      const value=s.upgrades[id]?.[key];
      if(Number.isFinite(value)) upgrades[key]=clamp(Math.round(value),0,max);
    }
    if(s.driverVisible?.[id]===false)d.driverVisible[id]=false;
    if(s.appearance[id]?.dht===true&&(CAR_SHAPES[id]?.softTop||CAR_SHAPES[id]?.fabricTop))(d.appearance[id]??={}).dht=true;
    const shape=CAR_SHAPES[id];
    if(shape?.ndSlots)for(const [slot,allowed] of Object.entries(shape.ndSlots)){
      const value=s.appearance[id]?.ndParts?.[slot];
      if(allowed.includes(value)&&value!==shape.equipment[slot]){
        const entry=d.appearance[id]??={};
        (entry.ndParts??={})[slot]=value;
      }
    }
    const wing=s.appearance[id]?.wing;
    if(wing!=='factory'&&rearWingFits[id]?.styles.includes(wing))(d.appearance[id]??={}).wing=wing;
    // 公交手选运营涂装：白名单外的值与 'auto' 一律回落"按地区自动"（不写键）
    const livery=s.appearance[id]?.livery;
    if(id==='bus'&&(BUS_LIVERY_CHOICES.includes(livery)||livery===BUS_LIVERY_CUSTOM))(d.appearance[id]??={}).livery=livery;
    // MINI 默认无条纹，只保存当前车型支持的款式和颜色组合。
    const racing=s.appearance[id]?.racingStripe;
    if(shape?.racingStripes?.choices.includes(racing))(d.appearance[id]??={}).racingStripe=racing;
    // 原厂拉花（458 Speciale、Viper、A3 等）默认开启，只保存关闭状态。
    const stripes=s.appearance[id]?.stripes;
    if(stripes===false&&(CAR_SHAPES[id]?.mesh?.white||CAR_SHAPES[id]?.mesh?.blue||CAR_SHAPES[id]?.mesh?.vinyl||
      CAR_SHAPES[id]?.trimChart?.decal))(d.appearance[id]??={}).stripes=false;
    for(const part of CAR_COLOR_PARTS){
      if(part==='hardtop'&&!CAR_SHAPES[id]?.fabricTop)continue;
      const hex=s.carColor[id]?.[part];
      if(validCarColor(shape,part,hex))(d.carColor[id]??={})[part]=hex.toLowerCase();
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
