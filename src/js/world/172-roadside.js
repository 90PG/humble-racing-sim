
function buildSpectators(clusters){const W=game.track.width*.5,n=game.track.count,P=personPair(clusters*18,true),items=[],c=new T.Color();let k=0;
  for(let g=0;g<clusters;g++){const i=g===0?18+Math.floor(rnd()*8):44+Math.floor(rnd()*(n-96)),s=game.track.samples[i],sd=rnd()<.5?1:-1,off=W+4.6+rnd()*3,m=5+Math.floor(rnd()*11),half=m*.4+1.6;
    for(let j=0;j<m&&k<P.body.instanceMatrix.count;j++){const a=(rnd()-.5)*2*half,l=off+rnd()*3.6,x=s.p.x+s.t.x*a+s.r.x*l*sd,z=s.p.z+s.t.z*a+s.r.z*l*sd;if(!roadClear(x,z,3.4)||inLake(x,z)||!zoneFree(x,z,.55,.25))continue;const sc=.92+rnd()*.16,p={x,y:groundHeight(x,z)-.04,z,ry:rnd()*6.28,s:sc,ph:rnd()*6.28,b:0};placePerson(P,k,p,c.set(JACKET[Math.floor(rnd()*JACKET.length)]));items.push(p);obstacles.push({x,z,r:.28,label:'观众'});addZone(x,z,.55);k++}
  }
  finishPeople(P,k);propsAnim.spectators={P,items}}

// ---------- 盘旋飞鸟（V 形双翼，扇动用 Y 向缩放模拟） ----------
function buildBirds(fl,size){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([0,0,.22,0,0,-.2,-.62,.22,.02, 0,0,-.2,0,0,.22,.62,.22,.02],3));const im=new T.InstancedMesh(geo,new T.MeshBasicMaterial({color:0x1a1d22,side:T.DoubleSide}),fl*12);im.frustumCulled=false;game.stageGroup.add(im);const flocks=[];for(let k=0;k<fl;k++){const i=Math.floor(rnd()*game.track.count),s=game.track.samples[i],off=(rnd()<.5?1:-1)*(14+rnd()*36),cx=s.p.x+s.r.x*off,cz=s.p.z+s.r.z*off,cy=Math.max(groundHeight(cx,cz),s.p.y)+22+rnd()*18,R=13+rnd()*14,m=6+Math.floor(rnd()*6),birds=[];for(let j=0;j<m;j++)birds.push({a:rnd()*6.28,r:R+(rnd()-.5)*5,h:(rnd()-.5)*5,s:size*(.75+rnd()*.5),f:rnd()*6.28,fs:6+rnd()*3});flocks.push({cx,cy,cz,sp:(rnd()<.5?1:-1)*(.22+rnd()*.14),birds})}propsAnim.birds={im,flocks}}

// ---------- 由几块低面数体积组成的云团，沿世界坐标缓慢漂移 ----------
function cloudGeometry(){
  const facet=new T.IcosahedronGeometry(1,0);
  const cloud=mergeGeo([
    [facet,0xe0e7ee,xform(-.27,-.022,0,0,.20,0,.31,.085,.18)],
    [facet,0xf3f4f3,xform(-.06,.045,0,0,-.32,0,.35,.14,.22)],
    [facet,0xdce3ec,xform(.28,-.032,.012,0,.15,0,.28,.077,.15)]
  ]);
  facet.dispose();
  return cloud;
}

function cloudLayer(parent,geometry,count,rng){
  if(!geometry.boundingBox)geometry.computeBoundingBox();
  // 净空按整条赛道的最高路面计算，并计入放大后云朵最低点。
  const highestRoad=game.track.cityMap?0:game.track.samples.reduce((high,{p})=>Math.max(high,p.y),-Infinity);
  const cloudFloor=Math.max(64,highestRoad+55);
  const bottom=geometry.boundingBox.min.y;
  const material=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1,transparent:true,depthWrite:false});
  const im=new T.InstancedMesh(geometry,material,count);
  im.frustumCulled=false;
  parent.add(im);
  const arr=Array.from({length:count},()=>{
    const x=(rng()-.5)*680,z=(rng()-.5)*680,altitude=cloudFloor+rng()*96;
    const sx=70+rng()*110,yaw=rng()*Math.PI*2;
    return {x,z,y:altitude-bottom*sx,sx,yaw};
  });
  const layer={im,arr,vx:.9+rng()*.8};
  moveClouds(layer,0,0,0);
  return layer;
}

function cloudCount(){
  // NZ already draws moving cloud cover in the weather sky shader.
  if(game.track?.nation==='nz'||game.stageDef?.nation==='nz'||game.stageDef?.id==='wellington'||globalThis.WELLINGTON_HD)return 0;
  return Math.max(0,Math.round(4+game.stageDef.sky.cloud*13)-(settings.quality==='low'?3:0));
}

