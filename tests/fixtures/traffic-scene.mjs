// Installed verbatim in a browser so a queue can be replayed with its actual
// controls, full routes, waiting permissions and human obstacles.
export function installTrafficScenes(){
  window.captureTrafficScene=({cars,players,track,tick})=>{
    const fields=['id','tripId','type','x','y','z','at','ptr','yaw','pitch','fx','fz','speed','limit','halfWidth','halfLength',
      'rearLength','trailer','still','waited','waitAt','reason','leaderId','gap','target','controlGap','controlSpeed','pace',
      'cap','caution','haltAt','haltUntil','busLine','impact','previousYield','clearUntil','clearPast','mergePass',
      'crossPast','nextSweep','checkExitAt','checkLinkAt','tailCheckAt','spaceCheckAt','nodeCheckAt',
      'blockedFor','retryPassAt','overtake','ringCheckAt','residentId','profileId','basePace'];
    const pick=(object,keys)=>Object.fromEntries(keys.filter(key=>object[key]!==undefined).map(key=>[key,object[key]]));
    const roadKeys=['id','label','rank','roundabout','oneway','lanes','w','structure'];
    // A way can have multiple sections on different decks. Driver logic
    // compares road objects by identity, not only by the mapped way ID.
    const roads=new Map();
    function roadFor(road){
      if(!roads.has(road))roads.set(road,{...pick(road,roadKeys),sectionKey:roads.size});
      return roads.get(road);
    }
    const edgeKeys=['from','to','dir','lane','lanes','index','start','end','origin','length','limit','fx','fz'];
    const nodeKeys=['id','at','point','width','turn','rank','fx','fz','offset','skew','setback','entering','leaving','circulating','exit'];
    const rows=cars.map(c=>{
      const p=c.path,edges=p.edges,indices=new Map(edges.map((e,i)=>[e,i]));
      const path={length:p.length,deadEnd:p.deadEnd,changes:p.changes,signs:p.signs,
        points:p.points.map(q=>[q.x,q.y,q.z,q.at,indices.get(q.edge),q.cap,q.fastCap,q.safetyCap]),
        edges:edges.map(e=>({...pick(e,edgeKeys),road:roadFor(e.road)})),
        nodes:p.nodes.map(n=>({...pick(n,nodeKeys),edge:indices.get(n.edge),sign:p.signs.indexOf(n.sign)}))};
      const saved={...pick(c,fields),path,edge:indices.get(c.edge)};
      if(c.tailPass)saved.tailPass={...pick(c.tailPass,['until','x','z']),waiting:c.tailPass.waiting.id};
      if(c.turnSpace)saved.turnSpace={...pick(c.turnSpace,['stop','until']),car:c.turnSpace.car.id,
        straddled:c.turnSpace.car.path.nodes.indexOf(c.turnSpace.straddled)};
      if(c.nodeSpace)saved.nodeSpace={...pick(c.nodeSpace,['start','stop','until','phase','elapsed','x','z']),car:c.nodeSpace.car.id,
        straddled:c.nodeSpace.car.path.nodes.indexOf(c.nodeSpace.straddled),
        giveWay:c.nodeSpace.car.path.signs.indexOf(c.nodeSpace.giveWay)};
      if(c.linkWait)saved.linkWait={at:c.linkWait.at,node:p.nodes.indexOf(c.linkWait.node)};
      return saved;
    });
    const ways=new Set(cars.flatMap(c=>c.path.edges.map(e=>e.road.id)));
    const scene={format:'traffic-scene-1',tick,cars:rows,players,
      crossingRoads:players.filter(p=>p.crossing&&track.roads[p.crossing.exit]).map(p=>
        [p.crossing.exit,roadFor(track.roads[p.crossing.exit])]),
      // Both a single window and the merged graph index heads by Set.
      signals:[...(track.signalStops||[])].filter(([id])=>ways.has(id)).map(([id,heads])=>[id,[...heads]]),
      reports:[...(track.reports?.segments||[])]};
    return JSON.parse(JSON.stringify(scene,(_,value)=>typeof value==='number'&&!Number.isFinite(value)?'@'+value:value));
  };
}

export function restoreTrafficScene(input){
  const data=JSON.parse(JSON.stringify(input),(_,value)=>typeof value==='string'&&/^@(-?Infinity|NaN)$/.test(value)?Number(value.slice(1)):value);
  if(data.format!=='traffic-scene-1')throw Error('Unsupported traffic scene');
  for(const [way,heads] of data.signals){
    if(!Array.isArray(heads))throw Error('Missing signal heads for way '+way+' in old recording');
  }
  const roads=new Map();
  function restoreRoad(road){
    const key=road.sectionKey??road.id;
    if(!roads.has(key))roads.set(key,road);
    return roads.get(key);
  }
  const cars=data.cars.map(c=>{
    const p=c.path;
    for(const e of p.edges)e.road=restoreRoad(e.road);
    p.points=p.points.map(([x,y,z,at,edge,cap,fastCap,safetyCap])=>({x,y,z,at,edge:p.edges[edge],cap,fastCap,safetyCap}));
    p.nodes=p.nodes.map(n=>({...n,edge:p.edges[n.edge],sign:p.signs[n.sign]}));
    c.edge=p.edges[c.edge];
    return c;
  });
  const byId=new Map(cars.map(c=>[c.id,c]));
  for(const c of cars){
    if(c.tailPass)c.tailPass={...c.tailPass,path:c.path,waiting:byId.get(c.tailPass.waiting)};
    if(c.turnSpace){
      const car=byId.get(c.turnSpace.car);
      c.turnSpace={...c.turnSpace,path:c.path,lane:car.path,car,straddled:car.path.nodes[c.turnSpace.straddled]};
    }
    if(c.nodeSpace){
      const car=byId.get(c.nodeSpace.car);
      c.nodeSpace={...c.nodeSpace,path:c.path,lane:car.path,car,straddled:car.path.nodes[c.nodeSpace.straddled],
        giveWay:car.path.signs[c.nodeSpace.giveWay]};
    }
    if(c.linkWait)c.linkWait={...c.linkWait,path:c.path,node:c.path.nodes[c.linkWait.node]};
  }
  const crossingRoads=[];
  for(const [index,road] of data.crossingRoads||[]){
    crossingRoads[index]=restoreRoad(road);
  }
  const track={roads:crossingRoads,signalStops:new Map(data.signals),reports:{segments:new Map(data.reports)}};
  return {cars,players:data.players,track,tick:data.tick};
}
