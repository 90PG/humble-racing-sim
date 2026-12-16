function buildRoad(){const st=game.stageDef,pos=[],uv=[],colors=[],idx=[],shoulderPos=[],shoulderUv=[],shoulderIdx=[];const color=new T.Color(),isCirc=!!st.circuit;for(let i=0;i<=game.track.count;i++){const s=game.track.samples[i],surface=game.track.surface(i,0);color.set(st.road[surface]??st.road[st.baseSurf]??st.road.gravel);for(const side of[-1,1]){pos.push(s.p.x+s.r.x*game.track.width*.5*side,s.p.y,s.p.z+s.r.z*game.track.width*.5*side);uv.push(side<0?0:1,s.length/5);colors.push(color.r,color.g,color.b);shoulderPos.push(s.p.x+s.r.x*(game.track.width*.5+(isCirc?.95:1.1))*side,s.p.y-(isCirc?.03:.09),s.p.z+s.r.z*(game.track.width*.5+(isCirc?.95:1.1))*side);shoulderUv.push(side<0?0:1,s.length/4.5)}if(i<game.track.count){const k=i*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);shoulderIdx.push(k,k+1,k+2,k+1,k+3,k+2)}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();const mat=roadMaterial(st);const road=new T.Mesh(geo,mat);road.receiveShadow=true;game.stageGroup.add(road);const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(shoulderPos,3));sg.setAttribute('uv',new T.Float32BufferAttribute(shoulderUv,2));sg.setIndex(shoulderIdx);sg.computeVertexNormals();// 筑波的路肩为排水槽和铺装，局部红白路缘由场景按弯道铺设。保留接地网格。
const shoulderMat=st.venue?.model==='tc2000'
  ?new T.MeshStandardMaterial({color:0x575a59,roughness:1,side:T.DoubleSide})
  :isCirc?new T.MeshStandardMaterial({map:curbTexture(),roughness:.75,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}):new T.MeshStandardMaterial({color:st.roadTex==='tarmac'?0x53564f:0x625c48,roughness:1,side:T.DoubleSide});const shoulder=new T.Mesh(sg,shoulderMat);shoulder.receiveShadow=true;game.track.roadContact=[geo.attributes.position,sg.attributes.position];game.stageGroup.add(shoulder)}
