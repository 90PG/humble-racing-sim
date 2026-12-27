'use strict';
// 抗锯齿说明：场景绘制进 post 的 sceneTarget（high 档自带 2×MSAA），最终只是向默认帧缓冲贴一张全屏 quad——
// 上下文 antialias 只让这张 quad 白白多付 4× 采样写入与 resolve，对画面边缘毫无贡献，故关闭并省下 4× 后备缓冲显存。
const cityLight={night:{value:0},clock:{value:0},wet:{value:0},keyDir:new T.Vector3(),lamps:0,popupOn:false,popupTravel:0};
cityLight.snow={value:0};
cityLight.wind={value:new T.Vector2()};
const lightModes=['live','auto','dawn','day','dusk','night','cycle','custom'];
const rendererRoomTimeModes=['live','dawn','day','dusk','night','cycle','custom'];
function worldHour(){
  return net.environment?.hour??cityLight.hour??RallyRuntime.localHour(Date.now());
}
function lightMode(){
  if(net.environment)return net.config?.time??net.environment.time;
  const mode=params.get('light');
  return lightModes.includes(mode)?mode:settings.daylight||'day';
}
// 联机房间的时段由房主决定：房主在设置面板里的选择经中继写进房间配置，全员跟随；客机不可改。
// 行驶中的公路房走 environment（3 秒预告后落位），大厅里走 roomConfig。
function roomTimeControl(){
  if(!net.environment||net.role!=='host'||!net.roomV2||net.recovering)return null;
  if(net.state==='racing'&&game.roadWorld?.host)return 'environment';
  return net.state==='lobby'&&!net.pendingStart?'roomConfig':null;
}
function setRoomTime(time,timeAt){
  const path=roomTimeControl(),custom=time==='custom';
  if(!path||!rendererRoomTimeModes.includes(time)||custom&&!Number.isFinite(timeAt))return false;
  const config=custom?{time,timeAt:Math.round(timeAt)}:{time};
  if(path==='environment')netRoomCommand('environment',{tick:game.roadWorld.clock.tick,config});
  else netRoomCommand('roomConfig',{config});
  return true;
}
function changeLight(mode){
  if(!lightModes.includes(mode))return;
  if(net.environment){
    // "指定"先把房间钉在当前时刻，日期/时间框随之出现，再由房主改成目标时刻。
    if(mode==='custom'&&net.config?.time==='custom')return;
    setRoomTime(mode,net.environment.utc);
    return;
  }
  params.delete('light');settings.daylight=mode;
  // 第一次选"指定时刻"：从当前画面上的时刻起步（自动/循环模式下是时钟正在走的那一刻）。
  if(mode==='custom'&&!Number.isFinite(settings.daylightAt))
    settings.daylightAt=cityLight.instant??Date.now();
  saveSettings();syncSettings();
}
// 日期/时间输入框 → settings.daylightAt（按赛段时区的墙钟换算成 UTC 时刻）。
function setDaylightInstant(date,time){
  if(!date||!time)return false;
  const ms=RallyRuntime.zonedMs(date+'T'+time,stageTimeZone());
  if(!Number.isFinite(ms))return false;
  if(net.environment)return setRoomTime('custom',ms);
  settings.daylightAt=ms;settings.daylight='custom';params.delete('light');
  saveSettings();syncSettings();
  return true;
}
// 低束配光：压低近处亮度，保留远处中心亮区，水平线上方柔和截止。
function makeHeadlights(){
  cityLight.traffic={
    count:{value:0},
    poses:{value:Array.from({length:7},()=>new T.Matrix4())},
    colors:{value:Array.from({length:7},()=>new T.Color())}
  };
  const size=128,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1;
    const cutoff=1-smooth((v-.05)/.12);
    const spread=.28+.72*Math.exp(-u*u*8);
    const power=spread*cutoff/(1+Math.pow(Math.max(0,-v)*7,2));
    data.fill(Math.round(255*power),4*(y*size+x),4*(y*size+x+1));
  }
  const map=new T.DataTexture(data,size,size);
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  return [-1,1].map(side=>{
    const spot=new T.SpotLight(0xffffff,0,105,.46,.67,.55);
    spot.map=map;
    // 全国地图的大坐标会让投影深度舍入到 1，Three.js 此时跳过近光遮罩。
    // 拉开深度余量，避免远处山坡在遮罩与全亮之间跳变。
    spot.shadow.camera.near=1;
    game.scene.add(spot,spot.target);
    return {side,spot};
  });
}

