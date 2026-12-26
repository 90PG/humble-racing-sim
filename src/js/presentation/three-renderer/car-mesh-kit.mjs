// ========== 车身模块：mesh-kit ==========
// 车辆网格原语：网格/盒/四边形、共面 facets 几何、折痕法线、vehicleParts 工具箱、接触阴影。
import {T} from "./three-context.mjs";
import {lerp} from "../../simulation/math.mjs";

export function carMesh(parent,geometry,material){
  const mesh=new T.Mesh(geometry,material);
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

export function carBox(parent,material,w,h,d,x,y,z){
  const mesh=carMesh(parent,new T.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z);
  return mesh;
}

export function carQuad(vertices,a,b,c,d){
  vertices.push(...a,...b,...c,...a,...c,...d);
}

// Keep the motion controls shared, but give every opaque roof triangle
// its own corners so recomputing normals during a fold never rounds a seam.
export function roofGeometry(xyz,indices,glass){
  const geo=new T.BufferGeometry();
  const coords=glass?xyz:indices.flatMap(i=>xyz.slice(i*3,i*3+3));
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  geo.setIndex(glass?indices:indices.map((_,i)=>i));
  geo.computeVertexNormals();
  return geo;
}

export function carFacetGeometry(vertices){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  return geometry;
}

export function carFacets(parent,vertices,material){
  return carMesh(parent,carFacetGeometry(vertices),material);
}

// 导入 Blender 的材质分组。共边顶点使用同一坐标，展开后让每个三角面独立计算法线。
export function carMeshPart(mesh,key,out=[]){
  const {xyz}=mesh;
  for(const i of mesh[key])out.push(xyz[3*i]/1000,xyz[3*i+1]/1000,xyz[3*i+2]/1000);
  return out;
}
// Build flat panels directly into one triangle buffer per material. Each ring
// winds outwards when seen from the next station. Keep the bends shared so
// adjacent panels meet even where the section changes size or direction.
export function vehicleParts(parent,bindTriangle=null){
  const batches=new Map();
  function add(material,geo){
    if(!batches.has(material))batches.set(material,[]);
    const points=batches.get(material),p=geo.attributes.position;
    for(let i=0;i<(geo.index?.count??p.count);i++){
      const j=geo.index?geo.index.getX(i):i;
      points.push(p.getX(j),p.getY(j),p.getZ(j));
    }
    geo.dispose();
  }
  function block(mat,w,h,l,x,y,z,angle=0){
    add(mat,new T.BoxGeometry(w,h,l).rotateX(angle).translate(x,y,z));
  }
  function ball(mat,x,y,z,w,h,l){
    add(mat,new T.SphereGeometry(1,12,8).scale(w,h,l).translate(x,y,z));
  }
  function tube(mat,a,b,r,end=r,n=10){
    const start=new T.Vector3(...a),v=new T.Vector3(...b).sub(start);
    const center=start.addScaledVector(v,.5);
    const geo=new T.CylinderGeometry(end,r,v.length(),n);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    add(mat,geo.translate(center.x,center.y,center.z));
  }
  function panel(mat,points){
    if(!batches.has(mat))batches.set(mat,[]);
    const out=batches.get(mat);
    for(let i=2;i<points.length;i++){
      bindTriangle?.(mat,points[0],points[i-1],points[i]);
      out.push(...points[0],...points[i-1],...points[i]);
    }
  }
  function loft(material,rings,caps=true){
    const face=typeof material==='function'?material:()=>material;
    if(caps)panel(face(0,0),rings[0].slice().reverse());
    for(let i=1;i<rings.length;i++){
      const a=rings[i-1],b=rings[i];
      for(let j=0;j<a.length;j++){
        const k=(j+1)%a.length;
        panel(face(i-1,j),[a[j],a[k],b[k],b[j]]);
      }
    }
    if(caps)panel(face(rings.length-2,0),rings.at(-1));
  }
  // A beam's local axes stay square to its ends. Four sides keep frame
  // rails and brackets as simple as the cars' trim.
  function beam(mat,start,end,radius,tip=radius,sides=4){
    const axis=new T.Vector3(...end).sub(new T.Vector3(...start)).normalize();
    const u=Math.abs(axis.x)<.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0);
    const v=new T.Vector3().crossVectors(axis,u).normalize();
    u.crossVectors(v,axis);
    const ring=(center,r)=>Array.from({length:sides},(_,i)=>{
      const a=(2*i+1)*Math.PI/sides,k=r/Math.cos(Math.PI/sides);
      return new T.Vector3(...center).addScaledVector(u,k*Math.cos(a)).addScaledVector(v,k*Math.sin(a)).toArray();
    });
    loft(mat,[ring(start,radius),ring(end,tip)]);
  }
  // Rear-to-front stations in metres. Wide sides and a narrow chamfer
  // either side of the top plane follow the same lines as a car bonnet.
  function shell(mat,rows,x=0){
    loft(mat,rows.map(([z,w,lo,hi])=>[
      [x-w,lo,z],[x+w,lo,z],[x+w,lerp(lo,hi,.69),z],
      [x+w*.69,hi,z],[x-w*.69,hi,z],[x-w,lerp(lo,hi,.69),z]
    ]));
  }
  function finish(){
    for(const [mat,vertices] of batches)carFacets(parent,vertices,mat);
  }
  return {block,ball,tube,panel,loft,beam,shell,finish};
}

export function contactShadow(){
  // 台架沙箱在 Node 侧 require 本模块，无 DOM——回退空贴图（台架不读影子像素）。
  if(typeof document==='undefined')return new T.Texture();
  const c=document.createElement('canvas');c.width=c.height=128;
  const x=c.getContext('2d'),g=x.createRadialGradient(64,64,10,64,64,62);
  g.addColorStop(0,'rgba(0,0,0,.85)');g.addColorStop(.55,'rgba(0,0,0,.46)');g.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=g;x.fillRect(0,0,128,128);return new T.CanvasTexture(c);
}