function circuitFootprintHeights(x,z,yaw,width,length,terrain){
  if(!terrain)return null;
  const c=Math.cos(yaw),s=Math.sin(yaw),hw=width*.5,hl=length*.5;
  const reachX=Math.abs(c)*hw+Math.abs(s)*hl,reachZ=Math.abs(s)*hw+Math.abs(c)*hl;
  const half=TERRAIN_SIZE*.5,step=TERRAIN_SIZE/TERRAIN_DIVISIONS,stride=TERRAIN_DIVISIONS+1;
  const i0=Math.floor((x-reachX+half)/step),i1=Math.ceil((x+reachX+half)/step);
  const j0=Math.floor((z-reachZ+half)/step),j1=Math.ceil((z+reachZ+half)/step);
  if(i0<0||j0<0||i1>=stride||j1>=stride)return null;
  // 保守纳入与占地相交的网格单元的四个角。三角面内的高度不会超过顶点极值。
  const pad=step*(Math.abs(c)+Math.abs(s));
  let low=Infinity,high=-Infinity;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const dx=i*step-half-x,dz=j*step-half-z;
    if(Math.abs(dx*c-dz*s)>hw+pad||Math.abs(dx*s+dz*c)>hl+pad)continue;
    const h=terrain.getY(j*stride+i);
    low=Math.min(low,h);high=Math.max(high,h);
  }
  return Number.isFinite(low)&&Number.isFinite(high)?{low,high}:null;
}
function placeCircuitBuilding(name,sample,yaw,x,z,width,length,margin,concrete){
  const p=sample.p,c=Math.cos(yaw),s=Math.sin(yaw);
  const wx=p.x+x*c+z*s,wz=p.z-x*s+z*c;
  const land=circuitFootprintHeights(wx,wz,yaw,width,length,game.track.terrainContact);
  if(!land||land.high-land.low>2.4||!rectClear(p,yaw,x,z,width,length,margin))return null;
  const top=land.high+.05,bottom=land.low-.1;
  const group=new T.Group();
  group.name=name;
  group.position.set(wx,top,wz);
  group.rotation.y=yaw;
  const base=new T.Mesh(new T.BoxGeometry(width,top-bottom,length),concrete);
  base.name='foundation';
  base.position.y=(bottom-top)*.5;
  base.castShadow=base.receiveShadow=true;
  group.add(base);
  game.stageGroup.add(group);
  addRectZone(p,yaw,x,z,width,length);
  return group;
}
function buildCircuitProps(){
  // 发车格线 + 主看台 + 维修区大楼 + 赛道外围防撞护栏
  const s0=game.track.samples[6],yaw=Math.atan2(s0.t.x,s0.t.z);
  const grid=new T.Group();grid.position.copy(s0.p);grid.rotation.y=yaw;
  const whiteMat=new T.MeshStandardMaterial({color:0xf0f2f4,roughness:.5});
  const darkMat=new T.MeshStandardMaterial({color:0x22262b,roughness:.6,metalness:.25});
  const redMat=new T.MeshStandardMaterial({color:0xd92626,roughness:.45});
  const glassMat=new T.MeshPhysicalMaterial({color:0x1b2c3d,roughness:.12,metalness:.5,clearcoat:1});
  const concrete=new T.MeshStandardMaterial({color:0x858c8d,roughness:.92});
  // 起跑格白线
  for(let k=0;k<6;k++){
    const gx=(k%2?1:-1)*2.4,gz=-4-k*7.5;
    const bar=new T.Mesh(new T.PlaneGeometry(2.6,.22),whiteMat);
    bar.rotation.x=-Math.PI/2;bar.position.set(gx,.03,gz);grid.add(bar);
  }
  // 主直道优先保留原位置，坡差过大时试附近的较短地块。
  const offsets=[18,10,26,2,34],gsX=-(game.track.width*.5+16.6);
  for(const len of[62,50,40]){
    if(offsets.some(z=>buildCircuitStand('main-grandstand',s0,-1,gsX,z,len,1.8,whiteMat,redMat,darkMat,concrete)))break;
  }
  const pitX=game.track.width*.5+12;
  for(const len of[72,56,42]){
    let building=null;
    for(const z of offsets){
      building=placeCircuitBuilding('pit-building',s0,yaw,pitX,z,11,len+1,4,concrete);
      if(building)break;
    }
    if(!building)continue;
    const pitBody=new T.Mesh(new T.BoxGeometry(10,7.5,len),whiteMat);
    pitBody.position.y=3.75;pitBody.castShadow=pitBody.receiveShadow=true;building.add(pitBody);
    const pitGlass=new T.Mesh(new T.BoxGeometry(.3,2.2,len-4),glassMat);
    pitGlass.position.set(-5.05,5.4,0);building.add(pitGlass);
    const pitTrim=new T.Mesh(new T.BoxGeometry(10.4,.45,len+.4),redMat);
    pitTrim.position.y=7.6;building.add(pitTrim);
    const bays=Math.floor(len/8.6);
    for(let b=0;b<bays;b++){
      const bay=new T.Mesh(new T.BoxGeometry(.25,2.8,5.6),darkMat);
      bay.position.set(-5.05,1.4,(b-(bays-1)*.5)*8.6);building.add(bay);
    }
    break;
  }
  game.stageGroup.add(grid);
  // 赛道两侧缓冲区低矮安全护栏（蓝白/红白间隔）
  const wallGeo=new T.BoxGeometry(.4,1.05,5.5);
  const wallN=Math.floor(game.track.count/10)*2;
  const wallW=new T.InstancedMesh(wallGeo,whiteMat,wallN);
  const wallR=new T.InstancedMesh(wallGeo,redMat,wallN);
  const m=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),sc=new T.Vector3(1,1,1);
  let wi=0,ri=0;
  for(let i=10;i<game.track.count-6;i+=10){
    const s=game.track.samples[i],ang=Math.atan2(s.t.x,s.t.z);
    q.setFromAxisAngle(new T.Vector3(0,1,0),ang);
    for(const side of[-1,1]){
      const wx=s.p.x+s.r.x*(game.track.width*.5+4.8)*side,wz=s.p.z+s.r.z*(game.track.width*.5+4.8)*side;
      if(!roadClear(wx,wz,3.2))continue;
      v.set(wx,groundHeight(wx,wz)+.52,wz);
      m.compose(v,q,sc);
      if(((i/10)+side)%2===0)wallW.setMatrixAt(wi++,m);else wallR.setMatrixAt(ri++,m);
      addZone(wx,wz,2.8);
    }
  }
  wallW.count=wi;wallR.count=ri;
  wallW.castShadow=wallR.castShadow=settings.quality!=='low';
  game.stageGroup.add(wallW,wallR);
}
function buildTerrain(){const st=game.stageDef,geo=new T.PlaneGeometry(TERRAIN_SIZE,TERRAIN_SIZE,TERRAIN_DIVISIONS,TERRAIN_DIVISIONS);geo.rotateX(-Math.PI/2);const p=geo.attributes.position,colors=[];const c=new T.Color(),wc=activeLake?new T.Color(activeLake.color):null;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),n=nearestRaw(x,z,2),h=groundHeight(x,z,n)-.12;p.setY(i,h);const grassy=.5+.5*Math.sin(x*.13+z*.09);if(n.distance<7)c.set(st.terrain.dirt);else c.set(st.terrain.grass).lerp(new T.Color(st.terrain.grassHi),grassy*.62);if(activeLake){const L=activeLake,dx=(x-L.x)/L.rx,dz=(z-L.z)/L.rz,t2=dx*dx+dz*dz;if(t2<1.08){const w=smooth(clamp((1.08-t2)/.42,0,1));p.setY(i,lerp(h,L.y-.15,w));const wt=smooth(clamp((t2-.55)/.33,0,1));c.lerp(wc,1-wt)}}setCircuitRunoffTint(c,circuitRunoffAt(x,z,n));c.multiplyScalar(.9+clamp(h/35,0,.18));colors.push(c.r,c.g,c.b)}game.track.terrainContact=p;geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();const mat=terrainMaterial();const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;game.stageGroup.add(mesh);buildMountains()}
function terrainMaterial(){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true});
  if(game.stageDef.venue?.model==='tc2000'){
    // 高空镜头下厘米级的地面贴层会落进同一深度值，底层地形稍后移。
    material.polygonOffset=true;material.polygonOffsetFactor=1;material.polygonOffsetUnits=5;
  }
  // 每个三角面用同一个色值，保留原有的索引网格和接地采样。
  material.onBeforeCompile=shader=>{
    for(const type of ['vertex','fragment']){
      const chunk='color_pars_'+type,key=type+'Shader';
      shader[key]=shader[key].replace(
        '#include <'+chunk+'>',T.ShaderChunk[chunk].replaceAll('varying','flat varying')
      );
    }
  };
  return material;
}