function updateHeadlights(car){
  const {lamps,beams}=cityLight;
  const traffic=cityLight.traffic;
  traffic.count.value=0;
  // 手动翻灯只改变本车光束，天气、路灯和其他车辆仍按环境亮度工作。
  const power=c=>c.popups?c.popups.beam:lamps;
  const illuminate=c=>{
    const {head,day}=c.headlamps;
    const level=power(c);
    if(c.popups)head.color.setScalar(.29+.71*level);
    head.emissiveIntensity=c.popups?level*(day+2.6):day+level*2.6;
    if(c.root===car.root||!level||!c.root.visible||traffic.count.value>=traffic.poses.value.length)return;
    if(c.root.position.distanceToSquared(car.root.position)>140*140)return;
    const i=traffic.count.value++,center=c.headlamps.center;
    c.root.updateMatrix();
    const pose=traffic.poses.value[i].copy(c.root.matrix).invert();
    pose.elements[14]-=center.z;
    traffic.colors.value[i].copy(head.emissive).multiplyScalar(level*(.55+.25*day));
  };
  illuminate(game.car);
  for(const rival of game.rivals?.list||[])illuminate(rival.car);
  game.traffic?.view.spill(traffic,car.position,lamps);
  const {center,head,day}=car.headlamps;
  const q=car.root.quaternion;
  for(const {side,spot} of beams){
    spot.color.copy(head.emissive);
    spot.intensity=power(car)*(205+50*day)*(.7/center.y);
    spot.position.set(side*center.x,center.y,center.z+.06).applyQuaternion(q).add(car.root.position);
    spot.target.position.set(side*.035,-.038,1).applyQuaternion(q).add(spot.position);
  }
}

