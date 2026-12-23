let hudRpmSpec=null;
function updateHudRpmScale(spec){
  if(hudRpmSpec===spec)return;
  hudRpmSpec=spec;
  const scale=$('rpm-scale'),step=spec.bicycle?30:spec.electric?4000:2000;
  scale.replaceChildren();
  for(let rpm=0;rpm<spec.maxRpm-step*.18;rpm+=step){
    const label=document.createElement('span');
    label.textContent=String(spec.bicycle?rpm:rpm/1000);
    label.style.left=(100*rpm/spec.maxRpm)+'%';
    label.classList.toggle('rz',rpm>=spec.redline);
    scale.append(label);
  }
  scale.parentElement.style.setProperty('--redzone',(spec.electric?0:100*(1-spec.redline/spec.maxRpm))+'%');
}
function updateHudInstruments(sp){
  const car=game.car,gear=car.gear===-1?'R':car.gear===0?'N':sp.electric||sp.cvt?'D':String(car.gear);
  const speed=Math.round(Math.abs(car.speed)*3.6),rpm=Math.round(car.rpmVal||0);
  const hot=!sp.electric&&rpm>sp.redline*.88;
  if(!game.instruments?.update(settings.dashboard,car,speed,rpm,gear,hot)){
    hudTxt($('speed'),String(speed).padStart(3,'0'));
    const g=$('gear');
    hudTxt(g,gear);
    hudCls(g,'hot',hot);
    updateHudRpmScale(sp);
    hudTxt($('rpm-num'),sp.bicycle?String(rpm):String(rpm).padStart(4,'0'));
    hudTr($('rpm'),'scaleX('+clamp(car.rpm,0,1).toFixed(3)+')');
  }
  // Shared shift cue stays on the same thresholds in both displays.
  const leds=$('shift-leds');
  if(!leds)return;
  const shiftUp=sp.shiftUpByGear?.[car.gear-1]??sp.shiftUp;
  const flash=!sp.electric&&!sp.cvt&&rpm>shiftUp*.98&&Math.floor(performance.now()/70)%2===0;
  const lo=sp.electric?0:sp.redline*.52,hi=sp.electric?sp.maxRpm:sp.cvt?sp.redline:shiftUp;
  const lit=Math.round(clamp((rpm-lo)/(hi-lo),0,1)*12),key=lit+(flash?13:0);
  if(leds._k===key)return;
  leds._k=key;
  hudCls(leds,'flash',flash);
  const ch=leds.children;
  for(let i=0;i<ch.length;i++)ch[i].className=i<lit?(i<4?'g':i<8?'y':'r'):'';
}
let hudDistrict=null;
function updateHudDistrict(now){
  if(!game.track?.cityMap&&!hudDistrict)return;
  const el=$('stage-district');
  if(!game.track?.cityMap){
    el.classList.add('hidden');
    el.classList.remove('arrived');
    el.textContent='';
    hudDistrict=null;
    return;
  }
  if(hudDistrict?.track!==game.track){
    hudDistrict={track:game.track,name:'',candidate:'',since:0,checkAt:0,showUntil:0,x:game.car.position.x,z:game.car.position.z};
  }
  const state=hudDistrict;
  if(now>=state.checkAt){
    const {x,z}=game.car.position,name=cityDistrictAt(x,z);
    const relocated=Math.hypot(x-state.x,z-state.z)>300;
    if(game.track.nation==='nz'&&game.stageDef?.nat&&!game.stageDef.circuitTrack){
      const world=NATIONS.nz;
      if(!state.regionPoint||Math.hypot(x-state.regionPoint.x,z-state.regionPoint.z)>20){
        state.regionPoint={x,z};
        state.region=world.cfg.index.find(region=>world.previewDistance(region,x,z)===0);
      }
      const scene=$('stage-scene');
      const title=state.region&&state.region.id!==game.stageDef.nat.id?
        trName(state.region.name)+t('nat.sceneSuffix'):tOr('stage.'+game.stageDef.id+'.scene',game.stageDef.scene);
      if(scene.textContent!==title)scene.textContent=title;
    }
    state.x=x;state.z=z;state.checkAt=now+150;
    if(name&&name!==state.name){
      if(name!==state.candidate){state.candidate=name;state.since=now}
      if(!state.name||relocated||now-state.since>=400){
        state.showUntil=state.name&&!relocated&&game.race.state==='racing'?now+2000:0;
        state.name=name;
        state.candidate='';
      }
    }else state.candidate='';
  }
  const arrived=now<state.showUntil;
  const text=state.name?(arrived?t('hud.district.enter',{name:trName(state.name)}):trName(state.name)):(cityApi?cityApi.label:'');
  if(el.textContent===text)return;
  el.textContent=text;
  el.classList.remove('hidden');
  el.classList.toggle('arrived',arrived);
}
// 地理读数（渲染 debug）：车位反算经纬度 + 世界坐标。投影与 511 卫星底图同一组闭式正逆算、同一世界帧
// （x=E−E0、z=N0−N）：城市/全国世界按 cityApi→SAT_GEO 反算（aeqd 全国中心即原点 E0/N0=0，UTM 城市取
// 中心正算偏移），环道/拉力段无地理参考只报世界坐标。10Hz 刷新（内容变化才写 DOM），经纬度可选中复制。
// —— HUD 门控写（2026-12-13 夜跑性能实测）：值变才碰 DOM。此前 updateHUD 每帧无条件重写
// ~20 个 textContent + 16 个 className + 导航行 innerHTML 整行重建 + 轮胎 title 长字符串每帧
// 重造——DOM 节点是堆对象，与画布每帧小垃圾叠加跨过主 GC 触发线：大阪实车 20fps 时每 ~600ms
// 一次 650ms 全堆扫描，M5 Pro 被拖到 17-22fps（静止无 HUD 变化时同一页面 120fps 零停顿）
function hudTxt(el,v){const c=el._h||(el._h={});if(c.t!==v){c.t=v;el.textContent=v}}
function hudTr(el,v){const c=el._h||(el._h={});if(c.tr!==v){c.tr=v;el.style.transform=v}}
function hudCls(el,cls,on){const c=el._h||(el._h={});const k='c'+cls;if(c[k]!==on){c[k]=on;el.classList.toggle(cls,on)}}
let hudGeo=null,hudGeoT=0;
function updateHudGeo(now){
  const el=$('stage-geo');if(!el||!game.track||!game.car)return;
  const id=game.track.cityMap&&cityApi?cityApi.id:null;
  if(!hudGeo||hudGeo.for!==id){hudGeo={for:id,geo:null,E0:0,N0:0};const g=id?SAT_GEO[id]:null;
    if(g&&(g.aeqd||g.zone)){hudGeo.geo=g;if(!g.aeqd){const[E0,N0]=satUtmFwd(g.zone,g.lon,g.lat);hudGeo.E0=E0;hudGeo.N0=N0}}}
  if(now<hudGeoT)return;hudGeoT=now+100;
  const shortcut=$('stage-coord');
  if(shortcut)hudCls(shortcut,'hidden',!game.track.roam||game.race.state!=='racing'||demo.on);
  const p=game.car.position;let text='';
  if(hudGeo.geo){const g=hudGeo.geo,E=hudGeo.E0+p.x,N=hudGeo.N0-p.z;
    const[lon,lat]=g.aeqd?satAeqdInv(g.aeqd.lat0,g.aeqd.lon0,E,N):satUtmInv(g.zone,E,N,g.lat<0);
    text=lat.toFixed(6)+'°, '+lon.toFixed(6)+'° · '+t('hud.geo.alt',{y:p.y.toFixed(1)})+'\n'}
  text+='x '+Math.round(p.x)+' · z '+Math.round(p.z)+(hudGeo.geo?'':' · y '+p.y.toFixed(1)+'m');
  if(el.textContent!==text)el.textContent=text;
  el.classList.toggle('hidden',!text);
}

