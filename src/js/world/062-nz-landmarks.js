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

// Sky Tower. Height changes follow the mapped building parts, from the
// concrete core through the two observation levels to the stepped aerial.
function nzBuildSkyTower(mark,add){
  const shell=0xcac8c1,steel=0x8798a3,glass=0x315469,rail=0xe7e4db,dark=0x41525f;
  const tier=(low,high,r0,r1,c)=>add(new T.CylinderGeometry(r1,r0,high-low,32),c,0,(low+high)/2,0);
  tier(0,7,12,10.4,dark);
  tier(7,9,11,10.9,rail);
  tier(9,182,6.1,6,shell);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    add(new T.CylinderGeometry(.86,1.38,150,8).translate(0,0,5.67).rotateY(a),shell,0,82,0);
    add(new T.BoxGeometry(.52,142,.23).translate(0,0,6.02).rotateY(a+Math.PI/8),steel,0,80,0);
  }
  for(const part of [
    [154,159,6.2,9.5,shell],[159,179,9.5,10.45,steel],[165,172,10.6,10.6,dark],
    [179,183,10.45,11.7,rail],[183,187,11.7,13.7,glass],[187,189,16.6,16.6,rail],
    [189,194,16.2,16.6,glass],[194,195,16.8,16.6,rail],[195,198,15.9,14.2,glass],
    [198,200,14.7,11,rail],[198,220,10.85,5.8,steel],[220,224,6.55,6.55,glass],
    [224,225,8,7.9,rail],[225,235,5.85,4.8,shell],[235,236,5.25,5.25,dark],
    [236,242,4.8,2.2,steel],[242,290,2.08,1.9,rail],[290,310,1.25,1.22,steel],[310,328,.62,.54,rail]
  ])tier(...part);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    add(new T.BoxGeometry(.2,5,.38).rotateX(.08).translate(0,0,16.38).rotateY(a),steel,0,191.5,0);
  }
  for(const y of [252,266,280,290,310]){
    const r=y<=290?2.1:1.27;
    tier(y-1,y,r,r,0xaf533f);
  }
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
  const {geo,spans}=nzHarbourSteel(at);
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
  const mesh=new T.Mesh(geo,asset('mat:bridge-steel',()=>new T.MeshStandardMaterial({
    vertexColors:true,roughness:.68,metalness:.16,side:T.DoubleSide
  })));
  mesh.name=mark.n;
  mesh.position.copy(origin);
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.roadDeck=1;mesh.visible=!roadsHidden;
  stream.root.add(mesh);stream.harbourBridge=mesh;
}

function nzHarbourSteel(at,portrait=false){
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
  const piers=portrait?[-107.3,134.7]:[-646.3,-544.3,-425.8,-298,-107.3,134.7];
  for(const s of piers){
    beam(at(s,-16,-2.4),at(s,16,-2.4),2.6,2.6,dark);
    beam(at(s,-6.5,-5.3),at(s,6.5,-5.3),5,6,0xa19f94);
    for(const side of [-4.4,4.4]){
      const base=at(s,side,-5.3);
      beam(base,base.clone().setY(-3),4.6,5.2,0x999889);
    }
  }
  const spans=portrait?[-183,...piers,183]:[-720,...piers,225];
  if(portrait){
    // In the world the road engine supplies the deck and barriers.
    for(let s=-183;s<183;s+=6){
      beam(at(s,0,-.55),at(s+6,0,-.55),33,1.1,dark);
      for(const side of [-16,16])beam(at(s,side,.5),at(s+6,side,.5),.54,1.08,edge);
    }
  }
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
  const geo=mergeGeo(parts);
  unit.dispose();
  return {geo,spans};
}
// Eden Park. The pitch has its own axis and centre inside the larger
// two-oval complex. Poles and floodlight arrays share the same x/z anchors.
function nzBuildEdenPark(mark,add,box){
  const frame=0xd6dce0,shadow=0x34495a,blue=0x447596,roof=0xb7c6cc;
  const oval=(profile,color)=>{
    const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64);
    add(g.scale(113,1,89),color);
  };
  oval([[.68,-2],[.68,1],[.83,11],[.85,12],[.97,20],[1,20],[1,-2],[.68,-2]],blue);
  oval([[.94,15],[1.015,15],[1.015,17],[.94,17]],shadow);
  oval([[.84,21],[1.035,22],[1.035,20],[.84,19.6],[.84,21]],frame);
  add(new T.CylinderGeometry(1,1,2,48).scale(80,1,64),0x49784b,0,-.7,0);
  for(let i=-5;i<=5;i++)box(i*10,.32,0,9.98,.08,70,i%2?0x579251:0x50864c);
  for(const x of [-55,-45,-23,0,23,45,55])box(x,.39,0,.29,.05,70,0xe3e6db);
  for(const s of [-1,1]){
    box(0,.39,35*s,110,.05,.24,frame);
    for(const z of [-2.8,2.8])box(s*50,6,z,.25,12,.25,frame);
    box(s*50,3,0,.25,.24,5.75,frame);
    // South grandstand rises above the continuous lower bowl.
    const h=s===1?32:27;
    box(0,10,s*81,152,21,20,shadow);
    box(0,h/2,s*89,153,h,5,roof);
    for(let j=-8;j<=8;j++){
      const x=j*8.9;
      add(new T.BoxGeometry(8.7,1.5,30).rotateX(-s*.08),frame,x,h,s*77);
      add(new T.BoxGeometry(8.7,1,20).rotateX(-s*.41),blue,x,h-6.3,s*78);
      box(x,10,s*91.6,1,22,.6,frame);
      box(x,16,s*91.8,7.4,5,.42,0x86a9b6);
      box(x,h-3.7,s*87,.5,7,.55,shadow);
    }
    for(const side of [-1,1]){
      const x=side*91,z=s*68;
      add(new T.CylinderGeometry(.7,1.2,43,10),frame,x,21.5,z);
      const yaw=Math.atan2(-x,-z);
      add(new T.BoxGeometry(12,4.2,1.6).rotateY(yaw),shadow,x,43.9,z);
      for(let i=-3;i<=3;i++)for(const y of [43,44.85])
        add(new T.BoxGeometry(1.36,1.38,.34).translate(i*1.58,0,.89).rotateY(yaw),0xffefbc,x,y,z);
    }
  }
}
// —— 奥克兰战争纪念博物馆（领地公园山丘上的新古典主义，OSM 126×87m）——
function nzBuildAucklandMuseum(mark,add,box){
  const stone=0xc7bca7,cream=0xe3d9c4,light=0xf0e7d6,glass=0x374d58,bronze=0x576b6b;
  // Northern portico, two flanking wings and the glass-domed southern atrium.
  box(0,1.2,0,86,2.4,124,stone);
  box(0,11,-2,83,18,101,cream);
  box(0,20.6,-2,85,1.4,103,light);
  box(0,21.6,-2,81,.7,99,bronze);
  for(const s of [-1,1]){
    box(s*34,11,53,14,18,14,cream);
    box(s*34,20.6,53,15,1.4,15,light);
    for(let i=-8;i<=8;i++){
      const z=i*5.7;
      box(s*41.6,10,z,.5,15,1,stone);
      for(const y of [6.2,13.2])box(s*41.55,y,z+2.75,.35,4,2.1,glass);
    }
    for(let i=-1;i<=1;i++)box(s*34+i*3,11,60,1.5,7,.45,glass);
  }
  box(0,10.8,49,54,16,.8,glass);
  for(let i=0;i<8;i++){
    const x=(i-3.5)*6.9;
    add(new T.CylinderGeometry(.92,1.15,14.4,14),light,x,10.4,57);
    for(const y of [3.3,17.65])box(x,y,57,2.75,1,2.75,stone);
  }
  for(let k=0;k<6;k++)box(0,2.5+k*.16,59-k,55,.28,7,light);
  box(0,19.2,54,56,3.3,11,cream);
  box(0,21.1,54,57,.64,12,light);
  for(let k=-10;k<=10;k++)box(k*2.56,19.45,59.58,.6,1.85,.28,stone);
  add(new T.CylinderGeometry(27,28,17,36).scale(1,1,.86),stone,0,10,-38);
  add(new T.CylinderGeometry(27.5,27.5,3.3,36).scale(1,1,.86),glass,0,20,-38);
  add(new T.SphereGeometry(1,36,8,0,Math.PI*2,0,Math.PI/2).scale(26,7.45,22),0x829799,0,21.55,-38);
  for(let i=0;i<8;i++){
    const arc=new T.TorusGeometry(1,.009,4,22,Math.PI).rotateY(i*Math.PI/8).scale(26.1,7.6,22.1);
    add(arc,cream,0,21.55,-38);
  }
}

