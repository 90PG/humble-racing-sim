// The trail network and Capital BMX share one repeating gravel texture.
function gravelSurfaceTexture(){
  const n=256,rgba=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const x=i%n,y=Math.floor(i/n),grain=vhash(x,y,531),pebble=vhash(x>>1,y>>1,453);
    const light=Math.min(255,171+68*grain+(pebble<.055?-70:pebble>.945?48:12*pebble));
    rgba.set([light,light,light,255],i*4);
  }
  const map=new T.DataTexture(rgba,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=4;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}
function makaraDirtMaterial(){
  const map=asset('tex:gravel',gravelSurfaceTexture);
  return new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
}
// Keep the expanded atlas within a 4096 px texture on mobile.
const MAKARA_SIGN_COLS=10;
function makaraSignMaterial(park){
  const canvas=document.createElement('canvas'),rows=Math.ceil(park.trails.length/MAKARA_SIGN_COLS);
  const scale=Math.min(1,Math.floor(4096/rows)/112);
  canvas.width=Math.round(384*MAKARA_SIGN_COLS*scale);canvas.height=Math.round(112*rows*scale);
  const ctx=canvas.getContext('2d');
  ctx.scale(canvas.width/(384*MAKARA_SIGN_COLS),scale);
  ctx.fillStyle='#133832';ctx.fillRect(0,0,384*MAKARA_SIGN_COLS,112*rows);
  for(const r of park.trails){
    const x=r.index%MAKARA_SIGN_COLS*384,y=Math.floor(r.index/MAKARA_SIGN_COLS)*112;
    ctx.fillStyle=park.color(r.grade);ctx.fillRect(x+7,y+8,68,96);
    ctx.textBaseline='middle';ctx.fillStyle='#102722';ctx.textAlign='center';
    ctx.font='bold 44px sans-serif';ctx.fillText(r.grade||'•',x+41,y+58);
    ctx.fillStyle='#fffbea';ctx.textAlign='left';ctx.font='bold 31px sans-serif';
    ctx.fillText(r.name,x+90,y+39,277);
    ctx.font='bold 19px sans-serif';ctx.fillStyle='#a6d6ba';
    const status=r.provisional?'DRAFT LINE':r.dir==='both'?'TWO WAY':r.dir==='unknown'?'DIRECTION UNKNOWN':'ONE WAY';
    ctx.fillText(status+'   ·   '+Math.round(r.length)+' m',x+90,y+80,277);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshLambertMaterial({map,side:T.DoubleSide});
}
function* buildMakaraTile(t){
  const park=game.track.park,tile=RallyRuntime.makaraTile(park,t.ix,t.iz);
  if(!tile)return;
  const append=(buffer,kind,material)=>{
    const {pos,color,uv,index}=buffer;
    if(!pos.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    if(color?.length)geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
    if(uv?.length)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(index);geo.computeVertexNormals();
    const name='Mākara Peak · '+kind;
    const mesh=new T.Mesh(geo,asset('mat:'+name,material));
    mesh.name=name;
    mesh.position.set(t.x0,0,t.z0);
    mesh.receiveShadow=true;mesh.castShadow=kind==='bridges';
    mesh.userData.roadDeck=1;mesh.visible=!roadsHidden;
    t.geos.push(geo);t.meshes.push(mesh);stream.tileRoot.add(mesh);
  };
  for(const bed of game.track.lotBeds||[])bed.finishTrail?.(tile);
  append(tile.soil,'trails',makaraDirtMaterial);
  if(performance.now()>stream.deadline)yield;
  append(tile.structures,'bridges',()=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  if(!tile.labels.length)return;
  const pos=[],uv=[],index=[],rows=Math.ceil(park.trails.length/MAKARA_SIGN_COLS);
  for(const {trail,center:[x,y,z],right} of tile.labels){
    const k=pos.length/3,i=trail.index;
    for(const [u,v] of [[0,0],[0,1],[1,1],[1,0]]){
      const d=(.5-u)*.764;
      pos.push(x+right[0]*d,y+(v-.5)*.215,z+right[2]*d);
      uv.push((i%MAKARA_SIGN_COLS+u)/MAKARA_SIGN_COLS,1-(Math.floor(i/MAKARA_SIGN_COLS)+1-v)/rows);
    }
    index.push(k,k+1,k+2,k,k+2,k+3);
  }
  append({pos,uv,index},'signs',()=>makaraSignMaterial(park));
}

function* buildMakaraForest(t,clearOfBuildingsAndRoads){
  const park=game.track.park,groups=[[],[],[]],step=4,acceptance=.84*qualScale();
  let visited=0;
  for(let i=0;i<TILE;i+=step)for(let j=0;j<TILE;j+=step){
    if((++visited&63)===0&&performance.now()>stream.deadline)yield;
    const x=t.x0+i+.5+(step-1)*vhash(t.x0+i,t.z0+j,791),
      z=t.z0+j+.5+(step-1)*vhash(t.x0+i,t.z0+j,792);
    const canopy=park.dem.cover(x,z);
    if(canopy==null||canopy<1.45||vhash(x,z,421)>acceptance||!park.clear(x,z,1.35))continue;
    if(cityWaterAt(game.track.land,x,z)||!clearOfBuildingsAndRoads(x,z))continue;
    const y=tileSurfaceHeight(t,x,z)??park.dem.height(x,z,0);
    const h=Math.min(15,Math.max(1.2,canopy*(.78+.28*vhash(x,z,423))));
    const group=h<2.8?0:h<6?1:2;
    const diameter=Math.min(h*.85,5.8)*(.72+.45*vhash(x,z,425));
    groups[group].push([x-t.x0,y-.1,z-t.z0,h,diameter]);
    tileShade(t,x,z,.3,.3,1,0,.17);
  }
  const palettes=[
    [0x4a6533,0x718648,0x485b2e],
    [0x3c5a31,0x628048,0x4e683a],
    [0x2e4e2d,0x4a6a3c,0x3c5d36]
  ];
  for(const [kind,trees] of groups.entries()){
    if(!trees.length)continue;
    const geo=asset('geo:makara-forest:'+kind,()=>{
      const parts=[
        [new T.CylinderGeometry(.018,.034,.67,5),0x64513a,xform(0,.3,0)],
        [new T.IcosahedronGeometry(.46,kind===2?1:0),palettes[kind][0],xform(0,.62,0,0,0,0,1,.78,.9)],
        [new T.IcosahedronGeometry(.31,0),palettes[kind][1],xform(-.2,.66,-.12,0,1.3,.2,1,.86,.9)],
        [new T.IcosahedronGeometry(.28,0),palettes[kind][2],xform(.18,.84,.08,0,.4,-.2,.95,.6,1)]
      ];
      const out=mergeGeo(parts);for(const [p] of parts)p.dispose();return out;
    });
    const mat=asset('mat:makara-forest',()=>{
      const mat=new T.MeshLambertMaterial({vertexColors:true});mat.onBeforeCompile=treeWind;return mat;
    });
    const mesh=new T.InstancedMesh(geo,mat,trees.length),color=new T.Color();
    trees.forEach(([x,y,z,h,d],i)=>{
      setInst(mesh,i,x,y,z,vhash(x,z,81)*Math.PI*2,d,h,d);
      mesh.setColorAt(i,color.setRGB(.79+.21*vhash(x,z,12),.85+.17*vhash(x,z,13),.8+.18*vhash(x,z,15)));
    });
    mesh.position.set(t.x0,0,t.z0);mesh.receiveShadow=true;mesh.castShadow=settings.quality!=='low';mesh.name='Mākara native bush';
    t.meshes.push(mesh);stream.tileRoot.add(mesh);
  }
}
