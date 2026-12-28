'use strict';
const orbit={yaw:0,pitch:.22,active:false,dragging:false,pid:null,px:0,py:0};
function resetOrbit(toast=false){orbit.active=false;orbit.yaw=0;orbit.pitch=cameraMode===1?0:.22;if(toast&&game.race)game.race.message('视角已回正',1)}
let cameraSnap=true;
const lastFollowPosition=new T.Vector3();
let lastFollowCar=null,viewYaw=0,viewPitch=0,orbitBlend=0;
const shadowRight=new T.Vector3(),shadowUp=new T.Vector3(),shadowShift=new T.Vector3();
function stabilizeSun(sun){
  const shadow=sun.shadow;
  if(!shadow?.mapSize||!sun.castShadow)return;
  // Align both light and target to the shadow camera's pixel grid.
  const target=sun.target.position,dir=shadowShift.subVectors(sun.position,target).normalize();
  shadowRight.crossVectors(shadow.camera.up,dir).normalize();
  shadowUp.crossVectors(dir,shadowRight);
  const step=(shadow.camera.right-shadow.camera.left)/shadow.mapSize.x;
  const snap=v=>Math.round(v/step)*step-v;
  shadowShift.copy(shadowRight).multiplyScalar(snap(target.dot(shadowRight)))
    .addScaledVector(shadowUp,snap(target.dot(shadowUp)));
  target.add(shadowShift);
  sun.position.add(shadowShift);
}
const cameraGateRay=new T.Ray(),cameraGateHit=new T.Vector3();
const cameraSweepBox=new T.Box3(),cameraStructureBox=new T.Box3(),cameraFaceBox=new T.Box3(),cameraFace=new T.Triangle();
const cameraDirection=new T.Vector3(),cameraPoint=new T.Vector3(),cameraNearest=new T.Vector3();
function structureCameraDistance(anchor,offset,length,radius){
  if(!stream)return length;
  cameraDirection.copy(offset).normalize();
  cameraSweepBox.makeEmpty().expandByPoint(anchor).expandByPoint(cameraPoint.copy(anchor).add(offset)).expandByScalar(radius);
  let limit=length;
  for(const {ctx} of stream.chunks.values()){
    if(!ctx.cameraStructures)continue;
    // 桥板与隧道只有平移。先用世界包围盒筛选，再把候选三角形还原到相机所在的世界坐标。
    for(const {geometry:geo,position} of ctx.cameraStructures){
      if(!cameraSweepBox.intersectsBox(cameraStructureBox.copy(geo.boundingBox).translate(position)))continue;
      const pos=geo.attributes.position,indices=geo.index.array;
      for(let i=0;i<indices.length;i+=3){
        const {a,b,c}=cameraFace;
        a.fromBufferAttribute(pos,indices[i]);b.fromBufferAttribute(pos,indices[i+1]);c.fromBufferAttribute(pos,indices[i+2]);
        a.add(position);b.add(position);c.add(position);
        cameraFaceBox.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
        if(!cameraSweepBox.intersectsBox(cameraFaceBox)||cameraFace.getArea()<1e-6)continue;
        // A triangle is convex. Its nearest point gives a separating plane.
        // Advance the near-plane bounding sphere to that plane, then refine at edges.
        let d=0;
        for(let step=0;step<16&&d<limit;step++){
          cameraPoint.copy(anchor).addScaledVector(cameraDirection,d);
          cameraFace.closestPointToPoint(cameraPoint,cameraNearest);
          cameraNearest.subVectors(cameraPoint,cameraNearest);
          const gap=cameraNearest.length(),closing=-cameraNearest.dot(cameraDirection)/Math.max(gap,1e-8);
          if(gap<=radius+.002){limit=d;break}
          if(closing<=0)break;
          d+=(gap-radius)/closing;
          if(step===15)limit=Math.min(limit,d);
        }
      }
    }
  }
  return limit;
}
// Project the camera itself onto a lined span. The car and its trailing
// camera can be on opposite sides of the portal for several frames.
const BORE_UP=CITY_TUNNEL_CLEARANCE-.55,BORE_FLOOR=.32;
const cameraBoreSamples=[];
const PORTAL_PADDING=1.25,PORTAL_BLEND=15;
function cameraBore(position,anchor,preview=false){
  const track=game.track;
  if(!track.cityMap||!track.spatial)return null;
  const reach=track.spatial.maxSpan+track.width*.5+4+(preview?PORTAL_BLEND:0);
  let best=null,score=Infinity;
  for(const i of citySamplesNear(position.x,position.z,reach,cameraBoreSamples,track)){
    const a=track.samples[i],rd=track.roads[a.road];
    if(rd.structure!==-1||rd.openApproach||i>=rd._end)continue;
    const b=track.samples[i+1];
    if(!rd.linedBore&&!rd.boreEnds&&Math.max(a.level,b.level)>-CITY_TUNNEL_COVER)continue;
    const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,d2=dx*dx+dz*dz;
    if(d2<.001)continue;
    const u=((position.x-a.p.x)*dx+(position.z-a.p.z)*dz)/d2;
    const t=clamp(u,0,1),y=lerp(a.p.y,b.p.y,t);
    const x=a.p.x+t*dx,z=a.p.z+t*dz;
    const gap=Math.hypot(position.x-x,position.z-z);
    const right=(position.x-x)*dz>(position.z-z)*dx;
    const halfWidth=s=>s.w*.5+((right?s.rightVerge:s.leftVerge)??1.1)-.05;
    const half=lerp(halfWidth(a),halfWidth(b),t);
    const clearance=rd.clearance??CITY_TUNNEL_CLEARANCE;
    const delta=anchor.y-y;
    if(delta< -1.5||delta>(rd.clearance?clearance-.55:BORE_UP))continue;
    const length=Math.sqrt(d2),outside=Math.abs(u-t)*length-PORTAL_PADDING;
    if(outside>0){
      // A low roof should lower the view before the near plane reaches it.
      // Only look down the axis of an actual external portal. A crossing
      // street, another bore, and way splits must not capture the camera.
      if(!preview||outside>=PORTAL_BLEND||!rd.boreEnds?.includes(i+t))continue;
      const across=p=>Math.abs((p.x-x)*dz-(p.z-z)*dx)/length;
      if(across(position)>half||across(anchor)>half+1)continue;
      if(Math.abs((position.x-anchor.x)*dx+(position.z-anchor.z)*dz)<length*2)continue;
    }else if(gap>half+PORTAL_PADDING)continue;
    const rank=gap+(outside>0?reach:0);
    if(rank>=score)continue;
    score=rank;
    best={x,z,y,half,clearance,dx:dx/length,dz:dz/length,outside};
  }
  return best;
}
function clampCameraToBore(position,anchor,radius){
  const bore=cameraBore(position,anchor,true);
  if(!bore)return;
  const {x,z,y,dx,dz,half}=bore;
  const side=(position.x-x)*dz-(position.z-z)*dx;
  const margin=Math.max(.55,radius+.12),limit=Math.max(0,half-margin);
  if(bore.outside>0){
    // Ease into the same ceiling limit with zero slope at the lip. Do not
    // apply the bore's side walls or disable ground avoidance outside.
    const t=bore.outside/PORTAL_BLEND;
    position.y=Math.min(position.y,y+bore.clearance-margin+3*t*t);
    return;
  }
  const move=clamp(side,-limit,limit)-side;
  position.x+=move*dz;position.z-=move*dx;
  position.y=clamp(position.y,y+BORE_FLOOR,y+bore.clearance-margin);
}
function cameraDeckHeight(position,car){
  const {parkingDeck:deck,bikePark}=game.track;
  const {x,z}=position;
  if(!car||!deck?.height||deck.near?.(x,z)===false||bikePark?.near(x,z))return -Infinity;
  // Use the vehicle's layer even when the camera is still inside the exit.
  // A lower floor under a crossing road must not replace the road terrain.
  const p=car.position;
  let ref=car.refY??p.y;
  const floor=deck.height(x,z,ref);
  if(Math.abs(floor-ref)<=.5)return floor;
  // A full camera arm can span more than the half-metre layer tolerance
  // on a ramp. Follow consecutive sections without jumping to another slab.
  const steps=Math.ceil(Math.hypot(x-p.x,z-p.z)/2);
  for(let i=1;i<=steps;i++){
    const y=deck.height(lerp(p.x,x,i/steps),lerp(p.z,z,i/steps),ref);
    if(Math.abs(y-ref)>.5)return -Infinity;
    ref=y;
  }
  return steps?ref:-Infinity;
}
function cameraGround(position,anchor,clearance,car){
  if(game.track.cityMap&&cameraBore(position,anchor))return false;
  const floor=cameraDeckHeight(position,car);
  const ground=floor===-Infinity?groundHeight(position.x,position.z):floor;
  position.y=Math.max(position.y,ground+clearance);
  return floor!==-Infinity;
}
function externalCameraDistance(anchor,offset,length,radius){
  let clearLength=structureCameraDistance(anchor,offset,length,radius);
  const deck=game.track.parkingDeck;
  if(deck)clearLength=Math.min(clearLength,deck.cameraDistance(anchor,offset,length,radius));
  // 在每道门的局部坐标中裁切镜头路径，为横幅、立柱和镜头留出间距。
  for(const gate of game.track.gates){
    const {cameraBounds,sin,cos}=gate.userData;
    const dx=anchor.x-gate.position.x,dy=anchor.y-gate.position.y,dz=anchor.z-gate.position.z;
    if(dx*dx+dz*dz>(length+game.track.width)**2)continue;
    cameraGateRay.origin.set(dx*cos-dz*sin,dy,dx*sin+dz*cos);
    cameraGateRay.direction.set(offset.x*cos-offset.z*sin,offset.y,offset.x*sin+offset.z*cos).divideScalar(length);
    for(const bounds of cameraBounds){
      if(bounds.containsPoint(cameraGateRay.origin)||!cameraGateRay.intersectBox(bounds,cameraGateHit))continue;
      clearLength=Math.min(clearLength,cameraGateHit.distanceTo(cameraGateRay.origin));
    }
  }
  return clearLength<length?Math.max(.001,clearLength-.12):length;
}
function constrainCameraPosition(position,anchor,follow=false){
  const halfHeight=game.camera.near*Math.tan(game.camera.fov*Math.PI/360);
  const radius=Math.max(.22,Math.hypot(game.camera.near,halfHeight,halfHeight*game.camera.aspect)+.05);
  if(follow)clampCameraToBore(position,anchor,radius);
  const offset=position.clone().sub(anchor);
  let length=offset.length();
  if(length<.01)return;
  let clear=externalCameraDistance(anchor,offset,length,radius);
  if(follow&&clear<length&&offset.y>.35){
    // A lower camera can keep more of its following distance under a ceiling.
    const low=offset.clone();
    low.y=.35;
    const lowLength=low.length(),lowClear=externalCameraDistance(anchor,low,lowLength,radius);
    if(lowClear===lowLength){
      // Preserve the highest clear view. Switching straight to the lowest
      // view on a grazing hit caused repeated drops under inclined ceilings.
      let lo=low.y,hi=offset.y;
      for(let n=0;n<7;n++){
        low.y=(lo+hi)*.5;
        const d=low.length();
        if(externalCameraDistance(anchor,low,d,radius)===d)lo=low.y;
        else hi=low.y;
      }
      offset.y=lo;
      clear=length=offset.length();
    }
  }
  position.copy(anchor).addScaledVector(offset,clear/length);
}
function placeExternalCamera(desired,anchor,dt,followRate,follow=false){
  if(cameraSnap)game.camera.position.copy(desired);
  else game.camera.position.lerp(desired,1-Math.exp(-followRate*dt));
  cameraSnap=false;
  constrainCameraPosition(game.camera.position,anchor,follow);
}

