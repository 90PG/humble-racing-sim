// 菜单独占 #/ 路径。地图包、联机和自动出发的启动参数仍在 location.search。
const HOME_URL_PAGES=['location','garage','setup','school'];
function homeUrlPage(){
  const page=location.hash?.match(/^#\/([^?]+)/)?.[1];
  return HOME_URL_PAGES.includes(page)?page:null;
}
function homeUrlActive(){
  return $('menu').classList.contains('open')&&!$('home-screen').classList.contains('hidden')&&!driveGarage;
}
function homeUrlFilters(){
  return {...RallyRuntime.CAR_FACETS,group:RallyRuntime.CAR_GROUPS,sort:RallyRuntime.CAR_SORTS,view:RallyRuntime.CAR_VIEWS};
}
function homeMarkId(mark){
  return [mark.x,mark.z].join(',');
}
function trackHomePicker(dialog,trigger){
  dialog.dataset.picker=trigger.dataset.hero;
  dialog.addEventListener('close',()=>{
    dialog.remove();
    if(trigger.getClientRects().length&&!document.querySelector('.home-filter-dialog[open]'))trigger.focus({preventScroll:true});
    scheduleHomeUrl();
  },{once:true});
  scheduleHomeUrl();
}
function currentHomeUrl(){
  const page=homeTab==='school'?'school':homeMode;
  const q=new URLSearchParams({stage:STAGES[homeStage].id,car:settings.car,drive:homeDrive});
  if(page==='setup'&&STAGES[homeStage].real){
    q.set('opp',settings.raceOpp||0);
    q.set('laps',settings.raceLaps||3);
    q.set('skill',settings.raceSkill||'amateur');
  }
  if(homeMark)q.set('mark',homeMarkId(homeMark));
  if(homeBrowsing)q.set('list','1');
  if(page==='location'){
    if(homePreviewStage)q.set('preview',homePreviewStage);
    if(nzAllSites)q.set('all','1');
    if($('nz-query').value)q.set('q',$('nz-query').value);
  }
  if(page==='garage'){
    if(homePreviewCar&&homePreviewCar!==settings.car)q.set('preview',homePreviewCar);
    for(const key of Object.keys(homeUrlFilters())){
      const value=carCriteria[key];
      if(value&&value!=='all'&&value!=='default')q.set(key,value);
    }
    if(carCriteria.query)q.set('q',carCriteria.query);
    const picker=document.querySelector('.home-filter-dialog[open]');
    if(picker)q.set('picker',picker.dataset.picker);
    const variant=$('car-variants')?.querySelector('[data-variant]');
    if(variant)q.set('versions',variant.dataset.variant);
    if(homeGarageOpen()&&carDetailType){
      q.set('edit',carDetailType);
      if(detailFromVersions)q.set('versions',carDetailType);
      const section=$('car-detail').querySelector('[data-drive-section].on')?.dataset.driveSection;
      if(section)q.set('section',section);
      if(carPaintPart!=='paint')q.set('part',carPaintPart);
    }
  }
  return '#/'+page+'?'+q;
}
// 一次操作可能先选车、重绘、再打开编辑器。只提交最终状态，轮播、搜索和调色不堆积历史。
let homeUrlBound=false,homeUrlPending=false,homeUrlRestoring=false;
function homeUrlLevel(hash){
  const [page,query]=hash.split('?'),q=new URLSearchParams(query);
  return [page,q.has('list'),q.get('picker'),q.has('versions'),q.get('edit'),q.get('section')].join('|');
}
function scheduleHomeUrl(){
  if(!homeUrlBound||homeUrlPending||homeUrlRestoring)return;
  homeUrlPending=true;
  queueMicrotask(()=>{
    homeUrlPending=false;
    const old=location.hash;
    if(old&&!homeUrlPage())return;
    const next=homeUrlActive()?currentHomeUrl():'';
    if(old===next)return;
    const push=old&&next&&homeUrlLevel(old)!==homeUrlLevel(next);
    const url=new URL(location.href);
    url.hash=next;
    try{history[push?'pushState':'replaceState'](history.state,'',url)}
    catch(error){console.warn('Menu URL',error)}
  });
}
function restoreHomeUrl(){
  const page=homeUrlPage();
  if(!page||!homeUrlActive()||homeStarting||net.on)return;
  const q=new URLSearchParams(location.hash.split('?')[1]);
  const car=key=>CAR_ORDER.includes(q.get(key))?q.get(key):null;
  homeUrlRestoring=true;
  try{
    $('garage-share')?.close();
    document.querySelector('.home-filter-dialog[open]')?.close();
    $('car-variants')?.querySelector('.variant-close')?.click();
    closeHomeGarage(false);
    closeFlyout();closePanel();
    homeTab=page==='school'?'school':'race';
    const stage=STAGE_DISPLAY.find(i=>STAGES[i].id===q.get('stage')&&stageAvailable(STAGES[i]));
    homeStage=stage??game.stageIndex;
    const row=nzPickerRows?.rows.find(r=>r.i===homeStage);
    homeMark=row?.marks.find(m=>m.stage==null&&homeMarkId(m)===q.get('mark'))||null;
    if(!homeMark&&window.WELLINGTON_HD&&row?.region?.id==='wellington'&&q.has('mark')){
      homeMark=NATIONS.nz.park?.entries?.find(m=>homeMarkId(m)===q.get('mark'))||null;
    }
    homeDrive=['auto','manual'].includes(q.get('drive'))?q.get('drive'):settings.drive;
    if(page==='setup'&&STAGES[homeStage]?.real){
      for(const [key,field] of [['opp','raceOpp'],['laps','raceLaps'],['skill','raceSkill']]){
        const value=q.get(key);
        if(value&&[...$('home-racecfg').querySelectorAll('button')].some(b=>b.dataset[field]===value)){
          settings[field]=key==='skill'?value:Number(value);
        }
      }
    }
    if(car('car')&&car('car')!==settings.car)selectCar(car('car'));
    setHomeMode(page==='school'?'location':page);
    const search=(q.get('q')||'').slice(0,80);
    $('nz-query').value=page==='location'?search:'';
    nzAllSites=page==='location'&&q.get('all')==='1';
    if(page==='location'&&nzPickerRowById(q.get('preview')))homePreviewStage=q.get('preview');
    else homePreviewStage=null;
    if(page==='garage'){
      for(const key of Object.keys(carCriteria))if(key!=='view')delete carCriteria[key];
      for(const [key,values] of Object.entries(homeUrlFilters())){
        if(values.includes(q.get(key)))carCriteria[key]=q.get(key);
      }
      carCriteria.query=search;
      homePreviewCar=car('preview')||settings.car;
    }
    renderHome(true);
    if(page==='school'){$('home-lessons-list').querySelector('button')?.focus();return}
    if(q.get('list')==='1'&&page!=='setup'){
      enterHomeBrowser();
      if(page==='location')for(const id of ['home-stages','nz-destinations']){
        $(id).querySelector('.on')?.scrollIntoView({block:'nearest'});
      }
    }else setHomeMode(page,true);
    if(page!=='garage')return;
    const edit=car('edit'),version=car('versions');
    if(edit){
      carPaintPart=CAR_COLOR_PARTS.includes(q.get('part'))?q.get('part'):'paint';
      openHomeGarage(edit,!!version);
      const tab=[...$('car-detail').querySelectorAll('[data-drive-section]')].find(b=>b.dataset.driveSection===q.get('section'));
      if(tab){selectDriveSection(tab.dataset.driveSection);tab.focus({preventScroll:true})}
    }else if(version&&homeBrowsing){
      const trigger=carBrowserButton($('home-cars'),version,'home-car');
      if(trigger?.dataset.carFamily)showCarVersions(trigger,version);
    }else if(!homeBrowsing&&['brand','category','family'].includes(q.get('picker'))){
      const key=q.get('picker'),trigger=$('home-view-main').querySelector(`[data-hero="${key}"]`);
      if(!trigger.disabled){
        if(key==='family')openHomeFamilyPicker(trigger);
        else openHomeFilter(key==='brand'?'make':'body',trigger);
      }
    }
  }finally{
    homeUrlRestoring=false;
    scheduleHomeUrl();
  }
}
function bindHomeUrl(){
  if(!window.history?.replaceState)return;
  homeUrlBound=true;
  window.addEventListener('popstate',restoreHomeUrl);
  if(homeUrlPage())restoreHomeUrl();
  else if(!params.has('autostart')&&!params.has('room'))scheduleHomeUrl();
}