function mountainGeometry(snowLine,rock,snowColor){
  const positions=[],colors=[],sides=9;
  const stone=new T.Color(rock),snow=new T.Color(snowColor),color=new T.Color();
  const rings=[[0,1],[.33,.76],[.65,.40],[.83,.22]].map(([height,radius],level)=>
    Array.from({length:sides},(_,i)=>{
      const angle=(i+level*.13)/sides*Math.PI*2;
      const width=radius*(.78+.34*vhash(i,level,17));
      return [Math.cos(angle)*width+.12*height,height+(vhash(i,level,31)-.5)*.12,Math.sin(angle)*width];
    })
  );
  const peak=[.18,1,-.07];
  const triangle=(a,b,c,index)=>{
    const height=(a[1]+b[1]+c[1])/3;
    color.copy(height>=snowLine?snow:stone).multiplyScalar(.87+.21*vhash(index,3,11));
    positions.push(...a,...b,...c);
    for(let j=0;j<3;j++)colors.push(color.r,color.g,color.b);
  };
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides;
    for(let row=1;row<rings.length;row++){
      const base=rings[row-1],top=rings[row],index=i*7+row*2;
      triangle(base[i],top[i],base[j],index);
      triangle(base[j],top[i],top[j],index+1);
    }
    triangle(rings[3][i],peak,rings[3][j],i*7);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return geo;
}
function buildMountains(){const M=game.stageDef.mtn,count=M.count,off=game.stageDef.terrainSize?game.stageDef.terrainSize*.5:0,mountain=new T.InstancedMesh(mountainGeometry(M.snow,M.rock,M.snowC),new T.MeshStandardMaterial({vertexColors:true,roughness:1}),count),m=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),s=new T.Vector3();for(let i=0;i<count;i++){const a=i/count*Math.PI*2,r=off+M.rMin+rnd()*M.rVar,h=M.hMin+rnd()*M.hVar,w=45+rnd()*45;q.setFromAxisAngle(new T.Vector3(0,1,0),rnd()*6.28);v.set(Math.sin(a)*r,-12,Math.cos(a)*r);s.set(w,h*1.5,w);m.compose(v,q,s);mountain.setMatrixAt(i,m)}game.stageGroup.add(mountain)}
function bannerTexture(text,sub='GRAND TOUR'){const c=document.createElement('canvas');c.width=768;c.height=160;const x=c.getContext('2d');x.fillStyle='#121719';x.fillRect(0,0,768,160);x.textBaseline='middle';x.textAlign='left';x.fillStyle='#f2eee4';x.font='900 74px Futura,"Century Gothic","Trebuchet MS",sans-serif';const tr=text.length>8?6:13,ws=[...text].map(ch=>x.measureText(ch).width),total=ws.reduce((a,w)=>a+w,0)+tr*(text.length-1);let cx=384-total/2;[...text].forEach((ch,i)=>{x.fillText(ch,cx,74);cx+=ws[i]+tr});x.textAlign='center';x.font='500 22px monospace';x.fillStyle='#ffc14d';x.fillText(sub,384,132);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex}
function buildGates(){const postMat=new T.MeshStandardMaterial({color:0xeeeeE5,roughness:.55});const red=new T.MeshStandardMaterial({color:0xef4438,roughness:.6});game.track.gates=[];game.track.checkpoints.forEach((cp,i)=>{if((game.stageDef.venue&&i!==0)||(game.track.loop&&i===6))return;const s=game.track.samples[cp.index],g=new T.Group();g.position.copy(s.p);g.rotation.y=Math.atan2(s.t.x,s.t.z);for(const side of[-1,1]){const post=new T.Mesh(new T.BoxGeometry(.22,4,.22),postMat);post.position.set(side*(game.track.width*.5+.65),2,0);post.castShadow=true;g.add(post);const foot=new T.Mesh(new T.BoxGeometry(.65,.25,.65),red);foot.position.set(side*(game.track.width*.5+.65),.13,0);g.add(foot)}const top=new T.Mesh(new T.BoxGeometry(game.track.width+1.7,.8,.18),new T.MeshStandardMaterial({map:bannerTexture(i===0?(game.track.loop?'START / FINISH':'START'):i===6?'FINISH':'CHECK '+i),roughness:.6}));top.position.y=3.8;g.add(top);for(const side of[-1,1]){const cap=new T.Mesh(new T.BoxGeometry(.34,1.3,.3),red);cap.position.set(side*(game.track.width*.5+.85),3.95,0);cap.castShadow=true;g.add(cap)}
const cameraPadding=new T.Vector3(.24,.55,.48);
g.userData.cameraBounds=g.children.map(mesh=>{
  mesh.geometry.computeBoundingBox();
  const box=mesh.geometry.boundingBox.clone().translate(mesh.position);
  box.min.sub(cameraPadding);box.max.add(cameraPadding);
  return box;
});
g.userData.sin=s.t.x;g.userData.cos=s.t.z;
game.stageGroup.add(g);game.track.gates.push(g)});if(!game.stageDef.venue&&!(game.stageDef.scn.edge&&game.stageDef.scn.edge.post)){const arrowMat=new T.MeshStandardMaterial({color:0xef4438,roughness:.6});const white=new T.MeshStandardMaterial({color:0xf4eee0});const matrix=new T.Matrix4(),q=new T.Quaternion(),scale=new T.Vector3(1,1,1);const posts=new T.InstancedMesh(new T.BoxGeometry(.12,1,.12),white,84);const caps=new T.InstancedMesh(new T.BoxGeometry(.15,.24,.15),arrowMat,84);let n=0;for(let i=20;i<game.track.count-10&&n<84;i+=20){for(const side of[-1,1]){if(n>=84)break;const s=game.track.samples[i],pos=new T.Vector3(s.p.x+s.r.x*(game.track.width*.5+1.35)*side,groundHeight(s.p.x+s.r.x*(game.track.width*.5+1.35)*side,s.p.z+s.r.z*(game.track.width*.5+1.35)*side)+.5,s.p.z+s.r.z*(game.track.width*.5+1.35)*side);matrix.compose(pos,q,scale);posts.setMatrixAt(n,matrix);pos.y+=.42;matrix.compose(pos,q,scale);caps.setMatrixAt(n,matrix);n++}}posts.count=caps.count=n;posts.castShadow=caps.castShadow=true;game.stageGroup.add(posts,caps)}}