function lightRig(dt,w){
  const {overcast,shade}=w;
  const mode=lightMode(),L=cityLight;
  L.clock.value+=dt;
  const sky=net.environment?.sky??w.skyClock(dt,Date.now(),mode,w.lat,w.lon,settings.daylightAt);
  L.hour=sky.hour;
  L.instant=sky.instant;
  L.sunNow=mode==='live'||mode==='custom'?sky:null;
  const {sun,moon}=sky,altitude=sun.altitude;
  const night=1-smooth((altitude+.22)/.30);
  const amber=(1-night)*(1-smooth((altitude-.04)/.43)),dawn=sun.x>0;
  L.night.value=night;L.wet.value=w.wet;
  const u=skyMesh.material.uniforms;
  const north=w.gridNorth=w.gridNorth==null?w.north:lerp(w.gridNorth,w.north,1-Math.exp(-dt));
  const c=Math.cos(north),s=Math.sin(north);
  u.sunDir.value.set(c*sun.x-s*sun.z,sun.y,c*sun.z+s*sun.x);
  u.moonDir.value.set(c*moon.x-s*moon.z,moon.y,c*moon.z+s*moon.x);
  u.sunRadius.value=sun.radius;u.moonRadius.value=moon.radius;
  // One shadow map. Switch only when the direct beam has faded to zero.
  const daylight=smooth(sun.y/.22),moonlight=smooth(-sun.y/.15)*smooth(moon.y/.28)*moon.illuminated;
  L.keyDir.copy(sun.y>0?u.sunDir.value:u.moonDir.value);
  u.cloudiness.value=overcast;
  u.cloudAmount.value=lerp(1,smooth(overcast/.3),w.liveWeight);
  u.cloudOffset.value.x-=dt*(.009+w.windX*.0018);
  u.cloudOffset.value.y-=dt*w.windZ*.0018;
  u.lowColor.value.copy(w.skyLow).lerp(w.clearLow,.78).lerp(dawn?w.rose:w.apricot,amber).lerp(w.nightLow,night);
  u.highColor.value.copy(w.skyHigh).lerp(w.clearHigh,.92).lerp(w.twilight,amber).lerp(w.nightHigh,night);
  const dim=shade*(1-.38*amber*overcast);
  u.lowColor.value.lerp(w.grayLow,overcast*(1-night)).multiplyScalar(dim);
  u.highColor.value.lerp(w.grayHigh,overcast*(1-night)).multiplyScalar(dim);
  if(sun.y>0)game.sun.color.set(game.stageDef.sun.color).lerp(dawn?w.peach:w.gold,amber).lerp(w.diffuse,overcast);
  else game.sun.color.copy(w.moon);
  game.sun.intensity=w.baseSun*(1-overcast*.92)*shade*(daylight*(1-.34*amber)+.075*moonlight);
  L.hemi.intensity=(1.24-.26*amber-.76*night+.10*moonlight)*(1+.12*overcast);
  L.hemi.color.set(0xc5dfff).lerp(w.diffuse,overcast).lerp(w.moon,night);
  const horizon=u.lowColor.value;
  game.scene.fog.color.lerp(w.haze,.48).lerp(dawn?w.peach:w.gold,.58*amber).lerp(w.darkFog,night)
    .lerp({r:horizon.x,g:horizon.y,b:horizon.z},overcast);
  game.scene.environmentIntensity=(.51+.35*w.wet)*(1-.46*night)*(1-.22*overcast);
  L.lamps=Math.max(night,amber,.74*smooth(overcast),smooth(w.rain/.36));
  // 白天的雨量和云层也会提高 lamps。翻灯只跟随日照，晨昏留出回差。
  L.popupOn=altitude<(L.popupOn ? .10 : .065);
  L.popupTravel=popupStep(L.popupTravel,L.popupOn,dt);
  updateStreetLights(dt);
  if(mode!==L.lastMode)game.renderer.shadowMap.needsUpdate=true;
  L.lastMode=mode;
}

// A motorway start may have no surveyed gardens or street trees. Compile
// those programs with the real scene lighting before the first drive.
function nzStartupMeshes(geo){
  const batch=new T.Group();
  batch.add(new T.Mesh(geo,navRibbonMaterial()),new T.InstancedMesh(geo,nzStreetTreeMaterial(),1));
  batch.add(new T.Mesh(geo,cityTunnelMaterial()),
    new T.InstancedMesh(geo,asset('mat:railS',()=>propMat(.55,.4)),1));
  // Civilian models are baked lazily. Compile both the painted instance
  // and the plain trim variant before a new vehicle enters the camera.
  {
    for(const painted of [false,true]){
      const mat=asset('mat:nz-fleet-'+painted,()=>new T.MeshStandardMaterial({vertexColors:true}));
      const car=new T.InstancedMesh(geo,mat,1);
      if(painted)car.setColorAt(0,new T.Color());
      batch.add(car);
    }
  }
  const {metal,glass}=RallyRuntime.nzSignalMaterials(T,asset);
  const lens=new T.InstancedMesh(geo,glass,1);
  lens.setColorAt(0,new T.Color());
  batch.add(new T.InstancedMesh(geo,metal,1),lens);
  if(typeof imageryFar!=='undefined'&&imageryFar?.horizon){
    const material=asset('mat:nz-garden-warmup',()=>{
      // Only the shader defines matter. Never retain a streamed tile or
      // request a satellite image for the compiler.
      const map=new T.Texture();
      map.colorSpace=T.SRGBColorSpace;
      const mat=new T.MeshStandardMaterial({map,roughness:1,vertexColors:true});
      const imagery={minWx:0,minWy:0,spanWx:1,spanWy:1,npx:1};
      imageryTerrainBlend(mat,imageryFar,imagery);
      const mesh=new T.Mesh(geo,mat);
      RallyRuntime.nzGroundMaterial(T,{x0:0,z0:0,imagery},null,mesh,{pixels:1,data:new Uint8Array(4)});
      return mat;
    });
    batch.add(new T.Mesh(geo,material));
  }
  return batch;
}

