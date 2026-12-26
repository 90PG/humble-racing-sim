// NC1–3 share the windscreen, cockpit and rear shelf. Coordinates in mm,
// measured from mid-wheelbase on Mazda-MX-5-NC1/side.png.
import {ncLanding} from '../../simulation/vehicle-dynamics/car-shapes/nc-deck.mjs';
import {T} from './three-context.mjs';
import {carMesh} from './car-mesh-kit.mjs';

export function ncSoftTop(cabin,glass){
  let top,elapsed=0,duration=0,closed=false,done;
  function finish(){
    closed=!closed;
    duration=0;
    top.group.visible=closed;
    if(closed)top.pose(0,0);
    else cabin.remove(top.group);
    const callback=done;
    done=undefined;
    callback?.(closed);
  }
  return {
    get group(){return top?.group},
    get closed(){return closed},
    get moving(){return duration>0},
    toggle(onComplete){
      if(duration)return;
      top??=buildTop(glass);
      if(!closed)cabin.add(top.group);
      done=onComplete;
      duration=closed?2.4:2.8;
      elapsed=0;
      top.group.visible=true;
      top.pose(closed?0:1,closed?0:1);
      return !closed;
    },
    update(dt){
      if(!duration)return;
      elapsed+=dt;
      if(elapsed>=duration-1e-9)return finish();
      // The game bundles the driver's separate window operation with the roof.
      const t=closed?elapsed/duration:1-elapsed/duration;
      top.pose(ease((t-.18)/.82),ease(t/.18));
    },
    settle(){
      if(!duration)return;
      done=undefined;
      finish();
    }
  };
}

function ease(t){
  t=Math.min(1,Math.max(0,t));
  return t*t*(3-2*t);
}

