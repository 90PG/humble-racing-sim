// 地图入口按包是否注册显示，某次下载失败可以从同一个入口重试。
const stageAvailable=st=>!!st&&(!st.cityMap||typeof DecompressionStream==='function'&&!!cityStageApi(st));
const nzMapEntry=st=>st.id==='wellington'||st.nation==='nz'&&!st.circuitTrack;
function prepareStageMap(st,onProgress){
  if(st.nation)return nationEnsureStage(st,onProgress);
  onProgress?.(t('hud.stage.loading',{name:st.id?tOr('stage.'+st.id+'.name',st.name):st.name}));
  return cityStageApi(st).prepare();
}

let switchingRaceStage=false;
async function switchRaceStage(index){
  if(switchingRaceStage)return;
  if(typeof net!=='undefined'&&net.roomV2){game.race.message(t('toast.netHostTrack'),1.6);return}
  const target=STAGES[index],from=game.stageDef,{state,round}=game.race;
  const current=()=>game.stageDef===from&&game.race.state===state&&game.race.round===round;
  if(!stageAvailable(target))return;
  switchingRaceStage=true;
  try{
    if(target.cityMap)await prepareStageMap(target);
    if(!current())return;
    loadStage(index);
    game.race.start();
  }catch(error){
    if(!current())return;
    console.warn('地图加载失败',error);
    game.race.message(t('hud.stage.loadFail',{name:target.name}),3);
  }finally{switchingRaceStage=false}
}
// 湖泊随机落位：主题自带的固定湖址会压在随机赛道上，改为在远离赛道且地势平缓处重新放置（由种子驱动，可复现）
function placeLake(st){
  activeLake=null;
  if(st.fixedLake){
    const lake=st.fixedLake;
    activeLake={...lake,y:baseHeight(lake.x,lake.z)-.35};
    return;
  }
  const L0=st.lake;
  if(!L0||st.circuit)return;
  const W=game.track.width*.5+11,pts=[];
  for(let a=0;a<16;a++){const t=a/16*Math.PI*2;pts.push([Math.cos(t)*L0.rx,Math.sin(t)*L0.rz])}
  pts.push([0,0]);
  const cands=[];
  for(let cx=-192;cx<=192;cx+=12)for(let cz=-192;cz<=192;cz+=12){
    if(Math.abs(cx)+L0.rx>224||Math.abs(cz)+L0.rz>224||Math.hypot(cx,cz)>160)continue;
    let ok=true,hMin=1e9,hMax=-1e9;
    for(const[ex,ez]of pts){
      const x=cx+ex,z=cz+ez,d=nearestRaw(x,z,4).distance;
      if(d<W){ok=false;break}
      const h=baseHeight(x,z);if(h<hMin)hMin=h;if(h>hMax)hMax=h;
    }
    if(ok)cands.push({x:cx,z:cz,slope:hMax-hMin});
  }
  if(!cands.length)return;
  // 优先地势平缓的候选（水面与岸线自然衔接），再在其中随机抽取
  cands.sort((a,b)=>a.slope-b.slope);
  const top=cands.slice(0,Math.max(3,Math.round(cands.length*.25))),c=top[Math.floor(rnd()*top.length)];
  activeLake={...L0,x:c.x,z:c.z,y:baseHeight(c.x,c.z)-.35};
}
function disposeSceneGroup(root){
  const resources=new Set();
  root.traverse(o=>{
    if(o.isInstancedMesh)resources.add(o);
    if(o.geometry&&!o.geometry.userData?.shared)resources.add(o.geometry);
    if(!o.material)return;
    for(const material of Array.isArray(o.material)?o.material:[o.material]){
      if(!material||material.userData?.shared||resources.has(material))continue;
      for(const texture of [material.map,material.emissiveMap]){
        if(texture&&!texture.userData?.shared)resources.add(texture);
      }
      resources.add(material);
    }
  });
  game.scene.remove(root);
  for(const resource of resources)resource.dispose();
}
function disposeCar(c){
  // Stock geometry may be detached while a replacement part is fitted.
  for(const model of Object.values(c.models||{})){
    model.factorySkin?.dispose();
    if(model.factoryWing&&!model.factoryWing.parent)model.factoryWing.traverse(o=>o.geometry?.dispose());
    for(const w of [model.wheels[0],model.wheels.at(-1)]){
      if(w.rubber.geometry!==w.stock.tyre){
        w.stock.tyre.dispose();w.stock.rim.dispose();w.stock.brake.dispose();
        w.stock.rotor?.dispose();
      }
    }
  }
  disposeSceneGroup(c.root);
}
let _initSeedUsed=false;
function loadStage(i,customSeed=null,entry=null){game.replay?.reset();game.stageIndex=clamp(i,0,STAGES.length-1);const st=entry||STAGES[game.stageIndex];game.stageDef=st;
if(st.roam||st.real)stageSeed=st.fixSeed; // 固定地图/真实赛道：种子恒定（天气、散布、圈速纪录都可复现）
else if(customSeed!=null)stageSeed=customSeed>>>0;
else if(!_initSeedUsed&&params.has('seed')){const value=params.get('seed');stageSeed=/^\d{1,10}$/.test(value)?Math.min(4294967295,+value):1337;_initSeedUsed=true}
else stageSeed=((Date.now()^Math.floor(Math.random()*1e9))>>>0)%9000+1000;
seed=stageSeed*131+game.stageIndex*977;
if(!st.real)pruneStageStorage();
let trng=mulberry32(stageSeed*7919+game.stageIndex*104729);
terrainOff=st.roam||st.real?{x:0,z:0}:{x:(trng()-.5)*420,z:(trng()-.5)*420};
if(st.terrainSize)TERRAIN_SIZE=st.terrainSize; // 真实赛道的大地形（接地网格与 buildTerrain 同口径）
TERRAIN_DIVISIONS=st.terrainDivisions||180; // 长坡纵断面更密的接地网格，减少网格三角对赛道边缘的高度误差
// 路线生成极少概率整轮 96 次尝试都放不下（长赛段 + 高技术度 + 拥挤走廊）：换相邻种子重生成最多 3 次，
// 失败率从 ~10% 压到 ~0.1%，只有仍然失败才落到阶梯路兜底
let genPts=st.roam?{long:true}:generateStagePoints(st,trng);
for(let rt=0;genPts.fallback&&rt<3;rt++){trng=mulberry32(stageSeed*7919+game.stageIndex*104729+7919*(rt+1));genPts=generateStagePoints(st,trng)}
streamDispose();
if(game.rivals)rivalsDispose(); // 比赛对手车队属于上一条赛道（480 race.start 竞速分支会重建）
if(game.traffic)clearTraffic();
if(game.stageGroup)disposeSceneGroup(game.stageGroup);
obstacles.length=0;placedZones.length=0;propsAnim=null;game.stageGroup=new T.Group();game.scene.add(game.stageGroup);
ROAM=st.cityMap?cityStageApi(st).world:null;
ROAM_ROADS=null; // 城市地图在 makeCityTrack 里换成真实路网
land=null; // 长地图地貌只属于长赛段：不清掉会叠到环线上（环线地形随之前加载过哪个赛段而变，同种子的成绩/幽灵不可比）
makeTrack(st,genPts,trng);
navResetTrack(); // 导航路线/图属于上一条 track：换赛段一律作废（060）
if(game.track.roam){
  // 自由漫游：路网已在 makeTrack 里组装（makeCityTrack）。没有检查点 / 赛车线 / 成绩——直接进世界
  activeSurfaces=[];
  stream=makeStream();
  game.camera.far=st.cityMap?7200:2600;game.camera.updateProjectionMatrix();
  buildStreamBackdrop();addSky();propsAnim={stands:[],clouds:[]};
  lineGuideInit();if(st.cityMap)cityStageApi(st).buildLandmarks();streamInit();
  if(demo.on){demo.on=false;roamAuto=true;applyDriveMode();if(game.car)syncSettings()} // 漫游没有赛车线与成绩，自动驾驶不可用：进图强制手动
}else if(st.streamCircuit){
  activeSurfaces=[];
  stream=makeStream();
  game.camera.far=2600;game.camera.updateProjectionMatrix();
  game.sun.shadow.camera.far=900;game.sun.shadow.camera.updateProjectionMatrix();
  buildStreamBackdrop();addSky();propsAnim={stands:[],clouds:[]};
  lineGuideInit();demoLine();streamInit();
  if(st.venue)buildCircuitVenue(st.venue);
  if(roamAuto){roamAuto=false;setDriveMode(settings.drive==='manual',false)}
}else if(game.track.long){
  // 长地图：多段过渡路面（按里程铺开，段间至少隔 300 m；泥泞 / 薄冰这类低附着段只放在所有车都爬得上的纵坡上）
  activeSurfaces=placeLongSurfaces(st,trng);
  stream=makeStream();placeLakes(st,trng);
  game.camera.far=2600;game.camera.updateProjectionMatrix();game.sun.shadow.camera.far=1100;game.sun.shadow.camera.updateProjectionMatrix(); // 影子跟着视距拉远（旧 330 外的楼会被深度测试误判进阴影 → 远景黑块）
  buildStreamBackdrop();addSky();propsAnim={stands:[],clouds:[]};
  lineGuideInit();demoLine();streamInit(); // 赛车线：地图生成的一部分，进场时整条算好
  if(roamAuto){roamAuto=false;setDriveMode(settings.drive==='manual',false)} // 离开漫游：按保存的驾驶模式恢复（manual=用户驾驶）
}else{
  // 环线：过渡路面 → 赛车线（与点对点同一条路径：地图生成时就有）→ 整张地图的其余部分
  activeSurfaces=st.real?[]:(st.surfaces||[]).map(s=>{const len=clamp((s[2]-s[1])*(.75+trng()*.5),.08,.24);const stF=clamp(.12+trng()*(.76-len),.1,.85-len);return[s[0],stF,stF+len]}); // 真实赛道：全场同一种柏油，不随机放低附着段
  lineGuideInit();demoLine();
  game.camera.far=st.terrainSize?st.terrainSize*1.25:800;game.camera.updateProjectionMatrix();game.sun.shadow.camera.far=st.terrainSize?900:330;game.sun.shadow.camera.updateProjectionMatrix();
  indexObstacles();buildLineGuide();addSky();
}
game.sun.position.set(...st.sun.pos);game.sun.color.set(st.sun.color);game.sun.intensity=st.sun.intensity;game.renderer.shadowMap.needsUpdate=true;
game.scene.fog.color.set(st.fog[0]);game.scene.fog.density=st.fog[1];
game.particles?.clear();
weatherStageReset(); // 按种子重置天气并在首帧前烘焙对应天空的反射（476）
// 幽灵车：回放当前这条赛道（同种子、同车型）的最佳轨迹；演示模式不显示
if(game.ghost)disposeCar(game.ghost);
game.ghost=null;
refreshGhost();
settings.stage=game.stageIndex;saveSettings();updateStageUI();syncSeedUI();
drawMap=buildMap();drawOverview=buildOverview();
if(game.car){
  game.car.reset(game.track.startIndex??9,game.track.startPose);
  game.car.topSpeed=game.car.rpm=game.car.slip=0;
  game.race?.resetTiming(game.track.loop);
}
}
// 赛场内切换赛段的分组列表
function stageListHTML(){const st=game.stageDef,KIND=s=>s.roam?'roam':s.real?'real':'rally',GLABEL={rally:t('hud.stage.group.rally'),real:t('hud.stage.group.real'),roam:t('hud.stage.group.roam')};let last=null,out='';
STAGES.forEach((s,i)=>{if(!stageAvailable(s)||typeof siteStageOk==='function'&&!siteStageOk(s))return;const k=KIND(s);if(k!==last){last=k;out+='<div class="stage-group">'+(window.WELLINGTON_HD?t('hud.stage.group.nz'):GLABEL[k])+'</div>'}
const bt=!s.roam&&s.id===st.id?bestTime(s.id,settings.car):null;
out+='<button class="stage-btn'+(i===game.stageIndex?' on':'')+'" data-stage="'+i+'" aria-pressed="'+(i===game.stageIndex)+'"><b>'+s.tag+(s.roam?' · '+t('hud.stage.fixedMap'):s.real?(bt?' · '+t('hud.stage.best',{t:fmt(bt)}):' · '+t('hud.stage.fixedLayout')):bt?' · '+fmt(bt):(s.id===st.id?' · #'+stageSeed:' · '+t('hud.stage.random')))+'</b><span>'+s.name+'</span><em>'+s.sub+'</em></button>'});
return out}
function updateStageUI(){const st=game.stageDef,pick=$('stage-pick');
$('progress').classList.toggle('hidden',!!(game.track.loop||st.roam));
if($('road-hud'))$('road-hud').classList.toggle('hidden',!st.roam);
const toolbar=$('toolbar');
toolbar.querySelector('[data-flyout-toggle="seed"]').classList.toggle('hidden',!!(st.real||st.roam));
toolbar.querySelector('[data-flyout-toggle="nav"]').classList.toggle('hidden',!st.roam);
const restart=toolbar.querySelector('[data-action="regen-stage"]');
restart.firstElementChild.textContent=st.real||st.roam?t('hud.stage.restartHome'):t('tb.regen');
restart.title=st.real||st.roam?t('hud.stage.homeTitle'):t('hud.stage.regenTitle');
for(const el of [$('timing-panel'),$('cps'),$('progress-bar').parentElement])el.classList.toggle('hidden',!!st.roam);if(pick)pick.innerHTML=stageListHTML();
$('stage-label').textContent=st.roam?t('hud.stage.roamFree'):st.real?st.tag+' · '+t('hud.stage.fixedLayout'):st.tag+(stageSeed?' · #'+stageSeed:'');$('stage-scene').textContent=st.id?tOr('stage.'+st.id+'.scene',st.scene):st.scene;if($('stage-sub'))$('stage-sub').textContent=st.id?tOr('stage.'+st.id+'.sub',st.sub):st.sub;if($('stage-premise'))$('stage-premise').textContent=st.id?tOr('stage.'+st.id+'.premise',st.premise):st.premise;const pl=$('progress-label');if(pl)pl.textContent=st.roam?t('hud.progress.trip'):st.real?t('hud.progress.laps'):t('hud.progress.stage')}
