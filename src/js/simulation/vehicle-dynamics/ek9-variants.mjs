import {ek9Mesh,ek9Roofline,ek9SideGlass} from './ek9-mesh.mjs';
import {withEk9Badges} from './ek9-badges.mjs';

// GF-EK9 front clip, in mm. Move shared vertices of the exported E-EK9
// shell so the headlight, wing and hood seams stay closed on both sides.
function facelift(xyz){
  const set=(i,x,y,z)=>xyz.splice(3*i,3,x,y,z);
  const pair=(i,j,x,y,z)=>{set(i,x,y,z);set(j,-x,y,z);};
  // Sharper inside corner, swept brow and a lower hood edge.
  // Keep the cuts on the two original carrier planes in docs/model.py.
  const lamp=(i,j,x,y)=>pair(i,j,x,y,Math.min(2250-.52*x,2903-1.56*x)-.57*(y-550));
  const fold=653/1.04;
  lamp(4,7,361,546);
  lamp(8,9,393,514);
  lamp(126,125,389,579);
  lamp(171,14,463,630);
  lamp(169,170,fold,540);
  lamp(172,173,fold,662);
  lamp(17,18,755,541);
  lamp(16,19,775,558);
  lamp(5,6,152/.44,620);
  set(1,0,619,2058.67);
  // Upper grille follows the centre panel between the lamps.
  set(283,0,519,2119);
  set(284,0,604,2072);
  pair(267,270,322,604,2049);
  pair(269,271,292,546,2080);
  pair(268,272,247,519,2102);
  // Extend the bumper by 5 mm. The chin projects under the new intake.
  set(54,0,499.5,2175);
  set(72,0,226,2135);
  set(83,0,158,2170);
  pair(73,58,385,496,2130);
  pair(74,75,385,226,2091);
  pair(81,82,385,158,2126);
  pair(84,85,580,158,2068);
  pair(86,88,741,158,1930);
  // Wider, deeper trapezoid with separate outboard blanking panels.
  set(273,0,244,2141);
  set(275,0,406,2165);
  pair(274,276,385,406,2120);
  pair(285,286,385,244,2097);
  pair(277,280,524,265,2054);
  pair(278,282,494,389,2083);
  pair(279,281,464,406,2094);
  pair(287,288,497,244,2058);
}

function shell(late){
  const mesh=withEk9Badges(ek9Mesh,late);
  const {xyz}=mesh;
  if(late){
    facelift(xyz);
    mesh.grille=mesh.grille.slice();
    for(const side of [1,-1]){
      const point=(x,y,z)=>xyz.push(side*x,y,z)/3-1;
      const a=point(593,256,2022),b=point(699,256,1938);
      const c=point(674,365,1975),d=point(605,365,2029);
      mesh.grille.push(...(side>0?[a,b,c,a,c,d]:[a,c,b,a,d,c]));
    }
  }
  // Clip the lens band to each original tail triangle. Offset the overlay
  // along both axes to keep it visible around the corner of the quarter panel.
  mesh.indicator=[];
  for(let i=0;i<mesh.tail.length;i+=3){
    let polygon=mesh.tail.slice(i,i+3).map(k=>xyz.slice(3*k,3*k+3));
    for(const [height,sign] of [[762,1],[817,-1]]){
      const clipped=[];
      polygon.forEach((a,j)=>{
        const b=polygon[(j+1)%polygon.length];
        if(sign*(a[1]-height)>=0)clipped.push(a);
        if((a[1]-height)*(b[1]-height)<0){
          const t=(height-a[1])/(b[1]-a[1]);
          clipped.push(a.map((v,k)=>v+t*(b[k]-v)));
        }
      });
      polygon=clipped;
    }
    const p=polygon.map(([x,y,z])=>xyz.push(x+Math.sign(x)*1.5,y,z-2)/3-1);
    for(let j=2;j<p.length;j++)mesh.indicator.push(p[0],p[j-1],p[j]);
  }
  return mesh;
}

const early=shell(false),late=shell(true);
export function civicEk9Shape(facelift,race){
  return {
    mesh:facelift?late:early,rimColor:race?0x414447:0xf1eee3,
    indicatorColor:facelift?0xe4ebed:0xf18a20,
    sill:.158,archLiners:true,paintRoughness:.48,
    body:[[-2.01,0,.588],[-1.5,.8475,.849],[1.48884,.8475,.71151],[facelift?2.175:2.17,0,.4995]],
    cabin:[[.846656,.78501,-1.48,.778,.78225,.95504],[1.36,.59199,-.861,-.186,.6082,1.355]],
    windscreen:[.894,.711,1.04,1.36,.535,.245],
    roofline:ek9Roofline,sideGlass:ek9SideGlass,
    headCenter:[.56,.591,1.938],rearIndicator:[.706,.772,-1.823]
  };
}
