// ---------- 路面块：与整条 buildRoad 同样的截面 / UV / 顶点色，UV 沿全段连续 ----------
// 开放地图：路宽 / 路面 / 路色逐样点取自己的（每条路不一样宽、不一样的面）；跨路的样点对不铺四边形
// Narrow forks use the same two triangles for asphalt and terrain clearance.
// Merged junctions already own their footprint, including both kerbs.
function cityForkPavement(i,emit){
  const g=game.track.junctionBySample?.get(i);
  if(!g||g.length<2)return;
  const S=game.track.samples;
  for(const k of g){
    const s=S[k],road=ROAM_ROADS[s.road];
    if(k<i||road.datum||s.roundabout||s.deck||road.structure||s.patch||s.boundary)return;
  }
  const byRoad=new Map();
  for(const k of g)if(!byRoad.has(S[k].road))byRoad.set(S[k].road,k);
  const list=[...byRoad.entries()];
  const edge=(s,other)=>{
    const side=Math.sign(s.r.x*(other.p.z-s.p.z)-s.r.z*(other.p.x-s.p.x))||1;
    const half=(s.w||game.track.width)*.5*side,x=s.p.x+s.r.x*half,z=s.p.z+s.r.z*half;
    return [x,cityRoadHeight(s,x,z)+(s.road%7)*.001,z];
  };
  for(let p=0;p<list.length;p++)for(let q=p+1;q<list.length;q++){
    const [ra,ia]=list[p],[rb,ib]=list[q],A=ROAM_ROADS[ra],B=ROAM_ROADS[rb];
    let best=null;
    for(const dA of [-1,1])for(const dB of [-1,1]){
      let n=0;
      for(let k=1;k<=12;k++){
        const ka=ia+dA*k,kb=ib+dB*k;
        if(ka<A._start||ka>A._end||kb<B._start||kb>B._end)break;
        const a=S[ka],b=S[kb];
        if(a.deck||b.deck||a.patch||b.patch||a.boundary||b.boundary)break;
        if(Math.hypot(a.p.x-b.p.x,a.p.z-b.p.z)>9||Math.abs(a.p.y-b.p.y)>.8)break;
        n=k;
      }
      if(n>=3&&(!best||n>best.n))best={n,dA,dB};
    }
    if(!best)continue;
    for(let k=0;k<best.n;k++){
      const a=ia+best.dA*k,b=ib+best.dB*k,c=a+best.dA,d=b+best.dB;
      let e0=edge(S[a],S[b]),e1=edge(S[b],S[a]),e2=edge(S[c],S[d]),e3=edge(S[d],S[c]);
      if((e2[0]-e0[0])*(e1[2]-e0[2])-(e2[2]-e0[2])*(e1[0]-e0[0])<0)[e1,e3]=[e3,e1];
      emit(ia,e0,e1,e2,e3);
    }
  }
}

