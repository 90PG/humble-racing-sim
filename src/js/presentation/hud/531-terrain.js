// NZ only. Each scan snapshots committed tiles, including previous drives.
;(()=>{
  const el=id=>document.getElementById('dem-'+id);
  const dialog=el('dialog'),area=el('area'),action=el('start'),bar=el('progress');
  const label=id=>t('dem.'+id);
  const size=n=>!Number.isFinite(n)?'—':n>=1e9?(n/1e9).toFixed(2)+' GB':n?Math.ceil(n/1e5)/10+' MB':'0 MB';
  const tileBytes=512*512*2;
  let index,center,state,reader,epoch=0,rects={};

  function render(){
    const {total,missing,network,free,status}=state;
    const done=total-missing;
    el('count').textContent=total?done+' / '+total:'';
    bar.max=total||1;
    bar.value=done;
    el('network').textContent=size(network);
    el('space').textContent=size(missing*tileBytes);
    el('free').textContent=size(free);
    el('status').textContent=label(status);
    area.disabled=!!reader||status==='scan';
    el('clear').disabled=area.disabled;
    action.disabled=['scan','ready','local','missing','quota'].includes(status);
    const button=reader?'pause':['index','db','failed'].includes(status)?'retry':
      status==='paused'||(done&&missing)?'resume':action.disabled?status:'start';
    action.textContent=label(button);
  }
  function stop(){
    epoch++;
    reader?.stop();
    reader=null;
  }
  async function scan(message){
    const restore=document.activeElement===area;
    stop();
    const token=epoch,config=window.NZ_DEM8;
    state={status:'scan',total:0,missing:0,network:0};
    render();
    try{
      index??=JSON.parse(await window.gzCachedText(config.index));
      if(token!==epoch)return;
      const region=area.value.startsWith('r');
      const rows=RallyRuntime.demPlan(index,area.value==='all'||region?null:center,
        region?0:Number(area.value),rects[area.value]);
      const remote=rows.filter(({block})=>!config.local[block.key]&&!window.localMaps?.has(block.key));
      const [keys,estimate]=await Promise.all([
        remote.length?nzDemKeys(index):new Set(),
        navigator.storage?.estimate?.().catch(()=>null)
      ]);
      if(token!==epoch)return;
      const queue=[];
      let network=0;
      for(const row of remote){
        const key=nzDemKey(row.block,row.source);
        if(keys.has(key))continue;
        queue.push({...row,key});
        network+=row.bytes;
      }
      const free=Math.max(0,estimate?.quota-estimate?.usage);
      const missing=queue.length;
      const status=!rows.length?'missing':!remote.length?'local':!missing?'ready':
        free<missing*tileBytes?'quota':message||'tiles';
      state={total:rows.length,missing,queue,network,free,status};
    }catch(error){
      if(token!==epoch)return;
      state.status=index?'db':'index';
    }
    render();
    if(restore&&dialog.open&&[document.body,dialog].includes(document.activeElement))area.focus({preventScroll:true});
  }
  async function download(){
    const token=epoch,task=state;
    reader=nzDemReader(window.NZ_DEM8);
    task.status='run';
    render();
    let cursor=0;
    async function next(){
      while(token===epoch&&cursor<task.queue.length){
        const row=task.queue[cursor++];
        let buffer;
        if(window.localMaps?.has(row.block.key)){
          task.missing--;task.network-=row.bytes;render();continue;
        }
        for(let attempt=0;attempt<4;attempt++){
          if(attempt)await new Promise(resolve=>setTimeout(resolve,500*2**(attempt-1)));
          if(token!==epoch)return;
          try{
            buffer=await reader.remote(row.block,row.source);
            if(buffer?.byteLength===tileBytes)break;
          }catch{ /* Retry network and worker failures only. */ }
        }
        if(token!==epoch)return;
        if(buffer?.byteLength!==tileBytes)continue;
        try{await nzStoreDem(row.key,buffer)}
        catch(error){throw Error(error?.name==='QuotaExceededError'?'quota':'db')}
        if(token!==epoch)return;
        task.missing--;
        task.network-=row.bytes;
        task.free=Math.max(0,task.free-tileBytes);
        render();
      }
    }
    try{
      await Promise.all([next(),next()]);
      if(token===epoch)scan(task.missing?'failed':undefined);
    }catch(error){
      if(token===epoch)scan(['db','quota'].includes(error.message)?error.message:'failed');
    }
  }
  window.addEventListener('localmapschange',()=>{
    if(dialog.open&&!reader)scan();
  });
  el('open').onclick=()=>{
    if(reader){render();dialog.showModal();return}
    const stage=STAGES[homeStage],mark=stage.nation==='nz'&&homeMark;
    const start=mark?[mark.driveX??mark.x,mark.driveZ??mark.z]:stage.nation==='nz'&&stage.nat?.start;
    area.replaceChildren();
    rects={};
    if(start){
      const [lon,lat]=nationAeqdToGeo(start[0],-start[1],NZ_AEQ);
      const [east,north]=nationGeoToUtm(lon,lat,0,true,173);
      center=[east+1100000,north];
      for(const km of [5,20,80])area.add(new Option(label('near')+' · '+km+' km',String(km*1000)));
    }
    // 地区覆盖：全国卡自带 nat.bounds，四角转网格像素取外包矩形（AEQD→UTM 非线性，角点足够）
    const regionIdx=STAGE_DISPLAY.filter(i=>{const s=STAGES[i];
      return s.nation==='nz'&&!s.circuitTrack&&s.nat?.outline?.length&&s.nat?.bounds&&stageAvailable(s)});
    if(regionIdx.length){
      const group=document.createElement('optgroup');
      group.label=label('region');
      for(const i of regionIdx){
        const [a,b,c,d]=STAGES[i].nat.bounds;
        const pts=[[a,b],[c,b],[a,d],[c,d]].map(([x,z])=>{
          const [lon,lat]=nationAeqdToGeo(x,-z,NZ_AEQ);
          const [east,north]=nationGeoToUtm(lon,lat,0,true,173);
          return RallyRuntime.gridPoint(east+1100000,north);
        });
        const u=pts.map(p=>p[0]),v=pts.map(p=>p[1]);
        rects['r'+i]=[Math.min(...u),Math.min(...v),Math.max(...u),Math.max(...v)];
        group.append(new Option(t('nz.'+STAGES[i].nat.id),'r'+i));
      }
      area.add(group);
    }
    area.add(new Option(label('all'),'all'));
    enhanceMenuChoices(dialog);
    dialog.showModal();
    scan();
  };
  area.onchange=()=>scan();
  action.onclick=()=>reader?scan('paused'):['db','index'].includes(state.status)?scan():download();
  dialog.onkeydown=e=>e.stopPropagation();
  el('clear').onclick=()=>{
    if(reader)return;
    const {d,grid,add,show}=padSheet(label('clear'));
    grid.before(controlsNode('p','',label('confirm')));
    add(t('common.cancel'),()=>{});
    add(label('clear'),clearCache).classList.add('danger');
    show();
  };
  async function clearCache(){
    if(reader||!dialog.open)return;
    stop();
    state.status='scan';
    render();
    try{await jidb.edit(store=>store.clear());scan()}
    catch{state.status='db';render()}
  }
  el('close').onclick=()=>dialog.close();
})();
