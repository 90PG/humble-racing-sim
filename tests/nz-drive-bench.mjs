// Run with Playwright and its full Chromium browser installed beside this file.
// node nz-drive-bench.mjs path/to/stage-wellington out-dir [seconds] [city:traffic:light ...]
// IMAGERY=1 IMAGERY_DELAY_MS=2000 HIGHWAY_KMH=200 node nz-drive-bench.mjs site out 300 highway:busy:day
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {createReadStream,mkdirSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {cpus} from 'node:os';

const [site,out,seconds='30',...cases]=process.argv.slice(2);
const spots={
  wellington:['wellington',-41.286,174.776],
  christchurch:['canterbury',-43.5321,172.6362],
  auckland:['auckland',-36.8483,174.7633],
  hutt:['wellington',-41.2136,174.9066],
  makara:['wellington',-41.272,174.710],
  highway:['wellington',-41.241,174.819],
  lambton:['wellington',-41.280619,174.775813],
  cecil:['wellington',-41.261919,174.774695],
  roundabout:['wellington',-41.220665,174.807793],
  tunnel:['wellington',-41.287542,174.756223],
};
const root=resolve(site);
mkdirSync(out,{recursive:true});
function localFile(url){
  const path=decodeURIComponent(new URL(url,'http://localhost').pathname);
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  return file.startsWith(root+sep)?file:null;
}
const server=createServer((req,res)=>{
  const file=localFile(req.url);
  if(!file){res.writeHead(403);res.end();return}
  if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return}
  res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream');
  createReadStream(file).on('error',()=>{res.writeHead(404);res.end()}).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:process.env.CHANNEL||'chromium',args:['--enable-gpu','--use-angle=metal']});

function startDrive(){
  if(typeof parkedCarGeometry!=='undefined'||!CAR_ORDER.every(t=>CAR_PROTO[t]&&CAR_SHAPES[t]&&game.car.models[t])||
     game.traffic?.cars.some(c=>!CAR_ORDER.includes(c.type)))throw Error('unregistered vehicle');
  const {track,car}=game,s=track.samples[car.trackIndex],gl=game.renderer.getContext();
  const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  const fx=Math.sin(car.yaw),fz=Math.cos(car.yaw);
  const choices=citySamplesNear(s.p.x,s.p.z,1550,[]).map(i=>{
    const p=track.samples[i].p,x=p.x-s.p.x,z=p.z-s.p.z;
    return {i,p,score:x*fx+z*fz-1.7*Math.abs(x*fz-z*fx)};
  }).filter(g=>g.score>190).sort((a,b)=>b.score-a.score);
  const goal=choices.find(g=>cityNavPath(car.trackIndex,g.i)?.length>1);
  if(!goal)throw Error('No forward route');
  const t=performance.now();
  navSetTarget(goal.p.x,goal.p.z,'Drive',false,-1,goal.p.y,goal.i);
  if(!nav.active)throw Error('Navigation failed');
  const planMs=performance.now()-t;
  setDriveMode(false,false);
  return {renderer,planMs,hash:window.BUILD?.hash,road:track.roads[s.road].label,
    origin:car.trackIndex,goal:goal.i,length:nav.cum.at(-1),quality:settings.quality,
    buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],traffic:settings.traffic};
}

