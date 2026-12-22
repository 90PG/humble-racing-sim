// ---------- 卫星影像贴地（在线瓦片：新西兰站 + 日本站；无注入或 ?imagery=0 时全部 no-op） ----------
// 数据源 wellington-imagery.js：WELLINGTON_IMAGERY=[{z,x0,y0,cols,rows,lens,fmt,step,data}]
// （z19 核心 / z17 城区 / z16 干线走廊 / z14 全域；lens 单位=编码字节，0=掩膜外瓦片）。
//
// 近景地形瓦片（车周 160 m 环）：每瓦片从覆盖层合成一张「世界对齐」贴片——四角各自做
// UTM 60S 逆变换成 WebMercator 归一坐标 (wx,wy)，远景顶点 uv 存 (wx,wy)，采样窗口走
// texture.offset/repeat。贴片内容与瓦片几何解耦：邻瓦片采的是同一张世界像素网格，
// 换层、跨瓦片都无缝；掩膜边缘缺的源瓦片先画地形底色，解码完成后 imageryPump 补画。
// 远景用 2048² 循环画布，世界图幅固定映射到纹理格，挪窗只补新进入的条带。
const IMAGERY_E=313781.0698224985,IMAGERY_N=-4572947.204882121,IMAGERY_CM=177*Math.PI/180; // 游戏原点 Civic Square（EPSG:32660 轴序与 tools/import-wellington.py 同源）
// 在线瓦片模式（NZ 分站）：window.WELLINGTON_IMAGERY_LIVE={zNear,zFar,step,template}——不烘焙 117MB
// 层表，瓦片按需从原始源拉（Esri World Imagery；惠灵顿城区即 LINZ 正射底图）。烘焙模式（单文件
// 主站）行为不变；?imagery=0 两模式同关。
const imagerySource=window.WELLINGTON_IMAGERY_LIVE||window.IMAGERY_LIVE||null;
const imageryPhone=typeof nzPhone!=='undefined'&&nzPhone;
const IMAGERY_LIVE=imageryPhone&&imagerySource?
  {...imagerySource,zNear:18,step:256}:imagerySource; // nz 站旧名 / 日本站通用名（build.js 注入，带 proj 投影表）
