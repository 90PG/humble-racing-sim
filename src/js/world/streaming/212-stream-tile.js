// ---------- 地形瓦片与路基 ----------
// key=(ix+8192)*16384+(iz+8192)：偏置 8192 必须覆盖两国 iz 全域（NZ 远北 iz≈-4400、日本北海道
// iz≈-6200）。旧偏置 4096 在 iz<-4096 时低位字段为负发生借位——key 与 (ix-1, iz+16384) 别名冲突，
// streamTick 解码出假瓦位把异步构建全部建成虚空瓦（真瓦位永远建不出来，NZ 远北地形全是窟窿）。
const tileKey=(ix,iz)=>(ix+8192)*16384+(iz+8192);
function tileDivisions(ix,iz){
  if(game.track.park?.fine(ix,iz))return FINE_DIV;
  // Preserve narrow gorges and shorelines beyond the road detail radius.
  if(game.track.nation==='nz'&&cityApi.landmarkTerrain?.fine(ix,iz))return FINE_DIV;
  if(game.track.nation==='nz'&&typeof NZ_SCENIC_DEM!=='undefined'){
    for(const layers of Object.values(NZ_SCENIC_DEM))for(const {elevGrid} of layers){
      const [x,z,step,w,h]=elevGrid;
      if(step<=FINE_CELL&&(ix+1)*TILE>x&&ix*TILE<x+step*(w-1)&&(iz+1)*TILE>z&&iz*TILE<z+step*(h-1))return FINE_DIV;
    }
  }
  const x0=ix*TILE,z0=iz*TILE,track=game.track;
  if(track.nation==='nz'){
    // Bound the entire segment and both verges, including the bend between
    // stations. Use the maximum measured width without materialising samples.
    const pad=track.width*.5+CITY_SHOULDER_WIDTH+track.curveMargin;
    const reach=TILE/2+150+pad+track.spatial.maxSpan,P=track.positions;
    let div=TILE/8;
    for(const i of samplesNear(x0+TILE/2,z0+TILE/2,reach,stream._near)){
      const a=i*4,b=track.roadOf[i]===track.roadOf[i+1]?a+4:a;
      const dx=Math.max(x0-Math.max(P[a],P[b]),0,Math.min(P[a],P[b])-x0-TILE);
      const dz=Math.max(z0-Math.max(P[a+2],P[b+2]),0,Math.min(P[a+2],P[b+2])-z0-TILE);
      const d2=dx*dx+dz*dz;
      if(d2<=(50+pad)**2)return FINE_DIV;
      if(d2<=(150+pad)**2)div=TILE/5;
    }
    return div;
  }
  const pts=samplesNear(x0+TILE*.5,z0+TILE*.5,TILE*.7071+TILE_SKEW,stream._near);
  for(let m=0;m<pts.length;m++){const p=track.samples[pts[m]].p,dx=Math.max(x0-p.x,0,p.x-(x0+TILE)),dz=Math.max(z0-p.z,0,p.z-(z0+TILE));if(dx*dx+dz*dz<TILE_SKEW*TILE_SKEW)return FINE_DIV}
  return COARSE_DIV;
}
// A merged pavement can extend beyond either source strip. Every terrain
// vertex of an overlapping cell must sit below the final triangle plane.
function gradeJunctionBeds(x0,z0,div,cell,h,portals){
  const seen=new Set(),S=game.track.samples;
  for(const k of citySamplesNear(x0+TILE*.5,z0+TILE*.5,TILE*.5+55,[])){
    const patch=S[k].patch;
    if(!patch||seen.has(patch))continue;
    seen.add(patch);
    const {center}=patch;
    for(const v of [patch.asphalt,patch.shoulder]){
      for(let i=0;i<v.length;i+=9){
        const ax=center.x-x0+v[i],az=center.z-z0+v[i+2];
        const dx=v[i+3]-v[i],dy=v[i+4]-v[i+1],dz=v[i+5]-v[i+2];
        const ex=v[i+6]-v[i],ey=v[i+7]-v[i+1],ez=v[i+8]-v[i+2];
        const xMin=Math.ceil((ax+Math.min(0,dx,ex))/cell)-1,xMax=Math.floor((ax+Math.max(0,dx,ex))/cell)+1;
        const zMin=Math.ceil((az+Math.min(0,dz,ez))/cell)-1,zMax=Math.floor((az+Math.max(0,dz,ez))/cell)+1;
        if(xMax<0||zMax<0||xMin>div||zMin>div)continue;
        const det=dx*ez-dz*ex,gx=(dy*ez-dz*ey)/det,gz=(dx*ey-dy*ex)/det;
        const gentle=gx*gx+gz*gz<.35*.35;
        for(let row=Math.max(zMin,0);row<=Math.min(div,zMax);row++)for(let col=Math.max(xMin,0);col<=Math.min(div,xMax);col++){
          const x=ax-cell*col,z=az-cell*row,index=row*(div+1)+col;
          const bed=center.y+v[i+1]+(gentle?-gx*x-gz*z:Math.min(0,dy,ey))-.05;
          if(h[index]<=bed||portals[index]&64&&h[index]-bed>2)continue;
          if(cityTriangleHitsBox(x,z,x+dx,z+dz,x+ex,z+ez,cell,cell))h[index]=bed;
        }
      }
    }
  }
}
function cityGroundVertex(x,z,vertex,beds){
  let y=cityGroundHeight(x,z,vertex);
  if(game.track.park&&!vertex.portal&&!vertex.water&&vertex.roadDistance>0)y=game.track.park.bedHeight(x,z,y);
  if(game.track.nation==='nz'&&typeof NZ_HUKA_RIVER!=='undefined'&&x>=285980&&x<=286150&&z>=-312118&&z<=-311864){
    const channel=nzHukaChannel(z);
    if(channel&&Math.abs(x-channel.x)<channel.w-.9){
      const blend=smooth(Math.min(-311864-z,z+312118)/9);
      return lerp(y,Math.min(y,channel.y-.38),blend);
    }
  }
  if(vertex.portal||vertex.water||!vertex.clearLot)return y;
  const ground=beds?beds(x,z,y,vertex.roadDistance):y;
  return cityApi.landmarkTerrain?.foundation(x,z,ground,vertex.roadDistance)??ground;
}
// Parts of the same house can fall on either side of a streaming boundary.
// For unloaded neighbours, sample just the surrounding graded grid nodes.
// Keep the scratch data local to construction, never attach a second tile.
function cityLotSampler(tile,beds){
  const neighbours=new Map();
  function ahead(x,z){
    const ix=Math.floor(x/TILE),iz=Math.floor(z/TILE),id=tileKey(ix,iz);
    let next=neighbours.get(id);
    if(!next){
      const div=tileDivisions(ix,iz);
      next={x0:ix*TILE,z0:iz*TILE,cell:TILE/div,div,h:[]};
      neighbours.set(id,next);
    }
    const {x0,z0,div,cell,h}=next;
    const col=Math.min(div-1,Math.floor((x-x0)/cell)),row=Math.min(div-1,Math.floor((z-z0)/cell));
    for(let i=col;i<=col+1;i++)for(let j=row;j<=row+1;j++){
      const k=j*(div+1)+i;
      if(h[k]!=null)continue;
      const a=x0+i*cell,b=z0+j*cell;
      h[k]=Math.fround(cityGroundVertex(a,b,{water:cityWaterAt(game.track.land,a,b)},beds));
    }
    return tileSurfaceHeight(next,x,z);
  }
  return (x,z)=>tileSurfaceHeight(tile,x,z)??tileHeightAt(x,z)??ahead(x,z);
}
function* buildTile(ix,iz){
  const S=stream,st=game.stageDef,x0=ix*TILE,z0=iz*TILE,div=tileDivisions(ix,iz),fine=div===FINE_DIV,cell=TILE/div,nv=(div+1)*(div+1),h=new Float32Array(nv),col=new Float32Array(nv*3),c=new T.Color(),hiC=new T.Color(),dirtC=new T.Color(),grassHi=new T.Color(st.terrain.grassHi),lakes=S.lakes,wc=lakes.map(L=>new T.Color(L.color));
  // Ground sampling reads adjoining boundary heights before it draws
  // the pavement. Prepare the shared geometry within the same frame budget.
  if(game.track.nation==='nz'&&S.deadline!==Infinity){
    const seen=new Set(),samples=game.track.samples;
    const reach=TILE/2+Math.max(55,game.track.spatial.maxSpan+game.track.width*.5+6);
    for(const i of citySamplesNear(x0+TILE/2,z0+TILE/2,reach,[])){
      const s=samples[i],patch=s.patch||s.boundary;
      if(!patch?.prepare||seen.has(patch))continue;
      seen.add(patch);
      if(performance.now()>=S.deadline)yield;
      while(!patch.prepare(S.deadline))yield;
    }
  }
  const land=game.track.land,grid=land?cityLandGrid(land,x0,z0,div):null;
  const rock=game.track.cityMap?new T.Color(game.track.nation==='nz'?0x74765c:0x736f64):null;
  const portals=game.track.cityMap?new Uint8Array(nv):null,vertex={portal:0};
  const cuts=portals?cityTunnelCuts(x0+TILE/2,z0+TILE/2,TILE/2):[];
  const survey=game.track.survey?.index;
  const beds=survey&&RallyRuntime.nzHouseBeds(survey,cityApi.terrain,cityBuildingReplaced);
  for(let v=0;v<nv;v++){
    const row=Math.floor(v/(div+1)),ci=v%(div+1),x=x0+ci*cell,z=z0+row*cell,n=game.track.cityMap?null:nearestRaw(x,z,2);
    let y;
    if(portals){
      vertex.water=!!grid&&grid[v]===land.water;
      y=cityGroundVertex(x,z,vertex,beds);
      portals[v]=vertex.portal;
    }else y=groundHeight(x,z,n)-.12;
    const grassy=.5+.5*Math.sin(x*.13+z*.09);
    if(grid&&grid[v]!==255)c.copy(land.colors[grid[v]]).multiplyScalar(.89+.1*vhash(Math.floor(x/20),Math.floor(z/20),71));
    else if(game.track.cityMap)c.set(st.terrain.grass).lerp(grassHi,grassy*.2);
    else if(n.distance<7)c.set(st.terrain.dirt);else c.set(st.terrain.grass).lerp(grassHi,grassy*.62);
    if(!game.track.cityMap)setCircuitRunoffTint(c,circuitRunoffAt(x,z,n));
    for(let li=0;li<lakes.length;li++){const L=lakes[li],t2=roamWaterMetric(L,x,z);if(t2<1.08){const blend=L.shore?smooth(clamp((1.04-t2)/.10,0,1)):smooth(clamp((1.08-t2)/.42,0,1));y=lerp(y,L.y-.15,blend);c.lerp(wc[li],1-smooth(clamp((t2-.55)/.33,0,1)))}}
    const br=.9+clamp(y/35,0,.18);h[v]=y;col[v*3]=c.r*br;col[v*3+1]=c.g*br;col[v*3+2]=c.b*br;
    if((v&15)===0&&performance.now()>S.deadline)yield;
  }
  let bed=null;
  if(rock){
    if(fine&&(game.track.nation==='nz'||cityApi.id==='wellington')){
      gradeJunctionBeds(x0,z0,div,cell,h,portals);
      if(performance.now()>S.deadline)yield;
      bed=yield* cityBedMeshSteps({x0,z0,cell,div,h,portals,terrain:cityApi.terrain});
      if(performance.now()>S.deadline)yield;
    }
    for(let i=0;i<nv;i++){
      const dx=(i%(div+1)===div?h[i]-h[i-1]:h[i+1]-h[i])/cell;
      const dz=(i>=nv-div-1?h[i]-h[i-div-1]:h[i+div+1]-h[i])/cell;
      const slope=Math.hypot(dx,dz),shade=clamp(.96-.12*dx+.08*dz,.71,1.16);
      c.fromArray(col,i*3);
      if(grid?.[i]!==0){
        c.lerp(rock,smooth((slope-.23)/.78)*.81);
        c.multiplyScalar(shade);
      }
      c.toArray(col,i*3);
    }
  }
  const count=nv+(bed?.extra.length||0);
  // 只有裁剪或路基细分需要世界坐标，其余瓦片直接写局部网格。
  const world=!!bed||cuts.length>0,ox=world?x0:0,oz=world?z0:0;
  const pos=world?new Float64Array(count*3):new Float32Array(count*3),idx=[];
  for(let v=0;v<nv;v++){const row=Math.floor(v/(div+1)),ci=v%(div+1);pos[v*3]=ox+ci*cell;pos[v*3+1]=h[v];pos[v*3+2]=oz+row*cell}
  if(bed)for(const {id,x,y,z} of bed.extra){
    pos[id*3]=x+x0;pos[id*3+1]=y;pos[id*3+2]=z+z0;
  }
  let openings=null;
  const extra=[],ranges=bed?new Map():null;
  const face=(cell,bit,a,b,c)=>{
    const mask=portals?portals[a]|portals[b]|portals[c]:0;
    if((mask&7)!==3&&(mask&24)!==24){
      const id=cell*2+bit-1,span=bed?.spans.get(id);
      if(span){
        const start=idx.length;
        let cut=false;
        // 枢纽瓦片的路基 span 可超引擎调用参数上限，逐元素压入避免 spread 栈溢出
        if(!cuts.length)for(let j=0;j<span.length;j++)idx.push(span[j]);
        else for(let j=0;j<span.length;j+=3){
          if(RallyRuntime.clipTunnelFace(cuts,pos,idx,extra,span[j],span[j+1],span[j+2]))cut=true;
        }
        ranges.set(id,[start,idx.length]);
        if(!cut)return;
      }else{
        if(!cuts.length){idx.push(a,b,c);return}
        if(!RallyRuntime.clipTunnelFace(cuts,pos,idx,extra,a,b,c))return;
      }
    }
    (openings??=new Uint8Array(nv))[cell]|=bit;
  };
  for(let row=0;row<div;row++)for(let ci=0;ci<div;ci++){
    const a=row*(div+1)+ci,b=a+div+1,d=a+1,cc=b+1;
    face(a,1,a,b,d);
    face(a,2,b,cc,d);
  }
  if(performance.now()>S.deadline)yield;
  const geo=new T.BufferGeometry();
  let vertices=pos,colors=col;
  // 隧道裁剪结束后，普通网格、加密路基和边裙统一使用瓦片坐标。
  if(world){
    vertices=new Float32Array(pos.length+extra.length);
    for(let j=0;j<vertices.length;j+=3){
      const p=j<pos.length?pos:extra,i=j<pos.length?j:j-pos.length;
      vertices[j]=p[i]-x0;vertices[j+1]=p[i+1];vertices[j+2]=p[i+2]-z0;
    }
  }
  if(extra.length||bed){
    colors=new Float32Array(vertices.length);
    colors.set(col);
    if(bed)for(const {id,x,z} of bed.extra){
      const near=Math.round(z/cell)*(div+1)+Math.round(x/cell);
      for(let i=0;i<3;i++)colors[id*3+i]=col[near*3+i];
    }
    for(let k=pos.length;k<vertices.length;k+=3)rock.toArray(colors,k);
  }
  // Recess only the rendered terrain. Preserve the road bed for driving,
  // foundations and subsequent sampling, including across tile reloads.
  const surfaceVertices=vertices;
  for(const recess of game.track.lotBeds||[])vertices=recess(x0,z0,TILE,vertices,idx)??vertices;
  geo.setAttribute('position',new T.BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,asset('groundMat',terrainMaterial));
  mesh.receiveShadow=true;S.tileRoot.add(mesh);
  const t={ix:ix,iz:iz,x0:x0,z0:z0,div:div,cell:cell,h:h,openings,geos:[geo],meshes:[mesh]};
  mesh.position.set(x0,0,z0);
  if(bed)t.roadBed={points:count-nv,ranges,surface:vertices===surfaceVertices?null:surfaceVertices};
  if(window.IMAGERY&&window.IMAGERY.ok&&game.track.cityMap)window.IMAGERY.attachTile(t,x0,z0,geo,nv,div,mesh); // 卫星贴片（063）：换材质+世界对齐 uv
  if(fine){
    const sk=[],skc=[],ski=[];let base=0;
    const edge=(list)=>{ // list：一条边上的顶点序号；复制一份下沉 SKIRT_DEPTH 再连成墙
      for(let m=0;m<list.length;m++){const v=list[m];sk.push(vertices[v*3],vertices[v*3+1],vertices[v*3+2],vertices[v*3],vertices[v*3+1]-SKIRT_DEPTH,vertices[v*3+2]);skc.push(col[v*3]*.8,col[v*3+1]*.8,col[v*3+2]*.8,col[v*3]*.6,col[v*3+1]*.6,col[v*3+2]*.6)}
      for(let m=0;m<list.length-1;m++){if(portals&&((portals[list[m]]|portals[list[m+1]])&80))continue;const a=base+m*2;ski.push(a,a+1,a+2,a+1,a+3,a+2)}
      base+=list.length*2;
    };
    const top=[],bot=[],lef=[],rig=[];
    for(let ci=0;ci<=div;ci++){top.push(ci);bot.push(div*(div+1)+ci);lef.push(ci*(div+1));rig.push(ci*(div+1)+div)}
    edge(top);edge(bot);edge(lef);edge(rig);
    const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sk,3));sg.setAttribute('color',new T.Float32BufferAttribute(skc,3));sg.setIndex(ski);sg.computeVertexNormals();
    const sm=new T.Mesh(sg,asset('skirtMat',()=>new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true,side:T.DoubleSide})));
    sm.position.copy(mesh.position);
    sm.receiveShadow=true;S.tileRoot.add(sm);t.geos.push(sg);t.meshes.push(sm);
  }
  // 卫星照片自带地色，只让顶点颜色承载接触遮蔽。
  if(t.imagery)colors.fill(1);
  if(survey&&fine)RallyRuntime.nzGroundMaterial(T,t,survey,mesh);
  // The queued tile owns partially uploaded geometry until it is published.
  // Both a teleport and eviction can interrupt the remaining decoration work.
  const queued=S.tiles.get(tileKey(ix,iz));
  if(queued?.job){
    queued.partial=t;
    // Terrain is already in the scene. Decorations may take several more
    // frames, during which the ungraded backdrop must not cover the road.
    S.farCoverageDirty=true;
  }
  if(land?.channels)yield* buildTileWater(t,land);
  if(game.track.rails)buildNzRails(t);
  if(game.track.nation==='nz')buildNzWorks(t);
  if(game.track.park)yield* buildMakaraTile(t);
  if(bed?.sides.length)buildCityRetainingSides(t,cuts,bed.sides);
  if(queued?.job&&performance.now()>S.deadline)yield;
  if(game.track.cityMap)yield* buildCityBlocks(t,grid,beds);
  if(game.track.fuel)buildNzFuelTile(t);
  if(queued?.job&&performance.now()>S.deadline)yield;
  if(game.track.cityMap)buildSurveyProps(t);
  if(queued?.job&&performance.now()>S.deadline)yield;
  const scenic=game.track.nation==='nz'&&typeof NZ_SCENIC_ACCESS!=='undefined'&&
    NZ_SCENIC_ACCESS.find(({woods:[l,a,r,b]})=>l<x0+TILE&&r>x0&&a<z0+TILE&&b>z0);
  if(scenic)buildNzScenicLot(t,scenic);
  const bush=game.track.park?.contains(x0+TILE/2,z0+TILE/2,TILE/2+110);
  if(grid||scenic||bush)yield* buildLandTrees(t,grid,scenic,bush);
  if(game.track.nation==='nz'){
    buildNzRoadside(t);
    if(typeof nzppObstacles==='function')nzppObstacles(t);
    const deck=game.track.parkingDeck;
    if(deck?.near(x0,z0,TILE)){
      const ctx=t.roadside??={k:Symbol(),obs:[],obKeys:new Set()};
      for(const o of deck.obstacles)if(o.x>=x0&&o.x<x0+TILE&&o.z>=z0&&o.z<z0+TILE)ctx.obs.push({...o});
      streamAddObstacles(ctx);
    }
  }
  return t;
}
function buildNzRails(tile){
  const track=game.track,near=[];
  const geometry=RallyRuntime.nzRailTile(track.rails,tile,{
    terrain:cityApi.terrain,
    ground:(x,z)=>tileSurfaceHeight(tile,x,z)??tileHeightAt(x,z)??cityGroundHeight(x,z),
    elevation:id=>track.survey?.index?.elevation(id),
    crossing(x,z,pad){
      let y=-Infinity;
      for(const i of citySamplesNear(x,z,35,near)){
        const s=track.samples[i];
        if(s.deck||track.roads[s.road].structure)continue;
        roadFoot(i,x,z);
        if(footD<=footWidth+pad)y=Math.max(y,footY);
      }
      return y;
    }
  });
  if(!geometry)return;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(geometry.pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(geometry.color,3));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,asset('mat:NZ railway',()=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  mesh.position.set(tile.x0,0,tile.z0);
  mesh.name='NZ railway';mesh.userData.profiles=geometry.profiles;
  mesh.receiveShadow=mesh.castShadow=true;
  tile.geos.push(geo);tile.meshes.push(mesh);stream.tileRoot.add(mesh);
}
function* buildTileWater(tile,land){
  const {ix,iz,x0,z0}=tile,lines=land.channels.get(tileKey(ix,iz))||[];
  const bin=land.bins.get(tileKey(Math.floor(x0/land.span),Math.floor(z0/land.span)));
  const faces=[];
  for(const item of bin||[]){
    if(item.f[0]===land.water&&item.left<x0+TILE&&item.right>x0&&item.top<z0+TILE&&item.bottom>z0)
      faces.push(item.f);
  }
  if(!lines.length&&!faces.length)return;
  const roads=[],seen=new Set(),track=game.track,S=track.samples;
  const reach=TILE*.5+track.spatial.maxSpan+track.width*.5+4;
  const edge=(s,side)=>{
    const d=(cityOuterHalfWidth(s,side)+.12)*side;
    return [s.p.x+d*s.r.x,s.p.z+d*s.r.z];
  };
  // Remove only surface roads, keeping water beneath elevated bridge decks.
  for(const i of citySamplesNear(x0+TILE*.5,z0+TILE*.5,reach,[])){
    const a=S[i],rd=track.roads[a.road];
    if(i>=rd._end||a.deck||rd.structure!==0)continue;
    if(a.patch){
      if(seen.has(a.patch))continue;
      seen.add(a.patch);
      const {center}=a.patch;
      for(const points of [a.patch.asphalt,a.patch.shoulder,a.patch.island]){
        if(!points)continue;
        for(let k=0;k<points.length;k+=9){
          const path=[];
          for(let j=k;j<k+9;j+=3)path.push(points[j]+center.x,points[j+2]+center.z);
          roads.push(path);
        }
      }
      continue;
    }
    const b=S[i+1];
    let prev=a;
    const add=next=>{
      roads.push([...edge(prev,-1),...edge(prev,1),...edge(next,1),...edge(next,-1)]);
      prev=next;
    };
    for(const s of a.between?.(b)||[])add(s);
    add(b);
  }
  let mask;
  if(track.nation==='nz'&&tileWorkerAvailable()){
    // Shared channels may already cache a live bank-profile callback.
    const water={tile:{x0,z0,cell:tile.cell,div:tile.div},faces,roads,
      lines:lines.map(({x,z,u,v,radius})=>({x,z,u,v,radius}))};
    mask=(yield* tileWorkerJob({water}))?.mask;
  }
  const vertices=RallyRuntime.waterSurface(tile,faces,lines,roads,T,cityGroundHeight,mask);
  if(!vertices)return;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(vertices,3));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,asset('mat:inland-water',()=>new T.MeshStandardMaterial({
    color:0x355e63,transparent:true,opacity:.62,roughness:.46,depthWrite:false,side:T.FrontSide
  })));
  mesh.position.set(x0,0,z0);mesh.renderOrder=2;mesh.name='Inland water';
  mesh.receiveShadow=true;tile.geos.push(geo);tile.meshes.push(mesh);stream.tileRoot.add(mesh);
}

