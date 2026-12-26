// Reproduce the original host-only pose and compare real trip queries without
// moving, injecting or suppressing any NPC. Run against a local trips build.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {gunzipSync} from 'node:zlib';
import {roomPages,report} from './fixtures/room-pages.mjs';
import {openDriver,roadStart,useLambtonTimetable} from './fixtures/road-room.mjs';
import {createTripSource} from '../src/js/world/road-network/trip-source.mjs';

assert.equal(process.env.ROOM_STAGE,'1','use a local NZ stage');
const parked=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/melling-parked-entry.json.gz',import.meta.url)))).players[0];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const keys=rows=>rows.map(c=>c.id+'/'+c.tripId).sort();
const poses=()=>game.roadWorld.players.map(p=>({
  id:p.id,...p.car.position,yaw:p.car.yaw,speed:p.car.speed,layer:p.roadLayer,way:p.lastPose?.way
}));

async function compare(base,centres,utc,samples){
  // Query the actual per-centre selection, then remove its cap for the raw counts.
  const fetch=path=>new Response(readFileSync(join(process.env.BASE,path)));
  const source=createTripSource({fetch,baseUrl:base});
  const raw=createTripSource({fetch,baseUrl:base,perCentre:8192});
  const comparisons=[];
  try{
    const [host,guest]=centres;
    for(const dt of [-300,0,300])for(const seed of [1,23,71]){
      const at=utc+dt*1000;
      const query=async group=>(await source.near(group,at,seed)).rows;
      const a=await query([host]),b=await query([guest]);
      const merged=await query(centres),reverse=await query([guest,host]);
      assert.deepEqual(keys(merged),keys(reverse),'centre order changed the journeys');
      assert.deepEqual(keys(merged),[...new Set(keys([...a,...b]))].sort(),'centre union lost a journey');
      const all=(await raw.near(centres,at,seed)).rows;
      const per=centres.map((p,i)=>({id:p.id,raw:all.filter(c=>distance(c,p)<=750).length,
        selected:keys(i?b:a)}));
      const radii=[70,150,350,750].map(r=>{
        const rows=merged.filter(c=>distance(c,guest)<r);
        const behind=rows.filter(c=>c.layer===guest.layer&&Math.cos(c.yaw-guest.yaw)>.7&&
          (c.x-guest.x)*Math.sin(guest.yaw)+(c.z-guest.z)*Math.cos(guest.yaw)<0);
        return {r,total:rows.length,behind:keys(behind)};
      });
      comparisons.push({dt,seed,per,radii,merged:keys(merged)});
    }
    // Replay each accepted query, preserving row identity across the
    // scheduled, regional and detailed layers even when admission is delayed.
    const observed=new Set();
    for(const s of samples){
      const at=s.feed?.utc;
      if(!Number.isFinite(at)||observed.has(at))continue;
      observed.add(at);
      const {rows}=await source.near([host,s.guest],at,23);
      s.replay=rows.filter(c=>distance(c,s.guest)<150).map(c=>{
        const trip='region/'+c.id+'/'+c.tripId;
        return {trip,way:c.way,layer:c.layer,yaw:c.yaw,distance:distance(c,s.guest),
          regional:s.layers[0][1].includes(trip),detailed:s.layers[1][1].includes(trip)};
      });
    }
  }finally{source.close();raw.close()}
  return comparisons;
}

await roomPages(async({open})=>{
  const opts={car:'c6z06',worldReplay:'0',seed:'23'};
  const pages=await Promise.all([openDriver(open,'D',opts),
    openDriver(open,'D',{...opts,at:'-41.205474,174.908423'})]);
  assert.ok((await Promise.all(pages.map(useLambtonTimetable))).every(Boolean));
  await roadStart(pages,null,{traffic:'busy',time:'morning'});
  const [host,guest]=pages;
  const before=await Promise.all(pages.map(p=>p.evaluate(poses)));
  await host.evaluate(pose=>{
    const p=game.roadWorld.players.find(p=>p.id===2);
    const index=p.track.nearest(pose.x,pose.z,-1,pose.y).index;
    roadLand(p,{point:{x:pose.x,y:pose.y,z:pose.z},index,yaw:Math.atan2(pose.fx,pose.fz)});
  },parked);
  const samples=[];
  for(let i=0;i<140;i++){
    samples.push(await host.evaluate(()=>{
      const w=game.roadWorld,flow=game.traffic;
      Object.assign(game.input.state,{brake:1,throttle:0,steer:0});
      for(let j=0;j<15;j++)runRoadStep(1/60);
      const p=w.players.find(p=>p.id===2).car.position;
      const layers=[flow.population,flow.cars,flow.rendered].map(list=>
        [70,150,350,750].map(radius=>list.filter(c=>Math.hypot(c.x-p.x,c.z-p.z)<radius).map(c=>c.tripId)));
      return {tick:w.clock.tick,utc:net.environment.serviceUtc,epoch:net.environment.serviceEpoch,
        resident:w.resident,traffic:net.environment.traffic,buffered:net.ws?.bufferedAmount,
        guest:{x:p.x,z:p.z},feed:flow.tripFeed?.stats,layers};
    }));
    if(i===0||i===23||i===139){
      const s=samples.at(-1);
      s.local=(await guest.evaluate(poses)).find(p=>p.id===2);
      s.drift=distance(s.local,s.guest);
    }
    await delay(70);
  }
  const centres=await host.evaluate(poses),local=samples.at(-1).local;
  const target=centres.find(p=>p.id===2);
  const base=await host.evaluate(()=>window.NZ_TRIPS);
  assert.match(base,/^\/trips\/[a-f0-9]{16}$/);
  assert.ok(samples.every(s=>distance(s.guest,parked)<1),'host lost the parked pose');
  assert.ok(samples.at(-1).feed?.accepted>0,'no trip feed results');
  const drift=distance(local,target);
  const utc=samples.find(s=>s.feed?.accepted)?.feed.utc;
  assert.ok(Number.isFinite(utc),'missing first accepted query time');
  const comparisons=await compare(base,[centres.find(p=>p.id===1),target],utc,samples);
  const baseline=comparisons.find(c=>c.dt===0&&c.seed===23);
  const maxNear=Math.max(...samples.map(s=>s.layers[1][0].length));
  report('melling-supply',{base,utc,before,centres,local,drift,maxNear,comparisons,
    layerNames:['population','cars','rendered'],radii:[70,150,350,750],samples});
  console.log('Melling original placement',{drift,maxNear,near:baseline.radii[0],merged:baseline.merged.length});
},{road:true});
