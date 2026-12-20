// Mākara 29 山地车网格（自 311-mountain-bike.js 迁移）。
import {T} from "./three-context.mjs";
import {factoryWheel} from "../../simulation/vehicle-dynamics/wheel-fitment.mjs";

// Mākara 29 geometry follows the Specialized Stumpjumper EVO Comp (S3).
// Original mesh and simplified linkage. See reference/makara-peak/bike/README.md.
// Local +Z forward, +X rider's left, Y up. Frame stations
// are baked in Blender. Moving parts use the two contact patches directly.
export function buildMountainBike(shell,wheelsGroup,spec,shape,paint,accent,rim){
  const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),up=v(0,1,0);
  const metal=(color,metalness=.58,roughness=.39)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const dark=metal(0x202930),rubber=metal(0x1e2022,0,.91),silver=metal(0xc1c7cb),gold=metal(0xeba348);
  const chalk=metal(0xf9e6bc,.1),sides=[-1,1];
  const group=parent=>{const g=new T.Group();parent.add(g);return g};
  function mesh(parent,geometry,material,p){
    const m=new T.Mesh(geometry,material);
    if(p)m.position.copy(p);
    m.castShadow=m.receiveShadow=true;
    parent.add(m);
    return m;
  }
  function box(parent,mat,size,p){
    return mesh(parent,new T.BoxGeometry(...size),mat,p);
  }
  const sphere=new T.SphereGeometry(1,16,12);
  const oval=(parent,mat,x,y,z,rx,ry,rz)=>{
    const m=mesh(parent,sphere,mat,v(x,y,z));m.scale.set(rx,ry,rz);return m;
  };
  function aim(m,a,b){
    const d=b.clone().sub(a);
    m.scale.y=d.length();
    m.position.lerpVectors(a,b,.5);
    m.quaternion.setFromUnitVectors(up,d.normalize());
    return m;
  }
  const rod=(parent,mat,r,a=up,b=v(),end=r,n=10)=>aim(mesh(parent,new T.CylinderGeometry(end,r,1,n),mat),a,b);
  const axis=(parent,mat,p,r,len)=>rod(parent,mat,r,v(p.x-len/2,p.y,p.z),v(p.x+len/2,p.y,p.z),r,24);
  const ring=(parent,mat,at,radius,section,segments=48)=>{
    const geo=new T.TorusGeometry(radius,section,12,segments).rotateY(Math.PI/2);
    return mesh(parent,geo,mat,at);
  };
  // Small repeated parts are batched per wheel and material.
  function batch(parent,mat,geometry,count,place){
    const m=new T.InstancedMesh(geometry,mat,count),temp=new T.Object3D();
    for(let i=0;i<count;i++){
      place(temp,i,i*Math.PI*2/count);
      temp.updateMatrix();m.setMatrixAt(i,temp.matrix);
    }
    parent.add(m);return m;
  }
  const frame=new T.BufferGeometry();
  frame.setAttribute('position',new T.Float32BufferAttribute(shape.framePositions.map(n=>n/10000),3));
  frame.computeVertexNormals();
  mesh(shell,frame,paint).name='Mākara 29 · front triangle';
  const tail=metal(0x8a2822,.15);
  tail.emissive.setHex(0xd52d16);tail.emissiveIntensity=.65;
  box(shell,tail,[.041,.029,.015],v(0,.811,-.301));
  // Under-tube guard follows the belly of the frame.
  mesh(shell,new T.BoxGeometry(.057,.014,.233).rotateX(-.837).translate(0,.524,.104),accent);
  const bb=v(0,.34,-.172),pivot=v(0,.421,-.184),link=v(0,.589,-.235),upper=v(0,.595,.021);
  axis(shell,dark,bb,.038,.113);
  for(const p of [pivot,link,upper])axis(shell,silver,p,.017,.064);
  for(const s of sides){
    for(let i=0;i<3;i++)box(shell,i===2?accent:chalk,[.004,.066,.013],v(s*.035,.706-i*.019,.219-i*.018)).rotation.x=-.34;
  }
  rod(shell,dark,.021,v(0,.698,-.254),v(0,.845,-.285));
  rod(shell,silver,.015,v(0,.845,-.285),v(0,.951,-.31));
  oval(shell,rubber,0,.968,-.318,.0715,.024,.103);
  oval(shell,rubber,0,.969,-.222,.028,.017,.082);
  rod(shell,dark,.006,v(0,.942,-.34),v(0,.955,-.224));
  // The crown, fork and grips turn about a single 64.5° head tube.
  // Keep the axle offset at the dropouts so both telescopic legs stay
  // parallel to the steerer throughout the suspension travel.
  const rake=Math.tan(25.5*Math.PI/180),steerer=v(0,1,-rake).normalize();
  const stem=v(0,.968,.276),crown=stem.clone().addScaledVector(steerer,-.11/steerer.y);
  const forkOffset=spec.wheelbase/2-crown.z-(crown.y-spec.wheelR)*rake;
  const leg=(s,h)=>v(.062*s,h,-forkOffset-h*rake);
  const wheels=[true,false].map((front,i)=>{
    const stock=factoryWheel(spec,i),{radius,width}=stock;
    const z=(front?1:-1)*spec.wheelbase/2;
    const pivot=group(wheelsGroup),spin=group(pivot),fork=group(pivot);
    pivot.position.set(0,radius,z);
    const tyre=ring(spin,rubber,v(),radius-width/2,width/2,64);
    const alloy=ring(spin,rim,v(),.296,.015,64);
    const count=front?32:28;
    batch(spin,dark,new T.CylinderGeometry(.0012,.0012,1,5),count,(o,i,t)=>{
      const q=t+(i%4<2?1:-1)*.63;
      aim(o,v(i%2?.031:-.031,Math.cos(q)*.022,Math.sin(q)*.022),v(0,Math.cos(t)*.294,Math.sin(t)*.294));
    });
    // Stagger the shoulder and centre knobs, leaving the tyres' measured
    // outer envelope as the collision diameter.
    batch(spin,rubber,new T.BoxGeometry(.019,.008,.018),144,(o,i,t)=>{
      const shoulder=i%2?0:i%4===0?1:-1;
      const r=shoulder?.362:.370;
      o.position.set(shoulder*.019,r*Math.cos(t),r*Math.sin(t));o.rotation.set(t,0,-shoulder*.46);
    });
    axis(spin,dark,v(),.022,front?.112:.148);
    for(const s of sides){
      ring(spin,gold,v(s*.026,0,0),.319,.002);
      axis(spin,accent,v(.028*s,0,0),.031,.009);
    }
    const x=front?.046:.058,r=stock.discRadius;
    const rotor=ring(spin,silver,v(x,0,0),r-.007,.007);
    rotor.scale.x=.29;
    batch(spin,silver,new T.BoxGeometry(.003,.074,.009),6,(o,i,t)=>{
      o.position.set(x,Math.cos(t)*.053,Math.sin(t)*.053);o.rotation.set(t,0,0);
    });
    const brake=mesh(fork,new T.BoxGeometry(.022,.048,.05).translate(x,r*.72,-r*.69),dark);
    if(front)for(const s of sides){
      rod(fork,accent,.019,v(.062*s,0,0),leg(s,.027));
      rod(fork,accent,.023,leg(s,.02),leg(s,.267));
      rod(fork,paint,.024,leg(s,.227),leg(s,.256));
      axis(fork,gold,v(.073*s,0,0),.012,.012);
    }
    return {pivot,spin,front,z,channel:i*2,stock,rolling:radius,radius,width,side:1,
      rubber:tyre,alloy,brake,rotor,fork};
  });
  const [front,rear]=wheels;
  const bars=group(shell);
  const lamp=metal(0xf0f6e9,.12);
  lamp.emissive.setHex(0xffefcc);lamp.emissiveIntensity=.4;
  box(bars,dark,[.057,.041,.065],v(0,.033,.082));
  box(bars,lamp,[.049,.033,.008],v(0,.033,.116));
  shell.userData.headlamps={center:v(0,1.001,.392),head:lamp,day:.4};
  bars.position.copy(stem);
  rod(bars,dark,.022,v(),v(0,.026,.05));
  axis(bars,accent,v(0,.026,.05),.019,.17);
  const grips=[],stanchions=[],stays=[];
  for(const s of sides){
    rod(bars,dark,.016,v(.06*s,.026,.05),v(.158*s,.067,.043));
    rod(bars,dark,.014,v(.158*s,.067,.043),v(.381*s,.067,.01));
    axis(bars,rubber,v(s*.327,.067,.019),.017,.126);
    axis(bars,gold,v(s*.267,.067,.025),.018,.008);
    rod(bars,silver,.005,v(s*.225,.058,.042),v(s*.313,.043,.078));
    grips.push(v(s*.327,.067,.019));
    stanchions.push(rod(shell,gold,.017));
    stays.push({lower:rod(shell,accent,.017),upper:rod(shell,paint,.013),rocker:rod(shell,dark,.021)});
    const hose=new T.CatmullRomCurve3([v(s*.22,.055,.04),v(s*.12,-.027,.15),v(-s*.01,-.145,.126),v(-s*.033,-.119,.021)]);
    mesh(bars,new T.TubeGeometry(hose,16,.003,5,false),rubber);
  }
  axis(bars,dark,crown.clone().sub(stem),.024,.16);
  const shock=rod(shell,silver,.014),canister=rod(shell,dark,.026),seal=rod(shell,gold,.027);
  const crank=group(shell);crank.position.copy(bb);
  axis(crank,dark,v(-.054,0,0),.065,.007);
  ring(crank,silver,v(-.054,0,0),.064,.003);
  const pedals=sides.map(s=>{
    rod(crank,dark,.014,v(s*.069,0,0),v(s*.08,0,s*.17));
    return box(shell,accent,[.097,.018,.101]);
  });
  const chain=[rod(shell,silver,.003),rod(shell,silver,.003)];
  for(let i=0;i<12;i++)axis(rear.spin,i%2?dark:silver,v(-.032-.003*i,0,0),.103-i*.007,.003);
  rod(rear.pivot,dark,.008,v(-.071,0,0),v(-.071,-.123,.044));
  axis(rear.pivot,dark,v(-.071,-.123,.044),.025,.01);

  function update(car){
    const steer=car.steerAngle||0,phase=car.crank||0;
    const fy=front.pivot.position.y,ry=rear.pivot.position.y,travel=ry-rear.radius;
    const turn=bars.quaternion.setFromAxisAngle(steerer,steer);
    front.pivot.quaternion.copy(turn);
    const axle=front.pivot.position.set(0,fy,front.z-(fy-front.radius)*rake);
    axle.sub(crown).applyQuaternion(turn).add(crown);
    // Slide along the steerer to retain the height from the physical fork.
    axle.addScaledVector(steerer,(fy-axle.y)/steerer.y);
    const rocker=v(0,.621+travel*.42,-.298+travel*.23);
    const eye=v(0,.601+travel*.18,-.182+travel*.33);
    aim(shock,upper,eye);
    aim(canister,upper,upper.clone().lerp(eye,.56));
    aim(seal,upper.clone().lerp(eye,.56),upper.clone().lerp(eye,.61));
    crank.rotation.x=phase;
    for(const [i,s] of sides.entries()){
      const axle=v(.073*s,ry,rear.z),hinge=rocker.clone();hinge.x=.046*s;
      aim(stays[i].lower,v(.043*s,pivot.y,pivot.z),axle);
      aim(stays[i].upper,hinge,axle);
      aim(stays[i].rocker,hinge,v(.023*s,eye.y,eye.z));
      const socket=leg(s,.237).applyQuaternion(turn).add(front.pivot.position);
      aim(stanchions[i],socket,v(s*.062).applyQuaternion(turn).add(crown));
      const a=v(-.056,.34+s*.064,bb.z);
      aim(chain[i],a,v(-.05,ry+(s>0?.088:-.144),rear.z+(s>0?0:.044)));
      pedals[i].position.copy(v(s*.125,0,s*.17).applyAxisAngle(v(1),phase).add(bb));
    }
  }
  // The shared driver rig reads the same transforms as the visible hardware.
  function contact(side){
    const i=side===-1?0:1;
    return {hand:grips[i].clone().applyQuaternion(bars.quaternion).add(bars.position),
      foot:pedals[i].position.clone().add(v(0,.069,-.057))};
  }
  update({});
  return {wheels,contact,update};
}
