// Course 2000. 布局参照国土地理院「全国最新写真」及 Attack 筑波 2026 场内照片。
// https://maps.gsi.go.jp/#18/36.150/139.920/&base=seamlessphoto
// https://www.timeattack.co.jp/tsukuba-guide/
// m 从计时线顺行，d 向驾驶员右侧为正（Three 的样点 r 指向左侧），单位均为米。
function tsukubaAsphalt(){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(512,256),rng=mulberry32(2000);
  for(let x=0;x<512;x++){
    const u=x/512;
    const wear=Math.exp(-(((u-.5)*3)**2));
    const marks=Math.sin(x*.43)*1.8+Math.sin(x*.12)*3+Math.sin(x*.032)*4;
    const base=222+marks-18*wear-14*(x%171<2);
    for(let y=0;y<256;y++){
      const k=(y*512+x)*4,c=base+50*(rng()-.5);
      image.data[k]=c+3;image.data[k+1]=c+1;image.data[k+2]=c;image.data[k+3]=255;
    }
  }
  ctx.putImageData(image,0,0);
  const tex=new T.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=Math.min(8,game.renderer.capabilities.getMaxAnisotropy());
  return tex;
}

// 全国地图的环从最后一条直道开始，且走二轮用シケイン。用相同地标对齐两条环的里程。
// 右列为 OSM 主环上从第一个节点起算的距离，过环线接缝后继续累加。
function tsukubaRoute(road){
  const track=game.track,samples=track.samples;
  const start=road?road._start:0,end=road?road._end:track.count;
  const origin=samples[start].length,total=samples[end].length-origin;
  const anchors=[[0,818],[180,1006],[249,1075],[320,1146],[450,1280],[535,1369],
    [633,1480],[712,1557],[824,1681],[871,1722],[900,1750],[934,1784],[979,1831],
    [1020,1876],[1100,1958],[1180,2044],[1218,2098],[1265,2146],[1360,2239],
    [1705,2592],[1815,2715],[1945,2856],[2045,2964]];
  function distance(m){
    if(!road)return m;
    m=((m%2045)+2045)%2045;
    const i=anchors.findIndex(p=>p[0]>m);
    const [a,u]=anchors[i-1],[b,v]=anchors[i];
    return lerp(u,v,(m-a)/(b-a))*total/2146;
  }
  function section(m){
    const s=((distance(m)%total)+total)%total+origin;
    let a=start,b=end;
    while(b-a>1){
      const mid=(a+b)>>1;
      if(samples[mid].length<=s)a=mid;else b=mid;
    }
    const A=samples[a],B=samples[b],u=(s-A.length)/(B.length-A.length);
    const p=A.p.clone().lerp(B.p,u),t=A.t.clone().lerp(B.t,u).setY(0).normalize();
    return {p,t};
  }
  // 按道路截面插值，避免相距不足一个采样间隔的路缘、标线被吸附到同一点。
  function at(m,d=0,h=0){
    const {p,t}=section(m),width=Math.abs(d);
    p.x-=t.z*d;p.z+=t.x*d;
    if(width>6.4){
      const outer=road?cityApi.terrain(p.x,p.z):baseHeight(p.x,p.z)-.1;
      p.y=lerp(p.y-.026,outer,smooth((width-7.35)/5.8));
    }
    p.y+=h;
    return p;
  }
  return {section,at};
}