// A ridge parallel to local X. Close the gable ends to avoid hollow roofs.
function nzGable(add,x,y,z,w,rise,d,color){
  const path=new T.Shape([new T.Vector2(-d/2,0),new T.Vector2(d/2,0),new T.Vector2(0,rise)]);
  add(new T.ExtrudeGeometry(path,{depth:w,bevelEnabled:false}).rotateY(Math.PI/2),color,x-w/2,y,z);
}
// —— 基督城大教堂（哥特石造，方塔尖顶）——
// Historic pre-earthquake silhouette: separate north-west belfry, west
// rose window, transepts, a raised nave and low aisle roofs.
function nzBuildChristchurchCathedral(mark,add,box){
  const stone=0x898481,trim=0xd3c9b3,roof=0x455362,glass=0x233b4b;
  box(0,.28,0,65,.56,19,trim);
  box(0,6,0,64,12,18,stone);
  nzGable(add,0,12,0,65,4,20,roof);
  box(0,10,0,65,20,12,stone);
  nzGable(add,0,20,0,66,7,13.4,roof);
  box(10,8,0,13,16,35,stone);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(9,.58,36).rotateZ(-s*.77),roof,10+s*3.15,19,0);
    for(let i=-4;i<=4;i++){
      const x=i*6.65;
      if(x>2&&x<18)continue;
      box(x,5.8,s*9.5,1.1,11.6,2.6,trim);
      box(x,15.7,s*6.06,.7,8.6,.7,trim);
      for(let j=0;j<2;j++){
        const u=x-2.25+j*1.8;
        box(u,6.2,s*9,1.2,6.2,.36,glass);
        box(u,17,s*6,.95,3.7,.34,glass);
        add(new T.ConeGeometry(.83,1.6,4).rotateY(Math.PI/4),glass,u,10,s*9);
      }
    }
    for(let j=-2;j<=2;j++)box(10+j*2.18,9,s*17.55,1.35,10,.4,glass);
    box(10,15.8,s*17.62,13.5,.7,.7,trim);
  }
  for(let j=-1;j<=1;j++){
    box(-32.6,4,j*3.4,.5,7,2.5,glass);
    add(new T.TorusGeometry(1.34,.22,4,10,Math.PI).rotateY(Math.PI/2),trim,-32.94,7,j*3.4);
  }
  add(new T.CylinderGeometry(4.25,4.25,.4,24).rotateZ(Math.PI/2),glass,-32.7,14.6,0);
  add(new T.TorusGeometry(4.2,.45,6,24).rotateY(Math.PI/2),trim,-32.95,14.6,0);
  for(let i=0;i<6;i++)add(new T.BoxGeometry(.32,8.1,.23).rotateX(i*Math.PI/6),trim,-33,14.6,0);
  const x=-25,z=-12;
  box(x,14.5,z,10,29,10,stone);
  for(const y of [2,12,20,29])box(x,y,z,11,.8,11,trim);
  for(const s of [-1,1])for(const k of [-1,1]){
    box(x+4.65*s,15,z+4.65*k,1.35,30,1.35,trim);
    add(new T.ConeGeometry(1.2,6,4),roof,x+4.65*s,33,z+4.65*k);
    box(x+5*s,24,z+k*1.65,.3,5.5,1.45,glass);
    box(x+1.65*s,24,z+5*k,1.45,5.5,.3,glass);
  }
  add(new T.CylinderGeometry(4.3,5.2,4,8),trim,x,31,z);
  add(new T.ConeGeometry(4.6,28,8),roof,x,47,z);
  box(x,61.5,z,.28,3,.28,trim);
  box(x,62,z,1.7,.26,.28,trim);
}
// —— 纸板大教堂（基督城，A 形过渡教堂）——
function nzBuildCardboardCathedral(mark,put){
  // The end glazing and paper-tube rafters use the same section as the roof.
  const sx=39.3/54,sz=24.8/16;
  const add=(g,c,x,y,z)=>put(g.scale(sx,1,sz),c,x*sx,y,z*sz);
  const box=(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z);
  const ivory=0xfff2d6,glass=0x275165;
  box(0,.2,0,52,.4,16,0xb7af9e);
  box(0,2,0,51,4,14,glass);
  const angle=Math.atan2(18,7),length=Math.hypot(18,7);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(52,.45,length).rotateX(s*angle),0xe1ddce,0,13,s*3.5);
    for(let x=-26;x<=26;x+=2)
      add(new T.CylinderGeometry(.16,.16,length,6).rotateX(-s*(Math.PI/2-angle)),ivory,x,13,s*3.7);
    for(let x=-25;x<=25;x+=5)box(x,2,s*7,.25,4,.32,ivory);
  }
  // Inset each pane slightly to keep the triangular frame visible.
  const colors=[0xd55336,0x268f9e,0xf0b543,0x4571ac,0x944661,0x7bc8be];
  for(const s of [-1,1]){
    const pane=(points,x,color,scale)=>{
      const shape=new T.Shape(points.map(([z,y])=>new T.Vector2(z,y)));
      const geo=new T.ExtrudeGeometry(shape,{depth:.08,bevelEnabled:false});
      const cy=points.reduce((v,p)=>v+p[1],0)/3,cz=points.reduce((v,p)=>v+p[0],0)/3;
      add(geo.translate(-cz,-cy,0).scale(scale,scale,1).rotateY(Math.PI/2),color,s*x,cy,-cz);
    };
    pane([[-7,4],[7,4],[0,22]],25.68,ivory,1);
    for(let row=0;row<5;row++){
      const y=4+row*3.6;
      for(let j=0;j<5-row;j++){
        const z=-7+row*1.4+j*2.8;
        pane([[z,y],[z+2.8,y],[z+1.4,y+3.6]],25.86,colors[(row*3+j)%6],.88);
        if(j<4-row)pane([[z+1.4,y+3.6],[z+2.8,y],[z+4.2,y+3.6]],25.86,glass,.89);
      }
    }
    for(let k=-3;k<=3;k++)box(s*25.6,2,k*2,.3,4,.15,ivory);
    box(s*26,4,0,2,.25,15,ivory);
  }
}