// 镜头跟随实际行进方向和压弯趋势，不跟随反打时的车把。只保留渲染状态。
const riderView={spec:null,hood:false,lead:0,bank:0,pitch:0,y:0,dip:0,fall:0};
function updateRiderView(car,hood,fresh,dt){
  const v=riderView,rb=car.rb,speed=Math.abs(car.speed);
  const reset=fresh||v.spec!==car.spec||v.hood!==hood;
  v.spec=car.spec;v.hood=hood;
  const follow=(a,b,k)=>reset?b:lerp(a,b,1-Math.exp(-k*dt));
  const grounded=!rb?.travel||rb.travel.some(t=>t>0);
  // 只有自行车预看弯道并随车倾斜。摩托车与汽车一样保持地平线水平。
  if(car.spec.bicycle){
    const moving=clamp((speed-1)/5,0,1);
    const slip=Math.atan2(car.lateral||0,Math.max(speed,3));
    const turn=.24*(car.yawRate||0)-.13*(rb?.targetRoll||0)+.65*slip;
    v.lead=follow(v.lead,grounded?moving*clamp(turn,-.31,.31):0,12);
    v.bank=follow(v.bank,grounded?moving*clamp(car.roll||0,-.85,.85):0,9);
  }else v.lead=v.bank=0;
  v.pitch=follow(v.pitch,grounded?clamp(car.pitch||0,-.55,.55):0,8);
  // 限制垂直滤波的滞后量，避免上坡穿地。只在落地时响应腾空末段的下降速度。
  const y=car.position.y;
  v.y=clamp(follow(v.y,y,18),y-.2,y+.2);
  if(reset)v.dip=v.fall=0;
  v.dip*=Math.exp(-10*dt);
  if(grounded){
    v.dip=Math.max(v.dip,clamp((v.fall-2)*.023,0,.13));
    v.fall=0;
  }else v.fall=-(rb?.v?.[1]||0);
  return v;
}

