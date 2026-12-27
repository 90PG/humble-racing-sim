// Revforge PCM grids are rendered once per engine variant. Each car references
// its engine, while the vehicle sound record retains its own acoustic effects.
function engineAudioMode(type){
  if(CAR_SPECS[type]?.bicycle)return 'pedal';
  if(REVFORGE_AUDIO.vehicles[type])return 'revforge';
  return 'ev';
}

function revforgeInterval(points,value){
  const next=points.findIndex((point,i)=>i>0&&value<=point);
  const i=next<0?points.length-2:next-1;
  return [i,clamp((value-points[i])/(points[i+1]-points[i]),0,1)];
}
const revforgeUnit=value=>Number.isFinite(value)?clamp(value,0,1):0;
const revforgeDecoded=new WeakMap();

function revforgeBuffers(ctx,engine){
  let contextCache=revforgeDecoded.get(ctx);
  if(!contextCache){contextCache=new Map();revforgeDecoded.set(ctx,contextCache)}
  if(contextCache.has(engine))return contextCache.get(engine);
  const model=REVFORGE_AUDIO.engines[engine];
  // Bound decoded audio memory while sharing buffers for the same engine.
  if(contextCache.size>=8)contextCache.delete(contextCache.keys().next().value);
  function decode(encoded){
    const bytes=atob(encoded),buffer=ctx.createBuffer(1,bytes.length,REVFORGE_AUDIO.sampleRate);
    const channel=buffer.getChannelData(0);
    for(let i=0;i<bytes.length;i++){
      const byte=bytes.charCodeAt(i),value=(byte>127?byte-256:byte)/127;
      channel[i]=Math.sign(value)*Math.expm1(Math.abs(value)*Math.log(256))/255;
    }
    return buffer;
  }
  const clips=model.clips.map(([rpm,load,closed,opened])=>({rpm,load,closed:decode(closed),opened:opened?decode(opened):null}));
  contextCache.set(engine,clips);
  return clips;
}

function createRevforgeVoice(ctx,destination,type){
  const engine=REVFORGE_AUDIO.vehicles[type],model=REVFORGE_AUDIO.engines[engine];
  const spec=CAR_SPECS[type],clips=revforgeBuffers(ctx,engine);
  const rpms=[...new Set(clips.map(c=>c.rpm))],loads=[...new Set(clips.map(c=>c.load))];
  const level=ctx.createGain(),closedPath=ctx.createGain(),openPath=model.valve?ctx.createGain():null;
  level.gain.value=0;level.connect(destination);
  closedPath.connect(level);
  if(openPath){openPath.gain.value=0;openPath.connect(level)}
  const voices=[];
  // Give a phase-aligned grid a common future start across render quanta.
  const at=ctx.currentTime+(model.phaseAligned ? .01 : 0);
  for(const clip of clips){
    for(const [buffer,path] of [[clip.closed,closedPath],[clip.opened,openPath]]){
      if(!buffer)continue;
      const src=ctx.createBufferSource(),gain=ctx.createGain();
      src.buffer=buffer;src.loop=true;src.playbackRate.value=spec.idleRpm/clip.rpm;gain.gain.value=0;
      src.connect(gain).connect(path);src.start(at);
      voices.push({src,gain,rpm:clip.rpm,load:clip.load,target:0});
    }
  }
  let valveOpen=false;
  function updateValve(rpm,load,time){
    if(!openPath)return;
    const c=model.valve;
    let target=valveOpen;
    if(valveOpen){
      if(load<=c.closeThrottle||rpm<c.fullThrottleRpm-300||(rpm<c.closeRpm&&load<c.fullThrottle-.1))target=false;
    }else if((rpm>=c.openRpm&&load>=c.openThrottle)||(rpm>=c.fullThrottleRpm&&load>=c.fullThrottle))target=true;
    if(target!==valveOpen){
      valveOpen=target;
      const tau=target?c.openSeconds:c.closeSeconds;
      closedPath.gain.setTargetAtTime(target?0:1,time,tau);
      openPath.gain.setTargetAtTime(target?1:0,time,tau);
    }
  }
  return {
    rpm:spec.idleRpm,
    update(rpm,load,shift=0,limiting=0,gain=1){
      const time=ctx.currentTime,actualRpm=Number.isFinite(rpm)?Math.max(240,rpm):this.rpm;
      const actualLoad=revforgeUnit(load);
      const [row,u]=revforgeInterval(rpms,actualRpm),[col,v]=revforgeInterval(loads,actualLoad);
      const idleGain=actualLoad<loads[0]?lerp(.65,1,actualLoad/loads[0]):1;
      level.gain.setTargetAtTime(gain*idleGain*(1-.45*revforgeUnit(shift))*(1-.71*revforgeUnit(limiting)),time,.018);
      updateValve(actualRpm,actualLoad,time);
      for(const voice of voices){
        const x=voice.rpm===rpms[row]?1-u:voice.rpm===rpms[row+1]?u:0;
        const y=voice.load===loads[col]?1-v:voice.load===loads[col+1]?v:0;
        // Aligned firing pulses add coherently. Equal-power weights would
        // double their amplitude at the center of a four-clip blend.
        const target=model.phaseAligned?x*y:Math.sqrt(x*y);
        if(Math.abs(target-voice.target)>.0001){
          voice.target=target;voice.gain.gain.setTargetAtTime(target,time,.025);
        }
        if(actualRpm!==this.rpm)voice.src.playbackRate.setTargetAtTime(actualRpm/voice.rpm,time,.016);
      }
      this.rpm=actualRpm;
    },
    stop(){
      const time=ctx.currentTime;
      level.gain.setTargetAtTime(0,time,.025);
      let remaining=voices.length;
      for(const {src,gain} of voices){
        src.onended=()=>{
          src.disconnect();gain.disconnect();
          if(--remaining===0){closedPath.disconnect();openPath?.disconnect();level.disconnect()}
        };
        src.stop(time+.15);
      }
    }
  };
}