function buildTop(glass){
  const group=new T.Group();
  group.name='NC soft top';
  // One half per surface. Weld the crown across the centreline and keep
  // the rolled edge, window seals and panes on their own normals.
  const parts=[],tracks=new Map();
  function surface(name,material,faces){
    const points=[];
    const xyz=[],indices=[],vertices=new Map();
    function index(point,side){
      const [x,y,z]=point;
      const key=[side*x,y,z].join();
      if(!vertices.has(key)){
        vertices.set(key,xyz.length/3);
        points.push({point,side});
        xyz.push(side*x/1000,y/1000,z/1000);
      }
      return vertices.get(key);
    }
    for(const face of faces)for(const side of [1,-1]){
      const ids=face.map(p=>index(p,side));
      for(let i=2;i<ids.length;i++){
        if(side<0)indices.push(ids[0],ids[i],ids[i-1]);
        else indices.push(ids[0],ids[i-1],ids[i]);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const part=carMesh(group,geo,material);
    parts.push({part,points});
    part.name=name;
    part.castShadow=!material.transparent;
  }
  function strip(a,b){
    return a.slice(1).map((p,i)=>[a[i],p,b[i+1],b[i]]);
  }
  const cloth=new T.MeshStandardMaterial({color:0x272a30,roughness:.96,side:T.DoubleSide});
  const rubber=new T.MeshStandardMaterial({color:0x111419,roughness:.76,side:T.DoubleSide});
  const pane=glass.clone();
  Object.assign(pane,{side:T.DoubleSide,transparent:true,opacity:.38,depthWrite:false});

  // The leading hem overlaps the frame. The window meets the trailing rail
  // of ncWindscreen. Last bow clears the two roll hoops at z = -881.
  const rows=[
    [[0,1241,-81],[515,1225,-89],[591.928,1147.611,-90]],
    [[0,1239,-242],[515,1222,-242],[586,1169,-242]],
    [[0,1245,-475],[507,1228,-475],[581,1177,-475]],
    [[0,1236,-656],[499,1218,-656],[578,1161,-656]],
    [[0,1215,-805],[480,1197,-805],[563,1126,-805]],
    [[0,1161,-895],[459,1150,-895],[550,1084,-895]]
  ];
  const crown=[],edge=[];
  for(let i=1;i<rows.length;i++){
    const [a,b,c]=rows[i-1],[d,e,f]=rows[i];
    crown.push([a,b,e,d]);
    edge.push([b,c,f,e]);
  }
  const rail=[[0,1220.626,-116.077],[524.316,1201.829,-128]];
  const [front,shoulder,pillar]=rows[0];
  surface('NC front header',rubber,[[front,rail[0],rail[1],shoulder],[shoulder,rail[1],pillar]]);
  surface('NC canvas crown',cloth,crown);
  const lip=rows.map(r=>r[2]);
  const opening=[lip[0],[590,1156,-242],[586,1164,-475],[595,1152,-555],
    [612,1118,-611],[634,1065,-633],[727,865,-645]];
  const foot=[724.209,844.768,68],divider=[659.572,988.578,103];
  const window=[lip[0],[592,1145,-242],[589,1152,-475],[597,1140,-552],
    [614,1107,-601],[637,1059,-620],[727,864.6,-632]];
  const skirt=ncLanding,waist=[654,875,-785];
  const [mid,bow,corner]=rows.at(-1);
  const base=[0,skirt[1],skirt[2]];
  // A rigid, planar pane pitched at the side drawing's 0.65 rise/run.
  const onGlass=(x,d)=>[x,1158-(d-895)*.65,-d];
  const frame=[[0,926],[382,926],[419,950],[447,1159],[425,1185],[0,1185]].map(p=>onGlass(...p));
  const rear=[[0,937],[378,937],[406,956],[434,1153],[419,1174],[0,1174]].map(p=>onGlass(...p));
  const [a,b,c,d,e,f]=frame;
  edge.push([lip[0],opening[1],lip[1]],[lip[1],opening[1],opening[2],lip[2]],
    [lip[2],opening[2],opening[3]],[lip[2],opening[3],lip[3]],
    [lip[3],opening[3],opening[4]],[lip[3],opening[4],opening[5]],
    [lip[3],opening[5],lip[4]],[lip[4],opening[5],corner],
    [corner,opening[5],opening[6],waist],[corner,waist,skirt],
    [mid,bow,b,a],[bow,c,b],[bow,corner,c],[corner,skirt,d,c],
    [skirt,e,d],[skirt,base,f,e]);
  surface('NC canvas quarters',cloth,edge);
  surface('NC window seals',rubber,[[lip[0],window[1],opening[1]],
    ...strip(window.slice(1),opening.slice(1)),...strip(frame,rear)]);
  surface('NC rear glass',pane,[rear]);
  surface('NC door glass',pane,[[divider,...window,foot]]);
  // Z-fold: the header stays on top, the middle bow doubles back, and
  // the rear pane lies flat underneath. Side elevation guides in mm at
  // 0, 25, 50, 75 and 100% travel. Intermediate poses are estimates.
  function guide(point,keys){
    const [x,y,z]=point;
    const curve=new T.CatmullRomCurve3([[-z,y],...keys].map(([d,h])=>new T.Vector3(x,h,-d)),false,'catmullrom');
    return (t,out)=>curve.getPoint(t,out);
  }
  const paths=[
    [[210,1380],[481,1480],[849,1290],[922,881]],
    [[368,1337],[634,1431],[1004,1246],[1054,886]],
    [[594,1274],[855,1360],[1229,1182],[1232,912]],
    [[747,1222],[949,1206],[1021,1097],[1082,884]],
    [[858,1174],[946,1112],[948,1025],[950,878]],
    [[906,1135],[921,1078],[921,998],[918,860]]
  ];
  const bows=rows.map(([center],i)=>guide(center,paths[i]));
  function follow(point,i){
    const [,y,z]=rows[i][0];
    tracks.set(point,(t,out)=>{
      bows[i](t,out);
      out.x=point[0];
      out.y+=(point[1]-y)*(1-.79*t);
      out.z+=(point[2]-z)*(1-t);
      return out;
    });
  }
  rows.forEach((row,i)=>row.forEach(p=>follow(p,i)));
  rail.forEach(p=>follow(p,0));
  // Rear edge of the side aperture folds towards the fixed belt anchor.
  follow(opening[1],1);
  follow(opening[2],2);
  const sidePaths=[
    [[659,1210],[884,1240],[1094,1112],[1170,893]],
    [[705,1160],[906,1150],[1036,1042],[1090,884]],
    [[714,1080],[884,1050],[955,975],[960,870]]
  ];
  for(let i=3;i<=5;i++)tracks.set(opening[i],guide(opening[i],sidePaths[i-3]));
  for(let i=1;i<window.length;i++){
    const a=opening[i],b=window[i];
    tracks.set(b,(t,out)=>{
      const path=tracks.get(a);
      if(path)path(t,out);
      else out.fromArray(a);
      out.x=b[0];
      out.y+=(b[1]-a[1])*(1-t);
      out.z+=(b[2]-a[2])*(1-t);
      return out;
    });
  }
  // Rotate the complete pane and gasket together around the bottom bow.
  const pitch=Math.atan(.65);
  for(const point of [...frame,...rear]){
    const length=(1185+point[2])/Math.cos(pitch);
    tracks.set(point,(t,out)=>{
      const angle=pitch*(1-t);
      return out.set(point[0],969.5-116*t+length*Math.sin(angle),-1185-43*t+length*Math.cos(angle));
    });
  }
  // Paired 170 mm links share an elbow. Solve it in the side plane so
  // both arms keep their length as the fabric folds around the rail.
  const pivot=[600,874,-825],joint=[600,0,0],tip=[600,1118,-611];
  const arms=[pivot,joint,tip].map(([x,y,z])=>[[x,y,z-9],[x,y,z+9]]);
  const end=new T.Vector3();
  function linkage(t){
    tracks.get(opening[4])(t,end);
    const dy=end.y-pivot[1],dz=end.z-pivot[2];
    const bend=Math.sqrt(Math.max(0,170**2/(dy*dy+dz*dz)-.25));
    joint[1]=pivot[1]+dy*.5+dz*bend;
    joint[2]=pivot[2]+dz*.5-dy*bend;
    tip[1]=end.y;
    tip[2]=end.z;
    for(const i of [1,2]){
      const node=i===1?joint:tip;
      for(const [j,p] of arms[i].entries()){
        p[1]=node[1];
        p[2]=node[2]+(j?9:-9);
      }
    }
  }
  linkage(0);
  surface('NC folding rails',rubber,strip(arms[0],arms[1]).concat(strip(arms[1],arms[2])));
  const v=new T.Vector3();
  function pose(t,down){
    linkage(t);
    for(const {part,points} of parts){
      const door=part.name==='NC door glass';
      part.visible=door?down<1:t<1;
      if(!part.visible)continue;
      const g=part.geometry,p=g.attributes.position;
      points.forEach(({point,side},i)=>{
        const path=tracks.get(point);
        if(door){
          v.fromArray(point);
          const sill=846-0.03*v.z;
          const drop=Math.min(340*down,Math.max(0,v.y-sill));
          v.y-=drop;
          v.x+=drop*.44;
        }else if(t&&path)path(t,v);
        else v.fromArray(point);
        p.setXYZ(i,side*v.x/1000,v.y/1000,v.z/1000);
      });
      p.needsUpdate=true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
      if(g.boundingBox)g.computeBoundingBox();
    }
  }
  return {group,pose};
}
