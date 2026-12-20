// Pick the closest representation of each stable trip and attach render-only
// LOD data to that original object. Keeping the object identity matters to
// diagnostics and collision bookkeeping that retain references to traffic.
export function trafficLodRows(rows,player,{far=390,fade=650}={}){
  const chosen=new Map();
  for(const row of rows||[]){
    const key=String(row.tripId??row.id);
    const distance=(row.x-player.x)**2+(row.z-player.z)**2;
    const old=chosen.get(key);
    if(!old||distance<old.distance)chosen.set(key,{row,distance});
  }
  const result=[];
  for(const {row,distance} of chosen.values()){
    const metres=Math.sqrt(distance);
    const lod=metres>far?'far':'near';
    const opacity=lod==='near'?1:Math.max(0,Math.min(.78,.78*(1-(metres-far)/fade)));
    row.lod=lod;
    row.lodDistance=metres;
    row.lodOpacity=opacity;
    if(lod==='far'&&opacity<=0)continue;
    result.push(row);
  }
  return result;
}
