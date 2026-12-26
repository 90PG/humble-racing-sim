// 主循环真实帧间隔 FPS/调试面板：最近 60 秒折线 + 卡顿计数 + 渲染/内存/流加载/车辆遥测 + 事件标记线。
// 默认隐藏（不常驻干扰画面）：F3 或 __RALLY.debug.toggle() 开关，?fps=1 开机即显，?fps=0 彻底禁用（零开销）。
// 自适应降档挂在 250ms 采样上，与面板可见性无关——面板关着也会照常降档。
// __RALLY.debug.mark(标签) 在折线上画一条事件竖线（60s 出窗）：传送/换段后看帧尖峰对时用。
import {t} from '../../infrastructure/i18n/index.mjs';
// React to sustained missed refreshes before the slower quality fallback.
// Only change the 3D framebuffer. HUD layout, traffic and shadows stay intact.
export function fitRoamResolution(game,samples,now,lastChange){
  const {renderer,post,track,race}=game;
  if(track?.nation!=='nz'||race?.state!=='racing'||!renderer||!post)return lastChange;
  const ratio=renderer.getPixelRatio();
  if(ratio<=.8)return lastChange;
  if(now-lastChange<2500)return lastChange;
  let late=0,frames=0,duration=0;
  for(let i=samples.length-1;i>=0&&samples[i].t>now-1250;i--){
    if(samples[i].dt>=250)continue;
    duration+=samples[i].dt;
    frames++;
    if(samples[i].dt>24)late++;
  }
  // At 15 FPS the entire window contains fewer than 20 frames.
  const sustained=frames>=5&&duration>=950&&late>=frames*.6;
  if(!sustained&&(frames<25||late<4||late<frames*.05))return lastChange;
  if(ratio<=1&&(!sustained||duration/frames<30))return lastChange;
  renderer.setPixelRatio(ratio<=1?.8:ratio>1.4&&!sustained?1.35:1);
  post.resize();
  return now;
}