function updateCamera(dt,focusCar=game.car){
  const f=new T.Vector3(Math.sin(focusCar.yaw),0,Math.cos(focusCar.yaw));
  const anchor=focusCar.position.clone().add(new T.Vector3(0,1.05,0));
  if(game.race.state==='title'){
    lastFollowCar=null;
    const r=new T.Vector3(-f.z,0,f.x),s=focusCar.position,t=Math.sin(performance.now()*.00018)*.12;
    const desired=s.clone().addScaledVector(f,7.1).addScaledVector(r,3.7+t).add(new T.Vector3(0,2.75,0));
    placeExternalCamera(desired,anchor,dt,5);
    const view=s.clone().sub(game.camera.position).normalize();
    const screenRight=view.cross(new T.Vector3(0,1,0)).normalize();
    game.camera.lookAt(anchor.addScaledVector(screenRight,-1.65));
    if(typeof cityLight!=='undefined'&&cityLight.beams&&skyMesh)updateHeadlights(focusCar);
    return;
  }
  const hood=game.race.cameraMode===1;
  const fresh=lastFollowCar!==focusCar||(!hood&&cameraSnap);
  const blend=fresh?1:1-Math.exp(-17*dt);
  const yawDelta=(orbit.active?orbit.yaw:0)-viewYaw;
  viewYaw+=Math.atan2(Math.sin(yawDelta),Math.cos(yawDelta))*blend;
  viewPitch+=((orbit.active?orbit.pitch:0)-viewPitch)*blend;
  orbitBlend+=((orbit.active?1:0)-orbitBlend)*blend;
  // Carry translation exactly. Damping world position makes the car
  // overtake the camera in side and front views at high speed.
  if(!hood&&!fresh)game.camera.position.add(focusCar.position).sub(lastFollowPosition);
  lastFollowCar=focusCar;
  lastFollowPosition.copy(focusCar.position);
  const ride=focusCar.spec?.bike?updateRiderView(focusCar,hood,fresh,dt):null;
  if(!ride)riderView.spec=null;
  const lead=ride?ride.lead*(1-orbitBlend):0;
  const lift=ride?(ride.y-focusCar.position.y-ride.dip)*(1-orbitBlend):0;
  if(hood){
    cameraSnap=true;
    const p=focusCar.hoodCamera.clone();
    if(ride&&!focusCar.spec.bicycle){
      // 以车身中线为基准，避免压弯和骑手侧移把视点甩向两侧。
      const reach=(focusCar.rb?.bodyY||0)*.085*(1-orbitBlend);
      p.y-=reach;
      p.z+=reach;
      p.applyAxisAngle(new T.Vector3(0,1,0),focusCar.yaw);
    }else p.applyQuaternion(focusCar.root.quaternion);
    p.add(focusCar.position);
    p.y+=lift*.55;
    const ground=contactHeight(p.x,p.z,focusCar.trackIndex,focusCar.refY??focusCar.position.y);
    p.y=Math.max(p.y,ground+.24);
    const bodyForward=new T.Vector3(0,0,1).applyQuaternion(focusCar.root.quaternion);
    // 视线轻微随俯仰变化，保持水平，方便观察颠簸路面前方。
    const ang=focusCar.yaw+viewYaw+lead*.65;
    const pitch=ride?(focusCar.spec.bicycle?.19:.055)-ride.pitch*.62+viewPitch:
      .045-.35*Math.asin(clamp(bodyForward.y,-1,1))+viewPitch;
    game.camera.position.copy(p);
    constrainCameraPosition(game.camera.position,anchor,true);
    game.camera.lookAt(p.x+Math.sin(ang)*Math.cos(pitch),p.y-Math.sin(pitch),p.z+Math.cos(ang)*Math.cos(pitch));
  }else{
    const speed=Math.abs(focusCar.speed);
    // Keep a sight line over tall bodies even when the rear axle is far
    // from the tail. The passenger-car camera and hood camera are unchanged.
    const dims=focusCar.spec?.dimensions;
    const rig=focusCar.spec?.rig,bike=focusCar.spec?.bike;
    const height=rig?rig.roof:dims?dims.height/1000:0;
    const aft=rig?rig.length-rig.front-rig.hitch:dims?(dims.base/2+dims.rear)/1000:0;
    const follow=rig?aft+height*3.55:dims?aft+height*3.1:focusCar.spec?.bicycle?4.16:bike?5.95:7.3;
    if(rig)anchor.addScaledVector(f,-aft*.35);
    const elevation=rig?height*2.88:dims?height*2.2:focusCar.spec?.bicycle?2.56:bike?2.52:3.25;
    const dist=follow+.3+speed*.03,ang=focusCar.yaw+viewYaw+lead*.25;
    const back=lerp(follow+speed*.035,dist*Math.cos(viewPitch),orbitBlend);
    const up=lerp(elevation+speed*.012,1.1+dist*Math.sin(viewPitch),orbitBlend);
    const desired=focusCar.position.clone().add(new T.Vector3(-Math.sin(ang)*back,up,-Math.cos(ang)*back));
    desired.y+=lift;
    const onDeck=cameraGround(desired,anchor,1.1-.1*orbitBlend,focusCar);
    // Aim at a reachable point under low slabs instead of damping toward
    // the ceiling every frame. Still check the interpolated path for walls.
    if(onDeck&&!cameraSnap)constrainCameraPosition(desired,anchor,true);
    placeExternalCamera(desired,anchor,dt,(focusCar.spec?.bicycle?10:6)+10*orbitBlend,true);
    if(ride){
      f.set(Math.sin(focusCar.yaw+lead),0,Math.cos(focusCar.yaw+lead));
      anchor.y+=lift+ride.pitch*(focusCar.spec.bicycle?1.25:2)*(1-orbitBlend);
    }
    game.camera.lookAt(anchor.addScaledVector(f,((focusCar.spec?.bicycle?1.42:4)+speed*.12)*(1-orbitBlend)));
  }
  if(ride)game.camera.rotateZ(-ride.bank*(hood?.19:.11)*(1-orbitBlend));
  if(typeof cityLight!=='undefined'&&cityLight.beams&&skyMesh){
    skyMesh.position.copy(game.camera.position);
    game.sun.position.copy(focusCar.position).addScaledVector(cityLight.keyDir,175);
    updateHeadlights(focusCar);
  }else game.sun.position.set(focusCar.position.x-90,focusCar.position.y+130,focusCar.position.z-65);
  game.sun.target.position.copy(focusCar.position);
  stabilizeSun(game.sun);
  game.sun.target.updateMatrixWorld();
}
