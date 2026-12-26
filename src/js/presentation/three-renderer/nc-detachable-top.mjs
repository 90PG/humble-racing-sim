// Mazda NCEC accessory NFY0 G8 000B. One shell over the folded soft top.
// The wraparound glass terminates on the original RS deck, not a PRHT lid.
import {T} from './three-context.mjs';
import {ncFrontBow,ncHeader,ncHeaderSeal,ncRailSlope,ncSideGlass} from './nc-roof-edge.mjs';
import {topSurfaces} from './soft-top.mjs';
import {ncLanding} from '../../simulation/vehicle-dynamics/car-shapes/nc-deck.mjs';

export function ncDetachableTop(glass,roof){
  const {surface,strip,pane,rubber,group}=topSurfaces(glass,'NC DHT',roof);
  group.name='NC detachable hardtop';
  roof.side=T.DoubleSide;
  // Unbroken roofline, shallow gutters and a narrow painted sail panel.
  // Fixed transverse slopes keep each band planar between sections.
  const firstLip=[590,1162,-286],railSlope=ncRailSlope(firstLip);
  function section(z,h,x,y){
    const w=(x-railSlope*(h-3-y))/(1-railSlope*.035);
    return [[0,h,z],[w-11,h-.035*(w-11),z],[w,h-.035*w-3,z],[x,y,z]];
  }
  // Single crease from the rear rail into the stock shoulder.
  const quarter=(y,d)=>727-.47*(y-865)-.140733333333*(d-645);
  const [start,turn,pillar]=ncHeader();
  const rows=[
    [start,turn,turn,pillar],section(firstLip[2],1252,firstLip[0],firstLip[1]),
    section(-520,1251,594,1161),section(-686,1235,quarter(1136,686),1136),
    section(-806,1208,quarter(1095,806),1095)
  ];
  const between=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
  const [a,b,c,d]=rows.at(-1),lip=rows.map(row=>row[3]);
  const top=[a,between(a,b,.66),between(a,b,.9),b,between(c,d,.38),d];
  const bowFront=ncFrontBow(firstLip,section,1243);
  const seam=ncHeaderSeal(rows[0],bowFront);
  surface('DHT header seal',rubber,[[start,turn,seam[1],seam[0]],
    [turn,seam[2],seam[1]],[turn,pillar,seam[3],seam[2]]]);
  const crown=strip(seam,bowFront),rails=[],gutters=[];
  for(let i=1;i<rows.length;i++){
    const [a,b,c,d]=i===1?bowFront:rows[i-1],[e,f,g,h]=rows[i];
    const last=i===rows.length-1;
    crown.push(last?[a,b,f,top[2],top[1],e]:[a,b,f,e]);
    gutters.push([b,c,g,f]);
    rails.push(last?[c,d,h,top[4],g]:[c,d,h,g]);
  }
  surface('DHT shell',roof,[...crown,...rails,...gutters]);
  const opening=[...lip.slice(0,3),[quarter(1150,570),1150,-570],
    [quarter(1120,608),1120,-608],[quarter(1062,631),1062,-631],[727,865,-645]];
  const paneEdge=ncSideGlass(opening);
  // The outboard edge ends on the door-to-boot seam, well ahead
  // of the rear catches. Only the centre of the glass reaches the boot.
  const foot=between(opening[6],ncLanding,.57);
  const middle=[[0,1087,-1035],[353,1080,-1019],[491,1067,-989],
    [555,1046,-957],[604,1024,-925],between(d,foot,.45)];
  const bottom=[[0,942,-1245],[374,942,-1241],[508,940,-1218],
    [586,934,-1170],[629,925,-1097],foot];
  // The black ceramic border is on the glazing. Split the same spans
  // at the sight line instead of setting the clear pane into a recess.
  const upperDepth=[842,840,838,838,842,847];
  const upper=top.map((p,i)=>between(p,middle[i],(upperDepth[i]+p[2])/(p[2]-middle[i][2])));
  const lower=bottom.map((p,i)=>between(p,middle[i],.14));
  // Follow the rising shelf and close the curved footprint with body
  // colour. Keep the sill above the folded fabric all the way across.
  const base=bottom.map(([x,y,z],i)=>i===5?foot:[x,y-8,z]);
  const apron=base.slice(1).map((p,i)=>[base[i],p,ncLanding]);
  surface('DHT pillars',roof,[
    [lip[2],opening[3],lip[3]],[opening[3],opening[4],lip[3]],
    [lip[3],opening[4],opening[5],d],
    [opening[5],opening[6],foot,lower[5],middle[5],upper[5],d],...apron
  ]);
  surface('DHT seals',rubber,[...strip(paneEdge,opening),
    ...strip(top.slice(0,4),upper.slice(0,4)),[b,c,upper[3]],
    [c,top[4],upper[4],upper[3]],[top[4],d,upper[5],upper[4]],...strip(lower,bottom),
    [upper[4],upper[5],middle[5],middle[4]],[middle[4],middle[5],lower[5],lower[4]],
    ...strip(bottom.slice(0,5),base.slice(0,5)),[bottom[4],foot,base[4]]]);
  surface('DHT door glass',pane,[[[659.572,988.578,103],...paneEdge,[724.209,844.768,68]]]);
  surface('DHT rear glass',pane,[...strip(upper.slice(0,5),middle.slice(0,5)),
    ...strip(middle.slice(0,5),lower.slice(0,5))]);
  // Two exposed rear fasteners straddle the stop lamp on the stock boot.
  const chrome=new T.MeshStandardMaterial({color:0xc1c8ce,metalness:.36,roughness:.3,side:T.DoubleSide});
  const latch=(d,h,w)=>[[465-w,h,-d],[465+w,h,-d]];
  const pad=latch(1343,928,19),heel=latch(1328,941,20);
  const bridge=latch(1243,953,18),tip=latch(1219,951,14);
  surface('DHT rear catches',chrome,[...strip(tip,bridge),...strip(bridge,heel),...strip(heel,pad),
    ...[0,1].map(i=>[tip[i],bridge[i],heel[i],pad[i],latch(1245,932,18)[i]])]);
  return group;
}