function moveClouds(layer,dt,cx,cz){
  layer.im.position.set(cx,0,cz);
  for(let i=0;i<layer.arr.length;i++){
    const p=layer.arr[i];
    p.x+=dt*(layer.vx+(weather?.windX||0)*.48);
    p.z+=dt*(weather?.windZ||0)*.48;
    if(p.x-cx>340||p.x-cx<-340)p.x-=Math.round((p.x-cx)/680)*680;
    if(p.z-cz>340||p.z-cz<-340)p.z-=Math.round((p.z-cz)/680)*680;
    const base=game.track.cityMap?cityApi.terrain(p.x,p.z)+110:0;
    setInst(layer.im,i,p.x-cx,p.y+base,p.z-cz,p.yaw,p.sx,p.sx,p.sx);
  }
  layer.im.instanceMatrix.needsUpdate=true;
}

function buildClouds(){
  const count=cloudCount();
  if(count)propsAnim.clouds.push(cloudLayer(game.stageGroup,cloudGeometry(),count,rnd));
}

// ---------- 路侧设施：示廓桩 / 红白护柱 / 雪杆 + 木栅栏 / 钢护栏（陡坡侧自动检测） ----------
function buildEdgePosts(e){const W=game.track.width*.5,n=game.track.count,cap=Math.ceil(n/e.postStep)*2+2;let geo;
  if(e.post==='reflector')geo=mergeGeo([[new T.BoxGeometry(.11,1.05,.11),0xf3f3ee,xform(0,.525,0)],[new T.BoxGeometry(.125,.1,.125),0xe0342c,xform(0,.9,0)]]);
  else if(e.post==='guard')geo=mergeGeo([[new T.BoxGeometry(.2,.62,.2),0xf4f4ef,xform(0,.31,0)],[new T.BoxGeometry(.22,.2,.22),0xd7322c,xform(0,.72,0)]]);
  else geo=mergeGeo([[new T.CylinderGeometry(.025,.03,1.7,5),0xff6a1a,xform(0,.85,0)],[new T.CylinderGeometry(.028,.03,.14,5),0xf4f4ef,xform(0,.62,0)]]);
  const im=instancer(geo,propMat(),cap,false);let k=0;
  for(let i=4;i<n-3;i+=e.postStep)for(const sd of[-1,1]){const s=game.track.samples[i],x=s.p.x+s.r.x*(W+1.25)*sd,z=s.p.z+s.r.z*(W+1.25)*sd;if(!roadClear(x,z,.9))continue;const y=groundHeight(x,z)-.05,ang=Math.atan2(s.t.x,s.t.z);
    if(e.post==='snowpole'){_q.setFromEuler(_e.set(0,ang,0)).multiply(_q2.setFromAxisAngle(_Z,-sd*(.06+rnd()*.07)));_v.set(x,y,z);_s.set(1,1,1);_m.compose(_v,_q,_s);im.setMatrixAt(k++,_m)}else setInst(im,k++,x,y,z,ang)}
  im.count=k}
