import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as runtime from '../src/js/application/runtime.mjs';
import {createFleet} from '../src/js/simulation/physics-world/fleet.mjs';
import {localRelay,circuit} from './fixtures/room-relay.mjs';
const date=Date.UTC(2026,11,18,20,45);
const anchor={lat:-41.28,lon:174.77,zone:'Pacific/Auckland'};
const fixed=(time,weather)=>runtime.fixedEnvironment({time,weather},date,anchor,7);
test('day, morning, dusk and wet nights use the room date in map time, never device time',()=>{
  const dry=fixed('day','dry'),rain=fixed('dusk','rain'),wet=fixed('night','wet');
  assert.equal(dry.hour,12);assert.equal(dry.rain+dry.wet,0);
  assert.ok(rain.rain>=.4&&rain.wet>.5&&rain.hour>18);
  assert.equal(wet.hour,0);assert.equal(wet.rain,0);assert.ok(wet.wet>=.5);
  assert.equal(fixed('morning','dry').hour,8);
  assert.equal(fixed('dawn','cloudy').overcast,1);
  assert.ok(fixed('dawn','dry').hour<8);
  assert.equal(dry.version,7);
  for(const time of ['day','night','dusk','dawn','morning']){
    for(const mode of ['dry','cloudy','wet','rain']){
      const a=fixed(time,mode);
      assert.ok(Number.isFinite(a.temp+a.visibility+a.sky.sun.altitude+a.windX+a.windZ+a.wet+a.utc));
      assert.deepEqual(fixed(time,mode),a);
    }
  }
});
test('URL options and late live data do not change a confirmed room, exit recovers preferences',()=>{
  const source=readFileSync('src/js/application/weather/476-weather.js','utf8');
  const renderer=readFileSync('src/js/presentation/three-renderer/100-renderer.js','utf8');
  const settings={weather:'cloudy',daylight:'night',traffic:'live'};
  const ctx=vm.createContext({settings,NATION_TRACKS:{},net:{on:true},RallyRuntime:runtime,Date,Math,params:new URLSearchParams('light=day'),
    game:{stageDef:{id:'goldenport'},track:{count:5}},SURFACE_PARAMS:{circuit:{mu:1,slide:.3,slideGrip:1,rollDrag:.2,brake:1}}});
  vm.runInContext(source+'\n'+renderer.slice(renderer.indexOf('const lightModes='),renderer.indexOf('function makeHeadlights'))+
    '\nthis.api={lightMode,weatherMode,changeLight,setWeatherMode,roomEnvironment,exitRoomEnvironment,updateWeather};',ctx);
  const api=ctx.api;
  api.roomEnvironment({version:3,room:{epoch:date,mode:'race'},config:{time:'dusk',weather:'rain'}});
  api.changeLight('night');api.setWeatherMode('dry');
  assert.equal(api.lightMode(),'dusk');
  assert.equal(api.weatherMode(),'rain');
  assert.equal(settings.weather,'cloudy');
  assert.equal(ctx.params.get('light'),'day');
  api.exitRoomEnvironment();
  assert.equal(api.lightMode(),'day');assert.equal(api.weatherMode(),'cloudy');
});
test('equal crosswind acts on every fleet car, independent of role',()=>{
  const sim={stepVehicleMotion(){},FIXED_DT:1/60,MOTION_MAX_STEPS:12};
  const fleet=createFleet({},sim);
  for(const role of ['driver','replica','AI']){
    const car={role,yaw:0,speed:30,spec:{mass:1200},rb:{v:[0,0,30]}};
    fleet.advanceMotion({car,wind:{windX:4,windZ:-1}},1/60);
    assert.ok(Math.abs(car.rb.v[0]-.002)<1e-8);
    assert.equal(car.rb.v[2],30);
  }
});
test('all members receive the same epoch and only confirmed host rubber changes',async t=>{
  const open=await localRelay(t),h=await open(),b=await open();
  const created=await h.ask({...circuit,t:'create'},'created');
  const joined=await b.ask({...circuit,t:'join',code:created.code},'joined');
  assert.ok(Number.isSafeInteger(created.room.epoch));
  assert.equal(created.room.epoch,joined.room.epoch);
  for(const p of [h,b])p.send({t:'ready',version:2,build:circuit.build,ready:true});
  await h.get('members',m=>m.list.length===2&&m.list.every(p=>p.ready));
  const prep=await h.ask({t:'prepare',version:2},'prepare');
  for(const p of [h,b])p.send({t:'loaded',version:2,round:prep.round,build:circuit.build});
  await b.get('start');
  const rubber={t:'rubber',round:1,values:[42,175,43,177]};
  assert.equal((await b.ask(rubber,'err')).reason,'host');
  assert.equal((await h.ask({...rubber,round:2},'err')).reason,'round');
  assert.equal((await h.ask({...rubber,values:[1,700]},'err')).reason,'config');
  h.send(rubber);
  assert.deepEqual(await b.get('rubber'),rubber);
});

