// NC1–3 share the windscreen, cockpit and rear shelf. Coordinates in mm,
// measured from mid-wheelbase on Mazda-MX-5-NC1/side.png.
import {ncLanding} from '../../simulation/vehicle-dynamics/car-shapes/nc-deck.mjs';
import {T} from './three-context.mjs';
import {carMesh} from './car-mesh-kit.mjs';

export function ncSoftTop(cabin,glass){
  let top;
  return {
    get group(){return top},
    get closed(){return !!top?.visible},
    toggle(){
      if(!top){
        top=buildTop(glass);
        cabin.add(top);
      }else top.visible=!top.visible;
      return top.visible;
    }
  };
}

function buildTop(glass){
  const group=new T.Group();
  group.name='NC soft top';
  // One half per surface. Weld the crown across the centreline and keep
  // the rolled edge, window seals and panes on their own normals.
  function surface(name,material,faces){
    const xyz=[],indices=[],vertices=new Map();
    function index([x,y,z],side){
      const key=[side*x,y,z].join();
      if(!vertices.has(key)){
        vertices.set(key,xyz.length/3);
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
  return group;
}
