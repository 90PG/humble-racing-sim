const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
// 角度归一化到 (-π, π]：航向累计超过一圈后仍能正确求差（随机赛道与随机游走的累计转角可能远超 2π）
const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
function stepDigitalDriving(pedals,steer,gas,dt,keyboard=false){
  // 换向时只在过中之前快收，剩余时间按打入速度算，低帧率也不会跳过小舵角。
  const current=pedals.steer;
  let value=current,time=dt;
  if(keyboard&&current*steer<0){
    const back=Math.min(dt,Math.abs(current)/17);
    value-=Math.sign(current)*17*back;
    time-=back;
  }
  const rate=keyboard?(steer===0?11.5:3.85):(steer===0||current*steer<0?9:5.8);
  pedals.steer=value+clamp(steer-value,-rate*time,rate*time);
  const travel=pedals.throttle||0;
  pedals.throttle=travel+clamp(gas-travel,-(keyboard?10:8)*dt,(keyboard?5.6:8)*dt);
}

export { clamp, lerp, damp, wrapA, smooth, stepDigitalDriving };
