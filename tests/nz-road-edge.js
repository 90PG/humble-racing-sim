// Executed in the production NZ page by nz-housing-web.py. Use the final
// perimeter, including simplified curved sections and merged junctions.
()=>{
  const {track,car}=game,{x,z}=car.position,S=track.samples,seen=new Set();
  const gaps=[],contacts=[];
  let missing=0,penetrations=0,over30=0,contactOver30=0;
  function edge(i,ax,ay,az,bx,by,bz){
    const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
    const count=Math.ceil(length/.22);
    for(let j=0;j<count;j++){
      const f=(j+.5)/count,u=ax+f*dx,v=az+f*dz,y=ay+f*(by-ay);
      if(Math.hypot(u-x,v-z)>157)continue;
      const ground=tileHeightAt(u,v),nx=-.025*dz/length,nz=.025*dx/length;
      const inside=contactHeight(u+nx,v+nz,i,y),outside=contactHeight(u-nx,v-nz,i,y);
      if(![ground,inside,outside,y].every(Number.isFinite)){missing++;continue}
      const gap=y-ground,jump=Math.abs(inside-outside);
      if(gap<-.001)penetrations++;
      if(gap>.03)over30++;
      if(jump>.03)contactOver30++;
      gaps.push(gap);
      contacts.push(jump);
    }
  }
  const pin=(s,d)=>{
    const w=cityOuterHalfWidth(s,d),u=s.p.x+s.r.x*w*d,v=s.p.z+s.r.z*w*d;
    return [u,cityRoadHeight(s,u,v)-cityShoulderDrop(w-s.w*.5),v];
  };
  for(const i of citySamplesNear(x,z,225,[])){
    const s=S[i],r=track.roads[s.road];
    if(s.deck||r.structure!==0||i>=r._end)continue;
    if(s.patch){
      if(seen.has(s.patch))continue;
      seen.add(s.patch);
      const a=s.patch.sides;
      for(let k=0;k<a.length;k+=6)edge(i,...a.subarray(k,k+6));
    }else{
      const b=S[i+1];
      let a=s;
      for(const c of [...(s.between?.(b)||[]),b]){
        for(const side of [-1,1])edge(i,...pin(a,side),...pin(c,side));
        a=c;
      }
    }
  }
  function mm(values){
    values.sort((a,b)=>a-b);
    const at=p=>Math.round(10000*values[Math.floor((values.length-1)*p)])/10;
    return {min:at(0),median:at(.5),p95:at(.95),p99:at(.99),max:at(1)};
  }
  return {count:gaps.length,gapMm:mm(gaps),contactMm:mm(contacts),missing,penetrations,over30,contactOver30};
}
