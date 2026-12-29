// Only the home garage can import. Never edit a live race or a loan car.
function bindGarageShare(id){
  let button=$('garage-share-open');
  if(!button){
    button=document.createElement('button');
    button.id='garage-share-open';button.type='button';
    $('quick-car-title').after(button);
  }
  button.hidden=!!driveGarage;
  button.textContent=t('share.open');
  button.onclick=e=>{e.stopPropagation();openGarageShare(id)};
}
function applyGarageShare({id,candidate}){
  if(driveGarage||!homeUrlActive()||net.on||homeStarting)return false;
  const keys=['setup','upgrades','appearance','carColor','driverVisible'];
  // Save a detached copy first. A quota error leaves even the live physics unchanged.
  const next={...settings};
  for(const key of keys){
    next[key]={...settings[key]};
    if(Object.hasOwn(candidate[key],id))next[key][id]=candidate[key][id];
    else delete next[key][id];
  }
  if(!RallyRuntime.writeSettings(settingsStorage(),next))return false;
  for(const key of keys)settings[key]=next[key];
  applySpec(id);
  clearPerfCaches();
  demo.plan=null;
  for(const car of [game.car,game.ghost]){
    car?.syncWheels?.(id);car?.syncWing?.(id);car?.syncHardtop?.(id);
    car?.syncNDParts?.(id);car?.syncStripes?.(id);car?.setColor?.(id);
  }
  syncRoofButton();syncTyreCorner();refreshGaragePortraits(id);
  if(id===carDetailType){
    spinDirty=true;
    renderCarDetail(id);
    if(!CAR_SPECS[id].bicycle)updateWheelPreview(id);
  }
  return true;
}
function shareRow({group,key,from,to},id){
  const labels={wheels:'wheel.tyres',rimStyle:'wheel.face',tire:'garage.tyreSection',wing:'wing.title',
    racingStripe:'stripes.racing',stripes:'stripes.title',livery:'livery.title',driver:'paint.driver',dht:'paint.part.hardtop'};
  const cat=group==='upgrades'&&Object.values(UPGRADE_CATALOG).find(c=>c.key===key);
  const label=cat?upgCatLabel(cat):group==='paint'?t(PAINT_LABEL[key]):group==='parts'?t('ndPart.'+key):
    key==='rimF'||key==='rimR'?t('wheel.axle'+key.at(-1))+' · '+t('wheel.rimWidth'):
    tOr(labels[key]||'garage.short.'+key,tOr('garage.'+key,key));
  function show(value){
    if(value===null)return t('wheel.factory');
    if(typeof value==='boolean')return t(value?'common.on':'common.off');
    if(cat)return value?upgTierName(cat,value,id):t('garage.stock');
    if(group==='paint'&&key==='roof'&&value==='body')return t('paint.matchBody');
    if(key==='racingStripe')return value.split('-').map(v=>racingStripeLabel(id,v)).join(' · ');
    if(key==='wing')return tOr('wing.'+value,value);
    if(key==='rimStyle'){
      const {rimDesigns,rimStyles,wheelFace}=game.simulation;
      const {letter,brand,model,oemName,accessory}=rimDesigns[wheelFace(CAR_SPECS[id],rimStyles.indexOf(value))];
      return letter?t(accessory?'wheel.accessories':'wheel.factory')+' '+(oemName||letter):brand+' · '+model;
    }
    if(key==='tire')return value==='oem'?t('tyre.oem'):t('tyre.compound.'+RallyRuntime.garageCompounds.indexOf(value)+'.name');
    if(group==='parts')return t('ndPart.'+value);
    if(group==='setup'&&GARAGE_TUNE_FMT[key])return GARAGE_TUNE_FMT[key](value,id);
    if(key==='wF'||key==='wR')return value*10+' mm';
    if(key==='rimF'||key==='rimR')return value?value+'J':t('wheel.factory');
    return String(value);
  }
  const row=document.createElement('tr');
  for(const text of [label,show(from),show(to)])row.insertCell().textContent=text;
  return row;
}
function openGarageShare(id){
  if(driveGarage||!homeUrlActive()||$('garage-share'))return;
  const dialog=document.createElement('dialog'),sim=game.simulation;
  const name=type=>t('car.'+type+'.tag');
  const snapshot=type=>JSON.stringify(RallyRuntime.exportGarage(settings,sim,type));
  let text;
  dialog.id='garage-share';
  dialog.setAttribute('aria-labelledby','gs-title');
  dialog.innerHTML=`<header><h2 id="gs-title">${t('share.title')}</h2>
    <button id="gs-close" aria-label="${t('net.close')}">×</button></header>
    <nav><button id="gs-send">${t('share.send')}</button><button id="gs-receive">${t('share.receive')}</button></nav>
    <section id="gs-export"><div id="gs-code"></div><div><h3></h3><p>${t('share.hint')}</p>
      <button id="gs-png" class="accent">${t('share.save')}</button>
      <button id="gs-json">${t('share.download')}</button><button id="gs-copy">${t('share.copy')}</button>
      <textarea readonly hidden aria-label="JSON"></textarea></div></section>
    <section id="gs-import" hidden>
      <input id="gs-file" type="file" hidden accept=".json,.txt,image/png,image/jpeg,image/webp">
      <button id="gs-pick">${t('share.pick')}</button>
      <textarea id="gs-input" spellcheck="false" maxlength="${RallyRuntime.shareLimit}" placeholder="${t('share.paste')}" aria-label="JSON"></textarea>
      <button id="gs-preview">${t('share.preview')}</button>
    </section>
    <p id="gs-status" role="status"></p><div id="gs-diff"></div>
    <button id="gs-apply" class="accent" hidden></button><button id="gs-undo" hidden>${t('share.undo')}</button>`;
  $('ui').append(dialog);
  const status=$('gs-status'),diff=$('gs-diff'),input=$('gs-input'),file=$('gs-file');
  const apply=$('gs-apply'),undo=$('gs-undo');
  let revision=0,qr;
  function reset(){
    revision++;status.textContent='';diff.replaceChildren();apply.hidden=undo.hidden=true;
  }
  function mode(receive){
    reset();
    if(!receive&&text!==snapshot(id)){
      text=snapshot(id);
      const code=$('gs-code'),png=$('gs-png');
      code.replaceChildren();code.hidden=png.hidden=false;
      dialog.querySelector('textarea[readonly]').hidden=true;
      try{qr=RallyRuntime.garageQr(text);code.append(qr)}
      catch{png.hidden=code.hidden=true}
    }
    $('gs-export').hidden=receive;$('gs-import').hidden=!receive;
    $('gs-send').setAttribute('aria-pressed',String(!receive));
    $('gs-receive').setAttribute('aria-pressed',String(receive));
  }
  function download(url,ext){
    const a=document.createElement('a');a.href=url;a.download='feichi-'+id+'.'+ext;a.click();
  }
  function preview(){
    reset();
    let result;
    try{result=RallyRuntime.previewGarage(input.value,settings,sim)}
    catch(err){
      const code=['version','model','empty','brakes','rims'].includes(err.message)?err.message:'invalid';
      status.textContent=t('share.'+code);return;
    }
    const {id:target,changes,warnings}=result;
    const car=name(target),previous=snapshot(target);
    status.textContent=car+' · '+(changes.length?t('share.changes',{n:changes.length}):t('share.unchanged'));
    if(target!==id){
      const note=document.createElement('p');note.textContent=t('share.other');diff.append(note);
    }
    if(warnings.length){
      const warning=document.createElement('p');warning.className='warning';
      warning.textContent=t('share.skipped')+' · '+warnings.join(', ');diff.append(warning);
    }
    if(!changes.length)return;
    const table=document.createElement('table');
    const heading=table.createTHead().insertRow();
    for(const label of ['',t('share.before'),t('share.after')])heading.insertCell().textContent=label;
    const body=table.createTBody();
    for(const change of changes)body.append(shareRow(change,target));
    diff.append(table);
    apply.textContent=t('share.apply',{car});apply.hidden=false;
    apply.onclick=()=>{
      if(snapshot(target)!==previous){preview();return}
      if(!applyGarageShare(result)){status.textContent=t('share.storage');return}
      reset();input.value='';status.textContent=t('share.applied',{car});undo.hidden=false;
      undo.onclick=()=>{
        if(!applyGarageShare(RallyRuntime.previewGarage(previous,settings,sim))){status.textContent=t('share.storage');return}
        reset();status.textContent=t('share.undone');
      };
    };
  }
  dialog.onclick=e=>e.stopPropagation();
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.onclose=()=>{revision++;dialog.remove()};
  $('gs-close').onclick=()=>dialog.close();
  $('gs-send').onclick=()=>mode(false);
  $('gs-receive').onclick=()=>mode(true);
  $('gs-export').querySelector('h3').textContent=name(id);
  $('gs-json').onclick=()=>download('data:application/json;charset=utf-8,'+encodeURIComponent(text),'json');
  $('gs-copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(text);status.textContent=t('share.copied')}
    catch{
      const box=dialog.querySelector('textarea[readonly]');box.hidden=false;box.value=text;box.select();
      status.textContent=t('share.manual');
    }
  };
  $('gs-png').onclick=()=>download(qr.toDataURL('image/png'),'png');
  $('gs-pick').onclick=()=>file.click();
  $('gs-preview').onclick=preview;
  input.oninput=reset;
  file.onchange=async()=>{
    const selected=file.files[0];if(!selected)return;
    file.value='';input.value='';reset();
    const token=revision;
    try{
      const json=await RallyRuntime.readGarageFile(selected,RallyRuntime.shareLimit);
      if(token!==revision)return;
      input.value=json;preview();
    }catch(err){
      if(token===revision)status.textContent=t(err.message==='invalid'?'share.invalid':'share.image');
    }
  };
  mode(false);
  dialog.showModal();
}
