// Shared parts for the E46/2C and E93. Measurements are in body-local mm.
// The roof and the lids are built lazily. A parked car retains its original
// Blender batches and the same geometry for traffic and the garage.
import {T} from './three-context.mjs';
import {carBox,carMesh,carFacets,carQuad} from './car-mesh-kit.mjs';
import {topSurfaces,ease,roofJoint} from './soft-top.mjs';
import {skin,strip} from './nc-cabin-parts.mjs';

export {skin,strip};
export const phase=(t,start,end)=>ease((t-start)/(end-start));
export const between=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
export const bands=rows=>rows.slice(1).flatMap((row,i)=>strip(rows[i],row));

export function part(parent,name){
  const node=new T.Group();
  node.name=name;
  parent.add(node);
  return node;
}

export function finishes(glass){
  const pane=glass.clone();
  Object.assign(pane,{side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.43});
  const rubber=new T.MeshStandardMaterial({color:0x12161b,side:T.DoubleSide,roughness:.81});
  const alloy=new T.MeshStandardMaterial({color:0x43494f,metalness:.5,roughness:.4,side:T.DoubleSide});
  return {pane,rubber,alloy};
}

// Rotate a rigid module around the transverse axis through [y,z], carrying
// that point to [y1,z1]. All poses are absolute, including the return stroke.
export function locate(node,[y,z],[y1,z1],angle=0){
  const c=Math.cos(angle),s=Math.sin(angle);
  node.rotation.x=angle;
  node.position.set(0,(y1-c*y+s*z)/1000,(z1-s*y-c*z)/1000);
}

export function onPart(node,[y,z]){
  const c=Math.cos(node.rotation.x),s=Math.sin(node.rotation.x);
  return [1000*node.position.y+c*y-s*z,1000*node.position.z+s*y+c*z];
}

// Window guides are curved inward at the top. Each station stops at the
// belt as the glass slides into the door. Both panes remain single pieces.
export function sideWindows(parent,name,glass,rail,front,back,layout){
  const belt=z=>between(front,back,(front[2]-z)/(front[2]-back[2]));
  const slide=([x,y,z],t,v)=>{
    const [w,h]=belt(z),drop=Math.max(0,Math.min(450*t,y-h));
    const f=y>h?drop/(y-h):0;
    v.set(x+(w-x)*f,y-drop,z);
  };
  const {group,surface,pane,rubber,pose}=topSurfaces(glass,name,null,null,0,null,slide);
  group.name=name+' side windows';
  parent.add(group);
  if(layout){
    const {panes,seal}=layout(belt);
    surface(name+' door glass',pane,panes);
    surface(name+' door seal',rubber,[seal],true);
  }else{
    const base=rail.map(p=>belt(p[2]));
    surface(name+' door glass',pane,[[front,rail[0],base[0]],
      ...strip(rail,base),[base.at(-1),rail.at(-1),back]]);
  }
  return down=>pose(0,down);
}

// Identify the original non-indexed draw batch by its source vertices.
// Assembly adds mirrors, lamp meshes and a driver after building the cabin.
function drawBatch(parent,mesh,key){
  const ids=mesh[key];
  let batch;
  parent.traverse(node=>{
    if(batch)return;
    const pos=node.geometry?.attributes.position;
    if(pos?.count===ids.length&&ids.every((id,i)=>
      Math.abs(pos.getX(i)*1000-mesh.xyz[id*3])<.001&&
      Math.abs(pos.getY(i)*1000-mesh.xyz[id*3+1])<.001&&
      Math.abs(pos.getZ(i)*1000-mesh.xyz[id*3+2])<.001))batch=node;
  });
  return batch;
}

function section(node,ids,parent){
  const geo=new T.BufferGeometry();
  for(const [key,a] of Object.entries(node.geometry.attributes)){
    const array=new a.array.constructor(ids.length*a.itemSize);
    ids.forEach((id,i)=>array.set(a.array.subarray(id*a.itemSize,(id+1)*a.itemSize),i*a.itemSize));
    geo.setAttribute(key,new T.BufferAttribute(array,a.itemSize));
  }
  const mesh=carMesh(parent,geo,node.material);
  mesh.castShadow=node.castShadow;
  return mesh;
}

