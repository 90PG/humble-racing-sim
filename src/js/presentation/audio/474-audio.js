// 内燃声源统一使用 Revforge 发动机网格，按真实转速和负载连续混合。
// 效果层与声源解耦，全部车共用同一张链路：
//   排气 makeExhaust：各缸排管=负反馈延迟环（1/4 波共振器，环内低通按 1.8 倍模数截断，
//   防止管路梳峰与发动机谐波重合的"尖叫共振"）→ 单程渡越 → 集排（反射×0.7、损耗×1.5）
//   → 消音室（前馈梳状腔室，腔长去相关以错开透射峰 + 吸音棉低通）。管长随负荷/转速热态
//   轻微伸缩。放炮/回火直接打进管路，带着排气的共振与颜色；涡轮啸叫/气流/泄压、变速箱
//   啸叫、断油限幅抖动也挂在同一条链上，与声源无关。
const ENGINE_SOUND=RallyRuntime.vehicleField('sound');
const ROAD_SOUND={
  tarmac: {hz:780, q:.8, roll:.034,skid:.055},
  circuit:{hz:860, q:.8, roll:.034,skid:.055},
  wet:    {hz:1450,q:.7, roll:.036,skid:.036},
  snow:   {hz:1550,q:1.1,roll:.038,skid:.018},
  ice:    {hz:1950,q:1.2,roll:.025,skid:.016},
  mud:    {hz:320, q:.8, roll:.088,skid:.020,lowpass:true},
  grass:  {hz:600, q:.8, roll:.064,skid:.020,lowpass:true},
  gravel: {hz:380, q:.6, roll:.032,skid:0}
};

// ===== 管路声学（与构建期烘焙同一套定律）=====
function pipeDelay(L,gas){return 2*L/(343*gas)}          // 管的往返时间（热态声速）
function pipeFrequency(L,gas){return 343*gas/(4*L)}      // 1/4 波共振频率
// 环内低通在共振点的相移（RBJ 系数）：延迟环的有效往返=延迟线+低通相位，不补偿会低 3%~6%（近半音）
function lowpassPhase(f,fc,Q,sr){
  const w=2*Math.PI*clamp(fc,1,.49*sr)/sr,cw=Math.cos(w),al=Math.sin(w)/(2*Math.max(1e-4,Q)),a0=1+al;
  const b0=(1-cw)/2/a0,b1=(1-cw)/a0,a1=-2*cw/a0,a2=(1-al)/a0,t=2*Math.PI*clamp(f,.01,.49*sr)/sr;
  const c1=Math.cos(t),s1=Math.sin(t),c2=Math.cos(2*t),s2=Math.sin(2*t);
  const nr=b0+b1*c1+b0*c2,ni=-(b1*s1+b0*s2),dr=1+a1*c1+a2*c2,di=-(a1*s1+a2*s2);
  const ph=Math.atan2(ni,nr)-Math.atan2(di,dr);
  return Number.isFinite(ph)?ph:0;
}
function tunedLoopDelay(f,fc,Q,sr){const w=2*Math.PI*f;if(!(w>0))return 0;
  const d=(Math.PI+lowpassPhase(f,fc,Q,sr))/w;return d>0&&Number.isFinite(d)?d:1/(2*f)}
// 消音室透射峰重合代价：腔长太可公度时前级透射峰填满后级陷波， broadband 抵消就失效了
function peakCoincidence(delays){let cost=0;
  for(let i=0;i<delays.length;i++)for(let j=i+1;j<delays.length;j++)
    for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){
      const fa=a/delays[i],fb=b/delays[j];
      if(fa>8000||fb>8000)continue;
      const d=(fa-fb)/45;cost+=Math.exp(-d*d)/(a*b)}
  return cost}
function decorrelate(delays,spread){const out=delays.slice();
  for(let i=1;i<out.length;i++){let best=delays[i],bc=Infinity;
    for(let s=0;s<41;s++){const k=1+spread*(2*s/40-1),trial=out.slice(0,i+1);
      trial[i]=delays[i]*k;const c=peakCoincidence(trial);
      if(c<bc-1e-12){bc=c;best=delays[i]*k}}
    out[i]=best}
  return out}

function gravelGrainBuffer(ctx){
  const rate=ctx.sampleRate,buffer=ctx.createBuffer(1,Math.round(rate*8),rate);
  const samples=buffer.getChannelData(0);
  // 大小不一的颗粒碰撞以随机间隔叠加到同一段可循环的噪声里。
  for(let start=0;start<samples.length;start+=Math.round(rate*(.007+Math.random()*.023))){
    const duration=Math.round(rate*(.007+Math.random()*.015));
    const strength=.07+Math.random()**2*.65;
    for(let i=0;i<duration;i++){
      const t=i/duration,envelope=Math.min(t*14,1)*(1-t)**2;
      samples[(start+i)%samples.length]+=(Math.random()*2-1)*envelope*strength;
    }
  }
  return buffer;
}

