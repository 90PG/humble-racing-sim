// Honda GH-AP1. Millimetres from mid-wheelbase, +Z towards the nose.
// See reference/blueprints/Honda-S2000-AP1 for Honda's operating sequence.
import {s2000Header as header,s2000Sash as sash,
  s2000RainRail as rainRail,s2000Belt} from '../../simulation/vehicle-dynamics/s2000-mesh.mjs';
import {T} from './three-context.mjs';
import {ease,softTopController,topSurfaces} from './soft-top.mjs';

const mix=(a,b,t)=>a+(b-a)*t;
const between=(p,q,t)=>p.map((v,i)=>mix(v,q[i],t));
const [frontSill,rearSill]=s2000Belt;
const station=z=>(frontSill[2]-z)/(frontSill[2]-rearSill[2]);
const belt=z=>mix(frontSill[1],rearSill[1],station(z));
const [base,heel,foot]=rainRail;
const deck=d=>941+(d-840)*19/677;
const side=(d,y)=>[mix(frontSill[0],rearSill[0],station(-d))-.44*(y-belt(-d)),y,-d];
const jamb=side(731,belt(-731));
// The door glass follows the divider at the mirror and the canvas rail.
// A single inclined plane runs from the rear jamb to the deck seal.
function quarter(d,y){
  const slope=(jamb[0]-foot[0]-.44*(foot[1]-jamb[1]))/(-foot[2]-731);
  return [jamb[0]-.44*(y-jamb[1])-slope*(d-731),y,-d];
}

// Intersect the transverse slopes instead of triangulating a twisted
// quadrilateral on the two long, reflective faces of the crown.
function bow(d,h,lip,previous){
  const roll=([x,y])=>y+.48*x;
  // The last rail ends further aft than the centre of the bow.
  // Intersect the rail plane at the shoulder's own depth.
  const k=previous?mix(roll(previous),roll(lip),(d+previous[2])/(previous[2]-lip[2])):roll(lip);
  const shoulder=(k-h-277*(.066-.014))/(.48-.066);
  return [[0,h,-d],[277,h-277*.014,-d],[shoulder,k-.48*shoulder,-d],lip];
}

function canopy(parts,prefix,skin,rows){
  const {surface,strip,rubber,pane}=parts;
  const seam=header.map((p,i)=>between(p,rows[1][i],5/(-rows[1][i][2]+p[2])));
  surface(prefix+' header seal',rubber,strip(header,seam));
  const crown=[];
  for(let i=1;i<rows.length;i++)crown.push(...strip(i===1?seam:rows[i-1],rows[i]));
  surface(prefix+' shell',skin,crown);
  const lip=rows.map(row=>row.at(-1));
  const opening=[...lip.slice(0,4),quarter(652,1175),quarter(693,1138),quarter(715,1077),jamb];
  const edge=opening.map(([x,y,z],i)=>{
    if(!i)return between(opening[0],sash[0],.05);
    const prev=opening[i-1],next=opening[i+1]??opening[i];
    const dy=Math.min(0,next[1]-prev[1]),dz=next[2]-prev[2],k=9/Math.hypot(dy,dz);
    return [x-1,Math.max(belt(z-k*dy),y+k*dz),z-k*dy];
  });
  surface(prefix+' side seals',rubber,strip(edge,opening));
  surface(prefix+' door glass',pane,[[sash[0],...edge,sash[1]]]);
  return {seam,opening,edge,lip};
}

export function s2000SoftTop(cabin,glass,folded){
  return softTopController(cabin,()=>softTop(glass,folded),folded);
}

