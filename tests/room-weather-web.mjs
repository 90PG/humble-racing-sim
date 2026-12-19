import {roomPages,report,create,joinRoom,configure,action} from './fixtures/room-pages.mjs';
import assert from 'node:assert/strict';

function measure(){
  // Exercise the real physics and renderer while the lobby holds the configuration.
  // Choose a straight 60 m centreline with no kerb contact or parked rivals.
  const c=game.car,tr=game.track,S=tr.samples;
  if(!window.stopIndex){
    let best=Infinity;
    for(let i=8;i<tr.count-10;i+=2){
      let j=i,d=0;
      for(;j<tr.count&&S[j].length-S[i].length<60;j++){
        const angle=Math.abs(wrapA(Math.atan2(S[j].t.x,S[j].t.z)-Math.atan2(S[i].t.x,S[i].t.z)));
        d=Math.max(d,angle);
      }
      if(j<tr.count&&d<best){best=d;window.stopIndex=i}
    }
  }
  const i=window.stopIndex,s=S[i],initial=20;
  const before=weatherMode();
  changeLight('night');setWeatherMode('dry');
  weather.observation={rain:0,windX:20,windZ:0,temp:41};
  updateWeather(.05);
  c.reset(i,{point:s.p,yaw:Math.atan2(s.t.x,s.t.z)});
  c.speed=initial;c.rb=null;
  c.wheelOmega=c.wheels.map(w=>initial/w.rolling);
  ensureRb(c);
  const control={throttle:0,brake:1,steer:0,handbrake:false};
  const surface=tr.surface(i,0),grip=SURFACE_PARAMS[surface];
  let path=0,steps=0,maxError=0;
  while(steps<600&&Math.abs(c.speed)>.15){
    const x=c.position.x,z=c.position.z;
    Object.assign(game.input.state,control);
    updateCar(1/60);
    steps++;
    path+=Math.hypot(c.position.x-x,c.position.z-z);
    if(c.offroad||c.impactSpeed>0)throw Error('braking path left asphalt or hit an obstacle');
    maxError=Math.max(maxError,Math.abs(c.distance));
  }
  const record={role:net.role,before,mode:weatherMode(),light:lightMode(),hour:worldHour(),version:net.environment.version,
    localClock:Date.now(),utc:net.environment.utc,sun:net.environment.sky.sun.altitude,
    rain:weather.rain,wet:weather.wet,temperature:weather.temp,wind:[weather.windX,weather.windZ],
    mu:grip.mu,brake:grip.brake,type:c.type,tyres:settings.setup[c.type]?.tire??c.spec.tire??1,surface,
    input:control,initial,path,index:i,maxError,steps,stopped:c.speed,versionInPhysics:weather.environmentVersion};
  c.reset(i);
  return record;
}
function prefs(){
  return {weather:settings.weather,daylight:settings.daylight,traffic:settings.traffic,
    url:params.get('light'),mode:weatherMode(),light:lightMode()};
}
await roomPages(async({open})=>{
  const a=await open({car:'c6z06',light:'night',weather:'cloudy'});
  const b=await open({car:'c6z06',light:'day',weather:'dry'},{},undefined,()=>{
    const now=Date.now.bind(Date);
    Date.now=()=>now()+8*3600000;
  });
  for(const p of [a,b])await p.evaluate(()=>{
    for(const s of STAGES.filter(s=>s.real))if(!circuitWeatherSite(s.id))throw Error('Missing local time '+s.id);
  });
  const group=[a,b],before=await Promise.all(group.map(p=>p.evaluate(prefs)));
  const rounds=[];
  for(const [h,g] of [[a,b],[b,a]]){
    const code=await create(h,'goldenport');
    await joinRoom(g,code);
    const cases=[];
    for(const [time,weather] of [['day','dry'],['dusk','rain'],['night','wet'],['morning','cloudy']]){
      await configure(h,{time,weather});
      await g.waitForFunction(([time,mode])=>net.environment?.time===time&&net.environment?.mode===mode,[time,weather]);
      const both=await Promise.all(group.map(p=>p.evaluate(measure)));
      report('weather-latest',both);
      const [x,y]=both;
      assert.ok(Math.abs((y.localClock-x.localClock)-8*3600000)<60000);
      for(const row of both){
        assert.equal(row.mode,weather);assert.equal(row.light,time);assert.equal(row.before,weather);
        assert.equal(row.version,row.versionInPhysics);
        assert.ok(Math.abs(row.stopped)<=.15&&row.path>8);
        if(weather==='wet')assert.ok(row.wet>=.5&&row.rain===0);
        if(weather==='rain')assert.ok(row.wet>.5&&row.rain>=.4);
      }
      for(const k of ['version','utc','hour','rain','wet','temperature','mu','brake','tyres','index','surface','type','steps'])
        assert.equal(x[k],y[k],k);
      assert.ok(Math.abs(x.path-y.path)<.01);
      console.log(time,weather,x.path,y.path,x.mu,x.brake);
      cases.push(both);
    }
    assert.ok(cases[0][0].path<cases[1][0].path&&cases[0][0].path<cases[2][0].path);
    rounds.push(cases);
    if(h===a)await action(h,'leave');
    else await h.evaluate(()=>{net.ticket=null;net.ws.close(1000)});
    for(const p of group)await p.waitForFunction(()=>!net.on&&!net.environment&&!net.roomV2);
    const recovered=await Promise.all(group.map(p=>p.evaluate(prefs)));
    assert.deepEqual(recovered,before);
    report('weather',{before,rounds,recovered});
  }
});
