// 玩家动作的唯一目录：键盘说明、手柄绑定、设置校验和运行输入共用。
// 键盘保存 KeyboardEvent.code；手柄保存标准按钮/轴编号，不保存会变化的设备槽位。
const button=index=>({type:'button',index});
const axis=index=>({type:'axis',index,sign:1});

export const CONTROL_GROUPS=['driving','vehicle','system','extra'];
export const CONTROL_ACTIONS=[
  {id:'steer',group:'driving',kind:'axis',code:'KeyD',keys:['KeyA','KeyD','ArrowLeft','ArrowRight'],label:'help.k.steer',description:'help.d.steer',defaultBinding:axis(0),help:true},
  {id:'throttle',group:'driving',kind:'analog',code:'KeyW',keys:['KeyW','ArrowUp'],label:'controls.action.throttle',defaultBinding:button(7),help:true},
  {id:'brake',group:'driving',kind:'analog',code:'KeyS',keys:['KeyS','ArrowDown'],label:'controls.action.brake',description:'help.d.brake',defaultBinding:button(6),help:true},
  {id:'handbrake',group:'driving',kind:'button',code:'Space',keys:['Space'],label:'help.k.hand',description:'help.d.hand',defaultBinding:button(0),held:true,help:true},
  {id:'leanX',group:'extra',kind:'axis',keys:['KeyQ','KeyE'],label:'controls.action.leanX',defaultBinding:axis(2),help:true},
  {id:'leanY',group:'extra',kind:'axis',keys:[],label:'controls.action.leanY',defaultBinding:axis(3)},
  {id:'reset',group:'vehicle',kind:'button',code:'KeyR',keys:['KeyR'],label:'help.k.reset',description:'help.d.reset',defaultBinding:button(13),help:true},
  {id:'camera',group:'vehicle',kind:'button',code:'KeyC',keys:['KeyC'],label:'help.k.camera',description:'help.d.camera',defaultBinding:button(1),help:true},
  {id:'driveMode',group:'vehicle',kind:'button',code:'KeyT',keys:['KeyT'],label:'help.k.drive',description:'help.d.drive',defaultBinding:null,help:true},
  {id:'cycleCar',group:'vehicle',kind:'button',code:'KeyV',keys:['KeyV'],label:'help.k.car',description:'help.d.car',defaultBinding:null,help:true},
  {id:'garage',group:'vehicle',kind:'button',code:'KeyX',keys:['KeyX'],label:'controls.action.garage',description:'help.d.garage',defaultBinding:null,help:true},
  {id:'nextStage',group:'vehicle',kind:'button',code:'KeyN',keys:['KeyN'],label:'help.k.next',description:'help.d.next',defaultBinding:null,help:true},
  {id:'regenStage',group:'vehicle',kind:'button',code:'KeyG',keys:['KeyG'],label:'help.k.regen',description:'help.d.regen',defaultBinding:null,help:true},
  {id:'roof',group:'vehicle',kind:'button',code:'KeyO',keys:['KeyO'],label:'help.k.roof',description:'help.d.roof',defaultBinding:null,help:true},
  {id:'popups',group:'vehicle',kind:'button',code:'KeyL',keys:['KeyL'],label:'help.k.popups',description:'help.d.popups',defaultBinding:null,help:true},
  {id:'rsDrift',group:'vehicle',kind:'button',code:'KeyK',keys:['KeyK'],label:'controls.action.rsDrift',defaultBinding:null,help:true},
  {id:'flaps',group:'extra',kind:'button',code:'KeyC',keys:['KeyC'],label:'controls.action.flaps',defaultBinding:null,help:true},
  {id:'flightThrottle',group:'extra',keys:['ShiftLeft','ControlLeft'],label:'controls.action.flightThrottle',description:'help.d.flightThrottle',help:true},
  {id:'pause',group:'system',kind:'button',code:'Escape',keys:['Escape','KeyP','Tab'],label:'help.k.pause',description:'help.d.pause',defaultBinding:button(9),help:true},
  {id:'mute',group:'system',kind:'button',code:'KeyM',keys:['KeyM'],label:'help.k.mute',defaultBinding:null,help:true},
  {id:'map',group:'system',kind:'button',code:'KeyB',keys:['KeyB'],label:'help.k.map',description:'help.d.map',defaultBinding:button(15),help:true},
  {id:'help',group:'system',kind:'button',code:'KeyH',keys:['KeyH'],label:'help.k.keys',description:'help.d.keys',defaultBinding:null,help:true},
  {id:'photo',group:'system',kind:'button',code:'KeyF',keys:['KeyF'],label:'controls.action.photo',defaultBinding:button(8),help:true},
  {id:'bigMap',group:'vehicle',kind:'button',code:'PadbigMap',keys:[],label:'controls.action.bigMap',defaultBinding:button(12)},
  {id:'quick',group:'vehicle',kind:'button',code:'Padquick',keys:[],label:'controls.action.quick',defaultBinding:button(5)},
  {id:'lookBack',group:'vehicle',kind:'button',code:'PadlookBack',keys:[],label:'controls.action.lookBack',defaultBinding:button(4)},
  {id:'center',group:'vehicle',kind:'button',code:'Padcenter',keys:[],label:'controls.action.center',defaultBinding:button(11)},
  {id:'assist',group:'vehicle',kind:'button',code:'Padassist',keys:[],label:'controls.action.assist',defaultBinding:button(14)},
  {id:'horn',group:'vehicle',kind:'button',code:'Padhorn',keys:[],label:'controls.action.horn',defaultBinding:button(10)},
  {id:'downshift',group:'vehicle',kind:'button',code:'Paddownshift',keys:[],label:'controls.action.downshift',defaultBinding:button(2)},
  {id:'upshift',group:'vehicle',kind:'button',code:'Padupshift',keys:[],label:'controls.action.upshift',defaultBinding:button(3)},
  {id:'pitch',group:'extra',kind:'axis',code:'Padpitch',keys:[],label:'controls.action.pitch',defaultBinding:null},
  {id:'yaw',group:'extra',kind:'axis',code:'Padyaw',keys:[],label:'controls.action.yaw',defaultBinding:null},
  {id:'debug',group:'system',keys:['F3'],label:'help.k.debug',description:'help.d.debug',help:true},
  {id:'roads',group:'system',keys:['F4'],label:'help.k.roads',description:'help.d.roads',help:true},
];

