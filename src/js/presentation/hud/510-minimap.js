let miniMapZoom=1;
const MINI_ZOOM_MIN=.5,MINI_ZOOM_MAX=3;
function bindMiniMapZoom(){
  const canvas=$('map'),out=$('map-zoom-out'),inButton=$('map-zoom-in');
  function set(value){
    miniMapZoom=clamp(value,MINI_ZOOM_MIN,MINI_ZOOM_MAX);
    out.disabled=miniMapZoom<=MINI_ZOOM_MIN;
    inButton.disabled=miniMapZoom>=MINI_ZOOM_MAX;
  }
  for(const [button,factor] of [[out,1/1.42],[inButton,1.42]]){
    button.addEventListener('click',event=>{event.stopPropagation();set(miniMapZoom*factor)});
  }
  canvas.addEventListener('wheel',event=>{
    if(!game.race||game.race.state==='title')return;
    event.preventDefault();
    const pixels=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?canvas.clientHeight:1);
    set(miniMapZoom*Math.exp(-pixels*.002));
  },{passive:false});
  set(1);
}

const MAP_COLOR={roadEdge:'#0e161c',major:'#d8d2c0',minor:'#9aa4a8',lane:'#5d666c',gravel:'#a89268',deck:'#f2efe6',deckEdge:'#3d4750',target:'#f6c976',passed:'#93c8a6',player:'#fff8e9',ghost:'#8ed0dc',poi:'#8ed0dc'};
// 道路层级（tokyo_asset_guide.md §1）：高架 deck > 主干(宽≥9) > 次干(≥7) > 支线；砂石偏土色。
// 三块地图（总览 / 驾驶图 / 大地图 511）共用同一套语义——图上的粗细亮暗=现实里的路权
function roadClassAt(s){
  if(s.deck)return{c:MAP_COLOR.deck,k:1.18,deck:true};
  if(s.surf==='gravel')return{c:MAP_COLOR.gravel,k:.66};
  const w=s.w||game.track.width;
  if(w>=9)return{c:MAP_COLOR.major,k:1};
  if(w>=7)return{c:MAP_COLOR.minor,k:.8};
  return{c:MAP_COLOR.lane,k:.62};
}
// 把普通赛段的半径查询结果按连续样点分段。
function mapRuns(idx,visit){
  let i=0;
  while(i<idx.length){
    let j=i;
    while(j+1<idx.length&&idx[j+1]===idx[j]+1)j++;
    visit(idx[i],idx[j]);
    i=j+1;
  }
}
function mapDiamond(ctx,x,y,radius,color){
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.moveTo(x,y-radius);
  ctx.lineTo(x+radius,y);
  ctx.lineTo(x,y+radius);
  ctx.lineTo(x-radius,y);
  ctx.closePath();
  ctx.fill();
}

function paintRoamWater(ctx,map,scale){
  for(const water of ROAM.lakes){
    ctx.beginPath();
    if(water.shore){
      water.shore.forEach(([x,z],i)=>{
        const p=map({x,z});
        if(i===0)ctx.moveTo(p.x,p.y);
        else ctx.lineTo(p.x,p.y);
      });
      ctx.closePath();
    }else{
      const p=map(water);
      ctx.ellipse(p.x,p.y,water.rx*scale,water.rz*scale,0,0,2*Math.PI);
    }
    ctx.fillStyle='#183f4f';
    ctx.fill();
    ctx.strokeStyle='#416875';
    ctx.lineWidth=1.2;
    ctx.stroke();
  }
}

// 同一条路按实际样点连线。跨路连接只取焊接过的路口。
function roamMapNetwork(world,indexes,map,inFocus){
  const {samples,junctions}=world;
  const paths={rail:new Path2D(),other:new Path2D(),local:new Path2D(),major:new Path2D(),deck:new Path2D()};
  const last={};
  function add(key,a,b){
    const path=paths[key],p=map(samples[b].p);
    if(last[key]!==a){
      const start=map(samples[a].p);
      path.moveTo(start.x,start.y);
    }
    path.lineTo(p.x,p.y);
    last[key]=b;
  }
  for(const a of indexes){
    const s=samples[a],rd=ROAM_ROADS[s.road];
    const b=a<rd._end?a+1:rd.loop?rd._start:-1;
    if(b<0)continue;
    const key=rd.scn?.rail?'rail':!inFocus(s)?'other':s.deck?'deck':rd.w>=9?'major':'local';
    add(key,a,b);
  }
  for(const {a,b} of junctions){
    const s=samples[a],t=samples[b];
    if(!inFocus(s)||!inFocus(t)||ROAM_ROADS[s.road].scn?.rail||ROAM_ROADS[t.road].scn?.rail)continue;
    add(s.deck&&t.deck?'deck':Math.min(s.w,t.w)>=9?'major':'local',a,b);
  }
  return paths;
}