// Rendering stress run. Replace the player's physics step so navigation,
// streaming and the camera see one position, including on a window change.
function followHighway(kmh){
  const car=game.car,p=car.position;
  let points,distance,i;
  updateCar=function(dt){
    if(!nav.active)return;
    const {cum,route}=nav;
    if(points!==nav.points){
      points=nav.points;
      let best=Infinity;
      for(let k=1;k<points.length&&cum[k-1]<500;k++){
        const a=points[k-1],b=points[k],x=b.x-a.x,z=b.z-a.z;
        if(cum[k]===cum[k-1])continue;
        const u=Math.min(1,Math.max(0,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1)));
        const error=(a.x+x*u-p.x)**2+(a.z+z*u-p.z)**2+4*(a.y+(b.y-a.y)*u-p.y)**2;
        if(error<best){
          best=error;i=k;
          distance=cum[k-1]+u*(cum[k]-cum[k-1]);
        }
      }
      if(!Number.isFinite(best))throw Error('No usable navigation segment');
    }
    distance+=dt*kmh/3.6;
    while(i<points.length&&cum[i]<=distance)i++;
    if(i>=points.length){car.speed=0;return}
    const a=points[i-1],b=points[i],u=(distance-cum[i-1])/(cum[i]-cum[i-1]);
    p.set(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u,a.z+(b.z-a.z)*u);
    car.yaw=Math.atan2(b.x-a.x,b.z-a.z);
    car.pitch=-Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z));
    car.roll=0;car.refY=p.y;
    if(car.rb){
      car.root.rotation.set(car.pitch,car.yaw,0,'YXZ');
      car.root.quaternion.toArray(car.rb.q);
      p.toArray(car.rb.p);
    }
    car.speed=kmh/3.6;
    car.trackIndex=route[u<.5?i-1:i];
  };
}

async function startHighway(){
  const gl=game.renderer.getContext();
  const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  const t=performance.now();
  await navSetTarget(174967,-515914,'Sky Tower',false,-1,null,-1,'auckland');
  if(!nav.active)throw Error('Navigation failed');
  setDriveMode(false,false);
  return {renderer,planMs:performance.now()-t,goal:'Auckland',length:nav.total};
}