export function makeFpsMeter({game,params,applyQuality,toggleRoads,getStream,isSafari=false,host=globalThis}){
  const {document,performance}=host;
  const {settings}=game;
  const noop={tick(){},time:(n,f)=>f(),toggle(){},show(){},hide(){},mark(){}};
  if(params.get('fps')==='0'||typeof document==='undefined'||!document.createElement)return noop;
  const box=document.createElement('div'),canvas=document.createElement('canvas'),ctx=canvas.getContext&&canvas.getContext('2d');
  if(!ctx)return noop;
  const W=236,H=84;canvas.width=W;canvas.height=H;
  box.style.cssText='position:fixed;right:10px;bottom:170px;width:248px;background:rgba(9,13,18,.82);color:#dbe4ec;border:1px solid rgba(255,255,255,.16);border-radius:6px;padding:6px 7px;z-index:70;pointer-events:none;font:11px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;box-shadow:0 4px 16px rgba(0,0,0,.25)';
  box.innerHTML='<div id="fps-title" style="color:#f4c96b;font-weight:700;margin-bottom:2px">FPS</div><div id="fps-sub" style="opacity:.85;margin-bottom:3px"></div><div id="fps-tele" style="opacity:.85;margin-top:3px;white-space:pre"></div><div id="fps-scene" style="opacity:.85;margin-top:2px;white-space:pre"></div><div id="fps-slow" style="opacity:.75;margin-top:2px;font-size:10px"></div>';
  box.appendChild(canvas);document.body.appendChild(box);
  const title=box.querySelector('#fps-title'),sub=box.querySelector('#fps-sub'),tele=box.querySelector('#fps-tele'),sceneEl=box.querySelector('#fps-scene'),slow=box.querySelector('#fps-slow'),samples=[],marks=[],bucketMs=250,windowMs=60000,timings={};
  const mini=params.get('fps')==='mini';
  if(mini){
    box.id='fps-mini';
    box.replaceChildren(title);
    box.style.width='auto';
    box.style.right='calc(env(safe-area-inset-right, 0px) + 10px)';
    box.style.bottom='50%';
    title.style.marginBottom='0';
  }
  let last=performance.now(),lastDraw=last,lastReset=last,lastScan=0,sceneInfo='',shown=mini||params.get('fps')==='1',slowMs=0;
  box.style.display=shown?'block':'none';
  const setShow=v=>{shown=v;box.style.display=shown?'block':'none'};
  const kfmt=n=>n>=1e4?Math.round(n/1000)+'k':n>=1000?(n/1000).toFixed(1)+'k':String(Math.round(n));
  // 场景/流加载计数：全场景遍历 0.5Hz 且只在面板显示时跑（几千节点的城市图遍历不能每 250ms 来一遍）
  const scanScene=now=>{
    lastScan=now;
    if(!game.scene){sceneInfo='';return}
    let obj=0,mesh=0,vis=0;game.scene.traverse(o=>{obj++;if(o.isMesh){mesh++;if(o.visible)vis++}});
    const S=getStream();
    sceneInfo=t('fps.scene',{obj:kfmt(obj),mesh:kfmt(mesh),vis:kfmt(vis),stream:S?t('fps.scene.stream',{tiles:S.tiles.size,queue:S.chunks.size,jobs:S.jobs.length}):''});
  };
  const draw=now=>{
    const dts=samples.map(s=>s.dt);if(!dts.length)return;
    const avg=dts.reduce((a,b)=>a+b,0)/dts.length;
    const minFps=1000/dts.reduce((max,dt)=>Math.max(max,dt),0),avgFps=1000/avg;
    const cur=dts[dts.length-1],over25=dts.filter(x=>x>25).length,over50=dts.filter(x=>x>50).length;
    title.textContent=`FPS ${(1000/cur).toFixed(1)} · ${cur.toFixed(1)}ms · Q:${settings.quality}${isSafari?'·Safari':''} · ${host.BUILD?.hash||''}`;
    sub.textContent=`avg ${avgFps.toFixed(1)} · min ${minFps.toFixed(1)} · >25ms ${over25} · >50ms ${over50} · NaN ${host.__nanRecoveries||0}`;
    if(now-lastReset>5000){for(const k of Object.keys(timings))delete timings[k];lastReset=now}
    slow.textContent=t('fps.slow')+Object.entries(timings).map(([k,s])=>({k,max:s.max,avg:s.sum/s.n})).sort((a,b)=>b.max-a.max).slice(0,3).map(x=>`${x.k} ${x.max.toFixed(1)}ms`).join(' · ');
    // 车辆遥测：速度/挡位/转速/踏板/滑移/路面/胎温磨耗/盘温/天气/位置（口径与 HUD 一致）
    if(game.car){
      const weather=game.weather;
      const st=game.input.state,ts=game.car.tyreState,wear=ts?Math.round(Math.max(...ts.wear)*100):0,tF=ts?Math.round((ts.t[0]+ts.t[1])/2):0,tR=ts?Math.round((ts.t[2]+ts.t[3])/2):0,bT=game.car.brakeT;
      const sp=game.car.spec||{},kmh=Math.abs(game.car.speed)*3.6,gear=game.car.gear===-1?'R':game.car.gear===0?'N':sp.electric?'D':String(game.car.gear),rpm=Math.round(game.car.rpmVal||0);
      tele.textContent=t('fps.tele.car',{kmh:kmh.toFixed(0),gear,rpm,thr:st.throttle.toFixed(1),brk:st.brake.toFixed(1),str:st.steer.toFixed(2),hb:st.handbrake?(sp.bike&&!sp.bicycle?' '+t('touch.rearBrake'):t('fps.tele.hb')):''})
        +'\n'+t('fps.tele.tyres',{slip:(+game.car.slip).toFixed(1),surf:game.car.surface||'',tF,tR,wear,disc:bT?t('fps.tele.disc',{f:Math.round(bT[0]),r:Math.round(bT[1])}):'',wx:weather?t('fps.tele.wx',{temp:Math.round(weather.temp),wet:(weather.wet||0).toFixed(1)}):''})
        +(sp.bike?'\n'+t('fps.tele.bike',{bank:(-(game.car.rb?.bank||0)*57.29578).toFixed(1),tgt:(-(game.car.rb?.targetRoll||0)*57.29578).toFixed(1),
          slip:((game.car.rearSlip||0)*57.29578).toFixed(1),
          rider:(game.car.rb?.bodyX??game.car.rb?.riderLeanX??0).toFixed(2),leanY:(game.car.rb?.bodyY??game.car.riderLean?.y??0).toFixed(1)}):'')
        +'\n'+t('fps.tele.pos',{x:game.car.position.x.toFixed(0),z:game.car.position.z.toFixed(0),idx:game.track?` · idx ${game.car.trackIndex|0}`:''});
    }else tele.textContent='';
    // 渲染/内存：draw call、三角形、几何/纹理/程序数、缓冲尺寸与像素比、JS 堆（Chromium 才有）
    const r=game.renderer,info=r?.info;
    if(r&&info){
      const buf=r.domElement,pr=r.getPixelRatio?r.getPixelRatio():1,mem=info.memory,heap=performance.memory;
      sceneEl.textContent=t('fps.render',{calls:info.render.calls,tri:kfmt(info.render.triangles),geo:kfmt(mem.geometries),tex:kfmt(mem.textures),prog:info.programs?` prog ${info.programs.length}`:''})
        +`\nbuf ${buf.width}×${buf.height}@${pr}${heap?` · heap ${(heap.usedJSHeapSize/1048576).toFixed(0)}MB`:''}`
        +(sceneInfo?`\n${sceneInfo}`:'');
    }else sceneEl.textContent=sceneInfo;
    // 折线图：帧间隔桶线 + 25/50ms 参考线 + 事件标记竖线
    ctx.clearRect(0,0,W,H);ctx.fillStyle='rgba(255,255,255,.04)';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='rgba(255,255,255,.10)';ctx.lineWidth=1;
    for(const y of [14,42,70]){ctx.beginPath();ctx.moveTo(0,y+.5);ctx.lineTo(W,y+.5);ctx.stroke()}
    ctx.strokeStyle='rgba(244,201,107,.55)';ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(0,70-25/60*56);ctx.lineTo(W,70-25/60*56);ctx.stroke();
    ctx.strokeStyle='rgba(255,110,90,.55)';ctx.beginPath();ctx.moveTo(0,70-50/60*56);ctx.lineTo(W,70-50/60*56);ctx.stroke();ctx.setLineDash([]);
    const buckets=new Array(Math.ceil(windowMs/bucketMs)).fill(0),counts=new Array(buckets.length).fill(0);
    for(const s of samples){const i=Math.max(0,Math.min(buckets.length-1,Math.floor((s.t-(now-windowMs))/bucketMs)));buckets[i]+=s.dt;counts[i]++}
    ctx.beginPath();let started=false;
    for(let i=0;i<buckets.length;i++){if(!counts[i])continue;const v=Math.min(60,buckets[i]/counts[i]),x=i/(buckets.length-1)*W,y=70-v/60*56;if(!started){ctx.moveTo(x,y);started=true}else ctx.lineTo(x,y)}
    ctx.strokeStyle='#7fd4ff';ctx.lineWidth=1.5;ctx.stroke();
    ctx.font='9px ui-monospace,monospace';
    for(const m of marks){const x=Math.round((m.t-(now-windowMs))/windowMs*W);if(x<0||x>W)continue;
      ctx.strokeStyle='rgba(255,110,90,.8)';ctx.lineWidth=1;ctx.setLineDash([2,2]);ctx.beginPath();ctx.moveTo(x+.5,12);ctx.lineTo(x+.5,70);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#ff8a76';ctx.fillText(m.label,Math.min(x+2,W-ctx.measureText(m.label).width),20)}
    ctx.fillStyle='rgba(219,228,236,.55)';ctx.fillText('60s',4,9);ctx.fillText('50ms',W-28,70-50/60*56-2);ctx.fillText('25ms',W-28,70-25/60*56-2);
  };
  // 250ms 采样：自适应降档（与可见性无关）+ 面板显示时的绘制与场景扫描
  const adaptive=params.get('adaptive')!=='0';
  let lastChange=last,pressure=0;
  const sample=(now,elapsed)=>{
    const cutoff=now-windowMs;
    let expired=0;
    while(expired<samples.length&&samples[expired].t<cutoff)expired++;
    if(expired)samples.splice(0,expired);
    while(marks.length&&marks[0].t<cutoff)marks.shift();
    if(adaptive){
      lastChange=fitRoamResolution(game,samples,now,lastChange);
      let duration=0,count=0;
      for(let i=samples.length-1;i>=0&&samples[i].t>now-5000;i--){
        if(samples[i].dt>=(game.track?.nation==='nz'?250:150))continue;
        duration+=samples[i].dt;
        count++;
      }
      if(game.track?.nation==='nz'&&(count>30||count>=5&&duration>=1000)&&elapsed<1000){
        const mean=duration/count;
        pressure=Math.min(2000,Math.max(0,pressure+(mean>18?elapsed:mean<17?-elapsed*.5:0)));
        if(pressure>=1500)game.reduceDistance=true;
        if(pressure===0)game.reduceDistance=false;
      }else{pressure=0;game.reduceDistance=false}
      if(count&&duration/count>25&&elapsed<1000)slowMs+=elapsed;
      else slowMs=0;
      if(slowMs>=3000){
        const lower={high:'medium',medium:'low'}[settings.quality];
        if(lower){
          settings.quality=lower;
          // A quality downgrade must not undo a smaller driving framebuffer.
          applyQuality(game.track?.nation==='nz'?game.renderer?.getPixelRatio():undefined);
          game.race?.message?.(t('fps.slowdown',{q:lower}),2.5);
        }
        slowMs=0;
      }
    }
    if(shown&&mini){
      let count=0,ms=0;
      for(let i=samples.length-1;i>=0&&samples[i].t>now-1000;i--){
        ms+=samples[i].dt;
        count++;
      }
      if(ms)title.textContent=Math.round(1000*count/ms)+' FPS';
    }else if(shown){if(now-lastScan>2000)scanScene(now);draw(now)}
  };
  host.addEventListener('keydown',e=>{if(e.code==='F3'){e.preventDefault();setShow(!shown)}else if(e.code==='F4'){e.preventDefault();toggleRoads()}});
  return {
    tick(now){
      const dt=now-last;
      last=Math.max(last,now);
      if(dt>0&&dt<60000)samples.push({t:now,dt});
      if(now-lastDraw>=250){
        const elapsed=now-lastDraw;
        lastDraw=now;
        sample(now,elapsed);
      }
    },
    time(name,fn){
      const t0=performance.now();
      try{return fn()}
      finally{
        const d=performance.now()-t0;
        const s=timings[name]??={n:0,sum:0,max:0};
        s.n++;
        s.sum+=d;
        if(d>s.max)s.max=d;
      }
    },
    toggle(){setShow(!shown)},
    show(){setShow(true)},
    hide(){setShow(false)},
    get shown(){return shown},
    mark(label){marks.push({t:performance.now(),label:String(label??'').slice(0,10)||t('fps.mark')})}
  };
}
