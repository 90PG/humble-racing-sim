import {factoryWheel,wheelFace,rimDesigns} from "../../simulation/vehicle-dynamics/wheel-fitment.mjs";
// ========== 车身模块：wheels ==========
// 车轮与轮毂：轮辋辐条、轮胎旋切、卡钳、车轮装配与适配（含挂车备胎）。
import {T} from "./three-context.mjs";
import {motorcycleControls} from "./car-moto.mjs";
import {lerp,clamp} from "../../simulation/math.mjs";
import {carMesh} from "./car-mesh-kit.mjs";

export const DRIVING_WHEEL_SEGMENTS=32;

// The spinning alloy is a single indexed mesh. Local +Y points out of the car.
// The spinning alloy is a single indexed mesh. Local +Y points out of the car.
// Radii and spoke widths are relative to the rim. Axial clearances are in metres.
export function buildSpokeRim(radius,inner,width,design,lugs,bike=false){
  const {count,sections,paired,hub=.32,lip=.085,step=.018,dish=.073,cap=.137,bolts=0}=design;
  const seat=width/2,edge=1-lip,turn=Math.PI*2;
  const faceY=Math.min(seat-.004,Math.max(.044,seat-.004-step*radius));
  // Bike spokes sit between the braking surfaces on the two sides.
  const hubY=bike?.006:Math.min(seat-.005,Math.max(.040,faceY-dish*radius));
  const height=r=>bike?hubY:lerp(hubY,faceY,clamp((r-hub)/(edge-hub),0,1));
  const vertices=[],colors=[],indices=[];
  function vertex(r,a,y,tint,x=0,z=0,paint=1){
    vertices.push(radius*(x+r*Math.cos(a)),y,radius*(z-r*Math.sin(a)));
    // Alpha masks paint so polished lips and hardware can share the draw call.
    colors.push(tint,tint,tint,paint);
    return vertices.length/3-1;
  }
  function quad(a,b,c,d){
    indices.push(a,b,c,a,c,d);
  }
  // Split normals across profile creases, share them around the circumference.
  function band(r0,y0,r1,y1,tint,{n=DRIVING_WHEEL_SEGMENTS,x=0,z=0,paint=1}={}){
    const start=vertices.length/3;
    if(!r0||!r1)vertex(0,0,r0?y1:y0,tint,x,z,paint);
    for(let j=0;j<n;j++){
      const a=turn*j/n;
      if(r0)vertex(r0,a,y0,tint,x,z,paint);
      if(r1)vertex(r1,a,y1,tint,x,z,paint);
      const k=(j+1)%n;
      if(r0&&r1)quad(start+2*j,start+2*j+1,start+2*k+1,start+2*k);
      else if(r0)indices.push(start,start+1+k,start+1+j);
      else indices.push(start,start+1+j,start+1+k);
    }
  }
  const barrel=inner/radius;
  band(barrel,-seat,barrel,faceY-.011,.29);
  band(1,-seat,barrel,-seat,.5);
  band(1,seat-.003,1,-seat,.64);
  band(edge,bike?-.009:faceY-.011,edge,faceY,.42);
  band(barrel,faceY-.011,edge,faceY-.011,.54);
  const shelf=bolts?1-lip*.41:edge+lip*.19;
  const shoulder=1-Math.min(.043,lip*.43);
  const polished=bolts||design.machined?{paint:0}:undefined;
  band(edge,faceY,shelf,faceY,bolts?.46:.92,polished);
  band(shelf,faceY,shoulder,seat-.003,.72,polished);
  band(shoulder,seat-.003,(shoulder+.99)/2,seat,1.21,polished);
  band((shoulder+.99)/2,seat,.99,seat,.96,polished);
  band(.99,seat,1,seat-.003,.64,polished);

  // Sweep a bevelled cross section along each blade. Intersect the end rings
  // slightly to close the seams even on a 14-inch wheel with a deep lip.
  const bevel=[[-1,-.011,.34],[-1,-.002,.61],[-.76,0,1],[.76,0,1],[1,-.002,.61],[1,-.011,.34]];
  const channel=[[-.76,0,1],[-.32,0,1],[-.19,-.002,.49],[.19,-.002,.49],[.32,0,1],[.76,0,1]];
  const profile=design.channel?[...bevel.slice(0,2),...channel,...bevel.slice(-2)]:
    design.ridge?[...bevel.slice(0,3),[design.ridge-0.5,.002,1.17],...bevel.slice(3)]:bevel;
  // Only the two thin front lands are diamond cut. The sides and central
  // arm retain the selected wheel finish, using the existing paint mask.
  const machined=[[-1,-.012,.24],[-1,-.002,.46],[-.56,0,.83,0],[.56,0,.83,0],[1,-.002,.46],[1,-.012,.24]];
  function blade(angle,sign,path,cross){
    let previous;
    for(const [r,offset,half] of path){
      const top=height(r),row=[];
      for(const [u,depth,tint,paint=1] of cross){
        row.push(vertex(r,angle+(sign*offset+u*half)/r,top+depth,tint,0,0,paint));
      }
      if(previous)for(let j=0;j<row.length;j++){
        const next=(j+1)%row.length;
        quad(previous[j],row[j],row[next],previous[next]);
      }
      previous=row;
    }
  }
  const span=rows=>rows.map(([r,o,w],i)=>[i===0?hub-.022:i===rows.length-1?edge+.016:r,o,w]);
  const centreArm=design.centreArm&&span(design.centreArm);
  const path=span(sections),intermediate=design.intermediate&&span(design.intermediate);
  for(let i=0;i<count;i++){
    const angle=turn*i/count+(design.phase??0);
    if(centreArm)blade(angle,1,centreArm,bevel);
    if(intermediate)blade(angle+Math.PI/count,1,intermediate,bevel);
    for(const sign of paired?[-1,1]:[1]){
      blade(angle,sign,path,design.machined?machined:profile);
      if(design.fork){
        const r=design.fork;
        blade(angle,sign,[[r,path[1][1],.033],[.78,.094,.026],[edge+.016,.086,.035]],bevel);
      }
    }
  }
  if(design.brace){
    const r=design.brace,y=height(r);
    band(r-.018,y-.008,r-.018,y+.001,.45);
    band(r-.018,y+.001,r+.018,y+.001,1.16);
    band(r+.018,y+.001,r+.018,y-.008,.51);
  }

  band(hub-.017,hubY+.001,hub,hubY-.002,.86);
  band(hub,hubY-.002,hub,hubY-.012,.48);
  band(hub,hubY-.012,0,hubY-.012,.52);
  band(cap,hubY+.001,hub-.017,hubY+.001,.94);
  band(cap-.016,hubY,cap,hubY+.001,.18);
  const cover={n:design.hex?6:20,paint:0};
  if(design.hex)band(0,hubY-.001,cap,hubY-.001,.22);
  band(0,hubY+.003,cap-.035,hubY+.003,design.capTint??(design.hex?.66:.074),cover);
  band(cap-.035,hubY+.003,cap-.016,hubY,.8,cover);
  if(cap>.2){
    band(0,hubY+.004,.103,hubY+.004,.072,{n:16,paint:0});
    band(.103,hubY+.004,.122,hubY+.003,.91,{n:16,paint:0});
  }
  function hardware(n,distance,size,y){
    for(let i=0;i<n;i++){
      const a=turn*(i+.5)/n+(design.phase??0),x=distance*Math.cos(a),z=-distance*Math.sin(a);
      const bolt={n:6,x,z,paint:0};
      band(0,y+.002,size*.59,y+.002,.59,bolt);
      band(size*.59,y+.002,size,y+.0003,.042,bolt);
    }
  }
  if(cap<.2)hardware(lugs,.224,.056,hubY+.001);
  if(bolts)hardware(bolts,(shelf+edge)/2,.021,faceY);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
export function wheelLathe(profile){
  return new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),DRIVING_WHEEL_SEGMENTS);
}
// Keep each alloy and each fixed brake assembly to a single draw call.
export function joinWheelParts(parts){
  const vertices=[],normals=[],colors=[];
  for(const [geo,paint] of parts){
    const {position:p,normal:n}=geo.attributes,color=paint==null?null:new T.Color(paint);
    for(let i=0;i<(geo.index?.count??p.count);i++){
      const k=geo.index?geo.index.getX(i):i;
      vertices.push(p.getX(k),p.getY(k),p.getZ(k));
      normals.push(n.getX(k),n.getY(k),n.getZ(k));
      if(color)colors.push(color.r,color.g,color.b);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  if(colors.length)geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geometry;
}
// Bike wheel space: X is the axle, +Y up, +Z forward. The rotor runs
export function wheelGeometry({width,radius,rimRadius,rimWidth,innerRadius,discRadius,brakeGap},style,spec,axle,big=false){
  const half=width/2,seat=rimWidth/2;
  const tyre=spec.bike?wheelLathe([[rimRadius,-seat],[rimRadius+.01,-half],
    ...Array.from({length:13},(_,i)=>{
      const a=i*Math.PI/12;
      return [radius-half*.76*(1-Math.sin(a)),-half*Math.cos(a)];
    }),[rimRadius+.01,half],[rimRadius,seat]]):wheelLathe([[rimRadius,-seat],[rimRadius+.014,-half],
    [radius-.012,-half],[radius,.012-half],[radius,half-.012],
    [radius-.012,half],[rimRadius+.014,half],[rimRadius,seat]]);
  const rim=buildSpokeRim(rimRadius,innerRadius,rimWidth,rimDesigns[style],rimDesigns[wheelFace(spec,0)].lugs??5,!!spec.bike);
  if(spec.bike)return {tyre,rim,radius,width,style,
    ...motorcycleBrake(spec,axle===0,radius,discRadius,innerRadius-brakeGap,big)};
  const disc=new T.CylinderGeometry(discRadius,discRadius,.021,DRIVING_WHEEL_SEGMENTS);
  const hubRadius=discRadius*.48;
  const hub=new T.CylinderGeometry(hubRadius,hubRadius,.014,20).translate(0,.017,0);
  // A short arc clears the wheel barrel by the same margin as the fitment test.
  const outer=innerRadius-brakeGap;
  function arc(inner,outer,y,depth){
    const path=new T.Shape(),a=-Math.PI/2;
    path.absarc(0,0,outer,a-.32,a+.32,false);
    path.absarc(0,0,inner,a+.32,a-.32,true);
    path.closePath();
    return new T.ExtrudeGeometry(path,{depth,bevelEnabled:false,curveSegments:4})
      .rotateX(-Math.PI/2).translate(0,y,0);
  }
  const padColor=big?0xd53924:spec.caliperColor??0x36444f,bridge=discRadius+.002;
  const brake=joinWheelParts([[disc,0x505960],[hub,0x333a40],
    [arc(bridge,outer,-.021,.042),padColor],
    [arc(discRadius*.73,bridge,.012,.009),padColor],
    [arc(discRadius*.73,bridge,-.021,.009),padColor]]);
  return {tyre,rim,brake,radius,width,style};
}
export function buildCarWheels(parent,spec,tire,rim){
  const wheels=[],halfWheelbase=spec.wheelbase/2;
  const brakeMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.34});
  const style=wheelFace(spec,0);
  for(const [axle,z] of [halfWheelbase,-halfWheelbase].entries()){
    const base=factoryWheel(spec,axle),stock=wheelGeometry(base,style,spec,axle);
    const {halfTrack,radius,width}=base;
    const spread=axle&&spec.dimensions?.tandem?spec.dimensions.tandem/2000:0;
    for(const dz of spread?[spread,-spread]:[0])for(const side of spec.bike?[1]:[-1,1]){
      const pivot=new T.Group(),spin=new T.Group();
      pivot.position.set(side*halfTrack,radius,z+dz);
      parent.add(pivot);
      pivot.add(spin);
      const rubber=carMesh(spin,stock.tyre,tire),alloy=carMesh(spin,stock.rim,rim);
      const brake=carMesh(pivot,stock.brake,brakeMaterial);
      rubber.rotation.z=alloy.rotation.z=-side*Math.PI/2;
      let rotor;
      if(spec.bike){
        rotor=carMesh(spin,stock.rotor,brakeMaterial);
        rotor.castShadow=false;
        rotor.userData.hideInHoodView=true;
      }else brake.rotation.z=rubber.rotation.z;
      // A paired wheel still uses one suspension pivot. Both treads share spin
      // and geometry, with the brake and contact centred on the axle track.
      let innerTyre,innerRim;
      if(base.twinOffset){
        innerTyre=carMesh(spin,stock.tyre,tire);
        innerRim=carMesh(spin,stock.rim,rim);
        innerTyre.rotation.z=innerRim.rotation.z=-rubber.rotation.z;
        rubber.position.x=alloy.position.x=side*base.twinOffset;
        innerTyre.position.x=innerRim.position.x=-side*base.twinOffset;
        innerTyre.userData.hideInHoodView=innerRim.userData.hideInHoodView=true;
      }
      brake.castShadow=false;
      brake.userData.hideInHoodView=rubber.userData.hideInHoodView=alloy.userData.hideInHoodView=true;
      // Both faces of a motorcycle wheel are exposed.
      if(spec.bike)rim.side=T.DoubleSide;
      wheels.push({pivot,spin,rubber,alloy,innerTyre,innerRim,brake,rotor,stock,front:z>0,side,z:z+dz,radius,width,
        channel:axle*2+(side>0?1:0),rolling:spec.bike?radius:spec.wheelR});
    }
  }
  return wheels;
}

