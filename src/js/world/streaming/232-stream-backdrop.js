// 湖：沿路按里程挑地势平缓处（每 9 km 一个）
function placeLakes(st,rng){
  stream.lakes=[];const L0=st.lake;if(!L0)return;
  const S=game.track.samples,n=game.track.finish,count=Math.max(1,Math.round(st.km/9)),W=game.track.width*.5+11,rim=[];
  for(let a=0;a<16;a++){const t=a/16*Math.PI*2;rim.push([Math.cos(t)*L0.rx,Math.sin(t)*L0.rz])}
  rim.push([0,0]);
  for(let li=0;li<count;li++){
    const f=clamp((li+.5)/count+(rng()-.5)*.16,.08,.9),base=Math.round(f*n),cands=[];
    for(let di=-30;di<=30;di+=10)for(const sd of[-1,1])for(let off=0;off<=70;off+=14){
      const s=S[clamp(base+di,0,n)],cx=s.p.x+s.r.x*(W+L0.rx+10+off)*sd,cz=s.p.z+s.r.z*(W+L0.rx+10+off)*sd;let ok=true,hMin=1e9,hMax=-1e9;
      for(const[ex,ez]of rim){const x=cx+ex,z=cz+ez;if(nearestRaw(x,z,1).distance<W){ok=false;break}const h=baseHeight(x,z);if(h<hMin)hMin=h;if(h>hMax)hMax=h}
      if(ok&&hMax-hMin<14)cands.push({x:cx,z:cz,slope:hMax-hMin});
    }
    if(!cands.length)continue;
    // 优先地势平缓的候选（水面与岸线自然衔接），再在其中随机抽取
    cands.sort((a,b)=>a.slope-b.slope);
    const top=cands.slice(0,Math.max(3,Math.round(cands.length*.25))),c=top[Math.floor(rng()*top.length)];
    stream.lakes.push({...L0,x:c.x,z:c.z,y:baseHeight(c.x,c.z)-.35});
  }
}
// ---------- 远景：远山为世界锚定的哈希格（绕车 470-1480 m 环带）；地平线外一圈雾色地面遮住可见半径的边 ----------
const CITY_BACKDROP_TILES=70;
function buildStreamBackdrop(){
  const S=stream,st=game.stageDef,M=st.mtn;
  if(game.track.cityMap){
    const size=CITY_BACKDROP_TILES*TILE;
    let geo;
    if(game.track.nation==='nz'){
      buildNzSummitTower(S);
      const grid=S.terrainGrid=RallyRuntime.nzBackdropGrid(TILE,settings.quality==='low');
      geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(grid.positions,3));
      geo.setIndex(new T.BufferAttribute(grid.indices.slice(),1));
    }else{
      geo=new T.PlaneGeometry(size,size,CITY_BACKDROP_TILES,CITY_BACKDROP_TILES);
      geo.rotateX(-Math.PI/2);
    }
    const flat=new T.MeshStandardMaterial({color:0x858e79,roughness:1});
    if(window.IMAGERY&&window.IMAGERY.ok){window.IMAGERY.backdropInit();const fm=window.IMAGERY.farMat();if(fm){flat.dispose();S.farMat=fm}else S.farMat=flat}
    else S.farMat=flat;
    const horizon=S.terrainGrid&&window.IMAGERY?.ok&&window.IMAGERY.horizonMat?.();
    if(horizon){
      const mid=S.terrainGrid.middle;
      geo.addGroup(0,mid,0);geo.addGroup(mid,geo.index.count-mid,1);
    }
    S.far=new T.Mesh(geo,horizon?[S.farMat,horizon]:S.farMat);
    if(S.terrainGrid){
      const mat=S.farMat.clone();
      mat.side=T.DoubleSide;
      S.margin=new T.Mesh(new T.BufferGeometry(),mat);
      S.margin.frustumCulled=false;
      S.root.add(S.margin);
    }
    S.farBaseIndex=geo.index.array.slice();
    geo.index.setUsage(T.DynamicDrawUsage);
    const start=game.track.samples[game.track.startIndex].p;
    refreshCityBackdrop(S,start.x,start.z);
  }else if(!st.streamCircuit){
    S.mtn=new T.InstancedMesh(asset('geo:mtn:'+st.id,()=>mountainGeometry(M.snow,M.rock,M.snowC)),asset('mat:mtn',()=>new T.MeshStandardMaterial({vertexColors:true,roughness:1})),MTN_CAP);
    S.mtn.frustumCulled=false;S.root.add(S.mtn);S.mtnSalt=(stageSeed^Math.imul(game.stageIndex+1,32634887))>>>0;
    const fg=new T.CircleGeometry(2400,48);fg.rotateX(-Math.PI/2);
    S.far=new T.Mesh(fg,new T.MeshBasicMaterial({color:st.fog[0],fog:false}));
  }
  if(S.far){S.geos.push(S.far.geometry);S.root.add(S.far)}
  const scn=st.scn,r=S.rng,count=cloudCount();
  if(count)S.clouds.push(cloudLayer(S.root,asset('geo:cloud',cloudGeometry),count,r));
  if(scn.birds){
    const fl=Math.max(1,qScale(scn.birds)),size=scn.birdSize||1.6,g=asset('geo:bird',()=>{const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute([0,0,.22,0,0,-.2,-.62,.22,.02, 0,0,-.2,0,0,.22,.62,.22,.02],3));return b}),im=new T.InstancedMesh(g,asset('mat:bird',()=>new T.MeshBasicMaterial({color:0x1a1d22,side:T.DoubleSide})),fl*12),flocks=[];
    im.frustumCulled=false;S.root.add(im);
    for(let k=0;k<fl;k++)flocks.push({cx:0,cy:0,cz:0,stale:true,sp:(r()<.5?1:-1)*(.22+r()*.14),birds:Array.from({length:6+Math.floor(r()*6)},()=>({a:r()*6.28,r:13+(r()-.5)*5,h:(r()-.5)*5,s:size*(.75+r()*.5),f:r()*6.28,fs:6+r()*3}))});
    S.birds={im:im,flocks:flocks};
  }
}
function updateMountains(S,cx,cz,cy){
  if(Math.hypot(cx-S.mtnAx,cz-S.mtnAz)<70)return;
  S.mtnAx=cx;S.mtnAz=cz;S.mtn.position.set(cx,0,cz);
  const M=game.stageDef.mtn,cell=MTN_CELL,im=S.mtn,salt=S.mtnSalt;let k=0;
  for(let ix=Math.floor((cx-1560)/cell);ix<=Math.floor((cx+1560)/cell);ix++)for(let iz=Math.floor((cz-1560)/cell);iz<=Math.floor((cz+1560)/cell);iz++){
    if(Math.hypot((ix+.5)*cell-cx,(iz+.5)*cell-cz)<470||vhash(ix,iz,salt)>.55)continue;
    const x=(ix+.2+.6*vhash(ix,iz,salt+1))*cell,z=(iz+.2+.6*vhash(ix,iz,salt+2))*cell;
    if(Math.hypot(x-cx,z-cz)<440)continue;
    const h=M.hMin+vhash(ix,iz,salt+3)*M.hVar,w=55+vhash(ix,iz,salt+4)*55;
    _q.setFromAxisAngle(_up,vhash(ix,iz,salt+5)*6.28);_v.set(x-cx,Math.min(cy,baseHeight(x,z))-60,z-cz);_s.set(w,h*1.5,w);_m.compose(_v,_q,_s);
    if(k<MTN_CAP)im.setMatrixAt(k++,_m);
  }
  im.count=k;im.instanceMatrix.needsUpdate=true;
}
// 鸟群锚在车前方 150-450 m 的路侧，离车太远就换地方
function anchorFlock(f,cx,cz,ci){
  const i=clamp(ci+50+Math.floor(stream.rng()*130),0,game.track.count-1),s=game.track.samples[i],off=(stream.rng()<.5?1:-1)*(14+stream.rng()*36);
  f.cx=s.p.x+s.r.x*off;f.cz=s.p.z+s.r.z*off;f.cy=Math.max(groundHeight(f.cx,f.cz),s.p.y)+22+stream.rng()*18;f.stale=false;
}
function updateStreamProps(dt,t,cx,cz){
  if(game.track.cityMap)refreshCityBackdrop(stream,cx,cz);
  if(stream.terrainGrid){updateNzRange(stream,dt);updateWellingtonWind(stream,t,cx,cz)}
  const S=stream,ci=Math.max(0,game.car.trackIndex|0);
  for(const c of S.chunks.values()){const a=c.ctx.anim.spectators;if(!a)continue;bobPeople(a.P,a.items,p=>{const d2=(p.x-cx)**2+(p.z-cz)**2;return d2<6400?Math.abs(Math.sin(t*7.5+p.ph))*.16*(1-d2/6400):0})}
  for(const layer of S.clouds)moveClouds(layer,dt,cx,cz);
  if(S.birds){
    const{im,flocks}=S.birds;im.position.set(cx,0,cz);let k=0;
    for(const f of flocks){
      if(f.stale||(f.cx-cx)**2+(f.cz-cz)**2>270400)anchorFlock(f,cx,cz,ci);
      for(const b of f.birds){const a=b.a+t*f.sp,x=f.cx+Math.cos(a)*b.r,z=f.cz+Math.sin(a)*b.r,y=f.cy+b.h+Math.sin(t*.7+b.f)*1.2,fl=.25+Math.abs(Math.sin(t*b.fs+b.f))*.95;_e.set(0,Math.atan2(-Math.sin(a)*f.sp,Math.cos(a)*f.sp),0);_q.setFromEuler(_e);_v.set(x-cx,y,z-cz);_s.set(b.s,b.s*fl,b.s);_m.compose(_v,_q,_s);im.setMatrixAt(k++,_m)}
    }
    im.instanceMatrix.needsUpdate=true;
  }
  if(S.mtn){
    S.far.position.set(cx,game.car.position.y-40,cz);
    updateMountains(S,cx,cz,game.car.position.y);
  }
}
// 环境贴图只烘焙天空（场景是流式的，不能整场烘）
function envFromSky(){
  if(envRT)envRT.dispose();
  const tmp=new T.Scene();
  if(skyMesh)tmp.add(new T.Mesh(skyMesh.geometry,skyMesh.material));

  const pmrem=new T.PMREMGenerator(game.renderer);envRT=pmrem.fromScene(tmp,.06,.1,700);game.scene.environment=envRT.texture;pmrem.dispose();
}