function paintRoamMapNetwork(ctx,paths,overview){
  const styles=overview?[
    ['rail','#586d78',.9,[2,3]],['local','#758991',1.1,[]],
    ['major','#c4c6b5',1.8,[]],['deck','#bacbd4',2.2,[]]
  ]:[
    ['rail','#617982',1.7,[4,5]],['other','#718892',2.3,[6,5]],
    ['local','#a0afb0',3.2,[]],['major','#d1d2c2',4.6,[]],['deck','#d7e5e8',5,[]]
  ];
  ctx.lineJoin='round';
  ctx.lineCap='round';
  for(const [key,color,width,dash] of styles){
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.setLineDash(dash);
    ctx.stroke(paths[key]);
  }
  ctx.setLineDash([]);
}

// World-space paths use the same transform as the trail map. Only the
// next stretch is drawn on the handlebar map, even on cross-city rides.
function paintRide(ctx,ride,scale,mini){
  const {points,index}=ride;
  ctx.save();ctx.setLineDash([]);ctx.lineCap='round';ctx.lineJoin='round';
  const end=mini?Math.min(index+500,points.length):points.length;
  for(let i=index;i<end-1;){
    const climb=points[i+1].climb;
    ctx.beginPath();ctx.moveTo(points[i].x,points[i].z);
    do{const p=points[++i];ctx.lineTo(p.x,p.z)}while(i<end-1&&points[i+1].climb===climb);
    ctx.strokeStyle='#152333';ctx.lineWidth=8/scale;ctx.stroke();
    ctx.strokeStyle=climb?'#ffbb50':'#50ffe0';ctx.lineWidth=5/scale;ctx.stroke();
  }
  // A leading dot and chevrons distinguish out-and-back legs.
  let last=points[index].m;
  for(let i=index+1;i<end;i++){
    const p=points[i];
    if((p.m-last)*scale<60)continue;
    const prev=points[i-1],a=Math.atan2(p.z-prev.z,p.x-prev.x);
    ctx.save();ctx.translate(p.x,p.z);ctx.rotate(a);ctx.scale(1/scale,1/scale);
    ctx.beginPath();ctx.moveTo(-3,-3.5);ctx.lineTo(2,0);ctx.lineTo(-3,3.5);
    ctx.strokeStyle='#162937';ctx.lineWidth=2.1;ctx.stroke();ctx.restore();
    last=p.m;
  }
  const goal=points[Math.min(end-1,index+Math.max(3,Math.ceil(17/scale)))];
  ctx.beginPath();ctx.arc(goal.x,goal.z,4/scale,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
  ctx.restore();
}
function rideCue(ctx,w,trail,progress){
  let message='';
  if(progress){
    const {off,done,remaining,climb,next,distance}=progress;
    message=off?t('mtb.off'):done?t('mtb.complete'):(climb?'↑ ':'↓ ')+(remaining/1000).toFixed(2)+' km'+
      (next?' · '+Math.round(distance)+' m → '+next:'');
    if(done)nav.ride=null;
  }
  if(trail&&trail.distance<2){
    const forward=Math.cos(game.car.yaw-trail.yaw)>=0;
    const hazards=trail.trail.features;
    let gap=32,kind;
    for(const f of hazards){
      const d=forward?f.start-trail.metres:trail.metres-f.start-f.span;
      if(d>=-f.span&&d<gap){gap=d;kind=f.kind}
    }
    if(kind)message=t('mtb.'+kind)+' · '+Math.max(0,Math.round(gap))+' m';
  }
  if(!message)return;
  const width=Math.min(ctx.measureText(message).width,w-42);
  ctx.fillStyle='#102331ef';ctx.fillRect(12,43,width+18,27);
  ctx.fillStyle='#ffda89';ctx.fillText(message,21,47,width);
}
function buildRoamMap(){
  const c=$('map'),ctx=c.getContext('2d'),w=c.width,h=c.height;
  const compass=game.track.cityMap?$('map-compass'):null;
  let previousYaw;
  const world={samples:game.track.samples,junctions:game.track.roamJunctions},S=world.samples;
  const centerX=w*.5,centerY=h*.57;
  // —— 世界坐标 Path2D 缓存（2026-12-13 夜跑性能实测）：路网/水面/导航带按世界坐标烘焙一次，
  // 逐帧只 setTransform（平移旋转缩放都是线性变换，正好一步投影）+stroke。此前每帧 samplesNear+
  // sort+5 个 Path2D+数千 lineTo+每样点一个 {x,y}（大阪 ~3000 样点/帧 ≈750KB 垃圾），把主 GC 逼成
  // 每 ~2s 一次 650ms 全堆扫描——帧率被 GC 钉死在 17-20。缓存 150m 内复用，跨 150m/换层/重算才重建
  let cache={x:1e9,z:1e9,reach:0,layer:'',zoom:0,route:null};
  let net=null,water=null,route=null,parkPaths=null;
  const NET_STYLES=[['rail','#617982',1.7,[4,5]],['other','#718892',2.3,[6,5]],
    ['local','#a0afb0',3.2,[]],['major','#d1d2c2',4.6,[]],['deck','#d7e5e8',5,[]]];
  const buildWaterWorld=()=>{
    const fill=new Path2D();
    for(const water of ROAM.lakes){
      if(water.shore){
        fill.moveTo(water.shore[0][0],water.shore[0][1]);
        for(let i=1;i<water.shore.length;i++)fill.lineTo(water.shore[i][0],water.shore[i][1]);
        fill.closePath();
      }else fill.ellipse(water.x,water.z,water.rx,water.rz,0,0,2*Math.PI);
    }
    return fill;
  };
  const curLayer=()=>{
    const s=S[clamp(game.car.trackIndex,0,game.track.count)];
    return {sign:!!s.deck,y:s.p.y,key:(s.deck?'D':'G')+Math.round(s.p.y/6)};
  };
  const rebuild=(cx,cz,reach,layer)=>{
    cache={x:cx,z:cz,reach,layer,zoom:miniMapZoom,route:nav.active?nav.route:null};
    const L=curLayer();
    const inFocus=sm=>Math.abs(sm.p.y-L.y)<3||!!sm.deck===L.sign;
    const list=samplesNear(cx,cz,reach,mapTmp).sort((a,b)=>a-b);
    // map=p=>({x:p.x,y:p.z})：把世界 (x,z) 喂给 Path2D（roamMapNetwork 的 lineTo 用返回值的 .y 装屏幕纵轴，
    // 世界坐标缓存里那根轴就是 z）。只在世界坐标缓存重建时跑（每 ~150m 一次），逐帧零分配
    net=roamMapNetwork(world,list,p=>({x:p.x,y:p.z}),inFocus);
    parkPaths=game.track.park?.contains(cx,cz,reach+200)?makaraMapPaths(game.track.park,cx,cz,reach+200):null;
    if(nav.active&&nav.route){
      const visible=new Path2D(),other=new Path2D(),path=nav.route;
      let prev=null;
      for(let k=0;k+1<path.length;k++){
        const a=S[path[k]],b=S[path[k+1]];
        const target=inFocus(a)&&inFocus(b)?visible:other;
        if(target!==prev)target.moveTo(nav.points[k].x,nav.points[k].z);
        target.lineTo(nav.points[k+1].x,nav.points[k+1].z);
        prev=target;
      }
      route={visible,other};
    }else route=null;
  };
  return()=>{
    const yaw=game.car.yaw,{x,z}=game.car.position,sin=Math.sin(yaw),cos=Math.cos(yaw);
    const inPark=game.car.spec?.bicycle&&game.track.park?.contains(x,z);
    const scale=w/(inPark?95:430)*miniMapZoom;
    if(compass&&yaw!==previousYaw){
      // +Z points south in world coordinates; at yaw 0 the top of the map is south.
      compass.style.setProperty('--map-angle',(yaw+Math.PI)+'rad');
      previousYaw=yaw;
    }
    const reach=Math.ceil(Math.hypot(w*.5,h*.57)/scale+24);
    const layer=curLayer().key;
    const s=S[clamp(game.car.trackIndex,0,game.track.count)]; // 当前样点：inFocus 基准 + 底部路名牌
    if(!water)water=buildWaterWorld();
    if(!net||Math.hypot(x-cache.x,z-cache.z)>150||reach>cache.reach+40||cache.layer!==layer||cache.zoom!==miniMapZoom||(nav.route||null)!==cache.route)
      rebuild(x,z,reach,layer);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,w,h);
    // 世界→屏幕：x'=(-cos·dx+sin·dz)·scale+centerX, y'=(-sin·dx-cos·dz)·scale+centerY（与旧 map() 逐点等价）。
    // 路网/水面/导航带 Path2D 全是绝对世界坐标，平移项必须扣掉「旋转+缩放后的车位置」——此前 e/f
    // 只放 centerX/centerY，±18 万米的绝对坐标画出来落在画布外十几万像素（小地图只剩玩家箭头没有路网）
    ctx.setTransform(-cos*scale,-sin*scale,sin*scale,-cos*scale,
      centerX+cos*scale*x-sin*scale*z,centerY+sin*scale*x+cos*scale*z);
    ctx.lineJoin='round';
    ctx.fillStyle='#183f4f';
    ctx.fill(water);
    ctx.strokeStyle='#416875';
    ctx.lineWidth=1.2/scale;
    ctx.stroke(water); // fill/stroke 同一路径=湖岸描边，与旧口径一致
    for(const [key,color,width,dash] of NET_STYLES){
      ctx.strokeStyle=color;
      ctx.lineWidth=width/scale;
      ctx.setLineDash(dash.map(d=>d/scale));
      ctx.stroke(net[key]);
    }
    drawNzWorks(ctx,x,z,reach,scale);
    if(parkPaths)strokeMakaraMap(ctx,parkPaths,scale,2.3);
    const ride=game.car.spec?.bicycle&&nav.ride;
    const progress=ride&&game.track.park?.advanceRide(ride,x,z);
    if(ride)paintRide(ctx,ride,scale,true);
    if(route){
      ctx.setLineDash([]);
      ctx.strokeStyle=MAP_COLOR.roadEdge;
      ctx.lineWidth=8.5/scale;
      ctx.stroke(route.visible);
      ctx.strokeStyle=MAP_COLOR.target;
      ctx.lineWidth=5.8/scale;
      ctx.stroke(route.visible);
      ctx.strokeStyle='#9f865a';
      ctx.setLineDash([4/scale,4/scale]);
      ctx.lineWidth=2.6/scale;
      ctx.stroke(route.other);
      ctx.setLineDash([]);
    }
    ctx.setTransform(1,0,0,1,0,0);

    ctx.font='600 17px sans-serif';
    ctx.textBaseline='top';
    ctx.textAlign='left';
    const rd=ROAM_ROADS[s.road],trail=parkPaths&&game.track.park.nearest(x,z,3,game.car.refY);
    const label=trail&&Math.abs(game.car.refY-trail.y)<2?
      (trail.trail.grade?'G'+trail.trail.grade+' · ':'')+trail.name+(trail.trail.provisional?' *':''):
      nzWorksLabel()||((s.deck?t('minimap.deck'):'')+trName(rd.label));
    const labelWidth=Math.min(ctx.measureText(label).width,compass?w*.43-30:w-30);
    ctx.fillStyle='#182830';
    ctx.fillRect(12,12,labelWidth+18,27);
    ctx.fillStyle='#e3ecec';
    ctx.fillText(label,21,16,labelWidth);
    if(game.car.spec?.bicycle)rideCue(ctx,w,trail,progress);
    ctx.save();ctx.translate(centerX,centerY);
    ctx.beginPath();
    ctx.moveTo(0,-12);ctx.lineTo(7,8);ctx.lineTo(0,5);ctx.lineTo(-7,8);ctx.closePath();
    ctx.fillStyle=MAP_COLOR.player;ctx.strokeStyle=MAP_COLOR.roadEdge;ctx.lineWidth=2;
    ctx.stroke();ctx.fill();
    ctx.restore();
  };
}
// 弯道箭头（tokyo_asset_guide.md §2）：chevron 沿路线切向，琥珀色；world map 坐标系里 rotate(atan2(tz,tx)) 后画朝 +x 的 "»"
function mapChevron(ctx,x,y,tx,tz,s){
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(Math.atan2(tz,tx));
  ctx.scale(s,s);
  ctx.strokeStyle=MAP_COLOR.target;
  ctx.lineWidth=2.6;
  ctx.lineCap='round';
  ctx.beginPath();
  ctx.moveTo(-3.5,-5.5);
  ctx.lineTo(2.5,0);
  ctx.lineTo(-3.5,5.5);
  ctx.stroke();
  ctx.restore();
}