// Dunedin's basalt and limestone arcade, tiled pavilions and clock tower.
function nzBuildDunedinStation(mark,add,box){
  const dark=0x514c48,stone=0xeadbb9,red=0xa94731,glass=0x19313c;
  box(0,6,0,120,12,19,dark);
  box(0,12,0,122,.7,20,stone);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(122,.55,11.8).rotateX(s*.52),red,0,15,s*5);
    for(let i=-11;i<=11;i++){
      const x=i*5;
      box(x,3,s*9.6,3.6,5,.4,glass);
      box(x,9,s*9.6,2.6,3.7,.46,stone);
      box(x,9,s*9.9,2,3,.25,glass);
      box(x,9,s*10.1,.16,3,.15,stone);
      box(x-2.5,2,s*11,.65,4,.75,stone);
      add(new T.TorusGeometry(2.5,.34,5,10,Math.PI),stone,x,4,s*11);
    }
    box(57.5,2,s*11,.65,4,.75,stone);
    box(0,6.8,s*10.4,120,.45,3,stone);
  }
  for(const x of [-55,0,55]){
    box(x,8,0,10,16,23,dark);
    box(x,16,0,11,.7,24,stone);
    add(new T.ConeGeometry(8,7,4).rotateY(Math.PI/4).scale(1,1,2.12),red,x,19.7,0);
    for(const s of [-1,1]){
      box(x,3,s*11.6,5,6,.3,glass);
      add(new T.CylinderGeometry(2.5,2.5,.35,16).rotateX(Math.PI/2),glass,x,6,s*11.6);
      add(new T.TorusGeometry(2.8,.38,5,12,Math.PI),stone,x,6,s*11.9);
      for(const k of [-1,1]){
        box(x+k*4.6,8,s*11.5,.72,16,.72,stone);
        box(x+k*2,12,s*11.6,2,4,.4,glass);
      }
    }
  }
  // The tower, including the finial, is 37 metres tall.
  const tx=17;
  box(tx,13.5,0,9,27,10,dark);
  for(const y of [16,20,27])box(tx,y,0,10,.7,11,stone);
  for(const s of [-1,1]){
    for(const k of [-1,1])box(tx+k*4.15,21,s*4.88,.8,13,.85,stone);
    add(new T.CylinderGeometry(2.6,2.6,.4,24).rotateX(Math.PI/2),stone,tx,23.45,s*5);
    add(new T.TorusGeometry(2.7,.16,5,24),red,tx,23.45,s*5.18);
    for(const a of [-1,.9])add(new T.BoxGeometry(.22,2,.24).rotateZ(a),glass,tx-.86*Math.sin(a),23.45+.86*Math.cos(a),s*5.25);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      add(new T.BoxGeometry(.12,.4,.2).rotateZ(a),glass,tx-2.22*Math.sin(a),23.45+2.22*Math.cos(a),s*5.23);
    }
    for(const k of [-1,0,1])box(tx+k*2,18.25,s*5,1,2.8,.3,glass);
  }
  add(new T.CylinderGeometry(2.9,7.42,5,4).rotateY(Math.PI/4),red,tx,29.85,0);
  add(new T.CylinderGeometry(2,2.3,1.5,8),stone,tx,33,0);
  add(new T.ConeGeometry(2.25,2.35,8),red,tx,34.85,0);
  box(tx,36,0,.22,2,.22,stone);
}

function nzBuildLarnachCastle(mark,add,box){
  const stone=0x948877,cream=0xf2e6cc,slate=0x394651,glass=0x20333e;
  box(0,6,0,33,12,18,stone);
  add(new T.CylinderGeometry(5,12.8,5,4).rotateY(Math.PI/4).scale(1.84,1,1),slate,0,14.5,0);
  for(const s of [-1,1]){
    for(const x of [-13,-9,-5,5,9,13]){
      for(const y of [3,8.6]){
        box(x,y,s*9,2.3,4,.35,cream);
        box(x,y,s*9.21,1.85,3.56,.15,glass);
        box(x,y,s*9.32,.13,3.6,.1,cream);
        box(x,y+.4,s*9.32,1.9,.14,.1,cream);
      }
    }
    for(const y of [.35,5.8,11.5])box(0,y,s*10.5,34,.4,3.6,cream);
    for(let x=-16;x<=16;x+=2){
      box(x,6,s*12,.19,11,.19,cream);
      for(const y of [5,10.7])add(new T.TorusGeometry(.91,.09,4,8,Math.PI),cream,x, y,s*12);
    }
    for(const y of [1.5,7])box(0,y,s*12,33,.16,.22,cream);
    for(const x of [-11,11]){
      box(x,16,s*3,2,7,1.7,stone);
      box(x,19.5,s*3,2.4,.6,2,cream);
    }
    for(let i=-3;i<=3;i++)box(s*16.52,7,i*2.4,.2,5,1.3,glass);
  }
  // Rear service wing, low connecting gallery and glazed entrance.
  box(0,4,-15,19,8,8,stone);
  nzGable(add,0,8,-15,20,3,9,slate);
  for(let k=-3;k<=3;k++)box(k*2.55,4.6,-19,1.4,3.5,.25,glass);
  box(0,11.5,11,8,23,8,stone);
  for(const y of [6,12,18,22.8])box(0,y,11,8.6,.5,8.6,cream);
  box(0,2.6,15,3.5,5,.25,0x503027);
  for(const s of [-1,1]){
    for(const y of [9,15,20]){
      box(s*1.45,y,15,1.3,3.7,.28,glass);
      box(s*4,y,11,.3,3.7,1.6,glass);
    }
    for(let k=-3;k<=3;k+=2){
      box(k,24,s*3.7+11,1.2,2,.65,stone);
      box(s*3.7,24,k+11,.65,2,1.2,stone);
    }
  }
}
function nzNelsonCathedral(mark,add,box){
  const stone=0x99958e,trim=0xd5d1c3,glass=0x30414e;
  box(0,6,0,14,12,53,stone);
  box(0,6,8,29,12,10,stone);
  box(0,12,0,12,11,46,stone);
  for(const s of [-1,1]){
    add(new T.BoxGeometry(8.5,.52,47).rotateZ(-s*.64),0x5a6667,3.35*s,20,0);
    for(let i=-5;i<=5;i++){
      box(s*7,5.8,4*i,1,11.6,.65,trim);
      box(s*7,6,4*i+2,.45,7.5,1.8,glass);
    }
    for(const k of [-1,1])box(s*4,17,-22+4*k,1.65,34,1.65,trim);
  }
  for(const y of [16,20,32,34.5])box(0,y,-22,10.3,1,10.3,stone);
  box(0,7,-26.6,5,12,.5,glass);
  for(let i=-3;i<=3;i++)box(i,9,-26.9,.22,10,.4,trim);
}
function nzMotuekaMuseum(mark,add,box){
  const cream=0xf1e8d4,ochre=0xc19468,glass=0x344c55;
  box(0,4,0,27,8,14,ochre);
  box(0,8,0,28,.65,15,cream);
  box(0,8.9,6.8,11,2,1.4,cream);
  for(let i=-4;i<=4;i++){
    box(i*3,4,7,2.2,6,.36,cream);
    box(i*3,4,7.2,1.75,5.55,.2,glass);
    box(i*3,4.6,7.34,1.8,.16,.12,cream);
    box(i*3,4,7.34,.14,5.6,.12,cream);
  }
  box(0,1.8,7.48,2.1,3.6,.35,glass);
  box(0,3.8,7.6,4,.32,1.8,cream);
}
// —— 雷因加角灯塔（SH1 北端，白色圆塔）——
function nzBuildLighthouse(mark,add,box){
  const white=0xf5f2e5,dark=0x272e34;
  const drum=(a,b,y,h,c)=>add(new T.CylinderGeometry(a,b,h,24),c,0,y,0);
  drum(3.8,3.95,.28,.56,0xb8afa0);
  drum(2.4,3.34,3.4,5.9,white);
  drum(3.25,2.35,6.4,.64,white);
  drum(3.26,3.26,6.76,.18,dark);
  drum(1.68,1.7,7.8,2.1,0x54828b);
  drum(.4,2.05,9.27,1.1,dark);
  drum(.12,.2,9.82,.36,white);
  box(0,1.8,3.05,1.22,2.56,.65,dark);
  box(0,3.16,3.04,1.65,.24,.92,white);
  for(let k=0;k<16;k++){
    const a=k*Math.PI/8;
    box(3*Math.cos(a),7.32,3*Math.sin(a),.09,1.07,.09,dark);
    box(1.68*Math.cos(a),7.84,1.68*Math.sin(a),.12,2.12,.12,dark);
  }
  for(const y of [7.3,7.82])add(new T.TorusGeometry(3,.06,4,24).rotateX(Math.PI/2),dark,0,y,0);
}

// Roadside sculptures. The bottles share a profile but have different glass,
// label bands, shoulders, necks and crown seals.
function nzBottle(add,h,beer){
  const glass=beer?0x633523:0x563120,band=beer?0xc94426:0xf1cc40;
  const tier=(bottom,top,r,b,c)=>add(new T.CylinderGeometry(b*h,r*h,h*(top-bottom),24),c,0,h*(top+bottom)/2,0);
  tier(0,.07,.267,.245,0x968f84);
  tier(.07,.11,.149,.16,glass);
  tier(.11,.62,.16,.16,glass);
  tier(.62,.7,.16,.133,glass);
  tier(.7,.78,.133,.065,glass);
  tier(.78,.955,.065,.055,glass);
  tier(.955,1,.066,.067,band);
  tier(.21,.54,.162,.162,0xfdf3ca);
  tier(.227,.523,.164,.164,band);
  tier(.32,.39,.165,.165,beer?0x31251f:0x2a593b);
  tier(.82,.9,.064,.06,band);
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10;
    add(new T.BoxGeometry(.009*h,.026*h,.007*h).translate(0,0,.067*h).rotateY(a),0xf3deb4,0,.971*h,0);
  }
}
function nzBuildLPBottle(mark,add){nzBottle(add,mark.h,false)}
function nzBuildTuiBottle(mark,add){nzBottle(add,mark.h,true)}

