import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameLoop,createRoadFrameTime,scheduleFrame} from '../src/js/application/frame.mjs';
import {createWorldClock} from '../src/js/world/road-network/world-replay.mjs';

test('animation and timer callbacks can win in either order, once per frame',()=>{
  for(const first of ['animation','timer']){
    let animation,timer;
    const fired=[],cancelled=[];
    scheduleFrame(t=>fired.push(t),50,{
      requestAnimationFrame(fn){animation=fn;return 8},
      setTimeout(fn){timer=fn;return 11},
      clearTimeout:id=>cancelled.push(id),
      cancelAnimationFrame:id=>cancelled.push(id),
      performance:{now:()=>80}
    });
    if(first==='timer')timer();
    animation(60);
    timer();
    assert.deepEqual(fired,[first==='timer'?80:60]);
    assert.deepEqual(cancelled,[11,8]);
  }
});

function loop(sceneIdle){
  const steps=[],errors=[],frames=[];
  const log=name=>()=>steps.push(name);
  const scene={};
  for(const name of ['weather','props','visual','particles','camera','audio','hud','shadow','render'])scene[name]=log(name);
  const services={
    scene,sceneIdle,now:0,input:{update:log('input'),end:log('end')},shortcuts:log('keys'),
    race:{state:'racing',update:dt=>steps.push(dt)},
    roadHostClock:()=>services.hostClock,
    meter:{time:(_,fn)=>fn(),tick(){}},
    pausedByHost:()=>false,
    replay:{active:false,capture:log('capture'),tick:log('replay')},
    stream:{preview:log('preview'),update:(_,budget)=>steps.push('stream '+budget)},
    schedule:fn=>frames.push(fn),onError:error=>errors.push(error)
  };
  createFrameLoop(services)();
  return {services,steps,errors,frames,tick:now=>frames.shift()(now)};
}

test('garage audio advances while the hidden track stays unrendered',()=>{
  const {services,steps,errors,tick}=loop(()=>true);
  services.race.state='title';
  services.scene.audio=(_,driving)=>steps.push(driving?'driving':'preview');
  tick(20);
  tick(40);
  assert.deepEqual(errors,[]);
  assert.deepEqual(steps.filter(s=>['preview','driving','particles','hud','shadow','render'].includes(s)),
    ['preview','preview']);
  services.race.state='paused';
  steps.length=0;
  tick(60);
  assert.deepEqual(steps,['input','keys','stream 14','end']);
});

test('road host preserves fixed steps after a brief frame stall without running a large frame',()=>{
  const {services,tick,steps}=loop();
  services.hostClock={};
  tick(10);
  tick(330);
  for(let i=1;i<=24;i++)tick(330+i*1000/60);
  const dt=steps.filter(v=>typeof v==='number');
  assert.equal(dt.length,26);
  assert.ok(dt.every(d=>d>=0&&d<=.05));
  assert.ok(Math.abs(dt.reduce((sum,d)=>sum+d,0)-.73)<1e-8);
});

test('a host pause, suspended tab or replacement room discards pending frame time',()=>{
  for(const change of ['pause','sleep','round','replay','leave']){
    const {services,tick,steps}=loop();
    services.hostClock={};
    tick(10);
    tick(330);
    if(change==='pause')services.hostClock.paused=true;
    if(change==='round')services.hostClock={};
    if(change==='replay')services.replay.active=true;
    if(change==='leave')services.hostClock=null;
    const now=change==='sleep'?5330:350;
    tick(now);
    if(services.hostClock)services.hostClock.paused=false;
    services.replay.active=false;
    steps.length=0;
    tick(now+20);
    assert.deepEqual(steps.filter(v=>typeof v==='number'),[.02],change);
  }
});

test('repeated 300 ms host stalls retain 60 Hz with at most three steps per render',()=>{
  const clock=createWorldClock(),time=createRoadFrameTime();
  time(clock,0);
  for(let run=1;run<=20;run++){
    for(let frame=0;frame<=342;frame++){
      const before=clock.tick;
      clock.advance(time(clock,frame?1/60:.3),(_,dt)=>assert.equal(dt,1/60));
      assert.ok(clock.tick-before<=3);
    }
    assert.equal(clock.tick,run*360);
  }
  for(let i=0;i<30;i++)time(clock,.4);
  for(let i=0;i<14;i++)time(clock,1/60);
  assert.equal(time(clock,1/60),1/60);
  assert.equal(time(null,.3),.05);
  assert.equal(time(null,.02),.02);
});

test('pause keeps map loading, replay renders with no live stepping or capture',()=>{
  const {services,steps,tick}=loop();
  services.race.state='paused';
  tick(10);
  assert.deepEqual(steps.splice(0),['input','keys','stream 14','end']);
  services.replay.active=true;
  tick(20);
  assert.deepEqual(steps.splice(0),['replay','camera','preview','shadow','render','end']);
  services.replay.active=false;
  services.race.state='racing';
  tick(1000);
  assert.deepEqual(steps,['input','keys',.05,'weather','visual','capture','props','camera','stream 6',
    'particles','audio','hud','shadow','render','end']);
});

test('a render or input cleanup error cannot terminate the loop',()=>{
  const {services,errors,frames,tick}=loop();
  services.scene.render=()=>{throw Error('render')};
  services.input.end=()=>{throw Error('cleanup')};
  tick(100);
  assert.deepEqual(errors.map(e=>e.message),['render','cleanup']);
  assert.equal(frames.length,1);
});

test('the local road map leaves the shared simulation running while rendering stays frozen',()=>{
  const {services,steps,tick}=loop();
  services.race.state='paused';
  services.race.personalMap=true;
  tick(20);
  assert.deepEqual(steps,['input','keys',.02,'stream 14','end']);
});
