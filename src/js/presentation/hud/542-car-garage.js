
// 详情页调校行的量纲渲染（按车型取基准：悬挂/阻尼是倍率，显示为每角实际值；胎宽显示 mm）
const GARAGE_TUNE_FMT={
  bias:v=>Math.round(v*100)+'%',
  psi:v=>v.toFixed(1)+' psi',
  susp:(v,t)=>(SPEC_BASE[t].suspK*v/1000).toFixed(1)+' N/mm',
  damp:(v,t)=>Math.round(SPEC_BASE[t].suspD*v)+' N·s/m',
  down:v=>Math.round(v*100)+'%',
  drive:v=>(v>=0?'+':'')+Math.round(v*100)+'%',
  toeF:v=>(v>0?'+':'')+v.toFixed(1)+'°',
  toeR:v=>(v>0?'+':'')+v.toFixed(1)+'°',
  camF:v=>v.toFixed(1)+'°',
  camR:v=>v.toFixed(1)+'°',
  ride:v=>v===0?t('garage.stock'):t('garage.rideDropFmt',{v}),
  suspF:v=>'×'+v.toFixed(2),
  suspR:v=>'×'+v.toFixed(2),
  dampF:v=>'×'+v.toFixed(2),
  dampR:v=>'×'+v.toFixed(2),
  arbF:v=>'×'+v.toFixed(2),
  arbR:v=>'×'+v.toFixed(2),
};
// 车库详情的调校行（h 开头 = 小节标题；fine = 解锁门槛 s 档：1 需短弹簧、2 需绞牙，见 545 FINE_GATED）
const GARAGE_TUNE_ROWS=[
  {k:'psi',label:'garage.detail.psi'},
  {k:'down',label:'garage.down'},
  {k:'bias',label:'garage.bias'},
  {h:'garage.group.align'},
  {k:'toeF',label:'garage.toeF'},
  {k:'toeR',label:'garage.toeR'},
  {k:'camF',label:'garage.camF'},
  {k:'camR',label:'garage.camR'},
  {h:'garage.group.suspFine'},
  {k:'ride',label:'garage.ride',fine:1},
  {k:'suspF',label:'garage.suspF',fine:2},
  {k:'suspR',label:'garage.suspR',fine:2},
  {k:'dampF',label:'garage.dampF',fine:2},
  {k:'dampR',label:'garage.dampR',fine:2},
  {k:'arbF',label:'garage.arbF',fine:2},
  {k:'arbR',label:'garage.arbR',fine:2},
  {k:'susp',label:'garage.detail.susp'},
  {k:'damp',label:'garage.detail.damp'},
];
let garageListScroll=0;
// 飞机不进 CAR_CATALOG（对手/网战/切车循环不能混入飞机，spec 结构也不同）——只在 NZ 漫游的
// V 车库里、靠近 NZPP 停机坪时追加一张专用卡（判定口径同 477 planeSpawn，半径放宽到 100 m）。
// 起飞直接走 477 的 planeToggle：汽车已在判定圈内，spawn 自动落到停机坪。
function planePickable(){
  return !!driveGarage&&(flying||(typeof NZPP!=='undefined'&&game.track?.nation==='nz'&&
    Math.hypot(game.car.position.x-NZPP.x-NZPP.stand.x,game.car.position.z-NZPP.z-NZPP.stand.z)<100));
}
function planeCardHTML(){
  if(!planePickable())return '';
  const on=flying;
  return `<div class="car-card${on?' on':''}" data-plane="sk172">
    <strong>${t('flight.card.tag')}</strong>
    <span>${t('cars.make.cessna')} · ${t('flight.card.class')} · ${t('flight.card.spec')}</span>
    <em>${t('flight.card.stats')}</em>
    <div class="car-actions"><button data-plane="sk172" aria-pressed="${on}" aria-label="${t('flight.card.board')} · ${t('flight.card.tag')}">${on?t('flight.card.onboard'):t('flight.card.board')}</button></div>
  </div>`;
}
function renderGarageCars(){
  const box=$('car-choices'),view=carMatches(),scrollBox=box.closest('.car-scroll');
  // 列表可见时的原地重渲（切语言）不丢滚动位置；隐藏态 scrollTop 恒为 0，恢复交给 hideCarDetail/openHomeGarage
  const keep=carDetailType?0:scrollBox.scrollTop;
  garageCarControls??=RallyRuntime.installCarFilters($('quick-car'),carCriteria,changeCarFilter);
  garageCarControls(view);
  garageSnapshots();
  box.innerHTML=renderCarSections(view,({id,drive,ps,mass,body,engine,group,make})=>{
    const sp=CAR_SPECS[id],tag=tOr('car.'+id+'.tag',sp.tag);
    const seconds=benchmarkAcceleration(sp,'tarmac').zeroTo100;
    const g=setupOf(id),sig=upgradeSig(id);
    const tune=t('garage.cardTune',{tyre:tyreCompName(id),psi:g.psi.toFixed(1),susp:Math.round(g.susp*100)})+(sig?t('garage.cardUpgrade',{sig}):'');
    return `<div class="car-card" data-car="${id}">
      <div class="car-photo"><img data-car-img="${id}" alt=""><small>${t('menu.carfilter.'+group)}</small></div>
      <strong>${tag}</strong>
      <span>${t('cars.make.'+make)} · ${t('cars.body.'+body)} · ${t('cars.engine.'+engine)} · ${t(DRIVE_LABELS[drive][0])}</span>
      ${sp.bicycle?`<em>${sp.peakWatts} W · ≈${sp.bike.kerb} kg</em><em>${t('mtb.drive')}</em><em>${t('mtb.travel')} · ${sp.travel*1000} / ${sp.rearTravel*1000} mm · ${bikeSizeLabel(sp)}</em>`:`<em>${ps} PS · ${mass} kg · ${Math.round(ps*1000/mass)} PS/t</em>
      <em>0–100 km/h · ${seconds==null?'—':seconds.toFixed(2)+' s'}</em>
      <em data-tune="${id}">${tune}</em>`}
      <div class="car-actions"><button data-car="${id}" aria-pressed="false" aria-label="${t('garage.selectCar')} · ${tag}">${t('garage.selectCar')}</button><button data-garage="${id}" aria-label="${t('garage.customizeAria',{tag})}">${t('garage.customize')}</button></div>
    </div>`;
  },true)+planeCardHTML();
  for(const img of box.querySelectorAll('[data-car-img]')){
    const photo=GARAGE_IMAGES[img.dataset.carImg];
    if(photo)img.src=photo;
  }
  if(keep)scrollBox.scrollTop=keep;
  syncChoice('car',settings.car);
}
// —— 详情视图：点「自定义」进来，参数即时反映当前调校（applySetup 已写回 spec），调校就地编辑 ——
let carDetailType=null,detailFromVersions=false;
let carPaintPart='paint'; // 外观子菜单当前页签：跨车保持（连看几台车的车顶色不必每次点回车顶）
function mountainBikeStats(sp,row){
  return [
    row(t('cars.make'),t('cars.make.'+CAR_CATALOG[sp.id].make)),
    row(t('mtb.frame'),sp.bike.frameSize),
    row(t('mtb.geometry'),sp.bike.reachMm+' / '+sp.bike.stackMm+' mm'),
    row(t('carSpec.rider'),'≈'+sp.bike.kerb+' + 75 kg'),
    row(t('carSpec.wheelbase'),Math.round(sp.wheelbase*1000)+' mm'),
    row(t('mtb.travel'),Math.round(sp.travel*1000)+' / '+Math.round(sp.rearTravel*1000)+' mm'),
    row(t('carSpec.gearbox'),t('mtb.drive')),
    row(t('mtb.power'),sp.peakWatts+' W'),
    row(t('mtb.cadence'),sp.shiftDn+'–'+sp.shiftUp+' rpm'),
    row(t('wheel.stockTyres'),factoryWheel(sp,0).size)
  ].join('');
}
function steeringSourceRows(sp,row){
  const record=sp.steeringRecord;
  if(!record)return '';
  const zh=getLang()==='zh';
  const fields=[['ratio','转向比','Steering ratio',' :1'],['edgeRatio','外侧转向比','Off-centre ratio',' :1'],['turns','方向盘圈数','Lock-to-lock turns',''],['diameterM','转弯直径','Turning diameter',' m'],['casterDeg','主销后倾角','Caster','°'],['mechanicalTrailMm','机械拖距','Mechanical trail',' mm'],['pneumaticTrailMm','气动拖距','Pneumatic trail',' mm'],['toeFrontDeg','前束（前轴总计）','Front total toe','°'],['toeRearDeg','前束（后轴总计）','Rear total toe','°'],['camberFrontDeg','前轮外倾角','Front camber','°'],['camberRearDeg','后轮外倾角','Rear camber','°'],['assist','助力类型','Power assistance',''],['yawKgM2','横摆惯量','Yaw inertia',' kg·m²'],['frontNPerRad','前轴侧偏刚度','Front cornering stiffness',' N/rad'],['rearNPerRad','后轴侧偏刚度','Rear cornering stiffness',' N/rad'],['shaftDampingNms','转向轴阻尼','Steering shaft damping',' N·m·s/rad'],['lockDeg','等效最大转角','Equivalent lock','°']];
  fields.push(['innerDeg','内轮极限角','Inner wheel lock','°'],['outerDeg','外轮极限角','Outer wheel lock','°']);
  fields.push(['variable','可变转向比','Variable ratio','']);
  const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const sourceRows=fields.map(([key,cn,en,unit])=>{
    const source=record.sources.findLast(s=>Object.hasOwn(s,key));
    const value=source?source[key]:record.estimated[key];
    if(value==null)return row(escape(zh?cn:en),zh?'未收集':'Not collected');
    const grade=record.evidence?.[key];
    const label=grade==='related'?(zh?'近似车型或其他市场参考，可信程度中等':'Related model or market, medium confidence'):grade==='exact'?(zh?'对应车型资料，可信程度较高':'Matching model, higher confidence'):(zh?'来源及车型匹配待核':'Source and fitment unverified');
    const note=zh&&record.estimateNotes?.[key]?' · '+escape(record.estimateNotes[key]):'';
    const provenance=source?`<a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${escape(source.scope)}</a> · ${label}`:(zh?'出厂估算，可信程度较低':'Factory estimate, low confidence')+note;
    const shown=typeof value==='boolean'?(zh?(value?'是':'否'):(value?'Yes':'No')):typeof value==='number'?Number(value.toFixed(2)):value;
    return row(escape(zh?cn:en),escape(shown)+unit+'<br><small>'+provenance+'</small>');
  }).join('');
  const controlLabel=zh?'游戏调校参数，非实车测量':'Game tuning value, not a vehicle measurement';
  return sourceRows+[['driverRate','主动转向速率','Driver steering rate',' /s'],['peakSlipRatio','目标侧偏比例','Target slip ratio','']].map(([key,cn,en,unit])=>row(escape(zh?cn:en),escape(record.control[key])+unit+'<br><small>'+controlLabel+'</small>')).join('');
}
function carDetailParamsHTML(tt){
  const sp=CAR_SPECS[tt],pk=specPeaks(sp),win=tyreWindow(setupOf(tt).psi,tt);
  const rim=game.simulation.rimDesigns[game.simulation.wheelFace(sp,0)];
  const acc=benchmarkAcceleration(sp,'tarmac'),accG=benchmarkAcceleration(sp,'gravel');
  const row=(l,v)=>`<div><dt>${l}</dt><dd>${v}</dd></div>`;
  if(sp.bicycle)return mountainBikeStats(sp,row);
  const rotary=rotaryLabel(sp);
  return [
    row(t('cars.make'),t('cars.make.'+CAR_CATALOG[tt].make)),
    row(t('garage.spec.driveMassWd'),t(DRIVE_LABELS[sp.drive][0])+' · '+sp.mass+' kg · '+Math.round((sp.wdF||.5)*100)+':'+(100-Math.round((sp.wdF||.5)*100))),
    ...(rotary?[
      row(t('carSpec.engineName'),rotary),
      row(t('carSpec.gearbox'),gearboxLabel(sp,sp.final))
    ]:[]),
    row(t('garage.spec.powerTorque'),pk.ps+' PS @ '+pk.pR+' rpm · '+pk.tQ+' N·m'),
    row(t('garage.spec.z100Both'),(acc.zeroTo100==null?'—':acc.zeroTo100.toFixed(2)+' s')+' / '+(accG.zeroTo100==null?'—':accG.zeroTo100.toFixed(2)+' s')),
    row(t(sp.speedLimiter===false?'carSpec.estTopSpeed':'carSpec.speedLimit'),Math.round(sp.topSpeed*3.6)+' km/h'),
    ...(sp.bike?[
      row(t('carSpec.rider'),sp.bike.kerb+' + 75 kg'),
      row(t('carSpec.seatHeight'),Math.round(sp.bike.seat*1000)+' mm'),
      row(t('carSpec.envelope'),[sp.bike.length,sp.bike.width,sp.bike.height].map(m=>Math.round(m*1000)).join(' × ')+' mm')
    ]:[row(t('carSpec.diff'),diffLabel(sp))]),
    row(t('garage.spec.brake'),t('garage.spec.brakeVal',{g:(sp.brakeForce/sp.mass/9.81).toFixed(2),bias:Math.round((sp.brakeBias||.62)*100)})),
    row(t('garage.spec.suspCur'),t('garage.spec.suspCurVal',{k:(sp.suspK/1000).toFixed(1),travel:suspensionTravelMm(sp)})),
    row(t('garage.spec.dampCur'),Math.round(sp.suspD)+' N·s/m'),
    sp.bike?'':row(t('garage.spec.arb'),'×'+(sp.arbF??1).toFixed(2)+' / ×'+(sp.arbR??1).toFixed(2)),
    row(t('garage.spec.rideDrop'),(sp.rideDrop||0)>0?t('garage.spec.rideDropVal',{mm:Math.round(sp.rideDrop*1000)}):t('garage.stock')),
    sp.bike?'':row(t('garage.spec.align'),t('garage.spec.alignVal',{toeF:(sp.toeF||0).toFixed(2),toeR:(sp.toeR||0).toFixed(2),camF:(sp.camF||0).toFixed(2),camR:(sp.camR||0).toFixed(2)})),
    sp.bike?'':row(t('garage.spec.caster'),(sp.casterF||0).toFixed(2)+'°'),
    ...(sp.dimensions?[
      row(t('carSpec.variant'),sp.dimensions.model),
      row(t('carSpec.chassis'),sp.dimensions.chassis),
      row(t('carSpec.envelope'),[sp.dimensions.length,sp.dimensions.width,sp.dimensions.height].join(' × ')+' mm'),
      row(t('carSpec.overhangs'),sp.dimensions.front+' / '+sp.dimensions.rear+' mm')
    ]:[]),
    ...(sp.rig?[
      row(t('carSpec.trailer'),t('carSpec.'+sp.rig.kind)),
      row(t('carSpec.combination'),(sp.wheelbase/2+sp.dimensions.front/1000-sp.rig.hitch+sp.rig.length-sp.rig.front).toFixed(2)+' m')
    ]:[]),
    row(t('carSpec.wheelbase'),Math.round(sp.wheelbase*1000)+' mm'),
    sp.bike?'':row(t('carSpec.track'),sp.axleTracks.map(m=>Math.round(m*1000)).join(' / ')+' mm'),
    rim.pcd?row(t('wheel.boltPattern'),rim.lugs+' × '+Math.round(rim.pcd*10000)/10+' mm'):'',
    row(t('wheel.stockTyres'),[0,1].map(i=>factoryWheel(sp,i).size).join(' · ')),
    row(t('carSpec.tyreWidth'),tyreWidthMm(tt,'F')+' / '+tyreWidthMm(tt,'R')+' mm'),
    row(t('garage.spec.tyreWindowCur'),(win.C-win.W/2).toFixed(0)+' – '+(win.C+win.W/2).toFixed(0)+' ℃'),
    sp.bike?'':steeringSourceRows(sp,row),
  ].join('');
}
// 外观子菜单：车漆显示逐车原厂目录；其他部位保留原厂块 + 通用预设 + 自定义。
function renderPaintPalette(tt){
  paintSwatches(tt,document.querySelector('#car-detail .paint-swatches:not(.wheel-paint)'),carPaintPart);
}
const fabricColors={'#272a30':'paint.canvas.black','#bd9061':'paint.canvas.tan'};
function isFabricColor(tt,p){
  return p==='roof'&&(!!CAR_SHAPES[tt].fabricTop||CAR_SHAPES[tt].ndTop==='canvas');
}
function factoryPaintLabel(option){
  const name=option.name[getLang()==='zh'?'zh':'en'];
  const label=option.code?name+' · '+option.code:name;
  return option.press?t('paint.press')+' · '+label:label;
}
function paintSwatches(tt,box,p){
  if(!box||!tt)return;
  box.dataset.dpart=p;
  const generic=PAINT_SWATCHES.map((c,i)=>{const nm=t(PAINT_SWATCH_NAMES[i]);return `<button class="paint-sw" data-dpaint="${c}" data-dcar="${tt}" style="background:${c}" title="${nm}" aria-label="${nm}"></button>`}).join('');
  const custom=`<label class="paint-custom">${t('paint.custom')}<input type="color" data-dpick="${p}" data-dcar="${tt}" value="${carColorOf(tt,p)}"></label><span class="paint-current" data-paint-current></span>`;
  if(isFabricColor(tt,p)){
    const factory=carFactoryColor(tt,p);
    box.innerHTML=Object.entries(fabricColors).map(([hex,key])=>{
      const label=(hex===factory?t('paint.factory')+' · ':'')+t(key);
      return `<button class="paint-sw" data-dpaint="${hex===factory?'factory':hex}" data-dcar="${tt}" style="background:${hex}" title="${label}" aria-label="${label}"></button>`;
    }).join('')+custom;
    return;
  }
  if(p==='roof'&&CAR_SHAPES[tt].roofPaints){
    const swatch=(key,hex,label)=>`<button class="paint-sw" data-dpaint="${key}" data-dcar="${tt}" style="background:${hex}" title="${label}" aria-label="${label}"></button>`;
    const factory=CAR_SHAPES[tt].roofPaints.map(({hex,name})=>{
      const stock=hex===carFactoryColor(tt,'roof');
      const label=(stock?t('paint.factory')+' · ':'')+name[getLang()==='zh'?'zh':'en'];
      return swatch(stock?'factory':hex,hex,label);
    }).join('');
    const body=swatch('body',carColorOf(tt,'paint'),t('paint.matchBody'));
    box.innerHTML=`<span class="paint-group-title">${t('paint.factorySet')}</span>${factory}${body}<span class="paint-group-title">${t('paint.more')}</span>${generic}${custom}`;
    return;
  }
  if(p!=='paint'){
    const link=topMatchesBody(tt,p);
    const fac=t(link?'paint.matchBody':'paint.factory');
    const color=link?carColorOf(tt,'paint'):carFactoryColor(tt,p);
    box.innerHTML=`<button class="paint-sw" data-dpaint="factory" data-dcar="${tt}" style="background:${color}" title="${fac}" aria-label="${fac}"></button>${generic}${custom}`;
    return;
  }
  const options=CAR_SPECS[tt].paintOptions||[];
  const factory=options.map(option=>{
    const label=factoryPaintLabel(option);
    if(option.accent){
      const fill=`linear-gradient(130deg,${option.hex} 48%,#fff 48% 52%,${option.accent} 52%)`;
      return `<button class="paint-sw livery${option.press?' press':''}" data-dpaint="${option.press?'factory':option.hex}" data-dcar="${tt}" title="${label}" aria-label="${label}"><span style="background:${fill}"></span>${option.name[getLang()==='zh'?'zh':'en']}</button>`;
    }
    return `<button class="paint-sw${option.press?' press':''}" data-dpaint="${option.press?'factory':option.hex}" data-dcar="${tt}" style="background:${option.hex}" title="${label}" aria-label="${label}"></button>`;
  }).join('');
  box.innerHTML=`<span class="paint-group-title">${t('paint.factorySet')}</span>${factory}<span class="paint-group-title">${t('paint.more')}</span>${generic}${custom}`;
}
function paintColorName(tt,p){
  const hex=carColorOf(tt,p).toLowerCase();
  if(topMatchesBody(tt,p)&&!settings.carColor[tt]?.[p])return t('paint.matchBody');
  if(p==='roof'&&CAR_SHAPES[tt].roofPaints){
    if(settings.carColor[tt]?.roof==='body')return t('paint.matchBody');
    const option=CAR_SHAPES[tt].roofPaints.find(o=>o.hex===hex);
    if(option)return option.name[getLang()==='zh'?'zh':'en'];
  }
  if(isFabricColor(tt,p))return t(fabricColors[hex]??'paint.custom');
  if(p==='paint'){
    const option=(CAR_SPECS[tt].paintOptions||[]).find(o=>o.hex.toLowerCase()===hex);
    if(option)return factoryPaintLabel(option);
  }
  const i=PAINT_SWATCHES.indexOf(hex);
  if(i>=0)return t(PAINT_SWATCH_NAMES[i]);
  return settings.carColor[tt]?.[p]?t('paint.custom'):t('paint.factory');
}
// 原厂发布色与同名手写值都按该色块选中；当前车全部原厂色都参与自定义色判定。
function syncPaintSwatches(t){
  document.querySelectorAll('#car-detail .paint-swatches').forEach(box=>{
    const p=box.dataset.dpart,c=settings.carColor[t],ov=c&&c[p],known=isFabricColor(t,p)?Object.keys(fabricColors):[...PAINT_SWATCHES];
    if(p==='paint')for(const option of CAR_SPECS[t].paintOptions||[])known.push(option.hex);
    if(p==='roof'&&CAR_SHAPES[t].roofPaints)known.push('body',...CAR_SHAPES[t].roofPaints.map(o=>o.hex));
    box.querySelectorAll('.paint-sw').forEach(b=>{
      const factory=b.dataset.dpaint==='factory',v=factory?carFactoryColor(t,p):b.dataset.dpaint.toLowerCase();
      // 单独选了同色也要记为独立颜色。点回首格才重新跟随车身。
      if(v==='body')b.style.background=carColorOf(t,'paint');
      if(factory&&topMatchesBody(t,p)){
        b.style.background=carColorOf(t,'paint');
        b.classList.toggle('on',!ov);
      }else b.classList.toggle('on',factory?(!ov||v===ov.toLowerCase()):!!ov&&v===ov.toLowerCase());
      b.setAttribute('aria-pressed',String(b.classList.contains('on')));
    });
    const custom=box.querySelector('input[data-dpick]');
    if(custom)custom.value=carColorOf(t,p);
    const lab=custom&&custom.closest('.paint-custom');
    if(lab)lab.classList.toggle('on',!!ov&&!known.includes(ov.toLowerCase()));
    const current=box.querySelector('[data-paint-current]');
    if(current)current.textContent=paintColorName(t,p);
  });
  const reset=document.querySelector('[data-wheel-reset]');
  if(reset)reset.disabled=CAR_SPECS[t].wheelFit.stock&&!setupOf(t).rimStyle&&!settings.carColor[t]?.rim;
  document.querySelectorAll('#car-paint-tabs [data-dpart-tab]').forEach(b=>b.classList.toggle('on',b.dataset.dpartTab===carPaintPart));
}
// 改装行标签：类别（当前件名 · 效果）
const UPG_CAT_IDS={p:'power',w:'weight',b:'brakes',l:'lsd',s:'susp'};
function upgCatLabel(cat){return tOr('upgrade.'+UPG_CAT_IDS[cat.key]+'.label',cat.label)}
// 重型商用车（heavySusp）的避震件走商用目录：不装街车短簧/绞牙，车身高度不变。
function upgTierName(cat,v,tt){return cat.key==='s'&&CAR_SPECS[tt]?.heavySusp
  ?tOr('upgrade.suspHeavy.t'+v+'.name',cat.heavyTiers[v].name)
  :tOr('upgrade.'+UPG_CAT_IDS[cat.key]+'.t'+v+'.name',cat.tiers[v].name)}
