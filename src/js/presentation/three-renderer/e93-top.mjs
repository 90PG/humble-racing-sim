// E93 three-piece steel roof. BMW ST714, Retractable Hardtop, pp. 13–14.
// The centre lifts, the window nestles between the outer shells, then the
// rear module swings aft. Dimensions in mm. See reference/blueprints/BMW-E92-335i/docs.
import {T} from './three-context.mjs';
import {softTopController,roofJoint} from './soft-top.mjs';
import {carBox} from './car-mesh-kit.mjs';
import {bands,between,finishes,locate,onPart,openingLid,part,phase,
  sideWindows,skin,strip,struts,deckHinges} from './bmw-top.mjs';

export function e93Top(parent,cabin,shape,glass,roof){
  return softTopController(cabin,()=>build(parent,shape,glass,roof));
}

// A paired carrier under the C-pillars. The lift cylinders extend first
// while the lower arms are still flat on the parcel shelf. Once stacked,
// the retracted rod and the crank act as two links of fixed length.
function carriers(group,liner,metal){
  const mount=part(group,'E93 main arms'),base=[1018,-1316],radius=255;
  const piston=struts(mount,'E93 main cylinders',liner,metal,649,25,.278);
  const arms=[1,-1].map(sign=>{
    const pivot=part(mount,'E93 hinge');
    pivot.position.set(sign*.649,base[0]/1000,base[1]/1000);
    carBox(pivot,liner,.032,.029,radius/1000,0,0,radius/2000);
    carBox(pivot,metal,.038,.033,.033,0,0,radius/1000);
    carBox(mount,liner,.042,.036,.055,sign*.649,1.009,-1.316);
    const clevis=carBox(mount,liner,.052,.029,.031,sign*.66,0,0);
    return {pivot,clevis};
  });
  return (end,t,on)=>{
    mount.visible=on;
    if(!on)return;
    const joint=roofJoint(base,end,radius,327,-1);
    const angle=Math.atan2(joint[1]-base[1],joint[0]-base[0]);
    const a=-1.505+(angle+1.505)*phase(t,.24,.403);
    const elbow=[base[0]+radius*Math.cos(a),base[1]+radius*Math.sin(a)];
    for(const {pivot,clevis} of arms){
      pivot.rotation.x=a-Math.PI/2;
      clevis.position.y=end[0]/1000;
      clevis.position.z=end[1]/1000;
    }
    piston(elbow,end,true);
  };
}

