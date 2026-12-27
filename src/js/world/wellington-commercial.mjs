// Approximate shopping precinct boundaries, in Wellington local UTM metres.
// Building outlines come from the streamed parcels, never from these rings.
const precincts=[
  // Quays
  [[-85,-457],[-26,-500],[155,-435],[135,-379],[203,-415],[260,-388],[233,-323],[256,-265],[243,-179],[276,-70],[232,-32],[177,-82],[144,-202],[114,-175],[80,-73],[110,-65],[68,28],[-20,216],[-85,214],[-179,201],[-137,122],[-107,134],[-94,106],[-159,88],[-131,38],[-70,60],[-73,11],[-88,9],[-66,-50],[-111,-47],[-149,-268],[-127,-398],[-83,-393],[-91,-356],[-61,-356],[-48,-424]],
  // Willis
  [[-178,270],[-135,288],[-98,194],[-27,210],[11,267],[-40,454],[-81,548],[-78,641],[-202,609],[-198,594],[-242,573],[-244,498],[-212,494],[-197,488],[-243,472],[-203,411],[-233,401],[-209,340],[-183,352],[-162,310]],
  // Cuba
  [[-34,452],[79,544],[126,381],[164,416],[119,532],[150,565],[179,506],[223,527],[200,599],[251,630],[226,669],[233,660],[92,815],[73,809],[65,848],[2,828],[-28,915],[26,920],[1,964],[-49,944],[-97,1096],[-95,1148],[-120,1213],[-226,1183],[-138,935],[-146,927],[-116,848],[-92,783],[-118,777],[-131,763],[-175,742],[-181,757],[-229,724],[-171,634],[-128,637],[-91,654],[-69,675],[-48,650],[-76,630],[-54,586],[-95,565]],
  // Manners
  [[-44,448],[8,295],[118,394],[68,546]],
  // Courtenay and Cable
  [[239,665],[289,594],[318,520],[357,551],[394,568],[421,513],[536,549],[547,624],[693,681],[666,718],[609,696],[671,748],[622,872],[586,895],[582,923],[489,897],[438,907],[407,982],[377,969],[356,1024],[239,982],[264,942],[303,952],[322,934],[261,903],[259,852],[255,854],[254,804],[217,790],[203,752]],
  // Wakefield
  [[120,374],[145,281],[186,282],[199,366],[153,408]],
];

function contains(ring,x,z){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))hit=!hit;
  }
  return hit;
}

export function wellingtonPrecinct(x,z,national){
  if(national){
    // Inverse local linearisation of cityToNation at Civic Square.
    const u=x-165290.54,v=z+21880.36;
    x=1.0003*u+.04836*v;
    z=-.04841*u+.9964*v;
  }
  if(x< -300||x>750||z< -520||z>1300)return null;
  const index=precincts.findIndex(ring=>contains(ring,x,z));
  return index<0?null:['quay','willis','cuba','manners','courtenay','wakefield'][index];
}

// Clockwise rings have their exterior to the left. Limit projecting verandas
// to street-facing edges with room between the shop and the carriageway.
export function shopFronts(x,z,points,roads){
  return points.map((p,i)=>{
    const q=points[(i+1)%points.length],dx=q.x-p.x,dz=q.y-p.y,len=Math.hypot(dx,dz);
    if(len<3)return 0;
    const u=dx/len,v=dz/len;
    let nearest=Infinity;
    for(const {p:road,w} of roads){
      const a=road.x-x-p.x,b=road.z-z-p.y;
      const along=a*u+b*v,out=b*u-a*v;
      if(out>0&&along>=-3&&along<=len+3)nearest=Math.min(nearest,out-w*.5);
    }
    return nearest<14?Math.max(.08,Math.min(2.25,nearest-.45)):0;
  });
}