function nzBuildCarrot(mark,add,box){
  box(0,.27,0,3.7,.54,3.7,0x958b75);
  const profile=[[0,.4],[.4,.4],[.76,1.8],[1.23,4],[1.57,6.2],[1.52,6.8],[1.14,7.25],[0,7.4]];
  add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),20),0xf07c20);
  for(const [y,r] of [[2.1,.83],[3,1.01],[4.4,1.31],[5.1,1.42],[6.3,1.56]]){
    add(new T.TorusGeometry(r,.055,4,16,3.6).rotateX(Math.PI/2).rotateY(y*4),0xb9571a,0,y,0);
  }
  for(let i=0;i<11;i++){
    const g=new T.SphereGeometry(1,7,6).scale(.24,1.13,.32).translate(0,.8,0);
    add(g.rotateZ(.24+.27*(i%3)).rotateY(i*2.4),i%2?0x467d35:0x69973d,0,7.1,0);
  }
}
function nzBuildKiwifruit(mark,add,box){
  box(0,.4,0,4.5,.8,3.6,0x8e9184);
  const disc=(r,depth,z,color)=>add(new T.CylinderGeometry(r,r,depth,36).rotateX(Math.PI/2).scale(.82,1,1),color,0,4.85,z);
  disc(4.14,2.4,0,0x895d39);
  for(const s of [-1,1]){
    disc(3.85,.08,s*1.21,0x89b941);
    disc(2.71,.09,s*1.27,0xb4cd53);
    disc(1.5,.08,s*1.33,0xf3e7ae);
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16;
      add(new T.SphereGeometry(.13,6,5).scale(.9,1.75,.75).rotateZ(-a),0x302718,1.8*Math.sin(a),4.85+2.19*Math.cos(a),s*1.34);
    }
  }
}

// Tīrau's corrugated iron animals double as buildings. Keep doors and windows
// at street level, under the curved eaves and the overhanging head.
function nzTirauAnimal(add,box,dog){
  const iron=dog?0xb8c4c6:0xf0e9dc,coal=0x34383b,glass=0x294c5d;
  const oval=(x,y,z,w,h,d,c)=>add(new T.SphereGeometry(1,14,9).scale(w,h,d),c,x,y,z);
  const length=dog?18:19,depth=dog?3.58:6;
  box(1,2,0,length,4,depth*2,iron);
  oval(1,4,0,length*.55,3.55,depth,iron);
  for(let i=-8;i<=8;i++){
    const r=Math.sqrt(1-(i/(length*.55))**2);
    add(new T.TorusGeometry(1,.014,4,12,Math.PI).rotateY(Math.PI/2).scale(1,3.55*r,depth*r),0x899a9b,1+i,4,0);
  }
  for(const s of [-1,1]){
    for(let i=-3;i<=3;i++){
      box(1+i*2.2,1.86,s*depth,1.92,2.94,.14,glass);
      box(1+i*2.2,2.5,s*(depth+.1),2.1,.11,.15,iron);
    }
    box(1,3.52,s*depth,length,.23,.79,0x64777a);
    for(const x of [-6,8])box(x,1.1,s*(depth-.25),1.6,2.2,1,coal);
    oval(-9,7.1,s*2,1.05,dog?1.85:.58,.77,coal);
    oval(-10.66,6.58,s*1.31,.44,.48,.43,0xfff5d9);
    oval(-10.92,6.58,s*1.45,.29,.32,.29,coal);
  }
  oval(-8.78,6.1,0,2.55,2.47,2.42,dog?iron:coal);
  oval(-11.23,5.65,0,1.96,1.09,1.45,dog?iron:coal);
  oval(-12.92,6,0,.61,.61,.99,0x1d242a);
  if(dog){
    oval(-12,4.45,.51,.63,1.02,.24,0xd46756);
    add(new T.CylinderGeometry(.28,.61,4.35,10).rotateZ(-.65),iron,10,5.35,0);
    for(let i=0;i<3;i++)oval(2+i*1.42,5.65,1.15,1.3,1.27,2.1,coal);
  }else{
    for(let i=0;i<6;i++)oval(-8+i*3.25,6.72,0,2.43,2.2,3.64,iron);
    box(1,2,-8,17,4,6,0xb2b3a4);
    nzGable(add,1,4,-8,17.4,2,6.4,0x787d80);
  }
}
function nzBuildTirauDog(mark,add,box){nzTirauAnimal(add,box,true)}
function nzBuildTirauSheep(mark,add,box){nzTirauAnimal(add,box,false)}
function nzBuildCrayfish(mark,add,box){
  const shell=0xbb4330,orange=0xec7841;
  box(0,1,0,8,2,2.8,0x737c76);
  const oval=(x,y,z,w,h,d,c)=>add(new T.SphereGeometry(1,12,8).scale(w,h,d),c,x,y,z);
  oval(1.1,3.64,0,2.15,1.38,1.21,shell);
  for(let i=0;i<6;i++)oval(-.6-.57*i,3.58-.12*i,0,.69,1.18-.086*i,1.13-.083*i,i%2?shell:orange);
  for(const s of [-1,1]){
    oval(-4.21,2.9,.5*s,1.18,.28,.85,shell);
    oval(2.76,4.43,.64*s,.27,.32,.27,0x301e1b);
    for(let i=0;i<5;i++){
      const x=-.58+i*.62;
      add(new T.CylinderGeometry(.11,.16,1.72,6).rotateX(-s*.79),orange,x,3.34,s*1.37);
      add(new T.CylinderGeometry(.16,.07,1.46,6).rotateX(-s*.56),shell,x,2.17,s*2.32);
    }
    add(new T.CylinderGeometry(.04,.14,3.88,7).rotateZ(-1.11).rotateY(-s*.32),orange,4.16,5.06,s*1.16);
  }
}
function nzBuildFish(mark,add,box){
  const body=mark.body||0x69899b,belly=0xd3d5c6;
  box(0,1.36,0,3.4,2.72,2.3,0x857b6a);
  const oval=(x,y,z,w,h,d,c)=>add(new T.SphereGeometry(1,w<.3?6:16,w<.3?4:8).scale(w,h,d),c,x,y,z);
  oval(0,3.97,0,5.27,1.65,1.24,body);
  oval(0,3.4,0,5,1.21,1.12,belly);
  oval(4.25,3.98,0,1.6,1.02,.86,body);
  const fin=(pts,c)=>{
    const shape=new T.Shape(pts.map(p=>new T.Vector2(...p)));
    add(new T.ExtrudeGeometry(shape,{depth:.24,bevelEnabled:false}),c,0,0,-.12);
  };
  fin([[-4.1,4],[-6.72,5.78],[-6.12,4.06],[-6.81,2.24]],body);
  fin([[.45,5.35],[-1,6.1],[-1.66,5.16]],body);
  for(const s of [-1,1]){
    oval(4.81,4.22,s*.74,.24,.24,.13,0x141e22);
    oval(2,3.8,s*1.07,1.16,.43,.16,mark.body?0xc57363:0x456478);
    for(let i=0;i<10;i++)oval(-3+i*.62,4.81+.1*(i%2),s*(.99-.028*(i-5)**2/2),.1,.1,.1,0x353b3d);
  }
  box(5.49,3.91,0,.78,.12,1.02,0x373537);
}
function nzBuildKiwiBird(mark,add,box){
  const brown=0x886448,dark=0x48392c;
  add(new T.SphereGeometry(1,16,12).scale(2.73,1.91,1.86).rotateZ(.16),brown,-.84,3,0);
  add(new T.SphereGeometry(1.02,12,9),0x705137,1.46,3.56,0);
  add(new T.CylinderGeometry(.055,.24,3.4,9).rotateZ(-2.31),0xd7ad77,3.18,2.1,0);
  for(const s of [-1,1]){
    add(new T.SphereGeometry(.146,8,6),0x24211a,2.06,3.75,s*.79);
    add(new T.CylinderGeometry(.18,.24,1.85,8),dark,-.73,1,s*.62);
    for(const k of [-1,0,1])add(new T.BoxGeometry(1.04,.18,.21).rotateY(k*.42),dark,-.35,.09,s*.62+k*.21);
  }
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

// The two street elevations of the Town Hall meet at the clock tower.
function nzTownHall(mark,add,box){
  const cream=0xe4d8c1,trim=0xffedca,stone=0x9a8d80,glass=0x334954;
  const outline=[[-52,-24],[48,-24],[54,-21],[54,-15],[-24,24],[-42,3],[-52,3]];
  const floor=(lo,hi,c)=>{
    const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
    add(new T.ExtrudeGeometry(shape,{depth:hi-lo,bevelEnabled:false}).rotateX(-Math.PI/2),c,0,lo,0);
  };
  floor(-2,6,stone);floor(6,17,cream);floor(17,18,trim);
  nzGable(add,-17,18,-10,65,7,26,0x596269);
  for(const [x,z,angle,n] of [[-2,-24,0,19],[15,4.5,Math.atan(.5),16]]){
    const face=(u,y,w,h,c)=>add(new T.BoxGeometry(w,h,.72).translate(u,0,0).rotateY(angle),c,x,y,z);
    for(let i=0;i<n;i++){
      const u=(i-(n-1)/2)*5.1;
      face(u,3,2.85,4.9,glass);
      face(u,10.8,2.5,5.5,glass);
      face(u+2.22,11.1,.56,10.5,trim);
      add(new T.TorusGeometry(1.25,.28,5,10,Math.PI).translate(u,0,0).rotateY(angle),trim,x,13.55,z);
    }
    for(const y of [6,15.5,17.8])face(0,y,n*5.1,.58,trim);
  }
  box(46,11,-18,11.8,22,11.8,cream);
  const tower=(g,c,x=0,y=0,z=0)=>add(g.scale(2.58,1.62,2.58),c,46+x*2.58,y*1.62+4.36,-18+z*2.58);
  nzClockTower({style:'classic',h:22},tower,(x,y,z,w,h,d,c)=>tower(new T.BoxGeometry(w,h,d),c,x,y,z));
}

// Low-poly silhouettes. Heights and finishes are approximate.
function nzCastlepoint(mark,add,box){
  const white=0xf8f6ed,trim=0x343e42;
  const ring=(a,b,h,y,c)=>add(new T.CylinderGeometry(a,b,h,24),c,0,y,0);
  ring(3.6,3.9,1,.25,0xaba99d);
  ring(1.94,3.25,17,9.2,white);
  for(let i=0;i<5;i++){
    const y=2+i*3.4,r=3.25-i*.262;
    ring(r+.03,r+.04,.1,y,0xd3d4cf);
    if(i)box(-r+.15,y+.9,0,.26,1,.57,trim);
  }
  box(-3.2,1.85,0,1.45,2.7,2,white);
  box(-3.95,1.75,0,.1,2.3,1.2,trim);
  ring(2.85,1.94,.8,18,white);
  ring(2.9,2.9,.18,18.45,trim);
  ring(1.65,1.65,2.55,19.8,0x8bbed0);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    box(2.75*Math.cos(a),19.05,2.75*Math.sin(a),.09,1.1,.09,white);
    box(1.65*Math.cos(a),19.8,1.65*Math.sin(a),.1,2.6,.1,trim);
  }
  for(const y of [19,19.6])add(new T.TorusGeometry(2.75,.06,5,24).rotateX(Math.PI/2),white,0,y,0);
  ring(1.95,1.95,.22,21.1,trim);
  ring(.23,1.95,1.28,21.85,trim);
  ring(.08,.12,.55,22.75,trim);
}