function nzSceneRange(cx,cz){
  let buildings=0,metres=0,open=0;
  const {blocks,positions,roadOf}=game.track;
  for(let i=-5;i<5;i++)for(let j=-5;j<5;j++)
    buildings+=blocks?.get(tileKey(cx/TILE+i,cz/TILE+j))?.length||0;
  for(const i of citySamplesNear(cx,cz,800,[])){
    const k=i*4;
    if(i&&roadOf[i-1]===roadOf[i]&&(positions[k]-cx)**2+(positions[k+2]-cz)**2<640000)
      metres+=positions[k+3]-positions[k-1];
  }
  const h=cityApi.terrain(cx,cz);
  for(let a=0;a<8;a++){
    const dx=Math.cos(a*Math.PI/4),dz=Math.sin(a*Math.PI/4);
    if(cityApi.terrain(cx+900*dx,cz+900*dz)<h+160&&cityApi.terrain(cx+2000*dx,cz+2000*dz)<h+350)open++;
  }
  return RallyRuntime.nzViewRange(buildings,metres,open,settings.quality);
}
function updateNzRange(S,dt){
  S.range=lerp(S.range,S.rangeTarget*(game.reduceDistance?.8:1),1-Math.exp(-dt*.65));
  const far=Math.ceil((S.range+750)/250)*250;
  if(game.camera.far!==far){game.camera.far=far;game.camera.updateProjectionMatrix()}
  const ring=S.terrainGrid.rings.find(r=>r.radius>=far+500);
  S.far.geometry.setDrawRange(0,ring?.count||S.farBaseIndex.length);
}

