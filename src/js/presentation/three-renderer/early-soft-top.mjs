// NA / NB manual tops. Axle-centred millimetres as in mx5-windscreens.
import {T} from './three-context.mjs';
import {carFacets,carQuad} from './car-mesh-kit.mjs';
import {ease,softTopController,topSurfaces} from './soft-top.mjs';
import {earlyRoofEdge} from './early-roof-edge.mjs';
import {fabricWindow} from './early-rear-window.mjs';

export function earlySoftTop(cabin,glass,config,cloth,screen){
  Object.assign(cloth,{roughness:.96,metalness:0,side:T.DoubleSide});
  // The uncovered stack shows the underside of the header. The separate
  // snap-on boot in the catalogue is not part of the moving mechanism.
  const stack=new T.Group();
  cabin.add(stack);
  const points=[],lining=[],rows=config.folds.map(([z,x,y])=>[[-x,y,z],[x,y,z]]);
  // The two flaps run forward beside the seats, leaving the centre open.
  // Triangulate them separately so no triangle crosses the front notch.
  const [front,inside,outside,shoulder]=rows;
  carQuad(lining,...front,shoulder[1],shoulder[0]);
  for(const side of [0,1]){
    const flap=[front[side],inside[side],outside[side],shoulder[side]];
    carQuad(points,...(side?flap:flap.reverse()));
  }
  for(let i=4;i<rows.length;i++)carQuad(points,...rows[i-1],rows[i][1],rows[i][0]);
  // Turn the perimeter down into the painted shelf. The header and
  // folded fabric sit above it, so a single sheet leaves a visible gap.
  const edge=[...rows.slice(2).map(row=>row[0]),...rows.slice(2).reverse().map(row=>row[1])];
  const lower=([x,y,z])=>[x*.994,y-36,z+3];
  for(let i=1;i<edge.length;i++){
    const a=edge[i-1],b=edge[i];
    carQuad(lining,a,b,lower(b),lower(a));
  }
  const folded=carFacets(stack,points.map(n=>n/1000),cloth);
  folded.name=config.series+' folded canvas';
  const rail=new T.MeshStandardMaterial({color:0x45484b,metalness:.34,roughness:.5,side:T.DoubleSide});
  const black=new T.MeshStandardMaterial({color:0x121418,roughness:.75,side:T.DoubleSide});
  // The grip and latches sit in the rail, with no second sheet floating
  // above the backing. Keep the same part rigid throughout the motion.
  const cross=[],hardware=[],header=new T.Group();
  const half=config.series==='NA'?540:510;
  const spans=[-half,61-half,-56,56,half-61,half].map(x=>[[x,-48,-70],[x,-36,-146]]);
  for(let i=1;i<spans.length;i++){
    const [a,b]=spans[i-1],[c,d]=spans[i];
    carQuad(i%2?hardware:cross,a,c,d,b);
  }
  carFacets(header,cross.map(n=>n/1000),rail);
  carFacets(header,hardware.map(n=>n/1000),black);
  header.position.set(0,config.landing/1000,-1.105);
  header.rotation.x=-endAngle;
  header.updateMatrix();
  // Return the folded lining to the underside of the parked rail. Its
  // footprint falls on the sloping canvas between the two rear folds.
  const [z0,,h0]=config.folds[3],[z1,,h1]=config.folds[4];
  const rim=[...spans[0],spans.at(-1)[1],spans.at(-1)[0]].map(p=>
    new T.Vector3(...p).multiplyScalar(.001).applyMatrix4(header.matrix).multiplyScalar(1000).toArray());
  const midZ=(rim[0][2]+rim[1][2])/2;
  const foot=([x,,z])=>{
    const d=z+(z<midZ?-18:18);
    return [x*1.036,h0+(d-z0)*(h1-h0)/(z1-z0),d];
  };
  for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length];
    carQuad(lining,a,b,foot(b),foot(a));
  }
  const inner=carFacets(stack,lining.map(n=>n/1000),black);
  // Traffic bakes mesh transforms only, so flatten the two parked parts.
  for(const part of header.children){
    const parked=part.clone();
    parked.geometry=part.geometry.clone().applyMatrix4(header.matrix);
    stack.add(parked);
  }
  return softTopController(cabin,()=>build(glass,config,cloth,header,[folded,inner],screen),stack);
}