function nzRegionalTower(mark,add,box){
  const {h,style}=mark;
  const ivory=0xf4ead4,ink=0x283841,red=0xb43023,stone=0x958879;
  const drum=(top,bottom,y,height,c)=>add(new T.CylinderGeometry(top,bottom,height,16),c,0,y,0);
  if(style==='light'||style==='stripe'){
    const shaft=h-4,r=mark.radius;
    if(mark.annex){
      // Nugget Point's service room adjoins the landward side of the light.
      box(-4.4,1.77,0,7.9,3.54,5.3,ivory);
      for(const s of [-1,1]){
        add(new T.BoxGeometry(8.4,.22,3.04).rotateX(s*.4),ink,-4.45,4,s*1.36);
        for(const x of [-6.8,-4.1])box(x,1.96,2.65*s,1,1.42,.16,ink);
      }
      box(-8.36,1.15,0,.17,2.3,1.15,ink);
    }
    for(let i=0;i<5;i++)drum(r-(i+1)*.22,r-i*.22,(i+.5)*shaft/5,shaft/5,style==='stripe'&&i%2?red:ivory);
    box(0,1.2,r-.22,1,2.4,.5,ink);
    for(let i=1;i<4;i++)box(0,shaft*i/4,r-.28*i,.5,.9,.28,ink);
    drum(2.25,1.85,shaft,.48,ink);
    drum(1.4,1.4,shaft+1.4,2.4,0x87c6ca);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      box(Math.cos(a)*1.4,shaft+1.4,Math.sin(a)*1.4,.12,2.4,.12,ink);
    }
    for(const y of [shaft+.6,shaft+1.08])
      add(new T.TorusGeometry(2.11,.045,4,24).rotateX(Math.PI/2),ink,0,y,0);
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6;
      box(2.11*Math.sin(a),shaft+.62,2.11*Math.cos(a),.08,.98,.08,ink);
    }
    drum(.15,1.8,h-.7,1.4,style==='stripe'?red:ink);
    return;
  }
  if(style==='water'||style==='keep'){
    const water=style==='water',r=water?5.5:2.55,c=water?0x9d4730:stone;
    drum(r,r+.6,h*.5-.48,h-.96,c);
    drum(r+.4,r+.3,h-1,.35,ivory);
    for(const y of [.08,.72,.94])drum(r+.7,r+.7,h*y,.65,ivory);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      const detail=(y,w,height,depth,color)=>add(new T.BoxGeometry(w,height,.65).translate(0,0,depth).rotateY(a),color,0,y,0);
      detail(h-.8,water?1:.53,1.6,r,c);
      if(i%2)detail(h*.39,.65,h*.7,r+.25,c);
      else for(const y of [.22,.45,.64,.84])detail(h*y,.82,2.7,r+.15,ink);
    }
    return;
  }
  nzClockTower(mark,add,box);
}

