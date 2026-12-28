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
  // 2009 brochure, wheelbase-scaled side view. Continue the fixed
  // header into the glass arch and turn the quarter light back at the sill.
  const post=[733,930,620],screenDrop=traced?0:1356-header;
  const rail=[[625,1277-screenDrop,32],[610,1323,-287],[603,traced?1319:h-68,-638],
    [603,traced?1319:h-68,-645],[611,traced?1287:h-104,-901],
    [637,traced?1211:h-179,-1108],[638,traced?1208:h-182,-1115],
    [657,1176,-1172],[677,1135,-1237],[678.086,1106,-1269],
    [681.053,1079,-1281],[685.511,1053,-1278],[694,1012,-1260]];
  const wind=[[0,lip,75],[350,lip-8,51],[header===1360?621.2:621.77,header===1360?1325:1332-screenDrop,-1]];
  const a=[wind[0],wind[1],between(wind[1],wind[2],.72),wind[2]];
  const b=arch([[0,h-7,-281],[340,h-15,-283],[543,traced?h-33:1357,-285],[610,traced?h-52:1348,-287]],[30, 30, 22, 10]);
  const c=arch([[0,h,-625],[340,h-8,-628],[544,h-29,-633],[603,h-53,-638]],[29, 29, 23, 10]);
  const d=c.map(([x,y,z])=>[x,y,z-7]);
  const e=arch([[0,h-19,-929],[340,h-30,-926],[547,h-61,-914],[611,h-90,-901]],[25, 25, 19, 9]);
  const f=arch([[0,h-65,-1185],[340,h-76,-1174],[552,h-112,-1135],[637,h-165,-1108]],[20, 20, 14, 6]);
  const g=f.map(([x,y,z])=>[x,y-3,z-7]);
  // The window climbs fastest immediately behind the windscreen.
  // Use the same bend on the glass, outer lip and its rubber lining.
  const bend=[618,1307-screenDrop*.5,-115];
  function plate(node,rows,bottom,corner){
    const upper=rows.map(r=>r[3]);
    const undersides=rows.map(row=>row.map(([x,y,z])=>[x*.991,y-21,z]));
    // Face outwards without moving the diagonal against the fixed A-pillar.
    const returns=strip(upper,bottom).map(([a,b,c,d])=>[a,d,c,b]);
    const lining=strip(undersides.map(r=>r[3]),bottom);
    if(corner){
      returns[0].splice(2,0,corner);
      lining[0].splice(3,0,corner);
    }
    skin(node,roof,[...bands(rows),...returns]).name=node.name+' skin';
    skin(node,rubber,[...bands(undersides),...strip(rows[0],undersides[0]),
      ...strip(rows.at(-1),undersides.at(-1)),
      ...lining]).name=node.name+' lining';
  }
  plate(front,[a,b,c],rail.slice(0,3),bend);
  plate(centre,[d,e,f],rail.slice(3,6));
  skin(front,rubber,strip(c,d.map(([x,y,z])=>[x,y-2,z]))).name='E93 front seal';
  skin(centre,rubber,strip(f,g)).name='E93 centre seal';

  // BMW 2009 Convertible p.26: path 1069 ends the side glass, 1074
  // follows the exterior and 1076 outlines the inset rear windscreen.
  // The two panes have separate edges on either side of the C-pillar.
  const drop=traced?0:header===1360?9:15;
  const lintel=[[0,1296-drop,-1296],[332,1290-drop,-1289],[440,1281-drop,-1279],[472,1273-drop,-1275]];
  const waist=[[0,1210-drop,-1489],[334,1205-drop,-1476],[470,1196-drop,-1462],[505,1185-drop,-1440]];
  const low=[[0,1102-drop,-1692],[334,1096-drop,-1665],[495,1093-drop,-1648],[531,1092-drop,-1625]];
  const base=[[0,1046,-1799],[315,1043,-1758],[499,1042,-1734],[610,1033,-1597]];
  const foot=[666,1018,-1506];
  const glassRows=[lintel,waist,low];
  skin(rear,pane,bands(glassRows)).name='E93 rear glass';
  // BMW 2009 Convertible p.4: the black ceramic border reaches the
  // roof joint and the deck. Only the inset aperture transmits light.
  const frit=pane.clone();
  frit.color.setHex(0x10151c);
  Object.assign(frit,{transparent:false,opacity:1,depthWrite:true,metalness:.18});
  const edge=[.08,.5,.92].map(t=>between(g[2],base[3],t));
  skin(rear,frit,[...strip([...g.slice(0,3),edge[0]],lintel),
    ...strip(edge,glassRows.map(r=>r[3])),
    ...strip(low.slice(0,3),base.slice(0,3)),
    [low[2],low[3],base[2]],[base[2],low[3],edge[2],base[3]]]).name='E93 rear frit';
  skin(rear,rubber,strip(g,g.map(([x,y,z])=>[x,y-19,z]))).name='E93 rear seal';
  skin(rear,roof,[[g[2],g[3],edge[0]],
    [g[3],rail[6],rail[7],edge[0]],[edge[0],rail[7],rail[8],edge[1]],
    [edge[1],rail[8],foot,edge[2]],[foot,...rail.slice(8)],[edge[2],foot,base[3]]]).name='E93 C-pillars';
  const sill=[...base,foot,rail.at(-1)];
  skin(rear,rubber,strip(sill,sill.map(([x,y,z])=>[x*.995,y-(z>-1300?3:16),z+2]))).name='E93 deck seal';
  const windows=sideWindows(group,'E93',glass,rail,post,[679,1005,-1260],belt=>{
    // The seal rakes forward from the panel joint. Fan the curved end
    // from the last full-height column so no glass crosses the return.
    const base=rail.slice(0,8).map(p=>belt(p[2]));
    base[2]=belt(-550);
    base[3]=belt(-557);
    return {
      panes:[[post,[685.484,1111-screenDrop*.5,370],[655.407,1214-screenDrop*.75,185],rail[0],base[0]],
        [base[0],rail[0],bend,rail[1],base[1]],...strip(rail.slice(1,3),base.slice(1,3)),
        ...strip(rail.slice(3,8),base.slice(3)),...rail.slice(8).map((p,i)=>[base[7],rail[7+i],p])],
      seal:[rail[2],base[2],base[3],rail[3]]
    };
  });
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
    locate(front,[h,-625],[h-12*release-23*slide+(traced?40:header===1360?62:60)*travel,-625-670*slide],-.077*slide-.009*travel);
    locate(centre,[h,-632],[h+294*raise-72*slide,-632-15*raise-20*slide],.025*raise);
    locate(rear,[h-68,-1192],[h-68+179*nest+62*Math.sin(Math.PI*nest)+38*travel,-1192+492*nest-62*travel],.389*nest);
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
