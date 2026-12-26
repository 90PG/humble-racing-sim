import {T} from './three-context.mjs';
import {ease} from './soft-top.mjs';

// Half outlines measured in the inclined plane of the window, from the
// centre out and back. The NA vinyl has a long straight lower edge. The
// smaller NB heated glass has a rising sill and much larger lower radii.
const vinyl=[[0,400],[199,398],[333,392],[370,383],[396,365],[413,342],[423,316],
  [471,70],[469,51],[459,33],[443,23],[417,18],[262,15],[0,14]];
const heated=[[0,336],[156,334],[275,328],[313,322],[347,309],[367,282],[383,235],
  [415,114],[417,92],[412,71],[396,52],[372,39],[332,31],[207,20],[0,14]];

function surround(line,width){
  return line.map(([x,h],i)=>{
    if(!x)return [0,h+(i?-width:width)];
    const [a,b]=line[i-1],[c,d]=line[i+1];
    const k=width/Math.hypot(b-d,c-a);
    return [x+(b-d)*k,h+(c-a)*k];
  });
}

// NB brochure, rear defogger detail. The two end loops come back to
// the side conductors. All ten lines use the same rigid pane coordinates.
function demister(surface,strip,point){
  const copper=new T.MeshBasicMaterial({color:0xc4774c,transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide});
  function contact(h){
    const i=heated.findIndex(p=>p[1]<=h);
    const [x,y]=heated[i-1],[u,v]=heated[i];
    return x+(u-x)*(h-y)/(v-y)-24;
  }
  const heights=[285,235,114,101];
  const bar=offset=>heights.map(h=>point(contact(h)+offset,h));
  const wires=strip(bar(10),bar(0));
  function wire(x,y,u,v){
    wires.push([point(x,y+.85),point(u,v+.85),point(u,v-.85),point(x,y-.85)]);
  }
  for(let h=102;h<=284;h+=26)wire(0,h,contact(h),h);
  for(const [h,end] of [[76,102],[310,284]]){
    const w=contact(h)-24;
    wire(0,h,w,h);
    wire(w,h,contact(end),end);
  }
  surface('NB demister',copper,wires);
}

export function fabricWindow({tracks,surface,strip,pane,rubber,cloth},series,landing,end,deck){
  const na=series==='NA',outline=na?vinyl:heated;
  const pitch=na?.617:.62,origin=na?-1110:-1144,sill=na?897:956;
  let baseY,baseZ,rise,run;
  function release(u,travel=0){
    // The NB glass lies flat on the shelf while the bows are still up.
    // Lower it into the well only as the header comes down on top of it.
    const tilt=na?u:ease(u/.56),stow=na?u:ease((u-.54)/.46);
    const angle=pitch*(1-tilt);
    rise=Math.sin(angle);
    run=Math.cos(angle);
    baseY=sill+(deck+17-sill)*tilt-42*stow;
    // The unzipped vinyl first rests on the shelf. The bows then push
    // it down into the well, below the inverted header.
    if(na)baseY+=(landing-90-baseY)*ease((travel-.58)/.42);
    baseZ=origin+(end+34-origin)*tilt-34*stow;
  }
  release(0);
  // NA drops the zipped panel separately. The NB pane, its heating
  // elements and the surrounding fabric all rotate together.
  function point(x,h,canvas=false){
    const p=[x,sill+h*Math.sin(pitch),origin+h*Math.cos(pitch)];
    if(na&&canvas){
      const [,y,z]=p;
      tracks.set(p,(t,v)=>v.set(x,y+(landing-45-y)*t,z+(end-z)*t*.45));
    }else tracks.set(p,(_,v)=>v.set(x,baseY+h*rise,baseZ+h*run));
    return p;
  }
  const edge=surround(outline,na?6:11);
  const frame=edge.map(p=>point(...p)),glass=outline.map(p=>point(...p));
  const hole=na?edge.map(([x,h])=>point(x,h,true)):frame;
  surface(series+' rear seal',rubber,strip(frame,glass));
  surface(series+' rear glass',pane,[glass]);
  if(!na)demister(surface,strip,point);
  // The flat centre panel leaves an actual opening when the NA screen
  // unzips. Join the two sail panels only along the outside of this ring.
  // In-plane intersections with the rear bow and the curved deck.
  // The six outer points are shared with the panels on the other side
  // of the seam. Keep these on the cloth when the vinyl is released.
  const seam=na?[
    [0,451.976],[210,441.785],[501.764,389.871],[529.165,-14],[454.336,6],[0,6]
  ]:[
    [0,413],[210,400.612],[507.95,336.17],[475.15,38.52],[373,-11.54],[0,-11.54]
  ];
  const perimeter=seam.map(([x,h])=>point(x,h,true));
  const [top,topMid,topEdge,sillEdge,sillMid,bottom]=perimeter;
  const faces=[[top,topMid,hole[1],hole[0]],[topMid,topEdge,hole[1]],[topEdge,sillEdge,hole[6]],
    [sillEdge,sillMid,hole.at(-3)],[sillMid,bottom,hole.at(-1),hole.at(-2)]];
  for(let i=2;i<hole.length-1;i++){
    const corner=i<=6?topEdge:i===hole.length-2?sillMid:sillEdge;
    faces.push([corner,hole[i],hole[i-1]]);
  }
  surface(series+' window surround',cloth,faces);
  return {perimeter,release};
}