// Dimensions are in metres. Each face uses local +Z for its outward normal,
// including the hour markers and hands on the back and side dials.
function nzClockTower({style,h,footprint=[5,5],finish},add,box){
  const [w,d]=footprint,scale=Math.min(w,d);
  const cream=0xf1e9d3,ink=0x23343b,copper=0x38645e,stone=0x82776c;
  const gothic=style==='gothic',pavilion=style==='pavilion',coastal=style==='coastal';
  const open=style==='bell'||pavilion||style==='lantern';
  const wall=finish??({deco:0xe5d4ac,classic:0xe5c9a2,modern:0xbac6c5,gothic:copper,
    bell:0x81372c,lantern:0x435361,pavilion:0xb9aaa0,coastal:stone})[style];
  const cap=({gothic:7,classic:scale*.63,pavilion:2.7,lantern:4,bell:1.7,coastal:1})[style]??.95;
  const head=Math.min(4,scale*.86),eave=h-cap,shaft=eave-head,dial=eave-head/2;
  const stem=coastal?.31:pavilion?.56:.78,body=coastal?.36:pavilion?.65:.87;
  const tier=(y,height,ratio,color)=>box(0,y,0,w*ratio,height,d*ratio,color);
  tier(-.47,1.56,1,stone);
  tier(.48,.35,.94,cream);
  if(coastal){
    // Sumner's mapped rectangle includes the broad stone shelter.
    tier(2.95,.42,.94,stone);
    tier(3.25,.21,.88,cream);
    for(const a of [-1,1])for(const b of [-1,1])
      box(a*w*.397,1.52,b*d*.397,1,2.9,1,stone);
  }
  if(!open)tier(shaft/2,shaft,stem,wall);
  else{
    tier(.94,1,stem,wall);
    tier(shaft-1.1,2.2,stem,wall);
    if(style==='bell'){
      add(new T.CylinderGeometry(.29,.69,.9,12),0xab8652,0,shaft-2.57,0);
      add(new T.SphereGeometry(.15,8,6),ink,0,shaft-3,0);
    }
  }
  const post=Math.min(.52,scale*.1);
  for(const a of [-1,1])for(const b of [-1,1]){
    const x=a*(w*stem-post*.54)/2,z=b*(d*stem-post*.54)/2;
    box(x,shaft*.5,z,post,shaft,post,style==='modern'?ink:open?wall:cream);
    if(gothic){
      box(x,eave-.95,z,.37,4.8,.37,cream);
      add(new T.ConeGeometry(.42,1.8,4),copper,x,eave+2.35,z);
    }
  }
  tier(dial,head,body,wall);
  for(const y of [shaft,eave])tier(y,.25,body+.075,cream);
  const r=Math.min(scale*body*.398,head*.39);
  for(let side=0;side<4;side++){
    const a=side*Math.PI/2,u=side%2?d:w,v=side%2?w:d;
    const put=(g,c,x,y,z)=>add(g.translate(x,0,z).rotateY(a),c,0,y,0);
    const detail=(x,y,z,width,height,color)=>put(new T.BoxGeometry(width,height,.095),color,x,y,z);
    const front=stem*v/2,plane=body*v/2;
    if(!open){
      const base=coastal?3.6:1.32,len=shaft-base-.36;
      if(style==='deco'){
        for(const k of [-1,0,1])detail(k*u*.135,base+len/2,front,u*.06,len-Math.abs(k)*.62,ink);
        detail(0,1.1,front,u*.32,.6,0x866942);
      }else if(gothic){
        for(let j=0;j<3;j++){
          const y=base+(j+.5)*len/3;
          detail(0,y,front,u*.31,len/3-.28,ink);
          for(const k of [-1,1])put(new T.BoxGeometry(.11,len/3,.12).rotateZ(k*.41),cream,0,y,front+.07);
        }
      }else{
        detail(0,base+len/2,front,u*stem*.35,len,ink);
        if(style==='modern')for(const k of [-1,1])detail(k*u*.19,base+len/2,front,.14,len,copper);
        else for(let j=1;j<=4;j++)detail(0,base+len*j/5,front+.064,u*stem*.36,.1,cream);
      }
    }
    for(const [size,z,c] of [[1.08,.06,ink],[.96,.135,cream]])
      put(new T.CylinderGeometry(r*size,r*size,.105,24).rotateX(Math.PI/2),c,0,dial,plane+z);
    for(let i=0;i<12;i++)
      put(new T.BoxGeometry(.07,r*.15,.06).translate(0,r*.81,0).rotateZ(i*Math.PI/6),ink,0,dial,plane+.2);
    for(const [angle,len] of [[-.96,.78],[1.05,.56]])
      put(new T.BoxGeometry(.105,r*len,.075).translate(0,r*len/2,0).rotateZ(angle),ink,0,dial,plane+.24);
  }
  if(style==='lantern'){
    tier(eave+1.48,2.96,.52,0x84c6ce);
    for(const y of [.5,1.45,2.4])tier(eave+y,.11,.56,ink);
    tier(h-.52,1.04,.26,wall);
  }else if(gothic||style==='classic'||pavilion||style==='bell'){
    const roof=new T.ConeGeometry(Math.SQRT1_2*(body+.1),cap,4).rotateY(Math.PI/4).scale(w,1,d);
    add(roof,gothic||pavilion?copper:0x864033,0,eave+cap/2,0);
  }else{
    const steps=style==='deco'?3:2;
    for(let i=0;i<steps;i++)tier(eave+(i+.5)*cap/steps,cap/steps,body*(1-i*.19),i===0?cream:wall);
  }
}

// NZ survey OSM centres and nearby public road nodes in the nation frame.
const NZ_REGIONAL_TOWERS=[
  {n:'埃格蒙特角灯塔',radius:2.4,style:'light',x:82313,z:-247100,driveX:82285,driveZ:-247018,h:20},
  {n:'帕利瑟角灯塔',radius:2.76,style:'stripe',x:207212,z:15452,driveX:207171,driveZ:15565,h:18},
  {n:'努盖特角灯塔',radius:2.1,annex:true,yaw:-29.12,style:'light',x:-229048,z:554898,driveX:-229755,driveZ:554660,h:10},
  {n:'杜里山纪念塔',style:'keep',x:193038,z:-171494,driveX:193055,driveZ:-171477,h:31.7},
  {n:'因弗卡吉尔水塔',style:'water',x:-341000,z:555339,driveX:-341053,driveZ:555344,h:31.5},
  {n:'黑斯廷斯钟楼',footprint:[4.93,4.33],style:'deco',x:346506,z:-198825,driveX:346528,driveZ:-198814,h:21,yaw:-45.52},
  {n:'霍普伍德钟楼',footprint:[3.42,3.6],style:'lantern',x:238458,z:-123455,driveX:238525,driveZ:-123519,h:26.5,yaw:26.98},
  {n:'菲尔丁钟楼',footprint:[4.65,5.08],style:'classic',x:234943,z:-138066,driveX:234946,driveZ:-138077,h:10,yaw:28.67},
  {n:'卡特顿钟楼',footprint:[3.09,3.04],finish:0xe6e1cc,style:'deco',x:229021,z:-49254,driveX:229016,driveZ:-49266,h:13,yaw:-35.54},
  {n:'莱文钟楼',footprint:[3.45,3.45],finish:0xb99074,style:'modern',x:210089,z:-94724,driveX:210095,driveZ:-94740,h:12},
  {n:'怀帕瓦纪念钟楼',footprint:[2.81,2.75],finish:0xcfac86,style:'classic',x:323336,z:-166441,driveX:323352,driveZ:-166434,h:14,yaw:47.21},
  {n:'格雷茅斯钟楼',footprint:[4,4],style:'bell',x:-130523,z:106724,driveX:-130527,driveZ:106733,h:13},
  {n:'萨姆纳钟楼',footprint:[12.83,12.16],yaw:-16.11,style:'coastal',x:-2480,z:230780,driveX:-2501,driveZ:230796,h:11},
  {n:'新布赖顿钟楼',footprint:[3.1,3.19],finish:0xa2b8b4,style:'deco',x:-5568,z:223408,driveX:-5586,driveZ:223414,h:15,yaw:16.65},
  {n:'维多利亚钟楼',footprint:[3.83,3.99],yaw:.28,style:'gothic',x:-13663,z:225406,driveX:-13676,driveZ:225413,h:22},
  {n:'埃德蒙兹钟楼',footprint:[5.42,5.84],yaw:-1.47,style:'pavilion',x:-12720,z:225711,driveX:-12703,driveZ:225722,h:14},
  {n:'吉斯伯恩纪念钟楼',footprint:[4,4],finish:0xe9cd8f,style:'deco',x:453952,z:-302166,driveX:453955,driveZ:-302157,h:17,yaw:43},
  {n:'布伦海姆钟楼',footprint:[4.58,3.84],style:'classic',x:96211,z:1908,driveX:96243,driveZ:1909,h:16,yaw:-3.14},
  {n:'戈尔钟楼',footprint:[2.8,2.75],finish:0x827b73,style:'modern',x:-297642,z:518648,driveX:-297649,driveZ:518658,h:14,yaw:-22.4},
].map(m=>({...m,model:'regionaltower',kind:'tower',rx:m.footprint?m.footprint[0]/2:m.style==='water'?7:4,
  rz:m.footprint?m.footprint[1]/2:m.style==='water'?7:4}));