function upgTierDesc(cat,v,tt){return cat.key==='s'&&CAR_SPECS[tt]?.heavySusp
  ?tOr('upgrade.suspHeavy.t'+v+'.desc',cat.heavyTiers[v].desc)
  :tOr('upgrade.'+UPG_CAT_IDS[cat.key]+'.t'+v+'.desc',cat.tiers[v].desc)}
function upgRowLabel(cat,v,tt){
  const tiers=cat.key==='s'&&CAR_SPECS[tt]?.heavySusp&&cat.heavyTiers?cat.heavyTiers:cat.tiers;
  const tier=v?tiers[v]:null;
  return tier?t('garage.upgEquipped',{cat:upgCatLabel(cat),name:upgTierName(cat,v,tt),desc:upgTierDesc(cat,v,tt)}):t('garage.upgStock',{cat:upgCatLabel(cat)});
}
// 细调行的解锁态同步：锁定的行置灰、output 显示解锁所需件名；解锁后恢复量纲读数
// （renderCarDetail 与 upgradeDeltaD 改避震档后都要调——步进路径不整页重渲，靠这里刷）
function syncFineLock(tt){
  document.querySelectorAll('#car-detail .row[data-frow]').forEach(rw=>{
    const k=rw.dataset.frow,need=FINE_GATED[k],ok=fineUnlocked(tt,k);
    rw.classList.toggle('locked',!ok);
    const out=rw.querySelector('output');
    if(out&&!out.querySelector('input'))out.textContent=ok?GARAGE_TUNE_FMT[k](setupOf(tt)[k],tt):t(need===1?'garage.needSprings':'garage.needCoilovers');
  });
}
function selectDriveSection(key){
  scheduleHomeUrl();
  driveGarage.section=key;
  const box=$('car-detail');
  for(const button of box.querySelectorAll('[data-drive-section]')){
    const on=button.dataset.driveSection===key;
    button.setAttribute('aria-pressed',String(on));
    button.classList.toggle('on',on);
  }
  for(const group of box.querySelectorAll('[data-drive-pane]'))group.classList.toggle('hidden',group.dataset.drivePane!==key);
  $('wheel-controls').classList.toggle('hidden',key!=='wheels');
  box.closest('.car-scroll').scrollTop=0;
}
function hardtopControls(type){
  if(!CAR_SHAPES[type].softTop&&!CAR_SHAPES[type].fabricTop)return '';
  const fitted=settings.appearance[type]?.dht===true;
  return `<div class="row"><label>${t('dht.title')}</label><div class="seg">${[false,true].map(on=>
    `<button type="button" data-dht="${Number(on)}" class="${fitted===on?'on':''}" aria-pressed="${fitted===on}">${t(on?'dht.fit':'dht.remove')}</button>`).join('')}</div></div>`;
}
function changeHardtop(type,on){
  if(!(CAR_SHAPES[type].softTop||CAR_SHAPES[type].fabricTop)||on===(settings.appearance[type]?.dht===true))return;
  const parts=settings.appearance[type]??={};
  if(on)parts.dht=true;
  else delete parts.dht;
  if(!Object.keys(parts).length)delete settings.appearance[type];
  for(const car of [game.car,game.ghost])car?.syncHardtop(type);
  if(CAR_SHAPES[type].fabricTop){
    const tab=document.querySelector('#car-paint-tabs [data-dpart-tab="roof"],#car-paint-tabs [data-dpart-tab="hardtop"]');
    if(tab){
      tab.dataset.dpartTab=on?'hardtop':'roof';
      tab.textContent=t(on?'paint.part.hardtop':'paint.part.canvas');
      if(carPaintPart==='roof'||carPaintPart==='hardtop'){
        carPaintPart=tab.dataset.dpartTab;
        renderPaintPalette(type);
        syncPaintSwatches(type);
      }
    }
  }
  for(const b of document.querySelectorAll('#car-detail [data-dht]')){
    const active=(b.dataset.dht==='1')===on;
    b.classList.toggle('on',active);
    b.setAttribute('aria-pressed',String(active));
  }
  saveSettings();
  syncRoofButton();
  spinDirty=true;
  updateWheelPreview(type);
  refreshGaragePortraits(type);
}
function renderCarDetail(tt){
  const sp=CAR_SPECS[tt],tag=tOr('car.'+tt+'.tag',sp.tag),box=$('car-detail'),dec=t('garage.dec'),inc=t('garage.inc'),stock=t('garage.stock'),packSfx=t('garage.packSuffix');
  carDetailType=tt;
  $('car-choices').classList.add('hidden');
  box.classList.remove('hidden');
  $('car-back').classList.remove('hidden');
  const title=$('quick-car-title'),compact=tOr('car.'+tt+'.compact','');
  if(compact){
    const full=document.createElement('span'),short=document.createElement('span');
    full.className='car-title-full';full.textContent=tag;
    short.className='car-title-compact';short.textContent=compact;
    title.replaceChildren(full,short);
  }else title.textContent=tag;
  bindGarageShare(tt);
  // 数值行不再渲染 range 滑块：output 读数本身就是调节手柄——左右拖动按同网格步进，
  // 双击变行内输入框直输数值（bindCarDetail 里的拖调/双击处理）。步长取 SETUP_STEP，
  // wF/wR 为 ±3 整数档；b 档的大制动件守卫在 545 upgradeAssign 里。
  const valueHint=` title="${t('garage.valueHint')}"`;
  const upgRows=Object.values(UPGRADE_CATALOG).filter(cat=>!sp.bike||cat.key!=='l').map(cat=>{
    const v=upgradeOf(tt)[cat.key];
    return `<div class="row"><label>${upgRowLabel(cat,v,tt)}</label><div class="row-tune"><div class="stepper" data-dupg="${cat.key}" data-dcar="${tt}"><button class="st-btn" data-ddir="-1" aria-label="${dec}">−</button><output${valueHint}>${v?upgTierName(cat,v,tt):stock}</output><button class="st-btn" data-ddir="1" aria-label="${inc}">＋</button></div></div></div>`;
  }).join('');
  const packRow=`<div class="row"><label>${t('garage.packsLabel')}</label><div class="seg">${UPGRADE_PACKS.map(p=>`<button data-dpack="${p.id}" data-dcar="${tt}" title="${tOr('upgrade.pack.'+p.id+'.desc',p.desc)}">${tOr('upgrade.pack.'+p.id+'.name',p.name).replace(packSfx,'').trim()}</button>`).join('')}</div></div>`;
  const tuneRows=GARAGE_TUNE_ROWS.filter(r=>!sp.bike||
    r.h!=='garage.group.align'&&!['down','toeF','toeR','camF','camR','arbF','arbR'].includes(r.k)).map(r=>r.h
    ?`<div class="tune-group">${t(r.h)}</div>`
    :`<div class="row" data-frow="${r.k}"><label>${t(r.label)}</label><div class="row-tune"><div class="stepper" data-dsetup="${r.k}" data-dcar="${tt}"><button class="st-btn" data-ddir="-1" aria-label="${dec}">−</button><output${valueHint}>${GARAGE_TUNE_FMT[r.k](setupOf(tt)[r.k],tt)}</output><button class="st-btn" data-ddir="1" aria-label="${inc}">＋</button></div></div></div>`).join('');
  // 轮胎挂在改装区（GT 同款：轮胎是改装的一部分，但换装随意、不计入分级计榜——配方随车保存进 setup）
  const tireSeg=`<div class="row"><label>${t('garage.tyreSection')} <output id="car-detail-tire">${tyreCompName(tt)}</output></label><div class="seg">${TIRE_PICKS.map(i=>i===-1?`<button data-dtire="-1" data-dcar="${tt}" title="${tyreHint(-1)}">${t('tyre.oem')}</button>`:`<button data-dtire="${i}" data-dcar="${tt}" title="${tyreHint(i)}">${tOr('tyre.compound.'+i+'.name',TYRE_COMPOUNDS[i].name).split(/[（(]/)[0].trim()}</button>`).join('')}</div></div>`;
  const driveRow=sp.frontDrive!=null?`<div class="row"><label>${t('garage.drive')}</label><div class="row-tune"><div class="stepper" data-dsetup="drive" data-dcar="${tt}"><button class="st-btn" data-ddir="-1" aria-label="${dec}">−</button><output${valueHint}>${GARAGE_TUNE_FMT.drive(setupOf(tt).drive)}</output><button class="st-btn" data-ddir="1" aria-label="${inc}">＋</button></div></div></div>`:'';
  // 外观子菜单（颜色自定义，545 setCarColor 落档）：部位页签共用一条色板——三套色板摊开太占屏，
  // 页签切部位（车漆/车顶/轮毂），色板 = 原厂块 + 预设 + 原生选色器；选中态由 syncPaintSwatches 统一刷
  const hasDriver=!!game.car.models[tt].driver;
  const hardtop=CAR_SHAPES[tt].fabricTop&&settings.appearance[tt]?.dht;
  const parts=CAR_COLOR_PARTS.filter(p=>{
    if(p==='hardtop')return hardtop;
    if(p==='roof')return !sp.bicycle&&!hardtop;
    return hasDriver||!['helmet','suit'].includes(p);
  });
  if(!parts.includes(carPaintPart))carPaintPart='paint';
  const driverRow=hasDriver?`<div class="row"><label>${t('paint.driver')}</label><div class="seg">${[true,false].map(on=>
    `<button type="button" data-driver-show="${Number(on)}" aria-pressed="${(settings.driverVisible[tt]!==false)===on}" class="${(settings.driverVisible[tt]!==false)===on?'on':''}">${t(on?'paint.show':'paint.hide')}</button>`).join('')}</div></div>`:'';
  // 公交专属"运营涂装"行（545 setBusLivery 落档）：手选全国生效；'auto'=按地区自动（NZ 区域判定），
  // 'custom'=自定义车漆（选车漆色板时由 545 busPaintMode 自动切入，纯色无运营标识）。
  // 与尾翼/车漆同款 .seg 碎片组（aria-pressed + .on），外观区交互一致
  const liveryNow=settings.appearance.bus?.livery??'auto';
  const liveryIds=['auto',...RallyRuntime.BUS_LIVERY_CHOICES,RallyRuntime.BUS_LIVERY_CUSTOM];
  const liveryRow=tt==='bus'?`<div class="row"><label>${t('livery.title')}</label><div class="seg" id="bus-livery">${liveryIds.map(id=>
    `<button type="button" data-livery="${id}" aria-pressed="${liveryNow===id}" class="${liveryNow===id?'on':''}">${t('livery.'+id)}</button>`).join('')}</div></div>`:'';
  const paintTabs=`${driverRow}<div class="row"><div class="seg" id="car-paint-tabs">${parts.map(p=>`<button data-dpart-tab="${p}">${t(isFabricColor(tt,p)?'paint.part.canvas':PAINT_LABEL[p])}</button>`).join('')}</div><div class="paint-swatches" data-dpart="${carPaintPart}"></div></div>`;
  // 详情分区顺序 = 外观（紧跟顶部实时预览，改色即所见）→ 参数 → 改装 → 调校；
  // 内容收进 .detail-body 便于宽屏双栏里做两列行排版。预览槽位只放整车：拖转+捏合/滚轮
  // 缩放直接在同一块画布里探索细节，没有单独的"轮毂特写"静态图；WebGL 不可用才露侧视图回退。
  if(sp.bicycle){
    box.innerHTML=`<div class="detail-body"><h3>${t('garage.sec.looks')}</h3>${paintTabs}<h3 style="margin-top:13px">${t('garage.sec.specs')}</h3><dl>${carDetailParamsHTML(tt)}</dl><p>${t(isTouch?'mtb.touchHelp':'mtb.help')}</p></div>`;
  }else box.innerHTML=`<div class="wheel-editor"><div id="wheel-preview"><canvas id="car-spin" data-view="side"></canvas><img data-view="side" alt="${tag}" hidden></div><div id="wheel-controls"></div></div><div class="detail-body"><h3>${t('garage.sec.looks')}</h3>${liveryRow}${hardtopControls(tt)}${ndPartControls(tt)}${wingControls(tt)}${stripesControls(tt)}${paintTabs}<h3 style="margin-top:13px">${t('garage.sec.specs')}</h3><dl>${carDetailParamsHTML(tt)}</dl><h3 style="margin-top:13px">${t('garage.sec.upgrades')}</h3>${packRow}<p class="wheel-warning" hidden></p>${upgRows}${tireSeg}<h3 style="margin-top:13px">${t('garage.sec.setup')}</h3>${tuneRows}${driveRow}</div>`;
  if(driveGarage&&!sp.bicycle){
    const tabs=document.createElement('div');
    tabs.className='seg drive-sections';
    const sections={specs:t('garage.sec.specs'),upgrades:t('garage.parts'),setup:t('tb.setup'),wheels:t('garage.fit'),paint:t('garage.appearance')};
    for(const [key,label] of Object.entries(sections)){
      const button=document.createElement('button');
      button.dataset.driveSection=key;
      button.textContent=label;
      button.onclick=()=>selectDriveSection(key);
      tabs.append(button);
    }
    const headings=box.querySelectorAll('h3');
    // 详情 h3 顺序 = 外观 → 参数 → 改装 → 调校（外观提到详情顶部，与实时预览相邻）
    ['paint','specs','upgrades','setup'].forEach((key,i)=>{
      const group=document.createElement('section'),heading=headings[i];
      group.dataset.drivePane=key;
      heading.before(group);
      while(group.nextElementSibling&&group.nextElementSibling!==headings[i+1])group.append(group.nextElementSibling);
    });
    box.prepend(tabs);
    selectDriveSection(driveGarage.section);
  }
  if(!sp.bicycle){
    const readout=document.createElement('div');
    readout.id='brake-readout';
    box.querySelector('[data-dupg="b"]').closest('.row').append(readout);
    if($('wing-styles')){
      box.querySelector('[data-wing-reset]').append(RallyRuntime.wheelIcon('reset'));
      syncWingPanel(tt);
    }
    if($('car-stripes'))syncStripesPanel(tt);
    syncFineLock(tt);
    syncWheelPanel(tt);
  }
  renderPaintPalette(tt);
  // 详情底栏固定在滚动区外：主页可直接换用或出战（列表就在主页右侧），赛中只换车并返回
  const keep=tt===settings.car?`<button class="btn" data-action="home-garage-close">${t('garage.done')}</button>`:`<button class="btn" data-car="${tt}">${t('garage.useCar',{tag})}</button>`;
  $('car-deploy').innerHTML=driveGarage
    ?`<button class="btn primary" data-car="${tt}">${tt===settings.car?t('garage.done'):t('garage.useCar',{tag})}</button>`
    :keep+`<button class="btn primary" data-car="${tt}" data-deploy="1">${t('garage.deployCar',{tag})}</button>`; // data-deploy：550 分流——上车并 startHomeRace（普通 data-car 只上车收卡回主页）
  $('car-deploy').classList.remove('hidden');
  box.querySelectorAll('[data-dtire]').forEach(b=>b.classList.toggle('on',+b.dataset.dtire===setupOf(tt).tire));
  syncPaintSwatches(tt);
  syncChoice('car',settings.car); // 出战按钮也是 [data-car]，与卡片共用高亮
}
function backFromCarDetail(){
  if(driveGarage)return hideCarDetail();
  const previous=detailFromVersions&&carDetailType;
  closeHomeGarage(false);
  if(previous){
    const button=carBrowserButton($('home-cars'),previous,'home-car');
    if(button?.dataset.carFamily)showCarVersions(button,previous);
  }
}
function hideCarDetail(){
  const previous=carDetailType,fromVersions=detailFromVersions;
  carDetailType=null;detailFromVersions=false;
  stopCarSpin(); // 实时预览随详情关闭释放（关面板/回列表/进比赛都经此）
  $('car-detail').classList.add('hidden');
  $('car-choices').classList.remove('hidden');
  $('car-back').classList.add('hidden');
  $('quick-car-title').textContent=t('garage.title');
  const deploy=$('car-deploy'); // 回列表时收起出战栏（列表卡片/「选车」钮本身即上车，出战栏只在详情里用）
  deploy.classList.add('hidden');
  deploy.innerHTML='';
  if(previous&&homeGarageOpen()){
    renderGarageCars();
    const panel=$('quick-car');
    panel.querySelector('.car-scroll').scrollTop=garageListScroll;
    const button=carBrowserButton(panel,previous,'garage');
    (button||panel.querySelector('.car-toggle')).focus({preventScroll:true});
    if(button)button.scrollIntoView({block:'nearest'});
    if(fromVersions&&button?.dataset.carFamily)showCarVersions(button,previous);
  }
}
function showCarDetail(type,fromVersions=false){
  detailFromVersions=fromVersions;
  garageListScroll=$('car-choices').closest('.car-scroll').scrollTop;
  renderCarDetail(CAR_ORDER.includes(type)?type:CAR_ORDER[0]);
  $('car-detail').closest('.car-scroll').scrollTop=0;
  $('car-back').focus({preventScroll:true});
}
function applyDeltaD(t,k,dir){
  if(!fineUnlocked(t,k))return; // 锁定的细调行：步进 no-op（不刷新读数，锁定文案由 syncFineLock 负责）
  setupStep(t,k,dir);
  syncTuneRow(t,k);
}
// 调校行刷新（步进/拖调共用）：output 读数 + 参数表
function syncTuneRow(t,k){
  const out=document.querySelector(`#car-detail .stepper[data-dsetup="${k}"] output`);
  if(out&&!out.querySelector('input'))out.textContent=GARAGE_TUNE_FMT[k](setupOf(t)[k],t);
  if(carDetailType===t){const dl=document.querySelector('#car-detail dl');if(dl)dl.innerHTML=carDetailParamsHTML(t)}
}
// 改装档步进（车库详情页）：只改本行 output/label + 重渲参数 dl——0-100/极速/制动 g 靠缓存键
// （540 benchmarkAcceleration 键含改装签名）即时重算，不整页重建（长按连发的按钮引用不能被换掉）
function upgradeDeltaD(tt,key,dir){
  syncUpgRow(tt,key,upgradeStep(tt,key,dir));
}
function syncUpgRow(tt,key,v){ // 改装行刷新（步进/拖调共用）
  const cat=Object.values(UPGRADE_CATALOG).find(c=>c.key===key);
  const stp=document.querySelector(`#car-detail .stepper[data-dupg="${key}"]`);
  if(stp){
    const out=stp.querySelector('output');
    if(out&&!out.querySelector('input'))out.textContent=v?upgTierName(cat,v,tt):t('garage.stock');
    const lab=stp.closest('.row')?.querySelector('label');
    if(lab)lab.textContent=upgRowLabel(cat,v,tt);
  }
  if(key==='b'){syncWheelPanel(tt);refreshGaragePortraits(tt)}
  if(key==='s')syncFineLock(tt); // 避震档变化会翻转细调行的解锁态（s1 解锁离地 / s2 解锁全部）
  if(carDetailType===tt){const dl=document.querySelector('#car-detail dl');if(dl)dl.innerHTML=carDetailParamsHTML(tt)}
}
function bindCarDetail(){
  const panel=$('quick-car');
  if(!panel||panel.dataset.detailBound)return;
  panel.dataset.detailBound='1';
  bindMenuSteppers(panel,(row,dir)=>{
    const {dcar,dsetup,dupg}=row.dataset;
    if(dcar!==carDetailType)return false;
    if(dsetup)applyDeltaD(dcar,dsetup,dir);
    else if(dupg)upgradeDeltaD(dcar,dupg,dir);
  });
  panel.addEventListener('change',e=>{
    const field=e.target.dataset.wheel;
    if(field&&carDetailType)changeWheelControl(carDetailType,field,Number(e.target.value));
  });
  panel.addEventListener('click',e=>{
    const card=e.target.closest('[data-rim-card]');
    if(card&&carDetailType){
      const scroll=card.parentElement.scrollTop;
      changeWheelControl(carDetailType,'rimStyle',Number(card.dataset.rimCard));
      const current=panel.querySelector('[data-rim-card][aria-pressed="true"]');
      if(current){
        current.parentElement.scrollTop=scroll;
        current.focus({preventScroll:true});
      }
      return;
    }
    if(e.target.closest('[data-jump-wing]')){
      const chip=document.querySelector('#wing-styles [data-wing-style].on');
      chip?.closest('.wing-editor').previousElementSibling.scrollIntoView({block:'start'});
      chip?.focus({preventScroll:true});
      return;
    }
    const liveryChip=e.target.closest('#bus-livery [data-livery]');
    if(liveryChip&&carDetailType){setBusLivery(carDetailType,liveryChip.dataset.livery);return}
    const hardtop=e.target.closest('[data-dht]');
    if(hardtop&&carDetailType){changeHardtop(carDetailType,hardtop.dataset.dht==='1');return}
    const racing=e.target.closest('[data-stripe-style],[data-stripe-color]');
    if(racing&&carDetailType){changeRacingStripe(carDetailType,racing.dataset);return}
    const stripesChip=e.target.closest('[data-stripes]');
    if(stripesChip&&carDetailType){changeStripes(carDetailType,stripesChip.dataset.stripes==='1');return}
    const ndPart=e.target.closest('[data-nd-part]');
    if(ndPart&&carDetailType){changeNDPart(carDetailType,ndPart);return}
    const wingButton=e.target.closest('[data-wing-style],[data-wing-remove],[data-wing-reset]');
    if(wingButton&&carDetailType){
      const {wingStyle,wingRemove}=wingButton.dataset;
      const bare=CAR_SHAPES[carDetailType].wingFit.styles.includes('none')?'none':'factory';
      changeWing(carDetailType,wingStyle??(wingRemove!=null?bare:'factory'));
      return;
    }
    if(e.target.closest('[data-wheel-reset]')){
      changeWheelControl(carDetailType,'reset');
      return;
    }
    // 套件（一键成套）：applyPack 走同一条 upgradeChanged 落档链，整页重渲刷新全部行（离散点击无长按引用问题）
    const pk=e.target.closest('[data-dpack]');
    if(pk){
      const tt=pk.dataset.dcar,done=applyPack(tt,pk.dataset.dpack);
      if(done){renderCarDetail(tt);refreshGaragePortraits(tt);game.race&&game.race.message(t('garage.packApplied',{desc:tOr('upgrade.pack.'+done.id+'.desc',done.desc)}),2.4)}
      return;
    }
    // 外观页签：切部位，共用色板按当前车+部位重填（选中态 syncPaintSwatches 里统一刷）
    const driver=e.target.closest('[data-driver-show]');
    if(driver){
      const show=driver.dataset.driverShow==='1';
      if(show)delete settings.driverVisible[carDetailType];
      else settings.driverVisible[carDetailType]=false;
      for(const button of driver.parentElement.querySelectorAll('[data-driver-show]')){
        button.classList.toggle('on',button===driver);
        button.setAttribute('aria-pressed',String(button===driver));
      }
      carColorChanged(carDetailType);
      return;
    }
    const pt=e.target.closest('[data-dpart-tab]');
    if(pt){
      scheduleHomeUrl();
      carPaintPart=CAR_COLOR_PARTS.includes(pt.dataset.dpartTab)?pt.dataset.dpartTab:'paint';
      renderPaintPalette(carDetailType);
      syncPaintSwatches(carDetailType);
      return;
    }
    // 色板点击：原厂块=清覆盖，预设块=落覆盖；545 里已直涂两个实例并落档
    const pb=e.target.closest('.paint-sw[data-dpaint]');
    if(pb){
      const t=pb.dataset.dcar,p=pb.closest('.paint-swatches').dataset.dpart;
      if(pb.dataset.dpaint==='factory')clearCarColor(t,p);
      else setCarColor(t,p,pb.dataset.dpaint);
      syncPaintSwatches(t);
      return;
    }
    const tb=e.target.closest('[data-dtire]');
    if(!tb)return;
    const tt=tb.dataset.dcar;
    settings.setup[tt].tire=clamp(+tb.dataset.dtire,SETUP_FIELDS.tire[0],SETUP_FIELDS.tire[1]);
    setupChanged(tt);
    const name=$('car-detail-tire');
    if(name)name.textContent=tyreCompName(tt);
    tb.closest('.seg').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===tb));
  });
  // 原生选色器：input 拖动实时上色（每步落档开销≈一个 JSON blob，画像重烘焙由 545 防抖兜住）。
  // 老系统不支持 type=color 时降级成文本框：合法 #rrggbb 照常收，非法被 CAR_COLOR_RE 拒掉。
  panel.addEventListener('input',e=>{
    const pk=e.target.closest('input[data-dpick]');
    if(!pk)return;
    setCarColor(pk.dataset.dcar,pk.dataset.dpick,pk.value);
    syncPaintSwatches(pk.dataset.dcar);
  });
  // 数值行拖调：output 左右拖 = 每格 26px 按同网格步进（545 setupAssign/upgradeAssign
  // 与步进同守卫同落档：锁定的细调行、b 档大制动件守卫都复用），行刷新走 syncTuneRow/syncUpgRow。
  const VALUE_DRAG_PX=26;
  panel.addEventListener('pointerdown',e=>{
    const out=e.target.closest('.stepper output');
    if(!out||out.querySelector('input')||(e.button!=null&&e.button!==0))return;
    const stp=out.closest('[data-dsetup],[data-dupg]'),tt=stp.dataset.dcar;
    if(stp.closest('.row')?.classList.contains('locked'))return;
    const k=stp.dataset.dsetup,key=stp.dataset.dupg;
    const base=k?setupOf(tt)[k]:upgradeOf(tt)[key];
    const unit=k?(k==='wF'||k==='wR'?1:SETUP_STEP[k]):1;
    let steps=0;
    const apply=n=>{
      steps=n;
      if(k){setupAssign(tt,k,base+n*unit);syncTuneRow(tt,k)}
      else{upgradeAssign(tt,key,base+n);syncUpgRow(tt,key,upgradeOf(tt)[key])}
    };
    try{out.setPointerCapture(e.pointerId)}catch{}
    const move=ev=>{const n=Math.round((ev.clientX-e.clientX)/VALUE_DRAG_PX);if(n!==steps)apply(n)};
    const stop=()=>{
      out.removeEventListener('pointermove',move);
      out.removeEventListener('pointerup',stop);
      out.removeEventListener('pointercancel',stop);
    };
    out.addEventListener('pointermove',move);
    out.addEventListener('pointerup',stop);
    out.addEventListener('pointercancel',stop);
  });
  // 双击数值 = 行内输入：Enter/失焦落档（同一条 assign 链，自动吸网格/夹合法域），Esc 还原读数。
  // 锁定行不响应；拖动过的指针不会触发 dblclick（位移重置点击计数）。
  panel.addEventListener('dblclick',e=>{
    const out=e.target.closest('.stepper output');
    if(!out||out.querySelector('input'))return;
    const stp=out.closest('[data-dsetup],[data-dupg]'),tt=stp.dataset.dcar;
    if(stp.closest('.row')?.classList.contains('locked'))return;
    const k=stp.dataset.dsetup,key=stp.dataset.dupg;
    out.classList.add('editing');
    out.innerHTML=`<input class="value-input" inputmode="decimal" value="${k?setupOf(tt)[k]:upgradeOf(tt)[key]}">`;
    const inp=out.lastChild;
    inp.focus();inp.select();
    let open=true;
    const close=commit=>{
      if(!open)return;
      open=false;
      const v=parseFloat(inp.value);
      out.classList.remove('editing');
      out.textContent='';
      if(commit&&Number.isFinite(v)){
        if(k)setupAssign(tt,k,v);
        else upgradeAssign(tt,key,Math.round(v));
      }
      if(k)syncTuneRow(tt,k); // 刷新读数：Esc/非法输入也走这里还原
      else syncUpgRow(tt,key,upgradeOf(tt)[key]);
    };
    inp.addEventListener('keydown',ev=>{
      ev.stopPropagation(); // 输入时不让全局行车热键收到按键
      if(ev.key==='Enter')close(true);
      else if(ev.key==='Escape')close(false);
    });
    inp.addEventListener('blur',()=>close(true));
  });
}
bindCarDetail();
