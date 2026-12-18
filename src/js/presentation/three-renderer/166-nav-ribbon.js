
// ========== 自由漫游：地面导航带（060 的渲染端） ==========
// 与地面行车线（455）同一套画法：贴车道中心 1.1 m 宽的条带，每 ~42 m 叠一个箭头。
// 冰青色 #2fd0d8——绿/红留给行车线刹车带，琥珀留给小地图目标色，一眼分清“跟着它走”。
// 路线是样点序列（含跨路口跳接，位置重合的退化三角形无碍）；换路线 / 换赛段就整条重建。
function navRibbonMaterial(){
  return asset('mat:nav-ribbon',()=>new T.MeshBasicMaterial({color:0x2fd0d8,transparent:true,opacity:.8,
    toneMapped:false,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));
}
function navBuildRibbon(){
  navRemoveRibbon();
  if(!nav.route||nav.route.length<2||!game.track)return;
  const {samples:S,roadOf}=game.track,route=nav.route,half=.55,pos=[],idx=[];let v=0;
  // 路床偏移与 210 路面同口径：城市图路号取模（≤6mm），旧漫游 3mm/路号。
  // 之前直接用 .003*s.road——城市图路号动辄几千（惠灵顿 1.5 万条路），导航带悬空数米，
  // 相机在带下方看就是一根插进天空的青色光柱，路口换路号还会上下跳。
  const ro=i=>game.track.cityMap?((roadOf?roadOf[i]:S[i].road)%7)*.001:S[i].road*.003;
  for(let k=0;k<route.length;k++){
    const p=nav.points[k],y=p.y+ro(route[k])+.055;
    const rx=half*Math.cos(nav.hd[k]),rz=-half*Math.sin(nav.hd[k]);
    pos.push(p.x-rx,y,p.z-rz,p.x+rx,y,p.z+rz);
    if(k<route.length-1){idx.push(v,v+1,v+2,v+1,v+3,v+2)}
    v+=2;
  }
  for(let k=6;k<route.length-6;k+=14){ // 沿途箭头：指向前方（顺切向）
    const p=nav.points[k],tx=Math.sin(nav.hd[k]),tz=Math.cos(nav.hd[k]),y=p.y+ro(route[k])+.065;
    pos.push(p.x-tx*1.3-tz*1.15,y,p.z-tz*1.3+tx*1.15,
             p.x-tx*1.3+tz*1.15,y,p.z-tz*1.3-tx*1.15,
             p.x+tx*1.7,y,p.z+tz*1.7);
    idx.push(v,v+1,v+2);v+=3;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));
  g.setIndex(idx);
  nav.mesh=new T.Mesh(g,navRibbonMaterial());
  nav.mesh.renderOrder=5;nav.mesh.frustumCulled=false;
  game.stageGroup.add(nav.mesh);
}
function navRemoveRibbon(){
  if(!nav.mesh)return;
  game.stageGroup.remove(nav.mesh);
  nav.mesh.geometry.dispose();
  nav.mesh=null;
}
