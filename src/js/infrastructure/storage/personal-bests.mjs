function prefix(stage){
  if(stage?.real)return 'feichi3.v2.circuit.';
  return stage?.km?'feichi3.v2.rallyO.':'feichi3.v2.rally.';
}

function upgradeSuffix({p=0,w=0,b=0,l=0,s=0}={}){
  return p||w||b||l||s ? '.up'+p+'w'+w+'b'+b+'l'+l+'s'+s : '';
}

function validTrajectory(points){
  return Array.isArray(points)&&points.length>2&&points.every((point,i)=>
    Array.isArray(point)&&point.length===5&&point.every(Number.isFinite)&&
    (i===0||points[i-1][0]<=point[0]));
}

function validSplits(times){
  return Array.isArray(times)&&times.every(Number.isFinite);
}

function read(storage,key,valid){
  try{
    const value=JSON.parse(storage.getItem(key));
    return valid(value)?value:null;
  }catch{return null}
}

function writeDetail(storage,key,value){
  try{
    if(value!=null){
      storage.setItem(key,JSON.stringify(value));
      return;
    }
  }catch{ /* A failed write would otherwise leave the previous run's data. */ }
  try{storage.removeItem(key)}catch{}
}

export function createPersonalBests({storage,stageFor,upgradesFor}){
  function key(kind,sid,seed,car){
    const suffix=kind==='medal'?'':upgradeSuffix(upgradesFor(car));
    return prefix(stageFor(sid))+kind+'.'+sid+'.'+seed+'.'+car+suffix;
  }

  function time(sid,seed,car){
    try{
      const value=Number(storage()?.getItem(key('best',sid,seed,car)));
      return Number.isFinite(value)&&value>0?value:null;
    }catch{return null}
  }

  function save(sid,seed,car,total,splits,trajectory){
    if(!Number.isFinite(total)||total<=0)return false;
    const target=storage();
    if(!target)return false;
    // Commit the small primary record first. If it fails, keep the old run intact.
    try{target.setItem(key('best',sid,seed,car),String(total))}
    catch{return false}
    writeDetail(target,key('splits',sid,seed,car),validSplits(splits)?splits:null);
    const points=validTrajectory(trajectory)
      ?trajectory.map(row=>row.map(value=>Math.round(value*1000)/1000)):null;
    writeDetail(target,key('traj',sid,seed,car),points);
    return true;
  }

  // Only generated rally layouts are pruned. Fixed circuits, medals and other
  // stages share this storage and must survive changing a random seed.
  function prune(sid,seed){
    const target=storage();
    if(!target)return;
    const current=prefix(stageFor(sid));
    const obsolete=[];
    try{
      for(let i=0;i<target.length;i++){
        const name=target.key(i);
        const match=/^feichi3\.(?:v2\.)?rallyL?\.(?:best|splits|traj)\.([^.]+)(?:\.(.+))?$/.exec(name);
        if(!match||match[1]!==sid)continue;
        if(!name.startsWith(current)||!match[2]?.startsWith(String(seed)+'.'))obsolete.push(name);
      }
      for(const name of obsolete)target.removeItem(name);
    }catch{ /* Disabled storage does not prevent driving. */ }
  }

  return {
    key,time,save,prune,
    splits:(sid,seed,car)=>read(storage(),key('splits',sid,seed,car),validSplits),
    trajectory:(sid,seed,car)=>read(storage(),key('traj',sid,seed,car),validTrajectory)
  };
}
