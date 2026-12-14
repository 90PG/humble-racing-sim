// 检查点门：门柱 / 红色底座 / 横幅（贴图按门序号缓存）/ 横幅两端立体红端帽（高出横幅上沿），相机做包围盒避让
function buildGateChunk(ctx,i){
  const s=game.track.samples[game.track.checkpoints[i].index],W=game.track.width,g=new T.Group();g.position.copy(s.p);g.rotation.y=Math.atan2(s.t.x,s.t.z);
  const postMat=asset('mat:gatePost',()=>new T.MeshStandardMaterial({color:0xeeeeE5,roughness:.55})),red=asset('mat:gateFoot',()=>new T.MeshStandardMaterial({color:0xef4438,roughness:.6}));
  for(const side of[-1,1]){const post=new T.Mesh(asset('geo:gatePost',()=>new T.BoxGeometry(.22,4,.22)),postMat);post.position.set(side*(W*.5+.65),2,0);post.castShadow=true;g.add(post);const foot=new T.Mesh(asset('geo:gateFoot',()=>new T.BoxGeometry(.65,.25,.65)),red);foot.position.set(side*(W*.5+.65),.13,0);g.add(foot)}
  const top=new T.Mesh(asset('geo:gateTop'+W,()=>new T.BoxGeometry(W+1.7,.8,.18)),asset('mat:gateBanner'+i+game.stageDef.id,()=>new T.MeshStandardMaterial({map:bannerTexture(i===0?(game.stageDef.startGateOnly?'SUZUKA CIRCUIT':'START'):i===6?'FINISH':'CHECK '+i),roughness:.6})));top.position.y=3.8;g.add(top);
  for(const side of[-1,1]){const cap=new T.Mesh(asset('geo:gateCap',()=>new T.BoxGeometry(.34,1.3,.3)),red);cap.position.set(side*(W*.5+.85),3.95,0);cap.castShadow=true;g.add(cap)}
  const padding=new T.Vector3(.24,.55,.48);
  g.userData.cameraBounds=g.children.map(mesh=>{const bg=mesh.geometry;if(!bg.boundingBox)bg.computeBoundingBox();const b=bg.boundingBox.clone().translate(mesh.position);b.min.sub(padding);b.max.add(padding);return b});
  g.userData.sin=s.t.x;g.userData.cos=s.t.z;g.userData.chunk=ctx.k;ctx.group.add(g);game.track.gates.push(g);
}
// 一块的完整构建（生成器：在热点循环里按截止时间让出主线程）
// 漫游：每条路自带场景补丁（scn），块级配置取块首样点所属路——城市街不摆树、峠道钢护栏 + 弯道箭头等
function* buildChunk(ctx){
  const st=game.stageDef,scn=game.track.roam?Object.assign({},st.scn,roamPatch(ctx)):st.scn,e=st.venue?.edge||scn.edge,km=st.km,props=scn.props||[];
  ctx.started=true;ctx.born=performance.now();stream.chunkRoot.add(ctx.group);
  if(game.track.cityMap){
    buildCityTunnels(ctx);
    streamAddObstacles(ctx);
  }
  yield* buildRoadChunk(ctx);
  yield* buildDeckChunk(ctx);
  if(roadsHidden)applyRoadsHidden(ctx.group); // 调试隐藏路面：块建完统一套用（含 cityMap 早退分支之前）
  if(game.track.cityMap){
    yield* buildCityRingRails(ctx);
    streamAddObstacles(ctx);
    return;
  }
  game.track.checkpoints.forEach((cp,i)=>{if((st.venue||st.startGateOnly)&&i!==0)return;if(game.track.loop&&i===game.track.checkpoints.length-1)return;if(Math.min(game.track.chunks-1,Math.floor(cp.index/LONG_CHUNK))===ctx.k)buildGateChunk(ctx,i)});
  if(!st.venue&&!e?.post&&!e?.continuous&&!(game.track.roam&&!e))buildArrowPostsChunk(ctx);
  if(props.includes('yurts'))yield* chunkYurts(ctx,perChunk(2,km));
  if(props.includes('village'))yield* chunkVillage(ctx,game.track.roam?1:perChunk(2,km));
  if(props.includes('huts'))yield* chunkHuts(ctx,game.track.roam?1:perChunk(5,km));
  if(props.includes('mesa'))yield* chunkMesas(ctx,perChunk(22,km),perChunk(12,km));
  if(scn.poles)yield* buildPolesChunk(ctx);
  if(e){if(e.post)yield* buildEdgePostsChunk(ctx,e);if(e.rail)yield* buildGuardrailChunk(ctx,e)}
  if(!st.venue&&!game.track.roam&&!e?.continuous)yield* buildChevronsChunk(ctx);
  if(scn.crowd)yield* chunkSpectators(ctx,perChunk(scn.crowd,km));
  if(props.includes('herds'))yield* chunkHerds(ctx,game.track.roam?.5:perChunk(6,km));
  yield* chunkTrees(ctx,circuitForestOptions(scn));
  if((scn.treeType||'pine')==='bamboo')yield* chunkGrove(ctx,{key:'b',trunkC:scn.trunk,leafC:scn.tint,leafC2:scn.crown2,hMin:7.5,hMax:12,trunkR:.062,ratio:.085,sy:.7,spread:.55,minD:3.8,tilt:.05,ts:[.52,.72,.9],sizes:[1,.85,.62],scatter:.16},scn.trees,180);
  if(props.includes('birch'))yield* chunkGrove(ctx,{key:'w',trunkC:0xd9d6cc,leafC:0xb9c6c4,leafC2:0x9fb0ae,hMin:6.5,hMax:10.5,trunkR:.075,ratio:.16,sy:.85,spread:.5,minD:3.8,tilt:.07,ts:[.55,.72,.86,.96],sizes:[1,.9,.75,.55],scatter:.3},230,180);
  yield* chunkRocks(ctx,scn);
  if(scn.bushes)yield* chunkBushes(ctx,scn);
  yield* chunkGrass(ctx,scn);
  streamAddObstacles(ctx);
  if(demo.line&&demo.line.n===game.track.count)buildLineGuideChunk(ctx);
}
// 最佳行车线地面标注：按块铺一条半透明细带，一直显示在路面上（走线在进场时已整条算好，块建好就铺）
// 读当前的制动提示颜色，已建好的块由 455 更新顶点。
function buildLineGuideChunk(ctx){
  const line=demo.line,{samples}=game.track,half=.4,red=lineGuideRed(),pos=[],col=[],idx=[];
  if(ctx.guide){
    ctx.group.remove(ctx.guide);
    ctx.guide.geometry.dispose();
    stream.guides=stream.guides.filter(g=>g!==ctx.guide);
    ctx.geos=ctx.geos.filter(g=>g!==ctx.guide.geometry);
  }
  for(let i=ctx.a;i<=ctx.b;i++){
    const s=samples[i],y=s.p.y+.05,t=red?red[i]:0;
    pos.push(line.qx[i]-s.r.x*half,y,line.qz[i]-s.r.z*half,line.qx[i]+s.r.x*half,y,line.qz[i]+s.r.z*half);
    guideCol(t,col);guideCol(t,col);
  }
  for(let i=ctx.a;i<ctx.b;i++){const k=(i-ctx.a)*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));
  g.setAttribute('color',new T.BufferAttribute(new Float32Array(col),3));
  g.setIndex(idx);ctx.geos.push(g);
  // polygonOffset 必须比路面（-2,-2）更靠前：路面把自身深度往近处拉 2 个量化单位，5 cm 的几何高度
  // 在 ~150 m 外折算成深度后不足 2 个单位，行车线会从那里开始被路面"淹没"（实测断线位置与之一致）
  const mesh=new T.Mesh(g,asset('mat:lineGuide',()=>new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.62,depthWrite:false,side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})));
  mesh.renderOrder=4;
  mesh.userData.guideStart=ctx.a;
  mesh.userData.roadDeck=1;if(roadsHidden)mesh.visible=false; // 行车线随路面一起藏（guideDirty 重建会走到这里）
  ctx.guide=mesh;ctx.guideDirty=false;stream.guides.push(mesh);ctx.group.add(mesh);
  // 橡胶线条带（476）：与行车线同生命周期（guideDirty 重建时一起重建）
  if(!ctx.rubberStrip){
    ctx.rubberStrip=rubberStripFromRange(ctx.a,ctx.b,m=>ctx.group.add(m));
    ctx.geos.push(ctx.rubberStrip.mesh.geometry);
    ctx.rubberStrip.mesh.userData.roadDeck=1;if(roadsHidden)ctx.rubberStrip.mesh.visible=false;
  }
}