// Manfeild Park, Feilding. Approximate roof footprints from aerial imagery.
// Local +X follows the main straight towards turn one, +Z faces the track.
// Keep these in the race POI's scenery layer, outside the departure catalogue.
function nzManfeildFacilities(track){
  const [x,z]=track.start;
  const angle=Math.atan2(.557,.830),c=Math.cos(angle),s=Math.sin(angle);
  return [
    ['Pit building','manfeildPit',-84,-27,36,8,9],
    // Capacities from manfeild.co.nz/motorsport. Paddock assignments approximate.
    ['Open bays','manfeildBays',-107,-91,25,7,5],
    ['Single garages','manfeildSingles',-175,-86,22.2,3,4],
    ['Scrutineering','manfeildInspection',-130,-106,9,6,5],
    ['Grandstand','manfeildStand',-184,-37,25,7,8],
    ['Race control','manfeildControl',-151,-29,5,5,12],
  ].map(([label,model,u,v,halfWidth,halfDepth,h])=>({
    n:'Manfeild · '+label,model,x:x+c*u-s*v,z:z+s*u+c*v,
    yaw:-angle*180/Math.PI,h,rx:c*halfWidth+s*halfDepth,rz:s*halfWidth+c*halfDepth,
    kind:'stadium',
  }));
}

// Two banks of 15 covered work spaces, open to the apron on both sides.
function nzManfeildBays(mark,add,box){
  const steel=0x49575a;
  box(0,1.65,0,49.5,3.3,.16,0xb7bcb8);
  for(const side of [-1,1]){
    add(new T.BoxGeometry(50.4,.19,7.3).rotateX(side*.15),0xe1e3dd,0,3.94,side*3.55);
    box(0,3.31,side*7.1,50.4,.32,.15,0x803e36);
    for(let i=0;i<=15;i++){
      const x=(i-7.5)*3.3;
      box(x,1.66,side*6.6,.15,3.32,.15,steel);
      add(new T.BoxGeometry(.13,.21,7).rotateX(side*.15),steel,x,3.73,side*3.4);
      if(i<15)box(x+1.65,3.03,side*7,.62,.3,.1,0xf6f1db);
    }
  }
  box(0,4.48,0,50.5,.2,.42,steel);
}

function nzManfeildSingles(mark,add,box){
  box(0,1.62,0,44.4,3.24,5.9,0xd6d4c7);
  add(new T.BoxGeometry(45,.2,6.6).rotateX(-.055),0x8e999c,0,3.43,0);
  box(0,3.38,3.26,45,.36,.13,0x48545c);
  for(let i=0;i<12;i++){
    const x=(i-5.5)*3.7;
    box(x,1.44,2.99,3.28,2.88,.12,0x414e55);
    box(x,1.4,3.07,3.05,2.8,.08,0x98a8ac);
    box(x,.82,3.14,.48,.08,.1,0x34434b);
  }
}

function nzManfeildInspection(mark,add,box){
  for(const side of [-1,1]){
    box(side*8.8,2,0,.25,4,11,0xb8c1c2);
    box(0,3.78,side*5.45,18,.48,.18,0x9e3d32);
    box(0,1.8,side*5.4,.22,3.6,.22,0x445559);
    add(new T.BoxGeometry(18.6,.23,6.2).rotateX(side*.16),0xdbe0dd,0,4.48,side*3);
  }
}

function nzManfeildPit(mark,add,box){
  const steel=0x40515b,wall=0xe5e3d9,red=0xb13229;
  box(0,2.1,0,72,4.2,14,wall);
  box(0,4.25,0,73,.3,15.8,steel);
  for(let i=0;i<10;i++){
    const x=i*5-22.5;
    box(x,1.8,7.04,4.7,3.6,.12,steel);
    box(x,3.85,7.1,1.2,.34,.16,red);
    box(x,1.72,7.13,4.45,3.4,.1,0xa4adb0);
    box(x,2.4,7.21,4.2,.43,.08,0x415a64);
    box(x,2,-7.05,4.5,3.8,.14,0x899497);
  }
  for(const side of [-1,1]){
    box(side*30,2.4,7.1,8,1.5,.16,0x36596a);
    box(side*26,1.35,7.18,1.3,2.7,.14,steel);
  }
  box(0,5.95,0,70,3.1,12,wall);
  for(const side of [-1,1]){
    box(0,6.23,side*6.06,69,1.88,.14,0x36596a);
    for(let i=-17;i<=17;i++)box(i*2,6.22,side*6.17,.11,2,.14,wall);
    box(0,7.51,side*7,72.24,.38,.28,red);
    const roof=new T.BoxGeometry(73,.25,7.4).rotateX(side*.13);
    add(roof,0xc6cdcb,0,8.07,side*3.55);
  }
  box(0,8.58,0,73,.2,.42,steel);
  for(let i=-8;i<=8;i++)box(i*4.4,4.94,7.64,.08,1.1,.08,steel);
  box(0,5.48,7.64,71,.09,.09,steel);
}

function nzManfeildStand(mark,add,box){
  const steel=0x485659;
  for(let row=0;row<9;row++){
    const z=4-row*.89,h=.55+row*.42;
    box(0,h/2,z,50,h,.91,0xa6a79f);
    for(const x of [-18,-6,6,18])box(x,h+.12,z,10.9,.24,.48,row%3?0x466778:0x889799);
  }
  for(let x=-24;x<=24;x+=6){
    box(x,3.8,-4.6,.23,7.6,.23,steel);
    box(x,7.24,.1,.17,.31,10.7,steel);
    add(new T.BoxGeometry(.16,.18,4.8).rotateX(-.53),steel,x,5.95,-2.58);
  }
  add(new T.BoxGeometry(51,.28,11).rotateX(-.06),0xd6d7cb,0,7.72,.1);
  box(0,7.88,5.56,51,.55,.18,0xb63930);
  box(0,4.5,-4.82,50,1.6,.14,0x909998);
}

function nzManfeildControl(mark,add,box){
  box(0,4,0,7,8,7,0xf0eee3);
  for(const y of [3,6]){
    box(0,y,3.52,6,1.45,.14,0x38545f);
    box(0,y-1,0,7.4,.23,7.5,0x59676b);
  }
  box(0,8,0,10,.48,9,0xb33127);
  box(0,9.35,0,9,2.25,8,0x304e5d);
  for(const x of [-4.45,-2.2,0,2.2,4.45])
    for(const z of [-4,4])box(x,9.35,z,.15,2.3,.15,0xe8ebe4);
  box(0,10.68,0,10.2,.48,9.2,0xe7e5da);
  box(-3,12,0,.1,3,.1,0x454b4c);
}

// Double-sided trailhead board beside Koru. Each painted line sits on a
// separate face so the road approach and the trail both see the route sign.
function nzMakaraTrailhead(mark,add,box){
  for(const s of [-1,1]){
    box(s*1.05,1,0,.13,2.9,.14,0x805336);
    box(s*1.05,.45,0,.18,1.14,.19,0x513e32);
  }
  box(0,2.42,0,2.67,.14,.55,0x183a33);
  box(0,1.53,0,2.1,1.58,.12,0x164b42);
  box(0,.8,0,2.28,.12,.22,0xd29544);
  for(const s of [-1,1]){
    const line=(x,y,w,h,a,c)=>add(new T.BoxGeometry(w,h,.014).rotateZ(a),c,s*x,y,s*.081);
    for(const x of [-.51,.51])add(new T.TorusGeometry(.287,.043,6,24),0xf9e7ae,x,1.31,s*.086);
    for(const [x,y,w,a] of [[-.33,1.49,.51,.79],[-.24,1.31,.52,0],[-.08,1.53,.52,-1.21],[.15,1.72,.59,0],[.46,1.59,.66,-1.23],[.19,1.50,.55,.77],[-.17,1.82,.24,0],[.31,1.91,.24,0]])line(x,y,w,.051,a*s,0xfbc458);
    for(const x of [-.52,-.18,.16,.50])line(x,2.11,.25,.09,0,0x98dcb5);
  }
}

