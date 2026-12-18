// Authored lanes are applied after regional way deduplication. Rebuilds can
// reverse or split a way, renumber its junctions, or remove a redundant node.
export function joinScenicAccess(site,roads,names,datumRows,terrain){
  const [x,z]=site.lanes[0][0];
  let best=null;
  for(let i=0;i<roads.length;i++){
    const r=roads[i];
    if(r[3]!==0||r[0]!==site.approach&&names[r[1]]!==site.road)continue;
    const p=r[7];
    for(let k=0;k<p.length-4;k+=4){
      const dx=p[k+4]-p[k],dz=p[k+5]-p[k+1],len=dx*dx+dz*dz;
      if(!len)continue;
      let t=Math.max(0,Math.min(1,((x-p[k])*dx+(z-p[k+1])*dz)/len));
      if(Math.min(t,1-t)*Math.sqrt(len)<1)t=Math.round(t);
      const px=p[k]+dx*t,pz=p[k+1]+dz*t,d=Math.hypot(x-px,z-pz);
      if(d>4||best&&best.d<=d)continue;
      best={i,k,t,px,pz,d};
    }
  }
  if(!best)return false;
  const {i,k,t,px,pz}=best;
  const source=roads[i],p=source[7],at=t===1?k+4:k;
  let key=t===0||t===1?p[at+3]:0;
  if(!key){
    key=site.id;
    // Copy only the changed row. Streaming can reuse the original pack.
    const copy=source.slice(),a=copy[7]=p.slice();
    if(t===0||t===1)a[at+3]=key;
    else a.splice(k+4,0,px,pz,p[k+2]+t*(p[k+6]-p[k+2]),key);
    if(datumRows.delete(source))datumRows.add(copy);
    roads[i]=copy;
  }
  // An OSM update may add service lanes inside the hand-traced car park.
  // Only supersede the contained surface roads, never a passing public road.
  const [left,top,right,bottom]=site.lot,host=roads[i];
  const keep=r=>{
    if(r[3]||r[4]<5||r===host)return true;
    const a=r[7];
    for(let j=0;j<a.length;j+=4){
      if(a[j]<left||a[j]>right||a[j+1]<top||a[j+1]>bottom)return true;
    }
    return false;
  };
  let n=0;
  for(const row of roads)if(keep(row))roads[n++]=row;
  roads.length=n;
  const label=names.push(site.name)-1,joins=new Map([[x+','+z,key]]);
  for(const [index,lane] of site.lanes.entries()){
    const flat=[];
    for(const [j,[u,v,y]] of lane.entries()){
      let node=0;
      if(!j||j===lane.length-1){
        const point=u+','+v;
        if(!joins.has(point))joins.set(point,site.id+joins.size);
        node=joins.get(point);
      }
      if(node===key)flat.push(px,pz,terrain(px,pz),key);
      else flat.push(u,v,y??terrain(u,v),node);
    }
    const row=[site.id+index,label,index===0?8:6,0,6,0,2,flat];
    row.scenic=true;
    roads.push(row);
    datumRows.add(row);
  }
  return true;
}
