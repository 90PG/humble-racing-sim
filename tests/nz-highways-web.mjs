// Use a local NZ build and Playwright. Optional arguments select individual sections.
// SITE=http://127.0.0.1:8137 node tests/nz-highways-web.mjs taupo remutaka
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const sections={
  // SH1
  waipu:['northland',-35.957,174.439,'Waipū Bypass'],
  auckland:['auckland',-36.916,174.821,'Auckland Southern Motorway'],
  waikato:['waikato',-37.599,175.178,'Waikato Expressway'],
  taupo:['waikato',-38.810,175.976,'State Highway 1'],
  desert:['manawatu',-39.319,175.715,'State Highway 1'],
  transmission:['wellington',-41.125,174.842,'Transmission Gully Motorway'],
  porirua:['wellington',-41.125,174.842,'Johnsonville Porirua Motorway'],
  urban:['wellington',-41.286,174.776,'Wellington Urban Motorway'],
  kaikoura:['canterbury',-42.475,173.525,'State Highway 1'],
  otago:['otago',-45.736,170.576,'Waikouaiti-Waitati Road'],
  southland:['southland',-46.268,168.678,'Edendale Woodlands Highway'],
  // SH2
  gorge:['waikato',-37.424,175.725,'State Highway 2'],
  napier:['hawkes-bay',-39.313,176.900,'State Highway 2'],
  hawkes:['hawkes-bay',-39.928,176.601,'Great North Road'],
  remutaka:['wellington',-41.107950,175.211113,'State Highway 2'],
  hutt:['wellington',-41.196,174.934,'Western Hutt Road'],
  remutakaEast:['wellington',-41.1092809,175.2645020,'State Highway 2'],
  piha:['auckland',-36.9556530,174.5196325,'Piha Road'],
  pihaCoast:['auckland',-36.96050,174.47733,'Piha Road'],
};
function selectHighway({name,metres,reverse}){
  const {track:t,car}=game,{samples:S,roads:R}=t;
  const p=S[car.trackIndex].p;
  const road=i=>R[S[i].road],matches=i=>road(i).label?.includes(name);
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const near=citySamplesNear(p.x,p.z,4500,[]).filter(matches)
    .sort((a,b)=>dist(S[a].p,p)-dist(S[b].p,p));
  if(!near.length)throw Error('No '+name+' near '+road(car.trackIndex).label);
  // Follow contiguous arms in both directions from the local landmark.
  // Use the game navigator for the actual path, including junctions.
  function walk(step){
    let i=near[0],d=0;
    const seen=new Set();
    while(d<metres/2&&!seen.has(i)){
      seen.add(i);
      let j=i+step;
      if(j<road(i)._start||j>road(i)._end){
        j=t.junctionBySample.get(i)?.find(k=>matches(k)&&!seen.has(k)&&
          (step>0?k<road(k)._end:k>road(k)._start));
        if(j==null)break;
      }
      d+=dist(S[i].p,S[j].p);
      i=j;
    }
    return i;
  }
  // At interchanges a nearby spur can share a name with the through road.
  let both=!road(near[0]).oneway;
  let from=walk(-1),to=walk(1);
  if(reverse&&both)[from,to]=[to,from];
  car.reset(from);
  car.yaw+=reverse&&both?Math.PI:0;
  let path=cityNavPath(from,to);
  if(!path?.length||!path.every(matches)){
    const roads=[...new Set(near.map(road))];
    const main=roads.sort((a,b)=>(b._end-b._start)-(a._end-a._start))[0];
    both=!main.oneway;
    from=main._start+1;to=main._end-1;
    if(reverse&&!main.oneway)[from,to]=[to,from];
    car.reset(from);
    path=cityNavPath(from,to);
  }
  if(!path?.length)throw Error('No connected route on '+name);
  const route=roamExpandPath(path);
  const labels=[...new Set(route.map(i=>road(i).label))];
  if(!route.every(matches))throw Error('Unexpected detour through '+labels);
  const data=navRouteData(route);
  if(data.cum.at(-1)<600)throw Error('Too short '+name+' '+data.cum.at(-1));
  return {route,labels,both,metres:Math.round(data.cum.at(-1))};
}
function driveSection({route,id,mode,level,trace,fps}){
  const {car:c,track}=game,dt=1/fps;
  const wet=mode==='wet',change=mode==='rain',snow=mode==='snow';
  Object.assign(settings,{esc:level,tc:level,wear:true});
  function setRain(intensity){
    Object.assign(weather,{wet:intensity,rain:intensity,cover:snow?.58:0,
      temp:snow?-1:20-intensity*13,windX:intensity*5,windZ:-intensity*2});
    applySurfaceWetness();
  }
  setRain(wet||snow?1:0);
  navClear();
  c.setType(id);
  demo.on=true;
  navApplyRoute(route,{...track.samples[route.at(-1)].p,n:'Highway'},-1);
  c.reset(route[0],{point:nav.points[0],yaw:nav.hd[0]});
  if(change)c.tyreState.wear=[.36,.40,.66,.74];
  const end=nav.points.at(-1),length=nav.total;
  const result={id,mode,level,length,peak:0,cross:0,slip:0,air:0,off:0,resets:0,edge:Infinity,
    minGrip:1,maxGrip:0,impact:0,spin:0,roll:0,done:false,frames:0,at:0};
  let air=0,previous=0,nan=window.__nanRecoveries||0;
  const reset=c.reset;
  c.reset=function(...args){result.resets++;return reset.apply(c,args)};
  const frames=[];
  try{
    for(let tick=0;tick<fps*(60+length/4);tick++){
      if(change)setRain(Math.min(1,Math.max(0,(result.at/length-.2)*5)));
      navUpdate(dt);
      if(!nav.active){
        result.done=Math.hypot(end.x-c.position.x,end.z-c.position.z)<4&&Math.abs(end.y-c.position.y)<2.2;
        break;
      }
      if(nav.route!==route){result.replan=true;break}
      updateCar(dt);
      const plan=nav.pilot,rb=c.rb,speed=Math.abs(c.speed),s=game.input.state;
      const slip=Math.abs(Math.atan2(c.lateral,Math.max(speed,5)))*180/Math.PI;
      result.frames++;
      result.at=plan.at;
      result.peak=Math.max(result.peak,speed*3.6);
      result.cross=Math.max(result.cross,Math.abs(plan.crossTrack));
      result.slip=Math.max(result.slip,slip);
      if(c.impactSpeed>result.impact)result.obstacle=c.impactObject;
      result.impact=Math.max(result.impact,c.impactSpeed||0);
      result.roll=Math.max(result.roll,Math.abs(c.roll)*180/Math.PI);
      result.minGrip=Math.min(result.minGrip,plan.traction);
      result.maxGrip=Math.max(result.maxGrip,plan.traction);
      // City surface types extend beyond the pavement. At a junction the
      // nearest *node* may also be on another road. Project the centre on
      // adjacent route segments at this level, including both ends of a join.
      let clearance=-Infinity;
      for(let i=Math.max(0,nav.ptr-3);i<=Math.min(nav.ptr+3,route.length-1);i++){
        const a=track.samples[route[i]];
        roadFoot(route[i],c.position.x,c.position.z);
        if(Math.abs(footY-c.position.y)<1.5)clearance=Math.max(clearance,(a.w||track.roads[a.road].w)/2-footD);
      }
      result.edge=Math.min(result.edge,clearance);
      if(clearance<0)result.off++;
      if(speed>5&&Math.cos(c.yaw-plan.heading)<0&&previous>=0)result.spin++;
      previous=Math.cos(c.yaw-plan.heading);
      air=rb?.travel.every(y=>y<=0)?air+1:0;
      result.air=Math.max(result.air,air);
      if(trace&&(tick%Math.max(1,Math.floor(fps/10))===0||clearance<0||air>0))frames.push([
        tick,nav.ptr,plan.at,speed*3.6,plan.speedGoal*3.6,plan.crossTrack,c.distance,c.lateral,
        c.yawRate,c.loadAy,s.throttle,s.brake,s.steer,c.roll,air,clearance,
        plan.traction,plan.grade[nav.ptr],plan.curve[nav.ptr],c.position.y,rb?.v[1]||0,plan.heading-c.yaw
      ].map(x=>+x.toFixed(4)));
      if(!Number.isFinite(c.speed+c.yaw+c.roll+plan.traction)||Math.abs(c.roll)>1.35||result.resets)break;
    }
  }finally{c.reset=reset}
  result.nan=(window.__nanRecoveries||0)-nan;
  for(const k of Object.keys(result))if(typeof result[k]==='number')result[k]=+result[k].toFixed(3);
  return {result,frames};
}
const site=process.env.SITE||'http://127.0.0.1:8137/';
const browser=await chromium.launch({...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:process.env.CHANNEL||'chromium'}),
  args:['--enable-gpu','--use-angle=metal']});