// Keep stock geometry for traffic. Only one replacement pair per axle stays resident.
// setup（可选）：wF/wR 是相对已装套件的 ±10mm 胎宽步数——视觉轮胎截面同源跟随（拉伸胎），
// 轮辋不跟着变宽；缺省 0 步 = 出厂口径，几何逐位不变
export function fitCarWheels(model,spec,style,setup){
  const face=wheelFace(spec,style);
  for(let axle=0;axle<2;axle++){
    const pair=model.wheels.filter(w=>w.front===(axle===0));
    const first=pair[0],base=factoryWheel(spec,axle);
    const installed=spec.wheelFit?.axles[axle]??base;
    const steps=setup?.[axle?'wR':'wF']??0;
    const fit=steps?{...installed,width:installed.width+steps*.01}:installed;
    const big=!!spec.wheelFit?.bigBrakes;
    const key=fit.size+'/'+fit.j+'/'+face+'/'+Number(big)+'/'+steps;
    if(first.wheelKey===key)continue;
    const useStock=!steps&&!big&&face===first.stock.style&&base.size===fit.size&&base.j===fit.j;
    const geo=useStock?first.stock:wheelGeometry(fit,face,spec,axle,big);
    if(first.rubber.geometry!==first.stock.tyre){
      first.rubber.geometry.dispose();
      first.alloy.geometry.dispose();
      first.brake.geometry.dispose();
      first.rotor?.geometry.dispose();
    }
    for(const w of pair){
      w.rubber.geometry=geo.tyre;
      w.alloy.geometry=geo.rim;
      w.brake.geometry=geo.brake;
      if(w.rotor)w.rotor.geometry=geo.rotor;
      if(w.innerTyre){
        w.innerTyre.geometry=geo.tyre;
        w.innerRim.geometry=geo.rim;
      }
      w.width=geo.width+2*(fit.twinOffset??0);
      w.pivot.position.y+=geo.radius-w.radius;
      w.radius=geo.radius;
      w.rolling=spec.bike?geo.radius:fit.rolling??spec.wheelR;
      w.wheelKey=key;
    }
  }
}

