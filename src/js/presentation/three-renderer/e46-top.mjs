// E46/2C. Dimensions in body-local mm. See BMW E46 Convertible Top pp. 23–25,
// 33–34 and the side/rear plates in the Cabriolet reference directory.
import {T} from './three-context.mjs';
import {carBox,carFacets,carQuad} from './car-mesh-kit.mjs';
import {softTopController,topSurfaces} from './soft-top.mjs';
import {bands,between,finishes,locate,onPart,openingLid,part,phase,
  sideWindows,skin,strip,struts,deckHinges} from './bmw-top.mjs';

const front=[713,881,673],back=[686,951,-1130];
const brow=[0,1314,84],post=[600,1294,48];
const header=[brow,between(brow,post,.56),between(brow,post,.89),post];
const rail=[between(post,front,.045),[592,1304,-247],[593,1306,-556],
  [599,1294,-697],[621,1250,-854],[650,1150,-971],[676,998,-1098]];
const hem=[[0,1022,-1734],[341,1020,-1714],[511,1014,-1661],[599,1007,-1584]];
const corner=[668,984,-1374];

function gasket(glass,width){
  const rows=glass.map((row,j)=>row.map(([x,y,z],i)=>[
    x+(i===3?width:0),y+width*(1-j)*.49,z+width*(1-j)*.85]));
  return {rows,faces:[...strip(glass[0],rows[0]),...strip(glass[2],rows[2]),
    ...strip(glass.map(r=>r[3]),rows.map(r=>r[3]))]};
}

// The aluminium accessory carries a larger backlight, a smooth, longer
// shoulder, a bright drip rail and two pairs of latches. It does not fold.
export function e46DetachableTop(glass,paint){
  const group=new T.Group();
  group.name='E46 detachable hardtop';
  paint.side=T.DoubleSide;
  const {pane,rubber,alloy}=finishes(glass);
  const side=rail.map(p=>p.slice());
  side[4]=[613,1254,-869];
  side[5]=[645,1142,-992];
  const crown=[header,
    [[0,1359,-238],[330,1350,-240],[521,1330,-244],[598,1321,-247]],
    [[0,1372,-560],[330,1362,-559],[523,1340,-558],[599,1323,-556]],
    [[0,1369,-732],[330,1358,-728],[525,1336,-717],[605,1311,-697]],
    [[0,1348,-1014],[330,1337,-995],[536,1301,-929],[619,1271,-869]]];
  const window=[
    [[0,1311,-1167],[320,1299,-1149],[463,1278,-1092],[499,1256,-1050]],
    [[0,1196,-1426],[329,1186,-1398],[482,1174,-1326],[523,1166,-1278]],
    [[0,1064,-1692],[331,1062,-1661],[488,1061,-1596],[544,1065,-1522]]];
  const seal=gasket(window,14),e=seal.rows.map(row=>row[3]),end=crown.at(-1);
  const lip=crown.map(r=>r[3]);
  const outline=[...lip,[653,1141,-1015],[681,997,-1121],[686,954,-1152]];
  skin(group,paint,[...bands(crown),...strip(end,seal.rows[0]),...strip(seal.rows[2],hem),
    [e[0],end[3],outline[5],e[1]],[e[1],outline[5],outline[6],e[2]],
    [corner,hem[3],e[2],outline[6],outline[7]]]).name='E46 aluminium shell';
  const reveal=outline.map((p,i)=>between(p,[...side,back][i],.61));
  skin(group,alloy,strip(outline,reveal)).name='E46 satin rails';
  const foot=[...hem,corner,outline[7],back];
  const lipInside=foot.map(([x,y,z])=>[x*.992,y-13,z+3]);
  skin(group,rubber,[...seal.faces,...strip(reveal,[...side,back]),...strip(foot,lipInside),
    ...strip(header,header.map(([x,y,z])=>[x*.993,y-18,z+6]))]).name='E46 DHT seals';
  skin(group,pane,bands(window)).name='E46 DHT rear glass';
  // The broad base of each wedge is buried in the frame.
  function lock(name,x,y,z,w,h,d){
    const clip=[];
    const a=[x-w,y,z-d],b=[x+w,y,z-d],c=[x-w,y,z+d],e=[x+w,y,z+d];
    const l=[x-w,y-h,z],r=[x+w,y-h,z];
    carQuad(clip,c,e,r,l);
    carQuad(clip,l,r,b,a);
    clip.push(...a,...c,...l,...b,...r,...e);
    carFacets(group,clip,rubber).name='E46 '+name+' lock';
  }
  for(const sign of [-1,1]){
    lock('front',.475*sign,1.294,.05,.038,.027,.026);
    lock('rear',.605*sign,1.012,-1.249,.024,.04,.033);
  }
  sideWindows(group,'E46',glass,side,front,back)(0);
  return group;
}