function softTop(glass,folded){
  const cloth=new T.MeshStandardMaterial({color:0x26292e,roughness:.96,side:T.DoubleSide});
  const parts=topSurfaces(glass,'AP1',cloth,belt,350,linkage);
  const {surface,strip,pane,rubber,tracks,group,pose:articulate}=parts;
  // Lay out each half of the rear curtain from its own sloping hem.
  // The vinyl, binding and canvas now follow the same plane down to
  // the rain rail, including the narrow strip below the window.
  const hem=x=>between(base,heel,x/heel[0]);
  function curtain(x,run){
    const [,y,z]=hem(x);
    return [x,y+run*.61,z+run];
  }
  // Both rear bows sweep forward at their ends. Their centre heights
  // follow the closed side elevation independently of the door glass.
  const crown=[[0,1274,-790],[277,1270,-749],[417,1261,-730],[561,1186,-753]];
  const arch=[curtain(0,425),curtain(277,421),curtain(452,399),[553,1151,-920]];
  const rows=[header,bow(272,1270,side(272,1206)),bow(451,1285,side(451,1205)),
    bow(589,1283,quarter(589,1197)),crown,arch];
  const {seam,opening,edge,lip}=canopy(parts,'AP1',cloth,rows);
  // The leading bow has a return underneath. The side stiffeners
  // rotate with it, behind the weatherstrip at the top of each door.
  const beam=header.map(([x,y,z],i)=>[x-(i===3?16:0),y-23,z-6]);
  const rail=[beam[3],[rows[1][3][0]-16,1184,-272],[rows[2][3][0]-16,1183,-451]];
  surface('AP1 front bow',rubber,[...strip(header,beam),...strip(lip.slice(0,3),rail)]);
  const [a,b,c,d]=arch;
  const [,,,s,u,v,w,j]=opening;
  const border=[[0,377],[277,371],[352,359],[395,329],[418,280],
    [434,210],[467,72],[0,72]].map(p=>curtain(...p));
  const clear=[[0,363],[276,357],[347,346],[386,318],[408,273],
    [424,210],[455,86],[0,86]].map(p=>curtain(...p));
  const [A,B,C,D,E,F,G,H]=border;
  // The raised hood wraps around the door and rear screen in bands.
  // Split the concave corner at u, then carry each fold to the deck.
  const shoulder=lip[4],sideFold=[623,1124,-720],rearFold=[598,1067,-1053];
  const rim=curtain(551,126),turn=[579,deck(1266),-1266];
  surface('AP1 canvas quarters',cloth,[
    [s,u,shoulder],[u,v,shoulder],[v,w,sideFold],[v,sideFold,shoulder],
    [w,j,rearSill,sideFold],[shoulder,sideFold,rearFold,d],[rearSill,foot,rearFold,sideFold],
    [d,rearFold,rim,c],[rearFold,foot,turn,rim],[rim,turn,heel],
    [a,b,B,A],[b,c,C,B],[c,D,C],[c,rim,E,D],[rim,F,E],[rim,heel,G,F],[G,heel,base,H]
  ]);
  surface('AP1 rear seam',rubber,strip(border,clear));
  // The 1999 rear screen is flexible. Leave a transverse crease in the
  // clear panel so its lower portion can roll inwards under the moving bow.
  const centre=curtain(0,210);
  surface('AP1 vinyl window',pane,[[centre,...clear.slice(0,6)],[centre,...clear.slice(5)]]);

  // The front bow tips over backwards, with its forward edge ending at
  // the boot. Rotate about the moving second bow. Positions between the
  // three catalogue views are estimates. The guide stores depth, height
  // and clockwise pitch in degrees in side elevation.
  const curve=keys=>new T.CatmullRomCurve3(keys.map(p=>new T.Vector3(...p)),false,'catmullrom');
  const motion=curve([[451,1285,0],[522,1310,24],[718,1302,58],
    [973,1220,94],[1021,1071,134],[983,948,180]]);
  const pivot=new T.Vector3();
  let sin,cos,tuck;
  function front(point,i){
    const [,h,z]=rows[2][i],dd=z-point[2],dh=point[1]-h;
    // Flatten the front panel over the folded curtain in the last
    // part of the stroke. The outer ends clear the curved deck edge.
    tracks.set(point,(t,out)=>out.set(point[0],
      pivot.y+cos*dh*(1-.85*tuck)-sin*dd-(1285-h)*(1-.92*t),
      -pivot.x-cos*dd-sin*dh+64*t*(i/3)**2));
  }
  for(const row of [header,seam,rows[1],rows[2],beam])row.forEach(front);
  rail.slice(1).forEach(point=>front(point,3));
  // Each intermediate bow retains its width, while its transverse
  // curvature flattens into the well behind the two roll hoops.
  function guide(point,keys){
    const [x,y,z]=point,path=curve([[-z,y],...keys]);
    tracks.set(point,(t,out)=>{
      path.getPoint(t,out);
      return out.set(x,out.y,-out.x);
    });
  }
  const guides=[
    [[660,1288],[824,1266],[1052,1158],[1084,1010],[1085,918]],
    [[865,1259],[985,1212],[1145,1100],[1174,997],[1167,914]],
    [[980,1220],[1088,1177],[1209,1074],[1241,987],[1243,910]]
  ];
  const retract=(x,t)=>125*t*(x/600)**5;
  rows.slice(3).forEach((row,i)=>row.forEach(point=>{
    const shift=point[1]-row[0][1],depth=row[0][2]-point[2];
    guide(point,guides[i].map(([d,h],k)=>{
      const f=(k+1)/5;
      return [d+depth*(1-f)-retract(point[0],f),h+shift*(1-.96*f)];
    }));
  }));
  guide(u,[[712,1194],[837,1166],[964,1088],[959,971],[946,902]]);
  guide(v,[[745,1149],[853,1125],[938,1054],[937,961],[925,906]]);
  guide(w,[[745,1088],[826,1071],[874,1023],[901,958],[902,918]]);
  guide(sideFold,[[900,1100],[958,1070],[1047,1021],[1060,978],[1067,916]]);
  guide(rearFold,[[1070,1095],[1110,1064],[1153,1019],[1174,978],[1177,921]]);
  edge.forEach((point,i)=>{
    // The front weatherstrip turns with the bow up to the hinge.
    if(i<2)return front(point,3);
    const anchor=opening[i],follow=tracks.get(anchor);
    if(follow)tracks.set(point,(t,out)=>{
      follow(t,out);
      out.x=point[0]+(i===2?4*t:0);
      out.y+=(point[1]-anchor[1])*(1-t);
      out.z+=(point[2]-anchor[2])*(1-t);
      return out;
    });
  });
  for(const point of [...border,...clear,centre,rim]){
    const [x,y]=point,[,h0,z0]=hem(x),ratio=(y-h0)/(a[1]-base[1]);
    guide(point,guides[2].map(([d,h],i)=>{
      const t=(i+1)/5;
      const fold=24*Math.sin(Math.PI*t)*Math.sin(Math.PI*ratio);
      const bowDepth=d+(base[2]-z0)*(1-t)-retract(x,t);
      return [mix(-z0,bowDepth,ratio)-fold,mix(h0,h,ratio)-fold*.58];
    }));
  }
  // Two equal arms share an elbow. Use the perpendicular bisector so
  // neither arm stretches as the top moves into the recess.
  const anchor=[571,875,-944],elbow=[571,0,0],tip=[571,0,0];
  const links=[0,1].map(()=>[[571,0,0],[571,0,0],[571,0,0],[571,0,0]]);
  function lever(points,a,b){
    const dy=(b[1]-a[1])*8/217,dz=(b[2]-a[2])*8/217;
    for(let i=0;i<4;i++){
      const end=i<2?a:b,sign=i===0||i===3?1:-1;
      points[i][1]=end[1]+dz*sign;
      points[i][2]=end[2]-dy*sign;
    }
  }
  const end=new T.Vector3();
  function linkage(t){
    motion.getPoint(t,pivot);
    tuck=ease((t-.84)/.16);
    cos=Math.cos(pivot.z*Math.PI/180);
    sin=Math.sin(pivot.z*Math.PI/180);
    tracks.get(u)(t,end);
    const dy=end.y-anchor[1],dz=end.z-anchor[2];
    const k=Math.sqrt(Math.max(0,217**2/(dy*dy+dz*dz)-.25));
    elbow[1]=anchor[1]+dy*.5+dz*k;
    elbow[2]=anchor[2]+dz*.5-dy*k;
    tip[1]=end.y;
    tip[2]=end.z;
    lever(links[0],anchor,elbow);
    lever(links[1],elbow,tip);
  }
  linkage(0);
  surface('AP1 folding rails',rubber,links);
  // The moving and parked folds share a single geometry and material.
  // Reveal them as the front bow rotates below the rear shelf.
  const stack=folded.clone();
  group.add(stack);
  function pose(t,down){
    articulate(t,down);
    stack.visible=t>.75;
    stack.position.y=-.063*(1-ease((t-.75)/.23));
  }
  // Power windows start 0.5 s before the motors. Reverse the sequence
  // on closing to include raising both windows with the single game key.
  const duration=6;
  function sequence(seconds){
    pose(ease((seconds-.5)/(duration-.5)),ease(seconds/1.15));
  }
  return {group,pose,sequence,duration};
}

