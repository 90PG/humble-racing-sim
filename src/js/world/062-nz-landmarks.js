// —— 新西兰全国世界手作地标（062-nz-landmarks）——
// 全国包的 POI 是每区 12 个通用盒塔（pick_pois 按 historic=castle 等评分，天空塔这类真地标常被
// 挤出榜单），本文件给 nz 世界补手作模型：
//   * NZ_EXTRA_LANDMARKS：全国坐标（aeqd 帧，tools/find-nz-landmarks.py 从 OSM PBF 提取）追加为
//     全国世界地标 POI——自动进大地图/导航（N.world.pois 复用 N.api.landmarks）。
//   * nzLandmarkModel：按名字分派手作模型；包 POI 同名（如 Eden Park）时替代通用盒塔，
//     其余落回 nationLandmarkModel。日本世界不受影响（NATIONS.japan 仍指通用模型）。
// 坐标单位米：x 东 / z 南；模型本体建在原点，buildLandmarks 放置时贴 N.terrain。
// 尺寸与朝向取 OSM 轮廓实测（dims 由提取器输出），比例失真处按实景照片校过。

function nzNormName(s){return String(s||'').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g,'')}

// —— 天空塔（奥克兰，328 m 至桅顶）——
function nzBuildSkyTower(mark,add,box){
  const shaft=0xb4b8bd,pod=0x2e4552,trim=0x8fa3b8,dark=0x4a5860;
  add(new T.CylinderGeometry(9,10,12,24),trim,0,6,0);                 // 基座裙楼
  add(new T.CylinderGeometry(5.2,6.4,171,20),shaft,0,97,0);           // 主筒
  add(new T.CylinderGeometry(11.5,10,13,24),pod,0,190,0);             // 主观景舱（Skywalk/Orbit）
  add(new T.CylinderGeometry(10,11.5,1.4,24),trim,0,183.6,0);
  add(new T.CylinderGeometry(9,9.5,9,20),pod,0,208,0);                // 中舱
  add(new T.CylinderGeometry(8,8.5,8,20),pod,0,221,0);                // 顶舱（Skydeck）
  add(new T.CylinderGeometry(7.2,8,1.2,20),trim,0,226,0);
  add(new T.CylinderGeometry(.55,1.1,102,10),dark,0,277.5,0);         // 桅杆至 328 m
  for(let i=0;i<3;i++)add(new T.CylinderGeometry(.3,.45,12,8),dark,0,232+i*7,0);
}
// The two clip-ons have their own decks. Fit both trusses to the surveyed
// central carriageway whenever the national road window is replaced.
function nzRefreshHarbourBridge(stream){
  if(stream.harbourBridge){
    stream.root.remove(stream.harbourBridge);
    stream.harbourBridge.geometry.dispose();
    stream.harbourBridge=null;
    stream.modelPiers=null;
  }
  const mark=NZ_EXTRA_LANDMARKS.find(m=>m.streamBridge);
  const track=game.track,S=track.samples;
  const nearby=track.roads.filter(r=>r.datum&&r.structure===1&&
    r.bounds[0]<mark.x+900&&r.bounds[2]>mark.x-900&&r.bounds[1]<mark.z+900&&r.bounds[3]>mark.z-900);
  const centre=nearby.filter(r=>!r.oneway&&r.lanes===4);
  const points=[];
  for(const r of centre)for(let i=r._start;i<=r._end;i++)points.push(S[i].p);
  if(!points.some(p=>Math.hypot(p.x-mark.x,p.z-mark.z)<8))return;
  const north=points.find(p=>p.z<mark.z-75&&p.z>mark.z-85&&Math.abs(p.x-mark.x)<65);
  const south=points.find(p=>p.z>mark.z+75&&p.z<mark.z+85&&Math.abs(p.x-mark.x)<65);
  if(!north||!south)return;
  const origin=new T.Vector3(mark.x,0,mark.z);
  const axis=north.clone().sub(south).setY(0).normalize();
  const lateral=new T.Vector3(-axis.z,0,axis.x);
  const station=p=>axis.x*(p.x-mark.x)+axis.z*(p.z-mark.z);
  const offset=p=>lateral.x*(p.x-mark.x)+lateral.z*(p.z-mark.z);
  const path=points.filter(p=>Math.abs(offset(p))<6).sort((a,b)=>station(a)-station(b));
  if(!path.length||station(path[0])>-720||station(path.at(-1))<225)return;
  for(let i=1;i<path.length;i++)if(station(path[i])-station(path[i-1])>10)return;
  const at=(s,side,height)=>{
    let lo=0,hi=path.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(station(path[mid])<s)lo=mid;else hi=mid;
    }
    const a=path[lo],b=path[hi];
    const p=a.clone().lerp(b,(s-station(a))/(station(b)-station(a)));
    p.y+=height;
    return p.sub(origin).addScaledVector(lateral,side);
  };
  const parts=[],steel=0x8292a0,edge=0xb5c1c8,dark=0x536573;
  const beam=(a,b,width,depth,color=steel)=>{
    const d=b.clone().sub(a),length=d.length();
    if(length<.01)return;
    const m=new T.Matrix4().compose(a.clone().lerp(b,.5),
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),d.normalize()),
      new T.Vector3(width,depth,length+.04));
    parts.push([unit,color,m]);
  };
  const unit=new T.BoxGeometry(1,1,1).toNonIndexed();
  // Approximate upper chord heights above the pavement, sampled from
  // the 2024 LINZ DSM in 10 m bands, excluding the two flagpoles.
  const rise=[18.3,18.3,18.25,18.2,18,17.8,17.4,16.9,16.1,15.1,13.8,12.4,10.9,8.9,7,5.3,2.9,1];
  const rib=(s,side)=>{
    const i=Math.min(16,Math.floor(Math.abs(s)/10));
    return at(s,side,lerp(rise[i],rise[i+1],Math.abs(s)/10-i));
  };
  const rail=8;
  for(let k=-17;k<=17;k++){
    const s=k*10;
    for(const side of [-rail,rail]){
      const top=rib(s,side),foot=at(s,side,-1.35);
      beam(foot,top,.38,.45,steel);
      if(k===17)continue;
      const next=rib(s+10,side),base=at(s+10,side,-1.35);
      beam(top,next,.72,.79,edge);beam(foot,base,.65,1.1,dark);
      if(k%2)beam(foot,next,.4,.4);
      else beam(top,base,.4,.4);
    }
    if(Math.abs(k)<=13){
      beam(rib(s,-rail),rib(s,rail),.45,.52);
      if(k<13){
        beam(rib(s,-rail),rib(s+10,rail),.22,.22,dark);
        beam(rib(s,rail),rib(s+10,-rail),.22,.22,dark);
      }
    }
  }
  // OSM ways 1000929555–60, LINZ Auckland Harbour East chart. The
  // approach beyond the mapped water piers keeps the generic supports.
  const piers=[-646.3,-544.3,-425.8,-298,-107.3,134.7];
  for(const s of piers){
    beam(at(s,-16,-2.4),at(s,16,-2.4),2.6,2.6,dark);
    beam(at(s,-6.5,-5.3),at(s,6.5,-5.3),5,6,0xa19f94);
    for(const side of [-4.4,4.4]){
      const base=at(s,side,-5.3);
      beam(base,base.clone().setY(-3),4.6,5.2,0x999889);
    }
  }
  const spans=[-720,...piers,225];
  for(let i=1;i<spans.length;i++){
    const start=spans[i-1],end=spans[i],panels=Math.ceil((end-start)/12);
    const depth=f=>3.4+4.7*(2*f-1)**2;
    for(let j=0;j<panels;j++){
      const f=j/panels,g=(j+1)/panels,a=lerp(start,end,f),b=lerp(start,end,g);
      for(const side of [-7.8,7.8]){
        const low=at(a,side,-depth(f)),high=at(b,side,-depth(g));
        beam(low,high,.6,.6,dark);
        beam(low,at(a,side,-.8),.35,.35);
        if(j%2)beam(low,at(b,side,-.8),.3,.3);
        else beam(high,at(a,side,-.8),.3,.3);
      }
    }
  }
  const covered=new Set();
  for(const road of nearby){
    if(!centre.includes(road)&&!(road.oneway&&road.lanes===2))continue;
    for(let k=road._start;k<=road._end;k++){
      const p=S[k].p,s=station(p);
      if(s>=spans[0]&&s<=spans.at(-1)&&Math.abs(offset(p))<17&&Math.abs(p.y-at(s,0,0).y)<1)
        covered.add(k);
    }
  }
  stream.modelPiers=covered;
  const geo=mergeGeo(parts);unit.dispose();
  const mesh=new T.Mesh(geo,asset('mat:bridge-steel',()=>new T.MeshStandardMaterial({
    vertexColors:true,roughness:.68,metalness:.16,side:T.DoubleSide
  })));
  mesh.name=mark.n;
  mesh.position.copy(origin);
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.roadDeck=1;mesh.visible=!roadsHidden;
  stream.root.add(mesh);stream.harbourBridge=mesh;
}
// —— 伊甸公园（橄榄球圣地，椭圆形看台 + 四角灯塔）——
function nzBuildEdenPark(mark,add,box){
  const stand=0x9aa0a8,standHi=0xb4bac2,pitch=0x3e6e3c,tower=0xc9c5ba;
  const oval=(profile,color,sx,sz)=>{const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),56);g.scale(sx,1,sz);add(g,color)};
  oval([[.68,0],[.7,4],[.82,14],[.97,19],[1,19.5],[1,-1],[.68,-1],[.68,0]],stand,118,92);
  oval([[.72,15],[.99,17],[1,18.6],[.74,16.6],[.72,15]],standHi,118,92);
  const turf=new T.CylinderGeometry(1,1,2,40).scale(84,1,66);
  add(turf,pitch,0,-.8,0);
  for(const [tx,tz] of [[1,1],[1,-1],[-1,1],[-1,-1]]){
    add(new T.CylinderGeometry(.8,1.1,44,10),tower,tx*112,tz*80,0);
    add(new T.BoxGeometry(9,2.6,2.2),0x3a4048,tx*112,45.2,tz*80);
  }
}
// —— 奥克兰战争纪念博物馆（领地公园山丘上的新古典主义，OSM 126×87m）——
function nzBuildAucklandMuseum(mark,add,box){
  const stone=0xc8c2ae,stoneHi=0xd8d3c2,roof=0x5c6470;
  box(0,1.2,0,118,2.4,80,stoneHi);box(0,3.6,0,112,2.4,74,stone);box(0,13,0,104,15,64,stone);
  for(let k=0;k<12;k++)add(new T.CylinderGeometry(1.05,1.15,12,10),stoneHi,-44+k*8,9.6,33);
  box(0,21.6,0,106,1.6,66,stoneHi);
  add(new T.CylinderGeometry(10,11,4,18),stone,0,24.6,-8);
  add(new T.SphereGeometry(10,18,10,0,Math.PI*2,0,Math.PI/2),roof,0,26.6,-8);
  nzPediment(add,0,22.8,34,26,3.6,2.4,stoneHi);
}
function nzPediment(add,x,y,z,w,h,d,color){
  const g=new T.CylinderGeometry(w*.5,w*.5,d,3).rotateZ(-Math.PI/2).rotateX(-Math.PI/2).scale(1,h/w,.8);
  add(g,color,x,y,z);
}
// —— 基督城大教堂（哥特石造，方塔尖顶）——
function nzBuildChristchurchCathedral(mark,add,box){
  const stone=0xa8a094,stoneHi=0xbfb8ab,roof=0x54504a;
  box(0,7,0,58,14,22,stone);
  add(new T.CylinderGeometry(11.5,11.5,58,3).rotateZ(-Math.PI/2).rotateX(-Math.PI/2).scale(1,.4,1),roof,0,15.6,0);
  box(0,17,0,14,12,14,stoneHi);
  add(new T.CylinderGeometry(2.4,2.8,22,10),stoneHi,0,34,0);
  add(new T.ConeGeometry(2.5,14,10),roof,0,52,0);
  for(const sx of [-1,1]){add(new T.CylinderGeometry(1.1,1.3,20,8),stoneHi,sx*24,10,9);add(new T.ConeGeometry(1.4,6,8),roof,sx*24,23,9)}
}
// —— 纸板大教堂（基督城，A 形过渡教堂）——
function nzBuildCardboardCathedral(mark,add,box){
  const card=0xd8cfc0,glass=0x2f3a42;
  const h=22,span=14,L=52;                       // 脊高/跨度/脊向长度
  const slope=Math.hypot(h,span/2),ang=Math.atan2(h,span/2);
  for(const s of [-1,1])                          // 两片坡板：绕 X 轴倾到脊
    add(new T.BoxGeometry(L,1.1,slope,1).rotateX(-s*ang),card,0,h/2+.3,s*span/4);
  const gable=new T.Shape([new T.Vector2(-span/2,0),new T.Vector2(span/2,0),new T.Vector2(0,h)]);
  for(const e of [-1,1])                          // 前后山墙（前玻璃后纸板）
    add(new T.ExtrudeGeometry(gable,{depth:1,bevelEnabled:false}).rotateY(e>0?Math.PI/2:-Math.PI/2),
      e>0?glass:card,e*(L/2-.5),0,0);
  box(0,2.6,0,L,5.2,span*.72,0xb0a89a);           // 底层侧廊体量
}
// —— 但尼丁火车站（「姜饼」车站：玄武岩主体 + 钟塔 + 红瓦屋顶，OSM 124×24m）——
function nzBuildDunedinStation(mark,add,box){
  const basalt=0x504c48,trim=0xd8d2c4,roof=0x7a3a2c;
  box(0,8,0,118,16,24,basalt);
  add(new T.CylinderGeometry(12.5,12.5,118,3).rotateZ(-Math.PI/2).rotateX(-Math.PI/2).scale(1,.34,1),roof,0,17.8,0);
  for(const e of [-1,1])add(new T.CylinderGeometry(10,10,40,3).rotateZ(-Math.PI/2).rotateX(-Math.PI/2).scale(1,.4,1),roof,e*28,17.4,0);
  box(0,23,0,10,22,10,trim);
  add(new T.CylinderGeometry(5.5,6.5,6,10),roof,0,37,0);
  add(new T.CylinderGeometry(.35,.5,6,8),trim,0,43,0);
  box(0,17.4,0,122,1.2,26,trim);
}
// —— 拉纳克城堡（奥塔哥半岛，维多利亚庄园 + 角楼）——
function nzBuildLarnachCastle(mark,add,box){
  const stone=0x8f887c,roof=0x4f5158;
  box(0,6,0,34,12,22,stone);
  add(new T.CylinderGeometry(17.5,17.5,34,3).rotateZ(-Math.PI/2).rotateX(-Math.PI/2).scale(1,.3,1),roof,0,13.8,0);
  box(0,18,12,8,16,8,stone);
  add(new T.CylinderGeometry(4.6,4.6,1.6,8),roof,0,26.8,12);
  for(let k=0;k<4;k++)box((k-1.5)*2,27.9,12,1.4,1.6,1.4,stone);
}
// —— 雷因加角灯塔（SH1 北端，白色圆塔）——
function nzBuildLighthouse(mark,add,box){
  const white=0xe8e6e0,glass=0x2a3438,red=0xa03a30;
  box(0,.8,0,7,1.6,7,0xb0aaa0);
  add(new T.CylinderGeometry(1.9,2.5,11,16),white,0,7.5,0);
  add(new T.CylinderGeometry(2.4,2.4,.8,16),0x8f8c84,0,13.3,0);
  add(new T.CylinderGeometry(1.7,1.7,1.8,12),glass,0,14.5,0);
  add(new T.ConeGeometry(2,1.6,12),red,0,16.2,0);
}
// —— 公路「巨型地标物」（Big Things，都在 SH 旁）——
function nzBuildLPBottle(mark,add,box){ // Lemon & Paeroa 巨型汽水瓶（Paeroa，SH2 旁）
  const cream=0xefe4bc,label=0x3f7a3f,cap=0xd8c23c;
  add(new T.CylinderGeometry(2.3,2.4,5.2,20),cream,0,3.1,0);
  add(new T.CylinderGeometry(2.35,2.35,1.5,20),label,0,3.6,0);
  add(new T.CylinderGeometry(.85,2.3,1.5,20),cream,0,6.45,0);
  add(new T.CylinderGeometry(.8,.85,1.2,14),cream,0,7.8,0);
  add(new T.CylinderGeometry(.95,.9,.7,14),cap,0,8.75,0);
  box(0,.4,0,6,0.8,6,0xa8a294);
}
function nzBuildCarrot(mark,add,box){ // 奥阿库纳巨型胡萝卜（SH49）
  const orange=0xd9722c,leaf=0x3f7a38;
  add(new T.CylinderGeometry(.7,2.1,6.4,16),orange,0,3.9,0);
  for(let k=0;k<5;k++){const a=k*Math.PI*2/5;add(new T.CylinderGeometry(.22,.5,2.6,6),leaf,Math.cos(a)*.8,7.9,Math.sin(a)*.8)}
  box(0,.5,0,5,1,5,0x9a948a);
}
function nzBuildKiwifruit(mark,add,box){ // Te Puke Kiwi 360 巨型猕猴桃（SH2 旁）
  const brown=0x8a6d4a,green=0x5f8f3f;
  add(new T.SphereGeometry(4.6,20,14).scale(1,.82,1),brown,0,4.2,0);
  add(new T.CylinderGeometry(1.8,2.2,1.4,12),0x7a736a,0,.7,0);
  add(new T.SphereGeometry(2.1,14,10).scale(1,.5,1),green,0,4.4,2.9);
}
function nzBuildTirauDog(mark,add,box){ // 蒂劳"狗"楼（i-SITE，SH29/SH27 旁）
  const cream=0xe3d9c2,brown=0x8a6b4a,dark=0x2a2a2a;
  box(0,3,0,9,4.6,4.6,cream);
  box(5.2,6.4,0,3.4,3.4,3.6,cream);
  box(6.4,8.6,-1.1,1.1,1.6,.7,brown);box(6.4,8.6,1.1,1.1,1.6,.7,brown);
  add(new T.BoxGeometry(.7,.7,.5),dark,7,6.1,0);
  box(-4.6,5,0,.7,1.6,.9,brown); // 尾巴
  for(const lx of [-3,3])for(const lz of [-1.5,1.5])box(lx,.7,lz,.9,1.4,.9,cream);
}
function nzBuildTirauSheep(mark,add,box){ // 蒂劳"羊"楼
  const wool=0xe8e4da,dark=0x33302c;
  add(new T.SphereGeometry(3.6,16,12).scale(1.15,.9,1),wool,0,3.6,0);
  box(4.4,3.1,0,2.2,2.4,1.8,dark);
  add(new T.BoxGeometry(.5,1.1,1.6),dark,5.6,2.6,0); // 脸
  for(const lx of [-1.8,1.8])for(const lz of [-1,1])box(lx,.9,lz,.7,1.8,.7,dark);
}
function nzBuildCrayfish(mark,add,box){ // 凯库拉巨型岩龙虾（SH1）
  const shell=0xa34230,shellHi=0xc25a42,dark=0x54241c;
  add(new T.CylinderGeometry(.9,1.9,5.2,14).rotateX(Math.PI/2).rotateZ(Math.PI/2),shell,-.4,2.2,0);
  add(new T.SphereGeometry(1.5,14,10).scale(1.3,.9,.8),shellHi,2.9,2.2,0);
  add(new T.ConeGeometry(1.3,1.6,8).rotateZ(-Math.PI/2),shell,-3.6,2.2,0);
  for(const s of [-1,1]){
    add(new T.CylinderGeometry(.12,.2,4.4,6).rotateZ(.5+ .06*s),shellHi,4.6,2.6+ .2*s,s*.9);
    for(let k=0;k<3;k++)add(new T.ConeGeometry(.5,2,6).rotateZ(Math.PI/2),dark,-2-k*.9,1.2,s*(1.3+k*.14));
  }
  box(0,.5,0,9,1,5,0x8a8478);
}
function nzBuildFish(mark,add,box){ // 雷卡亚/图朗吉的巨型鱼（三文鱼·鳟鱼共用形）
  const body=mark.body||0x7f93a8,belly=0xd8d8d0;
  add(new T.SphereGeometry(3.4,16,12).scale(1.7,.55,.5),body,0,4.2,0);
  add(new T.ConeGeometry(1.6,2.6,8).rotateZ(Math.PI/2).scale(1.3,.6,1),body,-6.2,4.4,0); // 尾
  add(new T.ConeGeometry(1.5,2.2,6).rotateZ(-.4),body,2.6,5.6,0);   // 背鳍
  add(new T.SphereGeometry(1.4,12,10).scale(1,.8,.6),belly,5.6,4,0); // 头
  box(0,1.4,0,4,2.8,4,0x8a8478);
}
function nzBuildTuiBottle(mark,add,box){ // Mangatawhiri 巨型 Tui 瓶（SH2 旁）
  const green=0x3e5f34,cream=0xe8dfc0;
  add(new T.CylinderGeometry(1.5,1.6,6.2,18),green,0,3.8,0);
  add(new T.CylinderGeometry(1.62,1.62,1.6,18),cream,0,4.2,0);
  add(new T.CylinderGeometry(.6,1.5,1.6,14),green,0,7.7,0);
  add(new T.CylinderGeometry(.65,.6,.9,12),cream,0,8.9,0);
  box(0,.4,0,5,0.8,5,0x9a948a);
}
function nzBuildKiwiBird(mark,add,box){ // 奥托罗杭阿巨几维鸟（SH3 旁）
  const brown=0x7a6248,dark=0x40372c;
  add(new T.SphereGeometry(2.6,14,10).scale(1.25,.95,1),brown,0,3.4,0);
  add(new T.CylinderGeometry(.28,.5,3.4,8).rotateZ(1.25),dark,4.2,3.6,0);
  add(new T.SphereGeometry(.8,10,8),dark,1.8,4.2,.2);
  for(const s of [-1,1]){add(new T.CylinderGeometry(.3,.34,2.2,8),dark,.3*s,1.1,0);add(new T.BoxGeometry(1.2,.24,.8),dark,.3*s+.3,.12,0)}
}

