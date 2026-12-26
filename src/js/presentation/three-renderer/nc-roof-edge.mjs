// NCEC windscreen upper crease (mm), shared by the three closed roofs.
// Keep the outer corner on the end of the A-pillar as the top moves.
export function ncHeader(){
  return [[0,1245,-42],[506,1229,-47],[591.928,1147.611,-90]];
}

// Approximate 8 mm visible seal in side elevation. The offset turns
// with the edge, from vertical above the glass to horizontal at the jamb.
export function ncSideGlass(opening){
  return opening.map(([x,y,z],i)=>{
    // Start on the rear edge of the fixed quarterlight.
    if(!i)return [x,y,z].map((v,j)=>v+([659.572,988.578,103][j]-v)*.05);
    const prev=opening[i-1],next=opening[i+1]??opening[i];
    const dy=Math.min(0,next[1]-prev[1]),dz=next[2]-prev[2];
    const scale=8/Math.hypot(dy,dz);
    return [x-1,y+dz*scale,z-dy*scale];
  });
}

// Intersect the header-to-jamb line with the first transverse station.
// Continuing that slope makes the leading side panel one plane.
export function ncRailSlope([x,y,z]){
  const [,turn,pillar]=ncHeader();
  const t=(z-turn[2])/(pillar[2]-turn[2]);
  const railX=turn[0]+t*(pillar[0]-turn[0]);
  const railY=turn[1]+t*(pillar[1]-turn[1]);
  return (railX-x)/(y-railY);
}

// Split a narrow strip out of the roof itself. Its leading edge sits
// exactly on the windscreen and the trailing edge belongs to both skins.
export function ncHeaderSeal(header,next){
  return header.map((p,i)=>{
    const q=next[i],t=5/(p[2]-q[2]);
    return p.map((v,j)=>v+(q[j]-v)*t);
  });
}