// Accessory aluminium shell. The curved glass extends into both painted
// sail panels. The catches are inside the car (Honda AII 22198).
export function s2000DetachableTop(glass,roof){
  const parts=topSurfaces(glass,'AP1 DHT',roof);
  const {surface,strip,pane,rubber,group}=parts;
  group.name='AP1 detachable hardtop';
  roof.side=T.DoubleSide;
  // The genuine hardtop glass wraps further forward than the fabric
  // rain rail. The seal lands on the same deck plane, just behind the
  // door jamb (see the HMR AP1 rear three-quarter photographs).
  const pillarBase=quarter(1024,deck(1024));
  const corner=quarter(807,1172);
  const rows=[header,bow(272,1272,side(272,1206)),bow(451,1285,side(451,1205)),
    bow(589,1282,quarter(589,1197)),bow(807,1260,corner),
    bow(912,1231,quarter(940,1149),corner)];
  const {opening}=canopy(parts,'AP1 DHT',roof,rows);
  const [,,,s,u,v,w,j]=opening;
  const [a,b,c,d]=rows.at(-1);
  // Honda service manual 20-32 and 22-149. Roll both sides of the
  // opening into the quarter plane. The gasket follows the same line
  // down to the foot, including its two rounded corners.
  const cap=[a,b,between(b,c,.68),c,between(c,d,.37),between(c,d,.73),d];
  const upper=[[0,1210,-949],[277,1206,-946],[405,1199,-942],[472,1189,-940],
    [527,1172,-944],[565,1137,-966],between(d,pillarBase,.10)];
  const middle=[[0,1104,-1170],[273,1100,-1165],[435,1096,-1145],[531,1090,-1102],
    [579,1081,-1054],[603,1069,-999],between(d,pillarBase,.39)];
  // The dark lower band follows the visible sill in the straight rear view.
  const lower=[[0,1016,-1360],[278,1020,-1340],[435,1021,-1294],[535,1016,-1227],
    [600,1011,-1128],[624,1012,-1031],between(d,pillarBase,.68)];
  const bottom=[[0,1450],[282,1436],[435,1400],[557,1324],[630,1214],[661,1105]]
    .map(([x,d])=>[x,deck(d),-d]);
  bottom.push(pillarBase);
  const paneRows=[upper,middle,lower].map(row=>row.slice(0,-1));
  const rear=surface('AP1 DHT rear glass',pane,[...strip(paneRows[0],paneRows[1]),...strip(paneRows[1],paneRows[2])]);
  rear.material=pane.clone();
  rear.material.opacity=.54;
  const edge=row=>row.slice(-2);
  const heelEdge=between(j,w,.055),footEdge=between(pillarBase,d,.04);
  surface('AP1 DHT glazing seal',rubber,[...strip(cap,upper),...strip(edge(upper),edge(middle)),
    ...strip(edge(middle),edge(lower)),...strip(lower,bottom),[j,pillarBase,footEdge,heelEdge]]);
  const pillars=[[s,u,v,corner],[corner,v,w,d],[w,heelEdge,footEdge,d]];
  surface('AP1 DHT pillars',roof,pillars);
  // Service manual 20-55. Inner pillar trim under the window moulding.
  const liner=([x,y,z])=>[x-11,y-1,z];
  surface('AP1 DHT pillar trim',rubber,pillars.map(face=>face.map(liner)));
  // The hardtop reaches beyond the convertible rain rail. Interior
  // trim spans the shelf all the way to the lower window moulding.
  const ledge=lower.map(([x])=>[x,960,-993]);
  surface('AP1 DHT rear lining',rubber,strip(ledge,lower));
  return group;
}