// Build flat panels directly into one triangle buffer per material. Each ring
// winds outwards when seen from the next station. Keep the bends shared so
// 摩托车卡钳：供 wheelGeometry 的 bike 分支调用；操舵几何取自 car-moto 的控制插值。

export function motorcycleBrake(spec,front,radius,disc,outer,big){
  const rotor=[],fixed=[],{barY,stemZ,armY,armZ}=motorcycleControls(spec);
  const halfBase=spec.wheelbase/2;
  const rake=Math.atan2(halfBase-stemZ,barY-.052-radius);
  const arm=Math.atan2(armY-radius,halfBase+armZ);
  const support=front?rake:arm-Math.PI/2;
  const angle=support+(front?.565:.62);
  const offset=front?.053:.068,metal=0x939faa,steel=0x515d68;
  const paint=big?0xd53924:spec.caliperColor;
  const sides=front?(spec.bike.singleFrontDisc?[1]:[-1,1]):[1];
  const point=(a,r)=>[Math.sin(a)*r,Math.cos(a)*r];
  function plate(parts,color,x,depth,outline){
    const shape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,v)));
    parts.push([new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
      .rotateY(Math.PI/2).translate(x-depth/2,0,0),color]);
  }
  function pin(parts,color,x,depth,r,[u,v],n=8){
    parts.push([new T.CylinderGeometry(r,r,depth,n).rotateZ(-Math.PI/2).translate(x,v,-u),color]);
  }
  // Axle and wheel hub between the two fork legs / swingarm ends.
  pin(fixed,steel,0,front?.276:.302,.018,[0,0]);
  pin(rotor,steel,0,2*offset,.031,[0,0],12);
  for(const side of sides){
    const x=side*offset,inner=disc*.74;
    const n=DRIVING_WHEEL_SEGMENTS;
    for(const sign of [-1,1]){
      const face=new T.RingGeometry(inner,disc,n).rotateY(sign*Math.PI/2);
      rotor.push([face.translate(x+sign*.003,0,0),metal]);
    }
    rotor.push([wheelLathe([[disc,-.003],[disc,.003]]).rotateZ(-Math.PI/2).translate(x,0,0),steel]);
    rotor.push([wheelLathe([[inner,.003],[inner,-.003]]).rotateZ(-Math.PI/2).translate(x,0,0),steel]);
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4;
      plate(rotor,steel,x,.005,[point(a-.31,.024),point(a-.09,inner+.006),
        point(a+.16,inner+.006),point(a+.31,.024)]);
    }
    // Cast mounting bosses on the trailing edge of the fork lower. The
    // rear carrier starts at the axle and picks up the swingarm above it.
    const anchor=front?.099:.114;
    const landing=(a,r)=>point(a,disc*r);
    const lug=front?.61:.08;
    plate(fixed,front?metal:steel,side*(anchor+offset+.016)/2,anchor-offset,[
      landing(support,lug),landing(support,1.04),
      landing(angle-.226,1.03),landing(angle-.215,.735)]);
    const jaw=[landing(angle-.32,.85),landing(angle-.29,1.02),point(angle-.21,outer),
      point(angle+.24,outer),landing(angle+.34,1),landing(angle+.32,.82),
      landing(angle+.21,.72),landing(angle-.17,.72)];
    for(const sign of [-1,1])plate(fixed,paint,x+sign*.015,.019,jaw);
    plate(fixed,paint,x,.016,[point(angle-.23,disc+.007),point(angle-.21,outer),
      point(angle+.24,outer),point(angle+.25,disc+.007)]);
    for(const d of [-.12,.18])pin(fixed,0x323940,x+side*.026,.005,.006,landing(angle+d,.89),6);
  }
  return {rotor:joinWheelParts(rotor),brake:joinWheelParts(fixed)};
}
// Use the same contact points for the rider and the hardware.
