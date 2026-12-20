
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
  const {samples:S,roadOf}=game.track,route=nav.route,half=.55;
  // 路床偏移与 210 路面同口径：城市图路号取模（≤6mm），旧漫游 3mm/路号。
  // 之前直接用 .003*s.road——城市图路号动辄几千（惠灵顿 1.5 万条路），导航带悬空数米，
  // 相机在带下方看就是一根插进天空的青色光柱，路口换路号还会上下跳。
  const ro=i=>game.track.cityMap?((roadOf?roadOf[i]:S[i].road)%7)*.001:S[i].road*.003;
  // 路线可能长达数十公里。相邻段共享端点截面，箭头只归其中一段。
  nav.mesh=new T.Group();
  const material=navRibbonMaterial();
  for(let start=0;start<route.length-1;){
    const {x:x0,z:z0}=nav.points[start],pos=[],idx=[];
    let end=start;
    for(;;end++){
      const p=nav.points[end],x=p.x-x0,z=p.z-z0,y=p.y+ro(route[end])+.055;
      const rx=half*Math.cos(nav.hd[end]),rz=-half*Math.sin(nav.hd[end]);
      const v=pos.length/3;
      pos.push(x-rx,y,z-rz,x+rx,y,z+rz);
      if(end===route.length-1||x*x+z*z>=512*512)break;
      idx.push(v,v+1,v+2,v+1,v+3,v+2);
    }
    for(let k=6+14*Math.ceil((start-6)/14);k<end&&k<route.length-6;k+=14){
      const p=nav.points[k],x=p.x-x0,z=p.z-z0,y=p.y+ro(route[k])+.065;
      const tx=Math.sin(nav.hd[k]),tz=Math.cos(nav.hd[k]),v=pos.length/3;
      pos.push(x-tx*1.3-tz*1.15,y,z-tz*1.3+tx*1.15,
               x-tx*1.3+tz*1.15,y,z-tz*1.3-tx*1.15,
               x+tx*1.7,y,z+tz*1.7);
      idx.push(v,v+1,v+2);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setIndex(idx);
    const mesh=new T.Mesh(g,material);
    mesh.position.set(x0,0,z0);
    mesh.renderOrder=5;
    nav.mesh.add(mesh);
    start=end;
  }
  game.stageGroup.add(nav.mesh);
}
function navRemoveRibbon(){
  if(!nav.mesh)return;
  game.stageGroup.remove(nav.mesh);
  for(const mesh of nav.mesh.children)mesh.geometry.dispose();
  nav.mesh=null;
}