function refreshCityBackdrop(S,x,z){
  const mesh=S.far;
  const distance=Math.hypot(mesh.position.x-x,mesh.position.z-z);
  const reset=!S.farReady||distance>2000;
  if(reset)S.pendingFar=null;
  if(!reset&&!S.pendingFar&&!S.refreshFar&&distance<460)return;
  S.refreshFar=false;
  const geometry=mesh.geometry,positions=geometry.attributes.position;
  const imagery=window.IMAGERY?.ok&&window.IMAGERY.farReady();
  let prepared;
  if(S.terrainGrid&&!reset){
    // Keep the old mesh, origin and imagery in sync while sampling the next
    // window. No partially filled buffers are visible to the renderer.
    if(imagery&&S.pendingFar&&!S.pendingFar.uv)S.pendingFar=null;
    const next=S.pendingFar??={x:Math.round(x/TILE)*TILE,z:Math.round(z/TILE)*TILE,i:0,
      height:S.farHeights??=new Float32Array(positions.count),
      uv:imagery?(S.farUV??=new Float32Array(positions.count*2)):null};
    const end=performance.now()+1.35;
    while(next.i<positions.count){
      const k=next.i++,wx=positions.getX(k)+next.x,wz=positions.getZ(k)+next.z;
      next.height[k]=cityApi.terrain(wx,wz);
      if(next.uv)next.uv.set(imageryMerc(wx,wz),2*k);
      if(!(next.i%128)&&performance.now()>=end)return;
    }
    prepared=next;
    x=next.x;z=next.z;S.pendingFar=null;
  }
  S.farReady=true;
  mesh.position.set(Math.round(x/TILE)*TILE,0,Math.round(z/TILE)*TILE);
  if(S.terrainGrid){
    S.rangeTarget=nzSceneRange(mesh.position.x,mesh.position.z);
    if(reset)S.range=S.rangeTarget;
    updateNzRange(S,0);
  }
  let uv=null;
  if(imagery){ // 世界对齐 uv=(wx,wy)：远景照片随挪窗平移采样（063）
    if(!geometry.attributes.uv)geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(positions.count*2),2));
    uv=geometry.attributes.uv.array;
  }
  if(prepared){
    if(uv)uv.set(prepared.uv);
    for(let k=0;k<positions.count;k++)positions.setY(k,prepared.height[k]);
  }else for(let i=0;i<positions.count;i++){
    const px=positions.getX(i),pz=positions.getZ(i),d=Math.hypot(px,pz);
    const drop=S.terrainGrid?0:lerp(26,7,smooth((d-680)/1600));
    positions.setY(i,cityApi.terrain(px+mesh.position.x,pz+mesh.position.z)-drop);
    if(imagery){const [wx,wy]=imageryMerc(px+mesh.position.x,pz+mesh.position.z);uv[i*2]=wx;uv[i*2+1]=wy}
  }
  positions.needsUpdate=true;
  if(imagery)geometry.attributes.uv.needsUpdate=true;
  geometry.index.array.set(S.farBaseIndex);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  if(imagery)window.IMAGERY.backdropSlide(mesh.position.x,mesh.position.z);
  refreshCitySkyline(S);
  S.farCoverageDirty=true;
  syncCityBackdropCoverage(S);
}