// Capture exactly the same cross-sections and junction rings as the road
// renderer. Bridge decks and tunnel linings never become terrain controls.
let roadBedPool;
function tileWorkerAvailable(){
  return Number.isFinite(stream.deadline)&&typeof Worker!=='undefined'&&
    typeof ROAD_BED_WORKER!=='undefined'&&RallyRuntime.WorkerPool;
}
function tileWorkerPool(){
  // Dense trail cuts can exceed two seconds. Allow healthy workers to
  // finish instead of repeating the same cut on the render thread.
  return roadBedPool??=new RallyRuntime.WorkerPool(ROAD_BED_WORKER,2,15000);
}
function* tileWorkerJob(payload){
  let result;
  tileWorkerPool().run(payload).then(data=>result=data,()=>result=null);
  // Teleporting drains in-flight generators synchronously.
  while(result===undefined&&Number.isFinite(stream.deadline))yield 'worker';
  return result;
}
function submitBuildings(chunk){
  if(!tileWorkerAvailable())return null;
  // Snapshot only direct neighbours, never the live scene or tile callbacks.
  const snapshot=b=>({
    x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z1,
    x:b.x,z:b.z,top:b.top,bottom:b.bottom,points:b.points,edges:b.edges,
    order:b.order,chunk:{x0:b.chunk.x0,z0:b.chunk.z0,seq:b.chunk.seq}
  });
  const rows=chunk.rows.map(b=>({...snapshot(b),y:b.y,wall:b.wall,tint:b.tint,seed:b.seed,precinct:b.precinct,fronts:b.fronts,
    neighbours:new Set(Array.from(b.neighbours,snapshot))}));
  return tileWorkerPool().run({buildings:{x0:chunk.x0,z0:chunk.z0,rows}});
}
function* cityBedMeshSteps(tile){
  const {x0,z0}=tile,track=game.track,S=track.samples,seen=new Set();
  const asyncBed=track.nation==='nz'&&tileWorkerAvailable();
  const edges=[],faces=[];
  const {edge,face,finish}=asyncBed?{
    edge:(...v)=>edges.push(...v),face:(...v)=>faces.push(...v)
  }:RallyRuntime.nzRoadBed(tile);
  const corner=(s,w,side)=>{
    const x=s.p.x+s.r.x*w*side,z=s.p.z+s.r.z*w*side;
    return [x,cityRoadHeight(s,x,z)-cityShoulderDrop(w-s.w*.5),z];
  };
  const profile=s=>[corner(s,cityOuterHalfWidth(s,-1),-1),corner(s,s.w*.5,-1),
                   corner(s,s.w*.5,1),corner(s,cityOuterHalfWidth(s,1),1)];
  const reach=TILE*.5+Math.max(55,track.spatial.maxSpan+track.width*.5+6);
  const fork=(_i,a,b,c,d)=>{
    face(...a,...c,...b);
    face(...b,...c,...d);
  };
  let visited=0;
  for(const i of citySamplesNear(x0+TILE/2,z0+TILE/2,reach,[])){
    if((++visited&31)===0&&performance.now()>stream.deadline)yield;
    if(track.nation==='nz')cityForkPavement(i,fork);
    const a=S[i],rd=track.roads[a.road];
    if(rd.structure<0||i>=rd._end)continue;
    // The bridge lip may overlap its approach. It can cap a support
    // raised by that approach, but can never pull terrain up to the deck.
    const deck=a.deck||rd.structure!==0;
    const patch=a.patch;
    if(patch){
      if(seen.has(patch))continue;
      seen.add(patch);
      const v=patch.sides;
      for(let k=0;k<v.length;k+=6)edge(v[k],v[k+1],v[k+2],v[k+3],v[k+4],v[k+5]);
      const {x,y,z}=patch.center;
      for(const g of [patch.asphalt,patch.shoulder]){
        for(let k=0;k<g.length;k+=9)face(x+g[k],y+g[k+1],z+g[k+2],
            x+g[k+3],y+g[k+4],z+g[k+5],x+g[k+6],y+g[k+7],z+g[k+8]);
      }
      continue;
    }
    const b=S[i+1];
    const r=track.width*.5+6;
    if(Math.max(a.p.x,b.p.x)<x0-r||Math.min(a.p.x,b.p.x)>x0+TILE+r||
       Math.max(a.p.z,b.p.z)<z0-r||Math.min(a.p.z,b.p.z)>z0+TILE+r)continue;
    let prev=profile(a);
    const add=s=>{
      const next=profile(s);
      for(let j=0;j<3;j++){
        face(...prev[j],...prev[j+1],...next[j+(j===0?1:0)]);
        face(...next[j],...next[j+1],...prev[j+(j===0?0:1)]);
      }
      if(!deck)for(const side of [-1,1]){
        const j=side<0?0:3;
        edge(...prev[j],...next[j]);
      }
      prev=next;
    };
    for(const s of a.between?.(b)||[])add(s);
    add(b);
    if(deck)continue;
    // Cap a true dead end, never a connection to another way or a bridge.
    if(i===rd._start&&!track.junctionBySample?.has(i)&&!rd.loop){
      const p=profile(a);
      for(let j=0;j<3;j++)edge(...p[j],...p[j+1]);
    }
    if(i+1===rd._end&&!track.junctionBySample?.has(i+1)&&!rd.loop){
      for(let j=0;j<3;j++)edge(...prev[j],...prev[j+1]);
    }
  }
  track.park?.bed(Math.floor(x0/TILE),Math.floor(z0/TILE),{edge,face});
  if(!asyncBed)return finish();
  if(edges.length||faces.length){
    const {terrain,...grid}=tile;
    const payload={tile:grid,edges:new Float64Array(edges),faces:new Float64Array(faces),sampled:new Map()};
    // The worker receives a fresh copy of the unmodified grid on each pass.
    // Terrain answers may expose additional bank samples on a later pass.
    for(let pass=0;pass<5&&Number.isFinite(stream.deadline);pass++){
      const result=yield* tileWorkerJob(payload);
      if(!result)break;
      if(!result.missing){
        tile.h.set(result.h);
        return result.bed;
      }
      for(const [key,[x,z]] of result.missing){
        payload.sampled.set(key,terrain(x,z));
        if(performance.now()>stream.deadline)yield;
      }
    }
  }
  const local=RallyRuntime.nzRoadBed(tile);
  for(let i=0;i<edges.length;i+=6)local.edge(...edges.slice(i,i+6));
  for(let i=0;i<faces.length;i+=9)local.face(...faces.slice(i,i+9));
  return local.finish();
}

