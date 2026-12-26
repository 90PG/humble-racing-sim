// Keep the Blender export intact. Both badges share the renderer's red and chrome groups.
export function withEk9Badges(body,late){
  const xyz=body.xyz.slice(),red=[],chrome=[];
  function badge(y,z,slope,width,height,side){
    // Coordinates in mm. Reverse the local X axis on the hatch for outward winding.
    const point=(u,v,lift=0)=>xyz.push(side*u*width/2,y+v*height/2,z+slope*v*height/2+side*lift)/3-1;
    const quad=(a,b,c,d)=>chrome.push(a,b,c,a,c,d);
    const a=point(-.91,-1),b=point(.91,-1),c=point(1,1),d=point(-1,1);
    red.push(a,b,c,a,c,d);
    // The silver H sits just above the enamel.
    const h=(u,v)=>point(u,v,1.5);
    quad(h(-.57,-.72),h(-.30,-.72),h(-.46,.72),h(-.66,.72));
    quad(h(.30,-.72),h(.57,-.72),h(.66,.72),h(.46,.72));
    quad(h(-.37,-.18),h(.37,-.18),h(.40,.10),h(-.40,.10));
  }
  // Centreline planes of the upper grille and the hatch above the plate.
  if(late)badge(561.5,2099,-.55,81,64,1);
  else badge(562.5,2096,-.57,68,50,1);
  badge(895,-1929,.07,78,62,-1);
  return {...body,xyz,red,chrome};
}
