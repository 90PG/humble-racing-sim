// ---------- 路侧设施：示廓桩 / 护柱 / 雪杆 + 木栅栏 / 钢护栏（按绝对样点序号铺，跨块无缝） ----------
function* buildEdgePostsChunk(ctx,e){
  const W=roadHalfW(ctx.a),S=game.track.samples,step=e.postStep||4,cap=Math.ceil(LONG_CHUNK/step)*2+2;let geoKey,geoMake;
  if(e.post==='reflector'){geoKey='geo:postR';geoMake=()=>mergeGeo([[new T.BoxGeometry(.11,1.05,.11),0xf3f3ee,xform(0,.525,0)],[new T.BoxGeometry(.125,.1,.125),0xe0342c,xform(0,.9,0)]])}
  else if(e.post==='guard'){geoKey='geo:postG';geoMake=()=>mergeGeo([[new T.BoxGeometry(.2,.62,.2),0xf4f4ef,xform(0,.31,0)],[new T.BoxGeometry(.22,.2,.22),0xd7322c,xform(0,.72,0)]])}
  else{geoKey='geo:postS';geoMake=()=>mergeGeo([[new T.CylinderGeometry(.025,.03,1.7,5),0xff6a1a,xform(0,.85,0)],[new T.CylinderGeometry(.028,.03,.14,5),0xf4f4ef,xform(0,.62,0)]])}
  const im=chunkInst(ctx,geoKey,geoMake,'mat:prop',propMat,cap,false),r=ctx.rng;let k=0;
  for(let i=ctx.a+((4-ctx.a)%step+step)%step;i<ctx.b&&i<game.track.count-3;i+=step){
    if((i&15)===0&&performance.now()>stream.deadline)yield;
    for(const sd of[-1,1]){const s=S[i];if(s.deck)continue;const x=s.p.x+s.r.x*(W+1.25)*sd,z=s.p.z+s.r.z*(W+1.25)*sd;if(!roadClear(x,z,.9))continue;const y=groundHeight(x,z)-.05,ang=Math.atan2(s.t.x,s.t.z);
      if(e.post==='snowpole'){_q.setFromEuler(_e.set(0,ang,0)).multiply(_q2.setFromAxisAngle(_Z,-sd*(.06+r()*.07)));_v.set(x,y,z);_s.set(1,1,1);_m.compose(_v,_q,_s);im.setMatrixAt(k++,_m)}else setInst(im,k++,x,y,z,ang)}
  }
  im.count=k;
}
function* buildGuardrailChunk(ctx,e){
  const W=roadHalfW(ctx.a),S=game.track.samples,wood=e.rail==='wood',continuous=e.continuous;
  const off=W+(continuous?2.35:wood?2.6:3);
  const a=continuous?ctx.a:Math.max(4,ctx.a),b=continuous?ctx.b:Math.min(game.track.count-4,ctx.b);
  if(b-a<1)return;
  const D=b-a+9,drop=new Float32Array(continuous?0:2*D);
  if(!continuous)for(let si=0;si<2;si++){
    const sd=si?1:-1;
    for(let i=a-4;i<=b+4;i++){
      const s=S[i],ox=s.p.x+s.r.x*(W+5.5)*sd,oz=s.p.z+s.r.z*(W+5.5)*sd;
      drop[si*D+i-a+4]=s.p.y-groundHeight(ox,oz);
      if((i&31)===0&&performance.now()>(stream?.deadline??Infinity))yield;
    }
  }
  // 连续护栏覆盖整块，包括相邻块共用的末端截面。
  const need=(si,i)=>{
    if(continuous)return !S[i].deck;
    if(S[i].deck||S[i+2].deck)return false;
    let d=0;for(let k=-4;k<=4;k++)d+=drop[si*D+i-a+4+k];
    return d/9>e.drop||e.patch!=null&&Math.sin(i*.011+1.7)+.6*Math.sin(i*.031+.4)>1.6-3.2*e.patch;
  };
  const capR=Math.ceil((b-a)/2)*2+4,railColor=wood?0x7a5c3c:0xb9c0c6,rg=wood?new T.BoxGeometry(.06,.11,1):new T.BoxGeometry(.05,.3,1),heights=continuous?[.37,.76]:wood?[.55,.98]:[.62];
  const rails=heights.map(()=>chunkInst(ctx,wood?'geo:railW':'geo:railS',()=>mergeGeo([[rg,railColor,xform()]]),wood?'mat:railW':'mat:railS',()=>propMat(wood?0:.55,wood?.85:.4),capR)),
        post=chunkInst(ctx,wood?'geo:rpostW':'geo:rpostS',wood?()=>mergeGeo([[new T.BoxGeometry(.14,1.18,.14),0x6d5336,xform(0,.59,0)]]):()=>mergeGeo([[new T.BoxGeometry(.11,.74,.11),0x555b61,xform(0,.37,0)]]),wood?'mat:rpostW':'mat:rpostS',()=>propMat(wood?0:.5,.6),Math.ceil((b-a)/2)+4);
  let pc=0;const rc=rails.map(()=>0);
  for(let si=0;si<2;si++){const sd=si?1:-1;
    for(let i=a;i<(continuous?b:b-2);i+=2){
      if((i&31)===0&&performance.now()>(stream?.deadline??Infinity))yield;
      const j=Math.min(i+2,b);
      if(!(need(si,i)&&need(si,j)))continue;
      if(!circuitSectionContains(e.sections,S[i].length,sd))continue;
      const A=S[i],B=S[j],ax=A.p.x+A.r.x*off*sd,az=A.p.z+A.r.z*off*sd,bx=B.p.x+B.r.x*off*sd,bz=B.p.z+B.r.z*off*sd;
      if(A.road!==B.road)continue; // 跨路的护栏段不连
      if(!roadClear(ax,az,1.8)||!roadClear(bx,bz,1.8))continue;
      const ay=groundHeight(ax,az),by=groundHeight(bx,bz),spans=Math.ceil(Math.hypot(bx-ax,bz-az)/.26);
      for(let j=0;j<spans;j++){const t=j/spans;ctx.obs.push({x:lerp(ax,bx,t),z:lerp(az,bz,t),r:.15,label:'护栏',y0:Math.min(ay,by),y1:Math.max(ay,by)+1.1})}
      if(!wood||i%8===4)setInst(post,pc++,ax,ay-.05,az,Math.atan2(A.t.x,A.t.z));
      _v.set(bx-ax,by-ay,bz-az);const len=_v.length();_v.normalize();_q.setFromUnitVectors(_Z,_v);
      rails.forEach((rl,ri)=>{_v.set((ax+bx)/2,(ay+by)/2+heights[ri],(az+bz)/2);_s.set(1,1,len+.06);_m.compose(_v,_q,_s);rl.setMatrixAt(rc[ri]++,_m)});
    }
  }
  post.count=pc;rails.forEach((rl,i)=>{rl.count=rc[i]});
}
// 弯道箭头警示牌：弯心归块（事件进场时全程算好）
function* buildChevronsChunk(ctx){
  const ev=stream.cornerEv;if(!ev||!ev.length)return;
  const mine=ev.filter(e=>e.apex>=ctx.a&&e.apex<ctx.b);if(!mine.length)return;
  const W=roadHalfW(ctx.a),S=game.track.samples,frame=chunkInst(ctx,'geo:chevFrame',()=>mergeGeo([[new T.BoxGeometry(.07,1.05,.07),0x2a2d32,xform(-.5,.525,0)],[new T.BoxGeometry(.07,1.05,.07),0x2a2d32,xform(.5,.525,0)],[new T.BoxGeometry(1.36,.96,.05),0x8a9096,xform(0,1.5,-.03)]]),'mat:prop',propMat,mine.length*3),
        plane=()=>new T.PlaneGeometry(1.3,.9).translate(0,1.5,.02),chevMat=t=>new T.MeshStandardMaterial({map:t,roughness:.45,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.16}),
        // 纹理方向：板面朝来车，驾驶者看板面不镜像；画布 +x 经 ry+π 旋转后落在驾驶者右手边，
        // 所以尖朝画布 -x 的 chevronTexture(-1) 在屏上指左 → A 组（指左）配 -1，B 组（指右）配 +1。
        L=chunkInst(ctx,'geo:chevPlane',plane,'mat:chevL',()=>chevMat(chevronTexture(-1)),mine.length*3,false),R=chunkInst(ctx,'geo:chevPlane',plane,'mat:chevR',()=>chevMat(chevronTexture(1)),mine.length*3,false),A=[],B=[];
  for(const e of mine){
    for(const o of[-8,-1,6]){const i=clamp(e.start+o,2,game.track.count-2);if(S[i].deck)continue;const s=S[i],// 每块牌按所在处的局部弯向定方向与外侧：cornerEvents 会把挨着的反向小弯并进同一事件，合并 net 与眼前弯道可能相反；近直线才回落事件方向
      dL=bendAt(i),lf=Math.abs(dL)<.1?e.net>0:dL>0,sd=lf?-1:1,x=s.p.x+s.r.x*(W+1.95)*sd,z=s.p.z+s.r.z*(W+1.95)*sd;if(!roadClear(x,z,1.5))continue;const p={x:x,y:groundHeight(x,z)-.03,z:z,ry:Math.atan2(s.t.x,s.t.z)+Math.PI};(lf?A:B).push(p)}
  }
  [...A,...B].forEach((p,i)=>setInst(frame,i,p.x,p.y,p.z,p.ry));A.forEach((p,i)=>setInst(L,i,p.x,p.y,p.z,p.ry));B.forEach((p,i)=>setInst(R,i,p.x,p.y,p.z,p.ry));
  frame.count=A.length+B.length;L.count=A.length;R.count=B.length;
}
// 输电杆：每 46 个样点一根、两侧交替；电线从本块的杆连到下一根（下一根可能在邻块，按同一规则现算）
function* buildPolesChunk(ctx){
  const S=game.track.samples,W=roadHalfW(ctx.a),poleMat=asset('mat:pole',()=>new T.MeshStandardMaterial({color:0x3d3a36,roughness:.9})),
        pole=new T.InstancedMesh(asset('geo:pole',()=>new T.CylinderGeometry(.09,.12,5.4,6)),poleMat,Math.ceil(LONG_CHUNK/46)+2),arm=new T.InstancedMesh(asset('geo:arm',()=>new T.BoxGeometry(1.3,.09,.09)),poleMat,pole.count),cross=new T.InstancedMesh(asset('geo:cross',()=>new T.BoxGeometry(.09,.5,.09)),poleMat,pole.count),tops=[];let pc=0,lastI=0;
  // 下一根杆（next）可能在路线终点之外：越界的样点直接跳过
  const poleAt=i=>{if(!S[i]||S[i].deck||game.track.roam&&S[i].road!==S[ctx.a].road)return null;const sd=(Math.floor(i/46)%2)?1:-1,s=S[i],off=W+2.6,ox=s.p.x+s.r.x*off*sd,oz=s.p.z+s.r.z*off*sd,ph=groundHeight(ox,oz);return roadClear(ox,oz,1.9)&&ctx.zones.free(ox,oz,.8,.3)?{x:ox,z:oz,y:ph,r:s.r}:null};
  for(let i=ctx.a+((40-ctx.a)%46+46)%46;i<ctx.b&&i<game.track.count-20;i+=46){
    const t=poleAt(i);if(!t)continue;const s=S[i],ang=Math.atan2(s.t.x,s.t.z);
    setInst(pole,pc,t.x,t.y+2.7,t.z,ang);setInst(arm,pc,t.x,t.y+4.75,t.z,ang);setInst(cross,pc,t.x,t.y+5.15,t.z,ang);
    ctx.obs.push({x:t.x,z:t.z,r:.15,label:'灯柱'});ctx.zones.add(t.x,t.z,.8);tops.push(t);pc++;lastI=i;
  }
  pole.count=arm.count=cross.count=pc;pole.castShadow=arm.castShadow=settings.quality!=='low';ctx.group.add(pole,arm,cross);
  if(!pc)return;
  const next=poleAt(lastI+46);if(next)tops.push(next);
  const segs=[];
  for(let k=0;k<tops.length-1;k++){const a=tops[k],b=tops[k+1],w=[[a.x+a.r.x*.6,a.y+4.75,a.z+a.r.z*.6,b.x+b.r.x*.6,b.y+4.75,b.z+b.r.z*.6],[a.x-a.r.x*.6,a.y+4.75,a.z-a.r.z*.6,b.x-b.r.x*.6,b.y+4.75,b.z-b.r.z*.6],[a.x,a.y+5.4,a.z,b.x,b.y+5.4,b.z]];
    for(const p of w){const Lh=Math.hypot(p[3]-p[0],p[5]-p[2]),sag=Lh*.03+.35;for(let j=0;j<6;j++){const t0=j/6,t1=(j+1)/6;segs.push(lerp(p[0],p[3],t0),lerp(p[1],p[4],t0)-sag*4*t0*(1-t0),lerp(p[2],p[5],t0),lerp(p[0],p[3],t1),lerp(p[1],p[4],t1)-sag*4*t1*(1-t1),lerp(p[2],p[5],t1))}}}
  const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(segs,3));const lines=new T.LineSegments(lg,asset('mat:wire',()=>new T.LineBasicMaterial({color:0x1b1b1d,transparent:true,opacity:.7})));lines.frustumCulled=false;ctx.geos.push(lg);ctx.group.add(lines);
}
// 红白示廓柱（无路侧桩配置的赛段）：每 20 个样点一对
function buildArrowPostsChunk(ctx){
  const cap=Math.ceil(LONG_CHUNK/20)*2+2,posts=chunkInst(ctx,'geo:arrowPost',()=>new T.BoxGeometry(.12,1,.12),'mat:arrowWhite',()=>new T.MeshStandardMaterial({color:0xf4eee0}),cap),caps=chunkInst(ctx,'geo:arrowCap',()=>new T.BoxGeometry(.15,.24,.15),'mat:arrowRed',()=>new T.MeshStandardMaterial({color:0xef4438,roughness:.6}),cap);let n=0;
  for(let i=ctx.a+((20-ctx.a)%20+20)%20;i<ctx.b&&i<game.track.count-10;i+=20)for(const side of[-1,1]){if(n>=cap||game.track.samples[i].deck)break;const s=game.track.samples[i],l=game.track.width*.5+1.35,x=s.p.x+s.r.x*l*side,z=s.p.z+s.r.z*l*side;setInst(posts,n,x,groundHeight(x,z)+.5,z);setInst(caps,n,x,groundHeight(x,z)+.92,z);n++}
  posts.count=caps.count=n;
}