export function e46Top(parent,cabin,shape,glass,cloth){
  return softTopController(cabin,()=>build(parent,shape,glass,cloth));
}

// Joint angles are absolute in the side elevation. The linkage keeps
// each rail at its original length throughout both strokes.
function swing([y,z],[h,d],angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  return [y+c*h-s*d,z+s*h+c*d];
}
const offset=([,y,z],[,h,d])=>[y-h,z-d];

function build(parent,shape,glass,cloth){
  const root=new T.Group();
  root.name='E46 folding hood';
  const {surface,group,pane,rubber,tracks,pose:applyCanvas}=topSurfaces(glass,'E46',cloth);
  root.add(group);
  Object.assign(cloth,{side:T.DoubleSide,roughness:.91,metalness:0,envMapIntensity:.47});
  const alloy=new T.MeshStandardMaterial({color:0x6b7075,metalness:.5,roughness:.45});
  const windows=sideWindows(root,'E46',glass,rail,front,back);
  const opening=openingLid(parent,root,shape,'E46',rubber,shape.rearModule,.724);
  const hinges=deckHinges(root,'E46',rubber,alloy,375,[948,-1770],[987,-1748],105,110);
  const ram=struts(root,'E46 deck rams',rubber,alloy,630,14);
  const axis=[958,-1191];
  const bows=[header,
    [[0,1365,-246],[330,1358,-246],[528,1338,-247],[598,1322,-247]],
    [[0,1372,-557],[330,1366,-557],[529,1344,-556],[599,1324,-556]],
    [[0,1367,-873],[330,1359,-870],[544,1327,-861],[626,1272,-854]]];
  const crest=[[0,1330,-1118],[325,1324,-1101],[493,1309,-1065],[566,1287,-1039]];
  const glassRows=[
    [[0,1264,-1250],[313,1257,-1239],[426,1251,-1223],[453,1232,-1224]],
    [[0,1170,-1418],[319,1166,-1405],[448,1163,-1381],[470,1156,-1368]],
    [[0,1079,-1568],[330,1075,-1555],[453,1072,-1537],[474,1090,-1491]]];
  const seal=gasket(glassRows,12),edge=seal.rows.map(r=>r[3]);
  const sides=[rail[0],rail[1],rail[2],rail[4]];
  const upper=bows.map(row=>row.at(-1));
  const bead=upper.map((p,i)=>between(p,sides[i],.69));
  const bottom=[...hem,corner,back];
  const lip=bottom.map(([x,y,z])=>[x*.997,y-13,z+3]);
  const leading=header.map(([x,y,z])=>[x*.985,y-19,z+5]);
  const sideMid=between(upper[2],upper[3],.47);
  sideMid[1]+=13;
  const high=[...upper.slice(0,3),sideMid,upper[3]];
  const low=[...bead.slice(0,3),between(sideMid,rail[3],.69),bead[3]];
  // Additional transverse creases appear between the metal bows as the
  // canvas goes slack. All adjoining patches share the same control points.
  const crease=(a,b)=>a.map((p,i)=>between(p,b[i],.5));
  const fold1=crease(bows[1],bows[2]),fold2=crease(bows[2],bows[3]);
  fold2[3]=sideMid;
  // A single outer seam bridges the two halves of the second pleat.
  const [b,c]=bows.slice(1,3);
  surface('E46 canvas',cloth,[...strip(header,b),
    ...bands([b,fold1,c].map(r=>r.slice(0,3))),
    [b[2],b[3],fold1[2]],[b[3],c[3],fold1[2]],[c[3],c[2],fold1[2]],
    ...bands([c,fold2,bows[3],crest,seal.rows[0]]),
    ...strip(high,low),...strip(seal.rows[2],hem),
    [crest[3],upper[3],bead[3],rail[4],rail[5]],
    [crest[3],rail[5],edge[1],edge[0]],[edge[1],rail[5],rail[6],corner,edge[2]],
    [edge[2],corner,hem[3]],[rail[6],back,corner]]);
  surface('E46 beading',rubber,[...strip(low,rail.slice(0,5)),
    ...strip(bottom,lip),...strip(header,leading),...seal.faces]);
  surface('E46 rear glass',pane,bands(glassRows));

  // Use the same joints to locate the four physical rail sections and the
  // transverse bows above them. The fourth arm pivots in the rear quarter.
  const joints=[...sides,[674,...axis]];
  const mechanism=part(group,'E46 articulated frame');
  const tracksX=[.56,.575,.59,.605];
  const links=joints.slice(1).map((p,i)=>{
    const length=Math.hypot(...offset(joints[i],p));
    const frame=part(mechanism,'E46 side link '+i);
    return [1,-1].map(sign=>carBox(frame,rubber,.02,.025,length/1000,sign*tracksX[i],0,0));
  });
  const pivots=links.slice(1).map((_,i)=>[1,-1].map(sign=>
    carBox(mechanism,alloy,.033,.021,.021,sign*(tracksX[i]+tracksX[i+1])/2,0,0)));
  // A second rail lifts the first transverse bow clear of the side
  // runner before the main hinge folds. It lies inboard of the runner.
  const risers=[1,-1].map(sign=>carBox(mechanism,rubber,.017,.02,.272,sign*.55,0,0));
  const anchors=[],turns=[];
  let bowLift,bowShift;
  function track(point,move){
    tracks.set(point,(_,v)=>v.fromArray(move()));
  }
  function across(p,i){
    const [,y,z]=sides[i];
    const flare=p===sides[i]?14:p===bead[i]?10:0;
    const lift=i===1?bowLift:0;
    return [p[0]+flare*sweep,p[1]-y+anchors[i][0]+lift,p[2]-z+anchors[i][1]+(i===1?bowShift:0)];
  }
  function nose(p){
    return [p[0],...swing(anchors[1],offset(p,sides[1]),turns[0])];
  }
  for(const p of [...header,...leading,sides[0],bead[0]])track(p,()=>nose(p));
  for(let i=1;i<=3;i++){
    for(const p of [...bows[i],sides[i],bead[i]])track(p,()=>across(p,i));
  }
  let slack,raised,retract,sinking,sweep,glassHead,glassAngle,ringAngle;
  function tension(p){
    const target=swing([951,-1130],[p[1]-951,p[2]+1130],ringAngle);
    // The elastic side gussets close over the hinge. The centre and outer
    // corners of the bow pass inside the well before the deck returns.
    const gusset=Math.max(0,(p[2]+1374)/244);
    target[0]+=105*gusset*retract;
    target[1]-=143*gusset*retract;
    const stowed=[p[1]-255+.22*Math.max(0,p[2]+1510),p[2]-22-Math.max(0,p[2]+1400)*.47];
    return [p[0]*(1-.052*sinking-.041*gusset*retract*(1-sinking)),...between(target,stowed,sinking)];
  }
  for(const p of [...bottom,...lip])track(p,()=>tension(p));
  function windowPoint(p){
    return [p[0],...swing(glassHead,offset(p,glassRows[0][0]),glassAngle)];
  }
  for(const row of [...glassRows,...seal.rows])for(const p of row)track(p,()=>windowPoint(p));
  for(const p of [rail[5],rail[6]]){
    const weight=(p[1]-back[1])/(rail[4][1]-back[1]);
    track(p,()=>{
      const loc=between(tension(back),across(rail[4],3),weight);
      return [loc[0]+(p[0]-back[0]+weight*(back[0]-rail[4][0]))*(1-sweep),
        loc[1],loc[2]+(p[2]-back[2]+weight*(back[2]-rail[4][2]))*(1-sweep)];
    });
  }
  for(const [i,row] of [[1,fold1],[2,fold2]]){
    row.forEach((p,j)=>track(p,()=>{
      const q=between(across(bows[i][j],i),across(bows[i+1][j],i+1),p===sideMid?.47:.5);
      q[1]+=(i===1?-45:34)*slack;
      q[2]+=(i===1?38:-48)*slack;
      if(p===sideMid)q[1]+=13;
      return q;
    }));
  }
  for(const p of [rail[3],low[3]]){
    const span=between(sides[2],sides[3],.47);
    track(p,()=>{
      const q=between(anchors[2],anchors[3],.47);
      return [p[0]+(p===rail[3]?25:17)*sweep,q[0]+p[1]-span[1]+34*slack,q[1]+p[2]-span[2]-48*slack];
    });
  }
  crest.forEach((p,i)=>track(p,()=>{
    const a=across(bows[3][i],3),b=windowPoint(seal.rows[0][i]);
    const q=between(a,b,.59);
    const flat=between(bows[3][i],seal.rows[0][i],.59);
    return [p[0],q[1]+(p[1]-flat[1])*(1-sweep)-68*raised+40*slack,
      q[2]+(p[2]-flat[2])*(1-sweep)+26*raised-63*slack];
  }));

  function pose(t){
    windows(phase(t,0,.136));
    const lift=phase(t,.105,.222);
    mechanism.visible=lift>0&&t<.87;
    const up=phase(t,.176,.344);
    const lid=phase(t,.335,.493)-phase(t,.87,1);
    const release=phase(t,.485,.588);
    raised=up-release;
    retract=phase(t,.499,.568);
    sinking=phase(t,.566,.697);
    ringAngle=1.378*raised;
    glassHead=between([1264-28*raised,-1250+210*raised-50*release],[782,-1339],sinking);
    glassAngle=1.39*raised+.56*release;
    const fold=phase(t,.585,.86);
    sweep=phase(t,.55,.87);
    slack=Math.sin(Math.PI*sweep);
    const spread=lift-phase(t,.566,.683);
    turns[3]=-.043*lift-2.743*sweep-.055*spread;
    turns[2]=.045*sweep-.08*slack-.019*spread;
    turns[1]=-.069*lift-2.886*fold;
    turns[0]=-.62*lift-.384*spread+.50*phase(t,.695,.866);
    anchors[4]=axis;
    for(let i=3;i>=0;i--){
      const a=anchors[i+1],b=anchors[i]=swing(a,offset(joints[i],joints[i+1]),turns[i]);
      if(i)for(const joint of pivots[i-1]){
        joint.position.y=(b[0]-11.5)/1000;
        joint.position.z=b[1]/1000;
        joint.rotation.x=turns[i];
      }
      for(const arm of links[i]){
        arm.position.y=(a[0]+b[0]-23)/2000;
        arm.position.z=(a[1]+b[1])/2000;
        arm.rotation.x=Math.atan2(a[0]-b[0],b[1]-a[1]);
      }
    }
    const angle=turns[1]-.48*spread;
    bowLift=272*(Math.sin(turns[1])-Math.sin(angle));
    bowShift=272*(Math.cos(angle)-Math.cos(turns[1]));
    for(const arm of risers){
      arm.visible=spread>0;
      arm.position.y=(anchors[1][0]+bowLift-9+136*Math.sin(angle))/1000;
      arm.position.z=(anchors[1][1]+bowShift-136*Math.cos(angle))/1000;
      arm.rotation.x=angle;
    }
    group.visible=t<1;
    opening.show(lid>0);
    locate(opening.lid,[1016,-1818],[1016+67*phase(lid,0,.73)+34*Math.sin(Math.PI*lid),-1818-85*phase(lid,.12,1)],-1.162*lid);
    hinges(opening.lid,lid>0);
    ram([780,-1665],onPart(opening.lid,[950,-1500]),lid>0);
    applyCanvas(t,0);
  }
  const duration=4.9;
  return {group:root,duration,pose,sequence:seconds=>pose(seconds/duration),stow:()=>pose(1)};
}