// Use the same cross sections to cut the channel and draw its surface.
function nzHukaChannel(z){
  const rows=NZ_HUKA_RIVER;
  if(z>rows[0][0]||z<rows.at(-1)[0])return;
  let i=1;
  while(i<rows.length-1&&z<rows[i][0])i++;
  const a=rows[i-1],b=rows[i],t=(z-a[0])/(b[0]-a[0]);
  return {x:lerp(a[1],b[1],t),y:lerp(a[2],b[2],t),w:lerp(a[3],b[3],t)};
}
function nzBuildHukaFalls(mark,add,box){
  const pos=[],colors=[],indices=[],rows=NZ_HUKA_RIVER;
  const sea=new T.Color(0x09515c),aqua=new T.Color(0x138c95),foam=new T.Color(0xe4f6f3);
  const width=15,start=rows[0][0],end=rows.at(-1)[0];
  for(let z=start,i=0;z>=end;z-=2,i++){
    const r=nzHukaChannel(z),drop=smooth(Math.min(start-z,z-end)/15);
    const spray=Math.exp(-(((z+312057)/16)**2)),pool=smooth((-z-312060)/36);
    for(let j=0;j<=width;j++){
      const u=j*2/width-1,k=i*(width+1)+j;
      const flow=u+.17*Math.sin(.093*i+u*2)+.06*Math.sin(.39*i-6*u);
      const swell=.31*Math.sin(22*flow+.05*i)+.24*Math.sin(i*.22-11*flow)+vhash(i,j,97)-.5;
      const froth=smooth(.23+.78*swell+.56*spray+.14*Math.abs(u));
      const c=sea.clone().lerp(aqua,.51+swell*.34).lerp(foam,froth*(1-.87*pool));
      const y=(.11+.15*spray-.085*pool)*swell-.6*(1-drop);
      pos.push(r.x-mark.x+r.w*u,r.y-mark.baseElevation+y,z-mark.z);
      colors.push(c.r,c.g,c.b);
      if(i&&j)indices.push(k-width-2,k-width-1,k-1,k-width-1,k,k-1);
    }
  }
  const water=new T.BufferGeometry();
  water.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  water.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  water.setIndex(indices);water.computeVertexNormals();
  add(water,0xffffff);
  // Follow the angled footpath from the west landing to the east bank.
  const angle=Math.atan2(13,27),c=Math.cos(angle),s=Math.sin(angle);
  const beam=(x,y,z,w,h,d,tint)=>add(new T.BoxGeometry(w,h,d).rotateY(-angle),tint,
    286029-mark.x+x*c-z*s,y-mark.baseElevation,-311961-mark.z+x*s+z*c);
  beam(0,353.25,0,30,.42,3,0x58402d);
  for(let i=0;i<60;i++)beam(i*.5-14.75,353.51,0,.49,.14,3.05,i%3?0xa7815d:0x957352);
  for(const z of [-1.38,1.38]){
    for(const x of [-11.5,11.5])beam(x,350.5,z,.56,5.4,.56,0x544b40);
    for(let x=-15;x<=15;x+=1.5)beam(x,354.1,z,.14,1.23,.14,0x614831);
    for(const y of [353.95,354.32,354.73])beam(0,y,z,30,.1,.13,0xae875d);
    beam(0,353.02,z,30,.45,.23,0x483b30);
  }
}