// Fixed-step replay is for driving logic only. Do not include these steps
// in real-time frame statistics.
function replay(sec){
  const {car,race,track}=game,p=car.position,end=nav.points.at(-1);
  const dt=1/30;
  let i=0,meters=0,impact=0,jumps=0,passes=0,detours=0,stopped=0,longest=0,maxSpeed=0;
  let passing=null,route=nav.route,completedPasses=0,reverse=0,reverseStarts=0,off=0,contacts=0,over=0,expectedOver=0;
  let backing=false;
  const waits=[],incidents=[],npcHits=new Set(),types=new Set();
  stream.budget=8;
  for(;i<sec/dt&&nav.active;i++){
    const x=p.x,z=p.z;
    race.update(dt);
    // Fixed stepping bypasses the display loop. Keep the same collision
    // candidates as a live camera and count all nearby bodies separately.
    updateCamera(dt,car);
    if(game.traffic)game.traffic.selectVisible(game.traffic.view.visibility(game.camera));
    if(i%3===0)streamTick();
    const distance=Math.hypot(p.x-x,p.z-z);
    if(distance>5||game.track!==track){jumps++;break}
    if(nav.active&&nav.route!==route){route=nav.route;detours++}
    meters+=distance;
    maxSpeed=Math.max(maxSpeed,car.speed*3.6);
    impact=Math.max(impact,car.impactSpeed||0);
    stopped=Math.abs(car.speed)<.4?stopped+dt:0;
    longest=Math.max(longest,stopped);
    if(stopped>10&&stopped-dt<=10&&waits.length<20){
      const c=game.traffic?.cars.filter(c=>Math.abs(c.y-p.y)<2).sort((a,b)=>
        Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
      const plan=nav.pilot,ptr=nav.ptr;
      waits.push({time:i*dt,at:plan?.at,yaw:car.yaw,road:track.roads[track.samples[car.trackIndex].road].label,
        gap:plan?.gap,goal:plan?.speedGoal,npc:c&&[c.id,c.x-p.x,c.z-p.z,c.yaw,c.reason,c.leaderId,c.still],
        blocker:plan?.blocker?.id,creep:plan?.creep?.obstacle?.id,ptr,
        route:nav.points.slice(Math.max(0,ptr-2),ptr+6).map(q=>[q.x-p.x,q.z-p.z]),
        near:(game.traffic?.cars||[]).filter(o=>(o.x-p.x)**2+(o.z-p.z)**2<24**2)
          .map(o=>[o.id,o.x-p.x,o.z-p.z,o.y-p.y,o.yaw,o.speed,o.reason,o.leaderId,o.still,
            o.path.nodes.filter(n=>n.at>o.at-10).slice(0,1).map(n=>[n.id,n.at-o.at,n.width,n.turn])])});
    }
    if(car.roamAutoReverse){
      reverse++;
      if(!backing)reverseStarts++;
    }
    if(car.offroad)off++;
    const rows=game.traffic?.cars||[],fx=Math.sin(car.yaw),fz=Math.cos(car.yaw);
    let touching=false;
    for(const c of rows){
      if(!types.has(c.type)){
        if(!CAR_ORDER.includes(c.type)||!CAR_PROTO[c.type]||!car.models[c.type]||!CAR_SHAPES[c.type])
          throw Error('unregistered NPC '+c.type);
        types.add(c.type);
      }
      if(c.body||c.impact)npcHits.add(c.id);
      if(!c.body&&c.speed*3.6>c.limit+.001){
        over++;
        if(!c.edge.road.roundabout&&RallyRuntime.speedingDriver(c)&&c.speed*3.6<=c.limit*1.1+.001)expectedOver++;
      }
      const dx=c.x-p.x,dz=c.z-p.z;
      if(dx*dx+dz*dz>49||Math.abs(c.y-p.y)>1.65)continue;
      if(RallyRuntime.bodyOverlap(dx,dz,fx,fz,car.spec.bodyLength*.5,car.spec.tw*.5+.15,
        c.fx,c.fz,c.halfLength,c.halfWidth))touching=true;
    }
    if(touching)contacts++;
    if(incidents.length<12&&((car.roamAutoReverse&&!backing)||touching||car.impactSpeed>0)){
      incidents.push({time:i*dt,at:nav.pilot?.at,ptr:nav.ptr,speed:car.speed,yaw:car.yaw,
        turn:!!nav.pilot?.turn,backup:!!nav.pilot?.backup,recovery:roamCtl.revT,reverse:!!car.roamAutoReverse,
        impact:car.impactSpeed||0,touching,gap:nav.pilot?.gap,
        cars:rows.filter(c=>(c.x-p.x)**2+(c.z-p.z)**2<22**2)
          .map(c=>[c.id,c.x-p.x,c.z-p.z,c.y-p.y,c.yaw,c.speed,c.reason,c.leaderId,c.still])});
    }
    backing=!!car.roamAutoReverse;
    const target=nav.pilot?.pass;
    if(target!==passing){
      if(passing&&rows.includes(passing)&&fx*passing.fx+fz*passing.fz>.7&&
        fx*(p.x-passing.x)+fz*(p.z-passing.z)>car.spec.bodyLength*.5+passing.halfLength)
        completedPasses++;
      if(target)passes++;
      passing=target;
    }
  }
  const remaining=Math.hypot(p.x-end.x,p.z-end.z);
  const finished=!nav.active&&remaining<4.1&&Math.abs(p.y-end.y)<2.2;
  const nearby=finished?undefined:game.traffic?.cars.filter(c=>Math.hypot(c.x-p.x,c.z-p.z)<22)
    .map(c=>({id:c.id,x:c.x-p.x,z:c.z-p.z,y:c.y-p.y,speed:c.speed,yaw:c.yaw,reason:c.reason,
      leader:c.leaderId,still:c.still,road:c.edge.road.label,width:c.edge.road.w}));
  return {finished,seconds:i*dt,meters,maxSpeed,passes,completedPasses,detours,longest,impact,jumps,remaining,
    reverse,reverseStarts,off,contacts,over,expectedOver,npcHits:npcHits.size,models:types.size,incidents,
    road:track.roads[track.samples[car.trackIndex].road].label,nearby,waits,
    stuck:finished?undefined:{yaw:car.yaw,gap:nav.pilot?.gap,stalled:nav.pilot?.stalled,
      goal:nav.pilot?.speedGoal,dx:end.x-p.x,dz:end.z-p.z}};
}

function measure(sec){
  const frames=[],tasks=[],slowCalls=[],{renderer,car,race,traffic}=game;
  const gl=renderer.getContext();
  if(sec>0&&globalThis.__profileGL)for(const key of ['compileShader','linkProgram','getProgramParameter','getShaderParameter','getActiveUniform','getActiveAttrib','getShaderInfoLog','getProgramInfoLog','useProgram','bufferData','texImage2D','texSubImage2D','finish','flush']){
    const fn=gl[key];
    gl[key]=function(...args){
      const start=performance.now(),value=fn.apply(this,args),ms=performance.now()-start;
      if(ms>3)slowCalls.push([key,start-first,ms,new Error().stack?.split('\\n').slice(2,5)]);
      return value;
    };
  }
  let current={},last=0,first=0,observer,previous=car.position.clone();
  const timed=(obj,key,name)=>{
    const fn=obj[key];
    obj[key]=function(...args){
      const t=performance.now();
      try{return fn.apply(this,args)}
      finally{current[name]=(current[name]||0)+performance.now()-t}
    };
  };
  // Main-thread elapsed time for this game frame, including WebGL submission.
  // GPU execution and worker time are asynchronous and excluded.
  const input=game.input,update=input.update,end=input.end;
  let begin=0;
  input.update=function(...args){begin=performance.now();return update.apply(this,args)};
  input.end=function(...args){
    const result=end.apply(this,args);
    if(begin)current.main=performance.now()-begin;
    return result;
  };
  timed(race,'update','race');
  timed(game.post,'render','render');
  if(traffic){
    timed(traffic,'tick','npc');
    timed(traffic.view,'render','poses');
  }
  const savedStream=streamTick;
  streamTick=function(...args){
    const t=performance.now();
    try{return savedStream(...args)}
    finally{current.stream=performance.now()-t}
  };
  const stats=renderer.info;
  const programs=new Set(stats.programs.map(p=>p.id));
  stats.autoReset=false;
  if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
    observer=new PerformanceObserver(list=>{for(const item of list.getEntries())tasks.push(item.duration)});
    observer.observe({type:'longtask'});
  }
  return new Promise(resolve=>{
    function frame(now){
      if(!first)first=now;
      if(last){
        const dx=car.position.x-previous.x,dz=car.position.z-previous.z;
        for(const program of stats.programs){
          if(programs.has(program.id))continue;
          programs.add(program.id);
          slowCalls.push(['program',now-first,program.name,program.cacheKey?.slice(0,140)]);
        }
        const fx=Math.sin(car.yaw),fz=Math.cos(car.yaw);
        const contact=game.traffic?.cars.some(c=>{
          const x=c.x-car.position.x,z=c.z-car.position.z;
          return x*x+z*z<49&&Math.abs(c.y-car.position.y)<1.65&&
            RallyRuntime.bodyOverlap(x,z,fx,fz,car.spec.bodyLength*.5,car.spec.tw*.5+.15,
              c.fx,c.fz,c.halfLength,c.halfWidth);
        });
        frames.push({...current,t:now-first,dt:now-last,v:car.speed,ds:Math.hypot(dx,dz),active:nav.active,
          version:game.track.mapVersion,
          contact:!!contact,visible:game.traffic?.rendered.length||0,
          jobs:stream.jobs.length,cars:game.traffic?.cars.length||0,calls:stats.render.calls,tri:stats.render.triangles,
          impact:car.impactSpeed||0,reverse:!!car.roamAutoReverse,off:!!car.offroad,ptr:nav.ptr});
      }
      previous.copy(car.position);
      stats.reset();current={};last=now;
      if(now-first<sec*1000)requestAnimationFrame(frame);
      else{
        observer?.disconnect();
        resolve({frames,tasks,slowCalls,endBuffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],quality:settings.quality,imagery:window.IMAGERY?.ok&&Array.from(stream.tiles.values()).filter(t=>t.imagery).length,errors:window.__frameErrs||[],endState:game.race.state});
      }
    }
    requestAnimationFrame(frame);
  });
}

