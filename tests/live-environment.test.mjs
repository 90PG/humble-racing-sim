import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSkyClock} from '../src/js/application/weather/sky-clock.mjs';
import {updateConditions} from '../src/js/application/weather/conditions.mjs';
import {solarPosition,skyPosition,readWeather,createFeeds,createWeatherSampler,eventEffect,roadReports} from '../src/js/infrastructure/live-environment.mjs';
import {playerRoadCost} from '../src/js/world/road-network/player-route.mjs';
import {trafficEdge} from '../src/js/world/road-network/traffic-route.mjs';
import {resolveSettings} from '../src/js/application/settings.mjs';

test('Wellington sun tracks NZ daylight saving and seasonal daylight',()=>{
  const summer=solarPosition(Date.parse('2026-12-14T00:00Z'),-41.29,174.78);
  const winter=solarPosition(Date.parse('2026-06-14T00:00Z'),-41.29,174.78);
  assert.equal(summer.hour,13);
  assert.equal(winter.hour,12);
  assert.ok(summer.rise<6&&summer.set>20&&winter.rise>7&&winter.set<18);
  assert.ok(summer.altitude>winter.altitude);
  assert.ok(solarPosition(Date.parse('2026-12-14T11:00Z'),-41.29,174.78).altitude<0);
});

// PyEphem 4.2.1 observer, sea level, pressure=0. Geometric altitude and
// clockwise azimuth from true north (deg), lunar illuminated fraction.
test('topocentric Sun and Moon match reference positions, including moonrise and new Moon',()=>{
  const samples=[
    ['2026-12-14T00:00Z',-41.29,174.78,71.624,11.205,31.866,83.745,.2051],
    ['2026-06-14T12:00Z',-41.29,174.78,-71.450,195.446,-75.797,161.981,.0079],
    ['2026-12-24T09:00Z',-36.848,174.76,-13.455,226.385,6.834,47.708,.9975],
    ['2026-12-09T03:00Z',-45.03,168.66,53.494,295.509,56.603,290.305,.0017],
    ['2026-04-12T19:45Z',35.68,139.69,-6.140,74.400,20.497,128.830,.2513],
    ['2026-09-26T18:13Z',-43.53,172.64,-.387,92.382,-3.023,274.217,.9993]
  ];
  for(const [stamp,lat,lon,sa,sz,ma,mz,lit] of samples){
    const {sun,moon}=skyPosition(Date.parse(stamp),lat,lon);
    for(const [b,alt,az] of [[sun,sa,sz],[moon,ma,mz]]){
      assert.ok(Math.abs(Math.asin(b.altitude)*180/Math.PI-alt)<.06,stamp);
      assert.ok(Math.abs((Math.atan2(b.x,-b.z)*180/Math.PI+360)%360-az)<.06,stamp);
      assert.ok(Math.abs(Math.hypot(b.x,b.y,b.z)-1)<1e-10);
      assert.ok(b.radius>.004&&b.radius<.0052);
    }
    assert.ok(Math.abs(moon.illuminated-lit)<.01);
  }
});

const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
test('live sky crosses the horizon, midnight and both NZ clock changes continuously',()=>{
  const lat=-41.29,lon=174.78;
  const {riseMs,setMs}=solarPosition(Date.parse('2026-12-14T00:00Z'),lat,lon);
  for(const [when,before,after] of [[riseMs],[setMs],['2026-12-14T11:00Z',23,0],
    ['2026-09-26T14:00Z',1,3],['2026-04-04T14:00Z',2,2]]){
    const ms=typeof when==='string'?Date.parse(when):when;
    const tick=createSkyClock(ms);
    const a=tick(0,ms-1000,'live',lat,lon),b=tick(1,ms,'live',lat,lon);
    assert.ok(gap(a.sun,b.sun)<.0001&&gap(a.moon,b.moon)<.0001);
    if(before!=null){
      assert.equal(Math.floor(a.hour),before);
      assert.equal(Math.floor(b.hour),after);
    }else{
      assert.ok(Math.abs(b.sun.y+b.sun.radius)<.001);
      assert.ok(when===riseMs?b.sun.y>a.sun.y:b.sun.y<a.sun.y);
    }
  }
  let prev;
  for(let ms=setMs-900000;ms<setMs+900000;ms+=1000){
    const {sun}=skyPosition(ms,lat,lon);
    if(prev)assert.ok(sun.y<prev.y&&gap(sun,prev)<.0001);
    prev=sun;
  }
  assert.ok(prev.y<0);
});

test('switching to live, teleporting and resuming after a pause smoothly reach the correct sky',()=>{
  const start=Date.parse('2026-06-14T12:30Z'),tick=createSkyClock(start);
  let prev=tick(0,start,'day',-41,175);
  for(const [ms,lat,lon] of [[start,-41,175],[start,-36,174],[start+96000000,-36,174]]){
    for(let i=0;i<=420;i++){
      const next=tick(1/60,ms+i*1000/60,'live',lat,lon);
      for(const key of ['sun','moon'])assert.ok(gap(prev[key],next[key])<.014);
      prev=next;
    }
    const target=skyPosition(ms+7000,lat,lon);
    assert.ok(gap(target.sun,prev.sun)<1e-9&&gap(target.moon,prev.moon)<1e-9);
  }
});

