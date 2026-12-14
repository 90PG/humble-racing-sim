
// ---------- 每帧环境动画 ----------
function updateProps(dt,now){const A=propsAnim;if(!A)return;const t=now*.001,cx=game.car.position.x,cz=game.car.position.z;
  // 天穹以相机为心（流式路径原先在 updateStreamProps 里做，两种玩法统一挪到这里）：
  // 真实赛道一圈离原点上千米，钉死在原点的穹（r=520）会被相机甩在身后——从外侧看 BackSide 全被剔除，天空黑成背景色
  if(skyMesh)skyMesh.position.copy(game.camera.position);
  if(A.roamWet&&weather)for(const m of A.roamWet)m.opacity=clamp(weather.wet-.12,0,.8)*.42; // 街口暖灯的湿路反射条：干燥全透明（165）
  if(stream){updateStreamProps(dt,t,cx,cz);return}
  if(A.spectators)bobPeople(A.spectators.P,A.spectators.items,p=>{const d2=(p.x-cx)**2+(p.z-cz)**2;return d2<6400?Math.abs(Math.sin(t*7.5+p.ph))*.16*(1-d2/6400):0});
  for(const st of A.stands){const near=(st.cx-cx)**2+(st.cz-cz)**2<22500;if(!near&&!st.live)continue;st.live=near;bobPeople(st.P,st.items,p=>near?Math.max(0,Math.sin(p.u*.28-t*4.2))*.2:0)}
  if(A.birds){const{im,flocks}=A.birds;let k=0;for(const f of flocks)for(const b of f.birds){const a=b.a+t*f.sp,x=f.cx+Math.cos(a)*b.r,z=f.cz+Math.sin(a)*b.r,y=f.cy+b.h+Math.sin(t*.7+b.f)*1.2,fl=.25+Math.abs(Math.sin(t*b.fs+b.f))*.95;_e.set(0,Math.atan2(-Math.sin(a)*f.sp,Math.cos(a)*f.sp),0);_q.setFromEuler(_e);_v.set(x,y,z);_s.set(b.s,b.s*fl,b.s);_m.compose(_v,_q,_s);im.setMatrixAt(k++,_m)}im.instanceMatrix.needsUpdate=true}
  for(const layer of A.clouds)moveClouds(layer,dt,cx,cz); // 云绕车 680 m 窗口回卷（原钉在原点：大地图跑远后头顶没云）
  if(A.gantry){const on=game.race&&game.race.state==='countdown'?(game.race.countdown<.55?0:game.race.countdown<1?3:game.race.countdown<2?2:1):0;if(on!==A.gantry.on){A.gantry.on=on;A.gantry.lights.forEach((m,i)=>{const lit=on>=(i===2?1:2);m.emissiveIntensity=lit?4:0;m.color.set(lit?0xff5050:0x2a0a0a)})}}
  if(A.screen&&(A.screen.acc=(A.screen.acc||0)+dt)>.4){A.screen.acc=0;drawScreen(A.screen)}}
function drawScreen(S){const x=S.cnv.getContext('2d'),lapT=game.race?Math.max(0,game.race.time-(game.race.lapStart||0)):0;x.fillStyle='#08101c';x.fillRect(0,0,512,288);x.fillStyle='#ef4438';x.fillRect(0,0,512,12);x.textAlign='center';x.textBaseline='middle';x.fillStyle='#8fb4dd';x.font='600 26px "PingFang SC","Microsoft YaHei",sans-serif';x.fillText(t('ad.brand')+' · GRAND PRIX',256,48);x.fillStyle='#ffffff';x.font='900 84px "PingFang SC","Microsoft YaHei",sans-serif';x.fillText(game.race&&game.race.state==='racing'?'LAP '+String(game.race.lap||1).padStart(2,'0'):'READY',256,130);x.fillStyle='#ffc14d';x.font='700 50px monospace';x.fillText(fmt(lapT),256,206);x.fillStyle='#c9d4e0';x.font='500 26px monospace';x.fillText(t('screen.status',{lap:game.race&&game.race.lastLap?fmt(game.race.lastLap):'--:--.---',speed:Math.round(game.car?game.car.topSpeed*3.6:0)}),256,258);S.tex.needsUpdate=true}
