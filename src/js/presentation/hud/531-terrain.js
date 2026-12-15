// NZ only. Each scan snapshots committed tiles, including previous drives.
;(()=>{
  const el=id=>document.getElementById('dem-'+id);
  const dialog=el('dialog'),area=el('area'),action=el('start'),bar=el('progress');
  const label=id=>t('dem.'+id);
  const size=n=>!Number.isFinite(n)?'—':n>=1e9?(n/1e9).toFixed(2)+' GB':n?Math.ceil(n/1e5)/10+' MB':'0 MB';
  const tileBytes=512*512*2;
  let index,center,state,reader,epoch=0;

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
    area.disabled=!!reader;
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
    stop();
    const token=epoch,config=window.NZ_DEM8;
    state={status:'scan',total:0,missing:0,network:0};
    render();
    try{
      index??=JSON.parse(await window.gzCachedText(config.index));
      if(token!==epoch)return;
      const rows=RallyRuntime.demPlan(index,area.value==='all'?null:center,Number(area.value));
      const remote=rows.filter(row=>!config.local[row.block.key]);
      const [keys,estimate]=await Promise.all([
        remote.length?nzDemKeys():new Set(),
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
        const buffer=await reader.remote(row.block,row.source);
        if(token!==epoch)return;
        if(buffer.byteLength!==tileBytes)throw Error('Invalid terrain data');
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
      if(token===epoch)scan();
    }catch(error){
      if(token===epoch)scan(['db','quota'].includes(error.message)?error.message:'failed');
    }
  }
  el('open').onclick=()=>{
    const stage=STAGES[homeStage],mark=stage.nation==='nz'&&homeMark;
    const start=mark?[mark.driveX??mark.x,mark.driveZ??mark.z]:stage.nation==='nz'&&stage.nat?.start;
    area.replaceChildren();
    if(start){
      const [lon,lat]=nationAeqdToGeo(start[0],-start[1],NZ_AEQ);
      const [east,north]=nationGeoToUtm(lon,lat,0,true,173);
      center=[east+1100000,north];
      for(const km of [5,20,80])area.add(new Option(label('near')+' · '+km+' km',String(km*1000)));
    }
    area.add(new Option(label('all'),'all'));
    dialog.showModal();
    scan();
  };
  area.onchange=()=>scan();
  action.onclick=()=>reader?scan('paused'):['db','index'].includes(state.status)?scan():download();
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.onclose=stop;
  el('close').onclick=()=>dialog.close();
})();
