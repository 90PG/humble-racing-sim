'use strict';
function cabbinFix(mesh){mesh.position.y=1.02;mesh.castShadow=true;mesh.receiveShadow=true}
const demo=game.demo;
let roamAuto=false; // 进自由漫游时暂存的自动驾驶意愿：离开漫游（回拉力赛段）时恢复
function applyDriveMode(){
  document.body.classList.toggle('demo',demo.on);
  const driving=!demo.on&&isTouch&&game.race?.state!=='paused'&&!$('menu').classList.contains('open');
  $('touch')?.classList.toggle('on',driving);
}
function setDriveMode(manual,toast=true){
  // 漫游自动驾驶（2026-12-13）：导航跟线控制器（460 roamDrive）接管，电路的赛车线/计划体系不参与。
  // 没设目的地也允许开启——车原地等，设好导航（Tab 大地图 / 面板选点）即自动出发
  if(game.track&&game.track.roam&&!manual&&toast&&game.race&&!nav.active)
    game.race.message(t('driveMode.roamStandby'),2.5);
  settings.drive=manual?'manual':'auto';
  demo.on=!manual;
  demo.nextT=0;
  if(!(game.track&&game.track.roam))demoPlanWarm(); // 切换后按当前驾驶模式的抓地重算计划与制动提示（漫游没有计划体系，跳过）
  if(game.car){
    game.car.reverseHold=0;game.car.roamTurning=false;game.car.roamAutoReverse=false;
    if(manual&&game.track?.nation==='nz')nav.pilot=null;
  }
  applyDriveMode();
  refreshGhost(); // 用户驾驶时载入幽灵车回放最快圈轨迹；自动驾驶不显示幽灵车
  saveSettings();
  if(typeof syncSettings==='function')syncSettings();
  if(toast&&game.race){game.race.message(manual?t('driveMode.manualToast'):t('driveMode.autoToast'),1.8);game.audio.beep(manual?660:420,.12)}
}
function nextStage(autoTour=false){let i=game.stageIndex;do{i=(i+1)%STAGES.length}while((!stageAvailable(STAGES[i])||autoTour&&STAGES[i].cityMap||typeof siteStageOk==='function'&&!siteStageOk(STAGES[i]))&&i!==game.stageIndex);
if(i!==game.stageIndex||typeof siteStageOk!=='function'||siteStageOk(STAGES[i]))switchRaceStage(i)}
// 幽灵车 = 本赛段·本车·本种子的最快圈轨迹（pbKey traj 按车型分键，PB 完赛时自动更新）：
//   手动驾驶时回放，跑在您前面的是历史最快那一趟；自动驾驶不显示。开机直接进手动模式也要有（此前只有按 T
//   切换的这一刻才创建幽灵，开机即手动的玩家永远见不到自己的最快圈）——boot 装完车后也调一次。
//   外观也按车型切（setType 只翻各预建模型的可见性，半透明材质在创建时已对全部车型生效）：
//   轨迹换到哪台车，幽灵就换上哪台车的壳——车库/V 键中途换车后不再残留旧车壳放新车圈
function refreshGhost(){
  if(demo.on){game.ghostTraj=null;if(game.ghost)game.ghost.root.visible=false;return}
  game.ghostTraj=bestTraj();
  if(game.ghost&&game.ghostTraj)game.ghost.root.visible=false;
  if(game.ghost&&!game.ghostTraj){disposeCar(game.ghost);game.ghost=null}
  if(!game.ghost&&game.ghostTraj){game.ghost=makeCar();game.ghost.root.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;if(o.material){o.material.transparent=true;o.material.opacity=Math.min(o.material.opacity===undefined?1:o.material.opacity,.3);o.material.depthWrite=false}}});game.ghost.root.visible=false}
  if(game.ghost)game.ghost.setType(settings.car);
}
// 自动驾驶与玩家共用同一份物理：没有 AI 专属抓地加成。AI 的圈速来自赛车线、计划与跟踪，
// 不是靠把 μ 抬高——旧实现的 1.25× 会让同一台车在自动驾驶下多出 25% 抓地（GT 筑波飞驰圈
// 55.5 s vs 手动 63.8 s），同车不同物理，车库里看到的抓地上限也对不上。
// 车库的轮胎配方与胎宽（485 的 tyreGripFac / tyreWidthFac）也在这里注入：计划（440/445/450）、行车线（455）、
// 规格面板（540）走 tireGrip（宽度取前后轴几何平均）；轮端（490）走 tireGripBase×本轴实际宽度因子。
// 配方按路面取覆盖值。默认"标准配方+原型宽度"= 因子全 1
// 不含胎宽的抓地基线：轮端（490 vehicleWheels）用它乘本轴自己的宽度因子，车身级用量（计划/面板/ESC）
// 用 tireGrip 再乘前后几何平均。若轮端也走 tireGrip，平均宽度会被算两次——实测只加宽前轴 +30 mm 时
// 后轮抓地也跟着 +1.2%，加宽轴的收益则是单轴因子的 1.5 次方。
// 抓地 = 路面 μ × 轮胎配方因子（TYRE_COMPOUNDS，通用物理）× 质量比：配方因子是"轮胎特性"参数
//（车规格只引用 tire 序号），不存在每车一张的抓地表；质量比是同一条经验式（重车接地压强分布，全车统一）