const NZ_MODEL_BUILDERS={
  makarapeak:nzMakaraTrailhead,
  manfeildBays:nzManfeildBays,manfeildSingles:nzManfeildSingles,manfeildInspection:nzManfeildInspection,
  manfeildPit:nzManfeildPit,manfeildStand:nzManfeildStand,manfeildControl:nzManfeildControl,
  castlepointlighthouse:nzCastlepoint,
  regionaltower:nzRegionalTower,
  hukafalls:nzBuildHukaFalls,churchofthegoodshepherd:nzBuildGoodShepherd,moerakiboulders:nzBuildMoeraki,
  'skytower':nzBuildSkyTower,
  nelsoncathedral:nzNelsonCathedral,motuekamuseum:nzMotuekaMuseum,
  'aucklandwarmemorialmuseum':nzBuildAucklandMuseum,'aucklandmuseum':nzBuildAucklandMuseum,
  'aucklandtownhall':nzTownHall,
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
  if(mark.port){
    const angle=mark.yaw*Math.PI/180;
    const add=(geo,c,x=0,y=0,z=0)=>add0(geo.translate(x,y,z).rotateY(angle),c,0,0,0);
    mark.model(add,(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z));
    return;
  }
  const build=NZ_MODEL_BUILDERS[mark.model]||NZ_MODEL_BUILDERS[nzNormName(mark.n)];
  if(!build){nationLandmarkModel(mark,add0,box0);return}
  const ry=(mark.yaw||0)*Math.PI/180,cy=Math.cos(ry),sy=Math.sin(ry);
  const add=(geo,color,x=0,y=0,z=0)=>add0(geo.rotateY(ry),color,cy*x+sy*z,y,-sy*x+cy*z);
  const box=(x,y,z,w,h,d,color)=>add(new T.BoxGeometry(w,h,d),color,x,y,z);
  build(mark,add,box);
}

// Nationwide departures are available before the regional road packs load.
// Coordinates in projected metres, yaw in degrees about +Y. Named building
// parts take precedence over the outline of the surrounding parcel.
const NZ_EXTRA_LANDMARKS=[
  {n:'Mākara Peak 山地车公园',model:'makarapeak',kind:'attraction',region:'wellington',
    x:160715.55,z:-20756.2,driveX:160727.64,driveZ:-20750.53,rx:1.4,rz:.42,h:2.49,yaw:43,
    aliases:'Makara Peak Mountain Bike Park MTB 马卡拉山地车公园 惠灵顿'},

  // Scenic sites use separate drivable waypoints from the regional road packs.
  {n:'胡卡瀑布',model:'hukafalls',x:286074,z:-312050,baseElevation:337.4,driveX:285992,driveZ:-311968,rx:12,rz:22,h:16,kind:'attraction'},
  {n:'好牧羊人教堂',model:'churchofthegoodshepherd',x:-185605,z:281200,driveX:-185604,driveZ:281235,rx:6,rz:7,h:10,kind:'cathedral',yaw:-15},
  {n:'摩拉基大圆石',model:'moerakiboulders',x:-154485,z:429864,driveX:-154469,driveZ:430558,rx:17,rz:14,h:3,kind:'attraction',yaw:-48},
  {n:'天空塔',model:'skytower',x:174971,z:-515881,driveX:174981,driveZ:-515918,rx:17,rz:17,h:328,kind:'tower'},
  {n:'奥克兰海港大桥',streamBridge:true,previewYaw:.82,x:173621,z:-518047,rx:820,rz:40,h:64,kind:'attraction',span:244},
  {n:'奥克兰战争纪念博物馆',model:'aucklandwarmemorialmuseum',x:176335,z:-514484,driveX:176414,driveZ:-514481,rx:44,rz:63,h:29,kind:'attraction',yaw:-179.1,blocks:[[176335,-514483]]},
  {n:'奥克兰市政厅',model:'aucklandtownhall',x:175060,z:-515377,driveX:175082,driveZ:-515365,rx:54,rz:25,h:40,kind:'attraction',yaw:42.75,blocks:[[175060,-515377],[175046,-515403],[175048,-515409]]},
  ...NZ_REGIONAL_TOWERS,
  {n:'尼尔森基督教座堂',previewYaw:2.4,model:'nelsoncathedral',x:40472,z:-24795,driveX:40401,driveZ:-24791,yaw:-2.06,rx:15,rz:28,h:35,kind:'cathedral'},
  {n:'莫图伊卡博物馆',model:'motuekamuseum',x:17680,z:-43306,driveX:17707,driveZ:-43308,yaw:88.29,rx:8,rz:14,h:10,kind:'attraction'},
  {n:'城堡角灯塔',model:'castlepointlighthouse',x:288656,z:-61035,driveX:288316,driveZ:-60809,h:23,rx:4,rz:4,kind:'tower'},
  {n:'基督城大教堂',model:'christchurchcathedral',x:-13152,z:226096,driveX:-13134,driveZ:226061,rx:35,rz:19,h:63,kind:'cathedral',yaw:-9.35},
  {n:'纸板大教堂',model:'cardboardcathedral',x:-12669,z:226254,driveX:-12674,driveZ:226216,rx:13,rz:20,h:22,kind:'cathedral',yaw:89.82},
  // Replace the original pack POI by its exact source position. The building can
  // be well away from the sports grounds' centroid or the station platform.
  {n:'伊甸公园体育场',model:'edenpark',x:173357,z:-512965,pack:[173292,-512960],driveX:173494,driveZ:-512928,
    rx:118,rz:96,h:46,kind:'stadium',yaw:-15.79,blocks:[[173380,-513038],[173334,-512890],[173276,-512988],[173437,-512935]]},
  {n:'但尼丁火车站',model:'dunedinrailwaystation',x:-177711,z:489470,pack:[-177696,489485],driveX:-177723,driveZ:489459,
    rx:62,rz:12,h:37,kind:'station',yaw:-131.83,blocks:[[-177711,489470]]},
  {n:'拉纳克城堡',model:'larnachcastle',x:-168579,z:487734,pack:[-168579,487734],driveX:-168488,driveZ:487891,
    rx:40,rz:20,h:25,kind:'castle',yaw:106.71,blocks:[[-168567,487736]]},
  // —— 公路巨型地标物（Big Things，全在 SH 旁）——
  {n:'L&P 巨型汽水瓶',model:'lemonpaeroa',x:254420,z:-454167,rx:3,rz:3,h:6.8,kind:'attraction'},
  {n:'奥阿库纳巨型胡萝卜',model:'ohakunecarrot',x:223926,z:-228215,rx:3,rz:3,h:9,kind:'attraction'},
  {n:'奥托罗杭阿巨几维鸟',model:'otorohangakiwi',x:211270,z:-366264,rx:5,rz:5,h:5,kind:'attraction'},
  {n:'雷卡亚巨型三文鱼',model:'bigsalmon',x:-62303,z:251369,rx:8,rz:4,h:6,kind:'attraction'},
  {n:'图朗伊巨型鳟鱼',model:'troutcentre',x:260345,z:-271593,driveX:260262,driveZ:-271579,rx:7,rz:3,h:6,kind:'attraction',body:0x6b6248},
  {n:'蒂劳"羊"楼',model:'bigsheep',previewYaw:-.6,x:259558,z:-387836,driveX:259526,driveZ:-387821,rx:12,rz:14,h:9,kind:'attraction',yaw:81.6},
  {n:'蒂劳"狗"楼',model:'bigdog',previewYaw:-.6,x:259533,z:-387853,driveX:259513,driveZ:-387839,rx:13,rz:5,h:9,kind:'attraction',yaw:23.84},
  {n:'Kiwi 360 巨型猕猴桃',model:'kiwi360',x:309492,z:-405784,rx:5,rz:5,h:9,kind:'attraction'},
  {n:'凯库拉巨型岩龙虾',model:'crayfish',x:72268,z:99344,driveX:72287,driveZ:99331,rx:6,rz:4,h:6,yaw:-2,kind:'attraction'},
  {n:'Tui 巨型啤酒瓶',model:'bigtui',x:259662,z:-115300,driveX:259647,driveZ:-115298,rx:3,rz:3,h:9,kind:'attraction'},
  {n:'雷因加角灯塔',model:'capereingalighthouse',x:-11270,z:-787387,driveX:-10782,driveZ:-786906,rx:4,rz:4,h:10,kind:'attraction'},
];
