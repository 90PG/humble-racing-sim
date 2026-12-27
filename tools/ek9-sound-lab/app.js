const $=id=>document.getElementById(id);
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
Object.assign(window,{clamp,lerp,smooth});
// Keep local HTTP and browser decoder pressure bounded while checking the fleet.
const fetchQueue=[];let fetchActive=0;
function pumpFetch(){
  while(fetchActive<4&&fetchQueue.length){
    const {url,options,resolve,reject}=fetchQueue.shift();fetchActive++;
    (async()=>{
      for(let attempt=0;attempt<3;attempt++){
        try{return resolve(await fetch(url,options))}
        catch(e){if(attempt===2)return reject(e);await new Promise(r=>setTimeout(r,80*(attempt+1)))}
      }
    })().finally(()=>{fetchActive--;pumpFetch()});
  }
}
function safeFetch(url,options){return new Promise((resolve,reject)=>{fetchQueue.push({url,options,resolve,reject});pumpFetch()})}

const catalog=[{id:'revforge',name:'Revforge',note:'统一 C++ Revforge 发声。按发动机版本共享五路声源，每款车型独立保存混音参数。'}];
const cache=new Map(), ready=new Map(), coverage=new Map(), labCache=new Map();
const fleet=await safeFetch('generated/revforge-fleet.json').then(r=>r.json());
const structure=await safeFetch('generated/detail-catalog.json').then(r=>r.json());
const byId=new Map(fleet.map(c=>[c.id,c]));
let car=byId.get(new URLSearchParams(location.search).get('car'))||fleet[0];
const ratingKey='fleet-sound-ratings-v1';
let scores={};
try{scores=JSON.parse(localStorage.getItem(ratingKey)||'{}')}catch{}
const prefix=c=>c.engineKey==='B16B'?'generated':`generated/fleet/${c.id}`;
const stockPath=(c,id,v='shared')=>c.engineKey==='B16B'&&['intake','exhaust','both'].includes(v)?`generated/${structureVersion==='previous'?'engines-oem':'engines-detail'}/B16B/${v}/bank.json`:v==='shared'?`generated/engines-detail/${c.engineKey}/bank.json`:v==='previous'?`generated/engines-oem/${c.engineKey}/bank.json`:`${prefix(c)}/${id}/${v}/bank.json`;
const nativeNoRotor=new Set(['original','open','crankwave']);
const nativeNoDiesel=new Set(['original','open']);
function unsupported(c,id){return (c.id==='rx8'&&nativeNoRotor.has(id))||(c.id==='pickup15'&&nativeNoDiesel.has(id))}
function reason(c,id){if(unsupported(c,id))return c.id==='rx8'?'无转子模型':'无压燃模型';return '暂无此车模型'}
function drawLiftCurve(item){
  const canvas=$('lift-curve');
  const cam=item.evidence.detailedCalibration.cam;
  canvas.hidden=!cam;
  $('lift-curve-note').hidden=!cam;
  if(!cam)return;
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  const left=40,right=w-14,top=10,bottom=h-26;
  const upper=Math.max(10,...cam.lowLiftMm,...cam.highLiftMm)+1;
  const x=deg=>left+(deg+210)/420*(right-left);
  const y=mm=>bottom-mm/upper*(bottom-top);
  ctx.font='11px system-ui';ctx.textAlign='center';ctx.fillStyle='#8e99a9';ctx.strokeStyle='#344050';ctx.lineWidth=1;
  for(const deg of [-180,-90,0,90,180]){
    ctx.beginPath();ctx.moveTo(x(deg),top);ctx.lineTo(x(deg),bottom);ctx.stroke();
    ctx.fillText(deg+'°',x(deg),bottom+15);
  }
  ctx.textAlign='right';
  for(let mm=0;mm<=upper;mm+=4){
    ctx.beginPath();ctx.moveTo(left,y(mm));ctx.lineTo(right,y(mm));ctx.stroke();
    ctx.fillText(mm+' mm',left-4,y(mm)+3);
  }
  const timings=[item.cam.durationAt1mm,item.cam.high??item.cam.durationAt1mm];
  const traces=cam.measuredCamShaftTraces??[];
  for(let slot=0;slot<4;slot++){
    const high=slot>=2,which=slot%2;
    if(high&&(!item.valveTiming?.includes('two_step')))continue;
    const peak=(high?cam.highLiftMm:cam.lowLiftMm)[which];
    if(!peak||!timings[high?1:0])continue;
    const measured=traces.find(t=>t.slot===slot);
    const seat=measured?.seatDurationCrankDeg??Math.min(338.4,timings[high?1:0][which]/(1-2*Math.asin(Math.sqrt(1/Math.max(1.01,peak)))/Math.PI));
    ctx.strokeStyle=which===0?'#e49953':'#58c3b1';ctx.lineWidth=2;ctx.setLineDash(high?[5,3]:[]);
    ctx.beginPath();
    for(let i=0;i<=64;i++){
      const t=i/64,ix=Math.min(31,Math.floor(t*32)),frac=t*32-ix;
      const lift=measured?lerp(measured.reconstructedValveTraceMm[ix],measured.reconstructedValveTraceMm[ix+1],frac):peak*Math.sin(Math.PI*t)**2;
      const px=x((t-.5)*seat),py=y(lift);
      i?ctx.lineTo(px,py):ctx.moveTo(px,py);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  $('lift-curve-note').textContent='排气橙色 · 进气绿色 · 虚线为高凸轮 · '+(traces.length?'含原厂认证凸轮采样点，按摇臂比换算':'依据峰值与有效时长重建的曲线')+'。横轴为相对凸轮峰值的曲轴角。';
}
function updateCarDisplay(){
  $('vehicle').value=car.id;
  $('architecture').textContent=car.architecture;
  $('engine-title').textContent=car.engine+' · '+car.name;
  $('engine-shared').textContent='共用发动机声源 · '+fleet.filter(c=>c.engineKey===car.engineKey).length+' 款车型';
  const item=structure.engines[car.engineKey];
  const firing=item.firingDegrees?.map((angle,i)=>Math.round((item.firingDegrees[i+1]??720)-angle)+'°').join(' / ');
  $('structure-order').textContent=item.firingOrder?item.firingOrder.join('–'):'双转子侧进排气口';
  $('structure-interval').textContent=firing||'转子原生模型';
  $('structure-valves').textContent=({fixed:'固定正时',phased:'可变正时',two_step:'双凸轮切换',phased_two_step:'可变正时 + 双凸轮切换'})[item.valveTiming]||'侧排气口';
  $('structure-turbo').textContent=({twin_parallel:'并联双涡轮',twin_sequential:'两级 / 顺序双涡轮',single:'单涡轮',natural:'自然吸气',supercharger:'机械增压'})[item.turboLayout]||item.turboLayout;
  $('structure-intake').textContent=item.referenceIntakeM?item.referenceIntakeM.toFixed(3)+' m':'原生模型';
  $('structure-exhaust').textContent=item.referencePipeM?item.referencePipeM.map(x=>x.toFixed(2)+' m').join(' / ')+(item.referenceExhaustDiameterM?' · 等效内径 '+Math.round(item.referenceExhaustDiameterM*1000)+' mm':''):'原生模型';
  $('structure-source').href=item.evidence.sources[0]||'generated/detail-catalog.json';
  $('structure-source').textContent=item.evidence.sources.length?'查看结构参考资料 ↗':'查看参数及估计依据 ↗';
  $('structure-profile').href=item.structureProfile;
  $('structure-timing-note').textContent=item.evidence.timing.includes('native rotary')?'转子采用原生气口模型。':'气门数值和管路等效尺寸包含工程估计，尚待实车测量。';
  $('structure-engine-note').textContent=car.engineKey==='M57D30TU2-TOP'?'高低压两级涡轮交换级间压力、进气温度及质量流量，按转速旁通。控制图及叶轮特性仍为模型推算；下方显示模拟工况。':'';
  const geometry=item.geometry;
  const litres=geometry.displacementCc/1000;
  const bore=geometry.boreMm,stroke=bore?Math.round(geometry.displacementCc*1000/(Math.PI*bore*bore/4*car.cylinders)*10)/10:null;
  $('engine-specs').textContent=[litres.toFixed(litres<1?3:2)+' L',bore?bore+' × '+stroke+' mm':'双转子',geometry.compressionRatio+':1',car.redline+' RPM 红线'].join(' · ');
  $('structure-cam').textContent=item.cam.durationAt1mm?'排 '+item.cam.durationAt1mm[0]+'° / 进 '+item.cam.durationAt1mm[1]+'° · 低凸轮 '+(item.cam.geometry?.lowLiftMm.join(' / ')??item.cam.liftMm)+' mm': '转子气口';
  $('structure-source').title=item.evidence.timing;
  const detail=item.evidence.detailedCalibration;
  const detailNames=['头段','催化器','中段','谐振器','后管','消声器','尾管'];
  $('structure-segments').textContent=detail.exhaust.sections.slice(0,7).map((x,i)=>detailNames[i]+' '+x.toFixed(2)+'m').join(' · ')+' · 消声器 '+detail.exhaust.sections[7].toFixed(1)+' L';
  $('structure-lift').textContent=detail.cam?'排/进 '+detail.cam.lowLiftMm.join(' / ')+' mm · 高凸轮 '+detail.cam.highLiftMm.join(' / ')+' mm':detail.rotaryPorts?'RENESIS 三个独立进气口 · 3500 / 5500 / 6500 / 7500 RPM 分阶段控制':'转子侧气口模型';
  drawLiftCurve(item);
  $('structure-plenum').textContent='歧管内径 '+Math.round(detail.intake.runnerDiameterM*1000)+' mm · 稳压腔 '+detail.intake.plenumLitres.toFixed(2)+' L';
  $('structure-boost-detail').textContent=detail.turbo?'目标表压 '+detail.turbo.boostBar+' bar · 增压区间 '+detail.turbo.boostSchedule[0]+'–'+detail.turbo.boostSchedule[1]+' RPM · '+(detail.turbo.twinScroll?'双涡流共用涡轮':'原生涡轮求解'):'无废气涡轮';

  $('structure-research').replaceChildren(...[...detail.sourceScope.map(s=>({...s,kind:'本轮新增资料'})),...item.evidence.oemResearch.sources].map(source=>{const li=document.createElement('li'),a=document.createElement('a');a.href=source.url;a.target='_blank';a.rel='noopener';a.textContent=source.application;li.append(a,document.createTextNode(' · '+source.kind));return li;}));
  $('holdrpm').min=car.idle;$('holdrpm').max=car.maxRpm;
  $('holdrpm').value=car.rpms[2];$('holdval').textContent=car.rpms[2]+' RPM';
  rpm=car.idle;sweepStart=performance.now();
  const top=Math.ceil(car.maxRpm/1000)*1000;
  $('ticks').replaceChildren(...Array.from({length:6},(_,i)=>{const span=document.createElement('span');span.textContent=i===5?top/1000+' ×1000':(top/5000*i).toFixed(1).replace(/\.0$/,'');return span}));
  for(let i=0;i<45;i++)tach.children[i].classList.toggle('red',i/45*top>=car.redline);
}
for(const c of fleet){const option=document.createElement('option');option.value=c.id;option.textContent=c.name+' — '+c.engine;$('vehicle').append(option)}
async function chooseCar(id){
  if(!byId.has(id)||id===car.id)return;
  ++request;retireCurrent();car=byId.get(id);restoreVehicleMix();applyStructurePreset=!vehicleMixers[car.id]||vehicleMixers[car.id].structureVersion!==4;intake=exhaust=false;ready.clear();updateCarDisplay();
  history.replaceState(null,'','?car='+encodeURIComponent(car.id));
  refresh();drawMatrix();await refreshAvailability();switchVoice();
}
$('vehicle').onchange=()=>chooseCar($('vehicle').value);

const tunedCars=new Set(['e46330ci','f458italia']);
const referenceCars=new Set(['e46330ci','c6z06','f458italia']);
const requestedModel=new URLSearchParams(location.search).get('model');
const referenceModels=new Map([...referenceCars].map(id=>[id,requestedModel==='stock'?'stock':requestedModel==='dual'&&id==='e46330ci'?'dual':requestedModel==='reference'?'reference':requestedModel==='reference_ir'?'reference_ir':'shared']));
if(new URLSearchParams(location.search).get('routing')==='single')referenceModels.set('e46330ci','stock');
let valveMode='auto',structureVersion='shared';
let selected='revforge', intake=false, exhaust=false, mode='free', rpm=car.idle, throttle=0, held=false;
try{const saved=new URLSearchParams(location.search).get('backend')||localStorage.getItem('fleet-selected-backend');if(catalog.some(b=>b.id===saved))selected=saved}catch{}
function selectBackend(id){selected=id;try{localStorage.setItem('fleet-selected-backend',id)}catch{}}
let ctx, master, analyser, active, request=0, sweepStart=0, last=performance.now();
const mixKeys=['intakePulse','intakeFlow','exhaustPulse','exhaustFlow','mechanical'];
const mixStorageKey='revforge-mixer-v3';
const vehicleMixerKey='revforge-vehicle-mixer-v1';
let vehicleMixers={};
try{vehicleMixers=JSON.parse(localStorage.getItem(vehicleMixerKey)||'{}')}catch{}
let applyStructurePreset=vehicleMixers[car.id]?.structureVersion!==4;
let mixValues={intakePulse:100,intakeFlow:100,exhaustPulse:100,exhaustFlow:100,mechanical:100};
let mixMode='original',mixSolo=null,mixBright=0;
try{
  const saved=JSON.parse(localStorage.getItem(mixStorageKey)||localStorage.getItem('revforge-mixer-v2')||localStorage.getItem('revforge-mixer-v1')||'{}');
  if(Number.isFinite(saved.values?.intake)){
    mixValues.intakePulse=mixValues.intakeFlow=clamp(saved.values.intake,0,200);
  }
  if(Number.isFinite(saved.values?.exhaust)){
    mixValues.exhaustPulse=mixValues.exhaustFlow=clamp(saved.values.exhaust,0,200);
  }
  if(saved.values)for(const k of mixKeys)if(Number.isFinite(saved.values[k]))mixValues[k]=clamp(saved.values[k],0,200);
  if(Number.isFinite(saved.brightness))mixBright=clamp(saved.brightness,-24,0);
  if(saved.mode==='adjusted')mixMode='adjusted';
}catch{}
const initialMix=()=>Object.fromEntries(mixKeys.map(k=>[k,100]));
function restoreVehicleMix(){
  const saved=vehicleMixers[car.id];
  if(!saved){mixValues=initialMix();mixBright=0;mixMode='original';mixSolo=null;return}
  mixValues=Object.fromEntries(mixKeys.map(k=>[k,clamp(saved.values?.[k]??100,0,200)]));
  mixBright=clamp(saved.brightness??0,-24,0);mixMode=saved.mode==='adjusted'?'adjusted':'original';mixSolo=null;
}
if(vehicleMixers[car.id])restoreVehicleMix();
const mixBrightness=()=>mixMode==='original'&&!mixSolo?0:mixBright;
const mixGainValues=()=>mixKeys.map(k=>mixSolo?(k===mixSolo?mixValues[k]/100:0):(mixMode==='original'?1:mixValues[k]/100));
function reflectMix(){
  $('revforge-mixer').hidden=selected!=='revforge';
  const enabled=selected==='revforge'&&active?.id==='revforge'&&active.voice.hasMix;
  $('mix-state').textContent=mixSolo?'独听中':mixMode==='original'?'原始音色':'自定义混音';
  for(const key of mixKeys){
    const slider=$('mix-'+key),value=$('mix-'+key+'-value');
    if(+slider.value!==mixValues[key])slider.value=mixValues[key];
    value.textContent=mixValues[key]+'%';
  }
  $('mix-brightness').value=mixBright;
  $('mix-brightness-value').textContent=mixBright+' dB';
  for(const b of document.querySelectorAll('[data-solo]')){
    b.classList.toggle('active',mixSolo===b.dataset.solo);
    b.setAttribute('aria-pressed',String(mixSolo===b.dataset.solo));
  }
  for(const [id,isActive] of [['mix-original',mixMode==='original'&&!mixSolo],['mix-adjusted',mixMode==='adjusted'&&!mixSolo]]){
    $(id).classList.toggle('active',isActive);$(id).setAttribute('aria-pressed',String(isActive));
  }
  $('mix-note').textContent=enabled?'实时混合中 · A 原始音色，B 按当前设置，此车型独立保存调整值。':'启动 Revforge 音频后生效；此车型独立保存调整值。';
}
function applyMix(){
  try{
    vehicleMixers[car.id]={structureVersion:4,values:{...mixValues},mode:mixMode,brightness:mixBright,variant:referenceModels.get(car.id)};
    localStorage.setItem(vehicleMixerKey,JSON.stringify(vehicleMixers));
  }catch{}
  if(active?.id==='revforge'&&active.voice.hasMix)active.voice.setMix(mixGainValues(),mixBrightness());
  reflectMix();
}
for(const key of mixKeys)$('mix-'+key).oninput=e=>{mixValues[key]=clamp(+e.target.value,0,200);mixMode='adjusted';mixSolo=null;applyMix()};
$('mix-brightness').oninput=e=>{mixBright=clamp(+e.target.value,-24,0);mixMode='adjusted';mixSolo=null;applyMix()};
$('mix-soft').onclick=()=>{
  mixValues={intakePulse:100,intakeFlow:5,exhaustPulse:100,exhaustFlow:5,mechanical:0};
  mixBright=-12;mixMode='adjusted';mixSolo=null;applyMix();
};
$('mix-original').onclick=()=>{mixMode='original';mixSolo=null;applyMix()};
$('mix-adjusted').onclick=()=>{mixMode='adjusted';mixSolo=null;applyMix()};
$('mix-clean').onclick=()=>{mixValues.intakeFlow=mixValues.exhaustFlow=25;mixMode='adjusted';mixSolo=null;applyMix()};
const fitButton=$('mix-open-fit');
fitButton.onclick=async()=>{
  const c=car;
  const response=await safeFetch(stockPath(c,'revforge','shared'));
  if(!response.ok||car.id!==c.id)return;
  const bank=await response.json();
  if(car.id!==c.id)return;
  mixValues={...bank.tuning.values};mixBright=0;mixMode='adjusted';mixSolo=null;applyMix();
};
$('mix-reset').onclick=()=>{mixValues={intakePulse:100,intakeFlow:100,exhaustPulse:100,exhaustFlow:100,mechanical:100};mixBright=0;mixMode='adjusted';mixSolo=null;applyMix()};
for(const b of document.querySelectorAll('[data-solo]'))b.onclick=()=>{mixSolo=mixSolo===b.dataset.solo?null:b.dataset.solo;mixMode='adjusted';applyMix()};
const hasReferenceModels=()=>referenceCars.has(car.id)&&selected==='revforge';
const variant=(system=selected)=>{
  if(car.mods&&(intake||exhaust))return intake?(exhaust?'both':'intake'):'exhaust';
  const model=referenceModels.get(car.id);
  return model&&model!=='shared'?model:structureVersion;
};
const note=()=>{
  const common=catalog.find(s=>s.id===selected).note;
  if(variant()==='shared')return common+' 结构优化版：专属点火角、气门与进排气响应。';
  if(variant()==='previous')return common+' 上一版发动机声源。';
  if(unsupported(car,selected))return common+' 此结构没有原生模型，试听路径关闭。';
  if(!car.mods){
    if(hasReferenceModels()){
      const v=variant();
      if(v==='shared')return common+' 已选定本发动机的基础声源。';
      if(v==='tuned')return common+(car.id==='e46330ci'?' 双三缸等权重排气，独立五路音色参数。':' 保留旁通阀与同步双路径，独立五路音色参数。')+' 暂以 Open ES 频谱为参考，尚待实车录音校验。';
      if(v==='valved')return common+' 458 旁通阀：中央消声路径与两侧直通催化路径同步计算，随转速油门自动切换。';
      if(v==='reference_ir')return common+' ES 参数映射，使用参考排气脉冲响应。';
      if(v==='reference')return common+' ES 参数映射，使用 Revforge 原生排气管路响应。';
      if(v==='dual')return common+' 1–3 缸与 4–6 缸分别汇入独立排气管路。';
      return common+' 使用旧版通用声学配置。';
    }
    if(selected==='revforge'&&['CFMOTO-449','CP4-R1','Yamaha-321'].includes(car.engineKey))return common+' 不等间隔点火的专用模型仍待校准。';
    if(selected==='open'&&car.id==='gryaris')return common+' G16E-GTS 三缸 240° 等间隔点火；涡轮采用固定排气流阻近似，尚无动态增压及涡轮声。';
    if(selected==='open'&&car.id==='vipervx')return common+' 90° V10 共用曲柄销，按 54°/90° 交替点火，双边排气。';
    if(selected==='open'&&car.id==='monkey125')return common+' JC92 四冲程单缸，完整 720° 点火周期。';
    if(selected==='open'&&car.id==='cf450sr')return common+' 并列双缸 270°/450° 点火间隔，共用排气。';
    if(['original','open','crankwave'].includes(selected)&&car.id==='wrxsti')return common+' 本次拳击四缸近似采用 EJ207 几何，未配置真实涡轮增压。';
    if(selected==='lab'&&['rx8','pickup15'].includes(car.id))return common+' 此车型采用游戏现有简化模型。';
    return common+' 本轮采用原厂近似声学配置。';
  }return common;
};
const names={shared:'精细物理校准版',previous:'上一版原厂资料校准',stock:'原厂',dual:'原厂双三缸排气',reference:'ES 参数版',reference_ir:'ES 参数 + 参考响应',valved:'458 原厂旁通阀',tuned:'车型优化试验',intake:'开放式进气',exhaust:'运动排气',both:'开放式进气 + 运动排气'};
const tach=$('tach');
for(let i=0;i<45;i++){const bar=document.createElement('i');if(i>=41)bar.className='red';tach.append(bar)}
const buttons=new Map();
for(const s of catalog){
  const b=document.createElement('button');b.className='system';b.dataset.system=s.id;
  b.innerHTML='<i class="radio"></i><span class="name"></span><small>检测中</small>';
  b.querySelector('.name').textContent=s.name;b.onclick=()=>{selectBackend(s.id);refresh();drawMatrix();switchVoice()};
  $('systems').append(b);buttons.set(s.id,b);
}
async function refreshAvailability(){
  const c=car;
  await Promise.all(catalog.map(async backend=>{
    const v=variant(backend.id);
    const check=await safeFetch(stockPath(c,backend.id,v),{method:'HEAD',cache:'no-store'}).catch(()=>null);
    if(car.id===c.id&&variant(backend.id)===v)ready.set(backend.id,!!check?.ok);
  }));
  refresh();
}
async function updateCoverage(){
  await Promise.all(fleet.map(async c=>Promise.all(catalog.map(async b=>{
    let ok=false;
    if(!unsupported(c,b.id)){const r=await safeFetch(stockPath(c,b.id),{method:'HEAD',cache:'no-store'}).catch(()=>null);ok=!!r?.ok}
    coverage.set(c.id+'/'+b.id,ok);
  }))));
  drawMatrix();refresh();
}
function drawMatrix(){
  const table=$('matrix');table.replaceChildren();
  const head=table.createTHead().insertRow();head.insertCell().textContent='车型 / 发动机';
  for(const b of catalog){const count=fleet.filter(c=>coverage.get(c.id+'/'+b.id)).length;const th=document.createElement('th');th.textContent=b.name+' '+count+'/'+fleet.length;head.append(th)}
  const body=table.createTBody();
  for(const c of fleet){
    const row=body.insertRow();row.classList.toggle('current',c.id===car.id);
    const label=row.insertCell(),button=document.createElement('button');button.textContent=c.name;button.onclick=()=>chooseCar(c.id);label.append(button);const info=document.createElement('small');info.textContent=' · '+c.engine;label.append(info);
    for(const b of catalog){
      const key=c.id+'/'+b.id,cell=row.insertCell(),ok=coverage.get(key),score=scores[key];
      cell.className=ok?'ok actionable':unsupported(c,b.id)?'incompatible':'missing';
      cell.classList.toggle('selected',c.id===car.id&&b.id===selected);
      if(ok&&score){cell.textContent=score+' / 5';cell.classList.add('rating')}
      else cell.textContent=ok?'可试听':reason(c,b.id);
      if(ok)cell.onclick=async()=>{selectBackend(b.id);if(car.id!==c.id)await chooseCar(c.id);else{refresh();drawMatrix();switchVoice()}};
    }
  }
  const summary=catalog.map(b=>{
    const n=fleet.filter(c=>coverage.get(c.id+'/'+b.id)).length;
    const rated=fleet.map(c=>scores[c.id+'/'+b.id]).filter(Number.isFinite);
    return b.name+' '+n+'/'+fleet.length+(rated.length?' · 均分 '+(rated.reduce((a,v)=>a+v,0)/rated.length).toFixed(1)+' / 最低 '+Math.min(...rated)+' ('+rated.length+'车)':'');
  });
  $('matrix-note').textContent=summary.join('  |  ')+' · '+new Set(fleet.map(c=>c.engineKey)).size+' 套发动机版本。评分用于记录个人听感。';
}
for(let score=1;score<=5;score++){
  const b=document.createElement('button');b.textContent=score+' ★';b.onclick=()=>{
    if(!ready.get(selected))return;
    scores[car.id+'/'+selected]=score;localStorage.setItem(ratingKey,JSON.stringify(scores));drawMatrix();refresh();
  };$('rating').append(b);
}
const realRecordings={
  f56:[
    {title:'F56 Cooper S 原厂手动挡',source:'Faith on wheels · 2020',detail:'2014 年 192 PS，6MT。10–14 秒加速，31–39 秒收油回落至怠速。',url:'https://www.youtube.com/watch?v=dFrtH5-IwHE'},
    {title:'F56 Cooper S 原厂排气',source:'RWD PB · 2015',detail:'2015 年 192 PS。8–10 秒及 48–53 秒可对照高负荷拉转声。',url:'https://www.youtube.com/watch?v=Xb55r_SMSNc'}
  ],
  e46330ci:[
    {title:'330Ci 原厂排气录音',source:'DAMN BOY! · 2024',detail:'车主在视频说明中明确标注原厂排气。',url:'https://www.youtube.com/watch?v=9biHpgHb2sU'},
    {title:'330Ci M54B30 行驶声',source:'HB Drive · 2021',detail:'行驶视角，参考实际转速变化和座舱音色；排气改装情况未注明。',url:'https://www.youtube.com/watch?v=qp6r7Y8UXsc'},
    {title:'330Ci M54 原厂排气车主视频',source:'r/e46 · 2024',detail:'发布者标注原厂排气，并在讨论中确认尚未拆除消声器。',url:'https://www.reddit.com/r/e46/comments/1ef7m9q/m54_stock_exhaust_sound_on_330ci/'}
  ],
  f458italia:[
    {title:'458 Italia Goodwood 实车录音',source:'Edvvc · 2010 · CC BY-SA 3.0',detail:'起步加速录音；排气状态未核实。',url:'https://commons.wikimedia.org/wiki/File:Ferrari_458_Italia.ogg'},
    {title:'458 Italia 官方影片',source:'Ferrari · 2009',detail:'原厂发布时期的赛道与道路影片，参考高负荷声浪；影片有制作处理。',url:'https://www.youtube.com/watch?v=k9Br6f_BCVc'},
    {title:'458 Italia 发动机实录',source:'De Telegraaf · 2009',detail:'车型上市时期的媒体录音，具体排气状态未注明。',url:'https://www.youtube.com/watch?v=KJIk0ImuncI'},
    {title:'458 启动、拉转及加速',source:'NM2255 Raw Car Sounds · 2010',detail:'发动机启动、空挡拉转与加速；排气改装情况未注明。',url:'https://www.youtube.com/watch?v=4B3nGVJWmPg'},
    {title:'458 赛道加速与降挡',source:'NM2255 Raw Car Sounds · 2010',detail:'参考高转速负荷变化与降挡，排气改装情况未注明。',url:'https://www.youtube.com/watch?v=YIKathqYI3Q'}
  ],
  c6z06:[
    {title:'C6 Z06 原厂排气录音',source:'Southern Car Parts · 2008',detail:'发布者标明全部原厂，并以同一车辆及设备录制改装前后样本。',url:'https://www.youtube.com/watch?v=gEd9LVtl8cM'},
    {title:'原厂与多款改装排气对比',source:'Southern Car Parts',detail:'同车、同温度、同设备的对比；第一段为原厂基准。',url:'https://www.southerncarparts.com/corvette-exhaust-sound-comparison-pm-36.html'}
  ],
  ek9:[
    {title:'EK9 B16B 加速录音',source:'wiskimike · 2017',detail:'原厂排气及催化器，车主注明更换 Spoon ECU 和飞轮。',url:'https://www.youtube.com/watch?v=p-ixYj51Hgo'}
  ]
};
let referenceCarDisplayed=null;
function showRealReferences(){
  if(referenceCarDisplayed===car.id)return;
  referenceCarDisplayed=car.id;
  const recordings=realRecordings[car.id]||realRecordings[car.engineKey==='M54B30'?'e46330ci':car.engineKey==='B16B'?'ek9':'']||[];
  const section=$('real-reference'),list=$('real-reference-list');
  section.hidden=!recordings.length;
  list.replaceChildren();
  for(const recording of recordings){
    const link=document.createElement('a');
    link.className='real-recording';link.href=recording.url;link.target='_blank';link.rel='noopener noreferrer';
    const heading=document.createElement('strong');heading.textContent=recording.title+' ↗';
    const source=document.createElement('span');source.textContent=recording.source;
    const detail=document.createElement('small');detail.textContent=recording.detail;
    link.append(heading,source,detail);
    link.addEventListener('click',()=>{if(ctx?.state==='running')$('power').click()});
    list.append(link);
  }
}
function refresh(){
  showRealReferences();
  for(const [id,b] of buttons){const ok=ready.get(id);b.disabled=!ok;b.classList.toggle('active',id===selected);b.classList.toggle('ready',!!ok);b.querySelector('small').textContent=ok?'可试听':reason(car,id)}
  $('backend-note').textContent=note();
  reflectMix();
  $('config').textContent=hasReferenceModels()&&variant()==='stock'?'旧版模型':names[variant()];
  $('rev-reference').hidden=!hasReferenceModels();
  for(const b of document.querySelectorAll('[data-ref-variant]')){
    b.hidden=(b.dataset.refVariant==='dual'&&car.id!=='e46330ci')||(b.dataset.refVariant==='valved'&&car.id!=='f458italia');
    const isActive=b.dataset.refVariant===variant();
    b.classList.toggle('active',isActive);b.setAttribute('aria-pressed',String(isActive));
  }
  $('vehicle-tuning').hidden=!tunedCars.has(car.id);
  for(const [id,on] of [['tuning-before',variant()===previousTuningVariant()],['tuning-after',variant()==='tuned']]){
    $(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',String(on));
  }
  $('valve-controls').hidden=!(structure.engines[car.engineKey].valved&&['shared','previous','valved','tuned'].includes(variant()));
  $('valve-panel').hidden=$('valve-controls').hidden;
  for(const [id,v] of [['structure-before','previous'],['structure-after','shared']]){
    $(id).classList.toggle('active',variant()===v);$(id).setAttribute('aria-pressed',String(variant()===v));
  }
  $('turbo-state').hidden=!structure.engines[car.engineKey].detail.turbo||!['shared','previous'].includes(variant());
  for(const b of document.querySelectorAll('[data-valve-mode]')){
    const enabled=b.dataset.valveMode===valveMode;
    b.classList.toggle('active',enabled);b.setAttribute('aria-pressed',String(enabled));
  }
  $('coverage').textContent='当前车型 · '+catalog.filter(b=>ready.get(b.id)).length+' / '+catalog.length+' 可试听';
  for(const b of document.querySelectorAll('[data-intake],[data-exhaust],#reset'))b.disabled=!car.mods;
  $('mod-note').textContent=hasReferenceModels()?'声学配置对比位于上方；当前保留原厂进气配置。':car.mods?'改装尺寸是声学实验近似值。每套系统按其支持的物理参数独立生成声音。':'本车型先用于统一后端原厂声浪筛选。EK9 可进行改装声浪对比。';
  [...$('rating').children].forEach((b,i)=>{b.disabled=!ready.get(selected);b.classList.toggle('active',scores[car.id+'/'+selected]===i+1)});

  for(const b of document.querySelectorAll('[data-intake]'))b.classList.toggle('active',b.dataset.intake===String(intake));
  for(const b of document.querySelectorAll('[data-exhaust]'))b.classList.toggle('active',b.dataset.exhaust===String(exhaust));
  for(const b of document.querySelectorAll('[data-mode]'))b.classList.toggle('active',b.dataset.mode===mode);
  $('holdrow').hidden=mode!=='hold';
  $('modehint').textContent=mode==='hold'?'固定转速，独立改变油门，便于比较同一工况的声浪。':mode==='sweep'?'约 12 秒自动循环拉转，使用固定转速与油门轨迹。':'自由拉转，松开油门自动回落。按 W / 空格可瞬间全油门。';
}
async function init(){
  if(!ctx){
    ctx=new AudioContext();
    master=ctx.createGain();master.gain.value=+$('volume').value/100*.65;
    analyser=ctx.createAnalyser();analyser.fftSize=2048;
    const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-3;limiter.ratio.value=16;limiter.attack.value=.003;
    master.connect(limiter).connect(analyser).connect(ctx.destination);
  }
  await ctx.resume();$('power').textContent='停止音频';$('power').classList.add('running');
  await switchVoice();
}
function setState(text,live=false){$('state').textContent=text;$('state').classList.toggle('live',live)}
function interval(points,x){let i=points.findIndex((p,i)=>i>0&&x<=p)-1;if(i<0)i=x<=points[0]?0:points.length-2;return [i,clamp((x-points[i])/(points[i+1]-points[i]),0,1)]}
async function loadBank(system,v,c=car){
  const manifest=stockPath(c,system,v),key=manifest;
  if(cache.has(key))return cache.get(key);
  const job=(async()=>{
    const response=await safeFetch(manifest);
    const base=manifest.slice(0,manifest.lastIndexOf('/')+1);
    if(!response.ok)throw Error('此配置尚未生成');
    const data=await response.json();
    const valved=system==='revforge'&&data.valveMix?.format==='pcm16le-planar'&&data.clips.every(c=>c.valveStems);
    const split=valved||(system==='revforge'&&data.mix5?.format==='pcm16le-planar'&&data.clips.every(c=>c.stems5));
    data.hasMix=!!split;data.hasValve=!!valved;
    data.clips=await Promise.all(data.clips.map(async c=>{
      const stemData=valved?c.valveStems:c.stems5;
      const response=await safeFetch((data.assetRoot||base)+(split?stemData.file:c.file));
      if(!response.ok)throw Error('音频文件缺失');
      const bytes=await response.arrayBuffer();
      if(!split)return {...c,buffer:await ctx.decodeAudioData(bytes)};
      const frames=stemData.frames,channels=valved?data.valveMix.channels.length:mixKeys.length;
      if(bytes.byteLength!==frames*channels*2)throw Error('分轨文件大小不符');
      const buffer=ctx.createBuffer(channels,frames,valved?data.valveMix.sampleRate:data.mix5.sampleRate);
      const pcm=new DataView(bytes),scale=stemData.scale/32767;
      for(let channel=0;channel<channels;channel++){
        const samples=buffer.getChannelData(channel);
        for(let i=0;i<frames;i++)samples[i]=pcm.getInt16((channel*frames+i)*2,true)*scale;
      }
      return {...c,buffer};
    }));return data;
  })();
  cache.set(key,job);try{return await job}catch(e){cache.delete(key);throw e}
}
function bankVoice(bank,dest){
  const rpms=[...new Set(bank.clips.map(c=>c.rpm))].sort((a,b)=>a-b);
  const loads=[...new Set(bank.clips.map(c=>c.load))].sort((a,b)=>a-b);
  const brightness=bank.hasMix?ctx.createBiquadFilter():null;
  if(brightness){
    brightness.type='highshelf';brightness.frequency.value=550;brightness.gain.value=0;
    brightness.connect(dest);
  }
  const groups=bank.hasMix?mixKeys.map(key=>{
    const gain=ctx.createGain();gain.gain.value=1;
    gain.connect(key==='exhaustPulse'?brightness:dest);
    return gain;
  }):null;
  // Each clip contains both exhaust paths at the same crank phase. Mix only
  // their routed pressure components; intake and mechanical tracks play once.
  const valveGains=bank.hasValve?[2,3,2,3].map((group,index)=>{
    const path=ctx.createGain();path.gain.value=index<2?1:0;path.connect(groups[group]);return path;
  }):null;
  let valveOpen=false,valvePosition=0,valveTarget=0,valveTime=ctx.currentTime;
  function updateValve(rpm,load,at){
    if(!valveGains)return;
    const c=bank.valveMix.control;
    if(valveMode==='open')valveOpen=true;
    else if(valveMode==='closed')valveOpen=false;
    else if(valveOpen){
      if(load<=c.closeThrottle||rpm<c.fullThrottleRpm-300||(rpm<c.closeRpm&&load<c.fullThrottle-.1))valveOpen=false;
    }else if((rpm>=c.openRpm&&load>=c.openThrottle)||(rpm>=c.fullThrottleRpm&&load>=c.fullThrottle))valveOpen=true;
    const dt=Math.max(0,at-valveTime);valveTime=at;
    const timeConstant=valveTarget>valvePosition?c.openSeconds:c.closeSeconds;
    valvePosition=lerp(valvePosition,valveTarget,1-Math.exp(-dt/timeConstant));
    const target=valveOpen?1:0;
    if(target!==valveTarget){
      valveTarget=target;
      const tau=valveOpen?c.openSeconds:c.closeSeconds;
      for(let i=0;i<valveGains.length;i++)valveGains[i].gain.setTargetAtTime(i<2?1-target:target,at,tau);
    }
  }
  const start=bank.phaseAligned ? ctx.currentTime+.01 : 0;
  const voices=bank.clips.map(c=>{
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=c.buffer;source.loop=true;gain.gain.value=0;
    if(bank.phaseAligned)source.playbackRate.value=rpms[0]/c.measured;
    source.connect(gain);
    let splitter=null;
    if(groups){
      gain.channelCountMode='max';gain.channelInterpretation='discrete';
      splitter=ctx.createChannelSplitter(c.buffer.numberOfChannels);
      gain.connect(splitter);
      if(valveGains){
        for(const channel of [0,1,4])splitter.connect(groups[channel],channel);
        for(const [channel,index] of [[2,0],[3,1],[5,2],[6,3]])splitter.connect(valveGains[index],channel);
      }else for(let channel=0;channel<groups.length;channel++)splitter.connect(groups[channel],channel);
    }else gain.connect(dest);
    source.start(start);
    return {...c,source,gain,splitter};
  });
  return {hasMix:!!groups,hasValve:!!valveGains,getValvePosition:()=>valvePosition,
    turboPoint(rpm,load){
      if(!bank.clips.some(c=>c.turboState))return null;
      const nearestRpm=rpms.reduce((a,b)=>Math.abs(b-rpm)<Math.abs(a-rpm)?b:a);
      const nearestLoad=loads.reduce((a,b)=>Math.abs(b-load)<Math.abs(a-load)?b:a);
      return bank.clips.find(c=>c.rpm===nearestRpm&&c.load===nearestLoad);
    },
    setMix(values,highShelfDb){
      if(groups)for(let i=0;i<groups.length;i++)groups[i].gain.setTargetAtTime(values[i],ctx.currentTime,.018);
      if(brightness)brightness.gain.setTargetAtTime(highShelfDb,ctx.currentTime,.025);
    },
    update(rpm,load){
      const [i,u]=interval(rpms,rpm),[j,v]=interval(loads,load),at=ctx.currentTime;
      updateValve(rpm,load,at);
      for(const c of voices){
        const xr=c.rpm===rpms[i]?1-u:c.rpm===rpms[i+1]?u:0;
        const xl=c.load===loads[j]?1-v:c.load===loads[j+1]?v:0;
        const idleCorrection=load<loads[0]?lerp(.65,1,load/loads[0]):1;
        const weight=bank.phaseAligned?xr*xl:Math.sqrt(xr*xl);
        c.gain.gain.setTargetAtTime(weight*idleCorrection,at,.025);
        c.source.playbackRate.setTargetAtTime(rpm/Math.max(1,c.measured),at,.016);
      }
    },
    stop(){
      for(const c of voices){try{c.source.stop()}catch{}c.source.disconnect();c.gain.disconnect();c.splitter?.disconnect()}
      if(groups)for(const gain of groups)gain.disconnect();
      if(valveGains)for(const gain of valveGains)gain.disconnect();
      brightness?.disconnect();
    }};
}
function retireCurrent(){
  const previous=active;active=null;reflectMix();
  if(previous){previous.bus.gain.setTargetAtTime(0,ctx.currentTime,.025);setTimeout(()=>{previous.voice.stop();previous.bus.disconnect()},180)}
}
async function switchVoice(){
  if(!ctx||ctx.state!=='running')return;
  const token=++request,id=selected,v=variant(),c=car;
  if(!ready.get(id)){retireCurrent();setState(reason(c,id)+' · '+catalog.find(s=>s.id===id).name);return}
  setState('载入 '+catalog.find(s=>s.id===id).name);
  let bus;
  try{
    bus=ctx.createGain();bus.gain.value=0;bus.connect(master);
    let voice;
    if(id==='lab'){
      if(!labCache.has(c.id))labCache.set(c.id,safeFetch(stockPath(c,id)).then(r=>r.json()));
      const data=await labCache.get(c.id);
      if(token!==request){bus.disconnect();return}
      window.ENGINE_LAB_AUDIO=data.variants[v];
      window.ENGINE_SOUND={[c.id]:data.sound};
      window.CAR_SPECS={[c.id]:data.spec};
      voice=createEngineLabVoice(ctx,bus,c.id);
    }else{
      const bank=await loadBank(id,v,c);
      if(token!==request){bus.disconnect();return}
      voice=bankVoice(bank,bus);
      if((v==='shared'||v==='previous')&&applyStructurePreset&&bank.tuning?.values){
        mixValues={...bank.tuning.values};mixMode='adjusted';mixBright=0;mixSolo=null;applyStructurePreset=false;
      }
    }
    if(token!==request){voice.stop();bus.disconnect();return}
    retireCurrent();active={voice,bus,id,v,car:c.id};
    if(id==='revforge'&&voice.hasMix)voice.setMix(mixGainValues(),mixBrightness());
    voice.update(rpm,throttle);bus.gain.setTargetAtTime(1,ctx.currentTime,.035);
    reflectMix();
    setState('播放中 · '+catalog.find(s=>s.id===id).name+(id==='revforge'?' · '+(v==='stock'?'旧版模型':names[v]):''),true);
    
  }catch(e){if(bus)bus.disconnect();if(token===request){retireCurrent();setState('载入失败 · '+e.message)}}
}
$('power').onclick=async()=>{
  if(ctx?.state==='running'){
    ++request;
    if(active){active.voice.stop();active.bus.disconnect();active=null}
    await ctx.suspend();reflectMix();$('power').textContent='启动音频';$('power').classList.remove('running');setState('音频已停止');
  }else await init().catch(e=>setState(e.message));
};
$('volume').oninput=()=>{let v=+$('volume').value;$('volval').textContent=v+'%';if(master)master.gain.setTargetAtTime(v/100*.65,ctx.currentTime,.025)};
$('holdrpm').oninput=()=>{$('holdval').textContent=$('holdrpm').value+' RPM'};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;sweepStart=performance.now();refresh()};
for(const [id,v] of [['structure-before','previous'],['structure-after','shared']])$(id).onclick=()=>{
  structureVersion=v;applyStructurePreset=true;
  if(referenceCars.has(car.id))referenceModels.set(car.id,'shared');
  intake=exhaust=false;refresh();refreshAvailability().then(switchVoice);
};
const previousTuningVariant=()=>car.id==='f458italia'?'valved':'reference_ir';
let tuningRequest=0;
async function selectVehicleTuning(tuned){
  const token=++tuningRequest,c=car;
  const v=tuned?'tuned':previousTuningVariant();
  const path=tuned?stockPath(c,'revforge',v):'generated/revforge-reference-fit.json';
  const response=await safeFetch(path);
  if(!response.ok)throw Error('车型参数不可用');
  const data=await response.json();
  if(token!==tuningRequest||car.id!==c.id||selected!=='revforge')return;
  const values=tuned?data.tuning.values:data.values;
  referenceModels.set(c.id,v);
  mixValues={...values};mixBright=0;mixMode='adjusted';mixSolo=null;
  applyMix();refresh();await refreshAvailability();switchVoice();
}
$('tuning-before').onclick=()=>selectVehicleTuning(false).catch(e=>setState(e.message));
$('tuning-after').onclick=()=>selectVehicleTuning(true).catch(e=>setState(e.message));
const referenceFitButton=$('reference-fit');
referenceFitButton.disabled=true;
safeFetch('generated/revforge-reference-fit.json').then(async response=>{
  if(!response.ok)throw Error('参考混音不可用');
  const fit=await response.json();
  if(!mixKeys.every(key=>Number.isFinite(fit.values?.[key])))throw Error('参考混音格式错误');
  referenceFitButton.disabled=false;
  referenceFitButton.title=`三款车、${fit.conditions} 个工况共同拟合`;
  referenceFitButton.onclick=()=>{
    referenceModels.set(car.id,'reference_ir');
    for(const key of mixKeys)mixValues[key]=clamp(fit.values[key],0,200);
    mixBright=0;mixMode='adjusted';mixSolo=null;applyMix();
    refresh();refreshAvailability().then(switchVoice);
  };
}).catch(()=>{referenceFitButton.title='参考混音暂不可用'});
for(const b of document.querySelectorAll('[data-valve-mode]'))b.onclick=()=>{valveMode=b.dataset.valveMode;refresh()};
for(const b of document.querySelectorAll('[data-ref-variant]'))b.onclick=()=>{
  ++tuningRequest;referenceModels.set(car.id,b.dataset.refVariant);
  applyMix();refresh();refreshAvailability().then(switchVoice);
};
for(const b of document.querySelectorAll('[data-intake]'))b.onclick=()=>{intake=b.dataset.intake==='true';refreshAvailability().then(switchVoice)};
for(const b of document.querySelectorAll('[data-exhaust]'))b.onclick=()=>{exhaust=b.dataset.exhaust==='true';refreshAvailability().then(switchVoice)};
$('reset').onclick=()=>{intake=exhaust=false;refreshAvailability().then(switchVoice)};
const pedal=$('pedal');
function pedalOn(){held=true;pedal.classList.add('pressed')}
function pedalOff(){held=false;pedal.classList.remove('pressed')}
pedal.onpointerdown=e=>{pedal.setPointerCapture(e.pointerId);pedalOn()};pedal.onpointerup=pedal.onpointercancel=pedalOff;
window.addEventListener('keydown',e=>{if(e.code==='KeyW'||e.code==='Space'||(e.code==='ArrowUp'&&document.activeElement?.tagName!=='INPUT')){e.preventDefault();pedalOn()}});
window.addEventListener('keyup',e=>{if(['Space','KeyW','ArrowUp'].includes(e.code))pedalOff()});window.addEventListener('blur',pedalOff);
const canvas=$('wave'),g=canvas.getContext('2d');let wave=new Float32Array(2048);
function frame(now){
  const dt=Math.min(.06,(now-last)/1000);last=now;
  let requestLoad=held?1:+$('throttle').value/100;
  if(mode==='sweep'){
    const t=((now-sweepStart)/1000)%12;
    rpm=t<1?car.idle:t<8?lerp(car.idle,car.redline,(t-1)/7):lerp(car.redline,car.idle,(t-8)/4);
    requestLoad=t<1?0:t<8?1:0;
  }else if(mode==='hold'){
    rpm=lerp(rpm,+$('holdrpm').value,1-Math.exp(-dt*8));
  }else{
    const target=car.idle+(car.maxRpm-car.idle)*Math.pow(requestLoad,.75);
    rpm=lerp(rpm,target,1-Math.exp(-dt*(target>rpm?1.55:1.8)));
  }
  throttle=lerp(throttle,requestLoad,1-Math.exp(-dt*18));
  $('rpm').textContent=Math.round(rpm).toLocaleString('en-US');
  $('pedalvalue').textContent=Math.round(throttle*100)+'%';
  let vtec=car.id==='ek9'&&rpm>=6200&&throttle>=.45;
  $('vtec').textContent=car.id==='ek9'?(vtec?'VTEC ACTIVE':'LOW CAM'):car.architecture;$('vtec').classList.toggle('on',vtec);
  for(let i=0;i<45;i++)tach.children[i].classList.toggle('lit',i<rpm/(Math.ceil(car.maxRpm/1000)*1000)*45);
  if(active&&ctx?.state==='running')active.voice.update(rpm,throttle,0,0,1,0);
  if(!$('turbo-state').hidden){
    const point=active?.voice.turboPoint?.(rpm,throttle);
    if(point?.turboState){
      const t=point.turboState;
      const detail=structure.engines[car.engineKey].evidence.detailedCalibration.turbo;
      const compound=['M57D30TU2-TOP','OM651'].includes(car.engineKey);
      $('turbo-stage').textContent=compound?(['高压级主导','两级共同增压','低压级主导 / 高压旁通'][t.stage]??'—'):t.secondaryRpm>0?'双轴增压':'单轴增压';
      const shafts=(compound?'HP ':'')+Math.round(t.primaryRpm/1000)+'k'+(t.secondaryRpm>0?' / '+(compound?'LP ':'')+Math.round(t.secondaryRpm/1000)+'k':'')+' RPM';
      const pressure=variant()==='shared'?' · 表压 '+(t.boostShare*detail.boostBar).toFixed(2)+' bar':' · 增压比例 '+Math.round(t.boostShare*100)+'%';
      $('turbo-shafts').textContent=point.rpm+' RPM · '+Math.round(point.load*100)+'% 负荷 · '+shafts+pressure;
    }else{$('turbo-stage').textContent='待机';$('turbo-shafts').textContent='启动音频后显示最近的模拟工况；部分旧声源无涡轮数值记录'}
  }
  if(!$('valve-controls').hidden){
    const current=active?.voice.hasValve&&ctx?.state==='running'?active.voice.getValvePosition():null;
    const percent=current===null?0:Math.round(current*100);
    $('valve-position').textContent=current===null?'待机':percent+'%';
    $('valve-meter').value=percent;
  }
  g.clearRect(0,0,canvas.width,canvas.height);g.strokeStyle='#293337';g.beginPath();g.moveTo(0,40);g.lineTo(canvas.width,40);g.stroke();
  if(analyser&&ctx.state==='running'){
    analyser.getFloatTimeDomainData(wave);
    let power=0;for(const sample of wave)power+=sample*sample;
    $('db').textContent=(20*Math.log10(Math.max(1e-8,Math.sqrt(power/wave.length)))).toFixed(1)+' dBFS';
    g.strokeStyle='#e88c76';g.lineWidth=1.5;g.beginPath();
    for(let i=0;i<wave.length;i++){const x=i/(wave.length-1)*canvas.width,y=40-clamp(wave[i]*100,-40,40);i?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();
  }else $('db').textContent='−∞ dBFS';
  requestAnimationFrame(frame);
}
updateCarDisplay();refreshAvailability();updateCoverage();setInterval(refreshAvailability,4000);setInterval(updateCoverage,45000);requestAnimationFrame(frame);