function* buildRoadChunk(ctx){
  const st=game.stageDef,pos=[],uv=[],colors=[],idx=[],sp=[],suv=[],sidx=[],color=new T.Color();
  const city=game.track.cityMap;
  const nz=city&&game.track.nation==='nz',survey=nz?game.track.survey?.index:null;
  const mask=[],verge=[],paint=survey&&RallyRuntime.nzRoadPaint(survey);
  const section=(s,i,connect)=>{
    const W=s.w||game.track.width,surface=game.track.surface(i,0);color.set(st.road[surface]??st.road[st.baseSurf]??st.road.gravel);
    const ro=city?(ROAM_ROADS[s.road].datum?0:(s.road%7)*.001):game.track.roam?s.road*.003:0;
    const lanes=city?(s.lanes??ROAM_ROADS[s.road].lanes):1;
    const rd=nz&&ROAM_ROADS[s.road];
    // A two-way local street is not automatically a marked two-lane road.
    const ground=nz&&!rd.structure&&!s.deck&&!rd.passage;
    const exposed=ground||nz&&rd.structure===1;
    const observed=exposed&&survey?.surveyed(rd.id,s.p.x,s.p.z);
    // The Terrace's surveyed centre line predates the 2-to-1 taper.
    // Draw the opposing boundary on the right edge of the southbound strip.
    const terrace=nz&&rd.id===1160162790;
    const fallback=terrace?lanes>=1.8:nz&&!observed&&!rd.roundabout&&lanes>1.1&&(rd.rank<6||lanes>=3||!ground);
    // Rural chipseal usually meets a gravel verge. Keep concrete kerbs
    // on built-up streets and wherever a mapped footway follows the road.
    const rural=ground&&!rd.roundabout&&nzRuralTile(game.track,Math.floor(s.p.x/TILE),Math.floor(s.p.z/TILE));
    for(const side of [-1,1]){
      const x=s.p.x+s.r.x*W*.5*side,z=s.p.z+s.r.z*W*.5*side;
      const y=city?cityRoadHeight(s,x,z):s.p.y;
      pos.push(x,y+ro,z);
      // 筑波主环使用连续白边线，不画普通公路的车道虚线。
      const tc=city&&game.track.tsukubaRoad===s.road;
      uv.push(tc?(side<0?.08:.92):side<0?0:lanes,s.length/(city?9:5));
      colors.push(color.r,color.g,color.b);
      if(nz)mask.push(fallback?1:0,lanes);
      if(city){
        sp.push(x,y+ro,z);
        suv.push(0,s.length/4.5);
      }
      const width=city?cityOuterHalfWidth(s,side)-W*.5:1.1;
      const drop=city?cityShoulderDrop(width):.09;
      const sx=x+s.r.x*width*side,sz=z+s.r.z*width*side;
      if(nz){
        const edge=rural&&!survey?.paths(sx,sz).length?(rd.rank<=2?.55:1):0;
        verge.push(edge,edge);
      }
      sp.push(sx,(city?cityRoadHeight(s,sx,sz):s.p.y)+ro-drop,sz);
      suv.push(city||side>0?1:0,s.length/4.5);
    }
    if(connect){
      const k=pos.length/3-4;
      idx.push(k,k+2,k+1,k+1,k+2,k+3);
      if(terrace&&paint){
        paint.rightEdge(pos,k,.15);
      }else if(paint&&exposed){
        paint.face(pos,k,k+2,k+1,rd.id);
        paint.face(pos,k+1,k+2,k+3,rd.id);
      }
      if(city){
        const q=k*2,n=q+4;
        sidx.push(q,q+1,n,q+1,n+1,n,q+2,n+2,q+3,q+3,n+2,n+3);
      }else sidx.push(k,k+1,k+2,k+1,k+3,k+2);
    }
  };
  for(let i=ctx.a;i<=ctx.b;i++){
    const s=game.track.samples[i],a=i>ctx.a?game.track.samples[i-1]:null;
    const patch=s.boundary||(s.patch?.owner===i?s.patch:null);
    if(nz&&patch?.prepare)while(!patch.prepare(stream.deadline))yield;
    const connect=a&&!a.patch&&(!game.track.roam||nextInRoad(i-1)===i);
    const inner=connect&&a.between?.(s);
    if(inner)for(const mid of inner)section(mid,i-1,true);
    section(s,i,connect);
  }
  // Patches are emitted once, after the indexed strip vertices. Wheel
  // contact uses the exact same triangle arrays, including curved kerbs.
  if(city)for(let i=ctx.a;i<ctx.b;i++){
    const patch=game.track.samples[i].patch;
    if(patch?.owner!==i)continue;
    color.set(st.road.tarmac??st.road[st.baseSurf]??st.road.gravel);
    const {asphalt,shoulder,center}=patch;
    for(let k=0;k<asphalt.length;k+=3){
      idx.push(pos.length/3);
      pos.push(center.x+asphalt[k],center.y+asphalt[k+1],center.z+asphalt[k+2]);
      uv.push(clamp(.5+asphalt[k]/48,.08,.92),asphalt[k+2]/9);
      colors.push(color.r,color.g,color.b);
      if(nz)mask.push(0,1);
      if(paint&&k%9===6){
        const j=pos.length/3-1;
        paint.face(pos,j-2,j-1,j,patch.roadIds,true);
      }
    }
    suv.push(...patch.kerbUV);
    for(let k=0;k<shoulder.length;k+=3){
      sidx.push(sp.length/3);
      if(nz)verge.push(0);
      sp.push(center.x+shoulder[k],center.y+shoulder[k+1],center.z+shoulder[k+2]);
    }
    if(patch.island){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(patch.island,3));
      g.computeVertexNormals();
      g.addGroup(0,patch.rimCount,0);
      g.addGroup(patch.rimCount,patch.island.length/3-patch.rimCount,1);
      const m=new T.Mesh(g,[
        asset('mat:island-kerb',()=>new T.MeshStandardMaterial({color:0xb3b1a7,roughness:.96})),
        asset('mat:roundabout-island',()=>new T.MeshStandardMaterial({color:0x76914e,roughness:1}))
      ]);
      m.position.copy(center);m.receiveShadow=true;m.userData.roadDeck=1;
      ctx.geos.push(g);ctx.group.add(m);
    }
  }
  if(city&&game.track.junctionBySample){
    const emit=(ia,e0,e1,e2,e3)=>{
      color.set(st.road[game.track.surface(ia,0)]??st.road[st.baseSurf]??st.road.gravel);
      const base=pos.length/3;
      pos.push(...e0,...e1,...e2,...e3);
      uv.push(.5,0,.5,0,.5,0,.5,0);
      if(nz)mask.push(0,1,0,1,0,1,0,1);
      colors.push(color.r,color.g,color.b,color.r,color.g,color.b,color.r,color.g,color.b,color.r,color.g,color.b);
      idx.push(base,base+2,base+1,base+1,base+2,base+3);
    };
    for(let i=ctx.a;i<=ctx.b;i++)cityForkPavement(i,emit);
  }
  // National coordinates lose centimetres in Float32. Translate before
  // conversion so a narrow shoulder or a short junction ear keeps its area.
  const origin=city?game.track.samples[ctx.a].p:null;
  if(origin)for(const vertices of [pos,sp])for(let i=0;i<vertices.length;i+=3){
    vertices[i]-=origin.x;
    vertices[i+1]-=origin.y;
    vertices[i+2]-=origin.z;
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();
  if(nz)geo.setAttribute('laneMark',new T.Float32BufferAttribute(mask,2));
  if(paint?.pos.length){
    const v=paint.pos,g=new T.BufferGeometry();
    for(let i=0;i<v.length;i+=3){
      v[i]-=origin.x;v[i+1]-=origin.y;v[i+2]-=origin.z;
    }
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));
    g.setAttribute('color',new T.Float32BufferAttribute(paint.color,3));
    g.computeVertexNormals();
    const m=new T.Mesh(g,asset('mat:nz-paint',()=>new T.MeshLambertMaterial({
      vertexColors:true,emissive:0x25251e,side:T.DoubleSide,
      polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,depthWrite:false
    })));
    m.name='NZ road paint';m.userData.junctionFaces=paint.junctionFaces;
    m.position.copy(origin);m.userData.roadDeck=1;m.receiveShadow=true;
    m.renderOrder=1;ctx.geos.push(g);ctx.group.add(m);
  }
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sp,3));sg.setAttribute('uv',new T.Float32BufferAttribute(suv,2));sg.setIndex(sidx);sg.computeVertexNormals();
  if(nz)sg.setAttribute('nzVerge',new T.Float32BufferAttribute(verge,1));
  // 闭环路（首都高环路）的收口：_end→_start 跨样点不相邻，含 _end 的块把 _start 截面复制进来补一条缝
  if(game.track.roam&&!game.track.cityMap)for(const rd of ROAM_ROADS){
    if(!rd.loop||rd._end<ctx.a||rd._end>ctx.b)continue;
    const s0=game.track.samples[rd._start],sE=game.track.samples[rd._end],W0=s0.w,k=(rd._end-ctx.a)*2,base=pos.length/3,ro=rd._ri*.003;
    const surface=game.track.surface(rd._end,0);color.set(st.road[surface]??st.road[st.baseSurf]??st.road.gravel);
    for(const side of[-1,1]){
      pos.push(s0.p.x+s0.r.x*W0*.5*side,s0.p.y+ro,s0.p.z+s0.r.z*W0*.5*side);uv.push(side<0?0:1,sE.length/5);colors.push(color.r,color.g,color.b);
      sp.push(s0.p.x+s0.r.x*(W0*.5+1.1)*side,s0.p.y+ro-.09,s0.p.z+s0.r.z*(W0*.5+1.1)*side);suv.push(side<0?0:1,sE.length/4.5);
    }
    idx.push(k,base,k+1,k+1,base,base+1);
    sidx.push(k,base,k+1,k+1,base,base+1);
  }
  const road=new T.Mesh(geo,asset('roadMat:'+st.id,()=>roadMaterial(st)));
  const shoulder=new T.Mesh(sg,asset('shMat:'+st.id,()=>city?streetShoulder(nz):new T.MeshStandardMaterial(st.circuit?{map:curbTexture(),roughness:.75,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}:{color:st.roadTex==='tarmac'?0x53564f:0x625c48,roughness:1,side:T.DoubleSide})));
  if(origin){road.position.copy(origin);shoulder.position.copy(origin)}
  road.userData.roadDeck=1;shoulder.userData.roadDeck=1;
  road.receiveShadow=shoulder.receiveShadow=true;ctx.geos.push(geo,sg);ctx.group.add(road,shoulder);
}
// ---------- 桥：带 deck 标记的样点路段是桥面（路面 / 路肩网格仍由 buildRoadChunk 铺），这里补桥体 ----------
// 桥面板：两侧立面 + 底面（厚 DECK_THICK，混凝土），两端端面埋在桥台里；
// 桥面护栏：钢轨 + 立柱，贴着路肩外缘；桥墩：每 DECK_PIER 个样点一根（桥台附近不放），从地面立到板底，下方是下层路面的位置不放。
// 护栏 / 桥墩的障碍物带高度范围（y0 / y1），resolveVehicleContacts 按车所在高度判断
const DECK_THICK=1.3,DECK_PIER=12;
function roamMergeOpening(k,x,y,z){
  if(game.track.cityMap)return cityMergeOpening(k,x,y,z);
  const S=game.track.samples,road=S[k].road;
  for(const junction of game.track.roamJunctions){
    const {a,b,rd,other}=junction;
    if(rd._ri!==road&&other._ri!==road)continue;
    const forward=rd._ri===road,here=forward?a:b,there=forward?b:a;
    if(Math.abs(k-here)>16)continue;
    const link=forward?other:rd,radius=link.w*.5+.9;
    for(let j=Math.max(link._start,there-16);j<=Math.min(link._end,there+16);j++){
      const p=S[j].p;
      if(Math.abs(p.y-y)<.9&&(p.x-x)**2+(p.z-z)**2<radius*radius)return true;
    }
  }
  return false;
}
// 保留桥墩垂直范围内的行车空间。对路段投影可检出位于两个采样点之间的桥墩。
function pierBlocksRoad(s, k, radius, base, top){
  const samples=game.track.samples;
  const nearby=samplesNear(s.p.x,s.p.z,radius+64,deckTmp);
  for(const i of nearby){
    if(samples[i].road===s.road&&Math.abs(i-k)<LONG_SELF)continue;
    const j=game.track.roam?nextInRoad(i):i+1;
    if(j<0||j>game.track.count)continue;
    const a=samples[i],b=samples[j],dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
    const t=clamp(((s.p.x-a.p.x)*dx+(s.p.z-a.p.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const roadY=lerp(a.p.y,b.p.y,t);
    if(roadY>top+.25||roadY+4.5<base)continue;
    const clearance=radius+.5+Math.max(a.w||game.track.width,b.w||game.track.width)*.5;
    if(Math.hypot(a.p.x+t*dx-s.p.x,a.p.z+t*dz-s.p.z)<=clearance)return true;
  }
  return false;
}
// 低桥仍需要挡车护栏和侧板。只使用明确标记的桥及水域交叠段，
// 不把普通路堤或临水街道当成高架。
function waterBridge(road,track){
  if(road.structure!==1||!track.land)return false;
  if(road.overWater!=null)return road.overWater;
  const P=track.positions;
  for(let i=road._start;i<road._end;i++){
    const k=4*i;
    if(cityWaterAt(track.land,(P[k]+P[k+4])*.5,(P[k+2]+P[k+6])*.5))return road.overWater=true;
  }
  return road.overWater=false;
}
// Test the whole rail including its collision radius. Opposing decks
// need not share a junction, and a chord can cut across its own bend.
function deckRailHitsLane(track,a,b,near){
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;
  const c=len?dx/len:1,s=len?-dz/len:0;
  const reach=track.spatial.maxSpan+track.width*.5+len*.5+1;
  for(const i of citySamplesNear(x,z,reach,near,track)){
    const u=track.samples[i],v=track.samples[i+1];
    if(!v||u.road!==v.road)continue;
    if(Math.min(u.p.y,v.p.y)>Math.max(a.y,b.y)+1.1||
       Math.max(u.p.y,v.p.y)<Math.min(a.y,b.y)-1.1)continue;
    if(cityStripHitsBox(u,v,x,z,c,s,len*.5+.2,.2,true))return true;
  }
  return false;
}

let deckTmp=[];
function* buildDeckChunk(ctx){
  const S=game.track.samples;
  const hasDeck=i=>S[i].deck||game.track.cityMap&&waterBridge(ROAM_ROADS[S[i].road],game.track);
  const concrete=asset('mat:deck',()=>new T.MeshStandardMaterial({color:0xa6a29a,roughness:.95,flatShading:true,side:T.DoubleSide})),pierMat=asset('mat:pier',()=>new T.MeshStandardMaterial({color:0xa9a59d,roughness:.9}));
  for(let i=ctx.a;i<ctx.b;){
    if((i&7)===0&&performance.now()>stream.deadline)yield;
    const nxt=game.track.roam?nextInRoad(i):i+1; // 跨路样点对不连桥面
    if(!hasDeck(i)||nxt<0||nxt>ctx.b||!hasDeck(nxt)||nxt!==i+1){i++;continue}
    let j=i;while(j+1<ctx.b&&hasDeck(j+1)&&(game.track.roam?nextInRoad(j+1)===j+2:true))j++;
    const a=i,b=j+1;i=b;
    const low=game.track.cityMap&&(!S[a].deck||!S[b].deck);
    const thickness=low?.52:DECK_THICK;
    const W=(S[a].w||game.track.width)*.5,W2=game.track.cityMap?cityOuterHalfWidth(S[a]):W+1.1,span=2*W2-.8;
    // 封闭桥板放在铺装之下。上表面需要参与阴影深度绘制，才能遮住下层道路。
    const {x:x0,z:z0}=S[a].p;
    const pos=[],idx=[];
    const section=s=>{
      for(const side of [-1,1]){
        const half=game.track.cityMap?cityOuterHalfWidth(s,side):(s.w||game.track.width)*.5+1.1;
        const x=s.p.x-x0+s.r.x*half*side,z=s.p.z-z0+s.r.z*half*side;
        // 顶面离铺装至少 6cm（城市）/9cm（郊野）：旧缝隙 1.2cm/3cm 小于阴影像素，顶面参与阴影深度
        // 绘制后会把路面啃出波纹；几何缝隙拉大后即使法线偏移不够也不会贴脸打架。
        pos.push(x,s.p.y-(game.track.cityMap?CITY_SHOULDER_DROP+.06:.18),z,x,s.p.y-thickness,z);
      }
    };
    const spanFaces=(q,n)=>{
      idx.push(q,q+1,n,q+1,n+1,n,q+2,n+2,q+3,q+3,n+2,n+3);
      idx.push(q,n,q+2,q+2,n,n+2,q+1,q+3,n+1,q+3,n+3,n+1);
    };
    for(let k=a;k<=b;k++)section(S[k]);
    for(let k=a;k<b;k++){
      const q=(k-a)*4;
      spanFaces(q,q+4);
    }
    const previous=game.track.roam&&a>0&&nextInRoad(a-1)!==a?-1:a-1;
    if(previous<0||!hasDeck(previous))idx.push(0,2,3,0,3,1);
    const next=game.track.roam?nextInRoad(b):b+1,end=(b-a)*4;
    if(next>=0&&next<b&&hasDeck(next)){
      const first=pos.length/3;
      section(S[next]);
      spanFaces(end,first);
    }else if(next<0||next>game.track.count||!hasDeck(next)){
      idx.push(end,end+3,end+2,end,end+1,end+3);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingBox();
    const slab=new T.Mesh(g,concrete);
    slab.position.set(x0,0,z0);
    (ctx.cameraStructures??=[]).push(slab);
    slab.userData.roadDeck=1;
    slab.castShadow=slab.receiveShadow=true;
    ctx.geos.push(g);
    ctx.group.add(slab);
    // 北京环路的桥面和地面使用同一套护栏，以免桥头重复或断开。
    if(!game.track.cityMap||!ROAM_ROADS[S[a].road].ring){
      // 桥面护栏：立柱每 2 个样点一根（末端必有一根），立柱之间铺钢轨
      const posts=[];
      for(let k=a;k<b;k+=low?1:2)posts.push(k);
      posts.push(b);
      const cap=posts.length*2,rail=chunkInst(ctx,'geo:railS',()=>mergeGeo([[new T.BoxGeometry(.05,.3,1),0xb9c0c6,xform()]]),'mat:railS',()=>propMat(.55,.4),cap),
            post=chunkInst(ctx,'geo:rpostS',()=>mergeGeo([[new T.BoxGeometry(.11,.74,.11),0x555b61,xform(0,.37,0)]]),'mat:rpostS',()=>propMat(.5,.6),cap);
      rail.position.copy(slab.position);post.position.copy(slab.position);
      let rc=0,pc=0;
      for(const sd of[-1,1]){
        let prev=null;
        for(const k of posts){
          const s=S[k],x=s.p.x+s.r.x*((s.w||game.track.width)*.5+.5)*sd,z=s.p.z+s.r.z*((s.w||game.track.width)*.5+.5)*sd,y=s.p.y-(game.track.cityMap?CITY_SHOULDER_DROP:.09);
          if(s.section?.inner===sd&&s.section.shoulder<.75||game.track.roam&&roamMergeOpening(k,x,y,z)){prev=null;continue}
          if(game.track.parkingDeck?.height(x,z,y)>=y-.3){prev=null;continue}
          const current={x,y,z},check=game.track.nation==='nz'||game.track.cityId==='wellington';
          if(check&&deckRailHitsLane(game.track,current,current,deckTmp)){prev=null;continue}
          setInst(post,pc++,x-x0,y,z-z0,Math.atan2(s.t.x,s.t.z));
          if(prev&&(!check||!deckRailHitsLane(game.track,prev,current,deckTmp))){
            const len=Math.hypot(x-prev.x,z-prev.z),spans=Math.ceil(len/.26),lo=Math.min(y,prev.y),hi=Math.max(y,prev.y);
            for(let q=0;q<spans;q++){const t=q/spans;ctx.obs.push({x:lerp(prev.x,x,t),z:lerp(prev.z,z,t),r:.15,label:'护栏',y0:lo+.3,y1:hi+1,tag:ctx.k})}
            _v.set(x-prev.x,y-prev.y,z-prev.z).normalize();_q.setFromUnitVectors(_Z,_v);
            _v.set((prev.x+x)/2-x0,(prev.y+y)/2+.62,(prev.z+z)/2-z0);_s.set(1,1,len+.06);_m.compose(_v,_q,_s);rail.setMatrixAt(rc++,_m);
          }
          prev=current;
        }
      }
      rail.count=rc;post.count=pc;
    }
    // 电铁高架用双柱，其余桥墩用横墙。桥墩脚与下层道路保持净空。
    const box=asset('geo:pierBox',()=>new T.BoxGeometry(1,1,1));
    for(let k=a+DECK_PIER/2;k<b-DECK_PIER/2;k+=DECK_PIER){
      if(stream.modelPiers?.has(k))continue;
      const s=S[k],w2=game.track.cityMap?cityOuterHalfWidth(s):(s.w||game.track.width)*.5+1.1,top=s.p.y-thickness,gy=groundHeight(s.p.x,s.p.z);
      if(top-gy<2.2||game.track.parkingDeck?.height(s.p.x,s.p.z,s.p.y)>=s.p.y-.3)continue;
      const isRail=game.track.roam&&ROAM_ROADS[s.road]?.scn?.rail;
      const pierRadius=isRail?Math.hypot(.75,.55):1;
      const feet=(isRail?[-.55,.55]:[0,.27,-.27,.54,-.54,.8,-.8])
        .map(f=>[s.p.x+s.r.x*w2*f,s.p.z+s.r.z*w2*f]);
      const base=gy-.8,ang=Math.atan2(s.t.x,s.t.z);
      const footprint=isRail ? .55*w2+pierRadius:Math.hypot(span*.5,.8);
      if(pierBlocksRoad(s,k,footprint,base,top+.2))continue;
      if(isRail){
        for(const [x,z] of feet){
          const col=new T.Mesh(box,pierMat);
          col.castShadow=col.receiveShadow=true;
          col.scale.set(1.5,top+.2-base,1.1);col.position.set(x,(top+.2+base)/2,z);col.rotation.y=ang;
          ctx.group.add(col);
        }
      }else{
        const mesh=new T.Mesh(box,pierMat);
        mesh.castShadow=mesh.receiveShadow=true;
        mesh.scale.set(span,top+.2-base,1.6);mesh.position.set(s.p.x,(top+.2+base)/2,s.p.z);mesh.rotation.y=ang;
        ctx.group.add(mesh);
      }
      // k = 桥墩所在的桥面样点：车在这段桥面上时不碰（见 resolveVehicleContacts）
      for(const [x,z] of feet)ctx.obs.push({x,z,r:pierRadius,label:'桥墩',y0:base,y1:top+.2,tag:ctx.k,k});
    }
  }
}