function makeAudio(){
  if(params.has('noaudio'))return{resume(){},update(){},beep(){},pause(){},volume(){},
    pressPreview(){},releasePreview(){},stopPreview(){},isPreviewing(){return false},previewThrottleHeld(){return false}};
  // ?silent：构建完整音频图但强制主增益为 0（用于静音测试）；默认 settings.muted=true 同样静音
  const SILENT=params.has('silent'),eff=()=>(SILENT||settings.muted||game.race?.state==='title')?0:settings.volume;
  let ctx,master,previewBus,preview,noiseBuf,bus={},cur=null,labVoice=null,labEffects=null,road,wind,skid,softRoad,gravelGrain,
      retired=[],boost=0,load=0,bark=0,prevLoad=0,
      liftArmed=false,prevShift=false,releaseUntil=0,overrunUntil=0,lastPop=0,lastT=0;
  function noiseBuffer(c){const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b}
  function noiseVoice(c,buffer,filter,dest,q=.8){
    const src=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
    src.buffer=buffer;src.loop=true;f.type=filter;f.Q.value=q;g.gain.value=0;
    src.connect(f).connect(g).connect(dest);
    src.start(0,Math.random()*buffer.duration);
    return {src,f,g};
  }

  function toneVoice(c,dest,wave){
    const osc=c.createOscillator(),g=c.createGain();
    if(wave)osc.setPeriodicWave(wave);
    g.gain.value=0;
    osc.connect(g);
    if(dest)g.connect(dest);
    // 同一台发动机的各层从同一个音频时刻开始，保持点火相位关系。
    return {osc,g};
  }

  // —— 波导管排气管：负反馈延迟环=1/4 波共振器；短管撞 128 样本下限时用并联带通模态等效 ——
  // 环内低通按 1.8 倍模数截断：让高阶梳峰滚掉，否则管路梳状峰与发动机谐波偶尔重合会跳 20dB"尖叫"。
  function makeWaveguide(c,length,refl,damp,gas){
    const sr=c.sampleRate,minLoop=128/sr,span=.05,bias=.35;
    const nominal=pipeDelay(length,gas),f0=pipeFrequency(length,gas);
    const lpBase=clamp(f0*(1.8/Math.max(.05,damp)),150,12000);
    const tuned=(f,fc)=>tunedLoopDelay(clamp(f,10,.49*sr),clamp(fc,150,.49*sr),.5,sr);
    const heatMax=1+span*(1-bias);
    const shortest=tuned(f0*heatMax,lpBase*heatMax*1.35);
    const input=c.createGain(),out=c.createGain(),dry=c.createGain(),wet=c.createGain();
    dry.gain.value=.30;wet.gain.value=.90;
    input.connect(dry).connect(out);wet.connect(out);
    const loop={};
    if(shortest>=minLoop*1.25){
      const maxT=Math.max(.01,nominal/(1-span)*1.25);
      const sum=c.createGain(),delay=c.createDelay(maxT),lp=c.createBiquadFilter(),fb=c.createGain();
      delay.delayTime.value=clamp(tuned(f0,lpBase),minLoop,maxT);
      lp.type='lowpass';lp.frequency.value=lpBase;lp.Q.value=.5;
      fb.gain.value=-clamp(refl,0,.92);   // 开口端反相反射：负号把它变成 1/4 波（奇次模）共振器
      input.connect(sum);sum.connect(delay);delay.connect(lp);lp.connect(fb).connect(sum);
      lp.connect(wet);
      loop.delay=delay;loop.lp=lp;loop.fb=fb;loop.maxT=maxT;
    }else{
      // 梳共振的环时间 a=π/(2Q)·…：用同一环路增益配 Q，回退模态的振铃时间与延迟环一致
      const a=clamp(refl,0,.92),Q=clamp(Math.PI/(2*Math.max(.02,1-a)),.7,24),modes=[];
      let wSum=0;const ws=[];
      for(let k=0;k<3;k++){const f=f0*(2*k+1);if(f>.95*sr*.49)break;
        const wall=1/Math.sqrt(1+(f/lpBase)**2),w=Math.pow(1/(2*k+1),.7)*wall;
        ws.push(w);wSum+=w}
      if(!ws.length){ws.push(1);wSum=1}
      const peak=.6/Math.max(.08,1-a);
      ws.forEach((w,k)=>{const bp=c.createBiquadFilter(),g=c.createGain();
        bp.type='bandpass';bp.frequency.value=f0*(2*k+1);bp.Q.value=Q;
        g.gain.value=(w/wSum)*peak;
        input.connect(bp);bp.connect(g).connect(wet);
        modes.push({bp,f:f0*(2*k+1)})});
      loop.modes=modes;
    }
    return{input,out,nominal,f0,lpBase,refl:clamp(refl,0,.92),span,bias,loop,minLoop,
      update(load,rev,at){const heat=clamp(.6*load+.4*rev,0,1),scale=1+span*(heat-bias);
        const fbm=clamp(this.refl*(.92+.08*load),0,.92);
        if(loop.delay){
          setParam(loop.delay.delayTime,clamp(nominal/scale,minLoop,loop.maxT),at,.09);
          setParam(loop.lp.frequency,clamp(lpBase*scale*(1+.35*load),40,.45*sr),at,.02);
          setParam(loop.fb.gain,-fbm,at,.02);
        }else for(const m of loop.modes)setParam(m.bp.frequency,clamp(m.f*scale,40,.45*sr),at,.09)}};
  }
  // —— 消音室：前馈梳状腔室（腔长<128 样本下限，不能做反馈环；膨胀腔本就是陷波器）——
  // 腔长去相关：前级透射峰压在后级陷波上会把消音填回去，贪心搜索把各级错开 ±6%。
  function makeMuffler(c,def){
    const gas=def.gas,sr=c.sampleRate,span=.025,bias=.35;
    const chambers=def.exhaust.muffler.map(L=>clamp(L,.02,3));
    const delays=decorrelate(chambers.map(L=>pipeDelay(L,gas)),.06);
    const branchGain=clamp(.55+.30*def.exhaust.refl,.05,.9);
    const packingBase=clamp(pipeFrequency(Math.max(...chambers),gas)*7,500,11000);
    const input=c.createGain(),out=c.createGain();
    const packing=c.createBiquadFilter();packing.type='lowpass';packing.frequency.value=packingBase;packing.Q.value=.6;
    const trim=c.createGain();let peakProd=1;
    const stages=[];let node=input;
    for(let i=0;i<delays.length;i++){const T=delays[i],maxT=Math.max(.005,T/(1-span)*1.5);
      const sum=c.createGain(),thru=c.createGain(),d=c.createDelay(maxT),bg=c.createGain();
      const taper=Math.pow(.92,i),g0=branchGain*taper;peakProd*=1+g0;
      bg.gain.value=g0;
      node.connect(thru);thru.connect(sum);node.connect(d);d.connect(bg);bg.connect(sum);
      stages.push({d,bg,T,maxT,taper});node=sum}
    trim.gain.value=1/Math.max(1,peakProd*.72);
    node.connect(packing);packing.connect(trim);trim.connect(out);
    return{input,out,stages,packing,packingBase,span,bias,notches:delays.map(T=>1/(2*T)),
      update(load,rev,at){const heat=clamp(.6*load+.4*rev,0,1),scale=1+span*(heat-bias);
        for(const s of stages){
          setParam(s.d.delayTime,clamp(s.T/scale,0,s.maxT),at,.09);
          // 高质量流量下腔口反射变弱（平均流带能穿过去），负荷大时陷波变浅——车打开油门变响的真实原因之一
          setParam(s.bg.gain,clamp(branchGain*s.taper*(1-.12*load),0,.95),at,.02)}
        setParam(packing.frequency,clamp(packingBase*(1+.30*load)*scale,40,.45*sr),at,.02)}};
  }
  // —— 排气系统总装：各缸排管 → 单程渡越 → 集排（结角=突变截面，反射×0.7、损耗×1.5）→ 消音室 ——
  function makeExhaust(c,def){
    const gas=def.gas,ex=def.exhaust,n=def.banks.length;
    const out=c.createGain();
    const mix=ex.crossoverMix??1;
    const collector=c.createGain();collector.gain.value=mix/Math.sqrt(n);
    const muf=makeMuffler(c,def);
    const banks=[],transits=[],inputs=[];
    const bypass=ex.bypass?c.createGain():null;
    const muffled=bypass?c.createGain():null;
    let bypassFilter;
    if(bypass){
      bypass.gain.value=0;
      bypassFilter=c.createBiquadFilter();
      bypassFilter.type='lowpass';bypassFilter.frequency.value=ex.bypass.cutoff;bypassFilter.Q.value=.61;
      bypassFilter.connect(bypass).connect(out);
      if(!ex.bypass.tails)collector.connect(bypassFilter);
      muf.out.connect(muffled).connect(out);
    }else muf.out.connect(out);
    for(let i=0;i<n;i++){
      const L=(i===1&&ex.bankB!=null)?ex.bankB:ex.bank;
      const wg=makeWaveguide(c,L,ex.refl,ex.damp,gas);
      if(ex.turbineCutoff){
        // 气流经涡轮后进入排气管，削弱每组三缸脉冲的高频边缘。
        const turbine=c.createBiquadFilter();
        turbine.type='lowpass';turbine.frequency.value=ex.turbineCutoff;turbine.Q.value=.6;
        turbine.connect(wg.input);inputs.push(turbine);
      }else inputs.push(wg.input);
      const t=wg.nominal/2,maxT=Math.max(.005,t*2),d=c.createDelay(maxT);
      d.delayTime.value=clamp(t,0,maxT);
      wg.out.connect(d);d.connect(collector);
      transits.push({d,t,maxT});banks.push(wg);
      if(ex.bypass?.tails){
        const t=ex.bypass.tails[i]/(343*gas),maxT=t*2,delay=c.createDelay(maxT),gain=c.createGain();
        delay.delayTime.value=t;
        gain.gain.value=1/Math.sqrt(n);
        d.connect(delay).connect(gain).connect(bypassFilter);
        transits.push({d:delay,t,maxT});
      }
      if(ex.tailpipes){
        // 部分声能经平衡管混合，其余沿各侧尾管传播；两边共用同一消声器响应。
        const tail=ex.tailpipes[i]/(343*gas),tailMax=tail*2;
        const delay=c.createDelay(tailMax),gain=c.createGain();
        delay.delayTime.value=tail;
        gain.gain.value=(1-mix)/Math.sqrt(n);
        d.connect(delay).connect(gain).connect(muf.input);
        transits.push({d:delay,t:tail,maxT:tailMax});
      }
    }
    const col=makeWaveguide(c,ex.collector,clamp(ex.refl*.7,0,.92),clamp(ex.damp*1.5,.05,2),gas);
    collector.connect(col.input);
    col.out.connect(muf.input);
    return{inputs,banks,transits,col,muf,out,
      update(load,rev,at,valve){const scale=1+banks[0].span*(clamp(.6*load+.4*rev,0,1)-banks[0].bias);
        for(const wg of banks)wg.update(load,rev,at);
        for(const tr of transits)setParam(tr.d.delayTime,clamp(tr.t/scale,0,tr.maxT),at,.09);
        col.update(load,rev,at);muf.update(load,rev,at);
        if(bypass){
          setParam(bypass.gain,valve*.92,at,.043);
          setParam(muffled.gain,1-valve*.70,at,.043);
        }}};
  }

  function connectEngineExhaust(c,def,exhaust,connectSource){
    const pipe=makeExhaust(c,def),mix=def.exhaust.pipeMix??1;
    const direct=connectSource&&mix<1?c.createGain():null;
    if(direct){
      // 发动机直达声补足尾管驻波造成的音量低谷。
      direct.gain.value=(1-mix)/Math.sqrt(def.banks.length);
      direct.connect(exhaust);
    }
    for(let i=0;connectSource&&i<def.banks.length;i++){
      connectSource(i,pipe.inputs[i]);
      if(direct)connectSource(i,direct);
    }
    pipe.out.gain.value=mix;
    pipe.out.connect(exhaust);
    exhaust.gain.value=def.drive;
    return pipe;
  }

  // 组装一台车的引擎声道：EV=纯电机谐波；内燃车=效果链（排气波导/涡轮/变速箱/纹理/限幅）。
  // 内燃声源本身是 473 的 Revforge PCM 网格（createRevforgeVoice），不经过这里的图。
  function buildEngine(c,def,dest,buffer=noiseBuf){
    const out=c.createGain();
    out.gain.value=0;
    out.connect(dest);
    if(def.electric){
      const motor=def.motorOrders.map(()=>toneVoice(c,out));
      for(const voice of motor)voice.osc.start(c.currentTime);
      return {def,out,motor,busLevel:def.bus};
    }

    const exhaust=c.createGain(),cut=c.createGain(),shape=c.createWaveShaper();
    const body=c.createBiquadFilter(),resonance=c.createBiquadFilter(),muffle=c.createBiquadFilter();
    body.type='lowshelf';body.frequency.value=def.body;body.gain.value=3;
    resonance.type=def.resonanceType??'peaking';resonance.frequency.value=def.resonance;resonance.Q.value=.8;resonance.gain.value=def.resonanceGain??3;
    muffle.type='lowpass';muffle.Q.value=.38;
    const curve=new Float32Array(513);
    for(let i=0;i<curve.length;i++)curve[i]=Math.tanh(1.65*(2*i/(curve.length-1)-1));
    shape.curve=curve;shape.oversample='2x';
    exhaust.connect(cut).connect(shape).connect(body).connect(resonance).connect(muffle).connect(out);

    const limiter=c.createOscillator(),limiterDepth=c.createGain();
    limiter.frequency.value=17;limiterDepth.gain.value=0;
    limiter.connect(limiterDepth).connect(cut.gain);limiter.start();
    const texture=noiseVoice(c,buffer,'bandpass',out,.65);
    const turbo=def.turbo?{whistle:toneVoice(c,out),air:noiseVoice(c,buffer,'bandpass',out,.72)}:null;
    turbo?.whistle.osc.start();
    const auxiliary=def.blower||def.hybrid?toneVoice(c,out):null;
    auxiliary?.osc.start();
    const gearbox=def.gearbox?toneVoice(c,out):null;
    gearbox?.osc.start();

    const pipe=connectEngineExhaust(c,def,exhaust);
    return {def,out,pipe,body,muffle,cut,limiter,limiterDepth,texture,turbo,gearbox,auxiliary,busLevel:def.bus};
  }

  function setParam(param,value,time,smoothing){
    param.setTargetAtTime(value,time,smoothing);
  }

  // 换车/换声源时旧声道淡出 0.4s 再停声（EV 电机声道与内燃效果链同一退场路径）
  function retireEngine(E){
    if(!E)return;
    retired.push({E,until:ctx.currentTime+.4});
    setParam(E.out.gain,0,ctx.currentTime,.05);
  }
  function buildLabEffects(type,dest){
    const def=ENGINE_SOUND[type];
    // 效果层给全部内燃车（不再要求 labReference——那只是 a3rally 的逐阶校准数据，不是可用性前提）：
    // 没有它，参数合成模式下就只剩烘焙波干声，涡轮啸叫/泄压、变速箱、放炮、排气共振全都不在。
    const effects=buildEngine(ctx,def,dest);
    setParam(effects.out.gain,effects.busLevel,ctx.currentTime,.045);
    return effects;
  }

  // 原地油门试听：内燃车=烘焙波声源+效果链，EV=电机声道。试听音量独立于比赛静音。
  function stopPreview(){
    if(!preview)return;
    const stopped=preview;
    preview=null;
    if(stopped.lab){
      stopped.voice?.stop();
      retireEngine(stopped.effects);
    }
    else retireEngine(stopped.voice);
    stopped.onEnd();
  }
  function pressPreview(type,onEnd,amount=1){
    if(CAR_SPECS[type]?.bicycle){stopPreview();onEnd?.();return}
    if(preview?.type===type){
      preview.amount=amount;preview.held=true;
      preview.releasedAt=null;
      preview.overrunUntil=0;
      return;
    }
    stopPreview();
    init();
    const clip={type,amount,lab:engineAudioMode(type)==='revforge',onEnd,voice:null,held:true,releasedAt:null,
      previousTime:0,rpm:CAR_SPECS[type].idleRpm,load:0,boost:0,bark:0,overrunUntil:0,lastPop:-Infinity};
    preview=clip;
    ctx.resume().then(()=>{
      if(preview!==clip)return;
      if(clip.lab){
        clip.voice=createRevforgeVoice(ctx,previewBus,type);
        clip.effects=buildLabEffects(type,previewBus);
      }
      else{
        const def=ENGINE_SOUND[type];
        clip.voice=buildEngine(ctx,def,previewBus);
        setParam(clip.voice.out.gain,clip.voice.busLevel,ctx.currentTime,.045);
      }
      clip.previousTime=ctx.currentTime;
      updatePreview(clip.previousTime);
    }).catch(()=>{if(preview===clip)stopPreview()});
  }
  function releasePreview(){
    const clip=preview;
    if(!clip?.held)return;
    clip.held=false;
    clip.releasedAt=ctx.currentTime;
    if(!clip.voice){stopPreview();return}
    const effects=clip.lab?clip.effects:clip.voice;
    if(!effects||clip.load<=.54)return;
    const def=effects.def;
    if(def.turbo&&clip.boost>.32)releaseTurbo(effects,clip.boost);
    if(def.pop&&clip.rpm>CAR_SPECS[clip.type].redline*.43){
      clip.overrunUntil=clip.releasedAt+def.pop.tail;
      if(clip.releasedAt-clip.lastPop>.075){
        pop(effects,.83);
        clip.lastPop=clip.releasedAt;
      }
    }
  }
  function updatePreview(at){
    const clip=preview;
    if(!clip?.voice)return;
    const {type,lab,voice,held,releasedAt}=clip,spec=CAR_SPECS[type],def=ENGINE_SOUND[type];
    const dt=clamp(at-clip.previousTime,0,.1);
    clip.previousTime=at;
    const previousLoad=clip.load;
    const load=clip.load=damp(previousLoad,held?clip.amount:0,held?17:25,dt);
    const target=held?lerp(spec.idleRpm,spec.redline*(def.previewRedline??.95),load):spec.idleRpm;
    const rise=clamp(.85/(def.inertia??.42),1.4,4.0);
    const nextRpm=damp(clip.rpm,target,held?rise:3.4,dt);
    // Limit free-rev coast-down without changing driving physics or idle settling.
    const rpm=clip.rpm=def.previewFallRpmPerSec
      ?Math.max(nextRpm,clip.rpm-def.previewFallRpmPerSec*dt):nextRpm;
    if(!held&&at-releasedAt>.45&&rpm<=spec.idleRpm+50&&load<.01){stopPreview();return}
    const effects=lab?clip.effects:voice;
    const rev=clamp(rpm/spec.redline,0,1);
    const pitchRpm=enginePitch(def,spec,rpm);
    if(dt>0)clip.bark=Math.max(clip.bark*Math.exp(-dt/.16),clamp((load-previousLoad)/dt/10,0,1));
    if(def.turbo){
      const [lo,hi]=def.turbo.spool;
      const pressure=smooth(clamp((pitchRpm-lo)/(hi-lo),0,1))*load;
      clip.boost=damp(clip.boost,pressure,pressure>clip.boost?1/def.turbo.time:9,dt);
    }
    const overrun=at<clip.overrunUntil?clamp((clip.overrunUntil-at)/def.pop.tail,0,1):0;
    if(overrun>0&&load<.22&&at-clip.lastPop>.07&&Math.random()<1-Math.exp(-def.pop.rate*dt)){
      pop(effects,.72*overrun+.16);
      clip.lastPop=at;
    }
    if(lab){
      const rough=clamp(.6*(1-smooth(clamp((rpm-spec.idleRpm)/1900,0,1)))*(1-load)+.55*overrun,0,1);
      voice.update(rpm,clamp(load+.3*clip.bark,0,1),0,0,(1+.35*clip.bark)*(1-.45*overrun),rough);
    }
    updateEngine(effects,ctx,{rpm:pitchRpm,rev,load,shift:0,blip:0,
      boost:clip.boost,gear:2,bark:clip.bark,overrun,limiting:0,
      low:(1-smooth(clamp((rpm-spec.idleRpm)/1900,0,1)))*(1-load),regen:def.electric&&!held ? .55*rev : 0});
  }
  function stopRetired(at){
    while(retired.length&&retired[0].until<at){
      const E=retired.shift().E;
      const oscs=[];
      if(E.motor)for(const v of E.motor)oscs.push(v.osc);
      if(E.turbo?.whistle)oscs.push(E.turbo.whistle.osc);
      if(E.auxiliary)oscs.push(E.auxiliary.osc);
      if(E.gearbox)oscs.push(E.gearbox.osc);
      if(E.limiter)oscs.push(E.limiter);
      for(const o of oscs){try{o.stop()}catch(e){}}
      try{E.texture?.src.stop()}catch(e){}
      try{E.turbo?.air.src.stop()}catch(e){}
      setTimeout(()=>{try{E.out.disconnect()}catch(e){}},120);
    }
  }

  function updateEngine(E,c,s){
    // 物理层（尤其翻滚/腾空帧）可能瞬时给出 NaN：音频在这里消毒，绝不做整帧的崩溃点
    for(const k in s)if(!Number.isFinite(s[k]))s[k]=0;
    const t=c.currentTime,def=E.def,shaft=s.rpm/60;
    if(def.electric){
      const rolling=smooth(clamp(s.rpm/1400,0,1));
      const levels=[.026+.145*s.load,.012+.055*s.load+.078*s.regen,.012+.042*s.load+.022*s.regen];
      E.motor.forEach(({osc,g},i)=>{
        setParam(osc.frequency,Math.max(12,shaft*def.motorOrders[i]),t,.010);
        setParam(g.gain,levels[i]*rolling,t,.042);
      });
      return;
    }
    const bright=clamp(s.load*(.54+.56*s.rev)+s.blip*.43,0,1);
    const bypass=def.exhaust.bypass;
    const valve=bypass?(bypass.maxOpen??1)*smooth((s.rpm-bypass.rpm)/bypass.fade)*smooth((s.load-.19)/.59):0;
    setParam(E.body.gain,lerp(def.bodyGain?.[0]??4.5,def.bodyGain?.[1]??1,bright),t,.06);
    setParam(E.muffle.frequency,(580+1400*s.rev+3200*bright+1550*valve)*(1-.19*s.boost)*(def.muffleScale??1),t,.046);
    setParam(E.texture.f.frequency,430+1750*s.rev,t,.07);
    setParam(E.texture.g.gain,def.mechanical*(.35+s.rev*.65)*(.45+.55*s.load)*(s.combustion??1),t,.055);
    setParam(E.cut.gain,1-.68*s.shift-.33*s.limiting,t,def.shiftCut??.014);
    const warning=def.revWarning;
    const nearLimit=warning?smooth((s.rpm-warning.from)/(warning.to-warning.from)):0;
    if(warning)setParam(E.limiter.frequency,lerp(17,warning.hz,nearLimit),t,.022);
    setParam(E.limiterDepth.gain,Math.max(.25*s.limiting,.15*nearLimit*s.load),t,.017);
    if(E.turbo){
      const {whistle,air}=E.turbo,[p0,p1]=def.turbo.pitch;
      setParam(whistle.osc.frequency,lerp(p0,p1,.73*s.boost+.27*s.rev),t,.074);
      setParam(whistle.g.gain,def.turbo.gain*s.boost**1.65*(.45+.55*s.load),t,.058);
      setParam(air.f.frequency,680+1200*s.boost,t,.07);
      setParam(air.g.gain,(def.turbo.airGain??.13)*s.boost*s.load,t,.06);
    }
    if(E.auxiliary){
      // Belt-driven whine follows crank speed. Electric drive follows road speed.
      const frequency=def.blower?shaft*12:175+Math.min(s.speed??0,32)*22;
      const level=def.blower?.039*s.rev*s.load:.026*s.load*(1-(s.combustion??1));
      setParam(E.auxiliary.osc.frequency,frequency,t,.041);
      setParam(E.auxiliary.g.gain,level,t,.072);
    }
    if(E.gearbox){
      setParam(E.gearbox.osc.frequency,Math.max(20,shaft*(8+s.gear*1.5)),t,.045);
      setParam(E.gearbox.g.gain,s.gear>0?def.gearbox*s.rev*(.39+.61*s.load):0,t,.042);
    }
    E.pipe.update(s.load,s.rev,t,valve);
  }
  // 一次性噪声爆发（放炮 / 泄压阀）
  function burst(dest,type,f,q,gain,attack,decay){const s=ctx.createBufferSource();s.buffer=noiseBuf;s.loop=true;const f1=ctx.createBiquadFilter();f1.type=type;f1.frequency.value=f;f1.Q.value=q;const g=ctx.createGain(),t=ctx.currentTime;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+attack+decay);s.connect(f1).connect(g).connect(dest);s.start(t,Math.random()*1.5);s.stop(t+attack+decay+.05)}
  function pop(E,amount){
    const {gain,band}=E.def.pop;
    const level=gain*amount*(.52+.48*Math.random());
    const frequency=lerp(band[0],band[1],Math.random());
    // 排气声直接打进管路：带排气的共振与颜色（原设计 popSend + popDirect 的分法）
    for(const inp of E.pipe.inputs){
      burst(inp,'lowpass',frequency,.92,level*(.9/E.pipe.inputs.length),.0025,.041+.064*Math.random());
      burst(inp,'bandpass',frequency*4.8,.76,level*(.5/E.pipe.inputs.length),.0018,.018+.04*Math.random());
    }
    // 干声：爆破音的"裂"走直达路径——管子是低通，高频细节全靠它
    burst(E.out,'bandpass',frequency*4.8,.76,level*.4,.0015,.02+.03*Math.random());
  }

  function releaseTurbo(E,pressure){
    const {pitch,release}=E.def.turbo;
    if(!release)return;
    burst(E.out,'bandpass',pitch[0]+1450,.68,release*pressure,.008,.09+.15*pressure);
  }

  // 音高映射：在怠速、红线、断油三个时刻对齐声源原型的音高。pitchRpm 存的是"该时刻的音高"
  // 而非机械转速（e90 机械红线 7000 / 音高锚 6900），分段边界仍按模拟车规格——只换听感，
  // 换挡时机不变。离线渲染（renderOffline）与实时（update）共用本函数，两路同口径
  function enginePitch(def,spec,rpm){
    if(!def.pitchRpm)return rpm;
    const [pIdle,pRed,pLim]=def.pitchRpm;
    if(rpm<spec.idleRpm)return pIdle*rpm/spec.idleRpm;
    if(rpm<=spec.redline)return lerp(pIdle,pRed,(rpm-spec.idleRpm)/(spec.redline-spec.idleRpm));
    return lerp(pRed,pLim,clamp((rpm-spec.redline)/(spec.maxRpm-spec.redline),0,1));
  }

  // 与游戏共用合成图，以固定工况离线检查效果链电平（涡轮/排气/变速箱层）。内燃声源在
  // 同时渲染 Revforge 网格与车型效果链。
  async function renderOffline(type,rpm,throttle,pressure=0,seconds=1.6){
    const rate=44100,ctx=new OfflineAudioContext(1,Math.ceil(rate*seconds),rate);
    const def=ENGINE_SOUND[type],spec=CAR_SPECS[type];
    if(def.electric)return{path:'ev',dbFS:null,pitchRpm:rpm};
    const E=buildEngine(ctx,def,ctx.destination,noiseBuffer(ctx));
    E.out.gain.value=E.busLevel;
    const voice=createRevforgeVoice(ctx,ctx.destination,type);
    voice.update(rpm,throttle);
    const rev=clamp(rpm/spec.redline,0,1);
    // 与 update() 同口径的怠速量：怠速散布大、上转后收拢
    const idle=(1-smooth(clamp((rpm-spec.idleRpm)/1900,0,1)))*(1-throttle);
    const pitchRpm=enginePitch(def,spec,rpm);
    updateEngine(E,ctx,{rpm:pitchRpm,rev,load:throttle,boost:pressure,shift:0,blip:0,regen:0,
      limiting:0,gear:2,bark:0,overrun:0,low:idle});
    const data=(await ctx.startRendering()).getChannelData(0),from=Math.floor(data.length*.42);
    let peak=0,sum=0;
    for(let i=from;i<data.length;i++){peak=Math.max(peak,Math.abs(data[i]));sum+=data[i]**2}
    const rms=Math.sqrt(sum/(data.length-from));
    return{peak:+peak.toFixed(3),rms:+rms.toFixed(4),dbFS:rms?+(20*Math.log10(rms)).toFixed(1):null,pitchRpm,
      path:'revforge',
      pipe:{bankF:E.pipe.banks.map(b=>+b.f0.toFixed(1)),collectorF:+E.pipe.col.f0.toFixed(1),
        notches:E.pipe.muf.notches.map(f=>+f.toFixed(1))}};
  }
  function init(){if(ctx)return;const AC=window.AudioContext||window.webkitAudioContext;
    // 显式请求交互级低延迟输出（默认即 interactive，写明以防个别浏览器/设备落到 playback 大缓冲）；
    // 老 webkitAudioContext 不接受选项字典时回退无参构造。剩余固定延迟取决于输出设备（蓝牙耳机等）。
    try{ctx=new AC({latencyHint:'interactive'})}catch(e){ctx=new AC()}
    master=ctx.createGain();master.gain.value=eff();
    // 限幅器：放炮 + 全油门叠加时防止削波
    const lim=ctx.createDynamicsCompressor();lim.threshold.value=-6;lim.knee.value=4;lim.ratio.value=12;lim.attack.value=.003;lim.release.value=.12;master.connect(lim).connect(ctx.destination);
    previewBus=ctx.createGain();previewBus.gain.value=SILENT?0:.58;previewBus.connect(lim);
    noiseBuf=noiseBuffer(ctx);
    // 预建的常驻声道只剩 EV 电机（内燃车的 labVoice/labEffects 按需建、换车时退场）
    for(const k in ENGINE_SOUND)if(ENGINE_SOUND[k].electric)bus[k]=buildEngine(ctx,ENGINE_SOUND[k],master,noiseBuf);
    const mk=(filter,buffer=noiseBuf,q)=>noiseVoice(ctx,buffer,filter,master,q);
    road=mk('bandpass');wind=mk('lowpass');wind.f.Q.value=1;
    skid=mk('bandpass',noiseBuf,.9);skid.f.frequency.value=950;
    softRoad=mk('lowpass');
    gravelGrain=mk('bandpass',gravelGrainBuffer(ctx),.62);
    // 浏览器自动播放策略：首次用户交互后再恢复音频上下文（暂停态除外）
    const kick=()=>{if(ctx&&ctx.state==='suspended'&&(!game.race||game.race.state!=='paused'))ctx.resume()};addEventListener('pointerdown',kick,{once:true,capture:true});addEventListener('keydown',kick,{once:true,capture:true});
  }
  function update(speed,rpm,throttle,slip,active,gear=1,shifting=false,brake=0){
    if(!ctx)return;
    const now=performance.now()/1000,dt=clamp(now-(lastT||now),0,.05);lastT=now;
    const at=ctx.currentTime,co=game.car||{},type=co.type||settings.car||'c6z06';
    stopRetired(at);
    updatePreview(at);
    if(game.race?.state==='title')return;
    const cycle=CAR_SPECS[type]?.bicycle;
    const useLab=!cycle&&engineAudioMode(type)==='revforge';
    const def=ENGINE_SOUND[type]||ENGINE_SOUND.c6z06,spec=CAR_SPECS[type]||CAR_SPECS.c6z06;
    if(cur!==type||!!labVoice!==useLab){
      if(cur!==type){
        cur=type;
        boost=load=overrunUntil=lastPop=releaseUntil=0;
        liftArmed=prevShift=false;
      }
      labVoice?.stop();
      labVoice=useLab?createRevforgeVoice(ctx,master,type):null;
      retireEngine(labEffects);
      labEffects=useLab?buildLabEffects(type,master):null;
      for(const key in bus)setParam(bus[key].out.gain,key===type&&!useLab?bus[key].busLevel:0,at,.075);
    }
    if(cycle){
      const v=active?clamp(Math.abs(speed)/14,0,1.2):0;
      const rolling=co.rb?.travel?.some(d=>d>0)?v:0;
      const rough=co.surface==='gravel'||co.surface==='grass';
      setParam(wind.f.frequency,300+950*v,at,.12);
      setParam(wind.g.gain,.052*v*v,at,.1);
      setParam(road.f.frequency,rough?470:730,at,.08);
      setParam(road.g.gain,rolling*.036,at,.09);
      setParam(softRoad.g.gain,0,at,.06);
      setParam(skid.g.gain,rolling*brake*.017,at,.05);
      setParam(gravelGrain.f.frequency,1200+510*v,at,.1);
      setParam(gravelGrain.src.playbackRate,.62+.68*v,at,.09);
      setParam(gravelGrain.g.gain,rough?rolling*.06:0,at,.07);
      return;
    }
    const effects=useLab?labEffects:bus[type];
    const rpmV=active?(co.rpmVal??rpm*spec.maxRpm):spec.idleRpm;
    let pitchRpm=enginePitch(def,spec,rpmV);
    const rev=clamp(rpmV/spec.redline,0,1.06),spd=Math.abs(speed);
    const drive=active?clamp(throttle,0,1):0;
    // Approximate a power split acoustically, keeping wheel physics unchanged.
    const combustion=def.hybrid?smooth(clamp(Math.max((spd-4)/9,(drive-.17)/.37),0,1)):1;
    if(def.hybrid){
      const target=lerp(spec.idleRpm,spec.redline*.92,clamp(load*.85+spd*.008,0,1));
      effects.motorRpm=damp(effects.motorRpm??spec.idleRpm,target,4,dt);
      pitchRpm=effects.motorRpm;
    }
    const progress=shifting&&!def.hybrid?clamp(co.shiftT/(spec.shiftTime||.1),0,1):0;
    const up=co.shiftDir>0,shift=up?smooth(progress):0,blip=up?0:smooth(progress);
    const startedShift=active&&shifting&&!prevShift;
    const lifted=active&&liftArmed&&drive<.18;
    if(drive>.54)liftArmed=true;
    else if(lifted||!active)liftArmed=false;
    prevShift=active&&shifting;
    if(!active)overrunUntil=0;

    // 用转速和油门决定负载，切挡时快速卸载，重新踩油门时再充实进排气声。
    const demand=drive*(1-.84*shift);
    load=damp(load,demand,demand>load?17:shift>0?68:25,dt);
    // 油门突踩的"吠声"：负荷升率越陡越吠，指数回落（Engine_Sim 的 bark）
    if(dt>0)bark=Math.max(bark*Math.exp(-dt/.16),clamp((load-prevLoad)/dt/10,0,1));
    prevLoad=load;
    const idle=def.electric?0:(1-smooth(clamp((rpmV-spec.idleRpm)/1900,0,1)))*(1-load);
    if(def.turbo){
      const [lo,hi]=def.turbo.spool; // spool 阈值按声学转速域标定（与音高同域，见 enginePitch）
      const spin=smooth(clamp((pitchRpm-lo)/(hi-lo),0,1));
      const pressure=spin*(.14+.86*drive)*(1-.45*shift);
      if(effects&&(lifted||startedShift&&up)&&boost>.32&&at>=releaseUntil){
        releaseTurbo(effects,boost);
        releaseUntil=at+.18;
      }
      boost=damp(boost,pressure,pressure>boost?1/def.turbo.time:9,dt);
    }
    const overrunAmt=at<overrunUntil?clamp((overrunUntil-at)/def.pop.tail,0,1):0;

    // 回火只在收油或带负载的升挡后短暂出现；拉力车的防迟滞爆声更明显。
    if(effects&&def.pop&&active){
      const event=rev>.43&&spd>5&&(lifted||startedShift&&up&&drive>.44);
      if(event){
        overrunUntil=at+def.pop.tail;
        if(at-lastPop>.075){pop(effects,lifted?.83:1);lastPop=at}
      }
      if(drive>.28&&!shifting)overrunUntil=0;
      if(at<overrunUntil&&drive<.22&&at-lastPop>.07&&Math.random()<1-Math.exp(-def.pop.rate*dt)){
        pop(effects,.72*overrunAmt+.16);
        lastPop=at;
      }
    }
    const limiting=!def.electric&&drive>.72&&!shifting
      ?smooth((rpmV-(def.limiterBand?spec.maxRpm-def.limiterBand:spec.redline))/
        (def.limiterBand??Math.max(1,spec.maxRpm-spec.redline))):0;
    if(labVoice){
      // 参数合成直接用本帧油门请求；音频线程上的声源过渡已负责平滑。
      // 涡轮/变速箱等效果层仍使用各自的负载及增压响应（updateEngine）。
      const voiceLoad=demand*(1+.11*boost)+.15*blip;
      // rough=循环间抖动的加强口径：怠速低负载为主，断油/收油回火叠加
      const rough=clamp((def.diesel?.94:.6)*idle+.5*limiting+.55*overrunAmt,0,1);
      labVoice.update(rpmV,clamp(voiceLoad+.3*bark,0,1),shift,limiting,combustion*(1+.35*bark)*(1-.45*overrunAmt),rough);
    }
    if(effects)updateEngine(effects,ctx,{
      rpm:pitchRpm,rev,load,boost,shift,blip,gear,combustion,speed:spd,
      bark,overrun:overrunAmt,low:idle,
      regen:def.electric&&active?clamp(brake*.85+(1-drive)*.13,0,1):0,
      limiting
    });
    // 风噪随车速平方增长，高速封顶。四轮离地时风噪继续，胎噪淡出。
    const sn=clamp(spd/70,0,1);
    setParam(wind.f.frequency,250+900*sn,at,.1);
    setParam(wind.g.gain,active ? .075*sn*sn : 0,at,.1);
    const travel=co.rb?.travel;
    const grounded=active&&(!travel||travel.some(x=>x>0));
    const surface=ROAD_SOUND[co.surface]||ROAD_SOUND.tarmac,gravel=co.surface==='gravel';
    const vn=clamp(spd/45,0,1.2);
    // slip 包含正常转弯的横向速度和驱动轮空转。随车速提高侧滑门槛，慢速挪车时淡出。
    const groundSpeed=grounded?Math.hypot(spd,co.lateral||0):0;
    const slipThreshold=Math.max(.8,.04*spd);
    const scrub=smooth((groundSpeed-.5)/5)*smooth(((slip||0)-slipThreshold)/3.2);
    const motion=grounded ? (gravel?smooth((groundSpeed-.6)/26):vn) : 0;
    // 泥草与硬路用独立滤波器交叉淡化，避免跨路肩时旧增益瞬间套到新滤波器上。
    const filter=surface.lowpass?softRoad.f:road.f;
    setParam(filter.frequency,surface.hz+(gravel?260*vn:0),at,.08);
    setParam(filter.Q,surface.q,at,.08);
    const roll=motion*(surface.roll+(gravel ? .008*scrub : 0));
    setParam(road.g.gain,surface.lowpass?0:roll,at,.08);
    setParam(softRoad.g.gain,surface.lowpass?roll:0,at,.08);
    setParam(skid.g.gain,surface.skid*scrub,at,.05);
    // 碎石打滑时增强颗粒擦碰声。
    setParam(gravelGrain.f.frequency,1150+420*vn,at,.12);
    setParam(gravelGrain.src.playbackRate,.7+.48*vn,at,.12);
    setParam(gravelGrain.g.gain,gravel?motion*(.11+.07*scrub):0,at,.065);
  }
  return{resume(){init();ctx.resume();master.gain.setTargetAtTime(eff(),ctx.currentTime,.05)},update,
    pressPreview,releasePreview,stopPreview,isPreviewing:()=>!!preview,previewThrottleHeld:()=>!!preview?.held,
    horn(){
      init();
      for(const hz of [392,494]){
        const tone=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
        tone.type='sawtooth';tone.frequency.value=hz;
        gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.032,now+.015);
        gain.gain.setTargetAtTime(0,now+.24,.025);
        tone.connect(gain).connect(master);tone.start(now);tone.stop(now+.4);
      }
    },
    beep(freq=700,duration=.12){
      init();
      const o=ctx.createOscillator(),g=ctx.createGain(),at=ctx.currentTime;
      o.frequency.value=freq;
      g.gain.setValueAtTime(0,at);
      g.gain.linearRampToValueAtTime(.055,at+.004);
      g.gain.exponentialRampToValueAtTime(.0001,at+duration);
      o.connect(g).connect(master);o.start(at);o.stop(at+duration);
    },
    pause(){if(ctx)ctx.suspend()},volume(){if(ctx)master.gain.setTargetAtTime(eff(),ctx.currentTime,.05)},
    // 标定/探针口：_state 看当前声道与增压态，_render 以固定工况离线渲染效果链
    _state(){const v=labVoice||(preview&&preview.lab?preview.voice:null);
      return{type:cur,mode:cur?engineAudioMode(cur):null,boost:+boost.toFixed(3),load:+load.toFixed(3),ctx:ctx?ctx.state:null,
      jitter:v?{fc:+(v.fc||0).toFixed(1),sig:+(v.sig||0).toFixed(3)}:null,
      preview:preview?{type:preview.type,lab:preview.lab,held:preview.held,rpm:preview.rpm}:null}},
    _render:renderOffline}}