// Compile off-screen instances against the same lights and HDR target as
// the next scene pass. No draw or synchronous shader readiness query here.
function prepareCityMaterials(){
  const {renderer,scene,camera,post}=game;
  const seen=new WeakMap(),batch=new T.Group();
  function collect(mesh){
    const mat=mesh.material;
    if(!mesh.isMesh||!mat||Array.isArray(mat))return;
    const variant=1<<((mesh.isInstancedMesh?1:0)+(mesh.instanceColor?2:0));
    const mask=seen.get(mat)||0;
    if(mask&variant)return;
    seen.set(mat,mask|variant);
    batch.children.push(mesh);
  }
  return items=>{
    if(!renderer.compile)return;
    for(const item of items){
      if(item.isMesh)collect(item);
      else item.traverse(collect);
    }
    if(!batch.children.length)return;
    const target=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(post.sceneTarget);
      renderer.compile(batch,camera,scene);
    }finally{
      batch.children.length=0;
      renderer.setRenderTarget(target);
    }
  };
}
function makeRenderer(){game.renderer=new T.WebGLRenderer({canvas:$('view'),antialias:false,powerPreference:'high-performance'});game.renderer.outputColorSpace=T.SRGBColorSpace;game.renderer.toneMapping=T.ACESFilmicToneMapping;game.renderer.toneMappingExposure=1.0;game.renderer.shadowMap.enabled=true;game.renderer.shadowMap.type=T.PCFSoftShadowMap;game.renderer.shadowMap.autoUpdate=false;game.scene=new T.Scene();game.scene.fog=new T.FogExp2(0xa8b2ad,.0028);game.camera=new T.PerspectiveCamera(settings.fov,innerWidth/innerHeight,.1,800);cityLight.refresh=0;cityLight.pools={value:Array.from({length:8},()=>new T.Vector3(0,-1e5,0))};
cityLight.hemi=new T.HemisphereLight(0xc5dfff,0x786049,1.24);
game.scene.add(cityLight.hemi);
cityLight.beams=makeHeadlights();
game.sun=new T.DirectionalLight(0xffdfae,3.8);game.sun.position.set(-90,130,-65);game.sun.castShadow=true;game.sun.shadow.camera.left=-62;game.sun.shadow.camera.right=62;game.sun.shadow.camera.top=62;game.sun.shadow.camera.bottom=-62;game.sun.shadow.camera.near=10;game.sun.shadow.camera.far=330;game.sun.shadow.bias=-.00018;game.sun.shadow.normalBias=.035;game.scene.add(game.sun);game.scene.add(game.sun.target);game.post=makePost();game.post.prepare=prepareCityMaterials();applyQuality();addEventListener('resize',resize);resize()}
// 切画质不重编译全场景 shader：castShadow 恒为 true（避免 NUM_DIR_LIGHT_SHADOWS 宏变化触发全场景重编译，
// Safari 实测一卡 2.1s），改用阴影贴图尺寸/视锥范围/刷新频率降载；Safari 不开 HalfFloat MSAA（WebKit 慢路径）
let appliedShadowSize=0,appliedShadowExt=0;
function applyQuality(maxRatio=Infinity){if(!game.renderer)return;const q=settings.quality,safari=typeof isSafari!=='undefined'&&isSafari;
  game.renderer.setPixelRatio(Math.min(devicePixelRatio,maxRatio,q==='high'?1.65:q==='medium'?1.25:1));
  if(game.sun){const size=q==='high'?2048:q==='medium'?1024:512,ext=q==='high'?62:q==='medium'?50:36;
    // Fixed for the session to avoid recompiling shaders on quality changes.
    // Contact shadows stay on the ground under the vehicles.
    game.sun.castShadow=!nzPhone;
    // 阴影痤疮修复：法线偏移必须随画质 ≥ 阴影像素的世界尺寸（2*ext/size）。旧固定值 0.035 时，
    // 桥板顶面（贴在铺装下 1-3cm）在路面上啃出与阴影网格同周期的横向波纹——桥面路段整条路都带棱纹。
    game.sun.shadow.normalBias=(2*ext/size)*1.5;
    if(size!==appliedShadowSize){appliedShadowSize=size;game.sun.shadow.mapSize.set(size,size);if(game.sun.shadow.map){game.sun.shadow.map.dispose();game.sun.shadow.map=null}}
    if(ext!==appliedShadowExt){appliedShadowExt=ext;const c=game.sun.shadow.camera;c.left=-ext;c.right=ext;c.top=ext;c.bottom=-ext;c.updateProjectionMatrix()}
    game.renderer.shadowMap.needsUpdate=true}
  game.renderer.setSize(innerWidth,innerHeight);
  if(game.post){const samples=q==='high'&&!safari&&!nzPhone?2:0;if(game.post.sceneTarget.samples!==samples){game.post.sceneTarget.samples=samples;game.post.sceneTarget.dispose()}game.post.resize()}}
