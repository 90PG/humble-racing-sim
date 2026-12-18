import {clamp,lerp} from '../../simulation/math.mjs';

// Observations are targets. Blend in simulation seconds, including on loss
// of the feed. Interpolating the wind vector handles the 359°/0° boundary.
export function updateConditions(w,dt,mode){
  // A first request may take several seconds. Keep the previous state
  // until it resolves instead of heading towards the fallback and back.
  if(mode==='live'&&w.forecast==='pending')return;
  const obs=w.observation;
  const approach=(v,target,seconds)=>lerp(v,target,-Math.expm1(-dt/seconds));
  w.temp=approach(w.temp,obs?.temp??w.baseTemp,7);
  const x=obs?.windX??0,z=obs?.windZ??0,c=Math.cos(w.north),s=Math.sin(w.north);
  w.windX=approach(w.windX,x*c-z*s,4);
  w.windZ=approach(w.windZ,z*c+x*s,4);
  w.snowFraction=approach(w.snowFraction,obs?.snowFraction??Number(w.baseSnow),5);
  w.snow=w.snowFraction>=.5;
  // Snow stages already have a snow surface. Only fresh live precipitation
  // adds a second layer of snow to the road and reduces tyre grip.
  w.liveWeight=approach(w.liveWeight,obs?1:0,6);
  const melt=obs?.snow?Math.max(0,w.temp)*.0015:Math.max(.002,w.temp*.0015);
  w.cover=clamp(w.cover+dt*(w.liveWeight*w.rain*w.snowFraction*.04-melt),0,1);
  const rain=clamp(w.rain,0,1);
  const cloud=obs?.cloud??(mode==='cloudy'?1:1-(1-clamp(rain*2,0,1))**2);
  w.overcast=approach(w.overcast,cloud,mode==='live'?6:1.5);
  // FogExp2 extinction varies inversely with visibility. Smooth log distance
  // so the near field never vanishes in a frame, even for a 50 m fog bank.
  w.visibility=Math.exp(approach(Math.log(w.visibility),Math.log(obs?.visibility??100000),5));
  w.shade=(1-lerp(.52,.18,w.snowFraction)*rain)*(1-.16*w.overcast*(1-rain));
}