function buildCityRetainingSides(tile,cuts,sides){
  const pos=[],idx=[];
  for(let j=0;j<sides.length;j+=12){
    const k=pos.length/3;
    for(let i=0;i<12;i++)pos.push(sides[j+i]);
    if(!cuts.length)idx.push(k,k+1,k+2,k+2,k+1,k+3);
    else{
      RallyRuntime.clipTunnelFace(cuts,pos,idx,pos,k,k+1,k+2);
      RallyRuntime.clipTunnelFace(cuts,pos,idx,pos,k+2,k+1,k+3);
    }
  }
  if(!idx.length)return;
  for(let j=0;j<pos.length;j+=3){pos[j]-=tile.x0;pos[j+2]-=tile.z0}
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,asset('mat:retaining',()=>new T.MeshStandardMaterial({
    color:0x827e70,roughness:1,side:T.DoubleSide,flatShading:true
  })));
  mesh.position.set(tile.x0,0,tile.z0);
  mesh.receiveShadow=true;mesh.userData.roadDeck=1;mesh.visible=!roadsHidden;
  tile.geos.push(geo);tile.meshes.push(mesh);stream.tileRoot.add(mesh);
}
function tileHeightAt(x,z){
  const t=stream.tiles.get(tileKey(Math.floor(x/TILE),Math.floor(z/TILE)));
  return tileSurfaceHeight(t?.partial??t,x,z);
}
function tileSurfaceHeight(t,x,z){
  if(!t||!t.h)return null;
  if(x>t.x0+t.div*t.cell||z>t.z0+t.div*t.cell)return null;
  const d=t.div+1;let col=Math.floor((x-t.x0)/t.cell),row=Math.floor((z-t.z0)/t.cell);
  if(col<0||row<0||col>=d||row>=d)return null;
  col=Math.min(col,d-2);row=Math.min(row,d-2);
  const u=(x-t.x0)/t.cell-col,v=(z-t.z0)/t.cell-row,a=row*d+col,H=t.h,y1=H[a+1],y2=H[a+d];
  // No interpolation between the road bed and the mountain over a portal.
  if(t.openings?.[a]&(u+v<=1?1:2))return Math.min(y1,y2,H[u+v<=1?a:a+d+1]);
  const base=u+v<=1?H[a]*(1-u-v)+y1*u+y2*v:y2*(1-u)+y1*(1-v)+H[a+d+1]*(u+v-1);
  if(!t.roadBed)return base;
  const geo=t.geos[0];
  return RallyRuntime.nzBedHeight(t.roadBed.surface??geo.attributes.position.array,geo.index.array,t.roadBed.ranges,
    x-t.x0,z-t.z0,a*2+(u+v>1?1:0),base);
}
// 还在排队的瓦片在 S.tiles 里只是一条占位记录（buildTile 没跑完）：出窗或切赛段时它没有已建好的网格、也没有要释放的资源，直接丢掉。
// 以前对它也走卸载会抛异常（t.meshes is not iterable），loadStage 在 streamDispose 处中断，页面停在半卸载的状态
function tileUnload(t,discard=false){
  if(t.partial)t=t.partial;
  if(!t.meshes)return;
  t.detachBuildings?.(discard);
  t.detachStops?.();
  if(t.roadside)streamRemoveObstacles(t.roadside);
  if(t.fuelObs)streamRemoveObstacles(t.fuelObs);
  if(window.IMAGERY)window.IMAGERY.disposeTile(t);
  t.nzCover?.dispose();
  t.nzGround?.dispose();
  for(const m of t.meshes){stream.tileRoot.remove(m);if(m.isInstancedMesh)m.dispose()}
  for(const g of t.geos)g.dispose();
}
function chunkUnload(ctx){
  if(ctx.guide)stream.guides=stream.guides.filter(g=>g!==ctx.guide);
  if(ctx.rubberStrip)rubberGuides=rubberGuides.filter(e=>e!==ctx.rubberStrip);
  stream.chunkRoot.remove(ctx.group);
  for(const g of ctx.geos)g.dispose();
  ctx.group.traverse(o=>{if(o.isInstancedMesh)o.dispose()});
  if(ctx.obKeys.size)streamRemoveObstacles(ctx);
}
function runNow(it){for(;;){const r=it.next();if(r.done)return r.value}}