// The trunk and the E46 tonneau are real cuts in the body, not copies over
// a closed deck. The rear lamps retain their live brake-light material.
export function openingLid(parent,group,shape,name,liner,panels,height,stepZ){
  const lid=part(group,name+' lid'),well=part(group,name+' well');
  const fixed=new T.Group(),original=[],edges=new Map(),back=[];
  fixed.name=name+' fixed quarters';
  fixed.userData.omitFromTraffic=true;
  const {mesh}=shape;
  const trayZ=stepZ??-1.516;
  for(const [key,faces] of Object.entries(panels)){
    const node=drawBatch(parent,mesh,key);
    if(!node)throw new Error(name+' missing '+key+' batch');
    original.push(node);
    const moving=[],kept=[],active=new Set(faces);
    for(let i=0;i<mesh[key].length;i+=3){
      if(!active.has(i/3)){kept.push(i,i+1,i+2);continue}
      moving.push(i,i+1,i+2);
      const ids=mesh[key].slice(i,i+3);
      // Only structural faces contribute to the cut. The number plate
      // rides on the skin. The silver bow and upholstery are in the skin.
      if(key==='metal'&&mesh.xyz[ids[0]*3+1]<900)continue;
      for(let j=0;j<3;j++){
        const u=ids[j],v=ids[(j+1)%3],k=Math.min(u,v)+','+Math.max(u,v);
        if(!edges.delete(k))edges.set(k,[u,v]);
      }
      for(const id of ids)back.push(...under(point(id)));
    }
    section(node,kept,fixed).name=name+' stationary '+key;
    section(node,moving,lid).name=name+' moving '+key;
  }
  function point(id){
    return mesh.xyz.slice(3*id,3*id+3).map(u=>u/1000);
  }
  function under([x,y,z]){
    if(stepZ==null)return [x*.975,y-.027,z+.075*(trayZ-z)];
    // Tuck the backing inboard of the return around the outer tail lamps.
    if(Math.abs(x)>.518&&z<-2.215&&y>.905)return [x*.92,y-.013,z+.024];
    return [x*.977,y+(y<.81?.015:-.022),z+(z<-1.79?.019:-.018)];
  }
  const walls=[];
  // A shallow tray over the axle steps down into the boot aft of the
  // wheel tubs. Split both walls at exactly the same transverse station.
  function wall(a,b,aft){
    const floor=([x,,z])=>[x*(aft?1.085:1.003),aft?.535:height+.121*Math.max(0,Math.abs(x)-.56),z];
    const lo=floor(a),hi=floor(b);
    carQuad(walls,a,lo,hi,b);
    walls.push(...lo,...hi,0,aft?.535:height,trayZ);
  }
  for(const [i,j] of edges.values()){
    const a=point(i),b=point(j);
    carQuad(back,a,b,under(b),under(a));
    if(stepZ==null)wall(a,b,false);
    else if((a[2]<stepZ)===(b[2]<stepZ))wall(a,b,a[2]<stepZ);
    else{
      const seam=between(a,b,(stepZ-a[2])/(b[2]-a[2]));
      wall(a,seam,a[2]<stepZ);
      wall(seam,b,b[2]<stepZ);
      const x=seam[0];
      const c=[x*1.003,height+.121*Math.max(0,Math.abs(x)-.56),stepZ];
      const d=[x*1.085,.535,stepZ];
      carQuad(walls,[0,height,stepZ],c,d,[0,.535,stepZ]);
      walls.push(...c,...d,...seam);
    }
  }
  carFacets(lid,back,liner).name=name+' lid lining';
  carFacets(well,walls,liner).name=name+' compartment lining';
  function show(on){
    well.visible=lid.visible=on;
    if(on===!!fixed.parent)return;
    // The fleet always reads the full original shell. Only the player's
    // draw list switches to the cut-in-place version during movement.
    if(on)parent.add(fixed);
    else parent.remove(fixed);
    for(const node of original)node.visible=!on;
  }
  return {lid,well,show};
}

// Sliding piston and cylinder, paired left/right. Only the exposed rod
// changes length; both ends remain pinned to their respective moving parts.
export function struts(parent,name,barrel,steel,x,width=22,stroke=.221){
  const pair=part(parent,name),parts=[];
  for(const sign of [-1,1]){
    const mount=part(pair,name+(sign<0?' R':' L'));
    mount.position.x=sign*x/1000;
    const a=carBox(mount,barrel,width/1000,width/1000,1,0,0,0);
    const b=carBox(mount,steel,width/1500,width/1500,1,0,0,0);
    parts.push({mount,a,b});
  }
  return ([y,z],[v,w],active)=>{
    pair.visible=active;
    if(!active)return;
    const length=Math.hypot(v-y,w-z)/1000;
    const barrelLength=Math.min(stroke,length*.81);
    for(const {mount,a,b} of parts){
      mount.position.y=y/1000;
      mount.position.z=z/1000;
      mount.rotation.x=Math.atan2(y-v,w-z);
      a.scale.z=barrelLength;
      a.position.z=barrelLength/2;
      b.scale.z=length-barrelLength;
      b.position.z=barrelLength+b.scale.z/2;
    }
  };
}

// The two rigid members fold along the rear wall of the tray.
export function deckHinges(parent,name,liner,metal,x,base,end,a,b){
  const group=part(parent,name+' deck hinges');
  const sides=[1,-1].map(s=>{
    const arm=(length,dx)=>carBox(group,liner,.016,.022,length/1000,s*(x+dx)/1000,0,0);
    return [arm(a,-8),arm(b,8),carBox(group,metal,.039,.026,.026,s*x/1000,0,0)];
  });
  function pin(mesh,p,q){
    mesh.position.y=(p[0]+q[0])/2000;
    mesh.position.z=(p[1]+q[1])/2000;
    mesh.rotation.x=Math.atan2(p[0]-q[0],q[1]-p[1]);
  }
  return (lid,on)=>{
    group.visible=on;
    if(!on)return;
    const tip=onPart(lid,end),joint=roofJoint(base,tip,a,b,1);
    for(const [lower,upper,pivot] of sides){
      pin(lower,base,joint);
      pin(upper,joint,tip);
      pin(pivot,joint,joint);
    }
  };
}