const endAngle=Math.PI*.965;
function build(glass,{series,folds,hem:binding,landing},cloth,movingHeader,bedParts,screen){
  const na=series==='NA';
  const belt=z=>na?768-.018*z:839-.022*z;
  const skinParts=topSurfaces(glass,series,cloth,belt,420,linkage);
  const {surface,strip,pane,rubber,tracks,group,pose}=skinParts;
  const name=s=>series+' '+s;
  const {crown:sections,door,foot,corner,mount}=earlyRoofEdge(screen,!na);
  const [header,front,...bows]=sections(false);
  const rows=[header,...bows];
  // 1994 M Edition, 34.6–38.2 s. The front rail pauses after lifting,
  // passes through vertical and finishes with its inside facing up.
  // The oblique shot constrains timing, not absolute depths (mm).
  const lift=na?0:65;
  const path=new T.CatmullRomCurve3([
    [header[0][2],header[0][1],0],[-66,1371+lift,23],[-103,1380+lift,26],
    [-231,1465+lift,40],[-458,1550+lift,61],[-687,1505+lift,86],
    [-900,1370+lift,112],[-1088,1150+lift,142],[-1105,landing,173.7]
  ].map(([z,y,angle])=>new T.Vector3(z,y,angle*Math.PI/180)),false,'catmullrom');
  const key=new T.Vector3(),rotation=new T.Matrix4();
  movingHeader.name=name('header');
  group.add(movingHeader);
  const skin=[...strip(header,front),...strip(front,rows[1])];
  for(const p of [...header,...front,...rows[1]]){
    const offset=new T.Vector3(p[0],p[1]-header[0][1],p[2]-header[0][2]);
    tracks.set(p,(_,v)=>v.copy(offset).applyMatrix4(rotation));
  }
  const guides=[
    [[-523,1235],[-695,1220],[-948,1010],[-1054,landing-50]],
    [[-678,1199],[-778,1112],[-833,932],[-791,landing-62]],
    [[-824,1102],[-877,1008],[-972,894],[-1075,landing-22]]
  ];
  // On the NB the lower rear bow slides up to the bow ahead of it.
  // They then travel as a pair. The spacing is estimated from photos.
  const slide=t=>na?0:ease(t/.28);
  rows.slice(2).forEach((row,i)=>{
    skin.push(...strip(rows[i+1],row));
    if(!na&&i===2){
      row.forEach((p,j)=>{
        const upper=rows[3][j],guide=tracks.get(upper);
        const [dx,dy,dz]=p.map((n,k)=>n-upper[k]);
        tracks.set(p,(t,v)=>{
          guide(t,v);
          const u=slide(t);
          v.x+=dx*(1-u);
          v.y+=dy*(1-u)-12*u*(1-t);
          v.z+=dz*(1-u)-28*u;
        });
      });
      return;
    }
    const bow=new T.CatmullRomCurve3([row[0],...guides[i].map(([d,h],j)=>[0,h+(j===3?0:lift),d])]
      .map(p=>new T.Vector3(...p)),false,'catmullrom');
    row.forEach(p=>tracks.set(p,(t,v)=>{
      bow.getPoint(t,v);
      v.x=p[0];
      v.y+=(p[1]-row[0][1])*(1-.85*t);
      v.z+=(p[2]-row[0][2])*(1-t);
    }));
  });
  // The rider sees the black backing as the front panel turns over.
  // Both sides share the same deforming geometry and bounds.
  const crown=surface(name('canvas crown'),cloth,skin);
  const backing=rubber.clone();
  backing.side=T.BackSide;
  backing.polygonOffset=true;
  backing.polygonOffsetFactor=-1;
  backing.polygonOffsetUnits=-1;
  const lining=new T.Mesh(crown.geometry,backing);
  lining.name=name('canvas backing');
  group.add(lining);
  const lip=rows.map(r=>r.at(-1));
  const [pivotZ,pivotX,pivotY]=folds[2];
  const pivot=[pivotX,pivotY,pivotZ];
  // The weatherstrip stays on the frame as the glass rolls down.
  function follow(p,anchor){
    const track=tracks.get(anchor);
    if(track){
      const [dx,dy,dz]=p.map((n,i)=>n-anchor[i]);
      tracks.set(p,(t,v)=>{
        track(t,v);
        v.x+=dx;
        v.y+=dy*(1-t);
        v.z+=dz*(1-t)*(anchor===lip[3]?1-.9*slide(t):1);
      });
    }
    return p;
  }
  const bend=corner.map(p=>follow(mount(p),lip[3]));
  const opening=[lip[0],front.at(-1),...lip.slice(1,4),...bend,pivot];
  const seal=door.map((p,i)=>follow(p.slice(),opening[i]));
  // The stays pivot just behind the door and meet the foot of the
  // rounded jamb. The elbow folds down inside the sail, clear of the glass.
  const anchor=[618,pivotY-48,pivotZ-36],elbow=[510,0,0],tip=[510,0,0];
  const reach=na?190:170;
  const moveTip=tracks.get(bend.at(-1));
  const rails=[anchor,elbow,tip].map(([x,y,z])=>[[x,y,z-10],[x,y,z+10]]);
  const v=new T.Vector3();
  function linkage(t){
    path.getPoint(t,key);
    rotation.makeRotationX(-key.z).setPosition(0,key.y,key.x);
    movingHeader.position.set(0,key.y/1000,key.x/1000);
    movingHeader.rotation.x=-key.z;
    moveTip(t,v);
    const dy=v.y-anchor[1],dz=v.z-anchor[2];
    const offset=Math.sqrt(Math.max(0,reach**2/(dy*dy+dz*dz)-.25));
    elbow[1]=anchor[1]+dy*.5+dz*offset;
    elbow[2]=anchor[2]+dz*.5-dy*offset;
    tip[1]=v.y;
    tip[2]=v.z;
    for(const i of [1,2]){
      const node=i===1?elbow:tip;
      for(const [j,p] of rails[i].entries()){
        p[1]=node[1];
        p[2]=node[2]+(j?10:-10);
      }
    }
  }
  linkage(0);
  surface(name('folding rails'),rubber,[...strip(rails[0],rails[1]),...strip(rails[1],rails[2])]);
  surface(name('door glass'),pane,[[foot,...door.slice().reverse()]]);
  surface(name('side seals'),rubber,strip(seal,opening));
  const [end,,deck]=folds.at(-1);
  const rear=fabricWindow(skinParts,series,landing,end,deck);
  const [top,topMid,topEdge,sillEdge,sillMid,bottom]=rear.perimeter;
  const [mid,inner,bow,cornerBow,edge]=rows[4];
  const hem=[pivot,...binding.map(([z,x,y])=>[x,y,z])];
  const [,side,hip,heel,turn,outer,base]=hem;
  const jamb=[lip[3],...bend,pivot];
  // Two planes span the side. Turn the remaining panels around the
  // rear window instead of running each fold up to the door corner.
  surface(name('canvas quarters'),cloth,[
    ...jamb.slice(1).map((p,i)=>[jamb[i],p,edge]),
    [edge,pivot,side],[side,hip,topEdge,edge],[hip,heel,sillEdge,topEdge],
    [mid,inner,topMid,top],[inner,bow,topEdge,topMid],[bow,cornerBow,topEdge],[cornerBow,edge,topEdge],
    [heel,turn,sillEdge],[turn,outer,sillMid,sillEdge],[outer,base,bottom,sillMid]
  ]);
  const skirt=hem.map(([x,y,z])=>[x*.998,y-20,z+2]);
  surface(name('lower seal'),rubber,[[seal.at(-1),skirt[0],pivot],...strip(skirt,hem)]);
  const windowTime=.432,unzip=na?.8:0,travel=3.6;
  const duration=windowTime+unzip+travel;
  // Same folded skin as the parked mesh, revealed beneath the last bow.
  const bed=new T.Group();
  for(const part of bedParts)bed.add(part.clone());
  group.add(bed);
  function sample(t,down,u){
    rear.release(u);
    // Even with the frame at rest the NA rear screen can move on its own.
    pose(t,down,u>0);
    bed.visible=t>.74;
    bed.position.y=-.11*(1-ease((t-.74)/.26));
  }
  return {group,duration,pose:(t,down)=>sample(t,down,t),sequence(seconds){
    const afterWindows=seconds-windowTime;
    const t=Math.max(0,Math.min(1,(afterWindows-unzip)/travel));
    sample(t,ease(seconds/windowTime),na?ease(afterWindows/unzip):t);
  }};
}