function nzBuildGoodShepherd(mark,add,box){
  const stone=0x938879,slate=0x485054,trim=0xe2d8bb,glass=0x294045;
  box(0,1.25,0,6,4.5,10,stone);
  // Triangular gable and slate pitches share the ridge.
  const gable=new T.Shape();
  gable.moveTo(-3,0);gable.lineTo(3,0);gable.lineTo(0,3);gable.closePath();
  add(new T.ExtrudeGeometry(gable,{depth:10,bevelEnabled:false}),stone,0,3.5,-5);
  for(const side of [-1,1]){
    add(new T.BoxGeometry(4.65,.19,10.6).rotateZ(-side*Math.PI/4),slate,side*1.58,5.42,0);
    for(const z of [-3.5,-1.2,1.2,3.5]){
      box(side*3.04,2.05,z,.12,1.95,.95,trim);
      box(side*3.12,2.05,z,.08,1.72,.72,glass);
      box(side*3.18,2.05,z,.06,1.74,.065,trim);
      box(side*3.18,2.2,z,.06,.07,.8,trim);
    }
    for(const z of [-4.9,0,4.9])box(side*3.1,1.3,z,.5,3.3,.54,0x7d766a);
    for(let i=0;i<6;i++)box(side*2.75,i*.55+.27,5.04,.52,.48,.16,i%2?trim:0xb0a795);
    box(side*.64,7.18,4.9,.34,2.5,.64,stone);
  }
  box(0,8.42,4.9,1.84,.24,.89,slate);
  add(new T.CylinderGeometry(.23,.43,.62,10),0x9e793e,0,7.7,4.9);
  box(0,9,4.9,.13,1.24,.13,0x39342e);box(0,9.19,4.9,.78,.13,.13,0x39342e);
  box(0,1.22,5.08,1.86,2.64,.24,trim);box(0,1.13,5.24,1.57,2.33,.16,0x67442d);
  for(const y of [.56,1.86])box(0,y,5.34,1.5,.09,.08,slate);
  box(0,2,-5.1,4,2.45,.2,trim);box(0,2,-5.22,3.7,2.2,.1,glass);
  box(0,.04,5.65,2.7,.28,1.14,stone);
}

