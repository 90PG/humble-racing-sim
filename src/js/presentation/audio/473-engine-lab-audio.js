// Build-time combustion and waveguide curves are blended at the player's
// actual crank RPM and load. Synchronous oscillators preserve firing phase.
// 声源唯一性：内燃车一律走参数合成（models 覆盖 CAR_SPECS 全部燃油车，烘焙期生成）；
// 'ev' 只剩电机声（无内燃声源，本就没有声浪开关）。旧的逐缸合成/谐波回退与
// 「现有声浪/参数合成」开关已删除——车主不再有第二条内燃声源可选。
function engineAudioMode(type){
  if(type==='mtb'||type==='xtrada7')return 'pedal';
  return ENGINE_LAB_AUDIO.models[type]?'lab':'ev';
}

function highCamEngaged(cam,engaged,rpm,load){
  return rpm>=(engaged?cam.offRpm:cam.onRpm)&&load>=(engaged?cam.offLoad:cam.onLoad);
}

function engineLabInterval(points,value){
  const next=points.findIndex((point,i)=>i>0&&value<=point);
  const i=next<0?points.length-2:next-1;
  return [i,clamp((value-points[i])/(points[i+1]-points[i]),0,1)];
}

const engineLabUnit=value=>Number.isFinite(value)?clamp(value,0,1):0;

function createEngineLabVoice(ctx,destination,type){
  const model=ENGINE_LAB_AUDIO.models[type],loads=ENGINE_LAB_AUDIO.loads;
  const {highCam,labGainDb,jitter}=ENGINE_SOUND[type];
  const spec=CAR_SPECS[type];
  let highCamOn=false;
  const level=ctx.createGain();
  level.gain.value=0;
  level.connect(destination);
  const start=ctx.currentTime;
  const voices=model.waves.concat(model.highWaves??[]).map(wave=>{
    const real=new Float32Array(wave.length/2+1),imag=new Float32Array(real.length);
    for(let i=1;i<real.length;i++){
      real[i]=wave[(i-1)*2]/100000;
      imag[i]=wave[(i-1)*2+1]/100000;
    }
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.setPeriodicWave(ctx.createPeriodicWave(real,imag,{disableNormalization:true}));
    osc.frequency.value=model.rpms[0]/120;
    gain.gain.value=0;
    osc.connect(gain).connect(level);
    osc.start(start);
    return {osc,gain,target:0};
  });
  level.gain.setTargetAtTime(1,start,.05);
  // 循环间燃烧抖动（Engine_Sim 声道的 ccv 质感在烘焙波上的低成本回归）：白噪声 → 与发火
  // 频率同带宽的低通 → 音频端调制 level 总增益（不接各声源 gain——权重 0 的未选网格声源
  // 会被调制漏音）。起伏量沿用旧 pulse.j 车性格：σ=j·.014·(0.7+2.3(1−load)²)·(1+2.5·rough)，
  // 低负载大、满载收拢、断油/回火 rough 加深 2.5 倍。另一路 4Hz 低通调 detune（厘音），
  // 补烘焙波没有的怠速转速游动（物理层 rpm 是稳值）。norm 把低通白噪声的 RMS 归一到深度：
  // 均匀白噪声 RMS≈0.6，低通 fc 保 √(2fc/sr)。
  const noiseBuf=ctx.createBuffer(1,Math.round(ctx.sampleRate*1.5),ctx.sampleRate);
  const channel=noiseBuf.getChannelData(0);
  for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
  const noise=ctx.createBufferSource();
  noise.buffer=noiseBuf;noise.loop=true;
  noise.start(0,Math.random()*1.2);
  const jitterLP=ctx.createBiquadFilter();
  jitterLP.type='lowpass';jitterLP.Q.value=.5;
  const jitterDepth=ctx.createGain();jitterDepth.gain.value=0;
  const huntLP=ctx.createBiquadFilter();
  huntLP.type='lowpass';huntLP.frequency.value=4;huntLP.Q.value=.7;
  const huntDepth=ctx.createGain();huntDepth.gain.value=0;
  noise.connect(jitterLP).connect(jitterDepth).connect(level.gain);
  noise.connect(huntLP).connect(huntDepth);
  for(const {osc} of voices)huntDepth.connect(osc.detune);

  return {
    rpm:model.rpms[0],fc:0,sig:0,
    update(rpm,load,shift=0,limiting=0,gain=1,rough=0){
      const at=ctx.currentTime;
      const actualRpm=Number.isFinite(rpm)?Math.max(240,rpm):this.rpm;
      const actualLoad=engineLabUnit(load);
      if(highCam)highCamOn=highCamEngaged(highCam,highCamOn,actualRpm,actualLoad);
      const [row,revBlend]=engineLabInterval(model.rpms,actualRpm);
      const [col,loadBlend]=engineLabInterval(loads,actualLoad);
      const width=loads.length, i=(highCamOn?model.waves.length:0)+row*width+col;
      const trim=labGainDb?10**(lerp(labGainDb[0],labGainDb[1],actualLoad)/20):1;
      const volume=trim*gain*(1-.45*engineLabUnit(shift))*(1-.71*engineLabUnit(limiting));
      for(const [index,voice] of voices.entries()){
        if(actualRpm!==this.rpm)voice.osc.frequency.setTargetAtTime(actualRpm/120,at,.008);
        let weight=0;
        if(index===i)weight=(1-revBlend)*(1-loadBlend);
        if(index===i+1)weight=(1-revBlend)*loadBlend;
        if(index===i+width)weight=revBlend*(1-loadBlend);
        if(index===i+width+1)weight=revBlend*loadBlend;
        const target=weight*volume;
        if(Math.abs(target-voice.target)>.0001){
          voice.target=target;
          voice.gain.gain.setTargetAtTime(target,at,.010);
        }
      }
      // 抖动带宽跟发火频率的一半（相邻发火近似独立），深度按低通后噪声 RMS 归一
      const fireHz=Math.max(4,(spec.rotors?2*spec.rotors:spec.cyl)*actualRpm/120), fc=clamp(fireHz/2,6,90);
      jitterLP.frequency.setTargetAtTime(fc,at,.05);
      const sig=Math.min(.22,jitter*.014*(.7+2.3*(1-actualLoad)**2)*(1+2.5*rough));
      const norm=Math.max(.02,.6*Math.sqrt(2*fc/ctx.sampleRate));
      jitterDepth.gain.setTargetAtTime(sig/norm,at,.04);
      const low=(1-smooth(clamp((actualRpm-spec.idleRpm)/1900,0,1)))*(1-actualLoad);
      huntDepth.gain.setTargetAtTime(22*low+10*rough,at,.06);
      this.fc=fc;this.sig=sig;
      this.rpm=actualRpm;
    },
    stop(){
      const at=ctx.currentTime;
      level.gain.setTargetAtTime(0,at,.045);
      // 抖动深度同步归零：voices 还要响 0.25s，base 已到 0 而 level.gain 上的音频端调制
      // 不跟着归零会让退场尾音漏出来
      jitterDepth.gain.setTargetAtTime(0,at,.045);
      huntDepth.gain.setTargetAtTime(0,at,.045);
      voices[0].osc.onended=()=>{
        level.disconnect();
        noise.disconnect();jitterLP.disconnect();jitterDepth.disconnect();
        huntLP.disconnect();huntDepth.disconnect();
        for(const {osc,gain} of voices){osc.disconnect();gain.disconnect()}
      };
      for(const {osc} of voices)osc.stop(at+.25);
      noise.stop(at+.25);
    }
  };
}