// The coarse surface is only a fallback for tiles whose terrain mesh is not
// resident. With tile-aligned cells, no coarse triangle crosses that boundary.
function syncCityBackdropCoverage(S){
  if(!S.farCoverageDirty||!S.farBaseIndex)return;
  S.farCoverageDirty=false;
  syncCitySkyline(S);
  const mesh=S.far,index=mesh.geometry.index,indices=index.array;
  if(S.terrainGrid){
    const {cells,div,centralCount}=S.terrainGrid;
    indices.set(S.farBaseIndex.subarray(0,centralCount));
    const cx=mesh.position.x/TILE,cz=mesh.position.z/TILE;
    for(const t of S.tiles.values()){
      if(!(t.h||t.partial?.h)||Math.abs(t.iz-cz)>8)continue;
      const start=cells.get((t.ix-cx)*100+t.iz-cz);
      if(start!==undefined)indices.fill(indices[start],start,start+div*div*6);
    }
    index.needsUpdate=true;
    fitNzBackdropEdges(S,cx,cz);
    return;
  }
  indices.set(S.farBaseIndex);
  const div=CITY_BACKDROP_TILES,x0=mesh.position.x/TILE-div/2,z0=mesh.position.z/TILE-div/2;
  for(const tile of S.tiles.values()){
    if(!tile.h&&!tile.partial?.h)continue;
    const col=tile.ix-x0,row=tile.iz-z0;
    if(col<0||col>=div||row<0||row>=div)continue;
    const start=(row*div+col)*6;
    indices.fill(indices[start],start,start+6);
  }
  index.needsUpdate=true;
}

