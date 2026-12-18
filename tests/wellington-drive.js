// Exercise the actual wheel contacts and raycast the rendered asphalt independently.
()=>{
  const {track:t,car:c,race,input}=game, S=t.samples;
  const get=id=>t.roads.find(r=>r.id===id);
  const main=get(188317118),out=get(967221220),join=get(967221221);
  const path=(i,j,offset=0)=>Array.from({length:Math.abs(j-i)+1},(_,n)=>{
    const k=i+n*Math.sign(j-i),s=S[k];
    return {k,p:s.p.clone().addScaledVector(s.r,offset)};
  });
  const routes=[];
  const startWay=t.roads[S[c.trackIndex].road].id;
  const bridgeRun=startWay===77452184||startWay===1278463573;
  const roundabout=startWay===19704207;
  if(bridgeRun){
    // Both clip-ons and all four reversible centre lanes, across way joins.
    streamBuildNow(stream,173621,-518047,205,cityLocalChunks(173621,-518047,215));
    const cross=(ways,offset)=>ways.flatMap((id,j)=>{
      const r=get(id);
      return path(j===0?r._end-10:r._start+1,j===ways.length-1?r._start+6:r._end,offset);
    });
    const outside=[77452184,1278463573,1278463574,1278463577,1278461704,1278461705];
    const centre=[623894433,1278463571,1278463575,1278463578,1278461703,1278461706];
    const opposite=[1278461707,1278461702,1278463579,1278463576,1278463572,77452175];
    for(const lane of [-1.85,1.85])routes.push(cross(outside,lane),cross(opposite,lane));
    for(const lane of [-5.4,-1.8,1.8,5.4]){
      const route=cross(centre,lane);
      routes.push(lane<0?route:route.reverse());
    }
  }else if(roundabout){
    // Follow the mapped one-way ring from Helston Road to each other exit.
    const ring=get(17028362),entry=get(startWay);
    const at=t.junctionBySample.get(entry._end).find(k=>S[k].road===ring._ri);
    if(!S[at].patch?.island)throw Error('missing central island');
    const route=[...path(entry._start,entry._end-1),...path(at,ring._end)];
    const append=(list,id)=>{
      const r=get(id);
      if(list.at(-1).p.distanceTo(S[r._start].p)>1)throw Error('disconnected roundabout '+id);
      list.push(...path(r._start+1,r._end));
    };
    for(const [continuation,exit] of [[[],17028523],[[1107888185,966991713],966991716],
        [[818939905,966991714,1107888187],17028638]]){
      for(const id of continuation)append(route,id);
      const drive=route.slice();
      append(drive,exit);
      routes.push(drive);
    }
  }else if(startWay===667793863||startWay===5244435){
    const rd=get(startWay),spur=get(startWay===667793863?191170134:173899906);
    const k=t.junctionBySample.get(spur._start).find(i=>t.roads[S[i].road]===rd);
    const from=path(Math.max(rd._start,k-7),k),to=path(k+1,Math.min(rd._end,k+7));
    const through=[...from,...to],turn=[...from,...path(spur._start+1,spur._start+7)];
    routes.push(through,through.slice().reverse(),turn,turn.slice().reverse());
  }else if([16874874,17268556,5368030].includes(startWay)){
    const entrance=get(16874874),bore=get(17268556),exit=get(5368030);
    routes.push([...path(entrance._end-4,entrance._end-1),...path(bore._start,bore._end),
      ...path(exit._start+1,exit._start+4)]);
  }else if([16708935,340814507,16708916].includes(startWay)){
    const entrance=get(340814507),bore=get(16708935),exit=get(16708916);
    const cross=[...path(entrance._end-5,entrance._end-1),...path(bore._start,bore._end),
      ...path(exit._start+1,exit._end)];
    routes.push(cross,cross.slice().reverse());
  }else if(startWay===685791547){
    const main=get(685791547),link=get(156110099),ramp=get(160567679),exit=get(1189352204);
    routes.push(path(main._start+10,main._start+28,.55));
    for(const [rd,side] of [[main,-1],[link,1]]){
      const approach=rd===link?path(ramp._end-4,ramp._end-1):[];
      routes.push([...approach,...path(rd===link?rd._start:rd._end-14,rd._end),
        ...path(exit._start+1,exit._start+4,side*1.7)]);
    }
  }else if(startWay===121865181){
    const bridge=get(121865181);
    if(t.startIndex-bridge._start<10){
      const approach=get(5184075);
      routes.push([...path(approach._end-10,approach._end),...path(bridge._start+1,bridge._start+7)]);
      routes.push([...path(bridge._start+7,bridge._start),...path(approach._end-1,approach._end-10)]);
      const incoming=get(967221220),through=get(121865183);
      const origin=S[incoming._end];
      streamBuildNow(stream,origin.p.x,origin.p.z,120,cityLocalChunks(origin.p.x,origin.p.z,120));
      for(const branch of [approach,through]){
        const lane=S[branch._start].p.clone().sub(origin.p).dot(origin.r);
        routes.push([...path(incoming._end-6,incoming._end,lane),...path(branch._start+1,branch._start+13)]);
      }
    }else{
      for(const [id,side] of [[121062284,1],[121062289,-1]]){
        const exit=get(id);
        routes.push([...path(bridge._end-6,bridge._end,side*1.7),...path(exit._start+1,exit._end-1)]);
      }
    }
  }else if(startWay===76185419){
    const r=get(76185419);
    routes.push(path(r._start+1,r._end));
  }else if(startWay===117527037){
    routes.push(path(t.startIndex,t.startIndex+18));
  }else{
    for(const [way,offset] of [[121865179,1.7],[805452436,-1.7]]){
      const r=get(way);
      routes.push([...path(r._end-6,r._end),...path(join._start+1,join._end,offset),
        ...path(main._start+1,main._start+7,4.9+offset)]);
    }
    for(const lane of [-1.7,1.7])routes.push([...path(main._start+6,main._start,-4.9-lane),...path(out._start+1,out._start+11,lane)]);
  }
  game.scene.updateMatrixWorld(true);
  const decks=[],slabs=[],kerbs=[];
  game.scene.traverse(o=>{
    if(!o.userData?.roadDeck||o===stream.harbourBridge)return;
    if(o.geometry?.getAttribute('color'))decks.push(o);
    else if(o.geometry?.getAttribute('uv'))kerbs.push(o);
    if(o.material?.color?.getHex()===0xa6a29a)slabs.push(o);
  });
  let truss=null;
  if(bridgeRun){
    const steel=stream.harbourBridge;
    steel.geometry.computeBoundingBox();
    const top=steel.geometry.boundingBox.max.y+steel.position.y;
    let overhead=Infinity,checked=0,span=0;
    const up=new T.Vector3(0,1,0),ray=new T.Raycaster();
    for(const route of routes)for(let j=0;j<route.length-1;j++){
      const {p,k}=route[j],s=S[k];
      for(const lateral of [-1.55,0,1.55])for(let f=0;f<1;f+=.25){
        const pos=p.clone().lerp(route[j+1].p,f).addScaledVector(s.r,lateral);
        ray.set(pos,up);
        const hits=ray.intersectObject(steel,false);
        if(hits.length){overhead=Math.min(overhead,hits[0].distance);span++}
        checked++;
      }
    }
    truss={top,overhead,checked,span};
  }
  const drives=routes.map(route=>{
    const {p:start,k}=route[0], end=route.at(-1).p,forward=end.clone().sub(start);
    forward.y=0;
    const length=forward.length();forward.normalize();
    c.reset(k);c.position.copy(start);
    const first=route[1].p.clone().sub(start);c.yaw=Math.atan2(first.x,first.z);
    c.rb=null;solveVehicleGroundPose(c,0);
    Object.assign(input.state,{throttle:.31,brake:0,steer:0,handbrake:false,reverseRequest:false});
    const wheels=vehicleWheels(c.spec,()=> 'tarmac'),heights=[];
    let misses=0,maxGap=0;
    let progress=0,waypoint=1,hit=0,step=0,samples=0,cameraStep=0,prevCamera;
    const checkCamera=route.some(({k})=>t.roads[S[k].road].boreEnds);
    if(checkCamera)cameraSnap=true;
    const ids=new Set();
    const hairpin=startWay===5244435;
    const junction=hairpin||startWay===667793863||roundabout;
    const speed=bridgeRun?19:hairpin||roundabout?5:9;
    for(let i=0;i<1600&&(junction?end.distanceTo(c.position):length-progress)>2;i++){
      const ahead=roundabout?3.5:Math.min(10,Math.max(hairpin?6.7:5,c.speed*.60));
      input.state.throttle=c.speed<speed?(hairpin?.48:.45):0;input.state.brake=c.speed>speed+(hairpin?.4:1)?.35:0;
      while(waypoint<route.length-1&&route[waypoint].p.distanceTo(c.position)<ahead)waypoint++;
      const delta=route[waypoint].p.clone().sub(c.position),angle=Math.atan2(delta.x,delta.z)-c.yaw;
      input.state.steer=clamp(2*c.spec.wheelbase*Math.sin(angle)/delta.length()/steeringRange(c.spec,Math.abs(c.speed),c.surface)-c.yawRate*.02,-1,1);
      race.update(1/60);
      if(checkCamera){
        updateCamera(1/60);
        const camera=game.camera.position;
        if(prevCamera)cameraStep=Math.max(cameraStep,Math.abs(camera.y-prevCamera.y));
        prevCamera=camera.clone();
      }
      ids.add(t.roads[S[c.trackIndex].road].id);
      progress=c.position.clone().sub(start).dot(forward);
      hit=Math.max(hit,c.impactSpeed);
      const cos=Math.cos(c.yaw),sin=Math.sin(c.yaw);
      wheels.forEach(({x,z},j)=>{
         const px=c.position.x+x*cos+z*sin,pz=c.position.z-x*sin+z*cos;
         const h=contactHeight(px,pz,c.trackIndex,c.refY);
         if(i%4===0){
            samples++;
            const hits=new T.Raycaster(new T.Vector3(px,h+.3,pz),new T.Vector3(0,-1,0),0,.6).intersectObjects(decks,false);
            if(!hits.length)misses++;else maxGap=Math.max(maxGap,Math.abs(hits[0].point.y-h));
         }
         if(i>0)step=Math.max(step,Math.abs(heights[j]-h));
         heights[j]=h;
      });
    }
    input.state.throttle=input.state.steer=0;
    return {misses,maxGap,ids:[...ids],length,progress,remain:end.distanceTo(c.position),hit,step,samples,cameraStep};
  });
  const clearance=[];
  if(drives[0].ids.includes(76185419)){
    const r=get(76185419);
    for(let k=r._start;k<r._end;k++){
      const a=S[k],b=S[k+1];
      for(let f=0;f<1;f+=.2){
        const side=a.r.clone().lerp(b.r,f).normalize();
        for(const offset of [-1.5,0,1.5]){
          const p=a.p.clone().lerp(b.p,f).addScaledVector(side,offset);
          const y=contactHeight(p.x,p.z,k,p.y);
          p.y=y+.15;
          const hits=new T.Raycaster(p,new T.Vector3(0,1,0),0,8).intersectObjects(slabs,false);
          if(hits.length)clearance.push(hits[0].point.y-y);
        }
      }
    }
  }
  // Check rendered terrain triangles at regular intervals on both road
  // edges, in addition to the four tyre paths down the middle.
  const patches=new Set();
  for(const route of routes)for(const {k} of route)if(S[k].patch)patches.add(S[k].patch);
  const probePatch=patch=>{
    const {center,owner}=patch;
    let checked=0,highest=-Infinity,maxContact=0,maxRender=0,missing=0;
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.6);
    for(const g of [patch.asphalt,patch.shoulder]){
      const meshes=g===patch.asphalt?decks:kerbs;
      for(let i=0;i<g.length;i+=9){
        for(let a=0;a<=10;a++)for(let b=0;b<=10-a;b++){
          const at=j=>(g[i+j]*(10-a-b)+g[i+j+3]*a+g[i+j+6]*b)/10;
          const x=center.x+at(0),y=center.y+at(1),z=center.z+at(2);
          const ground=tileHeightAt(x,z);
          if(ground==null){missing++;continue}
          checked++;
          highest=Math.max(highest,ground-y);
          maxContact=Math.max(maxContact,Math.abs(y-contactHeight(x,z,owner,y)));
          // The centroids lie inside the rendered Float32 triangles, even
          // when the exact outside edge rounded to the neighbouring pixel.
          if(a===3&&b===3){
            ray.ray.origin.set(x,y+.3,z);
            const hits=ray.intersectObjects(meshes,false);
            if(!hits.length)missing++;
            else maxRender=Math.max(maxRender,Math.abs(hits[0].point.y-y));
          }
        }
      }
    }
    return {checked,highest,maxContact,maxRender,missing};
  };
  const terrain=[];
  const ways=startWay===685791547?[685791547,160567679,156110099,1189352204]:
    startWay===121865181?[5184075,121865181,121062284,121062289,1028793132,5184076]:
    startWay===76185419?[76185419,156405979]:[];
  for(const way of ways){
    const rd=get(way);
    let highest=-Infinity,checked=0,missing=0;
    for(let i=rd._start;i<rd._end;i++){
      const a=S[i],b=S[i+1];
      for(const side of [-1,1]){
        // The old rectangular shoulder stops here. Probe the full lane
        // here and the curved shoulder triangles themselves in probePatch.
        if(a.patch)patches.add(a.patch);
        for(const fraction of a.patch?[0,.75,.99]:[0,.75,.99,1.08,2]){
          if(fraction===0&&side===-1)continue;
          const edge=s=>s.p.clone().addScaledVector(s.r,side*Math.min(s.w*.5*fraction,cityOuterHalfWidth(s,side)-.02));
          const from=edge(a),to=edge(b);
          for(let k=0;k<24;k++){
            const p=from.clone().lerp(to,k/24),ground=tileHeightAt(p.x,p.z);
            const y=roadTri(p.x,p.z,a,b,a.w*.5,0,-Infinity,Infinity,true);
            if(ground==null||!Number.isFinite(y)){missing++;continue}
            highest=Math.max(highest,ground-y);checked++;
          }
        }
      }
    }
    terrain.push({way,highest,checked,missing});
  }
  return {drives,terrain,truss,patches:Array.from(patches,probePatch),
    clearance:clearance.length?Math.min(...clearance):null};
}