function bicycleMotionLabel(car){
  if(car.brakePedal>.12)return t('mtb.brake');
  if(car.watts>1)return t('mtb.pedal');
  return t(car.speed>.05?'mtb.coast':'mtb.rest');
}
let nextDrivingMap=0,nextOverview=0;
function updateHUD(){if(!game.race||!game.car)return;
  const folded=game.instruments?.hud?.folded,now=performance.now();
  syncPopupButton();
  syncRoofButton();
  updateHudDistrict(now);if(!folded)updateHudGeo(now);const sp=game.car.spec||CAR_SPECS.c6z06,carTag=tOr('car.'+sp.id+'.tag',sp.tag),isLoop=!!(game.track&&game.track.loop),roam=!!(game.track&&game.track.roam),outLap=!!(isLoop&&game.race.outLap);if(!roam){
  const curT=outLap?0:isLoop?Math.max(0,game.race.time-(game.race.lapStart||0)):(game.race.time+game.race.penalty),best=bestTime();
  hudTxt($('timing-label'),(isLoop?(outLap?t('hud.outlap'):t('hud.lap',{lap:game.race.lap||1})):t('hud.stageTime'))+' · '+carTag);
  // 暖胎圈（飞行圈发车的助跑段）还没冲线：计时停在 0，过线那刻才起表
  hudTxt($('time'),fmt(curT));
  hudTxt($('best'),isLoop?t('hud.bestLap',{t:best?fmt(best):'--:--.---'}):t('hud.best',{t:best?fmt(best):'--:--.---'}));
  const ll=$('last-lap'),showLL=isLoop&&game.race.lastLap!=null;
  hudCls(ll,'hidden',!showLL);
  if(showLL)hudTxt(ll,t('hud.lastLap',{t:fmt(game.race.lastLap)}));
}
updateHudInstruments(sp);
const sfInfo=SURFACE_PARAMS[game.car.surface];hudTxt($('surface-center'),sp.bicycle?bicycleMotionLabel(game.car):t('surf.'+game.car.surface));hudTxt($('drift'),sp.bicycle?Math.round(game.car.watts||0)+' W':game.input.state.handbrake?t('hud.drift.handbrake'):(game.car.wheelspin||0)>.5?t('hud.drift.slip'):game.car.slip>3?t('hud.drift.drift'):t('hud.drift.grip'));hudCls($('drift'),'hot',game.input.state.handbrake||(game.car.wheelspin||0)>.5||game.car.slip>3);hudTxt($('camera-mode'),[t('hud.cam.chase'),t(sp.bicycle?'mtb.handlebar':'hud.cam.hood')][cameraMode]||t('hud.cam.chase'));
// 漫游：隐藏右侧进度/里程面板，当前道路与导航改在画面中上居中 HUD 显示；拉力赛段照旧是进度百分比 + 下一检查点
{const rh=$('road-hud');
if(roam){
  if(rh){
    const path=game.track.park?.nearest(game.car.position.x,game.car.position.z,3,game.car.refY);
    const roadName=path&&Math.abs(path.y-game.car.refY)<2?
      (path.s.deck&&path.trail.bridges.some(b=>b.way===484163269)?'Wild at Heart · ':'')+path.name+
        (path.trail.part?' '+path.trail.part:'')+(path.trail.provisional?' *':''):
      nzWorksLabel()||trName(ROAM_ROADS[game.track.samples[game.car.trackIndex].road]?.label||'');
    const hasNav=!!(nav.active&&nav.route);
    hudCls(rh,'hidden',!roadName&&!hasNav);
    const rn=$('road-hud-name'),rnav=$('road-hud-nav');
    if(rn){hudCls(rn,'hidden',!roadName);if(roadName)hudTxt(rn,roadName)}
    if(rnav){
      hudCls(rnav,'hidden',!hasNav);
      if(hasNav){
        hudTxt($('road-hud-dest'),'→ '+trName(nav.hud.dest));
        hudTxt($('road-hud-eta'),nav.hud.eta);
        hudTxt($('road-hud-turn'),nav.hud.turn||'');
      }
    }
  }
}else{
  if(rh)hudCls(rh,'hidden',true);
  if(!isLoop){hudTxt($('progress-num'),Math.floor(game.race.progress*100)+'%');$('progress-bar').style.width=(game.race.progress*100)+'%';const cp=game.track.checkpoints[game.race.nextCp],dist=cp?Math.max(0,(game.track.samples[cp.index].length-game.track.samples[game.car.trackIndex].length)):0;hudTxt($('next-cp'),cp?t(game.race.nextCp===6?'hud.cp.finish':'hud.cp.next')+' · '+fmtDist(dist):t('hud.stageDone'))}
}}
hudCls($('wrong'),'on',!roam&&game.race.state==='racing'&&Math.abs(game.car.speed)>4&&new T.Vector3(Math.sin(game.car.yaw),0,Math.cos(game.car.yaw)).dot(game.track.samples[game.car.trackIndex].t)<-.35);
// 比赛名次条（465）：P/圈数/前车差距；计时/漫游/已完赛隐藏（loadStage/race.reset 会清车队，这里兜底藏）
{const rp=$('race-pos');if(rp){const info=game.rivals&&(game.race.state==='racing'||game.race.state==='countdown')?raceHudInfo():null;if(info){hudCls(rp,'hidden',false);hudTxt(rp,t('hud.racePos',{pos:info.pos,total:info.total,lap:info.lap,laps:info.laps})+(info.gap>0?t('hud.racePos.gap',{gap:info.gap.toFixed(1)}):''))}else hudCls(rp,'hidden',true)}}
if(!document.body.classList.contains('map-off')){
  const nzDrive=game.track?.nation==='nz'&&game.race.state==='racing';
  if(drawMap&&(!nzDrive||now>=nextDrivingMap)){
    drawMap();
    nextDrivingMap=now+(folded?65:32);
  }
  if(drawOverview&&!folded&&(!nzDrive||now>=nextOverview)){
    drawOverview();
    nextOverview=now+125;
  }
}
const cpsEl=$('cps');if(cpsEl._nc!==game.race.nextCp){cpsEl._nc=game.race.nextCp;const nodes=cpsEl.children;for(let i=0;i<nodes.length;i++)nodes[i].className=i<game.race.nextCp-1?'done':i===game.race.nextCp-1?'next':''}if(!folded)updateTyreHud();updateTeleHud(folded);if(!folded)updateWeatherHud();syncGarageLive()}
// 轮胎面板（左栏）：四轮温度/胎压按车位四角排布（FL/FR 上排、RL/RR 下排），色温按蓝→绿→红温度轴——冷=冰蓝、窗口=薄荷绿、过热=红
// 窗口必须带车型 id 与当前路面：配方改窗口中心/宽度、路面再按热机工况降温（485 tyreWindow），
// 只按胎压算会把软胎/雨胎/砂石胎以及碎石/雪地上的窗口显示错
function updateTyreHud(){syncTyreCorner();const box=$('tyrebox'),grid=$('tyre-grid');if(!box||!grid||!game.car)return;const bicycle=!!game.car.spec.bicycle;
$('tyrecomp')?.classList.toggle('hidden',bicycle);
const st=game.car.tyreState;if(!st||bicycle){box.classList.add('hidden');return}box.classList.remove('hidden');const tid=game.car.spec.id,psi=settings.setup[tid]?.psi??25.5,ta=st.ta??TYRE_AMBIENT,target=tyreTargetPsi(tid,game.car.surface,ta),ch=grid.children;
const bike=!!game.car.spec.bike;
if(grid._bike!==bike){
  grid._bike=bike;
  grid.style.gridTemplateColumns=bike?'repeat(2, 1fr)':'';
  for(let i=0;i<4;i++){
    ch[i].style.display=bike&&i%2?'none':'';
    ch[i]._ti=null;
  }
}
// 窗口/配色用热胎压（与 485 tyreFac 同口径：胎温↑→热压↑→窗口下移迎上来，按冷充算会错档）；
// 第三个数显示实时热压（理想气体推导量——气压平衡秒级、胎温分钟级，不必逐帧存状态），冷充设定在车库调
for(let i=0;i<4;i+=bike?2:1){const psiHot=tyreHotPsi(psi,st.t[i],ta),win=tyreWindow(psiHot,tid,game.car.surface),f=tyreTempFactor(st.t[i],psiHot,tid,game.car.surface),d=st.t[i]-win.C,el=ch[i];if(!el)continue;
const cls=f<.93?(d<0?'cold':'hot'):'opt',tR=Math.round(st.t[i]),pR=psiHot.toFixed(1);
if(el._cls!==cls){el._cls=cls;el.classList.remove('cold','hot','opt');el.classList.add(cls)}
hudTxt(el.children[1],tR+'°');hudTxt(el.children[2],pR);
const pos=t(bike?(i===0?'hud.bikeFront':'hud.bikeRear'):'hud.tyrePos.'+['fl','fr','rl','rr'][i]);
hudTxt(el.children[0],bike?pos.slice(0,1):['FL','FR','RL','RR'][i]);
const key=pos+'|'+tR+'|'+pR+'|'+Math.round(win.C)+'|'+Math.round(win.W)+'|'+(settings.wear?Math.round(st.wear[i]*100):-1);
if(el._ti!==key){el._ti=key;const wearTxt=settings.wear?t('hud.tyreWear',{n:Math.round(st.wear[i]*100)}):'';el.title=t('hud.tyreTip',{pos,t:tR,lo:Math.round(win.C-win.W/2),hi:Math.round(win.C+win.W/2),p:pR,cold:psi.toFixed(1),target:target.toFixed(1),wear:wearTxt})}}}
// 踏板/转向/G 遥测：油门=输入开度；刹车=液压建压后的实际开度（手动），AI 直接用控制量；
// 转向条显示方向输入，右边的数字显示实际前轮转角（steerAngle 正=左）。
// TC/ESC（内部键名已统一为 TC/ESC）真的削了油门开度时（490 逐子步记 car.tcCut / car.escCut），
// 条上用琥珀段画出"电控放行的实际开度"（其后薄荷绿段=踏板要了但被削掉），数值转琥珀=介入中——颜色本身就
// 说明状态，标签不叠字（哪个系统看仪表盘黄牌，悬停有明细）。介入是 60Hz 的瞬态，读数低通一下再上表，
// 不然整条琥珀段会闪烁
const teleCut={d:0,a:0,b:0,e:0};
// 仪表盘黄牌：迟滞状态（亮起阈值高、熄灭阈值低）+ 多系统同时介入时的缩写标签（E+T 与踏板标签同口径）
const ltCut={a:false,e:false,t:false},LT_LABEL={A:'ABS',E:'ESC',T:'TC',AE:'A+E',AT:'A+T',ET:'E+T',AET:'A+E+T'};
function updateTeleHud(folded){const th=clamp(game.input.state.throttle||0,0,1),br=clamp(demo.on?(game.input.state.brake||0):(game.car.brakePedal||0),0,1);
teleCut.d=th>0?lerp(teleCut.d,game.car?.escCut||0,.22):0;
teleCut.a=th>0?lerp(teleCut.a,game.car?.tcCut||0,.22):0;
teleCut.e=lerp(teleCut.e,Math.max(game.car?.escAct||0,game.car?.escCut||0),.25);
const d=teleCut.d>.02?teleCut.d:0,a=teleCut.a>.02?teleCut.a:0,cut=d+a>0,open=clamp(th*(1-d)*(1-a),0,1);
if(!folded){
const pth=$('pedal-th');hudTr(pth,'scaleX('+th.toFixed(3)+')');
const cutEl=$('pedal-cut');if(cutEl)hudTr(cutEl,'scaleX('+(cut?open.toFixed(3):'0')+')');
hudTxt($('th-num'),Math.round((cut?open:th)*100)+'%');hudCls($('th-num'),'cut',cut);
const pedalRow=$('pedal-th').closest('.pedal');if(pedalRow){const tKey=cut?'t'+Math.round(th*100)+'_'+Math.round(open*100)+'_'+Math.round(d*100)+'_'+Math.round(a*100):'0';if(pedalRow._t!==tKey){pedalRow._t=tKey;pedalRow.title=cut?t('hud.pedal.cut',{th:Math.round(th*100),open:Math.round(open*100),d:Math.round(d*100),a:Math.round(a*100)}):t('hud.pedal.open')}}
hudTr($('pedal-br'),'scaleX('+br.toFixed(3)+')');hudTxt($('br-num'),Math.round(br*100)+'%');
}
// 仪表盘 telltale：ABS/ESC/TC 介入时像真车一样闪黄牌（~2.4Hz）。带迟滞（亮起阈值高、熄灭阈值低），临界介入时不抖；
// HTML 里是单一固定槽位（visibility 常驻占位），亮灭/换字不推挤同一行读数。开关关闭的系统介入量恒 0，灯自然不亮——开关态由顶部芯片表达
teleCut.b+=((game.car?.absAct||0)-teleCut.b)*.3;
ltCut.a=teleCut.b>(ltCut.a?.05:.15);ltCut.e=teleCut.e>(ltCut.e?.02:.06);ltCut.t=teleCut.a>(ltCut.t?.02:.06);
const ltEl=$('lt-hud');if(ltEl){const tag=(ltCut.a?'A':'')+(ltCut.e?'E':'')+(ltCut.t?'T':''),lbl=LT_LABEL[tag]||'';
hudTxt(ltEl,lbl);hudCls(ltEl,'on',!!lbl);
const tKey=tag||'0';if(ltEl._t!==tKey){ltEl._t=tKey;ltEl.title=lbl?t('hud.lt.active',{names:[ltCut.a&&t('tb.abs.aria'),ltCut.e&&t('tb.esc.aria'),ltCut.t&&t('tb.tc.aria')].filter(Boolean).join(' + ')}):t('hud.lt.idle')}}
if(folded)return;
const deg=(game.car.steerAngle||0)*57.2958;
hudTr($('steer-mark'),'scaleX('+clamp(-(game.input.state.steer||0),-1,1).toFixed(4)+')');
hudTxt($('steer-num'),(deg<-0.05?t('hud.steer.r'):deg>0.05?t('hud.steer.l'):'')+Math.abs(deg).toFixed(1)+'°');
const forward=(game.car.ax||0)/9.81,left=(game.car.ay||0)/9.81,g=Math.hypot(forward,left);
hudTxt($('gforce'),g.toFixed(1)+'g');
hudCls($('gforce'),'hot',g>.8);
game.instruments?.updateGForce(forward,left,g);
}
function updateWeatherHud(){const el=$('weather-hud');if(!el)return;if(!weather){hudTxt(el,'—');return}const r=weather.rain;
hudTxt(el,weather.snow?(r>.15?t('hud.wx.snow'):weather.wet>.3?t('hud.wx.wetSnow'):t('hud.wx.snowCover')):(r>.4?t('hud.wx.downpour'):r>.12?t('hud.wx.drizzle'):weather.wet>.35?(weatherMode()==='wet'?t('hud.wx.wet'):t('hud.wx.drying')):weather.overcast>.65?t('view.wx.cloudy'):t('hud.wx.clear')));
hudCls(el,'hot',r>.12)}