test('weather converts interval precipitation and wind, rejects stale observations',()=>{
  const data={current:{time:1000,interval:900,temperature_2m:-1,precipitation:.4,snowfall:.2,
    cloud_cover:90,wind_speed_10m:12,wind_direction_10m:90,visibility:400}};
  const w=readWeather(data,1000000);
  assert.equal(w.windX,-12);
  assert.ok(w.snow&&w.rain===.4&&w.cloud===.9);
  assert.throws(()=>readWeather(data,10000000));
  for(const invalid of [{interval:-1},{time:1800},{visibility:null},{cloud_cover:700},{precipitation:-1}]){
    assert.throws(()=>readWeather({current:{...data.current,...invalid}},1000000));
  }
});

test('crossing a cell keeps nearby weather through a late or failed request but expires after distance or time',()=>{
  const now=10000000,obs={time:now-600000,cloud:1};
  const urls=new Set();
  let value=obs,pending=false;
  const sample=createWeatherSampler({get(kind,url){urls.add(url);return {value,pending}}});
  assert.equal(sample(174.78499,-41.29,now).observation,obs);
  for(let i=0;i<100;i++)assert.equal(sample(174.785+Math.sin(i)*.0002,-41.29,now+i).observation,obs);
  assert.equal(urls.size,1);
  value=null;pending=true;
  assert.deepEqual(sample(174.84,-41.29,now+5000),{observation:obs,status:'cached'});
  assert.equal(urls.size,2);
  pending=false;
  assert.equal(sample(174.84,-41.29,now+30000).observation,obs);
  value={time:obs.time-900000,cloud:0};
  assert.equal(sample(174.84,-41.29,now+40000).observation,obs);
  value={time:now,cloud:0};
  assert.equal(sample(174.84,-41.29,now+60000).observation,value);
  value=null;
  assert.equal(sample(174.84,-41.29,now+1300000).status,'fallback');
  value={time:now+1300000};
  sample(174.84,-41.29,now+1300000);
  value=null;pending=true;
  assert.deepEqual(sample(174.76,-36.85,now+1301000),{observation:null,status:'pending'});
});

test('wind, fog, cloud, temperature and snow blend at different frame rates and on disconnect',()=>{
  const simulate=fps=>{
    const w={baseTemp:20,baseSnow:false,rain:.4,north:0,windX:20,windZ:0,temp:20,snowFraction:0,
      cover:0,overcast:0,visibility:50000,liveWeight:0,
      observation:{windX:-20,windZ:0,temp:-3,snowFraction:1,snow:true,cloud:1,visibility:50}};
    const waiting={...w,observation:null,forecast:'pending',overcast:.8};
    updateConditions(waiting,5,'live');
    assert.equal(waiting.overcast,.8);
    assert.equal(waiting.windX,20);
    for(let i=0;i<30*fps;i++){
      const prev={...w};
      updateConditions(w,1/fps,'live');
      assert.ok(Math.abs(w.windX-prev.windX)<=10/fps&&Math.abs(w.temp-prev.temp)<4/fps);
      assert.ok(Math.abs(w.overcast-prev.overcast)<.18/fps&&prev.visibility/w.visibility<1+1.5/fps);
    }
    assert.ok(w.overcast>.99&&w.visibility<52&&w.temp<0&&w.windX< -19&&w.snow&&w.cover>.1);
    w.observation=null;
    updateConditions(w,1/60,'live');
    assert.ok(w.overcast>.99&&w.visibility<55&&w.temp<0&&w.windX< -19&&w.snow);
    return w;
  };
  const slow=simulate(30),fast=simulate(120);
  for(const key of ['overcast','visibility','temp','windX','snowFraction'])assert.ok(Math.abs(slow[key]-fast[key])<1e-7);
});

test('regional requests deduplicate, refresh, expire offline and recover',async()=>{
  let t=1000,n=0,online=true;
  const feeds=createFeeds(async()=>{
    n++;
    if(!online)throw Error('offline');
    return {ok:true,json:async()=>({features:[1]})};
  },()=>t);
  const get=()=>feeds.get('incidents','local');
  const a=get(),b=get();
  assert.equal(a.pending,b.pending);
  await a.pending;
  assert.deepEqual(get().value,[1]);assert.equal(n,1);
  online=false;t+=250000;
  await get().pending;
  assert.equal(get().value,null);
  online=true;t+=60001;
  await get().pending;
  assert.deepEqual(get().value,[1]);
});

test('NZTA volume and area closures affect only matched roads and block both route planners',()=>{
  const road={_start:0,_end:2,id:99,rank:2,w:7};
  const track={positions:[0,0,0,0,10,0,0,10,20,0,0,20],roadOf:[0,0,0],roads:[road],
    samples:[0,10,20].map(x=>({road:0,w:7,p:{x,y:0,z:0}})),streets:{traffic:{limit:()=>50}}};
  const a={status:'Active',impact:'Road Closed',eventId:1};
  assert.equal(eventEffect({...a,endDate:100},200),undefined);
  assert.equal(eventEffect({...a,impact:'Congestion'},200).factor,.34);
  track.reports=roadReports(track,{counts:[{attributes:{aadt1yearago:8500},geometry:{x:4,y:1}}],
    corridors:[{attributes:a,geometry:{paths:[[[1,0],[8,0]]]}}]},(x,z)=>({x,z}),()=>[0,1],200);
  assert.equal(track.reports.volumes.get(0),8500);
  assert.equal(track.reports.events,1);
  assert.equal(trafficEdge(track,0,1),undefined);
  assert.ok(trafficEdge(track,1,1));
  const cost=playerRoadCost(track,{},'live');
  assert.equal(cost.segment(road,0,2),Infinity);
  assert.ok(Number.isFinite(cost.segment(road,1,2)));
  const settings=resolveSettings({daylight:'live',traffic:'live',weather:'dry'});
  assert.equal(settings.traffic,'live');assert.equal(settings.daylight,'live');assert.equal(settings.weather,'dry');
});