function nzBuildMoeraki(mark,add){
  // Embed the spheres in a low shingle bar. Dark mineral veins follow the surface.
  add(new T.IcosahedronGeometry(1,1).scale(17,.72,6),0xc4ab84,0,.04,0);
  for(const [i,[x,z,r]] of [[-12,0,1],[-9,1,1.42],[-6,-2,.87],[-3,1,1.24],
    [0,.2,1.55],[3.6,-1,1.36],[6,2,.74],[8,0,1.18],[11,1,.86],[13,-1,.65]].entries()){
    const y=.58+r*.48;
    add(new T.IcosahedronGeometry(r,2).rotateY(i),[0x807369,0xa39179,0x696460][i%3],x,y,z);
    for(let k=0;k<3;k++){
      const points=[];
      for(let j=0;j<=9;j++){
        const a=j*.24-.48,b=i+k*2.094+.065*Math.sin(j*13+i);
        points.push(new T.Vector3(Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b)).multiplyScalar(r*.993));
      }
      add(new T.TubeGeometry(new T.CatmullRomCurve3(points),10,.022*r,3,false),0x463e35,x,y,z);
    }
  }
}

// —— 分派表：nzNormName(名字) → 构建器（包 POI 同名自动替代通用盒塔）——
const NZ_MODEL_BUILDERS={
  hukafalls:nzBuildHukaFalls,churchofthegoodshepherd:nzBuildGoodShepherd,moerakiboulders:nzBuildMoeraki,
  'skytower':nzBuildSkyTower,
  'aucklandwarmemorialmuseum':nzBuildAucklandMuseum,'aucklandmuseum':nzBuildAucklandMuseum,
  'aucklandtownhall':null, // 占位：无模型时落回通用盒塔
  'edenpark':nzBuildEdenPark,
  'christchurchcathedral':nzBuildChristchurchCathedral,'christchurchcathedralchristchurch':nzBuildChristchurchCathedral,
  'cardboardcathedral':nzBuildCardboardCathedral,
  'dunedinrailwaystation':nzBuildDunedinStation,'dunedin':nzBuildDunedinStation, // "Dunedin" 站节点
  'larnachcastle':nzBuildLarnachCastle,
  'capereingalighthouse':nzBuildLighthouse,
  'lemonpaeroa':nzBuildLPBottle,'lemonandpaeroa':nzBuildLPBottle,
  'ohakunecarrot':nzBuildCarrot,'bigcarrot':nzBuildCarrot,
  'kiwi360':nzBuildKiwifruit,'bigkiwi':nzBuildKiwifruit,
  'bigdog':nzBuildTirauDog,'bigsheep':nzBuildTirauSheep,
  'crayfish':nzBuildCrayfish,'bigcrayfish':nzBuildCrayfish,'keanscrayfish':nzBuildCrayfish,
  'bigsalmon':nzBuildFish,'troutcentre':nzBuildFish,'nationaltroutcentre':nzBuildFish,
  'bigtui':nzBuildTuiBottle,
  'ototorohangakiwi':nzBuildKiwiBird,'otorohangakiwi':nzBuildKiwiBird,'giantkiwi':nzBuildKiwiBird,
};