// 普通赛段保留弯道提示与检查点，东京按道路连接和玩家高程绘制。
let drawMap,drawOverview,cameraMode=0,mapTmp=[],ovRoute=null,ovRouteRef=null;
function buildMap(){
  $('map-compass').classList.toggle('hidden',!game.track.cityMap);
  if(game.track.roam)return buildRoamMap();
  const c=$('map'),x=c.getContext('2d'),w=c.width,h=c.height,st=game.stageDef,S=game.track.samples,n=game.track.count,wht=new T.Color(0xffffff);
  const col=sf=>'#'+new T.Color((st.road&&st.road[sf]!=null?st.road[sf]:st.road[st.baseSurf])||0xb3a891).lerp(wht,.5).getHexString(),colorAt=i=>col(game.track.surface(i,0));
  // 窗半径：长赛段 360 m 只看眼前弯道；环线 150 m 放大近旁走线（整程方位交给全局地图）。半径决定 px/m，
  // 而路面线宽是固定像素，所以两种模式下图上路面宽都接近真实车宽的量级。
  const baseRadius=game.track.long?360:150;
  const arrow=(mx,my,yaw,scale)=>{x.save();x.translate(mx,my);x.rotate(Math.atan2(Math.cos(yaw),Math.sin(yaw)));x.scale(scale,scale);x.fillStyle=game.car.distance>game.track.width*.5-1.35?MAP_COLOR.target:MAP_COLOR.player;x.strokeStyle=MAP_COLOR.roadEdge;x.lineWidth=2;x.beginPath();x.moveTo(11,0);x.lineTo(-8,7);x.lineTo(-5,0);x.lineTo(-8,-7);x.closePath();x.fill();x.stroke();x.restore()};
  const ghostDot=map=>{if(game.ghost&&game.ghost.root.visible){const m=map(game.ghost.root.position);mapDiamond(x,m.x,m.y,6,MAP_COLOR.ghost)}};
  // 比赛对手小点（465）：按各自涂装上色、随车头朝向；只画比赛模式（rivals 非空）
  const rivalDot=(mx,my,yaw,color)=>{x.save();x.translate(mx,my);x.rotate(Math.atan2(Math.cos(yaw),Math.sin(yaw)));x.fillStyle=color;x.strokeStyle=MAP_COLOR.roadEdge;x.lineWidth=1.6;x.beginPath();x.moveTo(0,-6.5);x.lineTo(4.6,4.6);x.lineTo(0,2.4);x.lineTo(-4.6,4.6);x.closePath();x.fill();x.stroke();x.restore()};
  // 弯道事件：驾驶图箭头的数据源。漫游只认「不跨路」的事件（路口航向突跳不算弯）
  const corners=cornerEvents(.52);
  return()=>{
    x.clearRect(0,0,w,h);x.lineJoin='bevel';x.lineCap='square';
    // 主图车头朝上：画布绕窗口中心（车所在处）旋转 yaw-π，路面 / 检查点 / 起点 / 幽灵随图一起转，箭头叠加后恒指上方
    const R=baseRadius/miniMapZoom,cx=game.car.position.x,cz=game.car.position.z,ms=w/(R*2),map=p=>({x:w*.5+(p.x-cx)*ms,y:h*.5+(p.z-cz)*ms});
    const idx=samplesNear(cx,cz,R,mapTmp);idx.sort((a,b)=>a-b);
    const carRoad=S[clamp(game.car.trackIndex,0,n)].road;
    x.save();x.translate(w*.5,h*.5);x.rotate(game.car.yaw-Math.PI);x.translate(-w*.5,-h*.5);
    // ① 底层：全部路按层级弱化（包边 + 分级芯色）；run 在断口 / 跨路处断开
    mapRuns(idx,(a,b)=>{
      let pth=new Path2D(),sf=colorAt(a),cl=roadClassAt(S[a]);
      for(let k=a;k<=b;k++){const m=map(S[k].p),cls=roadClassAt(S[k]);
        if(cls.c!==cl.c){x.strokeStyle=MAP_COLOR.roadEdge;x.lineWidth=8*cl.k;x.stroke(pth);x.strokeStyle=sf;x.lineWidth=6*cl.k;x.stroke(pth);pth=new Path2D();pth.moveTo(m.x,m.y);sf=colorAt(k);cl=cls}
        else pth.lineTo(m.x,m.y)}
      x.strokeStyle=MAP_COLOR.roadEdge;x.lineWidth=8*cl.k;x.stroke(pth);x.strokeStyle=sf;x.lineWidth=6*cl.k;x.stroke(pth);
    });
    // ② 高亮赛道路段
    const hi=road=>mapRuns(idx,(a,b)=>{
      let started=false,pth=null;
      for(let k=a;k<=b;k++){
        if(S[k].road!==road){if(pth){x.strokeStyle=MAP_COLOR.roadEdge;x.lineWidth=10;x.stroke(pth);x.strokeStyle=MAP_COLOR.target;x.lineWidth=7;x.stroke(pth);pth=null}started=false;continue}
        const m=map(S[k].p);
        if(!started){pth=new Path2D();pth.moveTo(m.x,m.y);started=true}
        else if(pth)pth.lineTo(m.x,m.y);
      }
      if(pth){x.strokeStyle=MAP_COLOR.roadEdge;x.lineWidth=10;x.stroke(pth);x.strokeStyle=MAP_COLOR.target;x.lineWidth=7;x.stroke(pth)}
    });
    hi(carRoad);
    // ③ 弯道箭头：前方弯道 apex 前 2 枚 chevron（顺切向），只在当前路 / 导航路上出现
    const carLen=S[clamp(game.car.trackIndex,0,n)].length;
    for(const e of corners){
      const ap=S[e.apex];
      if(ap.length<=carLen+14)continue;
      if(ap.length-carLen>R*1.15)continue;
      for(const o of[-4,-11]){
        const i=clamp(e.apex+o,0,n),s=S[i];
        if(Math.abs(s.length-ap.length)>90)continue;
        const m=map(s.p);
        mapChevron(x,m.x,m.y,s.t.x,s.t.z,1);
      }
    }
    game.track.checkpoints.forEach((cp,i)=>{if(i===0)return;const p=S[Math.min(cp.index,n)].p;if((p.x-cx)**2+(p.z-cz)**2>R*R)return;const m=map(p);mapDiamond(x,m.x,m.y,i===6?8:5,i<game.race.nextCp?MAP_COLOR.passed:MAP_COLOR.target)});
    const sm=map(S[0].p);if((sm.x-w*.5)**2+(sm.y-h*.5)**2<(w*.5)**2)for(let gx=0;gx<2;gx++)for(let gy=0;gy<2;gy++){x.fillStyle=(gx+gy)%2?'#14161a':'#f2efe6';x.fillRect(sm.x-5+gx*5,sm.y-5+gy*5,5,5)}
    ghostDot(map);
    if(game.rivals)for(const r of game.rivals.list){const m=map(r.car.root.position);rivalDot(m.x,m.y,r.car.yaw,r.color)}
    arrow(w*.5,h*.5,game.car.yaw,1);
    x.restore();
  };
}
// 全国漫游的总览和暂停地图共用北向视幅、路网分层和车头方向。
const MAP_HOME_WIDTH=5000,MAP_BACKGROUND='#202e34';
// National land silhouettes are independent of the streamed road window.
const nationLandPaths=new Map();
function paintNationMapLand(ctx,project,scale){
  const nation=game.track.nation,world=NATIONS[nation];
  if(!world)return;
  let paths=nationLandPaths.get(nation);
  if(!paths){
    const nz=nation==='nz';
    const rings=nz?NZ_MAP_LAND:world.cfg.index.flatMap(region=>region.outline||[]);
    const land=new Path2D();
    paths=[];
    for(const ring of rings){
      if(ring.length<6)continue;
      const path=nz?land:new Path2D();
      path.moveTo(ring[0],ring[1]);
      for(let i=2;i<ring.length;i+=2)path.lineTo(ring[i],ring[i+1]);
      path.closePath();
      if(!nz)paths.push(path);
    }
    if(nz)paths.push(land);
    nationLandPaths.set(nation,paths);
  }
  const origin=project({x:0,z:0});
  ctx.save();
  ctx.translate(origin.x,origin.y);
  ctx.scale(scale,scale);
  ctx.fillStyle='#394d46';
  ctx.strokeStyle=game.track.nation==='nz'?'#5b7269':ctx.fillStyle;
  ctx.lineWidth=.75/scale;
  ctx.lineJoin='round';
  for(const path of paths){ctx.fill(path,'evenodd');ctx.stroke(path)}
  ctx.restore();
}
// Conventional road-map hierarchy: white local streets, warm arterial roads,
// and a slightly wider white deck for elevated roads.
const CITY_MAP_STYLES=[['#e2e1dc',.9],['#f6d99a',1.65],['#fff5df',1.9]];
function strokeCityMapRoads(ctx,paths,weight=1){
  ctx.lineJoin=ctx.lineCap='round';
  paths.forEach((path,i)=>{
    const [color,width]=CITY_MAP_STYLES[i];
    ctx.strokeStyle='rgba(39,37,32,.85)';
    ctx.lineWidth=(width+1.05)*weight;
    ctx.stroke(path);
    ctx.strokeStyle=color;
    ctx.lineWidth=width*weight;
    ctx.stroke(path);
  });
}
function makaraMapPaths(park,cx,cz,r){
  const groups=new Map(),arrows=[],names=new Map();
  for(const t of park.trails){
    const [west,north,east,south]=t.bounds;
    if(west>cx+r||east<cx-r||north>cz+r||south<cz-r)continue;
    const style=t.provisional||t.inferred?'draft':t.style==='shared'?'shared':'trail';
    const key=style+':'+t.grade;
    if(!groups.has(key))groups.set(key,{style,color:park.color(t.grade),path:new Path2D()});
    const {path}=groups.get(key);
    let pen=false,lastArrow=-20,visible=0,center=null;
    for(let i=0;i<t.count;i++){
      const x=t.p[3*i],z=t.p[3*i+2];
      if(Math.abs(x-cx)>r||Math.abs(z-cz)>r){pen=false;continue}
      if(pen)path.lineTo(x,z);else path.moveTo(x,z);
      if(pen&&t.dir!=='both'&&t.dir!=='unknown'&&t.metres[i]-lastArrow>90){
        arrows.push([x,z,x-t.p[3*i-3],z-t.p[3*i-1]]);
        lastArrow=t.metres[i];
      }
      pen=true;visible++;
      if(!center||Math.abs(i-t.count*.5)<center.d)center={x,z,d:Math.abs(i-t.count*.5)};
    }
    if(visible>42&&!t.access&&(!names.has(t.name)||names.get(t.name).visible<visible))
      names.set(t.name,{...center,visible,color:park.color(t.grade)});
  }
  return {groups,arrows,names};
}
function strokeMakaraMap(ctx,paths,scale,width){
  ctx.save();ctx.lineJoin=ctx.lineCap='round';
  for(const edge of [true,false])for(const {path,style,color} of paths.groups.values()){
    ctx.setLineDash(style==='draft'?[6/scale,5/scale]:[]);
    ctx.strokeStyle=edge?'#112629':style==='shared'?'#b7a084':color;
    ctx.lineWidth=(width+(edge?1.7:0)+(style==='shared'?.55:0))/scale;
    ctx.stroke(path);
  }
  ctx.restore();
}
function paintMakaraMap(ctx,project,w,h,scale){
  const park=game.track.park;
  if(!park||scale<.045&&!nav.ride)return;
  const [l,t,r,b]=park.bounds,p=project({x:l,z:t});
  if(p.x>w||p.y>h||p.x+(r-l)*scale<0||p.y+(b-t)*scale<0)return;
  const paths=scale>=.045&&makaraMapPaths(park,l+(w/2-p.x)/scale,t+(h/2-p.y)/scale,Math.max(w,h)*.5/scale+5);
  ctx.save();
  ctx.translate(p.x-l*scale,p.y-t*scale);ctx.scale(scale,scale);
  if(paths)strokeMakaraMap(ctx,paths,scale,Math.min(3.5,.75+scale*3));
  if(nav.ride)paintRide(ctx,nav.ride,scale,false);
  ctx.restore();
  if(scale<.15)return;
  if(scale>.67)for(const [x,z,dx,dz] of paths.arrows){
    const a=project({x,z});
    if(a.x>=0&&a.x<w&&a.y>=0&&a.y<h)mapChevron(ctx,a.x,a.y,dx,dz,.8);
  }
  ctx.save();ctx.font='bold 14px sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
  const boxes=[];
  for(const [name,info] of [...paths.names].sort((a,b)=>b[1].visible-a[1].visible)){
    const {x,y}=project(info),d=ctx.measureText(name).width/2+7;
    if(x<d||x>w-d||y<16||y>h-16||boxes.some(a=>Math.abs(y-a.y)<32&&Math.abs(x-a.x)<a.d+d+16))continue;
    boxes.push({x,y,d});
    ctx.fillStyle='#0e232dee';ctx.fillRect(x-d,y-11,d*2,22);
    ctx.fillStyle=info.color;ctx.fillText(name,x,y);
    if(boxes.length>=(scale>.5?16:7))break;
  }
  ctx.restore();
}
function paintCityMapRoads(ctx,project,w,h,scale,weight){
  strokeCityMapRoads(ctx,cityMapPaths(project,w,h,scale),weight);
  paintMakaraMap(ctx,project,w,h,scale);
}
function paintMapPlayer(x,cx,cy){
  x.save();x.translate(cx,cy);x.rotate(Math.PI-game.car.yaw);
  x.fillStyle='rgba(246,201,118,.14)';x.beginPath();x.moveTo(0,0);x.arc(0,0,34,-Math.PI/2-.6,-Math.PI/2+.6);x.closePath();x.fill();
  x.fillStyle=MAP_COLOR.player;x.strokeStyle=MAP_COLOR.roadEdge;x.lineWidth=1.6;
  x.beginPath();x.moveTo(0,-9);x.lineTo(6.4,7);x.lineTo(0,3.8);x.lineTo(-6.4,7);x.closePath();x.fill();x.stroke();
  x.restore();
}

