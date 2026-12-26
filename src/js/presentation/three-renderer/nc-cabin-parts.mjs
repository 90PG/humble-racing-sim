import {T} from './three-context.mjs';
import {roofGeometry,carMesh} from './car-mesh-kit.mjs';

// Mirror the sections before splitting painted faces at their fold lines.
export function skin(parent,material,faces){
  const vertices=new Map(),xyz=[],indices=[];
  function index([x,y,z],side){
    const key=[side*x,y,z].join();
    if(!vertices.has(key)){
      vertices.set(key,xyz.length/3);
      xyz.push(side*x/1000,y/1000,z/1000);
    }
    return vertices.get(key);
  }
  for(const face of faces)for(const side of [1,-1]){
    const ids=[...new Set(face.map(p=>index(p,side)))];
    if(side<0)ids.reverse();
    for(let i=2;i<ids.length;i++)indices.push(ids[0],ids[i-1],ids[i]);
  }
  const geo=roofGeometry(xyz,indices,material.transparent);
  const mesh=carMesh(parent,geo,material);
  mesh.castShadow=!material.transparent;
  return mesh;
}

export function strip(a,b){
  return a.slice(1).map((p,i)=>[a[i],p,b[i+1],b[i]]);
}

// The rear face of the RHT garnishes is silver. The fabric car keeps
// its dark rear faces even with the accessory shell fitted.
export function ncCabinParts(cabin,deck,paint){
  const dark=new T.MeshStandardMaterial({color:0x24292f,roughness:.72,side:T.DoubleSide});
  const satin=new T.MeshStandardMaterial({color:0xbac3cb,roughness:.44,metalness:.24,side:T.DoubleSide});
  const profile=[
    [-132,868,-98,868],[-94,1057,-62,1048],[-68,1092,-49,1063],
    [-39,1102,-34,1069],[39,1102,34,1069],[68,1092,49,1063],
    [94,1057,62,1048],[132,868,98,868]
  ];
  const rail=(z,i)=>profile.map(row=>[344+row[i],row[i+1],z]);
  const a=rail(-800,0),b=rail(-800,2),c=rail(-870,0),d=rail(-870,2);
  skin(cabin,dark,[...strip(a,c),...strip(d,b)]).name='NC roll hoops';
  skin(cabin,satin,strip(b,a)).name='NC hoop fronts';
  skin(cabin,deck?satin:dark,strip(c,d)).name='NC hoop backs';

  // The stop light belongs to the moving tonneau only on the RHT.
  const parent=deck||cabin,h=deck?962:928;
  const row=(w,y,z)=>[[0,h+y,-z],[w,h+y,-z]];
  const base=row(183,-4,1374),top=row(145,22,1364),nose=row(155,0,1286);
  const lens=row(164,2,1375),edge=row(142,19,1368);
  skin(parent,paint,[...strip(nose,top),[top[1],nose[1],base[1]],
    ...strip(top,edge),[top[1],edge[1],lens[1],base[1]],...strip(lens,base)]).name='NC stop lamp housing';
  const light=new T.MeshStandardMaterial({color:deck?0xd1d3d5:0xb5121c,roughness:.28,
    emissive:0xff1014,emissiveIntensity:0,side:T.DoubleSide});
  skin(parent,light,strip(edge,lens)).name=deck?'RHT high stop lamp':'NC high stop lamp';
  return light;
}
