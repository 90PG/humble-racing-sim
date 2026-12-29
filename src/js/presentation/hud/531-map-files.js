// Map files are optional. The picker runs only on a player gesture. Reopening
// a saved handle may check permission but never triggers a permission prompt.
;(()=>{
  const el=id=>document.getElementById('map-files-'+id);
  const dialog=document.getElementById('map-files');
  const config=window.LOCAL_MAP_INDEX;
  if(!config||!dialog||typeof RallyRuntime.createMapPack!=='function')return;
  const label=(name,args)=>t('pack.'+name,args);
  const folder=el('folder'),zip=el('zip'),opener=el('open'),boot=el('boot');
  const grant=el('grant'),forget=el('forget'),done=el('done'),dem=document.getElementById('dem-files');
  const clean=el('clean'),cleanStatus=el('clean-status'),skip=el('skip');
  const skipKey='racing-skip-map-prompt';
  let confirmClean=false,cleaning=false;
  try{skip.checked=localStorage.getItem(skipKey)==='1'}catch{}
  skip.onchange=()=>{
    try{
      if(skip.checked)localStorage.setItem(skipKey,'1');
      else localStorage.removeItem(skipKey);
    }catch{}
  };
  const handles=typeof window.showDirectoryPicker==='function'||typeof window.showOpenFilePicker==='function';
  const storage=RallyRuntime.savedMapHandle;
  let activeHandle=null,remembered=false,busy=false,epoch=0,issue='',starting=true;
  let storeTask=Promise.resolve();
  const link=(handle)=>{
    storeTask=storeTask.then(()=>storage('put',handle)).then(()=>true,()=>false);
    return storeTask;
  };
  async function limited(promise,ms){
    let timer;
    try{return await Promise.race([promise,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),ms)})])}
    finally{clearTimeout(timer)}
  }
  const pack=RallyRuntime.createMapPack(
    files=>RallyRuntime.readCatalog(config,files,{get:key=>limited(jidb.get(key),1200),put:(key,bytes)=>jidb.put(key,bytes)}),
    info=>{
      opener.toggleAttribute('data-linked',!!info);
      if(dialog.open)render();
      window.dispatchEvent(new Event('localmapschange'));
    });
  function render(){
    const info=pack.status(),needGrant=activeHandle&&!info;
    dialog.dataset.state=busy&&!cleaning?'busy':issue?'error':info?'ready':'idle';
    el('guide').textContent=label(window.NZ_DEM8?'guideNZ':'guide');
    el('state').textContent=label(busy&&!cleaning?'reading':issue||(info?'ready':needGrant?'permission':'empty'));
    el('counts').hidden=!info;
    if(info){
      const number=n=>n.toLocaleString(getLang()==='zh'?'zh-CN':'en');
      const counts=info.tiles?label('counts',{tiles:number(info.tiles),maps:number(info.maps)}):
        label('maps',{maps:number(info.maps)});
      el('counts').textContent=counts+(info.skipped?' · '+label('skipped',{n:number(info.skipped)}):'');
    }
    el('storage').textContent=label(info?remembered?'remembered':'session':needGrant?'saved':'access');
    folder.hidden=typeof window.showDirectoryPicker!=='function'&&!('webkitdirectory' in el('directory'));
    folder.classList.toggle('primary',!info&&!needGrant);
    zip.classList.toggle('primary',!info&&!needGrant&&folder.hidden);
    grant.classList.toggle('primary',!!needGrant);
    done.classList.toggle('primary',!!info&&!busy);
    folder.disabled=zip.disabled=grant.disabled=forget.disabled=busy;
    grant.hidden=!needGrant;
    forget.hidden=!info&&!activeHandle;
    el('later').hidden=!!info||busy||isPhone;
    clean.hidden=!info;
    clean.disabled=busy;
    clean.textContent=label(confirmClean?'confirm':'clean');
    done.textContent=label(cleaning?'stop':busy?'cancel':info?starting?'start':'done':starting?'online':'close');
  }
  function resetClean(){
    cleaning=false;confirmClean=false;
    cleanStatus.hidden=true;cleanStatus.textContent='';
  }
  clean.onclick=async()=>{
    if(busy||!pack.status())return;
    cleanStatus.hidden=false;
    if(!confirmClean){
      confirmClean=true;cleanStatus.textContent=label('cleanHint');render();return;
    }
    const token=++epoch,active=()=>token===epoch&&dialog.open;
    busy=cleaning=true;confirmClean=false;render();
    const progress=(done,total)=>{cleanStatus.textContent=label('cleanRun',{done,total})};
    try{
      const {removed,bytes}=await RallyRuntime.cleanMapDuplicates(jidb,pack,active,progress);
      if(active())cleanStatus.textContent=removed?label('cleanDone',{n:removed,size:(bytes/1e6).toFixed(1)}):label('cleanNone');
    }catch{if(active())cleanStatus.textContent=label('cleanError')}
    finally{
      if(token===epoch){busy=cleaning=false;render()}
    }
  };
  async function attach(input,handle=null,restore=false){
    resetClean();
    const token=++epoch;
    busy=true;issue='';render();
    try{
      const ready=await pack.attach(input);
      if(!ready||token!==epoch)return;
      activeHandle=handle;
      remembered=restore;
      if(!restore&&handles){
        const ok=await limited(link(handle),1500);
        if(token===epoch)remembered=!!handle&&!!ok;
      }
    }catch(e){
      if(token===epoch)issue=e.message==='catalog'?'catalog':
        e.message==='empty'||e.message==='mismatch'?'incompatible':'invalid';
    }finally{
      if(token===epoch){busy=false;render()}
    }
  }
  async function choose(directory){
    if(busy)return;
    const input=el(directory?'directory':'archive');
    if(directory?window.showDirectoryPicker:window.showOpenFilePicker){
      try{
        const handle=directory?await window.showDirectoryPicker({mode:'read'}):
          (await window.showOpenFilePicker({multiple:false,types:[{description:'ZIP',accept:{'application/zip':['.zip']}}]}))[0];
        return attach(handle,handle);
      }catch(error){
        if(error.name==='AbortError')return;
        // Embedded and managed browsers can refuse the File System Access API.
      }
    }
    input.value='';input.click();
  }
  function open(){
    if(dialog.open)return;
    issue='';render();dialog.showModal();
  }
  function cancel(){
    epoch++;pack.cancel();busy=false;resetClean();
  }
  dialog.addEventListener('close',cancel);
  dialog.addEventListener('cancel',event=>{
    if(busy){event.preventDefault();cancel();render()}
  });
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  el('close').onclick=()=>dialog.close();
  done.onclick=()=>{if(busy){cancel();render()}else dialog.close()};
  folder.onclick=()=>choose(true);
  zip.onclick=()=>choose(false);
  for(const id of ['directory','archive'])el(id).onchange=e=>{
    const files=Array.from(e.target.files);
    e.target.value='';
    if(files.length)attach(id==='directory'?files:files[0]);
  };
  grant.onclick=async()=>{
    const handle=activeHandle;
    try{
      if(await handle.requestPermission({mode:'read'})==='granted'&&handle===activeHandle&&dialog.open)
        return attach(handle,handle,true);
    }catch{}
    issue='denied';render();
  };
  forget.onclick=async()=>{
    cancel();activeHandle=null;remembered=false;issue='';
    pack.detach();
    for(const id of ['archive','directory'])el(id).value='';
    render();
    if(handles&&!await limited(link(null),2000)){issue='forgetFailed';render()}
  };
  opener.hidden=false;opener.onclick=open;
  if(dem)dem.onclick=open;
  boot.hidden=false;boot.disabled=false;boot.textContent=label('open');boot.onclick=open;
  const restore=async()=>{
    if(!handles||params.has('mapRetry'))return;
    try{
      const handle=await limited(storage('get').catch(()=>null),1500);
      if(!handle||dialog.open||pack.status())return;
      activeHandle=handle;
      if(await handle.queryPermission({mode:'read'})==='granted'&&activeHandle===handle&&!dialog.open){
        await attach(handle,handle,true);
      }
    }catch{issue='denied'}
  };
  window.localMaps={read:pack.read,tile:pack.tile,has:pack.has,status:pack.status,open,async beforeMap(){
    const force=params.get('localPack')==='1';
    const direct=params.get('localPack')==='0'||params.has('mapRetry')||params.has('autostart');
    const desktop=!isPhone&&(!isTouch||matchMedia('(any-pointer:fine)').matches);
    if(params.get('localPack')!=='0')await restore();
    // Do not block touch-only devices or explicit race links. Desktop users
    // can skip this step permanently and still open the picker from the menu.
    if(!dialog.open&&(force||window.localPackRequested||
        (!pack.status()&&!direct&&!skip.checked&&desktop))){
      render();dialog.showModal();
    }
    if(dialog.open)await new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
    starting=false;
    boot.hidden=true;
  }};
})();