const round=x=>Math.round(x*100)/100;
function summary(data){
  const {frames:f,tasks}=data;
  const n=f.length,all=key=>f.map(s=>s[key]||0),sum=key=>all(key).reduce((a,b)=>a+b,0);
  const report={frames:n,fps:round(1000*n/sum('dt')),meters:round(sum('ds')),cars:round(sum('cars')/n),
    maxSpeed:round(f.reduce((m,a)=>Math.max(m,a.v||0),0)*3.6),tasks:tasks.length,
    impact:f.reduce((m,a)=>Math.max(m,a.impact||0),0),
    jumps:f.filter(a=>a.ds>6).length,reverse:f.filter(a=>a.reverse).length,off:f.filter(a=>a.off).length,
    reverseStarts:f.filter((a,i)=>a.reverse&&!f[i-1]?.reverse).length,
    reverseMs:round(f.reduce((v,a)=>v+(a.reverse?a.dt:0),0)),contacts:f.filter(a=>a.contact).length,
    over:[25,33.5,50].map(x=>f.filter(a=>a.dt>x).length)};
  for(const key of ['dt','main','race','npc','poses','stream','render','calls','tri','visible']){
    const values=all(key).sort((a,b)=>a-b);
    report[key]=[.5,.95,.99,1].map(p=>round(values[Math.ceil(n*p)-1]));
  }
  return report;
}

