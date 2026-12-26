// ND fabric roof. The front rail remains above the stack. The middle bows
// double back, and the rigid glass pivots into the space behind the hoops.
// Dimensions follow the two elevations in the 2024 Japanese catalogue.
import {T} from './three-context.mjs';
import {softTopController,topSurfaces,roofJoint} from './soft-top.mjs';
import {carFacets} from './car-mesh-kit.mjs';

const header=[[0,1210,-122.8676],[433.3904,1191.466,-141.0304],[572.6918,1153.6891,-167.0947]];
const brow=[[0,1218,-213],[448,1201,-213],[574,1151,-213]];
const peak=[[0,1230,-388],[452,1215,-388],[575,1156,-388]];
const latch=[982,936,0];
const divider=[708.3928,839.1265,178.8699],sill=[734,828,-550];
const belt=z=>828+34*Math.max(0,(-z-550)/253);

function leadingEdge(point,[depth,height,angle],out){
  const [,h,z]=header[0],dy=point[1]-h,d=z-point[2];
  const c=Math.cos(angle*Math.PI/180),s=Math.sin(angle*Math.PI/180);
  return out.set(point[0],height+dy*c+d*s,-depth-d*c+dy*s);
}

// Batch the actual end pose once for stationary cars. This keeps the
// seams, cloth and backlight in place when the moving rig is detached.
let parked;
function foldedSurfaces(glass,cloth){
  if(parked)return parked;
  const top=build(glass,cloth);
  top.pose(1,1);
  const canvas=[],hem=[],pane=[];
  for(const part of top.group.children){
    const {geometry:g,material:m}=part;
    if(part.visible){
      const vertices=m===cloth?canvas:m.transparent?pane:hem;
      const p=g.attributes.position;
      for(const i of g.index.array)vertices.push(p.getX(i),p.getY(i),p.getZ(i));
    }
    g.dispose();
  }
  return parked={canvas,hem,pane};
}

export function ndSoftTop(cabin,glass,cloth){
  Object.assign(cloth,{side:T.DoubleSide,roughness:.96,metalness:0});
  const stack=new T.Group();
  cabin.add(stack);
  const {canvas,hem,pane}=foldedSurfaces(glass,cloth);
  const lining=new T.MeshStandardMaterial({color:0x111419,roughness:.76,side:T.DoubleSide});
  const rear=glass.clone();
  Object.assign(rear,{side:T.DoubleSide,transparent:true,opacity:.38,depthWrite:false});
  carFacets(stack,canvas,cloth).name='ND folded canvas';
  carFacets(stack,hem,lining).name='ND folded hem';
  const stowed=carFacets(stack,pane,rear);
  stowed.name='ND folded glass';
  stowed.castShadow=false;
  // The narrow return under the front corner of each window stays put.
  const base=[733.0967,827.7356,269.5592];
  const lip=[divider,base,sill],other=lip.map(([x,y,z])=>[-x,y,z]).reverse();
  carFacets(cabin,[...lip,...other].flat().map(n=>n/1000),lining).name='ND sill seals';
  return softTopController(cabin,()=>build(glass,cloth),stack);
}