// Ring-road strips include both carriageway edges. Connect like-direction
// sections at shared OSM nodes even when the mapped lane count changes.
function cityRingRailOffset(i){
  const s=game.track.samples[i],road=ROAM_ROADS[s.road],half=road.w*.5;
  let offset=half+.9;
  for(const [end,otherEnd] of [[road._start,'_end'],[road._end,'_start']]){
    const distance=Math.abs(s.length-game.track.samples[end].length);
    if(distance>=22)continue;
    const junction=game.track.junctionBySample.get(end);
    if(!junction)continue;
    for(const opposite of junction){
      const other=ROAM_ROADS[game.track.samples[opposite].road];
      if(other===road||other.ring!==road.ring||opposite!==other[otherEnd])continue;
      if(game.track.samples[end].t.dot(game.track.samples[opposite].t)<.88)continue;
      offset=Math.max(offset,half+.9+(other.w*.5-half)*(1-smooth(distance/22)));
    }
  }
  return offset;
}

const cityRingRailNearby=[];
function cityRingRailClear(x,y,z,roadIndex){
  for(const i of samplesNear(x,z,game.track.width*.5+12,cityRingRailNearby)){
    const s=game.track.samples[i];
    if(s.road===roadIndex)continue;
    const d2=(s.p.x-x)**2+(s.p.z-z)**2;
    if(d2>(s.w*.5+11)**2)continue;
    roadFoot(i,x,z);
    if(footD<s.w*.5+.55&&Math.abs(footY-y)<1.3)return false;
  }
  return true;
}