const IMAGERY_OK=(typeof WELLINGTON_IMAGERY!=='undefined'||!!window.WELLINGTON_IMAGERY_URL||!!IMAGERY_LIVE)&&params.get('imagery')!=='0'&&typeof createImageBitmap==='function';
let imageryBands=null,imageryBitmaps=new Map(),imageryInflight=new Map(),imageryJobs=[],imageryFar=null;
const imageryUploads=new Set();
const imageryMiss=new Set(); // 在线瓦片 404/403（远郊无 z19 影像等）负缓存：不再重试、泵直接丢弃
const imageryRetryAt=new Map(); // 瞬时失败退避（429 限流/5xx/断网 → 15s 后重试）：此前任何非 200 都进
// 负缓存一票拉黑——连续传送触发 Esri 限流后，整片城区的贴片永久停在空白底色（Willis St 实测）
const IMAGERY_LRU=imageryPhone?256:1024,IMAGERY_BG='#6f7a68';
// 远景底图超出近景 160m 环后才可见，2048²（16MB，≈5.5 m/px）足够清晰，上传带宽只有 4096² 的 1/4
const IMAGERY_FAR_PX=imageryPhone?1024:2048;
const IMAGERY_ANISO=imageryPhone?2:(typeof isSafari!=='undefined'&&isSafari)?4:8;
const IMAGERY_PATCH=256;
// 投影分派：按当前世界（cityApi.id）查注入配置 proj 表——aeqd=全国世界（参数与 src/data/{japan,nz}.js
// 的 *_AEQ 注册表同帧：中心即原点 E0/N0=0，E=x、N=−z），未列出的世界走 UTM（惠灵顿城市口径）。
// 换驻时惰性重解析（cityApi 在 prepare 里整体换新）。
let imageryProjCache=null;
function imageryProj(){
  const id=(typeof cityApi!=='undefined'&&cityApi)?cityApi.id:null;
  if(imageryProjCache&&imageryProjCache.id===id)return imageryProjCache.proj;
  const map=IMAGERY_LIVE&&IMAGERY_LIVE.proj;
  imageryProjCache={id,proj:id&&map&&(id in map)?map[id]:null};
  return imageryProjCache.proj;
}
// 世界米 → WebMercator 归一 (wx,wy)。UTM（zone 60，游戏坐标沿 pyproj 的 60N 轴序：northing 可为负）
// 逆变换走 Krüger 级数，对照 pyproj 全域校验 <1e-11（z19 世界像素 <1e-3 px）；全国 aeqd 世界走闭式
// 逆算（与 511 satAeqdInv / 投影管线 pyproj 精确同帧，球面 R=6378137）。
function imageryMerc(x,z){
  const proj=imageryProj();
  if(proj&&proj.aeqd){
    const {lat0,lon0,R=6378137}=proj.aeqd,E=x,N=-z,d=Math.hypot(E,N),D=Math.PI/180;
    let lon=lon0*D,lat=lat0*D;
    if(d>1e-9){
      const c=d/R,sa=Math.sin(c),ca=Math.cos(c),sA=E/d,cA=N/d,sp0=Math.sin(lat0*D),cp0=Math.cos(lat0*D);
      lat=Math.asin(Math.max(-1,Math.min(1,sp0*ca+cp0*sa*cA)));
      lon+=Math.atan2(sA*sa*cp0,ca-sp0*Math.sin(lat));
    }
    return [(lon/D+180)/360,(1-Math.asinh(Math.tan(lat))/Math.PI)/2];
  }
  const a=6378137,f=1/298.257223563,e2=f*(2-f),ep2=e2/(1-e2),k0=.9996;
  const xp=x+IMAGERY_E-500000,yp=IMAGERY_N-z;
  const M=yp/k0,mu=M/(a*(1-e2/4-3*e2*e2/64-5*e2*e2*e2/256));
  const e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2));
  const fp=mu+(3*e1/2-27*e1*e1*e1/32)*Math.sin(2*mu)+(21*e1*e1/16-55*e1*e1*e1*e1/32)*Math.sin(4*mu)
    +(151*e1*e1*e1/96)*Math.sin(6*mu)+(1097*e1*e1*e1*e1/512)*Math.sin(8*mu);
  const sfp=Math.sin(fp),cfp=Math.cos(fp),tfp=Math.tan(fp);
  const C1=ep2*cfp*cfp,T1=tfp*tfp,N1=a/Math.sqrt(1-e2*sfp*sfp),R1=a*(1-e2)/Math.pow(1-e2*sfp*sfp,1.5),D=xp/(N1*k0);
  const lat=fp-(N1*tfp/R1)*(D*D/2-(5+3*T1+10*C1-4*C1*C1-9*ep2)*D*D*D*D/24
    +(61+90*T1+298*C1+45*T1*T1-252*ep2-3*C1*C1)*D*D*D*D*D*D/720);
  const lon=IMAGERY_CM+(D-(1+2*T1+C1)*D*D*D/6+(5-2*C1+28*T1-3*C1*C1+8*ep2+24*T1*T1)*D*D*D*D*D/120)/cfp;
  return [(lon*180/Math.PI+180)/360,(1-Math.asinh(Math.tan(lat))/Math.PI)/2];
}
function imageryInit(){
  if(!IMAGERY_OK||imageryBands)return;
  // 在线瓦片模式：虚拟层表（全域覆盖、无掩膜），近景 zNear/远景 zFar 两层，数据序=优先序
  if(IMAGERY_LIVE){
    imageryBands=[IMAGERY_LIVE.zNear,IMAGERY_LIVE.zFar,IMAGERY_LIVE.zHorizon].filter(Boolean).map(z=>({
      z,x0:-1<<30,y0:-1<<30,cols:1<<30,rows:1<<30,lens:null,fmt:null,step:z===IMAGERY_LIVE.zNear?IMAGERY_LIVE.step:256,
      offs:null,chars:null,data:null,npx:(1<<z)*256,live:true}));
    return;
  }
  // 单文件构建读内嵌常量；网页构建读 imageryEnsureData 拉回的 window.WELLINGTON_IMAGERY_WEB
  const source=(typeof WELLINGTON_IMAGERY!=='undefined'&&WELLINGTON_IMAGERY)||window.WELLINGTON_IMAGERY_WEB;
  if(!source)return;
  imageryBands=source.map(b=>{
    const offs=new Int32Array(b.lens.length),chars=new Int32Array(b.lens.length);
    for(let i=0,acc=0;i<b.lens.length;i++){const c=b.lens[i]?Math.ceil(b.lens[i]/3)*4:0;offs[i]=acc;chars[i]=c;acc+=c}
    return {z:b.z,x0:b.x0,y0:b.y0,cols:b.cols,rows:b.rows,lens:b.lens,fmt:b.fmt,step:b.step,offs,chars,data:b.data,npx:(1<<b.z)*256};
  }); // 数据序=优先序（高层在前）
}
// (wx,wy) → 最优覆盖层条目 {band,tx,ty,idx}；未覆盖返回 null
function imageryEntry(wx,wy,band=null){
  if(band)return imageryEntry2(band,wx,wy);
  for(const b of imageryBands){
    const e=imageryEntry2(b,wx,wy);
    if(e)return e;
  }
  return null;
}
function imageryEntry2(band,wx,wy){
  const tx=Math.floor(wx*(1<<band.z)),ty=Math.floor(wy*(1<<band.z));
  if(band.live)return imageryMiss.has(band.z+':'+tx+':'+ty)?null:{band,tx,ty,idx:0};
  if(tx<band.x0||tx>=band.x0+band.cols||ty<band.y0||ty>=band.y0+band.rows)return null;
  const idx=(ty-band.y0)*band.cols+(tx-band.x0);
  return band.lens[idx]?{band,tx,ty,idx}:null;
}
function imageryKey(e){return e.band.z+':'+e.tx+':'+e.ty}
// Esri 灰占位探针：无覆盖区 z19/z16 也会回 HTTP 200，内容是整块 #C8C8C8 灰板加「Map data not yet
// available」白字（筑波/铃鹿乡野实测——东京城区才有真 z19）。八采样点取四角+四边中点（避开中央
// 文字带）：5bit 量化全同色且是中性浅灰才判占位——海面（蓝b≫r）、雪原（过亮）、林窗（有色偏）
// 都不会同时满足「全同色+中性灰+亮度带」三个条件，真实影像误杀概率≈0。
let imageryPhCanvas=null;
function imageryIsPlaceholder(bmp){
  const c=imageryPhCanvas||(imageryPhCanvas=document.createElement('canvas'));
  if(c.width!==bmp.width||c.height!==bmp.height){c.width=bmp.width;c.height=bmp.height}
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(bmp,0,0);
  const w=c.width,h=c.height,d=ctx.getImageData(0,0,w,h).data;
  let ref=null;
  for(const [x,y] of [[2,2],[w-3,2],[2,h-3],[w-3,h-3],[w>>1,2],[w>>1,h-3],[2,h>>1],[w-3,h>>1]]){
    const i=(y*w+x)*4,r=d[i],g=d[i+1],b=d[i+2];
    if(Math.max(r,g,b)-Math.min(r,g,b)>12||r<140||r>230)return false;
    const v=(r>>3)+','+(g>>3)+','+(b>>3);
    if(ref===null)ref=v;else if(v!==ref)return false;
  }
  return true;
}
function imageryDecode(entry){
  const key=imageryKey(entry),cached=imageryBitmaps.get(key);
  if(cached)return Promise.resolve(cached);
  let p=imageryInflight.get(key);
  if(p)return p;
  if((imageryRetryAt.get(key)||0)>Date.now())return Promise.resolve(null);
  const {band,idx}=entry;
  p=(async()=>{
    if(band.live){
      const url=IMAGERY_LIVE.template.replace('{z}',band.z).replace('{x}',entry.tx).replace('{y}',entry.ty);
      const res=await fetch(url,{priority:'low',signal:AbortSignal.timeout?.(8000)});
      if(res.status===404||res.status===403){imageryMiss.add(key);return null} // 真缺图 → 负缓存，贴片保持地形底色
      if(!res.ok){imageryRetryAt.set(key,Date.now()+15000);return null} // 429 限流/5xx 瞬时错误 → 退避重试
      const bmp=await createImageBitmap(await res.blob());
      if(imageryIsPlaceholder(bmp)){bmp.close();imageryMiss.add(key);return null}
      return bmp;                                                     // attachTile 的逐层回退落到下一层实图
    }
    const bin=atob(band.data.substr(band.offs[idx],band.chars[idx]));
    const bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    const bmp=await createImageBitmap(new Blob([bytes],{type:band.fmt[idx]?'image/webp':'image/jpeg'}));
    return bmp;
  })().then(bmp=>{
    if(bmp){
      imageryRetryAt.delete(key);
      imageryBitmaps.set(key,bmp);
      while(imageryBitmaps.size>IMAGERY_LRU){const first=imageryBitmaps.keys().next().value;if(first===key)break;imageryBitmaps.get(first)?.close?.();imageryBitmaps.delete(first)}
    }
    return bmp;
  },error=>{
    // Offline or undecodable live tile. Keep the terrain visible while
    // the existing pump waits for the next retry window.
    if(!band.live)throw error;
    imageryRetryAt.set(key,Date.now()+15000);
    return null;
  }).finally(()=>imageryInflight.delete(key));
  imageryInflight.set(key,p);
  return p;
}
// uv（世界像素）→ texture.offset/repeat（CanvasTexture flipY：v=1 是画布顶行=北缘）
function imageryTexWindow(tex,minWx,minWy,spanWx,spanWy,npx){
  tex.repeat.set(npx/spanWx,-npx/spanWy);
  tex.offset.set(-minWx/spanWx,1+minWy/spanWy);
}
// Crop the parent image onto the same Mercator footprint. Do not erase
// a loaded detail cell when a coarser panorama appears later.
function imageryParent(ctx,entry,x,y,w,h){
  for(const b of imageryBands){
    if(b.z>=entry.band.z)continue;
    const factor=2**(entry.band.z-b.z),size=256/factor;
    const tx=Math.floor(entry.tx/factor),ty=Math.floor(entry.ty/factor);
    const bmp=imageryBitmaps.get(b.z+':'+tx+':'+ty);
    if(!bmp)continue;
    ctx.drawImage(bmp,(entry.tx%factor)*size,(entry.ty%factor)*size,size,size,x,y,w,h);
    return;
  }
}
// Match both zoom levels on one Mercator footprint before the near mesh
// ends. Reduce offsets to one repeat on the CPU to keep GPU precision.
function imageryTerrainBlend(material,atlas,patch){
  material.customProgramCacheKey=()=>patch?'nz-ortho-near':'nz-ortho-landscape';
  material.onBeforeCompile=shader=>{
    let blend='';
    if(patch){
      const {minWx,minWy,spanWx,spanWy,npx}=patch;
      const k=atlas.band.npx/(atlas.spanW*npx);
      shader.uniforms.nzAtlas={value:atlas.tex};
      shader.uniforms.nzFootprint={value:new T.Vector4(minWx*k%1,1-(minWy+spanWy)*k%1,spanWx*k,spanWy*k)};
      shader.uniforms.nzDetailRadius=stream.detailRadius||{value:stream.view};
      shader.fragmentShader='uniform vec4 nzFootprint; uniform sampler2D nzAtlas; uniform float nzDetailRadius;\n'+shader.fragmentShader;
      blend=`
        vec2 parentUV=nzFootprint.xy+vMapUv*nzFootprint.zw;
        vec3 wide=texture2D(nzAtlas,parentUV).rgb;
        float fade=smoothstep(.42,.94,length(vViewPosition)/nzDetailRadius);
        // A transparent detail texel has not arrived yet. The moving
        // atlas can fill it even if the mesh was uploaded much earlier.
        diffuseColor.rgb=mix(wide,diffuseColor.rgb,(1.-fade)*diffuseColor.a);
        diffuseColor.a=1.;
      `;
    }
    // The orthophoto already contains cast shadows. Give steep rock faces
    // a small diffuse floor before the scene lights shade them a second time.
    const vary='varying float nzRock;\n';
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n nzRock=1.-smoothstep(.48,.96,abs(normal.y));');
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      ${blend}
      diffuseColor.rgb+=nzRock*(1.-smoothstep(.002,.09,diffuseColor.g))*vec3(.031,.038,.034);
    `);
  };
}
// 近景瓦片贴片：按瓦片中心选最优覆盖层，画进 step² 画布；按四角双线性插值生成瓦片局部 UV
function imageryAttachTile(t,x0,z0,geo,nv,div,mesh){
  if(!imageryBands)return;
  const A=imageryMerc(x0,z0),B=imageryMerc(x0+TILE,z0),C=imageryMerc(x0+TILE,z0+TILE),D=imageryMerc(x0,z0+TILE);
  const pick=imageryEntry((A[0]+B[0]+C[0]+D[0])*.25,(A[1]+B[1]+C[1]+D[1])*.25);
  if(!pick)return;
  const band=pick.band,npx=band.npx;
  const P=[A,B,C,D].map(([wx,wy])=>[wx*npx,wy*npx]);
  const minWx=Math.min(P[0][0],P[1][0],P[2][0],P[3][0]),minWy=Math.min(P[0][1],P[1][1],P[2][1],P[3][1]);
  const spanWx=Math.max(P[0][0],P[1][0],P[2][0],P[3][0])-minWx,spanWy=Math.max(P[0][1],P[1][1],P[2][1],P[3][1])-minWy;
  const size=band.step,Kx=size/spanWx,Ky=size/spanWy;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!imageryFar?.horizon){ctx.fillStyle=IMAGERY_BG;ctx.fillRect(0,0,size,size)}
  for(let ty=Math.floor(minWy/256);ty<=Math.floor((minWy+spanWy-1e-6)/256);ty++)
    for(let tx=Math.floor(minWx/256);tx<=Math.floor((minWx+spanWx-1e-6)/256);tx++){
      const wx=tx/(1<<band.z),wy=ty/(1<<band.z),entry=imageryEntry2(band,wx,wy);
      if(!entry){
        imageryParent(ctx,{band,tx,ty},(tx*256-minWx)*Kx-.5,(ty*256-minWy)*Ky-.5,256*Kx+1,256*Ky+1);
        continue;
      }
      const bmp=imageryBitmaps.get(imageryKey(entry));
      if(!bmp){
        imageryParent(ctx,entry,(tx*256-minWx)*Kx-.5,(ty*256-minWy)*Ky-.5,256*Kx+1,256*Ky+1);
        imageryJob({kind:'tile',tile:t,entry});continue;
      }
      ctx.drawImage(bmp,(tx*256-minWx)*Kx-.5,(ty*256-minWy)*Ky-.5,256*Kx+1,256*Ky+1);
    }
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=game.renderer?Math.min(IMAGERY_ANISO,game.renderer.capabilities.getMaxAnisotropy()):4;
  // Normalize in double precision before storing UVs in GPU float attributes.
  const corners=P.map(([x,y])=>[(x-minWx)/spanWx,1-(y-minWy)/spanWy]);
  const mat=new T.MeshStandardMaterial({map:tex,roughness:1,flatShading:game.track.nation!=='nz',vertexColors:true});
  const positions=geo.attributes.position,uv=new Float32Array(positions.count*2),d=div+1;
  for(let v=0;v<positions.count;v++){
    const u=v<nv?(v%d)/div:(positions.getX(v)+mesh.position.x-x0)/TILE;
    const w=v<nv?Math.floor(v/d)/div:(positions.getZ(v)+mesh.position.z-z0)/TILE;
    for(let axis=0;axis<2;axis++){
      const north=lerp(corners[0][axis],corners[1][axis],u);
      const south=lerp(corners[3][axis],corners[2][axis],u);
      uv[v*2+axis]=lerp(north,south,w);
    }
  }
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  mesh.material=mat;
  t.imagery={tex,mat,ctx,canvas,minWx,minWy,Kx,Ky,spanWx,spanWy,npx,band};
  if(imageryFar?.horizon)imageryTerrainBlend(mat,imageryFar,t.imagery);
}
function imageryDisposeTile(t){
  if(!t.imagery)return;
  imageryJobs=imageryJobs.filter(j=>!(j.kind==='tile'&&j.tile===t));
  imageryUploads.delete(t);
  t.imagery.tex.dispose();t.imagery.mat.dispose();
  t.imagery=null;
}
function imageryJob(job){ // 去重入队
  if(imageryJobs.some(j=>j.kind===job.kind&&j.tile===job.tile&&imageryKey(j.entry)===imageryKey(job.entry)))return;
  imageryJobs.push(job);
}
// 补画泵：每帧最多发起 2 个新解码（inflight 不占预算——否则慢网大瓦片会把每帧预算占死，
// 有效并发恒为 2，乡野几百 ms/张时队列以个位数/秒爬），已解码的画掉（远景画布世界对齐，迟画的也落位正确）。
// 解码顺序近场优先：贴片任务按离车距离排序（far 无 tile 恒垫底）——高速漫游/传送时新瓦片不再
// 被 FIFO 尾部的积压饿死（NZ 乡野 300km/h 实测：入队 ~65/s 追平不了 FIFO，近场永远轮不到）
// Coalesce adjacent source tiles and upload at most one 256 KiB region
// per frame. A whole backdrop canvas blocks the Metal upload path.
function imageryMarkFar(F,x,y,size){
  const cols=IMAGERY_FAR_PX/IMAGERY_PATCH;
  const left=Math.max(0,Math.floor(x/IMAGERY_PATCH)),top=Math.max(0,Math.floor(y/IMAGERY_PATCH));
  const right=Math.min(cols,Math.ceil((x+size)/IMAGERY_PATCH));
  const bottom=Math.min(cols,Math.ceil((y+size)/IMAGERY_PATCH));
  for(let j=top;j<bottom;j++)for(let i=left;i<right;i++)F.dirty.add(i+j*cols);
}
// Poll the previous frame without waiting for queued GPU work.
let imageryFence=null;
function imageryUploadReady(){
  const gl=game.renderer?.getContext?.();
  if(!gl?.fenceSync)return true;
  if(gl.isContextLost()){imageryFence=null;return false}
  if(imageryFence?.gl===gl){
    const status=gl.clientWaitSync(imageryFence.sync,0,0);
    if(status===gl.TIMEOUT_EXPIRED)return false;
    gl.deleteSync(imageryFence.sync);
  }
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  imageryFence=sync?{gl,sync}:null;
  return true;
}
function imageryFlushFar(){
  let F=imageryFar;
  if(F?.horizon?.dirty.size&&(!F.dirty.size||(F.uploadHorizon=!F.uploadHorizon)))F=F.horizon;
  if(!F?.dirty.size)return;
  if(!game.renderer?.copyTextureToTexture){
    F.dirty.clear();F.tex.needsUpdate=true;return;
  }
  if(!F.patch){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=IMAGERY_PATCH;
    F.patch={ctx:canvas.getContext('2d',{willReadFrequently:true}),
      tex:new T.CanvasTexture(canvas),offset:new T.Vector2()};
  }
  const {ctx,tex,offset}=F.patch,size=IMAGERY_PATCH,cols=IMAGERY_FAR_PX/size;
  const key=F.dirty.values().next().value,x=(key%cols)*size,y=Math.floor(key/cols)*size;
  ctx.drawImage(F.canvas,x,y,size,size,0,0,size,size);
  // Canvas origin is at the top, WebGL destination at the bottom. Three
  // flips the patch pixels using the destination texture's flipY setting.
  offset.set(x,IMAGERY_FAR_PX-size-y);
  // Avoid the synchronous pixel-store queries in copyTextureToTexture.
  const renderer=game.renderer,gl=renderer.getContext?.();
  const target=renderer.properties?.get(F.tex)?.__webglTexture;
  if(target&&gl&&renderer.state?.unbindTexture&&renderer.state.bindTexture){
    renderer.state.bindTexture(gl.TEXTURE_2D,target);
    try{
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
      gl.texSubImage2D(gl.TEXTURE_2D,0,offset.x,offset.y,gl.RGBA,gl.UNSIGNED_BYTE,ctx.canvas);
      if(F.tex.generateMipmaps)gl.generateMipmap(gl.TEXTURE_2D);
    }finally{renderer.state.unbindTexture()}
  }else renderer.copyTextureToTexture(tex,F.tex,null,offset);
  F.dirty.delete(key);
}
let farTurn=false;
function imageryPriority(job,p,aim){
  if(!p)return 0;
  if(!aim)return job.tile?(job.tile.x0+TILE*.5-p.x)**2+(job.tile.z0+TILE*.5-p.z)**2:1e18;
  // Rank source images, including overlapping jobs, against the moving
  // camera. A queued strip can now become the centre of the view.
  const {band,tx,ty}=job.entry,n=band.npx/256;
  const d=(tx+.5-aim[0]*n)**2+(ty+.5-aim[1]*n)**2;
  if(job.tile)return d;
  // A few parent cells cover the entire local scene. Get them before
  // the more numerous detail sheets, then interleave distant coverage.
  return d<2.25?d-3:3+d*(job.atlas===imageryFar?.horizon?2:1);
}
function imageryPump(){
  const busy=imageryPhone||(game.reduceDistance&&game.track?.nation==='nz'&&game.race?.state==='racing');
  const deadline=performance.now()+(busy?.6:1);
  const farDirty=imageryFar?.dirty.size||imageryFar?.horizon?.dirty.size;
  const ready=(imageryUploads.size||farDirty)&&imageryUploadReady();
  const alternate=imageryUploads.size&&farDirty;
  const farOnly=alternate&&(farTurn=!farTurn);
  if(ready&&(!imageryUploads.size||farOnly))imageryFlushFar();
  // A downloaded image often overlaps several 160 m tiles. Coalesce writes
  // and only upload one completed canvas per frame, nearest first.
  if(ready&&imageryUploads.size&&!farOnly){
    const p=game.car?.position;
    let best,nearest=Infinity;
    for(const t of imageryUploads){
      const d=p?(t.x0+TILE*.5-p.x)**2+(t.z0+TILE*.5-p.z)**2:0;
      if(d<nearest){nearest=d;best=t}
    }
    if(best){imageryUploads.delete(best);best.imagery.tex.needsUpdate=true}
  }
  if(!imageryJobs.length)return;
  // Only two distinct downloads can start. Select both in one pass,
  // skipping shared, cached and backed-off sources before ranking.
  if(imageryInflight.size<(busy?6:16)){
    const p=game.car?.position,now=Date.now();
    const lead=Math.min(160,Math.max(0,game.car?.speed||0)*2.5),yaw=game.car?.yaw||0;
    const aim=p&&imageryFar?.horizon&&imageryMerc(p.x+Math.sin(yaw)*lead,p.z+Math.cos(yaw)*lead);
    let first,second,firstKey,best=Infinity,next=Infinity;
    for(const job of imageryJobs){
      const e=job.entry,key=imageryKey(e);
      if(imageryBitmaps.has(key)||imageryInflight.has(key)||imageryMiss.has(key)||
         imageryRetryAt.get(key)>now)continue;
      const d=imageryPriority(job,p,aim);
      if(d<best){
        if(key!==firstKey){second=first;next=best}
        first=e;firstKey=key;best=d;
      }else if(key!==firstKey&&d<next){
        second=e;next=d;
      }
    }
    if(first)imageryDecode(first);
    if(!busy&&second&&imageryInflight.size<16&&performance.now()<deadline)imageryDecode(second);
  }
  // Always allow one ready job to make progress even after a slow upload.
  let painted=0;
  for(let i=imageryJobs.length-1;i>=0;i--){
    const job=imageryJobs[i],key=imageryKey(job.entry);
    if(imageryMiss.has(key)){imageryJobs.splice(i,1);continue} // 在线 404 负缓存：直接丢弃，永不补画
    const bmp=imageryBitmaps.get(key);
    if(!bmp)continue;
    if(painted && (painted>=(busy?2:4)||performance.now()>=deadline))break;
    painted++;
    if(job.kind==='far'&&imageryFar){
      imageryFarCell(job.atlas||imageryFar,job.entry.tx,job.entry.ty,bmp);
      if(imageryFar.horizon&&job.atlas===imageryFar.horizon){
        const F=imageryFar,factor=2**(F.band.z-job.entry.band.z);
        for(let x=F.x0;x<F.x0+F.cells;x++)for(let y=F.y0;y<F.y0+F.cells;y++){
          if(Math.floor(x/factor)!==job.entry.tx||Math.floor(y/factor)!==job.entry.ty)continue;
          if(!imageryBitmaps.has(F.band.z+':'+x+':'+y))imageryFarCell(F,x,y,null);
        }
      }
    }else if(job.kind==='tile'&&job.tile.imagery){
      const m=job.tile.imagery,e=job.entry;
      m.ctx.drawImage(bmp,(e.tx*256-m.minWx)*m.Kx-.5,(e.ty*256-m.minWy)*m.Ky-.5,256*m.Kx+1,256*m.Ky+1);
      imageryUploads.add(job.tile);
    }
    imageryJobs.splice(i,1);
  }
}
// ---------- 远景底图：循环画布 ----------
function imageryBackdropInit(){
  imageryInit();
  if(!imageryBands||!imageryBands.length||imageryFar)return;
  const band=imageryBands.find(b=>b.z===(IMAGERY_LIVE?IMAGERY_LIVE.zFar:17))||imageryBands[0];
  const a0=imageryMerc(0,0),a1=imageryMerc(1000,0);
  const wpxPerGameM=(a1[0]-a0[0])*band.npx/1000; // 游戏米 → z17 世界像素
  const horizon=imageryBands.find(b=>b.z===IMAGERY_LIVE?.zHorizon);
  // In NZ the middle mesh ends at 3.2 km. Its own atlas stays sharp
  // while the outer mountain ring uses a second low zoom window.
  const cells=horizon?12:Math.ceil(TILE*CITY_BACKDROP_TILES*wpxPerGameM/256)+2;
  imageryFar=imageryAtlas(band,cells);
  if(horizon){
    imageryFar.horizon=imageryAtlas(horizon,10);
    imageryTerrainBlend(imageryFar.mat);
    imageryTerrainBlend(imageryFar.horizon.mat);
  }
}
function imageryAtlas(band,cells){
  const spanW=cells*256,K=IMAGERY_FAR_PX/spanW;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=IMAGERY_FAR_PX;
  const ctx=canvas.getContext('2d',{willReadFrequently:true}); // 建筑屋顶取色会 getImageData，CPU 画布避免 GPU 回读同步卡顿
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=game.renderer?Math.min(IMAGERY_ANISO,game.renderer.capabilities.getMaxAnisotropy()):4;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  return {canvas,ctx,tex,mat:new T.MeshStandardMaterial({map:tex,roughness:1}),band,K,spanW,cells,
    dirty:new Set()};
}

// Each complete source tile owns one fixed cell. Round both boundaries
// independently so every canvas pixel belongs to exactly one source.
function imageryFarCell(F,tx,ty,bmp){
  const unit=IMAGERY_FAR_PX/F.cells;
  const i=tx%F.cells,j=ty%F.cells;
  const x=Math.round(i*unit),y=Math.round(j*unit);
  const w=Math.round((i+1)*unit)-x,h=Math.round((j+1)*unit)-y;
  if(bmp)F.ctx.drawImage(bmp,x,y,w,h);
  else{
    F.ctx.fillRect(x,y,w,h);
    if(F.horizon)imageryParent(F.ctx,{band:F.band,tx,ty},x,y,w,h);
  }
  imageryMarkFar(F,x,y,Math.max(w,h));
}
function imageryBackdropSlide(worldX,worldZ,F=imageryFar){
  if(!F)return;
  if(F.horizon)imageryBackdropSlide(worldX,worldZ,F.horizon);
  const c=imageryMerc(worldX,worldZ),{npx}=F.band,count=F.cells;
  const cx=c[0]*npx/256,cy=c[1]*npx/256;
  const x0=Math.round(cx-count/2),y0=Math.round(cy-count/2);
  if(F.ready&&x0===F.x0&&y0===F.y0)return;
  const inside=(x,y)=>x>=x0&&y>=y0&&x<x0+count&&y<y0+count;
  // Late responses can stay in the bitmap cache, but must not paint a
  // recycled cell. Keep pending jobs only for the overlapping strips.
  imageryJobs=imageryJobs.filter(j=>j.kind!=='far'||j.atlas&&j.atlas!==F||inside(j.entry.tx,j.entry.ty));
  const list=[];
  F.ctx.fillStyle=IMAGERY_BG;
  for(let y=y0;y<y0+count;y++)for(let x=x0;x<x0+count;x++){
    if(F.ready&&x>=F.x0&&x<F.x0+count&&y>=F.y0&&y<F.y0+count)continue;
    const entry=imageryEntry2(F.band,x*256/npx,y*256/npx);
    const bmp=entry&&imageryBitmaps.get(imageryKey(entry));
    imageryFarCell(F,x,y,bmp);
    if(entry&&!bmp)list.push({kind:'far',atlas:F,entry,d:(x+.5-cx)**2+(y+.5-cy)**2});
  }
  list.sort((a,b)=>a.d-b.d);
  imageryJobs.push(...list);
  // Repeat the same world-aligned UV grid at every wrap. Only a teleport
  // with no overlap needs a new full texture.
  if(!F.ready||Math.abs(F.x0-x0)>=count||Math.abs(F.y0-y0)>=count){
    F.dirty.clear();
    F.tex.needsUpdate=true;
  }
  F.x0=x0;F.y0=y0;F.ready=true;
  imageryTexWindow(F.tex,Math.floor(cx/count)*F.spanW,Math.floor(cy/count)*F.spanW,F.spanW,F.spanW,npx);
}
// 屋顶取色：优先近景贴片，退回远景画布；都取不到返回 null（调用方走原调色板）
function imagerySample(x,z,tile){
  const sample=(ctx,minWx,minWy,Kx,Ky,npx)=>{
    const c=imageryMerc(x,z);
    const px=(c[0]*npx-minWx)*Kx,py=(c[1]*npx-minWy)*Ky;
    if(px<0||py<0||px>=ctx.canvas.width||py>=ctx.canvas.height)return null;
    const d=ctx.getImageData(Math.floor(px),Math.floor(py),1,1).data;
    if(!d[3])return null;
    return [d[0]/255,d[1]/255,d[2]/255];
  };
  if(tile&&tile.imagery){const m=tile.imagery,r=sample(m.ctx,m.minWx,m.minWy,m.Kx,m.Ky,m.npx);if(r)return r}
  if(imageryFar?.ready){
    const F=imageryFar,c=imageryMerc(x,z),npx=F.band.npx;
    const tx=c[0]*npx/256,ty=c[1]*npx/256;
    if(tx<F.x0||ty<F.y0||tx>=F.x0+F.cells||ty>=F.y0+F.cells)return null;
    return sample(F.ctx,Math.floor(tx/F.cells)*F.spanW,Math.floor(ty/F.cells)*F.spanW,F.K,F.K,npx);
  }
  return null;
}

// 网页形态：影像层表外置成若干 .gz（每块=层表的行块切片，解压后即层条目数组），boot 的 warmup 先拉齐
async function imageryEnsureData(){
  if(imageryBands||typeof WELLINGTON_IMAGERY!=='undefined')return; // 单文件内嵌层表（truthy）直接用；网页构建该常量为 null → 拉外置块
  const urls=window.WELLINGTON_IMAGERY_URL;
  if(!urls)return;
  const bands=[];
  for(const url of urls){
    const res=await fetch(url);
    if(!res.ok)throw new Error('影像包拉取失败 '+res.status+' '+url);
    const text=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).text();
    bands.push(...JSON.parse(text));
  }
  window.WELLINGTON_IMAGERY_WEB=bands;
}
// 门面：主站构建不含本文件，钩子一律走 window.IMAGERY（缺席=无影像，永不抛错）
async function imageryWarmup(sx,sz,onProgress){
  await imageryEnsureData();
  imageryInit();
  if(!imageryBands)return;
  imageryBackdropInit();
  // Live tiles are scheduled by the frame pump as terrain becomes visible.
  if(IMAGERY_LIVE){onProgress?.();return}
  const band=imageryBands.find(b=>b.z===(IMAGERY_LIVE?IMAGERY_LIVE.zNear:17))||imageryBands[0];
  const c=imageryMerc(sx,sz),tx0=Math.floor(c[0]*band.npx/256),ty0=Math.floor(c[1]*band.npx/256);
  const want=48,pend=[];
  if(imageryFar?.horizon)for(const atlas of [imageryFar.horizon,imageryFar]){
    const {band:b}=atlas;
    const x=Math.floor(c[0]*2**b.z),y=Math.floor(c[1]*2**b.z);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const entry=imageryEntry2(b,(x+i)/2**b.z,(y+j)/2**b.z);
      if(entry)pend.push(imageryDecode(entry));
    }
  }
  for(let r=0;r<6&&pend.length<want;r++)
    for(let ty=ty0-r;ty<=ty0+r&&pend.length<want;ty++)
      for(let tx=tx0-r;tx<=tx0+r&&pend.length<want;tx++){
        const entry=imageryEntry2(band,tx/(1<<band.z),ty/(1<<band.z));
        if(entry&&!imageryBitmaps.has(imageryKey(entry)))pend.push(imageryDecode(entry));
      }
  await Promise.all(pend);
  if(onProgress)onProgress();
}
window.IMAGERY={ok:IMAGERY_OK,attachTile:imageryAttachTile,disposeTile:imageryDisposeTile,
  pump:imageryPump,backdropInit:imageryBackdropInit,backdropSlide:imageryBackdropSlide,
  sample:imagerySample,merc:imageryMerc,warmup:imageryWarmup,
  farReady:()=>!!imageryFar,farMat:()=>imageryFar?imageryFar.mat:null,
  horizonMat:()=>imageryFar?.horizon?.mat,
  debug:()=>({jobs:imageryJobs.length,bitmaps:imageryBitmaps.size,inflight:imageryInflight.size,
    far:imageryFar?{ready:imageryFar.ready,band:imageryFar.band.z,farJobs:imageryJobs.filter(j=>j.kind==='far').length}:null})};