function measureHudTop(){
  // HUD 顶部基准跟着量出来的工具栏底边走（内联值覆盖 :root 的静态 calc）：工具栏在窄屏/长按钮名下会换行到两行，
  // iPhone/iPad 浏览器的地址栏又随时伸缩——写死的 64px 会让赛段/计时面板顶进工具栏第二行，挤压从根上消失
  const tb=$('toolbar');if(tb)document.documentElement.style.setProperty('--hud-top',Math.max(innerHeight<=480?44:64,Math.round(tb.getBoundingClientRect().bottom)+10)+'px');
}
function resize(){if(!game.renderer)return;game.camera.aspect=innerWidth/innerHeight;game.camera.updateProjectionMatrix();game.renderer.setSize(innerWidth,innerHeight);
  measureHudTop();
  if(game.post)game.post.resize()}
let idleShadowFrame=0;
function updateShadowFrame(){
  if(!game.sun.castShadow||game.race.state==='paused')return;
  const focus=carFocus();
  const moving=Math.abs(focus.speed)>.01||Math.abs(focus.lateral??0)>.01||flying&&Math.abs(focus.vspeed??0)>.01;
  idleShadowFrame++;
  if(moving||idleShadowFrame%(settings.quality==='low'?8:2)===0)game.renderer.shadowMap.needsUpdate=true;
}
// 飞行视野（C 阶段"起飞不穿帮"）：相机 far 800→9000、天空穹半径 520×17=8840（shader 用
// normalize(position)，缩放不影响渐变）——远景环形 LOD 网格本就画到地平线，只是被 far 裁掉。
// 载入/切段后 flying 为 false 自动回到陆跑视野
function setFlightView(on){
  game.camera.far=on?9000:800;
  game.camera.updateProjectionMatrix();
  if(skyMesh)skyMesh.scale.setScalar(on?17:1);
}
function addSky(){
  const sky=game.stageDef.sky;
  const geo=new T.IcosahedronGeometry(520,2);
  const mat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,
    uniforms:{
      night:cityLight.night,cloudiness:{value:0},cloudAmount:{value:1},cloudOffset:{value:new T.Vector2()},
      sunDir:{value:new T.Vector3(...sky.sun).normalize()},moonDir:{value:new T.Vector3(0,-1,0)},
      sunRadius:{value:.00465},moonRadius:{value:.0045},
      lowColor:{value:new T.Vector3(...sky.low)},
      highColor:{value:new T.Vector3(...sky.high)}
    },
    vertexShader:`
      varying vec3 vDirection;
      void main(){
        vDirection=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }
    `,
    fragmentShader:`
      varying vec3 vDirection;
      uniform vec3 sunDir,moonDir,lowColor,highColor;
      uniform vec2 cloudOffset;
      uniform float sunRadius,moonRadius,night,cloudiness,cloudAmount;
      float hash21(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
      float noise2(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
          mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(vDirection);
        float h=max(d.y,0.),l=max(dot(d,sunDir),0.);
        vec3 c=mix(lowColor,highColor,1.-exp(-4.8*h));
        // Chord distance stays precise at the roughly half-degree discs.
        // Use the projected Sun on the visible lunar sphere for the phase.
        float ds=length(d-sunDir),dm=length(d-moonDir);
        float aa=max(.00001,.5*length(fwidth(d)));
        float horizon=smoothstep(-aa,aa,d.y);
        float direct=1.-smoothstep(.1,.93,cloudiness);
        vec3 glow=mix(vec3(1.,.42,.13),vec3(1.,.91,.74),smoothstep(0.,.35,sunDir.y));
        float sunGlow=(.25*pow(l,9.)+.72*pow(l,90.)+1.35*pow(l,1800.))*smoothstep(-.12,.12,sunDir.y);
        float disc=1.-smoothstep(sunRadius-aa,sunRadius+aa,ds);
        c+=glow*direct*(sunGlow+disc*horizon*12.);
        float lunarDisc=1.-smoothstep(moonRadius-aa,moonRadius+aa,dm);
        vec3 p=(d-moonDir)/moonRadius;
        vec3 normal=p-moonDir*sqrt(max(0.,1.-dot(p,p)));
        float lit=smoothstep(-.08,.08,dot(normal,sunDir));
        float phase=.5*(1.-dot(moonDir,sunDir));
        float halo=.085*night*phase*exp(-dm*19.)*smoothstep(-.01,.08,moonDir.y);
        c+=vec3(.79,.87,1.)*direct*(halo+horizon*lunarDisc*lit*(.41+1.3*night));
        vec2 q=d.xz/(h+.09)*1.65+cloudOffset;
        float n=.58*noise2(q)+.28*noise2(q*2.7)+.14*noise2(q*6.5);
        float cover=cloudAmount*smoothstep(.54,.71,n+cloudiness*.26)*smoothstep(.01,.19,h);
        vec3 cloud=mix(lowColor*.75,vec3(1.24,1.18,1.1)*(1.-night*.98),smoothstep(.5,.77,n));
        // A continuous cloud base replaces isolated sunlit clouds.
        // Fade to the exact fog colour at the horizon.
        float layer=smoothstep(.6,1.,cloudiness);
        vec3 ceiling=c*(1.+(.5-n)*.82*smoothstep(0.,.16,h));
        c=mix(mix(c,cloud,cover*.86),ceiling,layer);
        gl_FragColor=vec4(c,1.);
      }
    `
  });
  skyMesh=new T.Mesh(geo,mat);
  skyMesh.renderOrder=-1;
  game.stageGroup.add(skyMesh);
}
// 8 位目标最高亮度为 1，永远达不到 1.05 的泛光门槛。跳过三个全屏通道，空采样器返回黑色。
// Limit outlier highlights before the quarter-resolution blur spreads a
// single hot terrain pixel over the whole kernel. Keep the scene in HDR.
function makePost(){const hdr=game.renderer.extensions.has('EXT_color_buffer_float'),bloom=hdr&&!nzPhone,type=hdr?T.HalfFloatType:T.UnsignedByteType,sceneTarget=new T.WebGLRenderTarget(1,1,{type,depthBuffer:true}),bright=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false}),blur=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});const quadScene=new T.Scene(),quadCamera=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2));quadScene.add(quad);const vertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';const brightMat=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{tInput:{value:sceneTarget.texture}},vertexShader:vertex,fragmentShader:'varying vec2 vUv;uniform sampler2D tInput;void main(){vec3 c=texture2D(tInput,vUv).rgb;float l=max(c.r,max(c.g,c.b));float w=smoothstep(1.05,1.8,l);gl_FragColor=vec4(c*(w*min(1.,8./max(l,.001))),1.);}'});const blurMat=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{tInput:{value:null},dir:{value:new T.Vector2()}},vertexShader:vertex,fragmentShader:'varying vec2 vUv;uniform sampler2D tInput;uniform vec2 dir;void main(){vec3 c=texture2D(tInput,vUv).rgb*.227027;c+=texture2D(tInput,vUv+dir*1.384615).rgb*.316216;c+=texture2D(tInput,vUv-dir*1.384615).rgb*.316216;c+=texture2D(tInput,vUv+dir*3.230769).rgb*.070270;c+=texture2D(tInput,vUv-dir*3.230769).rgb*.070270;gl_FragColor=vec4(c,1.);}'});const composite=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{tScene:{value:sceneTarget.texture},tBloom:{value:bloom?bright.texture:null}},vertexShader:vertex,fragmentShader:`varying vec2 vUv;uniform sampler2D tScene,tBloom;void main(){vec3 c=texture2D(tScene,vUv).rgb+texture2D(tBloom,vUv).rgb*.22;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.09);c*=1.-smoothstep(.35,.82,distance(vUv,vec2(.5)))*.23;gl_FragColor=vec4(c,1.);#include <tonemapping_fragment>
#include <colorspace_fragment>
}`.replace(';#include',';\n#include')});const draw=(mat,target)=>{quad.material=mat;game.renderer.setRenderTarget(target);game.renderer.render(quadScene,quadCamera)};return{sceneTarget,resize(){const s=game.renderer.getDrawingBufferSize(new T.Vector2());sceneTarget.setSize(s.x,s.y);const w=Math.max(1,Math.floor(s.x/4)),h=Math.max(1,Math.floor(s.y/4));bright.setSize(w,h);blur.setSize(w,h)},render(mark){const run=mark||((n,f)=>f());run('r.scene',()=>{game.renderer.setRenderTarget(sceneTarget);game.renderer.render(game.scene,game.camera)});if(bloom)run('r.bloom',()=>{draw(brightMat,bright);blurMat.uniforms.tInput.value=bright.texture;blurMat.uniforms.dir.value.set(1/bright.width,0);draw(blurMat,blur);blurMat.uniforms.tInput.value=blur.texture;blurMat.uniforms.dir.value.set(0,1/bright.height);draw(blurMat,bright)});run('r.comp',()=>draw(composite,null))}}}
// 固定 8 个路面光源槽位，按车辆附近已加载的灯杆更新。省去逐灯渲染及阴影贴图。
function updateStreetLights(dt){
  const L=cityLight;
  if(!game.track.cityMap||!stream||!game.car||L.night.value<.001)return;
  if((L.refresh-=dt)>0)return;
  L.refresh=.16;
  const focus=carFocus(),{x,z}=focus.position,fx=Math.sin(focus.yaw),fz=Math.cos(focus.yaw),cand=[];
  for(const t of stream.tiles.values())for(const lamp of t.lamps||[]){
    const dx=lamp.x-x,dz=lamp.z-z,r=dx*dx+dz*dz;
    if(r<140*140)cand.push({lamp,rank:r-46*(fx*dx+fz*dz)});
  }
  cand.sort((a,b)=>a.rank-b.rank);
  for(let i=0;i<L.pools.value.length;i++){
    const p=L.pools.value[i];
    if(cand[i])p.copy(cand[i].lamp);
    else p.set(0,-1e5,0);
  }
}