function* buildCityRingRails(ctx){
  if(!cityApi?.rings)return; // 东京没有环线护栏特性
  const S=game.track.samples,parts=[];
  for(let i=ctx.a;i<ctx.b;i++){
    const a=S[i],b=S[i+1],road=ROAM_ROADS[a.road];
    if(!road.ring||a.road!==b.road||road.structure<0)continue;
    if(performance.now()>stream.deadline)yield;
    const aw=cityRingRailOffset(i),bw=cityRingRailOffset(i+1);
    const steps=Math.max(1,Math.ceil(Math.hypot(b.p.x-a.p.x,b.p.z-a.p.z)/4));
    for(const side of [-1,1]){
      const ax=a.p.x+a.r.x*aw*side,az=a.p.z+a.r.z*aw*side;
      const bx=b.p.x+b.r.x*bw*side,bz=b.p.z+b.r.z*bw*side;
      const ay=a.p.y-CITY_SHOULDER_DROP,by=b.p.y-CITY_SHOULDER_DROP;
      let x=ax,y=ay,z=az,clear=cityRingRailClear(x,y,z,a.road);
      for(let j=1;j<=steps;j++){
        const t=j/steps,x1=lerp(ax,bx,t),y1=lerp(ay,by,t),z1=lerp(az,bz,t);
        const endClear=cityRingRailClear(x1,y1,z1,a.road);
        if(Math.hypot(x1-x,z1-z)>.05&&clear&&endClear&&cityRingRailClear((x+x1)*.5,(y+y1)*.5,(z+z1)*.5,a.road)){
          parts.push([x,y,z,x1,y1,z1]);
        }
        x=x1;y=y1;z=z1;clear=endClear;
      }
    }
  }
  if(!parts.length)return;
  const rail=chunkInst(ctx,'geo:railS',()=>mergeGeo([[new T.BoxGeometry(.05,.3,1),0xb9c0c6,xform()]]),
    'mat:railS',()=>propMat(.55,.4),parts.length);
  const post=chunkInst(ctx,'geo:rpostS',()=>mergeGeo([[new T.BoxGeometry(.11,.74,.11),0x555b61,xform(0,.37,0)]]),
    'mat:rpostS',()=>propMat(.5,.6),parts.length);
  const [x0,,z0]=parts[0];
  rail.position.set(x0,0,z0);post.position.copy(rail.position);
  rail.name='北京环路护栏';
  post.name='北京环路护栏立柱';
  rail.castShadow=post.castShadow=true;
  for(let i=0;i<parts.length;i++){
    const [x,y,z,x1,y1,z1]=parts[i],yaw=Math.atan2(x1-x,z1-z);
    const horizontal=Math.hypot(x1-x,z1-z),length=Math.hypot(horizontal,y1-y);
    setInst(post,i,x-x0,y,z-z0,yaw);
    _v.set(x1-x,y1-y,z1-z).normalize();
    _q.setFromUnitVectors(_Z,_v);
    _v.set((x+x1)*.5-x0,(y+y1)*.5+.62,(z+z1)*.5-z0);
    _s.set(1,1,length+.04);
    _m.compose(_v,_q,_s);
    rail.setMatrixAt(i,_m);
    const contacts=Math.ceil(horizontal/.24);
    for(let k=0;k<contacts;k++){
      const t=k/contacts,height=lerp(y,y1,t);
      ctx.obs.push({x:lerp(x,x1,t),z:lerp(z,z1,t),r:.15,label:'护栏',y0:height+.3,y1:height+1});
    }
  }
}