// 接触遮蔽烘进地形颜色，使用与建筑一致的旋转矩形，避免在斜坡上再叠水平阴影片。
function tileShade(t,x,z,w,d,c,s,strength){
  const radius=Math.hypot(w,d)+4,step=t.cell,colors=t.geos[0].attributes.color.array;
  const left=Math.max(0,Math.ceil((x-radius-t.x0)/step)),right=Math.min(t.div,(x+radius-t.x0)/step);
  for(let j=Math.max(0,Math.ceil((z-radius-t.z0)/step));j<=t.div&&t.z0+j*step<=z+radius;j++){
    for(let i=left;i<=right;i++){
      const dx=t.x0+i*step-x,dz=t.z0+j*step-z;
      const u=Math.max(0,Math.abs(dx*c-dz*s)-w),v=Math.max(0,Math.abs(dx*s+dz*c)-d);
      const k=1-strength*Math.max(0,1-(u*u+v*v)/16)**2,a=3*(j*(t.div+1)+i);
      colors[a]*=k;colors[a+1]*=k;colors[a+2]*=k;
    }
  }
}
function treeWind(shader){
  shader.uniforms.breeze=cityLight.wind;
  shader.uniforms.windTime=cityLight.clock;
  shader.vertexShader='uniform vec2 breeze;uniform float windTime;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    #ifdef USE_INSTANCING
      float sway=sin(windTime*2.2+dot(instanceMatrix[3].xz,vec2(.13,.17)));
      vec2 lean=breeze*(.007+.004*sway)*smoothstep(.2,7.,position.y);
      mvPosition.xyz+=mat3(viewMatrix)*vec3(lean.x,0.,lean.y);
      gl_Position=projectionMatrix*mvPosition;
    #endif
  `);
}
function* buildLandTrees(t,grid,scenic,bush){
  const candidates=[],near=[],blocks=[],footprints=[],anchors=new ZoneHash(),land=game.track.land,survey=game.track.survey?.index;
  function addFootprint(x,z,ring){
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(let i=0;i<ring.length;i+=2){
      left=Math.min(left,x+ring[i]);right=Math.max(right,x+ring[i]);
      top=Math.min(top,z+ring[i+1]);bottom=Math.max(bottom,z+ring[i+1]);
    }
    if(right<t.x0-2||left>t.x0+TILE+2||bottom<t.z0-2||top>t.z0+TILE+2)return;
    footprints.push({x,z,ring,left,right,top,bottom});
  }
  for(let i=t.ix-1;i<=t.ix+1;i++)for(let j=t.iz-1;j<=t.iz+1;j++){
    const key=tileKey(i,j);
    for(const b of game.track.blocks.get(key)||[]){
      if(Math.abs(b[0]-t.x0-TILE/2)<TILE/2+(b[2]+b[3])/2+4&&
         Math.abs(b[1]-t.z0-TILE/2)<TILE/2+(b[2]+b[3])/2+4)blocks.push(b);
    }
    for(const d of game.track.details||[]){
      const data=d.tiles[key];
      if(!data)continue;
      for(const p of data[1]||[])anchors.add(p[0],p[1],5);
      for(const row of data[0]||[])addFootprint(row[0],row[1],row[3]);
    }
    if(survey){
      for(const p of survey.trees(i,j))anchors.add(p[0],p[1],5);
      for(const home of survey.tiles(i,j))addFootprint(home.x,home.z,home.ring);
    }
  }
  function clearOfBuildingsAndRoads(x,z){
    if(game.track.lotBeds?.some(b=>b.clearTree?.(x,z)))return false;
    if(cityBuildingReplaced(x,z)||!anchors.free(x,z,0,0))return false;
    for(const b of blocks)if(RallyRuntime.insideRotatedBox(x,z,b,1.2))return false;
    for(const f of footprints){
      if(x<f.left-1.2||x>f.right+1.2||z<f.top-1.2||z>f.bottom+1.2)continue;
      if(RallyRuntime.polygonClearance(x,z,[f.ring],f.x,f.z)<1.2)return false;
    }
    for(const k of samplesNear(x,z,35,near)){
      const next=nextInRoad(k);
      if(next>=0&&cityStripHitsBox(game.track.samples[k],game.track.samples[next],x,z,1,0,3,3))return false;
    }
    return true;
  }
  if(bush)yield* buildMakaraForest(t,clearOfBuildingsAndRoads);
  // 固定候选格保证加载顺序无关；土地多边形、林缘和低频林团共同决定密度。
  let visited=0;
  for(let i=0;i<TILE;i+=10)for(let j=0;j<TILE;j+=10){
    if((++visited&31)===0&&performance.now()>stream.deadline)yield;
    const a=t.x0+i,b=t.z0+j,u=i+2+6*vhash(a,b,41),v=j+2+6*vhash(a,b,42);
    const x=t.x0+u,z=t.z0+v;
    if(bush&&game.track.park.dem.cover(x,z)!=null)continue;
    const info=land?cityLandInfoAt(land,x,z):null,id=info?.id??-1;
    let density=RallyRuntime.landTreeDensity(id,info?.edge??0,.5+.5*vnoise(x*.035,z*.035,417));
    if(scenic){
      const [l,a,r,b]=scenic.woods;
      if(x>=l&&x<=r&&z>=a&&z<=b){
        if(x>285940&&x<286008&&z> -312041&&z< -311922)continue;
        if(x>286005&&x<286060&&z< -311949&&z> -311979)continue;
        const channel=nzHukaChannel(z),y=tileSurfaceHeight(t,x,z);
        if(y<350.6||channel&&Math.abs(channel.x-x)<channel.w+4)continue;
        if(scenic.signs.some(([sx,sz])=>Math.abs(x-sx)<5&&Math.abs(z-sz)<9))continue;
        density=.97;
      }
    }
    if(vhash(a,b,43)>=density*qualScale())continue;
    if(game.track.park&&!game.track.park.clear(x,z,2.2))continue;
    if(!clearOfBuildingsAndRoads(x,z))continue;
    const scale=(id===3?.62:1)*(.78+.62*vhash(a,b,44));
    candidates.push([x,tileSurfaceHeight(t,x,z)-.2,z,scale]);
    tileShade(t,x,z,.6,.6,1,0,.34);
  }
  if(!candidates.length)return;
  const geo=scenic?asset('geo:reserveTree',()=>mergeGeo([
    [new T.CylinderGeometry(.12,.36,5,6),0x665447,xform(0,1.7,0)],
    [new T.IcosahedronGeometry(3.35,1),0x425e36,xform(0,4.75,0,0,0,0,1.13,.96,1.06)],
    [new T.IcosahedronGeometry(2.9,0),0x607c42,xform(-.95,6.4,-.84,0,.48,.3,1,1.12,.83)],
    [new T.IcosahedronGeometry(2.6,0),0x536b36,xform(1.48,5.87,.91,0,.8,.1,1.15,1.05,1.12)],
    [new T.IcosahedronGeometry(2.3,0),0x6e874b,xform(.5,7.81,.24,0,.27,0,1.1,.82,1)]
  ])):asset('geo:landTree',()=>mergeGeo([
    [new T.CylinderGeometry(.18,.32,3.7,5),0x604633,xform(0,1.85,0)],
    [new T.IcosahedronGeometry(2.5,0),0x416633,xform(0,4.5,0,0,0,0,1,1.28,1)],
    [new T.IcosahedronGeometry(1.9,0),0x668949,xform(.25,6,0,0,.7,0,1,1.18,1)]
  ]));
  const mesh=new T.InstancedMesh(geo,asset('mat:landTree',()=>new T.MeshLambertMaterial({vertexColors:true,flatShading:true})),candidates.length);
  mesh.position.set(t.x0,0,t.z0);
  mesh.material.onBeforeCompile=treeWind;
  const tint=new T.Color();
  candidates.forEach(([x,y,z,k],i)=>{
    setInst(mesh,i,x-t.x0,y,z-t.z0,vhash(x,z,45)*6.28,k,k,k);
    mesh.setColorAt(i,tint.setScalar(.72+.45*vhash(x,z,46)));
  });
  mesh.castShadow=settings.quality!=='low';mesh.receiveShadow=true;
  stream.tileRoot.add(mesh);t.meshes.push(mesh);
}

function nzStreetTreeMaterial(){
  return asset('mat:street-tree',()=>{
    const mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
    mat.onBeforeCompile=treeWind;
    return mat;
  });
}
// OSM 树木和路灯按实测坐标实例化。地面道路优先，避让穿越车道的点。
function buildSurveyProps(t){
  const key=tileKey(t.ix,t.iz);
  const streets=game.track.streets;
  const items=[[],[],streets?.lamps(t.ix,t.iz)||[]];
  for(const d of game.track.details||[]){
    const data=d.tiles[key];
    if(data?.[3]?.length)surveyedCrossings(t,data[3]);
    if(data){items[1].push(...data[1]);if(!streets)items[2].push(...data[2])}
  }
  const survey=game.track.survey?.index;
  if(survey){
    const mapped=items[1].slice();
    for(const [x,z,h] of survey.trees(t.ix,t.iz)){
      if(mapped.some(p=>(x-p[0])**2+(z-p[1])**2<10)||cityBuildingReplaced(x,z))continue;
      items[1].push([x,z,h]);
    }
  }
  if(streets)buildNzSignals(t,streets);
  if(game.track.nation!=='nz')items[2]=streetFurniture(t,items[2]);
  t.lamps=[];
  const near=[];
  for(const kind of [1,2]){
    const points=items[kind],tree=kind===1;
    if(!points.length)continue;
    const geometry=tree?asset('geo:street-tree',()=>mergeGeo([
      [new T.CylinderGeometry(.12,.23,4,6),0x564134,xform(0,2,0)],
      [new T.IcosahedronGeometry(2.1,0),0x396043,xform(-.5,4.8,0,0,.6,0,.97,1.3,.95)],
      [new T.IcosahedronGeometry(1.85,0),0x588240,xform(.68,5.7,.1,0,1,0,.96,1.26,1)],
      [new T.IcosahedronGeometry(1.5,0),0x7a994b,xform(-.22,6.6,.24)]
    ])):asset('geo:lamp',()=>mergeGeo([
      [new T.CylinderGeometry(.065,.13,7.6,7),0x3a4754,xform(0,3.8,0)],
      [new T.CylinderGeometry(.18,.2,.75,7),0x485460,xform(0,.38,0)],
      [new T.BoxGeometry(.13,.14,1.9),0x485664,xform(0,7.53,.86)],
      [new T.BoxGeometry(.47,.18,1.17),0x2b323d,xform(0,7.53,1.94)],
      [new T.BoxGeometry(.39,.09,1.07),0xffffdd,xform(0,7.4,1.94)]
    ]));
    const material=tree?nzStreetTreeMaterial():asset('mat:street-lamp',()=>{
      const mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
      mat.onBeforeCompile=s=>{
        s.uniforms.night=cityLight.night;
        s.fragmentShader='uniform float night;\n'+s.fragmentShader.replace('#include <color_fragment>',
          '#include <color_fragment>\n totalEmissiveRadiance+=step(.87,diffuseColor.r)*night*vec3(6.,4.6,2.8);');
      };
      return mat;
    });
    const batch=new T.InstancedMesh(geometry,material,points.length);
    batch.position.set(t.x0,0,t.z0);
    let n=0;
    for(const [x,z,height,orientation] of points){
      if(game.track.land&&cityWaterAt(game.track.land,x,z))continue;
      if(!tree&&game.track.lotBeds?.some(b=>b.clearLamp?.(x,z)))continue;
      if(tree&&(survey?.match(x,z,5)||game.track.lotBeds?.some(b=>b.clearTree?.(x,z))))continue;
      if(cityBuildingReplaced(x,z))continue;
      if(t.streetPosts?.some(p=>(p.x-x)**2+(p.z-z)**2<(tree?4:.45)))continue;
      const margin=tree?.48:.21;
      let clear=true,yaw=0,best=Infinity;
      for(const i of samplesNear(x,z,34,near)){
        const j=nextInRoad(i);if(j<0)continue;
        const a=game.track.samples[i],b=game.track.samples[j],rd=game.track.roads[a.road];
        if(rd.boreEnds){
          // Lamp bases are placed at the terrain surface. Near a clipped
          // portal that can be the tunnel floor, even for a motorway light.
          if(rd.boreEnds.some(k=>{
            const s=game.track.samples[k],dx=x-s.p.x,dz=z-s.p.z;
            return Math.abs(dx*s.t.x+dz*s.t.z)<6&&Math.abs(dx*s.r.x+dz*s.r.z)<cityOuterHalfWidth(s)+1.5;
          })){clear=false;break}
          continue;
        }
        if(a.deck||a.level<-.9)continue;
        if(cityStripHitsBox(a,b,x,z,1,0,margin,margin)){clear=false;break}
        const vx=b.p.x-a.p.x,vz=b.p.z-a.p.z;
        const u=clamp(((x-a.p.x)*vx+(z-a.p.z)*vz)/(vx*vx+vz*vz||1),0,1);
        const dx=a.p.x+u*vx-x,dz=a.p.z+u*vz-z,dist=dx*dx+dz*dz;
        if(dist<best){best=dist;yaw=Math.atan2(dx,dz)}
      }
      if(!clear)continue;
      const scale=tree?(height?clamp(height/8,.57,1.9):.69+vhash(x,z,35)*.52):
        height>=2.5&&height<=24?height/7.6:1;
      const y=tileSurfaceHeight(t,x,z)-.18;
      yaw=orientation??yaw;
      const width=tree?scale:clamp(scale,.62,1.38);
      if(!tree)t.lamps.push(new T.Vector3(x+Math.sin(yaw)*1.94*width,y+7.4*scale,z+Math.cos(yaw)*1.94*width));
      setInst(batch,n++,x-t.x0,y,z-t.z0,tree?vhash(x,z,46)*6.28:yaw,width,scale,width);
      tileShade(t,x,z,.3,.3,1,0,tree?.33:.14);
    }
    if(!n){batch.dispose();continue}
    if(!tree)batch.name='Street lamps';
    batch.count=n;batch.castShadow=batch.receiveShadow=true;
    stream.tileRoot.add(batch);t.meshes.push(batch);
  }
}
function roadSignalSites(tile,streets,track,api){
  const near=[];
  return RallyRuntime.nzSignalSites(streets,tile,{
    segments(x,z){
      const lines=[];
      for(const i of citySamplesNear(x,z,55+track.spatial.maxSpan,near,track)){
        const j=nextInRoad(i,track);if(j<0)continue;
        const a=track.samples[i],b=track.samples[j],rd=track.roads[a.road];
        if(a.deck||rd.structure||rd.boreEnds||a.level<-.8)continue;
        lines.push({a,b,id:rd.id});
      }
      return lines;
    },
    outer:cityOuterHalfWidth,
    clear(x,z,lines){
      if(cityBuildingReplaced(x,z,null,null,track,api)||track.land&&cityWaterAt(track.land,x,z))return false;
      return !lines.some(({a,b})=>cityStripHitsBox(a,b,x,z,1,0,.2,.2));
    }
  },TILE);
}
function buildNzSignals(tile,streets){
  const track=game.track,sites=roadSignalSites(tile,streets,track,cityApi);
  if(!sites.length)return;
  for(const s of sites)s.ground=tileSurfaceHeight(tile,s.x,s.z);
  tile.streetPosts=sites.filter(s=>Number.isFinite(s.ground)&&Math.abs(s.ground-s.y)<4);
  if(!tile.streetPosts.length)return;
  const {x0,z0}=tile;
  const render={T,asset,mergeGeo,xform,
    setInst(mesh,i,x,y,z,yaw,sx,sy,sz){setInst(mesh,i,x-x0,y,z-z0,yaw,sx,sy,sz)},
    add(mesh){mesh.position.set(x0,0,z0);stream.tileRoot.add(mesh);tile.meshes.push(mesh)}};
  tile.signals=tile.streetPosts.filter(s=>!s.sign);
  RallyRuntime.nzSignMeshes(tile.streetPosts.filter(s=>s.sign),render);
  if(!tile.signals.length)return;
  tile.detachStops=RallyRuntime.nzAttachStops(track,tile.signals);
  tile.updateSignals=RallyRuntime.nzSignalMeshes(tile.signals,render);
  tile.updateSignals(game.race?.signalTime||0);
}
// 缺少实测灯位时，在建成区主路沿边缘布灯。每段按累计里程取点，避免受采样密度影响。
function streetFurniture(t,points){
  const cx=t.x0+TILE*.5,cz=t.z0+TILE*.5;
  const lamps=points.slice(),taken=[],blocks=[];
  for(let i=t.ix-1;i<=t.ix+1;i++)for(let j=t.iz-1;j<=t.iz+1;j++){
    const key=tileKey(i,j);
    for(const d of game.track.details||[])for(const p of d.tiles[key]?.[2]||[])taken.push(p);
    for(const b of game.track.blocks.get(key)||[])blocks.push(b);
  }
  if(!blocks.length)return lamps;
  for(const i of samplesNear(cx,cz,TILE*.5+32,[])){
    const a=game.track.samples[i],rd=game.track.roads[a.road],next=nextInRoad(i);
    if(next<0||rd.rank>5||rd.boreEnds||a.deck||a.level<-.4||a.w<5.5||a.road===game.track.tsukubaRoad)continue;
    const b=game.track.samples[next],step=38,d=Math.ceil((a.length-12)/step)*step+12;
    if(d>=b.length||b.length<=a.length)continue;
    const f=(d-a.length)/(b.length-a.length);
    for(const side of [-1,1]){
      if(a.w<12&&side<0)continue;
      const width=(lerp(cityOuterHalfWidth(a),cityOuterHalfWidth(b),f)+.9)*side;
      const x=lerp(a.p.x,b.p.x,f)+width*lerp(a.r.x,b.r.x,f);
      const z=lerp(a.p.z,b.p.z,f)+width*lerp(a.r.z,b.r.z,f);
      if(x<t.x0||x>=t.x0+TILE||z<t.z0||z>=t.z0+TILE)continue;
      if(taken.some(p=>(x-p[0])**2+(z-p[1])**2<13**2))continue;
      if(blocks.some(([bx,bz,w,h,,angle])=>{
        const dx=x-bx,dz=z-bz;
        if(Math.abs(dx)+Math.abs(dz)>w+h+5)return false;
        const c=Math.cos(angle),s=Math.sin(angle);
        return Math.abs(dx*c-dz*s)<w*.5+.5&&Math.abs(dx*s+dz*c)<h*.5+.5;
      }))continue;
      const point=[x,z,8,Math.atan2(-side*a.r.x,-side*a.r.z)];
      lamps.push(point);taken.push(point);
    }
  }
  return lamps;
}

// The Terrace / SH1 off-ramp. OSM footways 1471873852 and 1455678667
// cross four carriageways. Each pair of nodes describes one lined crossing.
// End the paint at the refuge and project short sections onto the actual decks.
function terraceCrossingLines(tile,pos,index){
  const samples=game.track.samples,segments=[];
  for(const i of samplesNear(165130,-22129,40,[])){
    const j=nextInRoad(i);
    if(j<0)continue;
    const a=samples[i],b=samples[j];
    if(Math.abs(a.p.y-30)<1.5)segments.push([a,b]);
  }
  function corner(x,z){
    let y=-Infinity;
    for(const [a,b] of segments)y=roadTri(x,z,a,b,a.w*.5,cityOuterHalfWidth(a),y,31.5,true);
    return Number.isFinite(y)?[x-tile.x0,y+.026,z-tile.z0]:null;
  }
  for(const [x,z,u,v] of [[165119.42,-22115.33,165126.8,-22135.9],
    [165128.1,-22136.85,165140.94,-22132.43]]){
    const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length;
    for(const side of [-1,1]){
      let previous=null;
      const steps=Math.ceil(length/.38);
      for(let i=0;i<=steps;i++){
        const t=i*length/steps;
        const edge=d=>corner(x+dx*t+dz*d,z+dz*t-dx*d);
        const l=edge(side*1.35-.075),r=edge(side*1.35+.075);
        if(!l||!r){previous=null;continue}
        const k=pos.length/3;
        pos.push(...l,...r);
        if(previous!==null)index.push(previous,k,previous+1,previous+1,k,k+1);
        previous=k;
      }
    }
  }
}

// 只在测绘的 crossing 节点附近标线。用实际路面三角形取高，陡坡和立交不跨层投射。
function surveyedCrossings(tile,points){
  const pos=[],index=[],seen=[],near=[];
  let terrace=false;
  for(const [x,z] of points){
    if(game.track.nation==='nz'&&x>165121&&x<165138&&z> -22137&&z< -22121&&
      [[165137.1,-22133.8],[165125.4,-22132.1],[165121.7,-22121.6],[165131.2,-22135.8]]
        .some(([u,v])=>Math.hypot(x-u,z-v)<.35)){
      if(!terrace)terraceCrossingLines(tile,pos,index);
      terrace=true;
      continue;
    }
    let best=2.2,span;
    for(const i of samplesNear(x,z,34,near)){
      const j=nextInRoad(i);
      if(j<0)continue;
      const a=game.track.samples[i],b=game.track.samples[j];
      if(a.level<-.8||a.deck||a.w<4)continue;
      const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,dist=Math.hypot(dx,dz);
      if(dist<.05)continue;
      const t=clamp(((x-a.p.x)*dx+(z-a.p.z)*dz)/(dist*dist),0,1);
      const cx=a.p.x+t*dx,cz=a.p.z+t*dz,error=Math.hypot(x-cx,z-cz);
      if(error>=best)continue;
      best=error;
      span={a,b,cx,cz,t,fx:dx/dist,fz:dz/dist};
    }
    if(!span)continue;
    const {a,b,cx,cz,t,fx,fz}=span;
    if(seen.some(p=>Math.hypot(cx-p[0],cz-p[1])<4.5))continue;
    seen.push([cx,cz]);
    const width=lerp(a.w,b.w,t),count=Math.floor((width-.5)/.87);
    const y=lerp(a.p.y,b.p.y,t),grade=(b.p.y-a.p.y)/Math.hypot(b.p.x-a.p.x,b.p.z-a.p.z);
    if(Math.abs(grade)>.19)continue;
    for(let i=0;i<count;i++){
      const offset=(i-(count-1)*.5)*.87,k=pos.length/3;
      for(const along of [-1.52,1.52])for(const side of [offset-.215,offset+.215]){
        const px=cx+fx*along+fz*side,pz=cz+fz*along-fx*side;
        const py=roadTri(px,pz,a,b,a.w*.5,cityOuterHalfWidth(a),-Infinity,y+.55,true);
        pos.push(px-tile.x0,(Number.isFinite(py)?py:y+grade*along)+.014,pz-tile.z0);
      }
      index.push(k,k+2,k+1,k+1,k+2,k+3);
    }
  }
  if(!pos.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);g.computeVertexNormals();
  const m=new T.Mesh(g,asset('mat:crossing',()=>new T.MeshLambertMaterial({color:0xe7e4d9,emissive:0x272724,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})));
  m.position.set(tile.x0,0,tile.z0);
  m.receiveShadow=true;tile.geos.push(g);tile.meshes.push(m);stream.tileRoot.add(m);
}