function tsukubaKit(parent,road){
  const root=new T.Group();
  root.name='Tsukuba · Course 2000';parent.add(root);
  const {section,at}=tsukubaRoute(road),low=settings.quality==='low';
  // 全国坐标约 22 万米。先平移再转 Float32，保留窗框与标牌之间的厘米间隙。
  const origin=root.position;
  if(road)origin.copy(section(0).p);
  const boxes=new Map(),matrix=new T.Matrix4(),rotation=new T.Quaternion(),scale=new T.Vector3();
  const up=new T.Vector3(0,1,0),zAxis=new T.Vector3(0,0,1);
  const batches=new Map(),rails=[],gates=[];
  let area='Pit straight';
  function zone(name){area=name}
  function instance(p,w,h,l,color,key=area){
    if(!boxes.has(key))boxes.set(key,[]);
    boxes.get(key).push([matrix.compose(p.clone().sub(origin),rotation,scale.set(w,h,l)).clone(),color]);
  }
  function box(p,w,h,l,color,yaw=0,tilt=0){
    rotation.setFromEuler(new T.Euler(0,yaw,tilt,'YXZ'));
    instance(p,w,h,l,color);
  }
  function beam(a,b,w,h,color){
    const edge=b.clone().sub(a),length=edge.length();
    if(length<.001)return;
    rotation.setFromUnitVectors(zAxis,edge.normalize());
    instance(a.clone().lerp(b,.5),w,h,length+.015,color);
  }
  function frame(m,d=0,turn=0){
    const base=at(m,d),{t}=section(m);
    const yaw=Math.atan2(-t.x,-t.z)+turn,cos=Math.cos(yaw),sin=Math.sin(yaw);
    const point=(x,y,z)=>new T.Vector3(base.x+cos*x-sin*z,base.y+y,base.z-sin*x-cos*z);
    const block=(x,y,z,w,h,l,color,tilt=0)=>box(point(x,y,z),w,h,l,color,yaw,tilt);
    function light(x,y,z,w,h,l,color,bright=false){
      rotation.setFromAxisAngle(up,yaw);
      instance(point(x,y,z),w,h,l,color,bright?'Lamps':'Lit windows');
    }
    return {point,block,light};
  }
  function quad(a,b,c,d,color,kind='ground',uv=null){
    if(!batches.has(kind))batches.set(kind,{pos:[],cols:[],idx:[],uv:[]});
    const g=batches.get(kind),i=g.pos.length/3;
    const ink=new T.Color(color);
    for(const v of [a,b,c,d]){
      g.pos.push(v.x-origin.x,v.y-origin.y,v.z-origin.z);g.cols.push(ink.r,ink.g,ink.b);
    }
    g.idx.push(i,i+1,i+2);
    if(c!==d)g.idx.push(i,i+2,i+3);
    if(uv)g.uv.push(...uv);
  }
  const labels=tsukubaSigns();
  function sign(a,b,h,text,bg,fg){
    const uv=labels.tile(text,bg,fg);
    quad(a,b,b.clone().addScaledVector(up,h),a.clone().addScaledVector(up,h),0xffffff,'signs',uv);
  }
  function curvedSign(a,b,c,d,u,v,text,bg,fg){
    const [x,y,x1,,,y1]=labels.tile(text,bg,fg);
    const l=lerp(x,x1,u),r=lerp(x,x1,v);
    quad(a,b,c,d,0xffffff,'signs',[l,y,r,y,r,y1,l,y1]);
  }
  function rail(a,b,r,h){
    rails.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,r,label:'护栏',
      rail:{x:(b.x-a.x)/2,y:(b.y-a.y)/2,z:(b.z-a.z)/2,height:h}});
  }
  function gate(m,boxes){
    const {p,t}=section(m),g=new T.Group();
    g.position.copy(p);
    g.userData={sin:t.x,cos:t.z,cameraBounds:boxes.map(([x0,y0,z0,x1,y1,z1])=>
      new T.Box3(new T.Vector3(x0-.24,y0-.55,z0-.48),new T.Vector3(x1+.24,y1+.55,z1+.48)))};
    gates.push(g);
  }
  function finish(){
    // 重复件按区域合批，标牌共用一张图集。所有资源归 stageGroup，换场时统一释放。
    const unit=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.79});
    const tint=new T.Color();
    for(const [name,parts] of boxes){
      const lit=name==='Lamps'||name==='Lit windows';
      const material=lit?new T.MeshStandardMaterial({roughness:.38,emissive:0xffe1a4}):mat;
      const mesh=new T.InstancedMesh(unit,material,parts.length);
      if(lit)mesh.onBeforeRender=()=>{
        material.emissiveIntensity=cityLight.night.value*(name==='Lamps'?2.25:.32);
      };
      parts.forEach(([transform,color],i)=>{
        mesh.setMatrixAt(i,transform);mesh.setColorAt(i,tint.set(color));
      });
      mesh.name=name;
      mesh.castShadow=!low;mesh.receiveShadow=true;root.add(mesh);
    }
    for(const [kind,g] of batches){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(g.cols,3));
      geo.setIndex(g.idx);geo.computeVertexNormals();
      const params={vertexColors:true,roughness:.9,side:T.DoubleSide};
      if(g.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));
      if(kind==='signs'){
        params.emissive=0xffffff;
        params.emissiveMap=params.map=labels.texture;
      }
      if(kind==='fences'){
        params.map=tsukubaNet();params.transparent=true;params.depthWrite=false;
      }
      if(['paint','apron','curbs','grounds','ground'].includes(kind)){
        params.polygonOffset=true;
        params.polygonOffsetFactor=kind==='paint'?-4:-1;
        params.polygonOffsetUnits=kind==='paint'?-6:kind==='curbs'?-4:-1;
      }
      const mesh=new T.Mesh(geo,new T.MeshStandardMaterial(params));
      if(kind==='signs')mesh.onBeforeRender=()=>{
        mesh.material.emissiveIntensity=cityLight.night.value*.19;
      };
      mesh.name=kind;mesh.receiveShadow=true;mesh.castShadow=kind==='bridge'&&!low;
      root.add(mesh);
    }
    return {root,rails,gates};
  }
  return {root,road,section,at,zone,box,frame,beam,quad,sign,curvedSign,rail,gate,low,finish};
}