function build(parent,shape,glass,roof){
  const group=new T.Group();
  group.name='E93 retractable hardtop';
  const pack=part(group,'E93 roof package');
  const front=part(pack,'E93 front panel'),centre=part(pack,'E93 centre panel');
  const rear=part(pack,'E93 rear panel');
  const {pane,rubber,alloy}=finishes(glass);
  roof.side=T.DoubleSide;
  const header=shape.windscreen[3]*1000,h=header===1360?1392:1384;
  // The 2009 windshield mesh ends at the rear lip of the fixed header.
  // Keep the linkage datum independent of the raised outer skin.
  const traced=header===1370,lip=traced?header:header-15;
  const arch=(row,rise)=>traced?row.map(([x,y,z],i)=>[x,y+rise[i],z]):row;
  const opening=openingLid(parent,group,shape,'E93',rubber,shape.rearModule,header===1360?.717:.693,-1.769);

  // Match the two bends in the fixed header and the curved cover opening.
  // Each section ends in a narrow return to give it thickness when stacked.
  // BMW 2011 E93 side drawing, paths 756, 857, 863–864 and 871–874.
  // Crown seams at 625 and 1192 mm aft of the axle midpoint.
  const post=[733,887,696];
  const rail=[between([625,lip-29,-1],post,.058),[610,h-68,-287],[603,h-68,-638],
    [603,h-68,-645],[611,h-104,-901],[637,h-179,-1108],[638,h-182,-1115],
    [657,h-211,-1172],[678,1137,-1234],[686,1077,-1272],[694,1000,-1279]];
  const wind=[[0,lip,75],[350,lip-8,51],[625,lip-29,-1]];
  const a=[wind[0],wind[1],between(wind[1],wind[2],.72),wind[2]];
  const b=arch([[0,h-7,-281],[340,h-15,-283],[543,h-33,-285],[610,h-52,-287]],[30, 30, 22, 10]);
  const c=arch([[0,h,-625],[340,h-8,-628],[544,h-29,-633],[603,h-53,-638]],[29, 29, 23, 10]);
  const d=c.map(([x,y,z])=>[x,y,z-7]);
  const e=arch([[0,h-19,-929],[340,h-30,-926],[547,h-61,-914],[611,h-90,-901]],[25, 25, 19, 9]);
  const f=arch([[0,h-65,-1185],[340,h-76,-1174],[552,h-112,-1135],[637,h-165,-1108]],[20, 20, 14, 6]);
  const g=f.map(([x,y,z])=>[x,y-3,z-7]);
  function plate(node,rows,bottom){
    const upper=rows.map(r=>r[3]);
    const undersides=rows.map(row=>row.map(([x,y,z])=>[x*.991,y-21,z]));
    skin(node,roof,[...bands(rows),...strip(upper,bottom)]).name=node.name+' skin';
    skin(node,rubber,[...bands(undersides),...strip(rows[0],undersides[0]),
      ...strip(rows.at(-1),undersides.at(-1)),
      ...strip(undersides.map(r=>r[3]),bottom)]).name=node.name+' lining';
  }
  plate(front,[a,b,c],rail.slice(0,3));
  plate(centre,[d,e,f],rail.slice(3,6));
  skin(front,rubber,strip(c,d.map(([x,y,z])=>[x,y-2,z]))).name='E93 front seal';
  skin(centre,rubber,strip(f,g)).name='E93 centre seal';

  const lintel=arch([[0,h-111,-1298],[332,h-122,-1278],[492,h-145,-1216],[532,h-169,-1178]],[12, 12, 9, 5]);
  const waist=[[0,1187,-1489],[334,1184,-1463],[510,1166,-1398],[557,1153,-1345]];
  const low=[[0,1082,-1696],[334,1077,-1664],[510,1070,-1607],[568,1071,-1527]];
  const base=[[0,1046,-1799],[315,1043,-1758],[499,1042,-1734],[610,1033,-1634]];
  const foot=[666,1018,-1506];
  const glassRows=[lintel,waist,low];
  skin(rear,pane,bands(glassRows)).name='E93 rear glass';
  const seal=glassRows.map(row=>row.map(([x,y,z],i)=>[
    x+(i===3?13:0),y+(row===lintel?8:row===low?-8:0),z+(row===lintel?15:row===low?-13:0)]));
  const edge=seal.map(r=>r[3]);
  skin(rear,rubber,[...strip(lintel,seal[0]),...strip(low,seal[2]),
    ...strip(glassRows.map(r=>r[3]),edge),...strip(g,g.map(([x,y,z])=>[x,y-19,z]))]).name='E93 rear seal';
  skin(rear,roof,[...strip(g,seal[0]),...strip(seal[2],base),
    [g[3],rail[6],rail[7],edge[0]],[edge[0],rail[7],rail[8],edge[1]],
    [edge[1],rail[8],foot,edge[2]],[foot,rail[8],rail[9],rail[10]],[edge[2],foot,base[3]]]).name='E93 C-pillars';
  const sill=[...base,foot,rail[10]];
  skin(rear,rubber,strip(sill,sill.map(([x,y,z])=>[x*.995,y-16,z+2]))).name='E93 deck seal';
  const windows=sideWindows(group,'E93',glass,rail,post,[694,997,-1282]);
  const arms=carriers(group,rubber,alloy);
  const lift=struts(pack,'E93 front links',rubber,alloy,597,25);
  const guide=struts(pack,'E93 rear links',rubber,alloy,602,23);
  const hinges=deckHinges(group,'E93',rubber,alloy,419,[636,-2311],[715,-2288],142,152);
  const ram=struts(group,'E93 deck rams',rubber,alloy,693,16,.345);

  // All three panels travel together after stacking. The leading edge must
  // pass the head restraints before the assembly descends into the well.
  function pose(t){
    const down=phase(t,0,.135);
    const release=phase(t,.12,.185),raise=phase(t,.144,.35);
    const nest=phase(t,.206,.415),slide=phase(t,.236,.432);
    const lid=phase(t,.424,.573)-phase(t,.861,1);
    const travel=phase(t,.568,.866),sweep=travel*Math.PI/2;
    windows(down);
    opening.show(lid>0);
    pack.visible=t<1;
    locate(front,[h,-625],[h-12*release-23*slide+(traced?30:64)*travel,-625-670*slide],-.077*slide-.009*travel);
    locate(centre,[h,-632],[h+294*raise-72*slide,-632-15*raise-20*slide],.025*raise);
    locate(rear,[h-68,-1192],[h-68+179*nest+62*Math.sin(Math.PI*nest)+38*travel,-1192+492*nest-52*travel],.389*nest);
    locate(opening.lid,[671,-2347],[671+38*phase(lid,0,.16)+98*lid,-2347-74*lid-48*Math.sin(Math.PI*lid)],-1.063*phase(lid,0,1));
    locate(pack,[1420,-880],[1420-622*(1-Math.cos(sweep))+65*Math.sin(2*sweep),
      -880-873*Math.sin(sweep)],.029*travel-.089*Math.sin(2*sweep));
    const active=raise>0&&travel<1;
    lift(onPart(front,[h-63,-287]),onPart(centre,[h-64,-645]),active);
    guide(onPart(centre,[h-102,-901]),onPart(rear,[h-175,-1115]),active);
    arms(onPart(pack,onPart(rear,[1107,-1292])),t,nest>0&&travel<1);
    hinges(opening.lid,lid>0);
    ram([977,-1865],onPart(opening.lid,[1000,-1503]),lid>0);
  }
  const duration=5.8;
  return {group,duration,pose,sequence:seconds=>pose(seconds/duration),stow:()=>pose(1)};
}