async function run(test){
  const [city,mode='busy',light='day']=test.split(':'),[region,lat,lon]=spots[city];
  const imagery='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/**';
  const har=city+'-imagery.har.zip';
  const recordHar=process.env.RECORD_IMAGERY?{path:resolve(out,har),mode:'minimal',urlFilter:imagery}:undefined;
  const phone=process.env.PHONE==='1';
  const page=await browser.newPage({...(phone?{hasTouch:true,isMobile:true}:{}),viewport:{width:+process.env.WIDTH||1440,height:+process.env.HEIGHT||900},
    deviceScaleFactor:+process.env.DPR||1,recordHar});
  page.setDefaultTimeout(120000);
  const errors=[],failed=[];
  let imageryMisses=0;
  if(process.env.REPLAY_IMAGERY){
    // Playwright tries the most recently registered route first. Count
    // only requests that fall through every recorded archive.
    await page.route(imagery,route=>{imageryMisses++;return route.fallback()});
    const folder=process.env.REPLAY_IMAGERY;
    const entries=readdirSync(folder).filter(f=>f.startsWith(city+'-imagery')&&f.endsWith('.har.zip'));
    if(!entries.length)throw Error('Missing imagery recording for '+city);
    for(const file of entries.sort())
      await page.routeFromHAR(resolve(folder,file),{url:imagery,notFound:'fallback'});
  }
  // For remote test hosts without loopback access, serve only our local
  // site through Playwright. Leave the satellite provider untouched.
  if(process.env.LOCAL_FILES==='1')await page.route(base+'/**',async route=>{
    const url=route.request().url(),file=localFile(url);
    if(!file)return route.fulfill({status:403});
    if(url===base+'/favicon.ico')return route.fulfill({status:204});
    await route.fulfill({path:file,contentType:file.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'});
  });
  if(process.env.PROFILE)await page.addInitScript(()=>globalThis.__profileGL=true);
  let images=0;
  page.on('response',r=>{
    if(!r.url().startsWith(base)&&r.ok()&&r.headers()['content-type']?.startsWith('image/'))images++;
    if(r.status()>=400)failed.push([new URL(r.url()).pathname,r.status()]);
  });
  page.on('requestfailed',r=>failed.push([new URL(r.url()).pathname,r.failure()?.errorText]));
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&errors.length<10&&(!m.location().url||m.location().url.startsWith(base)))errors.push(m.text().slice(0,250))});
  const params=new URLSearchParams({stage:'nz-'+region,drive:'manual',autostart:1,lang:'zh',fast:1,
    at:lat+','+lon,traffic:mode,q:process.env.QUALITY||'high',fps:1,adaptive:process.env.ADAPTIVE||0,light,weather:process.env.WEATHER||'dry',imagery:process.env.IMAGERY||'0'});
  if(phone){
    params.set('phone','1');
    params.set('fps','mini');
    params.set('q',process.env.QUALITY||'low');
    params.set('adaptive',process.env.ADAPTIVE||'1');
  }
  try{
    const delay=Number(process.env.IMAGERY_DELAY_MS||0);
    if(delay>0)await page.route(imagery,async route=>{
      await new Promise(done=>setTimeout(done,delay));
      await route.fallback();
    });
    await page.goto(base+'/?'+params,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden'));
    await page.waitForFunction(()=>!__RALLY.nations.nz.building&&!__RALLY.stream.jobs.length);
    await page.waitForTimeout(2000);
    const fixed=process.env.REPLAY==='1';
    if(fixed){
      // Run synchronously so no animation frame can slip between reset
      // and the first fixed physics step.
      const {info,report}=await page.evaluate(`(()=>{
        clearTraffic();
        game.race.signalTime=0;
        game.car.reset(game.car.trackIndex);
        updateTraffic(.05);
        const info=(${startDrive})();
        return {info,report:(${replay})(${Number(seconds)})};
      })()`);
      const name=resolve(out,test.replaceAll(':','-')+'-replay.json');
      writeFileSync(name,JSON.stringify({info,report,errors},null,2));
      console.log(test,JSON.stringify(report));
      if(errors.length||report.impact||report.jumps||report.contacts||report.over!==report.expectedOver||report.off||!report.finished)
        throw Error('Route failed: '+test);
      return;
    }
    const kmh=Number(process.env.HIGHWAY_KMH||0);
    const info=await page.evaluate(kmh?startHighway:startDrive);
    if(kmh){
      info.highwayKmh=kmh;info.imageryDelayMs=delay;
      await page.evaluate(followHighway,kmh);
    }
    console.log(test,JSON.stringify(info));
    if(/swiftshader|llvmpipe/i.test(info.renderer))throw Error('Software renderer');
    const data=await page.evaluate(measure,+seconds);
    const report={...summary(data),images,tiles:data.imagery,failed:failed.length,
      imageryMisses:process.env.REPLAY_IMAGERY?imageryMisses:null,
      source:process.env.REPLAY_IMAGERY?'har':params.get('imagery')==='1'?'live':'off',
      endBuffer:data.endBuffer,quality:data.quality,adaptive:params.get('adaptive')};
    const moving=data.frames.filter(f=>f.t>1000);
    if(kmh){
      report.windows=new Set(data.frames.map(f=>f.version)).size;
      report.interruptions=data.frames.filter(f=>!f.active||Math.abs(f.v*3.6-kmh)>.01).length;
      report.gaps48=data.frames.filter(f=>f.dt>=48).length;
    }
    if(moving.length)report.moving=summary({frames:moving,tasks:[]}).dt;
    console.log(test,JSON.stringify(report));
    if(data.slowCalls.length)console.log(JSON.stringify(data.slowCalls.slice(0,10)));
    const name=resolve(out,test.replaceAll(':','-'));
    writeFileSync(name+'.json',JSON.stringify({cpu:cpus()[0].model,browser:browser.version(),info,report,...data,failed,console:errors}));
    await page.screenshot({path:name+'.jpg',quality:88});
    if(process.env.IMAGERY==='1'&&(!images||!data.imagery))throw Error('Satellite imagery did not load');
    // The controlled camera path bypasses player collisions and traffic rules.
    const invalid=kmh?report.interruptions||report.jumps:report.impact||report.jumps||report.contacts||report.off;
    if(errors.length||data.errors.length||data.endState!=='racing'||report.meters<15||invalid)
      throw Error(JSON.stringify([errors,data.errors,data.endState,report.meters]));
  }catch(e){console.error(errors);throw e}
  finally{await page.close()}
}
try{
  for(const test of cases.length?cases:['christchurch:off:day','christchurch:busy:day','auckland:busy:night']){
    try{await run(test)}
    catch(error){console.error(error);process.exitCode=1}
  }
}finally{await browser.close();server.close()}