function build(glass,cloth){
  const {group,surface,strip,pane,rubber,tracks,pose}=topSurfaces(glass,'ND',cloth,belt,345,linkage,slideGlass);
  const bow=[[0,1224,-582],[450,1208,-582],[578,1142,-582]];
  const aft=[[0,1210,-740],[443,1189,-740],[589,1112,-740]];
  const pitch=.602,angle=Math.atan(pitch),paneBase=947;
  const onPane=(x,d)=>[x,paneBase+(1248-d)*pitch,-d];
  const last=[[0,1167,-893],[414,1144,-919],[572,1090,-1010]];
  const start=header.map((p,i)=>p.map((v,j)=>v+.12*(brow[i][j]-v)));
  surface('ND header seal',rubber,strip(header,start));
  const rows=[start,brow,peak,bow,aft,last];
  surface('ND canvas crown',cloth,rows.slice(1).flatMap((row,i)=>strip(rows[i],row)));
  // The lower corners meet the actual door seam and the painted boot.
  const onBelt=d=>[734+(713.7159-734)*(d-550)/253,belt(-d),-d];
  const foot=onBelt(696.7),corner=[713.7159,862,-803];
  const heel=[616,922,-1317],base=[0,922,-1317];
  const knee=[600,1118,-670],post=[632,1054,-708];
  const rail=[header[2],brow[2],peak[2],bow[2],knee,post,foot];
  const window=[[563.9285,1139.1242,-210.5028],[581,1137,-229],[582,1141,-388],
    [588,1129,-577],[605,1105,-657],[636,1044,-693],onBelt(682)];
  // Stop each corner on the actual curved beltline. The leading edge
  // runs down the A post, the trailing edge slides clear of its seal.
  function slideGlass(point,t,out){
    const [x,h,z]=point;
    if(h<860)return out.fromArray(point);
    const d=-z;
    const sillX=708.3928+(734-708.3928)*(d+178.8699)/(550+178.8699);
    const target=point===window[0]?divider:d>550?onBelt(Math.min(674,d)):[sillX,828,z];
    return out.set(x+(target[0]-x)*t,h+(target[1]-h)*t,z+(target[2]-z)*t);
  }
  surface('ND door glass',pane,[[sill,divider,...window]]);
  const frame=[[0,978],[253,980],[329,987],[373,1003],[400,1044],[420,1198],
    [415,1227],[387,1241],[303,1248],[0,1248]].map(p=>onPane(...p));
  const clear=[[0,989],[252,991],[327,998],[368,1014],[392,1053],[411,1197],
    [404,1217],[383,1230],[301,1237],[0,1237]].map(p=>onPane(...p));
  const [a,b,c,d,e,f,g,h,i,j]=frame;
  const [centre,turn,side]=last;
  // The lower seam tracks the lip of the well. Its inner folds travel
  // down inside the rim, away from the edge of the rigid backlight.
  const trough=[616,891,-974],heelFold=[575,955,-1217],wing=[608,981,-1109];
  const crossing=[621,996,-963],lower=[313,941,-1270];
  surface('ND canvas quarters',cloth,[
    [bow[2],knee,aft[2]],[crossing,side,aft[2],knee,post],[post,foot,corner,crossing],
    [crossing,corner,trough],[crossing,trough,wing,side],[centre,turn,b,a],[turn,c,b],[turn,d,c],[turn,side,e,d],
    [side,f,e],[side,wing,f],[wing,heelFold,g,f],[heelFold,h,g],[heelFold,i,h],[heelFold,heel,lower,i],[heel,base,lower],[lower,base,j,i],
    [wing,trough,heel],[wing,heel,heelFold]
  ]);
  surface('ND window seals',rubber,[...strip(rail,window),...strip(frame,clear)]);
  surface('ND rear glass',pane,[clear]);

  // Guide coordinates are estimated. The raised nose passes over the
  // occupant first and drops only after crossing the rear of the hoops.
  function curve(rows){
    return new T.CatmullRomCurve3(rows.map(([d,h,r=0])=>new T.Vector3(d,h,r)),false,'catmullrom');
  }
  const guide=curve([[-header[0][2],header[0][1]],[168,1363,-12],[343,1465,-22],[587,1486,-27],
    [807,1405,-28],[967,1214,-19],latch]);
  const p=new T.Vector3(),control=[0,0,0];
  for(const point of [...header,...start,...brow,...peak]){
    tracks.set(point,(t,out)=>leadingEdge(point,guide.getPoint(t,p).toArray(control),out));
  }
  function follow(row,keys,flatten=.57){
    const [,height,z]=row[0],path=curve([[-z,height],...keys]);
    for(const point of row){
      tracks.set(point,(t,out)=>{
        const v=path.getPoint(t,p);
        return out.set(point[0],v.y+(point[1]-height)*(1-flatten*t),
          -v.x+(point[2]-z)*(1-t));
      });
    }
  }
  follow(bow,[[638,1267],[766,1308],[945,1275],[1102,1172],[1198,1067],[1174,907]],.59);
  follow(aft,[[769,1207],[831,1217],[934,1210],[996,1147],[1030,1048],[1040,894]],.61);
  follow(last,[[922,1185],[956,1180],[983,1153],[995,1102],[990,1027],[1005,875]]);
  follow([knee],[[714,1153],[802,1186],[948,1190],[1070,1110],[1096,1007],[1066,929]]);
  follow([post],[[733,1075],[797,1111],[868,1115],[910,1048],[906,988],[886,925]]);
  function tuck(point,x,h,d){
    tracks.set(point,(t,out)=>out.set(
      point[0]+(x-point[0])*t,point[1]+(h-point[1])*t*t,point[2]-(d+point[2])*t));
  }
  tuck(heelFold,605,805,1278);
  tuck(lower,315,839,1313);
  tuck(wing,607,813,1094);
  tuck(crossing,614,915,989);
  // Draw the window weatherstrip into the thickness of the rolled hem.
  const edgePoint=new T.Vector3();
  for(const [i,w] of window.slice(0,-1).entries()){
    const anchor=rail[i];
    if(i<2){
      tracks.set(w,(t,out)=>{
        leadingEdge(w,guide.getPoint(t,p).toArray(control),out);
        return out.lerp(leadingEdge(anchor,control,edgePoint),.93*t);
      });
      continue;
    }
    const offset=new T.Vector3().fromArray(w).sub(new T.Vector3().fromArray(anchor));
    tracks.set(w,(t,out)=>{
      tracks.get(anchor)(t,out);
      out.addScaledVector(offset,1-.93*t);
      if(i>=3)out.x+=8*t;
      if(i===4)out.y+=8*t*(1-t);
      if(i===2)out.x+=5*t;
      return out;
    });
  }
  // One rotation for all corners of the backlight and the rubber edging.
  for(const point of [...frame,...clear]){
    const distance=(1248+point[2])/Math.cos(angle);
    tracks.set(point,(t,out)=>{
      const a=angle*(1-t);
      return out.set(point[0],paneBase-(paneBase-849)*t**2+distance*Math.sin(a),-1248-52*(1-(1-t)**3)+distance*Math.cos(a));
    });
  }

  // Mirrored folding rails pivot on the bracket just behind the seat.
  const pivot=[815,915],end=new T.Vector3();
  const arms=[pivot,[0,0],[0,0]].map(([d,h])=>[[595,h,-d-8],[595,h,-d+8]]);
  function linkage(t){
    tracks.get(post)(t,end);
    const tip=[-end.z,end.y-21];
    const elbow=roofJoint(pivot,tip,131,66,1);
    for(const [index,[d,h]] of [[1,elbow],[2,tip]]){
      for(const [i,v] of arms[index].entries()){
        v[1]=h;
        v[2]=-d+(i?8:-8);
      }
    }
  }
  linkage(0);
  surface('ND folding rails',rubber,[...strip(arms[0],arms[1]),...strip(arms[1],arms[2])]);
  return {group,pose};
}
