import {point,roadQuery} from './road-page.mjs';
import {create,joinRoom,readyAll,action,configure} from './room-pages.mjs';
import assert from 'node:assert/strict';

export const onAll=(pages,fn,arg)=>Promise.all(pages.map(p=>p.evaluate(fn,arg)));
// Pick a repeatable weekday approach to Lambton Quay for bus tests. Only
// the test clock is set here. The real worker, tiles, route matching and
// stop handling still have to produce the expected service in the browser.
export const lambtonBus='Metlink 21/a/20803/28200';
export async function useLambtonTimetable(page){
  return page.evaluate(()=>{
    if(!window.NZ_TRIPS)return false;
    const start=openRoadWorld;
    openRoadWorld=message=>{
      const utc=Date.parse('2026-12-16T07:57:30+13:00');
      net.environment={...net.environment,epoch:utc,utc,hour:7+57.5/60};
      return start({...message,seed:23,room:{...message.room,epoch:utc}});
    };
    return true;
  });
}
export async function openDriver(open,id,extra={},drawEvery=30){
  const query={...roadQuery(id),...extra};
  delete query.autostart;
  const page=await open(query,{viewport:{width:900,height:600}});
  page.on('console',m=>{if(m.type()==='error'||/Room loading|Road window/.test(m.text()))console.log(id,m.text().slice(0,350))});
  await page.evaluate(drawEvery=>{
    const render=game.post.render.bind(game.post);
    let n=0;
    game.post.render=(...args)=>{
      if(n++%drawEvery)return;
      const start=performance.now();
      render(...args);
      window.onRoadDraw?.(start,performance.now()-start);
    };
    window.runRoadStep=game.race.update.bind(game.race);
    game.race.update=()=>false;
  },drawEvery);
  return page;
}
export async function roadStart(pages,ids,config={}){
  // The browser fixture sets the initial locations on the two local test
  // pages. Neither the room protocol nor an invitation can override them.
  if(ids)await onAll(pages,anchors=>{
    roadMeeting=slot=>anchors[slot.slot];
    const normal=roadOpeningPose;
    // F and H are survey cross sections on a highway. Only this browser
    // fixture starts a test drive on a lane. Public meeting points cannot.
    roadOpeningPose=(tr,s,occupied)=>{
      const {x,y,z,way,id}=s.anchor;
      if(!['F','H','J'].includes(id))return normal(tr,s,occupied);
      const hits=tr.samplesNear(x,z,60).filter(i=>tr.roads[tr.samples[i].road].id===way);
      const d=i=>Math.hypot(x-tr.samples[i].p.x,z-tr.samples[i].p.z);
      const index=hits.sort((a,b)=>d(a)-d(b))[0];
      if(index==null)throw Error('Missing survey way '+way);
      const a=tr.samples[index],road=tr.roads[a.road];
      const dir=!road.oneway&&(id==='F'&&a.t.x<0||id==='J'&&a.t.x>0)?-1:1;
      const side=dir*roamLaneOffset(a,road);
      const point=a.p.clone().addScaledVector(a.r,side);
      const tireHeights=[-1.25,1.25].flatMap(l=>[-.8,.8].map(r=>
        tr.contactHeight(point.x+a.t.x*l+a.r.x*r,point.z+a.t.z*l+a.r.z*r,index,y)));
      if(!tireHeights.every(Number.isFinite)||!RallyRuntime.roadSpace(point,occupied,5))throw Error('Unsafe survey');
      return {index,point,yaw:Math.atan2(dir*a.t.x,dir*a.t.z),way,tireHeights};
    };
  },ids.map(id=>({id,...point(id).observedRuntimeRoad.position,way:point(id).observedRuntimeRoad.way})));
  const code=await create(pages[0],'nz-wellington');
  if(Object.keys(config).length)await configure(pages[0],config);
  for(const p of pages.slice(1))await joinRoom(p,code);
  await readyAll(pages);
  await action(pages[0],'start');
  await Promise.all(pages.map(p=>p.waitForFunction(()=>net.fleetReady&&game.roadWorld&&game.race.state==='racing'||net.err,
    null,{timeout:180000})));
  for(const p of pages)assert.equal(await p.evaluate(()=>net.err),'');
  console.log('Driving',ids?.join('+')||'meeting');
  return code;
}
export function drive({input={},steps=1}={}){
  const w=game.roadWorld;
  Object.assign(game.input.state,{throttle:0,steer:0,brake:0,reverseRequest:false,handbrake:false},input);
  for(let n=0;n<steps;n++)window.runRoadStep(1/60);
  return {tick:w.clock.tick,last:w.lastTick,stage:game.stageDef.id,trip:game.race.trip,state:game.race.state,
    hostPaused:net.hostPaused,grid:!!game.rivals,finish:game.race.finalRows,lap:game.race.lap,
    windows:w.windows.stats(),traffic:game.traffic?.cars.length||0,players:w.players.map(p=>{
      const c=p.car,{x,y,z}=c.position;
      return {id:p.id,x,y,z,speed:c.speed,steer:c.steerAngle,seq:p.seq,revision:p.revision,assists:p.assists,
        controls:p.controls,track:p.track?.physicsWindow.id,way:p.lastPose?.way,layer:p.roadLayer,landing:p.lastPose?.tireHeights,
        height:p.track?.contactHeight(x,z,p.index,c.refY),boundary:c.roadBoundary?.state};
    })};
}
