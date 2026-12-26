// NA/NB pressed panels. X is half-width, Y height and Z points forward.
import {lerp,clamp} from '../../simulation/math.mjs';
import {carQuad} from './car-mesh-kit.mjs';
import {carBodySideWidth,wheelWell} from './car-profiles.mjs';

// Both breaks have the same u - v. Moving the upper one towards the
// deck and the lower one towards the belt leaves the centre slope intact.
export function shoulderOffsets({shoulder,noseRoll},station){
  const k=lerp(1,noseRoll,clamp(station,0,1));
  return shoulder.map(([u,v],i)=>[lerp(i,u,k),lerp(i,v,k)]);
}

// The rear elevation sees the high centre of the deck. The weatherstrip
// sits on the lower outboard edges, above the rear wheel shoulders.
export function buildRoadsterDeck(paint,{deckCrown:[x,h]},sections,axle){
  const [tail,arch,seat]=sections.slice(axle-1,axle+2);
  const z=arch[0][2],right=[x,h,z],left=[-x,h,z];
  carQuad(paint,tail[0],tail[1],left,right);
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
    const a=opening[0],b=opening.at(-1),peak=opening[crown][1];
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
    const base=sidePoint([tip[2],low]);
    const {radius,reach,inside}=wheelWell(spec,front?0:1);
    const hub=radius-(spec.rideLift||0),rise=radius+(shape.archGap??.052);
    const span=Math.max(rise,reach+shape.archMargin);
    const extent=Math.min(Math.abs(tip[2]-z)-.005,span);
    const kneeZ=z-sign*extent*.975;
    const rocker=flank.door.map(([x,y])=>[x,y,kneeZ]);
    rocker.push([carBodySideWidth(width,high,sill,sideTaper)-shape.rockerInset,sill,kneeZ]);
    const knee=rocker[0];

    // The inner wing goes through the belt, the door corner and the arch foot.
    // Intersect it with the outer wing at the crown of the wheel opening.
    const [x0,y0,z0]=door.map((v,i)=>v-wing[i]);
    const [x1,y1,z1]=knee.map((v,i)=>v-wing[i]);
    const det=y0*z1-y1*z0;
    const rake=(x0*z1-x1*z0)/det,sweep=(y0*x1-y1*x0)/det;
    const outerSweep=(end[0]-width-sideTaper*(end[1]-high))/(end[2]-z);
    const inner=(y,d)=>[width+rake*(y-high)+sweep*(d-z),y,d];
    if(front){
      // The side repeater sits behind the crease on NA, ahead of it on NB.
      // Sample that panel so both generations keep the same 1.6 mm stand-off.
      const [d,h,n]=flank.repeater;
      const row=Array.from({length:n},(_,i)=>{
        const a=i*2*Math.PI/n,y=h+.024*Math.cos(a),s=d+.024*Math.sin(a);
        const t=(y-knee[1])/(door[1]-knee[1]);
        const x=s>lerp(kneeZ,door[2],t)?inner(y,s)[0]:lerp(knee[0],door[0],t);
        return [x+.0016,y,s];
      });
      for(let i=2;i<row.length;i++)marker.push(...row[0],...row[i-1],...row[i],
        ...mirror(row[0]),...mirror(row[i]),...mirror(row[i-1]));
    }
    const crown=hub+rise;
    const join=inner(crown,z+(sideTaper-rake)*(crown-high)/(sweep-outerSweep));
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
    if(front&&end!==tip){
      // NA bonnet has a second plane forward of the axle.
      const [a,b]=outer,d=end[2];
      const split=sidePoint([d,lerp(a[1],b[1],(d-a[2])/(b[2]-a[2]))]);
      panel([wing,end,split,a,join]);
      panel([end,tip,base,...outer.slice(1).reverse(),split]);
      outer.splice(1,0,split);
    }else if(!front&&Math.abs(end[2]-outer[2][2])<1e-6){
      // The longer NA6 overhang changes the sweep here. End the two
      // panels on the same vertical edge above the foot of the wheel arch.
      const [a,b,c,d]=outer;
      panel([wing,end,c,b,a,join]);
      panel([end,tip,base,d,c]);
    }else{
      // The extra NB shoulder section ends on the straight rear belt.
      const rail=front?[wing,tip]:belt.slice(0,index+1).reverse();
      panel([...rail,base,...outer.slice().reverse(),join]);
    }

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