// Join the actual road-cut edge to the current neighbour. This also covers
// the interval between the first near tile and its still-queued neighbours.
function fitNzBackdropEdges(S,cx,cz){
  const grid=S.terrainGrid,far=S.far,mesh=S.margin;
  const field=far.geometry.attributes.position;
  const pos=[],uv=[],indices=[],photo=!!mesh.material.map;
  const edgeIndex=(d,dx,dz,i)=>dx?i*(d+1)+(dx<0?0:d):(dz<0?0:d*(d+1))+i;
  for(const entry of S.tiles.values()){
    const t=entry.partial??entry;
    if(!t.h||Math.abs(t.ix-cx)>8||Math.abs(t.iz-cz)>8)continue;
    for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){
      const neighbour=S.tiles.get(tileKey(t.ix+dx,t.iz+dz));
      const other=neighbour?.partial??neighbour;
      if(other?.h&&other.div>=t.div)continue;
      const x=(t.ix-cx+(dx>0?1:0))*TILE,z=(t.iz-cz+(dz>0?1:0))*TILE;
      const div=other?.h?other.div:grid.div;
      const heights=[];
      for(let i=0;i<=div;i++){
        const off=i*TILE/div;
        if(other?.h)heights.push(other.h[edgeIndex(div,-dx,-dz,i)]);
        else{
          const id=grid.ids.get((x+(dx?0:off))*100000+z+(dz?0:off));
          if(id===undefined)break;
          heights.push(field.getY(id));
        }
      }
      if(heights.length!==div+1)continue;
      const start=pos.length/3;
      for(let i=0;i<=t.div;i++){
        const off=i*TILE/t.div,px=x+(dx?0:off),pz=z+(dz?0:off);
        const a=i*div/t.div,j=Math.min(div-1,Math.floor(a));
        const y=t.h[edgeIndex(t.div,dx,dz,i)],h=lerp(heights[j],heights[j+1],a-j);
        pos.push(px,y,pz,px,h,pz);
        if(photo){
          const [u,v]=imageryMerc(px+far.position.x,pz+far.position.z);
          uv.push(u,v,u,v);
        }
        if(i){const k=start+2*i;indices.push(k-2,k-1,k,k-1,k+1,k)}
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(photo)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  mesh.geometry.dispose();mesh.geometry=geo;mesh.position.copy(far.position);
}

// 远景沿用真实建筑索引。每隔一段距离选取高楼，瓦片交接只更新实例可见性。
function refreshCitySkyline(S){
  if(!game.track.blocks||!S.far)return;
  const limit=settings.quality==='low'?700:2100;
  if(!S.skyline){
    const geo=new T.BoxGeometry(),mat=new T.MeshLambertMaterial({color:0x8996a3,flatShading:true});
    const im=new T.InstancedMesh(geo,mat,limit);
    im.frustumCulled=false;im.count=0;S.skyline=im;S.root.add(im);S.geos.push(geo);
  }
  const im=S.skyline,cx=S.far.position.x/TILE,cz=S.far.position.z/TILE;
  const radius=settings.quality==='low'?10:17,items=[];
  for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
    const distance=Math.hypot(i+.5,j+.5);
    if(distance>radius)continue;
    const key=tileKey(cx+i,cz+j),rows=game.track.blocks.get(key);
    if(!rows)continue;
    const threshold=17+distance*1.7;
    for(const b of rows){
      if(b[4]<threshold||b[2]<4||b[3]<4||cityBuildingReplaced(b[0],b[1],b[2],b[3]))continue;
      items.push({key,b,score:b[4]/(distance+2)});
    }
  }
  items.sort((a,b)=>b.score-a.score);
  S.towers=items.slice(0,im.instanceMatrix.count);
  for(const item of S.towers)item.ground=cityApi.terrain(item.b[0],item.b[1]);
}
function syncCitySkyline(S){
  const im=S.skyline;if(!im)return;
  let n=0;
  im.position.copy(S.far.position);
  for(const {key,b,ground} of S.towers){
    if(S.tiles.get(key)?.h)continue;
    const [x,z,w,d,h,angle]=b;
    setInst(im,n++,x-im.position.x,ground+(h-28)*.5,z-im.position.z,angle,w,h+28,d);
  }
  im.count=n;im.instanceMatrix.needsUpdate=true;
}

// Keep the mast visible beyond the trail tile radius, including from cars and aircraft.
function buildNzSummitTower(S){
  const {x,z,geometry:{pos,color,index}}=RallyRuntime.makaraSummitTower();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const tower=new T.Mesh(geo,asset('nz:summitSteel',()=>new T.MeshLambertMaterial({
    vertexColors:true,side:T.DoubleSide
  })));
  tower.name='Mākara Peak · radio tower';
  tower.position.set(x,cityApi.terrain(x,z),z);
  tower.castShadow=tower.receiveShadow=true;
  S.geos.push(geo);
  S.root.add(tower);
}

// © OpenStreetMap contributors (ODbL), generator:source=wind, Wellington.
// Projected east, south, hub height (West Wind 68, Mill Creek 80, Brooklyn 44).
const wellingtonWindSites=[
  [156085,-17218,68],[155751,-17331,68],[155918,-17505,68],[155967,-17829,68],[156424,-17875,68],
  [156128,-18017,68],[156229,-18449,68],[156391,-18738,68],[156511,-19078,68],[162642,-19226,44],
  [156455,-19488,68],[156446,-19818,68],[156603,-20174,68],[156781,-20418,68],[156762,-20761,68],
  [156392,-21369,68],[155923,-21582,68],[156142,-21794,68],[156199,-22142,68],[156481,-22680,68],
  [156683,-22912,68],[156925,-22968,68],[157090,-23310,68],[157249,-23641,68],[157180,-24066,68],
  [155687,-24191,68],[155098,-24461,68],[155741,-24610,68],[155494,-24621,68],[155248,-24690,68],
  [155957,-24715,68],[156212,-24801,68],[156445,-24898,68],[155088,-25133,68],[155321,-25555,68],
  [157958,-25536,68],[157522,-25762,68],[155394,-25911,68],[157764,-25895,68],[158909,-25885,68],
  [157177,-25959,68],[157983,-25976,68],[158606,-25985,68],[158221,-26050,68],[157366,-26247,68],
  [158799,-26290,68],[157001,-26413,68],[158258,-26448,68],[158491,-26491,68],[157479,-26555,68],
  [156748,-26578,68],[158946,-26535,68],[157184,-26675,68],[158635,-26774,68],[157490,-26929,68],
  [157154,-27093,68],[158751,-27064,68],[158952,-27204,68],[157598,-27285,68],[157810,-27427,68],
  [158794,-27518,68],[158812,-27924,68],[159063,-28726,68],[161979,-29730,80],[161300,-29810,80],
  [161517,-29895,80],[162190,-29925,80],[162326,-30224,80],[161581,-30503,80],[162824,-30563,80],
  [161770,-30616,80],[162242,-30638,80],[162452,-30701,80],[161955,-30824,80],[162894,-31006,80],
  [161969,-31223,80],[162504,-31532,80],[162038,-31567,80],[162939,-31672,80],[162702,-31706,80],
  [163220,-31803,80],[162143,-31869,80],[162962,-32061,80],[162226,-32164,80],[163245,-32209,80],
  [162429,-32246,80],[162585,-32495,80],[163149,-32600,80],[163195,-33016,80],
];
function windTowerGeometry(){
  const pearl=0xe9edef;
  // Origin at hub height. Extend the foot below the coarse horizon grid.
  return mergeGeo([
    [new T.CylinderGeometry(1.34,2.38,90,12),pearl,xform(0,-45,0)],
    [new T.CylinderGeometry(3,3.4,1.2,12),0xa3a39b,xform(0,-68,0)],
    [new T.BoxGeometry(1.1,2.5,.28),0x65757c,xform(0,-66.2,2.12)],
    [new T.BoxGeometry(3.7,3.6,9),pearl,xform(0,0,-1.55)],
    [new T.BoxGeometry(3.3,.65,4.8),0xc6cfd2,xform(0,2,-2)],
    [new T.BoxGeometry(2.9,1.1,.12),0x71828b,xform(0,.18,-6.06)],
    [new T.CylinderGeometry(1.4,1.4,1.6,12),0x859098,xform(0,0,3.5,Math.PI/2)]
  ]);
}
function windRotorGeometry(){
  // Loft pitched elliptical sections along one blade, then repeat around local Z.
  const pos=[],idx=[],sections=[
    // radius, chord, thickness, pitch, sweep
    [1,2,2,.52,0],[4,2.35,1.68,.46,0],[9,3.55,1.04,.32,-.38],
    [17,2.86,.68,.19,-.28],[29,1.94,.38,.1,.08],[38,1.05,.2,.04,.46],[41.2,.14,.09,0,.92]
  ];
  for(const [r,w,d,p,s] of sections){
    const base=pos.length/3;
    for(let i=0;i<8;i++){
      const x=w*.5*Math.cos(i*Math.PI/4),z=d*.5*Math.sin(i*Math.PI/4);
      pos.push(s+x*Math.cos(p)-z*Math.sin(p),r,r*.028+x*Math.sin(p)+z*Math.cos(p));
      if(base){
        const a=base+i,b=base+(i+1)%8;
        idx.push(a-8,a,b,b,b-8,a-8);
      }
    }
  }
  for(let i=1;i<7;i++)idx.push(48,49+i,48+i);
  const blade=new T.BufferGeometry();
  blade.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  blade.setIndex(idx);blade.computeVertexNormals();
  return mergeGeo([
    [new T.SphereGeometry(2,12,8),0xf3f5f6,xform(0,0,.36,0,0,0,1,1,1.24)],
    ...[0,1,2].map(i=>[blade,0xf8fafb,xform(0,0,0,0,0,i*2*Math.PI/3)])
  ]);
}
function makeWellingtonWind(S){
  const material=asset('wind:paint',()=>new T.MeshLambertMaterial({vertexColors:true}));
  const batch=(key,make)=>{
    const mesh=new T.InstancedMesh(asset(key,make),material,wellingtonWindSites.length);
    mesh.name=key;
    S.root.add(mesh);
    return mesh;
  };
  const towers=batch('wind:towers',windTowerGeometry),rotors=batch('wind:rotors',windRotorGeometry);
  rotors.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const hubs=wellingtonWindSites.map(([x,z,h],i)=>{
    const scale=h===44?22/41.2:1,yaw=-2.46+.09*Math.sin(i*13);
    const y=cityApi.terrain(x,z)+h;
    towers.setMatrixAt(i,xform(x,y,z,0,yaw,0,scale,h/68,scale));
    const mount=xform(x,y,z,0,yaw,0,scale,scale,scale);
    mount.multiply(new T.Matrix4().makeTranslation(0,0,4.65));
    return {mount,phase:i*2.39996,speed:(1.12+.14*Math.sin(i*7.3))*(h===44?1.48:1)};
  });
  return {towers,rotors,hubs,spin:new T.Matrix4()};
}
function updateWellingtonWind(S,t,cx,cz){
  const nearby=Math.hypot(cx-159000,cz+23000)<game.camera.far+8500;
  if(!nearby&&!S.wind)return;
  const wind=S.wind??=makeWellingtonWind(S);
  wind.towers.visible=wind.rotors.visible=nearby;
  if(!nearby)return;
  for(let i=0;i<wind.hubs.length;i++){
    const {mount,phase,speed}=wind.hubs[i];
    wind.spin.makeRotationZ(phase-t*speed).premultiply(mount);
    wind.rotors.setMatrixAt(i,wind.spin);
  }
  wind.rotors.instanceMatrix.needsUpdate=true;
}
