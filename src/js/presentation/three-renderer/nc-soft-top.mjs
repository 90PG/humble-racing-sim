// NC1–3 share the windscreen, cockpit and rear shelf. Coordinates in mm,
// measured from mid-wheelbase on Mazda-MX-5-NC1/side.png.
import {ncLanding} from '../../simulation/vehicle-dynamics/car-shapes/nc-deck.mjs';
import {T} from './three-context.mjs';
import {ncFrontBow,ncHeader,ncHeaderSeal,ncRailSlope,ncSideGlass} from './nc-roof-edge.mjs';
import {softTopController,topSurfaces} from './soft-top.mjs';

export function ncSoftTop(cabin,glass){
  return softTopController(cabin,()=>buildTop(glass));
}

function buildTop(glass){
  const cloth=new T.MeshStandardMaterial({color:0x272a30,roughness:.96,side:T.DoubleSide});
  const {surface,strip,rubber,pane,tracks,group,pose}=topSurfaces(glass,'NC',cloth,z=>846-.03*z,340,linkage);
  // The leading hem follows the frame. The window meets the trailing rail
  // of ncWindscreen. Last bow clears the two roll hoops at z = -881.
  // The crown and rolled edge have fixed transverse slopes. Their
  // intersection keeps the cloth between any two bows in one plane.
  const firstLip=[590,1161,-242],railSlope=ncRailSlope(firstLip);
  function section(z,h,x,y){
    const w=(x-railSlope*(h-y))/(1-railSlope*.032);
    return [[0,h,z],[w,h-.032*w,z],[x,y,z]];
  }
  // A single plane from the trailing door edge to the boot shoulder.
  const skirt=ncLanding;
  const taper=(727-skirt[0]-.47*(skirt[1]-865))/(-skirt[2]-645);
  const quarter=(y,d)=>727-.47*(y-865)-taper*(d-645);
  const rows=[
    ncHeader(),
    section(firstLip[2],1245,firstLip[0],firstLip[1]),
    section(-475,1245,586,1164),
    section(-656,1239,quarter(1161,656),1161),
    section(-805,1210,quarter(1126,805),1126),
    section(-895,1161.5,quarter(1084,1014),1084)
  ];
  // Cut the last bow with the rear plane. All cloth around the
  // glass now shares that plane all the way out to the boot corners.
  const pitch=.65;
  for(const p of rows.at(-1))p[2]=skirt[2]+(p[1]-skirt[1])/pitch;
  const bowFront=ncFrontBow(firstLip,section,1242);
  const seam=ncHeaderSeal(rows[0],bowFront);
  surface('NC header seal',rubber,strip(rows[0],seam));
  const crown=strip(seam,bowFront),edge=[];
  for(let i=1;i<rows.length;i++){
    const [a,b,c]=i===1?bowFront:rows[i-1],[d,e,f]=rows[i];
    crown.push([a,b,e,d]);
    edge.push([b,c,f,e]);
  }
  surface('NC canvas crown',cloth,crown);
  const lip=rows.map(r=>r[2]);
  const opening=[...lip.slice(0,3),[595,1156,-555],
    [quarter(1125,611),1125,-611],[quarter(1065,633),1065,-633],[727,865,-645]];
  const foot=[724.209,844.768,68],divider=[659.572,988.578,103];
  const window=ncSideGlass(opening);
  const [mid,bow,corner]=rows.at(-1);
  const base=[0,skirt[1],skirt[2]];
  // A rigid, planar pane pitched at the side drawing's 0.65 rise/run.
  const onGlass=(x,d)=>[x,skirt[1]+(-skirt[2]-d)*pitch,-d];
  // Mazda Japan spec p.7, 1720 mm body width. The clear opening is
  // about 826 x 170 mm in rear projection, with rounded lower corners.
  const frame=[[0,900],[218,909],[321,922],[370,946],[398,989],
    [416,1065],[421,1136],[410,1165],[381,1180],[310,1185],[0,1185]].map(p=>onGlass(...p));
  const rear=[[0,911],[217,920],[318,934],[364,957],[390,999],
    [408,1070],[413,1132],[403,1155],[378,1168],[309,1174],[0,1174]].map(p=>onGlass(...p));
  const [a,b,c,d,e,f,g,h,i,j,k]=frame;
  edge.push([lip[2],opening[3],lip[3]],
    [lip[3],opening[3],opening[4]],[lip[3],opening[4],opening[5]],
    [lip[3],opening[5],lip[4]],[lip[4],opening[5],corner],
    [corner,opening[5],opening[6],skirt],
    [mid,bow,b,a],[bow,c,b],[bow,d,c],[bow,corner,e,d],
    [corner,f,e],[corner,skirt,g,f],[skirt,h,g],[skirt,i,h],[skirt,j,i],[skirt,base,k,j]);
  surface('NC canvas quarters',cloth,edge);
  surface('NC window seals',rubber,[...strip(window,opening),...strip(frame,rear)]);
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
  seam.forEach(p=>follow(p,0));
  bowFront.forEach(p=>follow(p,0));
  follow(window[0],0);
  // Rear edge of the side aperture folds towards the fixed belt anchor.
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
  const angle0=Math.atan(pitch);
  for(const point of [...frame,...rear]){
    const length=(1185+point[2])/Math.cos(angle0);
    tracks.set(point,(t,out)=>{
      const angle=angle0*(1-t);
      return out.set(point[0],frame.at(-1)[1]-119.5*t+length*Math.sin(angle),-1185-43*t+length*Math.cos(angle));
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
  return {group,pose};
}