test('small base build still finds the Japan and NZ circuit weather sites without map registries',()=>{
  const all=readFileSync('src/data/nation-tracks.js','utf8');
  const geo=readFileSync('src/js/world/road-network/061-japan.js','utf8');
  const wx=readFileSync('src/js/application/weather/476-weather.js','utf8');
  const get=vm.runInNewContext(all+'\n'+geo.slice(geo.indexOf('function nationAeqdToGeo('),
    geo.indexOf('const JAPAN_DECODE_KEEP'))+'\n'+wx.slice(wx.indexOf('function circuitWeatherSite('),
    wx.indexOf('function roomEnvironment('))+'\ncircuitWeatherSite',{clamp:runtime.clamp,SAT_GEO:{nz:null,japan:null}});
  const t=get('tsukuba'),m=get('manfeild');
  assert.ok(t.lat>35&&t.lat<37&&t.lon>139&&t.lon<141&&t.timeZone==='Asia/Tokyo');
  assert.ok(m.lat< -39&&m.lat> -41&&m.lon>175&&m.lon<176&&m.timeZone==='Pacific/Auckland');
});

test('only host tyres deposit rubber, replica ignores a delayed update from the last round',()=>{
  const src=readFileSync('src/js/application/weather/476-weather.js','utf8');
  const track={count:100,rubber:new Float32Array(101),loop:true};
  const net={role:'host',state:'racing',pl:{round:2},ws:{readyState:1,bufferedAmount:0}};
  const game={track,car:{trackIndex:20,speed:30},rivals:{list:[{car:{trackIndex:60,speed:30}}]}};
  const sent=[];
  const ctx=vm.createContext({net,game,SURFACE_PARAMS:{},smooth:runtime.smooth,clamp:runtime.clamp,netSend:o=>sent.push(o)});
  vm.runInContext(src+'\nthis.api={startRoomSurface,roomSurfaceFrame,receiveRoomSurface,restoreRoomSurface};',ctx);
  const api=ctx.api;
  api.startRoomSurface();
  for(let i=0;i<60;i++)api.roomSurfaceFrame(1/60);
  assert.ok(sent.length>=4&&sent.length<=6);
  assert.equal(track.rubber[20],track.rubber[60]);
  assert.ok(track.rubber[20]>.04);
  const target=track.rubber[20];
  net.role='guest';
  api.startRoomSurface();
  api.roomSurfaceFrame(1);
  api.receiveRoomSurface({...sent.at(-1),round:1});
  assert.equal(track.rubber[20],0);
  api.receiveRoomSurface(sent.at(-1));
  assert.ok(Math.abs(track.rubber[20]-target)<.01);
  net.role='host';
  api.restoreRoomSurface();
  assert.ok(net.rubber.changed.has(20));
});
