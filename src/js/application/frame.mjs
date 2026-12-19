import {clamp} from '../simulation/math.mjs';

// Background tabs can suspend animation frames. Retire the other callback
// when the first one arrives, so suspended frames do not accumulate.
export function scheduleFrame(callback,timeout=50,clock=globalThis){
  let done=false;
  function run(time){
    if(done)return;
    done=true;
    clock.clearTimeout(timer);
    clock.cancelAnimationFrame(frame);
    callback(time);
  }
  const frame=clock.requestAnimationFrame(run);
  const timer=clock.setTimeout(()=>run(clock.performance.now()),timeout);
}

export function createFrameLoop({input,race,replay,meter,scene,stream,shortcuts,pausedByHost,
  schedule=scheduleFrame,now=performance.now(),onError}){
  let last=now;
  const time=meter.time;

  function advance(now){
    meter.tick(now);
    const dt=clamp((now-last)/1000,0,.05);
    last=Math.max(last,now);
    if(replay.active){
      const focus=replay.tick(dt);
      scene.camera(dt,focus);
      stream.preview(focus);
      scene.shadow();
      scene.render(time);
      return;
    }

    time('input',()=>input.update(dt));
    time('shortcuts',shortcuts);
    const paused=race.state==='paused'||pausedByHost();
    if(paused&&race.personalMap&&!pausedByHost())time('race',()=>race.update(dt));
    if(!paused){
      time('race',()=>race.update(dt));
      time('weather',()=>scene.weather(dt));
      time('visual',()=>scene.visual(dt,input.state));
      replay.capture();
      time('props',()=>scene.props(dt,now));
      time('camera',()=>scene.camera(dt));
    }
    // A paused driver can teleport. Prepare the new map before resuming.
    stream.update(time,race.state==='racing'?6:14);
    if(paused)return;
    time('particles',()=>scene.particles(dt));
    time('audio',()=>scene.audio(input.state,race.state==='racing'||race.state==='countdown'));
    time('hud',scene.hud);
    time('shadow',scene.shadow);
    time('render',()=>scene.render(time));
  }

  function frame(now){
    try{advance(now)}catch(error){onError(error)}
    finally{
      try{input.end()}catch(error){onError(error)}
      finally{schedule(frame)}
    }
  }
  return ()=>schedule(frame);
}