function nzLandmarkModel(mark,add0,box0){
  // 条目可带 model 键直连（中文条目名匹配不到英文构建表）；包 POI 走名字匹配
  const build=NZ_MODEL_BUILDERS[mark.model]||NZ_MODEL_BUILDERS[nzNormName(mark.n)];
  if(!build){nationLandmarkModel(mark,add0,box0);return}
  const ry=(mark.yaw||0)*Math.PI/180,cy=Math.cos(ry),sy=Math.sin(ry);
  const add=(geo,color,x=0,y=0,z=0)=>add0(geo.rotateY(ry),color,cy*x+sy*z,y,-sy*x+cy*z);
  const box=(x,y,z,w,h,d,color)=>add(new T.BoxGeometry(w,h,d),color,x,y,z);
  build(mark,add,box);
}

// —— 全国世界追加地标（不在包 POI 里的）：名字被已有 POI 同名占用时 commit 会自动去重，
// 命中 NZ_MODEL_BUILDERS 的包 POI 则直接替代其模型。坐标 = tools/find-nz-landmarks.py 实测
// （OSM 轮廓/节点 → aeqd nation 帧），yaw = −长轴方位角（dims 输出）。
const NZ_EXTRA_LANDMARKS=[
  // Scenic sites use separate drivable waypoints from the regional road packs.
  {n:'胡卡瀑布',model:'hukafalls',x:286074,z:-312050,baseElevation:337.4,driveX:285992,driveZ:-311968,rx:12,rz:22,h:16,kind:'attraction'},
  {n:'好牧羊人教堂',model:'churchofthegoodshepherd',x:-185605,z:281200,driveX:-185604,driveZ:281235,rx:6,rz:7,h:10,kind:'cathedral',yaw:-15},
  {n:'摩拉基大圆石',model:'moerakiboulders',x:-154485,z:429864,driveX:-154469,driveZ:430558,rx:17,rz:14,h:3,kind:'attraction',yaw:-48},
  {n:'天空塔',model:'skytower',x:174967,z:-515914,rx:14,rz:14,h:328,kind:'tower'},
  {n:'奥克兰海港大桥',streamBridge:true,x:173621,z:-518047,rx:820,rz:40,h:64,kind:'attraction',span:244},
  {n:'奥克兰战争纪念博物馆',model:'aucklandwarmemorialmuseum',x:176335,z:-514484,rx:64,rz:44,h:42,kind:'attraction',yaw:-179.1},
  {n:'奥克兰市政厅',model:null,x:175054,z:-515385,rx:54,rz:25,h:40,kind:'attraction',yaw:-42.7},
  {n:'基督城大教堂',model:'christchurchcathedral',x:-13162,z:226098,rx:60,rz:50,h:56,kind:'cathedral',yaw:-151.2},
  {n:'纸板大教堂',model:'cardboardcathedral',x:-12786,z:226425,rx:28,rz:14,h:22,kind:'cathedral',yaw:-10},
  // 拉纳克城堡/但尼丁火车站不追加——otago 包 POI 已在（Larnach Castle / Dunedin 站节点），
  // 由 NZ_MODEL_BUILDERS 名字别名替代其通用盒塔
  // —— 公路巨型地标物（Big Things，全在 SH 旁）——
  {n:'L&P 巨型汽水瓶',model:'lemonpaeroa',x:254420,z:-454167,rx:3,rz:3,h:9,kind:'attraction'},
  {n:'奥阿库纳巨型胡萝卜',model:'ohakunecarrot',x:223926,z:-228215,rx:3,rz:3,h:9,kind:'attraction'},
  {n:'奥托罗杭阿巨几维鸟',model:'otorohangakiwi',x:211270,z:-366264,rx:5,rz:5,h:5,kind:'attraction'},
  {n:'雷卡亚巨型三文鱼',model:'bigsalmon',x:-62303,z:251369,rx:8,rz:4,h:6,kind:'attraction'},
  {n:'图朗伊巨型鳟鱼',model:'troutcentre',x:260369,z:-271593,rx:6,rz:3,h:6,kind:'attraction',body:0x6b6248},
  {n:'蒂劳"羊"楼',model:'bigsheep',x:259562,z:-387837,rx:9,rz:9,h:9,kind:'attraction',yaw:-81.6},
  {n:'蒂劳"狗"楼',model:'bigdog',x:259640,z:-387760,rx:9,rz:9,h:9,kind:'attraction',yaw:-81.6},
  {n:'Kiwi 360 巨型猕猴桃',model:'kiwi360',x:309492,z:-405784,rx:5,rz:5,h:9,kind:'attraction'},
  {n:'凯库拉巨型岩龙虾',model:'crayfish',x:72538,z:102252,rx:6,rz:4,h:6,kind:'attraction'},
  {n:'Tui 巨型啤酒瓶',model:'bigtui',x:245673,z:-93653,rx:3,rz:3,h:9,kind:'attraction'},
  {n:'雷因加角灯塔',model:'capereingalighthouse',x:-10945,z:-787434,rx:4,rz:4,h:18,kind:'attraction'},
];