function buildGuardrail(e){const W=game.track.width*.5,n=game.track.count,wood=e.rail==='wood',off=W+(wood?2.6:3.0),drop=new Float32Array(2*(n+1));
  for(let si=0;si<2;si++){const sd=si?1:-1;for(let i=0;i<=n;i++){const s=game.track.samples[i],ox=s.p.x+s.r.x*(W+5.5)*sd,oz=s.p.z+s.r.z*(W+5.5)*sd;drop[si*(n+1)+i]=s.p.y-groundHeight(ox,oz)}}
  // 需要护栏的区段：近侧地形比路面低超过阈值（陡坡 / 悬崖侧），或按草场栅栏节奏铺设
  const need=(si,i)=>{let d=0,c=0;for(let k=-4;k<=4;k++){const j=clamp(i+k,0,n);d+=drop[si*(n+1)+j];c++}return d/c>e.drop||e.patch!=null&&Math.sin(i*.011+1.7)+.6*Math.sin(i*.031+.4)>1.6-3.2*e.patch};
  const capR=Math.ceil(n/2)*2+4,railColor=wood?0x7a5c3c:0xb9c0c6,rg=wood?new T.BoxGeometry(.06,.11,1):new T.BoxGeometry(.05,.3,1),rails=(wood?[.55,.98]:[.62]).map(()=>instancer(mergeGeo([[rg,railColor,xform()]]),propMat(wood?0:.55,wood?.85:.4),capR)),post=instancer(wood?mergeGeo([[new T.BoxGeometry(.14,1.18,.14),0x6d5336,xform(0,.59,0)]]):mergeGeo([[new T.BoxGeometry(.11,.74,.11),0x555b61,xform(0,.37,0)]]),propMat(wood?0:.5,.6),wood?capR:Math.ceil(n/8)*2+4);
  let pc=0;const rc=rails.map(()=>0);
  for(let si=0;si<2;si++){const sd=si?1:-1;for(let i=4;i<n-4;i+=2){if(!(need(si,i)&&need(si,i+2)))continue;const a=game.track.samples[i],b=game.track.samples[i+2],ax=a.p.x+a.r.x*off*sd,az=a.p.z+a.r.z*off*sd,bx=b.p.x+b.r.x*off*sd,bz=b.p.z+b.r.z*off*sd;if(!roadClear(ax,az,1.8)||!roadClear(bx,bz,1.8))continue;const ay=groundHeight(ax,az),by=groundHeight(bx,bz);
    const spans=Math.ceil(Math.hypot(bx-ax,bz-az)/.26);
    for(let j=0;j<spans;j++){
      const t=j/spans;
      obstacles.push({x:lerp(ax,bx,t),z:lerp(az,bz,t),r:.15,label:'护栏'});
    }
    if(!wood||i%8===4)setInst(post,pc++,ax,ay-.05,az,Math.atan2(a.t.x,a.t.z));
    _v.set(bx-ax,by-ay,bz-az);const len=_v.length();_v.normalize();_q.setFromUnitVectors(_Z,_v);rails.forEach((r,ri)=>{_v.set((ax+bx)/2,(ay+by)/2+(wood?[.55,.98]:[.62])[ri],(az+bz)/2);_s.set(1,1,len+.06);_m.compose(_v,_q,_s);r.setMatrixAt(rc[ri]++,_m)})}}
  post.count=pc;rails.forEach((r,i)=>{r.count=rc[i]})}

// ---------- 弯道箭头警示牌（红底白色人字，置于弯道外侧，朝向来车） ----------
function chevronTexture(dir){const c=document.createElement('canvas');c.width=256;c.height=160;const x=c.getContext('2d');x.fillStyle='#d5262b';x.fillRect(0,0,256,160);x.strokeStyle='#f6f4ee';x.lineWidth=26;x.lineJoin='miter';x.lineCap='butt';for(let k=0;k<3;k++){const bx=52+k*76;x.beginPath();if(dir>0){x.moveTo(bx-20,30);x.lineTo(bx+22,80);x.lineTo(bx-20,130)}else{x.moveTo(bx+20,30);x.lineTo(bx-22,80);x.lineTo(bx+20,130)}x.stroke()}const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex}
function buildChevrons(thresh){const ev=cornerEvents(thresh),W=game.track.width*.5,n=game.track.count;if(!ev.length)return;
  const frame=instancer(mergeGeo([[new T.BoxGeometry(.07,1.05,.07),0x2a2d32,xform(-.5,.525,0)],[new T.BoxGeometry(.07,1.05,.07),0x2a2d32,xform(.5,.525,0)],[new T.BoxGeometry(1.36,.96,.05),0x8a9096,xform(0,1.5,-.03)]]),propMat(),ev.length*3),mk=t=>{const m=new T.MeshStandardMaterial({map:t,roughness:.45,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.16});return instancer(new T.PlaneGeometry(1.3,.9).translate(0,1.5,.02),m,ev.length*3,false)},R=mk(chevronTexture(1)),L=mk(chevronTexture(-1)),A=[],B=[];
  for(const e of ev)for(const o of[-8,-1,6]){const i=clamp(e.start+o,2,n-2),s=game.track.samples[i],// 每块牌按所在处的局部弯向定方向与外侧（路线的小扭动会让眼前弯道与合并事件 net 反号），近直线才回落事件方向
dL=bendAt(i),lf=Math.abs(dL)<.1?e.net>0:dL>0,sd=lf?-1:1,x=s.p.x+s.r.x*(W+1.95)*sd,z=s.p.z+s.r.z*(W+1.95)*sd;if(!roadClear(x,z,1.5))continue;const p={x,y:groundHeight(x,z)-.03,z,ry:Math.atan2(s.t.x,s.t.z)+Math.PI};(lf?A:B).push(p)}
  [...A,...B].forEach((p,i)=>setInst(frame,i,p.x,p.y,p.z,p.ry));A.forEach((p,i)=>setInst(L,i,p.x,p.y,p.z,p.ry));B.forEach((p,i)=>setInst(R,i,p.x,p.y,p.z,p.ry));frame.count=A.length+B.length;L.count=A.length;R.count=B.length}