const ids=(process.env.FLEET||'c6z06,mt03').split(',');
const modes=(process.env.MODES||'dry,rain').split(',');
const levels=(process.env.LEVELS||'0').split(',').map(Number);
const selected=process.argv.slice(2);
const failures=[];
try{
  for(const key of selected.length?selected:Object.keys(sections)){
    const [region,lat,lon,name]=sections[key],page=await browser.newPage();
    page.on('pageerror',e=>failures.push(key+' '+e.message));
    try{
      const url=new URL(site);
      url.search=new URLSearchParams({stage:'nz-'+region,at:[lat,lon],car:ids[0],drive:'manual',
        autostart:1,fast:1,traffic:'off',light:'day',weather:'dry',imagery:0,q:'low'});
      await page.goto(url.href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden'),null,{timeout:60000});
      const {route,...summary}=await page.evaluate(selectHighway,{name,metres:Number(process.env.METRES||4000),reverse:!!process.env.REVERSE});
      console.log(key,JSON.stringify(summary));
      for(const id of ids)for(const mode of modes){
        let baseline;
        for(const level of levels){
          const {result,frames}=await page.evaluate(driveSection,{route,id,mode,level,trace:!!process.env.TRACE,fps:Number(process.env.FPS||60)});
          console.log(key,JSON.stringify(result));
          if(frames.length)(await import('node:fs')).writeFileSync(process.env.TRACE+'/'+[key,id,mode,level].join('-')+'.json',JSON.stringify(frames));
          const {level:_,...outcome}=result;
          if(baseline)assert.deepEqual(outcome,baseline,'manual ESC and TC changed the automatic drive');
          baseline=outcome;
          if(!result.done||result.off||result.spin||result.nan||result.impact>0||result.resets||result.air>3||result.slip>25)failures.push(key+' '+id+' '+mode);
        }
      }
    }catch(e){console.error(key,e.message);failures.push(key+' '+e.message)}
    finally{await page.close()}
  }
}finally{await browser.close()}
assert.deepEqual(failures,[]);
