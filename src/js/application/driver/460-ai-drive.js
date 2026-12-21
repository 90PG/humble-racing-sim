// ---------- 自动驾驶执行器 ----------
// 漫游跟线执行器 roamDrive 在 ai-drive.mjs（经 RallyRuntime 暴露）；电路执行的 demoDrive/
// demoPlanWarm 留在本壳——它们依赖驾驶计划管线（demoLine/planDrive/buildDrivePlan）与
// 455 的 lineGuideTint 页面钩子，两者都经 030 解构或更早块的全局。
const {roamDrive}=RallyRuntime.createRoamDrive({game,
  get nav(){return typeof nav==='undefined'?undefined:nav}, // 电路赛台架不装 060：未求值就不解引用
  settings,SURFACE_PARAMS,window,steeringRange});
function demoDrive(dt){
  // 漫游走导航跟线控制器（roamDrive）：电路的赛车线/标定计划在漫游里不存在，两颗大脑共用同一台执行器
  if(game.track&&game.track.roam){roamDrive(dt);return}
  // 脱困自愈（兜底，不该被触发）：陷进泥泞/卡上障碍物导致长时间挪不动时，退回起跑助跑点重新加速冲过（罚时 +3 秒），
  // 同一位置反复脱困则逐级加大助跑距离，用动量碾过深泥滩——后驱车在坡上泥地里会被载荷转移夺走驱动力。
  const sk=demo.stuck||(demo.stuck={t:0,s:0,x:0,z:0,i:-9999,n:0,cool:0,tip:0});
  if(sk.cool>0)sk.cool-=dt;
  const skdx=game.car.position.x-sk.x,skdz=game.car.position.z-sk.z;
  // 翻覆自愈（6-DOF 新增，独立计时器）：腾空落地失败倒坐/侧翻时（俯仰/侧倾超 55°）累计 1.5 秒走复位流程。
  // 不用位置增量门控——翻覆的车往往还在滑，位置一变 sk.t 就清零会导致永远触发不了；平面物理时代不存在这个状态
  const tipped=vehicleTipped(game.car.rb);
  sk.tip=tipped?sk.tip+dt:0;
  if(game.race.state==='racing'&&sk.tip>1.5&&sk.cool<=0){
    const i=game.car.trackIndex;
    sk.i=i;sk.t=0;sk.tip=0;sk.cool=1.5;sk.x=game.car.position.x;sk.z=game.car.position.z;
    game.car.reset(Math.max(0,i-160));
    game.race.lapInvalid=true;game.race.resets++;game.race.penalty+=3;game.race.cpGuard=45;
    game.race.message(t('driveMode.rolledOver'),1.8);game.audio.beep(320,.12);
  }
  if(skdx*skdx+skdz*skdz>.09){sk.t=0;sk.x=game.car.position.x;sk.z=game.car.position.z}
  else if(game.race.state==='racing'&&Math.abs(game.car.speed)<2)sk.t+=dt;
  // 低速爬行也算受阻（独立计时）：陷在草坡/深泥上贴着油门每小时挪一米，位置增量一直把 sk.t 清零，
  // 滑出后要干磨 20 多秒才触发脱困（实测 SS02 草坡 25 s）。8 秒速度上不了 3 m/s 就按受阻处理——
  // 计划要车速而车给不出来，正是"助跑用动量碾过去"该接管的场景
  if(game.race.state==='racing'&&Math.abs(game.car.speed)<3)sk.s+=dt;else sk.s=0;
  if((sk.t>3||sk.s>8)&&sk.cool<=0&&game.race.state==='racing'){
    const i=game.car.trackIndex;
    sk.n=Math.abs(i-sk.i)<40?sk.n+1:1;sk.i=i;sk.t=0;sk.s=0;sk.cool=1.5;
    let tgt=0,pen=3;
    if(sk.n===1)tgt=Math.max(0,i-240);
    else{
      // 助跑也无法通过（低附着坡道+弯道的物理死结）：整段跳过受阻路面，并把检查点游标同步到绕行落点之后
      const n=game.track.count,bad=game.track.surface(i,0);
      let f=(i+1)%n,adv=0;
      while(adv<520){f=(f+1)%n;adv++;if(game.track.surface(f,0)!==bad)break}
      tgt=game.track.loop?(f+15)%n:Math.min(n-2,f+15);pen=6;
      game.race.nextCp=1;
      for(let c=1;c<game.track.checkpoints.length-1;c++)if(game.track.checkpoints[c].index<=tgt)game.race.nextCp=c+1;
      game.race.splits=[];
      if(!game.track.loop)game.race.lapStart=game.race.time;
    }
    game.car.reset(tgt);
    game.race.lapInvalid=true;game.race.resets++;game.race.penalty+=pen;game.race.cpGuard=45;
    game.race.message(sk.n===1?t('driveMode.stuckBack'):t('driveMode.stuckDetour'),1.8);game.audio.beep(320,.12);
  }
  const sp=game.car.spec;
  demoLine();
  // 只有一条路径：赛车线是地图的，驾驶计划是“这辆车在这条线上怎么开”——开赛前按本车参数算好，行驶中只管贴着线、照着剖面开。
  // 路线是点对点还是环线、弯多弯急、什么路面，全都体现在赛车线与计划里，不在这里分支
  if(demo.plan?.key!==planKey(sp.id)){demo.plan=buildDrivePlan(sp);planLapState(demo.plan);lineGuideTint()}
  planDrive(dt);
}

// 自动驾驶：发车倒计时开始时就把本车的驾驶计划算好（冷启动含各路面的能力标定），
// 发车第一帧直接照计划开；行驶中换车 / 切到自动驾驶时也先算好再接管（没有计划时 demoDrive 里仍会按需现算，不会开不了车）
function demoPlanWarm(sp){
  // 手动驾驶也要热身：地面行车线的刹车段配色按本车计划算（455 lineGuideRed）。planLapState 只是按车的位置
  // 设飞驰圈标志（跟踪控制器才读它），手动模式下无害
  if(!game.track||!demo.line||demo.line.n!==game.track.count)return;
  demo.plan=buildDrivePlan(sp||game.car.spec);planLapState(demo.plan);lineGuideTint();
}

