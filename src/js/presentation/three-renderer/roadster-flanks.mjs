// NA/NB pressed panels. X is half-width, Y height and Z points forward.
import {lerp} from '../../simulation/math.mjs';
import {carQuad} from './car-mesh-kit.mjs';
import {carBodySideWidth,wheelWell} from './car-profiles.mjs';

// The rear elevation sees the high centre of the deck. The weatherstrip
// sits on the lower outboard edges, above the rear wheel shoulders.
export function buildRoadsterDeck(paint,{deckCrown:[x,h],deckEnd},sections,axle){
  const [tail,arch,seat]=sections.slice(axle-1,axle+2);
  const z=arch[0][2],right=[x,h,z],left=[-x,h,z];
  if(deckEnd){
    // Continue the crease at each side of the NA boot lid to the
    // generated rear clip. The flanking quads share its cross slope.
    const end=sections[axle-2],rearRight=[...deckEnd,end[0][2]],rearLeft=[-rearRight[0],rearRight[1],rearRight[2]];
    carQuad(paint,rearRight,rearLeft,left,right);
    carQuad(paint,right,tail[0],end[0],rearRight);
    carQuad(paint,left,rearLeft,end[1],tail[1]);
  }else carQuad(paint,tail[0],tail[1],left,right);
  carQuad(paint,right,left,seat[1],seat[0]);
  for(const [a,b] of [[tail,arch],[arch,seat]]){
    paint.push(...a[0],...right,...b[0],...a[1],...b[1],...left);
  }
}