// 留四分之一视幅作滚动余量，行驶时只平移裁图。跨区换驻、传送、改道后重新烘焙。
function buildNationOverview(canvas){
  const x=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const layer=document.createElement('canvas'),ctx=layer.getContext('2d');
  const W=layer.width=w*3,H=layer.height=h*3,scale=w*2/MAP_HOME_WIDTH;
  let cx,cz,version,route;
  const project=p=>({x:W*.5+(p.x-cx)*scale,y:H*.5+(p.z-cz)*scale});
  function bake(car,path){
    cx=car.x;cz=car.z;version=game.track.mapVersion;route=path;
    ctx.fillStyle=MAP_BACKGROUND;ctx.fillRect(0,0,W,H);
    paintNationMapLand(ctx,project,scale);
    paintCityMapRoads(ctx,project,W,H,scale,2.1);
    for(const poi of ROAM.pois){
      if(poi.district)continue;
      const p=project(poi);
      if(p.x<0||p.y<0||p.x>W||p.y>H)continue;
      mapDiamond(ctx,p.x,p.y,poi.circuit?6:4,poi.circuit?MAP_COLOR.target:MAP_COLOR.poi);
    }
    if(!path?.length)return;
    const line=new Path2D();
    for(const point of nav.mapPoints){
      const p=project(point);
      line.lineTo(p.x,p.y);
    }
    ctx.strokeStyle=MAP_COLOR.roadEdge;ctx.lineWidth=9;ctx.stroke(line);
    ctx.strokeStyle=MAP_COLOR.target;ctx.lineWidth=5;ctx.stroke(line);
    const goal=nav.mapPoints.at(-1);
    if(goal){const d=project(goal);mapDiamond(ctx,d.x,d.y,9,MAP_COLOR.target)}
  }
  return ()=>{
    const car=game.car.position,path=nav.active?nav.route:null;
    if(cx==null||version!==game.track.mapVersion||route!==path||
       Math.abs(car.x-cx)*scale>w*.5||Math.abs(car.z-cz)*scale>h*.5)bake(car,path);
    const center=project(car);
    x.drawImage(layer,center.x-w,center.y-h,2*w,2*h,0,0,w,h);
    paintMapPlayer(x,w*.5,h*.5);
    x.save();
    x.fillStyle='rgba(15,26,34,.8)';x.fillRect(12,h-31,68,23);
    x.fillStyle=x.strokeStyle='#e0ebee';x.lineWidth=2;
    x.textAlign='center';x.font='bold 14px ui-monospace,monospace';
    x.fillText(t('minimap.scaleKm'),46,h-17);
    const r=scale*250;
    x.beginPath();x.moveTo(46-r,h-15);x.lineTo(46-r,h-12);x.lineTo(46+r,h-12);x.lineTo(46+r,h-15);x.stroke();
    x.restore();
  };
}
function buildOverview(){
  const c=$('overview'),x=c.getContext('2d'),w=c.width,h=c.height,st=game.stageDef,S=game.track.samples,n=game.track.count;
  let minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9;
  c.setAttribute('aria-label',game.track.nation?t('minimap.aria.nation'):t('hud.aria.overview'));
  if(game.track.nation)return buildNationOverview(c);
  if(game.track.cityMap)[minX,minZ,maxX,maxZ]=cityApi.bounds;
  else for(let i=0;i<=n;i++){const p=S[i].p;if(p.x<minX)minX=p.x;if(p.x>maxX)maxX=p.x;if(p.z<minZ)minZ=p.z;if(p.z>maxZ)maxZ=p.z}
  if(game.track.roam)for(const water of ROAM.lakes){
    if(!water.shore)continue;
    for(const [x,z] of water.shore){
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
    }
  }
  const M=12,span=Math.max(maxX-minX,maxZ-minZ),os=Math.min((w-2*M)/(maxX-minX),(h-2*M)/(maxZ-minZ)),om=p=>({x:M+(p.x-minX)*os+(w-2*M-(maxX-minX)*os)/2,y:M+(p.z-minZ)*os+(h-2*M-(maxZ-minZ)*os)/2});
  // 静态骨架离屏烘焙一次：路按层级画（主干亮、支线淡、高架白），地标 / POI 图标一起烙进去；逐帧只叠动态层
  const ov=document.createElement('canvas');ov.width=w;ov.height=h;const ox=ov.getContext('2d');
  ox.lineJoin='bevel';ox.lineCap='square';
  const strokeRun=(a,b,fill,wd,case_=true)=>{const pth=new Path2D();for(let k=a;k<=b;k++){const m=om(S[k].p);k===a?pth.moveTo(m.x,m.y):pth.lineTo(m.x,m.y)}if(case_){ox.strokeStyle=MAP_COLOR.roadEdge;ox.lineWidth=wd+1.6;ox.stroke(pth)}ox.strokeStyle=fill;ox.lineWidth=wd;ox.stroke(pth)};
  if(game.track.cityMap){
    cityMapBoundary(ox,om);
    const paths=cityMapPaths(om,w,h,os);
    const styles=[['#60777d',.55],['#bec9c4',.9],['#d6dfd9',1.05]];
    paths.forEach((path,i)=>{ox.strokeStyle=styles[i][0];ox.lineWidth=styles[i][1];ox.stroke(path)});
  }else if(game.track.roam){
    paintRoamWater(ox,om,os);
    paintRoamMapNetwork(ox,roamMapNetwork({
      samples:S,junctions:game.track.roamJunctions
    },S.keys(),om,()=>true),true);
  }else{
    strokeRun(0,n,'#d8d2c0',3);
  }
  return()=>{
    x.clearRect(0,0,w,h);
    x.drawImage(ov,0,0);
    // 导航路线琥珀高亮（漫游）
    if(nav&&nav.active&&nav.route){
      const r=nav.mapPoints;
      if(ovRouteRef!==r){ovRouteRef=r;ovRoute=new Path2D();for(let k=0;k<r.length;k++){const m=om(r[k]);k===0?ovRoute.moveTo(m.x,m.y):ovRoute.lineTo(m.x,m.y)}}
      x.strokeStyle=MAP_COLOR.roadEdge;x.lineWidth=4.4;x.stroke(ovRoute);x.strokeStyle=MAP_COLOR.target;x.lineWidth=2.6;x.stroke(ovRoute);
      const d=om(r.at(-1));mapDiamond(x,d.x,d.y,4.4,MAP_COLOR.target)}
    game.track.checkpoints.forEach((cp,i)=>{if(i===0)return;const m=om(S[Math.min(cp.index,n)].p);mapDiamond(x,m.x,m.y,i===6?5.5:3.5,i<game.race.nextCp?MAP_COLOR.passed:MAP_COLOR.target)});
    if(!game.track.roam){const sm=om(S[0].p);for(let gx=0;gx<2;gx++)for(let gy=0;gy<2;gy++){x.fillStyle=(gx+gy)%2?'#14161a':'#f2efe6';x.fillRect(sm.x-3+gx*3,sm.y-3+gy*3,3,3)}}
    if(game.ghost&&game.ghost.root.visible){const m=om(game.ghost.root.position);mapDiamond(x,m.x,m.y,4,MAP_COLOR.ghost)}
    if(game.rivals)for(const r of game.rivals.list){const m=om(r.car.root.position);x.save();x.translate(m.x,m.y);x.rotate(Math.atan2(Math.cos(r.car.yaw),Math.sin(r.car.yaw)));x.fillStyle=r.color;x.strokeStyle=MAP_COLOR.roadEdge;x.lineWidth=1.2;x.beginPath();x.moveTo(0,-4.4);x.lineTo(3.2,3.2);x.lineTo(0,1.6);x.lineTo(-3.2,3.2);x.closePath();x.fill();x.stroke();x.restore()}
    // 本车=带朝向的三角箭头（旧菱形看不出朝向）。大范围图（北京全市，图幅十几万米）里静态小箭头
    // 淹没在路网里——加脉冲信标圈（外扩渐隐）帮你定位，箭头本身也按图幅放大；小图一律 1.3× 提亮存在感
    const cm=om(game.car.position),big=span>4e4,ph=(performance.now()%1500)/1500;
    if(big){
      const r=7+15*ph;
      x.fillStyle=`rgba(246,201,118,${.3*(1-ph)})`;x.beginPath();x.arc(cm.x,cm.y,r,0,2*Math.PI);x.fill();
      x.strokeStyle=`rgba(246,201,118,${.85*(1-ph)})`;x.lineWidth=2;x.beginPath();x.arc(cm.x,cm.y,r,0,2*Math.PI);x.stroke();
    }
    x.save();x.translate(cm.x,cm.y);x.scale(big?2:1.3,big?2:1.3);x.rotate(Math.atan2(Math.cos(game.car.yaw),Math.sin(game.car.yaw)));
    x.fillStyle=MAP_COLOR.roadEdge;x.beginPath();x.moveTo(6.5,0);x.lineTo(-4.5,4.2);x.lineTo(-2.4,0);x.lineTo(-4.5,-4.2);x.closePath();x.fill();
    x.fillStyle=game.car.distance>game.track.width*.5-1.35?MAP_COLOR.target:MAP_COLOR.player;x.beginPath();x.moveTo(5,0);x.lineTo(-3.4,3.2);x.lineTo(-1.8,0);x.lineTo(-3.4,-3.2);x.closePath();x.fill();
    x.restore();
  };
}