function tsukubaNet(){
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const ctx=c.getContext('2d');
  ctx.strokeStyle='#c4cbce';ctx.lineWidth=3;
  ctx.beginPath();
  for(let i=-4;i<=4;i++){
    ctx.moveTo(i*32,0);ctx.lineTo(i*32+128,128);
    ctx.moveTo(i*32,128);ctx.lineTo(i*32+128,0);
  }
  ctx.stroke();
  const tex=new T.CanvasTexture(c);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

function tsukubaSigns(){
  const c=document.createElement('canvas');
  c.width=c.height=settings.quality==='low'?1024:2048;
  const ctx=c.getContext('2d'),tiles=new Map();
  ctx.scale(c.width/2048,c.height/2048);
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=Math.min(8,game.renderer.capabilities.getMaxAnisotropy());
  function tile(text,bg='#113b82',fg='#ffffff'){
    const key=[text,bg,fg].join('/');
    if(tiles.has(key))return tiles.get(key);
    const x=(tiles.size%4)*512,y=Math.floor(tiles.size/4)*128;
    ctx.save();ctx.translate(x,y);
    ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);
    ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='italic 900 93px Arial, sans-serif';
    if(text==='TC'){
      ctx.font='italic 1000 113px Arial, sans-serif';
      ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeText('TC',112,67,164);
      ctx.font='italic 900 60px Arial, sans-serif';
      ctx.fillText('TSUKUBA',339,44,275);
      ctx.fillText('CIRCUIT',322,94,245);
    }else if(text==='grid'){
      for(let i=0;i<16;i++)for(let j=0;j<4;j++)if((i+j)%2)ctx.fillRect(i*32,j*32,32,32);
    }else if(text==='course'){
      ctx.lineWidth=7;ctx.strokeStyle=fg;
      ctx.beginPath();
      for(const [i,[u,v]] of [[35,68],[145,22],[170,23],[171,43],[104,66],[56,94],[63,107],[140,68],[180,103],[260,86],[265,103],[49,110],[32,95],[35,68]].entries()){
        if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v);
      }
      ctx.stroke();ctx.font='italic 900 50px Arial, sans-serif';
      ctx.fillText('COURSE',382,42,194);ctx.fillText('2000',375,91,180);
    }else if(text==='position'){
      ctx.fillStyle='#b0b4b2';ctx.font='bold 44px monospace';
      ctx.fillText('POS    /    LAP',256,30,460);
      ctx.fillStyle=fg;ctx.font='bold 66px monospace';
      ctx.fillText('01     00',256,87,465);
    }else{
      if(/^\d/.test(text)){
        ctx.font='900 122px Arial, sans-serif';ctx.translate(256,64);
        ctx.scale(438/ctx.measureText(text).width,.87);ctx.fillText(text,0,5);
      }else{
        ctx.translate(256,68);ctx.scale(442/ctx.measureText(text).width,1);
        ctx.fillText(text,0,0);
      }
    }
    ctx.restore();
    const a=(x+6)/2048,b=(x+506)/2048,v=1-(y+122)/2048,w=1-(y+6)/2048;
    const uv=[a,v,b,v,b,w,a,w];
    tiles.set(key,uv);
    return uv;
  }
  return {tile,texture};
}

function buildTsukuba(parent,road=null){
  const kit=tsukubaKit(parent,road);
  tsukubaCourse(kit);
  tsukubaFacilities(kit);
  tsukubaSurroundings(kit);
  const {root,rails,gates}=kit.finish();
  game.track.gates.push(...gates);
  if(!road)obstacles.push(...rails);
  return {root,rails,gates};
}

// 日本地图从普通公路也能驶入。驻留窗口切换或驶远时一并回收模型、门架和碰撞索引。
function streamTsukuba(S,x,z){
  const dx=x-217665,dz=z-36180;
  if(dx*dx+dz*dz>1400**2){
    if(S.tsukuba)removeTsukuba(S);
    return;
  }
  if(S.tsukuba||dx*dx+dz*dz>1200**2)return;
  const ix=NATION_TRACKS.japan.findIndex(t=>t.id==='tsukuba');
  if(ix<0)return;
  const road=ROAM_ROADS.find(r=>r.id===11000000000+ix);
  if(!road)return;
  game.track.tsukubaRoad=road._ri;
  // 已按实际轮廓放置看台和维修楼，覆盖同一位置的全国地图通用建筑。
  const {p,t}=tsukubaRoute(road).section(0);
  game.track.tsukubaFootprint=(x,z)=>{
    const dx=x-p.x,dz=z-p.z,m=dx*t.x+dz*t.z,d=dz*t.x-dx*t.z;
    return m>-60&&m<157&&d>15&&d<29||m>-17&&m<94&&d>-28&&d<-14;
  };
  const {root,rails,gates}=buildTsukuba(game.stageGroup,road);
  const ctx={k:'tc2000',obs:rails,obKeys:new Set()};
  streamAddObstacles(ctx);
  S.tsukuba={root,ctx,gates};
}
function removeTsukuba(S){
  const {root,ctx,gates}=S.tsukuba;
  streamRemoveObstacles(ctx);
  if(game.track.gates)game.track.gates=game.track.gates.filter(g=>!gates.includes(g));
  delete game.track.tsukubaRoad;
  delete game.track.tsukubaFootprint;
  root.removeFromParent();
  disposeSceneGroup(root);
  S.tsukuba=null;
}