export function buildRoadsterFlanks(paint,trim,shape,spec,belt,rearAxle,frontAxle,sidePoint,panel){
  const {sill,frontSill,rearSill,sideTaper,roadsterFlank:flank}=shape;
  const mirror=([x,y,z])=>[-x,y,z];
  const pair=(out,a,b,c,d)=>{
    carQuad(out,a,b,c,d);
    carQuad(out,mirror(a),mirror(d),mirror(c),mirror(b));
  };
  const floor=(a,b)=>carQuad(trim,mirror(a),a,b,mirror(b));
  const trimTri=(a,b,c)=>trim.push(...a,...b,...c,...mirror(a),...mirror(c),...mirror(b));
  function lineArch(opening,inside,crown){
    // The fender ends at the wheel opening. The liner shares that edge.
    // A turned tyre needs the full height behind both shoulders of the arch.
    const a=opening[0],b=opening.at(-1),peak=flank.frontArch?Math.max(...opening.map(p=>p[1]))+.01:opening[crown][1];
    // Turn the feet of the liner into the floor, clear of the tyre.
    const near=[inside,a[1],a[2]-.012],far=[inside,b[1],b[2]+.012];
    const top=[inside,peak,a[2]],back=[inside,peak,b[2]];
    trimTri(a,near,top);
    for(let i=0;i<crown;i++)trimTri(opening[i],top,opening[i+1]);
    pair(trim,opening[crown],top,back,opening[crown+1]);
    for(let i=crown+1;i<opening.length-1;i++)trimTri(opening[i],back,opening[i+1]);
    trimTri(b,back,far);
    pair(trim,far,back,top,near);
    floor(b,far);
    floor(far,near);
    floor(near,a);
  }

  const marker=[];
  const cowl=belt.findIndex(p=>p[2]===shape.cockpit[1]);
  function arch(front){
    const sign=front?1:-1,index=front?frontAxle:rearAxle;
    const wing=belt[index],door=belt[front?cowl:index+1],end=belt[index+sign];
    const [width,high,z]=wing;
    const tip=front?belt.at(-1):belt[0],low=front?frontSill:rearSill;
    const {radius,reach,inside}=wheelWell(spec,front?0:1);
    const hub=radius-(spec.rideLift||0),rise=radius+(shape.archGap??.052);
    const span=Math.max(rise,reach+shape.archMargin);
    const extent=flank.archSpan??Math.min(Math.abs(tip[2]-z)-.005,span);
    const at=u=>z-sign*extent*u;
    const rocker=flank.door.map(([x,y,u=.975])=>[x,y,at(u)]);
    // The sill runs straight between the axles even when the front wing rolls lower.
    const [baseWidth,baseHeight]=flank.frontArch?belt[rearAxle]:wing;
    rocker.push([carBodySideWidth(baseWidth,baseHeight,sill,sideTaper)-shape.rockerInset,sill,rocker.at(-1)[2]]);
    const knee=front&&flank.doorKnee?flank.doorKnee:rocker[0],kneeZ=knee[2];

    // The inner wing goes through the belt, the door corner and the arch foot.
    // Intersect it with the outer wing at the crown of the wheel opening.
    const [x0,y0,z0]=door.map((v,i)=>v-wing[i]);
    const [x1,y1,z1]=knee.map((v,i)=>v-wing[i]);
    const det=y0*z1-y1*z0;
    const rake=(x0*z1-x1*z0)/det,sweep=(y0*x1-y1*x0)/det;
    const [archRake,outerSweep]=!front&&flank.rimSlope
      ? flank.rimSlope
      : [sideTaper,(end[0]-width-sideTaper*(end[1]-high))/(end[2]-z)];
    const inner=(y,d)=>[width+rake*(y-high)+sweep*(d-z),y,d];
    if(front){
      // When a side lamp spans a crease, split it at the chord so it
      // keeps 1.6 mm clearance over each of the painted planes.
      const [d,h,n]=flank.repeater,r=.024;
      const slope=(door[2]-kneeZ)/(door[1]-knee[1]);
      const offset=(kneeZ+slope*(h-knee[1])-d)/Math.hypot(1,slope);
      const cut=Math.abs(offset)<r?Math.asin(offset/r):null;
      const row=Array.from({length:n},(_,i)=>{
        let a=i*2*Math.PI/n;
        // For an even ring, vertices 0 and n/2 lie on the chord.
        // Space the intervening vertices evenly on each circular arc.
        if(cut!==null)a+=Math.atan(slope)+cut*(Math.abs(4*i/n-2)-1);
        const y=h+r*Math.cos(a),s=d+r*Math.sin(a);
        const t=(y-knee[1])/(door[1]-knee[1]);
        const x=s>lerp(kneeZ,door[2],t)?inner(y,s)[0]:lerp(knee[0],door[0],t);
        return [x+.0016,y,s];
      });
      for(let i=2;i<row.length;i++)marker.push(...row[0],...row[i-1],...row[i],
        ...mirror(row[0]),...mirror(row[i]),...mirror(row[i-1]));
    }
    const crown=hub+rise;
    const tilt=(archRake-rake)/(sweep-outerSweep);
    if(flank.frontArch){
      // Intersect the crease with the elliptical opening so the
      // two planes share a vertex either side of the axle.
      const k=tilt*rise/extent,b=(high-hub)/rise;
      const h=hub+rise*(k*k*b+Math.sqrt(1+k*k*(1-b*b)))/(1+k*k);
      const join=inner(h,z+tilt*(h-high));
      const crest=inner(hub+.862*rise,at(.536)),corner=inner(hub+.698*rise,at(.735));
      const cap=front?[]:[inner(hub+.968*rise,at(.325))];
      panel([...(front?belt.slice(cowl,index+1):[door,wing]),join,...cap,crest,corner,knee]);
      const outer=(d,y)=>[width+archRake*(y-high)+outerSweep*(d-z),y,d];
      const peak=outer(z,crown),brow=outer(at(-.25),hub+.975*rise);
      const opening=[...rocker.slice().reverse(),corner,crest,...cap,join,peak,brow];
      if(front){
        // The last shoulder station ends on the arch. Continue the liner
        // along the exact edges cut by the wing and the apron in Blender.
        panel([wing,end,brow,peak,join]);
        opening.push(end,...flank.frontArch);
        opening.reverse();
      }else{
        // Both NA trims use the same rim, shoulder and lamp shelf.
        // The liner follows the painted edge of the opening.
        const {joint,lip,arc,turn,foot,start,shelf,bend,base}=flank.quarter;
        panel([wing,joint,lip,brow,peak,join]);
        panel([wing,end,start,joint]);
        panel([joint,start,arc,lip]);
        panel([start,turn,arc]);
        panel([end,tip,shelf,start]);
        panel([start,shelf,bend,turn]);
        panel([bend,base,foot,turn]);
        opening.push(lip,arc,turn,foot);
        floor(base,foot);
      }
      lineArch(opening,inside,opening.indexOf(peak));
      if(knee!==rocker[0]){
        // Bring the flare back to the door behind the repeater. Keep the
        // belt straight and retain the original arch foot on the liner.
        panel([corner,knee,rocker[0]]);
        panel([knee,rocker[0],rocker[1]]);
        rocker[0]=knee;
      }
      return rocker;
    }
    const join=inner(crown,z+tilt*(crown-high));
    // The crease crosses the crown off centre. Preserve that intersection
    // while keeping both ends of the flat centred over the wheel.
    const halfCrown=.27*extent,diagonal=.745;
    const crest=inner(crown,z-sign*halfCrown);
    const corner=inner(hub+diagonal*rise,z-sign*diagonal*extent);
    const fender=front?belt.slice(cowl,index+1):[door,wing];
    panel([...fender,join,crest,corner,knee]);

    const outer=[
      sidePoint([z+sign*halfCrown,crown]),
      sidePoint([z+sign*diagonal*extent,hub+diagonal*rise]),
      sidePoint([z+sign*extent,hub+.30*rise]),
      sidePoint([z+sign*extent,low])
    ];
    const base=sidePoint([tip[2],low]);
    // The extra NB shoulder section ends on the straight rear belt.
    const rail=front?[wing,tip]:belt.slice(0,index+1).reverse();
    panel([...rail,base,...outer.slice().reverse(),join]);

    const opening=[...rocker.slice().reverse(),corner,crest,join,...outer];
    if(front)opening.reverse();
    lineArch(opening,inside,opening.indexOf(front?outer[0]:join));
    if(front)floor(opening[0],base);
    else floor(base,opening.at(-1));
    return rocker;
  }

  const back=arch(false),front=arch(true);
  panel([...belt.slice(rearAxle+1,cowl+1),front[0],back[0]]);
  for(let i=1;i<back.length;i++)pair(paint,back[i-1],front[i-1],front[i],back[i]);
  floor(back.at(-1),front.at(-1));
  return marker;
}
