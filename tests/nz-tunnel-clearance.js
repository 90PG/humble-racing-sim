// Test what was actually built, including retaining walls and adjacent bores.
// The terrain height alone cannot show a vertical triangle across an entrance.
({ids,full=false})=>{
  const {track:t}=game,S=t.samples,report=[];
  for(const id of ids){
    const r=t.roads.find(road=>road.id===id);
    // A finer survey can explicitly classify a covered surface way as open.
    const surface=!!(full&&r?.datum&&r.structure===0&&NZ_COVERED_WAYS.has(id));
    if(!r?.boreEnds&&!surface)throw Error('missing tunnel '+id);
    const start=S[r._start],end=S[r._end],distance=end.length-start.length;
    const centres=[start];
    if(full)for(let j=r._start+1;j<r._end;j++){
      if(S[j].length-centres.at(-1).length>180)centres.push(S[j]);
    }
    centres.push(end);
    for(const {p} of centres){
      const radius=Math.min(150,distance*.5+30);
      streamBuildNow(stream,p.x,p.z,radius,cityLocalChunks(p.x,p.z,radius+10));
    }
    game.scene.updateMatrixWorld(true);
    const meshes=[];
    for(const tile of stream.tiles.values())for(const m of tile.meshes||[]){
      if(m.visible)meshes.push(m);
    }
    for(const {ctx} of stream.chunks.values())ctx.group.traverse(o=>{
      if(o.visible&&(o.userData?.roadDeck||o.name?.includes('隧道')))meshes.push(o);
    });
    const ray=new T.Raycaster(),delta=new T.Vector3();
    let checked=0,stations=0,maxContact=0,approachRays=0,approachContacts=0,lintelRays=0;
    // A passage can be clear while its lintel is missing. Shoot through
    // the front face from outside, including just above the soffit.
    const linings=meshes.filter(m=>m.name.includes('隧道衬砌'));
    for(const k of r.boreEnds||[]){
      const s=S[k],inward=s.t.clone().multiplyScalar(k===r._start?1:-1);
      const roof=s.p.y+(r.clearance??CITY_TUNNEL_CLEARANCE);
      let front;
      for(const f of [-.95,-.65,-.3,0,.3,.65,.95])for(const h of [.015,.065,.15,.31]){
        const from=s.p.clone().addScaledVector(s.r,f*s.w*.5).addScaledVector(inward,-.2);
        from.y=roof+h;
        ray.set(from,inward);ray.far=.4;
        const hits=ray.intersectObjects(linings,false).filter(hit=>Math.abs(hit.face.normal.dot(inward))>.95);
        if(!hits.length)throw Error('missing lintel '+[id,k,f,h,from.x,from.y,from.z]);
        if(f===0&&!front)front=hits[0];
        lintelRays++;
      }
      // An apparent straight line with a T-junction can still leak pixels
      // after GPU precision conversion. Check the actual shared edge.
      const origin=s.p.clone().addScaledVector(inward,.1);
      origin.y=roof-.25;
      ray.set(origin,new T.Vector3(0,1,0));ray.far=.5;
      const [ceiling]=ray.intersectObjects(linings,false);
      const vertices=({face,object})=>[face.a,face.b,face.c].map(i=>
        new T.Vector3().fromBufferAttribute(object.geometry.attributes.position,i).applyMatrix4(object.matrixWorld));
      const panel=vertices(front);
      if(!ceiling||vertices(ceiling).filter(v=>panel.some(w=>w.equals(v))).length!==2)
        throw Error('open soffit seam '+[id,k]);
    }
    // Include the uncovered approach, which can cross a terrain tile or
    // building boundary well before the first lined span.
    for(const k of r.boreEnds||[])for(const j of t.junctionBySample.get(k)||[]){
      const rd=t.roads[S[j].road];
      if(!rd.boreApproach)continue;
      for(const dir of [-1,1]){
        for(let n=j;Math.abs(S[n].length-S[j].length)<15;n+=dir){
          const i=Math.min(n,n+dir);
          if(!rd.boreApproach.has(i))break;
          const a=S[i],b=S[i+1],sections=[a,...(a.between?.(b)||[]),b];
          for(let m=1;m<sections.length;m++)for(const f of [-.9,0,.9]){
            const point=s=>new T.Vector3(s.p.x+s.r.x*f*s.w*.5,s.p.y,s.p.z+s.r.z*f*s.w*.5);
            const p=point(sections[m-1]),q=point(sections[m]);
            const height=v=>roadTri(v.x,v.z,a,b,a.w*.5,0,-Infinity,Infinity,true);
            p.y=height(p);q.y=height(q);
            const length=delta.subVectors(q,p).length();
            if(!Number.isFinite(length))throw Error('missing approach '+[id,rd.id,i,f]);
            if(length<.01)continue;
            delta.normalize();
            for(let d=0;d<length;d+=.5){
              const v=p.clone().addScaledVector(delta,d),y=height(v);
              const error=Math.abs(contactHeight(v.x,v.z,i,y)-y);
              if(!Number.isFinite(error)||error>=.02)throw Error('approach contact '+[id,rd.id,i,f,error,v.x,y,v.z]);
              maxContact=Math.max(maxContact,error);
              approachContacts++;
            }
            for(const h of [.26,1.2,Math.min(2.6,(r.clearance??CITY_TUNNEL_CLEARANCE)*.72)]){
              const from=p.clone();from.y+=h;
              ray.set(from,delta);ray.far=length;
              const [hit]=ray.intersectObjects(meshes,false);
              if(hit)throw Error('blocked approach '+[id,rd.id,i,f,h,hit.object.name||hit.object.material?.color?.getHexString(),hit.point.toArray()]);
              approachRays++;
            }
          }
        }
      }
    }
    for(let i=r._start;i<r._end;i++){
      const a=S[i],b=S[i+1];
      if(!full&&Math.min(a.length-start.length,end.length-b.length)>125)continue;
      for(const f of [-.9,0,.9]){
        const point=s=>s.p.clone().addScaledVector(s.r,f*s.w*.5);
        const p=point(a),q=point(b);
        const length=delta.subVectors(q,p).length();
        if(length<.01)continue;
        delta.normalize();
        const roof=r.clearance??CITY_TUNNEL_CLEARANCE;
        for(const height of [.26,1.2,Math.min(2.6,roof*.72),roof-.35]){
          const from=p.clone();from.y+=height;
          ray.set(from,delta);ray.far=length;
          const [hit]=ray.intersectObjects(meshes,false);
          if(hit)throw Error('blocked '+[id,i,f,height,hit.object.name||hit.object.material?.color?.getHexString(),hit.point.toArray()]);
          checked++;
        }
        for(let d=0;d<length;d+=.5){
          const v=p.clone().addScaledVector(delta,d);
          const expected=roadTri(v.x,v.z,a,b,a.w*.5,0,-Infinity,Infinity,true);
          const y=contactHeight(v.x,v.z,i,v.y);
          maxContact=Math.max(maxContact,Math.abs(y-expected));
          stations++;
        }
      }
    }
    const elevations=[];
    if(full&&typeof NZ_PORTAL_SURVEY!=='undefined')for(const k of r.boreEnds||[]){
      const p=S[k].p;
      const fit=NZ_PORTAL_SURVEY.portals.find(([x,z])=>p.x===x&&p.z===z);
      if(fit)elevations.push([fit[2],Math.round(p.y*100)/100]);
    }
    report.push({id,checked,approachRays,lintelRays,stations,approachContacts,maxContact,surface,elevations});
  }
  return report;
}
