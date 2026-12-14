import {test} from 'node:test';
import assert from 'node:assert/strict';
import {solarPosition,readWeather,createFeeds,eventEffect,roadReports} from '../src/js/infrastructure/live-environment.mjs';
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

test('weather converts interval precipitation and wind, rejects stale observations',()=>{
  const data={current:{time:1000,interval:900,temperature_2m:-1,precipitation:.4,snowfall:.2,
    cloud_cover:90,wind_speed_10m:12,wind_direction_10m:90,visibility:400}};
  const w=readWeather(data,1000000);
  assert.equal(w.windX,-12);
  assert.ok(w.snow&&w.rain===.4&&w.cloud===.9);
  assert.throws(()=>readWeather(data,10000000));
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