export const CONTROL_ACTION=Object.fromEntries(CONTROL_ACTIONS.map(action=>[action.id,action]));
export const BINDABLE_ACTIONS=CONTROL_ACTIONS.filter(action=>action.kind);
export const DEFAULT_PAD_BINDINGS=Object.fromEntries(BINDABLE_ACTIONS.map(action=>[action.id,action.defaultBinding]));

const KEY_NAMES={
  Space:'Space',Escape:'Esc',Tab:'Tab',Enter:'Enter',NumpadEnter:'Enter',
  PageUp:'PgUp',PageDown:'PgDn',
  ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
  ShiftLeft:'Shift',ShiftRight:'Shift',ControlLeft:'Ctrl',ControlRight:'Ctrl',
};
export function keyboardKeyLabel(code){
  if(KEY_NAMES[code])return KEY_NAMES[code];
  if(/^Key[A-Z]$/.test(code))return code.slice(3);
  if(/^Digit\d$/.test(code))return code.slice(5);
  return code||'—';
}
export function keyboardBindingLabel(action){
  return (action.keys||[]).map(keyboardKeyLabel).join(' / ')||'—';
}

const PAD_BUTTON_NAMES=['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','D-pad ↑','D-pad ↓','D-pad ←','D-pad →','Home'];
// 按手柄型号显示按键名：任天堂的 A/B 位置与 Xbox 相反，PlayStation 用符号键。
const FAMILY_BUTTON_NAMES={
  playstation:['×','○','□','△','L1','R1','L2','R2','Create','Options','L3','R3','D-pad ↑','D-pad ↓','D-pad ←','D-pad →','PS','Touch pad'],
  nintendo:['B','A','Y','X','L','R','ZL','ZR','−','+','L Stick','R Stick','D-pad ↑','D-pad ↓','D-pad ←','D-pad →','Home','▣'],
  generic:['B0','B1','B2','B3','B4','B5','B6','B7','B8','B9','B10','B11','D-pad ↑','D-pad ↓','D-pad ←','D-pad →','B16'],
};
// 从 Gamepad.id 识别手柄家族；Vendor 十六进制是 DriverKit/部分 Linux 下的主要线索。
const FAMILY_PATTERNS=[
  ['nintendo',/(nintendo|switch|joy[-_ ]?con|pro controller|057e|gamecube|wii)/i],
  ['xbox',/(xbox|xinput|microsoft|045e)/i],
  // DS4 蓝牙常见裸名（部分 Chrome 版本不带 Vendor 后缀）：放在最后兜底，避免吞掉 Xbox Wireless Controller
  ['playstation',/(dualsense|dualshock|playstation|sony|\bps[345]\b|054c|wireless controller)/i],
];
export function detectPadFamily(id=''){
  const text=String(id||'');
  for(const [family,pattern] of FAMILY_PATTERNS)if(pattern.test(text))return family;
  return 'generic';
}
// 品牌提示无法区分同一家族的实物。优先使用浏览器给出的 VID/PID。
const PAD_MODELS_BY_ID={
  '045e:0b12':'xbox','045e:0b13':'xbox',
  '045e:02d1':'xbox-one','045e:02dd':'xbox-one','045e:02e0':'xbox-one',
  '045e:02ea':'xbox-one','045e:02fd':'xbox-one','045e:0b20':'xbox-one',
  '054c:0ce6':'dualsense','057e:2009':'switch-pro',
};
export function detectPadModel(id=''){
  const text=String(id||'').trim().toLowerCase();
  const usb=text.match(/vendor:\s*([\da-f]{4})\b.*?product:\s*([\da-f]{4})\b/)
    ||text.match(/^([\da-f]{4})-([\da-f]{4})-/);
  if(usb)return PAD_MODELS_BY_ID[usb[1]+':'+usb[2]]||'generic';

  const name=text.replace(/\s*\(.*$/, '');
  if(/^(?:sony |ps5 )?dualsense(?: wireless controller)?$/.test(name))return 'dualsense';
  if(/^(?:nintendo )?(?:switch )?pro controller$/.test(name))return 'switch-pro';
  if(/^(?:microsoft )?xbox one(?: s)? (?:wireless )?controller$/.test(name))return 'xbox-one';
  if(/^(?:microsoft )?xbox (?:series x\|s |series x |series s )?(?:wireless )?controller$/.test(name))return 'xbox';
  return 'generic';
}
const STANDARD_MENU=Object.freeze({confirm:0,back:1});
const NINTENDO_MENU=Object.freeze({confirm:1,back:0});
export function menuPadButtons(family){
  return family==='nintendo'?NINTENDO_MENU:STANDARD_MENU;
}
export function padButtonName(index,family='xbox'){
  if(index<0)return null;
  const names=FAMILY_BUTTON_NAMES[family]||PAD_BUTTON_NAMES;
  return names[index]??null;
}
export function gamepadBindingLabel(binding,translate=key=>({'controls.button':'Button','controls.axis':'Axis','controls.unbound':'Unassigned'}[key]),family='xbox'){
  if(!binding)return translate('controls.unbound');
  if(binding.type==='button'){
    const name=padButtonName(binding.index,family);
    return name?`${name} (${translate('controls.button')} ${binding.index})`:`${translate('controls.button')} ${binding.index}`;
  }
  const sign=binding.sign<0?'−':'+';
  return `${translate('controls.axis')} ${binding.index} ${sign}`;
}

function accepts(action,binding){
  return binding===null||action.kind==='analog'||binding.type===action.kind;
}
function cleanBinding(action,value){
  if(value===null)return null;
  if(!value||typeof value!=='object'||!Number.isInteger(value.index))return undefined;
  if(value.type==='button'&&action.kind!=='axis'&&value.index>=0&&value.index<=63)
    return {type:'button',index:value.index};
  if(value.type==='axis'&&action.kind!=='button'&&value.index>=0&&value.index<=31)
    return {type:'axis',index:value.index,sign:value.sign<0?-1:1};
  return undefined;
}
export function normalizePadBindings(saved){
  const source=saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{};
  const result={};
  for(const action of BINDABLE_ACTIONS){
    const fallback=action.defaultBinding?{...action.defaultBinding}:null;
    if(!Object.hasOwn(source,action.id)){result[action.id]=fallback;continue}
    const value=cleanBinding(action,source[action.id]);
    result[action.id]=value===undefined?fallback:value;
  }
  return result;
}

// 改键优先交换，避免一个物理输入同时触发两个动作。按钮与轴类型不兼容时
// 不覆盖旧配置，让页面提示玩家先处理冲突。
export function reassignPadBinding(bindings,id,value){
  const action=CONTROL_ACTION[id];
  if(!action||!BINDABLE_ACTIONS.includes(action))return {ok:false,reason:'action'};
  const binding=cleanBinding(action,value);
  if(binding===undefined)return {ok:false,reason:'binding'};
  const next=normalizePadBindings(bindings),previous=next[id];
  if(!binding){next[id]=null;return {ok:true,bindings:next,swapped:null}}
  const conflict=BINDABLE_ACTIONS.find(other=>other.id!==id&&next[other.id]?.type===binding.type&&next[other.id]?.index===binding.index);
  if(conflict){
    if(!accepts(conflict,previous))return {ok:false,reason:'conflict',conflict:conflict.id};
    next[conflict.id]=previous;
  }
  next[id]=binding;
  return {ok:true,bindings:next,swapped:conflict?.id||null};
}
